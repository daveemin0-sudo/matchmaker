/* Release 191: paying again never loses time, changing plan in Google Play replaces the old plan,
   an old Play plan can't end one paid on the website, email codes can't be guessed in bulk, and
   nobody is shown under the app's own name. Runs the real server file. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3297, env: {
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'demo-test', client_email: 'backend@demo-test.iam.gserviceaccount.com', private_key: 'unit' }),
  PLAY_RTDN_TOKEN: 'rtdn-secret-unit', TERMII_API_KEY: 'termii_test_key', TERMII_EMAIL_CONFIG_ID: 'cfg-123',
} });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const DAY = 86400000;
const ts = (d) => { const ms = Date.now() + d * DAY; return { toDate: () => new Date(ms), toMillis: () => ms }; };
const daysLeft = (t) => Math.round((t.toDate().getTime() - Date.now()) / DAY);
const ada = () => store.get('users/ada');
const auth = () => {
  state.idTokens.tok = { uid: 'ada', email: 'ada@example.com' };
  state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false };
  return { Authorization: 'Bearer tok' };
};

test.before(() => h.start());
test.beforeEach(() => { h.reset(); store.set('users/ada', { name: 'Ada' }); });
test.after(() => h.stop());

let refN = 0;
async function payOnWebsite(tier, naira) {
  const reference = 'ref-' + (++refN);
  state.paystackVerifyResponse = { status: true, data: { status: 'success', reference, amount: naira * 100, currency: 'NGN', customer: { email: 'ada@example.com' }, metadata: {} } };
  return h.request('POST', '/payment/verify', { reference, tier }, auth());
}
const playSub = (productId, days, over = {}) => ({
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
  lineItems: [{ productId, expiryTime: new Date(Date.now() + days * DAY).toISOString(), offerDetails: { basePlanId: 'monthly' }, autoRenewingPlan: { autoRenewEnabled: true } }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: sha('ada') }, ...over,
});
const playVerify = (productId, purchaseToken) => h.request('POST', '/play/verify', { productId, purchaseToken }, auth());

test('paying again for the same level adds to the days left', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'gold', vipExpiry: ts(20) });
  const r = await payOnWebsite(1, 1500);
  assert.equal(r.json.success, true, JSON.stringify(r.json));
  assert.equal(daysLeft(ada().vipExpiry), 27);
});

test('a plan that already ended, or another level, starts from today', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'gold', vipExpiry: ts(-3) });
  await payOnWebsite(1, 1500);
  assert.equal(daysLeft(ada().vipExpiry), 7);
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'gold', vipExpiry: ts(20) });
  await payOnWebsite(21, 2500);
  assert.equal(ada().vipLevel, 'platinum');
  assert.equal(daysLeft(ada().vipExpiry), 7);
});

test('an old Google Play plan ending does not end a plan paid for on the website', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'gold', vipExpiry: ts(2), vipSource: 'google_play', vipPlayToken: sha('old'), vipProductId: 'hookme_gold', vipAutoRenew: true });
  store.set('play_purchases/' + sha('old'), { uid: 'ada', productId: 'hookme_gold' });
  await payOnWebsite(2, 4500);
  assert.equal(daysLeft(ada().vipExpiry) >= 30, true, 'the 2 Google Play days, then the month');
  state.playSubscriptions = { old: playSub('hookme_gold', -1, { subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED' }) };
  const data = Buffer.from(JSON.stringify({ version: '1.0', packageName: 'com.hookmebysam.app', subscriptionNotification: { notificationType: 13, purchaseToken: 'old', subscriptionId: 'hookme_gold' } })).toString('base64');
  const r = await h.request('POST', '/play/rtdn?token=rtdn-secret-unit', { message: { data, messageId: 'm-1' } });
  assert.ok(r.status < 300, String(r.status));
  assert.equal(ada().isVip, true);
  assert.ok(daysLeft(ada().vipExpiry) >= 28);
});

test('moving down a plan in Google Play takes effect; the same lower plan bought on its own does not', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'platinum', vipExpiry: ts(20), vipSource: 'google_play', vipPlayToken: sha('plat') });
  state.playSubscriptions = { plus: playSub('hookme_plus', 41, { linkedPurchaseToken: 'plat' }), alone: playSub('hookme_plus', 40) };
  assert.equal((await playVerify('hookme_plus', 'alone')).json.level, 'platinum');
  assert.equal((await playVerify('hookme_plus', 'plus')).json.level, 'plus');
  assert.equal(ada().vipLevel, 'plus');
  assert.equal(ada().vipPlayToken, sha('plus'));
});

test('a lower Play plan that runs longer does not replace a higher one', async () => {
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'platinum', vipExpiry: ts(5), vipSource: 'paystack' });
  state.playSubscriptions = { plus: playSub('hookme_plus', 60) };
  assert.equal((await playVerify('hookme_plus', 'plus')).json.level, 'platinum');
  assert.equal(ada().vipLevel, 'platinum');
});

test('twenty wrong codes sent at the same moment still get only 5 tries', async () => {
  await h.request('POST', '/auth/email-code/send', { email: 'eve@example.com' }, { 'X-Forwarded-For': '10.7.0.1' });
  const code = state.fetchBodies.filter(b => b.url.includes('/api/email/otp/send')).pop().body.code;
  const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
  state.slowReads = 60;
  const all = await Promise.all(Array.from({ length: 20 }, () => h.request('POST', '/auth/email-code/verify', { email: 'eve@example.com', code: wrong })));
  assert.equal(all.filter(r => r.status === 400).length, 5);
  assert.equal(all.filter(r => r.status === 429).length, 15);
});

const ruleOf = (file, name) => {
  const src = read(file); const at = src.indexOf(`function ${name}(`);
  const ctx = vm.createContext({});
  vm.runInContext(src.slice(at, src.indexOf('\n}', at) + 2) + `\nthis.f = ${name};`, ctx);
  return ctx.f;
};
test('the app\'s own name can\'t be used as a member\'s name; real names can, in the app and on the server', () => {
  for (const f of [ruleOf('webhook-server/index.js', 'looksLikeTheApp'), ruleOf('script.js', 'nameLooksLikeTheApp')]) {
    for (const bad of ['Hook Me', 'Hook Me by Sam', 'HOOKME Support', 'HookMeSupport', 'H00k M3', 'Hook-Me.Team', 'Hóok Me', 'Admin Hook Me by Sam', 'Hооk Me Support', 'HookMeSecurity', 'HookMeNigeria', 'TheHookMe', 'Hoook Me', 'H o o k Me', 'Ho\u00adok Me', 'Hook\u2060Me', 'hookme_support', 'hook_me_official']) assert.equal(f(bad), true, bad);
    for (const ok of ['Ada', 'Sam', 'Shook Mensah', 'Brook Mercy', 'Hook Mensah', 'Hook Mercy', 'Chukwuemeka', 'Hokmet', 'Аnna', 'chioma_m', '', null]) assert.equal(f(ok), false, String(ok));
  }
});

test('a profile saved with the app\'s name is published as "User"; the admin account keeps it', async () => {
  const profile = { displayName: 'Hook Me Support', age: 25, gender: 'female', bio: 'hi', image: 'https://lh3.googleusercontent.com/a.jpg' };
  store.set('users/ada', { ...profile });
  await h.request('POST', '/profiles/sync', {}, auth());
  assert.equal(store.get('public_profiles/ada').displayName, 'User');
  store.set('users/ada', { ...profile, role: 'admin' });
  await h.request('POST', '/profiles/sync', {}, auth());
  assert.equal(store.get('public_profiles/ada').displayName, 'Hook Me Support');
});

/* The app side of a plan change, with Google Play faked. */
function playApp({ purchases = [], canReplace = true, vipProductId = '', level = null, want = 'platinum', agree = true } = {}) {
  const src = read('script.js');
  const cut = (n) => { const at = src.indexOf(`async function ${n}(`); return src.slice(at, src.indexOf('\n}', at) + 2); };
  const bought = [], toasts = [], asked = [];
  const ctx = vm.createContext({
    document: { getElementById: () => null }, appState: { selectedVipLevel: want, selectedPricingTier: 2, vipProductId, vipSource: 'paystack' },
    fbAuth: { currentUser: { uid: 'ada' } }, PLAY_PRODUCT_FOR: { plus: 'hookme_plus', gold: 'hookme_gold', platinum: 'hookme_platinum' },
    vipLevel: () => level, VIP_LEVEL_RANK: { plus: 1, gold: 2, platinum: 3 }, VIP_LEVEL_TITLE: { plus: 'Hook Me Plus', gold: 'Hook Me Gold', platinum: 'Hook Me Platinum' },
    confirmDialog: async (d) => { asked.push(d.message); return agree; },
    nativePlugin: () => ({ queryActive: async () => ({ purchases, ...(canReplace ? { canReplace } : {}) }), purchase: async (o) => { bought.push(o); return { state: 'purchased', productId: o.productId, purchaseToken: 'new' }; } }),
    loadPlayProducts: async () => {}, playPlanFor: () => ({ offerToken: 'offer' }), _sha256Hex: async (v) => 'hash-' + v,
    verifyPlayPurchase: async () => ({}), _applyPlayResult: () => true, completeVipUpgrade() {}, selectPricingTier() {}, restorePlayPurchases() {}, showToast: (m) => toasts.push(m),
  });
  vm.runInContext(cut('currentPlayPurchase') + '\n' + cut('buyWithGooglePlay') + '\nthis.buy = buyWithGooglePlay;', ctx);
  return { buy: ctx.buy, bought, toasts, asked };
}
const gold = (over = {}) => ({ productId: 'hookme_gold', purchaseToken: 'gold-1', state: 'purchased', accountId: 'hash-ada', ...over });

