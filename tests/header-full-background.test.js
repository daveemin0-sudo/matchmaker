/* The top bar on Discover, Matches, Messages and Profile has no strip of its own: the page's
   background (glow, colour, pattern or scene) runs up behind it to the top of the screen. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const shell = read('css/shell.css');
const bold = read('css/theme-bold.css');
const app = read('script.js');

function rule(css, selector) {
  const i = css.indexOf(`\n${selector} {`);
  assert.ok(i >= 0, `${selector} rule exists`);
  return css.slice(i, css.indexOf('}', i));
}

test('top bar is see-through, with safe-area spacing kept', () => {
  const r = rule(shell, '.app-header');
  assert.match(r, /background: transparent;/);
  assert.doesNotMatch(r, /background: var\(--bg\)/);
  assert.match(r, /padding: var\(--safe-top\)/, 'status bar space stays');
  assert.match(r, /min-height: calc\(var\(--bar-h\) \+ var\(--safe-top\)\)/);
});

test('a faint line shows under the bar only once the page is scrolled', () => {
  assert.match(rule(shell, '.app-header'), /border-bottom: 1px solid transparent;/);
  assert.match(shell, /\.app-header\.is-scrolled \{ border-bottom-color: var\(--border\); \}/);
  assert.doesNotMatch(bold, /\.app-header \{ border-bottom: 0; \}/, 'the theme no longer removes the line');
});

test('scene themes: the picture shows behind the bar and the title stays readable', () => {
  assert.match(bold, /html\[data-scene\] :is\(\.screen, \.app-header,/);
  assert.match(bold, /html\[data-scene\] \.app-header \.main-header-logo \{ text-shadow: 0 1px 8px var\(--scene-dim\); \}/);
});

test('scroll line follows the open page, and resets on tab change', () => {
  assert.match(app, /function syncHeaderScrollLine\(\)/);
  assert.match(app, /setHeaderBtnVisible\(settingsBtn, screenId === 'profile'\);\n  syncHeaderScrollLine\(\);/);
  assert.match(app, /container\.addEventListener\('scroll', \(e\) => \{[\s\S]*?\}, \{ capture: true, passive: true \}\);/);
  assert.match(app, /el\.scrollHeight <= el\.clientHeight \+ 1\) return;/, 'sideways strips are ignored');
});
