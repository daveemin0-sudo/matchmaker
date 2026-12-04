/* Photo verification: own selfie only, admin decides, badge goes public. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3196, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo' } });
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
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: 'https://evil.example/x.jpg', pose: 'wave' }, me)).status, 400);
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: selfie('someone_else'), pose: 'wave' }, me)).status, 400);
  assert.equal((await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'dance' }, me)).status, 400);
  const ok = await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'wave' }, me);
  assert.equal(ok.status, 200);
  assert.equal(store.get('verifications/ada').status, 'pending');
  assert.equal(store.get('users/ada').photoVerification, 'pending');
  assert.notEqual(store.get('users/ada').isVerified, true, 'submitting does not verify');
});

test('only an admin decides; approval shows the badge in Discover', async () => {
  const me = user('ada');
  await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'wave' }, me);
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
  await h.request('POST', '/verification/submit', { selfieUrl: selfie('ada'), pose: 'wave' }, me);
  const boss = user('boss', { role: 'admin' });
  state.idTokens.tok_boss.admin = true;
  await h.request('POST', '/admin/verifications/decide', { uid: 'ada', approve: false, reason: 'Face not clear' }, boss);
  assert.equal(store.get('users/ada').photoVerification, 'rejected');
  assert.equal(store.get('users/ada').photoVerificationNote, 'Face not clear');
  assert.equal(store.get('public_profiles/ada').verified, false);
});
