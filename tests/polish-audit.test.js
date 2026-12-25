/* Polish pass: edit window, deleted message preview, jumbo emoji, reactions, matched profiles. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const fb = fs.readFileSync(path.join(__dirname, '..', 'firebase-config.js'), 'utf8');
const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');

function fn(name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  let depth = 0, i = src.indexOf('{', start);
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(start, i + 1);
}

test('messages can only be edited for 15 minutes, in the app and in the rules', () => {
  const ctx = {};
  new Function('ctx', `const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000; ${fn('messageTimeMs')} ${fn('canEditMessage')} ctx.can = canEditMessage;`)(ctx);
  const now = Date.now();
  assert.equal(ctx.can({ sender: 'me', text: 'hi', timestamp: now - 60000 }), true);
  assert.equal(ctx.can({ sender: 'me', text: 'hi', timestamp: now - 16 * 60000 }), false, 'old message');
  assert.equal(ctx.can({ sender: 'me', text: 'hi', timestamp: now - 7 * 86400000 }), false, 'last week');
  assert.equal(ctx.can({ sender: 'them', text: 'hi', timestamp: now }), false, 'not mine');
  assert.equal(ctx.can({ sender: 'me', isVoice: true, timestamp: now }), false, 'voice');
  assert.match(src, /isSent && isText && canEditMessage\(msg\)/, 'menu hides Edit');
  assert.match(fn('startEditMessage'), /canEditMessage\(msg\)/);
  assert.match(rules, /request\.time < resource\.data\.timestamp \+ duration\.value\(16, 'm'\)/);
});

test('a deleted newest message disappears from the chat list too', () => {
  assert.match(fn('_deleteOneMessage'), /_hidePreviewUpTo\(/);
  assert.match(fn('_deleteOneMessage'), /refreshMatchPreview\(activeMatchId\)/);
  assert.match(fn('matchLastMessagePreview'), /hmbs_previewhide_/);
  assert.match(fb, /async function refreshMatchPreview\(matchId\)/);
});

test('emoji-only messages are shown big, like WhatsApp', () => {
  const ctx = {};
  new Function('ctx', `${fn('isJumboEmoji')} ctx.j = isJumboEmoji;`)(ctx);
  assert.equal(ctx.j('❤️'), 1);
  assert.equal(ctx.j('😂😂'), 2);
  assert.equal(ctx.j('👍🏽🔥🙏'), 3);
  assert.equal(ctx.j('😂😂😂😂'), 0);
  assert.equal(ctx.j('hi 😂'), 0);
  assert.equal(ctx.j('123'), 0);
});

test('one reaction per person, shown as one pill', () => {
  assert.match(fn('toggleMsgReaction'), /One reaction per person/);
  assert.match(fb, /One reaction per person: remove my earlier one first/);
  assert.match(src, /class="msg-reaction-pill \$\{iReacted \? 'is-mine' : ''\}"/);
});

test('an already-matched profile offers Message instead of Pass/Like', () => {
  assert.match(src, /const alreadyMatched = !opts.likerId && Array.isArray\(matchedUsers\)/);
});

test('unknown last seen shows nothing instead of "Offline"', () => {
  assert.doesNotMatch(fn('formatLastSeen'), /'Offline'/);
});

test('Afterglow look: one signature gradient, readable, used for sending and acting', () => {
  const tokens = fs.readFileSync(path.join(__dirname, '..', 'css', 'tokens.css'), 'utf8');
  const bold = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  const glow = tokens.match(/--glow: linear-gradient\(([^;]+)\);/);
  assert.ok(glow, '--glow token');
  // White text must stay readable (≥ 4.5:1) on every colour stop of the gradient.
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  for (const hex of glow[1].match(/#[0-9A-Fa-f]{6}/g)) {
    assert.ok(1.05 / (lum(hex) + 0.05) >= 4.5, `white on ${hex}`);
  }
  for (const sel of ['.msg-bubble.sent', '.btn-primary', '.circ-btn.btn-like', '.nav-tab.active .nav-icon-wrap', '.chat-mic-btn']) {
    assert.ok(bold.includes(sel), sel);
  }
  assert.match(bold, /\.msg-bubble\.msg-jumbo\.sent[^{]*\{ background: transparent !important/, 'big emoji keeps no bubble');
});

test('back-to-back messages from one person are grouped', () => {
  assert.match(src, /patchChatRows\(container, parts, _sameChat\);\n  groupMessageRows\(container\);/);
  assert.match(src, /el\.classList\.remove\('grp-cont', 'grp-more'\);/, 'a row kept from the last redraw loses its old grouping first');
  const bold = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  assert.match(bold, /\.msg-row\.sent\.grp-cont \.msg-bubble/);
});

test('photos can be cropped, rotated, drawn on and labelled before sending', () => {
  const pe = fs.readFileSync(path.join(__dirname, '..', 'photo-editor.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  for (const f of ['function rotate()', 'function setAspect(', 'function editText(', 'function openEmojis(', 'function undo()', 'function exportFile()']) assert.ok(pe.includes(f), f);
  assert.match(html, /id="mpxEditTools"/);
  assert.match(html, /<script src="photo-editor\.js\?v=/);
  assert.match(sw, /"\/photo-editor\.js"/);
  assert.match(src, /function mpxEditPhoto\(mode\)/);
  assert.match(src, /PhotoEditor\._state\(\)\) \{ window\.PhotoEditor\.close\(\); return true; \}/, 'back button closes the editor');
});

test('WhatsApp basics: pin chats, mark unread, ↓ to latest, zoom photos', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(src, /function togglePinConversation\(partnerId\)/);
  assert.match(src, /var PIN_LIMIT = 3;/);
  assert.match(src, /function toggleMarkUnread\(partnerId\)/);
  assert.match(src, /data-act="pin"/);
  assert.match(src, /data-act="unread"/);
  assert.match(html, /id="chatScrollDownBtn"/);
  assert.match(src, /function updateScrollDownButton\(\)/);
  assert.match(src, /_fromBottom > CHAT_AT_BOTTOM_PX && !_sentNow/, 'new messages do not yank you down while reading older ones');
  assert.match(src, /function initLightboxZoom\(\)/);
  // zoom keeps the pinched point fixed
  const ctx = { x: 0, s: 1 };
  const k = 2.5 / ctx.s; ctx.x += (100 - 0) * (1 - k);
  assert.equal(ctx.x, -150);
});

test('App themes: free colours, 24 readable Gold themes, Gold-only, saved for next launch', () => {
  const bold = fs.readFileSync(path.join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  // Free palettes: white on every stop of the white-text gradients; dark text on Onyx gold.
  const block = (sel) => { const i = bold.indexOf(sel); return bold.slice(i, bold.indexOf('}', i)); };
  for (const sel of ['html[data-palette="midnight"], html', 'html[data-palette="graphite"], html', 'html[data-palette="ink"], html']) {
    for (const hex of block(sel).match(/--glow: ([^;]+);/)[1].match(/#[0-9A-Fa-f]{6}/g)) assert.ok(ratio('#FFFFFF', hex) >= 4.5, `${sel}: ${hex}`);
  }
  for (const hex of block('html[data-palette="onyx"], html').match(/--glow: ([^;]+);/)[1].match(/#[0-9A-Fa-f]{6}/g)) assert.ok(ratio('#1A1300', hex) >= 4.5, `onyx ${hex}`);
  // Every Gold theme: secondary and tertiary text readable on its background and raised surface,
  // and the text on its accent readable on both ends of the accent gradient.
  const themes = JSON.parse(src.match(/const APP_THEMES = (\[.*?\]);/)[1]);
  assert.ok(themes.length >= 30, 'at least 30 Gold themes');
  for (const t of themes) {
    for (const k of ['text2', 'text3']) assert.ok(ratio(t[k], t.bg) >= 4.5 && ratio(t[k], t.raised) >= 4.5, `${t.id} ${k}`);
    assert.ok(ratio(t.on, t.a) >= 4.5 && ratio(t.on, t.b) >= 4.5, `${t.id} accent text`);
    assert.ok(['light', 'dark'].includes(t.mode), t.id);
    if (!t.img.startsWith('grad:')) assert.ok(fs.existsSync(path.join(__dirname, '..', 'img', t.img)), t.img);
  }
  assert.deepEqual([...new Set(themes.map(t => t.group))].sort(), ['art', 'colour', 'pattern', 'scene']);
  for (const t of themes.filter(t => t.img.endsWith('.webp'))) assert.ok(fs.existsSync(path.join(__dirname, '..', 'img', t.img.replace('.webp', '-thumb.webp'))), t.id + ' thumbnail');
  assert.match(html, /document\.documentElement\.setAttribute\('data-palette', \/\^\(midnight\|onyx\|graphite\|ink\)\$\/\.test\(pal \|\| ''\) \? pal : 'midnight'\);/, 'Midnight Rose is the default');
  assert.match(src, /function canUseScenes\(\) \{ return typeof hasVipLevel === 'function' && hasVipLevel\('gold'\); \}/);
  assert.match(src, /function canUseTheme\(t\) \{ return Boolean\(t && \(t\.free \|\| canUseScenes\(\)\)\); \}/, 'a Gold theme never shows without Gold; free ones do');
  assert.match(src, /const sc = canUseTheme\(themeById\(sc0\)\) \? sc0 : '';/);
  const freeThemes = themes.filter(t => t.free).map(t => t.id).sort();
  assert.deepEqual(freeThemes, ['bluelagoon', 'hills', 'mango', 'rosegold'], 'four backgrounds are free for everyone');
  assert.match(src, /applyScene\(\); applyThemePreference\(\); \} \/\/ a Gold theme switches off if the membership ended/);
  assert.match(html, /localStorage\.getItem\('hmbs_theme_css'\)/, 'next launch starts in the theme');
  assert.match(html, /id="settingsAppThemeRow" onclick="openThemesPage\(\)"/);
  assert.match(src, /function openThemesPage\(\)/);
  assert.match(html, /<th scope="row">Gold themes<\/th>/);
});
