/* Settings → Notifications (like WhatsApp): message tone and ringtone picked from the phone's own
   sounds inside the app, vibrate switches, the picks used with the app closed (a channel per
   choice) and open (the app plays them). Also: the tab bar hides while the keyboard is open. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const fb = read('firebase-config.js');
const javaDir = 'android/app/src/main/java/com/hookmebysam/app/';
const sounds = read(javaDir + 'SoundSettings.java');
const plugin = read(javaDir + 'HookPushPlugin.java');
const helper = read(javaDir + 'NotificationHelper.java');
const manifest = read('android/app/src/main/AndroidManifest.xml');
const pick = (src, name) => src.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n}`))[0];

test('the phone\'s own sound list opens inside the app, with the current pick, Default and None', () => {
  assert.match(sounds, /new Intent\(RingtoneManager\.ACTION_RINGTONE_PICKER\)/);
  assert.match(sounds, /EXTRA_RINGTONE_TYPE, ringtoneType\(kind\)/);
  assert.match(sounds, /isCall\(kind\) \? RingtoneManager\.TYPE_RINGTONE : RingtoneManager\.TYPE_NOTIFICATION/);
  assert.match(sounds, /EXTRA_RINGTONE_SHOW_DEFAULT, true/);
  assert.match(sounds, /EXTRA_RINGTONE_SHOW_SILENT, true/);
  assert.match(sounds, /EXTRA_RINGTONE_EXISTING_URI, soundUri\(ctx, kind\)/);
  assert.match(plugin, /startActivityForResult\(call, i, "soundPicked"\)/);
  assert.match(plugin, /@ActivityCallback\s+private void soundPicked\(PluginCall call, ActivityResult result\)/);
  assert.match(plugin, /EXTRA_RINGTONE_PICKED_URI/);
  // Android 11+ only sees the picker app when the manifest says the app looks for it.
  assert.match(manifest, /<queries>[\s\S]*android\.intent\.action\.RINGTONE_PICKER[\s\S]*<\/queries>/);
});

test('defaults are the phone\'s own default notification sound and ringtone', () => {
  assert.match(sounds, /isCall\(kind\) \? Settings\.System\.DEFAULT_RINGTONE_URI : Settings\.System\.DEFAULT_NOTIFICATION_URI/);
  assert.match(sounds, /if \(v == null \|\| v\.isEmpty\(\)\) return defaultUri\(kind\);/);
  assert.match(sounds, /if \(SILENT\.equals\(v\)\) return null;/, 'None plays nothing');
  assert.match(sounds, /"Default \(" \+ t \+ "\)"/, 'Settings names the phone\'s default sound');
});

test('a new pick gets a new channel that was never used before, and older ones are removed', () => {
  // Android brings a deleted channel back with its old sound if the same id is made again.
  assert.match(sounds, /gen == 0 \? baseChannel\(kind\) : baseChannel\(kind\) \+ "_" \+ gen/);
  assert.match(pick(sounds.replace(/static void save/, 'function save'), 'save'), /nextChannel\(e, ctx, kind\);/);
  assert.match(sounds, /static void setVibrate[\s\S]*?nextChannel\(e, ctx, kind\);/);
  assert.match(helper, /calls\.setSound\(SoundSettings\.soundUri\(ctx, SoundSettings\.CALL\), SoundSettings\.attributes\(SoundSettings\.CALL\)\)/);
  assert.match(helper, /messages\.setSound\(SoundSettings\.soundUri\(ctx, SoundSettings\.MESSAGE\), SoundSettings\.attributes\(SoundSettings\.MESSAGE\)\)/);
  assert.match(helper, /ours && !id\.equals\(callsId\) && !id\.equals\(messagesId\)\) nm\.deleteNotificationChannel\(id\)/);
  assert.match(plugin, /SoundSettings\.save\(getContext\(\), kind, picked\);\s*NotificationHelper\.ensureChannels\(getContext\(\)\);/);
  // A change made in the phone's own settings for the channel shows in the app too.
  assert.match(helper, /SoundSettings\.syncFromChannel\(ctx, SoundSettings\.CALL\);/);
  assert.doesNotMatch(helper, /CH_CALLS\b|CH_MESSAGES\b/);
  // Android 7 and older (no channels): the picks are set on each notification.
  assert.match(helper, /nb\.setDefaults\(NotificationCompat\.DEFAULT_LIGHTS\)\s*\.setSound\(SoundSettings\.soundUri\(ctx, SoundSettings\.MESSAGE\)\)/);
});

test('vibrate switches: off means no buzz for that kind', () => {
  assert.match(sounds, /return prefs\(ctx\)\.getBoolean\(kind \+ "_vibrate", true\);/, 'on until switched off');
  assert.match(helper, /calls\.enableVibration\(callsVibrate\);/);
  assert.match(helper, /messages\.enableVibration\(messagesVibrate\);/);
  assert.match(plugin, /public void setVibrate\(PluginCall call\)/);
});

test('a downloaded tone asks to read audio first, or the phone would quietly play its default', () => {
  assert.match(plugin, /if \(picked != null && !SoundSettings\.canRead\(getContext\(\), picked\)\)/);
  assert.match(plugin, /requestPermissionForAlias\(Build\.VERSION\.SDK_INT >= 33 \? "audio" : "storage", call, "soundPermissionCallback"\)/);
  assert.match(plugin, /alias = "audio"/);
  assert.match(manifest, /android\.permission\.READ_MEDIA_AUDIO/);
  assert.match(manifest, /READ_EXTERNAL_STORAGE" android:maxSdkVersion="32"/);
  assert.match(plugin, /o\.put\("denied", true\);/, 'refused: the old sound stays');
});

test('with the app open, the app plays the picked sound and follows silent and vibrate mode', () => {
  const play = sounds.slice(sounds.indexOf('static void play('), sounds.indexOf('static void stop('));
  assert.match(play, /if \(mode == AudioManager\.RINGER_MODE_SILENT\) return;/);
  assert.match(play, /if \(mode != AudioManager\.RINGER_MODE_NORMAL\) return;/, 'vibrate mode: buzz only');
  assert.match(play, /r\.setLooping\(true\)/);
  assert.match(play, /60_000L/, 'never rings on forever');
  assert.match(plugin, /public void playSound\(PluginCall call\)/);
  assert.match(plugin, /public void stopSound\(PluginCall call\)/);
  assert.match(helper, /static void cancelCall\(Context ctx, String callId, boolean missed\) \{\s*SoundSettings\.stop\(ctx\);/);
});

test('web: native sound first, the made-on-the-spot tones only on the website or an older app', async () => {
  const src = ['let _nativeSoundOk = null;', pick(app, 'nativeSoundPlugin'), pick(app, 'playNativeSound'), pick(app, 'stopNativeSound')].join('\n');
  const calls = [];
  let plug = null;
  const ctx = { nativePushPlugin: () => plug };
  vm.runInNewContext(src + '\nthis.play = playNativeSound; this.stop = stopNativeSound;', ctx);
  assert.equal(await ctx.play('call'), false, 'website: no app');
  plug = { playSound: (o) => { calls.push(['play', o.kind]); return Promise.resolve(); }, stopSound: () => { calls.push(['stop']); return Promise.resolve(); } };
  assert.equal(await ctx.play('call'), true);
  ctx.stop();
  assert.deepEqual(calls, [['play', 'call'], ['stop']]);
  // An older app build: the method is missing, so it falls back from then on without asking again.
  const ctx2 = { nativePushPlugin: () => ({ playSound: () => Promise.reject(new Error('not implemented')), stopSound: () => Promise.resolve() }) };
  vm.runInNewContext(src + '\nthis.play = playNativeSound;', ctx2);
  assert.equal(await ctx2.play('message'), false);
  assert.equal(await ctx2.play('message'), false);
});

test('Settings → Notifications opens the in-app page in the app, and the phone settings only as a fallback', () => {
  const sheet = pick(fb, 'openNotificationSoundsSheet');
  assert.match(sheet, /section\('message', 'Messages', 'Notification tone'\)/);
  assert.match(sheet, /section\('call', 'Calls', 'Ringtone'\)/);
  assert.match(sheet, /plugin\.pickSound\(\{ kind \}\)/);
  assert.match(sheet, /if \(picking\) return;/, 'one sound list at a time');
  assert.match(sheet, /plugin\.setVibrate\(\{ kind, on \}\)/);
  assert.match(sheet, /More notification settings/);
  assert.match(sheet, /try \{ settings = await plugin\.getSoundSettings\(\); \} catch \(_\) \{ return false; \}/, 'older app: falls back');
  assert.match(sheet, /t\.textContent = k\.title/, 'names set as text, never as HTML');
  const row = pick(app, 'handleNotifRowClick');
  assert.match(row, /openNotificationSoundsSheet\(\)\.then\(\(opened\) => \{\s*if \(!opened && !openAppNotificationSettings\(\)\)/);
});

test('versions: website 205.0, Android 1.2.1 (20)', () => {
  assert.match(read('sw.js'), /const SW_VERSION = "v205\.0";/);
  assert.doesNotMatch(read('index.html'), /\?v=193\.0/);
  const gradle = read('android/app/build.gradle');
  assert.match(gradle, /versionCode 20\b/);
  assert.match(gradle, /versionName "1\.2\.1"/);
});

// ---- The tab bar and the keyboard ----

function keyboardHarness({ coarse = true } = {}) {
  const start = app.indexOf('(function initMobileKeyboardHandler() {');
  const end = app.indexOf('\n})();', start) + 6;
  const code = app.slice(start, end);
  let now = 1000;
  const timers = [];
  const listeners = {};
  const vvListeners = {};
  const classes = new Set();
  const body = { classList: { contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
  const input = { tagName: 'INPUT', getAttribute: () => 'search', readOnly: false, disabled: false, isContentEditable: false, closest() { return this; } };
  const document = {
    body, activeElement: body,
    getElementById: () => null, querySelector: () => null,
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
  };
  const visualViewport = { height: 800, addEventListener: (t, f) => { (vvListeners[t] = vvListeners[t] || []).push(f); } };
  const window = {
    innerWidth: 400, innerHeight: 800, visualViewport,
    matchMedia: () => ({ matches: coarse }),
    addEventListener: () => {},
  };
  const ctx = {
    window, document, appState: { currentScreen: 'messages' },
    Date: { now: () => now },
    setTimeout: (f, ms) => { timers.push({ at: now + ms, f }); return timers.length; },
    clearTimeout: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  vm.runInNewContext(code, ctx);
  const fire = (t, e) => (listeners[t] || []).forEach((f) => f(e));
  const run = (ms) => {
    now += ms;
    for (const t of timers.splice(0)) { if (t.at <= now) t.f(); else timers.push(t); }
  };
  const resize = (h) => { visualViewport.height = h; window.innerHeight = h; (vvListeners.resize || []).forEach((f) => f()); };
  return {
    hidden: () => classes.has('keyboard-open'),
    tapInput: () => { fire('pointerdown', { pointerType: 'touch', target: input }); document.activeElement = input; fire('focusin', { target: input }); },
    tapAgain: () => fire('pointerdown', { pointerType: 'touch', target: input }),
    blur: () => { document.activeElement = body; fire('focusout', { target: input }); },
    resize, run,
  };
}

test('tab bar: hides as soon as a text box is tapped, before the keyboard rises, and stays hidden', () => {
  const k = keyboardHarness();
  assert.equal(k.hidden(), false);
  k.tapInput();
  assert.equal(k.hidden(), true, 'hidden at the tap, so it never rides up with the keyboard');
  k.resize(480); // the keyboard is up and the page shrank with it (app and website)
  k.run(1000);
  assert.equal(k.hidden(), true);
});

test('tab bar: comes back when the keyboard closes, even if the search box keeps the cursor', () => {
  const k = keyboardHarness();
  k.tapInput(); k.resize(480); k.run(1000);
  k.resize(800); // back button or the keyboard's close arrow
  assert.equal(k.hidden(), false);
  k.tapAgain(); // tap the same box: the keyboard comes back
  assert.equal(k.hidden(), true);
  k.resize(480); k.run(1000);
  assert.equal(k.hidden(), true);
});

test('tab bar: after leaving the box it waits for the keyboard to go down, then comes back', () => {
  const k = keyboardHarness();
  k.tapInput(); k.resize(480); k.run(1000);
  k.blur(); k.run(100);
  assert.equal(k.hidden(), true, 'not shown while the keyboard is still sliding away');
  k.resize(800);
  assert.equal(k.hidden(), false);
});

test('tab bar: no on-screen keyboard (a hardware keyboard) brings it back, and a computer never hides it', () => {
  const k = keyboardHarness();
  k.tapInput();
  assert.equal(k.hidden(), true);
  k.run(1000); // the screen never got shorter
  assert.equal(k.hidden(), false);
  const pc = keyboardHarness({ coarse: false });
  pc.tapInput();
  assert.equal(pc.hidden(), false);
});

test('tab bar: the address bar coming and going does not count as a keyboard', () => {
  const k = keyboardHarness();
  k.resize(744); // Chrome's address bar
  assert.equal(k.hidden(), false);
  k.resize(800);
  assert.equal(k.hidden(), false);
});
