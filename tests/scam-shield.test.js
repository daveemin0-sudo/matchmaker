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
