/* Release 194: the swipe engine run for real on stand-in cards, photos, and the welcome steps. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('script.js'), html = read('index.html');
const fn = (name) => { const at = js.search(new RegExp(`(async )?function ${name}\\(`)); assert.ok(at > 0, name); return js.slice(at, js.indexOf('\n}', at) + 2); };

function deck() {
  let clock = 1000; const swiped = [];
  const card = { id: 'card_ada', style: {}, _leaving: false, querySelector: () => ({ style: {} }), getBoundingClientRect: () => ({ top: 0, height: 600 }), addEventListener() {} };
  const pageListeners = {};
  const ctx = vm.createContext({ profileStack: [{ id: 'ada' }], appState: { activeCard: card, isDragging: false, currentScreen: 'discovery' }, Date: { now: () => clock }, haptic() {}, playLiquidHeart() {},
    document: { getElementById: () => null, querySelector: () => null, addEventListener: (t, f) => { pageListeners[t] = f; }, removeEventListener: (t) => { delete pageListeners[t]; } },
    doSwipe: (d) => swiped.push(d), superLikeTopCard: () => swiped.push('super') });
  const at = js.indexOf('const SWIPE_FAR = ');
  vm.runInContext(js.slice(at, js.indexOf('// ==========================================================\n// DIALOG FOCUS', at)), ctx);
  const drag = (path_, ms) => { ctx.onDragStart({ touches: [{ clientX: 100, clientY: 300 }] }); path_.forEach(([x, y]) => { clock += ms; ctx.onDragMove({ touches: [{ clientX: 100 + x, clientY: 300 + y }] }); }); };
  return { ctx, card, swiped, drag, pageListeners, wait: (ms) => { clock += ms; }, reset: () => { card._leaving = false; swiped.length = 0; } };
}

test('swipes: far enough or thrown fast enough counts; a slow short drag goes back; up is a Super Like', () => {
  const d = deck();
  const run = (p, ms, pause = 0) => { d.reset(); d.drag(p, ms); d.wait(pause); d.ctx.onDragEnd(); return d.swiped[0] || null; };
  assert.equal(run([[60, 0], [130, 0]], 200), 'right');
  assert.equal(run([[-60, 0], [-130, 0]], 200), 'left');
  assert.equal(run([[30, 0], [60, 2], [90, 3]], 16), 'right', 'a quick 90 px flick');
  assert.equal(run([[-30, 0], [-60, 0], [-90, 0]], 16), 'left');
  assert.equal(run([[30, 0], [60, 0], [90, 0]], 120), null, 'the same distance, slowly');
  assert.equal(run([[30, 0], [60, 0], [90, 0]], 16, 400), null, 'held still before letting go');
  assert.equal(run([[10, -80], [15, -170]], 60), 'super');
  assert.equal(run([[8, 60], [10, 140]], 60), null, 'pulling down does nothing');
  assert.equal(run([[60, 0], [100, 0], [60, 0]], 16), null, 'changed their mind and came back');
});

test('looking through photos never leaves the card stuck: Like works after any number of taps', () => {
  const d = deck();
  // What a tap on a photo runs: the card starts a drag, then the tap ends it itself.
  assert.match(js, /const handleTap = \(zone, dir, e\) => \{[\s\S]{0,400}onDragEnd\(\);/);
  for (let i = 0; i < 5; i++) { d.drag([], 0); d.ctx.onDragEnd(); }
  assert.equal(d.ctx.appState.isDragging, false);
  d.ctx.attachDragListeners(d.card); d.drag([], 0); d.ctx.onDragEnd();
  assert.ok(d.pageListeners.mousemove && d.pageListeners.mouseup, 'the page keeps listening for the mouse');
  d.drag([[80, 0], [140, 0]], 30); d.ctx.onDragCancel();
  assert.equal(d.ctx.appState.isDragging, false);
  assert.deepEqual(d.swiped, [], 'a touch the phone takes over decides nothing');
});

test('letting go never decides about someone else: a refreshed pile or another screen cancels the swipe', () => {
  const d = deck();
  d.drag([[80, 0], [160, 0]], 30); d.ctx.profileStack[0] = { id: 'bola' }; d.ctx.onDragEnd();
  assert.deepEqual(d.swiped, [], 'the pile changed under the finger');
  d.ctx.profileStack[0] = { id: 'ada' };
  d.drag([[80, 0], [160, 0]], 30); d.ctx.appState.activeCard = { ...d.card, _leaving: false }; d.ctx.onDragEnd();
  assert.deepEqual(d.swiped, [], 'a new card took its place');
  d.ctx.appState.activeCard = d.card;
  d.drag([[80, 0], [160, 0]], 30); d.ctx.appState.currentScreen = 'matches'; d.ctx.onDragEnd();
  assert.deepEqual(d.swiped, [], 'they left Discover');
});

test('the sharp photo takes the small one\'s place only where that photo still is', async () => {
  const saved = [], kept = new Map();
  const ctx = vm.createContext({ Map, String, sharpBox: async (m, work) => (work({ get: (k) => ({ result: kept.get(k) }) }) || {}).result, dropSharp: (k) => kept.delete(k), console: { warn() {} }, window: { _backendMediaUpload: true }, fbAuth: { currentUser: { uid: 'ada' } }, firebase: { firestore: { FieldValue: { serverTimestamp: () => 0 } } },
    fbDb: { collection: () => ({ doc: () => ({ set: async (d) => { saved.push(d); } }) }) }, saveToStorage() {}, renderProfileScreen() {}, syncPublicProfileToFirestore: async () => {},
    uploadDirectToCloudinary: async (f) => { if (f === 'bad') throw new Error('network'); ctx.currentUser.photos = ctx.currentUser.photos.filter(p => p !== 'data:removed'); return 'https://res.cloudinary.com/x/' + f; },
    currentUser: { image: 'data:s1', avatar: 'data:s1', photos: ['data:s1', 'data:removed', 'data:s3'] } });
  const at = js.indexOf('const _sharpPhotos = new Map();');
  vm.runInContext(js.slice(at, js.indexOf('async function profilePhotoFrom', at)) + 'let _hostingPhotos = null;' + fn('hostProfilePhotos') + fn('_hostProfilePhotosNow') + '\nthis.sharp = _sharpPhotos; this.go = hostProfilePhotos;', ctx);
  ctx.sharp.set('data:s1', 'one'); ctx.sharp.set('data:removed', 'two');
  await ctx.go();
  assert.deepEqual([...ctx.currentUser.photos], ['https://res.cloudinary.com/x/one', 'data:s3']);
  assert.equal(ctx.currentUser.image, 'https://res.cloudinary.com/x/one');
  assert.equal(saved.length, 1);
  ctx.sharp.set('data:s3', 'bad');
  await ctx.go();
  assert.deepEqual([...ctx.currentUser.photos], ['https://res.cloudinary.com/x/one', 'data:s3'], 'a failed upload keeps the small copy');
  // The app was closed and opened again: the sharp photo kept on the phone still goes up.
  ctx.sharp.clear(); kept.set('data:s3', 'three');
  await ctx.go();
  assert.deepEqual([...ctx.currentUser.photos], ['https://res.cloudinary.com/x/one', 'https://res.cloudinary.com/x/three']);
  assert.equal(kept.size, 0);
});

test('"typing…" leaves even when the person had no status line', () => {
  const status = { textContent: '', dataset: {}, style: {} };
  const box = { appendChild() {}, scrollHeight: 0, scrollTop: 0, clientHeight: 0 };
  const ctx = vm.createContext({ appState: { currentChatId: 'p' }, getUserOnlineStatus: () => ({ isOnline: false, label: '' }), matchedUsers: [], PROFILES_DATA: [], document: { getElementById: (id) => ({ chatPartnerStatus: status, chatMessages: box }[id] || null), createElement: () => ({}) } });
  vm.runInContext(fn('paintChatPartnerStatus') + fn('showTypingIndicator') + fn('removeTypingIndicator'), ctx);
  ctx.showTypingIndicator(); assert.equal(status.textContent, 'typing…');
  ctx.removeTypingIndicator(); assert.equal(status.textContent, '');
});

test('welcome steps: six, with photos third, needed to go on; skipping keeps what was given', () => {
  for (let i = 1; i <= 6; i++) assert.equal(html.split(`id="obStep${i}"`).length, 2, 'step ' + i);
  assert.ok(html.indexOf('id="obPhotoGrid"') > html.indexOf('id="obStep3"') && html.indexOf('id="obPhotoGrid"') < html.indexOf('id="obStep4"'));
  assert.match(fn('obNext'), /fromStep === 3 && !_obState\.photos\.length/);
  assert.match(fn('skipOnboarding'), /return obFinish\(\)/);
});

test('a photo that fails to load never becomes a grey box on a card, and profile uploads are allowed on the server', () => {
  assert.match(fn('buildProfileCard'), /card-initial/);
  assert.match(fn('showCardPhoto'), /addEventListener\('online'/);
  assert.match(read('webhook-server/index.js'), /MEDIA_UPLOAD_ROOTS = new Set\(\[[^\]]*'profile_photos'/);
});

test('your own preview is drawn by the same code as everyone else in Discover', () => {
  const js = require('node:fs').readFileSync(require('node:path').join(__dirname, '../script.js'), 'utf8');
  const body = js.slice(js.indexOf('function myCard('), js.indexOf('function closeProfileCardPreview'));
  assert.match(body, /buildProfileCard\(/);
  assert.match(js.slice(js.indexOf('function fillCardPreview'), js.indexOf('function renderObCard')), /myCard\(/);
  assert.match(js.slice(js.indexOf('function renderObCard')), /fillCardPreview\(/);
});

test('welcome: a save that never answers holds nobody, and is sent again later', async () => {
  const store = {}; let closed = 0;
  const ctx = vm.createContext({ setTimeout: (f) => f(), Promise, console, window: {}, document: { getElementById: () => null }, appState: {}, currentUser: {}, _obState: { interests: [], photos: [] },
    fbAuth: { currentUser: { uid: 'ada' } }, localStorage: { setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }, saveToStorage() {}, obTakePhotos() {},
    saveUserProfileToFirestore: () => new Promise(() => {}), hostProfilePhotos() {}, _obCloseWizard: () => { closed++; }, showScreen() {}, initMainApp() {}, tryShowPwaBanner() {} });
  vm.runInContext(fn('obFinish') + 'this.go = obFinish;', ctx);
  await ctx.go();
  assert.equal(closed, 1); assert.equal(store.hmbs_profile_unsent, 'ada');
  assert.match(fn('sendWhatWasLeft'), /saveUserProfileToFirestore/);
});

test('an unknown profile never opens somebody else\'s, and changing the main photo saves the whole list', () => {
  assert.doesNotMatch(fn('openProfileDetailSheet'), /profile = profileStack\[0\]/);
  const up = fn('handleProfilePhotoUpload');
  assert.ok(up.indexOf('currentUser.photos = [dataUrl') < up.indexOf('saveToStorage()'));
  assert.match(up, /photos: currentUser\.photos/);
});
