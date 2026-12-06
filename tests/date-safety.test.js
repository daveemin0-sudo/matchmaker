/* Share my date: tell a trusted friend who, where and when, then check in afterwards. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const pick = (name) => app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];
const fns = new Function(`${pick('normalizeFriendPhone')}\n${pick('_fmtDateTime')}\n${pick('_fmtTime')}\n${pick('_toLocalInput')}\n${pick('buildDateShareMessage')}\nreturn { normalizeFriendPhone, buildDateShareMessage, _toLocalInput };`)();

test('a friend’s Nigerian number works however it is typed', () => {
  assert.equal(fns.normalizeFriendPhone('0803 123 4567'), '2348031234567');
  assert.equal(fns.normalizeFriendPhone('803-123-4567'), '2348031234567');
  assert.equal(fns.normalizeFriendPhone('+234 803 123 4567'), '2348031234567');
  assert.equal(fns.normalizeFriendPhone('12345'), '', 'too short is rejected');
  assert.equal(fns.normalizeFriendPhone(''), '');
});

test('the message to the friend says who, where, when and the check-in time', () => {
  const start = new Date(2026, 11, 12, 19, 0).getTime();
  const msg = fns.buildDateShareMessage({
    partnerName: 'Tolu', partnerAge: 27, partnerVerified: true, partnerPhoto: 'https://res.cloudinary.com/x/image/upload/a.jpg',
    place: 'Cafe Neo, Lekki', startAt: start, checkInAt: start + 3 * 3600000
  });
  assert.match(msg, /Who: Tolu, 27 \(from Hook Me by Sam, photo-verified\)/);
  assert.match(msg, /Their photo: https:\/\/res\.cloudinary\.com/);
  assert.match(msg, /Where: Cafe Neo, Lekki/);
  assert.match(msg, /When: /);
  assert.match(msg, /I’ll message you by .*If you don’t hear from me, please call me\./);
  const noPhoto = fns.buildDateShareMessage({ partnerName: 'A', place: 'B', startAt: start, checkInAt: start + 3600000, partnerPhoto: 'javascript:alert(1)' });
  assert.doesNotMatch(noPhoto, /Their photo/, 'only https photo links are shared');
  assert.match(fns._toLocalInput(start), /^2026-12-12T19:00$/);
});

test('entry points: chat menu and the Safety centre', () => {
  assert.match(html, /onclick="openShareMyDate\(\)"[^>]*>.*Share my date<\/button>/);
  assert.match(html, /onclick="openShareMyDate\(appState\.activeSafetyPartner\?\.id\)"/);
  assert.match(app, /window\.openShareMyDate = openShareMyDate;/);
});

test('sharing goes to WhatsApp with a number, else the share sheet, else copy', () => {
  const send = pick('sendToTrustedFriend');
  assert.match(send, /https:\/\/wa\.me\/\$\{num\}\?text=\$\{encodeURIComponent\(text\)\}/);
  assert.match(send, /navigator\.share\(\{ text \}\)/);
  assert.match(send, /navigator\.clipboard\.writeText\(text\)/);
});

test('check-in: asks when due, on open and on return, with safe / more time / help', () => {
  const sched = pick('scheduleDateCheckIn');
  assert.match(sched, /if \(wait <= 0\) \{ showDateCheckIn\(\); return; \}/);
  assert.match(sched, /plan\.checkInAt \+ 24 \* 3600000/, 'stale plans are dropped');
  assert.match(app, /visibilitychange', \(\) => \{ if \(document\.visibilityState === 'visible'\) scheduleDateCheckIn\(\); \}/);
  assert.match(app, /setTimeout\(scheduleDateCheckIn, 1500\)/);
  const box = pick('showDateCheckIn');
  assert.match(box, /onclick="markDateSafe\(\)"/);
  assert.match(box, /onclick="extendDateCheckIn\(1\)"/);
  assert.match(box, /onclick="sendDateHelp\(\)"/);
  const help = pick('sendDateHelp');
  assert.match(help, /https:\/\/maps\.google\.com\/\?q=\$\{lat\},\$\{lng\}/);
  assert.match(help, /In Nigeria that is 112/);
});

test('plans are kept per account on this phone only', () => {
  assert.match(pick('_datePlanStoreKey'), /DATE_PLAN_KEY \+ ':' \+ uid/);
  assert.doesNotMatch(pick('openShareMyDate'), /firestore|fetch\(/);
  assert.doesNotMatch(app, /support@hookmebysam\.com/, 'company email is hookmebysam@gmail.com');
});