test('buying another plan in the app hands Google the old one to replace', async () => {
  const a = playApp({ purchases: [gold()] });
  await a.buy();
  assert.equal(a.bought[0].oldPurchaseToken, 'gold-1');
  const first = playApp();
  await first.buy();
  assert.equal(first.bought[0].oldPurchaseToken, '');
  const others = playApp({ purchases: [gold({ accountId: 'hash-bob' })] });
  await others.buy();
  assert.equal(others.bought[0].oldPurchaseToken, '', 'a plan of another Hook Me account is left alone');
});

test('an older Android version can\'t swap plans, so it asks for an update instead of charging twice', async () => {
  const a = playApp({ purchases: [gold()], canReplace: false });
  await a.buy();
  assert.equal(a.bought.length, 0);
  assert.match(a.toasts[0], /update Hook Me by Sam/);
});

test('the Android app passes the old purchase on; Platinum members can extend from Manage membership', () => {
  const java = read('android/app/src/main/java/com/hookmebysam/app/HookBillingPlugin.java');
  assert.match(java, /setSubscriptionUpdateParams\(BillingFlowParams\.SubscriptionUpdateParams\.newBuilder\(\)\s*\.setOldPurchaseToken\(oldPurchaseToken\)/);
  assert.match(java, /ret\.put\("canReplace", true\)/);
  const app = read('script.js');
  assert.match(app, /else openPaywall\('manage'\)/);
  assert.match(app, /const upgradeEntry = context === 'manage' \|\|/);
});

test('in the Android app, website days are never sold twice or wasted without saying so', async () => {
  const same = playApp({ level: 'gold', want: 'gold' });
  await same.buy();
  assert.equal(same.bought.length, 1);
  assert.match(same.asked[0], /days you already have are kept/);
  const no = playApp({ level: 'gold', want: 'gold', agree: false });
  await no.buy();
  assert.equal(no.bought.length, 0);
  const lower = playApp({ level: 'platinum', want: 'plus' });
  await lower.buy();
  assert.equal(lower.bought.length, 0);
});

test('usernames that pose as the app are refused', async () => {
  for (const name of ['hookme_support', 'hookmesupport', 'hook_me_official']) {
    const r = await h.request('POST', '/usernames/claim', { username: name }, auth());
    assert.equal(r.status, 409, name);
  }
});
