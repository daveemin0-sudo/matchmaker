/* Chat wallpaper: a faint doodle pattern for each theme, optional colours, chosen in Settings. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'chat.css'), 'utf8');

test('a doodle pattern for dark and for light, encoded so the colour survives (# as %23)', () => {
  const dark = css.match(/:root \{\n  --chat-doodles: (url\("data:image\/svg\+xml,[^"]+"\));/);
  const light = css.match(/html\[data-theme="light"\] \{ --chat-doodles: (url\("data:image\/svg\+xml,[^"]+"\));/);
  assert.ok(dark && light);
  for (const u of [dark[1], light[1]]) {
    assert.doesNotMatch(u.slice(5, -2), /#/, 'a raw # would cut the image off');
    assert.match(u, /stroke-opacity='0\.\d+'/, 'kept faint');
    assert.ok(u.length < 5000, 'a few KB, no download');
  }
  assert.match(css, /\.chat-messages-area \{\n  background-color: var\(--chat-wp-bg\);\n  background-image: var\(--chat-doodles\);/);
  assert.match(css, /html\[data-wallpaper="plain"\] \.chat-messages-area \{ background-image: none; \}/);
});

test('Settings offers Doodles, Plain and four colours', () => {
  for (const k of ['doodle', 'plain', 'blush', 'ocean', 'sage', 'lavender']) {
    assert.match(html, new RegExp(`data-wp="${k}"[^>]*onclick="setChatWallpaper\\('${k}'\\)"`));
  }
  assert.match(app, /var CHAT_WALLPAPERS = \['doodle', 'plain', 'blush', 'ocean', 'sage', 'lavender'\];/);
});

test('removing a chat photo brings the pattern back properly (no leftover cover/no-repeat)', () => {
  const fn = app.match(/function applyChatCustomBackground\([\s\S]*?\n}/)[0];
  assert.match(fn, /container\.style\.backgroundSize = '';/);
  assert.match(fn, /container\.style\.backgroundRepeat = '';/);
});
