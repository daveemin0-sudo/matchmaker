/* The app's live verification guide: in-app camera, same geometry as the server, clear guidance. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const server = require('../webhook-server/face-check');
const between = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(between('const VERIFY_LIVE_RULES', 'window.verifyHeadTurn') + between('function verifyGuidance(', 'window.verifyGuidance'), ctx);

test('the app never leaves for the camera app (that reloaded it) and takes photos itself', () => {
  const fn = between('function openPhotoVerification(', 'window.openPhotoVerification');
  assert.doesNotMatch(fn, /type="file"|capture="user"/);
  assert.match(fn, /getUserMedia\(\{ video: \{ facingMode: 'user'/);
  assert.match(fn, /\/verification\/start/);
  assert.match(fn, /challengeId: challenge\.challengeId, frames: urls/);
  assert.match(fn, /stopCamera\(\)/);
});

test('phone and server read the head turn the same way; the phone is a little stricter', () => {
  const mesh = Array.from({ length: 468 }, () => [0, 0, 0]);
  mesh[33] = [100, 100, 0]; mesh[263] = [200, 100, 0];
  for (const nx of [150, 160, 180, 125, 110]) {
    mesh[1] = [nx, 140, 0];
    assert.equal(vm.runInContext('verifyHeadTurn', ctx)(mesh).turn, server.headTurn(mesh).turn);
  }
  const rules = vm.runInContext('VERIFY_LIVE_RULES', ctx);
  for (let t = -0.6; t <= 0.6; t += 0.01) {
    const turn = Math.round(t * 100) / 100;
    for (const step of ['center', 'left', 'right']) {
      if (rules[step](turn)) assert.ok(server.decideVerification({ steps: [step], frames: [{ faces: 1, score: 0.9, eyeDist: 90, turn, embedding: [1] }], profile: [{ embedding: [1] }], similarity: () => 1 }).verdict === 'approve' || step !== 'center', `${step} ${turn}`);
    }
    if (rules.left(turn)) assert.ok(turn >= 0.12);
    if (rules.right(turn)) assert.ok(turn <= -0.12);
    if (rules.center(turn)) assert.ok(Math.abs(turn) <= 0.15);
  }
});

test('a comfortable head turn is enough, and the phone\'s weakest pass still clears the server', () => {
  const rules = vm.runInContext('VERIFY_LIVE_RULES', ctx);
  assert.equal(rules.left(0.18), true, 'about a 20 degree turn');
  assert.equal(rules.right(-0.18), true);
  // Smallest turns the phone accepts, on both sides: the server must approve them too.
  const r = server.decideVerification({ steps: ['center', 'left', 'right'],
    frames: [{ faces: 1, score: 0.9, eyeDist: 90, turn: 0.1, embedding: [1] }, { faces: 1, score: 0.9, eyeDist: 90, turn: 0.16, embedding: [1] }, { faces: 1, score: 0.9, eyeDist: 90, turn: -0.16, embedding: [1] }],
    profile: [{ embedding: [1] }], similarity: () => 1 });
  assert.equal(r.verdict, 'approve', JSON.stringify(r));
});

test('the face finder is loaded while the member reads the intro, and the camera starts in parallel', () => {
  const fn = between('function openPhotoVerification(', 'window.openPhotoVerification');
  assert.match(fn, /appendChild\(ov\);\s*_loadHumanLive\(\)\.catch/);
  assert.match(fn, /const cameraReady = /);
  assert.match(fn, /const humanReady = _loadHumanLive\(\)/);
  assert.match(app, /skipFrames: 6, skipTime: 600/);
});

test('clear guidance for the common problems', () => {
  const g = vm.runInContext('verifyGuidance', ctx);
  assert.equal(g({ faces: 0 }, 720, 960), 'Fit your face inside the oval');
  assert.equal(g({ faces: 2, eyeDist: 150, cx: 360, cy: 480 }, 720, 960), 'Make sure only you are in the picture');
  assert.equal(g({ faces: 1, dark: true, eyeDist: 150, cx: 360, cy: 480 }, 720, 960), 'Find better light, facing a window or lamp');
  assert.equal(g({ faces: 1, eyeDist: 50, cx: 360, cy: 480 }, 720, 960), 'Move a little closer');
  assert.equal(g({ faces: 1, eyeDist: 400, cx: 360, cy: 480 }, 720, 960), 'Move back a little');
  assert.equal(g({ faces: 1, eyeDist: 150, cx: 60, cy: 480 }, 720, 960), 'Center your face in the oval');
  assert.equal(g({ faces: 1, eyeDist: 150, cx: 360, cy: 480 }, 720, 960), null);
});

test('stuck users always have a way out: a person reviews', () => {
  const fn = between('function openPhotoVerification(', 'window.openPhotoVerification');
  assert.match(fn, /Having trouble\? Send to a person instead/);
  assert.match(fn, /timedSteps\(\)/, 'phones without the face finder still work');
});
