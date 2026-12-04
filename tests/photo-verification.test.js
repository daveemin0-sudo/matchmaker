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

test('a clear phone check (one face, pose seen, strong match) verifies straight away; anything else waits for a person', async () => {
  const me = user('ola');
  const weak = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ola'), pose: 'thumbs_up', checks: { ran: true, faces: 1, pose: false, profileFaces: 1, similarity: 0.9 } }, me);
  assert.equal(weak.json.status, 'pending', 'pose not seen: a person checks');
  const low = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ola'), pose: 'thumbs_up', checks: { ran: true, faces: 1, pose: true, profileFaces: 1, similarity: 0.42 } }, me);
  assert.equal(low.json.status, 'pending', 'face does not match: a person checks');
  const ok = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ola'), pose: 'thumbs_up', checks: { ran: true, faces: 1, pose: true, profileFaces: 2, similarity: 0.88 } }, me);
  assert.equal(ok.json.status, 'approved');
  assert.equal(store.get('users/ola').isVerified, true);
  assert.equal(store.get('public_profiles/ola').verified, true);
  assert.equal(store.get('verifications/ola').autoApproved, true);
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
