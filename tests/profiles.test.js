/* Release 215: fuller profiles (height, languages, children), photos in their own order, and ages that
   suit both people in Discover. */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const fs = require('node:fs'), path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');
const ranking = require('../webhook-server/ranking');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('script.js'), html = read('index.html');
const between = (a, b) => { const i = js.indexOf(a); assert.ok(i >= 0, a); return js.slice(i, js.indexOf(b, i)); };
const h = createHarness({ port: 3393 }), { store, state } = h;
test.before(() => h.start());
test.after(() => h.stop());
test.beforeEach(() => h.reset());
const as = (uid) => { state.idTokens['t_' + uid] = { uid, email: uid + '@example.com' }; state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false }; return { Authorization: 'Bearer t_' + uid }; };
const PHOTO = 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d';
const person = (id, pub = {}, acct = {}) => { store.set('public_profiles/' + id, { id, displayName: id, age: 30, gender: 'Female', image: PHOTO, photos: [PHOTO], active: true, ...pub }); store.set('users/' + id, { id, interestedIn: 'everyone', ...acct }); };

test('height, languages and children are published, short and plain, and go out in Discover', async () => {
  const auth = as('ada');
  store.set('users/ada', { id: 'ada', name: 'Ada', age: 30, gender: 'Female', accountStatus: 'active', image: PHOTO, photos: [PHOTO], height: '5\'7" (170 cm)', languages: 'English, Yoruba', children: 'No children yet', familyPlans: 'Want children' + 'x'.repeat(200) });
  assert.equal((await h.request('POST', '/profiles/sync', {}, auth)).status, 200);
  const pub = store.get('public_profiles/ada');
  assert.equal(pub.height, '5\'7" (170 cm)'); assert.equal(pub.languages, 'English, Yoruba'); assert.equal(pub.children, 'No children yet'); assert.equal(pub.familyPlans.length, 30);
  person('bola', { gender: 'Male' });
  const seen = (await h.request('GET', '/discovery?minAge=18&maxAge=80', undefined, as('bola'))).json.users;
  assert.equal(seen.find((u) => u.id === 'ada').languages, 'English, Yoruba');
  for (const key of ['height', 'languages', 'children', 'familyPlans']) {
    assert.equal(read('firebase-config.js').split(`'${key}'`).length, 4, key + ' reaches chats, matches and a phone that missed it');
    assert.match(between('function openLikerProfile', '\n}'), new RegExp(`${key}: l\\.${key}`));
  }
});

test('someone who asked for other ages comes last, not never; choosing none changes nothing', async () => {
  person('me', { gender: 'Male', age: 45 });
  person('young_only', { bio: 'x'.repeat(80), interests: ['Music'] }, { ageWants: { min: 20, max: 35 } });
  person('any_age'); person('to_the_end', {}, { ageWants: { min: 40, max: 80 } });
  const get = async () => (await h.request('GET', '/discovery?minAge=18&maxAge=80', undefined, as('me'))).json.users.map((u) => u.id);
  const order = await get();
  assert.equal(order.length, 3); assert.equal(order[2], 'young_only');
  const p = (more) => ({ id: 'x', profile: { age: 30 }, ...more }), pts = (more) => ranking.score({ id: 'me' }, p(more));
  assert.ok(pts({ outsideAges: true }) < pts({ passedYou: true, seenBefore: true }));
  assert.equal(pts({ outsideAges: true, likedYou: true }), pts({ likedYou: true }), 'they liked you: their range no longer matters');
});

test('the phone sends the chosen ages once, and never the range everyone starts with', async () => {
  const sent = [], mem = {};
  const ctx = vm.createContext({ fbAuth: { currentUser: { uid: 'ada' } }, settings: { minAge: 18, maxAge: 50 }, DISCOVERY_DEFAULTS: { minAge: 18, maxAge: 50 }, localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, fbDb: { collection: () => ({ doc: () => ({ set: async (d) => { sent.push(JSON.parse(JSON.stringify(d.ageWants))); } }) }) } });
  vm.runInContext(between('function shareAgeRange()', 'async function loadProfilesForDiscovery') + 'this.go = shareAgeRange;', ctx);
  const go = async (min, max) => { ctx.settings = { minAge: min, maxAge: max }; ctx.go(); await new Promise((r) => setTimeout(r, 2)); };
  await go(18, 50); assert.equal(sent.length, 0);
  await go(25, 35); await go(25, 35); assert.deepEqual(sent, [{ min: 25, max: 35 }]);
  await go(18, 50); assert.equal(sent[1], null, 'back to the start: no longer a choice');
});

