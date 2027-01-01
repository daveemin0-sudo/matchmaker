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

const FORM_IDS = ['editName', 'editBirthday', 'editGender', 'editLocation', 'editBio', 'editInterests',
  'editIntent', 'editOccupation', 'editEducation', 'editWorkout', 'editDrinking', 'editSmoking', 'editHeight', 'editLanguages', 'editChildren', 'editFamilyPlans',
  'editPromptQ1', 'editPromptA1', 'editPromptQ2', 'editPromptA2', 'editPromptQ3', 'editPromptA3'];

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
    renderEditInterestChips() {}, _editNow: () => '', _editStart: '',
    renderVerificationStatus() {},
    saveToStorage() {},
    showToast: (msg, type) => toasts.push({ msg, type }),
    closeEditProfileModal() {},
    syncPublicProfileToFirestore: (fields) => { syncs.push({ fields, afterWrite: writes.length }); return Promise.resolve(true); },
    escHtml: (s) => String(s), safeCssUrl: (s) => String(s), mediaUrl: (s) => s, tagLabel: (s) => s,
    fbAuth: { currentUser: { uid: 'ada' } },
    accountDoc: null,
    fbDb: { collection: () => ({ doc: () => ({
      set: (data, opts) => { writes.push({ data, opts }); return Promise.resolve(); },
      get: () => Promise.resolve(ctx.accountDoc ? { exists: true, data: () => ctx.accountDoc } : { exists: false }),
    }) }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TIME' } } },
    _editProfilePhotos: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg', null, null, null],
  };
  vm.createContext(ctx);
  vm.runInContext([
    "const DEFAULT_PROFILE_PROMPT = 'My ideal Sunday looks like...';",
    js.slice(js.indexOf('const INTENT_LABELS = {'), js.indexOf('const EMOJI_RE')),
    js.slice(js.indexOf('const lagosToday = '), js.indexOf('// Puts the slashes in as they type')),
    fnSource('profileStrength'), fnSource('fillEditProfileForm'), fnSource('renderProfileScreen'), fnSource('nameLooksLikeTheApp'), fnSource('saveProfile'),
    js.slice(js.indexOf('const EDIT_ANSWER_FIELDS'), js.indexOf('async function refreshEditAnswersFromAccount')),
    'async ' + fnSource('refreshEditAnswersFromAccount'),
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

// Dec 16: work, education and "looking for" vanished again. A phone (or browser) whose copy of
// the profile did not have them showed them blank in Edit profile, and saving anything there
// wrote those blanks over the answers in the account.
test('saving from a phone that never had the answers leaves the account answers alone', () => {
  const page = makePage(baseUser()); // no intent, work or education on this phone
  page.run('fillEditProfileForm()');
  page.els.editBio.value = 'Changed only my bio on this phone.';
  page.run('saveProfile()');
  const saved = page.writes[0].data;
  for (const k of ['intent', 'occupation', 'education', 'workout', 'drinking', 'smoking', 'prompts']) {
    assert.ok(!(k in saved), `${k} is not sent as blank`);
  }
  assert.equal(saved.bio, 'Changed only my bio on this phone.');
});

test('an answer the person clears is still saved as blank', () => {
  const page = makePage({ ...baseUser(), intent: 'friendship', occupation: 'IT support', prompts: [{ question: 'Q?', answer: 'A.' }] });
  page.run('fillEditProfileForm()');
  page.els.editIntent.value = '';
  page.els.editOccupation.value = '';
  page.els.editPromptA1.value = '';
  page.run('saveProfile()');
  const saved = page.writes[0].data;
  assert.equal(saved.intent, '');
  assert.equal(saved.occupation, '');
  assert.deepEqual(JSON.parse(JSON.stringify(saved.prompts)), []);
  assert.equal(page.ctx.currentUser.intent, '');
});

test('Edit profile takes answers saved on another phone from the account, without touching what the person is typing', async () => {
  const page = makePage(baseUser());
  page.ctx.accountDoc = { intent: 'friends', occupation: 'IT support', education: 'Aptech', smoking: 'Non-smoker',
    prompts: [{ question: 'The key to my heart is...', answer: 'Honesty.' }] };
  page.run('fillEditProfileForm()');
  page.els.editSmoking.value = 'Social smoker'; // started editing before the account answered
  await page.run('refreshEditAnswersFromAccount()');
  assert.equal(page.els.editIntent.value, 'friendship');
  assert.equal(page.els.editOccupation.value, 'IT support');
  assert.equal(page.els.editEducation.value, 'Aptech');
  assert.equal(page.els.editPromptA1.value, 'Honesty.');
  assert.equal(page.els.editSmoking.value, 'Social smoker', 'the field being edited is left alone');
  page.run('saveProfile()');
  const saved = page.writes[0].data;
  assert.equal(saved.intent, 'friendship');
  assert.equal(saved.education, 'Aptech');
  assert.equal(saved.smoking, 'Social smoker');
  assert.equal(page.run('profileStrength(currentUser)').pct, 100);
});

test('opening Edit profile checks the account for answers', () => {
  assert.match(fnSource('openEditProfileModal'), /refreshEditAnswersFromAccount\(\)/);
});

// Sign-in: the account record is read into the app. When this phone still holds answers the
// record lacks (saved by an older version, or blanked by a stale phone), they are kept and sent up.
const fcfg = fs.readFileSync('firebase-config.js', 'utf8');
function phoneOnly(phone, account) {
  const start = fcfg.indexOf('const PROFILE_ANSWER_KEYS');
  const end = fcfg.indexOf('window.phoneOnlyProfileAnswers');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fcfg.slice(start, end) + '\nthis.f = phoneOnlyProfileAnswers;', ctx);
  return JSON.parse(JSON.stringify(ctx.f(phone, account)));
}

test('sign-in keeps answers this phone has but the account lacks', () => {
  const phone = { intent: 'friendship', occupation: 'IT support', education: 'Aptech', drinking: 'Rarely',
    prompts: [{ question: 'Q?', answer: 'A.' }] };
  assert.deepEqual(phoneOnly(phone, { intent: '', education: 'OAU', lifestyle: { drinking: 'Never' } }),
    { intent: 'friendship', occupation: 'IT support', prompts: [{ question: 'Q?', answer: 'A.' }] });
  assert.deepEqual(phoneOnly({}, { intent: 'relationship' }), {}, 'nothing on the phone: the account wins');
  assert.deepEqual(phoneOnly(phone, { ...phone }), {}, 'already in the account: nothing to send');
});

test('sign-in sends phone-only answers to the account before the public profile is republished', () => {
  const fn = fcfg.slice(fcfg.indexOf('function listenToAuthChanges'));
  const keep = fn.indexOf('phoneOnlyProfileAnswers(targetUser, docData)');
  const write = fn.indexOf(".set(keepFromPhone, { merge: true })");
  const sync = fn.indexOf('await syncPublicProfileToBackend()');
  assert.ok(keep > 0 && write > keep && sync > write);
});

test('up to three prompts are saved in order and come back after a reinstall', () => {
  const page = makePage(baseUser());
  page.run('fillEditProfileForm()');
  page.els.editPromptQ1.value = 'My ideal Sunday looks like...'; page.els.editPromptA1.value = 'Church, then amala.';
  page.els.editPromptQ2.value = 'I\'m known for...'; page.els.editPromptA2.value = '';
  page.els.editPromptQ3.value = 'Two truths and a lie...'; page.els.editPromptA3.value = 'I swim, I sing, I cook.';
  page.run('saveProfile()');
  const saved = JSON.parse(JSON.stringify(page.writes[0].data.prompts));
  assert.deepEqual(saved, [
    { question: 'My ideal Sunday looks like...', answer: 'Church, then amala.' },
    { question: 'Two truths and a lie...', answer: 'I swim, I sing, I cook.' },
  ], 'an empty slot is skipped');
  const fresh = makePage({ ...baseUser(), prompts: saved });
  fresh.run('fillEditProfileForm()');
  assert.equal(fresh.els.editPromptA1.value, 'Church, then amala.');
  assert.equal(fresh.els.editPromptQ2.value, 'Two truths and a lie...');
  assert.equal(fresh.els.editPromptA2.value, 'I swim, I sing, I cook.');
  assert.equal(fresh.els.editPromptA3.value, '');
});

test('the form never saves more than three prompts', () => {
  const four = [1, 2, 3, 4].map(n => ({ question: `Q${n}?`, answer: `A${n}.` }));
  const page = makePage({ ...baseUser(), prompts: four });
  page.run('fillEditProfileForm()');
  page.run('saveProfile()');
  assert.equal(page.writes[0].data.prompts.length, 3);
});

test('prompts from another phone fill only the empty slots', async () => {
  const page = makePage(baseUser());
  page.ctx.accountDoc = { prompts: [{ question: 'The key to my heart is...', answer: 'Honesty.' }] };
  page.run('fillEditProfileForm()');
  page.els.editPromptA1.value = 'Typing this now.';
  await page.run('refreshEditAnswersFromAccount()');
  assert.equal(page.els.editPromptA1.value, 'Typing this now.', 'the slot being typed in is left alone');
  assert.equal(page.els.editPromptA2.value, 'Honesty.');
  page.run('saveProfile()');
  assert.equal(page.writes[0].data.prompts.length, 2);
});

test('Edit profile offers three prompt slots', () => {
  for (const n of [1, 2, 3]) {
    assert.match(html, new RegExp(`id="editPromptQ${n}"`));
    assert.match(html, new RegExp(`id="editPromptA${n}"[^>]*maxlength="200"`));
  }
});
