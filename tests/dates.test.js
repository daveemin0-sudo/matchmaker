/* Release 216: "Are you safe?" sent by the server with the app closed, and "Did you meet?". */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');
const dateCheck = require('../webhook-server/date-check');
const nudges = require('../webhook-server/nudges');
const gist = require('../webhook-server/gist');
const { whenText } = require('../webhook-server/linkup');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const h = createHarness({ port: 3396 });
const { store, state, db } = h;
test.before(() => h.start()); test.after(() => h.stop());

// ── The server's check-in, on a clock of our own ──
let clock, sent, push;
function server() { // another one each time it "restarts": nothing but the database is shared
  const routes = {};
  const s = dateCheck.install({ post: (p, a, run) => { routes[p] = run; } }, { db, requireAuth: null, limited: async () => true, now: () => clock,
    sendPushToUser: async (uid, p) => { const r = await push(uid, p); sent.push([uid, p.title, p]); return r; } });
  s.say = async (uid, body) => { let status = 200, json; await routes['/date-check']({ user: { uid }, body }, { status(n) { status = n; return this; }, json(j) { json = j; return this; } }); return { status, ...json }; };
  return s;
}
const ok = async () => ({ devices: 1, sent: 1 });
const check = (uid = 'ada', id = uid === 'ada' ? 'a1' : 'b1') => store.get(`date_checks/${uid}_${id}`);
test.beforeEach(() => { h.reset(); clock = Date.UTC(2027, 0, 2, 21); sent = []; push = ok; });

test('asked at its time and twice more in half an hour, then never again', async () => {
  const s = server(), T = clock + HOUR;
  store.set('fcm_tokens/ada/tokens/t', { token: 'x' });
  assert.deepEqual(await s.say('ada', { id: 'a1', atMs: T, seq: 1 }), { status: 200, success: true, atMs: T, devices: 1 });
  await s.sweep(); assert.equal(sent.length, 0);
  clock = T; await s.sweep(); await s.sweep(); assert.equal(sent.length, 1, 'once');
  clock = T + 9 * MIN; await s.sweep(); assert.equal(sent.length, 1);
  clock = T + 10 * MIN; await s.sweep(); assert.equal(sent.length, 2);
  clock = T + 30 * MIN; await s.sweep(); assert.equal(sent.length, 3);
  for (let i = 1; i < 30; i++) { clock = T + 30 * MIN + i * HOUR; await s.sweep(); }
  assert.equal(sent.length, 3); assert.equal(check(), undefined, 'nothing is kept after a day');
  for (const [, title, p] of sent) { assert.doesNotMatch(title + p.body, /date|safe|match|help|friend|call/i, 'nothing that gives it away'); assert.equal(p.data.type, 'date_check'); assert.equal(p.urgent, true); assert.equal(p.ttlSeconds, 12 * 3600); }
});

test('only the time is kept: no place, name or friend', async () => {
  await server().say('ada', { id: 'a1', atMs: clock + HOUR, seq: 1, place: 'Cafe Neo', partnerName: 'Tolu', friendPhone: '0803' });
  assert.deepEqual(Object.keys(check()).sort(), ['asks', 'atMs', 'dueAtMs', 'fails', 'id', 'seq', 'uid']);
});

test('"I’m safe" stops it, and a late copy of the plan can’t start it again', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T, seq: 1 }); clock = T; await s.sweep();
  await s.say('ada', { id: 'a1', atMs: 0, seq: 5 });
  assert.equal((await s.say('ada', { id: 'a1', atMs: T, seq: 2 })).atMs, 0);
  for (let i = 0; i < 60; i += 5) { clock = T + i * MIN; await s.sweep(); }
  assert.equal(sent.length, 1);
  clock = T + 2 * DAY; await s.sweep(); assert.equal(check(), undefined);
});

