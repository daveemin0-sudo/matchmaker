/* A call answered on the phone's own call screen takes a while to connect (the app opens, the
   camera starts). The caller used to give up at 45 s regardless and mark the call ended, and the
   phone then wrote its answer over "ended": the phone looked connected, the laptop said
   "No answer", and no audio or video could pass. These run the real helpers from script.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
function extract(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + startMarker.length);
  assert.ok(a !== -1 && b !== -1, `could not find ${startMarker}`);
  return src.slice(a, b);
}

// One call document and a Firestore-like runTransaction over it.
function fakeDb(status) {
  const doc = status === null ? null : { status };
  const ref = { id: 'me_1' };
  const db = {
    doc,
    async runTransaction(fn) {
      const writes = [];
      const tx = {
        get: async () => ({ exists: db.doc !== null, data: () => db.doc }),
        update: (_r, data) => writes.push(data),
      };
      const out = await fn(tx);
      for (const w of writes) Object.assign(db.doc, w);
      return out;
    },
  };
  return { db, ref };
}

function load(db) {
  const ctx = { firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } }, fbDb: db };
  vm.createContext(ctx);
  vm.runInContext(extract('async function endCallIfStillRinging(', 'function dismissIncomingCall('), ctx);
  return ctx;
}

test('answering takes the call while it rings, so the caller stops its ring timer', async () => {
  const { db, ref } = fakeDb('ringing');
  const ctx = load(db);
  assert.equal(await ctx.claimRingingCall(ref), true);
  assert.equal(db.doc.status, 'connecting');
});

test('answering a call that already ended, or was answered elsewhere, is refused', async () => {
  for (const st of ['ended', 'missed', 'declined', 'connecting', 'active']) {
    const { db, ref } = fakeDb(st);
    assert.equal(await load(db).claimRingingCall(ref), false, st);
    assert.equal(db.doc.status, st, 'left as it was');
  }
  const gone = fakeDb(null);
  assert.equal(await load(gone.db).claimRingingCall(gone.ref), false);
});

test('the caller gives up at the ring timeout only if nobody picked up', async () => {
  const ringing = fakeDb('ringing');
  assert.equal(await load(ringing.db).endCallIfStillRinging(ringing.ref), true);
  assert.equal(ringing.db.doc.status, 'ended', 'closed in the same step, so it cannot be answered late');

  const pickedUp = fakeDb('connecting');
  assert.equal(await load(pickedUp.db).endCallIfStillRinging(pickedUp.ref), false);
  assert.equal(pickedUp.db.doc.status, 'connecting', 'the call keeps connecting');
});

test('offline, the ring timeout behaves as before', async () => {
  const ctx = load({ runTransaction: async () => { throw new Error('offline'); } });
  assert.equal(await ctx.endCallIfStillRinging({}), true);
});

test('the caller waits on "connecting" instead of timing out, with its own limit', () => {
  const start = extract('async function startPeerCall(', '\n// The ringing stops everywhere');
  assert.match(start, /data\.status === 'connecting' && !data\.answer && activeCallIsRinging[\s\S]{0,300}activeCallIsRinging = false;\s*clearTimeout\(window\._callRingTimer\);\s*stopRingtone\(\);\s*updateCallUi\(type, 'Connecting…'\)/);
  assert.match(start, /window\._callConnectTimer = setTimeout\([\s\S]{0,200}endCall\(false, 'failed'\);\s*\}, CALL_CONNECT_TIMEOUT_MS\)/);
  assert.match(start, /if \(data\.answer && !pc\.currentRemoteDescription\) \{\s*clearTimeout\(window\._callConnectTimer\);/);
});

test('the answer is written only while the call is still on; an ended call is never revived', () => {
  const accept = extract('async function acceptIncomingCall(', 'async function declineIncomingCall(');
  assert.match(accept, /if \(!\(await claimRingingCall\(cref, latest\)\)\) \{/);
  assert.match(accept, /if \(st !== 'ringing' && st !== 'connecting'\) return false;\s*tx\.update\(callRef, \{ answer: \{ type: answer\.type, sdp: answer\.sdp \}, status: 'active' \}\);/);
  assert.doesNotMatch(accept, /await callRef\.update\(\{\s*answer:/, 'no blind answer write');
  assert.match(accept, /if \(!stillOn\) \{[\s\S]{0,200}That call has already ended\.[\s\S]{0,40}endCall\(false\);\s*return;/);
});

test('a call picked up on another device is not shown as missed', () => {
  assert.match(src, /\(st === 'connecting' \|\| st === 'active'\) \? 'answered' : 'ended'/);
  assert.match(src, /\(data\.status === 'connecting' \|\| data\.status === 'active'\) \? 'answered' : 'ended'/);
});

test('taking the call also loads it (the offer), so answering needs no separate read first', async () => {
  const { db, ref } = fakeDb('ringing');
  db.doc.offer = { type: 'offer', sdp: 'x' };
  const into = {};
  assert.equal(await load(db).claimRingingCall(ref, into), true);
  assert.deepEqual(into.offer, { type: 'offer', sdp: 'x' });
  const ended = fakeDb('ended');
  const none = {};
  assert.equal(await load(ended.db).claimRingingCall(ended.ref, none), false);
  assert.deepEqual(none, {});
});

test('answering starts the microphone, the call servers and taking the call together', () => {
  const accept = extract('async function acceptIncomingCall(', 'async function declineIncomingCall(');
  const claim = accept.indexOf('await claimRingingCall(');
  assert.ok(accept.indexOf('startCallMedia(type)') < claim, 'microphone/camera start before the call is taken');
  assert.ok(accept.indexOf('refreshTurnCredentials()') < claim, 'call servers load before the call is taken');
  assert.doesNotMatch(accept, /cref\.get\(/, 'no extra read before taking the call');
  assert.doesNotMatch(accept, /await refreshTurnCredentials\(\)/, 'never waits on the call servers by themselves');
  assert.match(accept, /new RTCPeerConnection\(\{ \.\.\.peerConnectionConfig, iceCandidatePoolSize: 1 \}\)/);
  assert.match(accept, /_acceptingCallId === String\(incoming\.callId\)/, 'answered twice connects once');
});

test('a new call starts at 0:00: the last call\'s time is never left next to "Calling…"', () => {
  assert.match(src, /function resetCallTimerUi\(\) \{[\s\S]{0,200}callLiveTimer[\s\S]{0,80}textContent = '0:00'; aEl\.style\.display = 'none';/);
  const start = extract('async function startPeerCall(', '\n// The ringing stops everywhere');
  assert.match(start, /resetCallTimerUi\(\);\s*updateCallUi\(type, 'Calling\.\.\. /);
  const accept = extract('async function acceptIncomingCall(', 'async function declineIncomingCall(');
  assert.match(accept, /resetCallTimerUi\(\);\s*updateCallUi\(type, 'Connecting…'\)/);
  const end = extract('function endCall(', 'function endVideoCall(');
  assert.match(end, /resetCallTimerUi\(\);/);
});

test('video calls: shading reaches the screen edges, and a double-tap shows the whole picture', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'call.css'), 'utf8');
  assert.match(css, /\.video-call-ov::before \{ top: 0; height: calc\(var\(--safe-top\) \+ 120px\)/);
  assert.doesNotMatch(css, /\.video-call-ov \.call-top-actions \{ background:/, 'no shading that starts below the status bar space');
  assert.match(css, /\.video-remote-bg\.fit-whole video \{ object-fit: contain; \}/);
  assert.match(src, /bg\.classList\.toggle\('fit-whole'\)/);
});
