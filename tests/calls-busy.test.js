/* A Hook Me call while you're already on another call (WhatsApp, a phone call, another Hook Me
   call). Android gives the microphone to one call at a time, so answering used to connect a call
   where the other person heard nothing, or said "allow the microphone" when it was allowed.
   These run the real helpers from script.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const helpers = src.slice(src.indexOf('// ---------- Calls while you\'re already on another call'), src.indexOf('function dismissIncomingCall('));
const pick = (name) => {
  const a = src.indexOf(name);
  assert.ok(a !== -1, name);
  const b = src.indexOf('\nfunction ', a + name.length);
  const c = src.indexOf('\nasync function ', a + name.length);
  return src.slice(a, Math.min(...[b, c].filter((x) => x !== -1)));
};

function fakeDb(status) {
  const db = {
    doc: status === null ? null : { status },
    refs: [],
    collection(name) {
      const chain = [name];
      const node = {
        doc(id) { chain.push(id); return node; },
        collection(n) { chain.push(n); return node; },
        get path() { return chain.join('/'); },
      };
      db.refs.push(node);
      return node;
    },
    async runTransaction(fn) {
      const writes = [];
      const tx = { get: async () => ({ exists: db.doc !== null, data: () => db.doc }), update: (_r, d) => writes.push(d) };
      const out = await fn(tx);
      for (const w of writes) Object.assign(db.doc, w);
      return out;
    },
  };
  return db;
}

function load(extra = {}) {
  const ctx = {
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } },
    fbDb: null, pendingIncomingCall: null, activeCallId: null, _acceptingCallId: null,
    activePeerConnection: null, activeMediaStream: null, isAudioMuted: false, activeCallType: 'audio',
    ringtoneAudioContext: null, localStorage: { getItem: () => null, setItem() {} },
    navigator: {}, Float32Array, Promise, Error, Object, Boolean, String,
    setTimeout, clearTimeout, setInterval, clearInterval, Date,
    ...extra,
  };
  vm.createContext(ctx);
  vm.runInContext(helpers, ctx);
  return ctx;
}

test('a ringing call is ended as busy (and as ended, so older app versions stop ringing too)', async () => {
  const db = fakeDb('ringing');
  const ctx = load({ fbDb: db });
  assert.equal(await ctx.markCallBusy({ id: 'c1' }), true);
  assert.equal(db.doc.status, 'ended');
  assert.equal(db.doc.busy, true);
  for (const st of ['connecting', 'active', 'ended', 'declined', 'missed']) {
    const d = fakeDb(st);
    assert.equal(await load({ fbDb: d }).markCallBusy({ id: 'c1' }), false, st);
    assert.equal(d.doc.status, st, 'a call that is no longer ringing is left alone');
    assert.equal(d.doc.busy, undefined);
  }
});

test('another Hook Me call while you are on one gets Busy; the call you are on is never touched', async () => {
  const db = fakeDb('ringing');
  const ctx = load({ fbDb: db, activeCallId: 'mine' });
  assert.equal(ctx.busyIfOtherCall('mine', { matchId: 'a_b' }), false, 'its own call');
  ctx._acceptingCallId = 'answering';
  assert.equal(ctx.busyIfOtherCall('answering', { matchId: 'a_b' }), false, 'the call being answered');
  ctx.pendingIncomingCall = { callId: 'ringing-here' };
  assert.equal(ctx.busyIfOtherCall('ringing-here', { matchId: 'a_b' }), false, 'the call already ringing');
  assert.equal(ctx.busyIfOtherCall('other', { matchId: 'a_b' }), true);
  await new Promise((r) => setImmediate(r));
  assert.equal(db.doc.busy, true);
  assert.equal(db.refs.at(-1).path, 'matches/a_b/calls/other');
});

test('microphone busy errors are told apart from "not allowed"', () => {
  const ctx = load();
  for (const name of ['NotReadableError', 'TrackStartError', 'AbortError']) assert.equal(ctx.isMicBusyError({ name }), true, name);
  for (const name of ['NotAllowedError', 'SecurityError', 'MediaTimeout', 'NotFoundError']) assert.equal(ctx.isMicBusyError({ name }), false, name);
  assert.equal(ctx.isMicBusyError(null), false);
});

function fakeAudio(samples, state = 'running') {
  return {
    state,
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData(buf) { buf.fill(0); if (samples) buf[5] = samples; } }),
  };
}
const fakeStream = (muted = false) => {
  const track = { muted, readyState: 'live', stop() { this.readyState = 'ended'; } };
  return { track, getAudioTracks: () => [track], getTracks: () => [track] };
};

test('a microphone that gives pure silence counts as taken; any sound, or no way to tell, does not', async () => {
  assert.equal(await load({ ringtoneAudioContext: fakeAudio(0) }).micStaysSilent(fakeStream(), 250), true);
  assert.equal(await load({ ringtoneAudioContext: fakeAudio(0.0004) }).micStaysSilent(fakeStream(), 250), false);
  assert.equal(await load({ ringtoneAudioContext: fakeAudio(0, 'suspended') }).micStaysSilent(fakeStream(), 250), null, 'sound engine not running: unknown, no warning');
  assert.equal(await load({ ringtoneAudioContext: null }).micStaysSilent(fakeStream(), 250), null);
  assert.equal(await load({ ringtoneAudioContext: fakeAudio(0.5) }).micStaysSilent(fakeStream(true), 250), true, 'a muted source is taken');
});

function fakePrompt() {
  const added = [];
  const top = { querySelector: () => added[0] || null, appendChild: (el) => added.push(el) };
  const document = {
    querySelector: (sel) => (sel === '#incomingCallPrompt .incoming-call-top' ? top : null),
    createElement: () => ({ setAttribute() {} }),
  };
  return { added, document };
}

test('ringing screen: says "microphone busy" before answering when another call has it', async () => {
  const { added, document } = fakePrompt();
  const pending = { callId: 'c9' };
  const ctx = load({
    document, pendingIncomingCall: pending,
    localStorage: { getItem: (k) => (k === 'hm_mic_ok' ? '1' : null), setItem() {} },
    navigator: { mediaDevices: { getUserMedia: () => Promise.reject(Object.assign(new Error('busy'), { name: 'NotReadableError' })) } },
  });
  await ctx.checkMicWhileRinging('c9');
  assert.equal(added.length, 1);
  assert.match(added[0].textContent, /microphone seems busy with another call/);
  assert.equal(pending.micBusy, true);
});

test('ringing screen: no check (no permission question) when the microphone was never allowed, no warning when it works', async () => {
  let asked = 0;
  const never = fakePrompt();
  await load({
    document: never.document, pendingIncomingCall: { callId: 'c1' },
    navigator: { mediaDevices: { getUserMedia: () => { asked++; return Promise.resolve(fakeStream()); } } },
  }).checkMicWhileRinging('c1');
  assert.equal(asked, 0, 'never opens the microphone without an earlier yes');
  assert.equal(never.added.length, 0);

  const works = fakePrompt();
  const stream = fakeStream();
  await load({
    document: works.document, pendingIncomingCall: { callId: 'c2' }, ringtoneAudioContext: fakeAudio(0.01),
    localStorage: { getItem: () => '1', setItem() {} },
    navigator: { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } },
  }).checkMicWhileRinging('c2');
  assert.equal(works.added.length, 0);
  assert.equal(stream.track.readyState, 'ended', 'the check lets go of the microphone');
});

test('during a call: silence for 3 s (not muted) shows a note and tells the other person; sound clears it', async () => {
  let t = 0, tick = null, energy = 0, published = 0;
  const track = { enabled: true, muted: false };
  const pc = {
    connectionState: 'connected',
    getStats: async () => [{ type: 'media-source', kind: 'audio', totalAudioEnergy: energy }],
  };
  const notes = [];
  const ctx = load({
    Date: { now: () => t },
    setInterval: (fn) => { tick = fn; return 1; }, clearInterval() {},
    document: { getElementById: () => ({ textContent: 'Tolu Ade' }) },
    setSelfCallNote: (s) => notes.push(s), publishMyCallState: () => published++,
  });
  ctx.activePeerConnection = pc;
  ctx.activeMediaStream = { getAudioTracks: () => [track] };
  ctx.startMicBusyWatch(pc);
  for (t = 0; t <= 2000; t += 1000) await tick();
  assert.equal(pc.__micBusy, undefined, 'not after 2 s');
  t = 3000; await tick();
  assert.equal(pc.__micBusy, true);
  assert.match(notes.at(-1), /microphone seems busy with another call, so Tolu can’t hear you/);
  assert.equal(published, 1);
  energy = 0.002; t = 4000; await tick();
  assert.equal(pc.__micBusy, false);
  assert.equal(notes.at(-1), '');
  ctx.isAudioMuted = true;
  energy = 0.002;
  for (t = 5000; t <= 12000; t += 1000) await tick();
  assert.equal(pc.__micBusy, false, 'muted on purpose is not "busy"');
});

test('wiring: Busy and No answer shown to the caller, busy answer ends cleanly, notes on both sides', () => {
  const start = src.slice(src.indexOf('async function startPeerCall('), src.indexOf('// The ringing stops everywhere'));
  assert.match(start, /data\.status === 'ended' && data\.busy && !pc\.currentRemoteDescription[\s\S]*?showCallOutcomeThenEnd\(type, 'Busy'/);
  assert.match(start, /data\.status === 'missed' && activeCallIsRinging\) \{\s*showCallOutcomeThenEnd\(type, 'No answer'/);
  assert.match(start, /endCallIfStillRinging\(callRef\)[\s\S]*?showCallOutcomeThenEnd\(type, 'No answer'/);

  const prompt = pick('function showIncomingCallPrompt(');
  assert.match(prompt, /if \(pendingIncomingCall \|\| activePeerConnection\) \{ busyIfOtherCall\(callId, data\); return; \}/);
  assert.match(prompt, /checkMicWhileRinging\(callId\);/);
  assert.match(pick('async function acceptIncomingCall('), /^[\s\S]{0,200}stopMicCheck\(incoming\);/, 'the check lets go before answering starts the microphone');
  assert.match(pick('async function declineIncomingCall('), /stopMicCheck\(incoming\);/);
  assert.match(pick('function dismissIncomingCall('), /stopMicCheck\(pending\);/);

  const accept = pick('async function acceptIncomingCall(');
  assert.match(accept, /if \(isMicBusyError\(err\)\) \{[\s\S]*?Your microphone is busy with another call[\s\S]*?endCall\(false, 'busy'\);\s*return;/);

  const end = pick('function endCall(');
  assert.match(end, /if \(explicitStatus === 'busy'\) ended\.busy = true;\s*activeCallDocRef\.update\(ended\)/);
  assert.match(end, /if \(explicitStatus === 'busy'\) \{\s*status = \(direction === 'outgoing'\) \? 'no_answer' : 'missed';/, 'the chat card stays a normal missed / no answer card');

  assert.match(src, /if \(!mediaEverConnected\) \{ startCallQualityWatch\(pc\); if \(typeof startMicBusyWatch === 'function'\) startMicBusyWatch\(pc\); \}/);
  assert.match(pick('function publishMyCallState('), /micBusy, held: Boolean\(_callHeldByPhone\), at: Date\.now\(\)/);
  assert.match(pick('function showPeerState('), /st\.micBusy\) notes\.push\(`\$\{name\}’s microphone is busy with another call/);
  assert.match(src, /p\.className = 'incoming-call-busy'/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8'), /\.incoming-call-busy \{/);
});