const photos = (list) => {
  const ctx = vm.createContext({ saved: [], currentUser: { photos: list.slice(), image: list[0] }, saveToStorage() {}, renderProfileScreen() {}, _renderEditPhotoSlot() {}, haptic() {} });
  ctx._syncEditPhotosToCloud = () => ctx.saved.push(ctx.currentUser.photos.slice());
  vm.runInContext(`var _editProfilePhotos = ${JSON.stringify([0, 1, 2, 3, 4, 5].map((i) => list[i] || null))};` + between('function setEditPhotos(', '// A photo that\'s there'), ctx);
  return ctx;
};
test('photos move, the first is always the main one, and no gap is left', () => {
  const p = photos(['a', 'b', 'c']);
  p.moveEditPhoto(2, 0); assert.deepEqual([...p.currentUser.photos], ['c', 'a', 'b']); assert.equal(p.currentUser.image, 'c'); assert.equal(p.currentUser.avatar, 'c');
  p.moveEditPhoto(0, 1); assert.deepEqual([...p.currentUser.photos], ['a', 'c', 'b']);
  p.moveEditPhoto(0, -1); p.moveEditPhoto(2, 3); p.moveEditPhoto(4, 0); assert.equal(p.saved.length, 2, 'nowhere to go: nothing saved');
  p.setEditPhotos([null, 'c', 'b']); assert.equal(p.currentUser.image, 'c'); assert.deepEqual([...p._editProfilePhotos], ['c', 'b', null, null, null, null]);
  assert.match(between('function _syncEditPhotosToCloud', '\n}'), /\.set\(\{[\s\S]*\.then\(\(\) => \(added \? hostProfilePhotos/, 'saved before the server is asked to publish');
  assert.match(between('function triggerEditPhotoSlot', '\n}'), /openEditPhotoMenu\(slotIndex\); return;/);
});

test('what two people have in common includes their languages and wanting children, never English', () => {
  const ctx = vm.createContext({ stripEmoji: (s) => String(s), joinList: (l) => l.join(' and '), normalizeIntent: () => '', INTENT_LABELS: {}, promptIcebreaker: () => '' });
  vm.runInContext(between('function calculateCompatibility', '\n}\n') + '\n}\nthis.go = calculateCompatibility;', ctx);
  const both = (a, b) => [...ctx.go(a, b).reasons];
  assert.deepEqual(both({ languages: 'English, Yoruba, Pidgin' }, { languages: 'English, Yoruba' }), ['You both speak Yoruba']);
  assert.deepEqual(both({ languages: 'English' }, { languages: 'English' }), []);
  assert.deepEqual(both({ familyPlans: 'Want children' }, { familyPlans: 'Want children' }), ['You both want children']);
  assert.deepEqual(both({ familyPlans: 'Don’t want children' }, { familyPlans: 'Want children' }), []);
  assert.doesNotThrow(() => ctx.go({}, { languages: undefined }));
});

test('the form holds every new answer, and its warning is true', () => {
  for (const id of ['editHeight', 'editLanguages', 'editChildren', 'editFamilyPlans', 'editLanguageChips']) assert.equal(html.split(`id="${id}"`).length, 2, id);
  const ctx = vm.createContext({}); vm.runInContext(between('function heightLabel', 'function fillHeights') + 'this.h = heightLabel;', ctx);
  assert.equal(ctx.h(170), '5\'7" (170 cm)'); assert.equal(ctx.h(183), '6\'0" (183 cm)'); assert.equal(ctx.h(182), '6\'0" (182 cm)');
  assert.doesNotMatch(between('const _editNow = ', '\n'), /Photos/); assert.match(js, /Your photos are already saved\./);
});
