/* Plus / Gold / Platinum: what each level unlocks, enforced on the server. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3198 });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const future = { toDate: () => new Date(Date.now() + 86400000), toMillis: () => Date.now() + 86400000 };
function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com' };
  store.set('users/' + uid, { displayName: uid, ...extra });
  store.set('public_profiles/' + uid, { displayName: uid, age: 25, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}
const vip = (level) => ({ isVip: true, vipExpiry: future, ...(level ? { vipLevel: level } : {}) });

test('likes you: everyone sees the count, only Gold and Platinum see who', async () => {
  const free = user('me');
  user('ada'); user('bola');
  store.set('swipes/s1', { fromUserId: 'ada', toUserId: 'me', action: 'like' });
  store.set('swipes/s2', { fromUserId: 'bola', toUserId: 'me', action: 'superlike' });
  let r = await h.request('GET', '/likes/received', undefined, free);
  assert.equal(r.json.count, 2);
  assert.equal(r.json.locked, true);
  assert.deepEqual(r.json.likes, []);

  store.set('users/me', { ...store.get('users/me'), ...vip('plus') });
  r = await h.request('GET', '/likes/received', undefined, free);
  assert.equal(r.json.locked, true, 'Plus does not include who liked you');

  store.set('users/me', { ...store.get('users/me'), ...vip('gold') });
  r = await h.request('GET', '/likes/received', undefined, free);
  assert.equal(r.json.locked, false);
  assert.deepEqual(r.json.likes.map(l => l.id).sort(), ['ada', 'bola']);
});

test('likes you: people I already answered or blocked are not listed', async () => {
  const me = user('me', vip());
  user('ada'); user('bola');
  store.set('swipes/s1', { fromUserId: 'ada', toUserId: 'me', action: 'like' });
  store.set('swipes/s2', { fromUserId: 'bola', toUserId: 'me', action: 'like' });
  store.set('swipes/s3', { fromUserId: 'me', toUserId: 'ada', action: 'pass' });
  store.set('blocks/me_bola', { blockedBy: 'me', blockedUserId: 'bola' });
  const r = await h.request('GET', '/likes/received', undefined, me);
  assert.equal(r.json.count, 0);
});

test('boost: Gold and up, once a week, puts the profile in front for 30 minutes', async () => {
  const plus = user('p', vip('plus'));
  assert.equal((await h.request('POST', '/boost', {}, plus)).status, 403);
  const gold = user('g', vip('gold'));
  const r = await h.request('POST', '/boost', {}, gold);
  assert.equal(r.status, 200);
  assert.ok(r.json.boostedUntil > Date.now() + 29 * 60000);
  assert.ok(store.get('public_profiles/g').boostedUntil);
  // still active: no second boost used
  store.set('users/g', { ...store.get('users/g'), boostedUntil: { toMillis: () => Date.now() - 1 } });
  const again = await h.request('POST', '/boost', {}, gold);
  assert.equal(again.status, 429);
  assert.equal(again.json.code, 'boost_used');
});

test('a note with a like is Platinum only, and Platinum likes come first in Discover with the note', async () => {
  const gold = user('g', vip('gold'));
  user('t');
  const refused = await h.request('POST', '/swipes/record', { targetUserId: 't', action: 'like', note: 'Hi!' }, gold);
  assert.equal(refused.status, 403);
  assert.equal(refused.json.code, 'platinum_required');

  const plat = user('zz_plat', vip('platinum'));
  const ok = await h.request('POST', '/swipes/record', { targetUserId: 't', action: 'like', note: '  Love your smile  ' }, plat);
  assert.equal(ok.status, 200);
  const sw = [...store.entries()].find(([k, v]) => k.startsWith('swipes/') && v.fromUserId === 'zz_plat')[1];
  assert.equal(sw.priority, true);
  assert.equal(sw.note, 'Love your smile');

  // many others exist, but the Platinum liker is first in t's Discover, with the note
  for (let i = 0; i < 5; i++) user('a' + i);
  state.idTokens.tok_t = { uid: 't' };
  const disc = await h.request('GET', '/discovery?limit=3', undefined, { Authorization: 'Bearer tok_t' });
  assert.equal(disc.json.users[0].id, 'zz_plat');
  assert.equal(disc.json.users[0].likeNote, 'Love your smile');
  assert.equal(disc.json.users[0].priorityLike, true);
});

test('paying for a level records it; members from before the levels are Gold', async () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'webhook-server', 'index.js'), 'utf8');
  assert.match(src, /const level = plan\.level \|\| 'gold';/);
  assert.match(src, /return VIP_RANK\[userData\.vipLevel\] \? userData\.vipLevel : 'gold';/);
});
