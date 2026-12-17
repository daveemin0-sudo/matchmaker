/* A voice note belongs to the chat it was started in: leaving that chat (back, another chat,
   another screen or tab, the app going to the background) throws it away and turns the mic off,
   and a note can never be sent to a different chat. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = app.indexOf('let mediaRecorder = null;');
const endMarker = "window.addEventListener('pagehide', _cancelVoiceNoteOnHide);";
const end = app.indexOf(endMarker) + endMarker.length;
assert.ok(start > 0 && end > start, 'voice engine block found');
const voiceEngine = app.slice(start, end);

function el() {
  return { style: {}, dataset: {}, textContent: '', classList: { add() {}, remove() {}, toggle() {} } };
}

function makeWorld() {
  const listeners = {};
  const elements = {};
  const tracks = [];
  const recorders = [];
  let pendingMic = [];
  const ctx = {
    console: { warn() {}, log() {} },
    setTimeout, clearTimeout, setInterval, clearInterval, Promise, Date, Math, String, Array, Object,
    Blob: class { constructor(parts, o) { this.parts = parts; this.type = (o && o.type) || ''; this.size = 1; } },
    FileReader: class { readAsDataURL() { this.result = 'data:audio/webm;base64,AAAA'; this.onloadend(); } },
    URL: { createObjectURL: () => 'blob:x' },
    appState: { currentChatId: 'chatA', currentScreen: 'chat', isRecording: false },
    conversations: {},
    sent: [],
    toasts: [],
    showToast(msg) { ctx.toasts.push(msg); },
    movePartnerToTop() {}, renderChatThread() {}, renderConversationList() {}, renderChatsInbox() {},
    updateMatchesNotificationBadge() {}, saveToStorage() {}, triggerAutoReply() {},
    haptic() {},
    document: {
      visibilityState: 'visible',
      getElementById(id) { return (elements[id] = elements[id] || el()); },
      querySelector(sel) { return (elements[sel] = elements[sel] || el()); },
      addEventListener(type, fn) { (listeners['doc:' + type] = listeners['doc:' + type] || []).push(fn); },
    },
    navigator: {
      mediaDevices: {
        getUserMedia() {
          return new Promise((resolve) => {
            const track = { stopped: false, stop() { this.stopped = true; } };
            tracks.push(track);
            pendingMic.push(() => resolve({ getTracks: () => [track] }));
          });
        },
      },
    },
    MediaRecorder: class {
      constructor(stream) { this.stream = stream; this.state = 'inactive'; this.mimeType = 'audio/webm'; recorders.push(this); }
      static isTypeSupported(t) { return t === 'audio/webm'; }
      start() { this.state = 'recording'; }
      requestData() { if (this.ondataavailable) this.ondataavailable({ data: { size: 3 } }); }
      stop() { this.state = 'inactive'; if (this.onstop) this.onstop(); }
    },
  };
  ctx.window = { addEventListener(type, fn) { (listeners['win:' + type] = listeners['win:' + type] || []).push(fn); } };
  vm.createContext(ctx);
  vm.runInContext(voiceEngine, ctx);
  // The live waveform needs a real audio context: stand it in.
  vm.runInContext('_startLiveAudioVisualizer = () => {}; _stopLiveAudioVisualizer = () => {};', ctx);
  return {
    ctx, tracks, recorders, listeners,
    allowMic() { const p = pendingMic; pendingMic = []; p.forEach(f => f()); return new Promise(r => setImmediate(r)); },
    leaveTo(screen, chatId = null) {
      // What showScreen / openChat / navBack do: set the chat, then show the screen.
      ctx.appState.currentChatId = chatId;
      ctx.cancelVoiceNoteIfLeftChat(screen, chatId);
      ctx.appState.currentScreen = screen;
    },
    messages(chat) { return (ctx.conversations[chat] && ctx.conversations[chat].messages) || []; },
  };
}

const tick = (ms = 80) => new Promise(r => setTimeout(r, ms));

test('recording in chat A, then opening chat B: the note is thrown away and the mic turns off', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  await w.allowMic(); await p;
  assert.equal(w.ctx.appState.isRecording, true);

  w.leaveTo('chat', 'chatB');
  assert.equal(w.ctx.appState.isRecording, false, 'recording stopped');
  assert.equal(w.tracks[0].stopped, true, 'microphone released');
  assert.equal(w.recorders[0].state, 'inactive');

  await w.ctx.sendVoiceNote();   // tapping send in chat B does nothing
  await tick();
  assert.equal(w.messages('chatA').length, 0);
  assert.equal(w.messages('chatB').length, 0);
});

test('pressing back to the chat list, or opening another screen or tab, cancels it too', async () => {
  for (const screen of ['chatsList', 'discovery', 'matches', 'profile', 'settings']) {
    const w = makeWorld();
    const p = w.ctx.startVoiceRecording();
    await w.allowMic(); await p;
    w.leaveTo(screen, null);
    assert.equal(w.ctx.appState.isRecording, false, screen);
    assert.equal(w.tracks[0].stopped, true, screen);
  }
});

test('the app going to the background cancels the recording', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  await w.allowMic(); await p;
  w.ctx.document.visibilityState = 'hidden';
  w.listeners['doc:visibilitychange'].forEach(f => f());
  assert.equal(w.ctx.appState.isRecording, false);
  assert.equal(w.tracks[0].stopped, true);
});

test('the phone\'s own mic prompt hiding the page does not cancel a recording that has not started yet', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  w.ctx.document.visibilityState = 'hidden';
  w.listeners['doc:visibilitychange'].forEach(f => f());
  w.ctx.document.visibilityState = 'visible';
  await w.allowMic(); await p;
  assert.equal(w.ctx.appState.isRecording, true);
  w.ctx.cancelVoiceRecording();
});

test('leaving the chat while the mic is still being switched on means it never starts', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  w.leaveTo('chat', 'chatB');
  await w.allowMic(); await p;
  assert.equal(w.ctx.appState.isRecording, false);
  assert.equal(w.tracks[0].stopped, true, 'the late mic is turned straight back off');
  assert.equal(w.recorders.length, 0);
});

test('staying in the same chat keeps the recording, and sending puts it in that chat only', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  await w.allowMic(); await p;
  w.ctx.cancelVoiceNoteIfLeftChat('chat', 'chatA');   // the chat screen re-shown for the same chat
  assert.equal(w.ctx.appState.isRecording, true);
  await w.ctx.sendVoiceNote();
  await tick();
  assert.equal(w.messages('chatA').length, 1);
  assert.equal(w.messages('chatA')[0].isVoice, true);
  assert.equal(w.messages('chatB').length, 0);
  assert.equal(w.ctx.appState.isRecording, false);
});

test('a note already sent still lands in its own chat if they press back straight after', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  await w.allowMic(); await p;
  const sending = w.ctx.sendVoiceNote();
  w.leaveTo('chat', 'chatB');
  await sending;
  await tick();
  assert.equal(w.messages('chatA').length, 1);
  assert.equal(w.messages('chatB').length, 0);
});

test('a chat closed without a screen change (blocked, deleted) still never gets the note sent elsewhere', async () => {
  const w = makeWorld();
  const p = w.ctx.startVoiceRecording();
  await w.allowMic(); await p;
  w.ctx.appState.currentChatId = 'chatB';   // changed without showScreen
  await w.ctx.sendVoiceNote();
  await tick();
  assert.equal(w.messages('chatA').length, 0);
  assert.equal(w.messages('chatB').length, 0);
  assert.equal(w.tracks[0].stopped, true);
});

test('every screen change runs the check, and hold-to-record is unchanged', () => {
  const show = app.slice(app.indexOf('function showScreen('), app.indexOf('function showScreen(') + 400);
  assert.match(show, /cancelVoiceNoteIfLeftChat\(screenId, appState\.currentChatId\)/);
  assert.match(app, /if \(dx < -VOICE_CANCEL_DX\) \{ _voiceCancelBySlide\(\); return; \}/);
  assert.match(app, /if \(_isMicHolding && !_isVoiceLocked\) \{\n    _isMicHolding = false;\n    if \(!appState\.isRecording\) return;/);
});
