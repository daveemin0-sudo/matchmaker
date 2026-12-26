/* Release 205: swiping between the bottom tabs. tab-swipe.js runs here for real on a stand-in page;
   tests/browser/tab-swipe.js does it again with real touches in Chrome. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), code = read('tab-swipe.js');
const TABS = [...html.slice(html.indexOf('id="bottomNav"')).matchAll(/class="nav-tab[^"]*" data-tab="(\w+)"/g)].map((m) => m[1]);

function phone({ screen = 'discovery', motion = true, width = 360 } = {}) {
  let clock = 1000, timers = [], heard = null;
  const went = [];
  const el = (id) => { const on = {}, cls = new Set(); return { id, on, style: {}, scrollWidth: 0, clientWidth: 0, matches: [], getClientRects: () => [1],
    classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), has: (c) => cls.has(c) },
    addEventListener: (t, f) => { on[t] = f; }, removeEventListener: (t, f) => { if (on[t] === f) delete on[t]; } }; };
  const screens = Object.fromEntries([...TABS, 'matches', 'settings', 'chat'].map((t) => [t, el(t + 'Screen')]));
  const nav = el('bottomNav');
  const ctx = vm.createContext({ console, Math, Object, Date: { now: () => clock }, window: { innerWidth: width }, appState: { currentScreen: screen }, _activeSwipedEl: null, _navDir: '',
    setTimeout: (f) => { timers.push(f); return f; }, clearTimeout: (f) => { timers = timers.filter((t) => t !== f); }, motionAllowed: () => motion,
    renderChatsInbox() {}, renderProfileScreen() {}, renderGist() {}, updateBottomNav() {}, getComputedStyle: (e) => ({ overflowX: e.overflowX || 'visible' }),
    switchTab: (t) => { ctx.endTabSwipe(); ctx.appState.currentScreen = t; went.push(t); },
    document: { querySelectorAll: () => TABS.map((tab) => ({ dataset: { tab } })), querySelector: () => screens[ctx.appState.currentScreen], getElementById: (id) => (id === 'bottomNav' ? nav : Object.values(screens).find((s) => s.id === id)), addEventListener: (t, f) => { heard = f; } } });
  vm.runInContext(code, ctx);
  // What is touched: "inside" lists the parts of the page it sits in.
  const thing = (...inside) => { const t = el('touched'); t.parentElement = null; t.closest = (sel) => (sel.includes('.screen.active') ? screens[ctx.appState.currentScreen] : sel.split(', ').some((s) => inside.includes(s)) ? t : null); return t; };
  const settle = () => { const t = timers; timers = []; t.forEach((f) => f()); };
  const swipe = (moves, { from = [180, 400], on = thing(), ms = 16, end = 'touchend', rest = 0, wait = 0 } = {}) => {
    heard({ target: on, touches: [{ clientX: from[0], clientY: from[1] }] }); clock += wait;
    for (const [x, y = 0] of moves) { clock += ms; on.on.touchmove?.({ touches: [{ clientX: from[0] + x, clientY: from[1] + y }] }); }
    clock += rest; on.on[end]?.({ touches: [] });
  };
  const still = () => Object.values(screens).every((s) => !s.style.transform && !s.style.transition && !s.inert && !s.classList.has('tab-coming') && !s.classList.has('tab-leaving'));
  return { ctx, screens, nav, went, thing, swipe, settle, still, touch: (e) => heard(e), at: () => ctx.appState.currentScreen };
}
const LEFT = [[-30], [-80], [-150]], RIGHT = [[30], [80], [150]];

test('left goes to the next tab and right to the one before, in the order of the tab bar', () => {
  assert.deepEqual(TABS, ['discovery', 'gist', 'chatsList', 'profile']);
  const p = phone();
  for (const t of TABS.slice(1)) { p.swipe(LEFT); p.settle(); assert.equal(p.at(), t); assert.ok(p.still()); }
  p.swipe(LEFT); p.settle(); assert.equal(p.at(), 'profile', 'nothing after the last tab');
  for (const t of ['chatsList', 'gist', 'discovery']) { p.swipe(RIGHT); p.settle(); assert.equal(p.at(), t); }
  p.swipe(RIGHT); p.settle(); assert.equal(p.at(), 'discovery', 'nothing before the first tab');
});

test('the next page follows the finger, and cannot be touched until it is the open tab', () => {
  const p = phone({ screen: 'gist' }), on = p.thing();
  p.touch({ target: on, touches: [{ clientX: 300, clientY: 400 }] });
  on.on.touchmove({ touches: [{ clientX: 200, clientY: 400 }] });
  assert.equal(p.screens.gist.style.transform, 'translate3d(-100px, 0, 0)');
  assert.equal(p.screens.chatsList.style.transform, 'translate3d(260px, 0, 0)');
  assert.equal(p.screens.chatsList.inert, true);
  on.on.touchcancel(); p.settle();
  assert.equal(p.at(), 'gist'); assert.ok(p.still());
});

test('Matches belongs to Chats; Settings, an open chat and wide screens do not swipe', () => {
  let p = phone({ screen: 'matches' }); p.swipe(LEFT); p.settle(); assert.equal(p.at(), 'profile');
  p = phone({ screen: 'matches' }); p.swipe(RIGHT); p.settle(); assert.equal(p.at(), 'gist');
  for (const screen of ['settings', 'chat', 'login']) { p = phone({ screen }); p.swipe(LEFT); assert.deepEqual(p.went, [], screen); }
  p = phone({ width: 1000 }); p.swipe(LEFT); assert.deepEqual(p.went, []);
  p = phone(); p.nav.getClientRects = () => []; p.swipe(LEFT); assert.deepEqual(p.went, [], 'the keyboard is up');
});

test('a slow short pull, a pull taken back, scrolling, a long press and the phone taking over change nothing', () => {
  const p = phone({ screen: 'gist' });
  const stays = (why, ...a) => { p.swipe(...a); p.settle(); assert.deepEqual(p.went, [], why); assert.ok(p.still(), why); };
  stays('slow and short', [[-20], [-45], [-70]], { ms: 150 });
  stays('taken back', [[-60], [-150], [-110], [-60]]);
  stays('scrolling', [[-6, 30], [-40, 90], [-150, 120]]);
  stays('held first', LEFT, { wait: 500 });
  stays('the phone took it', LEFT, { end: 'touchcancel' });
  stays('its left edge', RIGHT, { from: [10, 400] });
  stays('its right edge', LEFT, { from: [350, 400] });
  p.swipe([[-20], [-50], [-75]]); p.settle(); assert.deepEqual(p.went, ['chatsList'], 'a quick flick counts');
});

test('what already moves sideways keeps its swipe', () => {
  const none = (screen, on, moves, why) => { const p = phone({ screen }); p.swipe(moves, { on: on(p) }); p.settle(); assert.deepEqual(p.went, [], why); };
  none('discovery', (p) => p.thing('.card-stack:not(:empty)'), LEFT, 'a card on Discover');
  none('discovery', (p) => p.thing('#actionRow'), LEFT, 'the buttons on that card');
  none('profile', (p) => p.thing('input'), RIGHT, 'a text box or slider');
  none('profile', (p) => p.thing('[aria-modal="true"]'), RIGHT, 'an open sheet');
  none('matches', (p) => Object.assign(p.thing(), { scrollWidth: 900, clientWidth: 360, overflowX: 'auto' }), LEFT, 'a strip of photos');
  none('chatsList', (p) => p.thing('.convo-swipe-wrapper'), LEFT, 'a chat row, which shows Archive and Delete');
  none('chatsList', (p) => { p.ctx._activeSwipedEl = {}; return p.thing('.convo-swipe-wrapper'); }, RIGHT, 'a row being put back');
  const p = phone({ screen: 'chatsList' }); p.swipe(RIGHT, { on: p.thing('.convo-swipe-wrapper') }); p.settle();
  assert.deepEqual(p.went, ['gist'], 'a closed row has nothing on that side');
});

test('swiping on quickly, another screen opening and a second finger leave nothing half way', () => {
  let p = phone(); p.swipe(LEFT); p.swipe(LEFT); p.settle(); assert.deepEqual(p.went, ['gist', 'chatsList']); assert.ok(p.still());
  p = phone(); p.swipe(LEFT); p.ctx.switchTab('profile'); p.settle(); assert.deepEqual(p.went, ['profile'], 'the other screen wins'); assert.ok(p.still());
  p = phone({ screen: 'gist' }); const on = p.thing();
  p.touch({ target: on, touches: [{ clientX: 300, clientY: 400 }] }); on.on.touchmove({ touches: [{ clientX: 150, clientY: 400 }] });
  p.touch({ target: on, touches: [{}, {}] }); p.settle(); assert.deepEqual(p.went, []); assert.ok(p.still());
  assert.match(read('script.js'), /function showScreen\([^\n]*\n\s*if \(typeof endTabSwipe === 'function'\) endTabSwipe\(\);/);
});

test('with reduced motion the tab still changes, and nothing slides', () => {
  const p = phone({ motion: false }), on = p.thing();
  p.touch({ target: on, touches: [{ clientX: 300, clientY: 400 }] }); on.on.touchmove({ touches: [{ clientX: 150, clientY: 400 }] });
  assert.ok(p.still()); on.on.touchend(); assert.equal(p.at(), 'gist'); assert.ok(p.still());
});

test('phones download it with the rest of the app', () => {
  assert.match(html, /<script src="tab-swipe\.js\?v=[\d.]+"><\/script>/);
  assert.match(read('sw.js'), /"\/tab-swipe\.js"/); assert.match(read('deploy/minify-site.js'), /'tab-swipe\.js'/);
});
