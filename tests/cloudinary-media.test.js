/* Media hosting on Cloudinary when there is no Firebase Storage bucket (no Blaze plan). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3197, env: { CLOUDINARY_URL: 'cloudinary://123456:topsecret@demo-cloud' } });
const { state } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

const MP4 = Buffer.concat([Buffer.from('0000001c', 'hex'), Buffer.from('ftypisom'), Buffer.alloc(16), Buffer.from('payload')]).toString('base64');
function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com' };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}

test('a video goes to Cloudinary (signed, server side) and comes back as an https link', async () => {
  state.paystackVerifyResponse = { secure_url: 'https://res.cloudinary.com/demo-cloud/video/upload/v1/hookme/stories/alice/x.mp4' };
  const r = await h.request('POST', '/media/upload', { dataBase64: MP4, contentType: 'video/mp4', path: 'stories', fileName: 'clip.mp4' }, asUser('alice'));
  assert.equal(r.status, 200);
  assert.match(r.json.url, /^https:\/\/res\.cloudinary\.com\//);
  assert.ok(state.fetchUrls.some(u => u === 'https://api.cloudinary.com/v1_1/demo-cloud/video/upload'), 'uploaded to the video endpoint');
});

test('health tells the app that media is hosted on Cloudinary, without exposing the secret', async () => {
  const r = await h.request('GET', '/health');
  assert.equal(r.json.dependencies.mediaHost, 'cloudinary');
  assert.doesNotMatch(r.body, /topsecret/);
});

test('a Cloudinary refusal is an error, never an inline data URL', async () => {
  state.paystackVerifyResponse = { error: { message: 'Invalid Signature' } };
  const r = await h.request('POST', '/media/upload', { dataBase64: MP4, contentType: 'video/mp4', path: 'stories' }, asUser('bob'));
  assert.equal(r.status, 502);
  assert.ok(!String(r.body).includes('data:video'));
});

test('upload ticket: signed on the server for the caller\'s own folder, secret never sent', async () => {
  const r = await h.request('POST', '/media/sign', { path: 'stories', kind: 'video' }, asUser('carol'));
  assert.equal(r.status, 200);
  assert.equal(r.json.uploadUrl, 'https://api.cloudinary.com/v1_1/demo-cloud/video/upload');
  assert.equal(r.json.fields.folder, 'hookme/stories/carol');
  assert.match(r.json.fields.signature, /^[a-f0-9]{40}$/);
  assert.doesNotMatch(r.body, /topsecret/);
  const bad = await h.request('POST', '/media/sign', { path: 'users/other', kind: 'video' }, asUser('carol'));
  assert.equal(bad.status, 400);
  const other = await h.request('POST', '/media/sign', { path: 'chat_media/x_y', kind: 'video' }, asUser('carol'));
  assert.equal(other.status, 403);
});
