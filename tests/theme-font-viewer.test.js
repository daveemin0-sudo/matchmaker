/* Theme follows the phone (Automatic/Light/Dark), optional phone font, compact media-viewer reactions. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
const between = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));

function themeCtx(store, prefersLight) {
  const ctx = {
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    window: { matchMedia: q => ({ matches: q.includes('light') ? prefersLight : !prefersLight }) }
  };
  vm.createContext(ctx);
  vm.runInContext(between("const THEME_PREF_KEY", "function applyThemePreference"), ctx);
  return ctx;
}

test('Automatic is the default and follows the phone', () => {
  assert.equal(themeCtx({}, true).resolveTheme(), 'light');
  assert.equal(themeCtx({}, false).resolveTheme(), 'dark');
  assert.equal(themeCtx({ hmbs_theme_pref: 'dark' }, true).resolveTheme(), 'dark', 'a fixed choice wins');
  assert.equal(themeCtx({ hmbs_theme_pref: 'light' }, false).resolveTheme(), 'light');
  assert.equal(themeCtx({ hmbs_theme_pref: 'nonsense' }, true).getThemePreference(), 'system');
});

test('the app re-checks the phone theme when it changes or comes back on screen', () => {
  const w = between('(function watchSystemTheme', '// ---------- Font');
  assert.match(w, /addEventListener\('change'/);
  assert.match(w, /visibilitychange/);
  assert.match(w, /getThemePreference\(\) === 'system'/);
});

test('first paint already uses the right theme and font (no flash)', () => {
  assert.match(html, /localStorage\.getItem\('hmbs_theme_pref'\) \|\| 'system'/);
  assert.match(html, /prefers-color-scheme: light/);
  assert.match(html, /hmbs_font_pref'\) === 'system'\) document\.documentElement\.setAttribute\('data-font', 'system'\)/);
});

test('settings offer Automatic / Light / Dark and App font / Phone font', () => {
  for (const p of ['system', 'light', 'dark']) assert.match(html, new RegExp(`setThemePreference\\('${p}'\\)`));
  assert.match(html, />Automatic</);
  assert.match(html, /setFontPreference\('app'\)/);
  assert.match(html, /setFontPreference\('system'\)/);
  assert.doesNotMatch(html, /toggleDarkModeCheck/);
  assert.match(css, /html\[data-font="system"\] \{[^}]*--font-ui: system-ui/);
  assert.match(css, /html\[data-font="system"\] \{[^}]*--font-heading: var\(--font-ui\)/);
});

test('media viewer: one reply pill with two quick reactions and a smiley for every emoji', () => {
  const bar = html.slice(html.indexOf('id="lightboxBottomBar"'), html.indexOf('VOICE CALL OVERLAY'));
  const quick = bar.match(/quickReactLightbox\('[^']+'\)/g) || [];
  assert.equal(quick.length, 2, 'only two quick reactions are shown');
  assert.match(bar, /quickReactLightbox\('❤️'\)/);
  assert.match(bar, /openEmojiSheet\(quickReactLightbox\)/);
  assert.match(bar, /#i-smile/);
  assert.match(bar, /class="lightbox-reply-pill"/);
  assert.match(bar, /id="lightboxSendBtn"/);
  assert.match(css, /\.lightbox-reply-pill\.is-typing \.lightbox-quick-emojis \{ display: none; \}/);
  assert.match(app, /function sendLightboxReply\(\)/);
});
