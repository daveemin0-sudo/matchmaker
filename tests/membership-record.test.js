/* Memberships paid for in two places (the website and Google Play), plus invite days. No purchase,
   renewal, refund or end may take away time paid for another way. Runs the real server file and
   moves the clock forward. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createHarness } = require('./helpers/backend-harness');
const membership = require('../webhook-server/membership');

const h = createHarness({ port: 3298, env: {
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'demo-test', client_email: 'backend@demo-test.iam.gserviceaccount.com', private_key: 'unit' }),
  PLAY_RTDN_TOKEN: 'rtdn-secret-unit', CLEANUP_SECRET: 'cron-secret-unit',
} });
const { store, state } = h;
const DAY = 86400000;
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const ada = () => store.get('users/ada');
const START = Date.UTC(2027, 0, 10, 12);
let clock;

test.before(() => h.start());
test.beforeEach((t) => {
  t.mock.timers.enable({ apis: ['Date'], now: START });
  clock = t.mock.timers;
  h.reset();
  state.playSubscriptions = {}; state.playVoided = [];
  store.set('users/ada', { name: 'Ada' });
  state.idTokens.tok = { uid: 'ada', email: 'ada@example.com' };
  state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false };
});
test.after(() => h.stop());

const auth = { Authorization: 'Bearer tok' };
const day = async (n) => { clock.setTime(START + n * DAY); await h.request('POST', '/play/voided-check', {}, { 'x-cleanup-secret': 'cron-secret-unit' }); };
// What the member has: "gold until day 27", or "nothing".
const has = () => { const u = ada(); return u.isVip && u.vipExpiry.toMillis() > Date.now() ? `${u.vipLevel} until day ${Math.round((u.vipExpiry.toMillis() - START) / DAY)}` : 'nothing'; };
const PRICE = { 1: 1500, 2: 4500, 3: 10500, 11: 1000, 21: 2500 };
let n = 0;
async function web(tier) {
  const reference = 'ref-' + (++n);
  state.paystackVerifyResponse = { status: true, data: { status: 'success', reference, amount: PRICE[tier] * 100, currency: 'NGN', customer: { email: 'ada@example.com' }, metadata: {} } };
  const r = await h.request('POST', '/payment/verify', { reference, tier }, auth);
  assert.equal(r.json.success, true, JSON.stringify(r.json));
  return r.json;
}
const google = (token, product, endDay, over = {}) => { state.playSubscriptions[token] = {
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
  lineItems: [{ productId: product, expiryTime: new Date(START + endDay * DAY).toISOString(), offerDetails: { basePlanId: 'monthly' }, autoRenewingPlan: { autoRenewEnabled: true } }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: sha('ada') }, ...over }; };
const play = async (token, product, endDay, over) => { google(token, product, endDay, over); return (await h.request('POST', '/play/verify', { productId: product, purchaseToken: token }, auth)).json; };
let m = 0;
async function note(token, type) {
  const data = Buffer.from(JSON.stringify({ version: '1.0', packageName: 'com.hookmebysam.app', subscriptionNotification: { notificationType: type, purchaseToken: token } })).toString('base64');
  const r = await h.request('POST', '/play/rtdn?token=rtdn-secret-unit', { message: { data, messageId: 'n-' + (++m) } });
  assert.equal(r.status, 204);
}
const renew = (token, product, endDay) => { google(token, product, endDay); return note(token, 2); };
const expire = (token, product, endDay) => { google(token, product, endDay, { subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED' }); return note(token, 13); };

test('a week of Platinum from the website, while a Google Play Gold plan renews: Gold carries on after', async () => {
  await play('g', 'hookme_gold', 5);
  await web(21);
  assert.equal(has(), 'platinum until day 7');
  await day(5); await renew('g', 'hookme_gold', 35);
  assert.equal(has(), 'platinum until day 7', 'the renewal does not cut Platinum short');
  await day(7);
  assert.equal(has(), 'gold until day 35');
});

test('an invite reward on top of a Google Play Plus plan that renews: Plus carries on after', async () => {
  await play('p', 'hookme_plus', 2);
  state.authUsers.new = { uid: 'new', email: 'n@example.com', disabled: false, metadata: { creationTime: new Date(START - DAY).toUTCString() } };
  state.idTokens.tokNew = { uid: 'new', email: 'n@example.com' };
  store.set('users/new', { name: 'New' }); store.set('public_profiles/new', { image: 'x', active: true }); store.set('referral_codes/ABC234', { uid: 'ada' });
  const r = await h.request('POST', '/referral/claim', { code: 'ABC234' }, { Authorization: 'Bearer tokNew' });
  assert.equal(r.json.success, true, JSON.stringify(r.json));
  assert.equal(store.get('users/new').vipLevel, 'gold');
  assert.equal(ada().referralCount, 1);
  assert.equal(has(), 'gold until day 7');
  await day(2); await renew('p', 'hookme_plus', 32);
  await day(8);
  assert.equal(has(), 'plus until day 32');
});

test('a refund takes back only what was refunded', async () => {
  await play('g', 'hookme_gold', 91);
  await web(1);
  assert.equal(has(), 'gold until day 98');
  state.playVoided = [{ purchaseToken: 'g', voidedTimeMillis: String(START) }];
  await day(1);
  assert.equal(has(), 'gold until day 8', 'only the website week is left, and all of it');
});

test('Google Play renewing underneath a website month: every day paid for counts', async () => {
  await play('g', 'hookme_gold', 20);
  await web(1);
  await day(20); await renew('g', 'hookme_gold', 50);
  assert.equal(has(), 'gold until day 57');
  await day(50); await expire('g', 'hookme_gold', 50);
  assert.equal(has(), 'gold until day 57');
  assert.equal(ada().vipSource, 'paystack');
});

test('Platinum from Google Play ending does not end three months of Gold from the website', async () => {
  await play('pt', 'hookme_platinum', 10);
  const r = await web(3);
  assert.equal(r.level, 'platinum', 'the app is told what they have now');
  await play('pt', 'hookme_platinum', 10); // the app starts again
  await day(10); await expire('pt', 'hookme_platinum', 10);
  assert.equal(has(), 'gold until day 100');
});

test('a Google Play plan bought over website days and then refunded gives them back', async () => {
  await web(3);
  const before = has();
  await play('pt', 'hookme_platinum', 7);
  assert.equal(has(), 'platinum until day 7');
  state.playVoided = [{ purchaseToken: 'pt', voidedTimeMillis: String(START) }];
  await day(0);
  assert.equal(has(), before);
});

test('incognito carries on when Platinum renews', async () => {
  await play('pt', 'hookme_platinum', 7);
  await h.request('POST', '/incognito', { on: true }, auth);
  const before = store.get('public_profiles/ada').incognitoUntil;
  await play('pt', 'hookme_platinum', 14);
  assert.equal(ada().incognito, true);
  assert.ok(store.get('public_profiles/ada').incognitoUntil > before + 6 * 86400000, 'hidden until the new date, not the old one');
});

test('incognito ends when Platinum does, though Gold carries on', async () => {
  await web(3); await play('pt', 'hookme_platinum', 7);
  await h.request('POST', '/incognito', { on: true }, auth);
  assert.equal(ada().incognito, true);
  await day(7); await expire('pt', 'hookme_platinum', 7);
  assert.equal(has(), 'gold until day 97');
  assert.equal(ada().incognito, false);
  assert.equal(store.get('public_profiles/ada').incognitoUntil, 0);
});

test('a downgrade counts for accounts from before membership records, and the old plan can\'t come back', async () => {
  const t = (d) => ({ toMillis: () => START + d * DAY, toDate: () => new Date(START + d * DAY) });
  store.set('users/ada', { name: 'Ada', isVip: true, vipLevel: 'platinum', vipExpiry: t(20), vipSource: 'google_play' });
  store.set('play_purchases/' + sha('old'), { uid: 'ada', productId: 'hookme_platinum', state: 'SUBSCRIPTION_STATE_ACTIVE', expiry: t(20) });
  assert.equal((await play('new', 'hookme_plus', 40, { linkedPurchaseToken: 'old' })).level, 'plus');
  assert.equal((await play('old', 'hookme_platinum', 20)).success, false);
  assert.equal(has(), 'plus until day 40');
});

test('a membership changed by hand in the database is respected', async () => {
  await web(1);
  store.set('users/ada', { ...ada(), vipLevel: 'platinum', vipExpiry: { toMillis: () => START + 60 * DAY, toDate: () => new Date(START + 60 * DAY) } });
  await web(1);
  assert.equal(has(), 'platinum until day 60');
  store.set('users/ada', { ...ada(), isVip: false });
  await web(1);
  assert.equal(has(), 'gold until day 7', 'switched off by hand: only the new payment counts');
});

test('a hundred random histories: banked time is never lost or invented', () => {
  let seed = 7; const rnd = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; };
  for (let i = 0; i < 100; i++) {
    let r = membership.empty(1000), t = 1000, paid = 0, used = 0;
    for (let e = 0; e < 30; e++) {
      const level = ['plus', 'gold', 'platinum'][rnd(3)];
      if (rnd(3) === 0) { const ms = 1 + rnd(50); r.bank[level] = (r.bank[level] || 0) + ms; paid += ms; }
      if (rnd(4) === 0) r.play['t' + rnd(3)] = { level, endMs: t + 1 + rnd(40) };
      if (rnd(6) === 0) delete r.play['t' + rnd(3)];
      const sum = (x) => Object.values(x.bank).reduce((a, b) => a + b, 0);
      const to = t + rnd(30), oneStep = membership.settle(r, to);
      let slow = r; for (let u = t; u <= to; u++) slow = membership.settle(slow, u);
      assert.deepEqual(slow.bank, oneStep.bank, 'counting down often or seldom gives the same answer');
      used += sum(r) - sum(oneStep); r = oneStep; t = to;
      assert.equal(paid - used, sum(r));
      const s = membership.status(r, t);
      assert.equal(Boolean(s), sum(r) > 0 || Object.values(r.play).some(p => p.endMs > t));
    }
  }
});
