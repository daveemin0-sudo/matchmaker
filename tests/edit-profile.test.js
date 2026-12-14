/* Edit profile: answers typed into the form survive the profile screen being redrawn while the
 * form is open, and saved answers reach the account so they come back after a reinstall.
 * Runs the real functions from script.js against a small fake page. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync('script.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

// The source of one top-level function, up to the next top-level declaration.
function fnSource(name) {
  const start = js.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const next = js.slice(start + 1).search(/\n(?:async function |function |let |const |var |window\.)/);
  return js.slice(start, start + 1 + next);
}

const FORM_IDS = ['editName', 'editAge', 'editGender', 'editLocation', 'editBio', 'editInterests',
  'editIntent', 'editOccupation', 'editEducation', 'editWorkout', 'editDrinking', 'editSmoking',
  'editPromptQ1', 'editPromptA1'];

function makePage(user) {
  const els = {};
  // Like a real input, .value is always text.
  for (const id of FORM_IDS) {
    let v = '';
    els[id] = { id, get value() { return v; }, set value(x) { v = String(x); }, setAttribute() {}, removeAttribute() {}, focus() {} };
  }
  const writes = [];
  const toasts = [];
  const syncs = [];
  const ctx = {
    console,
    currentUser: user,
    document: {
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      body: { style: {}, classList: { add() {}, remove() {} } },
    },
    window: {},
    localStorage: { getItem: () => null, setItem() {} },
    renderEditInterestChips() {},
    renderVerificationStatus() {},
    saveToStorage() {},
    showToast: (msg, type) => toasts.push({ msg, type }),
    closeEditProfileModal() {},
    syncPublicProfileToFirestore: (fields) => { syncs.push({ fields, afterWrite: writes.length }); return Promise.resolve(true); },
    escHtml: (s) => String(s), safeCssUrl: (s) => String(s), mediaUrl: (s) => s, tagLabel: (s) => s,
    fbAuth: { currentUser: { uid: 'ada' } },
    fbDb: { collection: () => ({ doc: () => ({ set: (data, opts) => { writes.push({ data, opts }); return Promise.resolve(); } }) }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TIME' } } },
    _editProfilePhotos: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg', null, null, null],
  };
  vm.createContext(ctx);
  vm.runInContext([
    "const DEFAULT_PROFILE_PROMPT = 'My ideal Sunday looks like...';",
    js.slice(js.indexOf('const INTENT_LABELS = {'), js.indexOf('const EMOJI_RE')),
    fnSource('profileStrength'), fnSource('fillEditProfileForm'), fnSource('renderProfileScreen'), fnSource('saveProfile'),
  ].join('\n'), ctx);
  ctx.renderProfileScreen = vm.runInContext('renderProfileScreen', ctx);
  return { ctx, els, writes, toasts, syncs, run: (code) => vm.runInContext(code, ctx) };
}

const baseUser = () => ({
  id: 'ada', name: 'Ada', age: 27, gender: 'Female', location: 'Ibadan', bio: 'I like long walks and good jollof.',
  interests: ['music', 'travel'], photos: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg'],
  image: 'https://example.com/a.jpg', voiceIntro: { duration: '0:12', durationSeconds: 12 },
});

const ANSWERS = {
  editIntent: 'relationship', editOccupation: 'IT support', editEducation: 'Aptech',
  editWorkout: 'Occasionally active', editDrinking: 'Rarely', editSmoking: 'Non-smoker',
  editPromptQ1: 'The key to my heart is...', editPromptA1: 'Honesty.',
};

test('unsaved answers stay in the form when the profile screen is redrawn while it is open', () => {
  const page = makePage(baseUser());
  page.run('fillEditProfileForm()');
  for (const [id, v] of Object.entries(ANSWERS)) page.els[id].value = v;
  page.els.editBio.value = 'A new bio I have not saved yet.';
  // A photo upload, a voice intro or the session restoring all redraw the profile screen.
  page.run('renderProfileScreen()');
  for (const [id, v] of Object.entries(ANSWERS)) assert.equal(page.els[id].value, v, `${id} kept`);
  assert.equal(page.els.editBio.value, 'A new bio I have not saved yet.');
});

test('the profile screen never writes into the edit form', () => {
  const fn = fnSource('renderProfileScreen');
  for (const id of FORM_IDS) {
    assert.doesNotMatch(fn, new RegExp(`getElementById\\('${id}'\\)`), `renderProfileScreen leaves #${id} alone`);
  }
  assert.match(fnSource('openEditProfileModal'), /fillEditProfileForm\(\)/, 'the form is filled when it opens');
});

test('saving sends every answer to the account, and a fresh install fills the form and reaches 100%', () => {
  const page = makePage(baseUser());
  page.run('fillEditProfileForm()');
  for (const [id, v] of Object.entries(ANSWERS)) page.els[id].value = v;
  page.run('saveProfile()');
  assert.equal(page.writes.length, 1);
  const saved = page.writes[0].data;
  assert.equal(page.writes[0].opts.merge, true, 'merged into the account, nothing else removed');
  assert.equal(saved.intent, 'relationship');
  assert.equal(saved.occupation, 'IT support');
  assert.equal(saved.education, 'Aptech');
  assert.equal(saved.workout, 'Occasionally active');
  assert.equal(saved.drinking, 'Rarely');
  assert.equal(saved.smoking, 'Non-smoker');
  assert.deepEqual(JSON.parse(JSON.stringify(saved.prompts)), [{ question: 'The key to my heart is...', answer: 'Honesty.' }]);

  // Reinstall: nothing on the phone, the profile comes only from the account document.
  const fresh = makePage({ ...baseUser(), ...JSON.parse(JSON.stringify(saved)) });
  fresh.run('fillEditProfileForm()');
  for (const [id, v] of Object.entries(ANSWERS)) assert.equal(fresh.els[id].value, v, `${id} filled after reinstall`);
  const strength = fresh.run('profileStrength(currentUser)');
  assert.equal(strength.pct, 100);
  assert.equal(strength.tip, 'Your profile is complete.');
});

test('a blank answer is saved as blank, not left as the old value', () => {
  const page = makePage({ ...baseUser(), intent: 'dating', smoking: 'Social smoker' });
  page.run('fillEditProfileForm()');
  assert.equal(page.els.editIntent.value, 'casual dating');
  page.els.editSmoking.value = '';
  page.run('saveProfile()');
  assert.equal(page.writes[0].data.smoking, '');
  assert.equal(page.writes[0].data.intent, 'casual dating');
});

test('older profiles that kept answers under lifestyle still fill the form', () => {
  const page = makePage({ ...baseUser(), lifestyle: { occupation: 'Nurse', drinking: 'Rarely' } });
  page.run('fillEditProfileForm()');
  assert.equal(page.els.editOccupation.value, 'Nurse');
  assert.equal(page.els.editDrinking.value, 'Rarely');
  assert.equal(page.els.editPromptQ1.value, 'My ideal Sunday looks like...');
});

test('every field the form saves is one the form has', () => {
  for (const id of FORM_IDS) assert.match(html, new RegExp(`id="${id}"`), `#${id} is in the edit sheet`);
});

test('the account write may include the new answers (none is server-only)', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  const serverOnly = rules.match(/function serverOnlyUserFields\(\) \{([\s\S]*?)\}/)[1];
  for (const f of ['intent', 'occupation', 'education', 'workout', 'drinking', 'smoking', 'prompts']) {
    assert.doesNotMatch(serverOnly, new RegExp(`'${f}'`));
  }
});

test('the public profile is republished only after the account has the new answers', async () => {
  const page = makePage(baseUser());
  page.run('fillEditProfileForm()');
  page.els.editOccupation.value = 'IT support';
  page.run('saveProfile()');
  assert.equal(page.syncs.length, 0, 'not asked before the account write finishes');
  await new Promise(r => setImmediate(r));
  assert.equal(page.syncs.length, 1);
  assert.equal(page.syncs[0].afterWrite, 1);
});

test('a "looking for" answer from sign-up or an older app version shows in the form and survives saving', () => {
  const editSelect = html.slice(html.indexOf('id="editIntent"'), html.indexOf('</select>', html.indexOf('id="editIntent"')));
  const options = [...editSelect.matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
  for (const [stored, shown] of [['long-term dating', 'long-term dating'], ['longterm', 'long-term dating'], ['friends', 'friendship'],
    ['casual dating', 'casual dating'], ['figuring_out', 'figuring it out'], ['relationship', 'relationship']]) {
    const page = makePage({ ...baseUser(), intent: stored });
    page.run('fillEditProfileForm()');
    assert.equal(page.els.editIntent.value, shown, `${stored} shows as ${shown}`);
    assert.ok(options.includes(shown), `the edit form has an option for ${shown}`);
    page.run('saveProfile()');
    assert.equal(page.writes[0].data.intent, shown, `${stored} is not wiped by saving`);
  }
});

test('every "looking for" value in the app reads the same way', () => {
  const page = makePage(baseUser());
  const n = (v) => page.run(`normalizeIntent(${JSON.stringify(v)})`);
  assert.equal(n('friends'), n('friendship'));
  assert.equal(n('dating'), n('casual dating'));
  assert.equal(n('longterm'), n('long-term dating'));
  assert.equal(n('Figuring_Out'), 'figuring it out');
  assert.equal(n('something odd'), '');
  for (const v of [...html.matchAll(/data-intent="([^"]+)"/g)].map(m => m[1]).filter(v => v !== 'all')) {
    assert.ok(n(v), `${v} (sign-up, onboarding or filter) is understood`);
  }
});
