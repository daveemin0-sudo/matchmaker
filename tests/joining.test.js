/* Joining: birthdays instead of typed ages, a shorter sign-up, one password box, and a place that is
   kept. The whole sign-up is pressed through in tests/browser/sign-up.js. */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const fs = require('node:fs'), path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');
const birthday = require('../webhook-server/birthday.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('script.js'), html = read('index.html');
const between = (a, b) => { const i = js.indexOf(a); assert.ok(i > 0, a); return js.slice(i, js.indexOf(b, i)); };

const h = createHarness({ port: 3391 }), { store, state } = h;
test.before(() => h.start());
test.after(() => h.stop());
test.beforeEach(() => { h.reset(); state.idTokens.tok = { uid: 'ada', email: 'ada@example.com' }; state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false }; });
const sync = (body = {}) => h.request('POST', '/profiles/sync', body, { Authorization: 'Bearer tok' });
const account = (more) => store.set('users/ada', { ...store.get('users/ada'), id: 'ada', name: 'Ada', displayName: 'Ada', gender: 'Female', accountStatus: 'active', ...more });
const yearsAgo = (n, days = 0) => { const d = new Date(birthday.lagosToday() + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - n); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

test('the age comes from the birthday, and the birthday itself is never public', async () => {
  const born = yearsAgo(25);
  account({ birthDate: born, age: 99 });
  assert.equal((await sync()).status, 200);
  assert.equal(store.get('public_profiles/ada').age, 25);
  assert.equal(store.get('users/ada').age, 25);
  assert.ok(!JSON.stringify(store.get('public_profiles/ada')).includes(born));
  assert.ok(!/birth_dates/.test(read('firestore.rules')) && !/match \/\{document=\*\*\}/.test(read('firestore.rules')), 'no rule means no app can read or write it');
});

test('18 today gets in; 18 tomorrow doesn’t, whatever age is sent', async () => {
  account({ birthDate: yearsAgo(18) });
  assert.equal((await sync()).status, 200);
  h.reset(); state.idTokens.tok = { uid: 'ada', email: 'ada@example.com' }; state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false };
  account({ birthDate: yearsAgo(18, 1), age: 30 });
  const no = await sync({ age: 30 });
  assert.equal(no.status, 400); assert.equal(no.json.code, 'too_young');
  assert.ok(!store.get('public_profiles/ada') && !store.get('birth_dates/ada'));
});

test('a birthday can be corrected once; changing the account record after that does nothing', async () => {
  const [first, second, third] = [yearsAgo(30), yearsAgo(28), yearsAgo(22)];
  account({ birthDate: first }); await sync();
  assert.notEqual(store.get('users/ada').birthdayFixed, true);
  account({ birthDate: yearsAgo(16) }); assert.equal((await sync()).status, 200);
  assert.equal(store.get('users/ada').birthDate, first, 'never to under 18');
  account({ birthDate: second }); await sync();
  assert.equal(store.get('public_profiles/ada').age, 28); assert.equal(store.get('users/ada').birthdayFixed, true);
  account({ birthDate: third, age: 22 }); await sync();
  assert.equal(store.get('public_profiles/ada').age, 28); assert.equal(store.get('users/ada').birthDate, second);
  account({ birthDate: '', age: 22 }); await sync();
  assert.equal(store.get('public_profiles/ada').age, 28, 'taking it out doesn’t help either');
});

