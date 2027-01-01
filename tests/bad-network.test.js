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

test('a website payment: no answer means wait and ask again, a real no is said, and it is kept until then', async () => {
  const mem = new Map(); let answers = [], done = 0;
  const ctx = vm.createContext({ fbAuth: { currentUser: { uid: 'ada' } }, localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }, setTimeout: (f) => setTimeout(f, 0), appState: {}, completeVipUpgrade: () => { done++; },
    verifyPaymentOnBackend: async () => answers.shift() });
  vm.runInContext("const PAID_REF_KEY = 'hmbs_paid_reference'; let _confirmingPaid = null;" + fn('savePaidReference') + fn('confirmPaidReference'), ctx);
  const later = { success: false, later: true };
  ctx.savePaidReference({ reference: 'R1', tier: 2 });
  answers = [later, later, later]; assert.equal((await ctx.confirmPaidReference([0, 1, 1])).later, true); assert.ok(mem.size, 'still kept');
  ctx.fbAuth.currentUser.uid = 'ben'; assert.deepEqual({ ...(await ctx.confirmPaidReference()) }, { success: false }, 'someone else signed in'); assert.ok(mem.size); ctx.fbAuth.currentUser.uid = 'ada';
  answers = [later, { success: true, level: 'plus' }]; assert.equal((await ctx.confirmPaidReference([0, 1, 1])).success, true); assert.equal(done, 1); assert.equal(ctx.appState.vipLevel, 'plus'); assert.equal(mem.size, 0);
  ctx.savePaidReference({ reference: 'R2', tier: 2 }); answers = [{ success: false, error: 'This payment didn’t go through.' }];
  assert.match((await ctx.confirmPaidReference([0, 1])).error, /didn’t go through/); assert.equal(mem.size, 0);
  const back = vm.createContext({ BACKEND_URL: '', getBackendAuthHeaders: async () => ({}), console: { error() {} }, fetch: async () => { throw new Error('no network'); } }); vm.runInContext(cfn('verifyPaymentOnBackend'), back);
  assert.equal((await back.verifyPaymentOnBackend('R', 1)).later, true);
  back.fetch = async () => ({ status: 503, json: async () => ({ success: false }) }); assert.equal((await back.verifyPaymentOnBackend('R', 1)).later, true);
  back.fetch = async () => ({ status: 400, json: async () => ({ success: false, error: 'No' }) }); assert.deepEqual({ ...(await back.verifyPaymentOnBackend('R', 1)) }, { success: false, error: 'No' });
});

test('Google Play: once paid, no answer from our server is never "couldn’t complete the purchase"', () => {
  const buy = fn('buyWithGooglePlay'), paid = buy.slice(buy.indexOf('Paid. From here on'));
  assert.match(paid, /verifyPlayPurchase\(p\.productId, p\.purchaseToken\)\.catch\(\(\) => null\)/); assert.match(paid, /Payment received\./);
  assert.match(fn('finishPayments'), /if \(_playUnconfirmed\) restorePlayPurchases\(true\)/);
});

const h = createHarness({ port: 3351, env: { PAYSTACK_SECRET_KEY: 'sk_test_x' } });
test.before(() => h.start()); test.after(() => h.stop());
test('server: a payment still going through answers "later", not "failed"', async () => {
  h.reset(); h.state.idTokens['tok-ada'] = { uid: 'ada', email: 'ada@example.com', email_verified: true }; h.state.authUsers.ada = { uid: 'ada', email: 'ada@example.com', disabled: false, emailVerified: true }; h.store.set('users/ada', { email: 'ada@example.com' });
  const ask = () => h.request('POST', '/payment/verify', { reference: 'HMBS_1', tier: 2 }, { Authorization: 'Bearer tok-ada' });
  h.state.paystackVerifyResponse = { status: true, message: 'Verification successful', data: { status: 'ongoing' } }; assert.equal((await ask()).status, 503);
  h.state.paystackVerifyResponse = { status: true, message: 'Verification successful', data: { status: 'abandoned' } };
  const no = await ask(); assert.equal(no.status, 400); assert.match(no.json.error, /didn’t go through/);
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
