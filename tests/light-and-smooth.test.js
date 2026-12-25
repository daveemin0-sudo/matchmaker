/* Release 190: chat redraws keep the messages already on screen, the deployed code is shrunk
   safely, and two layout faults stay fixed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const app = read('script.js');

/* Just enough of a page for patchChatRows: each row's source is its own element. */
function page() {
  const make = (src) => ({ src, parentNode: null, broken: false, querySelector() { return this.broken ? {} : null; }, get nextSibling() { const k = this.parentNode.childNodes; return k[k.indexOf(this) + 1] || null; },
    remove() { const k = this.parentNode.childNodes; k.splice(k.indexOf(this), 1); this.parentNode = null; } });
  const container = { childNodes: [], get firstChild() { return this.childNodes[0] || null; },
    insertBefore(el, at) { if (el.parentNode) el.remove(); const i = at ? this.childNodes.indexOf(at) : this.childNodes.length; this.childNodes.splice(i, 0, el); el.parentNode = this; } };
  let typing = null, made = 0;
  const document = {
    createElement: () => ({ content: { children: [] }, set innerHTML(v) { made += 1; this.content.children = [make(v)]; } }),
    getElementById: () => typing,
  };
  const start = app.indexOf('function patchChatRows(');
  const code = app.slice(start, app.indexOf('\nfunction renderChatThread()', start));
  const ctx = vm.createContext({ document, Map, Set, Array });
  vm.runInContext(code + '\nthis.patch = patchChatRows;', ctx);
  return { container, patch: ctx.patch, rows: () => container.childNodes.map((n) => n.src), made: () => made,
    showTyping() { typing = make('typing'); container.insertBefore(typing, null); } };
}

test('a new message adds one row; the others are the same elements as before', () => {
  const p = page();
  p.patch(p.container, ['a', 'b'], false);
  const [a, b] = p.container.childNodes;
  p.patch(p.container, ['a', 'b', 'c'], true);
  assert.deepEqual(p.rows(), ['a', 'b', 'c']);
  assert.equal(p.container.childNodes[0], a);
  assert.equal(p.container.childNodes[1], b);
  assert.equal(p.made(), 3, 'only the new row was built');
});

test('changed, removed, moved and repeated rows end up exactly as asked', () => {
  const p = page();
  p.patch(p.container, ['a', 'x', 'x', 'b', 'c'], false);
  for (const want of [['a', 'x', 'x', 'b2', 'c'], ['c', 'x', 'a'], ['x', 'x', 'x'], ['old', 'x', 'x', 'x'], []]) {
    p.patch(p.container, want, true);
    assert.deepEqual(p.rows(), want);
  }
});

test('the typing dots stay under the newest message, and leave when another chat opens', () => {
  const p = page();
  p.patch(p.container, ['a'], false);
  p.showTyping();
  p.patch(p.container, ['a', 'b'], true);
  assert.deepEqual(p.rows(), ['a', 'b', 'typing']);
  p.patch(p.container, ['a', 'z'], false);
  assert.deepEqual(p.rows(), ['a', 'z']);
});

test('a row whose photo failed to load is built again, so the photo gets another try', () => {
  const p = page();
  p.patch(p.container, ['a', 'photo'], false);
  const [a, photo] = p.container.childNodes;
  photo.broken = true;
  p.patch(p.container, ['a', 'photo'], true);
  assert.equal(p.container.childNodes[0], a);
  assert.notEqual(p.container.childNodes[1], photo);
  assert.match(app, /ontouchcancel="handleMsgTouchEnd\(event/);
});

test('opening another chat never reuses a row from the last one', () => {
  const p = page();
  p.patch(p.container, ['a'], false);
  const old = p.container.childNodes[0];
  p.patch(p.container, ['a'], false);
  assert.notEqual(p.container.childNodes[0], old);
});

test('the shrunk site keeps every name the page uses, and a broken file is left alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hookme-min-'));
  try {
    const good = 'function openThing(name) {\n  const longLocalName = name + 1;\n  return longLocalName;\n}\nconst APP_NAME = "x";\n';
    const bad = 'function broken( {\n';
    fs.writeFileSync(path.join(dir, 'script.js'), good);
    fs.writeFileSync(path.join(dir, 'stickers.js'), bad);
    execFileSync(process.execPath, [path.join(ROOT, 'deploy/minify-site.js'), dir], { stdio: 'pipe' });
    const out = fs.readFileSync(path.join(dir, 'script.js'), 'utf8');
    assert.ok(out.length < good.length);
    const ctx = vm.createContext({});
    vm.runInContext(out, ctx);
    assert.equal(ctx.openThing(1), 2, 'still callable by name from the page');
    assert.equal(fs.readFileSync(path.join(dir, 'stickers.js'), 'utf8'), bad);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the shrinker refuses to touch the real files anywhere but on Vercel, where it is switched on', () => {
  const env = { ...process.env }; delete env.VERCEL;
  assert.equal(spawnSync(process.execPath, [path.join(ROOT, 'deploy/minify-site.js')], { env }).status, 1);
  assert.equal(JSON.parse(read('vercel.json')).buildCommand, 'node deploy/minify-site.js');
});

test('Filters: "Verified profiles only" is one row; Settings: the Upgrade to Gold crown shows on gold', () => {
  const css = read('css/theme-bold.css');
  assert.match(css, /\.ctl\.filter-verified-row\s*\{[^}]*flex-direction:\s*row/);
  assert.match(css, /\.acct-gold > \.i:first-child[^{]*\{[^}]*color:\s*var\(--on-gold\)/);
});