test('a phone’s newest word wins, and two phones with a plan each are both asked', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T + HOUR, seq: 2 });
  assert.equal((await s.say('ada', { id: 'a1', atMs: T, seq: 1 })).atMs, T + HOUR);
  await s.say('ada', { id: 'a2', atMs: T, seq: 9 }); await s.say('ada', { id: 'a3', atMs: 0, seq: 9 });
  clock = T; await s.sweep(); assert.equal(sent.length, 1); await s.say('ada', { id: 'a2', atMs: 0, seq: 10 });
  clock = T + HOUR; await s.sweep(); assert.equal(sent.length, 2, 'the other phone’s plan is still on');
});

test('answered on a phone without the plan: it is about what was asked then, never a later plan', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T, seq: clock }); await s.say('ada', { id: 'a2', atMs: T + DAY, seq: clock }); clock = T; await s.sweep();
  assert.equal((await s.say('ada', { id: '', atMs: T + HOUR, seq: T + MIN })).atMs, T + HOUR); assert.equal(check().atMs, T + HOUR); assert.equal(check('ada', 'a2').atMs, T + DAY);
  clock = T + HOUR; await s.sweep(); await s.say('ada', { id: '', atMs: 0, seq: clock }); assert.ok(check().doneAtMs); assert.equal(check('ada', 'a2').doneAtMs, undefined);
  // Said with no network after that date, and heard only when the next one is planned.
  await s.say('ada', { id: 'a1', atMs: T + 2 * DAY, seq: clock + 5 }); await s.say('ada', { id: '', atMs: 0, seq: clock + MIN }); assert.equal(check().doneAtMs, undefined); assert.equal(check().atMs, T + 2 * DAY);
  assert.equal((await s.say('ben', { id: '', atMs: clock + HOUR, seq: clock })).atMs, 0);
});

test('a phone moves its own plan after another one did, whatever the other phone’s clock says', async () => {
  const s = server(), T = clock + HOUR; await s.say('ada', { id: 'a1', atMs: T, seq: clock }); clock = T; await s.sweep();
  await s.say('ada', { id: '', atMs: T + HOUR, seq: clock + 9 * MIN }); assert.equal((await s.say('ada', { id: 'a1', atMs: T + 2 * HOUR, seq: clock + MIN })).atMs, T + 2 * HOUR);
});

test('"still out" starts the asking over at the new time', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T, seq: 1 }); clock = T; await s.sweep();
  await s.say('ada', { id: 'a1', atMs: T + HOUR, seq: 2 });
  clock = T + 59 * MIN; await s.sweep(); assert.equal(sent.length, 1);
  for (const m of [60, 70, 90, 120]) { clock = T + m * MIN; await s.sweep(); } assert.equal(sent.length, 4);
});

test('a server that stops halfway: the next one asks again', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T, seq: 1 }); clock = T;
  push = () => new Promise(() => {}); // it stops here, with the ask claimed and never sent
  s.sweep(); await new Promise(r => setTimeout(r, 20));
  push = ok; const next = server();
  await next.sweep(); assert.equal(sent.length, 0, 'claimed, so two servers never both send it');
  clock = T + 2 * MIN; await next.sweep(); assert.equal(sent.length, 1);
});

test('a server that was down at the time asks when it is back, but not a day later', async () => {
  const s = server(), T = clock + HOUR;
  await s.say('ada', { id: 'a1', atMs: T, seq: 1 }); await s.say('ben', { id: 'b1', atMs: T - 23 * HOUR, seq: 1 });
  clock = T + 3 * HOUR; await server().sweep();
  assert.deepEqual(sent.map(x => x[0]), ['ada']); assert.equal(check('ben'), undefined);
});

test('two servers at once ask once', async () => {
  const a = server(), b = server(); await a.say('ada', { id: 'a1', atMs: clock + 1, seq: 1 }); clock += 2;
  await Promise.all([a.sweep(), b.sweep()]); assert.equal(sent.length, 1);
});

