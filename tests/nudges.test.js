/* Release 212: like alerts, chats that are waiting, today's gist, link-up reminders, and the
   switches for them. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');
const nudges = require('../webhook-server/nudges');
const gist = require('../webhook-server/gist');
const { whenText } = require('../webhook-server/linkup');
const HOUR = 3600e3, DAY = 24 * HOUR;
// Monday 4 January 2027, at this hour in Lagos.
const lagos = (hour, day = 4) => Date.UTC(2027, 0, day, hour - 1);
const at = (ms) => ({ toMillis: () => ms });
const h = createHarness({ port: 3347 });
const { store, state, db } = h;
test.before(() => h.start()); test.after(() => h.stop());

let clock, sent;
function setup() {
  h.reset(); sent = []; clock = lagos(12);
  const n = nudges.install({ db, now: () => clock, gist, whenText, memberName: (v, f) => v || f, hasVipLevel: (u) => Boolean(u && u.gold),
    sendPushToUser: async (uid, p) => { sent.push([uid, p.title, p.body, p.data]); } });
  for (const u of ['ada', 'ben', 'cy', 'dan']) store.set('users/' + u, { displayName: u[0].toUpperCase() + u.slice(1) });
  for (const u of ['x', 'y']) store.set('public_profiles/' + u, { active: true });
  return n;
}
let count = 0;
const say = (id, sender, ms, over = {}) => store.set(`matches/${id}/messages/m${++count}`, { sender, text: 'Hi', timestamp: at(ms), ...over });
const titles = (uid) => sent.filter(s => s[0] === uid).map(s => s[1]);

test('quiet hours: 9 pm to 9 am in Lagos, and what falls in them waits for the morning', () => {
  assert.equal(nudges.isQuiet(lagos(20)), false); assert.equal(nudges.isQuiet(lagos(21)), true); assert.equal(nudges.isQuiet(lagos(3)), true); assert.equal(nudges.isQuiet(lagos(9)), false);
  assert.equal(nudges.awake(lagos(12)), lagos(12)); assert.equal(nudges.awake(lagos(3)), lagos(9)); assert.equal(nudges.awake(lagos(23)), lagos(9, 5));
});

test('a like is told at once, without saying who; the next ones wait, and never at night', async () => {
  const n = setup();
  assert.equal(await n.liked('ada', 'x', false), 'sent');
  assert.deepEqual(sent, [['ada', 'Someone likes you', 'They could be in your Discover. Like them back and it’s a match.', { type: 'new_like' }]]);
  clock += HOUR; assert.equal(await n.liked('ada', 'x', false), 'later'); assert.equal(await n.liked('ada', 'y', true), 'later'); assert.equal(sent.length, 1);
  await n.sweep(); assert.equal(sent.length, 1, 'not before eight hours are up');
  clock = lagos(20) + 1; await n.sweep();
  assert.deepEqual(titles('ada'), ['Someone likes you', 'Someone sent you a Super Like']);
  await n.sweep(); assert.equal(sent.length, 2, 'once');
  clock = lagos(20) + HOUR * 2; await n.liked('ada', 'x', false); clock = lagos(5, 5); await n.sweep(); assert.equal(sent.length, 2);
  store.set('swipes/s', { fromUserId: 'ada', toUserId: 'x', action: 'like', timestamp: at(clock) });
  clock = lagos(9, 5) + 1; await n.sweep(); assert.equal(sent.length, 2, 'they answered it meanwhile');
  clock = lagos(22, 5); await n.liked('ada', 'x', false); store.set('public_profiles/y', { active: false }); await n.liked('ada', 'y', false); store.set('swipes/s', { fromUserId: 'ada', toUserId: 'x', action: 'pass', timestamp: at(clock + 1) });
  clock = lagos(9, 6) + 1; await n.sweep(); assert.equal(sent.filter(s => s[0] === 'ada').length, 2, 'one passed on, the other account closed');
  store.set('users/ben', { displayName: 'Ben', gold: true }); await n.liked('ben', 'x', false); assert.equal(sent.at(-1)[2], 'Open Likes you to see who.');
});

test('no like alert when it is switched off, for a closed or suspended account, or while they are in the app', async () => {
  const n = setup();
  store.set('users/ada', { notify: { likes: false } }); store.set('users/ben', { suspended: true }); store.set('users/cy', { deletedAt: 1 });
  store.set('presence/dan', { isOnline: true, lastSeen: at(clock - 30e3) });
  for (const u of ['ada', 'ben', 'cy', 'dan', 'nobody']) assert.equal(await n.liked(u, 'x', false), 'no', u);
  assert.equal(sent.length, 0);
});

test('two servers at once send one alert', async () => {
  const n = setup(); await n.liked('ada', 'x', false); clock += HOUR; await n.liked('ada', 'x', false); clock = lagos(20) + 1; sent = [];
  await Promise.all([n.sweep(), n.sweep()]); assert.equal(sent.length, 1);
});

test('a chat nobody answered for 20 hours, and a match nobody has written to: one reminder a day, once a week each', async () => {
  const n = setup(); const T = clock - 20 * HOUR - 10 * 60e3;
  store.set('matches/ada_ben', { users: ['ada', 'ben'], lastMessage: 'Hey, how was work?', lastSender: 'ben', lastUpdated: at(T), createdAt: at(T - 5 * DAY) });
  store.set('matches/ada_cy', { users: ['ada', 'cy'], createdAt: at(T) });
  store.set('matches/ada_dan', { users: ['ada', 'dan'], lastMessage: 'Missed voice call', lastSender: 'dan', lastUpdated: at(T), createdAt: at(T - DAY) });
  say('ada_ben', 'ben', T); say('ada_dan', 'dan', T);
  await n.sweep();
  assert.deepEqual(titles('ada'), ['Reply to Ben?'], 'the reply comes before the hello, and a call isn’t something to answer');
  assert.deepEqual(sent.find(s => s[0] === 'ada')[3], { type: 'reminder', fromUserId: 'ben' });
  assert.deepEqual(titles('cy'), ['Say hello to Ada']); assert.deepEqual(titles('ben'), [], 'the one who wrote hears nothing'); assert.deepEqual(titles('dan'), []);
  sent = []; await n.sweep(); assert.equal(sent.length, 0);
  // Two days later ben writes again, unanswered: the same chat waits a week, another one doesn't.
  clock += 2 * DAY; const T2 = clock - 20 * HOUR - 60e3;
  store.set('matches/ada_ben', { ...store.get('matches/ada_ben'), lastUpdated: at(T2) }); await n.sweep(); assert.deepEqual(titles('ada'), []);
  clock += HOUR; const T3 = clock - 20 * HOUR - 60e3;
  store.set('matches/ada_dan', { ...store.get('matches/ada_dan'), lastMessage: 'Hi', lastUpdated: at(T3) }); say('ada_dan', 'dan', T3); await n.sweep(); assert.deepEqual(titles('ada'), ['Reply to Dan?']);
});

test('messages that came in the evening are reminded of in the morning, several in one', async () => {
  const n = setup(); await n.sweep(); // noon: the sweep has got this far
  const M = (id, who, ms) => store.set('matches/' + id, { users: id.split('_'), lastMessage: 'Hi', lastSender: who, lastUpdated: at(ms), createdAt: at(ms - DAY) }) && say(id, who, ms);
  M('ada_ben', 'ben', lagos(23)); M('ada_cy', 'cy', lagos(2, 5)); M('ada_dan', 'dan', lagos(3, 5));
  clock = lagos(23, 5); await n.sweep(); assert.equal(sent.length, 0, 'not at night');
  clock = lagos(9, 6) + 1; await n.sweep();
  assert.deepEqual(sent.map(s => s.slice(0, 3)), [['ada', '3 chats are waiting for you', 'From Ben, Cy and 1 more.']]); assert.deepEqual(sent[0][3], { type: 'chats_waiting' });
});

test('they answered with a call, or called without writing: nobody is told off for it', async () => {
  const n = setup(); const T = clock - 20 * HOUR - 60e3;
  store.set('matches/ada_ben', { users: ['ada', 'ben'], lastMessage: 'Call me', lastSender: 'ben', lastUpdated: at(T), createdAt: at(T - DAY) });
  say('ada_ben', 'ben', T); say('ada_ben', 'ada', T + 60e3, { isCall: true });
  store.set('matches/cy_dan', { users: ['cy', 'dan'], createdAt: at(T) }); say('cy_dan', 'cy', T + 60e3, { isCall: true });
  await n.sweep(); assert.deepEqual(sent, []);
});

test('a chat that comes up after today’s reminder is kept for tomorrow, if it is still waiting then', async () => {
  const n = setup(); clock = lagos(9) + 1;
  const M = (id, who, ms) => store.set('matches/' + id, { users: id.split('_'), lastMessage: 'Hi', lastSender: who, lastUpdated: at(ms), createdAt: at(ms - DAY) }) && say(id, who, ms);
  M('ada_ben', 'ben', clock - 20 * HOUR - 60e3); M('ada_cy', 'cy', clock - 18 * HOUR); M('ada_dan', 'dan', clock - 18 * HOUR);
  await n.sweep(); clock += 3 * HOUR; await n.sweep(); assert.deepEqual(titles('ada'), ['Reply to Ben?']);
  say('ada_dan', 'ada', clock); // answered meanwhile
  clock = lagos(9, 5) + 1; await n.sweep(); assert.deepEqual(titles('ada'), ['Reply to Ben?', 'Reply to Cy?']);
  clock = lagos(9, 6) + 1; await n.sweep(); assert.equal(sent.length, 2);
});

test('no reminder for a muted or cleared chat, one with a closed account, or when reminders are off', async () => {
  const n = setup(); const T = clock - 20 * HOUR - 60e3;
  const M = (one, two) => store.set(`matches/${one}_${two}`, { users: [one, two], lastMessage: 'Hi', lastSender: two, lastUpdated: at(T), createdAt: at(T - DAY) }) && say(`${one}_${two}`, two, T);
  M('ada', 'ben'); M('ada', 'cy'); M('ada', 'dan'); M('ben', 'cy');
  store.set('users/ada', { displayName: 'Ada', mutedChats: { ben: -1 }, clearedChats: { cy: T } }); store.set('users/dan', { deletedAt: 1 }); store.set('users/ben', { notify: { reminders: false } });
  await n.sweep(); assert.deepEqual(sent, []);
});

test('today’s gist goes out once, at 6 pm, to people who have been answering and haven’t yet today', async () => {
  const n = setup(); clock = lagos(17); await n.sweep(); clock = lagos(18) + 60e3;
  const day = gist.dayOf(clock);
  const said = (uid, d) => store.set(`gist_answers/${d}_${uid}`, { uid, day: d });
  said('ada', day - 1); said('ben', day - 1); said('ben', day); said('cy', day - 5); said('dan', day - 2); store.set('users/dan', { notify: { gist: false } });
  await n.sweep(); await n.sweep();
  assert.deepEqual(sent, [['ada', 'Today’s gist is up', gist.questionFor(day), { type: 'gist_today' }]]);
});

test('a link-up both said yes to is reminded of three hours before, unless it was called off', async () => {
  const n = setup(); const when = lagos(17);
  const yes = (id, over = {}) => { store.set(`matches/ada_ben/messages/${id}`, { linkup: { what: 'Suya', place: 'Yaba', atMs: when, in: ['ada', 'ben'], state: 'open', ...over } }); };
  store.set('matches/ada_ben', { users: ['ada', 'ben'] });
  await db.runTransaction(async tx => { for (const messageId of ['linkup_a', 'linkup_b']) n.plan(tx, { matchId: 'ada_ben', messageId, users: ['ada', 'ben'], atMs: when }); n.plan(tx, { matchId: 'ada_ben', messageId: 'soon', users: ['ada', 'ben'], atMs: clock + 2 * HOUR }); });
  assert.equal([...store.keys()].filter(k => k.startsWith('linkup_due/')).length, 2, 'less than three hours away: no reminder needed');
  yes('linkup_a'); yes('linkup_b', { state: 'off' });
  await n.sweep(); assert.equal(sent.length, 0);
  clock = lagos(14); await n.sweep(); await n.sweep();
  assert.deepEqual(sent.map(s => s.slice(0, 3)), [['ada', '5 pm: link-up with Ben', 'Suya, Yaba. Meet in public and tell a friend where you’ll be.'], ['ben', '5 pm: link-up with Ada', 'Suya, Yaba. Meet in public and tell a friend where you’ll be.']]);
});

test('through the real server: a new like alerts once, a repeat, a pass or a match doesn’t', async () => {
  h.reset();
  for (const uid of ['ada', 'ben']) { store.set('users/' + uid, { displayName: uid }); store.set('public_profiles/' + uid, { displayName: uid, active: true }); state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true }; state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true }; store.set(`fcm_tokens/${uid}/tokens/t`, { token: uid, platform: 'android' }); }
  const swipe = (who, to, action) => h.request('POST', '/swipes/record', { targetUserId: to, action }, { Authorization: 'Bearer tok-' + who });
  const told = () => [...store.entries()].filter(([k]) => k === 'nudges/ben').map(([, v]) => Boolean(v.likeAtMs || v.likeDueAtMs));
  assert.equal((await swipe('ada', 'ben', 'pass')).status, 200); await new Promise(r => setTimeout(r, 30)); assert.deepEqual(told(), []);
  assert.equal((await swipe('ada', 'ben', 'like')).status, 200); await new Promise(r => setTimeout(r, 30)); assert.deepEqual(told(), [true]);
  store.delete('nudges/ben'); await swipe('ada', 'ben', 'like'); await new Promise(r => setTimeout(r, 30)); assert.deepEqual(told(), [], 'the same like sent again');
  const back = await swipe('ben', 'ada', 'like'); assert.equal(back.json.matched, true); await new Promise(r => setTimeout(r, 30)); assert.equal(store.has('nudges/ada'), false, 'a match has its own notification');
});

test('the switches are kept on the account, and "Your turn" shows only for a message waiting over an hour', () => {
  const app = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
  const fn = (name) => { const i = app.search(new RegExp(`function ${name}\\(`)); assert.ok(i > 0, name); return app.slice(i, app.indexOf('\n}', i) + 2) + '\n'; };
  const mem = new Map(), wrote = [], row = {};
  const ctx = vm.createContext({ window: {}, localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }, document: { getElementById: () => row }, fbAuth: { currentUser: { uid: 'ada' } },
    fbDb: { collection: () => ({ doc: () => ({ set: (v) => { wrote.push(v); return Promise.resolve(); } }) }) }, showToast() {}, mutedChatIds: new Set(['m']), archivedChatIds: new Set() });
  const i = app.indexOf('const NOTIFY_KINDS'); vm.runInContext(app.slice(i, app.indexOf('];', i) + 2) + "\nfunction notifyKinds() { try { return JSON.parse(localStorage.getItem('hmbs_notify') || '{}') || {}; } catch (_) { return {}; } }\n" + ['saveNotifyKinds', 'setNotifyKind', 'isMyTurn', 'messageTimeMs'].map(fn).join(''), ctx);
  ctx.setNotifyKind('likes', false); assert.deepEqual(JSON.parse(JSON.stringify(wrote)), [{ notify: { likes: false } }]); assert.equal(row.textContent, '1 switched off'); assert.equal(ctx.notifyKinds().likes, false);
  ctx.setNotifyKind('likes', true); assert.deepEqual(JSON.parse(mem.get('hmbs_notify')), {}); assert.equal(nudges.wants({ notify: { likes: true } }, 'likes'), true); assert.equal(nudges.wants(null, 'news'), true);
  const old = Date.now() - 2 * HOUR, them = { sender: 'them', timestamp: old };
  assert.equal(ctx.isMyTurn({ id: 'b' }, them, null), true); assert.equal(ctx.isMyTurn({ id: 'm' }, them, null), false, 'muted');
  assert.equal(ctx.isMyTurn({ id: 'b' }, { sender: 'me', timestamp: old }, null), false); assert.equal(ctx.isMyTurn({ id: 'b' }, { ...them, timestamp: Date.now() }, null), false); assert.equal(ctx.isMyTurn({ id: 'b' }, { ...them, isCall: true }, null), false); assert.equal(ctx.isMyTurn({ id: 'b' }, undefined, null), false);
  assert.match(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8'), /"gist_today", "padi_note", "new_like", "chats_waiting"/);
});
