/* Discover cards show how far away each person is ("9 km away"). The server works it out from
   each person's rough location (rounded to about 1 km, kept where only the server reads it) or,
   without one, from the city on the profile. Other people never get coordinates. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const h = createHarness({ port: 3263 });
const { store, state } = h;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function asUser(uid) {
  state.idTokens['tok_' + uid] = { uid, email: `${uid}@example.com` };
  state.authUsers[uid] = { uid, email: `${uid}@example.com`, disabled: false };
  return { Authorization: 'Bearer tok_' + uid };
}
function profile(id, extra = {}) {
  store.set('public_profiles/' + id, { id, displayName: id, age: 27, gender: 'Female', image: 'https://e/p.jpg', active: true, ...extra });
}
const discover = (uid, qs = '') => h.request('GET', '/discovery?' + qs, undefined, asUser(uid));
const byId = (r) => Object.fromEntries(r.json.users.map(u => [u.id, u]));

// The server keeps saved locations for a few minutes, so each test uses its own people.
let n = 0;
const fresh = (p) => `${p}${++n}`;

test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());

test('the phone saves its location rounded to about 1 km, and can clear it', async () => {
  const me = fresh('me');
  const ok = await h.request('POST', '/me/location', { lat: 7.387654, lng: 3.896321 }, asUser(me));
  assert.equal(ok.status, 200);
  assert.deepEqual({ lat: store.get('user_geo/' + me).lat, lng: store.get('user_geo/' + me).lng }, { lat: 7.39, lng: 3.9 });
  for (const bad of [{}, { lat: 'x', lng: 3 }, { lat: 91, lng: 3 }, { lat: 7, lng: 181 }, { lat: 0, lng: 0 }]) {
    const r = await h.request('POST', '/me/location', bad, asUser(me));
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  const del = await h.request('DELETE', '/me/location', undefined, asUser(me));
  assert.equal(del.status, 200);
  assert.equal(store.has('user_geo/' + me), false);
});

test('Discover cards get a whole-km distance and never anyone\'s coordinates', async () => {
  const me = fresh('me'), near = fresh('near'), far = fresh('far');
  store.set('user_geo/' + me, { lat: 7.38, lng: 3.95 });   // Ibadan
  store.set('user_geo/' + near, { lat: 7.44, lng: 3.9 });  // about 9 km away
  store.set('user_geo/' + far, { lat: 6.52, lng: 3.38 });  // Lagos
  profile(near); profile(far);
  const r = await discover(me, 'maxDistance=500');
  assert.equal(r.status, 200);
  const u = byId(r);
  assert.equal(u[near].distanceKm, 9);
  assert.ok(u[far].distanceKm > 100 && u[far].distanceKm < 130, String(u[far].distanceKm));
  assert.equal(u[near].distanceApprox, undefined, 'both from phones: exact km');
  for (const x of r.json.users) {
    assert.ok(Number.isInteger(x.distanceKm));
    assert.doesNotMatch(JSON.stringify(x), /"(lat|lng|coords|latitude|longitude)"/);
  }
});

test('the phone\'s own spot in the request is used straight away; under 1 km is 0', async () => {
  const me = fresh('me'), next = fresh('next');
  store.set('user_geo/' + next, { lat: 6.45, lng: 3.42 });
  profile(next);
  const r = await discover(me, 'lat=6.4512&lng=3.4231');
  assert.equal(byId(r)[next].distanceKm, 0);
});

test('without a phone location the city stands in, marked approximate; unknown stays without a distance', async () => {
  const me = fresh('me'), ijebu = fresh('ijebu'), nowhere = fresh('nowhere'), sameTown = fresh('town');
  store.set('users/' + me, { city: 'Bodija, Ibadan' });
  profile(ijebu, { city: 'Ijebu Ode' });
  profile(sameTown, { city: 'Ibadan, Oyo' });
  profile(nowhere, { city: 'Kota' }); // no whole-word match for "ota"
  const u = byId(await discover(me, 'maxDistance=200'));
  assert.ok(u[ijebu].distanceKm > 60 && u[ijebu].distanceKm < 90, String(u[ijebu].distanceKm));
  assert.equal(u[ijebu].distanceApprox, true);
  assert.equal(u[sameTown].distanceKm, 0);
  assert.equal(u[nowhere].distanceKm, undefined, 'unknown city: no distance');
  assert.ok(u[nowhere], 'but still shown');
});

test('Settings > Distance is applied on the server; people with no known distance still show', async () => {
  const me = fresh('me'), close = fresh('close'), lagos = fresh('lagos'), unknown = fresh('unknown');
  store.set('user_geo/' + me, { lat: 7.38, lng: 3.95 });
  store.set('user_geo/' + close, { lat: 7.42, lng: 3.92 });
  profile(close); profile(lagos, { city: 'Lagos' }); profile(unknown);
  const ids = (r) => r.json.users.map(x => x.id);
  // Everyone inside 50 km comes first; Lagos only after them, marked as past the limit.
  const at50 = await discover(me, 'maxDistance=50');
  assert.deepEqual(ids(at50).slice(0, 2).sort(), [close, unknown].sort());
  assert.equal(ids(at50)[2], lagos);
  assert.equal(byId(at50)[lagos].beyondLimit, true);
  assert.equal(byId(at50)[close].beyondLimit, undefined);
  const at200 = await discover(me, 'maxDistance=200');
  assert.deepEqual(ids(at200).sort(), [close, lagos, unknown].sort());
  assert.equal(byId(at200)[lagos].beyondLimit, undefined, 'inside 200 km: not past the limit');
});

test('once everyone inside the limit is shown, the nearest people further away follow, nearest first', async () => {
  const me = fresh('me'), close = fresh('close'), abuja = fresh('abuja'), lagos = fresh('lagos');
  store.set('user_geo/' + me, { lat: 7.38, lng: 3.95 });   // Ibadan
  store.set('user_geo/' + close, { lat: 7.42, lng: 3.92 });
  profile(close); profile(abuja, { city: 'Abuja' }); profile(lagos, { city: 'Lagos' });
  const r = await discover(me, 'maxDistance=20');
  assert.deepEqual(r.json.users.map(x => x.id), [close, lagos, abuja]);
  assert.ok(r.json.users.slice(1).every(x => x.beyondLimit === true && x.distanceKm > 20));
  // A full page from inside the limit needs nobody from further away.
  const one = await discover(me, 'maxDistance=20&limit=1');
  assert.deepEqual(one.json.users.map(x => x.id), [close]);
});

test('locations are server-only and go with the account', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /match \/user_geo\/\{userId\} \{\s*allow read, write: if false;/);
  const server = read('webhook-server/index.js');
  const del = server.slice(server.indexOf("db.collection('public_profiles').doc(uid).delete()"), server.indexOf('// Delete the Auth account last'));
  assert.match(del, /db\.collection\('user_geo'\)\.doc\(uid\)\.delete\(\)/);
});

test('the card reads "9 km away", "Less than 1 km away", "About 120 km away", or the city', () => {
  const app = read('script.js');
  const src = app.slice(app.indexOf('function getDynamicProfileDistance'), app.indexOf('window.getDynamicProfileDistance'));
  const ctx = {};
  vm.runInNewContext(src + '; this.f = getDynamicProfileDistance;', ctx);
  const f = ctx.f;
  assert.equal(f({ isRealUser: true, distanceKm: 9 }), '9 km away');
  assert.equal(f({ isRealUser: true, distanceKm: 0 }), 'Less than 1 km away');
  assert.equal(f({ isRealUser: true, distanceKm: 118, distanceApprox: true }), 'About 118 km away');
  assert.equal(f({ isRealUser: true, distanceKm: 0, distanceApprox: true, city: 'Ibadan, Oyo' }), 'Ibadan');
  assert.equal(f({ isRealUser: true, city: 'Ijebu Ode' }), 'Ijebu Ode');
  assert.equal(f({ isRealUser: true }), '');
  assert.equal(f({ isRealUser: true, city: 'Ibadan' }, { noCity: true }), '', 'the full profile already shows the city');
  assert.equal(f({ distance: '3 km' }), '3 km', 'sample profiles keep their text');
});

test('the phone sends its rounded spot, never keeps raw coordinates, and has no made-up default', () => {
  const app = read('script.js');
  const geo = app.slice(app.indexOf('async function initUserGeolocation'), app.indexOf('window.initUserGeolocation'));
  assert.match(geo, /roundGeo\(pos\.coords\.latitude\)/);
  assert.match(geo, /localStorage\.removeItem\('hmbs_user_coords'\)/);
  assert.match(geo, /clearMyLocationInBackend\(\)/, 'location turned off clears the saved spot');
  assert.doesNotMatch(app, /6\.4281, lng: 3\.4219/, 'no Victoria Island fallback');
  assert.match(geo, /await afterPhoneSetup\(\)/, 'waits for the first-time permission walk-through');
  const cfg = read('firebase-config.js');
  assert.match(cfg, /params\.set\('maxDistance'/);
  assert.match(cfg, /fetch\(BACKEND_URL \+ '\/me\/location', \{ method: 'POST'/);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android\.permission\.ACCESS_COARSE_LOCATION"/);
});

test('people search results carry the same distance, and never coordinates', async () => {
  const me = fresh('me'), amaka = fresh('amaka');
  store.set('user_geo/' + me, { lat: 7.38, lng: 3.95 });       // Ibadan
  store.set('user_geo/' + amaka, { lat: 7.44, lng: 3.9 });     // about 9 km away
  profile(amaka, { displayName: 'Amaka Obi', searchKeys: ['amaka', 'obi'] });
  const r = await h.request('GET', '/profiles/search?q=amaka', undefined, asUser(me));
  assert.equal(r.status, 200);
  const hit = r.json.users.find(u => u.id === amaka);
  assert.ok(hit, 'found');
  assert.equal(hit.distanceKm, 9);
  assert.ok(!('lat' in hit) && !('lng' in hit));
  // The phone's own spot, sent with the search, comes first.
  const r2 = await h.request('GET', '/profiles/search?q=amaka&lat=7.44&lng=3.9', undefined, asUser(fresh('me')));
  assert.equal(r2.json.users.find(u => u.id === amaka).distanceKm, 0);
  const app = read('script.js');
  const row = app.slice(app.indexOf('function userSearchRowHtml'), app.indexOf('async function handleUserSearchInput'));
  assert.match(row, /getDynamicProfileDistance\(u, \{ noCity: true \}\)/, 'the search row shows it');
  assert.match(read('firebase-config.js'), /'\/profiles\/search\?q=' \+ encodeURIComponent\(q\) \+ near/);
});

test('the Discover filters use the saved distance limit, not the defaults', () => {
  const app = read('script.js');
  // Saved settings are merged into the same object, so window.settings can't keep the defaults
  // (it did, and a 200 km choice was still filtered at 50 km on the phone).
  assert.match(app, /Object\.assign\(settings, JSON\.parse\(savedSettings\)\)/);
  assert.doesNotMatch(app, /settings = \{ \.\.\.settings, \.\.\.JSON\.parse\(savedSettings\) \}/);
  const filters = app.slice(app.indexOf('function applyDiscoveryFilters(options'), app.indexOf('function applyDiscoveryFilters(options') + 400);
  assert.match(filters, /const curSettings = settings \|\| window\.settings;/);
  // A change made while Discover is loading gets one more load with the new choice.
  const load = app.slice(app.indexOf('async function loadProfilesForDiscovery'), app.indexOf('function checkProfileCompletenessAndAlert'));
  assert.match(load, /if \(_discoveryLoading\) \{ _discoveryAgain = true; return _discoveryLoading; \}/);
  assert.match(load, /if \(_discoveryAgain\) \{ _discoveryAgain = false; loadProfilesForDiscovery\(\); \}/);
});

test('with saved settings, the filter keeps people inside the chosen limit', () => {
  // Runs the real settings load and filter against a saved 200 km choice.
  const app = read('script.js');
  const filters = app.slice(app.indexOf('function applyDiscoveryFilters(options'), app.indexOf('// Fresh cards arriving'));
  const ctx = {
    localStorage: { getItem: () => JSON.stringify({ maxDistance: 200, minAge: 18, maxAge: 60 }) },
    isRealUserLoggedIn: () => true, normalizeIntent: (x) => x, profileStack: [], fbAuth: { currentUser: { uid: 'me' } },
  };
  ctx.window = ctx;
  vm.runInNewContext(`
    const DISCOVERY_DEFAULTS = { maxDistance: 50, minAge: 18, maxAge: 50 };
    let settings = { maxDistance: DISCOVERY_DEFAULTS.maxDistance, minAge: 18, maxAge: 50 };
    window.settings = settings;
    const savedSettings = localStorage.getItem('hmbs_settings');
    Object.assign(settings, JSON.parse(savedSettings));
    const currentUser = {};
    window._masterDiscoveryPool = [{ id: 'lagos', age: 27, isRealUser: true, distanceKm: 118 }];
    ${profileDistanceSrc(app)}
    ${filters} }
    applyDiscoveryFilters();
    this.shown = profileStack.map(p => p.id);
  `, ctx);
  assert.deepEqual([...ctx.shown], ['lagos']);
});

test('the phone keeps the people the server added from past the limit, and drops others past it', () => {
  const app = read('script.js');
  const filters = app.slice(app.indexOf('function applyDiscoveryFilters(options'), app.indexOf('// Fresh cards arriving'));
  const ctx = { isRealUserLoggedIn: () => true, normalizeIntent: (x) => x, profileStack: [], fbAuth: { currentUser: { uid: 'me' } } };
  ctx.window = ctx;
  vm.runInNewContext(`
    const DISCOVERY_DEFAULTS = { maxDistance: 50, minAge: 18, maxAge: 50 };
    let settings = { maxDistance: 50, minAge: 18, maxAge: 50 };
    const currentUser = {};
    window._masterDiscoveryPool = [
      { id: 'near', age: 27, isRealUser: true, distanceKm: 9 },
      { id: 'stale', age: 27, isRealUser: true, distanceKm: 300 },
      { id: 'further', age: 27, isRealUser: true, distanceKm: 450, beyondLimit: true },
    ];
    ${profileDistanceSrc(app)}
    ${filters} }
    applyDiscoveryFilters();
    this.shown = profileStack.map(p => p.id);
  `, ctx);
  assert.deepEqual([...ctx.shown], ['near', 'further']);
  assert.match(app, /'distanceApprox', 'beyondLimit'/, 'kept in the saved cards too');
});

function profileDistanceSrc(app) {
  return app.slice(app.indexOf('function profileDistanceKm'), app.indexOf('window.profileDistanceKm'));
}

test('the town typed on a profile is published as its city, so distances work without a phone location', async () => {
  // The app saves the town from sign-up and Edit profile as `location`, not `city`. Only `city`
  // used to be published, so nobody's distance could be worked out and no card showed km.
  const me = fresh('me'), tolu = fresh('tolu');
  store.set('users/' + tolu, { id: tolu, displayName: 'Tolu', age: 26, gender: 'Female', image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d', location: '📍 Ibadan', accountStatus: 'active' });
  const sync = await h.request('POST', '/profiles/sync', {}, asUser(tolu));
  assert.equal(sync.status, 200);
  assert.equal(store.get('public_profiles/' + tolu).city, 'Ibadan');
  store.set('users/' + me, { id: me, location: 'Lagos', interestedIn: 'everyone' });
  const r = await discover(me);
  const card = byId(r)[tolu];
  assert.ok(card, 'shown');
  assert.ok(card.distanceKm > 100 && card.distanceKm < 140, 'Lagos to Ibadan');
  assert.equal(card.distanceApprox, true);
  // Profiles published before this get their city filled in once after the server starts.
  const server = read('webhook-server/index.js');
  assert.match(server, /if \(require\.main === module\) setTimeout\(\(\) => backfillPublicCities\(\)/);
  assert.match(server, /const city = publicCity\(d\.city \|\| d\.location\);/);
});

test('Discover reports how many people it left out and why, as counts only', async () => {
  const me = fresh('me'), seen = fresh('seen'), old = fresh('old'), ok = fresh('ok');
  profile(seen); profile(old, { age: 70 }); profile(ok);
  store.set('swipes/s_' + seen, { fromUserId: me, toUserId: seen, action: 'pass' });
  const r = await discover(me, 'maxAge=50');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.users.map(u => u.id).filter(id => [seen, old, ok].includes(id)), [ok]);
  assert.ok(r.json.why.swiped >= 1);
  assert.ok(r.json.why.age >= 1);
  assert.ok(Object.values(r.json.why).every(v => typeof v === 'number'), 'no ids or names');
});

test('an empty Discover says why: the server could not be reached, a filter hides people, or everyone was seen', () => {
  const app = read('script.js');
  const src = app.slice(app.indexOf('function discoveryEmptyReason'), app.indexOf('window.discoveryEmptyReason'));
  const run = (why, hidden) => {
    const ctx = { isRealUserLoggedIn: () => true, profileStack: [] };
    ctx.window = { _discoveryWhy: why, _discoveryHidden: hidden };
    vm.runInNewContext(src + '; this.r = discoveryEmptyReason();', ctx);
    return ctx.r && ctx.r.title;
  };
  assert.equal(run({ failed: 'error' }, {}), "Couldn't load people");
  assert.equal(run({ failed: 'busy' }, {}), 'Discover is catching its breath');
  assert.equal(run({ swiped: 3 }, { intent: 4 }), 'Your "Looking for" filter hides 4 people');
  assert.equal(run({ swiped: 12 }, {}), "You've liked or passed everyone so far");
  assert.equal(run({}, {}), null);
  const cfg = read('firebase-config.js');
  assert.match(cfg, /window\._discoveryWhy = data\.why && typeof data\.why === 'object' \? data\.why : \{\};/);
});

test('people you passed come back to Discover after a week; people you liked, unmatched or blocked do not', async () => {
  const me = fresh('me');
  const oldPass = fresh('oldpass'), newPass = fresh('newpass'), liked = fresh('liked'), unmatched = fresh('unmatched');
  [oldPass, newPass, liked, unmatched].forEach(id => profile(id));
  const daysAgo = (d) => new Date(Date.now() - d * 24 * 3600 * 1000);
  store.set('swipes/a_' + oldPass, { fromUserId: me, toUserId: oldPass, action: 'pass', timestamp: daysAgo(8) });
  store.set('swipes/b_' + newPass, { fromUserId: me, toUserId: newPass, action: 'pass', timestamp: daysAgo(2) });
  store.set('swipes/c_' + liked, { fromUserId: me, toUserId: liked, action: 'like', timestamp: daysAgo(30) });
  store.set('swipes/d_' + unmatched, { fromUserId: me, toUserId: unmatched, action: 'pass', unmatched: true, createdAt: daysAgo(30) });
  const r = await discover(me);
  const ids = r.json.users.map(u => u.id);
  assert.ok(ids.includes(oldPass), 'passed 8 days ago: back');
  assert.ok(!ids.includes(newPass), 'passed 2 days ago: still hidden');
  assert.ok(!ids.includes(liked), 'liked: hidden');
  assert.ok(!ids.includes(unmatched), 'unmatched: hidden');
  assert.equal(r.json.why.swiped, 3);
});

test('a card that shows a distance keeps it when a later load comes back without one', () => {
  const app = read('script.js');
  const src = app.slice(app.indexOf('function keepKnownDistances'), app.indexOf('window.keepKnownDistances'));
  const ctx = {};
  vm.runInNewContext(src + '; this.f = keepKnownDistances;', ctx);
  const before = [{ id: 'lagos', city: 'Lagos', distanceKm: 111, distanceApprox: true }, { id: 'ibadan', distanceKm: 4 }];
  const fresh = [{ id: 'lagos', city: 'Lagos', isRealUser: true }, { id: 'ibadan', distanceKm: 6 }, { id: 'new', city: 'Abuja' }];
  const out = ctx.f(fresh, before);
  assert.equal(out[0].distanceKm, 111);
  assert.equal(out[0].distanceApprox, true);
  assert.equal(out[1].distanceKm, 6, 'a fresh distance wins');
  assert.equal(out[2].distanceKm, undefined, 'nothing is made up for someone not seen before');
  assert.match(app, /const realUsers = keepKnownDistances\(fresh, /);
});

test('each account on the phone saves its own spot, and Discover loads again once the spot is known', () => {
  const app = read('script.js');
  const send = app.slice(app.indexOf('function sendMyGeoWhenSignedIn'), app.indexOf('function afterPhoneSetup'));
  assert.match(app, /return uid \? 'hmbs_' \+ uid \+ '_geo_sent' : null;/);
  assert.match(send, /localStorage\.getItem\(key\)/);
  assert.match(send, /localStorage\.setItem\(key, /);
  assert.doesNotMatch(send, /localStorage\.(get|set)Item\(GEO_SENT_KEY/, 'the old shared record is only removed');
  const geo = app.slice(app.indexOf('async function initUserGeolocation'), app.indexOf('window.initUserGeolocation'));
  assert.match(geo, /window\._discoverySentGeo === false && missing\) refetchDiscoveryForDistance\(\)/);
  assert.match(geo, /if \(err && err\.code === 1\) \{\s*window\.__myGeo = null;/, 'a slow reading keeps the known spot');
  assert.match(read('firebase-config.js'), /window\._discoverySentGeo = params\.has\('lat'\);/);
});

test('an open full profile gets the distance as soon as it arrives', () => {
  const app = read('script.js');
  const src = app.slice(app.indexOf('function refreshOpenDetailDistance'), app.indexOf('window.refreshOpenDetailDistance'));
  const dist = app.slice(app.indexOf('function getDynamicProfileDistance'), app.indexOf('window.getDynamicProfileDistance'));
  const kids = [];
  const row = { querySelector: () => kids.find(k => k.dataset.distance) || null, appendChild: (k) => kids.push(k) };
  const ctx = {
    appState: { activeDetailProfileId: 'lagos' },
    profileStack: [{ id: 'lagos', isRealUser: true, city: 'Lagos', distanceKm: 111, distanceApprox: true }],
    document: {
      getElementById: (id) => (id === 'detailPillsRow' ? row : null),
      createElement: () => { const el = { dataset: {}, children: [], appendChild(c) { this.children.push(c); } }; return el; },
      createTextNode: (t) => ({ text: t }),
    },
  };
  vm.runInNewContext(dist + src + '; refreshOpenDetailDistance(); refreshOpenDetailDistance();', ctx);
  assert.equal(kids.length, 1, 'added once');
  assert.equal(kids[0].children[0].text, 'About 111 km away');
  assert.match(app, /<div class="detail-pills-row" id="detailPillsRow">/);
  assert.match(app, /if \(typeof refreshOpenDetailDistance === 'function'\) refreshOpenDetailDistance\(\);/);
});
