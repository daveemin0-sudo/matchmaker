/* One account per device, sign-out unregistering, and the closed-app test call. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3203, env: { TEST_CALL_DELAY_MS: '50' } });
const { store, state } = h;
const TOKEN = 'fcmTokenForTheLaptop_' + 'x'.repeat(120);
const id = (t) => crypto.createHash('sha256').update(t).digest('hex');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const register = (uid, token = TOKEN) => h.request('POST', '/fcm/register', { token }, asUser(uid));

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('a device registered to one account moves when it signs into another', async () => {
  assert.equal((await register('bigdave')).status, 200);
  assert.ok(store.has(`fcm_tokens/bigdave/tokens/${id(TOKEN)}`));
  const r = await register('barry');
  assert.equal(r.json.movedFromAnotherAccount, true);
  assert.equal(store.has(`fcm_tokens/bigdave/tokens/${id(TOKEN)}`), false, 'Big Dave no longer rings this laptop');
  assert.ok(store.has(`fcm_tokens/barry/tokens/${id(TOKEN)}`));
  assert.equal(store.get(`fcm_devices/${id(TOKEN)}`).uid, 'barry');
});

test('calls then go only to the account signed in on each device', async () => {
  const PHONE = 'fcmTokenForThePhone_' + 'y'.repeat(120);
  await register('bigdave', TOKEN);   // laptop, earlier
  await register('bigdave', PHONE);   // phone
  await register('barry', TOKEN);     // laptop switches to Barry
  store.set('matches/barry_bigdave', { users: ['barry', 'bigdave'] });
  store.set('users/barry', { name: 'Barry' });
  const r = await h.request('POST', '/fcm/incoming-call', { toUserId: 'bigdave', matchId: 'barry_bigdave', callId: 'c1', callType: 'video' }, asUser('barry'));
  assert.equal(r.json.devices, 1);
  assert.deepEqual(state.pushes.at(-1).tokens, [PHONE], 'only the phone rings');
  assert.equal(state.pushes.at(-1).webpush.headers.TTL, '60', 'a call push expires after a minute');
});

test('signing out unregisters the device; another account cannot unregister it', async () => {
  await register('bigdave');
  assert.equal((await h.request('POST', '/fcm/unregister', { token: TOKEN }, asUser('mallory'))).status, 200);
  assert.ok(store.has(`fcm_tokens/bigdave/tokens/${id(TOKEN)}`), "mallory can't remove Big Dave's device");
  assert.equal(store.get(`fcm_devices/${id(TOKEN)}`).uid, 'bigdave');
  await h.request('POST', '/fcm/unregister', { token: TOKEN }, asUser('bigdave'));
  assert.equal(store.has(`fcm_tokens/bigdave/tokens/${id(TOKEN)}`), false);
  assert.equal(store.has(`fcm_devices/${id(TOKEN)}`), false);
});

test('register and unregister validate input and require sign-in', async () => {
  assert.equal((await h.request('POST', '/fcm/register', { token: 'short' }, asUser('a'))).status, 400);
  assert.equal((await h.request('POST', '/fcm/register', { token: 'bad token with spaces ' + 'z'.repeat(40) }, asUser('a'))).status, 400);
  assert.equal((await h.request('POST', '/fcm/register', { token: TOKEN }, {})).status, 401);
  assert.equal((await h.request('POST', '/fcm/unregister', { token: TOKEN }, {})).status, 401);
});

test('the closed-app test answers at once, then rings this account with a test call', async () => {
  await register('bigdave');
  const r = await h.request('POST', '/fcm/test', { mode: 'closed-app' }, asUser('bigdave'));
  assert.equal(r.status, 200);
  assert.equal(r.json.devices, 1);
  assert.equal(state.pushes.length, 0, 'nothing sent yet: the person is closing the app');
  await new Promise(res => setTimeout(res, 200));
  const push = state.pushes.at(-1);
  assert.ok(push, 'test call sent after the delay');
  assert.equal(push.data.type, 'incoming_call');
  assert.equal(push.data.test, '1');
  assert.deepEqual(push.tokens, [TOKEN]);
  assert.equal(push.webpush.notification.requireInteraction, true, 'looks exactly like a real call');
});

test('a dead device token is removed from both the account and the device record', async () => {
  await register('bigdave');
  state.pushFail = 'messaging/registration-token-not-registered';
  await h.request('POST', '/fcm/test', {}, asUser('bigdave'));
  assert.equal(store.has(`fcm_tokens/bigdave/tokens/${id(TOKEN)}`), false);
  assert.equal(store.has(`fcm_devices/${id(TOKEN)}`), false);
});

test('client: one worker only, registration through the server, sign-out unregisters', () => {
  const cfg = read('firebase-config.js');
  const init = cfg.slice(cfg.indexOf('async function initPushNotifications'), cfg.indexOf('async function saveFcmToken'));
  assert.match(init, /const tokenOptions = \{ vapidKey: VAPID_KEY, serviceWorkerRegistration \};/, 'never lets the SDK pick its own worker');
  assert.match(init, /reason: 'service-worker'/);
  assert.match(init, /firebase-cloud-messaging-push-scope/, 'removes the leftover second-worker subscription');
  assert.match(cfg, /BACKEND_URL \+ '\/fcm\/register'/);
  const app = read('script.js');
  const logout = app.slice(app.indexOf('async function handleLogout'), app.indexOf('async function handleDeleteAccount'));
  assert.ok(logout.indexOf('unregisterThisDeviceFromPush') > -1 && logout.indexOf('unregisterThisDeviceFromPush') < logout.indexOf('fbAuth.signOut()'), 'unregisters before signing out');
  for (const f of ['sw.js', 'firebase-messaging-sw.js']) assert.match(read(f), /notifData\.test === '1'/, f + ': tapping a test call just opens the app');
  assert.match(read('firestore.rules'), /match \/fcm_devices\/\{tokenId\} \{\s*allow read, write: if false;/);
});
