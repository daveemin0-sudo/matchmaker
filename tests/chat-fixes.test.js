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
  const t = { now: 1_000_000, sent: [], online: new Set(['ben', 'cy', 'eve']), timers: [], input: { value: '' }, watched: {}, stopped: [], screen: 'chat', rows: [], events: {} };
  const status = { className: '', textContent: '', set innerHTML(v) { this.textContent = v.replace(/<[^>]+>/g, ''); } };
  let dots = null;
  const box = { appendChild: (el) => { dots = el; }, scrollHeight: 0, scrollTop: 0, clientHeight: 0 };
  const line = (html) => { const l = { html, classList: { contains: (c) => l.html.includes(c) }, replaceWith(n) { l.row.line = n; n.row = l.row; t.swaps = (t.swaps || 0) + 1; } }; return l; };
  t.row = (id, top = 0) => { const r = { dataset: { partnerId: id }, getBoundingClientRect: () => ({ height: 72, top, bottom: top + 72 }), querySelector: () => r.line }; r.line = line(ctx._buildConvoItemHtml({ id })); r.line.row = r; t.rows.push(r); return r; };
  const ctx = vm.createContext({ _editingState: null, fbAuth: { currentUser: { uid: 'ada' } }, matchedUsers: ['ben', 'cy', 'dan', 'eve'].map(id => ({ id })), matchLastMessagePreview: (u) => (u.at ? { at: u.at } : null),
    appState: { get currentScreen() { return t.screen; }, get currentChatId() { return t.screen === 'chat' ? t.chat || 'ben' : null; } },
    Date: { now: () => t.now }, window: { innerHeight: 800 }, isSampleProfileId: () => false, lastSeenHidden: () => Boolean(t.hidden), isChatOnScreen: (id) => t.screen === 'chat' && (t.chat || 'ben') === id,
    getUserOnlineStatus: (id) => ({ isOnline: t.online.has(id), label: 'Last seen 5m ago' }), sendTyping: (id) => t.sent.push(id), conversations: { ben: { messages: [] } }, messageTimeMs: (m) => m.timestamp,
    _buildConvoItemHtml: (u) => (ctx.isTypingNow(u.id) ? 'convo-typing typing…' : 'Draft or last message'),
    listenToTyping: (id, who, cb) => { assert.equal(id, ['ada', who].sort().join('_')); t.watched[who] = cb; return () => { delete t.watched[who]; t.stopped.push(who); }; },
    setTimeout: (f) => { t.timers.push(f); return t.timers.length; }, clearTimeout: (i) => { if (i) t.timers[i - 1] = null; },
    document: { visibilityState: 'visible', addEventListener: (k, f) => { t.events[k] = f; },
      createElement: () => { let l; return { remove: () => { dots = null; }, removeAttribute() {}, style: {}, classList: { add() {} }, set innerHTML(v) { l = line(v); }, querySelector: () => l }; },
      querySelectorAll: () => t.rows, getElementById: (id) => ({ chatInput: t.input, chatMessages: box, chatPartnerStatus: status, typingIndicator: dots }[id] || null) } });
  const at = app.indexOf('const TYPING_AGAIN_MS');
  vm.runInContext(app.slice(at, app.indexOf('\nfunction showTypingIndicator', at)) + ['paintChatPartnerStatus', 'showTypingIndicator', 'removeTypingIndicator'].map(fn).join(''), ctx);
  const fire = () => { const all = t.timers.splice(0); all.forEach(f => f && f()); };
  return Object.assign(t, { ctx, status, fire, dots: () => ctx.appState.isTypingVisible === true, sync: () => ctx.syncTypingWatch(), says: (r) => r.line.html.includes('typing…') });
}

test('typing is told to them at most once in 5 seconds, only while they are here, and not for an empty box', () => {
  const t = typing();
  t.ctx.noteTyping(); assert.equal(t.sent.length, 0, 'nothing typed');
  t.input.value = 'h'; t.ctx.noteTyping(); t.input.value = 'he'; t.ctx.noteTyping(); t.now += 4000; t.ctx.noteTyping();
  assert.deepEqual(t.sent, ['ada_ben']);
  t.now += 1500; t.ctx.noteTyping(); assert.equal(t.sent.length, 2);
  t.online.clear(); t.now += 60000; t.ctx.noteTyping(); assert.equal(t.sent.length, 2, 'they are away (or hide it): nothing is written');
  assert.match(read('index.html'), /id="chatInput"[^>]*oninput="onChatInputChange\(\); noteTyping\(\)"/);
  assert.match(cfn('sendTyping'), /serverTimestamp\(\)/);
});