test('a send that fails is tried again soon; a person with no phone to send to is asked three times all the same', async () => {
  const s = server(), T = clock + HOUR; await s.say('ada', { id: 'a1', atMs: T, seq: 1 }); clock = T;
  push = async () => ({ devices: 1, sent: 0 }); await s.sweep(); assert.equal(check().asks, 0);
  push = async () => { sent.push(['boom']); throw new Error('no network'); }; clock += MIN; await s.sweep(); assert.equal(check().asks, 0);
  push = ok; sent = []; clock += 2 * MIN; await s.sweep(); assert.equal(sent.length, 1); assert.equal(check().asks, 1);
  push = async () => ({ devices: 0, sent: 0 }); clock += 10 * MIN; await s.sweep(); assert.equal(check().asks, 2);
});

test('one answered while it was being sent stays answered', async () => {
  const s = server(); await s.say('ada', { id: 'a1', atMs: clock + 1, seq: 1 }); clock += 2;
  push = async () => { await s.say('ada', { id: 'a1', atMs: 0, seq: 2 }); return { devices: 1, sent: 1 }; };
  await s.sweep(); assert.ok(check().doneAtMs);
});

test('being blocked, unmatched or called off by the other person doesn’t stop it, nor does the Reminders switch', async () => {
  const s = server(); store.set('users/ada', { notify: { reminders: false } }); store.set('blocks/tolu_ada', { blockedBy: 'tolu' });
  await s.say('ada', { id: 'a1', atMs: clock + 1, seq: 1 }); clock += 2; await s.sweep(); assert.equal(sent.length, 1);
  assert.doesNotMatch(read('webhook-server/linkup.js') + read('webhook-server/nudges.js'), /date_checks/);
  assert.match(read('webhook-server/index.js'), /dateChecks\.forget\(uid\)/, 'and it goes with the account');
});

test('what it refuses', async () => {
  const s = server();
  for (const b of [{}, { id: '../x', atMs: clock, seq: 1 }, { id: 'a', atMs: 'x', seq: 1 }, { id: 'a', atMs: clock + 90 * DAY, seq: 1 }, { id: 'a', atMs: clock - 2 * DAY, seq: 1 }, { id: 'a', atMs: clock }]) assert.equal((await s.say('ada', b)).status, 400, JSON.stringify(b));
});

test('through the real server: needs an account, and the push wakes the phone and lasts 12 hours', async () => {
  state.idTokens['tok-ada'] = { uid: 'ada', email: 'a@example.com', email_verified: true }; state.authUsers.ada = { uid: 'ada', email: 'a@example.com', disabled: false, emailVerified: true };
  store.set('users/ada', { displayName: 'Ada' });
  assert.equal((await h.request('POST', '/date-check', { id: 'a1', atMs: Date.now() + HOUR, seq: 1 })).status, 401);
  const r = await h.request('POST', '/date-check', { id: 'a1', atMs: Date.now() + HOUR, seq: 1 }, { Authorization: 'Bearer tok-ada' });
  assert.equal(r.status, 200); assert.equal(r.json.devices, 0);
  const src = read('webhook-server/index.js');
  assert.match(src, /ttlSeconds > 0 \? \{ ttl: ttlSeconds \* 1000 \}/); assert.match(src, /Urgency: isIncomingCall \|\| urgent/); assert.match(src, /setInterval\(dateChecks\.sweep, 60 \* 1000\)/);
});

// ── "Did you meet?" ──
const lid = 'linkup_' + 'a'.repeat(24);
function met(hour, over = {}) { // a date at this hour on Saturday 2 January 2027 in Lagos
  const at = Date.UTC(2027, 0, 2, hour - 1); clock = at - 5 * HOUR;
  const n = nudges.install({ db, now: () => clock, gist, whenText, memberName: (v, f) => v || f, hasVipLevel: () => false, sendPushToUser: async (uid, p) => { sent.push([uid, p.title, p.body, p.data]); } });
  store.set('users/ada', { displayName: 'Ada' }); store.set('users/ben', { displayName: 'Ben' });
  store.set('matches/ada_ben', { users: ['ada', 'ben'] });
  store.set(`matches/ada_ben/messages/${lid}`, { text: 'Link-up', linkup: { what: 'Suya', place: 'Yaba', atMs: at, in: ['ada', 'ben'], state: 'open', ...over } });
  return { n, at, plan: () => db.runTransaction(async tx => n.plan(tx, { matchId: 'ada_ben', messageId: lid, users: ['ada', 'ben'], atMs: at })) };
}
const asks = () => sent.filter(s => /meet\?/.test(s[1]));

