/* Dec 19 fixes from testing on a phone:
   1. Profile: the page took the width of its content (narrow on a short profile, wider than
      the phone with a long photo strip). Now always the full width.
   2. Discover: every person in the pile was a full-screen card on its own graphics layer;
      phones ran out of graphics memory and drew cards half, over each other. Now 3 at most,
      kept between swipes, and one swipe per card.
   3. Email code at sign-up: the account record is written before the code is handed back
      (the red error), the checks before sending run side by side, Termii can't hang the send,
      and a code pasted with the email's words around it still works. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHarness } = require('./helpers/backend-harness');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const js = read('script.js');
function pick(src, name) {
  const at = src.indexOf(`function ${name}(`);
  assert.ok(at >= 0, `${name} exists`);
  let i = src.indexOf(') {', at) + 2, depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) break;
  }
  const start = src.lastIndexOf('\n', at) + 1;
  return src.slice(start, i + 1);
}

// ---------- 1. Profile width ----------
test('the Profile column always takes the full width of the screen', () => {
  const css = read('css/account.css');
  assert.match(css, /#profileScreen > \.acct \{[^}]*align-self: stretch;[^}]*width: 100%;[^}]*min-width: 0;/);
  // The centring rules that caused it are still there, so the override is what keeps it wide.
  assert.match(read('style.css'), /#profileScreen\.active \{[^}]*align-items: center !important;/);
});

// ---------- 2. Discover cards ----------
function fakeDom() {
  class El {
    constructor(cls = '') { this.className = cls; this.children = []; this.parent = null; this.style = {}; this.attrs = {}; this.classList = { add: (c) => { if (!this.className.split(' ').includes(c)) this.className += ' ' + c; }, remove: (c) => { this.className = this.className.split(' ').filter(x => x !== c).join(' '); } }; }
    get parentNode() { return this.parent; }
    remove() { if (this.parent) { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; } }
    insertBefore(el, ref) { el.remove(); const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(el); else this.children.splice(i, 0, el); el.parent = this; return el; }
    appendChild(el) { return this.insertBefore(el, null); }
    querySelectorAll(sel) { return this.children.filter(c => sel === '.profile-card' ? c.className.split(' ').includes('profile-card') : false); }
    setAttribute(k, v) { this.attrs[k] = v; }
    removeAttribute(k) { delete this.attrs[k]; }
    set innerHTML(v) { if (v === '') [...this.children].forEach(c => c.remove()); }
  }
  return { El };
}
function discoverContext(people) {
  const { El } = fakeDom();
  const stack = new El('card-stack');
  let built = 0;
  const ctx = {
    profileStack: people.slice(),
    appState: {},
    document: { getElementById: (id) => (id === 'cardStack' ? stack : null) },
    motionAllowed: () => false,
    renderDiscoverEmptyNext() {},
    handOffSkeletons() {},
    attachDragListeners() {},
    mediaUrl: (u) => u,
    Image: class { decode() { return Promise.resolve(); } },
    buildProfileCard(p) { built++; const c = new El('profile-card'); c.id = 'card_' + p.id; return c; },
    renderTodayTopPick() {},
  };
  vm.createContext(ctx);
  vm.runInContext(['const CARDS_ON_PAGE = 3;', pick(js, 'renderCardStack'), pick(js, 'cardSignature'), 'const _discoverPreloaded = new Map();', pick(js, 'preloadDiscoverPhotos'),
    'this.renderCardStack = renderCardStack;'].join('\n'), ctx);
  return { ctx, stack, built: () => built };
}
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, photos: ['https://x/' + i + '.jpg'] }));

test('Discover draws 3 cards at most, however many people are waiting', () => {
  const { ctx, stack } = discoverContext(people(25));
  ctx.renderCardStack();
  assert.equal(stack.children.length, 3);
  // Last in the page is on top, and it is the first person.
  assert.equal(stack.children[2]._profileId, 'p0');
  assert.equal(ctx.appState.activeCard, stack.children[2]);
  assert.match(stack.children[2].className, /\bis-top\b/);
  assert.doesNotMatch(stack.children[1].className, /\bis-top\b/);
});

test('after a swipe the cards behind are kept (their photo is already drawn), and one new one is made', () => {
  const { ctx, stack, built } = discoverContext(people(10));
  ctx.renderCardStack();
  const second = stack.children[1];
  assert.equal(built(), 3);
  stack.children[2]._swiped = true;
  ctx.profileStack.shift();
  ctx.renderCardStack();
  assert.equal(built(), 4, 'only the newly shown card is built');
  assert.equal(stack.children[2], second, 'the card behind moved up; same element');
  assert.equal(stack.children[2]._profileId, 'p1');
  assert.equal(stack.children.length, 3);
});

test('a saved card without a photo is drawn again when the fresh profile with the photo arrives', () => {
  // Discover first shows saved cards; they keep only web photo links, so a card can start
  // without its photo. Keeping that card after the fresh profile came left it grey for good.
  const { ctx, stack, built } = discoverContext([{ id: 'ada', name: 'Ada', photos: [] }, ...people(3)]);
  ctx.renderCardStack();
  const first = stack.children[2];
  assert.equal(first._profileId, 'ada');
  ctx.profileStack = [{ id: 'ada', name: 'Ada', photos: ['https://x/ada.jpg'] }, ...people(3)];
  const before = built();
  ctx.renderCardStack();
  assert.notEqual(stack.children[2], first, 'the photo-less card was replaced');
  assert.equal(stack.children[2]._profileId, 'ada');
  assert.equal(built(), before + 1, 'only that card was drawn again');
  assert.equal(stack.children.length, 3);
});

test('the top card is not swapped while it is flying off', () => {
  const { ctx, stack } = discoverContext([{ id: 'ada', name: 'Ada', photos: [] }, ...people(3)]);
  ctx.renderCardStack();
  const first = stack.children[2];
  first._leaving = true;
  ctx.profileStack = [{ id: 'ada', name: 'Ada', photos: ['https://x/ada.jpg'] }, ...people(3)];
  ctx.renderCardStack();
  assert.equal(stack.children[2], first);
});

test('only the top card gets its own graphics layer and a shadow', () => {
  const css = read('css/discovery.css');
  const base = css.slice(css.indexOf('.profile-card {'), css.indexOf('}', css.indexOf('.profile-card {')));
  assert.doesNotMatch(base, /will-change/);
  assert.match(css, /\.profile-card\.is-top \{ will-change: transform; \}/);
  assert.match(css, /\.profile-card:not\(\.is-top\) \{ box-shadow: none !important; \}/);
});

test('one swipe per card: a second tap or drag while it flies off does nothing', () => {
  assert.match(pick(js, 'triggerManualSwipe'), /appState\.activeCard\._leaving \|\| appState\.isDragging\) return;\s*appState\.activeCard\._leaving = true;/);
  assert.match(pick(js, 'onDragStart'), /if \(!appState\.activeCard \|\| appState\.activeCard\._leaving\) return;/);
  const ds = pick(js, 'doSwipe');
  assert.match(ds, /if \(swipedCard\._swiped\) return;/);
  // The person this swipe was for is the one taken off, even if the pile changed meanwhile.
  assert.match(ds, /profileStack\.findIndex\(p => p && p\.id === profile\.id\)/);
  assert.doesNotMatch(ds, /profileStack\.shift\(\)/);
});

// ---------- 3. Email code ----------
test('a code pasted with the email words around it still fills the box and sends', () => {
  const ctx = { setTimeout };
  vm.createContext(ctx);
  vm.runInContext(pick(js, 'onEmailCodeInput') + '\nthis.f = onEmailCodeInput;', ctx);
  const run = (value) => {
    let sent = 0;
    const input = { value, removeAttribute() {} };
    ctx.f(input, () => { sent++; });
    return { value: input.value, sent };
  };
  assert.deepEqual(run('Your Hook Me by Sam code is 482913. It works for 10 minutes.'), { value: '482913', sent: 1 });
  assert.deepEqual(run('482 913'), { value: '482913', sent: 1 });
  assert.deepEqual(run('48'), { value: '48', sent: 0 });
  // The boxes no longer cut a pasted line to its first 6 characters.
  const html = read('index.html');
  assert.doesNotMatch(html, /id="signupCodeInput"[^>]*maxlength/);
  assert.doesNotMatch(html, /id="emailCodeModalInput"[^>]*maxlength/);
  assert.match(html, /pasteEmailCode\('signupCodeInput', nextSignupStep\)/);
  assert.match(html, /pasteEmailCode\('emailCodeModalInput', submitEmailCodeModal\)/);
});

test('after the code, the phone number is not checked a second time, and the button says what is happening', () => {
  const cs = pick(js, 'completeSignup');
  assert.match(cs, /appState\.signupPhoneChecked === '\+234' \+ phone/);
  assert.match(cs, /sendingCode \? 'Sending code…' : 'Creating account…'/);
  assert.match(cs, /'Setting up your profile…'/);
  // Publishing the profile, saving the phone number and saving the username go at the same time.
  assert.match(cs, /await Promise\.all\(\[publish, phoneSave, usernameSave\]\)/);
});

test('once the account exists, a later step failing never sends the person back to the form', () => {
  const cs = pick(js, 'completeSignup');
  const after = cs.slice(cs.indexOf('From here the account exists'));
  assert.doesNotMatch(after, /signupStep = 4/);
  assert.doesNotMatch(after, /err\.message/);
});

test('the new account record falls back to a merge without server-only fields if it already exists', async () => {
  const writes = [];
  let first = true;
  const ctx = {
    fbDb: { collection: () => ({ doc: () => ({ set: async (data, opts) => {
      writes.push({ data, opts });
      if (first) { first = false; const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
    } }) }) }
  };
  vm.createContext(ctx);
  vm.runInContext(pick(js, 'saveNewUserRecord') + '\nthis.f = saveNewUserRecord;', ctx);
  await ctx.f('u1', { name: 'Ada', isVip: false, phoneVerified: false, photos: ['a'] });
  assert.equal(writes.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(writes[1])), { data: { name: 'Ada', photos: ['a'] }, opts: { merge: true } });
});

// The server: real file, stubbed Firebase and Termii.
const h = createHarness({ port: 3271, env: { TERMII_API_KEY: 'termii_test_key', TERMII_EMAIL_CONFIG_ID: 'cfg-123' } });
const { store, state } = h;
test.before(() => h.start());
test.beforeEach(() => { h.reset(); store.set('app_config/email_codes', { since: { toMillis: () => Date.parse('2026-12-18T12:00:00Z') } }); });
test.after(() => h.stop());
let ip = 0;
const send = (email) => h.request('POST', '/auth/email-code/send', { email }, { 'X-Forwarded-For': `10.19.0.${++ip}` });

test('server: a code that Termii could not send leaves the earlier code as it was', async () => {
  const first = await send('ada@example.com');
  assert.equal(first.status, 200);
  const key = [...store.keys()].find(k => k.startsWith('email_codes/'));
  const before = JSON.stringify(store.get(key));
  // A minute later Termii fails.
  const saved = store.get(key);
  saved.sentAt = { toMillis: () => Date.now() - 2 * 60 * 1000 };
  store.set(key, saved);
  const beforeRetry = JSON.stringify(store.get(key));
  state.termiiEmail = { status: 500, json: { message: 'down' } };
  const again = await send('ada@example.com');
  assert.equal(again.status, 502);
  assert.equal(JSON.stringify(store.get(key)), beforeRetry, 'put back as it was');
  assert.notEqual(before, '');
});

test('server: an email that already has an account is refused without sending anything', async () => {
  state.authUsers.bob = { uid: 'bob', email: 'bob@example.com', emailVerified: true, disabled: false, providerData: [{ providerId: 'password' }], metadata: { creationTime: new Date().toUTCString() } };
  const res = await send('bob@example.com');
  assert.equal(res.status, 409);
  assert.equal(res.json.code, 'email_in_use');
  assert.equal(state.fetchBodies.filter(b => b.url.includes('/api/email/otp/send')).length, 0);
});

test('server: Termii gets a time limit, and the checks before sending run side by side', () => {
  const src = read('webhook-server/index.js');
  assert.match(src, /signal: AbortSignal\.timeout\(EMAIL_SEND_TIMEOUT_MS\)/);
  const fn = pick(src, 'sendEmailCode');
  assert.match(fn, /await Promise\.all\(\[\s*mustBeNew/);
  assert.match(fn, /await Promise\.all\(\[deliverCode\('email', email, code\), saved\]\)/);
});
