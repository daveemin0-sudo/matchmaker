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

test('the app uses the phone font by default, with Hook Me fonts as a choice', () => {
  assert.match(html, /setAttribute\('data-font', localStorage\.getItem\('hmbs_font'\) === 'app' \? 'app' : 'phone'\)/);
  const tokens = read('css/tokens.css');
  assert.match(tokens, /html\[data-font="phone"\] \{\n  --font-ui: -apple-system, BlinkMacSystemFont, sans-serif;/);
  assert.match(src, /data-font-opt="phone"/);
  assert.match(src, /function setAppFont\(v\)/);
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
  assert.equal(links[links.length - 1], 'css/theme-bold.css');
});

test('the Android app hands the phone\'s font file to the web app', () => {
  const java = read('android/app/src/main/java/com/hookmebysam/app/PhoneFont.java');
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(java, /\/data\/app_fonts\//);
  assert.match(java, /b\.sameAs\(ref\) \|\| b\.sameAs\(ref2\)/, 'only the font actually in use is picked');
  assert.match(plugin, /public void getPhoneFont\(PluginCall call\)/);
  assert.match(src, /new FontFace\('HMPhoneFont', bytes\(r\.regular\)/);
  assert.match(read('css/tokens.css'), /html\[data-font="phone"\]\.has-phone-font \{ --font-ui: "HMPhoneFont"/);
});