test('asked at 11 the next morning, each alone, once', async () => {
  const m = met(19); await m.plan();
  clock = Date.UTC(2027, 0, 3, 9, 50); await m.n.sweep(); assert.equal(asks().length, 0);
  clock = Date.UTC(2027, 0, 3, 10, 1); await Promise.all([m.n.sweep(), m.n.sweep()]);
  assert.deepEqual(asks().map(s => [s[0], s[1]]).sort(), [['ada', 'Did you and Ben meet?'], ['ben', 'Did you and Ada meet?']]);
  assert.match(asks()[0][2], /won’t see your answer/); assert.equal(asks()[0][3].type, 'reminder');
  await m.n.sweep(); assert.equal(asks().length, 2);
  assert.equal(nudges.metAskAt(Date.UTC(2027, 0, 3, 1)), Date.UTC(2027, 0, 3, 10), 'a 2 am date belongs to the night before');
});

test('not asked when it was called off, replaced, deleted, unmatched or blocked, switched off, or already answered', async () => {
  const day = async (change) => { h.reset(); sent = []; const m = met(19); await m.plan(); change(); clock = Date.UTC(2027, 0, 3, 11); await m.n.sweep(); return asks().map(s => s[0]).sort(); };
  const card = (over, out = {}) => () => { const k = `matches/ada_ben/messages/${lid}`, c = store.get(k); store.set(k, { ...c, ...out, linkup: { ...c.linkup, ...over } }); };
  assert.deepEqual(await day(card({ state: 'off' })), []); assert.deepEqual(await day(card({ state: 'moved' })), []); assert.deepEqual(await day(card({}, { deleted: true })), []);
  assert.deepEqual(await day(() => store.delete('matches/ada_ben')), []); assert.deepEqual(await day(() => store.set('blocks/ben_ada', { blockedBy: 'ben' })), []);
  assert.deepEqual(await day(() => store.set('users/ada', { displayName: 'Ada', notify: { reminders: false } })), ['ben']);
  assert.deepEqual(await day(() => store.set('users/ada', { displayName: 'Ada', met: { [lid]: { met: 'no' } } })), ['ben']);
  assert.deepEqual(await day(() => store.set('users/ada', { suspended: true })), []);
});

test('an answer is kept on their own account only', async () => {
  const m = met(19, { atMs: Date.now() - DAY });
  for (const uid of ['ada', 'ben', 'eve']) { state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true }; state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true }; }
  store.set('users/eve', { displayName: 'Eve' });
  const say = (who, to, b) => h.request('POST', '/linkup/met', { to, id: lid, ...b }, { Authorization: 'Bearer tok-' + who });
  const before = JSON.stringify([store.get(`matches/ada_ben/messages/${lid}`), store.get('matches/ada_ben'), store.get('users/ben')]), pushes = state.pushes.length;
  assert.equal((await say('ada', 'ben', { met: 'yes', again: 'no' })).status, 200);
  assert.deepEqual([store.get('users/ada').met[lid].met, store.get('users/ada').met[lid].again, store.get('users/ada').met[lid].with], ['yes', 'no', 'ben']);
  assert.equal(JSON.stringify([store.get(`matches/ada_ben/messages/${lid}`), store.get('matches/ada_ben'), store.get('users/ben')]), before, 'the other person’s side is untouched'); assert.equal(state.pushes.length, pushes);
  await say('ada', 'ben', { met: 'no' }); assert.equal('again' in store.get('users/ada').met[lid], false);
  assert.equal((await say('eve', 'ben', { met: 'yes' })).status, 403); assert.equal((await say('ada', 'ben', { met: 'no', again: 'yes' })).status, 400); assert.equal((await say('ada', 'ben', { met: 'maybe' })).status, 400);
  const k = `matches/ada_ben/messages/${lid}`; store.set(k, { linkup: { ...m && store.get(k).linkup, atMs: Date.now() + HOUR } }); assert.equal((await say('ada', 'ben', { met: 'yes' })).json.code, 'not_yet');
  assert.match(read('firestore.rules'), /match \/users\/\{userId\} \{[\s\S]{0,300}allow read: if authed\(\) && request\.auth\.uid == userId;/);
  assert.doesNotMatch(read('webhook-server/index.js'), /\bmet:/, 'never copied to the public profile');
});

