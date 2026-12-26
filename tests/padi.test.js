/* My padi says: friends write without an account; nothing shows until the member says so. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');
const padi = require('../webhook-server/padi');
const h = createHarness({ port: 3312 });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => { h.reset(); });
test.after(() => h.stop());
const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('a photo').toString('base64');
function member(uid, pub = {}, priv = {}) {
  store.set('users/' + uid, { displayName: uid, ...priv });
  store.set('public_profiles/' + uid, { active: true, displayName: uid + ' Surname', age: 25, gender: 'female', image: PHOTO, photos: [PHOTO], ...pub });
  state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  return { Authorization: 'Bearer tok-' + uid };
}
const codeOf = async (who, body = {}) => (await h.request('POST', '/padi/link', body, who)).json.link.split('?c=')[1];
let ip = 0;
const write = (code, text, extra = {}) => h.request('POST', '/padi/page/' + code, { name: 'Bola', known: '4 to 9 years', text, ...extra }, { 'X-Forwarded-For': `10.0.0.${++ip}` });
const mine = async (who) => (await h.request('GET', '/padi', undefined, who)).json.notes;
const decide = (who, id, action) => h.request('POST', '/padi/decide', { id, action }, who);

test('a friend writes with only the link; the member reads it first, and only then does it show', async () => {
  const sam = member('sam', {}, { referralCode: 'SAM123' }), ada = member('ada');
  const code = await codeOf(sam);
  assert.equal(await codeOf(sam), code, 'one link per member');
  const page = (await h.request('GET', '/padi/page/' + code)).json;
  assert.equal(page.name, 'sam'); assert.doesNotMatch(JSON.stringify(page), /Surname|example\.com|"age"/);
  const sent = await write(code, 'He will be late, but he will bring suya.');
  assert.deepEqual(sent.json, { success: true, join: 'https://hookmebysam.com/?ref=SAM123' });
  const seen = async () => (await h.request('GET', '/discovery', undefined, ada)).json.users.find(u => u.id === 'sam').padi;
  assert.equal(await seen(), undefined, 'not public yet');
  const [note] = await mine(sam);
  assert.equal(note.shown, false);
  assert.equal((await decide(sam, note.id, 'show')).status, 200);
  assert.deepEqual(await seen(), [{ name: 'Bola', known: '4 to 9 years', text: 'He will be late, but he will bring suya.' }]);
  await decide(sam, note.id, 'hide'); assert.equal(await seen(), undefined);
  await decide(sam, note.id, 'show'); await decide(sam, note.id, 'delete'); assert.equal(await seen(), undefined);
  assert.equal((await mine(sam)).length, 0);
});

test('the friend page gives out a cloth, not an account id, and it is the same cloth as in the app', () => {
  const window = {}; require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../cloth.js'), 'utf8'), { window, encodeURIComponent, document: {} });
  for (let i = 0; i < 200; i++) assert.equal(padi.clothFromId('user' + i), window.Cloth.fromId('user' + i));
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../webhook-server/padi.js'), 'utf8'), /id: o\.uid/);
});

test('nobody else can read, show or delete the notes, and three show at most', async () => {
  const sam = member('sam'), eve = member('eve'), code = await codeOf(sam);
  for (let i = 0; i < 4; i++) await write(code, 'Line number ' + i);
  const list = await mine(sam);
  assert.equal((await mine(eve)).length, 0);
  for (const a of ['show', 'hide', 'delete']) assert.equal((await decide(eve, list[0].id, a)).status, 404);
  assert.equal((await h.request('GET', '/padi')).status, 401);
  for (const n of list.slice(0, 3)) assert.equal((await decide(sam, n.id, 'show')).status, 200);
  assert.equal((await decide(sam, list[3].id, 'show')).json.code, 'full');
  assert.equal(store.get('public_profiles/sam').padi.length, 3);
});

test('a new link stops the old one; hidden or deleted members have no page', async () => {
  const sam = member('sam'), old = await codeOf(sam), fresh = await codeOf(sam, { renew: true });
  assert.notEqual(old, fresh);
  assert.equal((await write(old, 'hello there')).status, 404); assert.equal((await write(fresh, 'hello there')).status, 200);
  store.set('public_profiles/sam', { ...store.get('public_profiles/sam'), active: false });
  assert.equal((await h.request('GET', '/padi/page/' + fresh)).status, 404);
  for (const bad of ['x', '../users', 'a'.repeat(13)]) assert.equal((await h.request('GET', '/padi/page/' + encodeURIComponent(bad))).status, 404);
});

test('what a friend sends is checked: name, words, length, contact details, repeats and floods', async () => {
  const sam = member('sam'), code = await codeOf(sam);
  for (const [text, extra] of [['', {}], ['call 08031234567', {}], ['x'.repeat(141), {}], ['good person', { name: '' }], ['good person', { name: '<b>Bo</b>' }], ['good person', { known: 'forever' }]]) assert.equal((await write(code, text, extra)).status, 400, text + JSON.stringify(extra));
  for (const name of ['Bọ́lá', 'Chukwu-Emeka', 'Mama T.']) assert.equal(padi.friendName(name), name);
  await write(code, 'good person'); await write(code, 'good person');
  assert.equal((await mine(sam)).length, 1, 'the same note twice is one note');
  for (let i = 0; i < 25; i++) await write(code, 'line ' + i);
  assert.equal((await mine(sam)).length, 20);
  let last; for (let i = 0; i < 17; i++) last = await h.request('POST', '/padi/page/' + code, { name: 'Bo', known: '1 to 3 years', text: 'hello' }, { 'X-Forwarded-For': '10.9.9.9' });
  assert.equal(last.status, 429);
});

test('a report keeps the notes that were showing, and deleting the account removes them all', async () => {
  const sam = member('sam'), ada = member('ada'), code = await codeOf(sam);
  await write(code, 'Something rude.'); await decide(sam, (await mine(sam))[0].id, 'show');
  await h.request('POST', '/reports', { reportedUserId: 'sam', reason: 'harassment' }, ada);
  assert.equal([...store.entries()].find(([k]) => k.startsWith('reports/'))[1].padiNotes[0].text, 'Something rude.');
  await h.request('POST', '/account/delete', {}, sam);
  assert.deepEqual([...store.keys()].filter(k => k.startsWith('padi_')), []);
});

test('phones have no direct access, the page never prints words as code, and the app opens the link', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.doesNotMatch(read('firestore.rules'), /padi_/);
  assert.doesNotMatch(read('padi.html'), /innerHTML|insertAdjacentHTML|document\.write/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java'), /"\/padi"\.equals\(link\.getPath\(\)\)/);
});
