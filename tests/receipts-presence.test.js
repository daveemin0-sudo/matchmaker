/* Ticks, last seen and privacy, like WhatsApp:
   clock (on this phone) · one tick (saved) · two grey (reached their phone) · two gold (read). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHarness } = require('./helpers/backend-harness');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const cfg = read('firebase-config.js');
const html = read('index.html');
const pick = (src, name) => src.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];

function ticks({ receipts = true, real = true } = {}) {
  return new Function(`
    const readReceiptsEnabled = () => ${receipts};
    const isRealUserLoggedIn = () => ${real};
    ${pick(app, 'messageReceiptState')}
    return messageReceiptState;`)();
}

test('ticks: clock until saved, then one, two grey when it reaches them, gold when read', () => {
  const st = ticks();
  assert.equal(st({ id: 'local_1', sender: 'me' }, []), 'pending', 'not yet on the server');
  assert.equal(st({ id: 'f1', firestoreId: 'f1', pending: true }, []), 'pending', 'offline: queued on this phone');
  assert.equal(st({ id: 'f1', firestoreId: 'f1' }, []), 'sent');
  assert.equal(st({ id: 'f1', firestoreId: 'f1', delivered: true }, []), 'delivered');
  assert.equal(st({ id: 'f1', firestoreId: 'f1', delivered: true, read: true }, []), 'read');
  assert.equal(st({ id: 'f1', _failed: true }, []), '', 'failed shows its own retry state');
  assert.equal(st({ id: 'f1', _uploading: true }, []), 'pending');
});

test('a reply proves it arrived, not that it was read; read receipts off hides read both ways', () => {
  const st = ticks();
  const mine = { id: 'f1', firestoreId: 'f1', timestamp: 100 };
  assert.equal(st(mine, [mine, { sender: 'them', timestamp: 200 }]), 'delivered');
  assert.equal(ticks({ receipts: false })({ ...mine, delivered: true, read: true }, []), 'delivered', 'yours off: you don’t see theirs');
  assert.equal(ticks({ real: false })({ id: 'local_1' }, []), 'sent', 'guest/demo chats never sync, so no endless clock');
});

test('messages from the server keep their real state (it used to mark every message read)', () => {
  const map = pick(app, 'mapRemoteChatMessage');
  assert.match(map, /read: isMe \? m\.read === true : \(m\.read === true \|\| isChatOnScreen\(profileId\) \|\|/, 'theirs are read only once you had the chat open');
  assert.match(map, /delivered: isMe \? Boolean\(m\.deliveredAt \|\| m\.read === true\) : true,/);
  assert.match(map, /pending: Boolean\(m\._pending\)/);
  assert.match(cfg, /_pending: Boolean\(doc\.metadata && doc\.metadata\.hasPendingWrites\)/);
  assert.match(app, /const receiptHtml = isSent \? messageReceiptHtml\(msg, hist\) : '';/);
  assert.match(app, /<use href="#i-check"\/><\/svg><\/span>`;/, 'a single tick exists');
});

test('read is only sent when the chat is on screen and read receipts are on', () => {
  const fn = pick(cfg, 'markMessagesReadInFirestore');
  assert.match(fn, /!readReceiptsEnabled\(\)[\s\S]*reportMessagesDelivered\(\[matchId\]\)[\s\S]*return;/);
  assert.match(fn, /document\.visibilityState === 'hidden'\) return;/);
  assert.match(fn, /read: true, readAt/);
  assert.match(app, /Back to an open chat: what arrived meanwhile is read now/);
});

test('the chat list reports delivered for chats whose newest message is from the other person', () => {
  const calls = [];
  const fn = new Function('reportMessagesDelivered', `var _deliveredReported = {};
    ${pick(app, 'reportDeliveredFromMatches')}
    return reportDeliveredFromMatches;`)((ids) => calls.push(ids));
  fn([
    { id: 'bob', lastSender: 'bob', lastUpdated: 1000 },
    { id: 'cat', lastSender: 'me', lastUpdated: 2000 },
    { id: 'dan', lastSender: 'dan', lastUpdated: { toMillis: () => 3000 } }
  ], 'me');
  assert.deepEqual(calls, [['bob_me', 'dan_me']]);
  fn([{ id: 'bob', lastSender: 'bob', lastUpdated: 1000 }], 'me');
  assert.equal(calls.length, 1, 'not reported twice');
  fn([{ id: 'bob', lastSender: 'bob', lastUpdated: 5000 }], 'me');
  assert.deepEqual(calls.at(-1), ['bob_me'], 'a newer message is reported');
});

test('last seen: minutes, hours, yesterday, days, then a date', () => {
  const fmt = new Function(`${pick(app, 'formatLastSeen')}; return formatLastSeen;`)();
  const now = Date.now();
  assert.equal(fmt(now - 30e3), 'Active just now');
  assert.equal(fmt(now - 5 * 60e3), 'Active 5m ago');
  assert.equal(fmt(now - 3 * 3600e3), 'Active 3h ago');
  assert.equal(fmt(now - 30 * 3600e3), 'Active yesterday');
  assert.equal(fmt(now - 4 * 86400e3), 'Active 4d ago');
  assert.match(fmt(now - 20 * 86400e3), /^Last seen \d{1,2} [A-Z][a-z]{2}( \d{4})?$/);
  assert.equal(fmt(0), ''); // unknown: show nothing, like WhatsApp
});

test('privacy: hide last seen and you see nobody’s; their hidden status shows nothing', () => {
  for (const [mine, theirs, expectHidden] of [['nobody', false, true], ['matches', true, true], ['matches', false, false]]) {
    const get = new Function(`
      const lastSeenHidden = () => ${mine === 'nobody'};
      const _presenceCache = { bob: ${theirs ? '{ hidden: true }' : '{ isOnline: true, lastSeen: Date.now() }'} };
      const matchedUsers = [], PROFILES_DATA = [];
      ${pick(app, 'formatLastSeen')}
      ${pick(app, 'getUserOnlineStatus')}
      return getUserOnlineStatus;`)();
    const st = get('bob');
    assert.equal(Boolean(st.hidden), expectHidden);
    if (expectHidden) assert.equal(st.label, '');
    else assert.equal(st.isOnline, true);
  }
  const up = pick(app, 'updateUserPresence');
  assert.match(up, /hidden: true, isOnline: false, lastSeen: del, updatedAt: del/, 'times are removed, not just flagged');
  assert.match(up, /if \(_presenceHiddenWritten\) return;/, 'not rewritten every heartbeat');
});

test('Settings: Last seen & online (My matches / Nobody) and Read receipts', () => {
  assert.match(html, /data-lastseen="matches"[^>]*onclick="setPrivacy\(\{ lastSeen: 'matches' \}\)"/);
  assert.match(html, /data-lastseen="nobody"[^>]*onclick="setPrivacy\(\{ lastSeen: 'nobody' \}\)"/);
  assert.match(html, /id="toggleReadReceipts"[^>]*onchange="setPrivacy\(\{ readReceipts: this\.checked \}\)"/);
  assert.match(pick(app, 'setPrivacy'), /collection\('users'\)\.doc\(fbAuth\.currentUser\.uid\)\.set\(\{ privacy: next \}, \{ merge: true \}\)/);
});

test('rules: online status readable only by you and your matches', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match \/presence\/\{userId\} \{\n      allow read: if signedIn\(\) && \(\n        owner\(userId\)\n        \|\| exists\(\/databases\/\$\(database\)\/documents\/matches\/\$\(request\.auth\.uid \+ '_' \+ userId\)\)/);
});

/* ---------- server ---------- */
const h = createHarness({ port: 3219 });
const { store, state } = h;
function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
function seed() {
  store.set('matches/ada_bob', { users: ['ada', 'bob'] });
  store.set('users/ada', { name: 'Ada' });
  store.set('users/bob', { name: 'Bob' });
  store.set('matches/ada_bob/messages/m1', { sender: 'ada', text: 'hi', read: false });
  store.set('matches/ada_bob/messages/m2', { sender: 'bob', text: 'yo', read: false });
}
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('server: the app reports delivered; only the other person’s messages, only your chats', async () => {
  seed();
  const r = await h.request('POST', '/messages/delivered', { matchIds: ['ada_bob', 'ada_zed', 'x_y'] }, asUser('bob'));
  assert.equal(r.status, 200);
  assert.equal(r.json.marked, 1);
  assert.equal(store.get('matches/ada_bob/messages/m1').deliveredAt, '__SERVER_TS__');
  assert.equal(store.get('matches/ada_bob/messages/m2').deliveredAt, undefined, 'your own messages are not "delivered" to you');
  assert.equal((await h.request('POST', '/messages/delivered', { matchIds: ['ada_bob'] })).status, 401);
  store.set('blocks/ada_bob', { at: 1 });
  store.set('matches/ada_bob/messages/m3', { sender: 'ada', text: 'again', read: false });
  await h.request('POST', '/messages/delivered', { matchIds: ['ada_bob'] }, asUser('bob'));
  assert.equal(store.get('matches/ada_bob/messages/m3').deliveredAt, undefined, 'blocked: nothing');
});