// ── The phone ──
const app = read('script.js');
const fn = (name) => app.match(new RegExp(`\\n((?:async )?function ${name}\\((?:[^\\n]*\\}(?=\\n)|[\\s\\S]*?\\n\\}(?=\\n)))`))[1];
const line = (re) => app.match(re)[0];
function phone({ perm = 'granted', answer } = {}) {
  const kept = new Map(), said = [], toasts = [], box = {
    localStorage: { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) },
    fbAuth: { currentUser: { uid: 'ada' } }, currentUser: {}, notifPermission: () => perm, newLinkupId: (() => { let i = 0; return () => 'id' + ++i; })(),
    document: { visibilityState: 'visible', addEventListener: (t, f) => { box.back = f; } }, navigator: {}, asked: [],
    gistRequest: async (m, p, b) => { said.push(b); return answer(b); }, showToast: t => toasts.push(t), closeSheetDialog() {}, showDateCheckIn() { box.shown = (box.shown || 0) + 1; }, confirmDialog: async (o) => { box.asked.push(o.message); return false; },
    setTimeout: (f, ms) => { if (ms === 15000) return 0; if (ms === 600) { f(); return 0; } box.timer = f; return 1; }, clearTimeout() {}, Date, Math, Number, JSON, Promise, String, console
  };
  vm.createContext(box);
  vm.runInContext([line(/var DATE_PLAN_KEY = .*/), line(/var _datePlanTimer = .*/), line(/var _dateSync = .*/), ...['_datePlanStoreKey', 'getDatePlan', '_saveDatePlan', '_dateSyncKey', '_datePhoneId', '_readDateSync', 'sayDateCheck', '_clearDateNotices', '_tellDateServer', 'syncDateCheck', 'dateCheckReach', 'dateCheckWords', '_fmtDateTime', 'markDateSafe', 'extendDateCheckIn', 'scheduleDateCheckIn'].map(fn)].join('\n'), box);
  return { box, kept, said, toasts, run: (c) => vm.runInContext(c, box), rest: () => new Promise(r => setTimeout(r, 10)) };
}
const yes = async (b) => ({ ok: true, status: 200, atMs: b.atMs, devices: 1 });
const PLAN = (ms) => `_saveDatePlan({ partnerId: 'ben', place: 'Yaba', friendPhone: '0803', startAt: ${Date.now() + ms - HOUR}, checkInAt: ${Date.now() + ms} })`;

test('the phone tells the server only the time, and promises only what is true', async () => {
  const p = phone({ answer: yes }); p.run(PLAN(3 * HOUR)); await p.rest();
  assert.equal(p.said.length, 1); assert.deepEqual(Object.keys(p.said[0]).sort(), ['atMs', 'id', 'seq']);
  assert.equal(p.run('dateCheckReach(getDatePlan())'), 'yes'); assert.match(p.run('dateCheckWords(getDatePlan())'), /even if the app is closed/);
  p.run('syncDateCheck()'); await p.rest(); assert.equal(p.said.length, 1, 'said once');
  const off = phone({ perm: 'denied', answer: yes }); off.run(PLAN(HOUR)); await off.rest(); assert.match(off.run('dateCheckWords(getDatePlan())'), /only ask on .* if the app is open/);
  const none = phone({ answer: async b => ({ ok: true, atMs: b.atMs, devices: 0 }) }); none.run(PLAN(HOUR)); await none.rest(); assert.equal(none.run('dateCheckReach(getDatePlan())'), 'off');
});

