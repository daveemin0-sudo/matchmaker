/* Release 213: the app opens without a network, a payment that went through is never called failed,
   chats survive a full phone, pictures come back with the network, and less is downloaded first. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('script.js'), cfg = read('firebase-config.js'), sw = read('sw.js'), html = read('index.html');
const fnOf = (src) => (name) => { const at = src.search(new RegExp(`(async )?function ${name}\\(`)); assert.ok(at >= 0, name); return src.slice(at, src.indexOf('\n}', at) + 2) + '\n'; };
const fn = fnOf(app), cfn = fnOf(cfg);

const NEW_PHONE = 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Version/4.0 Chrome/130.0 Mobile Safari/537.36';
async function open(ua, network, saved = 'saved page', at = 'https://x/') {
  const on = {}; let answer = 'the WebView loads it itself';
  const scope = { addEventListener: (t, f) => { on[t] = f; }, navigator: { userAgent: ua }, location: { origin: 'https://x' }, skipWaiting() {}, clients: {} };
  const ctx = { self: scope, caches: { match: async () => saved, open: async () => ({}) }, fetch: network, setTimeout: (f, ms, v) => setTimeout(f, ms / 100, v), clearTimeout, URL, console,
    Request: class { constructor(u) { this.url = 'https://x' + u; } } };
  vm.runInNewContext(sw, ctx);
  on.fetch({ request: { method: 'GET', mode: 'navigate', url: at }, respondWith: (p) => { answer = p; }, waitUntil() {} });
  return answer;
}

test('Android app: the network’s page first, the saved one with no network or a dead one', async () => {
  const down = async () => { throw new Error('offline'); }, slow = () => new Promise(r => setTimeout(r, 400, { status: 200, from: 'late' }));
  const page = { status: 200 };
  assert.equal(await open(NEW_PHONE, async () => page), page);
  assert.equal(await open(NEW_PHONE, down), 'saved page'); assert.equal(await open(NEW_PHONE, slow), 'saved page');
  assert.equal(await open(NEW_PHONE, async () => ({ status: 503 })), 'saved page');
  assert.equal((await open(NEW_PHONE, slow, null)).from, 'late', 'nothing saved yet: keep waiting');
  await assert.rejects(open(NEW_PHONE, down, null), /offline/, 'the app then shows its own offline page');
  assert.equal(await open(NEW_PHONE.replace('130', '91'), down), 'the WebView loads it itself', 'an old WebView gets its link from the download');
  assert.equal(await open(NEW_PHONE, down, 'saved page', 'https://x/terms'), 'the WebView loads it itself');
  const on = {}, kept = []; let job;
  const install = async (bad) => { kept.length = 0; vm.runInNewContext(sw, { self: { addEventListener: (t, f) => { on[t] = f; }, navigator: { userAgent: NEW_PHONE }, location: { origin: 'https://x' }, skipWaiting() {}, clients: {} }, caches: { open: async () => ({ put: async (u) => kept.push(u) }) }, Request: class { constructor(u) { this.url = u; } }, fetch: async (r) => ({ ok: !r.url.startsWith(bad) }), console, URL }); on.install({ waitUntil: (p) => { job = p; } }); return job; };
  await install('/stickers.js'); assert.ok(kept.includes('/')); await assert.rejects(install('/script.js'), /missing/, 'never a saved page without its code');
  assert.match(sw, /const SHELL = IN_APP && !APP_PAGE_CAN_BE_SAVED \?/);
});

test('Android app: a page that lost its link to the phone goes back to downloading, once', async () => {
  const code = app.slice(app.indexOf('function appLinkLost()'), app.indexOf('(function keepAppOnPhone()'));
  const run = async (Capacitor, before = {}, ua = NEW_PHONE) => {
    const mem = new Map(Object.entries(before)); let reloads = 0, gone = 0;
    vm.runInNewContext(code, { window: { Capacitor }, navigator: { userAgent: ua, onLine: true, serviceWorker: { getRegistrations: async () => [{ unregister: async () => { gone++; } }] } }, location: { reload: () => { reloads++; } },
      localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) } });
    await new Promise(r => setTimeout(r, 5)); return { reloads, gone, mem };
  };
  assert.equal((await run({})).mem.get('hmbs_in_app'), '1');
  assert.deepEqual((({ reloads, gone }) => [reloads, gone])(await run(undefined, { hmbs_in_app: '1' })), [1, 1]);
  assert.equal((await run(undefined, { hmbs_in_app: '1', hmbs_app_link_lost: '1' })).reloads, 0, 'never again and again');
  assert.equal((await run(undefined)).reloads, 0, 'another app’s browser');
});

test('a website payment: no answer means wait and ask again, a real no is said, and each payment is kept until then', async () => {
  const mem = new Map(); let answers = {}, done = 0, full = false, timers = [], said = [];
  const ctx = vm.createContext({ fbAuth: { currentUser: { uid: 'ada' } }, localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); mem.set(k, v); } }, clearTimeout() {},
    setTimeout: (f, ms) => { if (ms < 100) return setTimeout(f, 0); timers.push(ms); }, appState: {}, completeVipUpgrade: () => { done++; }, showToast: (m) => said.push(m), restorePlayPurchases() {}, document: { visibilityState: 'visible', addEventListener() {} }, window: { addEventListener() {} },
    verifyPaymentOnBackend: async (ref) => answers[ref].shift() });
  const at = app.indexOf("const PAID_KEY = "), end = app.indexOf('// ---------- Google Play billing (the Play Store app)', at);
  vm.runInContext('let _playUnconfirmed = false;' + app.slice(at, end), ctx);
  const later = { success: false, later: true }, kept = () => JSON.parse(mem.get('hmbs_paid_references') || '[]').map(p => p.reference);
  answers = { R1: [later, later, later], R2: [{ success: true, level: 'plus' }] };
  const one = ctx.confirmPaid(ctx.addPaidReference('R1', 2), [0, 1, 1]), two = ctx.confirmPaid(ctx.addPaidReference('R2', 1), [0]);
  assert.equal((await two).success, true); assert.equal((await one).later, true); assert.deepEqual(kept(), ['R1'], 'the second payment didn’t wipe the first'); assert.equal(done, 1); assert.equal(ctx.appState.vipLevel, 'plus');
  ctx.fbAuth.currentUser.uid = 'ben'; await ctx.finishPayments(); assert.equal((await ctx.confirmPaid({ reference: 'R1', uid: 'ada' })).later, true); assert.deepEqual(kept(), ['R1'], 'never asked as someone else'); ctx.fbAuth.currentUser.uid = 'ada';
  answers.R1 = [later]; await ctx.finishPayments(); assert.deepEqual(timers, [30000], 'and asked again by itself');
  answers.R1 = [{ success: false, error: 'This payment didn’t go through.' }]; await ctx.finishPayments(); assert.match(said.pop(), /didn’t go through\. If you were charged/); assert.deepEqual(kept(), []);
  full = true; answers.R3 = [{ success: true }]; assert.equal((await ctx.confirmPaid(ctx.addPaidReference('R3', 1))).success, true, 'a full phone still asks');
  const back = vm.createContext({ BACKEND_URL: '', getBackendAuthHeaders: async () => ({}), console: { error() {} }, fetch: async () => { throw new Error('no network'); } }); vm.runInContext(cfn('verifyPaymentOnBackend'), back);
  assert.equal((await back.verifyPaymentOnBackend('R', 1)).later, true);
  for (const status of [503, 429, 401]) { back.fetch = async () => ({ status, json: async () => ({ success: false }) }); assert.equal((await back.verifyPaymentOnBackend('R', 1)).later, true, String(status)); }
  back.fetch = async () => ({ status: 400, json: async () => ({ success: false, error: 'No' }) }); assert.deepEqual({ ...(await back.verifyPaymentOnBackend('R', 1)) }, { success: false, error: 'No' });
});

test('Google Play: once paid, no answer from our server is never "couldn’t complete the purchase"', () => {
  const buy = fn('buyWithGooglePlay'), paid = buy.slice(buy.indexOf('Paid. From here on'));
  assert.match(paid, /verifyPlayPurchase\(p\.productId, p\.purchaseToken\)\.catch\(\(\) => null\)/); assert.match(paid, /Payment received\./);
  const ctx = vm.createContext({}); vm.runInContext(fn('playSaidNo'), ctx);
  for (const no of [{ status: 403 }, { status: 400 }, { status: 200, state: 'REFUNDED' }]) assert.equal(ctx.playSaidNo(no), true, JSON.stringify(no));
  for (const wait of [null, {}, { status: 502 }, { status: 401 }, { status: 200, success: true }, { status: 200, state: 'SUBSCRIPTION_STATE_PENDING' }]) assert.equal(ctx.playSaidNo(wait), false, JSON.stringify(wait));
});

const h = createHarness({ port: 3351, env: { PAYSTACK_SECRET_KEY: 'sk_test_x' } });
test.before(() => h.start()); test.after(() => h.stop());
test('server: a payment still going through answers "later", not "failed"', async () => {
  h.reset(); h.state.idTokens['tok-ada'] = { uid: 'ada', email: 'ada@example.com', email_verified: true }; h.state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false, emailVerified: true }; h.store.set('users/ada', { email: 'ada@example.com' });
  const ask = () => h.request('POST', '/payment/verify', { reference: 'HMBS_1', tier: 2 }, { Authorization: 'Bearer tok-ada' });
  h.state.paystackVerifyResponse = { status: true, message: 'Verification successful', data: { status: 'ongoing' } }; assert.equal((await ask()).status, 503);
  h.state.paystackVerifyResponse = { status: true, message: 'Verification successful', data: { status: 'abandoned' } };
  const no = await ask(); assert.equal(no.status, 400); assert.match(no.json.error, /didn’t go through/);
  // Paid, and the database fails while it is being written down.
  h.state.paystackVerifyResponse = { status: true, data: { status: 'success', amount: 1, currency: 'NGN', customer: { email: 'ada@example.com' } } };
  assert.equal((await ask()).status, 400, 'the wrong amount is a clear no');
  const run = h.db.runTransaction; h.db.runTransaction = async () => { throw new Error('14 UNAVAILABLE'); };
  const plan = /2:\s*\{[^}]*?amount\w*:\s*(\d+)/.exec(read('webhook-server/index.js')); h.state.paystackVerifyResponse.data.amount = plan ? Number(plan[1]) * 100 : 0; assert.ok(plan);
  const broken = await ask(); h.db.runTransaction = run; assert.equal(broken.status, 503); assert.doesNotMatch(broken.json.error, /UNAVAILABLE/);
});

test('a full phone: chats are saved lighter under the right name, with links and details kept', () => {
  const mem = new Map(); let room = 900;
  const ctx = vm.createContext({ window: { __convosLoadedFor: 'ada' }, console: { warn() {} }, appState: {}, settings: {}, currentUser: {}, matchedUsers: [], blockedUsers: [], fbAuth: { currentUser: { uid: 'ada' } },
    getScopedStorageKey: (k, u) => `hmbs_${u}_${k}`, persistToIndexedDB() {}, conversations: { ben: { lastReadTimestamp: 5, messages: Array.from({ length: 30 }, (_, i) => ({ id: 'm' + i, text: 'hey', imageUrl: i === 29 ? 'https://x/p.jpg' : '', audioUrl: i === 28 ? 'data:audio/webm;base64,' + 'A'.repeat(600) : '', replyTo: { id: 'q' } })) } },
    localStorage: { getItem: () => null, setItem: (k, v) => { if (k.includes('convos') && v.length > room) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, v); } } });
  vm.runInContext(fn('saveToStorage'), ctx); ctx.saveToStorage();
  const kept = JSON.parse(mem.get('hmbs_ada_convos')).ben; assert.equal(kept.lastReadTimestamp, 5); assert.equal(kept.messages.length, 5);
  assert.equal(kept.messages[4].imageUrl, 'https://x/p.jpg'); assert.equal(kept.messages[3].audioUrl, ''); assert.deepEqual(kept.messages[4].replyTo, { id: 'q' });
});

test('pictures lost to the network come back with it, and the first visit downloads less', () => {
  const heard = {}; const imgs = []; const el = (src) => { const c = new Set(); return { tagName: 'IMG', src, dataset: {}, classList: { add: x => c.add(x), remove: x => c.delete(x), has: x => c.has(x) } }; };
  const at = app.indexOf('const BROKEN_IMG_PLACEHOLDER'), end = app.indexOf('}, 1500));\n', at) + 11;
  vm.runInNewContext(app.slice(at, end), { encodeURIComponent, setTimeout: (f) => f(), window: { addEventListener: (t, f) => { heard[t] = f; } }, document: { addEventListener: (t, f) => { heard[t] = f; }, querySelectorAll: () => imgs.filter(i => i.dataset.was) } });
  const a = el('https://x/a.jpg'), b = el('https://x/b.jpg'); imgs.push(a, b); heard.error({ target: a }); heard.error({ target: b }); assert.match(a.src, /^data:/);
  b.src = 'https://x/new.jpg'; heard.online(); assert.equal(a.src, 'https://x/a.jpg'); assert.equal(a.classList.has('img-fallback'), false); assert.equal(b.src, 'https://x/new.jpg');
  heard.error({ target: a }); assert.match(a.src, /^data:/, 'still missing: the placeholder again');
  assert.doesNotMatch(html, /rel="preload"[^>]*plus-jakarta|firebase-(messaging|storage)-compat/); assert.match(cfg, /loadFirebasePart\('messaging'\)/); assert.match(cfg, /loadFirebasePart\('storage'\)/);
});
