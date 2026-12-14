/* Google Play billing: the backend checks every purchase with Google before granting a membership.
   Native code (HookBillingPlugin) is compiled by .github/workflows/android.yml; checked statically here. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3219, env: { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'demo-test', client_email: 'backend@demo-test.iam.gserviceaccount.com', private_key: 'unit' }) } });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const acct = (uid) => crypto.createHash('sha256').update(uid).digest('hex');
function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();
const sub = (over = {}) => ({
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
  lineItems: [{ productId: 'hookme_gold', expiryTime: inDays(30), offerDetails: { basePlanId: 'monthly' } }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: acct('ada') }, ...over,
});
const verify = (uid, body) => h.request('POST', '/play/verify', body, asUser(uid));

test.before(() => h.start());
test.beforeEach(() => { h.reset(); store.set('users/ada', { name: 'Ada' }); store.set('users/bob', { name: 'Bob' }); });
test.after(() => h.stop());

test('an active Google Play subscription grants the membership until Google\'s date, and is acknowledged', async () => {
  state.playSubscription = sub();
  const r = await verify('ada', { productId: 'hookme_gold', purchaseToken: 'tok-1' });
  assert.equal(r.status, 200); assert.equal(r.json.success, true); assert.equal(r.json.level, 'gold');
  const u = store.get('users/ada');
  assert.equal(u.isVip, true); assert.equal(u.vipLevel, 'gold'); assert.equal(u.vipSource, 'google_play'); assert.equal(u.vipTier, 2);
  assert.equal(state.playAcks.length, 1, 'acknowledged with Google');
  assert.ok(state.fetchUrls.some(u => u.includes('/applications/com.hookmebysam.app/purchases/subscriptionsv2/tokens/tok-1')));
});

test('an expired or cancelled subscription grants nothing', async () => {
  state.playSubscription = sub({ subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED', lineItems: [{ productId: 'hookme_gold', expiryTime: inDays(-1) }] });
  const r = await verify('ada', { productId: 'hookme_gold', purchaseToken: 'tok-2' });
  assert.equal(r.json.success, false); assert.equal(r.json.active, false);
  assert.notEqual(store.get('users/ada').isVip, true);
});

test('a purchase made for another Hook Me account, or a token already used by one, is refused', async () => {
  state.playSubscription = sub();
  assert.equal((await verify('bob', { productId: 'hookme_gold', purchaseToken: 'tok-3' })).status, 403, 'account id is Ada\'s');
  await verify('ada', { productId: 'hookme_gold', purchaseToken: 'tok-4' });
  state.playSubscription = sub({ externalAccountIdentifiers: {} });
  assert.equal((await verify('bob', { productId: 'hookme_gold', purchaseToken: 'tok-4' })).status, 403, 'same token, other account');
  assert.notEqual(store.get('users/bob').isVip, true);
});

test('a fake or unknown token, an unknown plan, or no sign-in: nothing granted', async () => {
  state.playStatus = 400;
  assert.equal((await verify('ada', { productId: 'hookme_gold', purchaseToken: 'made-up' })).status, 400);
  assert.equal((await verify('ada', { productId: 'free_gold', purchaseToken: 'x' })).status, 400);
  assert.equal((await h.request('POST', '/play/verify', { productId: 'hookme_gold', purchaseToken: 'x' })).status, 401);
  assert.notEqual(store.get('users/ada').isVip, true);
});

test('a shorter or lower Play plan never cuts short a longer membership the person already has', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'platinum', vipExpiry: { toDate: () => new Date(Date.now() + 90 * 86400000) } });
  state.playSubscription = sub({ lineItems: [{ productId: 'hookme_plus', expiryTime: inDays(7), offerDetails: { basePlanId: 'weekly' } }] });
  const r = await verify('ada', { productId: 'hookme_plus', purchaseToken: 'tok-5' });
  assert.equal(r.json.level, 'platinum');
  assert.equal(store.get('users/ada').vipLevel, 'platinum');
});

test('the Android app has the billing plugin and library; the web app uses Google Play inside the app and Paystack on the website', () => {
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookBillingPlugin.java');
  assert.match(plugin, /@CapacitorPlugin\(name = "HookBilling"\)/);
  assert.match(plugin, /flow\.setObfuscatedAccountId\(accountId\)/, 'purchase tied to the account');
  assert.match(read('android/app/build.gradle'), /com\.android\.billingclient:billing:8\.\d+\.\d+/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java'), /registerPlugin\(HookBillingPlugin\.class\);/);
  const app = read('script.js');
  assert.match(app, /if \(playBillingAvailable\(\)\) \{ buyWithGooglePlay\(\); return; \}/, 'inside the app, Google Play; Paystack stays for the website');
  assert.match(app, /fetch\(`\$\{BACKEND_URL\}\/play\/verify`/);
});
