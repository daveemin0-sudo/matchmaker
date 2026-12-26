/* Scam shield: warns on money, bank details, airtime, crypto/gift cards and early moves off the app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync(require('node:path').join(__dirname, '..', 'script.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(app.slice(app.indexOf('const SCAM_RULES = ['), app.indexOf('const SCAM_DISMISS_KEY')) +
  app.slice(app.indexOf('function scamCheck('), app.indexOf('window.scamCheck')), ctx);
const hit = (t, o) => (ctx.scamCheck(t, o) || {}).id || null;

test('flags the usual scam lines', () => {
  assert.equal(hit('My account is 0123456789 GTBank, abeg'), 'bank');
  assert.equal(hit('Opay 8012345678 Adewale'), 'bank');
  assert.equal(hit('Please can you send me 20k for transport'), 'money');
  assert.equal(hit('Abeg transfer something small'), 'money');
  assert.equal(hit('I am at the hospital, it is an emergency, I need money'), 'money');
  assert.equal(hit('buy me airtime abeg'), 'airtime');
  assert.equal(hit('Join my bitcoin investment platform, guaranteed profit'), 'invest');
  assert.equal(hit('Can you get me an iTunes gift card?'), 'invest');
  assert.equal(hit('Chat me on WhatsApp'), 'offapp');
});

test('leaves normal chat alone', () => {
  for (const t of ['Hey, how was your weekend?', 'I love jollof rice', 'Haha you are funny', 'Let us meet at the mall on Saturday', 'I work at a bank in Lekki', 'Send me your playlist']) {
    assert.equal(hit(t), null, t);
  }
});

test('moving off the app only warns early in a chat, and my own bank details get a gentle note', () => {
  assert.equal(hit('my whatsapp is 08012345678', { early: false }), null);
  assert.equal(ctx.scamCheck('Account 0123456789 Kuda', { sent: true }).label, 'You’re sharing bank details.');
  assert.equal(hit('please send me money', { sent: true }), null, 'no warning on what I ask for myself');
});

/* Lighter money warning: a slim banner above the message, once per chat, never a pop-up. */
const bctx = {};
vm.createContext(bctx);
vm.runInContext(app.slice(app.indexOf('function scamBannerClaim('), app.indexOf('function scamShieldHtml(')), bctx);

test('the banner goes on the first flagged message in a chat and nowhere else in that chat', () => {
  const state = {};
  assert.equal(bctx.scamBannerClaim(state, 'ada', 'them', 'm1'), true);
  assert.equal(bctx.scamBannerClaim(state, 'ada', 'them', 'm1'), true, 'same message keeps it on every re-render');
  assert.equal(bctx.scamBannerClaim(state, 'ada', 'them', 'm7'), false, 'a later money ask in the same chat gets no second banner');
  assert.equal(bctx.scamBannerClaim(state, 'tunde', 'them', 'x1'), true, 'another chat gets its own banner');
  assert.equal(bctx.scamBannerClaim(state, 'ada', 'me', 'm9'), true, 'my own bank-details note is counted on its own');
});

test('hiding the banner keeps it hidden for that chat, also after a reload', () => {
  const state = { 'ada:them': { msg: 'm1', off: true } };
  const reloaded = JSON.parse(JSON.stringify(state));
  assert.equal(bctx.scamBannerClaim(reloaded, 'ada', 'them', 'm1'), false);
  assert.equal(bctx.scamBannerClaim(reloaded, 'ada', 'them', 'm2'), false);
  assert.equal(bctx.scamBannerClaim(reloaded, 'tunde', 'them', 'x1'), true);
});

test('the banner sits above the message, has Report and a hide button, and blocks nothing', () => {
  const fn = app.slice(app.indexOf('function scamShieldHtml('), app.indexOf('window.dismissScamShield'));
  assert.match(fn, /reportUser\(\)/, 'Report is still there');
  assert.match(fn, /aria-label="Hide this tip"/);
  assert.match(fn, /dismissScamShield\('\$\{chat\}','\$\{side\}'\)/, 'hiding is per chat, not per message');
  assert.doesNotMatch(fn, /openModal|showModal|alert\(|confirm\(|overlay/i, 'no pop-up');
  const render = app.slice(app.indexOf('const msgId = safeMessageId(msg.firestoreId || msg.id)'), app.indexOf('groupMessageRows(container);'));
  const bannerAt = render.indexOf('scamShieldHtml(');
  const rowAt = render.indexOf('<div class="msg-row');
  assert.ok(bannerAt > 0 && rowAt > 0 && bannerAt < rowAt, 'banner is added before the message row');
  assert.equal(render.split('scamShieldHtml(').length - 1, 1, 'only one banner call per message');
});

test('banner colours come from theme tokens so light and dark both work', () => {
  const css = fs.readFileSync(require('node:path').join(__dirname, '..', 'css', 'theme-bold.css'), 'utf8');
  const block = css.slice(css.indexOf('/* ---------- Scam shield'), css.indexOf('/* ---------- Photo verification'));
  assert.match(block, /var\(--warning\)/);
  assert.match(block, /var\(--warning-soft\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b|rgba?\(/i, 'no fixed colours');
});
