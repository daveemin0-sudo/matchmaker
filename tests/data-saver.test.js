/* Data saver: Cloudinary photos and videos come at the size the screen needs, smaller still
   when data saver is on or the connection is slow. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const pick = (name) => app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}`))[0];

function load({ pref = null, connection = null } = {}) {
  const store = new Map(pref ? [['hmbs_data_saver', pref]] : []);
  const localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  const navigator = connection ? { connection } : {};
  return new Function('localStorage', 'navigator', `var DATA_SAVER_KEY = 'hmbs_data_saver';
    var MEDIA_WIDTHS = ${app.match(/var MEDIA_WIDTHS = (\{[^\n]*\});/)[1]};
    ${pick('getDataSaverPreference')}\n${pick('isSlowConnection')}\n${pick('dataSaverActive')}\n${pick('mediaUrl')}
    return { mediaUrl, dataSaverActive };`)(localStorage, navigator);
}
const IMG = 'https://res.cloudinary.com/hookme/image/upload/v1712345678/hookmebysam/u1/photo.jpg';
const VID = 'https://res.cloudinary.com/hookme/video/upload/v1712345678/hookmebysam/u1/clip.mp4';

test('photos are resized and served in a light format', () => {
  const { mediaUrl } = load();
  assert.equal(mediaUrl(IMG, 'thumb'), 'https://res.cloudinary.com/hookme/image/upload/f_auto,q_auto,w_240,c_limit/v1712345678/hookmebysam/u1/photo.jpg');
  assert.equal(mediaUrl(IMG, 'card'), 'https://res.cloudinary.com/hookme/image/upload/f_auto,q_auto,w_1080,c_limit/v1712345678/hookmebysam/u1/photo.jpg');
  assert.equal(mediaUrl(IMG, 'full'), 'https://res.cloudinary.com/hookme/image/upload/f_auto,q_auto,w_1600,c_limit/v1712345678/hookmebysam/u1/photo.jpg');
  assert.equal(mediaUrl(VID, 'video'), 'https://res.cloudinary.com/hookme/video/upload/q_auto,vc_auto,w_720,c_limit/v1712345678/hookmebysam/u1/clip.mp4');
});

test('data saver on: smaller and lighter', () => {
  const { mediaUrl, dataSaverActive } = load({ pref: 'on' });
  assert.equal(dataSaverActive(), true);
  assert.match(mediaUrl(IMG, 'card'), /\/f_auto,q_auto:eco,w_640,c_limit\/v1712345678\//);
  assert.match(mediaUrl(IMG, 'thumb'), /w_160,/);
  assert.match(mediaUrl(VID, 'video'), /\/q_auto:low,vc_auto,w_480,c_limit\/v1712345678\//);
});

test('automatic: turns on for slow or "save data" connections only; Off always wins', () => {
  assert.equal(load({ connection: { effectiveType: '3g' } }).dataSaverActive(), true);
  assert.equal(load({ connection: { effectiveType: 'slow-2g' } }).dataSaverActive(), true);
  assert.equal(load({ connection: { effectiveType: '4g', saveData: true } }).dataSaverActive(), true);
  assert.equal(load({ connection: { effectiveType: '4g' } }).dataSaverActive(), false);
  assert.equal(load().dataSaverActive(), false, 'unknown connection: full quality');
  assert.equal(load({ pref: 'off', connection: { effectiveType: '2g' } }).dataSaverActive(), false);
});

test('other links are left alone', () => {
  const { mediaUrl } = load();
  for (const u of [
    'https://res.cloudinary.com/hookme/image/upload/w_480,c_limit/v1/a.jpg',   // already resized
    'https://res.cloudinary.com/hookme/image/upload/hm_media/a.jpg',            // no version: unknown shape
    'https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg?alt=media',
    'data:image/jpeg;base64,AAAA', 'blob:https://hookmebysam.com/123',
    'https://images.unsplash.com/photo-1?w=400', '', null
  ]) assert.equal(mediaUrl(u, 'card'), String(u || ''));
});

test('photos, avatars, chat media, stories and the viewer all go through mediaUrl', () => {
  for (const re of [
    /escHtml\(mediaUrl\(mediaSrc, 'card'\)\)\}" class="msg-chat-img"/,
    /videoFrameSrc\(mediaUrl\(mediaSrc, 'video'\)\)/,
    /preload="\$\{dataSaverActive\(\) \? 'none' : 'metadata'\}"/,
    /photoArea\.style\.backgroundImage = `url\("\$\{safeCssUrl\(mediaUrl\(photos\[0\], 'card'\)\)\}"\)`/,
    /<img class="convo-avatar" src="\$\{escHtml\(mediaUrl\(u\.image, 'thumb'\)\)\}"/,
    /storyVid\.src = mediaUrl\(story\.video \|\| story\.image, 'video'\)/,
    /bgImg\.style\.backgroundImage = `url\('\$\{safeCssUrl\(mediaUrl\(story\.image, 'card'\)\)\}'\)`/,
    /img\.src = mediaUrl\(src, 'full'\)/,
    /ov\.querySelector\('img'\)\.src = mediaUrl\(url, 'full'\)/
  ]) assert.match(app, re);
});

test('Settings: Data saver with Automatic / On / Off', () => {
  assert.match(html, /id="settingsDataSaverRow"/);
  for (const v of ['auto', 'on', 'off']) assert.match(html, new RegExp(`data-saver-pref="${v}"[^>]*onclick="setDataSaverPreference\\('${v}'\\)"`));
  assert.match(pick('renderSettingsScreen'), /applyDataSaverUI\(\)/);
});
