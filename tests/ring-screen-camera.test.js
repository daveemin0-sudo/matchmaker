/* Incoming call screen: the caller's photo (or initial) in the circle, your own camera before
   you answer a video call, the last screen at once when coming back to the app, and Hook Me's
   own ringtone and message sound. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const server = read('webhook-server/index.js');
const javaDir = 'android/app/src/main/java/com/hookmebysam/app/';
const pick = (src, name) => src.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n}`))[0];
const javaMethod = (src, name) => src.match(new RegExp(`void ${name}\\(\\) \\{[\\s\\S]*?\\n    }`))[0];

test('caller photo: skips photos that are not web links (an edited photo is saved as data) and uses the next one', () => {
  const ctx = {};
  vm.runInNewContext(pick(server, 'firstWebPhoto') + '\n' + pick(server, 'callerPhotoUrl') + '\nthis.f = callerPhotoUrl;', ctx);
  const f = ctx.f;
  assert.equal(f({ image: 'data:image/jpeg;base64,AAAA', photos: ['https://example.com/a.jpg'] }), 'https://example.com/a.jpg');
  assert.equal(f({ image: '', avatar: null, photos: [{ url: 'https://example.com/b.jpg' }] }), 'https://example.com/b.jpg');
  assert.equal(f({ image: 'data:x', photoURL: 'https://lh3.googleusercontent.com/p' }), 'https://lh3.googleusercontent.com/p');
  assert.equal(f({ image: 'https://res.cloudinary.com/demo/image/upload/v123/p.jpg' }),
    'https://res.cloudinary.com/demo/image/upload/c_fill,g_face,w_320,h_320,q_auto,f_jpg/v123/p.jpg');
  assert.equal(f({ image: 'data:x' }), '');
  assert.equal(f(null), '');
  // Nothing in the user's own record: their public profile, then their sign-in photo.
  const forFn = pick(server, 'callerPhotoFor');
  assert.match(forFn, /collection\('public_profiles'\)\.doc\(uid\)/);
  assert.match(forFn, /admin\.auth\(\)\.getUser\(uid\)\)\.photoURL/);
});

test('phone call screen: the caller\'s initial instead of the logo, and one more try for the photo', () => {
  const act = read(javaDir + 'IncomingCallActivity.java');
  const layout = read('android/app/src/main/res/layout/activity_incoming_call.xml');
  assert.match(layout, /android:id="@\+id\/call_initial"/);
  assert.match(act, /showInitial\(isTest \? null : data\.get\("callerName"\)\)/);
  assert.match(act, /if \(attempt == 0\) handler\.postDelayed\(\(\) -> \{ if \(!isFinishing\(\)\) loadCallerPhoto\(url, 1\); \}, 1500\)/);
  assert.match(act, /decodeSmall\(bytes, 720\)/, 'a huge photo is shrunk, not loaded whole');
});

test('phone call screen: your own camera behind a video call, off before the call takes it', () => {
  const act = read(javaDir + 'IncomingCallActivity.java');
  const prev = read(javaDir + 'CallSelfPreview.java');
  const layout = read('android/app/src/main/res/layout/activity_incoming_call.xml');
  assert.match(layout, /<TextureView\s+android:id="@\+id\/call_self_preview"/);
  // Video calls only, never the test call.
  assert.match(act, /if \(isVideo && !isTest && selfPreview == null\)/);
  // Answer waits for the camera to be released; Decline and the timeout turn it off.
  assert.match(act, /selfPreview\.stop\(this::openAppForCall\)/);
  assert.match(javaMethod(act, 'decline'), /selfPreview\.stop\(null\)/);
  assert.match(javaMethod(act, 'close'), /selfPreview\.stop\(null\)/);
  assert.match(act, /protected void onStop\(\)[\s\S]*selfPreview\.stop\(null\)/);
  assert.match(act, /selfPreview\.release\(\)/);
  // Never asks for the camera, never takes it from another app or a call in progress.
  assert.match(prev, /checkSelfPermission\(Manifest\.permission\.CAMERA\) != PackageManager\.PERMISSION_GRANTED\) return false/);
  assert.match(prev, /mode == AudioManager\.MODE_NORMAL \|\| mode == AudioManager\.MODE_RINGTONE/);
  assert.match(prev, /registerAvailabilityCallback\(availability, bg\)/);
  assert.match(prev, /main\.postDelayed\(finish, 600\)/, 'Answer never waits long for the camera');
  assert.doesNotMatch(prev, /RECORD_AUDIO|MediaRecorder|AudioRecord/, 'the preview never touches the microphone');
});

test('app ringing screen: your own camera on a video call, carried into the call on Answer', () => {
  const start = pick(app, 'startRingPreview');
  assert.match(start, /pending\.type === 'video' \|\| pending\.callType === 'video'/);
  assert.match(start, /await camAllowedBefore\(\)/, 'only when the camera was allowed before: it never asks while it rings');
  assert.match(start, /getUserMedia\(\{ video, audio: false \}\)/, 'camera only: the busy-call microphone check is untouched');
  assert.match(app, /if \(isVideo\) startRingPreview\(pendingIncomingCall\);/);
  assert.match(pick(app, 'dismissIncomingCall'), /stopRingPreview\(pending\);/);
  assert.match(pick(app, 'declineIncomingCall'), /stopRingPreview\(incoming\);/);
  // Answer starts the call's camera and microphone, which takes the ringing camera if it is on.
  const media = pick(app, 'startCallMedia');
  assert.match(media, /let heldVideoTrack = stopRingPreview\(null, type === 'video'\);/);
  assert.match(media, /new MediaStream\(\[heldVideoTrack, \.\.\.a\.getAudioTracks\(\)\]\)/);
  assert.match(read('css/theme-bold.css'), /\.incoming-call-self \{[^}]*transform: scaleX\(-1\)/);
});

test('stopRingPreview stops the camera, or hands its live track to the call', () => {
  const stops = [];
  const track = { readyState: 'live', stop() { stops.push('v'); } };
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  const ctx = { document: { getElementById: () => null } };
  vm.runInNewContext('let _ringPreview = null;\n' + pick(app, 'stopRingPreview') +
    '\nthis.stop = stopRingPreview; this.set = (v) => { _ringPreview = v; }; this.get = () => _ringPreview;', ctx);
  const a = {}, b = {};
  ctx.set({ pending: a, stream });
  assert.equal(ctx.stop(b), null, 'another call never stops this preview');
  assert.equal(ctx.stop(a, true), track, 'Answer hands the live camera to the call');
  assert.equal(ctx.get(), null);
  assert.deepEqual(stops, []);
  ctx.set({ pending: b, stream });
  assert.equal(ctx.stop(null), null);
  assert.deepEqual(stops, ['v'], 'Decline turns the camera off');
  assert.equal(ctx.stop(null), null);
});

test('coming back to the app: the last screen shows at once, then the real one', () => {
  const main = read(javaDir + 'MainActivity.java');
  assert.match(main, /android\.view\.PixelCopy\.request\(w, area, bmp/);
  assert.match(main, /public void onPause\(\) \{\s*visible = false;\s*keepLastFrame\(\);/);
  assert.match(main, /if \(stoppedSinceFrame\) showResumeCover\(\);/);
  assert.match(main, /wv\.postVisualStateCallback\(/);
  assert.match(main, /COVER_MAX_MS = 1_500L/);
  assert.match(main, /if \(callActive \|\| connectingView != null \|\| warming\) return;/, 'never over a call');
  assert.match(main, /lastFrameUiMode != getResources\(\)\.getConfiguration\(\)\.uiMode/, 'not after a light/dark switch');
  assert.match(main, /dispatchTouchEvent[\s\S]*removeResumeCover\(false\)/, 'a tap always reaches the real screen');
  // One sync on return, after the screen is back (both "visible" and "focus" fire).
  assert.match(pick(app, 'refreshAfterResume'), /Date\.now\(\) - _resumeRefreshAt < 2000/);
  assert.match(app, /window\.addEventListener\('focus', refreshAfterResume\);/);
});

test('Hook Me ringtone and message sound: our own files, small, and quiet on silent', () => {
  for (const f of ['sounds/hook-ring.mp3', 'sounds/hook-message.mp3', 'android/app/src/main/res/raw/hook_ring.ogg', 'android/app/src/main/res/raw/hook_message.ogg']) {
    const size = fs.statSync(path.join(__dirname, '..', f)).size;
    assert.ok(size > 1000 && size < 100 * 1024, `${f} is ${size} bytes`);
  }
  assert.match(read('sounds/README.md'), /made for Hook Me by Sam from scratch/);
  assert.match(read('tools/make-sounds.py'), /Only the Python standard library is used/);
  const helper = read(javaDir + 'NotificationHelper.java');
  assert.match(helper, /calls\.setSound\(ringSound\(ctx\)/);
  assert.match(helper, /messages\.setSound\(messageSound\(ctx\)/);
  assert.match(helper, /R\.raw\.hook_ring/);
  assert.match(read(javaDir + 'HookPushPlugin.java'), /public void getRingerMode\(PluginCall call\)/);
  const ring = pick(app, 'playRingtone');
  assert.match(ring, /if \(mode === 'silent'\) return;/);
  assert.match(ring, /if \(mode !== 'vibrate'\) startRingSound\(token\);/);
  assert.match(ring, /ringtoneAudioContext = new AudioCtx\(\)/, 'the busy-call check still has its audio engine');
  assert.match(pick(app, 'playNotificationSound'), /if \(mode === 'silent' \|\| mode === 'vibrate'\) return;/);
  assert.match(pick(app, 'stopRingtone'), /ringtoneEl\.pause\(\)/);
  assert.match(read('sw.js'), /if \(url\.pathname\.startsWith\("\/sounds\/"\)\) return;/);
});
