/* Release 209: who comes first on Discover (webhook-server/ranking.js), Super Likes from far away,
   likes that came after a pass, and cards that stay when a load fails. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ranking = require('../webhook-server/ranking');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const DAY = 864e5, NOW = Date.parse('2027-01-01T12:00:00Z');
const full = { photos: ['a', 'b', 'c'], bio: 'I cook and I dance on Sundays.', interests: ['Music', 'Food'], age: 27, intent: 'relationship' };
const me = { id: 'me', interests: ['music', 'food', 'travel'], intent: 'marriage' };
const order = (people, viewer = me, now = NOW) => ranking.rank(viewer, people, now).map(p => p.id);
// Over many pairs of ids, so the daily shuffle can't decide a test by luck.
const wins = (a, b, viewer = me) => { let n = 0; for (let i = 0; i < 200; i++) if (order([{ ...b, id: 'b' + i }, { ...a, id: 'a' + i }], viewer)[0][0] === 'a') n++; return n; };

test('people who are around, near, alike and worth reading come first; nobody is dropped', () => {
  const base = { profile: full, distanceKm: 10, activeMs: NOW - 2 * 36e5 };
  assert.equal(wins(base, { ...base, activeMs: NOW - 40 * DAY }), 200, 'here today before gone for weeks');
  assert.ok(wins(base, { ...base, distanceKm: 120 }) >= 195, 'near before far');
  assert.ok(wins(base, { ...base, profile: { photos: ['a'], age: 27 } }) === 200, 'a full profile before an empty one');
  assert.ok(wins({ ...base, likedYou: true }, base) >= 190); assert.equal(wins({ ...base, passedYou: true }, base), 0);
  assert.ok(wins({ ...base, seenBefore: true }, base) <= 10, 'new faces before ones you passed');
  assert.ok(wins({ ...base, joinedMs: NOW - DAY }, base) >= 185, 'new members get a lift');
  assert.equal(ranking.isNew(NOW - 6 * DAY, NOW), true); assert.equal(ranking.isNew(NOW - 8 * DAY, NOW), false); assert.equal(ranking.isNew(0, NOW), false);
  const many = Array.from({ length: 300 }, (_, i) => ({ ...base, id: 'p' + i, distanceKm: i % 3 ? i : undefined }));
  assert.equal(new Set(order(many)).size, 300);
});

test('hiding last seen never costs anyone: it counts as average', () => {
  const at = (activeMs) => ranking.score(me, { id: 'x', profile: full, distanceKm: 10, activeMs }, NOW);
  assert.ok(at(0) > at(NOW - 8 * DAY) && at(0) < at(NOW - DAY / 2));
});

test('the order holds all day, changes the next day, and differs between members', () => {
  const people = Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, profile: full, distanceKm: 10, activeMs: NOW - 36e5 }));
  assert.deepEqual(order(people), order(people.slice().reverse(), me, NOW + 36e5 * 5));
  assert.notDeepEqual(order(people), order(people, me, NOW + DAY)); assert.notDeepEqual(order(people), order(people, { ...me, id: 'you' }));
});

test('what someone likes counts once there is enough of it', () => {
  const liked = (n) => Array.from({ length: n }, (_, i) => ({ interests: ['Gaming', i % 2 ? 'Anime' : 'Food'], age: 24 + (i % 3) }));
  assert.equal(ranking.tasteFrom(liked(4)), null);
  const taste = ranking.tasteFrom(liked(8)), plain = { id: 'me' };
  assert.equal(taste.age, 25);
  const gamer = { profile: { ...full, interests: ['gaming'], age: 25 } }, other = { profile: { ...full, interests: ['golf'], age: 45 } };
  assert.ok(wins(gamer, other, { ...plain, taste }) >= 170); assert.ok(wins(gamer, other, plain) < 140);
});

test('older words for what they want mean the same as today’s', () => {
  const src = read('script.js'), at = src.indexOf('const INTENT_ALIASES'), ctx = vm.createContext({});
  vm.runInContext(src.slice(at, src.indexOf('};', at) + 2) + '\nthis.a = INTENT_ALIASES;', ctx);
  for (const [old, now] of Object.entries(ctx.a)) assert.equal(ranking.intentKey(old), now, old);
  assert.equal(ranking.intentKey('Marriage'), 'marriage'); assert.equal(ranking.intentKey('all'), '');
});

// ---- The real server ----
const { createHarness } = require('./helpers/backend-harness');
const h = createHarness({ port: 3347 });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
const as = (uid) => { state.idTokens['t_' + uid] = { uid, email: uid + '@example.com' }; state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false }; return { Authorization: 'Bearer t_' + uid }; };
const person = (id, extra = {}) => store.set('public_profiles/' + id, { id, displayName: id, age: 27, gender: 'Female', image: 'https://e/p.jpg', active: true, ...extra });
const ago = (days) => ({ toMillis: () => Date.now() - days * DAY });
const discover = async (uid, qs = '') => (await h.request('GET', '/discovery?' + qs, undefined, as(uid))).json.users.map(u => u.id);

test('Discover puts people who are around first, whatever their id', async () => {
  for (const id of ['aa', 'bb', 'zz']) person(id, { bio: 'Hello, I like to cook at home.', photos: ['https://e/1.jpg', 'https://e/2.jpg', 'https://e/3.jpg'] });
  store.set('presence/aa', { lastSeen: ago(60) }); store.set('presence/bb', { lastSeen: ago(50) }); store.set('presence/zz', { lastSeen: ago(0.1) });
  const r = await discover('viewer1');
  assert.equal(r[0], 'zz'); assert.deepEqual(r.slice().sort(), ['aa', 'bb', 'zz']);
});

test('a Super Like comes first even from past the distance limit; old answered ones never hide it', async () => {
  const lagos = 'lat=6.45&lng=3.4';
  person('near'); person('far'); store.set('user_geo/near', { lat: 6.46, lng: 3.41 }); store.set('user_geo/far', { lat: 9.07, lng: 7.4 });
  for (let i = 0; i < 40; i++) { person('old' + i); store.set('swipes/o' + i, { fromUserId: 'old' + i, toUserId: 'me', action: 'superlike', priority: true, timestamp: ago(3) }); store.set('swipes/m' + i, { fromUserId: 'me', toUserId: 'old' + i, action: 'like', timestamp: ago(2) }); }
  store.set('swipes/new', { fromUserId: 'far', toUserId: 'me', action: 'superlike', priority: true, timestamp: ago(0.1) });
  const res = await h.request('GET', `/discovery?${lagos}&maxDistance=50`, undefined, as('me'));
  assert.deepEqual(res.json.users.map(u => u.id), ['far', 'near']);
  assert.equal(res.json.users[0].superLiked, true); assert.equal(res.json.users[0].beyondLimit, true, 'so the phone keeps the card');
});

test('"Looking for" is filled from everyone on the server; people who never said still show', async () => {
  person('serious', { intent: 'relationship' }); person('friend', { intent: 'friends' }); person('quiet');
  assert.deepEqual((await discover('me', 'intent=friendship')).sort(), ['friend', 'quiet']);
  assert.equal((await discover('me')).length, 3);
});

test('likes you: a like that came after you passed them counts; one from before does not', async () => {
  store.set('users/gold', { isVip: true, vipLevel: 'gold', vipExpiry: { toDate: () => new Date(Date.now() + DAY), toMillis: () => Date.now() + DAY } });
  const swipe = (id, from, to, action, days, extra = {}) => store.set('swipes/' + id, { fromUserId: from, toUserId: to, action, timestamp: ago(days), ...extra });
  for (const p of ['later', 'before', 'ended', 'plain']) person(p);
  swipe('1', 'gold', 'later', 'pass', 10); swipe('2', 'later', 'gold', 'like', 1);
  swipe('3', 'before', 'gold', 'like', 12); swipe('4', 'gold', 'before', 'pass', 10);
  swipe('5', 'gold', 'ended', 'pass', 10, { unmatched: true }); swipe('6', 'ended', 'gold', 'like', 1);
  swipe('7', 'plain', 'gold', 'like', 2);
  const r = (await h.request('GET', '/likes/received', undefined, as('gold'))).json;
  assert.deepEqual(r.likes.map(l => l.id), ['later', 'plain']); assert.equal(r.count, 2);
});

test('with more members than one read, everyone can still be reached', async () => {
  for (let i = 0; i < 950; i++) person('k' + String(i).padStart(4, '0'));
  await discover('a1'); // the server learns there is more than one page
  for (const viewer of ['a1', 'b2', 'c3']) {
    const seen = new Set();
    for (let round = 0; round < 20 && seen.size < 950; round++) for (const id of await discover(viewer, 'limit=60')) { assert.ok(!seen.has(id), 'nobody twice'); seen.add(id); store.set(`swipes/${viewer}_${id}`, { fromUserId: viewer, toUserId: id, action: 'like', timestamp: ago(0) }); }
    assert.equal(seen.size, 950, viewer);
  }
});

// ---- The app ----
const js = read('script.js');
const pick = (name) => { const at = js.search(new RegExp(`(?:async )?function ${name}\\(`)); let i = js.indexOf(') {', at) + 2, d = 0; for (; i < js.length; i++) { if (js[i] === '{') d++; else if (js[i] === '}' && --d === 0) break; } return js.slice(at, i + 1); };

test('a load that fails keeps the people already on Discover; a real empty answer clears them', async () => {
  let why = {}, fresh = [], applied = 0;
  const ctx = vm.createContext({ window: { _masterDiscoveryPool: [{ id: 'a' }, { id: 'b' }] }, profileStack: [{ id: 'a' }, { id: 'b' }], fbAuth: { currentUser: {} }, _discoveryLoading: null, _discoveryAgain: false,
    isRealUserLoggedIn: () => true, shareAgeRange() {}, keepKnownDistances: (x) => x, applyDiscoveryFilters: () => { applied++; }, Date });
  ctx.fetchRealUsersFromFirestore = async () => { ctx.window._discoveryWhy = why; return fresh; };
  vm.runInContext(pick('loadProfilesForDiscovery') + '\nthis.load = loadProfilesForDiscovery;', ctx);
  why = { failed: 'offline' }; await ctx.load();
  assert.equal(ctx.window._masterDiscoveryPool.length, 2); assert.equal(applied, 1); assert.equal(ctx.window._discoveryLoadedAt, undefined);
  why = {}; await ctx.load();
  assert.equal(ctx.window._masterDiscoveryPool.length, 0); assert.ok(ctx.window._discoveryLoadedAt);
  why = { failed: 'offline' }; fresh = []; await ctx.load(); assert.equal(ctx.window._masterDiscoveryPool.length, 0);
});

test('someone blocked never comes back from the people kept on the phone, and Reset doesn’t bring back people already answered', () => {
  const ctx = vm.createContext({ window: { _masterDiscoveryPool: ['a', 'b', 'c'].map(id => ({ id, age: 25 })), _swipedProfileIds: new Set(['b']) }, settings: {}, DISCOVERY_DEFAULTS: { minAge: 18, maxAge: 50, maxDistance: 80 }, profileStack: [], currentUser: {}, appState: {}, fbAuth: { currentUser: { uid: 'me' } },
    isRealUserLoggedIn: () => true, isContactBlocked: (id) => id === 'a', profileDistanceKm: () => NaN, saveDiscoveryCache() {}, updateFilterActiveDot() {}, updateEmptyStateFeedback() {}, renderCardStack() {} });
  vm.runInContext(pick('applyDiscoveryFilters') + '\nthis.apply = applyDiscoveryFilters;', ctx);
  ctx.apply({ keepTop: true });
  assert.equal(ctx.profileStack.map(p => p.id).join(), 'c');
  assert.match(pick('resetDiscoveryFilters'), /!isRealUserLoggedIn\(\)\) window\._swipedProfileIds\.clear\(\)/);
});

test('answering someone in Likes you takes them off Discover, and puts them back if it was not saved', async () => {
  const run = async (result) => {
    const ctx = vm.createContext({ window: {}, _likesYou: { likes: [{ id: 'ada', name: 'Ada' }], count: 1 }, profileStack: [{ id: 'x' }, { id: 'ada' }, { id: 'y' }], renderLikesYou() {}, renderCardStack() {}, recordSwipeInBackend: async () => result, openPaywall() {}, triggerMatchPopup() {}, setTimeout() {} });
    vm.runInContext(pick('answerLiker') + '\nthis.answer = answerLiker;', ctx);
    await ctx.answer('ada', false);
    return [ctx.profileStack.map(p => p.id).join(), ctx.window._swipedProfileIds.has('ada'), ctx._likesYou.likes.length];
  };
  assert.deepEqual(await run({ success: true }), ['x,y', true, 0]);
  assert.deepEqual(await run({ success: false }), ['x,ada,y', false, 1]);
});

test('a member’s card says their town from the server, once, and who is new here', () => {
  const at = js.indexOf('const CARD_INTENTS'), ctx = vm.createContext({ escHtml: String, normalizeIntent: (v) => v || '', getDynamicProfileDistance: (p) => p.badge || '' });
  vm.runInContext(js.slice(at, js.indexOf('\n}', js.indexOf('function cardMetaLine')) + 2) + '\nthis.meta = (p) => cardMetaLine(p).replace(/<[^>]+>/g, "");', ctx);
  assert.equal(ctx.meta({ city: '📍 Ibadan, Oyo', badge: '4 km away', intent: 'marriage' }), 'Ibadan · Marriage');
  assert.equal(ctx.meta({ city: 'Ibadan, Oyo', badge: 'Ibadan' }), ''); assert.equal(ctx.meta({ city: 'Ibadan', isNew: true, badge: '4 km away' }), 'New here · Ibadan');
  assert.match(pick('cardSignature'), /p\.city \|\| p\.location, Boolean\(p\.isNew\)/, 'the card is drawn again when these arrive');
});
