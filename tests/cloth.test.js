/* Release 195: everyone's cloth, and the two that become one. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load() {
  const window = {};
  const ctx = vm.createContext({ window, encodeURIComponent, document: { createElement: () => ({ style: {} }) } });
  vm.runInContext(read('cloth.js'), ctx);
  return window.Cloth;
}
const box = () => ({ style: {}, kids: [], replaceChildren(...k) { this.kids = k; } });
const drawn = (el) => el.kids.map(k => k.className + k.style.backgroundImage).join('|');

test('everyone has a cloth: the same one on every phone, their choice when they made one', () => {
  const C = load();
  assert.equal(C.of({ id: 'ada' }), C.of({ id: 'ada', cloth: '' }));
  assert.ok(C.valid(C.of({ id: 'ada' }))); assert.ok(C.valid(C.of({}))); assert.ok(C.valid(C.of(null)));
  assert.equal(C.of({ id: 'ada', cloth: '3-2' }), '3-2');
  for (const bad of ['9-0', '0-9', '<b>', '1-1"', 5]) assert.equal(C.of({ id: 'ada', cloth: bad }), C.of({ id: 'ada' }), String(bad));
  const seen = new Set(); for (let i = 0; i < 600; i++) seen.add(C.of({ id: 'user' + i }));
  assert.ok(seen.size >= 46, `ids spread over the cloths (${seen.size})`);
});

test('a match sees one cloth: both phones weave the same one', () => {
  const C = load(); const a = { id: 'ada', cloth: '0-0' }, b = { id: 'bola', cloth: '2-3' }, x = box(), y = box();
  C.weave(x, a, b); C.weave(y, b, a);
  assert.equal(drawn(x), drawn(y));
  assert.equal(x.kids.length, 2);
  C.weave(y, a, { id: 'bola', cloth: '2-4' });
  assert.notEqual(drawn(x), drawn(y));
});

test('the server only publishes a real cloth code, and the app offers exactly those', () => {
  const C = load(), server = read('webhook-server/index.js');
  const re = new RegExp(server.match(/const CLOTH_CODE = \/(.*)\/;/)[1]);
  for (let c = 0; c < 10; c++) for (let p = 0; p < 10; p++) assert.equal(re.test(`${c}-${p}`), C.valid(`${c}-${p}`), `${c}-${p}`);
  assert.match(server, /out\.cloth = CLOTH_CODE\.test/);
  assert.match(read('firebase-config.js'), /PROFILE_ANSWER_KEYS = \[[^\]]*'cloth'\]/);
  assert.match(read('sw.js'), /"\/cloth\.js"/); assert.match(read('sw.js'), /"\/css\/cloth\.css"/);
});

test('the weaving stands still for people who ask for less motion', () => {
  const css = read('css/cloth.css');
  const at = css.indexOf('@media (prefers-reduced-motion: no-preference)');
  assert.ok(css.indexOf('animation: weaveAcross') > at && css.indexOf('animation: weaveDown') > at);
});
