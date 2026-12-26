/* Swiping between the bottom tabs: left goes to the next tab, right to the one before, and the
   next page follows the finger. Tapping a tab works as before.
   What already moves sideways keeps its own swipe: the cards on Discover (like and pass; the round
   buttons lie on the card, so they count as card), a chat row (Archive and Delete), and any strip
   of photos or people. The top bar and the tab bar can be
   swiped on every tab, so there is always a way on from Discover's cards and a full chat list. */
const TAB_SWIPE_EDGE = 28;                         // the phone's own Back swipe starts at the edges
const TAB_SWIPE_START = 12;                        // this far before it counts as sideways
const TAB_SWIPE_HOLD = 400;                        // a finger resting this long is a long press
const TAB_SWIPE_FAR = 0.3;                         // part of the screen's width that changes the tab
const TAB_SWIPE_FLICK = 0.4, TAB_SWIPE_FLICK_MIN = 40; // or a quick flick (px a millisecond, px)
const TAB_SWIPE_SETTLE = 220;
const TAB_SWIPE_KEEPS = 'input, textarea, select, canvas, audio, video, [contenteditable="true"], [aria-modal="true"], .card-stack:not(:empty), #actionRow, [data-no-tab-swipe]';

let _tabDrag = null;   // the finger being followed
let _tabSettle = null; // the last bit of movement after letting go

// The order is the tab bar's own, so the two can never disagree. Matches is part of Chats.
const tabSwipeOrder = () => [...document.querySelectorAll('#bottomNav .nav-tab')].map((t) => t.dataset.tab);
const tabSwipeHere = () => (appState.currentScreen === 'matches' ? 'chatsList' : appState.currentScreen);

// Where letting go leads: far enough or thrown, and still heading that way at the end.
function tabSwipeCounts(dx, dir, trail, now, width) {
  const gone = -dx * dir; // how far towards the new tab
  const recent = trail.filter((p) => now - p.t < 120), a = recent[0], b = recent[recent.length - 1];
  const speed = a && b && b.t > a.t ? (-dir * (b.x - a.x)) / (b.t - a.t) : 0;
  const last = recent.length > 1 ? -dir * (b.x - recent[recent.length - 2].x) : 0;
  if (gone <= 0 || last < -2) return false; // pulled back at the end: they changed their mind
  return gone > width * TAB_SWIPE_FAR || (speed >= TAB_SWIPE_FLICK && gone >= TAB_SWIPE_FLICK_MIN);
}

