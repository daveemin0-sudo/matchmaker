/* The Android app (Capacitor): native push for calls and messages.
   Server: Android devices get data-only, high-priority pushes. Client: the web app uses the
   HookPush plugin instead of web push when it runs inside the app. Native code: checked
   statically here; it is compiled by .github/workflows/android.yml. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3207 });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const id = (t) => crypto.createHash('sha256').update(t).digest('hex');
const PHONE = 'nativeAndroidToken_' + 'a'.repeat(140);
const LAPTOP = 'webBrowserToken_' + 'b'.repeat(140);

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const register = (uid, token, platform) => h.request('POST', '/fcm/register', { token, ...(platform ? { platform } : {}) }, asUser(uid));
function matched() {
  store.set('matches/ada_bob', { users: ['ada', 'bob'] });
  store.set('users/ada', { name: 'Ada' });
  store.set('users/bob', { name: 'Bob' });
}

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('the app registers its token as an Android device; anything else is web', async () => {
  assert.equal((await register('bob', PHONE, 'android')).status, 200);
  assert.equal(store.get(`fcm_tokens/bob/tokens/${id(PHONE)}`).platform, 'android');
  await register('bob', LAPTOP, 'ios-or-anything');
  assert.equal(store.get(`fcm_tokens/bob/tokens/${id(LAPTOP)}`).platform, 'web');
});

test('a call rings the Android app with a data-only, high-priority push that expires in a minute', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await register('bob', LAPTOP);
  const r = await h.request('POST', '/fcm/incoming-call', { toUserId: 'bob', matchId: 'ada_bob', callId: 'c1', callType: 'video' }, asUser('ada'));
  assert.equal(r.json.devices, 2);
  assert.equal(r.json.delivered, true);

  const native = state.pushes.find(p => p.tokens.includes(PHONE));
  const web = state.pushes.find(p => p.tokens.includes(LAPTOP));
  assert.deepEqual(native.tokens, [PHONE]);
  assert.deepEqual(web.tokens, [LAPTOP], 'the browser still gets the web push');
  assert.equal(native.notification, undefined, 'no notification payload: the app builds the ringing call itself');
  assert.equal(native.webpush, undefined);
  assert.equal(native.android.priority, 'high');
  assert.equal(native.android.ttl, 60000);
  assert.equal(native.android.notification, undefined);
  assert.equal(native.data.type, 'incoming_call');
  assert.equal(native.data.callId, 'c1');
  assert.equal(native.data.callType, 'video');
  assert.equal(native.data.callerName, 'Ada');
  assert.match(native.data.title, /Video Call/);
  for (const v of Object.values(native.data)) assert.equal(typeof v, 'string', 'FCM data values must be strings');
});

test('messages also reach the app at high priority, grouped per chat; a hang-up stops the ringing', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hey you' }, asUser('ada'));
  const msg = state.pushes.at(-1);
  assert.equal(msg.android.priority, 'high');
  assert.equal(msg.android.collapseKey, 'ada_bob');
  assert.equal(msg.android.ttl, undefined, 'messages wait for a phone that is off');
  assert.equal(msg.data.type, 'new_message');
  assert.equal(msg.data.body, 'hey you');
  assert.match(msg.data.title, /Ada/);

  await h.request('POST', '/fcm/call-ended', { toUserId: 'bob', callId: 'c1' }, asUser('ada'));
  const ended = state.pushes.at(-1);
  assert.equal(ended.data.type, 'call_ended');
  assert.equal(ended.android.priority, 'high');
  assert.equal(ended.data.title, undefined, 'nothing to show for a hang-up');
});

test('the app retries a message notification until it gets through; the same message is only notified once', async () => {
  matched();
  await register('bob', PHONE, 'android');
  const before = state.pushes.length;
  const r1 = await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', msgId: 'm1', messageText: 'hey' }, asUser('ada'));
  const r2 = await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', msgId: 'm1', messageText: 'hey' }, asUser('ada'));
  assert.equal(r1.status, 200); assert.equal(r2.status, 200);
  assert.equal(state.pushes.length, before + 1, 'one notification for one message');
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', msgId: 'm2', messageText: 'again' }, asUser('ada'));
  assert.equal(state.pushes.length, before + 2, 'the next message is notified');
});

test('a user with only the app gets no web push, and dead tokens of both kinds are removed', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'x' }, asUser('ada'));
  assert.equal(state.pushes.length, 1);
  assert.equal(state.pushes[0].webpush, undefined);

  await register('bob', LAPTOP);
  state.pushFail = 'messaging/registration-token-not-registered';
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'y' }, asUser('ada'));
  assert.equal(store.has(`fcm_tokens/bob/tokens/${id(PHONE)}`), false);
  assert.equal(store.has(`fcm_tokens/bob/tokens/${id(LAPTOP)}`), false);
  assert.equal(store.has(`fcm_devices/${id(PHONE)}`), false);
});

/* ---------- the web app inside the Android app ---------- */

