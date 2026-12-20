/* Automatic checks: selfies and reports are decided by the server when the answer is clear,
 * every automatic decision is logged and can be undone, and the admin board has the tools
 * (members search, badge, overview) to handle the rest. */
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../webhook-server/moderation');
const { createHarness } = require('./helpers/backend-harness');

const now = Date.now();
const rep = (reporterId, reason, extra = {}) => ({ reporterId, reason, trust: 1, createdAtMs: now - 60000, status: 'open', ...extra });

// ---------- Pure rules ----------
test('reports: five trusted people with serious reasons suspend the account; four scam reports only hide it', () => {
  const strong = m.scoreReportCase([rep('a', 'scam'), rep('b', 'scam'), rep('c', 'violence'), rep('d', 'scam'), rep('e', 'sexual')]);
  assert.equal(strong.suspend, true);
  assert.equal(strong.hide, true);
  const hideOnly = m.scoreReportCase([rep('a', 'scam'), rep('b', 'scam'), rep('c', 'scam'), rep('d', 'scam')]);
  assert.equal(hideOnly.hide, true);
  assert.equal(hideOnly.suspend, false);
  const lowTrust = m.scoreReportCase(['a', 'b', 'c', 'd', 'e', 'f'].map(x => rep(x, 'violence', { trust: 0.5 })));
  assert.equal(lowTrust.suspend, false, 'new or untrusted accounts can never suspend someone on their own');
});

test('reports: three trusted "under 18" reports suspend; two only hide', () => {
  assert.equal(m.scoreReportCase([rep('a', 'underage'), rep('b', 'underage'), rep('c', 'underage')]).suspend, true);
  const two = m.scoreReportCase([rep('a', 'underage'), rep('b', 'underage')]);
  assert.equal(two.suspend, false);
  assert.equal(two.hide, true);
});

test('reports: someone whose reports keep being dismissed counts for less', () => {
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 30 * 86400e3, dismissedReports: 4, decidedReports: 5 }), 0.4);
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 30 * 86400e3, dismissedReports: 1, decidedReports: 5 }), 1);
});

test('reports: a lone mild report closes by itself after two quiet weeks, nothing else does', () => {
  const day = 86400e3;
  assert.equal(m.shouldAutoDismiss({ status: 'open', score: 1, reporters: 1, lastReportAtMs: now - 15 * day }, now), true);
  assert.equal(m.shouldAutoDismiss({ status: 'open', score: 1, reporters: 1, lastReportAtMs: now - 5 * day }, now), false, 'too recent');
  assert.equal(m.shouldAutoDismiss({ status: 'open', score: 6, reporters: 1, lastReportAtMs: now - 15 * day }, now), false, 'a serious reason waits for a person');
  assert.equal(m.shouldAutoDismiss({ status: 'open', score: 2, reporters: 2, lastReportAtMs: now - 15 * day }, now), false, 'two people reported');
  assert.equal(m.shouldAutoDismiss({ status: 'open', score: 1, reporters: 1, hidden: true, lastReportAtMs: now - 15 * day }, now), false);
});

