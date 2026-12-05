/* Light theme fills the whole screen in the Android app: no black strips at the top or bottom. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
const html = read('index.html');
const app = read('script.js');

test('the page draws behind the status and navigation bars', () => {
  assert.match(html, /<meta name="viewport" content="[^"]*viewport-fit=cover/);
  const cfg = JSON.parse(read('capacitor.config.json'));
  assert.equal(cfg.plugins.SystemBars.insetsHandling, 'css');
  assert.equal(cfg.plugins.SystemBars.initialViewportFitValueHint, 'cover');
  assert.equal(cfg.plugins.SystemBars.style, 'DEFAULT', 'icons follow the phone until the app picks');
  // Top bars and bottom bars keep clear of the system bars.
  assert.match(read('css/tokens.css'), /--safe-top: env\(safe-area-inset-top/);
  assert.match(read('css/shell.css'), /var\(--safe-top\)/);
});

test('the bar icons and window colour follow the app theme', () => {
  const fn = app.slice(app.indexOf('function syncSystemBars('), app.indexOf('window.syncSystemBars'));
  assert.match(fn, /setStyle\(\{ style: isLight \? 'LIGHT' : 'DARK' \}\)/);
  assert.match(fn, /setWindowBackground/);
  const setTheme = app.slice(app.indexOf('function setTheme('), app.indexOf('function getThemePreference'));
  assert.match(setTheme, /syncSystemBars\(theme\)/);
  assert.doesNotMatch(app, /Plugins\.StatusBar/, 'the old, uninstalled StatusBar plugin is no longer used');
});

test('native: window colour by day and by night, and a way to set it from the app', () => {
  assert.match(read('android/app/src/main/res/values/styles.xml'), /windowBackground">@color\/window_bg/);
  assert.match(read('android/app/src/main/res/values/colors.xml'), /name="window_bg">#FAF6F3/);
  assert.match(read('android/app/src/main/res/values-night/colors.xml'), /name="window_bg">#0F0F12/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java'), /public void setWindowBackground\(PluginCall call\)/);
});
