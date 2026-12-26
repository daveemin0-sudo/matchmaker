/* Four animations: liquid heart, hold to confirm, skeleton handoff, tab pill glide. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pv = fs.readFileSync(path.join(root, 'profile-view.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'theme-bold.css'), 'utf8');

function fn(name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  let depth = 0, i = src.indexOf('{', start);
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(start, i + 1);
}

test('like buttons carry the liquid heart and play it on a like', () => {
  for (const id of ['lhClipDiscover', 'lhClipDetail', 'lhClipStory']) {
    assert.match(html, new RegExp('<clipPath id="' + id + '">'), id + ' clip path');
    assert.match(html, new RegExp('clip-path="url\\(#' + id + '\\)"'), id + ' used');
  }
  assert.equal((html.match(/class="lh-liquid"/g) || []).length, 3);
  assert.match(fn('triggerManualSwipe'), /playLiquidHeart\(/);
  assert.match(fn('actionFromDetailSheet'), /playLiquidHeart\(/);
  assert.match(fn('likeStoryProfile'), /playLiquidHeart\(/);
  assert.match(fn('playLiquidHeart'), /motionAllowed\(\)/);
});

test('hold to confirm guards unmatch, block, report and delete account', () => {
  const hold = fn('setupHoldToConfirm');
  assert.match(hold, /pointerdown/);
  assert.match(hold, /requestAnimationFrame/);
  assert.match(hold, /addEventListener\('click'/, 'keyboard and screen reader path');
  assert.match(html, /id="unmatchHoldBtn"[^>]*>Hold to unmatch</);
  assert.doesNotMatch(html, /onclick="confirmUnmatch\(\)"/);
  assert.match(fn('openGentleUnmatchModal'), /setupHoldToConfirm\(document\.getElementById\('unmatchHoldBtn'\)/);
  assert.match(fn('confirmDialog'), /hold/);
  assert.match(fn('handleDeleteAccount'), /hold: true/);
  assert.match(fn('promptBlockActiveUser'), /hold: true/);
  assert.match(src, /data-hold="report"/);
  assert.match(src, /data-hold="block"/);
  assert.match(pv, /Hold to block/);
});

test('hold to confirm fires once after the hold and not on a short tap', () => {
  const listeners = {};
  const style = { vals: {}, setProperty(k, v) { this.vals[k] = v; }, removeProperty(k) { delete this.vals[k]; } };
  const btn = {
    classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    style, isConnected: true, offsetWidth: 0, querySelector: () => null, prepend() {},
    addEventListener(t, f) { listeners[t] = f; }, setPointerCapture() {}, releasePointerCapture() {}
  };
  let now = 0; const frames = [];
  let confirmed = 0;
  const ctx = {};
  new Function('ctx', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'haptic', 'document', 'motionAllowed',
    `const HOLD_CONFIRM_MS = 1200; ${fn('setupHoldToConfirm')} ctx.setup = setupHoldToConfirm;`
  )(ctx, { now: () => now }, f => { frames.push(f); return frames.length; }, () => {}, () => {},
    { createElement: () => ({ className: '', setAttribute() {} }) }, () => true);
  ctx.setup(btn, () => confirmed++);
  const ev = { button: 0, pointerId: 1, clientX: 0, clientY: 0, preventDefault() {} };
  listeners.pointerdown(ev);
  now = 300; frames.splice(0).forEach(f => f(now));
  (listeners.pointerup || listeners.pointercancel)(ev);
  assert.equal(confirmed, 0, 'short tap does nothing');
  listeners.pointerdown(ev);
  now = 300 + 1300; frames.splice(0).forEach(f => f(now));
  assert.equal(confirmed, 1, 'full hold confirms once');
});

test('skeletons hand off to real cards in Discover and Matches', () => {
  assert.match(fn('renderCardStack'), /handOffSkeletons\(/);
  assert.match(fn('handOffSkeletons'), /sk-leaving/);
  const grid = fn('renderMatchesConnectionsGrid');
  assert.match(grid, /match-card-skeleton/);
  assert.match(grid, /mc-handoff/);
  assert.match(grid, /aria-busy/);
});

test('bottom bar highlight glides to the tapped tab', () => {
  assert.match(fn('updateBottomNav'), /syncNavPill\(\)/);
  const pill = fn('syncNavPill');
  assert.match(pill, /nav-pill/);
  assert.match(pill, /translate3d/);
  assert.match(css, /\.nav-pill\s*\{/);
});

test('every animation has a reduced motion fallback and theme-bold stays last', () => {
  const reduced = css.slice(css.lastIndexOf('prefers-reduced-motion: reduce)'));
  for (const sel of ['lh-go', 'hold-fill', 'sk-leaving', 'nav-pill']) assert.ok(reduced.includes(sel), sel + ' in reduced motion block');
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m => m[0]);
  assert.match(links[links.length - 2], /theme-bold\.css/);
});
