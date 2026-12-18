// The chat keeps your place when the keyboard opens or closes, or you tap the messages,
// like WhatsApp. Only sending a message (or being at the bottom already) takes you down.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function chatHarness() {
  const start = app.indexOf('(function initMobileKeyboardHandler() {');
  const end = app.indexOf('\n})();', start) + 6;
  const code = app.slice(start, end);
  const listeners = {};
  const elListeners = {};
  const vv = [];
  let observer = null;
  // A thread 3000px tall in a box 600px tall.
  const msgs = {
    scrollHeight: 3000, clientHeight: 600, _top: 2400,
    get scrollTop() { return this._top; },
    set scrollTop(v) {
      const t = Math.max(0, Math.min(v, this.scrollHeight - this.clientHeight));
      if (t !== this._top) { this._top = t; (elListeners.scroll || []).forEach(f => f()); }
    },
    addEventListener: (t, f) => { (elListeners[t] = elListeners[t] || []).push(f); },
  };
  const body = { classList: { contains: () => false, toggle: () => {} }, scrollTop: 0 };
  const shell = { classList: { toggle: () => {} }, scrollTop: 0 };
  const document = {
    body, activeElement: body,
    getElementById: (id) => (id === 'chatMessages' ? msgs : null),
    querySelector: (s) => (s === '.app-shell' ? shell : null),
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
  };
  const window = {
    innerWidth: 400, innerHeight: 800,
    visualViewport: { height: 800, addEventListener: (t, f) => vv.push(f) },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
  };
  const ctx = {
    window, document, appState: { currentScreen: 'chat' },
    Date, setTimeout: () => 0, clearTimeout: () => {},
    requestAnimationFrame: (f) => { f(); return 0; }, cancelAnimationFrame: () => {},
    ResizeObserver: function (cb) { this.observe = () => { observer = cb; }; },
  };
  vm.runInNewContext(code, ctx);
  return {
    msgs, shell,
    userScrollTo(top) { msgs.scrollTop = top; },
    // The keyboard changes the box height; the browser keeps scrollTop (clamped) first.
    resizeBox(h) {
      msgs.clientHeight = h;
      if (msgs._top > msgs.scrollHeight - h) msgs.scrollTop = msgs.scrollHeight - h;
      observer && observer();
    },
    viewportResize: () => vv.forEach(f => f()),
    fromBottom: () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight,
    tapMessages: () => (elListeners.click || []).forEach(f => f({ target: { closest: () => null } })),
    swipe: () => (elListeners.touchmove || []).length,
  };
}

test('keyboard opening while reading older messages keeps your place', () => {
  const c = chatHarness();
  c.userScrollTo(1000); // read older messages
  const before = c.fromBottom();
  c.resizeBox(300); // keyboard up
  assert.equal(c.fromBottom(), before, 'same distance from the newest message');
  assert.notEqual(c.msgs.scrollTop, 2700, 'not pulled to the bottom');
  c.resizeBox(600); // keyboard down (tap on the messages, back button)
  assert.equal(c.fromBottom(), before);
  assert.equal(c.msgs.scrollTop, 1000, 'right back where you were');
});

test('at the bottom you stay at the bottom when the keyboard opens and closes', () => {
  const c = chatHarness();
  c.userScrollTo(2400);
  c.resizeBox(300);
  assert.equal(c.fromBottom(), 0);
  c.resizeBox(600);
  assert.equal(c.fromBottom(), 0);
});

test('scrolling the messages does not close the keyboard', () => {
  const c = chatHarness();
  assert.equal(c.swipe(), 0, 'no swipe handler that blurs the typing box');
});

test('the page itself is put back if the phone pushed it up, so the typing bar stays on screen', () => {
  const c = chatHarness();
  c.shell.scrollTop = 120;
  c.viewportResize();
  assert.equal(c.shell.scrollTop, 0);
});

test('the keyboard handler no longer pulls the chat to the newest message', () => {
  const start = app.indexOf('(function initMobileKeyboardHandler() {');
  const code = app.slice(start, app.indexOf('\n})();', start));
  assert.doesNotMatch(code, /chatMessagesEl\.scrollTop = chatMessagesEl\.scrollHeight;/);
});

test('a redraw only takes you down for a message you just sent', () => {
  assert.match(app, /const _sentNow = _mineBefore >= 0 && _mineNow > _mineBefore;/);
  assert.match(app, /if \(_sameChat && _fromBottom > CHAT_AT_BOTTOM_PX && !_sentNow\) \{/);
  assert.doesNotMatch(app, /_lastMine/);
});

test('their typing dots only scroll for someone already at the bottom', () => {
  assert.match(app, /container\.appendChild\(typingEl\);\n  if \(nearBottom\) container\.scrollTop = container\.scrollHeight;/);
});

test('↓ button: shows once you scroll up, counts new messages, sits above the typing bar', () => {
  assert.match(html, /id="chatScrollDownBtn"[^>]*onclick="scrollChatToBottom\(\)"/);
  assert.match(html, /class="scroll-down-count count-badge"/);
  assert.match(app, /var CHAT_AT_BOTTOM_PX = 120;/);
  assert.match(app, /const far = c\.scrollHeight - c\.scrollTop - c\.clientHeight > CHAT_AT_BOTTOM_PX;/);
  assert.match(app, /btn\.style\.bottom = Math\.max\(gap, 0\) \+ 12 \+ 'px';/);
  assert.match(app, /_chatNewBelow \+= _theirsNow - _theirsBefore/);
});
