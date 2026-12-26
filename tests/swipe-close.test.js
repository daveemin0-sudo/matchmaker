/* Release 206: a pop-up closes by swiping it down. swipe-close.js runs here for real on a stand-in
   page; tests/browser/swipe-close.js does it again with real touches in Chrome, on every pop-up. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const code = read('swipe-close.js'), tabs = read('tab-swipe.js'), script = read('script.js');
const counts = tabs.slice(tabs.indexOf('function tabSwipeCounts'), tabs.indexOf('// A strip of photos'));

function phone({ motion = true, id = 'aSheet', has = [], queue = [], caption = '', answer = true } = {}) {
  let clock = 1000, timers = [];
  const heard = {}, asked = [];
  let closed = 0, open = true;
  const el = (name, parent = null) => {
    const on = {};
    return { id: name, on, style: {}, dataset: {}, nodeType: 1, parentElement: parent, scrollTop: 0, overflowY: 'visible', isConnected: true, is: [],
      getClientRects: () => (open ? [1] : []), getBoundingClientRect: () => ({ top: 300, bottom: 800, height: 500 }), matches(sel) { return sel.split(', ').some((s) => s === '#' + this.id || this.is.includes(s)); },
      closest(sel) { for (let e = this; e; e = e.parentElement) if (sel.split(', ').some((s) => e.is.includes(s))) return e; return null; },
      addEventListener: (t, f) => { on[t] = f; }, removeEventListener: (t, f) => { if (on[t] === f) delete on[t]; }, getAttribute: () => null };
  };
  const root = el(id), panel = el('panel', root), list = el('list', panel);
  list.overflowY = 'auto';
  root.querySelector = (sel) => (sel.startsWith(':scope') ? panel : has.some((h) => sel.split(', ').includes(h)) ? {} : null);
  const close = () => { closed++; open = false; };
  const media = id === 'mediaSendPreview';
  const entry = { overlay: root, close };
  const ctx = vm.createContext({ console, Math, Object, Number, Boolean, Date: { now: () => clock }, window: { innerHeight: 800 }, _dialogStack: media ? [] : [entry], motionAllowed: () => motion,
    TAB_SWIPE_FAR: 0.3, TAB_SWIPE_FLICK: 0.4, TAB_SWIPE_FLICK_MIN: 40, _mpxQueue: queue, closeMediaPreview: close, closeEmojiPicker: close, _editTouched: false, _editStart: '', _editNow: () => '',
    setTimeout: (f) => { timers.push(f); return f; }, clearTimeout: (f) => { timers = timers.filter((t) => t !== f); },
    getComputedStyle: (e) => ({ overflowY: e.overflowY, backgroundColor: 'rgba(8, 6, 10, 0.64)' }), confirmDialog: (q) => { asked.push(q); return Promise.resolve(answer); },
    document: { activeElement: null, body: {}, addEventListener: (t, f) => { heard[t] = f; }, getElementById: (n) => (n === 'mpxCaptionInput' ? { value: caption } : null) } });
  vm.runInContext(counts + code, ctx);
  ctx.swipeCloseReady(root);
  const settle = () => { for (let i = 0; i < 3; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
  const swipe = (moves, { on = panel, ms = 16, end = 'touchend', wait = 0, from = [180, 400] } = {}) => {
    let taken = 0;
    root.on.touchstart({ target: on, touches: [{ clientX: from[0], clientY: from[1] }] }); clock += wait;
    for (const [y, x = 0] of moves) { clock += ms; on.on.touchmove?.({ cancelable: true, preventDefault: () => { taken++; }, touches: [{ clientX: from[0] + x, clientY: from[1] + y }] }); }
    on.on[end]?.({ touches: [] });
    return taken;
  };
  const still = () => [root, panel].every((e) => !e.style.transform && !e.style.transition && !e.style.backgroundColor);
  return { ctx, root, panel, list, entry, el, swipe, settle, still, asked, heard, closed: () => closed };
}
const DOWN = [[30], [80], [150], [200]];

test('a swipe down does what Back does there, and leaves nothing out of place', () => {
  const p = phone();
  assert.ok(p.swipe(DOWN) >= 4, 'the phone is told not to scroll');
  assert.match(p.panel.style.transform, /translate3d\(0, 524px, 0\)/, 'it slides off the bottom');
  p.settle(); assert.equal(p.closed(), 1); assert.ok(p.still()); assert.deepEqual(p.asked, []);
  const calm = phone({ motion: false }); calm.swipe(DOWN); assert.ok(calm.still()); assert.equal(calm.closed(), 1, 'also with reduced motion, without sliding');
});

test('it follows the finger and its background clears', () => {
  const p = phone();
  p.root.on.touchstart({ target: p.panel, touches: [{ clientX: 180, clientY: 400 }] });
  p.panel.on.touchmove({ touches: [{ clientX: 180, clientY: 531 }] });
  assert.equal(p.panel.style.transform, 'translate3d(0, 131px, 0)'); assert.equal(p.root.style.backgroundColor, 'rgba(8, 6, 10, 0.480)');
});

test('short, taken back, up, sideways, a long press, a second finger and the phone taking over change nothing', () => {
  const p = phone();
  const stays = (why, ...a) => { p.swipe(...a); p.settle(); assert.equal(p.closed(), 0, why); assert.ok(p.still(), why); };
  stays('slow and short', [[20], [45], [70]], { ms: 150 });
  stays('taken back', [[60], [180], [120], [60]]);
  assert.equal(p.swipe([[-30], [-90], [-200]]), 0, 'scrolling up stays the phone\'s'); assert.equal(p.closed(), 0);
  stays('sideways', [[20, 40], [60, 120], [150, 160]]);
  stays('held first', DOWN, { wait: 700 });
  stays('the phone took it', DOWN, { end: 'touchcancel' });
  p.root.on.touchstart({ target: p.panel, touches: [{ clientX: 180, clientY: 400 }] }); p.panel.on.touchmove({ touches: [{ clientX: 180, clientY: 600 }] });
  p.root.on.touchstart({ target: p.panel, touches: [{}, {}] }); p.settle(); assert.equal(p.closed(), 0); assert.ok(p.still());
  p.swipe([[25], [60]]); p.settle(); assert.equal(p.closed(), 1, 'a quick flick counts');
});

test('a list that is scrolled down scrolls first; sliders and hold buttons keep the finger', () => {
  let p = phone(); p.list.scrollTop = 40; assert.equal(p.swipe(DOWN, { on: p.list }), 0); assert.equal(p.closed(), 0);
  p.list.scrollTop = 0; p.swipe(DOWN, { on: p.list }); p.settle(); assert.equal(p.closed(), 1);
  for (const what of ['input[type="range"]', '[data-hold]', '.hold-btn']) { p = phone(); const b = p.el('b', p.panel); b.is = [what]; p.swipe(DOWN, { on: b }); p.settle(); assert.equal(p.closed(), 0, what); }
  p = phone(); const f = p.el('f', p.panel); f.is = ['textarea']; p.ctx.document.activeElement = f; p.swipe(DOWN, { on: f }); assert.equal(p.closed(), 0, 'moving the cursor in the words');
});

test('what waits for an answer, a payment being checked and the selfie camera stay', () => {
  for (const id of ['phoneSetup', 'dateCheckInModal', 'urgentHelpSheet', 'viewOnceViewer', 'stickerMaker', 'unmatchReasonModal']) {
    const p = phone({ id }); p.swipe(DOWN); p.settle(); assert.equal(p.closed(), 0, id); assert.ok(p.still(), id);
    assert.ok(['script.js', 'index.html', 'firebase-config.js', 'stickers.js'].some((f) => new RegExp(`id(="|: '| = ')${id}['"]`).test(read(f))), `${id} is still its name in the app`);
  }
  for (const has of ['.confirm-sheet [data-hold]', '[aria-busy="true"]', '#verifySheet [data-stage="camera"]:not([hidden])', '.pv-slide img.zoom']) {
    const p = phone({ has: [has] }); p.swipe(DOWN); p.settle(); assert.equal(p.closed(), 0, has);
  }
  let p = phone({ id: 'confirmDialog' }); p.swipe(DOWN); p.settle(); assert.equal(p.closed(), 0, 'a notice with one button');
  p = phone({ id: 'confirmDialog', has: ['[data-r="0"]'] }); p.swipe(DOWN); p.settle(); assert.equal(p.closed(), 1, 'a question: the same as Cancel');
  p = phone(); p.entry.close = undefined; p.swipe(DOWN); p.settle(); assert.equal(p.closed(), 0, 'the 18+ page and the welcome steps have no way to close');
  assert.match(script, /dialogOpened\(overlay, \{ focus: '#ageGateConfirmBtn' \}\)/); assert.match(script, /dialogOpened\(wiz, \{ focus: focusTarget \}\)/);
});

test('words, a caption, edits, several photos and a recording are asked about first', async () => {
  const words = (value) => { const f = { value, isConnected: true, nodeType: 1, matches: () => true }; return f; };
  const type = (p, value) => { const f = words(value); f.parentElement = p.panel; p.heard.input({ target: f }); };
  let p = phone(); type(p, 'Cafe Neo'); p.swipe(DOWN); p.settle(); assert.equal(p.asked[0].message, 'What you’ve typed will be lost.'); assert.equal(p.closed(), 0); assert.ok(p.still());
  await null; await null; assert.equal(p.closed(), 1, 'closed on their yes');
  p = phone({ answer: false }); type(p, 'Cafe Neo'); p.swipe(DOWN); p.settle(); await null; await null; assert.equal(p.closed(), 0, 'kept on their no');
  p = phone(); type(p, '  '); p.swipe(DOWN); p.settle(); assert.deepEqual(p.asked, []); assert.equal(p.closed(), 1, 'emptied again');
  p = phone(); p.root.dataset.keepsDraft = '1'; type(p, 'How far'); p.swipe(DOWN); p.settle(); assert.deepEqual(p.asked, []); assert.equal(p.closed(), 1, 'the app keeps those words');
  p = phone({ has: ['#gistRec.is-on'] }); p.swipe(DOWN); p.settle(); assert.equal(p.asked[0].message, 'What you’ve recorded will be lost.');
  const photo = (o) => { const q = phone({ id: 'mediaSendPreview', answer: false, ...o }); q.swipe(DOWN); q.settle(); return [q.closed(), q.asked[0] && `${q.asked[0].title} ${q.asked[0].message}`]; };
  assert.deepEqual(photo({ queue: [{}] }), [1, undefined], 'one photo just picked closes at once');
  assert.deepEqual(photo({ queue: [{}], caption: 'My shoe' }), [0, 'Discard this photo? Your caption will be lost.']);
  assert.deepEqual(photo({ queue: [{ isVideo: true, edited: true }] }), [0, 'Discard this video? Your edits will be lost.']);
  assert.deepEqual(photo({ queue: [{}, {}] }), [0, 'Discard these 2? You’ll have to pick them again.']);
});

test('every pop-up that opens gets it, a sheet does not refresh the page behind, and phones download it', () => {
  assert.match(script, /_dialogStack\.push\([^\n]*\n\s*if \(typeof swipeCloseReady === 'function'\) swipeCloseReady\(overlay\);/);
  assert.match(script, /swipeCloseAt\(e\.target\)\) \{ startY = 0; return; \}/);
  assert.match(read('index.html'), /tab-swipe\.js\?v=[\d.]+"><\/script>\s*<script src="swipe-close\.js\?v=[\d.]+"><\/script>/);
  assert.match(read('sw.js'), /"\/swipe-close\.js"/); assert.match(read('deploy/minify-site.js'), /'swipe-close\.js'/);
});
