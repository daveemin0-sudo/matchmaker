/* Stickers, the contact page / photo viewer, the phone font and the full-height chat wallpaper. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = read('script.js'), fb = read('firebase-config.js'), html = read('index.html');
const stickers = read('stickers.js'), profile = read('profile-view.js');

function loadStickers() {
  const store = {};
  const ctx = { localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { addEventListener() {}, getElementById: () => null }, location: { origin: 'https://hookmebysam.com', href: 'https://hookmebysam.com/' }, URL,
    setTimeout: () => 0, clearTimeout: () => {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(stickers, ctx);
  return ctx;
}

test('every sticker in the Naija vibes set ships with the app', () => {
  const { HMStickers } = loadStickers();
  assert.ok(HMStickers.PACK.length >= 12);
  for (const p of HMStickers.PACK) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', p.url)), p.url);
    assert.ok(fs.statSync(path.join(__dirname, '..', p.url)).size < 60000, p.url + ' stays small');
    assert.ok(p.label);
  }
});

test('only safe sticker links are accepted', () => {
  const { HMStickers } = loadStickers();
  assert.equal(HMStickers.safeUrl('/img/stickers/omo.webp'), true);
  assert.equal(HMStickers.safeUrl('https://res.cloudinary.com/x/image/upload/v1/a.webp'), true);
  assert.equal(HMStickers.safeUrl('data:image/webp;base64,AAAA'), true);
  for (const bad of ['javascript:alert(1)', 'http://evil.test/a.png', 'https://x.test/a" onerror="x', '/img/stickers/../../x', 'data:text/html;base64,AA', '']) {
    assert.equal(HMStickers.safeUrl(bad), false, bad);
  }
});

test('saved stickers are kept newest first and can be removed', () => {
  const { HMStickers } = loadStickers();
  HMStickers.save('/img/stickers/omo.webp', true);
  HMStickers.save('/img/stickers/abeg.webp', true);
  HMStickers.save('/img/stickers/omo.webp', true);
  assert.deepEqual([...HMStickers.list()], ['/img/stickers/omo.webp', '/img/stickers/abeg.webp']);
  HMStickers.remove('/img/stickers/omo.webp');
  assert.deepEqual([...HMStickers.list()], ['/img/stickers/abeg.webp']);
  assert.equal(HMStickers.save('javascript:x', true), false);
});

test('a sticker travels as a photo message flagged sticker: true and is drawn without a bubble', () => {
  assert.match(fb, /extra = null\) \{/);
  assert.match(fb, /if \(extra && extra\.sticker === true\) msgData\.sticker = true;/);
  assert.match(fb, /\(extra && extra\.sticker\) \? 'Sticker'/);
  assert.match(src, /sticker: m\.sticker === true,/);
  assert.match(src, /\} else if \(msg\.sticker && msg\.imageUrl\) \{[\s\S]{0,400}class="msg-sticker/);
  assert.match(src, /previewIcon = 'sticker'; lastMsgRaw = 'Sticker';/);
  assert.match(stickers, /sendRealtimeMessage\(matchId, 'Sticker', false, '', wire, null, '', false, localId, '', \{ sticker: true \}\)/);
  // Saved stickers sync on the owner's private user document (owner-only in the rules).
  assert.match(stickers, /set\(\{ savedStickers: list \}, \{ merge: true \}\)/);
});

test('the emoji tray has Emoji and Stickers tabs', () => {
  assert.match(html, /data-tray-tab="emoji"/);
  assert.match(html, /data-tray-tab="stickers"/);
  assert.match(html, /id="stickerPane"/);
  assert.match(html, /<script src="stickers\.js\?v=[\d.]+"><\/script>/);
  assert.match(html, /<symbol id="i-sticker"/);
});

test('the new modules reach appState and Firebase by name (they are not on window)', () => {
  for (const [name, code] of [['stickers.js', stickers], ['profile-view.js', profile]]) {
    assert.doesNotMatch(code, /window\.(appState|fbDb|fbAuth|conversations|matchedUsers)\b/, name);
  }
});

test('chat header: the photo opens the photo, the name opens the contact page', () => {
  assert.match(html, /class="chat-partner-photo-btn" onclick="openChatPartnerPhoto\(\)"/);
  assert.match(html, /class="chat-partner" onclick="viewCurrentMatchProfile\(\)"/);
  assert.match(src, /if \(typeof openContactInfo === 'function'\) return openContactInfo\(appState\.currentChatId\);/);
  assert.match(profile, /window\.openContactInfo = openContactInfo;/);
  assert.match(profile, /window\.openPhotoViewer = openPhotoViewer;/);
  assert.match(profile, /class="ci-avatar"/);
});

test('the app always follows the phone font; the switch is gone and text size is Small / Medium / Large', () => {
  assert.match(html, /setAttribute\('data-font', 'phone'\)/);
  const tokens = read('css/tokens.css');
  assert.match(tokens, /html\[data-font="phone"\] \{\n  --font-ui: -apple-system, BlinkMacSystemFont, sans-serif;/);
  assert.doesNotMatch(src, /data-font-opt=/, 'no Phone font / Hook Me font choice');
  assert.doesNotMatch(src, /removeAttribute\('data-font'\)/, 'nothing switches the phone font off');
  const inline = html.slice(0, html.indexOf('<link rel="icon"'));
  assert.doesNotMatch(inline.replace(/var\(--font-ui,[^)]*\)/g, ''), /font-family:\s*system-ui/, 'no element is pinned to the plain system font');
  assert.match(html, /id="settingsTextSizeRow" onclick="openTextSizeSheet\(\)"/);
  assert.match(html, /setAttribute\('data-text-size'/);
  for (const [v, px] of [['small', '14.5px'], ['medium', '16px'], ['large', '18px']]) {
    assert.ok(tokens.includes(`html[data-text-size="${v}"] { font-size: ${px} !important; }`), v);
  }
  assert.match(src, /function openTextSizeSheet\(\)/);
});

test('the chat wallpaper fills the screen behind the typing bar', () => {
  const chat = read('css/chat.css');
  assert.match(chat, /#chatScreen \.chat-messages-area, #chatScreen \.chat-input-bar \{ background: transparent; \}/);
  assert.match(read('css/theme-bold.css'), /html\[data-scene\] #chatScreen \{/);
  assert.match(src, /function applyChatCustomBackground\(chatId\) \{[\s\S]{0,200}getElementById\('chatScreen'\)/);
});

test('new files are cached by the service worker and theme-bold.css still loads last', () => {
  const sw = read('sw.js');
  for (const f of ['/stickers.js', '/profile-view.js', '/css/social.css']) assert.ok(sw.includes(`"${f}"`), f);
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map((m) => m[1]);
  assert.equal(links[links.length - 2], 'css/theme-bold.css');
});

test('the Android app hands the phone\'s font file to the web app', () => {
  const java = read('android/app/src/main/java/com/hookmebysam/app/PhoneFont.java');
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(java, /\/data\/app_fonts\//);
  assert.match(java, /b\.sameAs\(ref\) \|\| b\.sameAs\(ref2\)/, 'only the font actually in use is picked');
  assert.match(plugin, /public void getPhoneFont\(PluginCall call\)/);
  assert.match(src, /new FontFace\('HMPhoneFont', _b64ToBuffer\(b64\), \{ weight \}\)/);
  assert.match(src, /r = await p\.getPhoneFont\(\{ traced: true \}\)/, 'falls back to the traced font if the file is refused');
  const tracer = read('android/app/src/main/java/com/hookmebysam/app/FontTracer.java');
  assert.match(tracer, /p\.getTextPath\(s, 0, 1, 0, 0, path\)/);
  assert.match(java, /static JSObject find\(boolean traced\)/);
  assert.match(read('css/tokens.css'), /html\[data-font="phone"\]\.has-phone-font \{ --font-ui: "HMPhoneFont"/);
});

test('photos have no rings or frames: just the picture', () => {
  const css = read('css/theme-bold.css');
  const tail = css.slice(css.indexOf('Photos without rings or frames'));
  assert.ok(tail.length > 100, 'the no-rings block is at the end of theme-bold.css');
  assert.match(tail, /\.acct-avatar-wrap \{ padding: 0 !important; background: none !important; box-shadow: none !important; \}/);
  assert.match(tail, /\.chat-partner-avatar, \.chat-match-milestone \.avatar-xl, \.convo-official-avatar \{ box-shadow: none !important; \}/);
  assert.match(tail, /\.msg-bubble\.msg-image-bubble \{ padding: 0 !important; border: 0 !important;/);
  assert.match(tail, /\.tile-avatar\.is-unseen::after/, 'an unopened new match shows a dot instead of a ring');
});

test('the saved phone font is put in before anything is drawn', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /localStorage\.getItem\('hmbs_phone_font_v2'\)/);
  assert.match(head, /font-display:block/);
  assert.match(head, /classList\.add\('has-phone-font'\)/);
  assert.match(src, /var _phoneFontKey = window\.__phoneFontKeyEarly \|\| '';/);
  assert.match(src, /> 1500000\)/, 'big font files are swapped for the small traced copy so they can be kept');
});

test('Android keeps the logo up until the first screen is drawn (max 5 s, never for calls)', () => {
  const main = read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java');
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(main, /SplashScreen\.installSplashScreen\(this\)\.setKeepOnScreenCondition/);
  assert.match(main, /!webReady && !callActive && pendingConnecting == null/);
  assert.match(main, /SPLASH_MAX_MS = 5_000L/);
  assert.match(plugin, /public void appReady\(PluginCall call\)/);
  assert.match(src, /p\.appReady\(\)/);
});

test('a sticker someone sends can be saved from its long-press menu too', () => {
  assert.match(src, /HMStickers\.toggleFromMessage\('\$\{escHtml\(msg\.imageUrl\)\}'\)/);
  assert.match(src, /'Remove from your stickers' : 'Save sticker'/);
  const { HMStickers } = loadStickers();
  HMStickers.toggleFromMessage('https://hookmebysam.com/img/stickers/omo.webp');
  assert.deepEqual([...HMStickers.list()], ['/img/stickers/omo.webp'], 'our own stickers are kept under their short name');
  assert.equal(HMStickers.isSavedUrl('https://hookmebysam.com/img/stickers/omo.webp'), true);
  HMStickers.toggleFromMessage('https://hookmebysam.com/img/stickers/omo.webp');
  assert.deepEqual([...HMStickers.list()], []);
});

test('sign in uses the poster design with the silk letters', () => {
  assert.match(html, /class="screen auth-screen login-poster" id="loginScreen"/);
  assert.match(html, /<span class="lp-chip">Made in Lagos<\/span>/);
  assert.doesNotMatch(html, /LAGOS · ABUJA|EST\. 2026/);
  for (const n of ['ember', 'sunset', 'aurora']) assert.ok(fs.existsSync(path.join(__dirname, '..', `img/auth/silk-${n}.webp`)), n);
  // Everything the old page did is still there.
  for (const id of ['loginEmail', 'loginPassword', 'loginBtn', 'loginTabPhone', 'loginPhoneBtn', 'googleLoginBtn', 'loginRememberMe', 'inviteWelcome', 'loginRateLimitBanner']) assert.ok(html.includes(`id="${id}"`), id);
});

test('the website lets people pinch to zoom; double-tap zoom stays off', () => {
  // Blocking pinch zoom stops people who need larger text from reading the site.
  assert.doesNotMatch(html, /<meta name="viewport" content="[^"]*(maximum-scale=1|user-scalable=no)/);
  assert.match(read('css/base.css'), /html \{ touch-action: manipulation;/);
  assert.match(read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java'), /ws\.setSupportZoom\(false\);/);
});

test('opened as an app the page doesn’t zoom; in a browser it does; photos zoom either way', () => {
  const code = html.match(/<script>\s*(\/\/ Opened as an app[\s\S]*?)<\/script>/)[1];
  const opened = ({ native = false, mode = 'browser', ios } = {}) => {
    const tag = { content: 'width=device-width', getAttribute() { return this.content; }, setAttribute(_, v) { this.content = v; } }, cls = new Set(), heard = [];
    new Function('window', 'navigator', 'document', code)({ Capacitor: native ? { isNativePlatform: () => true } : undefined, matchMedia: q => ({ matches: q === `(display-mode: ${mode})` }) }, { standalone: ios },
      { documentElement: { classList: cls }, querySelector: () => tag, addEventListener: (t) => heard.push(t) });
    return [cls.has('is-app'), /user-scalable=no/.test(tag.content), heard.includes('gesturestart')];
  };
  assert.deepEqual(opened(), [false, false, false], 'an ordinary browser');
  for (const as of [{ native: true }, { mode: 'standalone' }, { mode: 'fullscreen' }, { ios: true }]) assert.deepEqual(opened(as), [true, true, true], JSON.stringify(as));
  assert.match(read('css/base.css'), /html \{ touch-action: manipulation;[^\n]*\nhtml\.is-app, html\.is-app body \{ touch-action: pan-x pan-y; \}/);
  for (const f of fs.readdirSync(path.join(__dirname, '../css'))) for (const l of read('css/' + f).split('\n')) if (/touch-action:[^;]*pinch-zoom/.test(l)) assert.match(l, /html\.is-app/, f);
  assert.match(read('profile-view.js'), /track\.addEventListener\('touchmove'[\s\S]{0,200}apart\(e\.touches\) \/ pinch\.d/); assert.match(src, /pinch\.s \* dist\(e\.touches\) \/ pinch\.d/);
});

test('Back closes the top-most open dialog, and every built dialog registers for it', () => {
  assert.match(src, /function closeAnyOpenModal\(\) \{\n  \/\/ Back closes the top-most open dialog first/);
  assert.match(src, /if \(!shown \|\| typeof top\.close !== 'function'\) \{ _dialogStack\.pop\(\); continue; \}/, 'a dialog hidden without telling us is skipped');
  for (const fn of ['openInviteSheet', 'openEmojiSheet', 'likeWithNote', 'openPhotoVerification']) {
    const body = src.slice(src.search(new RegExp(`\\n(?:async )?function ${fn}\\(`)));
    const end = body.indexOf('\n}\n');
    assert.match(body.slice(0, end), /dialogOpened\(ov, /, fn);
  }
});

test('opening a dialog focuses the dialog (no ring round its Close button)', () => {
  assert.match(src, /panel\.setAttribute\('data-dialog-focus', ''\);/);
  assert.match(read('css/base.css'), /\[data-dialog-focus\]:focus, \[data-dialog-focus\]:focus-visible \{ outline: none !important;/);
});

test('review fixes: matches cards line up, no repeated links, honest counts', () => {
  assert.match(src, /match-card-common is-empty" aria-hidden="true">&nbsp;<\/span>/);
  assert.match(html, /id="matchesHeading">Your matches </);
  const foot = html.slice(html.indexOf('<nav class="acct-foot-links"'), html.indexOf('</nav>', html.indexOf('<nav class="acct-foot-links"')));
  assert.doesNotMatch(foot, /showLegalModal\('terms'\)|showLegalModal\('privacy'\)/, 'Terms and Privacy are rows above, not repeated');
  assert.doesNotMatch(read('css/account.css'), /profile-strip-thumb\.main \{ outline/);
});

test('Android Back is handled by the app: close, go back a screen, and only leave from Discover', () => {
  const main = read('android/app/src/main/java/com/hookmebysam/app/MainActivity.java');
  assert.match(main, /getOnBackPressedDispatcher\(\)\.addCallback\(this, new androidx\.activity\.OnBackPressedCallback\(true\)/);
  assert.match(main, /var r=window\.hmbsHandleBack\(\);return r===true\?'true'/);
  assert.match(main, /PushLog\.add\(MainActivity\.this, "back: " \+ v\);/, 'each Back press is logged for support');
  assert.match(main, /if \(!"true"\.equals\(v\)\) moveTaskToBack\(true\);/, 'leaves by going to the background, not closing');
  assert.match(src, /function hmbsHandleBack\(\) \{\n  try \{\n    return navBack\(\);/);
  assert.match(src, /function navBack\(\) \{\n  if \(closeAnyOpenModal\(\)\) return true;/, 'Back closes what is on top first');
  assert.match(src, /_navStack\.pop\(\);\n    const prev = _navStack\[_navStack\.length - 1\];/, 'a chat goes back to the list or tab it was opened from');
});

test('search: Message only for matches, everyone else opens as a profile to like or pass', () => {
  assert.match(src, /\$\{matched\s*\? `<button[^`]*openSearchResult\(\$\{a\(u\.id\)\}\)"><svg class="i" aria-hidden="true"><use href="#i-message-circle"\/><\/svg>Message<\/button>`/);
  assert.match(src, /if \(!top \|\| top\.id !== detailId\) \{\s*likeOrPassDirectly\(appState\.activeDetailProfile/, 'Like in the sheet likes the person shown, not the top Discover card');
  assert.match(read('firebase-config.js'), /if \(matchSnap && !matchSnap\.exists\) \{[\s\S]{0,160}only message people you’ve matched with/);
});

test('time and ticks over photos, videos, stickers and big emoji are white on a dark pill in every theme', () => {
  const css = read('css/theme-bold.css');
  assert.match(css, /html body \.msg-bubble:is\(\.sent, \.received\) \.msg-img-overlay-meta \.msg-time-badge \*,/);
  assert.match(css, /html body \.msg-sticker:is\(\.sent, \.received\) \.msg-time-badge \* \{ color: #FFFFFF !important; opacity: 1 !important; \}/);
  assert.match(read('css/chat.css'), /\.msg-bubble\.sent \.msg-receipt-ticks\.read \{ opacity: 1; color: var\(--read-tick, #A8E6FF\) !important; \}/);
  assert.match(src, /'--read-tick': hexLight\(t\.on\) \? '#A8E6FF' : '#062A5E',/, 'dark blue read ticks on light bubbles, light ticks on dark ones');
});

test('Back closes the Hook Me by Sam official chat (and any other page on top) instead of the app', () => {
  assert.match(src, /dialogOpened\(ov, \{ close: closeOfficialChannel \}\);/, 'official chat is registered for Back');
  assert.match(src, /function closeOfficialChannel\(\) \{\n  const ov = document\.getElementById\('officialScreen'\);\n  if \(!ov\) return;\n  dialogClosed\(ov\);/);
  assert.match(src, /if \(closeTopVisibleOverlay\(\)\) return true;\n\n  return false;\n\}/, 'safety net before Back can leave the app');
  assert.match(src, /function closeTopVisibleOverlay\(\) \{[\s\S]{0,400}\.official-screen[\s\S]{0,200}#incomingCallPrompt/);
});

test('one navigation stack: every Back goes through navBack, screens return to where they were opened from', () => {
  assert.match(src, /function handleBackBtn\(\) \{\n  navBack\(\);\n\}/, 'on-screen back arrow');
  assert.match(src, /let handled = false;\n    try \{ handled = navBack\(\); \}/, "browser's Back");
  assert.match(src, /if \(!fromHistory\) navRecord\(screenId, appState\.currentChatId\);/);
  assert.match(src, /const NAV_TABS = \['discovery', 'gist', 'matches', 'chatsList', 'profile'\];/);
  assert.doesNotMatch(src, /history\.pushState\(stateObj/, 'screens no longer pile up browser history');
  assert.doesNotMatch(src, /#official'/, 'the official chat has no history of its own');
  assert.match(read('css/theme-bold.css'), /@media \(prefers-reduced-motion: reduce\) \{ \.screen\.active\.nav-in-fwd/);
});

test('Discover: one profile tip at a time, a first-time how-to, what they do on the card, and next steps when no one is left', () => {
  assert.match(html, /<div class="profile-nudge" id="profileNudge" hidden>/);
  assert.match(src, /if \(photos < 3\) return \{ text:/, 'photos first, then bio, interests, verification');
  assert.match(src, /localStorage\.setItem\('hmbs_nudge_until', String\(Date\.now\(\) \+ 3 \* 24 \* 60 \* 60 \* 1000\)\)/, 'a closed tip stays hidden 3 days');
  assert.match(src, /localStorage\.getItem\('hmbs_coach_discover_v1'\)/, 'the how-to shows once');
  assert.match(src, /dialogOpened\(el, \{ close, focus: '\.coach-ok' \}\)/, 'Back closes the how-to');
  assert.match(src, /\$\{cardMetaLine\(p\)\}/);
  assert.match(src, /function renderDiscoverEmptyNext\(\) \{/);
  assert.match(src, /settings\.maxDistance = Math\.min\(parseInt\(settings\.maxDistance \|\| DISCOVERY_DEFAULTS\.maxDistance, 10\) \+ 50, 200\);/);
});

test('no function is defined twice (the later one silently replaces the earlier: Boost was fake because of this)', () => {
  const seen = new Map(), dups = [];
  for (const f of ['firebase-config.js', 'script.js', 'photo-editor.js', 'stickers.js', 'profile-view.js']) {
    read(f).split('\n').forEach((l, i) => {
      const m = l.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/);
      if (!m) return;
      if (seen.has(m[1])) dups.push(`${m[1]}: ${seen.get(m[1])} and ${f}:${i + 1}`);
      else seen.set(m[1], `${f}:${i + 1}`);
    });
  }
  assert.deepEqual(dups, []);
  assert.match(src, /const res = await fetch\(`\$\{BACKEND_URL\}\/boost`/, 'Boost asks the server');
});

test('weak network: a message is saved on the phone at once and sent when there is network; the other person is always notified', () => {
  const fbc = read('firebase-config.js');
  assert.match(fbc, /let matchSnap = await matchRef\.get\(\{ source: 'cache' \}\)/, 'match check from the phone first');
  assert.match(fbc, /const batch = fbDb\.batch\(\);\n    batch\.set\(msgRef, msgData\);/, 'message and chat line saved together');
  assert.doesNotMatch(fbc, /await fbDb\.collection\('matches'\)\.doc\(matchId\)\.collection\('messages'\)\.add\(msgData\)/, 'never waits for the server before saving');
  assert.match(fbc, /batch\.commit\(\)\.then\(\(\) => \{\n      \/\/ On the server now[\s\S]{0,120}queueMessagePush\(/, 'notified after the server has it, for every kind of message');
  assert.match(fbc, /localStorage\.setItem\(PUSH_OUTBOX_KEY/, 'pending notifications survive a restart');
  assert.match(fbc, /window\.addEventListener\('online', \(\) => \{ _pushTries = 0; flushMessagePushes\(\); \}\);/);
  assert.doesNotMatch(src, /fcm\/new-message/, 'no screen sends its own notification any more');
  assert.match(src, /window\.addEventListener\('hmbs-send-failed'/, 'a refused message shows as failed (tap to retry)');
});

test('a long chat draws only its latest 60 messages; older ones load on scroll, search and quote-jump see everything', () => {
  assert.match(src, /const CHAT_PAGE = 60;/);
  assert.match(src, /const _start = Math\.max\(0, hist\.length - \(_chatWindow\[partnerId\] \|\| CHAT_PAGE\)\);/);
  assert.match(src, /if \(idx < _start\) return;/);
  assert.match(src, /function openChatSearch\(\) \{\n  showWholeChat\(\);/);
  assert.match(src, /if \(!document\.querySelector\(`\.msg-row\[data-msg-id="\$\{msgId\}"\]`\)\) showWholeChat\(\);/);
});

test('profile photos labelled as AI-made or AI-edited are refused before upload; ordinary photos pass', () => {
  const vm = require('node:vm');
  const code = src.slice(src.indexOf('const AI_PHOTO_MARKERS = ['), src.indexOf('async function rejectIfAiPhoto('));
  const ctx = { Uint8Array, String }; vm.createContext(ctx); vm.runInContext(code + ';this.aiPhotoLabel = aiPhotoLabel;', ctx);
  const bytes = (s) => Uint8Array.from(Buffer.from('\xFF\xD8\xFF\xE1' + s + '\x00'.repeat(500), 'latin1'));
  assert.equal(ctx.aiPhotoLabel(bytes('<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType>')), 'trainedAlgorithmicMedia');
  assert.equal(ctx.aiPhotoLabel(bytes('parameters a woman in Lagos, Negative prompt: blurry, Steps: 30, Sampler: DPM++')), 'Negative prompt:');
  assert.equal(ctx.aiPhotoLabel(bytes('Exif MM Make Samsung Model SM-A155F Software A155FXXU1AXA1')), '', 'a phone photo passes');
  for (const f of ['handleSignupPhotoUpload', 'handleProfilePhotoUpload', 'handleEditProfilePhotoUpload']) {
    assert.match(src, new RegExp(`async function ${f}\\(event\\) \\{[\\s\\S]{0,300}if \\(await rejectIfAiPhoto\\(file, event\\.target\\)\\) return;`), f);
  }
});

test('verified only: a Discover filter (app and server) and "Only verified people can message me" enforced by the rules', () => {
  assert.match(html, /id="filterVerifiedOnly"/);
  assert.match(html, /id="toggleOnlyVerified" onchange="setPrivacy\(\{ onlyVerified: this\.checked \}\)"/);
  assert.match(src, /if \(curSettings\.verifiedOnly && !\(p\.isVerified \|\| p\.verified\)\) return hide\('verified'\);/);
  assert.match(read('firebase-config.js'), /if \(prefs\.verifiedOnly\) params\.set\('verifiedOnly', '1'\);/);
  assert.match(read('webhook-server/index.js'), /if \(verifiedOnly && d\.verified !== true\) return(?: false| skip\(doc\.id, 'verified'\))?;/);
  const rules = read('firestore.rules');
  assert.match(rules, /&& notBlocked\(matchId\)\n          && verifiedGateOk\(matchId\)/);
  assert.match(rules, /get\(theirPath\)\.data\.get\('privacy', \{\}\)\.get\('onlyVerified', false\) != true/);
  assert.match(src, /code === 'permission-denied' && !\(me\.isVerified \|\| me\.verified\)/, 'the sender is told why and offered verification');
});