function nativeSandbox({ permission = 'prompt', fullScreen = true, token = PHONE } = {}) {
  const cfg = read('firebase-config.js');
  const block = cfg.slice(cfg.indexOf('function isNativeApp()'), cfg.indexOf('/* ==========================================================\n   PUSH NOTIFICATIONS'));
  const listeners = {};
  const calls = [];
  const plugin = {
    addListener: (ev, fn) => { listeners[ev] = fn; return Promise.resolve({ remove() {} }); },
    checkPermission: async () => ({ display: permission, fullScreen }),
    requestPermission: async () => { calls.push('requestPermission'); permission = 'granted'; return { display: permission, fullScreen }; },
    getToken: async () => ({ token }),
    deleteToken: async () => { calls.push('deleteToken'); },
    cancelCall: async (o) => { calls.push(['cancelCall', o]); },
    openNotificationSettings: async () => { calls.push('openNotificationSettings'); },
    openFullScreenSettings: async () => { calls.push('openFullScreenSettings'); },
  };
  const saved = [];
  const ctx = {
    console, setTimeout: (fn) => { fn(); return 0; }, Promise, Date, Number, String,
    localStorage: { getItem: () => null, setItem() {} },
    document: { documentElement: { classList: { add(c) { ctx.htmlClass = c; } } }, addEventListener() {}, visibilityState: 'visible' },
    window: { Capacitor: { isNativePlatform: () => true, Plugins: { HookPush: plugin } }, addEventListener() {} },
    fbAuth: { currentUser: { uid: 'bob' } },
    fbDb: {
      collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ status: 'ringing', callerId: 'ada', offer: {} }) }) }) }) }) }),
    },
    saveFcmToken: async (t, platform) => { saved.push({ t, platform }); return true; },
    openChat: (x) => calls.push(['openChat', x]),
    acceptIncomingCall: () => calls.push(['accept', ctx.pendingIncomingCall.callId, ctx.pendingIncomingCall.matchId]),
    showIncomingCallPrompt: (cid) => calls.push(['prompt', cid]),
    showToast: (m) => calls.push(['toast', m]),
    confirmDialog: async () => true,
    pendingIncomingCall: null,
  };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  // Top-level functions become properties of the sandbox, like globals in the page.
  vm.runInContext(block, ctx);
  return { ctx, listeners, calls, saved, plugin };
}

test('inside the app, push registration uses the native plugin and registers as Android', async () => {
  const { ctx, saved, calls } = nativeSandbox({ fullScreen: false });
  assert.equal(ctx.htmlClass, 'is-native-app');
  assert.equal(ctx.notifPermission(), 'default');
  const status = await ctx.initNativePush();
  assert.equal(status.ok, true);
  assert.deepEqual(saved, [{ t: PHONE, platform: 'android' }]);
  assert.ok(calls.includes('requestPermission'));
  assert.equal(ctx.notifPermission(), 'granted');
  await new Promise(r => setImmediate(r));
  assert.ok(calls.includes('openFullScreenSettings'), 'asks for full-screen calls when Android 14+ has not allowed them');
});

test('a declined notification permission is reported, not registered', async () => {
  const { ctx, saved, plugin } = nativeSandbox();
  plugin.requestPermission = async () => ({ display: 'denied' });
  const status = await ctx.initNativePush();
  assert.deepEqual({ ok: status.ok, reason: status.reason }, { ok: false, reason: 'permission-denied' });
  assert.equal(saved.length, 0);
});

