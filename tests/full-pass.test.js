/* Release 204: faults found by reading the whole app and server end to end. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const between = (a, b, from = app) => { const i = from.indexOf(a); assert.ok(i >= 0, a); const j = from.indexOf(b, i); assert.ok(j > i, b); return from.slice(i, j); };
function pick(name) {
  const m = new RegExp(`(?:async )?function ${name}\\(`).exec(app);
  assert.ok(m, name);
  return app.slice(m.index, app.indexOf('\n}\n', m.index) + 2);
}

const h = createHarness({ port: 3341 });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
function member(uid, priv = {}, pub = {}) {
  store.set('users/' + uid, { displayName: uid, age: 25, gender: 'female', ...priv });
  store.set('public_profiles/' + uid, { active: true, displayName: uid, age: 25, ...pub });
  state.idTokens['tok-' + uid] = { uid, email: uid + '@example.com', email_verified: true };
  state.authUsers[uid] = { uid, email: uid + '@example.com', disabled: false, emailVerified: true };
  return { Authorization: 'Bearer tok-' + uid };
}
const soon = async (ok) => { for (let i = 0; i < 40 && !ok(); i++) await new Promise(r => setTimeout(r, 25)); return ok(); };

// ---------- Messages ----------
const checks = new Function(`${between('const SAFE_MESSAGE_ID =', 'window.cleanChatMessage =')}
  ${pick('cleanStoredConversations')}
  return { cleanChatMessage, isOldCallRecord, cleanStoredConversations, safeMessageId };`)();

test('a tampered message can never put code on the other person’s screen', () => {
  const evil = `x');alert(1);//`;
  const m = checks.cleanChatMessage({
    id: evil, firestoreId: evil, localId: '"><img src=x onerror=alert(1)>', text: { toString: 'no' },
    imageUrl: `https://res.cloudinary.com/a/b.jpg');alert(1);//`, videoUrl: 'javascript:alert(1)', audioUrl: 'data:text/html,<script>',
    viewOnceId: evil, reactions: { '<img src=x onerror=alert(1)>': ['u'], [`❤️')`]: ['u'], '❤️': ['u', { a: 1 }], '👍🏽': ['v'], '1️⃣': ['v'], abc: ['u'] },
    replyTo: { id: evil, text: 5, senderName: {}, imageUrl: 'javascript:1' }
  });
  assert.equal(m.id, null); assert.equal(m.firestoreId, null); assert.equal(m.localId, null);
  assert.equal(m.text, '');
  assert.doesNotMatch(m.imageUrl, /['"<>\\\s]/);
  assert.equal(m.videoUrl, ''); assert.equal(m.audioUrl, ''); assert.equal(m.viewOnceId, '');
  assert.deepEqual(m.reactions, { '❤️': ['u'], '👍🏽': ['v'], '1️⃣': ['v'] });
  assert.deepEqual(m.replyTo, { id: '', text: '', senderName: '', imageUrl: '' });
});

test('everything the app and server really send comes through untouched', () => {
  const ids = ['Zx09AbCdEfGhIjKlMnOp', 'like_a1_b2', 'linkup_9f', 'gist_x-1', 'local_img_17660000000000.1234', 'local_vn_1766000000000'];
  ids.forEach(id => assert.equal(checks.safeMessageId(id), id));
  const urls = ['https://res.cloudinary.com/hook/image/upload/v1/chat_media/a_b/x.jpg', 'https://firebasestorage.googleapis.com/v0/b/x/o/a%2Fb.jpg?alt=media&token=1-2',
    'data:image/jpeg;base64,/9j/4AA+Q==', 'blob:https://hookmebysam.com/1-2-3', 'https://hookmebysam.com/img/stickers/omo.webp', '/img/stickers/omo.webp'];
  urls.forEach(u => assert.equal(checks.cleanChatMessage({ imageUrl: u }).imageUrl, u));
  assert.equal(checks.cleanChatMessage({ audioUrl: 'data:audio/webm;codecs=opus;base64,AAAA' }).audioUrl, 'data:audio/webm;codecs=opus;base64,AAAA');
  const quote = { id: 'abc', text: 'It’s <3', senderName: 'Ada', imageUrl: '' };
  assert.deepEqual(checks.cleanChatMessage({ replyTo: quote }).replyTo, quote);
});

test('every way in is checked: from the server, saved on the phone, and the page’s own address', () => {
  assert.match(pick('mapRemoteChatMessage'), /cleanChatMessage\(out\);\s*if \(m\.id && !out\.id\) out\.hiddenForMe = true;/);
  assert.match(app, /conversations = cleanStoredConversations\(JSON\.parse\(savedConvos\)\)/);
  assert.match(pick('restoreOfflineDataFromIndexedDB'), /Object\.entries\(cleanStoredConversations\(cachedConvos\)\)/);
  const render = pick('renderChatThread');
  assert.match(render, /const msgId = safeMessageId\(/);
  assert.doesNotMatch(render, /\$\{reactionKeys\[0\]\}|>\$\{reactionKeys/, 'reactions are never written into the page as they came');
  assert.match(pick('openChat'), /profileId\.split\('\?'\)\[0\];\s*if \(!safeMessageId\(profileId\)\) return;/, 'and answering from a notification opens the right chat');
  const c = checks.cleanStoredConversations({ a: { messages: [null, { id: 'x', _uploading: true }] }, b: {} });
  assert.deepEqual(c.a.messages, [{ id: 'x', _uploadFailed: true }], 'an upload cut off by closing the app says it wasn’t sent');
});

test('a message that only mentions a call is a message, not a call', () => {
  ['Missed you!', 'can we do a video call?', 'Declined the job today', 'Voice call me later', 'Cancelled my plans', 'call (or text) me'].forEach(t => assert.equal(checks.isOldCallRecord(t), false, t));
  ['Voice call (4m 12s)', 'Video call (0s)', 'Missed voice call', 'Declined video call', "Voice call didn't connect"].forEach(t => assert.equal(checks.isOldCallRecord(t), true, t));
  assert.match(pick('renderChatThread'), /msg\.isCall \|\| isOldCallRecord\(rawText\)/);
});

test('messages that didn’t send stay, say so, and can really be sent again', () => {
  assert.match(pick('openChat'), /failedLately = Boolean\(lm\._uploadFailed \|\| lm\._failed\) && Date\.now\(\) - \(lm\.timestamp \|\| 0\) < 7 \* 24/);
  const send = pick('confirmMediaSend');
  assert.match(send, /if \(!sent\) \{[\s\S]{0,300}m\._uploadFailed = true;[\s\S]{0,300}return;\s*\}/);
  const retry = pick('retryFailedMessage');
  assert.match(retry, /if \(msg\.viewOnce\) \{[\s\S]{0,500}sendViewOnceItems\(\[item\], partnerId\)/, 'view once goes out as view once, never as an empty message');
  assert.match(retry, /msg\.text \|\| \(isVideo \? 'Video' : 'Photo'\)/, 'the caption is kept');
  assert.match(retry, /playable && await sendRealtimeMessage/);
});

test('a voice note that won’t play says so: never a made-up sound for a real person', () => {
  assert.match(pick('playFallbackSynthesizedVoice'), /^function playFallbackSynthesizedVoice\(msgId, originalDuration\) \{\s*if \(typeof isRealUserLoggedIn === 'function' && isRealUserLoggedIn\(\)\) \{ voiceNoteWontPlay\(msgId\); return; \}/);
  assert.match(pick('voiceNoteWontPlay'), /won’t play right now/);
});

test('photo viewer: delete, find and save do what they say', () => {
  assert.match(pick('deleteLightboxImage'), /await deleteMessagePrompt\(/);
  assert.match(pick('viewLightboxInChat'), /scrollToQuotedMessage\(msgId\)/);
  const save = pick('downloadLightboxImage');
  assert.match(save, /if \(await saveMediaAsFile\(src, isVideo\)\) showToast/);
  assert.doesNotMatch(app, /Photo saved to gallery/);
});

// ---------- Calls ----------
function callCtx() {
  const log = { set: 0, updates: [], pushed: 0, stopped: 0, toasts: [], logged: 0 };
  let release;
  const gate = new Promise(r => { release = r; });
  const stream = { getTracks: () => [{ stop: () => { log.stopped++; } }] };
  const callRef = { id: 'me_1', set: async () => { log.set++; }, update: async (u) => { log.updates.push(u); }, onSnapshot: () => () => {} };
  const ctx = {
    log, release, console: { warn() {} }, setTimeout, clearTimeout, Date, Promise, Boolean, Number, String,
    navigator: { mediaDevices: { getUserMedia: 1 } }, document: { getElementById: () => null, documentElement: { classList: { contains: () => false } } },
    window: { RTCPeerConnection: 1 }, RTCPeerConnection: function () { return { createOffer: async () => ({ sdp: 'x', type: 'offer' }), setLocalDescription: async () => {}, close() {} }; },
    fbAuth: { currentUser: { uid: 'me', getIdToken: async () => 't' } }, fetch: async () => { log.pushed++; return { json: async () => ({}) }; },
    fbDb: { collection: () => ({ doc: () => ({ get: async () => { await gate; return { exists: true }; }, collection: () => ({ doc: () => callRef }) }) }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 1 } } },
    currentCallPartner: () => ({ id: 'ada', name: 'Ada' }), isSampleProfileId: () => false, startCallMedia: async () => stream,
    refreshTurnCredentials: async () => {}, wireCallPeerConnection: async () => {}, tuneCallSdp: s => s, closeCallListeners() {}, endCallIfStillRinging: async () => true,
    showCallBackdrop() {}, callScreenMode() {}, resetCallTimerUi() {}, updateCallUi() {}, playRingtone() {}, stopRingtone() {}, resetCallExtras() {}, sendCallBye: () => false,
    showToast: (t) => log.toasts.push(t), logCallInChat: () => { log.logged++; }, resetVideoCallLayout() {}, mediaUrl: x => x,
    activePeerConnection: null, activeMediaStream: null, activeCallDocRef: null, activeCallPartnerId: null, activeCallId: null, activeCallMatchId: null, activeCallListener: null,
    activeCallIsRinging: false, activeCallType: 'audio', activeCallDirection: 'outgoing', activeCallSeconds: 0, activeCallTimerInterval: null, pendingRemoteCandidates: [], isCallMinimized: false,
    isAudioMuted: false, isVideoMuted: false, currentFacingMode: 'user', isSpeakerOn: false, _pipSwapped: false, _callHeldByPhone: false, clearInterval, peerConnectionConfig: {},
    CALL_RING_TIMEOUT_MS: 45000, CALL_CONNECT_TIMEOUT_MS: 45000, appState: { currentChatId: 'ada' }
  };
  vm.createContext(ctx);
  vm.runInContext(between('let _isInitiatingCall = false;', '\n// The ringing stops everywhere') + '\n' + pick('endCall') + '\nthis.start = startPeerCall; this.end = endCall;', ctx);
  return ctx;
}

test('hanging up before the call is placed: it never rings them, the microphone goes off, nothing is logged', async () => {
  const c = callCtx();
  const started = c.start('audio');
  await new Promise(r => setTimeout(r, 10));
  c.end();
  c.release();
  await started;
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual([c.log.set, c.log.pushed, c.log.logged], [0, 0, 0]);
  assert.equal(c.log.stopped, 1);
  assert.deepEqual(c.log.toasts, []);
  assert.equal(c.activeCallId, null);
});

test('a call that isn’t hung up is placed as before', async () => {
  const c = callCtx();
  c.release();
  await c.start('audio');
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual([c.log.set, c.log.pushed], [1, 1]);
  assert.equal(c.activeCallId, 'me_1');
  c.end();
  assert.equal(c.log.logged, 1);
  clearTimeout(c.window._callRingTimer);
});

test('old call records are cleared, so a new call still rings in an app that is open', async () => {
  const me = member('me'); member('zoe');
  store.set('matches/me_zoe', { users: ['me', 'zoe'] });
  const at = (ms) => ({ toMillis: () => ms });
  for (let i = 0; i < 25; i++) store.set(`matches/me_zoe/calls/me_${1700000000000 + i}`, { calleeId: 'zoe', callerId: 'me', status: 'ended', createdAt: at(1700000000000 + i) });
  store.set('matches/me_zoe/calls/me_1700000000000/candidates/c1', { candidate: 'x' });
  store.set(`matches/me_zoe/calls/me_${Date.now()}`, { calleeId: 'zoe', callerId: 'me', status: 'ringing', createdAt: at(Date.now()) });
  store.set('matches/me_zoe/calls/zoe_1700000000000', { calleeId: 'me', callerId: 'zoe', status: 'ended', createdAt: at(1700000000000) });
  const r = await h.request('POST', '/fcm/incoming-call', { toUserId: 'zoe', callType: 'audio', callId: 'x', matchId: 'me_zoe' }, me);
  assert.equal(r.status, 200, r.body);
  const left = () => [...store.keys()].filter(k => k.includes('/calls/'));
  assert.ok(await soon(() => left().length === 2), left().join('\n'));
  assert.ok(left().some(k => store.get(k).status === 'ringing'), 'the call in progress is untouched');
});

test('the calls index is written the way Firebase accepts', () => {
  // An index on one field is a field override; listed under "indexes" Firebase refuses it.
  const { indexes, fieldOverrides } = JSON.parse(read('firebase.indexes.json'));
  assert.ok(indexes.every(i => i.fields.length > 1));
  const calls = fieldOverrides.find(f => f.collectionGroup === 'calls' && f.fieldPath === 'calleeId');
  assert.ok(calls.indexes.some(i => i.queryScope === 'COLLECTION_GROUP' && i.order === 'ASCENDING'));
});

// ---------- Small things in the app ----------
test('the profile tip looks at your own interests, and Verify is offered when they are filled in', () => {
  const nudge = new Function('openEditProfileModal', 'openPhotoVerification', `${pick('profileNudge')}\nreturn profileNudge;`)(() => {}, () => {});
  const me = { photos: ['a', 'b', 'c'], bio: 'Hi', interests: ['Music', 'Food', 'Art'] };
  assert.equal(nudge(me).cta, 'Verify');
  assert.equal(nudge({ ...me, interests: ['Music'] }).cta, 'Add interests');
});

test('the database is asked less: one “still here” write, and matches re-read every couple of minutes', () => {
  const up = pick('updateUserPresence');
  assert.equal((up.match(/collection\('users'\)/g) || []).length, 1, 'only to remove what was shared, when hidden');
  assert.match(up, /now - _presenceSaved\.at < PRESENCE_REPEAT_MS\) return;/);
  assert.match(pick('initUserPresenceTracking'), /if \(window\.__presenceTracking\) \{ syncMatchesPresenceListeners\(\); return; \}/);
  assert.match(pick('refreshAppData'), /manual \|\| resume \|\| Date\.now\(\) - _matchesPulledAt >= MATCHES_RECHECK_MS/);
});

test('signing out leaves nothing personal for the next person on the phone', () => {
  assert.match(pick('purgeUserScopedData'), /\['hmbs_trusted_friend', 'hmbs_chat_drafts', 'hmbs_privacy', 'hmbs_notify'\]/);
  assert.match(pick('initUserPresenceTracking'), /if \(known\) updateUserPresence\(true\);/, 'someone who hides when they’re online isn’t shown on signing in');
});

test('photo verification switches the camera off when it isn’t needed after all', () => {
  assert.match(app, /if \(data\.status === 'approved'\) \{ dropCamera\(\);/);
  assert.match(app, /if \(data\.status === 'checking'\) \{ dropCamera\(\);/);
});

// ---------- Server ----------

test('a suspended member can’t write from an old notification, nor someone unverified to a verified-only person', async () => {
  const PHONE = 'p'.repeat(40);
  const me = member('me'); const zoe = member('zoe');
  store.set('matches/me_zoe', { users: ['me', 'zoe'] });
  await h.request('POST', '/fcm/register', { token: PHONE, platform: 'android' }, me);
  await h.request('POST', '/fcm/incoming-call', { toUserId: 'me', callType: 'audio', callId: 'c', matchId: 'me_zoe' }, zoe);
  const token = state.pushes.at(-1).data.actionToken;
  const reply = () => h.request('POST', '/push/reply', { token, text: 'hello' });
  const sent = () => [...store.keys()].filter(k => k.startsWith('matches/me_zoe/messages/')).length;
  assert.equal((await reply()).status, 200); assert.equal(sent(), 1);
  store.set('users/me', { ...store.get('users/me'), suspended: true });
  const r = await reply();
  assert.equal(r.status, 403); assert.equal(r.json.code, 'account_restricted'); assert.equal(sent(), 1);
  store.set('users/me', { ...store.get('users/me'), suspended: false });
  store.set('users/zoe', { ...store.get('users/zoe'), privacy: { onlyVerified: true } });
  assert.equal((await reply()).status, 403); assert.equal(sent(), 1);
  store.set('users/me', { ...store.get('users/me'), isVerified: true });
  assert.equal((await reply()).status, 200); assert.equal(sent(), 2);
});

test('a banned email that signs up again is still banned, until an admin lets them back', async () => {
  member('old', { accountStatus: 'banned', suspended: true });
  await h.request('POST', '/account/delete', {}, { Authorization: 'Bearer tok-old' });
  assert.ok([...store.keys()].some(k => k.startsWith('banned_identities/')));
  const again = member('new1');
  state.authUsers.new1.email = 'old@example.com';
  const r = await h.request('POST', '/profiles/sync', { age: 25, gender: 'female', name: 'New' }, again);
  assert.equal(r.status, 403, r.body); assert.equal(r.json.code, 'account_restricted');
  assert.equal(store.get('users/new1').accountStatus, 'banned');
  assert.equal(store.get('public_profiles/new1').active, false);
  const admin = member('boss', { role: 'admin' });
  state.authUsers.boss.customClaims = { admin: true };
  const lift = await h.request('POST', '/admin/enforce/lift', { userId: 'new1' }, admin);
  assert.equal(lift.status, 200, lift.body);
  assert.ok(![...store.keys()].some(k => k.startsWith('banned_identities/')), 'or the ban would come straight back');
  assert.equal((await h.request('POST', '/profiles/sync', { age: 25, gender: 'female', name: 'New' }, again)).status, 200);
});

test('deleting an account also removes chats with blocked people, when they were online, and their counters', async () => {
  const me = member('me'); member('zoe'); member('ada');
  store.set('blocks/me_zoe', { blockedBy: 'me', blockedUserId: 'zoe' });
  store.set('blocks/ada_me', { blockedBy: 'ada', blockedUserId: 'me' });
  store.set('matches/me_zoe/messages/1', { sender: 'me', text: 'hi' });
  store.set('matches/ada_me/messages/1', { sender: 'ada', text: 'hey' });
  store.set('matches/ada_zoe/messages/1', { sender: 'ada', text: 'not mine' });
  store.set('presence/me', { isOnline: true });
  store.set('swipe_daily/me_2026-12-26', { uid: 'me', count: 3 });
  const r = await h.request('POST', '/account/delete', {}, me);
  assert.equal(r.status, 200, r.body);
  // The match documents themselves were already gone, so list what is left by name.
  assert.deepEqual([...store.keys()].filter(k => /^(matches|presence|swipe_daily|blocks)\//.test(k)), ['matches/ada_zoe/messages/1']);
});

test('refreshing the public cards never publishes a photo that hasn’t been checked', async () => {
  const boss = member('boss', { role: 'admin' });
  state.authUsers.boss.customClaims = { admin: true };
  store.set('users/ada', { name: 'Ada', age: 24, image: 'https://example.com/unchecked.jpg' });
  store.set('public_profiles/bea', { image: 'https://ok/1.jpg' }); store.set('users/bea', { name: 'Bea', age: 24, image: 'https://example.com/new.jpg' });
  const r = await h.request('POST', '/admin/migrate-public-profiles', {}, boss);
  assert.equal(r.status, 200, r.body);
  assert.equal(store.get('public_profiles/ada').image, undefined);
  assert.equal(store.get('public_profiles/bea').image, 'https://ok/1.jpg', 'a checked one stays');
});

test('an automatic suspension raises an alert for the admin', () => {
  assert.match(read('webhook-server/index.js'), /auto_suspended:\s+\{ severity: 'high',\s+threshold: 1/);
});

test('the delete-account page warns that a Google Play plan keeps charging, before and at the button', () => {
  const page = read('delete-account.html');
  assert.equal((page.match(/https:\/\/play\.google\.com\/store\/account\/subscriptions/g) || []).length, 2);
  assert.ok(page.indexOf('Cancel the plan first') < page.indexOf('In the app (quickest)'));
  const box = page.slice(page.indexOf('id="confirmBox"'), page.indexOf('id="deleteBtn"'));
  assert.match(box, /keeps charging after this/);
});

test('Android: a page closed by the phone reopens the app, and the camera thread ends only after the camera', () => {
  const main = read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java');
  assert.match(main, /onRenderProcessGone\([\s\S]{0,200}startAgain\(\);\s*return true;/);
  const cam = read('android/app/src/main/java/com/hookmebysam/app/CallSelfPreview.java');
  assert.match(cam, /if \(released && device == null && !opening\) bg\.postDelayed\(thread::quitSafely, 500\);/);
  assert.doesNotMatch(cam, /bg\.post\(thread::quitSafely\)/);
});
