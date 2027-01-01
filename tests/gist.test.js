/* Today's gist: one question a day, answers, replies that become the first message. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');
const gist = require('../webhook-server/gist');
const list = require('../webhook-server/gist-questions');

const h = createHarness({ port: 3311, env: { CLOUDINARY_URL: 'cloudinary://k:s@demo' } });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => { h.reset(); });
test.after(() => h.stop());

const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64');
let n = 0;
function member(uid, pub = {}, priv = {}) {
  store.set('users/' + uid, { displayName: uid, ...priv });
  store.set('public_profiles/' + uid, { active: true, displayName: uid, age: 25, gender: 'female', image: PHOTO, photos: [PHOTO], ...pub });
  state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  return { Authorization: 'Bearer tok-' + uid };
}
const day = () => gist.dayOf(Date.now());
const say = (who, text, extra = {}) => h.request('POST', '/gist/answer', { day: day(), text, ...extra }, who);
const see = async (who) => (await h.request('GET', '/gist', undefined, who)).json;
const like = (who, targetUserId, action = 'like') => h.request('POST', '/swipes/record', { targetUserId, action }, who);
const reply = (who, to, text, rid) => h.request('POST', '/gist/reply', { day: day(), to, text, ...(rid ? { rid } : {}) }, who);
const find = (prefix) => [...store.entries()].filter(([k]) => k.startsWith(prefix));

test('the question changes at 6 pm in Lagos, the same for everyone, and none repeats within the list', () => {
  const at = (s) => gist.dayOf(Date.parse(s));
  assert.equal(at('2026-12-26T18:00:00+01:00') - at('2026-12-26T17:59:59+01:00'), 1);
  assert.equal(at('2026-12-27T17:59:59+01:00'), at('2026-12-26T18:00:00+01:00'));
  assert.equal(gist.endsAt(at('2026-12-26T20:00:00+01:00')), Date.parse('2026-12-27T18:00:00+01:00'));
  assert.equal(new Set(gist.QUESTIONS).size, gist.QUESTIONS.length);
  assert.ok(gist.QUESTIONS.length >= 400); assert.ok(gist.QUESTIONS.every(q => q.length <= 80 && q.endsWith('?')));
});

test('a question stays away for over six months, each round has its own order, and kinds are mixed', () => {
  const { QUESTIONS, KIND, FIRST, BIG_LIST_FROM: from, questionFor } = list, n = QUESTIONS.length;
  assert.equal(gist.endsAt(from - 1), Date.parse('2027-01-03T18:00:00+01:00'), 'the big list starts at 6 pm in Lagos');
  const last = new Map();
  let soonest = Infinity;
  for (let d = from - 9; d < from + n * 6; d++) { // nine days of the first list were shown before
    const q = questionFor(d);
    if (last.has(q)) soonest = Math.min(soonest, d - last.get(q));
    last.set(q, d);
    if (d > from && (d - from) % n) assert.notEqual(KIND.get(q), KIND.get(questionFor(d - 1)), 'two of a kind on day ' + d);
  }
  assert.ok(soonest >= 190, 'soonest repeat: ' + soonest + ' days');
  const round = (r) => Array.from({ length: n }, (_, i) => questionFor(from + r * n + i));
  assert.equal(new Set(round(0)).size, n, 'every question once in a round');
  assert.notDeepEqual(round(0), round(1));
  assert.deepEqual(KIND.size, n); assert.ok([...KIND.values()].every(Boolean), 'every question has a kind');
  // The days before keep the question they had.
  for (const d of [from - 1, from - 2, from - 60]) assert.equal(questionFor(d), FIRST[d % 60]);
  // The order never depends on what was asked for first.
  const path = require.resolve('../webhook-server/gist-questions'); delete require.cache[path];
  const again = require(path), want = questionFor(from + n * 3 + 7);
  assert.equal(again.questionFor(from + n * 3 + 7), want);
});

test('an answer and a reply keep the question they were written for, even if the list changes', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Party jollof.');
  const key = `gist_answers/${day()}_ada`;
  assert.equal(store.get(key).question, gist.questionFor(day()));
  store.set(key, { ...store.get(key), question: 'An older question?' });
  await like(tunde, 'ada'); await reply(tunde, 'ada', 'Whose party?');
  assert.equal((await see(ada)).replies[0].question, 'An older question?');
  // Saved before answers kept their question: it goes by the day.
  const { question, ...before } = store.get('gist_replies/tunde_ada');
  store.set('gist_replies/tunde_ada', { ...before, day: day() - 1 });
  assert.equal((await see(ada)).replies[0].question, gist.questionFor(day() - 1));
  // Last, because a report also hides the two from each other.
  await h.request('POST', '/reports', { reportedUserId: 'ada', reason: 'harassment' }, tunde);
  assert.equal(find('reports/')[0][1].gistAnswers[0].question, 'An older question?');
});

test('an answer is seen by the people it suits, on Discover too, and can be changed or removed', async () => {
  const ada = member('ada', {}, { interestedIn: 'men' }), tunde = member('tunde', { gender: 'male' }, { interestedIn: 'women' }), bola = member('bola', {}, { interestedIn: 'men' });
  assert.equal((await say(ada, '  The one from a party   I wasn’t invited to. ')).status, 200);
  let r = await see(tunde);
  assert.equal(r.answers.length, 1); assert.equal(r.answers[0].text, 'The one from a party I wasn’t invited to.');
  assert.match(r.answers[0].image, /\/profile-photo\/ada\//); assert.equal(r.mine, null);
  assert.equal((await see(bola)).answers.length, 0, 'a woman who wants men is not shown a woman who wants men');
  assert.equal((await see(ada)).mine.text, 'The one from a party I wasn’t invited to.');
  const d = await h.request('GET', '/discovery', undefined, tunde);
  assert.equal(d.json.users.find(u => u.id === 'ada').gist.answer, 'The one from a party I wasn’t invited to.');
  await say(ada, 'My mum’s.');
  assert.equal((await see(tunde)).answers[0].text, 'My mum’s.');
  await h.request('DELETE', '/gist/answer', undefined, ada);
  assert.equal((await see(tunde)).answers.length, 0);
});

test('numbers, links and handles stay out; ordinary numbers are fine; no profile or photo, no answer', async () => {
  const ada = member('ada');
  for (const bad of ['call 0803 123 4567', 'see www.me.example', 'add @ada_lagos', 'find me on WhatsApp', 'site.com/me', ' ', 'x'.repeat(141)]) assert.equal((await say(ada, bad)).status, 400, bad);
  for (const ok of ['3 plates, 2 meats, 1 love', 'Born in 1999, still dancing']) assert.equal((await say(ada, ok)).status, 200, ok);
  assert.equal((await say(member('new', { image: '', photos: [] }), 'hello there')).json.code, 'profile_needed');
  assert.equal((await say(member('hidden', { active: false }), 'hello there')).json.code, 'profile_needed');
  assert.equal((await h.request('POST', '/gist/answer', { day: day() - 1, text: 'late one' }, ada)).json.code, 'new_question');
});

test('voice answers: only the member’s own recording, 20 seconds at most', async () => {
  const ada = member('ada');
  const url = (uid, cloud = 'demo') => `https://res.cloudinary.com/${cloud}/video/upload/v1/hookme/voicenotes/${uid}/a.webm`;
  assert.equal((await say(ada, '', { audioUrl: url('ada'), seconds: 9 })).status, 200);
  assert.deepEqual((await see(ada)).mine, { audioUrl: url('ada'), seconds: 9 });
  for (const [u, s] of [[url('bola'), 9], [url('ada', 'evil'), 9], ['https://evil.example/hookme/voicenotes/ada/a.webm', 9], [url('ada'), 21], [url('ada') + '"onload', 5]]) assert.equal((await say(ada, '', { audioUrl: u, seconds: s })).status, 400, u);
});

test('blocked, passed and hidden people are not shown', async () => {
  const me = member('me', { gender: 'male' });
  for (const u of ['blocker', 'blocked', 'passed', 'incog', 'gone', 'ok']) await say(member(u), 'hello from ' + u);
  store.set('blocks/a', { blockedBy: 'blocker', blockedUserId: 'me' }); store.set('blocks/b', { blockedBy: 'me', blockedUserId: 'blocked' });
  await like(me, 'passed', 'pass');
  store.set('public_profiles/incog', { ...store.get('public_profiles/incog'), incognitoUntil: Date.now() + 1e7 });
  store.set('public_profiles/gone', { ...store.get('public_profiles/gone'), active: false });
  assert.deepEqual((await see(me)).answers.map(a => a.id), ['ok']);
});

test('a reply needs a like, waits for them, and becomes the first message when they like back', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Party jollof.');
  assert.equal((await reply(tunde, 'ada', 'Whose party?')).json.code, 'like_first');
  await like(tunde, 'ada');
  assert.equal((await reply(tunde, 'ada', 'my number is 08031234567')).status, 400);
  assert.deepEqual((await reply(tunde, 'ada', 'Whose party?')).json, { success: true, matched: false });
  assert.equal((await see(tunde)).answers[0].replied, true);
  const waiting = (await see(ada)).replies;
  assert.equal(waiting.length, 1); assert.equal(waiting[0].id, 'tunde'); assert.equal(waiting[0].reply, 'Whose party?');
  const back = await like(ada, 'tunde');
  assert.equal(back.json.matched, true);
  const msgs = find('matches/ada_tunde/messages/');
  assert.equal(msgs.length, 1); assert.equal(msgs[0][1].sender, 'tunde'); assert.match(msgs[0][1].text, /Party jollof\.[\s\S]*Whose party\?/);
  assert.equal(find('gist_replies/').length, 0); assert.equal((await see(ada)).replies.length, 0);
  // Already matched: a reply goes straight to the chat, and a retry does not write it twice.
  assert.equal((await say(tunde, 'Mine, obviously.')).status, 200);
  const rid = 'a1b2c3d4e5f6a7b8';
  assert.equal((await reply(ada, 'tunde', 'Prove it.', rid)).json.matched, true); await reply(ada, 'tunde', 'Prove it.', rid);
  assert.equal(find('matches/ada_tunde/messages/').length, 2);
  await reply(ada, 'tunde', 'And bring some.');
  const texts = find('matches/ada_tunde/messages/').map(([, m]) => m.text).join('|');
  assert.match(texts, /Prove it\.[\s\S]*And bring some\./, 'a second reply never replaces the first');
});

test('passing on a reply removes it; blocking stops it; nobody replies to an answer that is gone', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' }), emeka = member('emeka', { gender: 'male' });
  await say(ada, 'Party jollof.');
  await like(tunde, 'ada'); await reply(tunde, 'ada', 'Whose party?');
  await like(ada, 'tunde', 'pass');
  assert.equal((await see(ada)).replies.length, 0);
  await like(emeka, 'ada'); store.set('blocks/ada_emeka', { blockedBy: 'ada', blockedUserId: 'emeka' });
  assert.equal((await reply(emeka, 'ada', 'hello there')).status, 404);
  store.delete('blocks/ada_emeka'); await h.request('DELETE', '/gist/answer', undefined, ada);
  assert.equal((await reply(emeka, 'ada', 'hello there')).status, 404);
});

test('a report keeps what they said, and deleting an account removes everything they said', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Something rude.'); await like(tunde, 'ada'); await reply(tunde, 'ada', 'Not nice');
  await h.request('POST', '/reports', { reportedUserId: 'ada', reason: 'harassment' }, tunde);
  assert.equal(find('reports/')[0][1].gistAnswers[0].text, 'Something rude.');
  await h.request('POST', '/account/delete', {}, ada);
  assert.equal(find('gist_').length, 0);
});

test('phones have no direct access to answers or replies', () => {
  const rules = require('node:fs').readFileSync(require('node:path').join(__dirname, '../firestore.rules'), 'utf8');
  assert.doesNotMatch(rules, /gist_/, 'no rule means no access');
  assert.doesNotMatch(rules, /match \/\{document=\*\*\}[\s\S]{0,80}allow [a-z, ]+: if (?!false)/);
});

test('a report is about the profile that was open, never the top card or the last chat', () => {
  const js = require('node:fs').readFileSync(require('node:path').join(__dirname, '../script.js'), 'utf8');
  const fn = (name) => { const at = js.indexOf(`function ${name}(`); return js.slice(at, js.indexOf('\n}', at) + 2); };
  let about = null;
  const ctx = require('node:vm').createContext({ appState: { activeDetailProfile: { id: 'ada', name: 'Ada' }, currentScreen: 'discovery', currentChatId: 'bola' }, closeProfileDetailSheet() { ctx.appState.activeDetailProfile = null; }, setTimeout: (f) => f(), reportUser: (t) => { about = t; } });
  require('node:vm').runInContext(fn('openReportFromDetailSheet') + ';openReportFromDetailSheet("ada")', ctx);
  assert.equal(about.id, 'ada'); assert.equal(about.name, 'Ada');
  assert.match(fn('reportUser'), /let partner = target && target\.id \? target : null;\n  if \(!partner && appState\.currentScreen === 'chat'/);
});

test('one waiting reply per person, with nothing personal in the notification; reports keep the words', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Party jollof.'); await like(tunde, 'ada');
  const rid = 'ffffeeeeddddcccc';
  assert.equal((await reply(tunde, 'ada', 'Whose party?', rid)).status, 200);
  assert.equal((await reply(tunde, 'ada', 'Whose party?', rid)).status, 200, 'a retry of the same send');
  assert.equal((await reply(tunde, 'ada', 'Answer me')).json.code, 'waiting');
  assert.equal(find('gist_replies/').length, 1); assert.equal(find('gist_replies/')[0][1].text, 'Whose party?');
  await h.request('POST', '/reports', { reportedUserId: 'tunde', reason: 'harassment' }, ada);
  assert.equal(find('reports/')[0][1].gistReplies[0].text, 'Whose party?');
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../webhook-server/gist.js'), 'utf8');
  assert.match(src, /title: 'Someone replied to your gist'/);
});

test('an old pass wears off in Gist as it does in Discover', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Party jollof.'); await say(tunde, 'Mine.');
  const ago = (days) => ({ toMillis: () => Date.now() - days * 864e5 });
  store.set('swipes/p1', { fromUserId: 'ada', toUserId: 'tunde', action: 'pass', timestamp: ago(3) });
  assert.equal((await see(ada)).answers.length, 0);
  store.set('swipes/p1', { fromUserId: 'ada', toUserId: 'tunde', action: 'pass', timestamp: ago(30) });
  assert.equal((await see(ada)).answers.length, 1);
  await like(tunde, 'ada'); await reply(tunde, 'ada', 'Whose party?');
  assert.equal((await see(ada)).replies.length, 1, 'his reply is not lost');
  store.set('swipes/p1', { fromUserId: 'ada', toUserId: 'tunde', action: 'pass', unmatched: true, timestamp: ago(30) });
  assert.equal((await see(ada)).replies.length, 0, 'unmatched stays away');
});

test('a like back at the same moment never strands the reply', async () => {
  for (let i = 0; i < 20; i++) {
    h.reset();
    const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
    await say(ada, 'Party jollof.'); await like(tunde, 'ada');
    await Promise.all([reply(tunde, 'ada', 'Whose party?'), new Promise(r => setTimeout(r, i % 7)).then(() => like(ada, 'tunde'))]);
    await new Promise(r => setTimeout(r, 15));
    assert.equal(find('matches/ada_tunde/messages/').length, 1, 'timing ' + i); assert.equal(find('gist_replies/').length, 0);
  }
});

test('many answers from people who do not suit never hide the ones who do; age range counts', async () => {
  const me = member('me', { gender: 'male' }, { interestedIn: 'women' });
  await say(member('w1', { age: 24 }), 'hello one'); await say(member('w2', { age: 41 }), 'hello two');
  for (let i = 0; i < 90; i++) store.set(`gist_answers/${day()}_m${i}`, { day: day(), uid: 'm' + i, text: 'hi', atMs: Date.now() + i, gender: 'male', age: 25, wants: 'women' });
  assert.deepEqual((await see(me)).answers.map(a => a.id).sort(), ['w1', 'w2']);
  assert.deepEqual((await h.request('GET', '/gist?minAge=18&maxAge=30', undefined, me)).json.answers.map(a => a.id), ['w1']);
});

test('insults and hidden contact details are refused; normal words are not', () => {
  for (const bad of ['You are a stupid ashawo', 'my ig is ada_lagos', 'Add me on snap: adalagos', 'zero eight zero three one two three four', 'find ada.lagos_1', 'insta adalagos']) assert.ok(gist.checkText(bad).error, bad);
  for (const ok of ['Oh snap, my mum cooks better', 'One plate, two meats, three friends', 'I dey for you', 'Big big jollof', 'We ate at five, then at seven', 'This is not a debate.']) assert.equal(gist.checkText(ok).error, undefined, ok);
});

test('sending just after 6 pm still works; much later it says so', async () => {
  const real = Date.now, turn = gist.endsAt(gist.dayOf(real()));
  const ada = member('ada'), old = gist.dayOf(real());
  try {
    Date.now = () => turn + 5 * 60000;
    assert.equal((await h.request('POST', '/gist/answer', { day: old, text: 'typed at 5:59' }, ada)).status, 200);
    Date.now = () => turn + 20 * 60000;
    const late = await h.request('POST', '/gist/answer', { day: old, text: 'too late' }, ada); assert.equal(late.json.code, 'new_question', JSON.stringify(late.json));
  } finally { Date.now = real; }
});

test('ordinary answers about apps, years, prices and slang are accepted; ways to reach someone are not', () => {
  for (const ok of ['WhatsApp voice notes, sorry', 'I met him on Snapchat, never again', 'TikTok dances, sadly', 'Ig is short for Ignatius', 'I snap: food, sky, my dog', 'NYSC 2015-2016, Sokoto', '2012 2013 2014 were my best years', 'About 1.500.000 naira', '100 200 300 plates sold', '25/12/2026 at the beach', 'Oh oh oh oh oh oh oh oh oh, that hook', 'I counted one two three four five six seven eight nine plates', 'Good food.co workers know', '@home with my mum', 'Fuck off, NEPA', 'You are the GOAT', 'If you be fool for love, join me', 'Facebook marketplace']) assert.equal(gist.checkText(ok).error, undefined, ok);
  for (const bad of ['0803,123,4567', '+234 803 123 4567', 'zero eight zero three double one two three four five', 'wa.me/234', 'my ig is adalagos', 'snap adalagos', 'my handle na adalagos', 'dm me on ig', 'You goat, useless fool', 'slut like you', 'I will rape you']) assert.ok(gist.checkText(bad).error, bad);
  assert.equal(gist.checkText('Life is a bitch but I dance').error, undefined); assert.ok(gist.checkText('Bitch please', true).error, 'a reply is said to someone');
});

test('a waiting reply stops blocking once they can no longer see it; a retry with new words keeps the new words', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Small chops'); await like(tunde, 'ada');
  const rid = 'a'.repeat(24);
  assert.equal((await reply(tunde, 'ada', 'First words', rid)).status, 200);
  assert.equal((await reply(tunde, 'ada', 'Better words', rid)).status, 200);
  assert.equal((await see(ada)).replies[0].reply, 'Better words');
  assert.equal((await reply(tunde, 'ada', 'Another')).json.code, 'waiting');
  store.set('gist_replies/tunde_ada', { ...store.get('gist_replies/tunde_ada'), day: day() - 3 });
  assert.equal((await see(ada)).replies.length, 0);
  assert.equal((await reply(tunde, 'ada', 'A new one')).status, 200);
  assert.equal((await see(ada)).replies[0].reply, 'A new one');
  // She passes: he is not told, and she is not notified again.
  await like(ada, 'tunde', 'pass'); const pushes = state.pushes ? state.pushes.length : 0;
  assert.equal((await reply(tunde, 'ada', 'Still here')).status, 200);
  assert.equal((await see(ada)).replies.length, 0); if (state.pushes) assert.equal(state.pushes.length, pushes);
});

test('after a deleted chat a reply says so instead of vanishing', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  await say(ada, 'Small chops');
  const ago = new Date(Date.now() - 3600000);
  store.set('swipes/ada_tunde', { fromUserId: 'ada', toUserId: 'tunde', action: 'like', createdAt: ago }); store.set('swipes/tunde_ada', { fromUserId: 'tunde', toUserId: 'ada', action: 'like', createdAt: ago });
  assert.equal((await reply(tunde, 'ada', 'Hello again')).json.code, 'ended'); assert.equal(find('gist_replies/').length, 0);
});

test('an answer sent just after 6 pm never replaces the new one on the card, and Remove takes both', async () => {
  const real = Date.now, turn = gist.endsAt(gist.dayOf(real())), ada = member('ada'), old = gist.dayOf(real());
  try {
    Date.now = () => turn + 60000;
    const late = await h.request('POST', '/gist/answer', { day: old, text: 'typed at 5:59' }, ada);
    assert.equal(late.json.late, true); assert.equal(store.get('public_profiles/ada').gist.answer, 'typed at 5:59');
    await h.request('POST', '/gist/answer', { day: old + 1, text: 'the new one' }, ada); await h.request('POST', '/gist/answer', { day: old, text: 'late again' }, ada);
    assert.equal(store.get('public_profiles/ada').gist.answer, 'the new one');
    await h.request('DELETE', '/gist/answer', undefined, ada); assert.equal(find('gist_answers/').length, 0);
  } finally { Date.now = real; }
});

test('a report made after 6 pm still keeps the answer that was on screen, or is on their Discover card', async () => {
  const real = Date.now, turn = gist.endsAt(gist.dayOf(real())), old = gist.dayOf(real());
  const ada = member('ada'), bola = member('bola'), tunde = member('tunde', { gender: 'male' });
  const report = (id) => h.request('POST', '/reports', { reportedUserId: id, reason: 'harassment' }, tunde);
  const about = (id) => find('reports/').map(([, r]) => r).find(r => r.reportedUserId === id).gistAnswers;
  const voice = 'https://res.cloudinary.com/demo/video/upload/v1/hookme/voicenotes/bola/a.webm';
  await say(ada, 'Something rude.'); await say(bola, '', { audioUrl: voice, seconds: 9 });
  try {
    Date.now = () => turn + 5 * 60000;
    await report('bola');
    assert.deepEqual(about('bola'), [{ question: gist.questionFor(old), audioUrl: voice, seconds: 9 }]);
    assert.equal(store.get(`gist_answers/${old}_bola`).reported, true, 'the recording is kept');
    Date.now = () => turn + 4 * 864e5; // days later it is still on her card
    await report('ada');
    assert.deepEqual(about('ada'), [{ question: gist.questionFor(old), text: 'Something rude.' }]);
  } finally { Date.now = real; }
});

test('a report keeps each answer once: today’s first, then the last one', async () => {
  const ada = member('ada'), tunde = member('tunde', { gender: 'male' });
  store.set(`gist_answers/${day() - 1}_ada`, { day: day() - 1, uid: 'ada', text: 'Yesterday’s words', atMs: Date.now() - 864e5 });
  await say(ada, 'Today’s words');
  await h.request('POST', '/reports', { reportedUserId: 'ada', reason: 'harassment' }, tunde);
  assert.deepEqual(find('reports/')[0][1].gistAnswers.map(a => a.text), ['Today’s words', 'Yesterday’s words']);
});

test('disguised numbers, addresses and usernames are refused', () => {
  for (const bad of ['o8o31234567', 'O803 I23 4567', '٠٨٠٣١٢٣٤٥٦٧', '０８０３１２３４５６７', '0️⃣8️⃣0️⃣3️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣', '0803 one two three 4567', 'eight zero three 123 4567', 'zero 8 zero three double 1 234 567', '0803 abc 123 def 4567', '0803🙂123🙂4567', '+234 803 rice 123 beans 4567', 'ada at gmail dot com', 'ada (at) yahoo (dot) com', 'add me adalagos on snap', 'follow me ada.lagos on ig', 'I’m adalagos on instagram', 'adalagos99 on instagram', 'insta is ada.lagos']) assert.ok(gist.checkText(bad).error, bad);
  for (const ok of ['Dancing on TikTok', 'Skits on TikTok', 'I’m always on Instagram', 'I’m not on TikTok', 'I waste money on TikTok', 'TikTok is gr8', 'Insta is no.1', 'I follow 200 people on Instagram', 'I work at Yahoo', 'The dot com bubble', 'Born in 1999, married in 2015, baby in 2020', 'My 080 line died in 2012, new one in 2015', 'Bus 14 to Oshodi, 25 minutes, 500 naira', 'I’m 25, 5 foot 10, size 44 shoes', 'One for the road, 2 for me, three for you', 'I ate 3, I drank 2, oh 1 more', 'From 07:30 to 11:45 every Sunday 2024']) assert.equal(gist.checkText(ok).error, undefined, ok);
});