test('"Answer" on the call screen opens the chat and answers that call', async () => {
  const { ctx, listeners, calls } = nativeSandbox();
  assert.equal(typeof listeners.notificationAction, 'function');
  await ctx.handleNativeNotificationAction({ action: 'answer', type: 'incoming_call', matchId: 'ada_bob', callId: 'c9', callerId: 'ada' });
  await new Promise(r => setImmediate(r));
  // The call is answered first; the chat opens once it is connected, so loading it doesn't slow the call.
  assert.deepEqual(calls.filter(c => Array.isArray(c)), [['accept', 'c9', 'ada_bob'], ['openChat', 'ada']]);
  // Answering doesn't read the call first: taking it (in acceptIncomingCall) is the check.
  assert.equal(ctx.pendingIncomingCall.callerId, 'ada');
  const cfg = read('firebase-config.js');
  const answer = cfg.slice(cfg.indexOf('      if (answering) {'), cfg.indexOf("const cref = fbDb.collection('matches').doc(a.matchId)"));
  assert.match(answer, /Promise\.resolve\(acceptIncomingCall\(\)\)\.catch\(\(\) => \{\}\)\.then\(openTheChat\);\s*return;/);
  assert.doesNotMatch(answer, /\.get\(/);
});

test('tapping a message opens that chat; tapping a test notification only opens the app', async () => {
  const { ctx, calls } = nativeSandbox();
  await ctx.handleNativeNotificationAction({ action: 'open', type: 'new_message', matchId: 'ada_bob' });
  await ctx.handleNativeNotificationAction({ action: 'open', type: 'incoming_call', test: '1', callId: 'test_1' });
  assert.deepEqual(calls, [['openChat', 'ada_bob']]);
});

test('Android app wiring: manifest, push service, call screen and config', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  for (const p of ['POST_NOTIFICATIONS', 'USE_FULL_SCREEN_INTENT', 'RECORD_AUDIO', 'CAMERA', 'INTERNET']) {
    assert.match(manifest, new RegExp(`android.permission.${p}"`), p);
  }
  assert.match(manifest, /\.HookMessagingService[\s\S]*com\.google\.firebase\.MESSAGING_EVENT/);
  assert.match(manifest, /\.IncomingCallActivity[\s\S]*android:showWhenLocked="true"[\s\S]*android:turnScreenOn="true"/);

  const dir = 'android/app/src/main/java/com/hookmebysam/app/';
  const service = read(dir + 'HookMessagingService.java');
  assert.match(service, /"call_ended"[\s\S]*cancelCall\(this, data\.get\("callId"\), true\)/);
  assert.match(service, /"incoming_call"\.equals\(type\)\)\s*\{\s*NotificationHelper\.showIncomingCall/);
  const helper = read(dir + 'NotificationHelper.java');
  assert.match(helper, /setFullScreenIntent\(fullPi, true\)/);
  assert.match(helper, /CATEGORY_CALL/);
  assert.match(helper, /FLAG_INSISTENT/, 'keeps ringing until answered');
  assert.match(helper, /setSound\(SoundSettings\.soundUri\(ctx, SoundSettings\.CALL\), AudioManager\.STREAM_RING\)/, 'rings with the ringtone picked in Settings');
  assert.match(read(dir + 'SoundSettings.java'), /USAGE_NOTIFICATION_RINGTONE/);
  assert.match(helper, /setPublicVersion/, 'message content hidden on the lock screen');
  assert.match(read(dir + 'MainActivity.java'), /registerPlugin\(HookPushPlugin\.class\)/);

  const cap = JSON.parse(read('capacitor.config.json'));
  assert.equal(cap.appId, 'com.hookmebysam.app');
  assert.equal(cap.appName, 'Hook Me by Sam');
  assert.equal(cap.server.url, 'https://hookmebysam.com');
  assert.equal(cap.webDir, 'native-shell', 'only the small offline shell is bundled, not the repository');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'native-shell', 'offline.html')));
  assert.match(read('android/variables.gradle'), /firebaseMessagingVersion/);
  assert.match(read('android/app/build.gradle'), /firebase-messaging/);
});

test('the web app: native branch, platform on registration, sign-out, Google hidden in the app', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /async function initPushNotifications\(\) \{\s*if \(nativePushPlugin\(\)\) return initNativePush\(\);/);
  assert.match(cfg, /body: JSON\.stringify\(\{ token, platform \}\)/);
  assert.match(cfg, /const plugin = nativePushPlugin\(\); if \(plugin\) await plugin\.deleteToken\(\);/);
  const app = read('script.js');
  for (const fn of ['acceptIncomingCall', 'declineIncomingCall']) {
    const body = app.slice(app.indexOf(`async function ${fn}(`), app.indexOf(`async function ${fn}(`) + 400);
    assert.match(body, /cancelNativeCallRinging\(incoming\?\.callId\)/, fn);
  }
  assert.doesNotMatch(app.slice(app.indexOf('function renderNotifRow'), app.indexOf('window.handleNotifRowClick')), /Notification\.permission/);
  const css = read('css/auth.css');
  assert.match(css, /\.is-native-app \.auth-divider, \.is-native-app \.auth-alt \{ display: none; \}/);
});

test('the Android build has the Firebase config for this app, so it can receive pushes', () => {
  const gs = JSON.parse(read('android/app/google-services.json'));
  assert.equal(gs.project_info.project_id, 'hookmebysam');
  assert.ok(gs.client.some(c => c.client_info.android_client_info.package_name === 'com.hookmebysam.app'));
});