test('server: the Android app reports delivered with the notification token', async () => {
  seed();
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hi' }, asUser('ada'));
  // bob has no device here, so build the token the same way the push would carry it
  store.set('fcm_tokens/bob/tokens/t1', { token: 'nativeAndroidToken_' + 'a'.repeat(140), platform: 'android' });
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hi' }, asUser('ada'));
  const token = state.pushes.at(-1).data.actionToken;
  const r = await h.request('POST', '/push/delivered', { token });
  assert.equal(r.status, 200);
  assert.equal(store.get('matches/ada_bob/messages/m1').deliveredAt, '__SERVER_TS__');
  assert.equal((await h.request('POST', '/push/delivered', { token: 'bad' })).status, 401);
});

test('server: read receipts off — replying or "Mark as read" from a notification never sends read', async () => {
  seed();
  store.set('users/bob', { name: 'Bob', privacy: { readReceipts: false } });
  store.set('fcm_tokens/bob/tokens/t1', { token: 'nativeAndroidToken_' + 'a'.repeat(140), platform: 'android' });
  await h.request('POST', '/fcm/new-message', { toUserId: 'bob', matchId: 'ada_bob', messageText: 'hi' }, asUser('ada'));
  const token = state.pushes.at(-1).data.actionToken;
  assert.equal((await h.request('POST', '/push/read', { token })).json.marked, 0);
  await h.request('POST', '/push/reply', { token, text: 'hey' });
  assert.equal(store.get('matches/ada_bob/messages/m1').read, false, 'still unread for Ada');
  assert.equal(store.get('matches/ada_bob/messages/m1').deliveredAt, '__SERVER_TS__', 'but delivered');
});

