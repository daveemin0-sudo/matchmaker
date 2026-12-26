/* A reply sent at the very moment two people match, on the real Firestore emulator (its locking
   is what decides this, which an in-memory copy can't show). Runs with: npm run test:rules */
const test = require('node:test');
const assert = require('node:assert/strict');
const admin = require('../../webhook-server/node_modules/firebase-admin');
const gistFeature = require('../../webhook-server/gist');

const app = admin.initializeApp({ projectId: 'demo-hookmebysam' }, 'gist-race');
const db = app.firestore();
test.after(() => app.delete());

const routes = {};
const web = { get: (p, ...f) => { routes['GET ' + p] = f.at(-1); }, post: (p, ...f) => { routes['POST ' + p] = f.at(-1); }, delete: (p, ...f) => { routes['DELETE ' + p] = f.at(-1); } };
const gist = gistFeature.install(web, {
  db, admin, requireAuth: null, rateLimit: () => true, limited: async () => true, needsEmailCode: async () => false, emailUnverified: () => {}, photoLink: () => '', serverOrigin: () => '',
  clothOf: () => '', incognitoOn: () => false, wantsFor: async () => new Map(), gendersFor: {}, swipeMillis: (t) => (t && t.toMillis ? t.toMillis() : 0), cloudinaryCloud: '', deleteHostedMedia: async () => {}, sendPushToUser: async () => {}, memberName: (n) => n
});
const post = (path, uid, body) => new Promise((resolve) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { resolve({ status: this.code, ...b }); } };
  routes['POST ' + path]({ user: { uid }, body }, res);
});

test('a reply and a match at the same moment: the reply is always in the chat, once', { timeout: 120000 }, async () => {
  const day = gistFeature.dayOf(Date.now()), now = admin.firestore.Timestamp.now();
  for (let i = 0; i < 30; i++) {
    const him = `him${i}`, her = `her${i}`, id = [him, her].sort().join('_');
    await db.doc(`gist_answers/${day}_${her}`).set({ day, uid: her, text: 'Small chops', atMs: Date.now() });
    await db.doc(`swipes/${him}_${her}`).set({ fromUserId: him, toUserId: her, action: 'like', createdAt: now });
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const [sent] = await Promise.all([
      wait(i % 3 === 0 ? i : 0).then(() => post('/gist/reply', him, { day, to: her, text: 'Mine too', rid: 'r'.repeat(20) + i })),
      wait(i % 3 === 1 ? i : i % 5).then(async () => { // what liking back does
        await db.doc(`swipes/${her}_${him}`).set({ fromUserId: her, toUserId: him, action: 'like', createdAt: now });
        await db.doc(`matches/${id}`).create({ users: [him, her], createdAt: now });
        await gist.onMatch(her, him);
      })
    ]);
    assert.equal(sent.status, 200, JSON.stringify(sent));
    assert.equal((await db.collection(`matches/${id}/messages`).get()).size, 1, `round ${i}: in the chat`);
    assert.equal((await db.doc(`gist_replies/${him}_${her}`).get()).exists, false, `round ${i}: none left waiting`);
  }
});