// A strip of photos or people that scrolls sideways by itself.
function inSidewaysStrip(el, host) {
  for (; el && el !== host; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

function tabSwipeStart(e) {
  if (_tabSettle) _tabSettle.finish(); // swiping on before the last one has come to rest
  if (_tabDrag) { tabSwipeDrop(); return; } // a second finger
  if (e.touches.length !== 1 || window.innerWidth >= 900) return;
  const nav = document.getElementById('bottomNav'), at = e.target;
  // No tab bar (signing in, inside a chat, the keyboard is up): nothing to swipe between.
  if (!nav || !nav.getClientRects().length || !at || !at.closest) return;
  const host = at.closest('.screen.active, #appHeader, #bottomNav');
  if (!host || !tabSwipeOrder().includes(tabSwipeHere())) return;
  const { clientX: x, clientY: y } = e.touches[0];
  if (x < TAB_SWIPE_EDGE || x > window.innerWidth - TAB_SWIPE_EDGE) return;
  if (at.closest(TAB_SWIPE_KEEPS) || inSidewaysStrip(at, host)) return;
  const row = at.closest('.convo-swipe-wrapper');
  if (row && _activeSwipedEl) return; // a row's buttons are showing: this touch puts it back
  _tabDrag = { x, y, dx: 0, at, row, t: Date.now(), trail: [{ x, t: Date.now() }], dir: 0 };
  // On the touched element itself: it still hears the finger if the list is redrawn meanwhile.
  at.addEventListener('touchmove', tabSwipeMove, { passive: true });
  at.addEventListener('touchend', tabSwipeEnd, { passive: true });
  at.addEventListener('touchcancel', tabSwipeDrop, { passive: true });
}

function tabSwipeForget() {
  const d = _tabDrag;
  _tabDrag = null;
  if (!d) return;
  d.at.removeEventListener('touchmove', tabSwipeMove);
  d.at.removeEventListener('touchend', tabSwipeEnd);
  d.at.removeEventListener('touchcancel', tabSwipeDrop);
}

function tabSwipeMove(e) {
  const d = _tabDrag;
  if (!d) return;
  if (e.touches.length !== 1) { tabSwipeDrop(); return; }
  const { clientX: x, clientY: y } = e.touches[0], now = Date.now();
  const dx = x - d.x, dy = y - d.y;
  if (!d.dir) {
    if (now - d.t > TAB_SWIPE_HOLD) { tabSwipeForget(); return; }
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { tabSwipeForget(); return; } // scrolling
    if (Math.abs(dx) < TAB_SWIPE_START || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const dir = dx < 0 ? 1 : -1, order = tabSwipeOrder(), from = tabSwipeHere();
    const to = order[order.indexOf(from) + dir];
    // Past the first or last tab there is nothing. A chat row pulled left shows its own buttons.
    if (!to || (d.row && dir === 1)) { tabSwipeForget(); return; }
    Object.assign(d, { dir, to, width: window.innerWidth });
    tabSwipeOpen(d);
  }
  d.trail = d.trail.filter((p) => now - p.t < 200).concat({ x, t: now });
  d.dx = d.dir === 1 ? Math.max(-d.width, Math.min(0, dx)) : Math.min(d.width, Math.max(0, dx));
  tabSwipePlace(d, d.dx);
}

// The next page stands beside this one while the finger moves. With reduced motion nothing moves.
function tabSwipeOpen(d) {
  if (!motionAllowed()) return;
  d.leaving = document.querySelector('.screens-container .screen.active');
  d.coming = document.getElementById(d.to + 'Screen');
  if (!d.leaving || !d.coming) { d.leaving = d.coming = null; return; }
  try {
    if (d.to === 'chatsList') renderChatsInbox();
    else if (d.to === 'profile') renderProfileScreen();
    else if (d.to === 'gist') renderGist();
  } catch (_) {}
  d.coming.inert = true; // to be looked at, not touched or read out, until it is the open tab
  d.coming.classList.add('tab-coming');
  d.leaving.classList.add('tab-leaving');
}
function tabSwipePlace(d, dx, ms) {
  if (!d.coming) return;
  for (const [el, x] of [[d.leaving, dx], [d.coming, dx + d.dir * d.width]]) {
    el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2, .8, .2, 1)` : 'none';
    el.style.transform = `translate3d(${x}px, 0, 0)`;
  }
}
function tabSwipeClear(d) {
  if (!d || !d.coming) return;
  for (const el of [d.leaving, d.coming]) {
    el.style.transition = el.style.transform = '';
    el.classList.remove('tab-coming', 'tab-leaving');
  }
  d.coming.inert = false;
}

function tabSwipeRest(d, change) {
  const finish = () => {
    if (_tabSettle !== rest) return;
    clearTimeout(rest.timer);
    _tabSettle = null;
    tabSwipeClear(d);
    if (!change) return;
    _navDir = 'swipe'; // already in place: no second entrance
    switchTab(d.to);
  };
  const rest = _tabSettle = { d, finish };
  if (!d.coming) { finish(); return; }
  if (change) updateBottomNav(d.to);
  tabSwipePlace(d, change ? -d.dir * d.width : 0, TAB_SWIPE_SETTLE);
  rest.timer = setTimeout(finish, TAB_SWIPE_SETTLE + 20);
}

function tabSwipeEnd() {
  const d = _tabDrag;
  tabSwipeForget();
  if (d && d.dir) tabSwipeRest(d, tabSwipeCounts(d.dx, d.dir, d.trail, Date.now(), d.width));
}
// A second finger, or the phone took the touch over (its Back swipe, a call): back to where it was.
function tabSwipeDrop() {
  const d = _tabDrag;
  tabSwipeForget();
  if (d && d.dir) tabSwipeRest(d, false);
}
// Another screen opens meanwhile (a tapped notification, Back): it wins, and nothing is left behind.
function endTabSwipe() {
  const d = _tabDrag || (_tabSettle && _tabSettle.d);
  if (_tabSettle) clearTimeout(_tabSettle.timer);
  _tabSettle = null;
  tabSwipeForget();
  tabSwipeClear(d);
}
window.endTabSwipe = endTabSwipe;

// First to hear a touch, so a chat row's open buttons are still known when it starts.
document.addEventListener('touchstart', tabSwipeStart, { capture: true, passive: true });
