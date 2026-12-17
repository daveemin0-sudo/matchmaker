/* Release fingerprint: phones keep every file that index.html loads with "?v=<release>" for a
   year (the service worker and the browser both treat that address as never changing). So when
   any of those files changes, the release number in index.html and sw.js has to go up, or phones
   that already opened the app keep running the old code.

   tests/release-fingerprint.test.js fails when those files change under the same release number.
   After raising the release number, record the new fingerprint with:
     node tools/release-fingerprint.js --write */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const recordPath = path.join(root, 'tests', 'release-fingerprint.json');

function compute() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"?#]+)\?v=([0-9.]+)"/g)];
  const versions = [...new Set(refs.map((m) => m[2]))];
  const files = [...new Set(refs.map((m) => m[1]))].sort();
  const hash = crypto.createHash('sha256');
  for (const f of files) {
    hash.update(f + '\n');
    hash.update(fs.readFileSync(path.join(root, f)).toString('utf8').replace(/\r\n/g, '\n'));
    hash.update('\n');
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const swVersion = (sw.match(/const SW_VERSION = "v([0-9.]+)";/) || [])[1] || null;
  return { versions, swVersion, files, sha256: hash.digest('hex') };
}

function readRecord() {
  try { return JSON.parse(fs.readFileSync(recordPath, 'utf8')); } catch (_) { return null; }
}

module.exports = { compute, readRecord, recordPath };

if (require.main === module && process.argv.includes('--write')) {
  const now = compute();
  if (now.versions.length !== 1 || now.versions[0] !== now.swVersion) {
    console.error(`index.html (${now.versions.join(', ')}) and sw.js (${now.swVersion}) must use one release number.`);
    process.exit(1);
  }
  fs.writeFileSync(recordPath, JSON.stringify({ release: now.swVersion, sha256: now.sha256 }, null, 2) + '\n');
  console.log(`Recorded release ${now.swVersion} (${now.files.length} files).`);
}
