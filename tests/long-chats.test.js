/* Release 217: a long chat loads in parts, a chat that went quiet gets a gentle nudge, and what is
   deleted for everyone is kept 30 days for a report. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');
const { fakeChatDb } = require('./helpers/fake-chat-db');
const nudges = require('../webhook-server/nudges');
const gist = require('../webhook-server/gist');
const { whenText } = require('../webhook-server/linkup');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js'), cfg = read('firebase-config.js');
const fnOf = (src) => (name) => { const at = src.search(new RegExp(`(async )?function ${name}\\(`)); assert.ok(at > 0, name); return src.slice(at, src.indexOf('\n}', at) + 2) + '\n'; };
const fn = fnOf(app), cfn = fnOf(cfg);
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const HOUR = 3600e3, DAY = 24 * HOUR;

// ── The loader, against a pretend Firestore ──
const T0 = 1_000_000;
const many = (n, over = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: 'm' + String(i + 1).padStart(4, '0'), sender: i % 2 ? 'ada' : 'ben', text: 'n' + (i + 1), timestamp: T0 + (i + 1) * 1000, ...over(i + 1) }));
function open(opts, { since = 0, patience = 40 } = {}) {
  const db = fakeChatDb(opts), got = [];
  const ctx = vm.createContext({ fbDb: db.fbDb, console: { warn() {} }, setTimeout, clearTimeout, navigator: { get onLine() { return db.nav !== undefined ? db.nav : db.online; } },
    firebase: { firestore: { Timestamp: { fromMillis: (n) => ({ toMillis: () => n }) } } } });
  vm.runInContext(`const CHAT_PART = 60; const CHAT_PART_WAIT_MS = ${patience};` + cfn('listenToRealtimeMessages'), ctx);
  const stop = ctx.listenToRealtimeMessages('ada_ben', (list, info) => got.push({ ids: list.map(m => m.id), list, info }), since);
  return { db, got, stop, now: () => got.at(-1) };
}
const nums = (ids) => Array.from(ids, x => Number(x.slice(1)));
function whole(state, from, to) { assert.deepEqual(nums(state.ids), Array.from({ length: to - from + 1 }, (_, i) => from + i), 'none lost, none twice, in order'); }

test('a long chat opens with its newest 60, and older parts join on without a hole or a repeat', async () => {
  const { db, now, stop } = open({ messages: many(700) });
  await wait(25); whole(now(), 641, 700); assert.deepEqual({ ...now().info }, { more: true, partial: false }); assert.equal(db.reads, 60);
  assert.equal(await stop.older(), true); whole(now(), 581, 700);
  const one = stop.older(), two = stop.older(); assert.equal(one, two, 'asked twice while it loads: one download'); await one; whole(now(), 461, 700);
  await stop.older(); whole(now(), 221, 700); await stop.older(); whole(now(), 1, 700); assert.equal(now().info.more, false);
  assert.ok(db.reads <= 60 + 120 + 240 + 480 + 700, String(db.reads)); assert.equal(db.listeners(), 1, 'the earlier ones are closed');
  const before = db.queries.length; assert.equal(await stop.older(), true); assert.equal(db.queries.length, before, 'nothing above: nothing asked');
  stop(); assert.equal(db.listeners(), 0);
});

test('a short chat is one part, with nothing more to load', async () => {
  const { now, db } = open({ messages: many(12) }); await wait(25); whole(now(), 1, 12); assert.equal(now().info.more, false); assert.equal(db.reads, 12);
});

test('new messages push nothing out, and changes to old loaded ones still come', async () => {
  const { db, now, stop } = open({ messages: many(200) }); await wait(25);
  for (let i = 201; i <= 290; i++) { db.add({ id: 'm0' + i, sender: 'ben', text: 'x', timestamp: T0 + i * 1000 }); if (i % 30 === 0) await wait(12); }
  await wait(25); whole(now(), 141, 290); assert.equal(now().info.more, true);
  await stop.older(); assert.equal(nums(now().ids)[0], 1); whole(now(), 1, 290);
  Object.assign(db.docs.get('m0005'), { deleted: true, text: '' }); db.changed(); await wait(12); assert.equal(now().list[4].deleted, true, 'deleted for everyone, far up');
  db.remove('m0290'); db.remove('m0100'); await wait(12); assert.equal(now().ids.includes('m0290') || now().ids.includes('m0100'), false, 'taken away by the server');
});

test('the oldest of the newest 60 taken away: it goes, and the one before it comes in', async () => {
  const { db, now } = open({ messages: many(100) }); await wait(25); db.remove('m0041'); await wait(12);
  assert.equal(now().ids.includes('m0041'), false); assert.equal(now().ids[0], 'm0040'); assert.equal(now().ids.length, 60);
});

test('a message pushed out of the newest 60 still changes: deleted for everyone, it never comes back', async () => {
  const { db, now } = open({ messages: many(60) }); await wait(25); db.add({ id: 'm0061', sender: 'ben', text: 'x', timestamp: T0 + 61000 }); await wait(30); whole(now(), 1, 61); assert.equal(db.listeners(), 1);
  Object.assign(db.docs.get('m0001'), { deleted: true, text: '' }); db.changed(); await wait(12); assert.deepEqual([now().list[0].deleted, now().list[0].text], [true, '']);
  const reads = db.reads; for (let i = 62; i < 70; i++) db.add({ id: 'm00' + i, sender: 'ben', text: 'x', timestamp: T0 + i * 1000 }); await wait(30); whole(now(), 1, 69); assert.equal(db.reads, reads + 8, 'nothing is downloaded twice after that');
});

test('on a slow network the older part waits for the server, then shows what the phone has, then the rest', async () => {
  const messages = many(300), { db, now, stop, got } = open({ messages, cached: messages.slice(200).map(m => m.id) });
  await wait(25); whole(now(), 241, 300);
  db.delay = 20; const at = got.length; const asked = stop.older(); await wait(8); assert.equal(got.length, at, 'what this phone holds may have holes, so it isn’t shown yet');
  await asked; whole(now(), 181, 300);
  db.delay = 90; const slow = stop.older(); await slow; assert.equal(now().info.partial, true); whole(now(), 181, 300);
  await wait(80); whole(now(), 61, 300); assert.deepEqual({ ...now().info }, { more: true, partial: false });
});

test('with no network it opens from the phone and fills in when the network is back', async () => {
  const messages = many(300), { db, now, stop } = open({ messages, cached: messages.slice(220).map(m => m.id), online: false });
  await wait(15); whole(now(), 241, 300); assert.deepEqual({ ...now().info }, { more: true, partial: true });
  assert.equal(await stop.older(), true); whole(now(), 221, 300); assert.equal(now().info.partial, true);
  assert.equal(await stop.backTo('m0003'), false, 'a message that isn’t on the phone'); whole(now(), 221, 300);
  db.goOnline(true); await wait(25); whole(now(), 181, 300); assert.equal(now().info.partial, false);
});

test('a reply’s quote loads the chat back to that message, with a little before it', async () => {
  const { now, stop, db } = open({ messages: many(700, n => (n === 90 ? { localId: 'local_90' } : {})) }); await wait(25);
  assert.equal(await stop.backTo('m0300'), true); whole(now(), 280, 700); assert.equal(now().info.more, true);
  const q = db.queries.length; assert.equal(await stop.backTo('m0400'), true); assert.equal(db.queries.length, q, 'it is here already');
  assert.equal(await stop.backTo('local_90'), true, 'named by the phone’s own id'); whole(now(), 70, 700);
  assert.equal(await stop.backTo('m0002'), true); whole(now(), 1, 700); assert.equal(await stop.backTo('nope'), false);
});

test('search asks for the whole chat; a part on its way gives way to it', async () => {
  const { now, stop } = open({ messages: many(500) }); await wait(25);
  const part = stop.older(), all = stop.whole(); assert.equal(await part, false); assert.equal(await all, true); whole(now(), 1, 500); assert.equal(now().info.more, false);
});

test('a cleared chat never goes back before the time it was cleared', async () => {
  const { now, stop } = open({ messages: many(300) }, { since: T0 + 200 * 1000 }); await wait(25); whole(now(), 241, 300);
  assert.equal(await stop.backTo('m0150'), false); await stop.older(); whole(now(), 201, 300); assert.equal(now().info.more, false); await stop.whole(); whole(now(), 201, 300);
});

test('a message still being sent is not kept twice, and a refused one goes', async () => {
  const { db, now } = open({ messages: many(80) }); await wait(25);
  db.docs.set('mine', { id: 'mine', sender: 'ada', text: 'hi', timestamp: null, _waiting: true }); db.changed(); await wait(12);
  assert.equal(now().list.at(-1).id, 'mine'); assert.equal(now().list.at(-1)._pending, true);
  Object.assign(db.docs.get('mine'), { timestamp: T0 + 81000, _waiting: false }); db.changed(); await wait(12);
  assert.equal(now().ids.filter(x => x === 'mine').length, 1); assert.equal(now().list.at(-1)._pending, false); assert.equal(now().ids[0], 'm0021');
  db.docs.set('no', { id: 'no', sender: 'ada', text: 'x', timestamp: null, _waiting: true }); db.changed(); await wait(12); db.remove('no'); await wait(12); assert.equal(now().ids.includes('no'), false);
});

test('a listener the server ended says so, and a part that fails leaves the chat as it was', async () => {
  const { db, now, stop } = open({ messages: many(200) }); await wait(25); const asked = stop.older(); db.breakListeners(); assert.equal(await asked, false);
  assert.equal(stop.dead, true); whole(now(), 141, 200); assert.equal(await stop.older(), false);
  stop.again(); whole(now(), 141, 200);
});

// ── The chat screen ──
test('the chat on the phone: parts, opening again, counting and the scam note', () => {
  const openChat = fn('openChat'), draw = fn('renderChatThread');
  assert.match(openChat, /const stillLive = typeof activeRealtimeListener === 'function' && activeRealtimeListener\.chatId === profileId && !activeRealtimeListener\.dead;/);
  assert.match(openChat, /if \(stillLive && [^\n]*activeRealtimeListener\.again\(\); return; \}/);
  assert.match(openChat, /if \(info\.partial\) currentMsgs\.forEach\(/, 'the saved chat stays until the server has answered');
  assert.match(draw, /const _here = hist\.filter\(m => \(Number\(m\.timestamp\) \|\| 0\) >= _firstBefore\);/, 'older ones that load above aren’t new');
  assert.match(fn('scamShieldHtml'), /\.matchedAt \|\| hist\.find/, 'the start of the chat isn’t the start of what is loaded'); assert.match(cfn('matchEntry'), /matchedAt: matchData\.createdAt\?\.toMillis/);
  const asked = []; const ctx = vm.createContext({ CHAT_PAGE: 60, _chatWindow: {}, _chatLoading: '', _chatPast: { ben: { more: true, oldest: 500 } }, appState: { currentChatId: 'ben' }, conversations: { ben: { messages: Array(100).fill({}) } },
    chatClearedAt: () => ctx.cleared || 0, loadChatPart: (...a) => { asked.push(a); ctx._chatLoading = 'ben'; }, renderChatThread() {} });
  ctx._chatLoadFailed = {}; vm.runInContext(app.match(/\nfunction hasOlderMessages\([^\n]*/)[0] + fn('loadEarlierMessages'), ctx);
  ctx.loadEarlierMessages(); assert.deepEqual(asked, [['ben', 'older']]); assert.equal(ctx._chatWindow.ben, 120);
  ctx.loadEarlierMessages(); assert.equal(asked.length, 1, 'once at a time'); assert.equal(ctx._chatWindow.ben, 120);
  ctx._chatLoading = ''; ctx.conversations.ben.messages = Array(200).fill({}); ctx.loadEarlierMessages(); assert.equal(asked.length, 1, 'enough is here to draw');
  ctx.conversations.ben.messages = Array(100).fill({}); ctx._chatLoadFailed.ben = Date.now(); ctx.loadEarlierMessages(true); assert.equal(asked.length, 1, 'it just failed: not again by itself'); ctx.loadEarlierMessages(); assert.equal(asked.length, 2, 'but on a tap');
  ctx.cleared = 500; assert.equal(ctx.hasOlderMessages('ben'), false, 'what is above was cleared');
});