// ---------- Server ----------
const h = createHarness({ port: 3281, env: { CLOUDINARY_URL: 'cloudinary://key:secret@demo' } });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com', ...(extra.admin ? { admin: true } : {}) };
  state.authUsers[uid] = { uid, email: uid + '@example.com', metadata: { creationTime: new Date(now - 60 * 86400e3).toUTCString() } };
  store.set('users/' + uid, { displayName: uid, ...(extra.admin ? { role: 'admin' } : {}), ...(extra.user || {}) });
  store.set('public_profiles/' + uid, { displayName: uid, age: 25, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}
const frame = (uid, ch, i) => `https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/${ch}/${uid}/f${i}.jpg`;
const until = async (fn) => { for (let i = 0; i < 80; i++) { if (fn()) return true; await new Promise(r => setTimeout(r, 10)); } return false; };
const autoActions = () => [...store.keys()].filter(k => k.startsWith('auto_actions/')).map(k => ({ id: k.split('/')[1], ...store.get(k) }));

async function startAndSubmit(uid, me) {
  const st = await h.request('POST', '/verification/start', {}, me);
  assert.equal(st.status, 200, st.body);
  const frames = st.json.steps.map((_, i) => frame(uid, st.json.challengeId, i));
  return h.request('POST', '/verification/submit', { challengeId: st.json.challengeId, frames }, me);
}

test('verification: unusable photos are sent back to retry automatically, with what to fix', async () => {
  const me = user('ade');
  state.faceCheck = async () => ({ verdict: 'retry', reasons: ['pose_not_seen:left'], scores: {}, rulesVersion: 2 });
  await startAndSubmit('ade', me);
  assert.ok(await until(() => store.get('users/ade').photoVerification === 'rejected'));
  assert.match(store.get('users/ade').photoVerificationNote, /turn a little more/);
  assert.equal(store.get('verifications/ade').autoRejected, true);
  assert.notEqual(store.get('users/ade').isVerified, true);
  const s = await h.request('GET', '/verification/status', undefined, me);
  assert.equal(s.json.status, 'rejected');
  assert.ok(autoActions().some(a => a.type === 'verification_rejected' && a.uid === 'ade'), 'logged for the admin');
});

test('verification: after three automatic "try again" answers in a day, a person looks instead', async () => {
  const me = user('bimbo');
  state.faceCheck = async () => ({ verdict: 'retry', reasons: ['no_face:center'], scores: {}, rulesVersion: 2 });
  for (let i = 0; i < 2; i++) {
    await startAndSubmit('bimbo', me);
    assert.ok(await until(() => store.get('users/bimbo').photoVerification === 'rejected'), 'try ' + (i + 1));
  }
  await startAndSubmit('bimbo', me);
  assert.ok(await until(() => store.get('users/bimbo').photoVerification === 'pending'));
  assert.equal(store.get('verifications/bimbo').status, 'pending');
  assert.ok(store.get('verifications/bimbo').autoCheck.reasons.includes('many_tries'));
});

test('verification: no face in the profile photos is answered automatically', async () => {
  const me = user('kemi');
  state.faceCheck = async () => ({ verdict: 'reject', reasons: ['no_profile_face'], scores: { profileFaces: 0 }, rulesVersion: 2 });
  await startAndSubmit('kemi', me);
  assert.ok(await until(() => store.get('users/kemi').photoVerification === 'rejected'));
  assert.match(store.get('users/kemi').photoVerificationNote, /Add a clear photo of your face/);
});

test('verification: a check that crashes is tried once more before anyone has to look', async () => {
  const me = user('tolu');
  let calls = 0;
  state.faceCheck = async () => { calls += 1; if (calls === 1) throw new Error('worker stopped'); return { verdict: 'approve', reasons: [], scores: { profileMatch: 0.61 }, rulesVersion: 2 }; };
  await startAndSubmit('tolu', me);
  assert.ok(await until(() => store.get('users/tolu').isVerified === true));
  assert.equal(calls, 2);
  assert.ok(autoActions().some(a => a.type === 'verification_approved' && a.uid === 'tolu'));
});

test('verification: selfies waiting under the old rules are checked again; ones a person decided are left alone', async () => {
  const boss = user('boss', { admin: true });
  user('old1'); user('old2'); user('done');
  const frames = (uid) => [0, 1, 2].map(i => frame(uid, 'c0', i));
  store.set('verifications/old1', { status: 'pending', frames: frames('old1'), steps: ['center', 'left', 'right'], autoCheck: { verdict: 'review', reasons: ['profile_mismatch'], scores: { profileMatch: 0.42 } } });
  store.set('verifications/old2', { status: 'pending', frames: frames('old2'), steps: ['center', 'left', 'right'], autoCheck: { verdict: 'review', reasons: ['pose_not_seen:left'] } });
  store.set('verifications/done', { status: 'pending', frames: frames('done'), steps: ['center', 'left', 'right'], decidedBy: 'boss', autoCheck: { verdict: 'review', reasons: [] } });
  state.faceCheck = async (job) => (job.frameUrls[0].includes('/old1/')
    ? { verdict: 'approve', reasons: [], scores: { profileMatch: 0.44 }, rulesVersion: 2 }
    : { verdict: 'retry', reasons: ['pose_not_seen:left'], scores: {}, rulesVersion: 2 });
  assert.equal((await h.request('POST', '/admin/verifications/recheck', {}, user('nobody'))).status, 403);
  const r = await h.request('POST', '/admin/verifications/recheck', {}, boss);
  assert.equal(r.status, 200, r.body);
  assert.equal(r.json.checked, 2);
  assert.equal(r.json.approved, 1);
  assert.equal(r.json.rejected, 1);
  assert.equal(store.get('users/old1').isVerified, true);
  assert.equal(store.get('public_profiles/old1').verified, true);
  assert.equal(store.get('users/old2').photoVerification, 'rejected');
  assert.equal(store.get('verifications/done').status, 'pending', 'a person already decided this one');
  assert.ok(state.faceJobs[0].profileUrls.includes('https://x/old1.jpg'), 'compared with the current profile photos');
  const again = await h.request('POST', '/admin/verifications/recheck', {}, boss);
  assert.equal(again.json.checked, 0, 'already checked under the current rules');
});

test('verification: a check interrupted by a restart runs again instead of going to a person', async () => {
  const me = user('femi', { user: { photoVerification: 'checking' } });
  store.set('verifications/femi', { status: 'checking', submittedAt: { toMillis: () => Date.now() - 11 * 60 * 1000 }, frames: [0, 1, 2].map(i => frame('femi', 'c1', i)), steps: ['center', 'left', 'right'], profilePhotos: ['https://x/femi.jpg'] });
  state.faceCheck = async () => ({ verdict: 'approve', reasons: [], scores: { profileMatch: 0.7 }, rulesVersion: 2 });
  const s = await h.request('GET', '/verification/status', undefined, me);
  assert.equal(s.json.status, 'checking');
  assert.ok(await until(() => store.get('users/femi').isVerified === true));
});

test('automatic actions: the admin sees them and can undo a badge', async () => {
  const boss = user('boss', { admin: true });
  const me = user('sade');
  state.faceCheck = async () => ({ verdict: 'approve', reasons: [], scores: { profileMatch: 0.66 }, rulesVersion: 2 });
  await startAndSubmit('sade', me);
  assert.ok(await until(() => store.get('users/sade').isVerified === true));
  assert.equal((await h.request('GET', '/admin/auto-actions', undefined, me)).status, 403);
  const list = await h.request('GET', '/admin/auto-actions', undefined, boss);
  assert.equal(list.status, 200, list.body);
  const item = list.json.items.find(a => a.uid === 'sade');
  assert.equal(item.type, 'verification_approved');
  assert.equal(item.detail.profileMatch, 0.66);
  const undo = await h.request('POST', '/admin/auto-actions/undo', { id: item.id }, boss);
  assert.equal(undo.status, 200, undo.body);
  assert.equal(store.get('users/sade').isVerified, false);
  assert.equal(store.get('public_profiles/sade').verified, false);
  assert.equal(store.get('auto_actions/' + item.id).undone, true);
  assert.equal((await h.request('POST', '/admin/auto-actions/undo', { id: item.id }, boss)).json.already, true, 'undo twice is harmless');
});

test('reports: strong reports suspend automatically, and the admin can lift it with one tap', async () => {
  const boss = user('boss', { admin: true });
  user('fraud');
  const reasons = ['scam', 'scam', 'violence', 'scam', 'sexual'];
  for (let i = 0; i < reasons.length; i++) {
    const r = await h.request('POST', '/reports', { reportedUserId: 'fraud', reason: reasons[i] }, user('rep' + i));
    assert.equal(r.status, 200, r.body);
  }
  assert.equal(store.get('users/fraud').suspended, true);
  assert.equal(store.get('public_profiles/fraud').active, false);
  // Temporary, while a person reviews it: they can still sign in to see why and appeal, but
  // everything else is refused.
  assert.equal(state.authUsers.fraud.customClaims.restricted, true, 'blocked from the app');
  assert.equal(store.get('users/fraud').standing.level, 'suspension');
  assert.equal(store.get('users/fraud').standing.by, 'auto');
  assert.ok(store.get('users/fraud').standing.endsAtMs > Date.now(), 'never an automatic ban');
  assert.equal(store.get('moderation_cases/fraud').suspendedBy, 'auto');
  const action = autoActions().find(a => a.type === 'report_suspended' && a.uid === 'fraud');
  assert.ok(action, 'logged');
  const cases = await h.request('GET', '/admin/report-cases', undefined, boss);
  assert.equal(cases.json.cases[0].suspendedBy, 'auto');
  const restore = await h.request('POST', '/admin/report-cases/decide', { uid: 'fraud', action: 'restore' }, boss);
  assert.equal(restore.status, 200, restore.body);
  assert.equal(store.get('users/fraud').suspended, false, 'restoring lifts an automatic suspension');
  assert.equal(store.get('public_profiles/fraud').active, true);
});

test('reports: undoing an automatic hide restores the profile and closes the case', async () => {
  const boss = user('boss', { admin: true });
  user('maybe');
  for (const r of ['q1', 'q2', 'q3']) await h.request('POST', '/reports', { reportedUserId: 'maybe', reason: 'fake' }, user(r));
  assert.equal(store.get('public_profiles/maybe').active, false);
  const action = autoActions().find(a => a.type === 'report_hidden' && a.uid === 'maybe');
  assert.ok(action);
  const undo = await h.request('POST', '/admin/auto-actions/undo', { id: action.id }, boss);
  assert.equal(undo.status, 200, undo.body);
  assert.equal(store.get('public_profiles/maybe').active, true);
  assert.equal(store.get('moderation_cases/maybe').status, 'closed');
  assert.equal(store.get('moderation_cases/maybe').hidden, false);
});

test('members: find someone by email or name, give and remove the badge, see the overview', async () => {
  const boss = user('boss', { admin: true });
  user('ngozi_uid_000000000000', { user: { displayName: 'Ngozi', phone: '+2348031234567' } });
  store.set('public_profiles/ngozi_uid_000000000000', { displayName: 'Ngozi', age: 27, active: true, image: 'https://x/n.jpg' });
  assert.equal((await h.request('GET', '/admin/users/search?q=ngo', undefined, user('nobody'))).status, 403);
  const byEmail = await h.request('GET', '/admin/users/search?q=' + encodeURIComponent('ngozi_uid_000000000000@example.com'), undefined, boss);
  assert.equal(byEmail.status, 200, byEmail.body);
  assert.equal(byEmail.json.members[0].uid, 'ngozi_uid_000000000000');
  assert.equal(byEmail.json.members[0].phone, '+2348031234567');
  const byName = await h.request('GET', '/admin/users/search?q=ngo', undefined, boss);
  assert.ok(byName.json.members.some(x => x.name === 'Ngozi'));
  const byId = await h.request('GET', '/admin/users/search?q=ngozi_uid_000000000000', undefined, boss);
  assert.equal(byId.json.members.length, 1);
  assert.equal((await h.request('GET', '/admin/users/search?q=n', undefined, boss)).status, 400);
  const give = await h.request('POST', '/admin/users/verify', { userId: 'ngozi_uid_000000000000', verified: true }, boss);
  assert.equal(give.status, 200, give.body);
  assert.equal(store.get('public_profiles/ngozi_uid_000000000000').verified, true);
  await h.request('POST', '/admin/users/verify', { userId: 'ngozi_uid_000000000000', verified: false }, boss);
  assert.equal(store.get('users/ngozi_uid_000000000000').isVerified, false);
  const ov = await h.request('GET', '/admin/overview', undefined, boss);
  assert.equal(ov.status, 200, ov.body);
  assert.ok(ov.json.auto && ov.json.auto.day && ov.json.auto.week);
});

test('admin board has the new pages and tools', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'admin.html'), 'utf8');
  for (const id of ['data-page="auto"', 'data-page="members"', 'id="autoGrid"', 'id="memberSearch"', 'id="verifyRecheckBtn"', '/admin/auto-actions/undo', '/admin/users/search', '/admin/overview']) {
    assert.ok(html.includes(id), id);
  }
});
