/* Selfie check, profile prompts, voice notes, icebreakers and today's picks.
 * Runs the real functions from script.js against small fakes where it can. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync('script.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('css/theme-bold.css', 'utf8');
const server = fs.readFileSync('webhook-server/index.js', 'utf8');

// The whole body of one function, by brace matching.
function fn(name) {
  const start = js.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  let depth = 0, i = js.indexOf(') {', start) + 2;
  for (; i < js.length; i++) { if (js[i] === '{') depth++; else if (js[i] === '}' && --depth === 0) break; }
  return js.slice(start, i + 1);
}

function loadCompat() {
  const a = js.indexOf('const INTENT_LABELS');
  const b = js.indexOf('window.calculateCompatibility = calculateCompatibility;');
  assert.ok(a > 0 && b > a);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(js.slice(a, b) + '\nthis.calculateCompatibility = calculateCompatibility; this.promptIcebreaker = promptIcebreaker;', ctx);
  return ctx;
}

// ---------- Selfie check and voice notes: already built, keep them wired up ----------

test('selfie check is still wired from the app to the server and shows a verified badge', () => {
  for (const route of ['/verification/start', '/verification/submit', '/verification/status']) {
    assert.ok(server.includes(route), route);
  }
  assert.match(js, /function openPhotoVerification\(/);
  assert.match(fn('renderDailyPicks'), /isVerified \|\| p\.verified/, 'picks show the badge too');
});

test('voice notes are still hold to record', () => {
  assert.match(js, /function startVoiceRecording\(/);
  assert.match(js, /function sendVoiceNote\(/);
});

// ---------- Icebreakers ----------

test('icebreakers are plain text, use the first name and come from their prompt', () => {
  const { calculateCompatibility } = loadCompat();
  const r = calculateCompatibility({ interests: ['Music 🎵'] }, {
    name: 'Tolu Bakare', tags: ['Music 🎵'],
    prompts: [{ question: 'My go-to jollof spot is...', answer: 'Mama Put on Ring Road' }],
  });
  assert.ok(r.icebreakers.length >= 2);
  for (const t of r.icebreakers) assert.doesNotMatch(t, /^["“]|["”]$/, 'no quote marks around a starter');
  assert.ok(r.icebreakers.some(t => /jollof/i.test(t)), 'one starter comes from the prompt');
  assert.ok(!r.icebreakers.some(t => /Bakare/.test(t)), 'first name only');
});

test('any prompt gets a starter, not only a few known ones', () => {
  const { promptIcebreaker } = loadCompat();
  const t = promptIcebreaker('A boundary of mine is...');
  assert.ok(t && t.length > 10);
  const other = promptIcebreaker('Something nobody has written a rule for...');
  assert.match(other, /Something nobody has written a rule for/);
  assert.doesNotMatch(other, /\.\.\./);
});

test('an empty chat offers three ideas that go into the message box, not straight out', () => {
  const ctx = { currentUser: {}, calculateCompatibility: () => ({ icebreakers: ['"Hi Tolu, love jollof too?"'] }) };
  vm.createContext(ctx);
  vm.runInContext(fn('chatEmptyStarters') + '\nthis.f = chatEmptyStarters;', ctx);
  const ideas = Array.from(ctx.f({ name: 'Tolu' }));
  assert.equal(ideas.length, 3);
  assert.equal(ideas[0], 'Hi Tolu, love jollof too?');
  const send = fn('sendChatEmptyStarter');
  assert.match(send, /input\.value = text/);
  assert.doesNotMatch(send, /sendMessage\(|sendChatMessage\(/, 'tapping an idea does not send it');
});

test('starting a chat from a profile closes the profile sheet that is really there', () => {
  assert.match(fn('startChatWithIcebreaker'), /closeProfileDetailSheet\(\)/);
  assert.doesNotMatch(js, /closeProfileDetailModal\(/);
  assert.match(js, /function closeProfileDetailSheet\(/);
});

// ---------- Prompts matches can reply to ----------

test('a match replies in the chat, anyone else replies with a like; Say hello is only for a match', () => {
  const sheet = fn('openProfileDetailSheet');
  assert.match(sheet, /if \(alreadyMatched\) replyToPrompt\([\s\S]{0,120}else likeWithNote\(profile, about/);
  assert.match(sheet, /section\('Say hello', alreadyMatched &&/);
  assert.match(sheet, /replyToPrompt\(/);
});

test('replying to a prompt starts the message with the prompt it answers', () => {
  let opened = null;
  const ctx = { startChatWithIcebreaker: (id, text) => { opened = { id, text }; }, window: {} };
  vm.createContext(ctx);
  vm.runInContext(fn('replyToPrompt') + '\nthis.f = replyToPrompt;', ctx);
  ctx.f('tolu', { question: 'My ideal Sunday looks like...', answer: 'Rest.' });
  assert.deepEqual(opened, { id: 'tolu', text: 'Re "My ideal Sunday looks like": ' });
});

test('the server publishes up to three prompts', () => {
  assert.match(server, /slice\(0, 3\)/);
});

// ---------- Today's picks ----------

function loadPicks({ pool = [], matched = [], swiped = [], uid = 'me', storage = {} } = {}) {
  const a = js.indexOf("const DAILY_PICKS_KEY = 'hmbs_daily_picks';");
  const b = js.indexOf('window.openDailyPick = openDailyPick;');
  assert.ok(a > 0 && b > a);
  const els = { dailyPicksSection: { style: { display: 'none' } }, dailyPicksRow: { innerHTML: '', querySelectorAll: () => [] } };
  const ctx = {
    console,
    window: { _swipedProfileIds: new Set(swiped), _masterDiscoveryPool: [] },
    document: { getElementById: (id) => els[id] || null },
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = String(v); } },
    profileStack: pool, matchedUsers: matched, currentUser: { id: uid },
    fbAuth: { currentUser: { uid } },
    calculateCompatibility: (_me, p) => ({ rank: p.rank || 0, reasons: p.reason ? [p.reason] : [] }),
    escHtml: (s) => String(s), mediaUrl: (s) => s, svgIcon: (n) => `<svg data-i="${n}"></svg>`,
  };
  vm.createContext(ctx);
  vm.runInContext(js.slice(a, b), ctx);
  return { ctx, els, storage, run: (c) => vm.runInContext(c, ctx) };
}

const person = (id, rank, extra = {}) => ({ id, name: id.toUpperCase(), age: 25, image: `https://img/${id}.jpg`, rank, ...extra });

test("today's picks are at most five, best first, and skip people already acted on", () => {
  const pool = [person('a', 10), person('b', 90), person('c', 50), person('d', 70), person('e', 30),
    person('f', 80), person('g', 60), person('m', 99), person('s', 98), person('nophoto', 95, { image: '' }), person('me', 100)];
  const page = loadPicks({ pool, matched: [{ id: 'm' }], swiped: ['s'] });
  const ids = Array.from(page.run('computeDailyPicks()')).map(x => x.profile.id);
  assert.equal(ids.length, 5);
  assert.deepEqual(ids, ['b', 'f', 'd', 'g', 'c']);
});

test("today's picks stay the same all day and change the next day", () => {
  const storage = {};
  const pool = [person('a', 10), person('b', 90), person('c', 50), person('d', 70), person('e', 30), person('f', 80), person('g', 60)];
  const first = loadPicks({ pool, storage });
  const before = Array.from(first.run('computeDailyPicks()')).map(x => x.profile.id);
  // Later the same day Discover has a better person, but the set is kept.
  const later = loadPicks({ pool: [person('z', 99), ...pool], storage });
  assert.deepEqual(Array.from(later.run('computeDailyPicks()')).map(x => x.profile.id), before);
  // Next day: a fresh set.
  const saved = JSON.parse(storage.hmbs_daily_picks);
  saved.day = '2000-01-01';
  storage.hmbs_daily_picks = JSON.stringify(saved);
  const tomorrow = loadPicks({ pool: [person('z', 99), ...pool], storage });
  assert.ok(Array.from(tomorrow.run('computeDailyPicks()')).some(x => x.profile.id === 'z'));
});

test('a pick you like or pass leaves the row', () => {
  const storage = {};
  const pool = [person('a', 10), person('b', 90)];
  loadPicks({ pool, storage }).run('computeDailyPicks()');
  const after = loadPicks({ pool, storage, swiped: ['b'] });
  assert.deepEqual(Array.from(after.run('computeDailyPicks()')).map(x => x.profile.id), ['a']);
  const offline = loadPicks({ pool: [], storage, swiped: ['b'] });
  assert.deepEqual(Array.from(offline.run('computeDailyPicks()')).map(x => x.profile.id), ['a'], 'saved picks skip them too');
});

test("another person's picks on the same phone are not shown", () => {
  const storage = {};
  loadPicks({ pool: [person('a', 10)], storage, uid: 'ada' }).run('computeDailyPicks()');
  const other = loadPicks({ pool: [], storage, uid: 'bola' });
  assert.equal(other.run('computeDailyPicks()').length, 0);
});

test("the picks row draws tiles with the reason and hides when empty", () => {
  const page = loadPicks({ pool: [person('a', 10, { reason: 'You both like Music', isVerified: true })] });
  page.run('renderDailyPicks()');
  assert.equal(page.els.dailyPicksSection.style.display, '');
  assert.match(page.els.dailyPicksRow.innerHTML, /pick-tile-reason">You both like Music/);
  assert.match(page.els.dailyPicksRow.innerHTML, /data-i="badge-check"/);
  const empty = loadPicks({ pool: [] });
  empty.run('renderDailyPicks()');
  assert.equal(empty.els.dailyPicksSection.style.display, 'none');
});

test("Today's picks sits on the Matches screen, under Likes you, styled for both themes", () => {
  const picks = html.indexOf('id="dailyPicksSection"');
  const likes = html.indexOf('id="likesYouSection"');
  assert.ok(likes > 0 && likes < picks);
  assert.match(html, /id="dailyPicksRow"/);
  for (const sel of ['.pick-tile-reason', '.pick-tile-verified', '.prompt-reply-btn', '.prompt-slot']) assert.ok(css.includes(sel), sel);
  assert.match(js, /if \(screenId === 'matches'\) \{[^}]*renderDailyPicks\(\)/);
});
