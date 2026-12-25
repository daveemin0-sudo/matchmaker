/* Release 193: what the whole-app review found. Failures are told apart from mistakes, back never
   throws work away, and nothing is chosen on the person's behalf. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('script.js'), html = read('index.html');
const fn = (name) => { const at = js.search(new RegExp(`(async )?function ${name}\\(`)); assert.ok(at > 0, name); return js.slice(at, js.indexOf('\n}', at) + 2); };

async function signInWith(code) {
  const els = { loginEmail: { value: 'ada@example.com' }, loginPassword: { value: 'Password1!' }, loginError: { textContent: '' }, loginBtn: {} };
  Object.values(els).forEach(e => Object.assign(e, { removeAttribute() {}, setAttribute() {}, addEventListener() {}, focus() {} }));
  let failed = 0;
  const ctx = vm.createContext({ console: { warn() {} }, localStorage: { setItem() {}, removeItem() {} }, document: { getElementById: (id) => els[id] || null },
    getLockoutSecondsRemaining: () => 0, recordFailedLoginAttempt: () => { failed++; }, currentUser: {}, resetLoginButton() {},
    fbAuth: code ? { signInWithEmailAndPassword: async () => { const e = new Error('x'); e.code = code; throw e; } } : null });
  const at = js.indexOf('const OFFLINE_SIGN_IN_MESSAGE');
  vm.runInContext(js.slice(at, js.indexOf('// EMAIL LOGIN HANDLER', at)) + fn('handleLogin') + '\nthis.go = handleLogin;', ctx);
  await ctx.go();
  return { failed, says: els.loginError.textContent };
}
test('a bad connection is never called a wrong password and never counts towards the lockout', async () => {
  for (const code of ['auth/network-request-failed', 'auth/internal-error', 'auth/timeout', null]) {
    const r = await signInWith(code);
    assert.equal(r.failed, 0, String(code));
    assert.match(r.says, /can’t connect/, String(code));
  }
  for (const code of ['auth/wrong-password', 'auth/invalid-credential', 'auth/user-not-found']) {
    const r = await signInWith(code);
    assert.equal(r.failed, 1);
    assert.match(r.says, /don’t match an account/);
  }
});

test('a match is either new or a chat, never both, even before its messages have loaded', () => {
  const ctx = vm.createContext({ conversations: { b: { messages: [{ text: 'hi' }] } }, pinnedChatIds: new Set(['c']), archivedChatIds: new Set(['d']), getChatDraft: (id) => (id === 'e' ? 'hello' : '') });
  vm.runInContext(fn('isNewMatch') + '\nthis.f = isNewMatch;', ctx);
  assert.equal(ctx.f({ id: 'a' }), true);
  for (const u of [{ id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }, { id: 'f', lastMessage: 'hey' }]) assert.equal(ctx.f(u), false, u.id);
  assert.match(js, /unarchivedUsers\.filter\(u => !isNewMatch\(u\)\)/);
});

test('video calls: best picture by default, the light one on Data saver, and the person\'s choice always wins', () => {
  const q = (chosen, saver) => { const ctx = vm.createContext({ localStorage: { getItem: () => chosen }, dataSaverActive: () => saver }); vm.runInContext(fn('videoCallQuality') + '\nthis.f = videoCallQuality;', ctx); return ctx.f(); };
  assert.equal(q(null, false), '1080p');
  assert.equal(q(null, true), '480p');
  assert.equal(q('720p', true), '720p');
});

test('nothing is chosen for people: what they look for, or why they report someone', () => {
  assert.doesNotMatch(html, /signup-intent-pill selected/);
  assert.match(js, /if \(!appState\.signupIntent\) \{/);
  assert.match(js, /reportBtn\.disabled = true;/);
});

test('people in danger get a button that calls 112', () => {
  assert.match(fn('openEmergencyHelp'), /href="tel:112"/);
});

test('every settings row that was moved is still there, once', () => {
  for (const id of ['settingsThemeRow', 'settingsAppThemeRow', 'settingsTextSizeRow', 'settingsWallpaperRow', 'settingsDataSaverRow', 'settingsNotifRow', 'callCheckRow', 'devicePermissionsRow', 'videoQualitySettingsRow', 'settingsLastSeenRow', 'toggleReadReceipts', 'toggleOnlyVerified', 'toggleIncognito', 'toggleBlurExplicit', 'settingsDiscoverySub', 'matchesNavBadge'])
    assert.equal(html.split(`id="${id}"`).length, 2, id);
  for (const doc of ['privacy', 'terms', 'guidelines', 'copyright']) assert.ok(html.includes(`showLegalModal('${doc}')`), doc);
});

test('old styles no longer paint text black on the call screen or remove dropdown arrows', () => {
  const css = read('style.css');
  assert.doesNotMatch(css, /\[data-theme="light"\] h1/);
  assert.doesNotMatch(css, /\[data-theme="light"\] p \{/);
  assert.doesNotMatch(css, /\[data-theme="light"\] select \{[^}]*[^-]background:/);
});

test('new likes are looked for without opening Matches, but not more than every 10 minutes', () => {
  let asked = 0, now = 1e12, visible = 'visible';
  const ctx = vm.createContext({ document: { get visibilityState() { return visible; } }, isRealUserLoggedIn: () => true, refreshLikesYou: () => { asked++; }, Date: { now: () => now } });
  vm.runInContext('let _likesCheckedAt = 0;\n' + fn('checkNewLikes') + '\nthis.f = checkNewLikes;', ctx);
  ctx.f(); ctx.f(); assert.equal(asked, 1);
  now += 11 * 60 * 1000; visible = 'hidden'; ctx.f(); assert.equal(asked, 1);
  visible = 'visible'; ctx.f(); assert.equal(asked, 2);
  assert.match(js, /addEventListener\('visibilitychange', checkNewLikes\)/);
});

test('an email is remembered only after a sign-in that worked', () => {
  const login = fn('handleLogin');
  assert.ok(login.indexOf("setItem('hmbs_remember_email'") > login.indexOf('signInWithEmailAndPassword(email, password)'));
});
