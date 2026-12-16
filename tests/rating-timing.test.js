/* The rating ask waits for real use: never on app open or sign-in, only after a few days
 * of use, a match and some chat, and not again soon after "Not now". The rules block is
 * run as-is from script.js with a fake phone storage. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const src = fs.readFileSync('script.js', 'utf8');
const block = src.slice(src.indexOf('// When to ask for a rating.'), src.indexOf('// Count swipes as use of the app on that day.'));

function load({ store = {}, matches = 0, signedIn = true } = {}) {
  const shown = [];
  const ctx = {
    window: {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    fbAuth: { currentUser: signedIn ? { uid: 'u1' } : null },
    matchedUsers: Array.from({ length: matches }, (_, i) => ({ id: i })),
    appState: { currentChatId: null },
    document: { getElementById: () => null },
    showRatingModal: () => shown.push(1),
    setTimeout: (fn) => fn(),
    Date, JSON, Math, Array, String, parseInt
  };
  vm.createContext(ctx);
  vm.runInContext(block, ctx);
  return { ctx, store, shown };
}
const days = (n) => JSON.stringify(Array.from({ length: n }, (_, i) => `2026-12-0${i + 1}`));
const used = () => ({ hmbs_days_used: days(3), hmbs_messages_sent: '3' });

test('sign-in and app open no longer ask for a rating', () => {
  assert.doesNotMatch(src, /setTimeout\(checkShowRatingPrompt, 8000\)/);
  assert.doesNotMatch(src, /swipeCount >= 15/);
});

test('a brand new person is never asked, even with matches', () => {
  const { ctx, shown } = load({ matches: 5 });
  ctx.window.RATING_RULES.minMinutesInSession = 0;
  ctx.checkShowRatingPrompt();
  assert.equal(shown.length, 0);
});

test('not asked in the first minute of a visit', () => {
  const { ctx, shown } = load({ store: used(), matches: 1 });
  ctx.checkShowRatingPrompt();
  assert.equal(shown.length, 0);
});

test('asked once someone used the app on 3 days, has a match and sent 3 messages', () => {
  const { ctx, shown, store } = load({ store: used(), matches: 1 });
  ctx.window.RATING_RULES.minMinutesInSession = 0;
  ctx.checkShowRatingPrompt();
  assert.equal(shown.length, 1);
  assert.equal(store.hmbs_rating_asked_count, '1');
  ctx.checkShowRatingPrompt();
  assert.equal(shown.length, 1, 'only once per visit');
});

test('each missing piece holds the ask back', () => {
  for (const [store, matches] of [
    [{ hmbs_days_used: days(2), hmbs_messages_sent: '3' }, 1],
    [{ hmbs_days_used: days(3), hmbs_messages_sent: '2' }, 1],
    [used(), 0]
  ]) {
    const { ctx, shown } = load({ store, matches });
    ctx.window.RATING_RULES.minMinutesInSession = 0;
    ctx.checkShowRatingPrompt();
    assert.equal(shown.length, 0, JSON.stringify(store) + ' matches=' + matches);
  }
});

test('"Not now" waits 14 days, rated means never again, and it stops after 3 asks', () => {
  const cases = [
    [{ ...used(), hmbs_rating_dismissed: String(Date.now() - 13 * 86400000) }, 0],
    [{ ...used(), hmbs_rating_dismissed: String(Date.now() - 15 * 86400000) }, 1],
    [{ ...used(), hmbs_has_rated: '1' }, 0],
    [{ ...used(), hmbs_rating_asked_count: '3' }, 0]
  ];
  for (const [store, expected] of cases) {
    const { ctx, shown } = load({ store, matches: 1 });
    ctx.window.RATING_RULES.minMinutesInSession = 0;
    ctx.checkShowRatingPrompt();
    assert.equal(shown.length, expected, JSON.stringify(store));
  }
});

test('the ask never covers an open chat', () => {
  const { ctx, shown } = load({ store: used(), matches: 1 });
  ctx.window.RATING_RULES.minMinutesInSession = 0;
  ctx.appState.currentChatId = 'p1';
  ctx.checkShowRatingPrompt();
  assert.equal(shown.length, 0);
});

test('days and messages are counted, and leaving a chat after sending is the moment to check', () => {
  const { ctx, store, shown } = load({ store: { hmbs_days_used: days(2), hmbs_messages_sent: '2' }, matches: 1 });
  ctx.window.RATING_RULES.minMinutesInSession = 0;
  ctx.noteRatingDayUsed();
  ctx.noteRatingDayUsed();
  assert.equal(JSON.parse(store.hmbs_days_used).length, 3, 'today counted once');
  ctx.appState.currentChatId = 'p1';
  ctx.noteRatingMessageSent();
  assert.equal(store.hmbs_messages_sent, '3');
  ctx.onRatingMomentLeftChat('chat');
  assert.equal(shown.length, 0);
  ctx.appState.currentChatId = null;
  ctx.onRatingMomentLeftChat('inbox');
  assert.equal(shown.length, 1);
});

test('the moments are wired in: after a match, after sending, on screen change', () => {
  assert.match(src, /if \(wasOpen && typeof checkShowRatingPrompt === 'function'\) setTimeout\(checkShowRatingPrompt, 1500\);/);
  assert.match(src, /if \(typeof noteRatingMessageSent === 'function'\) noteRatingMessageSent\(\);/);
  assert.match(src, /if \(typeof onRatingMomentLeftChat === 'function'\) onRatingMomentLeftChat\(screenId\);/);
  assert.match(src, /if \(typeof noteRatingDayUsed === 'function'\) noteRatingDayUsed\(\);/);
});