test('an open plan further up than what is loaded is still asked about', () => {
  const ctx = vm.createContext({ conversations: { ben: { messages: [{ id: 'a' }, { id: 'linkup_1', here: true }] } }, _olderPlans: { ben: [{ id: 'linkup_1' }, { id: 'linkup_2' }] } });
  vm.runInContext(fnOf(read('linkup-view.js'))('linkupMessages'), ctx);
  assert.deepEqual(ctx.linkupMessages('ben').map(m => [m.id, Boolean(m.here)]), [['linkup_2', false], ['a', false], ['linkup_1', true]]); assert.equal(ctx.linkupMessages('cy').length, 0);
});

test('a quiet chat offers ideas: four days, both were talking, and never to someone left waiting twice', () => {
  const ls = new Map(), now = Date.now(); let reminders = true;
  const ctx = vm.createContext({ localStorage: { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) }, notifyKinds: () => ({ reminders }), isSampleProfileId: () => false, safeMessageId: (x) => x || null,
    escHtml: (s) => String(s).replace(/"/g, '&quot;').replace(/</g, '&lt;'), calculateCompatibility: () => ({ icebreakers: ['What is the last concert you went to?'] }), currentUser: {}, promptIcebreaker: (q) => q, window: {}, renderChatThread() {} });
  vm.runInContext("const QUIET_AFTER_MS = 4 * 24 * 3600 * 1000; const QUIET_CLOSED_KEY = 'hmbs_quiet_closed';" + ['quietClosed', 'quietChatHtml', 'closeQuietChat', 'chatEmptyStarters'].map(fn).join(''), ctx);
  const chat = (who, days, over = {}) => who.split('').map((w, i, all) => ({ id: 'q' + i, sender: w === 'm' ? 'me' : 'them', text: 't' + i, timestamp: now - days * DAY - (all.length - i) * 60000, ...over }));
  const html = (h) => ctx.quietChatHtml('ben', h, { prompts: [] });
  assert.match(html(chat('mtmtm', 6)), /quiet for 6 days[\s\S]*last concert/); assert.equal(html(chat('mtmtm', 6)).match(/chat-empty-ib-btn/g).length, 3);
  assert.equal(html(chat('mtmtm', 3)), ''); assert.equal(html(chat('mtmtmm', 6)), '', 'two of mine without an answer'); assert.equal(html(chat('mmm', 6)), ''); assert.equal(html(chat('mmt', 6)), ''); assert.notEqual(html(chat('mmtt', 6)), '');
  assert.equal(html(chat('mtmt', 6, { deleted: true })), ''); assert.equal(html([]), '');
  const said = chat('mtmtm', 6); said[0].text = 'What is the last concert you went to?'; assert.doesNotMatch(html(said), /concert/, 'not one that was asked before');
  assert.match(html(chat('mtmt', 40)), /quiet for a while/);
  ctx.closeQuietChat('q4'); assert.equal(html(chat('mtmtm', 6)), '', 'closed stays closed'); ls.clear(); reminders = false; assert.equal(html(chat('mtmtm', 6)), '', 'the Reminders switch');
});

// ── Delete for everyone, on the phone ──
test('delete for everyone: marked at once, wiped by the server, and tried again until it has answered', async () => {
  const ls = new Map(), sent = [], writes = []; let status = 0, full = false, uploaded = true; const timers = [];
  const ctx = vm.createContext({ localStorage: { getItem: k => ls.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); ls.set(k, v); }, removeItem: k => ls.delete(k) }, console: { warn() {} }, AbortController, BACKEND_URL: 'https://api', clearTimeout() {}, setTimeout: (f, ms) => { if (ms > 60000) timers.push(f); return 1; },
    window: { addEventListener() {} }, fbAuth: { currentUser: { uid: 'ada' } }, getBackendAuthHeaders: async () => ({}), fetch: async (u, o) => { sent.push([u, JSON.parse(o.body)]); if (!status) throw new Error('offline'); return { status }; },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } }, fbDb: { waitForPendingWrites: () => (uploaded ? Promise.resolve() : new Promise(() => {})), collection: () => ({ doc: () => ({ collection: () => ({ doc: (id) => ({ update: async (u) => { writes.push([id, u]); } }) }) }) }) } });
  const from = cfg.indexOf("const UNSEND_KEY ="); vm.runInContext(cfg.slice(from, cfg.indexOf('\n}', cfg.indexOf('async function deleteRealtimeMessage(')) + 2), ctx);
  const kept = () => JSON.parse(ls.get('hmbs_unsend') || '[]').map(u => u.messageId);
  assert.equal(await ctx.deleteRealtimeMessage('ada_ben', 'm1'), true); await wait(5);
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), [['m1', { deleted: true }]], 'both phones show the note; the words are the server’s to wipe'); assert.deepEqual(kept(), ['m1']); assert.equal(timers.length, 1);
  status = 503; await ctx.flushUnsends(); assert.deepEqual(kept(), ['m1']); status = 404; await ctx.flushUnsends(); assert.deepEqual(kept(), ['m1'], 'a server that isn’t up to date yet');
  await ctx.deleteRealtimeMessage('ada_ben', 'm2'); await wait(5); status = 200; ctx.fbAuth.currentUser.uid = 'cy'; await ctx.flushUnsends(); assert.deepEqual(kept(), ['m1', 'm2'], 'another account on this phone');
  ctx.fbAuth.currentUser.uid = 'ada'; await ctx.flushUnsends(); assert.deepEqual(kept(), []); assert.deepEqual(sent.at(-1), ['https://api/chats/unsend', { matchId: 'ada_ben', messageId: 'm2' }]); assert.equal(writes.length, 2);
  status = 0; await ctx.deleteRealtimeMessage('ada_ben', 'm3'); await wait(5); ls.set('hmbs_unsend', JSON.stringify([{ uid: 'ada', matchId: 'ada_ben', messageId: 'm3', at: Date.now() - 8 * DAY }]));
  await ctx.flushUnsends(); assert.deepEqual(kept(), []); assert.equal(writes.at(-1)[1].text, '', 'a week without the server: wiped from here');
  uploaded = false; const calls = sent.length; await ctx.deleteRealtimeMessage('ada_ben', 'm4'); await wait(5); assert.equal(sent.length, calls, 'still being sent itself: the server is asked after it'); assert.deepEqual(kept(), ['m4']);
  full = true; await ctx.deleteRealtimeMessage('ada_ben', 'm5'); await wait(5); assert.equal(writes.at(-1)[0], 'm5'); assert.equal(writes.at(-1)[1].text, '', 'no room to remember it: wiped from here');
  assert.match(cfn('listenToUserMatches'), /flushMessagePushes\(\); flushUnsends\(\);/, 'and at the next start');
});

