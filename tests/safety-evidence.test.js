/* Release 210: the badge goes with the photos, clear report reasons, chats kept as evidence,
   suspensions that outlive a deleted account, and profiles that stay hidden until a person decides. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');
const face = require('../webhook-server/face-check');
const enforcement = require('../webhook-server/enforcement');
const badgeFeature = require('../webhook-server/badge');
const chatFeature = require('../webhook-server/chat-evidence');
const carriedFeature = require('../webhook-server/carried-standing');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js'), fbc = read('firebase-config.js'), adminPage = read('admin.html');
const between = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a); return src.slice(i, src.indexOf(b, i)); };
const DAY = 86400e3;

const h = createHarness({ port: 3361, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo' } });
const { store, state, db } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const as = (uid) => ({ Authorization: 'Bearer tok_' + uid });
function member(uid, { user = {}, pub = {}, auth = {}, email = uid + '@example.com' } = {}) {
  state.idTokens['tok_' + uid] = { uid, email };
  state.authUsers[uid] = { uid, email, emailVerified: true, metadata: { creationTime: new Date(Date.now() - 60 * DAY).toUTCString() }, ...auth };
  store.set('users/' + uid, { displayName: uid, age: 27, gender: 'female', ...user });
  store.set('public_profiles/' + uid, { displayName: uid, age: 27, active: true, image: photo(uid), photos: [photo(uid)], ...pub });
  return as(uid);
}
function photo(name) { return `https://res.cloudinary.com/demo/image/upload/v1/hookme/profile_photos/${name}.jpg`; }
const boss = () => member('boss', { user: { role: 'admin' } });
const docs = (col) => [...store].filter(([k]) => k.startsWith(col + '/') && k.split('/').length === 2).map(([k, v]) => ({ key: k, id: k.split('/')[1], ...v }));
async function until(fn, what = 'condition') {
  for (let i = 0; i < 200; i++) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 10)); }
  assert.fail('never happened: ' + what);
}
const settle = () => new Promise(r => setTimeout(r, 80));
const post = (url, body, who) => h.request('POST', url, body, as(who));
const get = (url, who) => h.request('GET', url, undefined, as(who));

// ---------- 1. The badge goes with the photos ----------
const selfies = (uid) => ['c', 'l', 'r'].map(x => `https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/ch/${uid}/${x}.jpg`);
// Verified before this release: no list of photos kept yet.
function verified(uid, photos, ver = {}) {
  const who = member(uid, { user: { isVerified: true, photoVerification: 'approved', image: photos[0], photos }, pub: { verified: true, image: photos[0], photos } });
  if (ver) store.set('verifications/' + uid, { status: 'approved', autoApproved: true, frames: selfies(uid), steps: ['center', 'left', 'right'], profilePhotos: photos, ...ver });
  return who;
}
async function save(uid, photos) {
  store.set('users/' + uid, { ...store.get('users/' + uid), image: photos[0] || '', photos });
  const r = await post('/profiles/sync', {}, uid);
  assert.equal(r.status, 200, r.body);
  await settle();
}
const badgeJobs = () => state.faceJobs.filter(j => j.kind === 'badge');
// The stubbed check: these photos show the member.
const shows = (...names) => { const mine = new Set(names.map(photo)); state.faceCheck = async (job) => { const matched = job.photoUrls.filter(u => mine.has(u)).slice(0, 1); return { usable: true, matched, anyMatch: matched.length > 0, fault: false }; }; };
const isPaused = (uid) => store.get('users/' + uid).photoVerification === 'paused';

test('badge: an ordinary save, a new order or one more photo changes nothing, also for members verified before', async () => {
  verified('ada', [photo('a'), photo('b')]);
  shows();
  await save('ada', [photo('a'), photo('b')]);
  await save('ada', [photo('b'), photo('a')]);
  await save('ada', [photo('b'), photo('a'), photo('c')]);
  assert.equal(badgeJobs().length, 0, 'nothing to compare');
  assert.equal(store.get('users/ada').isVerified, true);
  assert.equal(store.get('public_profiles/ada').verified, true);
  // Verified long ago with photos that were already replaced before this release.
  verified('old', [photo('x'), photo('y')], { profilePhotos: [photo('long_gone')] });
  await save('old', [photo('x'), photo('y')]);
  assert.equal(badgeJobs().length, 0); assert.equal(store.get('users/old').isVerified, true);
});

test('badge: every photo swapped for someone else’s pauses it, says why, logs it, and an admin can give it back', async () => {
  verified('ada', [photo('a'), photo('b')]); boss();
  shows('a', 'b');
  await save('ada', [photo('model1'), photo('model2')]);
  await until(() => isPaused('ada'), 'paused');
  assert.deepEqual(badgeJobs()[0].photoUrls.sort(), [photo('model1'), photo('model2')].sort());
  assert.deepEqual(badgeJobs()[0].frameUrls, selfies('ada'));
  assert.equal(store.get('users/ada').isVerified, false);
  assert.equal(store.get('public_profiles/ada').verified, false);
  assert.equal(store.get('public_profiles/ada').active, true, 'the profile itself stays');
  const s = await get('/verification/status', 'ada');
  assert.equal(s.json.status, 'paused'); assert.match(s.json.note, /verify again/i);
  assert.equal((await post('/verification/start', {}, 'ada')).status, 200, 'and they can');
  const log = docs('auto_actions').filter(a => a.type === 'badge_paused');
  assert.equal(log.length, 1); assert.equal(log[0].uid, 'ada'); assert.equal(log[0].detail.why, 'no_match');
  const listed = await get('/admin/auto-actions', 'boss');
  assert.equal(listed.json.items[0].type, 'badge_paused');
  assert.equal((await post('/admin/auto-actions/undo', { id: log[0].id }, 'boss')).status, 200);
  assert.equal(store.get('users/ada').isVerified, true); assert.equal(store.get('public_profiles/ada').verified, true);
  await save('ada', [photo('model2'), photo('model1')]);
  assert.equal(store.get('users/ada').isVerified, true, 'an admin’s answer isn’t undone by the next save');
});

test('badge: new photos that show the same person keep it, and the same photos aren’t checked twice', async () => {
  verified('ada', [photo('a')]);
  shows('a2');
  await save('ada', [photo('a2'), photo('beach')]);
  await until(() => store.get('verifications/ada').badgeCheckDue === false, 'checked');
  assert.equal(store.get('users/ada').isVerified, true); assert.equal(badgeJobs().length, 1);
  await save('ada', [photo('beach'), photo('a2')]);
  await save('ada', [photo('a2')]);
  assert.equal(badgeJobs().length, 1, 'the matching photo is still there');
  await save('ada', [photo('beach')]);
  await until(() => isPaused('ada'), 'paused once it goes');
});

test('badge: adding someone else first and removing your own later is caught', async () => {
  verified('ada', [photo('a')]); shows('a');
  await save('ada', [photo('a'), photo('model')]);
  assert.equal(store.get('users/ada').isVerified, true);
  await save('ada', [photo('model')]);
  await until(() => isPaused('ada'));
});

test('badge: our own fault never pauses it; the check is tried again later', async () => {
  verified('ada', [photo('a')]);
  for (const broken of [async () => { throw new Error('face check timed out'); }, async () => ({ usable: true, matched: [], anyMatch: false, fault: true }), async () => ({ usable: false, matched: [], anyMatch: false, fault: true }), async () => null]) {
    state.faceCheck = broken;
    await save('ada', [photo('n' + Math.random().toString(36).slice(2))]);
    assert.equal(store.get('users/ada').isVerified, true); assert.equal(store.get('verifications/ada').badgeCheckDue, true);
  }
  // The 6-hour job picks it up.
  const pushes = [];
  const badge = badgeFeature.install({ db, photoKey: (v) => 'k' + v, photosOf: async (u) => u.photos, cloud: 'demo',
    runFaceCheck: async () => ({ usable: true, matched: [], anyMatch: false, fault: false }), logAutoAction: async () => {}, sendPushToUser: async (...a) => { pushes.push(a); } });
  assert.equal(await badge.retryDue(), 1);
  assert.equal(isPaused('ada'), true); assert.equal(store.get('verifications/ada').badgeCheckDue, false); assert.equal(pushes.length, 1);
  assert.equal(await badge.retryDue(), 0);
});

test('badge: with no selfie to compare, one photo from when it was given is enough; none left pauses it', async () => {
  for (const [uid, ver] of [['byhand', { frames: [], selfieUrl: '', autoApproved: false, profilePhotos: [] }], ['norecord', null]]) {
    verified(uid, [photo('a'), photo('b')], ver);
    await save(uid, [photo('b'), photo('c')]);
    assert.equal(store.get('users/' + uid).isVerified, true, uid);
    await save(uid, [photo('c'), photo('d')]);
    await until(() => isPaused(uid), uid);
    assert.match(store.get('users/' + uid).photoVerificationNote, /replaced/);
  }
  assert.equal(badgeJobs().length, 0);
  // A selfie that can’t be read is the same.
  verified('blurry', [photo('a'), photo('b')]);
  state.faceCheck = async () => ({ usable: false, matched: [], anyMatch: false, fault: false });
  await save('blurry', [photo('b')]);
  assert.equal(store.get('users/blurry').isVerified, true);
  await save('blurry', [photo('z')]);
  await until(() => isPaused('blurry'));
});

test('badge: what a person approved stays while a photo they looked at is there, whatever the check says', async () => {
  verified('ada', [photo('a'), photo('b')], { autoApproved: false, decidedBy: 'boss' });
  shows();
  await save('ada', [photo('b')]);
  assert.equal(badgeJobs().length, 1); assert.equal(store.get('users/ada').isVerified, true);
  await save('ada', [photo('b')]);
  assert.equal(badgeJobs().length, 1, 'decided once for the same photos');
  // Approved by the automatic check alone: the photo that matched has gone, so has the badge.
  verified('bisi', [photo('me'), photo('sea')]); shows('me');
  await save('bisi', [photo('sea')]);
  await until(() => isPaused('bisi'));
});

test('badge: only members who have one are looked at, and no photos at all isn’t a swap', async () => {
  member('plain', { user: { photos: [photo('p')], image: photo('p') } });
  await save('plain', [photo('q')]);
  verified('ada', [photo('a')]); shows();
  await save('ada', []);
  assert.equal(badgeJobs().length, 0);
  assert.equal(store.get('users/plain').photoVerification, undefined); assert.equal(store.get('users/ada').isVerified, true);
});

test('badge: photos swapped while the verification check was running are caught when it ends', async () => {
  member('ada', { user: { image: photo('a'), photos: [photo('a')] }, pub: { image: photo('a'), photos: [photo('a')] } });
  const start = await post('/verification/start', {}, 'ada');
  const frames = [0, 1, 2].map(i => `https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/${start.json.challengeId}/ada/${i}.jpg`);
  state.faceCheck = async (job) => {
    if (job.kind === 'badge') return { usable: true, matched: [], anyMatch: false, fault: false };
    store.set('users/ada', { ...store.get('users/ada'), image: photo('model'), photos: [photo('model')] });
    return { verdict: 'approve', reasons: [], scores: {}, rulesVersion: 2 };
  };
  assert.equal((await post('/verification/submit', { challengeId: start.json.challengeId, frames }, 'ada')).status, 200);
  await until(() => isPaused('ada'));
});

test('badge: which photos match follows the same bar as verifying', () => {
  const sim = (a, b) => (a[0] === b[0] ? 0.9 : Math.min(a[1], b[1]));
  const live = [{ embedding: ['me', 1] }, { embedding: ['me', 1] }];
  const at = (...levels) => face.matchBadgePhotos({ live, photos: levels.map((s, i) => ({ url: 'u' + i, embedding: ['x' + i, s] })), similarity: sim });
  assert.deepEqual(at(0.55), { matched: ['u0'], anyMatch: true });
  assert.deepEqual(at(0.42), { matched: ['u0'], anyMatch: true }, 'fair, and two live photos agree');
  assert.deepEqual(at(0.35, 0.3), { matched: [], anyMatch: false });
  const one = face.matchBadgePhotos({ live: live.slice(0, 1), photos: [{ url: 'u', embedding: ['x', 0.42] }], similarity: sim });
  assert.deepEqual(one, { matched: [], anyMatch: false }, 'one fair pair alone isn’t enough');
  assert.deepEqual(face.matchBadgePhotos({ live, photos: [{ url: 'u', embedding: null }], similarity: sim }), { matched: [], anyMatch: false });
  assert.match(read('webhook-server/face-check-worker.js'), /kind === 'badge' \? await require\('\.\/face-check'\)\.runBadgeCheck\(job\)/);
});

test('badge: the check itself stops at the first match, and tells a fault from a photo that isn’t them', async () => {
  const me = { faces: 1, score: 0.9, eyeDist: 90, embedding: ['me', 1] }, other = { ...me, embedding: ['x', 0.2] };
  const run = (faces) => { const looked = []; return face.runBadgeCheck({ frameUrls: ['s1', 's2', 's3'], photoUrls: ['p1', 'p2', 'p3'] }, { similarity: (a, b) => (a[0] === b[0] ? 0.9 : 0.2), look: async (u) => { looked.push(u); return faces[u] || me; } }).then(r => ({ ...r, looked })); };
  let r = await run({ p1: other });
  assert.equal(r.anyMatch, true); assert.deepEqual(r.matched, ['p2']); assert.ok(!r.looked.includes('p3'));
  r = await run({ p1: other, p2: { faces: 0, score: 0, eyeDist: 0, embedding: null }, p3: { unreadable: true } });
  assert.deepEqual([r.usable, r.anyMatch, r.fault], [true, false, false]);
  r = await run({ p1: other, p2: { fault: true }, p3: other });
  assert.deepEqual([r.usable, r.anyMatch, r.fault], [true, false, true]);
  r = await run({ s1: { unreadable: true }, s2: { unreadable: true }, s3: { faces: 2, score: 0.9, eyeDist: 90, embedding: ['me', 1] } });
  assert.deepEqual([r.usable, r.fault], [false, false]);
  assert.equal((await run({ s1: { fault: true }, s2: { fault: true }, s3: { fault: true } })).fault, true);
  for (const m of ['HTTP 404', 'HTTP 410', 'too big']) assert.equal(face.photoIsGone(new Error(m)), true, m);
  for (const m of ['HTTP 401', 'HTTP 429', 'HTTP 503', 'fetch failed', 'This operation was aborted']) assert.equal(face.photoIsGone(new Error(m)), false, m);
});

test('badge: the app shows the pause once, kindly, with Verify again', async () => {
  const asked = [], seen = {}, opened = [];
  const ctx = vm.createContext({ window: {}, currentUser: { isVerified: true, photoVerification: 'approved' }, fbAuth: { currentUser: { uid: 'me' } }, renderVerificationStatus: () => {},
    localStorage: { getItem: k => seen[k] || null, setItem: (k, v) => { seen[k] = v; }, removeItem: k => { delete seen[k]; } },
    confirmDialog: async (o) => { asked.push(o); return true; }, openPhotoVerification: () => opened.push(1) });
  vm.runInContext(between(app, 'function verificationState()', 'function renderVerificationStatus') + between(app, 'function verificationChanged(', 'window.verificationChanged'), ctx);
  const paused = { isVerified: false, photoVerification: 'paused', photoVerificationNote: 'Your profile photos changed.' };
  ctx.verificationChanged({ isVerified: true, photoVerification: 'approved' }); assert.equal(asked.length, 0);
  ctx.verificationChanged(paused); ctx.verificationChanged(paused); await settle();
  assert.equal(asked.length, 1); assert.equal(asked[0].confirmLabel, 'Verify again'); assert.equal(asked[0].message, paused.photoVerificationNote); assert.equal(opened.length, 1);
  ctx.verificationChanged({ isVerified: true, photoVerification: 'approved' }); ctx.verificationChanged(paused);
  assert.equal(asked.length, 2, 'a later pause is said again');
  assert.match(app, /st === 'paused' \? 'Badge paused\. Tap to verify again'/);
  assert.match(fbc, /verificationChanged\(d\)/);
  assert.match(adminPage, /badge_paused: \{ title: "Verified badge paused after new photos"/);
});

// ---------- 2. The report sheet ----------
test('report: scams, threats and sexual messages each have their own choice, and older phones still work', async () => {
  const opts = vm.runInNewContext(between(app, 'const REPORT_REASON_OPTIONS = [', '];').replace('const REPORT_REASON_OPTIONS =', '') + ']');
  assert.deepEqual([...opts].map(o => o[0]), ['scam', 'fake', 'violence', 'sexual', 'harassment', 'underage', 'spam', 'other']);
  assert.doesNotMatch(opts.find(o => o[0] === 'spam')[1], /scam/i);
  member('zoe');
  let i = 0;
  for (const reason of [...opts.map(o => o[0]), 'inappropriate']) {
    member('r' + i);
    const r = await post('/reports', { reportedUserId: 'zoe', reason, details: ' She asked for ₦50,000 ' }, 'r' + i++);
    assert.equal(r.status, 200, reason);
    assert.equal(store.get('reports/' + r.json.reportId).reason, reason);
    assert.equal(store.get('reports/' + r.json.reportId).details, 'She asked for ₦50,000');
  }
  assert.equal(docs('reports').find(r => r.reason === 'scam').weight, 6);
});

test('report: the text box fits what the server keeps, is sent, and comes back if sending fails', () => {
  assert.match(app, /id="reportDetails" rows="3" maxlength="2000"/);
  assert.match(read('webhook-server/index.js'), /details=String\(req\.body\.details\|\|''\)\.trim\(\)\.slice\(0,2000\)/);
  const send = between(app, 'async function executeReportAndBlock(', '\n}\n');
  assert.ok(send.indexOf("getElementById('reportDetails')") < send.indexOf('closeReportModal()'), 'read before the sheet closes');
  assert.match(send, /reason, \.\.\.\(details \? \{ details \} : \{\}\)/);
  assert.match(send, /reportUser\(\{ id: userId, name \}, \{ reason, details \}\)/);
  assert.match(send, /showReportSent\(name\)/);
  const next = between(app, 'function showReportSent(', '\n}\n');
  assert.match(next, /What happens next/); assert.match(next, /tel:112/);
  assert.match(next, /We don’t send a message about what we decide/);
});

// ---------- 3. Chats kept as evidence ----------
const at = (ms) => ({ toMillis: () => ms });
function chat(a, b, n = 3, from = Date.now() - 3600e3) {
  const id = [a, b].sort().join('_');
  store.set('matches/' + id, { users: [a, b].sort(), lastMessage: 'x' });
  for (let i = 1; i <= n; i++) store.set(`matches/${id}/messages/m${i}`, { sender: i % 2 ? b : a, text: 'message ' + i, timestamp: at(from + i * 1000) });
  return id;
}
const reportChat = (id) => store.get('report_chats/' + id);

test('evidence: a report saves the last 50 messages, who said what, and only admins can read them', async () => {
  member('ada'); member('bad'); member('carol'); boss();
  const id = chat('ada', 'bad', 60);
  store.set(`matches/${id}/messages/p`, { sender: 'bad', text: '', imageUrl: photo('secret'), timestamp: at(Date.now() - 20) });
  store.set(`matches/${id}/messages/v`, { sender: 'bad', text: '', viewOnce: true, viewOnceId: 'vo1', timestamp: at(Date.now() - 10) });
  chat('bad', 'carol', 2);
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada');
  const saved = reportChat(r.json.reportId);
  assert.equal(saved.messages.length, 50);
  assert.equal(saved.messages[0].text, 'message 13'); assert.equal(saved.messages.at(-3).text, 'message 60');
  assert.deepEqual(saved.messages.slice(0, 2).map(m => m.by), ['reported', 'reporter']);
  assert.equal(saved.messages.at(-2).url, photo('secret')); assert.equal(saved.messages.at(-2).kind, 'photo');
  assert.equal(saved.messages.at(-1).kind, 'view_once'); assert.equal(saved.messages.at(-1).url, '');
  assert.ok(!JSON.stringify(saved.messages).includes('carol'));
  assert.equal(store.get('reports/' + r.json.reportId).chatMessages, 50);
  assert.equal(r.json.chatMessages, undefined);
  const cases = await get('/admin/report-cases', 'boss');
  assert.equal(cases.json.cases[0].reports[0].chatMessages, 50);
  const look = await get('/admin/reports/chat?id=' + r.json.reportId, 'boss');
  assert.equal(look.json.messages.length, 50);
  assert.equal((await get('/admin/reports/chat?id=' + r.json.reportId, 'ada')).status, 403);
  assert.equal((await get('/admin/reports/chat?id=' + r.json.reportId, 'bad')).status, 403);
  assert.equal((await get('/admin/reports/chat?id=nope', 'boss')).status, 404);
  const rules = read('firestore.rules');
  for (const col of ['report_chats', 'ended_chats', 'carried_standing']) assert.ok(!rules.includes(col), col + ' is refused to everyone by default');
  assert.doesNotMatch(rules, /match \/\{[a-z]+=\*\*\} \{/);
});

test('evidence: reporting someone you never chatted with still works, with no chat', async () => {
  member('ada'); member('bad'); chat('bad', 'carol');
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'fake' }, 'ada');
  assert.equal(r.status, 200); assert.equal(docs('report_chats').length, 0);
  assert.equal(store.get('reports/' + r.json.reportId).chatMessages, undefined);
});

test('evidence: a chat ended by the other person can still be reported, with what was said', async () => {
  for (const action of ['unmatch', 'delete']) {
    h.reset(); member('ada'); member('bad');
    chat('ada', 'bad', 3);
    assert.equal((await post('/matches/end', { partnerId: 'ada', action }, 'bad')).status, 200);
    assert.deepEqual([...store.keys()].filter(k => k.startsWith('matches/')), [], 'gone for both');
    const copy = docs('ended_chats')[0];
    assert.equal(copy.messages.length, 3); assert.ok(Math.abs(copy.expiresAtMs - Date.now() - 30 * DAY) < 5000);
    assert.doesNotMatch(JSON.stringify(Object.keys(copy)), /endedBy|by"/i, 'who ended it is never written down');
    const r = await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada');
    assert.deepEqual(reportChat(r.json.reportId).messages.map(m => m.text), ['message 1', 'message 2', 'message 3']);
  }
});

test('evidence: clearing the chat and carrying on doesn’t hide what came before', async () => {
  member('ada'); member('bad'); const id = chat('ada', 'bad', 3, Date.now() - 7200e3);
  assert.equal((await post('/matches/end', { partnerId: 'ada', action: 'clear' }, 'bad')).status, 200);
  store.set(`matches/${id}/messages/n1`, { sender: 'bad', text: 'Hello again', timestamp: at(Date.now() - 1000) });
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'violence' }, 'ada');
  assert.deepEqual(reportChat(r.json.reportId).messages.map(m => m.text), ['message 1', 'message 2', 'message 3', 'Hello again']);
  assert.deepEqual((await get('/chats/ended', 'ada')).json.chats, [], 'the match is still there, so the chat hasn’t ended');
});

test('evidence: copies over 30 days old are never used, and the sweep deletes only them', async () => {
  member('ada'); member('bad');
  const old = { matchId: 'ada_bad', users: ['ada', 'bad'], kind: 'ended', messages: [{ id: 'm', from: 'bad', kind: 'text', text: 'old', url: '', atMs: 1 }], endedAtMs: Date.now() - 31 * DAY, expiresAtMs: Date.now() - DAY };
  const sweep = chatFeature.install({ get() {}, post() {} }, { db, rateLimit: () => true }).sweep;
  store.set('ended_chats/old', old);
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada');
  assert.equal(reportChat(r.json.reportId), undefined);
  store.set('ended_chats/old', old); store.set('ended_chats/new', { ...old, expiresAtMs: Date.now() + DAY });
  assert.equal(await sweep(true), 1);
  assert.deepEqual(docs('ended_chats').map(d => d.id), ['new']);
  assert.match(read('webhook-server/chat-evidence.js'), /setInterval\(\(\) => \{ sweep\(true\)/);
});

test('ended chats: first name, photo and date, for both people, and nothing else', async () => {
  member('ada', { pub: { displayName: 'Ada Obi' } }); member('bad', { pub: { displayName: 'Bayo Ade Bad', bio: 'x', city: 'Ibadan' } }); member('carol');
  chat('ada', 'bad'); chat('ada', 'carol');
  await post('/matches/end', { partnerId: 'ada', action: 'unmatch' }, 'bad');
  const mine = (await get('/chats/ended', 'ada')).json.chats, theirs = (await get('/chats/ended', 'bad')).json.chats;
  assert.deepEqual({ ...mine[0], endedAt: 0 }, { id: 'bad', name: 'Bayo', photo: photo('bad'), endedAt: 0, reported: false });
  assert.equal(mine.length, 1);
  assert.deepEqual(Object.keys(mine[0]).sort(), Object.keys(theirs[0]).sort(), 'it looks the same whoever ended it');
  assert.equal(theirs[0].name, 'Ada');
  assert.deepEqual((await get('/chats/ended', 'carol')).json.chats, []);
  await post('/reports', { reportedUserId: 'bad', reason: 'scam' }, 'ada');
  assert.equal((await get('/chats/ended', 'ada')).json.chats[0].reported, true);
  assert.equal((await get('/chats/ended', 'bad')).json.chats[0].reported, false, 'and the other person can’t tell');
  assert.equal((await h.request('GET', '/chats/ended')).status, 401);
});

test('ended chats: blocking counts, matching again or a deleted account takes someone off the list', async () => {
  member('ada'); member('bad'); member('gone'); member('ghost');
  chat('ada', 'bad'); chat('ada', 'gone'); chat('ada', 'ghost');
  assert.equal((await post('/blocks', { blockedUserId: 'bad' }, 'ada')).status, 200);
  for (const p of ['gone', 'ghost']) await post('/matches/end', { partnerId: p, action: 'delete' }, 'ada');
  assert.deepEqual((await get('/chats/ended', 'bad')).json.chats.map(c => c.id), ['ada'], 'a blocked person can report too');
  assert.equal((await get('/chats/ended', 'ada')).json.chats.length, 3);
  assert.equal((await post('/account/delete', {}, 'gone')).status, 200);
  store.delete('public_profiles/ghost');
  assert.deepEqual((await get('/chats/ended', 'ada')).json.chats.map(c => c.id), ['bad']);
  assert.ok(!docs('ended_chats').some(d => d.users.includes('gone')), 'the copies went with the account');
  store.set('matches/ada_bad', { users: ['ada', 'bad'] });
  assert.deepEqual((await get('/chats/ended', 'ada')).json.chats, []);
  // Blocking someone you never matched with is no chat.
  member('stranger'); await post('/blocks', { blockedUserId: 'stranger' }, 'ada');
  assert.ok(!docs('ended_chats').some(d => d.users.includes('stranger')));
});

test('ended chats: if the copy can’t be saved, nothing is deleted; a block still goes through', async () => {
  member('ada'); member('bad'); const id = chat('ada', 'bad');
  const realSet = store.set.bind(store);
  store.set = (k, v) => { if (String(k).startsWith('ended_chats/')) throw new Error('down'); return realSet(k, v); };
  try {
    assert.equal((await post('/matches/end', { partnerId: 'ada', action: 'delete' }, 'bad')).status, 500);
    assert.ok(store.has(`matches/${id}/messages/m1`));
    assert.equal((await post('/blocks', { blockedUserId: 'bad' }, 'ada')).status, 200);
    assert.ok(store.has('blocks/ada_bad')); assert.ok(!store.has('matches/' + id));
  } finally { delete store.set; }
});

test('evidence: deleting an account keeps reports about it, and takes the reporter’s own words out', async () => {
  member('ada'); member('bad'); const id = chat('ada', 'bad', 4);
  store.set(`matches/${id}/messages/p`, { sender: 'bad', text: '', imageUrl: photo('secret'), timestamp: at(Date.now()) });
  const r = await post('/reports', { reportedUserId: 'bad', reason: 'sexual' }, 'ada');
  assert.equal((await post('/account/delete', {}, 'bad')).status, 200);
  assert.equal(reportChat(r.json.reportId).messages.length, 5);
  assert.ok(state.fetchBodies.some(f => f.url.includes('/image/upload/hookme/profile_photos/secret') && /tags=evidence/.test(f.body)), 'the photo they sent is kept with it');
  assert.equal((await post('/account/delete', {}, 'ada')).status, 200);
  const left = reportChat(r.json.reportId);
  assert.ok(left.messages.length === 3 && left.messages.every(m => m.by === 'reported'));
  assert.ok(!JSON.stringify(left).includes('"ada"'));
});

test('ended chats: the list in Settings builds safe rows and opens the report sheet', () => {
  const opened = [], list = {};
  const ctx = vm.createContext({ escHtml: (s) => String(s).replace(/</g, '&lt;').replace(/"/g, '&quot;'), mediaUrl: u => u, closeSheetDialog: () => {}, reportUser: (p) => opened.push(p) });
  vm.runInContext(between(app, 'function renderEndedChats(', '\n}\n') + '\n}', ctx);
  ctx.renderEndedChats(list, []); assert.match(list.innerHTML, /No ended chats/);
  ctx.renderEndedChats(list, [{ id: 'bad', name: '<img src=x>', photo: '', endedAt: Date.now() }, { id: 'done', name: 'Dele', photo: 'https://x/y.jpg', endedAt: Date.now(), reported: true }]);
  assert.doesNotMatch(list.innerHTML, /<img src=x>/); assert.equal((list.innerHTML.match(/data-report=/g) || []).length, 1); assert.match(list.innerHTML, />Reported</);
  list.onclick({ target: { closest: () => ({ dataset: { report: 'bad' } }) } });
  assert.equal(opened[0].id, 'bad');
  assert.match(read('index.html'), /onclick="openEndedChats\(\)"/);
});

test('the admin page shows the chat safely, in the page', () => {
  const src = between(adminPage, 'const CHAT_KIND', 'document.addEventListener("toggle"');
  const ctx = vm.createContext({ esc: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), sized: u => u, groups: {} });
  vm.runInContext(src, ctx);
  assert.equal(ctx.chatHtml({ id: 'r1' }), ''); assert.match(ctx.chatHtml({ id: 'r1', chatMessages: 50 }), /Last 50 messages of their chat/);
  const row = ctx.chatMessageHtml({ by: 'reported', kind: 'text', text: '<script>x</script>', atMs: Date.now() }, 'Bayo', 'g');
  assert.doesNotMatch(row, /<script>/); assert.match(row, /Bayo/);
  assert.match(ctx.chatMessageHtml({ by: 'reporter', kind: 'photo', url: 'https://x/p.jpg' }, 'Bayo', 'g'), /data-group="g" data-index="0"/);
  assert.doesNotMatch(ctx.chatMessageHtml({ by: 'reporter', kind: 'photo', url: 'javascript:alert(1)' }, 'Bayo', 'g'), /javascript/);
});

// ---------- 4. Deleting an account doesn't wipe a suspension ----------
async function suspended(uid, { days = 7, auth, user } = {}) {
  member(uid, { auth, user }); boss();
  const r = await post('/admin/enforce', { userId: uid, level: 'suspension', rule: 'harassment', days, reason: 'Kept insulting people.' }, 'boss');
  assert.equal(r.status, 200, r.body);
  return store.get('users/' + uid).standing.endsAtMs;
}
const fresh = (uid, { email, ...rest } = {}) => { member(uid, { email, auth: { metadata: { creationTime: new Date(Date.now() + 1000).toUTCString() } }, ...rest }); store.delete('public_profiles/' + uid); };
const join = (uid) => post('/profiles/sync', { age: 27, gender: 'female', name: 'New' }, uid);

test('a running suspension comes back on a new account with the same email, and ends when it would have', async () => {
  const ends = await suspended('old');
  assert.equal((await post('/account/delete', {}, 'old')).status, 200);
  const kept = docs('carried_standing');
  assert.equal(kept.length, 1); assert.doesNotMatch(JSON.stringify(kept), /old@example\.com/, 'scrambled');
  fresh('new1', { email: 'Old@Example.com' });
  const r = await join('new1');
  assert.equal(r.status, 403); assert.equal(r.json.code, 'account_restricted');
  const u = store.get('users/new1');
  assert.equal(u.suspended, true); assert.equal(u.standing.endsAtMs, ends); assert.equal(store.get('public_profiles/new1').active, false);
  assert.equal(state.authUsers.new1.customClaims.restrictedUntil, ends);
  const s = (await get('/account/standing', 'new1')).json;
  assert.equal(s.status, 'suspended'); assert.equal(s.canAppeal, true); assert.equal(s.strikes, 1); assert.match(s.action.reason, /carries on from your earlier account/);
  assert.equal(docs('carried_standing').length, 0, 'used up');
  // Lifted by an admin: it doesn’t come back.
  await post('/admin/enforce/lift', { userId: 'new1' }, 'boss');
  assert.equal((await join('new1')).status, 200); assert.equal(store.get('users/new1').suspended, false);
});

test('deleting twice doesn’t lose it, and once it has run out only the strike is carried', async () => {
  await suspended('old');
  await post('/account/delete', {}, 'old');
  fresh('new1', { email: 'old@example.com' }); await join('new1');
  await post('/account/delete', {}, 'new1');
  const kept = docs('carried_standing')[0];
  store.set(kept.key, { ...store.get(kept.key), strikes: kept.strikes.map(a => ({ ...a, endsAtMs: Date.now() - 1000 })) });
  fresh('new2', { email: 'old@example.com' });
  assert.equal((await join('new2')).status, 200);
  assert.notEqual(store.get('users/new2').suspended, true);
  assert.equal((await get('/account/standing', 'new2')).json.strikes, 1);
  assert.equal(enforcement.recommendAction('harassment', 1).level, 'suspension', 'so the next step is the second one');
});

test('a confirmed phone number carries it too; one that was only typed in doesn’t', async () => {
  await suspended('old', { user: { phone: '+2348031234567', phoneVerified: true } });
  store.set('phone_numbers/+2348031234567', { uid: 'old' });
  await post('/account/delete', {}, 'old');
  assert.deepEqual(docs('carried_standing').map(d => d.kind).sort(), ['email', 'phone']);
  assert.ok(!store.has('phone_numbers/+2348031234567'), 'the number itself is free again');
  fresh('typing', { user: { phone: '08031234567' } });
  assert.equal((await join('typing')).status, 200, 'typing the number in proves nothing, so it brings nothing');
  assert.equal(docs('carried_standing').length, 2);
  fresh('new1', { user: { phone: '08031234567', phoneVerified: true } });
  assert.equal((await join('new1')).status, 403); assert.equal(docs('carried_standing').length, 0);
  h.reset();
  await suspended('typed', { user: { phone: '+2348031234567', phoneVerified: false } });
  await post('/account/delete', {}, 'typed');
  assert.deepEqual(docs('carried_standing').map(d => d.kind), ['email'], 'its real owner did nothing');
});

test('an admin’s Restore counts even after the account was deleted, and leaves no empty profile', async () => {
  await suspended('left');
  assert.equal((await post('/account/delete', {}, 'left')).status, 200);
  assert.equal(docs('carried_standing').length, 1);
  store.set('moderation_cases/left', { ...(store.get('moderation_cases/left') || {}), status: 'open', suspendedBy: 'auto' });
  assert.equal((await post('/admin/report-cases/decide', { uid: 'left', action: 'restore' }, 'boss')).status, 200);
  assert.equal(docs('carried_standing').length, 0); assert.ok(!store.has('public_profiles/left'));
  fresh('new1', { email: 'left@example.com' });
  assert.equal((await join('new1')).status, 200);
});

test('a blocked chat’s messages go too, and its list shows the name and photo from that day', async () => {
  member('ada', { pub: { displayName: 'Ada Obi' } }); member('bad'); chat('ada', 'bad');
  await post('/blocks', { blockedUserId: 'bad' }, 'ada');
  await new Promise(r => setTimeout(r, 30));
  assert.ok(![...store.keys()].some(k => k.startsWith('matches/ada_bad')), 'nothing left but the 30-day copy');
  assert.equal(docs('ended_chats').length, 1);
  store.set('public_profiles/ada', { ...store.get('public_profiles/ada'), displayName: 'Zee New', image: 'https://e/new.jpg' });
  const seen = (await get('/chats/ended', 'bad')).json.chats[0];
  assert.equal(seen.name, 'Ada'); assert.doesNotMatch(seen.photo, /new\.jpg/);
});

test('a long message is never cut through the middle of an emoji; a photo it can’t open proves nothing', async () => {
  const m = chatFeature.plainMessage('1', { sender: 'a', text: 'x'.repeat(999) + '😀' });
  assert.equal(m.text, 'x'.repeat(999));
  const look = async (u) => (u === 'selfie' ? { faces: 1, score: 1, eyeDist: 99, embedding: [1] } : { unreadable: true, unsure: true });
  const r = await require('../webhook-server/face-check').runBadgeCheck({ frameUrls: ['selfie'], photoUrls: ['a.webp'] }, { look, similarity: () => 0 });
  assert.equal(r.unsure, true); assert.equal(r.anyMatch, false);
});

test('nobody with a clean record is touched', async () => {
  member('clean'); await post('/account/delete', {}, 'clean');
  assert.equal(docs('carried_standing').length, 0);
  // Strikes that were overturned, or over a year old, don’t count either.
  member('fine');
  store.set('enforcement_actions/a', { uid: 'fine', level: 'suspension', days: 7, status: 'overturned', startedAtMs: Date.now() - DAY });
  store.set('enforcement_actions/b', { uid: 'fine', level: 'warning', status: 'ended', startedAtMs: Date.now() - 400 * DAY });
  await post('/account/delete', {}, 'fine');
  assert.equal(docs('carried_standing').length, 0);
  // A different email, and an account that was already there, stay as they are.
  await suspended('third', { user: { phone: '+2348031234567', phoneVerified: true } });
  await post('/account/delete', {}, 'third');
  fresh('other'); assert.equal((await join('other')).status, 200);
  member('already', { user: { phone: '+2348031234567' } });
  assert.equal((await join('already')).status, 200); assert.notEqual(store.get('users/already').suspended, true);
  assert.equal(docs('enforcement_actions').filter(a => ['other', 'already'].includes(a.uid)).length, 0);
  // The copy goes a year after the last strike.
  const keep = docs('carried_standing')[0];
  assert.ok(Math.abs(keep.expiresAtMs - Date.now() - 365 * DAY) < 60000);
  store.set(keep.key, { ...store.get(keep.key), expiresAtMs: Date.now() - 1 });
  assert.equal(await carriedFeature.install({ db }).sweep(), 1);
});

test('a deleted account’s suspension running out doesn’t bring an empty profile back', async () => {
  await suspended('fourth'); const action = docs('enforcement_actions')[0];
  await post('/account/delete', {}, 'fourth');
  store.set(action.key, { ...store.get(action.key), endsAtMs: Date.now() - 1 });
  const src = between(read('webhook-server/index.js'), 'async function endSuspensionIfOver(', '\n}\n') + '\n}';
  const ctx = vm.createContext({ db, ENF: 0, isExpired: enforcement.isExpired, Date, memberActions: async () => docs('enforcement_actions'), liftEnforcement: async () => assert.fail('not for a deleted account'), setRestrictedClaim: async () => {} });
  vm.runInContext(src, ctx);
  assert.equal(await ctx.endSuspensionIfOver('fourth'), true);
  assert.equal(store.get(action.key).status, 'ended'); assert.ok(!store.has('users/fourth') && !store.has('public_profiles/fourth'));
});

// ---------- 5. Hidden until a person decides ----------
// Enough trusted reports to suspend someone by itself.
async function reportedBy(uid, reason, n) {
  for (let i = 0; i < n; i++) { const r = `rep_${reason}${i}`.replace('_', '-'); member(r); assert.equal((await post('/reports', { reportedUserId: uid, reason }, r)).status, 200); }
}
async function timeIsUp(uid) {
  for (const a of docs('enforcement_actions').filter(x => x.uid === uid && x.status === 'active')) store.set(a.key, { ...store.get(a.key), endsAtMs: Date.now() - 1000 });
  state.authUsers[uid].customClaims.restrictedUntil = Date.now() - 1000;
  return (await get('/account/standing', uid)).json;
}

test('hidden: a serious case nobody has looked at keeps the profile hidden after 7 days; the person is told and can appeal', async () => {
  member('bad'); boss();
  await reportedBy('bad', 'scam', 6);
  assert.equal(store.get('users/bad').suspended, true); assert.equal(store.get('moderation_cases/bad').suspendedBy, 'auto');
  const s = await timeIsUp('bad');
  assert.equal(s.status, 'active'); assert.equal(s.hidden, true); assert.equal(s.canAppeal, true); assert.equal(s.notice.type, 'ended_hidden');
  assert.notEqual(state.authUsers.bad.customClaims.restricted, true, 'they can use the app');
  assert.equal(store.get('public_profiles/bad').active, false);
  assert.equal((await post('/profiles/sync', {}, 'bad')).status, 200);
  assert.equal(store.get('public_profiles/bad').active, false, 'saving the profile doesn’t show it again');
  const c = (await get('/admin/report-cases', 'boss')).json.cases[0];
  assert.equal(c.waiting, true); assert.equal(c.hidden, true); assert.match(adminPage, /Suspension over, still hidden: waiting for your decision/);
  // Accepting the appeal shows the profile again and removes the strike.
  assert.equal((await post('/account/appeal', { text: 'This was a mistake, I never asked anyone for money.' }, 'bad')).status, 200);
  const appeal = docs('appeals')[0];
  assert.equal((await post('/admin/appeals/decide', { id: appeal.id, decision: 'accept' }, 'boss')).status, 200);
  assert.equal(store.get('public_profiles/bad').active, true); assert.equal(store.get('moderation_cases/bad').hidden, false);
  const after = (await get('/account/standing', 'bad')).json;
  assert.equal(after.hidden, false); assert.equal(after.strikes, 0);
});

test('hidden: an admin’s decision ends it, without counting the same reports twice', async () => {
  for (const [decision, check] of [
    [{ action: 'restore' }, () => { assert.equal(store.get('public_profiles/bad').active, true); assert.equal(enforcement.countStrikes(docs('enforcement_actions')), 0); assert.equal(store.get('users/bad').standing, null); }],
    [{ action: 'suspend', level: 'warning', rule: 'scam', note: 'Please stop asking for money.' }, () => { assert.equal(store.get('public_profiles/bad').active, true); assert.equal(enforcement.countStrikes(docs('enforcement_actions')), 1); }],
    [{ action: 'suspend', level: 'ban', rule: 'scam', note: 'Asked members for money.' }, () => { assert.equal(store.get('public_profiles/bad').active, false); assert.equal(store.get('users/bad').accountStatus, 'banned'); assert.equal(enforcement.countStrikes(docs('enforcement_actions')), 1); }]
  ]) {
    h.reset(); member('bad'); boss();
    await reportedBy('bad', 'violence', 5);
    assert.equal((await timeIsUp('bad')).hidden, true);
    assert.equal((await post('/admin/report-cases/decide', { uid: 'bad', ...decision }, 'boss')).status, 200);
    check();
    assert.equal(store.get('moderation_cases/bad').status, 'closed'); assert.equal(store.get('moderation_cases/bad').hidden, false);
  }
});

test('hidden: other reasons, decided cases and an admin’s own suspension still end on time', async () => {
  member('rude'); boss();
  await reportedBy('rude', 'harassment', 8);
  assert.equal(store.get('users/rude').suspended, true);
  const s = await timeIsUp('rude');
  assert.equal(s.hidden, false); assert.equal(s.notice.type, 'ended'); assert.equal(store.get('public_profiles/rude').active, true); assert.equal(store.get('moderation_cases/rude').hidden, false);
  member('bad'); await reportedBy('bad', 'scam', 6);
  await post('/admin/report-cases/decide', { uid: 'bad', action: 'suspend', level: 'suspension', days: 1, rule: 'scam', note: 'A day off.' }, 'boss');
  const t = await timeIsUp('bad');
  assert.equal(t.hidden, false); assert.equal(store.get('public_profiles/bad').active, true);
  const open = { status: 'open', hidden: true, reasons: { scam: 1 } };
  assert.equal(enforcement.needsPersonBeforeShown(open), true);
  for (const c of [{ ...open, status: 'closed' }, { ...open, hidden: false }, { ...open, reasons: { spam: 9 } }, {}]) assert.equal(enforcement.needsPersonBeforeShown(c), false);
});

test('hidden: deleting the account and coming back doesn’t get around it', async () => {
  member('bad'); boss();
  await reportedBy('bad', 'scam', 6);
  const reports = docs('reports').length;
  await timeIsUp('bad');
  await post('/account/delete', {}, 'bad');
  fresh('back', { email: 'bad@example.com' });
  assert.equal((await join('back')).status, 200, 'the suspension itself is over');
  assert.equal(store.get('public_profiles/back').active, false);
  const s = (await get('/account/standing', 'back')).json;
  assert.equal(s.hidden, true); assert.equal(s.canAppeal, true); assert.equal(s.strikes, 1);
  const cases = (await get('/admin/report-cases', 'boss')).json.cases;
  assert.equal(cases.length, 1, 'one case, on the new account'); assert.equal(cases[0].uid, 'back'); assert.equal(cases[0].reports.length, reports);
  assert.equal((await post('/admin/report-cases/decide', { uid: 'back', action: 'restore' }, 'boss')).status, 200);
  assert.equal(store.get('public_profiles/back').active, true);
  assert.ok(docs('reports').every(r => r.status === 'dismissed'));
  // The same while the suspension is still running.
  h.reset(); member('bad'); boss(); await reportedBy('bad', 'scam', 6);
  await post('/account/delete', {}, 'bad');
  fresh('back', { email: 'bad@example.com' });
  assert.equal((await join('back')).status, 403);
  assert.equal((await timeIsUp('back')).hidden, true); assert.equal(store.get('public_profiles/back').active, false);
});

test('hidden: the app explains it, offers the appeal, and never calls it a suspension', () => {
  const ctx = vm.createContext({ window: {}, document: {}, sessionStorage: {} });
  vm.runInContext(between(fbc, 'const _standingEsc', 'async function _standingApi') + between(fbc, 'function _standingAppealHtml(', 'async function openAccountReview') + between(fbc, 'function _renderStanding(s) {', 'function _standingClose('), ctx);
  const page = ctx._renderStanding({ status: 'active', hidden: true, canAppeal: true, action: { ruleTitle: 'No scams or money requests' } });
  assert.match(page, /Your profile is hidden for now/); assert.match(page, /standingAppealForm/); assert.match(page, /data-standing="close"/); assert.doesNotMatch(page, /suspended<|data-standing="signout"/);
  assert.match(ctx._renderStanding({ status: 'suspended', action: {} }), /Your account is suspended/);
  assert.match(read('index.html'), /id="settingsHiddenRow" onclick="openAccountReview\(\)" hidden/);
});

// ---------- The policy says so ----------
test('the privacy policy, terms and delete-account page say what is kept, with a new date', () => {
  const legal = read('legal-content.js'), page = read('delete-account.html');
  assert.match(legal, /UPDATED = '1 January 2027'/);
  assert.match(legal, /copy of its last 50 messages for 30 days/);
  assert.match(legal, /Reports you send us: kept with the last messages of your chat/);
  assert.match(legal, /carry over to a new account with the same email address or confirmed phone number/);
  assert.match(legal, /stays out of Discover and search until a person has decided/);
  assert.match(legal, /compare the new ones with your verification photos/);
  assert.match(page, /copy of the last 50 messages of a chat you clear or end for 30 days/);
  assert.equal(chatFeature.KEEP_MESSAGES, 50); assert.equal(chatFeature.KEEP_MS, 30 * DAY);
});
