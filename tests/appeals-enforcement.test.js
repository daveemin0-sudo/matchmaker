/* Fair enforcement: warnings, timed suspensions, permanent bans and appeals.
 * A suspended member keeps their sign-in, sees why and when it ends, and can appeal once;
 * everything else is refused until it ends or an appeal is accepted. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const e = require('../webhook-server/enforcement');
const { createHarness } = require('./helpers/backend-harness');

const DAY = 86400e3;
const now = Date.now();
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// ---------- The steps ----------
test('steps: warning, 24 hours, 7 days, 30 days, then a ban', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(n => e.recommendAction('harassment', n)), [
    { level: 'warning' }, { level: 'suspension', days: 1 }, { level: 'suspension', days: 7 }, { level: 'suspension', days: 30 }, { level: 'ban' }, { level: 'ban' }
  ]);
});

test('steps: serious harm goes straight to a ban; some rules start higher', () => {
  for (const r of ['underage', 'violence', 'scam', 'exploitation', 'evasion']) assert.deepEqual(e.recommendAction(r, 0), { level: 'ban' }, r);
  assert.deepEqual(e.recommendAction('hate', 0), { level: 'suspension', days: 7 });
  assert.deepEqual(e.recommendAction('fake', 0), { level: 'suspension', days: 1 });
  assert.deepEqual(e.recommendAction('spam', 0), { level: 'warning' });
});

test('strikes: overturned and replaced decisions and ones older than a year do not count', () => {
  const a = (status, ageDays) => ({ status, startedAtMs: now - ageDays * DAY });
  assert.equal(e.countStrikes([a('active', 1), a('ended', 100), a('lifted', 5), a('reduced', 3), a('overturned', 2), a('replaced', 2), a('ended', 400)], now), 4);
});

test('report reasons map to the most serious rule', () => {
  assert.equal(e.ruleFromReasons({ spam: 3, scam: 1 }), 'scam');
  assert.equal(e.ruleFromReasons({ inappropriate: 2 }), 'sexual');
  assert.equal(e.ruleFromReasons({}), 'other');
});

test('appeals: once per decision, one open at a time, within the window', () => {
  const active = { id: 'a1', level: 'suspension', status: 'active', startedAtMs: now - 60 * DAY };
  assert.equal(e.appealState(active, [], now).canAppeal, true, 'in force: always');
  assert.equal(e.appealState(active, [{ actionId: 'a1', status: 'denied' }], now).why, 'decided');
  assert.equal(e.appealState(active, [{ actionId: 'old', status: 'open' }], now).why, 'open');
  const oldWarning = { id: 'w', level: 'warning', status: 'ended', startedAtMs: now - 31 * DAY };
  assert.equal(e.appealState(oldWarning, [], now).why, 'too_late');
  assert.equal(e.validAppealText('too short').ok, false);
  assert.equal(e.validAppealText('x'.repeat(1001)).ok, false);
  assert.equal(e.normalizeEnforcement({ level: 'suspension', rule: 'spam', reason: 'Selling', days: 0 }).ok, false);
  assert.equal(e.normalizeEnforcement({ level: 'ban', rule: 'nope', reason: 'x y z' }).ok, false);
});

// ---------- End to end ----------
const h = createHarness({ port: 3211, env: { TERMII_API_KEY: 'termii_test_key', TERMII_EMAIL_CONFIG_ID: 'cfg-123' } });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com', metadata: { creationTime: new Date(now - 60 * DAY).toUTCString() }, ...(extra.auth || {}) };
  store.set('users/' + uid, { displayName: uid, ...(extra.admin ? { role: 'admin' } : {}), ...(extra.user || {}) });
  store.set('public_profiles/' + uid, { displayName: uid, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}
const as = (uid) => ({ Authorization: 'Bearer tok_' + uid });
const docsIn = (col) => [...store.keys()].filter(k => k.startsWith(col + '/') && k.split('/').length === 2).map(k => ({ id: k.split('/')[1], ...store.get(k) }));

test('a warning: the account keeps working, the member reads it and taps I understand', async () => {
  const boss = user('boss', { admin: true });
  user('kemi');
  const r = await h.request('POST', '/admin/enforce', { userId: 'kemi', level: 'warning', rule: 'harassment', reason: 'Kept messaging after being asked to stop.' }, boss);
  assert.equal(r.status, 200, r.body);
  assert.notEqual(state.authUsers.kemi.customClaims?.restricted, true, 'not restricted');
  assert.equal(store.get('public_profiles/kemi').active, true);
  const s = await h.request('GET', '/account/standing', undefined, as('kemi'));
  assert.equal(s.json.status, 'warning');
  assert.equal(s.json.action.ruleTitle, 'Be respectful');
  assert.equal(s.json.acknowledged, false);
  assert.equal(s.json.canAppeal, true);
  await h.request('POST', '/account/standing/ack', { what: 'warning' }, as('kemi'));
  assert.equal((await h.request('GET', '/account/standing', undefined, as('kemi'))).json.acknowledged, true);
  user('someone');
  assert.equal((await h.request('POST', '/reports', { reportedUserId: 'someone', reason: 'spam' }, as('kemi'))).status, 200, 'app still works');
});

test('a suspension: everything is refused except seeing why, appealing and deleting the account', async () => {
  const boss = user('boss', { admin: true });
  user('tunde');
  const r = await h.request('POST', '/admin/enforce', { userId: 'tunde', level: 'suspension', days: 7, rule: 'fake', reason: 'Profile photos belong to someone else.' }, boss);
  assert.equal(r.status, 200, r.body);
  assert.equal(state.authUsers.tunde.customClaims.restricted, true);
  assert.ok(state.authUsers.tunde.customClaims.restrictedUntil > now + 6 * DAY);
  assert.equal(store.get('users/tunde').accountStatus, 'suspended');
  assert.equal(store.get('public_profiles/tunde').active, false);
  user('someone');
  const blocked = await h.request('POST', '/reports', { reportedUserId: 'someone', reason: 'spam' }, as('tunde'));
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.code, 'account_restricted');
  const s = await h.request('GET', '/account/standing', undefined, as('tunde'));
  assert.equal(s.status, 200, s.body);
  assert.equal(s.json.status, 'suspended');
  assert.equal(s.json.action.reason, 'Profile photos belong to someone else.');
  assert.ok(s.json.action.endsAt > now);
  assert.equal(s.json.action.permanent, false);
  assert.equal(s.json.canAppeal, true);
});

test('appeal accepted: the account comes back and the strike is removed', async () => {
  const boss = user('boss', { admin: true });
  user('ada');
  await h.request('POST', '/admin/enforce', { userId: 'ada', level: 'ban', rule: 'scam', reason: 'Asked a member for money.' }, boss);
  assert.equal(store.get('users/ada').accountStatus, 'banned');
  assert.equal((await h.request('POST', '/account/appeal', { text: 'short' }, as('ada'))).status, 400);
  const ap = await h.request('POST', '/account/appeal', { text: 'That was my brother on my phone asking for his own transport money back, I can show the chat.' }, as('ada'));
  assert.equal(ap.status, 200, ap.body);
  assert.equal((await h.request('POST', '/account/appeal', { text: 'Please look at this again, it really was a misunderstanding.' }, as('ada'))).status, 409, 'one open appeal');
  assert.equal((await h.request('GET', '/admin/appeals', undefined, as('ada'))).status, 403, 'members cannot see the appeals page');
  const list = await h.request('GET', '/admin/appeals', undefined, boss);
  assert.equal(list.status, 200, list.body);
  assert.equal(list.json.appeals.length, 1);
  assert.equal(list.json.appeals[0].action.level, 'ban');
  assert.match(list.json.appeals[0].text, /brother/);
  const dec = await h.request('POST', '/admin/appeals/decide', { id: list.json.appeals[0].id, decision: 'accept' }, boss);
  assert.equal(dec.status, 200, dec.body);
  assert.notEqual(state.authUsers.ada.customClaims.restricted, true);
  assert.equal(store.get('users/ada').suspended, false);
  assert.equal(store.get('public_profiles/ada').active, true);
  const s = await h.request('GET', '/account/standing', undefined, as('ada'));
  assert.equal(s.json.status, 'active');
  assert.equal(s.json.strikes, 0, 'overturned: strike removed');
  assert.equal(s.json.notice.type, 'appeal_accepted');
  await h.request('POST', '/account/standing/ack', { what: 'notice' }, as('ada'));
  assert.equal((await h.request('GET', '/account/standing', undefined, as('ada'))).json.notice, null);
  assert.equal((await h.request('POST', '/admin/appeals/decide', { id: list.json.appeals[0].id, decision: 'deny', note: 'No.' }, boss)).status, 400);
});

test('appeal denied: the decision stays and the member sees the note; no second appeal', async () => {
  const boss = user('boss', { admin: true });
  user('femi');
  await h.request('POST', '/admin/enforce', { userId: 'femi', level: 'suspension', days: 30, rule: 'harassment', reason: 'Repeated insults after warnings.' }, boss);
  await h.request('POST', '/account/appeal', { text: 'I did not insult anybody, they insulted me first and I replied.' }, as('femi'));
  const id = docsIn('appeals')[0].id;
  assert.equal((await h.request('POST', '/admin/appeals/decide', { id, decision: 'deny' }, boss)).status, 400, 'a note is needed');
  const dec = await h.request('POST', '/admin/appeals/decide', { id, decision: 'deny', note: 'The messages show repeated insults from your account.' }, boss);
  assert.equal(dec.status, 200, dec.body);
  const s = await h.request('GET', '/account/standing', undefined, as('femi'));
  assert.equal(s.json.status, 'suspended');
  assert.equal(s.json.appeal.status, 'denied');
  assert.equal(s.json.appeal.note, 'The messages show repeated insults from your account.');
  assert.equal(s.json.canAppeal, false);
  assert.equal((await h.request('POST', '/account/appeal', { text: 'Please look again, I promise I was not the one who started it.' }, as('femi'))).status, 409);
});

test('appeal reduced: the account comes back and a warning stays on record', async () => {
  const boss = user('boss', { admin: true });
  user('bola');
  await h.request('POST', '/admin/enforce', { userId: 'bola', level: 'suspension', days: 7, rule: 'sexual', reason: 'Explicit photo in profile.' }, boss);
  await h.request('POST', '/account/appeal', { text: 'It was a swimsuit photo from the beach, I have now removed it anyway.' }, as('bola'));
  const id = docsIn('appeals')[0].id;
  assert.equal((await h.request('POST', '/admin/appeals/decide', { id, decision: 'reduce' }, boss)).status, 200);
  assert.equal(store.get('users/bola').suspended, false);
  const act = docsIn('enforcement_actions').find(a => a.uid === 'bola');
  assert.equal(act.status, 'reduced');
  assert.equal(act.level, 'warning');
  assert.equal((await h.request('GET', '/account/standing', undefined, as('bola'))).json.strikes, 1);
});

test('a timed suspension ends by itself when the time is up', async () => {
  const boss = user('boss', { admin: true });
  user('chidi');
  await h.request('POST', '/admin/enforce', { userId: 'chidi', level: 'suspension', days: 1, rule: 'spam', reason: 'Advertising a phone shop.' }, boss);
  // The day passes.
  const act = docsIn('enforcement_actions').find(a => a.uid === 'chidi');
  store.set('enforcement_actions/' + act.id, { ...store.get('enforcement_actions/' + act.id), endsAtMs: Date.now() - 1000 });
  state.authUsers.chidi.customClaims.restrictedUntil = Date.now() - 1000;
  const r = await h.request('GET', '/account/standing', undefined, as('chidi'));
  assert.equal(r.json.status, 'active');
  assert.equal(r.json.notice.type, 'ended');
  assert.notEqual(state.authUsers.chidi.customClaims.restricted, true);
  assert.equal(store.get('public_profiles/chidi').active, true);
  assert.equal(store.get('enforcement_actions/' + act.id).status, 'ended', 'still counts as a strike');
});

test('next offence moves one step up the ladder (recommended to the admin)', async () => {
  const boss = user('boss', { admin: true });
  user('ngozi_uid_000000000001');
  await h.request('POST', '/admin/enforce', { userId: 'ngozi_uid_000000000001', level: 'warning', rule: 'spam', reason: 'Promoting an Instagram page.' }, boss);
  const found = await h.request('GET', '/admin/users/search?q=ngozi_uid_000000000001', undefined, boss);
  const m = found.json.members[0];
  assert.equal(m.status, 'warning');
  assert.equal(m.strikes, 1);
  assert.deepEqual(m.recommend.spam, { level: 'suspension', days: 1 });
  assert.equal(m.history.length, 1);
});

test('automatic action from reports is a 7-day suspension waiting for review, never a ban', async () => {
  user('fraud');
  for (const [i, reason] of ['scam', 'scam', 'violence', 'scam', 'sexual'].entries()) await h.request('POST', '/reports', { reportedUserId: 'fraud', reason }, user('rep' + i));
  const st = store.get('users/fraud').standing;
  assert.equal(st.level, 'suspension');
  assert.equal(st.days, 7);
  assert.equal(st.by, 'auto');
  assert.equal(st.rule, 'violence');
  const s = await h.request('GET', '/account/standing', undefined, as('fraud'));
  assert.equal(s.json.action.automatic, true);
  assert.equal(s.json.canAppeal, true);
  // An admin who confirms it with a ban: the automatic suspension doesn't count as a second strike.
  const boss = user('boss', { admin: true });
  const dec = await h.request('POST', '/admin/report-cases/decide', { uid: 'fraud', action: 'suspend', level: 'ban', rule: 'scam', note: 'Asked three members for money.' }, boss);
  assert.equal(dec.status, 200, dec.body);
  assert.equal(store.get('users/fraud').accountStatus, 'banned');
  assert.equal((await h.request('GET', '/account/standing', undefined, as('fraud'))).json.strikes, 1);
});

test('admins can not be actioned; bad input is refused with a clear message', async () => {
  const boss = user('boss', { admin: true });
  user('boss2', { admin: true });
  user('x');
  assert.equal((await h.request('POST', '/admin/enforce', { userId: 'boss2', level: 'ban', rule: 'scam', reason: 'test reason' }, boss)).status, 400);
  const bad = await h.request('POST', '/admin/enforce', { userId: 'x', level: 'suspension', rule: 'spam', reason: 'Selling things' }, boss);
  assert.equal(bad.status, 400);
  assert.match(bad.json.error, /how long/);
  assert.equal((await h.request('POST', '/admin/enforce', { userId: 'x', level: 'warning', rule: 'spam', reason: 'x' }, as('x'))).status, 403);
});

test('a banned member who deletes their account cannot sign up again with the same email or number', async () => {
  const boss = user('boss', { admin: true });
  user('gone', { user: { email: 'gone@example.com', phone: '+2348030000000' } });
  store.set('phone_numbers/+2348030000000', { uid: 'gone' });
  await h.request('POST', '/admin/enforce', { userId: 'gone', level: 'ban', rule: 'violence', reason: 'Threatened a member.' }, boss);
  const del = await h.request('POST', '/account/delete', {}, as('gone'));
  assert.equal(del.status, 200, del.body);
  assert.equal(store.get('phone_numbers/+2348030000000').banned, true, 'number stays taken');
  assert.ok(docsIn('banned_identities').some(d => d.kind === 'email'));
  const again = await h.request('POST', '/auth/email-code/send', { email: 'gone@example.com' });
  assert.equal(again.status, 403, again.body);
  assert.equal(again.json.code, 'email_banned');
  const other = await h.request('POST', '/auth/email-code/send', { email: 'someone.new@example.com' });
  assert.equal(other.status, 200, other.body);
});

test('members can not lift their own suspension, edit strikes or answer their own appeal', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /request\.auth\.token\.get\('restricted', false\) != true/);
  assert.match(rules, /'standing','standingNotice'/);
  for (const col of ['enforcement_actions', 'appeals', 'banned_identities']) assert.match(rules, new RegExp(`match /${col}/\\{id\\} \\{\\s*allow read, write: if false;`));
});

test('the app shows the standing screen instead of signing the member out', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /function showAccountStanding\(/);
  assert.match(cfg, /\/account\/appeal/);
  assert.match(cfg, /Delete account/);
  assert.match(cfg, /Community Guidelines/);
  assert.doesNotMatch(cfg, /window\.alert\('Your account has been suspended/);
  assert.match(cfg, /getIdToken\(true\)/, 'a fresh sign-in once let back in');
  assert.match(read('css/account.css'), /\.standing-screen/);
  assert.match(read('script.js'), /showAccountStanding\(docData\)/);
});

test('the admin board has the appeals page and the Take action box', () => {
  const html = read('admin.html');
  for (const s of ['data-page="appeals"', 'id="appealsList"', '/admin/appeals/decide', '/admin/enforce', 'function enforceDialog', '/admin/enforcement/rules', 'Reduce to a warning']) assert.ok(html.includes(s), s);
});

test('the rules and terms describe the steps and appeals plainly', () => {
  global.window = {};
  require('../legal-content.js');
  const L = global.window.HMBS_LEGAL;
  for (const t of ['24-hour suspension', '7-day suspension', '30-day suspension', 'Permanent ban', 'Appeal']) assert.ok(L.guidelines.body.includes(t), t);
  assert.match(L.terms.body, /appeal each decision once/);
  assert.match(L.terms.body, /never bans anyone by itself/);
  assert.match(L.privacy.body, /Warnings, suspensions, bans and appeals/);
});
