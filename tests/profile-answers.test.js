/* The optional Edit profile answers (looking for, work, education, exercise, drinking, smoking,
 * prompt) are published to the public profile so other members see them, cleaned first, and
 * removed again when the person clears them. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3233 });
const { store, state } = h;

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const PHOTO = 'https://firebasestorage.googleapis.com/v0/b/x/o/ada.jpg';
const adaDoc = (extra = {}) => ({
  id: 'ada', name: 'Ada', displayName: 'Ada', age: 27, gender: 'Female', bio: 'Hi there', accountStatus: 'active',
  image: PHOTO, photos: [PHOTO], ...extra,
});

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('profile sync publishes the edit profile answers', async () => {
  store.set('users/ada', adaDoc({
    intent: 'long-term dating', occupation: 'IT support', education: 'Aptech', workout: 'Occasionally active',
    drinking: 'Rarely', smoking: 'Non-smoker', prompts: [{ question: 'The key to my heart is...', answer: 'Honesty <3' }],
  }));
  const r = await h.request('POST', '/profiles/sync', {}, asUser('ada'));
  assert.equal(r.status, 200);
  const pub = store.get('public_profiles/ada');
  assert.equal(pub.intent, 'long-term dating');
  assert.equal(pub.occupation, 'IT support');
  assert.equal(pub.education, 'Aptech');
  assert.equal(pub.workout, 'Occasionally active');
  assert.equal(pub.drinking, 'Rarely');
  assert.equal(pub.smoking, 'Non-smoker');
  assert.deepEqual(pub.prompts, [{ question: 'The key to my heart is...', answer: 'Honesty <3' }]);
});

test('answers are cleaned: plain short text only, no other types, at most three prompts', async () => {
  store.set('users/ada', adaDoc({
    occupation: '  Nurse\n\n at\tUCH  ' + 'x'.repeat(200), education: { evil: true }, smoking: 42, drinking: ['a'],
    intent: 'friendship', lifestyle: { workout: 'Active (Gym & Sports)' },
    prompts: [{ question: 'Q1', answer: 'A1' }, { question: 'Q2', answer: '' }, 'junk', null,
      { question: 'Q3', answer: 'A3' }, { question: 'Q4', answer: 'A4' }, { question: 'Q5', answer: 'A5' }],
    secretNote: 'never published',
  }));
  await h.request('POST', '/profiles/sync', {}, asUser('ada'));
  const pub = store.get('public_profiles/ada');
  assert.equal(pub.occupation.startsWith('Nurse at UCH'), true);
  assert.equal(pub.occupation.length, 60);
  assert.equal(pub.education, '');
  assert.equal(pub.smoking, '');
  assert.equal(pub.drinking, '');
  assert.equal(pub.workout, 'Active (Gym & Sports)', 'older profiles kept it under lifestyle');
  assert.deepEqual(pub.prompts.map(p => p.question), ['Q1', 'Q3', 'Q4']);
  assert.equal(pub.secretNote, undefined, 'only the listed answers are published');
});

test('an answer the person clears disappears from the public profile too', async () => {
  const me = asUser('ada');
  store.set('users/ada', adaDoc({ smoking: 'Social smoker', prompts: [{ question: 'Q', answer: 'A' }] }));
  await h.request('POST', '/profiles/sync', {}, me);
  assert.equal(store.get('public_profiles/ada').smoking, 'Social smoker');
  store.set('users/ada', adaDoc({ smoking: '', prompts: [] }));
  await h.request('POST', '/profiles/sync', {}, me);
  assert.equal(store.get('public_profiles/ada').smoking, '');
  assert.deepEqual(store.get('public_profiles/ada').prompts, []);
});

test('discovery shows the answers people filled in, and leaves out the blank ones', async () => {
  store.set('public_profiles/ada', {
    id: 'ada', displayName: 'Ada', age: 27, gender: 'Female', image: PHOTO, photos: [PHOTO], active: true,
    intent: 'friendship', occupation: 'IT support', education: '', smoking: 'Non-smoker', drinking: '', workout: '',
    prompts: [{ question: 'Q', answer: 'A' }],
  });
  const r = await h.request('GET', '/discovery', undefined, asUser('viewer'));
  assert.equal(r.status, 200);
  const ada = r.json.users.find(u => u.id === 'ada');
  assert.ok(ada, 'Ada is in discovery');
  assert.equal(ada.intent, 'friendship');
  assert.equal(ada.occupation, 'IT support');
  assert.equal(ada.smoking, 'Non-smoker');
  assert.deepEqual(ada.prompts, [{ question: 'Q', answer: 'A' }]);
  assert.equal('education' in ada, false);
  assert.equal('drinking' in ada, false);
});