test('Settings "Calls on this phone" shows what the phone allows with no technical log', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /async function openCallCheck\(\)[\s\S]*getDiagnostics\(\)[\s\S]*backgroundRestricted[\s\S]*All set/);
  assert.match(cfg, /diag\.backgroundRestricted === true/, 'asks about battery only when it is Restricted (Optimized is fine)');
  assert.doesNotMatch(cfg, /choose Unrestricted/, 'never asks for Unrestricted battery');
  assert.match(read('index.html'), /id="callCheckRow" onclick="openCallCheck\(\)"/);
  const dir = 'android/app/src/main/java/com/hookmebysam/app/';
  assert.match(read(dir + 'HookMessagingService.java'), /PushLog\.add\(this, "received "/);
  assert.match(read(dir + 'HookPushPlugin.java'), /public void getDiagnostics\(PluginCall call\)/);
  // Locking the phone pauses the app at once; "on screen" must not wait for onStop.
  assert.match(read(dir + 'MainActivity.java'), /public void onPause\(\) \{\s*visible = false;/);
});

test('Answer like WhatsApp: one tap connects; a repeated tap or the in-app box never asks again', async () => {
  const { ctx, calls, plugin } = nativeSandbox();
  plugin.takePendingAction = async () => ({});
  const tap = { action: 'answer', type: 'incoming_call', matchId: 'ada_bob', callId: 'c7', callerId: 'ada' };
  // The app reports the tap as an event and as a stored copy: it must connect once.
  await Promise.all([ctx.handleNativeNotificationAction({ ...tap }), ctx.handleNativeNotificationAction({ ...tap })]);
  assert.deepEqual(calls.filter(c => Array.isArray(c) && c[0] === 'accept'), [['accept', 'c7', 'ada_bob']]);

  // The in-app listener connected it first (it clears the answered id): no "already ended" toast.
  const s2 = nativeSandbox();
  s2.ctx.activePeerConnection = {};
  await s2.ctx.handleNativeNotificationAction({ ...tap, callId: 'c8' });
  assert.deepEqual(s2.calls.filter(c => Array.isArray(c) && c[0] !== 'openChat'), []);
});

