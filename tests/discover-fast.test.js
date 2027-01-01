/* Discover loads fast:
   1. Photos go out of /discovery as short links, not as data: URLs inside the list. The list
      for 9 people used to be about 0.9 MB (measured on Render: 1.7 MB for two loads); now it is
      a few KB and the phone fetches the photos side by side, each kept in its cache for good.
   2. The reads /discovery needs run side by side instead of one after another.
   3. The background sync no longer downloads Discover again every 15 seconds. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const PORT = 3287;
const h = createHarness({ port: PORT });
const { store, state } = h;
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
// A photo as the app saves it: a JPEG data: URL, here about 90 KB like a real one.
const jpegBytes = (seed) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(90 * 1024, seed), Buffer.from([0xff, 0xd9])]);
const dataUrl = (seed) => 'data:image/jpeg;base64,' + jpegBytes(seed).toString('base64');
function profile(id, extra = {}) {
  store.set('public_profiles/' + id, { id, displayName: id, age: 27, gender: 'Female', active: true, ...extra });
}
const discover = (uid) => h.request('GET', '/discovery', undefined, asUser(uid));
function getRaw(url, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get(url, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('Discover sends photo links, not the photos themselves, so the list stays small', async () => {
  for (let i = 0; i < 9; i++) {
    const photos = [dataUrl(i * 3 + 1), dataUrl(i * 3 + 2), dataUrl(i * 3 + 3)];
    profile('p' + i, { image: photos[0], avatar: photos[0], photos });
  }
  const r = await discover('me');
  assert.equal(r.status, 200);
  assert.equal(r.json.users.length, 9);
  assert.ok(!r.body.includes('data:image'), 'no photo inside the list');
  assert.ok(r.body.length < 20 * 1024, `the list for 9 people is small (${r.body.length} bytes)`);
  for (const u of r.json.users) {
    assert.match(u.image, new RegExp(`^http://127\\.0\\.0\\.1:${PORT}/profile-photo/${u.id}/[a-f0-9]{24}\\.jpg$`));
    assert.equal(u.photos.length, 3);
    assert.equal(u.photos[0], u.image, 'the first photo and the card photo are the same link (fetched once)');
    assert.equal(new Set(u.photos).size, 3);
  }
});

test('a photo link gives the photo itself, kept by the phone for good', async () => {
  const photo = dataUrl(7);
  profile('ada', { image: photo, photos: [photo] });
  const r = await discover('me');
  const link = r.json.users[0].image;
  const got = await getRaw(link);
  assert.equal(got.status, 200);
  assert.equal(got.headers['content-type'], 'image/jpeg');
  assert.ok(got.body.equals(jpegBytes(7)), 'the same bytes the person uploaded');
  assert.match(got.headers['cache-control'], /max-age=31536000/);
  assert.match(got.headers['cache-control'], /immutable/);
  assert.equal(got.headers['cross-origin-resource-policy'], 'cross-origin');
  // Asked again with its tag: nothing to download.
  const again = await getRaw(link, { 'If-None-Match': got.headers.etag });
  assert.equal(again.status, 304);
});

test('only links Discover handed out work: a made-up hash, a bad name or a missing person gets nothing', async () => {
  profile('ada', { image: dataUrl(3), photos: [dataUrl(3)] });
  const base = `http://127.0.0.1:${PORT}/profile-photo`;
  assert.equal((await getRaw(`${base}/ada/${'0'.repeat(24)}.jpg`)).status, 404);
  assert.equal((await getRaw(`${base}/ada/not-a-hash.jpg`)).status, 404);
  assert.equal((await getRaw(`${base}/nobody/${'a'.repeat(24)}.jpg`)).status, 404);
  assert.equal((await getRaw(`${base}/${encodeURIComponent('../x')}/${'a'.repeat(24)}.jpg`)).status, 404);
});

test('web photo links (Cloudinary, Google) are sent as they are', async () => {
  const web = 'https://res.cloudinary.com/demo/image/upload/v1/hookme/a.jpg';
  profile('ada', { image: web, photos: [web, dataUrl(5)] });
  const r = await discover('me');
  const u = r.json.users[0];
  assert.equal(u.image, web);
  assert.equal(u.photos[0], web);
  assert.match(u.photos[1], /\/profile-photo\/ada\/[a-f0-9]{24}\.jpg$/);
});

test('the reads Discover needs run side by side, and the log says how long it took and how big it was', () => {
  const src = read('webhook-server/index.js');
  const at = src.indexOf("app.get('/discovery'");
  const route = src.slice(at, src.indexOf('\n});', at));
  assert.match(route, /Promise\.all\(\[\s*persistentRateLimit\('discovery:'/, 'rate limit and email check together');
  assert.match(route, /viewerReady,[\s\S]*?profilesPage\(startId\)\s*\]\)/, 'viewer, blocks, swipes, likes, boosts and the first page together');
  assert.match(route, /page === 0 \? firstPage : await profilesPage\(cursor\)/);
  assert.match(route, /ms, \$\{Math\.round\(body\.length \/ 1024\)\} KB/);
});

test('the background sync downloads Discover again only when the cards are old or running out', () => {
  const js = read('script.js');
  const fnAt = js.indexOf('function discoveryNeedsRefresh(');
  assert.ok(fnAt > 0);
  const consts = js.slice(js.indexOf('const DISCOVERY_STALE_MS'), fnAt);
  let i = js.indexOf(') {', fnAt) + 2, depth = 0;
  for (; i < js.length; i++) { if (js[i] === '{') depth++; else if (js[i] === '}' && --depth === 0) break; }
  const ctx = { window: {}, profileStack: [] };
  vm.createContext(ctx);
  vm.runInContext(consts + js.slice(fnAt, i + 1) + '\nthis.f = discoveryNeedsRefresh;', ctx);
  const now = 1_000_000_000;
  assert.equal(ctx.f(now), true, 'never loaded: load');
  ctx.window._discoveryLoadedAt = now - 15 * 1000;
  ctx.profileStack = Array(9).fill(1);
  assert.equal(ctx.f(now), false, '15 s later with cards left: no download');
  ctx.profileStack = [1];
  assert.equal(ctx.f(now), false, 'running low, but loaded 15 s ago: wait');
  ctx.window._discoveryLoadedAt = now - 61 * 1000;
  assert.equal(ctx.f(now), true, 'running low a minute later: load');
  ctx.profileStack = Array(9).fill(1);
  assert.equal(ctx.f(now), false);
  ctx.profileStack = Array(8).fill(1);
  assert.equal(ctx.f(now), false, 'eight left, and the last load had nobody more: no need to hurry');
  ctx.window._masterDiscoveryPool = Array(60).fill(1);
  assert.equal(ctx.f(now), true, 'eight left and more to fetch: load before the last card');
  ctx.window._discoveryLoadedAt = now - 5 * 60 * 1000;
  assert.equal(ctx.f(now), true, 'five minutes old: load');

  const refresh = js.slice(js.indexOf('async function refreshAppData('), js.indexOf('// Discover\'s cards are fetched again'));
  assert.match(refresh, /currentScreen === 'discovery' && \(manual \|\| discoveryNeedsRefresh\(\)\)/);
  assert.match(js, /const failed = Boolean\(window\._discoveryWhy && window\._discoveryWhy\.failed\);\s*if \(!failed\) window\._discoveryLoadedAt = Date\.now\(\);/);
});

test('saved Discover cards keep web photo links, so the next open shows photos straight away', () => {
  const js = read('script.js');
  const save = js.slice(js.indexOf('function saveDiscoveryCache('), js.indexOf('function restoreDiscoveryCache('));
  assert.match(save, /out\.photos = \(Array\.isArray\(p\.photos\) \? p\.photos : \[\]\)\.filter\(web\)/);
});