test('no network: it says so, keeps the newest word, and says it when it can', async () => {
  let up = false; const p = phone({ answer: async b => { if (!up) throw new Error('offline'); return yes(b); } });
  p.run(PLAN(3 * HOUR)); await p.rest();
  assert.equal(p.run('dateCheckReach(getDatePlan())'), 'waiting'); assert.match(p.run('dateCheckWords(getDatePlan())'), /couldn’t reach our server/);
  p.run('markDateSafe()'); await p.rest(); assert.equal(p.run('getDatePlan()'), null);
  up = true; p.said.length = 0; await p.run('syncDateCheck()'); await p.rest();
  assert.equal(p.said.length, 1); assert.equal(p.said[0].atMs, 0, 'only "safe" is left to say'); assert.equal(p.said[0].id, 'id1');
  assert.equal(p.kept.has('hmbs_date_sync:ada'), false);
});

test('the result is said when they are back from WhatsApp, and a bad one waits for an OK', async () => {
  const p = phone({ answer: async () => { throw new Error('offline'); } }); p.run(PLAN(HOUR)); await p.rest();
  p.box.document.visibilityState = 'hidden'; p.run('sayDateCheck(getDatePlan())'); assert.equal(p.box.asked.length, 0);
  p.box.document.visibilityState = 'visible'; p.box.back(); assert.match(p.box.asked[0], /couldn’t reach our server/);
});

test('a notification left from the last date never answers for the next one', async () => {
  const p = phone({ answer: yes }); delete p.box.showDateCheckIn; p.box.openSheetDialog = () => { p.box.sheets = (p.box.sheets || 0) + 1; }; p.box.document.getElementById = () => null;
  p.run(fn('showDateCheckIn')); p.run(PLAN(6 * HOUR)); await p.rest(); p.run('showDateCheckIn(true)'); assert.equal(p.box.sheets, undefined); assert.match(p.toasts[0], /We’ll ask if you’re safe on/);
  p.run(`_saveDatePlan({ place: 'Yaba', startAt: ${Date.now() - HOUR}, checkInAt: ${Date.now() + HOUR} })`); p.run('showDateCheckIn(true)'); assert.equal(p.box.sheets, 1, 'during the date they can answer early');
});

test('changed while the first was on its way: the newer one is said last', async () => {
  let go; const p = phone({ answer: b => (b.seq === p.first ? new Promise(r => { go = () => r({ ok: true, atMs: b.atMs, devices: 1 }); }) : yes(b)) });
  p.box.gistRequest = (m, u, b) => { p.said.push(b); if (p.said.length === 1) return new Promise(r => { go = () => r({ ok: true, atMs: b.atMs, devices: 1 }); }); return yes(b); };
  p.run(PLAN(3 * HOUR)); await p.rest(); p.run('extendDateCheckIn(5)'); go(); await p.rest();
  assert.equal(p.said.length, 2); assert.ok(p.said[1].seq > p.said[0].seq); assert.equal(p.said[1].id, p.said[0].id);
  assert.equal(p.run('getDatePlan().serverAt === getDatePlan().checkInAt'), true); assert.match(p.toasts.at(-1), /even if the app is closed/);
});

test('a plan from before this release is told to the server, and one that is due is asked about in the app', async () => {
  const p = phone({ answer: yes }); p.kept.set('hmbs_date_plan:ada', JSON.stringify({ place: 'Yaba', startAt: Date.now() - 4 * HOUR, checkInAt: Date.now() - HOUR }));
  p.run('scheduleDateCheckIn()'); await p.rest(); assert.equal(p.said.length, 1); assert.ok(p.box.shown >= 1);
  p.box.fbAuth.currentUser = null; const q = phone({ answer: yes }); q.box.fbAuth.currentUser = null; q.run(PLAN(HOUR)); await q.rest(); assert.equal(q.said.length, 0); assert.equal(q.run('dateCheckReach(getDatePlan())'), 'off');
});