test('Answer like WhatsApp: wiring in the app and the website', () => {
  const app = read('script.js');
  const prompt = app.slice(app.indexOf('function showIncomingCallPrompt('), app.indexOf('function showIncomingCallPrompt(') + 600);
  assert.match(prompt, /window\._nativeAnsweredCallId === String\(callId\)[\s\S]*acceptIncomingCall\(\);\s*return;/, 'no second Accept box');
  assert.match(app, /function endCall\(showToastMessage = true, explicitStatus = null\) \{\s*if \(typeof nativeCallEnded === 'function'\) nativeCallEnded\(\);/);
  const cfg = read('firebase-config.js');
  assert.match(cfg, /plugin\.takePendingAction\(\)\.then/);

  const dir = 'android/app/src/main/java/com/hookmebysam/app/';
  const helper = read(dir + 'NotificationHelper.java');
  assert.match(helper, /Intent answer = new Intent\(ctx, IncomingCallActivity\.class\)[\s\S]*EXTRA_AUTO_ANSWER, true\)[\s\S]*PendingIntent answerPi = PendingIntent\.getActivity\(ctx, req \+ 1, answer,/,
    'Answer on the notification goes through the lock-screen-safe call screen');
  const callScreen = read(dir + 'IncomingCallActivity.java');
  assert.match(callScreen, /MainActivity\.prepareForAnsweredCall\(\);\s*try \{\s*startActivity\(open\);/, 'the app may show over the lock screen before it is opened');
  const main = read(dir + 'MainActivity.java');
  assert.match(main, /if \(!callActive && Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.O_MR1\) setShowWhenLocked\(false\);/);
  assert.match(read(dir + 'HookPushPlugin.java'), /public void callEnded\(PluginCall call\)/);
});

test('Connecting screen: the website removes it when its call screen is up; End on it ends the call', async () => {
  const app = read('script.js');
  const accept = app.slice(app.indexOf('async function acceptIncomingCall('), app.indexOf('async function declineIncomingCall('));
  assert.match(accept, /overlay\.style\.display = 'flex';\s*callScreenMode\(true\);\s*resetCallTimerUi\(\);\s*updateCallUi\(type, 'Connecting…'\);[\s\S]{0,200}nativeHideConnecting\(\)/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java'), /showConnecting\(data\)/);

  const { ctx, calls } = nativeSandbox();
  ctx.activePeerConnection = null;
  ctx.declineIncomingCall = (inc) => calls.push(['decline', inc.callId]);
  await ctx.handleNativeNotificationAction({ action: 'hangup', type: 'incoming_call', matchId: 'ada_bob', callId: 'c9', callerId: 'ada' });
  assert.deepEqual(calls, [['decline', 'c9']]);
});

test('the caller is never shown as "Match" with a stock photo, and answering never declines for an unloaded list', () => {
  const app = read('script.js');
  const sync = app.slice(app.indexOf('function syncMatchedUsersFromConversations'), app.indexOf('const _partnerRefreshes'));
  assert.doesNotMatch(sync, /knownProfile\?\.image \|\| 'https:/, 'no stock photo for a person');
  assert.match(sync, /Repair entries saved by older versions/);
  assert.doesNotMatch(sync, /\|\| 'Match',/);
  assert.match(sync, /refreshPartnerProfile\(partnerId\)/);
  assert.match(app, /if \(!partner \|\| partner\.placeholder\) refreshPartnerProfile\(profileId\);/, 'openChat loads the real profile');
  const accept = app.slice(app.indexOf('async function acceptIncomingCall('), app.indexOf('async function declineIncomingCall('));
  assert.doesNotMatch(accept, /if \(!partner\) return declineIncomingCall/);
  assert.match(accept, /incoming\.callerName \|\| 'Your match'/);
});

test('answering never hangs on "Connecting": microphone asked up front, request time-limited, clear message', () => {
  const app = read('script.js');
  const wire = app.slice(app.indexOf('async function wireCallPeerConnection('), app.indexOf('activeMediaStream = stream;'));
  assert.match(wire, /Promise\.race\(\[\s*navigator\.mediaDevices\.getUserMedia\(constraints\)/);
  assert.doesNotMatch(wire.replace(/navigator\.mediaDevices\.getUserMedia\(constraints\)/, ''), /navigator\.mediaDevices\.getUserMedia\(/, 'every request goes through the time limit');
  assert.match(app, /Could not start your microphone\. Allow the microphone for Hook Me by Sam/);
  const cfg = read('firebase-config.js');
  assert.match(cfg, /plugin\.requestCallPermissions\(\)[\s\S]{0,80}\}[\s\S]{0,40}const saved = await saveFcmToken\(token, 'android'\)/);
  assert.match(cfg, /title: 'Microphone', fix: 'requestCallPermissions'/);
  const dir = 'android/app/src/main/java/com/hookmebysam/app/';
  assert.match(read(dir + 'HookPushPlugin.java'), /Manifest\.permission\.RECORD_AUDIO, Manifest\.permission\.CAMERA\}, alias = "calls"/);
  assert.match(read(dir + 'MainActivity.java'), /requestDismissKeyguard/);
});

test('the call screen is part of the app (one task), so Answer always reaches it', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const callScreen = manifest.slice(manifest.indexOf('.IncomingCallActivity'), manifest.indexOf('/>', manifest.indexOf('.IncomingCallActivity')));
  assert.doesNotMatch(callScreen, /taskAffinity|excludeFromRecents/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/IncomingCallActivity.java'), /PushLog\.add\(this, "  opening the app to connect"\)/);
});

test('the caller name lookup waits for sign-in and retries, never sticking on "Loading…"', () => {
  const app = read('script.js');
  const fn = app.slice(app.indexOf('function refreshPartnerProfile('), app.indexOf('window.refreshPartnerProfile'));
  assert.match(fn, /fbAuth\?\.currentUser && typeof fbDb !== 'undefined' && fbDb/);
  assert.match(fn, /attempt < 3/);
  assert.match(fn, /if \(!profile\) \{ _partnerRefreshes\.delete\(partnerId\); return null; \}/);
  assert.match(read('firebase-config.js'), /existing\.name && existing\.image && !existing\.placeholder/);
});

/* ---------- Reply / Mark as read from the notification ---------- */

function pushToken() { return state.pushes.at(-1).data.actionToken; }

test('a message push carries a token for Reply / Mark as read, for the recipient and this chat only', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hey you' }, asUser('ada'));
  const msg = state.pushes.at(-1);
  assert.equal(msg.data.fromUserId, 'ada');
  assert.match(msg.data.actionToken, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  const body = JSON.parse(Buffer.from(msg.data.actionToken.split('.')[0], 'base64url').toString());
  assert.equal(body.u, 'bob');
  assert.equal(body.m, 'ada_bob');
  assert.ok(body.e > Date.now() + 6 * 24 * 3600e3, 'valid about a week');
});

test('Reply from the notification sends the message as that person, marks theirs read and notifies the other side', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await register('ada', LAPTOP);
  store.set('matches/ada_bob/messages/m1', { sender: 'ada', text: 'hey you', read: false });
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hey you' }, asUser('ada'));
  const token = pushToken();

  const r = await h.request('POST', '/push/reply', { token, text: '  On my way 😊 ' });
  assert.equal(r.status, 200);
  const sent = [...store].find(([k, v]) => k.startsWith('matches/ada_bob/messages/auto_') && v.text === 'On my way 😊');
  assert.ok(sent, 'message written');
  assert.equal(sent[1].sender, 'bob');
  assert.equal(sent[1].read, false);
  assert.equal(sent[1].sentFrom, 'notification');
  assert.equal(store.get('matches/ada_bob').lastMessage, 'On my way 😊');
  assert.equal(store.get('matches/ada_bob').lastSender, 'bob');
  assert.equal(store.get('matches/ada_bob/messages/m1').read, true, 'replying marks theirs read');
  const toAda = state.pushes.at(-1);
  assert.equal(toAda.data.type, 'new_message');
  assert.equal((toAda.notification && toAda.notification.body) || toAda.data.body, 'On my way 😊');
  assert.equal(JSON.parse(Buffer.from(toAda.data.actionToken.split('.')[0], 'base64url').toString()).u, 'ada', 'Ada can reply back from hers');
});

test('Mark as read from the notification marks only the other person’s messages', async () => {
  matched();
  await register('bob', PHONE, 'android');
  store.set('matches/ada_bob/messages/m1', { sender: 'ada', text: 'a', read: false });
  store.set('matches/ada_bob/messages/m2', { sender: 'bob', text: 'b', read: false });
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'a' }, asUser('ada'));
  const r = await h.request('POST', '/push/read', { token: pushToken() });
  assert.equal(r.status, 200);
  assert.equal(r.json.marked, 1);
  assert.equal(store.get('matches/ada_bob/messages/m1').read, true);
  assert.equal(store.get('matches/ada_bob/messages/m2').read, false);
});

test('notification actions refuse forged, altered or blocked-chat tokens', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'a' }, asUser('ada'));
  const token = pushToken();
  // Someone edits the token to act as Ada.
  const forged = Buffer.from(JSON.stringify({ u: 'ada', m: 'ada_bob', e: Date.now() + 1e6 })).toString('base64url') + '.' + token.split('.')[1];
  assert.equal((await h.request('POST', '/push/reply', { token: forged, text: 'hi' })).status, 401);
  assert.equal((await h.request('POST', '/push/reply', { token: 'nonsense', text: 'hi' })).status, 401);
  assert.equal((await h.request('POST', '/push/reply', { token, text: '   ' })).status, 400);
  store.set('blocks/ada_bob', { at: 1 });
  assert.equal((await h.request('POST', '/push/reply', { token, text: 'hi' })).status, 403, 'blocked: no more messages');
  assert.equal((await h.request('POST', '/push/read', { token })).status, 403);
  assert.ok(![...store.keys()].some(k => k.startsWith('matches/ada_bob/messages/auto_')), 'nothing was written');
});

