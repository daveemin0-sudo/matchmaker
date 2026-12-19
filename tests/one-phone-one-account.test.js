/* One phone number, one account (like WhatsApp). A number already on another account can't be
   used for a new account, or added to a second account later. Accounts from before the rule
   that already share a number keep it. Runs the real server file (helpers/backend-harness.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3234 });
const { store, state } = h;
const root = path.join(__dirname, '..');

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

function asUser(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, ...extra };
  return { Authorization: 'Bearer tok_' + uid };
}
const claim = (uid, phone) => h.request('POST', '/phone/claim', { phone }, asUser(uid));

test('a new number is saved to the account, in one format, and recorded as theirs', async () => {
  store.set('users/ada1', { name: 'Ada' });
  const res = await claim('ada1', '0803 123 4567');
  assert.equal(res.status, 200);
  assert.equal(res.json.phone, '+2348031234567');
  assert.equal(store.get('users/ada1').phone, '+2348031234567');
  assert.equal(store.get('users/ada1').phoneVerified, false);
  assert.equal(store.get('phone_numbers/+2348031234567').uid, 'ada1');
});

test('the same number in any format can\'t go on a second account', async () => {
  store.set('users/ada2', { name: 'Ada' });
  await claim('ada2', '+2348031234567');
  for (const same of ['08031234567', '+234 803 123 4567', '2348031234567', '+234 0803 123 4567', '803-123-4567']) {
    store.set('users/bob2', { name: 'Bob' });
    const res = await claim('bob2', same);
    assert.equal(res.status, 409, same);
    assert.equal(res.json.code, 'phone_taken');
    assert.match(res.json.error, /already used on another Hook Me by Sam account/);
    assert.equal(store.get('users/bob2').phone, undefined, 'nothing written to the second account');
  }
});

test('accounts from before the rule count: their saved number, in any old format, is taken', async () => {
  store.set('users/old3', { name: 'Old', phone: '08031234567' });
  store.set('users/bob3', { name: 'Bob' });
  const res = await claim('bob3', '+2348031234567');
  assert.equal(res.status, 409);
  assert.equal(store.has('phone_numbers/+2348031234567'), false);
});

test('a number verified on another account (its Firebase sign-in) is taken too', async () => {
  asUser('ver4', { phoneNumber: '+2348031234567' });
  store.set('users/bob4', { name: 'Bob' });
  assert.equal((await claim('bob4', '08031234567')).status, 409);
});

test('two old accounts that already share a number keep it; a third can\'t join them', async () => {
  store.set('users/a15', { name: 'A1', phone: '+2348031234567' });
  store.set('users/a25', { name: 'A2', phone: '+2348031234567' });
  assert.equal((await claim('a15', '+2348031234567')).status, 200);
  assert.equal((await claim('a25', '08031234567')).status, 200, 'their own number is not taken from them');
  assert.equal(store.get('users/a25').phone, '+2348031234567', 'left as it was');
  store.set('users/a35', { name: 'A3' });
  assert.equal((await claim('a35', '+2348031234567')).status, 409);
});

test('changing to a new number frees the old one', async () => {
  store.set('users/ada6', { name: 'Ada' });
  await claim('ada6', '08031234567');
  assert.equal((await claim('ada6', '08039999999')).status, 200);
  assert.equal(store.has('phone_numbers/+2348031234567'), false);
  assert.equal(store.get('phone_numbers/+2348039999999').uid, 'ada6');
  store.set('users/bob6', { name: 'Bob' });
  assert.equal((await claim('bob6', '08031234567')).status, 200);
});

test('a verified number is changed in Settings with a code, not here', async () => {
  store.set('users/ada7', { name: 'Ada', phone: '+2348031234567', phoneVerified: true });
  const res = await claim('ada7', '08039999999');
  assert.equal(res.status, 409);
  assert.equal(store.get('users/ada7').phone, '+2348031234567');
});

test('claiming needs a signed-in account and a real Nigerian number', async () => {
  assert.equal((await h.request('POST', '/phone/claim', { phone: '08031234567' })).status, 401);
  store.set('users/ada8', { name: 'Ada' });
  assert.equal((await claim('ada8', '12345')).status, 400);
});

test('deleting an account frees its number for a new account', async () => {
  const auth = asUser('carol9');
  store.set('users/carol9', { name: 'Carol' });
  await h.request('POST', '/phone/claim', { phone: '08031234567' }, auth);
  state.bucketMissing = true;
  assert.equal((await h.request('POST', '/account/delete', {}, auth)).status, 200);
  assert.equal(store.has('phone_numbers/+2348031234567'), false);
  store.set('users/bob9', { name: 'Bob' });
  assert.equal((await claim('bob9', '08031234567')).status, 200);
});

test('verifying a number in Settings is refused when another account has it', async () => {
  const phone = '+2348031234567';
  store.set('phone_numbers/' + phone, { uid: 'ada10' });
  store.set('users/bob10', { name: 'Bob' });
  store.set('otp_requests/' + crypto.createHash('sha256').update(phone).digest('hex'), { pinId: 'p1', expiresAt: { toMillis: () => Date.now() + 60000 } });
  state.paystackVerifyResponse = { verified: true }; // the stubbed SMS service says the code is right
  const res = await h.request('POST', '/auth/verify-phone', { phone, otp: '123456' }, asUser('bob10'));
  assert.equal(res.status, 409);
  assert.equal(res.json.code, 'phone_taken');
  assert.ok(!state.authCalls.some(c => c.fn === 'updateUser'), 'the number is not linked to the second account');
  assert.equal(store.get('users/bob10').phone, undefined);
});

test('sign-up can ask whether a number is free before the account exists (yes or no only)', async () => {
  const free = await h.request('POST', '/phone/check', { phone: '08031234567' });
  assert.deepEqual(free.json, { available: true });
  store.set('phone_numbers/+2348031234567', { uid: 'ada' });
  const taken = await h.request('POST', '/phone/check', { phone: '+234 803 123 4567' });
  assert.equal(taken.json.available, false);
  assert.equal(JSON.stringify(taken.json).includes('ada'), false, 'never says whose number it is');
  assert.equal((await h.request('POST', '/phone/check', { phone: 'abc' })).status, 400);
});

test('before sign-up, numbers on older accounts and verified sign-ins also count as taken', async () => {
  // An older account whose number has no phone_numbers entry, saved in an old format.
  store.set('users/old11', { name: 'Old', phone: '08031234567' });
  const onRecord = await h.request('POST', '/phone/check', { phone: '+2348031234567' });
  assert.equal(onRecord.json.available, false);
  assert.match(onRecord.json.error, /already used on another Hook Me by Sam account/);
  // A number verified on an account's Firebase sign-in only.
  asUser('ver11', { phoneNumber: '+2348039999999' });
  assert.equal((await h.request('POST', '/phone/check', { phone: '08039999999' })).json.available, false);
  // A number nobody has is still free.
  assert.deepEqual((await h.request('POST', '/phone/check', { phone: '08035555555' })).json, { available: true });
});

test('the check allows only a few tries per connection', async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await h.request('POST', '/phone/check', { phone: '0803123456' + (i % 10) });
  assert.equal(last.status, 429);
});

// ---- the app ----
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');

test('sign-up checks the number before making the account, and never writes the number itself', () => {
  const signup = script.slice(script.indexOf('async function completeSignup('), script.indexOf('// INTELLIGENT MATCHMAKING'));
  const check = signup.indexOf("checkPhoneAvailable('+234' + phone)");
  assert.ok(check > 0 && check < signup.indexOf('createUserWithEmailAndPassword('), 'checked first');
  const profile = signup.slice(signup.indexOf('const profileData = {'), signup.indexOf('isVip: false', signup.indexOf('const profileData = {')));
  assert.doesNotMatch(profile, /\bphone:/, 'the account record is written without the number');
  const write = signup.indexOf(".doc(user.uid).set(profileData)");
  assert.ok(signup.indexOf("claimAccountPhone('+234' + phone)") > write, 'the server saves it after the record exists');
});

test('Settings shows why a number couldn\'t be added', () => {
  const verify = script.slice(script.indexOf('async function verifyPhoneOtp('), script.indexOf('// STORY UPLOADS'));
  assert.match(verify, /failReason \|\| 'Incorrect code/);
});

test('the app can\'t write a phone number or read who owns one (rules)', () => {
  const serverOnly = rules.match(/function serverOnlyUserFields\(\) \{([\s\S]*?)\}/)[1];
  assert.match(serverOnly, /'phone'/);
  assert.match(rules, /match \/phone_numbers\/\{phone\} \{\s*\n\s*allow read, write: if false;/);
});