test('the words never say that help, a friend or anyone else was told', () => {
  const share = fn('openShareMyDate'), box = fn('showDateCheckIn');
  assert.match(share, /We don’t tell your friend or call for help/); assert.match(share, /Your phone has to be on and online/);
  assert.match(box, /for you to send/); assert.match(box, /We don’t call anyone for you/); assert.doesNotMatch(app, /we’ll send your friend/);
  assert.match(share, /_saveDatePlan\(next\);\s*const sent = await sendToTrustedFriend/, 'set before WhatsApp takes over'); assert.match(share, /if \(!sent\) \{ _saveDatePlan\(before\); return; \}/);
  for (const f of ['sw.js', 'firebase-messaging-sw.js', 'gist-view.js']) assert.match(read(f), /date_check/, f + ' opens it from a tap');
});

test('the question on the card: the next day, for two weeks, never twice, and never when the answers aren’t known yet', () => {
  const view = read('linkup-view.js'), box = { appState: {}, document: { addEventListener() {}, getElementById: () => null }, window: {}, conversations: {}, matchedUsers: [], PROFILES_DATA: [], myMemberId: () => 'ada', escHtml: x => x, getDatePlan: () => box.mine || null, renderChatThread() {}, crypto: {}, Date, Math, Number, String };
  vm.createContext(box); vm.runInContext(view, box);
  const card = (ago, over = {}) => { box.p = { linkup: { what: 'Suya', place: 'Yaba', atMs: Date.now() - ago, in: ['ada', 'ben'], state: 'open', by: 'ada', offBy: '', ...over } }; return vm.runInContext(`linkupCardHtml(p, 'linkup_x', { id: 'ben', name: 'Ben' }, '')`, box); };
  assert.doesNotMatch(card(2 * DAY), /meet\?/, 'answers not loaded'); vm.runInContext(`setMetAnswers('ada', {})`, box);
  assert.match(card(2 * DAY), /Did you two meet\?[\s\S]*Ben won’t see your answer/); assert.doesNotMatch(card(MIN), /two meet/); assert.doesNotMatch(card(20 * DAY), /two meet/);
  assert.doesNotMatch(card(2 * DAY, { in: ['ada'] }), /two meet/); assert.doesNotMatch(card(2 * DAY, { state: 'off' }), /two meet/);
  vm.runInContext(`setMetAnswers('ada', { linkup_x: { met: 'yes' } })`, box); assert.match(card(2 * DAY), /Would you meet Ben again\?/);
  vm.runInContext(`setMetAnswers('ada', { linkup_x: { met: 'yes', again: 'no' } })`, box); assert.match(card(2 * DAY), /Unmatch Ben[\s\S]*Report a problem/);
  vm.runInContext(`setMetAnswers('ben', { linkup_x: { met: 'yes' } })`, box); assert.doesNotMatch(card(2 * DAY), /again\?/, 'another account’s answers');
  const at = Date.now() + 5 * HOUR; box.mine = { partnerId: 'ben', startAt: at };
  assert.match(card(0, { atMs: at, state: 'off', offBy: 'ben' }), /Stop my check-in/); assert.match(card(0, { atMs: at }), /See your check-in/); assert.match(card(0, { atMs: at + HOUR }), /Tell your friend the new time/);
  assert.equal(vm.runInContext('metAskAt(0)', box), nudges.metAskAt(0), 'the same moment as the server');
  for (let i = 0; i < 48; i++) { box.t = Date.UTC(2027, 0, 1) + i * 1800e3; assert.equal(vm.runInContext('metAskAt(t)', box), nudges.metAskAt(box.t)); }
});
