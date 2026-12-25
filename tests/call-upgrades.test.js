/* Calls: switch voice → video, sharper video, swap/drag pictures, mute/camera notes, speaker,
   faster start, and the right chat from a notification. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const html = read('index.html');
const pick = (name) => app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];

test('a notification for chat "uidA_uidB" opens the chat with the other person', () => {
  const open = pick('openChat');
  assert.match(open, /profileId\.includes\('_'\)/);
  assert.match(open, /parts\.find\(x => x !== me\)/);
  assert.match(read('firebase-config.js'), /const chatTarget = a\.callerId \|\| a\.fromUserId \|\| a\.matchId;/);
});

test('sharper video: the stream starts at a good bitrate instead of ~300 kbps', () => {
  const tune = new Function('localStorage', `${pick('tuneCallSdp')}; return tuneCallSdp;`.replace(/^/, `${pick('videoCallQuality')};`))({ getItem: () => '1080p' });
  const sdp = ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'a=rtpmap:111 opus/48000/2', 'a=fmtp:111 minptime=10;useinbandfec=1',
    'm=video 9 UDP/TLS/RTP/SAVPF 96 102', 'a=rtpmap:96 VP8/90000', 'a=rtpmap:102 H264/90000', 'a=fmtp:102 profile-level-id=42e01f', 'a=fmtp:96 x-foo=1'].join('\r\n');
  const out = tune(sdp);
  assert.match(out, /a=fmtp:102 profile-level-id=42e01f;x-google-start-bitrate=1200;x-google-max-bitrate=2000/);
  assert.match(out, /a=fmtp:96 x-foo=1;x-google-start-bitrate=1200/);
  assert.match(out, /a=fmtp:111 minptime=10;useinbandfec=1\r\n/, 'audio untouched');
  assert.match(pick('tuneVideoSender'), /degradationPreference = 'maintain-resolution'/);
});

test('voice call → video call without hanging up (renegotiation through the call document)', () => {
  assert.match(html, /id="callToVideoBtn" onclick="switchCallToVideo\(\)"/);
  const sw = pick('switchCallToVideo');
  assert.match(sw, /pc\.addTrack\(track, activeMediaStream\)/);
  assert.match(sw, /renegotiateCall\('video'\)/);
  assert.match(pick('renegotiateCall'), /ref\.update\(\{ reneg: \{ from: uid, seq, sdp: offer\.sdp/);
  const h = pick('handleCallDocUpdate');
  assert.match(h, /renegAnswer: \{ from: uid, seq: r\.seq, sdp: answer\.sdp \}/);
  assert.match(h, /type: 'rollback'/, 'both at once: the caller wins');
  assert.match(app, /They switched the voice call to video\./);
  assert.match(pick('toggleCamera'), /!activeMediaStream\.getVideoTracks\(\)\.length\) \{ switchCallToVideo\(\); return; \}/);
});

test('mute and camera off show on the other person’s screen', () => {
  assert.match(pick('toggleCallMute'), /publishMyCallState\(\);/);
  assert.match(pick('publishMyCallState'), /\[`peerState\.\$\{uid\}`\]: \{ muted: Boolean\(isAudioMuted\)/);
  assert.match(pick('showPeerState'), /muted their microphone/);
  assert.match(html, /class="call-peer-note" hidden/);
  assert.match(html, /class="call-peer-note video-peer-note" hidden/);
});

test('big/small pictures: tap to swap, drag to a corner; sound plays once', () => {
  assert.match(app, /if \(!moved\) \{ swapCallVideos\(\); return; \}/);
  assert.match(pick('bindCallVideos'), /const showBig = _pipSwapped \? local : remote;/);
  assert.match(pick('bindCallVideos'), /v\.muted = true;/);
  assert.match(read('css/call.css'), /\.video-pip \{ touch-action: none;/);
});

test('speaker really switches in the Android app; earpiece for voice, speaker for video', () => {
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(plugin, /public void setSpeaker\(PluginCall call\)/);
  assert.match(plugin, /TYPE_BUILTIN_SPEAKER/);
  assert.match(plugin, /setSpeakerphoneOn\(on\)/);
  assert.match(pick('resetCallExtras'), /setCallSpeaker\(type === 'video'\);/);
  assert.match(pick('updateSpeakerButton'), /'Speaker on' : 'Speaker'/);
  assert.match(html, /id="videoSpeakerBtn" onclick="toggleSpeaker\(\)"/);
});

test('faster connecting: microphone/camera start while the call is being set up', () => {
  assert.match(app, /const mediaPromise = startCallMedia\(type\);\n    mediaPromise\.catch\(\(\) => \{\}\); \/\/ handled where it's awaited\n    await refreshTurnCredentials\(\);/);
  assert.match(app, /await wireCallPeerConnection\(type, pc, callRef, mediaPromise\);/);
  assert.match(pick('openChat'), /prefetchTurnCredentials\(\)/);
  assert.match(pick('watchMicTrack'), /sender\.replaceTrack\(fresh\)/, 'a microphone that stops is restarted');
});

test('call screens: full screen during calls; ringing shows above everything with the caller’s photo', () => {
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(plugin, /public void setCallScreen\(PluginCall call\)/);
  assert.match(plugin, /c\.hide\(androidx\.core\.view\.WindowInsetsCompat\.Type\.systemBars\(\)\)/);
  assert.match(plugin, /setBackgroundColor\(android\.graphics\.Color\.BLACK\)/);
  assert.match(pick('callScreenMode'), /p\.setCallScreen\(\{ on: Boolean\(on\) \}\)/);
  assert.match(pick('endCall'), /callScreenMode\(false\);/);
  assert.match(pick('minimizeCall'), /callScreenMode\(false\);/);
  assert.match(pick('expandCall'), /callScreenMode\(true\);/);
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  assert.match(helper, /new NotificationChannel\(callsId, "Calls", NotificationManager\.IMPORTANCE_HIGH\)/);
  assert.match(helper, /id\.startsWith\(CALLS_PREFIX\)[\s\S]*deleteNotificationChannel\(id\)/, 'older calls channels are removed');
  assert.match(helper, /NotificationCompat\.CallStyle\.forIncomingCall\(/);
  assert.match(helper, /"callerPhoto"/);
  const act = read('android/app/src/main/java/com/hookmebysam/app/IncomingCallActivity.java');
  assert.match(act, /loadCallerPhoto\(data\.get\("callerPhoto"\), 0\)/);
  assert.match(act, /RenderEffect\.createBlurEffect/);
  const layout = read('android/app/src/main/res/layout/activity_incoming_call.xml');
  assert.match(layout, /android:id="@\+id\/call_bg"/);
  assert.match(layout, /android:layout_weight="2"[\s\S]*android:layout_weight="3"/, 'balanced spacing, not a big empty middle');
  const server = read('webhook-server/index.js');
  assert.match(server, /callerPhoto: await callerPhotoFor\(req\.user\.uid, callerDoc\.data\(\)\)/);
  assert.match(server, /c_fill,g_face,w_320,h_320,q_auto,f_jpg/);
});

test('ringing times out on both sides like other call apps', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'script.js'), 'utf8');
  assert.match(src, /const CALL_RING_TIMEOUT_MS = 45000;/);
  // Caller hangs up as unanswered when the ring time is up (showing "No answer" for a moment first).
  assert.match(src, /window\._callRingTimer = setTimeout\([\s\S]{0,500}endCallIfStillRinging\(callRef\)[\s\S]{0,200}showCallOutcomeThenEnd\(type, 'No answer', '', 'no_answer'\)/);
  assert.match(src, /function showCallOutcomeThenEnd\([\s\S]{0,500}endCall\(false, logStatus\)/);
  // Callee marks the call missed so it can't be answered after the timeout.
  assert.match(src, /pending._ringTimer = setTimeout\([\s\S]{0,500}status: 'missed'/);
  // Caller ends when the other side marks it missed.
  assert.match(src, /data\.status === 'missed' && activeCallIsRinging/);
});
