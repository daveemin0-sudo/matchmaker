/* Google Play refunds, revokes and lapsed plans: the server ends the membership straight away.
   Notifications come from Pub/Sub (POST /play/rtdn); refunds are also read from Google's list
   (POST /play/voided-check, and every 6 hours). Google is always asked before anything changes. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const PORT = 3291;
const SA = 'backend@demo-test.iam.gserviceaccount.com';
const h = createHarness({ port: PORT, env: {
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'demo-test', client_email: SA, private_key: 'unit' }),
  CLEANUP_SECRET: 'cron-secret-unit', PLAY_RTDN_TOKEN: 'rtdn-secret-unit',
} });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();
function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const sub = (over = {}) => ({
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
  lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(30), offerDetails: { basePlanId: 'monthly' }, autoRenewingPlan: { autoRenewEnabled: true } }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: sha('ada') }, ...over,
});
const OIDC = 'google-signed-push';
const push = (payload, { messageId = 'm-' + Math.random().toString(36).slice(2), auth = 'oidc' } = {}) => {
  const body = { message: { data: Buffer.from(JSON.stringify({ version: '1.0', packageName: 'com.hookmebysam.app', eventTimeMillis: String(Date.now()), ...payload })).toString('base64'), messageId }, subscription: 'projects/demo/subscriptions/play' };
  if (auth === 'token') return h.request('POST', '/play/rtdn?token=rtdn-secret-unit', body);
  return h.request('POST', '/play/rtdn', body, auth === 'oidc' ? { Authorization: 'Bearer ' + OIDC } : (auth ? { Authorization: 'Bearer ' + auth } : {}));
};
const subNote = (purchaseToken, notificationType) => ({ subscriptionNotification: { version: '1.0', notificationType, purchaseToken, subscriptionId: 'hookme_platinum' } });
const voidNote = (purchaseToken) => ({ voidedPurchaseNotification: { purchaseToken, orderId: 'GPA.1', productType: 1, refundType: 1 } });
const user = () => store.get('users/ada');
async function buy(token = 'pt-1') {
  state.playSubscriptions = { [token]: sub() };
  const r = await h.request('POST', '/play/verify', { productId: 'hookme_platinum', purchaseToken: token }, asUser('ada'));
  assert.equal(r.json.success, true);
  store.set('public_profiles/ada', { incognitoUntil: Date.now() + 86400000 });
}

test.before(() => h.start());
test.beforeEach(() => {
  h.reset();
  store.set('users/ada', { name: 'Ada' });
  state.oidcTokens[OIDC] = { aud: `https://127.0.0.1:${PORT}/play/rtdn`, email: SA, email_verified: true };
  state.oidcTokens['other-account'] = { aud: `https://127.0.0.1:${PORT}/play/rtdn`, email: 'someone@evil.example', email_verified: true };
});
test.after(() => h.stop());

test('verify saves which Play purchase the plan came from and whether it renews', async () => {
  await buy();
  const u = user();
  assert.equal(u.vipPlayToken, sha('pt-1'));
  assert.equal(u.vipProductId, 'hookme_platinum');
  assert.equal(u.vipAutoRenew, true);
  assert.equal(store.get('play_purchases/' + sha('pt-1')).uid, 'ada');
});

test('notifications without Google\'s signature or the push secret are refused', async () => {
  await buy();
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED' });
  assert.equal((await push(subNote('pt-1', 12), { auth: null })).status, 401);
  assert.equal((await push(subNote('pt-1', 12), { auth: 'other-account' })).status, 401, 'signed by Google, but not for our service account');
  assert.equal((await push(subNote('pt-1', 12), { auth: 'made-up' })).status, 401);
  assert.equal((await h.request('POST', '/play/rtdn?token=wrong', { message: {} })).status, 401);
  assert.equal(user().isVip, true);
});

test('a refund notification, confirmed in Google\'s refund list, ends the plan straight away, once', async () => {
  await buy();
  state.playVoided = [{ purchaseToken: 'pt-1', orderId: 'GPA.1', voidedTimeMillis: String(Date.now()), voidedReason: 1, voidedSource: 0 }];
  const r = await push(voidNote('pt-1'), { messageId: 'refund-1' });
  assert.equal(r.status, 204);
  const u = user();
  assert.equal(u.isVip, false);
  assert.equal(u.vipEndedReason, 'refunded');
  assert.equal(u.incognito, false);
  assert.equal(store.get('public_profiles/ada').incognitoUntil, 0, 'Incognito ends with the plan');
  assert.equal(store.get('play_purchases/' + sha('pt-1')).voided, true);
  assert.equal(store.get('play_notifications/refund-1').done, true);
  // Pub/Sub delivers the same message again: nothing is done twice.
  store.set('users/ada', { ...user(), isVip: true });
  assert.equal((await push(voidNote('pt-1'), { messageId: 'refund-1' })).status, 204);
  assert.equal(user().isVip, true, 'the repeat was not handled again');
});

test('a refunded purchase can never turn the plan on again', async () => {
  await buy();
  state.playVoided = [{ purchaseToken: 'pt-1', voidedTimeMillis: String(Date.now()) }];
  await push(voidNote('pt-1'));
  // Refunded without a revoke, Google can still call it active.
  const r = await h.request('POST', '/play/verify', { productId: 'hookme_platinum', purchaseToken: 'pt-1' }, asUser('ada'));
  assert.equal(r.json.success, false);
  assert.equal(user().isVip, false);
});

test('a forged refund notification that Google doesn\'t list changes nothing while Google says the plan is active', async () => {
  await buy();
  state.playVoided = [];
  assert.equal((await push(voidNote('pt-1'))).status, 204);
  assert.equal(user().isVip, true);
  assert.notEqual(store.get('play_purchases/' + sha('pt-1')).voided, true);
});

test('a revoke ends the plan, as Google reports it expired', async () => {
  await buy();
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED', lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(-0.01) }] });
  assert.equal((await push(subNote('pt-1', 12))).status, 204);
  assert.equal(user().isVip, false);
  assert.equal(user().vipEndedReason, 'revoked');
});

test('a revoke notification is ignored while Google still says the plan is active', async () => {
  await buy();
  await push(subNote('pt-1', 12));
  assert.equal(user().isVip, true);
});

test('cancelling keeps the plan until its end date, then it ends when it expires', async () => {
  await buy();
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED', lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(30), offerDetails: { basePlanId: 'monthly' }, autoRenewingPlan: { autoRenewEnabled: false } }] });
  await push(subNote('pt-1', 3));
  assert.equal(user().isVip, true);
  assert.equal(user().vipAutoRenew, false, 'shown as ending, not renewing');
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED', lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(-0.01) }] });
  await push(subNote('pt-1', 13));
  assert.equal(user().isVip, false);
  assert.equal(user().vipEndedReason, 'expired');
});

test('a cancelled plan that hasn\'t ended yet is restored on a new phone', async () => {
  state.playSubscriptions = { 'pt-c': sub({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' }) };
  const r = await h.request('POST', '/play/verify', { productId: 'hookme_platinum', purchaseToken: 'pt-c' }, asUser('ada'));
  assert.equal(r.json.success, true);
  assert.equal(r.json.autoRenew, false);
});

test('a renewal moves the end date on; a payment on hold ends the plan and a recovered payment brings it back', async () => {
  await buy();
  state.playSubscriptions['pt-1'] = sub({ lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(60), offerDetails: { basePlanId: 'monthly' }, autoRenewingPlan: { autoRenewEnabled: true } }] });
  await push(subNote('pt-1', 2));
  assert.ok(user().vipExpiry._date.getTime() > Date.now() + 55 * 86400000);
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_ON_HOLD', lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(-1) }] });
  await push(subNote('pt-1', 5));
  assert.equal(user().isVip, false);
  assert.equal(user().vipEndedReason, 'payment_on_hold');
  state.playSubscriptions['pt-1'] = sub({ lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(30), offerDetails: { basePlanId: 'monthly' } }] });
  await push(subNote('pt-1', 1));
  assert.equal(user().isVip, true);
  assert.equal(user().vipLevel, 'platinum');
});

test('a plan bought another way (Paystack) is never ended by a Play notification', async () => {
  await buy();
  // As the release before membership records left it.
  store.set('users/ada', { ...user(), vipSource: 'paystack', vipPlayToken: null, isVip: true });
  store.delete('memberships/ada');
  state.playSubscriptions['pt-1'] = sub({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED', lineItems: [{ productId: 'hookme_platinum', expiryTime: inDays(-1) }] });
  await push(subNote('pt-1', 12));
  assert.equal(user().isVip, true);
});

test('notifications for another app, unreadable ones and Play\'s test message are accepted without changes; the push secret also works', async () => {
  await buy();
  const before = state.fetchUrls.length;
  const other = { message: { data: Buffer.from(JSON.stringify({ packageName: 'com.other.app', ...subNote('pt-1', 12) })).toString('base64'), messageId: 'x1' } };
  assert.equal((await h.request('POST', '/play/rtdn', other, { Authorization: 'Bearer ' + OIDC })).status, 204);
  assert.equal((await h.request('POST', '/play/rtdn', { message: { data: '%%%' } }, { Authorization: 'Bearer ' + OIDC })).status, 204);
  assert.equal(state.fetchUrls.length, before, 'Google was not asked about anything');
  assert.equal((await push({ testNotification: { version: '1.0' } }, { auth: 'token' })).status, 204);
  assert.ok(store.get('play_state/rtdn').lastTestAt);
  assert.equal(user().isVip, true);
});

test('when Google can\'t be reached, Pub/Sub is told to try again', async () => {
  await buy();
  state.playSubscriptions['pt-1'] = 503;
  assert.equal((await push(subNote('pt-1', 2), { messageId: 'retry-1' })).status, 500);
  assert.equal(store.get('play_notifications/retry-1'), undefined, 'not marked as handled');
  assert.equal(user().isVip, true);
});

test('the refund check reads Google\'s refund list, ends refunded plans, and needs the cron secret', async () => {
  await buy();
  state.playVoided = [{ purchaseToken: 'pt-1', voidedTimeMillis: String(Date.now()) }, { purchaseToken: 'never-seen', voidedTimeMillis: String(Date.now()) }];
  assert.equal((await h.request('POST', '/play/voided-check', {})).status, 401);
  const r = await h.request('POST', '/play/voided-check', {}, { 'X-Cleanup-Secret': 'cron-secret-unit' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.json.checked, r.json.recorded, r.json.ended], [2, 2, 1]);
  assert.equal(user().isVip, false);
  assert.ok(state.fetchUrls.some(u => u.includes('/purchases/voidedpurchases?type=1')));
  assert.ok(store.get('play_state/voided').checkedUntilMs > 0);
  // A purchase refunded before the app ever confirmed it can't be used later either.
  state.playSubscriptions['never-seen'] = sub();
  assert.equal((await h.request('POST', '/play/verify', { productId: 'hookme_platinum', purchaseToken: 'never-seen' }, asUser('ada'))).json.success, false);
  // Running again finds nothing new.
  const again = await h.request('POST', '/play/voided-check', {}, { 'X-Cleanup-Secret': 'cron-secret-unit' });
  assert.deepEqual([again.json.recorded, again.json.ended], [0, 0]);
});

test('members get Manage membership: Google Play\'s subscriptions page in the app, plans on the website', () => {
  const js = read('script.js');
  const html = read('index.html');
  assert.match(html, /id="settingsManageMembership" hidden/);
  assert.match(html, /onclick="openManageMembership\(\)"/);
  assert.match(js, /https:\/\/play\.google\.com\/store\/account\/subscriptions\?/);
  assert.match(js, /q\.set\('sku', productId\)/);
  assert.match(js, /fromPlay \|\| alsoPlay \? 'Manage in Google Play' : 'Extend or change plan'/);
  assert.match(js, /manageRow\.hidden = !myVipLevel/);
  assert.match(js, /appState\.vipAutoRenew === false \? `Ends \$\{when\}`/);
  const rules = read('firestore.rules');
  for (const f of ['vipPlayToken', 'vipProductId', 'vipAutoRenew', 'vipEndedReason', 'vipEndedAt']) assert.match(rules, new RegExp(`'${f}'`), `${f} is server-only`);
});

test('Google Play access errors name the service account and package, so the right one can be invited', () => {
  const server = read('webhook-server/index.js');
  assert.match(server, /Google Play checks run as service account: \$\{PLAY_SERVICE_ACCOUNT\}/);
  assert.match(server, /console\.error\('Play verify error:', playErrorText\(err\)\)/);
  assert.doesNotMatch(server, /console\.(log|error|warn)\([^)]*private_key/, 'the private key is never logged');
});
