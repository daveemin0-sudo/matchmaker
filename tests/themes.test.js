/* Release 207: the picture themes. The theme code of script.js runs here for real, for every theme. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = read('script.js'), bold = read('css/theme-bold.css'), look = read('css/look.css'), html = read('index.html');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };

const ctx = vm.createContext({ escHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), localStorage: { getItem: () => null } });
vm.runInContext(cut('const APP_THEMES = ', 'function applyScene()') + cut('function _themeLook(', 'function openThemesPage()')
  + ';Object.assign(globalThis, { APP_THEMES, THEME_SKINS, THEME_GROUPS, FREE_PREVIEWS });', ctx);
const { APP_THEMES, THEME_SKINS, THEME_GROUPS, themeVars, themeCss } = ctx;

const rgba = (c) => c.startsWith('#') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1) : c.match(/[\d.]+/g).map(Number);
const over = (top, under) => { const [t, u] = [rgba(top), rgba(under)]; return [0, 1, 2].map((i) => t[i] * t[3] + u[i] * (1 - t[3])); };
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('nobody loses the theme they picked: every older name is still there', () => {
  const ids = APP_THEMES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of 'adire ankara arctic aurora bluelagoon bougainvillea candy cherry damask deco deepsea desert detty dunes electric flamingo forest galaxy gingham hills holo lagooncity lagos lavender lemonade lights loveletter mango moonlit morning ocean palm peach pool reef rosegold savanna serengeti serpent shattered snow tartan web zanzibar zebra'.split(' ')) assert.ok(ids.includes(id), id);
  for (const id of ids) assert.match(id, /^[a-z]+$/, 'the start-up script only takes names like this');
});

test('every theme has its three pictures, small enough for a phone on mobile data', () => {
  for (const t of APP_THEMES) {
    const kb = (f) => fs.statSync(path.join(__dirname, '..', 'img', f)).size / 1024;
    assert.equal(t.img, `looks/${t.id}.webp`);
    assert.ok(kb(t.img) < 180, `${t.id}: ${kb(t.img)}`);
    assert.ok(kb(t.img.replace('.webp', '-page.webp')) < 60, t.id);
    assert.ok(kb(t.img.replace('.webp', '-thumb.webp')) < 45, t.id);
    if (t.fx) assert.ok(kb(`looks/fx-${t.fx}.webp`) < 30, t.fx);
    assert.ok(read('img/looks/CREDITS.md').includes(`\`${t.id}\``) || read('img/looks/CREDITS.md').includes(t.name), `${t.id}: where the picture came from is written down`);
  }
});

test('bubbles: every finish keeps the words readable, on any picture', () => {
  for (const t of APP_THEMES) {
    const v = themeVars(t);
    for (const [k, val] of Object.entries(v)) assert.ok(val && !/undefined|NaN/.test(val), `${t.id} ${k}: ${val}`);
    assert.ok(THEME_SKINS[t.skin], `${t.id} skin`);
    for (const stop of v['--bub-out'].match(/#[0-9A-Fa-f]{6}/g)) assert.ok(ratio(rgba(t.on), rgba(stop)) >= 4.4, `${t.id} sent ${stop}`);
    // What they send is see-through: check it over black and over white behind it.
    for (const under of ['#000000', '#FFFFFF']) assert.ok(ratio(rgba(t.text), over(v['--bub-in'], under)) >= 4.5, `${t.id} received over ${under}`);
    assert.ok(ratio(rgba(v['--primary-text']), rgba(t.bg)) >= 4.5, `${t.id} coloured words on its background`);
  }
});

test('the saved colours are complete, so the next launch opens in the theme', () => {
  const used = new Set([...bold.matchAll(/var\((--(?:scene|bub)-[a-z0-9-]+)/g)].map((m) => m[1]));
  for (const t of APP_THEMES) {
    const css = themeCss(t);
    for (const v of used) assert.ok(css.includes(`${v}:`), `${t.id} ${v}`);
    assert.match(css, /--bg:#[0-9A-F]{6} !important/i, 'the start-up script reads this for the phone\'s bars');
  }
  assert.match(html, /\/--bg:\(#\[0-9A-Fa-f\]\{6\}\)\/\.exec\(themeCss\)/);
});

test('moving layers slide only, stop by themselves, and stay still where motion is turned down', () => {
  for (const t of APP_THEMES.filter((x) => x.fx)) {
    const css = themeCss(t), name = css.match(/animation-name:(\w+)/)[1];
    assert.ok(bold.includes(`@keyframes ${name} {`), name);
    assert.match(css, /animation-iteration-count:\d+\}/);
  }
  for (const m of bold.matchAll(/@keyframes fx\w+ \{(.*)\}\n/g)) assert.doesNotMatch(m[1], /top|left|margin|background|height/);
  assert.match(bold, /@media \(prefers-reduced-motion: reduce\) \{ html\[data-scene\] #chatScreen::after \{ animation: none !important; \} \}/);
});

test('themes page: every theme has a row, and tiles are drawn from the same colours as the app', () => {
  assert.equal([...new Set(APP_THEMES.filter((t) => !t.free).map((t) => t.group))].sort().join(), THEME_GROUPS.map((g) => g[0]).sort().join());
  for (const t of APP_THEMES) {
    const tile = ctx._goldPreview(t), v = themeVars(t);
    assert.ok(tile.includes(`--bub-out:${v['--bub-out']}`) && tile.includes(`/img/looks/${t.id}-thumb.webp`) && tile.includes('loading="lazy"'), t.id);
  }
  const page = cut('function openThemesPage()', 'function syncThemesPage()');
  assert.match(page, /if \(canUseTheme\(t\)\) setScene\(t\.id\); else openThemeLook\(t\.id, close\);/, 'a theme you do not have opens at full size, and is never put on');
  assert.doesNotMatch(cut('function openThemeLook(', 'function syncThemesPage()'), /setScene|localStorage/);
  assert.match(src, /document\.getElementById\('themeLook'\) \|\| document\.getElementById\('themesPage'\)/, 'Back closes the big picture first');
});

test('blocks that were always one red follow the colour the person picked', () => {
  assert.doesNotMatch(look.slice(look.indexOf('.gist-top')), /\.(gist-top|gist-rec-btn|pf-theirs) \{[^}]*#D4134F/);
  assert.match(bold, /\.gist-top, \.gist-rec-btn, \.gist-voice\.is-on \.gist-play, \.pf-theirs \{ background: var\(--glow\); color: var\(--on-primary\); \}/);
});