test('native: message notifications get Reply (typed) and Mark as read, sent by a receiver', () => {
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  const recv = read('android/app/src/main/java/com/hookmebysam/app/MessageActionReceiver.java');
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(helper, /"new_message"\.equals\(type\) && token != null && !token\.isEmpty\(\)/);
  assert.match(helper, /new androidx\.core\.app\.RemoteInput\.Builder\(MessageActionReceiver\.KEY_REPLY_TEXT\)/);
  assert.match(helper, /PendingIntent\.FLAG_MUTABLE/, 'Android must be able to add the typed text');
  assert.match(helper, /SEMANTIC_ACTION_REPLY/);
  assert.match(helper, /"Mark as read"/);
  assert.match(recv, /goAsync\(\)/);
  assert.match(recv, /"\/push\/reply" : \(ACTION_MUTE\.equals\(action\) \? "\/push\/mute" : "\/push\/read"\)/);
  assert.match(recv, /https:\/\/matchmaker-ohio\.onrender\.com/);
  assert.match(manifest, /android:name="\.MessageActionReceiver"\s+android:exported="false"/);
});

/* ---------- Mute ---------- */

test('Mute from the notification: no notifications from that chat for 8 hours, messages still arrive silently', async () => {
  matched();
  await register('bob', PHONE, 'android');
  await register('bob', LAPTOP);
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'a' }, asUser('ada'));
  const token = state.pushes.find(p => p.tokens.includes(PHONE)).data.actionToken;
  const r = await h.request('POST', '/push/mute', { token });
  assert.equal(r.status, 200);
  const until = store.get('users/bob').mutedChats.ada;
  assert.ok(until > Date.now() + 7.9 * 3600e3 && until < Date.now() + 8.1 * 3600e3);
  state.pushes = [];
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'b' }, asUser('ada'));
  assert.equal(state.pushes.length, 1, 'only the app, not the browser');
  assert.deepEqual(state.pushes[0].tokens, [PHONE]);
  assert.equal(state.pushes[0].data.silent, '1');
  // muted in the app ("until you unmute") works the same; expired mutes don't
  store.set('users/bob', { name: 'Bob', mutedChats: { ada: Date.now() - 1 } });
  state.pushes = [];
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'c' }, asUser('ada'));
  assert.ok(state.pushes.every(p => p.data.silent === undefined), 'mute over: normal notifications');
  store.set('users/bob', { name: 'Bob', mutedChats: { ada: -1 } });
  state.pushes = [];
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'd' }, asUser('ada'));
  assert.equal(state.pushes[0].data.silent, '1');
});

