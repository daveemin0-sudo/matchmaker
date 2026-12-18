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
  // WhatsApp-sized: about a third of the screen with the buttons hidden, bigger with them.
  assert.ok(hidden.w >= 130 && hidden.h >= 170, `hidden size ${hidden.w}x${hidden.h}`);
  assert.ok(shown.w >= 160 && shown.h >= 210, `shown size ${shown.w}x${shown.h}`);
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
    document: { getElementById: (id) => ({ videoCallOverlay: ov, remoteVideoStream: rv }[id]), activeElement: null, body: {} },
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
