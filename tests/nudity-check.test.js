/* Nudity protection: explicit profile photos never go public; chats and stories blur them. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { isExplicit } = require('../webhook-server/photo-check');
const { createHarness } = require('./helpers/backend-harness');

test('explicit means Porn + Hentai is high; swimwear-style "sexy" photos are allowed', () => {
  assert.equal(isExplicit({ porn: 0.6, hentai: 0.15 }), true);
  assert.equal(isExplicit({ porn: 0.3, hentai: 0.1, sexy: 0.6 }), false);
  assert.equal(isExplicit({ neutral: 0.99 }), false);
});

const h = createHarness({ port: 3201, env: { CLOUDINARY_URL: 'cloudinary://1:secret@demo' } });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
const pic = (n) => `https://res.cloudinary.com/demo/image/upload/v1/hookme/p/${n}.jpg`;
function member(uid, photos) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com' };
  store.set('users/' + uid, { displayName: uid, name: uid, age: 25, gender: 'female', username: uid, image: photos[0], photos });
  return { Authorization: 'Bearer tok_' + uid };
}

test('an explicit profile photo is never published, the member is told, the rest go live', async () => {
  const me = member('ada', [pic('ok1'), pic('bad'), pic('ok2')]);
  state.explicitUrls = new Set([pic('bad')]);
  const r = await h.request('POST', '/profiles/sync', {}, me);
  assert.equal(r.status, 200, r.body);
  const pub = store.get('public_profiles/ada');
  assert.deepEqual(pub.photos, [pic('ok1'), pic('ok2')]);
  assert.equal(pub.image, pic('ok1'));
  assert.equal(r.json.photos.blocked, 1);
  assert.equal(store.get('users/ada').photoNotice.blocked, 1);
  // Checked once: the next save doesn't check the same photos again.
  const before = state.photoJobs.length;
  await h.request('POST', '/profiles/sync', {}, me);
  assert.equal(state.photoJobs.length, before);
  assert.deepEqual(store.get('public_profiles/ada').photos, [pic('ok1'), pic('ok2')]);
});

test('if the explicit photo was the main one, the next safe photo becomes the main one', async () => {
  const me = member('bo', [pic('bad2'), pic('fine')]);
  state.explicitUrls = new Set([pic('bad2')]);
  await h.request('POST', '/profiles/sync', {}, me);
  assert.equal(store.get('public_profiles/bo').image, pic('fine'));
});

test('app: received chat photos and others\' stories are checked and blurred; explicit stories can\'t be posted', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(app, /\.msg-image-card-container\.received img\.msg-chat-img:not\(\[data-nsfw\]\)/);
  assert.match(app, /May contain nudity<\/b><span>Tap to view/);
  assert.match(app, /if \(!isOwn && story\.image && nsfwBlurEnabled\(\)\)/);
  assert.match(app, /This photo can’t be posted because it may contain nudity\./);
  assert.match(app, /e\.stopPropagation\(\); e\.preventDefault\(\);/, 'tapping the cover never opens the full photo viewer by itself');
  assert.match(html, /id="toggleBlurExplicit"[^>]*onchange="setNsfwBlurEnabled\(this\.checked\)"/);
  for (const f of ['vendor/nsfw/model.json', 'vendor/nsfw/group1-shard1of1.bin', 'vendor/tfjs/tf.es2017.min.js', 'webhook-server/models/nsfw/model.json']) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
});

test('profile photos stored in our own Cloudinary account are accepted; someone else\'s Cloudinary is not', async () => {
  const me = member('cy', ['https://res.cloudinary.com/other/image/upload/v1/x.jpg', pic('mine')]);
  await h.request('POST', '/profiles/sync', {}, me);
  assert.deepEqual(store.get('public_profiles/cy').photos, [pic('mine')]);
});