test('native: a Mute button, and muted chats show no notification but still report delivered', () => {
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  const svc = read('android/app/src/main/java/com/hookmebysam/app/HookMessagingService.java');
  const recv = read('android/app/src/main/java/com/hookmebysam/app/MessageActionReceiver.java');
  assert.match(helper, /"Mute", mutePi/);
  assert.match(helper, /SEMANTIC_ACTION_MUTE/);
  assert.match(recv, /ACTION_MUTE\.equals\(action\) \? "\/push\/mute" : "\/push\/read"/);
  assert.match(svc, /"new_message"\.equals\(type\) && "1"\.equals\(data\.get\("silent"\)\)/);
  assert.match(svc, /if \(reportDelivered\) MessageActionReceiver\.reportDelivered\(this, data\.get\("actionToken"\)\);\n    \}/);
  const app = read('script.js');
  assert.match(app, /syncChatMuteToAccount\(partnerId, mutedChatIds\.has\(partnerId\)\);/);
  assert.match(app, /applyAccountMutes\(\(d\.data\(\) \|\| \{\}\)\.mutedChats\)/);
});

/* ---------- Decline and hang-up reach everyone ---------- */

test('Decline on the phone’s call screen ends the call for the caller (even with the app closed)', async () => {
  matched();
  await register('bob', PHONE, 'android');
  store.set('matches/ada_bob/calls/c1', { callerId: 'ada', calleeId: 'bob', status: 'ringing' });
  await h.request('POST', '/fcm/incoming-call', { toUserId: 'bob', matchId: 'ada_bob', callId: 'c1', callType: 'video' }, asUser('ada'));
  const push = state.pushes.find(p => p.data.type === 'incoming_call');
  assert.ok(push.data.actionToken, 'the call push carries the token Decline needs');
  const r = await h.request('POST', '/push/call-decline', { token: push.data.actionToken, callId: 'c1' });
  assert.equal(r.status, 200);
  assert.equal(store.get('matches/ada_bob/calls/c1').status, 'declined');
  // a call already over stays as it was; someone else's call can't be touched
  store.set('matches/ada_bob/calls/c2', { callerId: 'ada', calleeId: 'bob', status: 'ended' });
  assert.equal((await h.request('POST', '/push/call-decline', { token: push.data.actionToken, callId: 'c2' })).json.status, 'ended');
  store.set('matches/ada_bob/calls/c3', { callerId: 'bob', calleeId: 'ada', status: 'ringing' });
  assert.equal((await h.request('POST', '/push/call-decline', { token: push.data.actionToken, callId: 'c3' })).status, 404);
  assert.equal(store.get('matches/ada_bob/calls/c3').status, 'ringing');
});