// ── The server ──
const h = createHarness({ port: 3398 });
const { store, state, db } = h;
test.before(() => h.start()); test.after(() => h.stop()); test.beforeEach(() => h.reset());
function member(uid) { state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' }; state.authUsers[uid] = { uid, email: uid + '@example.com', emailVerified: true, metadata: { creationTime: new Date(0).toUTCString() } }; store.set('users/' + uid, { displayName: uid }); store.set('public_profiles/' + uid, { displayName: uid, active: true }); }
const post = (url, body, uid) => h.request ? h.request('POST', url, body, { Authorization: 'Bearer tok_' + uid }) : fetch(`http://127.0.0.1:3398${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_' + uid }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json() }));
const docs = (col) => [...store].filter(([k]) => k.startsWith(col + '/') && k.split('/').length === 2).map(([, v]) => v);
const ts = (ms) => ({ toMillis: () => ms });

test('unsend: only my own message, kept aside for 30 days, then wiped from the chat', async () => {
  for (const u of ['ada', 'bad', 'cy']) member(u); store.set('matches/ada_bad', { users: ['ada', 'bad'] });
  store.set('matches/ada_bad/messages/m1', { sender: 'bad', text: 'Send me money or else', deleted: true, replyTo: { text: 'hm' }, reactions: { x: ['ada'] }, timestamp: ts(1000) });
  for (const [who, match, msg, want] of [['ada', 'ada_bad', 'm1', 403], ['cy', 'ada_bad', 'm1', 400], ['bad', 'ada_bad', '../x', 400], ['bad', '', 'm1', 400], ['bad', 'ada_bad', 'gone', 200]]) assert.equal((await post('/chats/unsend', { matchId: match, messageId: msg }, who)).status, want, who + msg);
  assert.equal(docs('removed_messages').length, 0); assert.equal(store.get('matches/ada_bad/messages/m1').text, 'Send me money or else');
  for (let i = 0; i < 2; i++) assert.equal((await post('/chats/unsend', { matchId: 'ada_bad', messageId: 'm1' }, 'bad')).status, 200);
  const m = store.get('matches/ada_bad/messages/m1'); assert.deepEqual([m.deleted, m.text, m.replyTo, m.reactions, m.sender], [true, '', null, {}, 'bad']);
  Object.assign(store.get('matches/ada_bad/messages/m1'), { text: 'Just joking', deleted: false }); await post('/chats/unsend', { matchId: 'ada_bad', messageId: 'm1' }, 'bad');
  const [kept] = docs('removed_messages'); assert.equal(kept.message.text, 'Send me money or else', 'asked twice, the copy is still whole'); assert.ok(Math.abs(kept.expiresAtMs - Date.now() - 30 * DAY) < 60000);
  store.set('matches/ada_bad/messages/m2', { sender: 'bad', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/p.jpg', timestamp: ts(2000) }); await post('/chats/unsend', { matchId: 'ada_bad', messageId: 'm2' }, 'bad');
  store.set('matches/ada_bad/messages/m3', { sender: 'ada', text: 'No', timestamp: ts(3000) });
  // A report takes it along, in its place, and says it had been deleted.
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada'); const saved = docs('report_chats')[0].messages; assert.equal(r.status, 200);
  assert.deepEqual(saved.map(x => [x.by, x.kind, x.text, Boolean(x.removed)]), [['reported', 'text', 'Send me money or else', true], ['reported', 'photo', '', true], ['reporter', 'text', 'No', false]]);
  assert.match(read('admin.html'), /m\.removed \? "Deleted for everyone by the sender"/);
});

test('unsend: after 30 days it is never used; the chat can have ended; nobody can read the copies', async () => {
  for (const u of ['ada', 'bad']) member(u); store.set('matches/ada_bad', { users: ['ada', 'bad'] });
  const copy = (id, days) => store.set('removed_messages/ada_bad_' + id, { matchId: 'ada_bad', users: ['ada', 'bad'], message: { id, from: 'bad', kind: 'text', text: id, url: '', atMs: 5 }, expiresAtMs: Date.now() + days * DAY });
  copy('old', -1); copy('new', 1); store.set('matches/ada_bad/messages/new', { sender: 'bad', deleted: true, text: '', timestamp: ts(5) });
  await post('/matches/end', { partnerId: 'ada', action: 'unmatch' }, 'bad'); await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada');
  assert.deepEqual(docs('report_chats')[0].messages.map(m => m.text), ['new']);
  assert.doesNotMatch(read('firestore.rules'), /removed_messages/);
  const legal = read('legal-content.js'); assert.match(legal, /Messages you delete for everyone: they disappear from the chat on both phones right away\. We keep a copy for 30 days/);
});

// ── The nudge ──
const lagos = (hour, day = 4) => Date.UTC(2027, 0, day, hour - 1);
let clock, sent;
function setup() {
  h.reset(); sent = []; clock = lagos(12);
  const n = nudges.install({ db, now: () => clock, gist, whenText, memberName: (v, f) => v || f, hasVipLevel: () => false, sendPushToUser: async (uid, p) => { sent.push([uid, p.title, p.body, p.data]); } });
  for (const u of ['ada', 'ben', 'cy']) store.set('users/' + u, { displayName: u[0].toUpperCase() + u.slice(1) });
  return n;
}
// Who wrote, oldest first: 'aab' is Ada, Ada, Ben. The last one this long ago.
function chat(a, b, who, ago, over = {}) {
  const id = `${a}_${b}`, last = clock - ago; who.split('').forEach((w, i, all) => store.set(`matches/${id}/messages/m${i}`, { sender: w === 'a' ? a : b, text: 'Hi', timestamp: ts(last - (all.length - 1 - i) * 60000), ...over }));
  store.set('matches/' + id, { users: [a, b], lastMessage: 'Hi', lastSender: who.at(-1) === 'a' ? a : b, lastUpdated: ts(last), createdAt: ts(last - DAY) });
}
const FIVE = 5 * DAY + 20 * 60000;
const evening = () => { clock = lagos(18); };

test('a chat quiet for five days: a nudge to each in the evening, once, with ideas in the chat', async () => {
  const n = setup(); chat('ada', 'ben', 'abab', FIVE); await n.sweep(); assert.equal(sent.length, 0, 'not before the evening'); evening(); await n.sweep();
  assert.deepEqual(sent.map(s => [s[0], s[1]]).sort(), [['ada', 'Your chat with Ben has gone quiet'], ['ben', 'Your chat with Ada has gone quiet']]); assert.equal(sent[0][3].type, 'reminder'); assert.match(sent[0][2], /ideas in the chat/);
  for (let i = 0; i < 24 * 12; i++) { clock += HOUR; await n.sweep(); } assert.equal(sent.length, 2);
});

test('no nudge: never really talked, two messages unanswered, muted, cleared, switched off, night, or someone wrote', async () => {
  const quiet = async (what, who, set = () => {}, want = 0) => { const n = setup(); evening(); chat('ada', 'ben', who, FIVE); set(); await n.sweep(); assert.equal(sent.filter(s => s[0] === 'ada' && /quiet/.test(s[1])).length, want, what); };
  await quiet('as usual', 'abab', undefined, 1); await quiet('one answer only', 'aab'); await quiet('two of mine waiting', 'ababaa'); await quiet('one of mine waiting', 'ababa', undefined, 1);
  await quiet('muted', 'abab', () => store.set('users/ada', { mutedChats: { ben: -1 } })); await quiet('cleared', 'abab', () => store.set('users/ada', { clearedChats: { ben: clock } }));
  await quiet('switched off', 'abab', () => store.set('users/ada', { notify: { reminders: false } })); await quiet('the other account closed', 'abab', () => store.set('users/ben', { deletedAt: 1 }));
  await quiet('blocked', 'abab', () => store.set('matches/ada_ben', { ...store.get('matches/ada_ben'), blocked: true })); await quiet('a call since', 'abab', () => store.set('matches/ada_ben/messages/call', { sender: 'ben', isCall: true, timestamp: ts(clock - DAY) }));
  await quiet('night', 'abab', () => { clock = lagos(23); });
});

test('one chat reminder a day in all; a quiet nudge never stands in the way of a reply that is waiting', async () => {
  const mine = () => sent.filter(s => s[0] === 'ada').map(s => s[1]);
  let n = setup(); evening(); chat('ada', 'ben', 'abab', FIVE); chat('ada', 'cy', 'ab', 20 * HOUR + 20 * 60000); await n.sweep(); assert.deepEqual(mine(), ['Reply to Cy?']);
  n = setup(); evening(); chat('ada', 'ben', 'abab', FIVE); store.set('nudges/ada', { chats: { ben: clock - 4 * DAY } }); await n.sweep(); assert.deepEqual(mine(), [], 'reminded about this chat four days ago');
  // The nudge worked: Ben wrote, and Ada hasn't answered for twenty hours.
  n = setup(); evening(); chat('ada', 'ben', 'abab', FIVE); await n.sweep(); clock += 2 * DAY; chat('ada', 'ben', 'ababab', 20 * HOUR + 20 * 60000); await n.sweep();
  assert.deepEqual(mine(), ['Your chat with Ben has gone quiet', 'Reply to Ben?']);
});
