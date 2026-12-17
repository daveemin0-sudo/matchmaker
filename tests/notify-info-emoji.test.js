/* Pop-up notifications, clearing on open, message info, full emoji keyboard, logo in toasts. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js');
const pick = (name) => app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];

test('Android: messages use a new high-importance channel so they pop up; the old one is removed', () => {
  const helper = read('android/app/src/main/java/com/hookmebysam/app/NotificationHelper.java');
  const sounds = read('android/app/src/main/java/com/hookmebysam/app/SoundSettings.java');
  assert.match(sounds, /isCall\(kind\) \? "hmbs_calls_v4" : "hmbs_messages_v4"/);
  assert.match(helper, /new NotificationChannel\(messagesId, "Messages", NotificationManager\.IMPORTANCE_HIGH\)/);
  assert.match(helper, /id\.startsWith\(MESSAGES_PREFIX\)[\s\S]*deleteNotificationChannel\(id\)/, 'older messages channels are removed');
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:value="hmbs_messages_v4"/);
});

test('opening a chat clears its notifications (Android app and browser)', () => {
  const plugin = read('android/app/src/main/java/com/hookmebysam/app/HookPushPlugin.java');
  assert.match(plugin, /public void cancelChatNotifications\(PluginCall call\)/);
  const fn = pick('clearChatNotifications');
  assert.match(fn, /p\.cancelChatNotifications\(\{ keys \}\)/);
  assert.match(fn, /reg\.getNotifications\(\)/);
  assert.match(pick('openChat'), /clearChatNotifications\(profileId\);/);
});

test('message info: Info in the long-press menu for your messages, and tapping the ticks', () => {
  assert.match(pick('showReactionPicker'), /if \(isSent && msg && !msg\.isCall\)[\s\S]*showMessageInfo\('\$\{msgId\}'\);">\$\{ic\('info'\)\}Info<\/button>/);
  assert.match(pick('messageReceiptHtml'), /onclick="event\.stopPropagation\(\);showMessageInfo\(/);
  const info = pick('showMessageInfo');
  assert.match(info, /'Read', readLine/);
  assert.match(info, /'Delivered', deliveredLine/);
  assert.match(info, /'Sent', sentLine/);
  assert.match(info, /Hidden: your read receipts are off/);
  assert.match(pick('mapRemoteChatMessage'), /deliveredAtMs: m\.deliveredAt\?\.toMillis/);
  assert.match(pick('mapRemoteChatMessage'), /readAtMs: m\.readAt\?\.toMillis/);
});

test('emoji keyboard: about 1,800 emoji in 9 groups, shown on most phones; recents and word search', () => {
  const ctx = { window: {} };
  vm.runInNewContext(read('vendor/emoji-data.js'), ctx);
  const data = ctx.window.HM_EMOJI;
  assert.equal(JSON.stringify(data.map(g => g.k)), JSON.stringify(['smileys', 'people', 'animals', 'food', 'travel', 'activities', 'objects', 'symbols', 'flags']));
  const total = data.reduce((n, g) => n + g.e.length, 0);
  assert.ok(total > 1700, `${total} emoji`);
  const all = data.flatMap(g => g.e.map(x => x[0]));
  assert.ok(all.includes('🥰') && all.includes('🇳🇬') && all.includes('🫶') === false, 'Emoji 13.1 and older only (🫶 is 14.0)');
  const search = new Function('window', 'EMOJI_KEYWORDS', `${pick('searchEmojiList')}; return searchEmojiList;`)({ HM_EMOJI: data }, {});
  const hearts = search('heart').map(x => x[0]);
  assert.ok(hearts.includes('❤️') && hearts.includes('😍'), 'word search finds hearts and heart-eyes');
  assert.ok(search('nigeria').some(x => x[0] === '🇳🇬'));
  assert.match(app, /var EMOJI_TABS = \[\['recent', '🕘', 'Recently used'\]/);
  assert.match(pick('insertEmoji'), /rememberEmoji\(emoji\);/);
  assert.match(pick('loadEmojiData'), /\/vendor\/emoji-data\.js/);
});

test('in-app toasts show the Hook Me logo; problems get a small badge', () => {
  assert.match(pick('showToast'), /<img class="toast-logo" src="\/icons\/icon-192\.png" alt="">/);
  const css = read('css/shell.css');
  assert.match(css, /\.toast-error \.toast-badge, \.toast-warning \.toast-badge \{ display: grid; \}/);
});
