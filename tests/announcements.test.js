/* Official Hook Me by Sam channel: only admins post, every member reads, nobody replies. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3198, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo' } });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com', ...(extra.admin ? { admin: true } : {}) };
  state.authUsers[uid] = { uid, email: uid + '@example.com' };
  store.set('users/' + uid, { displayName: uid, ...(extra.admin ? { role: 'admin' } : {}) });
  return { Authorization: 'Bearer tok_' + uid };
}

test('only an admin can post; members read the newest first', async () => {
  const member = user('ada');
  const boss = user('boss', { admin: true });
  assert.equal((await h.request('POST', '/admin/announcements', { body: 'Hi all' }, member)).status, 403);
  assert.equal((await h.request('POST', '/admin/announcements', { body: '' }, boss)).status, 400);
  const r1 = await h.request('POST', '/admin/announcements', { title: 'Safety', body: 'Never send money.' }, boss);
  assert.equal(r1.status, 200, r1.body);
  await new Promise(r => setTimeout(r, 5));
  await h.request('POST', '/admin/announcements', { body: 'New: notes with likes', ctaAction: 'upgrade', ctaLabel: 'See plans' }, boss);
  const list = await h.request('GET', '/announcements', undefined, member);
  assert.equal(list.status, 200, list.body);
  assert.deepEqual(list.json.items.map(a => a.body), ['New: notes with likes', 'Never send money.']);
  assert.equal(list.json.items[0].ctaAction, 'upgrade');
  assert.equal((await h.request('GET', '/announcements', undefined, {})).status, 401, 'signed-in members only');
});

test('buttons and pictures are checked: known actions, https links only', async () => {
  const boss = user('boss', { admin: true });
  assert.equal((await h.request('POST', '/admin/announcements', { body: 'x', ctaAction: 'url', ctaLabel: 'Go', ctaUrl: 'javascript:alert(1)' }, boss)).status, 400);
  assert.equal((await h.request('POST', '/admin/announcements', { body: 'x', imageUrl: 'http://insecure/x.jpg' }, boss)).status, 400);
  assert.equal((await h.request('POST', '/admin/announcements', { body: 'x', ctaAction: 'verify' }, boss)).status, 400, 'a button needs a label');
  const ok = await h.request('POST', '/admin/announcements', { body: 'x', ctaAction: 'hack', ctaLabel: 'Go' }, boss);
  assert.equal(ok.status, 200);
  const saved = [...store.keys()].filter(k => k.startsWith('announcements/')).map(k => store.get(k))[0];
  assert.equal(saved.ctaAction, '', 'unknown actions are dropped');
});

test('an admin can delete a mistake', async () => {
  const boss = user('boss', { admin: true });
  const r = await h.request('POST', '/admin/announcements', { body: 'oops' }, boss);
  assert.equal((await h.request('POST', '/admin/announcements/delete', { id: r.json.id }, boss)).status, 200);
  assert.ok(!store.has('announcements/' + r.json.id));
  assert.equal((await h.request('POST', '/admin/announcements/delete', { id: r.json.id }, user('ada'))).status, 403);
});

test('app: pinned, verified, read-only chat at the top of Messages, counted in the badge', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  // Not pinned: placed among the chats by the time of its newest message.
  // (Chats you pinned yourself still stay above it.)
  assert.match(app, /if \(!officialPlaced && !pinnedChatIds\.has\(String\(u\.id\)\) && officialAt >= getLatestChatTimestamp\(u\)\) \{ rows\.push\(officialRow\); officialPlaced = true; \}/);
  assert.match(app, /col\.innerHTML = archivedBannerHtml \+ rows\.join\(''\);/);
  assert.match(app, /col\.innerHTML = officialRowHtml\(filterQuery \|\| ''\) \+ `\s*<div class="empty">/, 'also shown before the first match');
  assert.match(app, /Only Hook Me by Sam can send messages/);
  assert.match(app, /getTotalUnreadCount\(\) \+ \(typeof officialUnreadCount === 'function' \? officialUnreadCount\(\) : 0\)/);
  assert.match(app, /We will never ask for your password, codes or bank details/);
  const thread = app.slice(app.indexOf('function renderOfficialThread() {'), app.indexOf('function openOfficialChannel() {'));
  assert.doesNotMatch(thread, /\$\{a\.(title|body|imageUrl|ctaLabel|ctaUrl)\}/, 'everything from the server is escaped');
  assert.match(app, /var _official = /, 'safe to use during start-up');
});
