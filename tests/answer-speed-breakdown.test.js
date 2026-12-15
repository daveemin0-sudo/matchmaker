/* Settings > Calls on this phone says where a slow answer spent its time, in plain words,
   from the phone's call log (newest line first). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const cfg = fs.readFileSync(path.join(root, 'firebase-config.js'), 'utf8');
const src = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const a = cfg.indexOf('function describeLastAnswer(');
const b = cfg.indexOf('window.describeLastAnswer');
const describe = new Function(cfg.slice(a, b) + '; return describeLastAnswer;')();

test('the last answer is broken into its steps', () => {
  const log = [
    '08:15:30  answer: connected after 10.5 s',
    '08:15:27  answer: connection ready after 7.0 s',
    '08:15:25  answer: camera and microphone ready after 5.0 s',
    '08:15:22  answer: call taken after 2.5 s',
    '08:15:20  answer: app open for 3.2 s',
    '07:00:09  answer: connected after 4.9 s',
    '07:00:06  answer: call taken after 2.0 s',
  ].join('\n');
  assert.equal(describe(log),
    'Your last answered call connected 10.5 s after you tapped Answer (taken after 2.5 s, camera and microphone ready after 5.0 s, connection ready after 7.0 s). The app had only been open 3.2 s when the call was answered.');
});

test('an earlier call never fills in a step', () => {
  const log = ['1  answer: connected after 4.9 s', '0  answer: connected after 3.0 s', '0  answer: call taken after 2.0 s'].join('\n');
  assert.equal(describe(log), 'Your last answered call connected 4.9 s after you tapped Answer.');
});

test('a long-open app is not mentioned, and no answer means no line', () => {
  assert.doesNotMatch(describe('2  answer: connected after 2.0 s\n1  answer: app open for 3600.0 s'), /had only been open/);
  assert.equal(describe(''), '');
});

test('answering logs each step', () => {
  for (const step of ['camera and microphone ready', 'connection ready']) assert.match(src, new RegExp("logStep\\('" + step + "'\\)"));
  assert.match(src, /nativeLog\('answer: app open for '/);
  assert.match(src, /const logStep = answerStepLogger\(took\);/);
});
