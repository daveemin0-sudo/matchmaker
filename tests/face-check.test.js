/* Server-side verification decisions: only clear, consistent, matching live frames verify. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fc = require('../webhook-server/face-check');

// A fake face embedding: people are vectors, similarity is 1 - distance.
const person = (n) => Array.from({ length: 8 }, (_, i) => (i === n ? 1 : 0));
const sim = (a, b) => (a.every((v, i) => v === b[i]) ? 0.9 : 0.2);
const face = (who, turn, extra = {}) => ({ faces: 1, score: 0.95, eyeDist: 90, turn, embedding: person(who), ...extra });
const steps = ['center', 'left', 'right'];
const decide = (frames, profile = [{ embedding: person(1) }]) => fc.decideVerification({ steps, frames, profile, similarity: sim });

test('front, left, right of the same person who matches the profile: verified', () => {
  const r = decide([face(1, 0.02), face(1, 0.35), face(1, -0.33)]);
  assert.equal(r.verdict, 'approve', JSON.stringify(r));
  assert.equal(r.scores.profileMatch, 0.9);
});

test('the same photo sent three times (no head turns) is not enough', () => {
  const r = decide([face(1, 0.02), face(1, 0.02), face(1, 0.02)]);
  assert.equal(r.verdict, 'review');
  assert.deepEqual(r.reasons, ['pose_not_seen:left', 'pose_not_seen:right']);
});

test('two barely-turned photos are not enough: left and right must be clearly apart', () => {
  assert.deepEqual(decide([face(1, 0), face(1, 0.13), face(1, -0.13)]).reasons, ['turns_too_small']);
  assert.equal(decide([face(1, 0), face(1, 0.15), face(1, -0.15)]).verdict, 'approve');
});

test('turning the wrong way, or in the wrong order, is not enough', () => {
  assert.equal(decide([face(1, 0), face(1, -0.35), face(1, 0.35)]).verdict, 'review');
});

test('someone else\'s face in the profile, in a turn, or a second face: a person checks', () => {
  assert.deepEqual(decide([face(1, 0), face(1, 0.3), face(1, -0.3)], [{ embedding: person(2) }]).reasons, ['profile_mismatch']);
  assert.deepEqual(decide([face(1, 0), face(3, 0.3), face(1, -0.3)]).reasons, ['different_person:left']);
  assert.deepEqual(decide([face(1, 0, { faces: 2 }), face(1, 0.3), face(1, -0.3)]).reasons, ['more_than_one_face:center']);
  assert.deepEqual(decide([face(1, 0), face(1, 0.3), face(1, -0.3)], []).reasons, ['no_profile_face']);
});

test('tiny, blurry or missing faces are not enough', () => {
  assert.equal(decide([face(1, 0, { eyeDist: 12 }), face(1, 0.3), face(1, -0.3)]).verdict, 'review');
  assert.equal(decide([face(1, 0, { score: 0.4 }), face(1, 0.3), face(1, -0.3)]).verdict, 'review');
  assert.equal(decide([{ faces: 0 }, face(1, 0.3), face(1, -0.3)]).verdict, 'review');
  assert.equal(decide([face(1, 0), face(1, 0.3)]).verdict, 'review', 'a frame missing');
});

test('head turn is read from the face mesh (nose between the eye corners)', () => {
  const mesh = Array.from({ length: 468 }, () => [0, 0, 0]);
  mesh[33] = [100, 100, 0]; mesh[263] = [200, 100, 0];
  mesh[1] = [150, 140, 0];
  assert.equal(fc.headTurn(mesh).turn, 0);
  mesh[1] = [185, 140, 0];
  assert.equal(Math.round(fc.headTurn(mesh).turn * 100) / 100, 0.35, 'nose towards the image right = turned to their left');
  assert.equal(fc.headTurn([]), null);
});

test('the server only fetches photos from our own storage (no arbitrary URLs)', () => {
  assert.equal(fc.allowedPhotoUrl('https://res.cloudinary.com/demo/image/upload/v1/x.jpg', 'demo'), true);
  assert.equal(fc.allowedPhotoUrl('https://res.cloudinary.com/other/image/upload/v1/x.jpg', 'demo'), false);
  assert.equal(fc.allowedPhotoUrl('https://firebasestorage.googleapis.com/v0/b/x/o/y', 'demo'), true);
  assert.equal(fc.allowedPhotoUrl('http://169.254.169.254/latest/meta-data', 'demo'), false);
  assert.equal(fc.allowedPhotoUrl('https://evil.example/x.jpg', 'demo'), false);
  assert.equal(fc.allowedPhotoUrl('data:image/jpeg;base64,AAAA', 'demo'), true);
  assert.equal(fc.smallImageUrl('https://res.cloudinary.com/demo/image/upload/v1/x.png', 'demo'), 'https://res.cloudinary.com/demo/image/upload/f_jpg,q_85,w_720,h_720,c_limit/v1/x.png');
});

test('member-facing messages for a review are plain', () => {
  assert.match(fc.reviewMessage(['more_than_one_face:center']), /more than one face/);
  assert.match(fc.reviewMessage(['profile_mismatch']), /profile photos/);
  assert.match(fc.reviewMessage([]), /person will check/);
});
