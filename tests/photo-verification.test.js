/* Photo verification: own selfie only, admin decides, badge goes public. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3196, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo', ADMIN_EMAILS: 'Owner@Gmail.com, second@gmail.com' } });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com' };
  store.set('users/' + uid, { displayName: uid, ...extra });
  store.set('public_profiles/' + uid, { displayName: uid, age: 25, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}
const selfie = (uid) => `https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/${uid}/abc.jpg`;

test('a member can only submit their own selfie from the app\'s folder', async () => {
  const me = user('ada');
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: 'https://evil.example/x.jpg', pose: 'thumbs_up' }, me)).status, 400);
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: selfie('someone_else'), pose: 'thumbs_up' }, me)).status, 400);
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'dance' }, me)).status, 400);
  const ok = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'thumbs_up' }, me);
  assert.equal(ok.status, 200);
  assert.equal(store.get('verifications/ada').status, 'pending');
  assert.equal(store.get('users/ada').photoVerification, 'pending');
  assert.notEqual(store.get('users/ada').isVerified, true, 'submitting does not verify');
});

test('only an admin decides; approval shows the badge in Discover', async () => {
  const me = user('ada');
  await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'thumbs_up' }, me);
  assert.equal((await h.request('POST', '/admin/verifications/decide', { uid: 'ada', approve: true }, me)).status, 403);
  const boss = user('boss', { role: 'admin' });
  state.idTokens.tok_boss.admin = true;
  const r = await h.request('POST', '/admin/verifications/decide', { uid: 'ada', approve: true }, boss);
  assert.equal(r.status, 200, r.body);
  assert.equal(store.get('users/ada').isVerified, true);
  assert.equal(store.get('public_profiles/ada').verified, true);
  const viewer = user('zed');
  const d = await h.request('GET', '/discovery', undefined, viewer);
  assert.equal(d.json.users.find(u => u.id === 'ada').isVerified, true);
});

test('a rejection tells the member why', async () => {
  const me = user('ada');
  await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'thumbs_up' }, me);
  const boss = user('boss', { role: 'admin' });
  state.idTokens.tok_boss.admin = true;
  await h.request('POST', '/admin/verifications/decide', { uid: 'ada', approve: false, reason: 'Face not clear' }, boss);
  assert.equal(store.get('users/ada').photoVerification, 'rejected');
  assert.equal(store.get('users/ada').photoVerificationNote, 'Face not clear');
  assert.equal(store.get('public_profiles/ada').verified, false);
});

test('what the phone claims about its own checks never verifies anyone', async () => {
  const me = user('ola');
  const r = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ola'), pose: 'thumbs_up', checks: { ran: true, faces: 1, pose: true, profileFaces: 2, similarity: 0.99 } }, me);
  assert.equal(r.json.status, 'pending');
  assert.notEqual(store.get('users/ola').isVerified, true);
  assert.notEqual(store.get('verifications/ola').autoApproved, true);
});

const frame = (uid, ch, i) => `https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/${ch}/${uid}/f${i}.jpg`;
const until = async (fn) => { for (let i = 0; i < 50; i++) { if (fn()) return true; await new Promise(r => setTimeout(r, 10)); } return false; };

async function startAndSubmit(uid, me) {
  const st = await h.request('POST', '/verification/start', {}, me);
  assert.equal(st.status, 200, st.body);
  assert.equal(st.json.steps[0], 'center');
  assert.deepEqual([...st.json.steps].sort(), ['center', 'left', 'right']);
  const frames = st.json.steps.map((_, i) => frame(uid, st.json.challengeId, i));
  const sub = await h.request('POST', '/verification/submit', { challengeId: st.json.challengeId, frames, checks: { similarity: 1 } }, me);
  return { st, sub, frames };
}

test('live check: the server\'s own face check verifies a clear match', async () => {
  const me = user('ada', { });
  state.faceCheck = async () => ({ verdict: 'approve', reasons: [], scores: { profileMatch: 0.86 } });
  const { st, sub, frames } = await startAndSubmit('ada', me);
  assert.equal(sub.json.status, 'checking');
  assert.equal(state.faceJobs.length, 1);
  assert.deepEqual(state.faceJobs[0].frameUrls, frames);
  assert.deepEqual(state.faceJobs[0].steps, st.json.steps);
  assert.ok(state.faceJobs[0].profileUrls.includes('https://x/ada.jpg'), 'compared with the profile photos');
  assert.ok(await until(() => store.get('users/ada').isVerified === true));
  assert.equal(store.get('public_profiles/ada').verified, true);
  assert.equal(store.get('verifications/ada').autoApproved, true);
  const s = await h.request('GET', '/verification/status', undefined, me);
  assert.equal(s.json.status, 'approved');
});

test('live check: anything unclear goes to a person, with a reason the member understands', async () => {
  const me = user('bayo');
  state.faceCheck = async () => ({ verdict: 'review', reasons: ['profile_mismatch'], scores: { profileMatch: 0.41 } });
  await startAndSubmit('bayo', me);
  assert.ok(await until(() => store.get('users/bayo').photoVerification === 'pending'));
  assert.notEqual(store.get('users/bayo').isVerified, true);
  assert.match(store.get('users/bayo').photoVerificationNote, /your profile photos/);
  assert.equal(store.get('verifications/bayo').status, 'pending');
  const s = await h.request('GET', '/verification/status', undefined, me);
  assert.equal(s.json.status, 'pending');
});

test('live check: if the check itself fails, a person reviews (never approved by accident)', async () => {
  const me = user('chi');
  state.faceCheck = async () => { throw new Error('out of memory'); };
  await startAndSubmit('chi', me);
  assert.ok(await until(() => store.get('users/chi').photoVerification === 'pending'));
  assert.notEqual(store.get('users/chi').isVerified, true);
});

test('live check: frames must come from this member\'s fresh, unused challenge', async () => {
  const me = user('dan');
  const st = await h.request('POST', '/verification/start', {}, me);
  const ch = st.json.challengeId;
  const ok = st.json.steps.map((_, i) => frame('dan', ch, i));
  const bad = async (body) => (await h.request('POST', '/verification/submit', body, me)).status;
  assert.equal(await bad({ challengeId: 'nope', frames: ok }), 400, 'unknown challenge');
  assert.equal(await bad({ challengeId: ch, frames: ok.map((_, i) => frame('eve', ch, i)) }), 400, 'someone else\'s folder');
  assert.equal(await bad({ challengeId: ch, frames: ok.map((_, i) => frame('dan', 'old', i)) }), 400, 'another challenge\'s photos');
  assert.equal(await bad({ challengeId: ch, frames: [ok[0], ok[0], ok[0]] }), 400, 'the same photo three times');
  assert.equal(await bad({ challengeId: ch, frames: ok.slice(0, 2) }), 400, 'missing a step');
  assert.equal(await bad({ challengeId: ch, frames: ok.map(u => u.replace('res.cloudinary.com/demo', 'evil.example')) }), 400);
  assert.equal(state.faceJobs.length, 0);
  assert.equal(await bad({ challengeId: ch, frames: ok }), 200);
  assert.equal(await bad({ challengeId: ch, frames: ok }), 400, 'a challenge works once');
  store.set('verification_challenges/dan', { ...store.get('verification_challenges/dan'), used: false, expiresAt: Date.now() - 1 });
  store.set('users/dan', { ...store.get('users/dan'), photoVerification: 'pending' });
  assert.equal(await bad({ challengeId: ch, frames: ok }), 400, 'expired');
});

test('a check that never finished goes to a person instead of hanging forever', async () => {
  const me = user('fola', { photoVerification: 'checking' });
  store.set('verifications/fola', { status: 'checking', submittedAt: { toMillis: () => Date.now() - 11 * 60 * 1000 } });
  const s = await h.request('GET', '/verification/status', undefined, me);
  assert.equal(s.json.status, 'pending');
  assert.equal(store.get('users/fola').photoVerification, 'pending');
});

test('ADMIN_EMAILS lets the owner in with a verified email and records the admin role', async () => {
  user('owner');
  state.idTokens.tok_owner = { uid: 'owner', email: 'owner@gmail.com', email_verified: true };
  const r = await h.request('GET', '/admin/verifications', undefined, { Authorization: 'Bearer tok_owner' });
  assert.equal(r.status, 200);
  assert.equal(store.get('users/owner').role, 'admin');
  user('fake');
  state.idTokens.tok_fake = { uid: 'fake', email: 'second@gmail.com', email_verified: false };
  assert.equal((await h.request('GET', '/admin/verifications', undefined, { Authorization: 'Bearer tok_fake' })).status, 403, 'unverified email is not enough');
});

test('deleting an account also deletes verification selfies, referral records and the member\'s uploaded media', async () => {
  const me = user('gone', { referralCode: 'ABC234' });
  store.set('verifications/gone', { status: 'approved', frames: ['https://res.cloudinary.com/demo/image/upload/v1/hookme/verification/c1/gone/f0.jpg'] });
  store.set('verification_challenges/gone', { challengeId: 'c1' });
  store.set('referrals/gone', { inviter: 'x' });
  store.set('referral_codes/ABC234', { uid: 'gone' });
  state.fetchUrls = [];
  const r = await h.request('POST', '/account/delete', {}, me);
  assert.equal(r.status, 200, r.body);
  for (const k of ['verifications/gone', 'verification_challenges/gone', 'referrals/gone', 'referral_codes/ABC234', 'users/gone']) assert.ok(!store.has(k), k);
  assert.ok(state.fetchUrls.some(u => /resources\/image\/tags\/owner_gone/.test(u)), 'tagged images deleted');
  assert.ok(state.fetchUrls.some(u => /resources\/video\/tags\/owner_gone/.test(u)), 'tagged videos deleted');
  assert.ok(state.fetchUrls.some(u => /public_ids%5B%5D|public_ids\[\]=hookme%2Fverification%2Fc1%2Fgone%2Ff0/.test(u)), 'older selfies deleted by name');
});

test('every upload ticket tags the file with its owner (so it can be deleted with the account)', async () => {
  const me = user('tagme');
  const r = await h.request('POST', '/media/sign', { path: 'verification/c9', kind: 'image' }, me);
  assert.equal(r.status, 200, r.body);
  assert.equal(r.json.fields.tags, 'owner_tagme');
});

test('deleting an account keeps the reports other members made about that person', async () => {
  const me = user('baddie');
  store.set('reports/r1', { reportedBy: 'victim', reporterId: 'victim', reportedUserId: 'baddie', reason: 'scam', status: 'open' });
  store.set('reports/r2', { reportedBy: 'baddie', reporterId: 'baddie', reportedUserId: 'victim', reason: 'other', status: 'open' });
  const r = await h.request('POST', '/account/delete', {}, me);
  assert.equal(r.status, 200, r.body);
  assert.ok(store.has('reports/r1'), 'evidence about them is kept');
  assert.equal(store.get('reports/r1').reportedUserDeleted, true);
  const theirs = store.get('reports/r2');
  assert.equal(theirs.reportedUserId, 'victim', 'a report they made is not lost when they leave');
  assert.match(theirs.reportedBy, /^deleted_/, 'but nothing in it says who made it');
  assert.equal(theirs.reporterId, theirs.reportedBy);
  assert.doesNotMatch(JSON.stringify(theirs), /baddie/);
});
