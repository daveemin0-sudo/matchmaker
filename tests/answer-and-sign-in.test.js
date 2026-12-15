/* Answering builds the connection while the call is being taken, and gives it back if the call
   is gone. Signing in: the button never stays on "Signing in…", and the admin board keeps a
   sign-in of its own so it can't sign a member out of the app. Runs the real acceptIncomingCall. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

async function answer(status, callType) {
  const log = [];
  const doc = { status, type: 'video', callerId: 'ada', offer: { type: 'offer', sdp: 'o' } };
  const ref = { collection: () => ({}), onSnapshot: () => () => {} };
  const stopped = [];
  const ctx = {
    console: { warn() {}, log() {} }, Date, Promise, String, Object, JSON, setTimeout,
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } },
    fbAuth: { currentUser: { uid: 'bob' } },
    fbDb: {
      collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ref }) }) }),
      runTransaction: async fn => {
        const w = [];
        const r = await fn({ get: async () => ({ exists: true, data: () => ({ ...doc }) }), update: (_r, x) => w.push(x) });
        w.forEach(x => Object.assign(doc, x));
        return r;
      }
    },
    stopRingtone() {}, resetCallTimerUi() {}, closeSheetDialog() {},
    document: { getElementById: () => ({ style: {}, remove() {}, removeAttribute() {} }) },
    pendingIncomingCall: { callId: 'c1', matchId: 'ada_bob', callerId: 'ada', callType },
    activePeerConnection: null, activeCallId: null, activeCandidateListener: null, activeMediaStream: null, pendingRemoteCandidates: [],
    matchedUsers: [], PROFILES_DATA: [], refreshPartnerProfile() {},
    startCallMedia: t => { log.push('media ' + t); return Promise.resolve({ getTracks: () => [{ stop: () => stopped.push(t) }] }); },
    refreshTurnCredentials: async () => { log.push('turn'); },
    peerConnectionConfig: { iceServers: [] },
    RTCPeerConnection: function () {
      log.push('pc');
      this.close = () => log.push('pc closed');
      this.setRemoteDescription = async () => {};
      this.createAnswer = async () => ({ type: 'answer', sdp: 'a' });
      this.setLocalDescription = async () => log.push('answer made');
    },
    RTCSessionDescription: function (x) { return x; },
    wireCallPeerConnection: async (t, _pc, _ref, mp) => { await mp; log.push('wired ' + t); },
    resetCallExtras() {}, flushPendingRemoteCandidates: async () => {}, tuneCallSdp: s => s,
    callScreenMode() {}, updateCallUi: (_t, s) => log.push('ui ' + s), nativeHideConnecting() {},
    nativeLog: m => log.push(m.replace(/ after .*/, '')), nativeCallEnded() {}, showToast: m => log.push('toast ' + m),
    handleCallDocUpdate() {}, startCallTimer() {}, endCall: () => log.push('endCall'), mediaUrl: x => x,
    answerStepLogger: () => () => {},
  };
  const a = src.indexOf('async function claimRingingCall(');
  const b = src.indexOf('function dismissIncomingCall(');
  const c = src.indexOf('async function acceptIncomingCall(');
  const d = src.indexOf('async function declineIncomingCall(');
  assert.ok(a > 0 && b > a && c > 0 && d > c);
  vm.createContext(ctx);
  vm.runInContext('let _acceptingCallId = null;\n' + src.slice(a, b) + '\n' + src.slice(c, d) + '\nthis.go = acceptIncomingCall;', ctx);
  await ctx.go();
  await new Promise(r => setTimeout(r, 10));
  return { log, stopped, status: doc.status };
}

test('answering builds the connection while the call is being taken', async () => {
  const r = await answer('ringing', 'video');
  assert.ok(r.log.indexOf('wired video') < r.log.indexOf('answer: call taken'), r.log.join(' > '));
  assert.ok(r.log.indexOf('answer made') > r.log.indexOf('answer: call taken'), 'nothing goes to the caller before the call is ours');
  assert.equal(r.log.filter(x => x === 'pc').length, 1, 'one connection, reused');
  assert.equal(r.status, 'active');
});

test('a call that already ended gives back the camera and the half-built connection', async () => {
  const r = await answer('ended', 'video');
  assert.ok(r.log.includes('pc closed'));
  assert.deepEqual(r.stopped, ['video']);
  assert.ok(!r.log.includes('answer made'));
  assert.ok(r.log.includes('toast That call has already ended.'));
});

test('a wrongly guessed call type is rebuilt as the real type', async () => {
  const r = await answer('ringing', 'audio');
  assert.ok(r.log.includes('pc closed'));
  assert.ok(r.log.includes('wired video'));
  assert.equal(r.status, 'active');
});

test('the sign-in button goes back to "Sign in" after signing in and when signed out', () => {
  assert.match(src, /function resetLoginButton\(\)/);
  const login = src.slice(src.indexOf('const userCredential = await fbAuth.signInWithEmailAndPassword'), src.indexOf('// ---- LOCAL VERIFIED STORAGE MODE ----'));
  assert.match(login, /resetLoginButton\(\);\s*showScreen\('discovery'\)/);
  const cfg = fs.readFileSync(path.join(root, 'firebase-config.js'), 'utf8');
  assert.match(cfg, /window\.resetLoginButton\(\);\s*if \(typeof showScreen === 'function'\) showScreen\('login'\)/);
});

test('the admin board signs in on its own, apart from the app', () => {
  const admin = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
  assert.match(admin, /const adminApp = firebase\.initializeApp\(firebaseConfig, "admin-board"\);\s*const auth = adminApp\.auth\(\);/);
  assert.doesNotMatch(admin, /const auth = firebase\.auth\(\)/);
});
