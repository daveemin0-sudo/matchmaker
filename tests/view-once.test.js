/* View once photos and videos: opened one time, link never in the chat, reports keep evidence. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const h = createHarness({ port: 3221, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo' } });
const { store, state } = h;
const URL_IMG = 'https://res.cloudinary.com/demo/image/upload/v1712/hookmebysam/chat_media/ada_bob/x1.jpg';

const deletes = [];
const realFetch = global.fetch;
function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
function seed() {
  store.set('matches/ada_bob', { users: ['ada', 'bob'] });
  store.set('users/ada', { name: 'Ada' });
  store.set('users/bob', { name: 'Bob' });
}
const send = (body = {}) => h.request('POST', '/viewonce/send', { toUserId: 'bob', url: URL_IMG, kind: 'image', localId: 'local_vo_1', ...body }, asUser('ada'));

test.before(async () => {
  await h.start();
  global.fetch = async (url, opts = {}) => {
    if (String(url).includes('api.cloudinary.com') && opts.method === 'DELETE') { deletes.push(String(url)); return { ok: true, json: async () => ({}) }; }
    return realFetch(url, opts);
  };
});
test.beforeEach(() => { h.reset(); deletes.length = 0; });
test.after(() => { global.fetch = realFetch; return h.stop(); });

test('sending: the chat message carries no link; the link is kept server-side', async () => {
  seed();
  const r = await send();
  assert.equal(r.status, 200);
  const msgKey = [...store.keys()].find(k => k.startsWith('matches/ada_bob/messages/'));
  const msg = store.get(msgKey);
  assert.equal(msg.viewOnce, true);
  assert.equal(msg.viewOnceKind, 'image');
  assert.equal(msg.localId, 'local_vo_1');
  assert.ok(!JSON.stringify(msg).includes('res.cloudinary.com'), 'no link in the chat');
  const vo = store.get('view_once/' + r.json.id);
  assert.equal(vo.url, URL_IMG);
  assert.equal(vo.recipient, 'bob');
  assert.equal(vo.opened, false);
  assert.equal(store.get('matches/ada_bob').lastMessage, '📷 Photo (view once)');
  assert.equal((await send({ url: 'https://evil.example.com/x.jpg' })).status, 400, 'only our own storage');
  assert.equal((await send({ url: 'https://res.cloudinary.com/othercloud/image/upload/v1/x.jpg' })).status, 400);
});

test('opening: only the recipient, only once; the sender can’t; the chat shows Opened', async () => {
  seed();
  const { json } = await send();
  assert.equal((await h.request('POST', '/viewonce/open', { id: json.id }, asUser('ada'))).status, 404, 'not even the sender');
  const first = await h.request('POST', '/viewonce/open', { id: json.id }, asUser('bob'));
  assert.equal(first.status, 200);
  assert.equal(first.json.url, URL_IMG);
  const again = await h.request('POST', '/viewonce/open', { id: json.id }, asUser('bob'));
  assert.equal(again.status, 410);
  assert.equal(again.json.url, undefined);
  const msg = store.get(`matches/ada_bob/messages/${json.messageId}`);
  assert.equal(msg.viewOnceOpened, true);
  assert.equal(msg.read, true);
});

test('blocked chats can’t send or open', async () => {
  seed();
  const { json } = await send();
  store.set('blocks/bob_ada', { at: 1 });
  assert.equal((await send()).status, 403);
  assert.equal((await h.request('POST', '/viewonce/open', { id: json.id }, asUser('bob'))).status, 403);
});

test('reporting the sender keeps their recent view once media as evidence for the safety team', async () => {
  seed();
  const a = (await send()).json;
  await send();
  await h.request('POST', '/viewonce/open', { id: a.id }, asUser('bob'));
  const rep = await h.request('POST', '/reports', { reportedUserId: 'ada', reason: 'inappropriate' }, asUser('bob'));
  assert.equal(rep.status, 200);
  const report = [...store].find(([k]) => k.startsWith('reports/'))[1];
  assert.equal(report.viewOnceEvidence.length, 2, 'opened and unopened, both kept');
  assert.ok(report.viewOnceEvidence.every(e => e.url === URL_IMG && e.kind === 'image'));
  const kept = [...store].filter(([k]) => k.startsWith('view_once/')).map(([, v]) => v);
  assert.ok(kept.every(v => v.reportedAtMs > 0), 'marked so the cleanup keeps them (30 days)');
});

test('cleanup rules: opened → deleted after 10 minutes, unopened → after 14 days, reported → after 30 days', () => {
  const src = read('webhook-server/index.js');
  assert.match(src, /const VIEW_ONCE_TTL_MS = 14 \* 24 \* 3600 \* 1000;/);
  assert.match(src, /const VIEW_ONCE_GRACE_MS = 10 \* 60 \* 1000;/);
  assert.match(src, /const VIEW_ONCE_EVIDENCE_MS = 30 \* 24 \* 3600 \* 1000;/);
  assert.match(src, /\? now - reportedAt > VIEW_ONCE_EVIDENCE_MS\s*: \(openedAt \? now - openedAt > VIEW_ONCE_GRACE_MS : now > \(Number\(v\.expiresAtMs\) \|\| 0\)\);/);
  assert.match(src, /await deleteHostedMedia\(v\.url\);\n\s*await d\.ref\.set\(\{ purged: true, url: ''/, 'the file is deleted and the link forgotten');
  assert.match(src, /viewOnceExpired: true/);
  assert.match(src, /setInterval\(\(\) => \{ sweepViewOnce\(true\)/);
});

test('rules: view once records are server-only', () => {
  assert.match(read('firestore.rules'), /match \/view_once\/\{id\} \{\n      allow read, write: if false;/);
});

test('app: View once button, no caption, link fetched once, viewer closes when leaving, Android blocks screenshots', () => {
  const app = read('script.js');
  const html = read('index.html');
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(html, /id="mpxViewOnceBtn"[^>]*onclick="toggleViewOnce\(\)"/);
  assert.match(app, /if \(viewOnce\) \{ await sendViewOnceItems\(queueSnapshot, partnerId\); return; \}/);
  assert.match(app, /fetch\(`\$\{BACKEND_URL\}\/viewonce\/send`/);
  assert.match(app, /fetch\(`\$\{BACKEND_URL\}\/viewonce\/open`/);
  assert.match(app, /const canOpen = !isSent && !state && msg\.viewOnceId;/, 'the sender can’t open it');
  assert.match(app, /document\.visibilityState === 'hidden'\) close\(\);/);
  assert.match(app, /p\.setSecure\(\{ on \}\)/);
  assert.match(app, /nsfwScore\(url\)\.then\(sc => \{ if \(sc >= NSFW_BLUR_AT\) _blurBox\(box, url\)/, 'possible nudity stays blurred');
  assert.match(app, /View once messages can’t be forwarded/);
  assert.match(plugin, /public void setSecure\(PluginCall call\)/);
  assert.match(plugin, /FLAG_SECURE/);
  assert.match(read('legal-content.js'), /view once/);
});
