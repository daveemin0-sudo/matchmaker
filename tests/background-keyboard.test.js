/* A picture theme's background stays still while the keyboard opens and closes. The page gets
   shorter with the keyboard, so the picture lives on a layer as tall as the screen with the
   keyboard closed (--stable-h), not on the page itself. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const bold = read('css/theme-bold.css');
const app = read('script.js');

test('the app and the chat draw the picture on a layer with a steady height', () => {
  assert.match(bold, /html\[data-scene\] \.app-shell::before,\nhtml\[data-scene\] #chatScreen::before \{[\s\S]*?height: var\(--stable-h, 100lvh\);/);
  assert.doesNotMatch(bold, /background-attachment: fixed !important;/, 'no picture sized to the shrinking page');
  assert.match(bold, /html\[data-scene\] \.app-shell \{[\s\S]*?background-image: none !important;[\s\S]*?isolation: isolate;/);
  assert.match(bold, /html\[data-scene\] #chatScreen \{ background-image: none !important; isolation: isolate; \}/);
});

function harness() {
  const start = app.indexOf('(function initStableBackgroundHeight() {');
  const end = app.indexOf('\n})();', start) + 6;
  const props = {};
  const listeners = {};
  const win = { innerWidth: 390, innerHeight: 800, addEventListener: (t, f) => { listeners[t] = f; } };
  const doc = { documentElement: { clientHeight: 0, style: { setProperty: (k, v) => { props[k] = v; } } } };
  new Function('window', 'document', 'setTimeout', app.slice(start, end))(win, doc, (f) => f());
  return { win, props, resize: () => listeners.resize() };
}

test('--stable-h keeps the keyboard-closed height while the keyboard is open', () => {
  const h = harness();
  assert.equal(h.props['--stable-h'], '800px');
  h.win.innerHeight = 480; h.resize();            // keyboard opens
  assert.equal(h.props['--stable-h'], '800px');
  h.win.innerHeight = 800; h.resize();            // keyboard closes
  assert.equal(h.props['--stable-h'], '800px');
});

test('turning the phone (a new width) measures again', () => {
  const h = harness();
  h.win.innerWidth = 800; h.win.innerHeight = 390; h.resize();
  assert.equal(h.props['--stable-h'], '390px');
});