test('ringing stops everywhere when the call stops, and an ended call can’t be answered', () => {
  const app = read('script.js');
  const cfg = read('firebase-config.js');
  const native = (f) => read('android/app/src/main/java/com/hookmebysam/app/' + f);
  assert.match(native('NotificationHelper.java'), /static void declineCall\(Context ctx, String callId, Runnable onDone\)[\s\S]*ev\.put\("declinedHere", "1"\)[\s\S]*"\/push\/call-decline"/);
  assert.match(native('CallActionReceiver.java'), /NotificationHelper\.declineCall\(context, intent\.getStringExtra\("callId"\), pending::finish\)/);
  assert.match(native('IncomingCallActivity.java'), /NotificationHelper\.declineCall\(this, callId, null\)/);
  assert.match(cfg, /if \(data\.type === 'call_ended'\) \{[\s\S]*declineIncomingCall\(\);[\s\S]*dismissIncomingCall\(data\.callId \|\| null, 'ended'\)/);
  assert.match(app, /function watchRingingCall\(callId, data\)[\s\S]*if \(st !== 'ringing'\) dismissIncomingCall\(/);
  assert.match(app, /if \(data\.status !== 'ringing'\) \{[\s\S]{0,200}dismissIncomingCall\(/, 'the calls listener stops a prompt whose call ended');
  assert.match(app, /if \(nativeApp && document\.visibilityState === 'hidden'\) return;\n  playRingtone\(\);/, 'the app does not ring on top of the phone');
  const dismiss = new Function('state', `
    let pendingIncomingCall = state.pending; const window = {}; const calls = [];
    const stopRingtone = () => calls.push('stop'); const cancelNativeCallRinging = (id) => calls.push('native:' + id);
    const closeSheetDialog = () => {}; const document = { getElementById: () => null }; const showToast = (m) => calls.push('toast:' + m);
    ${app.match(/function dismissIncomingCall\([\s\S]*?\n}/)[0]}
    return { r1: dismissIncomingCall('other', 'ended'), r2: dismissIncomingCall('c1', 'ended'), calls, left: pendingIncomingCall };`)({ pending: { callId: 'c1' } });
  assert.equal(dismiss.r1, false, 'another call is left alone');
  assert.equal(dismiss.r2, true);
  assert.deepEqual(dismiss.calls, ['stop', 'native:c1', 'toast:Missed call']);
  assert.equal(dismiss.left, null);
});

test('first time on a phone: one walk-through asks for each permission in turn', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /if \(typeof runPhoneSetup === 'function'\) \{ try \{ await runPhoneSetup\(\); \} catch \(_\) \{\} \}/);
  for (const t of ['Turn on notifications', 'Allow microphone and camera', 'Show calls full screen', 'Let calls through']) assert.ok(cfg.includes(t), t);
  assert.match(cfg, /if \(d\.backgroundRestricted === true\) steps\.push/, 'battery only when Restricted');
  assert.match(cfg, /localStorage\.setItem\(PHONE_SETUP_KEY, '1'\)/, 'shown once per phone');
});

test('in the background the app drops its live connection (pushes still arrive), not during a call', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /await fbDb\.waitForPendingWrites\(\);[\s\S]{0,120}await fbDb\.disableNetwork\(\)/);
  assert.match(cfg, /if \(typeof activePeerConnection !== 'undefined' && activePeerConnection\) return;/);
  assert.match(cfg, /fbDb\.enableNetwork\(\)/);
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(plugin, /o\.put\("backgroundRestricted", restricted\);/);
});

test('a ring that Android drops is posted again while the call is still ringing', () => {
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  assert.match(helper, /RINGING\.put\(callId, ringing\);\s*post\(ctx, "call:" \+ callId, CALL_NOTIFICATION_ID, n\);\s*wakeScreen\(ctx\);\s*keepRinging\(ctx\.getApplicationContext\(\), callId, ringing, n, RING_REPOSTS\);/);
  // Only the same, still-ringing call is posted again; answered, declined or ended calls are left alone.
  assert.match(helper, /if \(RINGING\.get\(callId\) != ringing\) return;/);
  assert.match(helper, /if \(isShowing\(ctx, "call:" \+ callId, CALL_NOTIFICATION_ID\)\) return;/);
  assert.match(helper, /RING_REPOSTS = 2;/, 'a bounded number of retries');
});

test('app icon number: leaving the app hands the phone every unread chat', () => {
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  const app = read('script.js');
  assert.match(helper, /static void syncUnread\(Context ctx, org\.json\.JSONArray chats\)/);
  assert.match(helper, /Notification\.Builder\.recoverBuilder\(ctx, existing\.getNotification\(\)\)\s*\.setNumber\(count\)\.setOnlyAlertOnce\(true\)/, 'an existing notification only changes its number, quietly');
  assert.match(helper, /\.setNumber\(count\)[\s\S]{0,300}\.setSilent\(true\)/, 'a new one is quiet');
  assert.match(helper, /if \(readTags\.contains\(tag\)\) nm\.cancel\(tag, MESSAGE_NOTIFICATION_ID\);/, 'only chats reported as read lose their notification');
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java'), /public void syncUnread\(PluginCall call\)/);
  assert.match(app, /document\.addEventListener\('visibilitychange', \(\) => \{ if \(document\.visibilityState === 'hidden'\) syncAppIconBadge\(\); \}\);/);
  assert.match(app, /mutedChatIds\.has\(partnerId\)\) continue;/, 'muted chats do not count');
});

test('the app holds no font from Google Play services, or Android would close it whenever those update', () => {
  const m = fs.readFileSync(path.join(__dirname, '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(m, /androidx\.startup\.InitializationProvider"[\s\S]*?tools:node="merge">\s*<meta-data\s+android:name="androidx\.emoji2\.text\.EmojiCompatInitializer"\s+tools:node="remove" \/>/);
});
