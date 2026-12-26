/* Chat like WhatsApp: the phone keyboard's Enter key starts a new line (only the send button
   sends), and a message deleted for everyone stays as "You deleted this message" /
   "This message was deleted", which each person can tap to clear from their own chat. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const fb = read('firebase-config.js');
const html = read('index.html');
const css = read('css/chat.css');
const pickFrom = (src, name) => {
  const m = src.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n}`));
  assert.ok(m, `${name} exists`);
  return m[0];
};
const pick = (name) => pickFrom(app, name);

function keyboard({ native = false, coarse = false, fine = true } = {}) {
  const calls = { sent: 0 };
  const window = {
    matchMedia: (q) => ({ matches: q === '(pointer: coarse)' ? coarse : q === '(any-pointer: fine)' ? fine : false }),
  };
  const fns = new Function('window', 'isNativeApp', 'sendMessage',
    `${pick('chatEnterSends')}\n${pick('handleChatKeydown')}\nreturn { chatEnterSends, handleChatKeydown };`)(
    window, () => native, () => { calls.sent++; });
  const press = (opts = {}) => {
    const e = { key: 'Enter', shiftKey: false, isComposing: false, prevented: false, ...opts };
    e.preventDefault = () => { e.prevented = true; };
    fns.handleChatKeydown(e);
    return e;
  };
  return { press, calls, fns };
}

test('in the app, the keyboard\'s Enter key adds a new line and never sends', () => {
  const k = keyboard({ native: true });
  const e = k.press();
  assert.equal(k.calls.sent, 0, 'Enter did not send');
  assert.equal(e.prevented, false, 'the new line goes into the message box');
});

test('on a phone browser (touch only), Enter adds a new line too', () => {
  const k = keyboard({ coarse: true, fine: false });
  const e = k.press();
  assert.equal(k.calls.sent, 0);
  assert.equal(e.prevented, false);
});

test('on a computer, Enter still sends and Shift+Enter adds a new line', () => {
  const k = keyboard({ coarse: false, fine: true });
  assert.equal(k.press().prevented, true);
  assert.equal(k.calls.sent, 1);
  const shift = k.press({ shiftKey: true });
  assert.equal(shift.prevented, false);
  assert.equal(k.calls.sent, 1);
  k.press({ isComposing: true });
  assert.equal(k.calls.sent, 1, 'picking a word from the keyboard\'s suggestions does not send');
  k.press({ key: 'a' });
  assert.equal(k.calls.sent, 1);
});

test('the message box shows a new-line key, sends only from the send button, and keeps line breaks', () => {
  assert.match(html, /<textarea class="chat-field" id="chatInput"[^>]*enterkeyhint="enter"/);
  assert.doesNotMatch(html, /id="chatInput"[^>]*enterkeyhint="send"/);
  assert.match(html, /id="chatSendBtn"[^>]*onclick="sendMessage\(\)"/);
  assert.match(css, /\.msg-text \{ flex: 1 1 auto; white-space: pre-wrap;/, 'several lines show as several lines');
  const send = app.slice(app.indexOf('function sendMessage() {'), app.indexOf('function sendMessage() {') + 400);
  assert.match(send, /const text = input\.value\.trim\(\);/, 'only spaces at the ends are trimmed, not the lines inside');
});

function deleteHarness({ myUid = 'me1', partner = 'p1' } = {}) {
  const updates = [];
  const deleted = [];
  const hidden = [];
  const previews = [];
  const hist = [];
  const env = {
    fbAuth: { currentUser: { uid: myUid } },
    appState: { currentChatId: partner },
    conversations: { [partner]: { messages: hist } },
    firebase: { firestore: { FieldValue: { arrayUnion: (x) => ({ arrayUnion: x }), serverTimestamp: () => 'now' } } },
    fbDb: {
      collection: () => ({ doc: () => ({ collection: () => ({ doc: (id) => ({ update: (u) => { updates.push({ id, u }); return Promise.resolve(); } }) }) }) }),
    },
    deleteRealtimeMessage: (matchId, id) => { deleted.push(id); return Promise.resolve(true); },
    refreshMatchPreview: () => {},
    _rememberHiddenMessage: (...ids) => hidden.push(...ids),
    _hidePreviewUpTo: (id, at) => previews.push(id),
    messageTimeMs: (m) => m.timestamp,
  };
  const body = `${pick('getMessageInfo')}\n${pick('markMessageDeleted')}\n${pick('deletedNoteText')}\n${pick('_deleteOneMessage')}\n` +
    'return { getMessageInfo, markMessageDeleted, deletedNoteText, _deleteOneMessage };';
  const fns = new Function(...Object.keys(env), body)(...Object.values(env));
  return { fns, hist, updates, deleted, hidden, previews, matchId: [myUid, partner].sort().join('_') };
}

test('delete for everyone keeps a note in its place, with nothing of what it said', () => {
  const h = deleteHarness();
  h.hist.push(
    { id: 'a', firestoreId: 'a', sender: 'them', text: 'hi', timestamp: 1 },
    { id: 'b', firestoreId: 'b', sender: 'me', text: 'secret words', imageUrl: 'https://x/p.jpg', replyTo: { id: 'a' }, reactions: { '👍': ['p1'] }, timestamp: 2 },
  );
  h.fns._deleteOneMessage(h.matchId, 'b', 'everyone');
  assert.equal(h.hist.length, 2, 'still in the chat');
  const m = h.hist[1];
  assert.equal(m.deleted, true);
  assert.equal(m.text, '');
  assert.equal(m.imageUrl, '');
  assert.equal(m.replyTo, null);
  assert.deepEqual(m.reactions, {});
  assert.deepEqual(h.deleted, ['b'], 'Firestore is told');
  assert.equal(h.fns.deletedNoteText(m), 'You deleted this message');
  assert.equal(h.fns.deletedNoteText({ sender: 'them', deleted: true }), 'This message was deleted');
});

test('tapping the note clears it from your own chat only ("delete for me")', () => {
  const h = deleteHarness();
  h.hist.push({ id: 'b', firestoreId: 'b', sender: 'them', deleted: true, text: '', timestamp: 2 });
  h.fns._deleteOneMessage(h.matchId, 'b', 'me');
  assert.equal(h.hist.length, 0);
  assert.ok(h.hidden.includes('b'), 'stays gone after a reload');
  assert.deepEqual(h.updates.map(x => x.id), ['b']);
  assert.deepEqual(h.updates[0].u, { hiddenFor: { arrayUnion: 'me1' } }, 'only your own id is added: their note stays');
  assert.deepEqual(h.deleted, [], 'nothing is deleted for them');
});

test('a note can\'t be "deleted for everyone" a second time', () => {
  const h = deleteHarness();
  h.hist.push({ id: 'b', firestoreId: 'b', sender: 'me', deleted: true, text: '', timestamp: 2 });
  h.fns._deleteOneMessage(h.matchId, 'b', 'everyone');
  assert.deepEqual(h.deleted, []);
  assert.match(pick('deleteMessagePrompt'), /const isMine = !msg\.deleted && /);
  assert.match(app, /const allMine = msgs\.every\(x => !x\.msg\.deleted && /);
});

test('the chat shows the note as a tappable line; long-press and reply lead to clearing it', () => {
  const render = pick('renderChatThread');
  assert.match(render, /if \(msg\.deleted\) \{[\s\S]*?class="msg-bubble msg-deleted[\s\S]*?onclick="event\.stopPropagation\(\);removeDeletedNote\('\$\{matchId\}','\$\{msgId\}'\)"[\s\S]*?return;\s*\}/);
  assert.match(render, /\$\{ic\('ban'\)\}\$\{escHtml\(note\)\}/);
  assert.match(pick('showReactionPicker'), /if \(msg && msg\.deleted\) \{ removeDeletedNote\(matchId, msgId\); return; \}/);
  assert.match(pick('startReplyToMessage'), /if \(msg\.deleted\) return;/);
  const remove = pick('removeDeletedNote');
  assert.match(remove, /chooseDeleteMode\(false\)/, 'asks first, and only offers "Delete for me"');
  assert.match(remove, /_deleteOneMessage\(matchId, msgId, 'me'\)/);
  assert.match(html, /id="i-ban"/);
  assert.match(css, /\.msg-deleted \.msg-deleted-text \{[^}]*font-style: italic/);
});

// What every incoming message goes through before it is stored or drawn.
const MSG_CHECKS = app.slice(app.indexOf('const SAFE_MESSAGE_ID ='), app.indexOf('window.cleanChatMessage ='));

test('deleted messages from the server come in as notes (never with their old words)', () => {
  const fns = new Function('isChatOnScreen', 'conversations',
    `${MSG_CHECKS}\n${pick('markMessageDeleted')}\n${pick('mapRemoteChatMessage')}\nreturn mapRemoteChatMessage;`)(() => false, {});
  const theirs = fns({ id: 'x', sender: 'p1', text: 'old words', imageUrl: 'https://x/p.jpg', deleted: true, timestamp: 5 }, 'me1', 'p1');
  assert.equal(theirs.deleted, true);
  assert.equal(theirs.sender, 'them');
  assert.equal(theirs.text, '');
  assert.equal(theirs.imageUrl, '');
  const mine = fns({ id: 'y', sender: 'me1', text: 'hello', timestamp: 6 }, 'me1', 'p1');
  assert.equal(mine.deleted, false);
  assert.equal(mine.text, 'hello');
  // The live chat and the background refresh keep deleted messages (they used to drop them).
  const listen = pickFrom(fb, 'listenToRealtimeMessages');
  assert.doesNotMatch(listen, /filter\(m => !m\.deleted\)/);
  assert.doesNotMatch(pick('prefetchRecentChats'), /!m\.deleted/);
  assert.match(pick('mergePrefetchedMessages'), /if \(rm\.deleted && lm && !lm\.deleted\) \{ markMessageDeleted\(lm\); added\+\+; \}/);
});

test('Firestore: marked deleted first (works with today\'s rules), then wiped; no hard delete', async () => {
  const writes = [];
  const fbDb = { collection: () => ({ doc: () => ({ collection: () => ({ doc: (id) => ({
    update: (u) => { writes.push(u); return Promise.resolve(); },
    delete: () => { throw new Error('should not hard-delete'); },
  }) }) }) }) };
  const firebase = { firestore: { FieldValue: { serverTimestamp: () => 'now' } } };
  const del = new Function('fbDb', 'firebase', `${pickFrom(fb, 'deleteRealtimeMessage')}\nreturn deleteRealtimeMessage;`)(fbDb, firebase);
  assert.equal(await del('a_b', 'm1'), true);
  assert.deepEqual(writes[0], { deleted: true });
  assert.deepEqual(writes[1], { deleted: true, deletedAt: 'now', text: '', imageUrl: '', audioUrl: '', videoUrl: '', replyTo: null, reactions: {} });

  // Rules not published yet: the wipe is refused but the note still shows for both.
  const writes2 = [];
  const fbDb2 = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({
    update: (u) => { writes2.push(u); return u.text === '' ? Promise.reject(new Error('permission-denied')) : Promise.resolve(); },
  }) }) }) }) };
  const del2 = new Function('fbDb', 'firebase', 'console', `${pickFrom(fb, 'deleteRealtimeMessage')}\nreturn deleteRealtimeMessage;`)(fbDb2, firebase, { warn() {} });
  assert.equal(await del2('a_b', 'm1'), true);
});

test('the rules let only the sender blank their own message, and only to nothing', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /resource\.data\.sender == request\.auth\.uid\s*&& request\.resource\.data\.deleted == true\s*&& request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\s*\.hasOnly\(\['deleted','deletedAt','text','imageUrl','audioUrl','videoUrl','replyTo','reactions'\]\)/);
  for (const f of ['text', 'imageUrl', 'audioUrl', 'videoUrl']) {
    assert.match(rules, new RegExp(`request\\.resource\\.data\\.get\\('${f}', ''\\) == ''`));
  }
  assert.match(rules, /request\.resource\.data\.get\('replyTo', null\) == null/);
  assert.match(rules, /request\.resource\.data\.get\('reactions', \{\}\)\.size\(\) == 0\)/);
});

test('the chat list says "You deleted this message" / "This message was deleted"', () => {
  const build = pick('_buildConvoItemHtml');
  assert.match(build, /if \(last\.deleted\) \{\s*previewIcon = 'ban'; lastMsgRaw = deletedNoteText\(last\);/);
  assert.match(build, /!last\.isCall && !last\.deleted\)/, 'no "You:" in front of it');
  const prev = new Function('localStorage', 'fbAuth', 'window',
    `${pick('isOldCallRecord')}\n${pick('matchLastMessagePreview')}\nreturn matchLastMessagePreview;`)({ getItem: () => null }, { currentUser: { uid: 'me1' } }, {});
  assert.equal(prev({ id: 'p1', lastMessage: 'This message was deleted', lastSender: 'me1', lastUpdated: 5 }).text, 'You deleted this message');
  assert.equal(prev({ id: 'p1', lastMessage: 'This message was deleted', lastSender: 'p1', lastUpdated: 5 }).text, 'This message was deleted');
  assert.match(pickFrom(fb, 'refreshMatchPreview'), /const text = m\.deleted \? 'This message was deleted' : m\.text/);
});
