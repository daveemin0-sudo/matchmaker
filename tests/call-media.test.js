/* Call media failure detection: runs the real wireCallPeerConnection / failCallMedia from
   script.js in a sandbox with a fake RTCPeerConnection and a controllable clock. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const src = fs.readFileSync(require('node:path').join(__dirname, '..', 'script.js'), 'utf8');

function extract(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + startMarker.length);
  assert.ok(a !== -1 && b !== -1, `could not find ${startMarker}`);
  return src.slice(a, b);
}

const failSrc = extract('function failCallMedia(', '// Call (TURN) servers.');
const wireSrc = extract('async function wireCallPeerConnection(', '\nasync function ');
const controlSrc = extract('function wireCallControlChannel(', 'async function wireCallPeerConnection(');
const reconnectSrc = extract('// Reconnect a call after the network dropped', '// Offer/answer again on the same call');

function sandbox({ relay = false } = {}) {
  const timers = [];
  let clock = 0;
  const listeners = {};
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    toasts: [], uiStates: [], endCalls: [],
    setTimeout: (fn, ms) => { const t = { fn, at: clock + (ms || 0), cleared: false }; timers.push(t); return t; },
    clearTimeout: (t) => { if (t) t.cleared = true; },
    setInterval: () => ({}), clearInterval: () => {},
    Date: { now: () => clock },
    window: { addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); } },
    localStorage: { getItem: () => null },
    document: { getElementById: () => null },
    navigator: { onLine: true, mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } },
    fbAuth: { currentUser: { uid: 'me' } },
    currentFacingMode: 'user',
    activePeerConnection: null,
    activeMediaStream: null,
    activeCandidateListener: null,
    pendingRemoteCandidates: [],
    _turnRelayLoaded: relay,
    getVideoCallConstraints: () => ({}),
    setCallMediaStream() {},
    watchMicTrack() {}, tuneVideoSender() {}, showVideoCallUi() {},
    activeCallType: 'audio', activeCallDirection: 'outgoing',
    restarts: 0, notes: [],
  };
  ctx.renegotiateCall = async (why) => { if (why === 'ice') ctx.restarts++; };
  ctx.setCallStatusNote = (t) => ctx.notes.push(t);
  ctx.updateCallUi = (type, st) => ctx.uiStates.push(st);
  ctx.showToast = (msg, kind) => ctx.toasts.push({ msg, kind });
  ctx.endCall = (toast, status) => { ctx.endCalls.push(status || null); ctx.activePeerConnection = null; };
  vm.createContext(ctx);
  vm.runInContext(`${failSrc}\n${controlSrc}\n${reconnectSrc}\n${wireSrc}`, ctx);
  // Move the clock forward by ms, firing timers in time order (timers they set fire too, if due).
  ctx.advance = (ms) => {
    const target = clock + ms;
    for (;;) {
      const due = timers.filter(t => !t.cleared && !t.done && t.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      clock = due.at; due.done = true; due.fn();
    }
    clock = target;
  };
  ctx.fire = (type) => (listeners[type] || []).forEach(fn => fn());
  return ctx;
}

async function wiredCall(ctx) {
  const pc = {
    iceConnectionState: 'new',
    addTrack() {}, getSenders: () => [],
    addIceCandidate: async () => {},
  };
  const callRef = { collection: () => ({ add: async () => {}, onSnapshot: () => () => {} }) };
  ctx.activePeerConnection = pc;
  await ctx.wireCallPeerConnection('audio', pc, callRef);
  pc.set = (st) => { pc.iceConnectionState = st; pc.oniceconnectionstatechange(); };
  return pc;
}

test('media that never connects ends the call as failed after the timeout, once', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  ctx.advance(20000);
  pc.set('failed'); // ICE gives up after the timeout already reported it
  ctx.advance(20000);
  assert.equal(ctx.toasts.length, 1, 'only one error toast');
  assert.match(ctx.toasts[0].msg, /different networks/);
  assert.deepEqual(ctx.endCalls, ['failed']);
});

test('the message says a relay was present when one was loaded', async () => {
  const ctx = sandbox({ relay: true });
  const pc = await wiredCall(ctx);
  pc.set('checking');
  pc.set('failed');
  ctx.advance(20000);
  assert.equal(ctx.toasts.length, 1);
  assert.match(ctx.toasts[0].msg, /no audio or video could pass/);
  assert.deepEqual(ctx.endCalls, ['failed']);
});

test('a call whose media connects is not ended by the timer', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  pc.set('connected');
  ctx.advance(60000);
  assert.equal(ctx.toasts.length, 0);
  assert.deepEqual(ctx.endCalls, []);
});

test('a connected call that drops reconnects (ICE restart) instead of going silent or hanging up', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  pc.set('connected');
  pc.set('disconnected');
  ctx.advance(2500);
  assert.equal(ctx.restarts, 1, 'the caller restarts the connection');
  assert.equal(ctx.notes.at(-1), 'Reconnecting…');
  pc.set('connected');
  assert.equal(ctx.notes.at(-1), '', 'back to normal');
  assert.deepEqual(ctx.endCalls, []);
});

test('a connected call that never comes back keeps trying for 45 seconds, then ends keeping its duration', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  pc.set('connected');
  pc.set('failed');
  ctx.advance(30000);
  assert.ok(ctx.restarts >= 5, `still retrying every 6 s (${ctx.restarts})`);
  assert.deepEqual(ctx.endCalls, [], 'not given up at 30 s');
  ctx.advance(20000);
  assert.equal(ctx.uiStates.at(-1), 'Connection lost');
  assert.deepEqual(ctx.endCalls, [null]);
});

test('no network: the call says so and waits, then reconnects the moment the network is back', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  pc.set('connected');
  ctx.navigator.onLine = false;
  ctx.fire('offline');
  assert.equal(ctx.notes.at(-1), 'No network. Waiting to reconnect…');
  pc.set('disconnected');
  ctx.advance(2500);
  assert.equal(ctx.restarts, 0, 'no point restarting with no network');
  assert.equal(ctx.notes.at(-1), 'No network. Waiting to reconnect…');
  ctx.navigator.onLine = true;
  ctx.fire('online');
  assert.equal(ctx.restarts, 1, 'restarts as soon as the network is back');
  assert.equal(ctx.notes.at(-1), 'Reconnecting…');
  pc.set('connected');
  assert.equal(ctx.notes.at(-1), '');
  assert.deepEqual(ctx.endCalls, []);
});

test('a call already ended by the user is not reported as a failure', async () => {
  const ctx = sandbox();
  const pc = await wiredCall(ctx);
  pc.set('checking');
  ctx.activePeerConnection = null; // user hung up
  ctx.advance(20000);
  assert.equal(ctx.toasts.length, 0);
  assert.deepEqual(ctx.endCalls, []);
});

test('failed calls are logged and rendered as "didn\'t connect", with no duration', () => {
  assert.match(src, /durationSeconds: status === 'failed' \? 0 : seconds/);
  assert.match(src, /status === 'failed'\) \{\s*displayText = `\$\{isVideo \? 'Video' : 'Voice'\} call didn't connect`/);
  assert.match(src, /const isFailed = msg\.callStatus === 'failed';/);
  assert.match(src, /last\.callStatus === 'failed'/);
});

// Hanging up travels over a direct line between the two devices, not only the call document.
function controlPc() {
  const pc = {
    iceConnectionState: 'new',
    addTrack() {}, getSenders: () => [],
    addIceCandidate: async () => {},
    sctp: { transport: { state: 'connected' } },
    channels: [],
    createDataChannel(label, opts) { const ch = { label, opts, readyState: 'open', sent: [], send(d) { this.sent.push(d); } }; this.channels.push(ch); return ch; },
  };
  return pc;
}

test('the hang-up line is set up before the offer/answer, the same way on both sides', async () => {
  const ctx = sandbox();
  const pc = controlPc();
  const callRef = { collection: () => ({ add: async () => {}, onSnapshot: () => () => {} }) };
  ctx.activePeerConnection = pc;
  await ctx.wireCallPeerConnection('audio', pc, callRef);
  assert.equal(pc.channels.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(pc.channels[0].opts)), { negotiated: true, id: 0 });
});

test('"bye" from the other side ends the call at once', async () => {
  const ctx = sandbox();
  const pc = controlPc();
  ctx.activePeerConnection = pc;
  ctx.wireCallControlChannel(pc);
  pc.__control.onmessage({ data: 'something else' });
  assert.deepEqual(ctx.endCalls, []);
  pc.__control.onmessage({ data: 'bye' });
  assert.deepEqual(ctx.endCalls, [null]);
});

test('the line closing ends the call only when they closed it, not on a network drop', () => {
  const ctx = sandbox();
  const pc = controlPc();
  ctx.activePeerConnection = pc;
  ctx.wireCallControlChannel(pc);
  pc.__control.onclose();
  assert.deepEqual(ctx.endCalls, [], 'secure link still up: a drop, left to the reconnect logic');
  pc.sctp.transport.state = 'closed';
  pc.__control.onclose();
  assert.deepEqual(ctx.endCalls, [null]);
});

test('sending "bye" works only on an open line and never throws', () => {
  const ctx = sandbox();
  const pc = controlPc();
  ctx.wireCallControlChannel(pc);
  assert.equal(ctx.sendCallBye(pc), true);
  assert.deepEqual(pc.__control.sent, ['bye']);
  pc.__control.readyState = 'closed';
  assert.equal(ctx.sendCallBye(pc), false);
  assert.equal(ctx.sendCallBye(null), false);
  assert.equal(ctx.sendCallBye({}), false);
});

test('hanging up tells the other side first: "bye", then "ended" in the call document, then tidying up', () => {
  const end = extract('function endCall(showToastMessage = true, explicitStatus = null) {', '\nfunction endVideoCall');
  const bye = end.indexOf('sendCallBye(activePeerConnection)');
  const ended = end.indexOf("status: 'ended'");
  const log = end.indexOf('logCallInChat(');
  assert.ok(bye > 0 && ended > bye && log > ended, 'bye, then the call document, before the call log');
  assert.equal(end.split("status: 'ended'").length, 2, 'the call document is written once');
  assert.match(end, /if \(byeSent\) setTimeout\(\(\) => \{ try \{ closingPc\.close\(\); \} catch \(_\) \{\} \}, 300\);/);
});