test('in the chat: their dots show when they type, go by themselves, and an old note shows nothing', () => {
  const t = typing(), hear = (...a) => t.watched.ben(...a);
  t.sync(); assert.deepEqual(Object.keys(t.watched), ['ben']);
  hear(t.now - 86400e3, true); hear(t.now - 45e3); assert.equal(t.dots(), false, 'this phone’s old copy, then one from 45 seconds ago');
  hear(t.now - 3600e3); assert.equal(t.dots(), false, 'typed an hour ago');
  hear(t.now); assert.equal(t.dots(), true); assert.equal(t.status.textContent, 'typing…');
  t.ctx.paintChatPartnerStatus('ben'); assert.equal(t.status.textContent, 'typing…', 'an "Active now" update doesn’t wipe it');
  t.fire(); assert.equal(t.dots(), false); assert.equal(t.status.textContent, 'Active now');
  hear(t.now); assert.equal(t.dots(), false, 'the same note again (our own typing changed it)');
  t.now += 7000; hear(t.now); assert.equal(t.dots(), true);
  t.fire(); t.now += 7000; t.ctx.conversations.ben.messages.push({ sender: 'them', timestamp: t.now + 1 });
  hear(t.now); assert.equal(t.dots(), false, 'what they typed has already arrived');
  t.now += 7000; hear(t.now); assert.equal(t.dots(), true);
  t.hidden = true; t.sync(); assert.equal(t.dots(), false); assert.deepEqual(t.stopped, ['ben'], 'someone who hides when they’re active doesn’t see it either'); assert.deepEqual(Object.keys(t.watched), []);
});

test('in the chat list: only the rows on the screen of people who are here, and only that line changes', () => {
  const t = typing(); t.screen = 'chatsList'; const ben = t.row('ben'), dan = t.row('dan', 72), cy = t.row('cy', 144), eve = t.row('eve', 2000);
  t.sync(); assert.deepEqual(Object.keys(t.watched).sort(), ['ben', 'cy'], 'dan is away, eve’s row is further down');
  t.watched.ben(t.now); assert.deepEqual([ben, dan, cy, eve].map(t.says), [true, false, false, false]); assert.equal(t.swaps, 1); assert.equal(t.dots(), false);
  t.now += 5000; t.watched.ben(t.now); assert.equal(t.swaps, 1, 'still typing: nothing is drawn again');
  t.fire(); assert.equal(t.says(ben), false, 'the last message is back'); assert.equal(t.swaps, 2);
  t.now += 5000; t.watched.ben(t.now); t.ctx.matchedUsers[0].lastSender = 'ben'; t.ctx.matchedUsers[0].at = t.now + 1;
  assert.equal(t.ctx.isTypingNow('ben'), false, 'their message takes its place the moment it is here');
  t.screen = 'discovery'; t.sync(); assert.deepEqual(Object.keys(t.watched), [], 'nobody is watched away from the list');
  t.screen = 'chatsList'; t.ctx.document.visibilityState = 'hidden'; t.sync(); assert.deepEqual(Object.keys(t.watched), [], 'nor in the background');
  t.ctx.document.visibilityState = 'visible'; t.hidden = true; t.sync(); assert.deepEqual(Object.keys(t.watched), []);
});

test('the list and the chat are one state: opening the chat carries it over, and they stop together', () => {
  const t = typing(); t.screen = 'chatsList'; const ben = t.row('ben'); t.row('cy', 72);
  t.sync(); t.watched.ben(t.now); t.watched.cy(t.now); assert.equal(t.says(ben), true);
  t.screen = 'chat'; t.sync(); assert.deepEqual(Object.keys(t.watched), ['ben']); assert.equal(t.stopped.includes('ben'), false, 'the same watch goes on');
  assert.equal(t.ctx.isTypingNow('ben'), true); t.ctx.showTypingIndicator(); t.ctx.paintTyping('ben'); assert.equal(t.says(ben), true);
  t.fire(); assert.equal(t.dots(), false); assert.equal(t.says(ben), false);
  assert.match(fn('renderChatThread'), /if \(isTypingNow\(partnerId\) && isChatOnScreen\(partnerId\)\) showTypingIndicator\(\)/);
  assert.match(fn('showScreen'), /syncTypingSoon\(\)/); assert.match(fn('renderChatsInbox'), /syncTypingSoon\(\)/); assert.match(fn('_buildConvoItemHtml'), /isTypingNow\(u\.id\) \? '<span class="convo-preview convo-typing">/);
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
  assert.match(app, /\.clearedChats \|\| \{\}\)\.forEach/); assert.match(cfn('listenToRealtimeMessages'), /else if \(sinceMs > 0\) messages = messages\.startAfter\(stampOf\(sinceMs\)\)/);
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
