/* Calling someone who can't get the call (logged out, or no device and the app closed) ends
   straight away as "Unavailable" instead of ringing for 45 seconds with no one there. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3241 });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ts = (ms) => ({ toMillis: () => ms });

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
function ringing(callId, callerId = 'ada', calleeId = 'ben') {
  store.set(`matches/ada_ben/calls/${callId}`, { callerId, calleeId, users: ['ada', 'ben'], status: 'ringing' });
}
const call = (callId) => h.request('POST', '/fcm/incoming-call', { toUserId: 'ben', matchId: 'ada_ben', callId, callType: 'audio' }, asUser('ada'));

test.before(() => h.start());
test.beforeEach(() => {
  h.reset();
  store.set('matches/ada_ben', { users: ['ada', 'ben'] });
  store.set('users/ada', { name: 'Ada' });
});
test.after(() => h.stop());

test('a logged-out account with no device: the call ends at once as unavailable', async () => {
  // Logged out a minute ago: the heartbeat is still recent, but signedIn is false.
  store.set('presence/ben', { isOnline: false, signedIn: false, lastSeen: ts(Date.now() - 60 * 1000) });
  ringing('c1');
  const r = await call('c1');
  assert.equal(r.status, 200);
  assert.equal(r.json.reachable, false);
  const doc = store.get('matches/ada_ben/calls/c1');
  assert.equal(doc.status, 'ended');
  assert.equal(doc.unavailable, true, 'the caller’s screen reads this and says Unavailable');
});

test('no device and no presence at all: unavailable', async () => {
  ringing('c2');
  assert.equal((await call('c2')).json.reachable, false);
  assert.equal(store.get('matches/ada_ben/calls/c2').status, 'ended');
});

test('no device, app last open long ago: unavailable', async () => {
  store.set('presence/ben', { isOnline: true, signedIn: true, lastSeen: ts(Date.now() - 60 * 60 * 1000) });
  ringing('c3');
  assert.equal((await call('c3')).json.reachable, false);
});

test('no device but the app is open (notifications off): it keeps ringing', async () => {
  store.set('presence/ben', { isOnline: true, signedIn: true, lastSeen: ts(Date.now() - 20 * 1000) });
  ringing('c4');
  const r = await call('c4');
  assert.equal(r.json.reachable, true);
  assert.equal(r.json.devices, 0);
  assert.equal(store.get('matches/ada_ben/calls/c4').status, 'ringing');
});

test('hidden last seen tells us nothing, so the call rings as before', async () => {
  store.set('presence/ben', { hidden: true, isOnline: false, signedIn: true });
  ringing('c5');
  assert.equal((await call('c5')).json.reachable, true);
  assert.equal(store.get('matches/ada_ben/calls/c5').status, 'ringing');
});

test('a phone registered for calls: the push goes out and the call rings', async () => {
  store.set('fcm_tokens/ben/tokens/t1', { token: 'ben-phone' });
  store.set('presence/ben', { isOnline: false, signedIn: true, lastSeen: ts(Date.now() - 5 * 60 * 60 * 1000) });
  ringing('c6');
  const r = await call('c6');
  assert.equal(r.json.reachable, true);
  assert.equal(r.json.delivered, true);
  assert.equal(store.get('matches/ada_ben/calls/c6').status, 'ringing');
});

test('only the caller’s own ringing call is ended, never someone else’s', async () => {
  ringing('c7', 'ben', 'ada'); // Ben calling Ada, same match
  store.set('matches/ada_ben/calls/c8', { callerId: 'ada', calleeId: 'ben', status: 'connecting' });
  await call('c7');
  await call('c8');
  assert.equal(store.get('matches/ada_ben/calls/c7').status, 'ringing');
  assert.equal(store.get('matches/ada_ben/calls/c8').status, 'connecting', 'a picked-up call is left alone');
});

test('the caller’s app shows Unavailable and stops ringing', () => {
  const app = read('script.js');
  assert.match(app, /d\.reachable === false\)\s*\{[\s\S]{0,300}showCallUnavailable\(type, partner\)/);
  assert.match(app, /data\.status === 'ended' && data\.unavailable && !pc\.currentRemoteDescription\)\s*\{\s*showCallUnavailable\(type, partner\)/);
  assert.match(app, /function showCallUnavailable\(type, partner\)\s*\{[\s\S]{0,300}showCallOutcomeThenEnd\(type, 'Unavailable'/);
});

test('logging out marks the account signed out before the session ends', () => {
  const app = read('script.js');
  const logout = app.slice(app.indexOf('async function handleLogout('), app.indexOf('async function handleDeleteAccount('));
  const mark = logout.indexOf('markSignedOutPresence()');
  const signOut = logout.indexOf('fbAuth.signOut()');
  assert.ok(mark > 0 && signOut > mark, 'presence is marked while still signed in');
  assert.match(app, /set\(\{ isOnline: false, signedIn: false \}, \{ merge: true \}\)/);
  assert.match(app, /hidden: false,\s*signedIn: true,/, 'signing back in clears it');
  assert.match(app, /hidden: true, isOnline: false, lastSeen: del, updatedAt: del, signedIn: true/);
});

test('logging out removes the phone’s call token even if it was not loaded yet', () => {
  const cfg = read('firebase-config.js');
  const fn = cfg.slice(cfg.indexOf('async function unregisterThisDeviceFromPush('), cfg.indexOf('window.unregisterThisDeviceFromPush'));
  assert.match(fn, /if \(!token\)[\s\S]{0,200}plugin\.getToken\(\)/);
  assert.ok(fn.indexOf('plugin.getToken()') < fn.indexOf('/fcm/unregister'));
});