test('a member from before birthdays keeps their age, and nothing is asked of them', async () => {
  account({ age: 31 });
  assert.equal((await sync()).status, 200);
  assert.equal(store.get('public_profiles/ada').age, 31);
  assert.ok(!store.get('birth_dates/ada') && !('birthDate' in store.get('users/ada')));
  assert.match(js, /const isComplete = Boolean\(docData && hasAdultAge && hasGender/, 'a full profile still opens the app without one');
  account({ age: 31, birthDate: 'not a date' }); assert.equal((await sync()).status, 200);
});

test('deleting the account deletes the birthday', () => assert.match(read('webhook-server/index.js'), /birthdays\.forget\(uid\)/));

const page = (phone = {}) => {
  const ctx = vm.createContext({ console, window: {}, document: { getElementById: () => null }, setTimeout, asked: [], answer: true,
    localStorage: { getItem: (k) => phone[k] ?? null, setItem: (k, v) => { if (ctx.full && v.length > 200) throw new Error('full'); phone[k] = String(v); }, removeItem: (k) => { delete phone[k]; } } });
  ctx.confirmDialog = async (o) => { ctx.asked.push(o.title); return ctx.answer; };
  vm.runInContext(between('const lagosToday = ', '// AUTH — SIGN UP') + between('const EASY_PASSWORDS', 'function evaluatePasswordStrength')
    + '\nObject.assign(this, { readBirthday, ageOn, typeBirthday, birthdayTurnedAway, tooYoungHere, takeBirthday, saveDraft, readDraft, dropDraft, passwordProblem });', ctx);
  return ctx;
};

test('a birthday typed the usual ways is read, and a day that isn’t real is not', () => {
  const p = page();
  for (const t of ['24/08/2001', '24/8/2001', '24-08-2001', '24 08 2001', '2001-08-24']) assert.equal(p.readBirthday(t), '2001-08-24', t);
  for (const t of ['', '31/02/2001', '24/13/2001', '24/08/01', '24/08', '01/01/1850', '01/01/2999', 'abc']) assert.equal(p.readBirthday(t), '', t);
  assert.equal(p.readBirthday('24/092001'), '2001-09-24', 'corrected in the middle'); assert.equal(p.readBirthday('24082001'), '2001-08-24');
  assert.equal(p.ageOn('2001-08-24', '2026-08-23'), 24); assert.equal(p.ageOn('2001-08-24', '2026-08-24'), 25);
  assert.equal(p.ageOn('2008-02-29', '2026-02-28'), 17);
  for (const d of ['2001-08-24', '2008-02-29', '1999-12-31']) assert.equal(p.ageOn(d), birthday.ageOn(d), 'the phone and the server agree');
  const typed = (v) => { const box = { id: 'x', value: v, selectionStart: v.length }; p.typeBirthday(box); return box.value; };
  assert.equal(typed('2408'), '24/08'); assert.equal(typed('24082001'), '24/08/2001'); assert.equal(typed('1/'), '01'); assert.equal(typed('1/2/2001'), '01/02/2001'); assert.equal(typed('2001-08-24'), '24/08/2001'); assert.equal(typed('24/0'), '24/0');
});

test('under 18: asked if the date is right, and a yes is remembered until they are 18', async () => {
  const phone = {}, p = page(phone), said = [], say = (w) => said.push(w), child = yearsAgo(15);
  p.answer = false; assert.equal(p.birthdayTurnedAway(child, say), true); await new Promise((r) => setTimeout(r, 5));
  assert.match(said.pop(), /Change your birthday/); assert.equal(p.birthdayTurnedAway(yearsAgo(25), say), false, 'a mistyped year is not held against anyone');
  p.answer = true; p.birthdayTurnedAway(child, say); await new Promise((r) => setTimeout(r, 5));
  assert.match(said.pop(), /aged 18 and over/);
  assert.equal(p.birthdayTurnedAway(yearsAgo(25), say), true, 'an older birthday straight after is refused');
  const later = page(phone); assert.equal(later.tooYoungHere(), true, 'also after the app was closed');
  assert.ok(!JSON.stringify(phone).includes(child), 'their birthday itself isn’t kept');
  phone.hmbs_adult_on = birthday.lagosToday(); assert.equal(page(phone).tooYoungHere(), false, 'on the day itself they can join');
});

test('an unfinished sign-up is kept for a week, without photos when the phone is full', () => {
  const phone = {}, p = page(phone);
  p.saveDraft('d', { typed: { signupName: 'Ade' } }, ['x'.repeat(300)]);
  assert.equal(p.readDraft('d').typed.signupName, 'Ade'); assert.equal(p.readDraft('d').photos.length, 1);
  p.full = true; p.saveDraft('d', { typed: { signupName: 'Ade B' } }, ['x'.repeat(400)]);
  assert.equal(p.readDraft('d').typed.signupName, 'Ade B'); assert.equal(p.readDraft('d').photos.length, 0);
  phone.d = JSON.stringify({ at: Date.now() - 8 * 86400000 }); assert.equal(p.readDraft('d'), null); assert.ok(!('d' in phone));
  const kept = between('const SIGNUP_TYPED', 'function goToSignup') + between('function keepSignup', "window.addEventListener('pagehide'");
  assert.doesNotMatch(kept, /assword|signupPhone|signupCode/);
  assert.match(between('async function ensureCacheOwner', '\n}'), /dropDraft\(SIGNUP_DRAFT\)/);
});

test('one password box: long enough and not an easy guess, with no rules about capitals', () => {
  const { passwordProblem: why } = page();
  for (const ok of ['suya at 9pm', 'Good-Pass-1', 'ojuelegba24', 'mo fe jollof!']) assert.equal(why(ok, ['ade@example.com', 'ade', 'Ade']), '', ok);
  for (const bad of ['short1', 'onlyletters', '12345678', 'password123', 'P@ssw0rd!!', 'iloveyou1', 'aaaaaaa1', 'qwerty123', 'Adebayo1999']) assert.notEqual(why(bad, ['adebayo@example.com', 'adebayo', 'Adebayo']), '', bad);
  assert.ok(!html.includes('signupConfirmPassword'));
});

test('sign-up is five short steps, the line about them is optional, and the reset page gives nothing away', () => {
  assert.match(js, /const SIGNUP_LOGIN = 5;/); assert.match(js, /const OB_STEPS = 4;/);
  const next = between('function nextSignupStep()', 'function prevSignupStep()');
  assert.doesNotMatch(next, /signupBio', |at least 10/);
  const reset = between('async function submitForgotPassword()', "let _fpPhoneOtpSent");
  assert.doesNotMatch(reset, /No account found/); assert.match(reset, /auth\/user-not-found'\) throw err/);
});

// A page with just enough in it to run the real functions.
const screenWith = (active, more = {}) => {
  const els = {}, el = (id) => (els[id] ||= { id, value: '', style: {}, dataset: {}, textContent: '', classList: { contains: () => active === id, add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {}, querySelectorAll: () => [], addEventListener() {}, replaceChildren() {}, append() {}, appendChild() {}, focus() {} });
  const mem = {};
  const ctx = vm.createContext({ els, mem, console, window: {}, setTimeout, clearTimeout, appState: { signupStep: 1 }, localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } },
    document: { getElementById: (id) => (id === 'signupScreen' || id in els || more.any ? el(id) : null), querySelector: () => null, querySelectorAll: () => [], createElement: () => el('new' + Math.random()), addEventListener() {} }, clearOfflineIdbUserData: async () => {}, ...more });
  return Object.assign(ctx, { el });
};

test('sign-up answers stay with the sign-up: they survive making the account, and never reach another one', async () => {
  const typed = { name: 'Ade', username: 'ade_lagos', birthDate: '2001-02-01', age: 25, gender: 'Male', intent: 'friendship', photos: ['a'] };
  for (const [screen, left] of [['signupScreen', { ...typed }], ['loginScreen', {}]]) {
    const ctx = screenWith(screen, { currentUser: { ...typed }, conversations: {}, matchedUsers: [], blockedUsers: [], profileStack: [], _activePresenceListener: null, activeRealtimeListener: null });
    vm.runInContext(between('async function purgeUserScopedData()', 'window.purgeUserScopedData') + 'this.go = purgeUserScopedData;', ctx);
    await ctx.go();
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.currentUser)), left, screen);
  }
  assert.match(between('function goToLogin(view)', '\n}'), /keepSignup\(\);[\s\S]*delete currentUser\[k\]/);
});

