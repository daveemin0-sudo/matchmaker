/* Swiping a pop-up down to close it, from anywhere on it, so nobody has to reach for the X.
   It works on everything that opens over the page through dialogOpened(), and on the photo you are
   about to send and the emoji panel. Letting go far enough down (or a quick flick) does exactly
   what the phone's Back does there. The X, Back, Escape and a tap outside work as before.
   A list inside that is scrolled down scrolls first; sideways swipes and sliders keep their own.
   What would be lost for good (words typed, a photo drawn on, a recording) is asked about first. */
const SWIPE_CLOSE_START = 8;                       // this far before it counts as down (a phone starts scrolling at about 15)
const SWIPE_CLOSE_HOLD = 500;                      // a finger resting this long is a long press
const SWIPE_CLOSE_SETTLE = 200;
// These wait for an answer or a button: setting up calls, "Are you safe?", the 112 page, a View once
// photo (closing it is for good), making a sticker (a drag moves the photo) and hold to unmatch.
// The 18+ page, the welcome steps, calls and account notices never register a way to close at all.
const SWIPE_CLOSE_STAYS = '#phoneSetup, #dateCheckInModal, #urgentHelpSheet, #viewOnceViewer, #stickerMaker, #unmatchReasonModal';
// Not while it shows one of these: hold to confirm, a payment being checked, the selfie camera, a zoomed photo.
const SWIPE_CLOSE_NOT_NOW = '.confirm-sheet [data-hold], [aria-busy="true"], #verifySheet [data-stage="camera"]:not([hidden]), .pv-slide img.zoom';

let _pull = null;       // the finger being followed
let _pullSettle = null; // the last bit of movement after letting go

const swipeCloseShown = (el) => el.isConnected && el.getClientRects().length > 0;
// The pop-up a touch is in, and how it closes.
function swipeCloseAt(at) {
  for (let el = at; el && el.nodeType === 1; el = el.parentElement) {
    const entry = _dialogStack.find((d) => d.overlay === el);
    if (entry) return { root: el, entry, close: entry.close };
    if (el.id === 'mediaSendPreview') return { root: el, close: closeMediaPreview };
    if (el.id === 'emojiPickerPanel') return { root: el, close: closeEmojiPicker };
  }
  return null;
}
function swipeCloseMay(p) {
  if (typeof p.close !== 'function' || p.root.matches(SWIPE_CLOSE_STAYS) || p.root.querySelector(SWIPE_CLOSE_NOT_NOW)) return false;
  return p.root.id !== 'confirmDialog' || Boolean(p.root.querySelector('[data-r="0"]')); // a notice with one button is to be read
}

// What closing would throw away, as the question to ask first; null when nothing would be lost.
function swipeCloseLoses({ root, entry }) {
  if (root.id === 'mediaSendPreview') {
    const many = _mpxQueue.length > 1;
    const worked = [document.getElementById('mpxCaptionInput')?.value.trim() && 'caption', _mpxQueue.some((q) => q.edited) && 'edits'].filter(Boolean).join(' and ');
    if (!many && !worked) return null;
    return { title: many ? `Discard these ${_mpxQueue.length}?` : _mpxQueue[0]?.isVideo ? 'Discard this video?' : 'Discard this photo?',
      message: worked ? `Your ${worked} will be lost.` : 'You’ll have to pick them again.', confirmLabel: 'Discard' };
  }
  const typed = entry && entry.typed && entry.typed.isConnected && entry.typed.value.trim() && !root.dataset.keepsDraft;
  const recorded = root.querySelector('#gistRec.is-on, #gistRecAudio:not([hidden])');
  return typed || recorded ? { title: 'Close this?', message: `What you’ve ${recorded ? 'recorded' : 'typed'} will be lost.`, confirmLabel: 'Close it' } : null;
}
// Words someone typed (not a search, a code or a slider) belong to the pop-up that is open now.
document.addEventListener('input', (e) => {
  const f = e.target;
  if (!f || !f.matches || !f.matches('textarea, input:not([type="search"]):not([type="range"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]):not(.input-otp)')) return;
  const p = swipeCloseAt(f);
  if (p && p.entry) p.entry.typed = f;
}, true);

// Called when a pop-up opens. The empty listener tells the phone beforehand that a touch here may
// be ours; without it the phone starts its own scrolling and the swipe is lost.
const swipeCloseMark = () => {};
function swipeCloseReady(root) {
  if (_pullSettle && _pullSettle.p.root === root) { clearTimeout(_pullSettle.timer); swipeCloseClear(_pullSettle.p); _pullSettle = null; }
  root.addEventListener('touchstart', swipeCloseStart, { passive: true });
  root.addEventListener('touchmove', swipeCloseMark, { passive: false });
}

