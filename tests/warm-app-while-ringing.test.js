/* A closed app used to start only after Answer, so answering waited for the app to open and its
   camera to start. The call screen now starts the app behind itself while it rings. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'android/app/src/main/java/com/hookmebysam/app/');
const call = fs.readFileSync(dir + 'IncomingCallActivity.java', 'utf8');
const main = fs.readFileSync(dir + 'MainActivity.java', 'utf8');

test('the ringing screen starts a closed app behind itself, never for a test call or an open app', () => {
  assert.match(call, /if \(getIntent\(\)\.getBooleanExtra\(EXTRA_AUTO_ANSWER, false\)\) answer\(\);\s*else warmAppBehind\(\);/);
  assert.match(call, /if \("1"\.equals\(data\.get\("test"\)\) \|\| MainActivity\.isRunning\(\)\) return;/);
  assert.match(call, /warm\.putExtra\(NotificationHelper\.EXTRA_ACTION, MainActivity\.ACTION_WARM\);/);
});

test('the app, once started, puts the ringing screen back in front and tells the web app nothing', () => {
  assert.match(main, /if \(ACTION_WARM\.equals\(action\)\) \{\s*intent\.removeExtra\(NotificationHelper\.EXTRA_ACTION\);/);
  assert.match(main, /if \(!IncomingCallActivity\.bringBackToFront\(this\)\) moveTaskToBack\(true\);/);
  assert.match(call, /back\.addFlags\(Intent\.FLAG_ACTIVITY_REORDER_TO_FRONT \| Intent\.FLAG_ACTIVITY_NO_ANIMATION\);/);
  // Coming back to the front is not a new call: the screen keeps the caller it shows.
  assert.match(call, /if \(intent\.getBooleanExtra\(EXTRA_BACK_TO_FRONT, false\)\) \{ overridePendingTransition\(0, 0\); return; \}\s*setIntent\(intent\);/);
});

test('a call that stops ringing takes the started app back to the background with it', () => {
  assert.match(call, /if \(warmedApp && !answered\) moveTaskToBack\(true\);\s*finish\(\);/);
  assert.match(call, /handler\.postDelayed\(this::close, NotificationHelper\.RING_TIMEOUT_MS\);/);
  assert.match(call, /a\.runOnUiThread\(a::close\);/);
  assert.match(call, /answered = true;/);
  // Only an answered call may show over the lock screen once the app is out of sight.
  assert.match(main, /if \(!callActive && Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.O_MR1\) setShowWhenLocked\(false\);/);
});

test('the hidden app does not ring a second time', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  assert.match(app, /if \(nativeApp && document\.visibilityState === 'hidden'\) return;\s*playRingtone\(\);/);
});
