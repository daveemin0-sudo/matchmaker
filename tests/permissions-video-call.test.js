/* Settings → "Camera, microphone and more" shows what the phone really allows (Android's WebView
   always says "prompt", so the app asks the phone) and Allow opens Android's question or, when
   Android won't ask again, the app's page in phone settings. "Calls on this phone" has no test
   timings. The video call screen hides its buttons on a tap and resizes the small picture. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const fb = read('firebase-config.js');
const css = read('css/call.css');
const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
const pick = (src, name) => src.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n}`))[0];
const block = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));

function permHarness({ native = true, pluginApi = {}, store = {} } = {}) {
  const calls = [];
  const ls = { ...store };
  const ctx = {
    console: { warn() {} },
    localStorage: {
      getItem: (k) => (k in ls ? ls[k] : null),
      setItem: (k, v) => { ls[k] = String(v); },
      removeItem: (k) => { delete ls[k]; }
    },
    isNativeApp: () => native,
    nativePushPlugin: () => (native ? pluginApi : null),
    notifPermission: () => 'granted',
    refreshNativeNotifPermission: async () => {},
    openAppNotificationSettings: () => true,
    showToast: (msg) => calls.push(['toast', msg]),
    document: { getElementById: () => null, querySelector: () => null, addEventListener() {} },
    navigator: {},
    initUserGeolocation: () => calls.push(['geo'])
  };
  vm.createContext(ctx);
  const src = [
    app.match(/const DEVICE_PERMS = \[[\s\S]*?\];/)[0],
    block(app, "const PERM_OK_KEY = 'hmbs_perm_ok';", 'async function refreshDevicePermissionsUI()'),
    pick(app, 'refreshDevicePermissionsUI'),
    pick(app, 'sendToPhoneSettingsFor'),
    pick(app, 'deniedByPhone'),
    pick(app, 'requestDevicePermission'),
    'this.devicePermissionStates = devicePermissionStates; this.requestDevicePermission = requestDevicePermission;'
  ].join('\n').replace(/window\.\w+ = \w+;/g, '');
  vm.runInContext(src, ctx);
  return { ctx, calls, ls };
}

test('in the app, the sheet asks the phone (the WebView always says "prompt")', async () => {
  const { ctx } = permHarness({ pluginApi: { getDevicePermissions: async () => ({ camera: 'granted', microphone: 'granted', location: 'denied' }) } });
  const st = await ctx.devicePermissionStates();
  assert.equal(st.camera, 'granted');
  assert.equal(st.microphone, 'granted');
  assert.equal(st.location, 'denied');
});

test('an older app: microphone from the calls check, the rest from what worked before', async () => {
  const { ctx } = permHarness({
    pluginApi: { getDiagnostics: async () => ({ microphone: true }) },
    store: { hmbs_perm_ok: JSON.stringify({ camera: 1 }) }
  });
  const st = await ctx.devicePermissionStates();
  assert.equal(st.microphone, 'granted', 'same answer as "Calls on this phone"');
  assert.equal(st.camera, 'granted');
  assert.equal(st.location, 'prompt');
});

test('Allow: Android refused before and won\'t ask, so the app\'s settings page opens', async () => {
  const opened = [];
  const { ctx, calls } = permHarness({
    pluginApi: {
      getDevicePermissions: async () => ({ camera: 'denied', microphone: 'granted', location: 'prompt' }),
      requestDevicePermission: async ({ type }) => ({ type, state: 'denied' }),
      openAppSettings: async () => { opened.push('app'); }
    }
  });
  await ctx.requestDevicePermission('camera');
  assert.deepEqual(opened, ['app']);
  assert.ok(calls.some(c => c[0] === 'toast' && /Permissions, then Camera/.test(c[1])));
});

test('Allow on location: once allowed, the phone\'s spot is sent for Discover', async () => {
  const { ctx, calls, ls } = permHarness({
    pluginApi: {
      getDevicePermissions: async () => ({ camera: 'granted', microphone: 'granted', location: 'granted' }),
      requestDevicePermission: async ({ type }) => ({ type, state: 'granted' })
    }
  });
  await ctx.requestDevicePermission('location');
  assert.ok(calls.some(c => c[0] === 'geo'));
  assert.match(ls.hmbs_perm_ok, /location/);
});

test('an older app: a refused camera opens phone settings, not "browser site settings"', async () => {
  const opened = [];
  const { ctx, calls } = permHarness({
    pluginApi: { getDiagnostics: async () => ({ microphone: true }), openAppSettings: async () => { opened.push('app'); } }
  });
  ctx.navigator.mediaDevices = { getUserMedia: async () => { const e = new Error('no'); e.name = 'NotAllowedError'; throw e; } };
  await ctx.requestDevicePermission('camera');
  assert.deepEqual(opened, ['app']);
  assert.ok(!calls.some(c => c[0] === 'toast' && /browser/.test(c[1])));
});

test('the app reads and asks for each permission itself, and knows when Android won\'t ask', () => {
  assert.match(plugin, /alias = "camera"/);
  assert.match(plugin, /alias = "microphone"/);
  assert.match(plugin, /ACCESS_COARSE_LOCATION, Manifest\.permission\.ACCESS_FINE_LOCATION\}, alias = "location"/);
  assert.match(plugin, /public void getDevicePermissions\(PluginCall call\)/);
  assert.match(plugin, /public void requestDevicePermission\(PluginCall call\)/);
  assert.match(plugin, /shouldShowRequestPermissionRationale/);
  assert.match(plugin, /requestPermissionForAlias\(type, call, "devicePermissionCallback"\)/);
  // The row comes back right after a trip to phone settings.
  assert.match(app, /visibilitychange[\s\S]{0,160}devicePermissionsModalOverlay[\s\S]{0,40}refreshDevicePermissionsUI/);
});

test('"Calls on this phone" has no test timings and uses the app\'s own sheet', () => {
  assert.doesNotMatch(fb, /describeLastAnswer|after you tapped Answer|call-check-speed/);
  const sheet = pick(fb, 'openCallCheck');
  assert.match(sheet, /openSheetDialog\(\{/);
  assert.match(sheet, /All set\. Calls will ring on this phone/);
  assert.doesNotMatch(sheet, /✅|⚠️/);
});

test('video call: the small picture is medium with the buttons, small without, in its corner', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(pick(app, 'pipLayout') + '; this.pipLayout = pipLayout;', ctx);
  const shown = ctx.pipLayout(390, 844, 30, 20, 'tr', false);
  const hidden = ctx.pipLayout(390, 844, 30, 20, 'tr', true);
  assert.ok(shown.w > hidden.w && shown.h > hidden.h, 'bigger with the buttons showing');
  assert.equal(shown.left + shown.w, 390 - 12);
  assert.ok(hidden.top < shown.top, 'moves up when the top bar hides');
  const bl = ctx.pipLayout(390, 844, 30, 20, 'bl', false);
  assert.equal(bl.left, 12);
  assert.ok(bl.top + bl.h <= 844 - 20 - 176, 'clear of the buttons and the name');
  const blHidden = ctx.pipLayout(390, 844, 30, 20, 'bl', true);
  assert.ok(blHidden.top > bl.top, 'drops lower once the buttons hide');
  // WhatsApp-sized and tall like WhatsApp's: about a third of the screen wide with the buttons
  // hidden, bigger with them, upright 9:16 like the phone's camera.
  assert.ok(hidden.w >= 110 && hidden.h >= 195, `hidden size ${hidden.w}x${hidden.h}`);
  assert.ok(shown.w >= 130 && shown.h >= 230, `shown size ${shown.w}x${shown.h}`);
  assert.ok(Math.abs(hidden.h / hidden.w - 16 / 9) < 0.02, 'tall, 9:16');
  // Inside the floating box over other apps: small at the top right, the other person fills it.
  const box = ctx.pipLayout(200, 356, 0, 0, 'bl', true, true);
  assert.equal(box.left + box.w, 200 - 6);
  assert.equal(box.top, 6);
  assert.ok(box.w >= 60 && box.w <= 70, `floating box self-view ${box.w}x${box.h}`);
});

// ---- The phone's own call handling: hold for another call, floating box ----

const java = (f) => fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/java/com/hookmebysam/app', f), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/AndroidManifest.xml'), 'utf8');

test('Android: calls are registered as real calls, so another app\'s call goes on hold', () => {
  assert.match(manifest, /android\.permission\.MANAGE_OWN_CALLS/);
  assert.match(manifest, /android:name="\.HookConnectionService"[\s\S]*?BIND_TELECOM_CONNECTION_SERVICE[\s\S]*?android\.telecom\.ConnectionService/);
  // The service class is Android 8+ only (the app supports Android 7): lint needs this marker.
  assert.match(manifest, /android:name="\.HookConnectionService"\s+tools:targetApi="o"/);
  const call = java('HookCall.java');
  assert.match(call, /CAPABILITY_SELF_MANAGED/);
  assert.match(call, /PROPERTY_SELF_MANAGED/);
  assert.match(call, /CAPABILITY_HOLD \| Connection\.CAPABILITY_SUPPORT_HOLD/);
  assert.match(call, /addNewIncomingCall/);
  assert.match(call, /placeCall/);
  // Android lint fails the build unless the call permission is checked before placing the call.
  assert.match(call, /checkSelfPermission\(Manifest\.permission\.MANAGE_OWN_CALLS\) != PackageManager\.PERMISSION_GRANTED\) return;[\s\S]*?tm\.placeCall/);
  assert.match(call, /USAGE_VOICE_COMMUNICATION/);
  assert.match(call, /onHold\(\)[\s\S]*?emit\("callHold"/);
  assert.match(call, /emit\("callEndedByPhone"/);
  // A failure never ends the call itself.
  assert.match(call, /catch \(Exception e\) \{\s*\/\/ No harm done/);
  const plugin = java('HookPushPlugin.java');
  assert.match(plugin, /public void callStarted\(PluginCall call\)[\s\S]*?HookCall\.start\([\s\S]*?MainActivity\.setPipCall\(video\)/);
  assert.match(plugin, /public void callEnded\(PluginCall call\)[\s\S]*?HookCall\.end\([\s\S]*?MainActivity\.setPipCall\(false\)/);
  assert.match(plugin, /static void emit\(String event, JSObject o\)/);
});

test('Android: a video call shrinks into a tall floating box when you leave the app', () => {
  assert.match(manifest, /android:name="\.MainActivity"[\s\S]*?android:supportsPictureInPicture="true"/);
  const main = java('MainActivity.java');
  assert.match(main, /new android\.util\.Rational\(9, 16\)/);
  assert.match(main, /setAutoEnterEnabled\(pipCall\)/);
  assert.match(main, /protected void onUserLeaveHint\(\)[\s\S]*?enterPictureInPictureMode/);
  assert.match(main, /onPictureInPictureModeChanged[\s\S]*?HookPushPlugin\.emit\("pictureInPicture"/);
  // Tapping the box: Android's own full-screen and close buttons, plus Mute and Hang up.
  assert.match(main, /boxAction\("mute", pipMuted \? R\.drawable\.ic_pip_mic_off : R\.drawable\.ic_pip_mic,\s*pipMuted \? "Unmute" : "Mute"/);
  assert.match(main, /boxAction\("hangup", R\.drawable\.ic_call_end, "Hang up"/);
  assert.match(main, /b\.setActions\(actions\)/);
  assert.match(manifest, /android:name="\.CallBoxActionReceiver"\s*android:exported="false"/);
  assert.match(java('CallBoxActionReceiver.java'), /HookPushPlugin\.emit\("callBoxAction"/);
  assert.match(pick(app, 'onCallBoxAction'), /action === 'mute'\) toggleCallMute\(\);\s*else if \(action === 'hangup'\) endCall\(true\)/);
  assert.match(pick(app, 'toggleCallMute'), /nativeCallMuted\(isAudioMuted\)/);
  // The call ended while it was the floating box: the box closes.
  assert.match(main, /isInPictureInPictureMode\(\)\) a\.moveTaskToBack\(false\)/);
});

test('web: the app tells the phone when a call connects and follows hold and the floating box', () => {
  assert.match(pick(app, 'startCallTimer'), /tellPhoneCallStarted\(type\)/);
  assert.match(pick(app, 'tellPhoneCallStarted'), /nativeCallStarted\(\{ callId: String\(activeCallId\), name: name\.trim\(\), video: type === 'video', outgoing: activeCallDirection !== 'incoming', muted: Boolean\(isAudioMuted\) \}\)/);
  assert.match(pick(app, 'switchCallToVideo'), /tellPhoneCallStarted\('video'\)/);
  assert.match(fb, /addListener\('callHold'[\s\S]*?onPhoneCallHold/);
  assert.match(fb, /addListener\('callEndedByPhone'[\s\S]*?onPhoneEndedCall/);
  assert.match(fb, /addListener\('pictureInPicture'[\s\S]*?onCallFloatingBox/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'css/call.css'), 'utf8');
  assert.match(css, /html\.in-pip \.video-call-ov \.call-controls-row/);
});

test('web: on hold, your microphone and camera pause and their voice goes quiet', () => {
  const tracks = [{ kind: 'audio', enabled: true }, { kind: 'video', enabled: true }];
  const remoteAudio = { muted: false };
  const notes = [];
  let published = 0;
  const ctx = {
    activePeerConnection: {}, activeCallDocRef: {}, activeCallId: 'c1',
    activeMediaStream: { getTracks: () => tracks },
    isAudioMuted: false, isVideoMuted: true,
    _selfNoteText: '',
    document: { getElementById: (id) => (id === 'remoteCallAudio' ? remoteAudio : null) },
    setSelfCallNote: (t) => { notes.push(t); ctx._selfNoteText = t; },
    publishMyCallState: () => { published++; },
    window: {},
  };
  vm.createContext(ctx);
  vm.runInContext('var _callHeldByPhone = false; var CALL_HOLD_NOTE = "On hold while you take another call";\n'
    + pick(app, 'onPhoneCallHold') + '; this.onPhoneCallHold = onPhoneCallHold;', ctx);
  ctx.onPhoneCallHold({ callId: 'other', held: true });
  assert.equal(tracks[0].enabled, true, 'another call id is ignored');
  ctx.onPhoneCallHold({ callId: 'c1', held: true });
  assert.deepEqual(tracks.map(t => t.enabled), [false, false]);
  assert.equal(remoteAudio.muted, true);
  assert.equal(notes.at(-1), 'On hold while you take another call');
  ctx.onPhoneCallHold({ callId: 'c1', held: false });
  // Back: the microphone comes back, the camera stays off because it was turned off before.
  assert.deepEqual(tracks.map(t => t.enabled), [true, false]);
  assert.equal(remoteAudio.muted, false);
  assert.equal(notes.at(-1), '');
  assert.equal(published, 2);
});

test('video call: the buttons hide by themselves after a few seconds once the picture shows', () => {
  const timers = [];
  const cls = new Set();
  const controls = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } };
  const rv = { srcObject: null, videoWidth: 0 };
  const ov = {
    offsetWidth: 390,
    classList: { contains: (c) => cls.has(c), toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) },
    querySelectorAll: () => [controls],
    contains: () => false,
  };
  const ctx = {
    document: { getElementById: (id) => ({ videoCallOverlay: ov, remoteVideoStream: rv }[id]), activeElement: null, body: {},
      documentElement: { classList: { contains: () => false } } },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
    placeVideoPip: () => {},
    window: {},
  };
  vm.createContext(ctx);
  const src = ['videoCallControlsHidden', 'videoCallShowingPicture', 'armVideoControlsAutoHide', 'setVideoCallControls']
    .map(n => pick(app, n)).join('\n');
  vm.runInContext('var VIDEO_CONTROLS_AUTO_HIDE_MS = 4500; var _controlsHideTimer = null;\n' + src
    + '\nthis.setVideoCallControls = setVideoCallControls;', ctx);
  ctx.setVideoCallControls(true);
  assert.equal(timers.at(-1).ms, 4500);
  timers.at(-1).fn(); // still connecting: the buttons stay and it looks again
  assert.ok(!cls.has('controls-hidden'));
  rv.srcObject = {}; rv.videoWidth = 640;
  timers.at(-1).fn();
  assert.ok(cls.has('controls-hidden'), 'hidden after the wait');
  assert.equal(controls.attrs['aria-hidden'], 'true');
  const wire = block(app, '(function wireCallPictureFit()', '// Window bindings');
  assert.match(wire, /addEventListener\('pointerdown', \(\) => \{ if \(!videoCallControlsHidden\(\)\) armVideoControlsAutoHide\(\); \}\)/);
  // A new call starts the count too; it waits until the other person's picture shows.
  assert.match(pick(app, 'resetVideoCallLayout'), /setVideoCallControls\(true\)/);
  assert.match(pick(app, 'armVideoControlsAutoHide'), /offsetWidth \|\| ov\.classList\.contains\('hidden'\)[\s\S]*return;/);
});

test('video call: one tap hides or shows the buttons, a double-tap still fits the picture', () => {
  const wire = block(app, '(function wireCallPictureFit()', '// Window bindings');
  assert.match(wire, /setTimeout\(\(\) => \{ single = null; toggleVideoCallControls\(\); \}, 300\)/);
  assert.match(wire, /clearTimeout\(single\)[\s\S]*bg\.classList\.toggle\('fit-whole'\)/);
  assert.match(wire, /closest\('button, a, input, \.video-pip, \.call-ctrl-item'\)/);
  assert.match(css, /\.video-call-ov\.controls-hidden \.call-controls-row/);
  assert.match(css, /transition: left 220ms ease, top 220ms ease, width 220ms ease, height 220ms ease/);
  // Every call starts with the buttons showing.
  assert.match(app, /rv\.__remote = null;\s*resetVideoCallLayout\(\);/);
});
