/* Chat, calls and photos fixes: call duration in hours, call record placed where the call
   started, delete rules like WhatsApp, voice-note slide to cancel, photo taps. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const pick = (name) => app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];
const fns = new Function(`${pick('formatCallDuration')}\n${pick('formatCallClock')}\n${pick('parseCallDuration')}\n${pick('callStartedAt')}\nreturn { formatCallDuration, formatCallClock, parseCallDuration, callStartedAt };`)();

test('call durations read in hours past an hour, like "1h 18m", not "78m"', () => {
  assert.equal(fns.formatCallDuration(45), '45s');
  assert.equal(fns.formatCallDuration(252), '4m 12s');
  assert.equal(fns.formatCallDuration(4700), '1h 18m');
  assert.equal(fns.formatCallDuration(7200), '2h');
  assert.equal(fns.formatCallClock(65), '1:05');
  assert.equal(fns.formatCallClock(4685), '1:18:05');
  assert.equal(fns.parseCallDuration('78m 12s'), 4692, 'old records are re-read and shown in hours');
  assert.equal(fns.parseCallDuration('0:05'), 5);
});

test('a call record sits where the call started, before messages sent during it', () => {
  const start = Date.now() - 3600 * 1000;
  assert.equal(fns.callStartedAt(`abcUid_${start}`), start);
  assert.equal(fns.callStartedAt('no-number'), 0);
  const log = pick('logCallInChat');
  assert.match(log, /const startedAt = callStartedAt\(callId\) \|\| Date\.now\(\);/);
  assert.match(log, /timestamp: startedAt\n/);
  assert.match(log, /firebase\.firestore\.Timestamp\.fromMillis\(startedAt\)/);
  assert.match(log, /msgs\.splice\(at, 0, callMsg\)/);
});

test('delete: your messages "for me" or "for everyone"; theirs only "for me"', () => {
  const del = pick('deleteMessagePrompt') + pick('_deleteOneMessage'); // one message or several picked together
  assert.match(del, /const isMine = msg\.sender === 'me'/);
  assert.match(del, /chooseDeleteMode\(isMine\)/);
  assert.match(del, /if \(mode === 'everyone' && isMine\)/);
  assert.match(del, /hiddenFor: firebase\.firestore\.FieldValue\.arrayUnion\(myUid\)/);
  assert.match(pick('chooseDeleteMode'), /\$\{canDeleteForEveryone \? '<button type="button" class="btn btn-danger btn-lg btn-block" data-mode="everyone">Delete for everyone<\/button>' : ''\}/);
  assert.match(app, /!m\.hiddenForMe && !isMessageHiddenForMe\(m\)/, 'hidden messages stay hidden after reload');
  const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['hiddenFor'\]\)[\s\S]*?union\(\[request\.auth\.uid\]\.toSet\(\)\)/);
  assert.match(rules, /allow delete: if signedIn\(\)\s*&& resource\.data\.sender == request\.auth\.uid;/);
});

test('voice note: slide left cancels in hold mode (followed on the window) and tap mode (drag the bar)', () => {
  assert.match(app, /window\.addEventListener\('touchmove', _voiceTrack/);
  assert.match(pick('_voiceTrack'), /if \(dx < -VOICE_CANCEL_DX\) \{ _voiceCancelBySlide\(\); return; \}/);
  assert.match(pick('handleMicPointerCancel'), /if \(_voiceWindowListening\) return;/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="voiceRecordBar"[^>]*onpointerdown="handleVoiceBarPointerDown\(event\)"/);
});

test('photos: one tap moves one photo on the card; the profile gallery fills the width and swipes', () => {
  assert.match(app, /if \(now - lastFlipAt < 450\) return;/);
  assert.match(app, /class="detail-carousel" id="detailCarousel"/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  assert.match(css, /\.detail-hero-photo-wrap \{ width: 100%; aspect-ratio: auto; height: min\(62dvh, 125vw\)/);
  assert.match(css, /scroll-snap-type: x mandatory/);
});

test('composer: after sending a text the mic comes back in place of the send button', () => {
  assert.match(pick('sendMessage'), /input\.value = '';\s*input\.style\.height = 'auto';\s*onChatInputChange\(\);/);
});

test('toasts: glass pill with a coloured icon per kind; tap or swipe up dismisses; errors are announced', () => {
  const fn = pick('showToast');
  assert.match(fn, /class="toast-icon"/);
  assert.match(fn, /kind === 'error' \? 'alert' : 'status'/);
  assert.match(app, /const TOAST_ICONS = \{/);
  assert.match(app, /function hideToast\(\)/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'shell.css'), 'utf8');
  assert.match(css, /\.toast-notification\.visible \{ opacity: 1; pointer-events: auto;/);
  assert.match(css, /\.toast-error\s+\{ --toast-accent: #ef4444; \}/);
});

test('quiet app: no pop-up for things you can already see on screen (WhatsApp-style)', () => {
  for (const noisy of ["'Message sent!'", "'Voice note sent'", "'Deleted for you'", "'Message edited'", "'Like sent'",
    "'Chat deleted'", "'Notifications muted'", "'Feed refreshed.'", "Reacted ${emoji}", "'Microphone muted'", "'Filters reset.'"]) {
    assert.ok(!app.includes('showToast(' + noisy) && !new RegExp('showToast\\([^\\n]*' + noisy.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(app), noisy + ' should not pop up');
  }
  assert.match(app, /showToast\('Call declined', 'info'\)/);
});

test('inspection pass: phone sign-in only when SMS is on, code step can change number / resend, tabs keep spacing', () => {
  assert.match(app, /data\.dependencies && data\.dependencies\.sms/);
  assert.match(app, /function resetPhoneLogin\(\)/);
  assert.match(app, /function resendLoginCode\(\)/);
  assert.match(pick('switchLoginMethod'), /phoneSection\.style\.display = '';/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /class="seg auth-methods needs-sms"/);
  const auth = fs.readFileSync(path.join(__dirname, '..', 'css', 'auth.css'), 'utf8');
  assert.match(auth, /html:not\(\.sms-ready\) \.needs-sms \{ display: none !important; \}/);
});

test('inspection pass: one profile score, chip interests, no invented profile text, full-screen incoming call', () => {
  assert.match(app, /function profileStrength\(u = \{\}\)/);
  assert.ok(!app.includes("Consistent communication & genuine energy"));
  assert.match(app, /function renderEditInterestChips\(\)/);
  assert.match(pick('showIncomingCallPrompt'), /class="incoming-call-btn is-accept"/);
  assert.ok(!app.includes('turning off Verified Only'));
});

test('media: forward from the viewer keeps the message id; Share opens the share sheet (not copy); any-emoji reactions', () => {
  assert.match(pick('forwardLightboxImage'), /const msgId = _lightboxCurrentMsgId;\s*closeImageLightbox\(\);\s*forwardMessagePrompt\(msgId\);/);
  assert.match(app, /async function shareMediaOutside\(src/);
  assert.ok(!/Media link copied to clipboard/.test(app));
  assert.match(app, /function openEmojiSheet\(onPick\)/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /openEmojiSheet\(quickReactLightbox\)/);
  const java = fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java'), 'utf8');
  assert.match(java, /public void share\(PluginCall call\)/);
  assert.match(java, /Intent\.createChooser\(send, "Share"\)/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  assert.match(css, /\.msg-bubble\.msg-image-bubble \{ padding: 3px !important; \}/);
});

test('phone numbers: shown once as +234 801 234 5678, and the real reason is shown when no code can be sent', () => {
  const vm = require('vm');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(pick('ngLocalDigits') + pick('formatNgPhone'), ctx);
  assert.equal(ctx.formatNgPhone('+2349115879534'), '+234 911 587 9534');
  assert.equal(ctx.formatNgPhone('09169769709'), '+234 916 976 9709');
  assert.equal(ctx.ngLocalDigits('2348012345678'), '8012345678');
  assert.match(pick('sendPhoneOtp'), /window\._otpSendError/);
});

test('videos: sent through the backend (Cloudinary) when there is no Firebase bucket, with a clear size limit', () => {
  const cfg = fs.readFileSync(path.join(__dirname, '..', 'firebase-config.js'), 'utf8');
  assert.match(cfg, /h\.dependencies\.mediaHost === 'cloudinary'/);
  assert.match(cfg, /function canUploadMedia\(\)/);
  assert.match(app, /Videos up to 10 MB can be sent/);
  assert.ok(!/Blaze plan/.test(app), 'no billing jargon in messages');
});

test('calls: screen wakes for a ringing call, call servers are cached and fetched while ringing, no grey video placeholder', () => {
  const java = fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java'), 'utf8');
  assert.match(java, /ACQUIRE_CAUSES_WAKEUP/);
  assert.match(java, /post\(ctx, "call:" \+ callId, CALL_NOTIFICATION_ID, n\);\s*wakeScreen\(ctx\);/);
  assert.match(app, /const TURN_CACHE_MS = 12 \* 3600 \* 1000;/);
  assert.match(pick('refreshTurnCredentials'), /setTimeout\(r, 4000\)/);
  assert.match(pick('showIncomingCallPrompt'), /refreshTurnCredentials\(\); \/\/ load call servers while it rings/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /<video poster="data:image\/gif;base64,[^"]+" id="remoteVideoStream"/);
  assert.match(html, /<video poster="data:image\/gif;base64,[^"]+" id="myVideoStream"/);
});

test('videos: real thumbnail (no grey placeholder), our own play button, direct signed upload with progress', () => {
  const vm = require('vm');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext("const BLANK_POSTER = 'x';" + pick('videoPosterFor') + pick('videoFrameSrc'), ctx);
  assert.equal(ctx.videoPosterFor('https://res.cloudinary.com/demo/video/upload/v17/hookme/chat_media/a_b/u/clip.mp4'),
    'https://res.cloudinary.com/demo/video/upload/so_0,w_480,c_limit,q_auto/v17/hookme/chat_media/a_b/u/clip.jpg');
  assert.equal(ctx.videoPosterFor('blob:https://hookmebysam.com/123'), 'x');
  assert.equal(ctx.videoFrameSrc('blob:abc'), 'blob:abc#t=0.1');
  assert.match(app, /class="msg-video-play"/);
  const cfg = fs.readFileSync(path.join(__dirname, '..', 'firebase-config.js'), 'utf8');
  assert.match(cfg, /async function uploadDirectToCloudinary\(file, storagePath, kind\)/);
  assert.match(cfg, /xhr\.upload\.onprogress/);
});

test('phone sign-in stays hidden until SMS_SIGNIN=on is set, even with a Termii key', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'webhook-server', 'index.js'), 'utf8');
  assert.match(server, /SMS_SIGNIN_ON = String\(process\.env\.SMS_SIGNIN \|\| ''\)\.trim\(\)\.toLowerCase\(\) === 'on'/);
  assert.match(server, /sms: Boolean\(TERMII_API_KEY\) && SMS_SIGNIN_ON/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /class="seg auth-methods needs-sms"/, 'login Phone tab');
  assert.match(html, /class="seg needs-sms" role="group" aria-label="Reset method"/, 'reset by SMS');
  assert.match(html, /class="row needs-sms" onclick="openPhoneVerificationModal\(\)"/, 'Settings phone row');
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'auth.css'), 'utf8');
  assert.match(css, /html:not\(\.sms-ready\) \.needs-sms \{ display: none !important; \}/);
});
