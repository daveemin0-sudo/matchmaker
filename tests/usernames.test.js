/* Usernames: people pick their own at sign-up, separate from their name. The box says live
   whether a username is free or taken and offers free ones (name plus numbers or underscores).
   Every username is unique, ignoring capitals, and only the server saves it. Accounts from
   before this keep the username they have. Runs the real server file (helpers/backend-harness.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3272 });
const { store, state } = h;
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
const check = (username, name) => h.request('POST', '/usernames/check', { username, name });
const claim = (uid, username) => h.request('POST', '/usernames/claim', { username }, asUser(uid));

test('a free username is free; once someone has it, it is taken, whatever the capitals', async () => {
  const free = await check('lagos_vibes');
  assert.equal(free.status, 200);
  assert.equal(free.json.available, true);
  assert.equal(free.json.username, 'lagos_vibes');

  store.set('users/ada1', { name: 'Ada' });
  const saved = await claim('ada1', '@Lagos_Vibes');
  assert.equal(saved.status, 200);
  assert.equal(saved.json.username, 'lagos_vibes', 'saved lower-case, without the @');
  assert.equal(store.get('users/ada1').username, 'lagos_vibes');
  assert.equal(store.get('usernames/lagos_vibes').uid, 'ada1');

  for (const same of ['lagos_vibes', 'LAGOS_VIBES', '@Lagos_vibes']) {
    const res = await check(same);
    assert.equal(res.json.available, false, same);
    assert.equal(res.json.code, 'taken');
    assert.match(res.json.error, /taken/);
    assert.ok(!JSON.stringify(res.json).includes('ada1'), 'never says which account has it');
  }
});

test('a taken username comes with free ones to pick, made from it with numbers or underscores', async () => {
  store.set('users/old1', { name: 'Lagos', username: 'lagos' });
  store.set('users/old2', { name: 'Lagos', username: 'lagos_ng' });
  const res = await check('lagos', 'Lagos');
  assert.equal(res.json.available, false);
  const s = res.json.suggestions;
  assert.ok(s.length >= 3, 'at least three suggestions');
  for (const name of s) {
    assert.match(name, /^[a-z0-9_]{3,30}$/);
    assert.ok(name.includes('lagos'), name);
    assert.notEqual(name, 'lagos');
    assert.notEqual(name, 'lagos_ng', 'a taken one is never suggested');
    assert.equal((await check(name)).json.available, true, `${name} really is free`);
  }
  assert.equal(new Set(s).size, s.length, 'no repeats');
});

test('with an empty box, free usernames come from the first name', async () => {
  const res = await check('', 'Chi Chi!');
  assert.equal(res.status, 200);
  assert.equal(res.json.available, null);
  assert.ok(res.json.suggestions.length >= 3);
  assert.ok(res.json.suggestions.every(n => /^chichi/.test(n) || /^(the|its)_chichi/.test(n)), res.json.suggestions.join(','));
  const short = await check('', 'Al');
  assert.ok(short.json.suggestions.every(n => n.length >= 3), 'a 2-letter name still gives usernames of 3 or more');
});

test('usernames that break the rule, or are kept for the app, are refused', async () => {
  for (const bad of ['ab', 'has space', 'émile', 'a'.repeat(31), 'dash-name']) {
    const res = await check(bad);
    assert.equal(res.json.available, false, bad);
    assert.equal(res.json.code, 'invalid');
  }
  const reserved = await check('Admin');
  assert.equal(reserved.json.code, 'reserved');
  store.set('users/x1', { name: 'X' });
  assert.equal((await claim('x1', 'hookmebysam')).status, 409);
  assert.equal((await claim('x1', 'no')).status, 400);
  assert.equal(store.get('users/x1').username, undefined);
});

test('a second account can\'t take a username, and is offered free ones instead', async () => {
  store.set('users/ada2', { name: 'Ada' });
  store.set('users/bob2', { name: 'Bob' });
  assert.equal((await claim('ada2', 'sunshine')).status, 200);
  const res = await claim('bob2', 'SunShine');
  assert.equal(res.status, 409);
  assert.equal(res.json.code, 'taken');
  assert.ok(res.json.suggestions.length >= 1);
  assert.equal(store.get('users/bob2').username, undefined, 'nothing written to the second account');
  assert.equal(store.get('usernames/sunshine').uid, 'ada2');
});

test('accounts from before keep their username, and nobody new can take it', async () => {
  store.set('users/old3', { name: 'Lagos', username: 'lagos_5820' });
  store.set('users/new3', { name: 'Lagos' });
  assert.equal((await check('lagos_5820')).json.available, false);
  assert.equal((await claim('new3', 'lagos_5820')).status, 409);
  // Their own username is still theirs to keep (saving it again is fine).
  const mine = await claim('old3', 'lagos_5820');
  assert.equal(mine.status, 200);
  assert.equal(store.get('usernames/lagos_5820').uid, 'old3');
});

test('changing username frees the old one; deleted or merged accounts don\'t hold names', async () => {
  store.set('users/ada4', { name: 'Ada' });
  await claim('ada4', 'first_name');
  assert.equal((await claim('ada4', 'second_name')).status, 200);
  assert.equal(store.get('users/ada4').username, 'second_name');
  assert.equal(store.has('usernames/first_name'), false);
  store.set('users/bob4', { name: 'Bob' });
  assert.equal((await claim('bob4', 'first_name')).status, 200);

  store.set('users/gone4', { name: 'Gone', username: 'ghost', deletedAt: 1 });
  store.set('users/merged4', { name: 'M', username: 'merged_one', mergedInto: 'x' });
  assert.equal((await check('ghost')).json.available, true);
  assert.equal((await check('merged_one')).json.available, true);
});

test('deleting an account frees its username', () => {
  const server = read('webhook-server/index.js');
  const del = server.slice(server.indexOf("app.post('/account/delete'"), server.indexOf("app.post('/account/delete'") + 1500);
  assert.match(del, /collection\('usernames'\)\.where\('uid', '==', uid\)/);
});

test('saving a username needs a signed-in account', async () => {
  const res = await h.request('POST', '/usernames/claim', { username: 'anyone' });
  assert.equal(res.status, 401);
});

test('only the server writes usernames: the rules keep the app out', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match \/usernames\/\{name\} \{\s*allow read, write: if false;/);
  const serverOnly = rules.slice(rules.indexOf('function serverOnlyUserFields()'), rules.indexOf('// ── users'));
  assert.ok(serverOnly.includes("'username'"), 'username is a server-only field on the account');
  const app = read('script.js');
  const cfg = read('firebase-config.js');
  // No path in the app writes the username to the account itself any more.
  assert.ok(!/username: cleanUsername \|\| 'user'/.test(app), 'profile save does not write username');
  assert.ok(!/username: currentUser\.username \|\| makeStarterUsername/.test(app), 'sign-up record has no username');
  assert.ok(!/pendingData\.username =/.test(app));
  assert.ok(!/cleanPayload\.username = /.test(cfg));
  const save = app.slice(app.indexOf('async function saveCustomUsername'), app.indexOf('async function saveCustomUsername') + 2500);
  assert.ok(save.includes('claimAccountUsername(rawVal)'), 'Settings saves through the server');
  assert.ok(!save.includes(".collection('users')"), 'Settings no longer writes the account directly');
});

test('sign-up asks for a username on step 1, checked live, with suggestions to tap', () => {
  const html = read('index.html');
  const step1 = html.slice(html.indexOf('id="signupStep1"'), html.indexOf('id="signupStep2"'));
  assert.ok(step1.includes('id="signupUsername"'), 'username box on step 1');
  assert.ok(step1.indexOf('id="signupName"') < step1.indexOf('id="signupUsername"'), 'right under the name');
  assert.ok(step1.includes('id="signupUsernameStatus"') && step1.includes('aria-live="polite"'));
  assert.ok(step1.includes('id="signupUsernameSuggest"'));
  for (const id of ['usernameModalStatus', 'usernameModalSuggest', 'obUsernameSuggest']) assert.ok(html.includes(`id="${id}"`), id);

  const app = read('script.js');
  assert.match(app, /function setupUsernameField\(/);
  assert.match(app, /setTimeout\(\(\) => check\(true\), 350\)/, 'checks a moment after typing stops');
  assert.match(app, /if \(seq !== ctl\._seq\) return ctl;/, 'an old answer never overwrites a newer one');
  const step = app.slice(app.indexOf('function nextSignupStep()'), app.indexOf('function prevSignupStep()'));
  assert.ok(step.includes("'signupUsername'"), 'step 1 refuses to go on without a username');
  assert.ok(step.includes("unameCtl.state === 'taken'"), 'and without a free one');
  const signup = app.slice(app.indexOf('async function completeSignup()'), app.indexOf('// INTELLIGENT MATCHMAKING'));
  assert.ok(signup.includes('claimSignupUsername(appState.signupUsername, userName)'), 'the picked username is saved once the account exists');
  // Settings and the profile set-up use the same live box.
  assert.ok(app.includes("inputId: 'customUsernameInput'"));
  assert.ok(app.includes("inputId: 'obUsernameInput'"));
  const cfg = read('firebase-config.js');
  assert.ok(cfg.includes("'/usernames/check'") && cfg.includes("'/usernames/claim'"));
});

test('cleanUsernameTyping keeps what a username may hold', () => {
  const app = read('script.js');
  const src = app.slice(app.indexOf('function cleanUsernameTyping'), app.indexOf('window.cleanUsernameTyping'));
  const fn = new Function(src + '; return cleanUsernameTyping;')();
  assert.equal(fn('@Lagos Vibes'), 'lagos_vibes');
  assert.equal(fn('  Ade-Ola!! '), 'adeola');
  assert.equal(fn('x'.repeat(40)).length, 30);
});
