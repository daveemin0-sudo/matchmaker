/* Link-up: a plan to meet inside a chat, on only when both say so. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');
const { whenText } = require('../webhook-server/linkup');

const h = createHarness({ port: 3312 });
const { store, state } = h;
test.before(() => h.start());
test.after(() => h.stop());
const as = (uid) => ({ Authorization: 'Bearer tok-' + uid });
test.beforeEach(() => {
  h.reset();
  for (const uid of ['ada', 'tunde', 'eve']) {
    store.set('users/' + uid, { displayName: uid });
    state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
    state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  }
  store.set('matches/ada_tunde', { users: ['ada', 'tunde'] });
});
const HOUR = 3600000;
const lid = (c) => c.repeat(24);
const ask = (who, extra = {}) => h.request('POST', '/linkup', { to: who === 'ada' ? 'tunde' : 'ada', lid: lid('a'), what: 'Jollof and a walk', place: 'Lekki Phase 1', atMs: Date.now() + 5 * HOUR, ...extra }, as(who));
const answer = (who, to, a, id = 'linkup_' + lid('a')) => h.request('POST', '/linkup/answer', { to, id, answer: a }, as(who));
const card = (c = 'a') => store.get('matches/ada_tunde/messages/linkup_' + lid(c));
const messages = () => [...store.keys()].filter(k => k.startsWith('matches/ada_tunde/messages/'));

test('one asks, the other says yes, and it is on; retries change nothing', async () => {
  assert.equal((await ask('ada')).status, 200); assert.equal((await ask('ada')).status, 200);
  assert.equal(messages().length, 1); assert.deepEqual(card().linkup.in, ['ada']); assert.equal(card().sender, 'ada');
  assert.match(card().text, /^Link-up: \w{3} \d+ \w+, .* (am|pm)\. Jollof and a walk, Lekki Phase 1$/);
  assert.equal(store.get('matches/ada_tunde').lastSender, 'ada');
  await new Promise(r => setTimeout(r, 30)); const pushes = state.pushes.length;
  const yes = await answer('tunde', 'ada', 'in'); assert.deepEqual(yes.json.linkup.in, ['ada', 'tunde']); assert.equal((await answer('tunde', 'ada', 'in')).status, 200);
  assert.deepEqual(card().linkup.in, ['ada', 'tunde']); assert.equal(messages().length, 2, 'the yes is said once in the chat');
  const said = store.get(`matches/ada_tunde/messages/linkup_${lid('a')}_in`); assert.equal(said.sender, 'tunde'); assert.match(said.text, /^I’m in\. See you /); assert.equal(said.replyTo.id, 'linkup_' + lid('a'));
  assert.ok(state.pushes.length - pushes <= 1);
});

test('nobody can answer for someone else, or from outside the chat', async () => {
  await ask('ada');
  await answer('ada', 'tunde', 'in'); assert.deepEqual(card().linkup.in, ['ada'], 'saying yes to your own plan adds nobody');
  assert.equal((await answer('eve', 'ada', 'in')).status, 403); assert.equal((await h.request('POST', '/linkup', { to: 'ada', lid: lid('b'), what: 'Suya', place: 'Yaba', atMs: Date.now() + HOUR }, as('eve'))).status, 403);
  const rules = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  assert.match(rules, /!request\.resource\.data\.keys\(\)\.hasAny\(\['linkup', 'linkupOpen'\]\)/);
});

test('saying no, calling it off, and answering too late', async () => {
  await ask('ada'); await answer('tunde', 'ada', 'out');
  assert.equal(card().linkup.state, 'off'); assert.equal(card().linkup.offBy, 'tunde'); assert.match(store.get(`matches/ada_tunde/messages/linkup_${lid('a')}_off`).text, /^I can’t make /);
  assert.equal((await answer('tunde', 'ada', 'in')).json.code, 'off');
  await ask('ada', { lid: lid('b') }); await answer('tunde', 'ada', 'in', 'linkup_' + lid('b')); await answer('ada', 'tunde', 'out', 'linkup_' + lid('b'));
  assert.match(store.get(`matches/ada_tunde/messages/linkup_${lid('b')}_off`).text, /^I’ve called off our link-up/);
  await ask('ada', { lid: lid('c') }); const c = card('c'); store.set('matches/ada_tunde/messages/linkup_' + lid('c'), { ...c, linkup: { ...c.linkup, atMs: Date.now() - HOUR } });
  assert.equal((await answer('tunde', 'ada', 'in', 'linkup_' + lid('c'))).json.code, 'past');
  store.set('matches/ada_tunde/messages/linkup_' + lid('c'), { ...c, deleted: true }); assert.equal((await answer('tunde', 'ada', 'in', 'linkup_' + lid('c'))).json.code, 'gone');
});

test('a new plan takes the place of the open one, and is asked again', async () => {
  await ask('ada'); await answer('tunde', 'ada', 'in');
  assert.equal((await ask('tunde', { lid: lid('b'), what: 'Suya' })).status, 200);
  assert.equal(card('a').linkup.state, 'moved'); assert.deepEqual(card('b').linkup.in, ['tunde']);
  assert.equal((await answer('ada', 'tunde', 'in', 'linkup_' + lid('a'))).json.code, 'moved');
});

test('a plan whose time has passed keeps its answer when a new one is made', async () => {
  await ask('ada'); await answer('tunde', 'ada', 'in');
  const a = card('a'); store.set('matches/ada_tunde/messages/linkup_' + lid('a'), { ...a, linkup: { ...a.linkup, atMs: Date.now() - HOUR } });
  assert.equal((await ask('tunde', { lid: lid('b') })).status, 200);
  assert.equal(card('a').linkup.state, 'open', 'they met: it was not moved'); assert.equal(card('a').linkupOpen, false);
  assert.equal(card('b').linkup.state, 'open');
});

test('what a plan needs; blocked chats and "only verified people" are respected', async () => {
  for (const bad of [{ what: ' ' }, { place: '' }, { atMs: Date.now() - HOUR }, { atMs: Date.now() + 90 * 24 * HOUR }, { atMs: 'soon' }, { what: 'x'.repeat(61) }, { lid: '../x' }]) assert.equal((await ask('ada', bad)).status, 400, JSON.stringify(bad));
  store.set('users/tunde', { displayName: 'tunde', privacy: { onlyVerified: true } }); assert.equal((await ask('ada')).json.code, 'verify');
  store.set('users/ada', { displayName: 'ada', isVerified: true }); assert.equal((await ask('ada')).status, 200);
  store.set('blocks/tunde_ada', { blockedBy: 'tunde', blockedUserId: 'ada' }); assert.equal((await ask('ada', { lid: lid('d') })).status, 403); assert.equal(messages().length, 1);
});

test('the words use Nigeria’s clock', () => {
  assert.equal(whenText(Date.parse('2026-12-27T15:00:00Z')), 'Sun 27 Dec, 4 pm'); assert.equal(whenText(Date.parse('2026-12-27T11:30:00Z')), 'Sun 27 Dec, 12:30 pm'); assert.equal(whenText(Date.parse('2026-12-26T23:00:00Z')), 'Sun 27 Dec, 12 am');
});
