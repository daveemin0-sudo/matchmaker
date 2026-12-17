/* Code that phones keep for a year under "?v=<release>" only reaches them when the release
   number goes up. This fails a change that edits those files but keeps the old number. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { compute, readRecord } = require('../tools/release-fingerprint.js');

test('index.html and sw.js use one release number', () => {
  const now = compute();
  assert.equal(now.versions.length, 1, `index.html mixes release numbers: ${now.versions.join(', ')}`);
  assert.equal(now.versions[0], now.swVersion, 'sw.js SW_VERSION matches the ?v= in index.html');
  assert.ok(now.files.includes('script.js'), 'script.js is loaded with the release number');
});

test('changed app code comes with a new release number, so phones download it', () => {
  const now = compute();
  const rec = readRecord();
  assert.ok(rec, 'tests/release-fingerprint.json exists (run: node tools/release-fingerprint.js --write)');
  if (rec.release === now.swVersion) {
    assert.equal(now.sha256, rec.sha256,
      `Files loaded with ?v=${now.swVersion} changed, but the release number did not. Phones that already ` +
      'have this release would keep the old code. Raise the release number in index.html and sw.js, then run: ' +
      'node tools/release-fingerprint.js --write');
  } else {
    assert.fail(`The release number is now ${now.swVersion} but the recorded fingerprint is for ${rec.release}. ` +
      'Run: node tools/release-fingerprint.js --write');
  }
});