test('messages arriving while you are in the chat list stay unread and are not reported read', () => {
  const app = read('script.js');
  const cfg = read('firebase-config.js');
  assert.match(app, /if \(onScreen && typeof markMessagesReadInFirestore === 'function'\) \{/);
  assert.match(app, /lastReadTimestamp: onScreen \? Date\.now\(\) : \(conversations\[profileId\]\?\.lastReadTimestamp \|\| 0\)/);
  assert.match(pick(cfg, 'markMessagesReadInFirestore'), /if \(partner && !isChatOnScreen\(partner\)\) return;/);
  const on = new Function('appState', 'document', `${pick(app, 'isChatOnScreen')}; return isChatOnScreen;`);
  const doc = (active, vis = 'visible') => ({ visibilityState: vis, getElementById: () => ({ classList: { contains: () => active } }) });
  assert.equal(on({ currentChatId: 'bob' }, doc(true))('bob'), true);
  assert.equal(on({ currentChatId: 'bob' }, doc(false))('bob'), false, 'back in the list');
  assert.equal(on({ currentChatId: 'bob' }, doc(true, 'hidden'))('bob'), false, 'app in the background');
  assert.equal(on({ currentChatId: 'bob' }, doc(true))('cat'), false);
});

test('no pop-up for a message in the chat you have open', () => {
  const cfg = read('firebase-config.js');
  assert.match(cfg, /!\(typeof isForOpenChat === 'function' && isForOpenChat\(data\)\) && !\(typeof isForMutedChat === 'function' && isForMutedChat\(data\)\)\) \{\n        showToast\(body \|\| title, 'info'\);/);
  assert.match(cfg, /!\(typeof isForOpenChat === 'function' && isForOpenChat\(data\)\) && !\(typeof isForMutedChat === 'function' && isForMutedChat\(data\)\)\) \{\n    \/\/ Not for the chat that's open/);
});