test('while the account is being made, the welcome steps never open over the sign-up', () => {
  const make = between('async function completeSignup()', '// INTELLIGENT MATCHMAKING');
  assert.equal(make.split('__makingAccount = true').length, 2); assert.equal(make.split('__makingAccount = false').length, 3);
  assert.equal(read('firebase-config.js').split('!window.__makingAccount').length, 5);
});

test('a picked username always comes from the name as it is now', async () => {
  const server = { Ade: ['ade_lagos', 'ade22'], Bola: ['bola_lagos'] }; let name = 'Ade', slow;
  const ctx = screenWith('signupScreen', { any: true, BACKEND_URL: 'x', checkUsernameAvailable: async (v, seed) => { if (slow) await slow; return v ? { ok: true, available: true } : { ok: true, suggestions: [...(server[seed] || [])] }; } });
  ctx.document.activeElement = null;
  vm.runInContext(between('function cleanUsernameTyping', 'window.cleanUsernameTyping') + between('function setupUsernameField', 'window.setupUsernameField') + between('function makeStarterUsername', 'window.makeStarterUsername') + 'this.setup = setupUsernameField;', ctx);
  const ctl = ctx.setup({ inputId: 'u', statusId: 's', suggestId: 'g', getName: () => name }), box = ctx.el('u');
  await ctl.nameChanged(); assert.equal(box.value, 'ade_lagos');
  name = 'Bola'; let go; slow = new Promise((r) => { go = r; }); const asking = ctl.nameChanged();
  ctl.pickOne('Bola'); assert.match(box.value, /^bola_\d{4}$/, 'Continue before the server answered: made from the new name');
  go(); await asking; assert.match(box.value, /^bola_/);
  box.value = 'my_own'; name = 'Ade'; await ctl.nameChanged(); assert.equal(box.value, 'my_own', 'one they typed stays');
});

test('the welcome steps: another person’s unfinished answers and photos are dropped, and a saved age is enough for an old account', () => {
  const show = between('function showOnboardingWizard', '// Puts a person');
  assert.match(show, /if \(kept && !mine\) dropDraft\(OB_DRAFT\)/);
  assert.match(show, /const again = wiz\.style\.display === 'flex';\s*if \(again\) keepWelcome\(\);/);
  assert.match(between('function obNext(', 'window.obNext'), /keepsAge = !typedBirthday && Number\(currentUser\.age\) >= 18;/);
  for (const f of ['script.js', 'firebase-config.js']) assert.doesNotMatch(read(f), /ache\[[^\]]+\] = \{ \.\.\.(currentUser|targetUser) \}/, 'the copy left after signing out has no birthday');
});
