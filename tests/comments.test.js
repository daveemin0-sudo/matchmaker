/* A comment on one photo or answer, sent with a like. Free. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');
const { pickAbout } = require('../webhook-server/comments');

const h = createHarness({ port: 3313 });
const { store, state } = h;
test.before(() => h.start());
test.after(() => h.stop());
const as = (uid) => ({ Authorization: 'Bearer tok-' + uid });
const PHOTO = 'https://res.cloudinary.com/demo/image/upload/ada1.jpg', PHOTO2 = 'https://res.cloudinary.com/demo/image/upload/ada2.jpg';
test.beforeEach(() => {
  h.reset();
  for (const uid of ['ada', 'tunde', 'eve']) {
    const d = { displayName: uid[0].toUpperCase() + uid.slice(1), age: 25, active: true, prompts: [{ question: 'My simple pleasures', answer: 'Warm rolls & rain' }], bio: 'I sell shoes', photos: [PHOTO, PHOTO2], image: PHOTO };
    store.set('users/' + uid, d); store.set('public_profiles/' + uid, { ...d });
    state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
    state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  }
});
const like = (who, to, extra = {}) => h.request('POST', '/swipes/record', { targetUserId: to, action: 'like', ...extra }, as(who));
const swipes = (from) => [...store.entries()].filter(([k, v]) => k.startsWith('swipes/') && v.fromUserId === from).map(([, v]) => v);
const chat = () => [...store.entries()].filter(([k]) => k.startsWith('matches/ada_tunde/messages/')).map(([, v]) => v);

test('free for everyone, and it opens the chat when they match, quoting what it was about', async () => {
  const sent = await like('tunde', 'ada', { note: 'Which bakery though?', about: { kind: 'prompt', text: 'Warm rolls & rain' } });
  assert.equal(sent.status, 200, JSON.stringify(sent.json)); assert.equal(sent.json.matched, false);
  assert.deepEqual(swipes('tunde')[0].noteAbout, { kind: 'prompt', text: 'Warm rolls & rain' });
  assert.equal(swipes('tunde')[0].priority, undefined, 'being shown first is still Platinum');
  const back = await like('ada', 'tunde', { note: 'That photo!', about: { kind: 'photo', text: PHOTO2 } });
  assert.equal(back.json.matched, true);
  const said = chat(); assert.equal(said.length, 2);
  const his = said.find(m => m.sender === 'tunde'), hers = said.find(m => m.sender === 'ada');
  assert.equal(his.text, 'Which bakery though?'); assert.equal(his.replyTo.text, 'Warm rolls & rain'); assert.equal(his.replyTo.senderName, 'Ada’s profile');
  assert.equal(hers.replyTo.imageUrl, PHOTO2); assert.ok(store.get('matches/ada_tunde').lastMessage);
  await like('ada', 'tunde', { note: 'That photo!' }); assert.equal(chat().length, 2, 'a retry adds nothing');
});

test('the same comment sent twice is one like and one comment', async () => {
  await like('tunde', 'ada', { note: 'Hello rain lover' }); await like('tunde', 'ada', { note: 'Hello rain lover' });
  assert.equal(swipes('tunde').length, 1);
  assert.equal([...store.entries()].find(([k]) => k.startsWith('swipe_daily/tunde'))[1].count, 1);
});

test('numbers, handles and insults are refused, and no like is used up', async () => {
  for (const bad of ['call me 0803 123 4567', 'my ig is adalagos', 'you be olosho', 'x'.repeat(141)]) {
    const r = await like('tunde', 'ada', { note: bad }); assert.equal(r.status, 400, bad); assert.equal(r.json.code, 'comment');
  }
  assert.equal(swipes('tunde').length, 0);
});

test('nobody can put words in their mouth: what it is about comes from their profile', async () => {
  await like('tunde', 'ada', { note: 'Really?', about: { kind: 'prompt', text: 'I hate everyone' } });
  assert.equal(swipes('tunde')[0].noteAbout, undefined);
  for (const odd of [null, 'photo', { kind: 'script', text: 'x' }, { kind: 'photo', text: 'https://evil.example/x.png' }, { kind: 'bio', text: '' }]) assert.equal(pickAbout(odd, { bio: 'hi' }, [{ key: 'k', link: PHOTO }]), null);
});

test('who sees it before a match has not changed: free members see a number, Gold sees the words', async () => {
  await like('tunde', 'ada', { note: 'Which bakery though?', about: { kind: 'bio', text: 'I sell shoes' } });
  const free = await h.request('GET', '/likes/received', undefined, as('ada'));
  assert.equal(free.json.locked, true); assert.doesNotMatch(JSON.stringify(free.json), /bakery|tunde/i);
  store.set('users/ada', { ...store.get('users/ada'), isVip: true, vipLevel: 'gold', vipExpiry: { toDate: () => new Date(Date.now() + 1e9) } });
  const gold = await h.request('GET', '/likes/received', undefined, as('ada'));
  assert.equal(gold.json.likes[0].note, 'Which bakery though?'); assert.deepEqual(gold.json.likes[0].about, { kind: 'bio', text: 'I sell shoes' });
});

test('a blocked person cannot comment, and a report keeps what was written', async () => {
  await like('tunde', 'ada', { note: 'Something unkind-ish' });
  const r = await h.request('POST', '/reports', { reportedUserId: 'tunde', reason: 'harassment' }, as('ada'));
  assert.equal(r.status, 200, JSON.stringify(r.json)); assert.equal([...store.entries()].find(([k]) => k.startsWith('reports/'))[1].likeComments[0].text, 'Something unkind-ish');
  store.set('blocks/ada_tunde', { blockedBy: 'ada', blockedUserId: 'tunde' });
  assert.equal((await like('tunde', 'ada', { note: 'Hello again' })).status, 403);
});
