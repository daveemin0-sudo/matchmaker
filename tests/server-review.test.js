/* Release 194, server: faults found by reading the matching and calling code end to end. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3299 });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64');
function member(uid, pub = {}, priv = {}) {
  store.set('users/' + uid, { displayName: uid, ...priv });
  store.set('public_profiles/' + uid, { active: true, displayName: uid, age: 25, gender: 'female', image: PHOTO, photos: [PHOTO], ...pub });
  state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  return { Authorization: 'Bearer tok-' + uid };
}
const gold = { isVip: true, vipLevel: 'gold', vipExpiry: { toDate: () => new Date(Date.now() + 1e9), toMillis: () => Date.now() + 1e9 } };
const swipes = (from) => [...store.entries()].filter(([k, v]) => k.startsWith('swipes/') && v.fromUserId === from);

test('hanging up reaches the other phone however many matches the caller has', async () => {
  const me = member('me');
  for (let i = 0; i < 60; i++) store.set(`matches/a${String(i).padStart(2, '0')}_me`, { users: ['me', 'a' + i] });
  member('zoe'); store.set('matches/me_zoe', { users: ['me', 'zoe'] });
  const r = await h.request('POST', '/fcm/call-ended', { toUserId: 'zoe', callId: 'c1' }, me);
  assert.equal(r.status, 200); assert.equal(r.json.success, true);
  member('stranger');
  assert.equal((await h.request('POST', '/fcm/call-ended', { toUserId: 'stranger', callId: 'c1' }, me)).status, 403);
});

test('the same like sent twice on a weak network counts once and is saved once', async () => {
  const me = member('me'); member('ada');
  const like = (action = 'like') => h.request('POST', '/swipes/record', { targetUserId: 'ada', action }, me);
  const first = await like(), again = await like();
  assert.equal(again.json.success, true);
  assert.equal(again.json.swipesRemaining, first.json.swipesRemaining);
  assert.equal(swipes('me').length, 1);
  store.set('swipes/x', { fromUserId: 'ada', toUserId: 'me', action: 'like' });
  assert.equal((await like()).json.matched, true, 'a retry still finds the match');
});

test('likes you: photos are links, and closed accounts are not counted', async () => {
  const me = member('me', {}, gold); member('ada'); member('gone', { active: false });
  for (const u of ['ada', 'gone', 'deleted']) store.set('swipes/' + u, { fromUserId: u, toUserId: 'me', action: 'like' });
  let r = await h.request('GET', '/likes/received', undefined, me);
  assert.equal(r.json.count, 1);
  assert.match(r.json.likes[0].image, /\/profile-photo\/ada\/[0-9a-f]{24}\.jpg$/);
  assert.doesNotMatch(JSON.stringify(r.json), /data:image/);
  store.set('users/me', { displayName: 'me' });
  r = await h.request('GET', '/likes/received', undefined, me);
  assert.equal(r.json.locked, true);
  assert.equal(r.json.count, 1, 'the number shown before paying is the number they will see');
});

test('Discover suits both people: nobody is shown to someone they don\'t want to meet', async () => {
  const me = member('me', { gender: 'male' }, { interestedIn: 'women' });
  member('both', {}, { interestedIn: 'everyone' }); member('men', {}, { interestedIn: 'men' }); member('unsaid');
  member('women', {}, { interestedIn: 'women' }); member('likedme', {}, { interestedIn: 'women' });
  store.set('swipes/l', { fromUserId: 'likedme', toUserId: 'me', action: 'like' });
  const r = await h.request('GET', '/discovery?interestedIn=women', undefined, me);
  assert.deepEqual(r.json.users.map(u => u.id).sort(), ['both', 'likedme', 'men', 'unsaid']);
  assert.doesNotMatch(JSON.stringify(r.json), /interestedIn/, 'who someone wants to meet stays private');
});
