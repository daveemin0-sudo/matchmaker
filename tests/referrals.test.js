/* Invite friends, get Gold: rewards only for real new members, once, never yourself. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3195 });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const DAY = 24 * 3600 * 1000;
function user(uid, { ageDays = 0, photo = true, extra = {} } = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com', metadata: { creationTime: new Date(Date.now() - ageDays * DAY).toUTCString() } };
  store.set('users/' + uid, { displayName: uid, ...extra });
  store.set('public_profiles/' + uid, { displayName: uid, age: 25, active: true, ...(photo ? { image: 'https://x/' + uid + '.jpg' } : {}) });
  return { Authorization: 'Bearer tok_' + uid };
}
const expiryDays = (u) => Math.round((store.get('users/' + u).vipExpiry.toMillis() - Date.now()) / DAY);

test('a member gets one stable invite link', async () => {
  const me = user('sam', { ageDays: 40 });
  const a = await h.request('GET', '/referral', undefined, me);
  assert.equal(a.status, 200);
  assert.match(a.json.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(a.json.link, 'https://hookmebysam.com/?ref=' + a.json.code);
  const b = await h.request('GET', '/referral', undefined, me);
  assert.equal(b.json.code, a.json.code);
});

test('a new member with a real profile rewards both sides, once', async () => {
  const sam = user('sam', { ageDays: 40 });
  const { code } = (await h.request('GET', '/referral', undefined, sam)).json;
  const ada = user('ada');
  const r = await h.request('POST', '/referral/claim', { code: code.toLowerCase() }, ada);
  assert.equal(r.status, 200, r.body);
  assert.equal(expiryDays('sam'), 7);
  assert.equal(store.get('users/sam').vipLevel, 'gold');
  assert.equal(store.get('users/sam').referralCount, 1);
  assert.equal(expiryDays('ada'), 3);
  const again = await h.request('POST', '/referral/claim', { code }, ada);
  assert.equal(again.json.already, true);
  assert.equal(expiryDays('sam'), 7, 'no second reward');
});

test('no reward for yourself, old accounts, or a profile without a photo', async () => {
  const sam = user('sam', { ageDays: 40 });
  const { code } = (await h.request('GET', '/referral', undefined, sam)).json;
  assert.equal((await h.request('POST', '/referral/claim', { code }, sam)).json.code, 'own_code');
  const old = user('old', { ageDays: 30 });
  assert.equal((await h.request('POST', '/referral/claim', { code }, old)).json.code, 'not_new');
  const bare = user('bare', { photo: false });
  assert.equal((await h.request('POST', '/referral/claim', { code }, bare)).json.code, 'not_ready');
  assert.equal(store.get('users/sam').referralCount, undefined);
});

test('an active Platinum inviter keeps Platinum and gets 7 more days', async () => {
  const in10 = { toMillis: () => Date.now() + 10 * DAY, toDate: () => new Date(Date.now() + 10 * DAY) };
  const sam = user('sam', { ageDays: 40, extra: { isVip: true, vipLevel: 'platinum', vipExpiry: in10 } });
  const { code } = (await h.request('GET', '/referral', undefined, sam)).json;
  await h.request('POST', '/referral/claim', { code }, user('ada'));
  assert.equal(store.get('users/sam').vipLevel, 'platinum');
  assert.equal(expiryDays('sam'), 17);
});
