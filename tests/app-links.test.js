const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Android App Links: hookmebysam.com links open in the app only when the site serves
// /.well-known/assetlinks.json, naming the app and the keys that sign it (Play's app signing
// key for installs from Google Play, and the upload key). Android reads the file straight,
// with no redirect, on every host in the app's autoVerify intent filter.
test('assetlinks.json names the app and real SHA-256 signing fingerprints', () => {
  const links = JSON.parse(read('.well-known/assetlinks.json'));
  const appId = JSON.parse(read('capacitor.config.json')).appId;
  assert.ok(Array.isArray(links) && links.length === 1);
  const [entry] = links;
  assert.deepEqual(entry.relation, ['delegate_permission/common.handle_all_urls']);
  assert.equal(entry.target.namespace, 'android_app');
  assert.equal(entry.target.package_name, appId);
  const prints = entry.target.sha256_cert_fingerprints;
  assert.ok(prints.length >= 1);
  for (const fp of prints) assert.match(fp, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/, `not a SHA-256 fingerprint: ${fp}`);
  assert.equal(new Set(prints).size, prints.length, 'no duplicate fingerprints');
  // The test-build key is committed to the repo, so it must never be trusted for real links.
  assert.ok(!prints.includes('F6:6F:9A:C2:56:EB:C9:BA:3C:1B:24:5F:7A:0E:70:AA:E1:FF:2D:3B:19:23:04:7A:D8:E1:D4:04:75:B6:29:3C'));
});

test('every App Links host serves the file directly: www redirects everything else to the main site', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const filter = manifest.match(/<intent-filter android:autoVerify="true">[\s\S]*?<\/intent-filter>/);
  assert.ok(filter, 'autoVerify intent filter');
  const hosts = [...filter[0].matchAll(/android:host="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(hosts.sort(), ['hookmebysam.com', 'www.hookmebysam.com']);

  const v = JSON.parse(read('vercel.json'));
  const www = v.redirects.find(r => r.has?.some(h => h.type === 'host' && h.value === 'www.hookmebysam.com'));
  assert.ok(www, 'www redirect lives in vercel.json, not on the domain');
  const re = new RegExp('^' + www.source + '$');
  assert.ok(!re.test('/.well-known/assetlinks.json'), 'www serves assetlinks.json without a redirect');
  assert.ok(re.test('/') && re.test('/privacy') && re.test('/delete-account'), 'every other www page still redirects');
  assert.equal(www.destination, 'https://hookmebysam.com/$1');

  const h = v.headers.find(x => x.source === '/.well-known/assetlinks.json');
  assert.equal(h.headers.find(x => x.key === 'Content-Type').value, 'application/json');
  assert.doesNotMatch(read('.vercelignore'), /^\.well-known/m, 'the file is deployed');
});
