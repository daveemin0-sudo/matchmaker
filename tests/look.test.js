/* Release 200: clean photos, no patterns. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('no screen, style or server answer carries the old cloth pattern', () => {
  for (const f of ['index.html', 'padi.html', 'script.js', 'firebase-config.js', 'gist-view.js', 'linkup-view.js', 'padi-view.js', 'sw.js', 'css/look.css', 'webhook-server/index.js', 'webhook-server/gist.js', 'webhook-server/padi.js']) assert.doesNotMatch(read(f), /\bCloth\.|\bcloth:|class="[^"]*(?:cloth|weave)|cloth\.(?:js|css)/, f);
  assert.ok(!fs.existsSync(path.join(__dirname, '../cloth.js')));
});

test('the photos of a match meet once, and stand still for people who ask for less motion', () => {
  const css = read('css/look.css'), at = css.indexOf('animation: hookLeft');
  assert.ok(at > 0); assert.match(css.slice(css.lastIndexOf('@media', at), at), /prefers-reduced-motion: no-preference/);
});

test('a voice call without a photo stays plain black instead of showing a broken picture', () => {
  assert.match(read('css/look.css'), /\.call-backdrop img:not\(\[src\]\) \{ display: none; \}/);
  assert.match(read('script.js'), /else img\.removeAttribute\('src'\)/);
});
