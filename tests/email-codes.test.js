/* Email codes at sign-up. The server makes a 6-digit code, Termii emails it from the
   hookmebysam.com sender, and the account is made only after the code is right. New email
   accounts that never entered a code can't show in or browse Discover; accounts from before
   codes were switched on, and Google accounts, are left alone. Runs the real server file. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3270, env: { TERMII_API_KEY: 'termii_test_key', TERMII_EMAIL_CONFIG_ID: 'cfg-123' } });
const { store, state } = h;
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const SINCE = Date.parse('2026-12-18T12:00:00Z');
test.before(() => h.start());
test.beforeEach(() => { h.reset(); store.set('app_config/email_codes', { since: { toMillis: () => SINCE } }); });
test.after(() => h.stop());

const sentCodes = () => state.fetchBodies.filter(b => b.url.includes('/api/email/otp/send')).map(b => b.body);
const lastCode = () => sentCodes().slice(-1)[0].code;
let ipN = 0; // each send from its own address, so the per-address limit doesn't trip across tests
const freshIp = () => ({ 'X-Forwarded-For': `10.9.0.${++ipN}` });
const send = (email, headers) => h.request('POST', '/auth/email-code/send', { email }, { ...freshIp(), ...headers });
const verify = (email, code, headers) => h.request('POST', '/auth/email-code/verify', { email, code }, headers);
function emailUser(uid, { created = '2026-12-18T15:00:00Z', verified = false, provider = 'password', email = uid + '@example.com' } = {}) {
  state.idTokens['tok_' + uid] = { uid, email, email_verified: verified };
  state.authUsers[uid] = { uid, email, emailVerified: verified, disabled: false, providerData: [{ providerId: provider }], metadata: { creationTime: new Date(created).toUTCString() } };
  return { Authorization: 'Bearer tok_' + uid };
}
const wrongOf = (code) => String((Number(code) + 1) % 1000000).padStart(6, '0');

test('the server says email codes are on, so the app asks for one', async () => {
  const res = await h.request('GET', '/health');
  assert.equal(res.json.dependencies.emailCodes, true);
});

test('a sign-up code goes to Termii from the hookmebysam.com email setup, and only its hash is kept', async () => {
  const res = await send('Ada@Example.com');
  assert.equal(res.status, 200);
  assert.equal(res.json.resendAfter, 60);
  const [body] = sentCodes();
  assert.equal(body.api_key, 'termii_test_key');
  assert.equal(body.email_configuration_id, 'cfg-123');
  assert.equal(body.email_address, 'ada@example.com');
  assert.match(body.code, /^\d{6}$/);
  const saved = [...store.entries()].find(([k]) => k.startsWith('email_codes/'))[1];
  assert.ok(saved.codeHash && saved.codeHash !== body.code);
  assert.ok(Object.values(saved).every(v => v !== body.code), 'the code itself is never stored');
});

test('a new code waits a minute, and an email that already has an account signs in instead', async () => {
  await send('ada@example.com');
  const again = await send('ada@example.com');
  assert.equal(again.status, 429);
  assert.equal(again.json.code, 'resend_wait');
  assert.ok(again.json.retryAfter > 0 && again.json.retryAfter <= 60);
  assert.equal(sentCodes().length, 1);

  emailUser('bob', { email: 'bob@example.com' });
  const taken = await send('bob@example.com');
  assert.equal(taken.status, 409);
  assert.equal(taken.json.code, 'email_in_use');
  assert.equal(sentCodes().length, 1, 'no email sent');
});

test('Termii failing to send says so and keeps no code', async () => {
  state.termiiEmail = { status: 400, json: { message: 'Email configuration not found' } };
  const res = await send('ada@example.com');
  assert.equal(res.status, 502);
  assert.ok(![...store.keys()].some(k => k.startsWith('email_codes/')));
});

test('a wrong code counts down the tries; after 5 even the right code is refused', async () => {
  await send('ada@example.com');
  const code = lastCode();
  const first = await verify('ada@example.com', wrongOf(code));
  assert.equal(first.status, 400);
  assert.equal(first.json.code, 'wrong_code');
  assert.equal(first.json.triesLeft, 4);
  for (let i = 0; i < 4; i++) await verify('ada@example.com', wrongOf(code));
  const right = await verify('ada@example.com', code);
  assert.equal(right.status, 429);
  assert.equal(right.json.code, 'too_many_tries');
});

test('the right code gives a one-time proof; the code then stops working', async () => {
  await send('ada@example.com');
  const code = lastCode();
  const ok = await verify('ADA@example.com', code);
  assert.equal(ok.status, 200);
  assert.match(ok.json.proof, /^[a-f0-9]{48}$/);
  const reused = await verify('ada@example.com', code);
  assert.equal(reused.status, 400);
  assert.equal(reused.json.code, 'code_expired');
});

test('an old code has expired', async () => {
  await send('ada@example.com');
  const key = [...store.keys()].find(k => k.startsWith('email_codes/'));
  store.set(key, { ...store.get(key), expiresAt: { toMillis: () => Date.now() - 1000 } });
  const res = await verify('ada@example.com', lastCode());
  assert.equal(res.status, 400);
  assert.equal(res.json.code, 'code_expired');
});

test('the new account hands back the proof and is marked confirmed, once, and only for its own email', async () => {
  await send('ada@example.com');
  const { json } = await verify('ada@example.com', lastCode());
  const other = emailUser('eve', { email: 'eve@example.com' });
  const wrong = await h.request('POST', '/auth/email-code/claim', { proof: json.proof }, other);
  assert.equal(wrong.status, 400);

  const ada = emailUser('ada', { email: 'ada@example.com' });
  const res = await h.request('POST', '/auth/email-code/claim', { proof: json.proof }, ada);
  assert.equal(res.status, 200);
  assert.deepEqual(state.authCalls.find(c => c.fn === 'updateUser').args, ['ada', { emailVerified: true }]);
  assert.equal(store.get('users/ada').emailVerified, true);

  state.authUsers.ada.emailVerified = false; // pretend it didn't stick: the proof is still used up
  const again = await h.request('POST', '/auth/email-code/claim', { proof: json.proof }, ada);
  assert.equal(again.status, 400);
});

test('a new email account that never entered its code can\'t browse or show in Discover', async () => {
  const ada = emailUser('ada', { email: 'ada@example.com' });
  store.set('users/ada', { name: 'Ada', age: 25 });
  for (const [method, url] of [['GET', '/discovery'], ['POST', '/profiles/sync']]) {
    const res = await h.request(method, url, method === 'POST' ? {} : undefined, ada);
    assert.equal(res.status, 403, url);
    assert.equal(res.json.code, 'email_unverified', url);
  }
});

test('accounts from before codes were on, Google accounts and confirmed accounts are not asked', async () => {
  const cases = [
    emailUser('old', { created: '2026-12-01T10:00:00Z' }),
    emailUser('goo', { provider: 'google.com', verified: true }),
    emailUser('linked', { verified: true }),
  ];
  for (const headers of cases) {
    const res = await h.request('GET', '/discovery', undefined, headers);
    assert.notEqual(res.json && res.json.code, 'email_unverified');
  }
});

test('signed in, the code goes to the account\'s own email and confirms it', async () => {
  const ada = emailUser('ada', { email: 'ada@example.com' });
  const res = await send('someone@else.com', ada);
  assert.equal(res.status, 200);
  assert.equal(sentCodes()[0].email_address, 'ada@example.com');
  const ok = await h.request('POST', '/auth/email-code/verify', { code: lastCode() }, ada);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.verified, true);
  assert.equal(store.get('users/ada').emailVerified, true);
});

test('codes switch on only with both Termii settings; voice has a place to go later', () => {
  const src = read('webhook-server/index.js');
  assert.match(src, /const EMAIL_CODES_ON = Boolean\(TERMII_API_KEY && TERMII_EMAIL_CONFIG_ID\)/);
  assert.match(src, /async function deliverCode\(channel, target, code\)/);
});

test('sign-up asks for the code before the account is made, and hands back the proof after', () => {
  const js = read('script.js');
  const html = read('index.html');
  assert.match(html, /id="signupStep5"[\s\S]*id="signupCodeInput"[\s\S]*id="signupCodeResendBtn"/);
  assert.match(html, /id="emailCodeModal"/);
  const cs = js.slice(js.indexOf('async function completeSignup()'));
  assert.ok(cs.indexOf('startSignupEmailCode(emailLower)') > 0);
  assert.ok(cs.indexOf('startSignupEmailCode(emailLower)') < cs.indexOf('createUserWithEmailAndPassword'));
  // The account record is written while it is new, BEFORE the proof is handed back: the
  // server marks the email confirmed on that record, and a whole-record write after that is
  // refused by the rules (the red "Missing or insufficient permissions" after Create account).
  assert.ok(cs.indexOf('saveNewUserRecord(user.uid, profileData)') > 0);
  assert.ok(cs.indexOf('saveNewUserRecord(user.uid, profileData)') < cs.indexOf('finishSignupEmailProof('));
  const fc = read('firebase-config.js');
  assert.match(fc, /handleEmailUnverified\(res\.status, data\)/);
});