function swipeCloseStart(e) {
  if (_pull && _pull.event === e) return; // a pop-up inside another: the inner one has it
  if (_pull) swipeCloseDrop();            // a second finger
  if (e.touches.length !== 1 || _pullSettle) return;
  const at = e.target, p = at && at.closest ? swipeCloseAt(at) : null;
  if (!p || at.closest('input[type="range"], [data-hold], .hold-btn')) return;
  const { clientX: x, clientY: y } = e.touches[0], field = at.closest('textarea'), film = at.closest('video, audio');
  if (field && field === document.activeElement) return;                   // moving the cursor
  if (film && y > film.getBoundingClientRect().bottom - 72) return;        // its play bar
  for (let el = at; el; el = el === p.root ? null : el.parentElement) {    // a list that is scrolled down goes up first
    if (el.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
  }
  _pull = Object.assign(p, { event: e, at, x, y, dy: 0, on: false, t: Date.now(), trail: [{ x: y, t: Date.now() }] });
  // On the touched element itself: it still hears the finger if the pop-up is redrawn meanwhile.
  at.addEventListener('touchmove', swipeCloseMove, { passive: false });
  at.addEventListener('touchend', swipeCloseEnd, { passive: true });
  at.addEventListener('touchcancel', swipeCloseDrop, { passive: true });
}
function swipeCloseForget() {
  const p = _pull;
  _pull = null;
  if (!p) return;
  p.at.removeEventListener('touchmove', swipeCloseMove);
  p.at.removeEventListener('touchend', swipeCloseEnd);
  p.at.removeEventListener('touchcancel', swipeCloseDrop);
}

function swipeCloseMove(e) {
  const p = _pull;
  if (!p) return;
  if (e.touches.length !== 1) { swipeCloseDrop(); return; }
  const { clientX: x, clientY: y } = e.touches[0], now = Date.now(), dy = y - p.y, dx = x - p.x;
  if (!p.on) {
    if (now - p.t > SWIPE_CLOSE_HOLD) { swipeCloseForget(); return; }
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_CLOSE_START) return;
    // Up, or more sideways than down: scrolling, a strip of photos, a chat row.
    if (dy <= 0 || dy < Math.abs(dx) * 1.2 || !swipeCloseShown(p.root) || !swipeCloseMay(p)) { swipeCloseForget(); return; }
    p.on = true;
    swipeCloseTake(p);
  }
  if (e.cancelable) e.preventDefault();
  p.trail = p.trail.filter((q) => now - q.t < 200).concat({ x: y, t: now });
  p.dy = Math.max(0, dy);
  swipeClosePlace(p, p.dy);
}

// A sheet slides over its dimmed background, which clears as it goes. A full page, or a sheet on a
// solid colour (a new match), moves as a whole.
function swipeCloseTake(p) {
  const rgba = getComputedStyle(p.root).backgroundColor.match(/[\d.]+/g) || [], seen = rgba.length > 3 ? Number(rgba[3]) : 1;
  p.panel = (seen < 1 && p.root.querySelector(':scope > .sheet, :scope > .emoji-sheet, :scope > .stk-sheet, :scope > .qp, :scope > .ts-dialog')) || p.root;
  const box = p.panel.getBoundingClientRect();
  p.height = box.height;
  p.away = Math.max(box.height, window.innerHeight - box.top) + 24;
  p.moves = motionAllowed(); // with reduced motion nothing slides, and the swipe still closes
  if (!p.moves) return;
  p.dim = p.panel === p.root ? null : [rgba.slice(0, 3).join(', '), seen];
  p.panel.style.animation = 'none'; // a finished entrance would hold it in place
}
function swipeClosePlace(p, dy, ms) {
  if (!p.moves) return;
  p.panel.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2, .8, .2, 1)` : 'none';
  p.panel.style.transform = `translate3d(0, ${dy}px, 0)`;
  if (!p.dim) return;
  p.root.style.transition = ms ? `background-color ${ms}ms linear` : 'none';
  p.root.style.backgroundColor = `rgba(${p.dim[0]}, ${(p.dim[1] * Math.max(0, 1 - dy / p.away)).toFixed(3)})`;
}
function swipeCloseClear(p) {
  if (!p.moves) return;
  for (const s of [p.panel.style, p.root.style]) s.transition = s.transform = s.backgroundColor = '';
  if (!swipeCloseShown(p.root)) p.panel.style.animation = '';
}

function swipeCloseEnd() {
  const p = _pull;
  swipeCloseForget();
  if (!p || !p.on) return;
  // Judged like a tab swipe: about a third of it (a thumb's length at most), or a flick, still going down.
  if (!tabSwipeCounts(p.dy, -1, p.trail, Date.now(), Math.min(p.height, 400)) || !swipeCloseMay(p)) { swipeCloseBack(p); return; }
  // Edit profile asks by itself when something isn't saved.
  if (p.root.id === 'editProfileModal' && (_editTouched || _editNow() !== _editStart)) { swipeCloseBack(p); p.close(); return; }
  const loses = swipeCloseLoses(p);
  if (loses) {
    swipeCloseBack(p);
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // the keyboard makes room for the question
    confirmDialog({ ...loses, cancelLabel: 'Keep it', danger: true }).then((yes) => { if (yes && swipeCloseShown(p.root)) p.close(); });
    return;
  }
  swipeCloseRest(p, p.away, () => {
    if (swipeCloseShown(p.root)) p.close();
    if (!swipeCloseShown(p.root)) { swipeCloseClear(p); return; }
    // Some take a moment to go (their own fade). Whatever is still there after that comes back.
    _pullSettle = { p, timer: setTimeout(() => { _pullSettle = null; swipeCloseClear(p); }, 300) };
  });
}
// A second finger, or the phone took the touch over (a call, its own gesture): back to where it was.
function swipeCloseDrop() {
  const p = _pull;
  swipeCloseForget();
  if (p && p.on) swipeCloseBack(p);
}
function swipeCloseBack(p) { swipeCloseRest(p, 0, () => swipeCloseClear(p)); }
function swipeCloseRest(p, dy, then) {
  if (!p.moves) { then(); return; }
  swipeClosePlace(p, dy, SWIPE_CLOSE_SETTLE);
  _pullSettle = { p, timer: setTimeout(() => { _pullSettle = null; then(); }, SWIPE_CLOSE_SETTLE + 20) };
}

['mediaSendPreview', 'emojiPickerPanel'].forEach((id) => { const el = document.getElementById(id); if (el) swipeCloseReady(el); });
_dialogStack.forEach((d) => swipeCloseReady(d.overlay)); // opened before this file arrived
