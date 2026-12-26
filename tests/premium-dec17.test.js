/* Dec 17 check: likes, rewinds and plans do what the app says, plus the new paid features
 * (Super Likes every week, rewinds that last, Platinum Incognito). Real server file. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3241 });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const future = { toDate: () => new Date(Date.now() + 86400000), toMillis: () => Date.now() + 86400000 };
function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com' };
  store.set('users/' + uid, { displayName: uid, ...extra });
  store.set('public_profiles/' + uid, { displayName: uid, searchKeys: [uid], age: 25, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}
const vip = (level) => ({ isVip: true, vipExpiry: future, ...(level ? { vipLevel: level } : {}) });
const swipe = (auth, targetUserId, action = 'like', extra = {}) => h.request('POST', '/swipes/record', { targetUserId, action, ...extra }, auth);
const lagosDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const swipesBy = (uid) => [...store.entries()].filter(([k, v]) => k.startsWith('swipes/') && v.fromUserId === uid).map(([, v]) => v);
const discoveryIds = async (auth) => (await h.request('GET', '/discovery', undefined, auth)).json.users.map(u => u.id);

// ---------- Free daily limit counts likes only ----------
test('passing is always free: the daily limit counts likes only', async () => {
  const me = user('free1'); user('t1'); user('t2');
  store.set(`swipe_daily/free1_${lagosDay()}`, { uid: 'free1', count: 100 });
  assert.equal((await swipe(me, 't1', 'pass')).status, 200, 'a pass goes through at the limit');
  const like = await swipe(me, 't2', 'like');
  assert.equal(like.status, 429);
  assert.equal(like.json.limited, true);
  assert.equal(store.get(`swipe_daily/free1_${lagosDay()}`).count, 100, 'the pass was not counted');
});

test('free accounts are told how many likes are left today; members are not', async () => {
  const me = user('free2'); user('t1'); user('t2');
  let r = await swipe(me, 't1', 'like');
  assert.equal(r.json.swipesRemaining, 99);
  r = await swipe(me, 't2', 'pass');
  assert.equal(r.json.swipesRemaining, 99, 'a pass does not use a like');
  const member = user('m1', vip('plus'));
  r = await swipe(member, 't1', 'like');
  assert.equal(r.json.swipesRemaining, undefined);
});

test('swiping very fast is "slow down", never the paywall', async () => {
  const me = user('speedy', vip('gold'));
  for (let i = 0; i < 61; i++) user('p' + i);
  let last;
  for (let i = 0; i < 61; i++) last = await swipe(me, 'p' + i, 'pass');
  assert.equal(last.status, 429);
  assert.notEqual(last.json.limited, true, 'no limited flag, so no paywall for a paying member');
  assert.equal(last.json.code, 'slow_down');
});

// ---------- Super Likes ----------
test('Super Likes: 1 a week free, more on each level, enforced on the server', async () => {
  const free = user('sfree'); user('a'); user('b');
  let r = await swipe(free, 'a', 'superlike');
  assert.equal(r.status, 200);
  assert.equal(r.json.superLikesLeft, 0);
  r = await swipe(free, 'b', 'superlike');
  assert.equal(r.status, 403);
  assert.equal(r.json.code, 'superlikes_used');
  assert.ok(r.json.resetsAt > Date.now());
  assert.equal(swipesBy('sfree').length, 1, 'the refused super like was not saved');

  const gold = user('sgold', vip('gold'));
  for (let i = 0; i < 5; i++) { user('g' + i); assert.equal((await swipe(gold, 'g' + i, 'superlike')).status, 200); }
  user('g5');
  assert.equal((await swipe(gold, 'g5', 'superlike')).status, 403, 'Gold gets 5 a week');

  const allowance = await h.request('GET', '/swipes/allowance', undefined, user('splat', vip('platinum')));
  assert.equal(allowance.json.superLikes.perWeek, 10);
  assert.equal(allowance.json.superLikes.left, 10);
});

test('a Super Like is shown first in their Discover, marked "super liked"', async () => {
  const from = user('star'); const to = user('seen');
  for (const id of ['aa', 'bb', 'cc']) user(id);
  await swipe(from, 'seen', 'superlike');
  const saved = swipesBy('star')[0];
  assert.equal(saved.action, 'superlike');
  assert.equal(saved.priority, true);
  const res = await h.request('GET', '/discovery', undefined, to);
  assert.equal(res.json.users[0].id, 'star');
  assert.equal(res.json.users[0].superLiked, true);
});

// ---------- Rewinds that last ----------
test('rewind takes back a pass on the server, so they come back to Discover', async () => {
  const me = user('rw', vip('plus')); user('ada');
  await swipe(me, 'ada', 'pass');
  assert.ok(!(await discoveryIds(me)).includes('ada'));
  const r = await h.request('POST', '/swipes/undo', { targetUserId: 'ada' }, me);
  assert.equal(r.status, 200);
  assert.equal(swipesBy('rw').length, 0);
  assert.ok((await discoveryIds(me)).includes('ada'), 'ada is back after a reload');
});

test('rewind: a like cannot be taken back; free accounts get one a day, plans unlimited', async () => {
  const me = user('rwfree'); user('x'); user('y'); user('z');
  await swipe(me, 'x', 'like');
  assert.equal((await h.request('POST', '/swipes/undo', { targetUserId: 'x' }, me)).status, 409);
  await swipe(me, 'y', 'pass'); await swipe(me, 'z', 'pass');
  assert.equal((await h.request('POST', '/swipes/undo', { targetUserId: 'y' }, me)).status, 200);
  const second = await h.request('POST', '/swipes/undo', { targetUserId: 'z' }, me);
  assert.equal(second.status, 403);
  assert.equal(second.json.code, 'rewinds_used');
  let a = await h.request('GET', '/swipes/allowance', undefined, me);
  assert.deepEqual(a.json.rewinds, { unlimited: false, left: 0, perDay: 1 });

  store.set('users/rwfree', { ...store.get('users/rwfree'), ...vip('plus') });
  assert.equal((await h.request('POST', '/swipes/undo', { targetUserId: 'z' }, me)).status, 200, 'any plan: unlimited');
  a = await h.request('GET', '/swipes/allowance', undefined, me);
  assert.equal(a.json.rewinds.unlimited, true);
  assert.equal((await h.request('POST', '/swipes/undo', { targetUserId: 'nobody' }, me)).status, 404);
});

// ---------- Incognito (Platinum) ----------
test('Incognito is Platinum only, and hides you from everyone you have not liked', async () => {
  const gold = user('goldie', vip('gold'));
  assert.equal((await h.request('POST', '/incognito', { on: true }, gold)).status, 403);

  const plat = user('ghost', vip('platinum'));
  const liked = user('liked'); const stranger = user('stranger');
  await swipe(plat, 'liked', 'like');
  const on = await h.request('POST', '/incognito', { on: true }, plat);
  assert.equal(on.status, 200);
  assert.ok(store.get('public_profiles/ghost').incognitoUntil > Date.now());

  assert.ok(!(await discoveryIds(stranger)).includes('ghost'), 'hidden from Discover');
  assert.ok((await discoveryIds(liked)).includes('ghost'), 'people they liked still see them');
  const search = await h.request('GET', '/profiles/search?q=ghost', undefined, stranger);
  assert.deepEqual(search.json.users.map(u => u.id), [], 'hidden from search');
  const found = await h.request('GET', '/profiles/search?q=ghost', undefined, liked);
  assert.deepEqual(found.json.users.map(u => u.id), ['ghost']);

  await h.request('POST', '/incognito', { on: false }, plat);
  assert.ok((await discoveryIds(stranger)).includes('ghost'), 'visible again when turned off');
});

test('Incognito ends by itself when Platinum ends', async () => {
  user('lapsed', vip('platinum'));
  store.set('public_profiles/lapsed', { ...store.get('public_profiles/lapsed'), incognitoUntil: Date.now() - 1000 });
  const viewer = user('viewer');
  assert.ok((await discoveryIds(viewer)).includes('lapsed'));
});

// ---------- The app side ----------
const js = fs.readFileSync('script.js', 'utf8');
const fb = fs.readFileSync('firebase-config.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('only the daily limit opens the paywall; "slow down" and super likes have their own answers', () => {
  const rec = fb.slice(fb.indexOf('async function recordSwipeInBackend'), fb.indexOf('async function undoSwipeInBackend'));
  assert.match(rec, /res\.status === 429 && data\.limited/);
  assert.match(rec, /slowDown: true/);
  assert.match(rec, /superlikes_used/);
});

test('a like from the profile sheet is not lost when it fails', () => {
  const f = js.slice(js.indexOf('async function likeOrPassDirectly'), js.indexOf('window.likeOrPassDirectly'));
  assert.match(f, /_swipedProfileIds\.delete\(profile\.id\)/, 'they come back on failure');
  assert.match(f, /openPaywall\('swipe_limit'\)/);
});

test('a comment goes to the person it was written for, not the top Discover card', () => {
  const f = js.slice(js.indexOf('function likeWithNote'), js.indexOf('window.likeWithNote'));
  assert.match(f, /recordSwipeInBackend\(p\.id, 'like', note/);
  assert.match(f, /likeOrPassDirectly\(p, 'like', result\)/);
  assert.doesNotMatch(f, /openPaywall\('note'\)|hasVipLevel/, 'free for everyone');
  assert.doesNotMatch(f, /PROFILES_DATA\.find/, 'real profiles are found, not only demo ones');
});

test('rewind is saved on the server for signed-in people, and only takes back a pass', () => {
  const f = js.slice(js.indexOf('async function undoSwipe'), js.indexOf('function refreshStack'));
  assert.match(f, /undoSwipeInBackend\(last\.profile\.id\)/);
  assert.match(f, /last\.dir === 'right'/);
  assert.match(html, /title="Rewind your last pass"/);
});

test('Super Like button, badge and paywall reason exist', () => {
  assert.match(html, /id="superLikeBtn"[^>]*superLikeTopCard\(\)/);
  assert.match(html, /id="superLikeBadge"/);
  assert.match(html, /actionFromDetailSheet\('superlike'\)/);
  assert.match(js, /super_like: 'You’ve used this week’s Super Likes/);
  assert.match(js, /doSwipe\('right', \{ superLike: true \}\)/);
});

test('plans list what each level gets, and the Play app does not say "one-time payment"', () => {
  assert.match(js, /plus: \['Unlimited likes', 'Unlimited rewinds', '3 Super Likes a week'\]/);
  assert.match(js, /'5 Super Likes a week'/);
  assert.match(js, /'10 Super Likes a week'/);
  assert.match(js, /'Incognito: only people you like can see you'/);
  assert.match(html, /<th scope="row">Super Likes<\/th><td>1 a week<\/td><td>3 a week<\/td><td>5 a week<\/td><td>10 a week<\/td>/);
  assert.match(html, /<th scope="row">Incognito<\/th>/);
  assert.match(js, /Renews automatically through Google Play until you cancel/);
  assert.match(html, /id="toggleIncognito"/);
});

test('members see when their plan ends, and a plan with no end date is not treated as active', () => {
  assert.match(js, /function membershipUntilText/);
  assert.match(js, /appState\.isVip = Boolean\(uData\.isVip && vipExpiryMs > Date\.now\(\)\)/);
  assert.doesNotMatch(fb, /!expiryMs \|\| expiryMs > Date\.now\(\)/);
});

test('no prices changed', () => {
  const server = fs.readFileSync('webhook-server/index.js', 'utf8');
  const plans = server.slice(server.indexOf('const VIP_PLANS = {'), server.indexOf('const VIP_RANK'));
  const prices = Object.fromEntries([...plans.matchAll(/(\d+): \{ name: '[^']+', amount: (\d+)/g)].map(m => [m[1], Number(m[2])]));
  assert.deepEqual(prices, { 1: 1500, 2: 4500, 3: 10500, 11: 1000, 12: 3000, 13: 7500, 21: 2500, 22: 7500, 23: 18000 });
});
