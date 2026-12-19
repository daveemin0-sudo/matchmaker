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
  assert.equal(r.verdict, 'retry', 'the member is asked to try again, no person needed');
  assert.deepEqual(r.reasons, ['pose_not_seen:left', 'pose_not_seen:right']);
});

test('two barely-turned photos are not enough: left and right must be clearly apart', () => {
  assert.deepEqual(decide([face(1, 0), face(1, 0.13), face(1, -0.13)]).reasons, ['turns_too_small']);
  assert.equal(decide([face(1, 0), face(1, 0.15), face(1, -0.15)]).verdict, 'approve');
});

test('turning the wrong way, or in the wrong order, is not enough', () => {
  assert.equal(decide([face(1, 0), face(1, -0.35), face(1, 0.35)]).verdict, 'retry');
});

test('someone else\'s face in the profile, in a turn, or a second face: decided without a person when clear', () => {
  const other = decide([face(1, 0), face(1, 0.3), face(1, -0.3)], [{ embedding: person(2) }]);
  assert.deepEqual(other.reasons, ['profile_mismatch']);
  assert.equal(other.verdict, 'reject', 'clearly not the person in the profile photos');
  const swap = decide([face(1, 0), face(3, 0.3), face(1, -0.3)]);
  assert.deepEqual(swap.reasons, ['different_person:left']);
  assert.equal(swap.verdict, 'review', 'someone swapped in for a turn, but the front matches: a person looks');
  const two = decide([face(1, 0, { faces: 2 }), face(1, 0.3), face(1, -0.3)]);
  assert.deepEqual(two.reasons, ['more_than_one_face:center']);
  assert.equal(two.verdict, 'retry');
  const none = decide([face(1, 0), face(1, 0.3), face(1, -0.3)], []);
  assert.deepEqual(none.reasons, ['no_profile_face']);
  assert.equal(none.verdict, 'reject');
});

test('tiny, blurry or missing faces are not enough', () => {
  assert.equal(decide([face(1, 0, { eyeDist: 12 }), face(1, 0.3), face(1, -0.3)]).verdict, 'retry');
  assert.equal(decide([face(1, 0, { score: 0.4 }), face(1, 0.3), face(1, -0.3)]).verdict, 'retry');
  assert.equal(decide([{ faces: 0 }, face(1, 0.3), face(1, -0.3)]).verdict, 'retry');
  assert.equal(decide([face(1, 0), face(1, 0.3)]).verdict, 'retry', 'a frame missing');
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

// Graded similarity, like the real model: each embedding is [personId, quality]; the score
// for a pair is looked up from a table so each band of the rules can be tested.
const graded = (table) => (a, b) => {
  const key = [a[0], b[0]].sort().join('-');
  return a[0] === b[0] && a[1] === b[1] ? 0.95 : (table[key] ?? 0.1);
};
const live = (id, turn) => ({ faces: 1, score: 0.95, eyeDist: 90, turn, embedding: [id, 0] });
const decideG = (frames, profile, table) => fc.decideVerification({ steps, frames, profile: profile.map(id => ({ embedding: [id, 1] })), similarity: graded(table) });

test('a 50% match with the profile (the face model\'s own bar) verifies; 70% is no longer needed', () => {
  const r = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.52, 'l-p1': 0.3, 'p1-r': 0.3 });
  assert.equal(r.verdict, 'approve', JSON.stringify(r));
  assert.equal(r.scores.profileMatch, 0.52);
});

test('a 42% match verifies when a second pair agrees (another profile photo or another live photo)', () => {
  const twoPhotos = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1', 'p2'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.42, 'f-p2': 0.41 });
  assert.equal(twoPhotos.verdict, 'approve', JSON.stringify(twoPhotos));
  const twoFrames = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.42, 'l-p1': 0.4 });
  assert.equal(twoFrames.verdict, 'approve', JSON.stringify(twoFrames));
  const alone = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.42 });
  assert.equal(alone.verdict, 'review', 'one weak pair alone: a person looks');
  assert.deepEqual(alone.reasons, ['profile_unsure']);
});

test('the best match can come from a turned photo (profile photos are often at an angle)', () => {
  const r = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.3, 'l-p1': 0.56 });
  assert.equal(r.verdict, 'approve', JSON.stringify(r));
});

test('a weak match with someone else in the profile is decided automatically', () => {
  const r = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.7, 'f-r': 0.7, 'f-p1': 0.15, 'l-p1': 0.12, 'p1-r': 0.1 });
  assert.equal(r.verdict, 'reject');
  assert.deepEqual(r.reasons, ['profile_mismatch']);
});

test('turned photos that look a bit different only pass with a strong profile match', () => {
  const strong = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.4, 'f-r': 0.7, 'f-p1': 0.6 });
  assert.equal(strong.verdict, 'approve');
  const weak = decideG([live('f', 0), live('l', 0.3), live('r', -0.3)], ['p1'], { 'f-l': 0.4, 'f-r': 0.7, 'f-p1': 0.45, 'l-p1': 0.41 });
  assert.equal(weak.verdict, 'review');
});

test('every answer carries the rules version, so older checks can be run again', () => {
  assert.equal(decide([face(1, 0.02), face(1, 0.35), face(1, -0.33)]).rulesVersion, fc.RULES_VERSION);
  assert.ok(fc.RULES_VERSION >= 2);
});

test('members are told exactly what to fix when they are asked to try again', () => {
  assert.match(fc.reviewMessage(['more_than_one_face:center'], 'retry'), /only you/);
  assert.match(fc.reviewMessage(['no_face:left'], 'retry'), /good light/);
  assert.match(fc.reviewMessage(['pose_not_seen:right'], 'retry'), /turn a little more/);
  assert.match(fc.reviewMessage(['no_profile_face'], 'reject'), /Add a clear photo of your face/);
  assert.match(fc.reviewMessage(['profile_mismatch'], 'reject'), /profile photos show you/);
  assert.match(fc.reviewMessage(['profile_unsure'], 'review'), /A person will check it/);
});
