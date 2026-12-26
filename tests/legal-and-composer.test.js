/* Keyboard stays open after sending, no stray text selection, real legal documents. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), app = read('script.js'), css = read('css/theme-bold.css');

test('tapping Send keeps the keyboard open (focus never leaves the message box)', () => {
  assert.match(html, /id="chatSendBtn" onpointerdown="keepComposerFocus\(event\)" onmousedown="keepComposerFocus\(event\)" onclick="sendMessage\(\)"/);
  const fn = app.slice(app.indexOf('function keepComposerFocus('), app.indexOf('window.keepComposerFocus'));
  assert.match(fn, /document\.activeElement === input && e && e\.cancelable\) e\.preventDefault\(\)/);
  const send = app.slice(app.indexOf('function sendMessage() {'), app.indexOf('function sendMessage() {') + 6000);
  assert.match(send, /const hadFocus = document\.activeElement === input;/);
  assert.match(send, /if \(hadFocus && document\.activeElement !== input\)/);
});

test('tapping a date, time or call doesn\'t pop up the phone\'s Copy / Select all bar', () => {
  assert.match(css, /html, body \{ -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;/);
  assert.match(css, /input, textarea, select, \[contenteditable="true"\], \.prose, \.prose \*/);
  assert.doesNotMatch(read('css/chat.css').slice(read('css/chat.css').indexOf('.msg-bubble {'), read('css/chat.css').indexOf('.msg-bubble.received')), /user-select: text/);
  assert.match(app, /Copy text/, 'messages keep their own Copy action');
});

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('legal-content.js'), ctx);
const L = ctx.window.HMBS_LEGAL;
const text = (k) => L[k].body.replace(/<[^>]+>/g, ' ');

test('the legal documents are complete and say what the app really does', () => {
  for (const k of ['terms', 'privacy', 'guidelines', 'copyright']) assert.ok(L[k] && L[k].title && L[k].body.length > 1500, k);
  assert.ok(text('terms').split(/\s+/).length > 1200, 'full terms');
  assert.ok(text('privacy').split(/\s+/).length > 1000, 'full privacy policy');
  const t = text('terms'), p = text('privacy');
  assert.match(t, /at least 18 years old/);
  assert.match(t, /Plans bought in the Android app renew automatically/);
  assert.match(t, /Plans bought on our website are one-time payments and do not renew automatically/);
  assert.match(t, /Cancel any time in Google Play, under Subscriptions/);
  assert.doesNotMatch(t, /Plans are one-time payments/, 'Google Play plans renew, so this is not true of every plan');
  assert.match(t, /Paystack/);
  assert.match(t, /don’t record calls/);
  assert.match(t, /laws of the Federal Republic of Nigeria/);
  assert.match(p, /Nigeria Data Protection Act 2023/);
  assert.match(p, /Your card details go to Paystack or Google Play, never to us/);
  assert.match(p, /precise location stays on your phone/);
  assert.match(p, /Stories: 24 hours/);
  assert.match(p, /Security records: 30 days/);
  for (const vendor of ['Firebase', 'Cloudinary', 'Paystack', 'Termii', 'Metered', 'Render']) assert.match(p, new RegExp(vendor));
  assert.match(p, /Nigeria Data Protection Commission/);
  assert.doesNotMatch(L.terms.body + L.privacy.body, /contact@hookmebysam\.com/, 'only the real contact address');
  assert.match(L.privacy.body, /hookmebysam@gmail\.com/, 'the company address, not a personal one');
});

test('each document has public page (Google Play needs a privacy policy URL) and an in-app link', () => {
  for (const k of ['terms', 'privacy', 'guidelines', 'copyright']) {
    const page = read(k + '.html');
    assert.match(page, new RegExp(`HMBS_LEGAL \\|\\| \\{\\}\\)\\['${k}'\\]`));
    assert.match(page, /<link rel="canonical" href="https:\/\/hookmebysam\.com\//);
  }
  assert.match(html, /showLegalModal\('guidelines'\)/);
  assert.match(html, /showLegalModal\('copyright'\)/);
  assert.match(html, /<script src="legal-content\.js\?v=[\d.]+" defer><\/script>/);
  assert.doesNotMatch(app, /const LEGAL_CONTENT = \{/, 'one source of truth');
});

test('unsent text stays with its chat and shows as "Draft:" in the inbox', () => {
  const ctx2 = { localStorage: (() => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; })(), window: {} };
  vm.createContext(ctx2);
  vm.runInContext(app.slice(app.indexOf("const DRAFTS_KEY = 'hmbs_chat_drafts';"), app.indexOf('window.getChatDraft')), ctx2);
  ctx2.setChatDraft('a', 'see you at 6');
  assert.equal(ctx2.getChatDraft('a'), 'see you at 6');
  ctx2.setChatDraft('a', '   ');
  assert.equal(ctx2.getChatDraft('a'), '', 'clearing the box clears the draft');
  assert.match(app, /if \(chatInput\) chatInput\.value = getChatDraft\(profileId\);/);
  assert.match(app, /<b class="convo-draft">Draft:<\/b>/);
});

test('the legal pages no longer sell words sent with a like as a paid feature: they are free', () => {
  const src = read('legal-content.js');
  assert.doesNotMatch(src, /note \(Platinum\)|notes with likes/);
  assert.match(src, /If you reply to someone’s photo or answer when you like them, they may see your words before you match/);
});

test('Google Play: a public page to delete an account without the app, linked from the legal pages', () => {
  const page = read('delete-account.html');
  assert.match(page, /<link rel="canonical" href="https:\/\/hookmebysam\.com\/delete-account">/);
  assert.match(page, /BACKEND \+ '\/account\/delete'/);
  assert.match(page, /Type <strong>DELETE<\/strong> to confirm/);
  assert.match(page, /What gets deleted/);
  assert.match(page, /What we keep, and for how long/);
  assert.match(page, /hookmebysam@gmail\.com\?subject=Delete%20my%20account/);
  for (const f of ['terms', 'privacy', 'guidelines', 'copyright']) assert.match(read(f + '.html'), /href="\/delete-account"/);
  assert.match(L.privacy.body, /hookmebysam\.com\/delete-account/);
});

test('child safety standards page for Google Play: public, linked, with a contact and an in-app report reason', () => {
  const page = read('child-safety.html');
  assert.match(page, /<h1>Child Safety Standards<\/h1>/);
  assert.match(page, /zero tolerance for child sexual abuse and exploitation/);
  assert.match(page, /mailto:hookmebysam@gmail\.com/, 'a child safety contact is published');
  assert.match(page, /Someone under 18, or harm to a child/, 'the page names the in-app report reason');
  for (const f of ['terms', 'privacy', 'guidelines', 'copyright']) assert.match(read(f + '.html'), /href="\/child-safety"/, f + ' links to it');
  assert.match(read('script.js'), /\['underage', 'Someone under 18, or harm to a child'\]/, 'members can report a possible minor in the app');
});
