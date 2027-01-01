/* Release 211: typing dots, first-message ideas from their profile, quiet muted chats, clearing a
   chat for yourself, quotes on voice notes and photos, and no notification for the open chat. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js'), cfg = read('firebase-config.js'), sw = read('sw.js');
const fnOf = (src) => (name) => { const at = src.search(new RegExp(`(async )?function ${name}\\(`)); assert.ok(at > 0, name); return src.slice(at, src.indexOf('\n}', at) + 2) + '\n'; };
const fn = fnOf(app), cfn = fnOf(cfg);
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

function typing() {
  const t = { now: 1_000_000, sent: [], online: true, timers: [], input: { value: '' }, listener: null, stopped: 0, onScreen: true };
  const status = { className: '', textContent: '', set innerHTML(v) { this.textContent = v.replace(/<[^>]+>/g, ''); } };
  let dots = null;
  const box = { appendChild: (el) => { dots = el; }, scrollHeight: 0, scrollTop: 0, clientHeight: 0 };
  const ctx = vm.createContext({ appState: { currentChatId: 'ben' }, _editingState: null, fbAuth: { currentUser: { uid: 'ada' } },
    Date: { now: () => t.now }, window: {}, isSampleProfileId: () => false, lastSeenHidden: () => Boolean(t.hidden), isChatOnScreen: () => t.onScreen,
    getUserOnlineStatus: () => ({ isOnline: t.online, label: 'Last seen 5m ago' }), sendTyping: (id) => t.sent.push(id), conversations: { ben: { messages: [] } }, messageTimeMs: (m) => m.timestamp,
    listenToTyping: (id, who, cb) => { t.watching = [id, who]; t.listener = cb; return () => { t.stopped++; }; },
    setTimeout: (f) => { t.timers.push(f); return t.timers.length; }, clearTimeout: (i) => { if (i) t.timers[i - 1] = null; },
    document: { createElement: () => ({ remove: () => { dots = null; } }), getElementById: (id) => ({ chatInput: t.input, chatMessages: box, chatPartnerStatus: status, typingIndicator: dots }[id] || null) } });
  const at = app.indexOf('const TYPING_AGAIN_MS');
  vm.runInContext(app.slice(at, app.indexOf('function noteTyping', at)) + ['paintChatPartnerStatus', 'noteTyping', 'stopWatchingTyping', 'watchTyping', 'showTypingIndicator', 'removeTypingIndicator'].map(fn).join(''), ctx);
  return Object.assign(t, { ctx, status, dots: () => Boolean(dots) });
}

test('typing is told to them at most once in 6 seconds, only while they are here, and not for an empty box', () => {
  const t = typing();
  t.ctx.noteTyping(); assert.equal(t.sent.length, 0, 'nothing typed');
  t.input.value = 'h'; t.ctx.noteTyping(); t.input.value = 'he'; t.ctx.noteTyping(); t.now += 5000; t.ctx.noteTyping();
  assert.deepEqual(t.sent, ['ada_ben']);
  t.now += 1500; t.ctx.noteTyping(); assert.equal(t.sent.length, 2);
  t.online = false; t.now += 60000; t.ctx.noteTyping(); assert.equal(t.sent.length, 2, 'they are away (or hide it): nothing is written');
  assert.match(read('index.html'), /id="chatInput"[^>]*oninput="onChatInputChange\(\); noteTyping\(\)"/);
  assert.match(cfn('sendTyping'), /serverTimestamp\(\)/);
});

test('their dots show when they type, go by themselves, and an old note shows nothing', () => {
  const t = typing();
  t.ctx.watchTyping('ben'); assert.deepEqual(t.watching, ['ada_ben', 'ben']);
  t.listener(t.now - 86400e3, true); t.listener(t.now - 45e3); assert.equal(t.dots(), false, 'this phone’s old copy, then one from 45 seconds ago');
  t.listener(t.now - 3600e3); assert.equal(t.dots(), false, 'typed an hour ago');
  t.listener(t.now - 3600e3); assert.equal(t.dots(), false);
  t.listener(t.now); assert.equal(t.dots(), true); assert.equal(t.status.textContent, 'typing…');
  t.ctx.paintChatPartnerStatus('ben'); assert.equal(t.status.textContent, 'typing…', 'an "Active now" update doesn’t wipe it');
  t.timers.at(-1)(); assert.equal(t.dots(), false); assert.equal(t.status.textContent, 'Active now');
  t.listener(t.now); assert.equal(t.dots(), false, 'the same note again (our own typing changed it)');
  t.now += 7000; t.listener(t.now); assert.equal(t.dots(), true);
  t.timers.at(-1)(); t.now += 7000; t.ctx.conversations.ben.messages.push({ sender: 'them', timestamp: t.now + 1 });
  t.listener(t.now); assert.equal(t.dots(), false, 'what they typed has already arrived');
  t.now += 7000; t.listener(t.now); assert.equal(t.dots(), true);
  t.ctx.stopWatchingTyping(); assert.equal(t.dots(), false); assert.equal(t.stopped, 1);
  t.hidden = true; t.listener = null; t.ctx.watchTyping('ben'); assert.equal(t.listener, null, 'someone who hides when they’re active doesn’t see it either');
  assert.match(fn('showScreen'), /if \(!isChat\) stopWatchingTyping\(\)/);
});

test('a match keeps the answers on their profile, so the first-message ideas are about them', () => {
  const ctx = vm.createContext({ noPhotoPlaceholder: () => 'none', window: {}, currentUser: {}, calculateCompatibility: () => ({ icebreakers: ['What do you like most about food?', 'Hi Ben, what made you smile today?'] }) });
  vm.runInContext(cfn('matchEntry') + fn('promptIcebreaker') + fn('chatEmptyStarters'), ctx);
  const prompts = [{ question: 'My simple pleasures', answer: 'Suya and rain' }];
  const m = ctx.matchEntry('ben', { name: 'Ben', interests: ['Food'], prompts, intent: 'Dating' }, { lastUpdated: 5 });
  assert.deepEqual(m.prompts, prompts); assert.equal(m.intent, 'Dating');
  const ideas = ctx.chatEmptyStarters(m);
  assert.equal(ideas[0], 'What is next on your list of simple pleasures?'); assert.equal(ideas.length, 3); assert.equal(new Set(ideas).size, 3);
  // A match already on this phone calls its interests "tags": they must not be wiped.
  assert.deepEqual(ctx.matchEntry('ben', { name: 'Ben', tags: ['Food'] }, {}).tags, ['Food']);
  assert.equal(cfg.split('matchEntry(partnerId, data, matchData)').length, 4, 'both ways of loading matches use it');
});

test('a muted chat makes no pop-up in the app either', () => {
  const ctx = vm.createContext({ window: {}, fbAuth: { currentUser: { uid: 'ada' } }, mutedChatIds: new Set(['ben']) });
  vm.runInContext(fn('isForMutedChat'), ctx);
  assert.equal(ctx.isForMutedChat({ matchId: 'ada_ben' }), true); assert.equal(ctx.isForMutedChat({ fromUserId: 'ben' }), true);
  assert.equal(ctx.isForMutedChat({ matchId: 'ada_cy' }), false); assert.equal(ctx.isForMutedChat({}), false); assert.equal(ctx.isForMutedChat(null), false);
  assert.equal(cfg.split('isForMutedChat(data))').length, 3, 'both message pop-ups ask');
});

test('clear chat: kept on all my devices, never by this phone’s clock, and newer messages stay', async () => {
  const asked = []; let shown = 0, words = '';
  const ctx = vm.createContext({ localStorage: store(), window: {}, document: { getElementById: () => null }, appState: { currentChatId: 'ben' }, fbAuth: { currentUser: { uid: 'ada' } },
    matchedUsers: [{ id: 'ben', name: 'Ben', lastUpdated: 2000 }], conversations: { ben: { messages: [{ id: 'a', timestamp: 1000 }, { id: 'b', timestamp: 2000 }, { id: 'local_1', timestamp: 9000 }] } },
    confirmDialog: async (o) => { words = o.message; return true; }, saveChatCleared: (...a) => asked.push(a), showToast() {}, isChatOnScreen: () => true,
    renderChatThread: () => { shown++; }, renderConversationList() {}, renderChatsInbox() {}, saveToStorage() {} });
  vm.runInContext(['messageTimeMs', 'chatClearedAt', 'noteChatCleared', 'clearCurrentChatHistory'].map(fn).join(''), ctx);
  await ctx.clearCurrentChatHistory();
  assert.deepEqual(asked, [['ben', 2000]]); assert.equal(ctx.conversations.ben.messages.length, 0);
  assert.match(words, /Ben still has their copy, and the match stays\./);
  // My other phone hears of it from my account; the other person can't write there.
  ctx.localStorage.removeItem('hmbs_cleared_ben'); ctx.conversations.ben.messages = [{ timestamp: 1000 }, { id: 'local_2', timestamp: 1500 }, { timestamp: 2000 }, { timestamp: 2001 }];
  ctx.noteChatCleared('ben', 2000); assert.deepEqual(ctx.conversations.ben.messages.map(m => m.timestamp), [1500, 2001], 'one still waiting to be sent stays'); assert.equal(ctx.chatClearedAt('ben'), 2000);
  const before = shown; ctx.noteChatCleared('ben', 1500); ctx.noteChatCleared('ben', 0); assert.equal(ctx.chatClearedAt('ben'), 2000); assert.equal(shown, before);
  assert.match(cfn('saveChatCleared'), /collection\('users'\)\.doc\(uid\)\.set\(\{ clearedChats: /);
  assert.match(app, /\.clearedChats \|\| \{\}\)\.forEach/); assert.match(cfn('listenToRealtimeMessages'), /startAfter\(firebase\.firestore\.Timestamp\.fromMillis\(sinceMs\)\)/);
  assert.match(app, /\|\| \(msgTime <= chatClearedAt\(m\.id\)\);/, 'the chat’s last line doesn’t come back as a new message');
});

test('a reply quotes the message once, whether it is a text, a voice note or a photo; forwards say so on both phones', () => {
  const ctx = vm.createContext({ document: { getElementById: () => null } });
  vm.runInContext('let _replyingToState = { chatId: "ben", id: "m1", senderName: "Ben", text: "Hey" };' + fn('takeReply') + fn('cancelReplyMessage') + 'function other() { _replyingToState = { chatId: "ben", id: "m1", text: "Private" }; return takeReply("cy"); }', ctx);
  assert.deepEqual({ ...ctx.takeReply('ben') }, { id: 'm1', senderName: 'Ben', text: 'Hey', imageUrl: '' });
  assert.equal(ctx.takeReply('ben'), null, 'the next message quotes nothing');
  assert.equal(ctx.other(), null, 'words from one chat never go to another');
  assert.match(fn('mapRemoteChatMessage'), /forwarded: m\.forwarded === true/);
  for (const f of ['sendMessage', 'sendVoiceNote', 'confirmMediaSend']) assert.match(fn(f), /takeReply\(/, f);
  assert.match(fn('sendVoiceNote'), /finalRemoteUrl, '', replyTo,/);
  assert.match(fn('confirmMediaSend'), /newMsg\.replyTo \|\| null/);
  assert.match(fn('_forwardOneMessage'), /\{ forwarded: true/);
  assert.match(cfn('sendRealtimeMessage'), /if \(extra && extra\.forwarded === true\) msgData\.forwarded = true;/);
});

async function push(ua, windows, data) {
  const on = {}, shown = []; let wait;
  const scope = { addEventListener: (t, f) => { on[t] = f; }, navigator: { userAgent: ua }, location: { origin: 'https://x' }, skipWaiting() {},
    clients: { matchAll: async () => windows }, registration: { showNotification: async (...a) => { shown.push(a); } } };
  vm.runInNewContext(sw, { self: scope, caches: {}, clients: scope.clients, MessageChannel: class { constructor() { this.port1 = {}; this.port2 = { postMessage: (d) => this.port1.onmessage({ data: d }) }; } }, setTimeout: (f) => setTimeout(f, 5), clearTimeout, console, fetch() {}, URL, Response: class {}, Request: class {} });
  on.push({ data: { json: () => ({ title: 'Ben', body: 'Hey', data }) }, waitUntil: (p) => { wait = p; } });
  await wait; return shown.length;
}

test('no notification for the chat that is open in front of you; everywhere else it still shows', async () => {
  const chrome = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', iphone = 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
  const win = (answer, visibilityState = 'visible') => ({ visibilityState, postMessage: (m, [port]) => { assert.equal(m.type, 'IS_CHAT_OPEN'); if (answer !== undefined) port.postMessage(answer); } });
  const msg = { matchId: 'ada_ben', type: 'new_message' };
  assert.equal(await push(chrome, [win(true)], msg), 0);
  assert.equal(await push(chrome, [win(false)], msg), 1, 'another chat is open');
  assert.equal(await push(chrome, [win(true, 'hidden')], msg), 1, 'the page is in the background');
  assert.equal(await push(chrome, [win(undefined)], msg), 1, 'an older page that doesn’t answer');
  assert.equal(await push(chrome, [], msg), 1);
  assert.equal(await push(chrome, [win(true)], { ...msg, type: 'incoming_call', callId: 'c' }), 1, 'a call always rings');
  assert.equal(await push(iphone, [win(true)], msg), 1, 'an iPhone must always show one');
  assert.match(app, /'IS_CHAT_OPEN'\) \{ event\.ports\?\.\[0\]\?\.postMessage\(isForOpenChat\(event\.data\.data\) === true\)/);
});
