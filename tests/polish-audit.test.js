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
  assert.match(fn('deleteMessagePrompt'), /_hidePreviewUpTo\(/);
  assert.match(fn('deleteMessagePrompt'), /refreshMatchPreview\(activeMatchId\)/);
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
