/* Inbox keeps last messages after a restart, and chats open with their recent messages already there. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync(require('node:path').join(__dirname, '..', 'script.js'), 'utf8');
const between = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));

function makeCtx(store = {}) {
  const ls = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };
  const ctx = { localStorage: ls, window: {}, conversations: {}, store };
  vm.createContext(ctx);
  return ctx;
}

test('inbox falls back to the match summary when there is no local copy', () => {
  const ctx = makeCtx();
  vm.runInContext('var fbAuth = { currentUser: { uid: "me1" } };' +
    between('function isOldCallRecord(', 'function safeMessageId(') +
    between('function matchLastMessagePreview(', 'window.matchLastMessagePreview'), ctx);
  const t = Date.now() - 3600e3;
  assert.deepEqual(
    JSON.parse(JSON.stringify(ctx.matchLastMessagePreview({ id: 'p', lastMessage: 'See you tomorrow', lastSender: 'p', lastUpdated: t }))),
    { text: 'See you tomorrow', icon: '', mine: false, at: t });
  assert.equal(ctx.matchLastMessagePreview({ id: 'p', lastMessage: 'ok', lastSender: 'me1', lastUpdated: t }).mine, true);
  const photo = ctx.matchLastMessagePreview({ id: 'p', lastMessage: '📷 Photo', lastSender: 'p', lastUpdated: t });
  assert.equal(photo.text, 'Photo'); assert.equal(photo.icon, 'image');
  assert.equal(ctx.matchLastMessagePreview({ id: 'p', lastMessage: '🎤 Voice note', lastUpdated: t }).icon, 'mic');
  assert.equal(ctx.matchLastMessagePreview({ id: 'p', lastMessage: '', lastUpdated: t }), null);
  ctx.store.hmbs_cleared_p = String(t + 1);
  assert.equal(ctx.matchLastMessagePreview({ id: 'p', lastMessage: 'old', lastUpdated: t }), null, 'cleared chats stay clear');
});

test('the inbox row uses that fallback', () => {
  const row = between('function _buildConvoItemHtml(', 'const isArchived');
  assert.match(row, /matchLastMessagePreview\(u\)/);
  assert.match(row, /matchPreview\.mine/);
});

test('cold start reads the signed-in account\'s cache, not the guest one', () => {
  const ctx = makeCtx({ hmbs_cache_owner: 'me1' });
  vm.runInContext('var fbAuth = { currentUser: null }; var currentUser = {};' +
    between('function resolveCacheUid(', 'window.resolveCacheUid'), ctx);
  assert.equal(ctx.resolveCacheUid(), 'me1');
  assert.equal(ctx.resolveCacheUid('other'), 'other');
  const ctx2 = makeCtx({ hmbs_user: JSON.stringify({ id: 'me2' }) });
  vm.runInContext('var fbAuth = null; var currentUser = {};' +
    between('function resolveCacheUid(', 'window.resolveCacheUid'), ctx2);
  assert.equal(ctx2.resolveCacheUid(), 'me2');
  assert.match(between('function loadFromStorage(', 'function saveToStorage'), /resolveCacheUid\(scopedUid\)/);
});

test('an early save never wipes a saved chat cache it has not loaded', () => {
  const save = between('function saveToStorage(', 'const MAX_MSGS');
  assert.match(save, /__convosLoadedFor/);
  assert.match(save, /storedHasChats\) return/);
});

test('prefetched messages merge in without duplicates or fake unread counts', () => {
  const ctx = makeCtx();
  vm.runInContext('var conversations = {};' +
    between('function mergePrefetchedMessages(', 'let _prefetchRunning'), ctx);
  vm.runInContext(`conversations.p = { messages: [
    { id: 'a', firestoreId: 'a', sender: 'me', text: 'hi', timestamp: 1000, read: true },
    { id: 'remote_5000', sender: 'them', text: 'new one', timestamp: 5000, read: false }
  ] };`, ctx);
  const changed = ctx.mergePrefetchedMessages('p', [
    { id: 'a', firestoreId: 'a', sender: 'me', text: 'hi', timestamp: 1000 },
    { id: 'b', firestoreId: 'b', sender: 'them', text: 'hello', timestamp: 2000 },
    { id: 'c', firestoreId: 'c', sender: 'them', text: 'new one', timestamp: 5003 }
  ]);
  assert.equal(changed, true);
  const msgs = vm.runInContext('conversations.p.messages', ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(msgs.map(m => m.id))), ['a', 'b', 'c'], 'placeholder replaced, no duplicate');
  assert.equal(msgs[1].read, true, 'older message seen before is not counted unread');
  assert.equal(msgs[2].read, false, 'the genuinely new message stays unread');
  assert.equal(ctx.mergePrefetchedMessages('p', [{ id: 'b', firestoreId: 'b', sender: 'them', timestamp: 2000 }]), false);
});

test('fresh phone: prefetched history is not shown as a pile of unread messages', () => {
  const ctx = makeCtx();
  vm.runInContext('var conversations = {};' +
    between('function mergePrefetchedMessages(', 'let _prefetchRunning'), ctx);
  ctx.mergePrefetchedMessages('q', [
    { id: 'x', firestoreId: 'x', sender: 'them', timestamp: 1 },
    { id: 'y', firestoreId: 'y', sender: 'them', timestamp: 2 }
  ]);
  assert.equal(vm.runInContext('conversations.q.messages.filter(m => m.read === false).length', ctx), 0);
});

test('prefetch is light: a few chats, a few messages, skipped on data saver, started after matches load', () => {
  assert.match(app, /const PREFETCH_CHAT_LIMIT = 8;/);
  assert.match(app, /const PREFETCH_MESSAGES = 40;/);
  const fn = between('async function prefetchRecentChats(', 'window.prefetchRecentChats');
  assert.match(fn, /saveData/);
  assert.match(fn, /limitToLast\(PREFETCH_MESSAGES\)/);
  assert.match(app, /_prefetchChatsTimer = setTimeout\(\(\) => \{ prefetchRecentChats\(\); \}/);
  // The open chat and the prefetch share one message mapper.
  assert.match(app, /const remoteMsgs = \(msgs \|\| \[\]\)\.map\(m => mapRemoteChatMessage\(m, uid, profileId\)\);/);
});

test('saved chats show at once on restart instead of a loading shimmer', () => {
  const inbox = between('function renderChatsInbox(', 'New matches row');
  assert.match(inbox, /!window\._initialMatchesLoaded && !filterQuery && matchedUsers\.length === 0/);
});
