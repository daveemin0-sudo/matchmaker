/* Email sign-up from the first step to the finished account, in a real Chrome at phone size, as the
   website and as the Android app:  node tests/browser/sign-up.js
   Firebase and the server are stand-ins written below, so nothing outside is contacted. Every button
   is pressed on the page, and the photo goes through the real framing screen. */
const { site, PORT, sleep, openChrome, openApp, is, failures } = require('./tab-swipe.js');

// Runs in the page: a server that knows one taken username, one taken phone number and one code.
const standIn = (native) => {
  document.documentElement.classList.toggle('is-native-app', native);
  Object.keys(currentUser).forEach((k) => delete currentUser[k]); // the sample guest leaves
  window._signupPhotos = [null, null, null, null, null, null];
  appState.isLoggedIn = false;
  const calls = window.__calls = [], real = window.fetch;
  const answer = (path, b) => ({
    '/usernames/check': () => (b.username === 'taken_one' ? { available: false, code: 'taken', error: 'Taken', suggestions: ['taken_one2'] } : { available: b.username ? true : null, username: b.username, suggestions: ['ade_lagos'] }),
    '/usernames/claim': () => ({ success: true, username: b.username }),
    '/phone/check': () => (b.phone === '+2348010000000' ? { available: false, error: 'This phone number is already used.' } : { available: true }),
    '/phone/claim': () => ({ success: true, phone: b.phone }),
    '/auth/email-code/send': () => ({ success: true, resendAfter: 60 }),
    '/auth/email-code/verify': () => (b.code === '482913' ? { success: true, proof: 'proof-1' } : { success: false, code: 'wrong_code', error: 'That code isn’t right.' }),
    '/auth/email-code/claim': () => ({ success: b.proof === 'proof-1' }),
  }[path] || (() => ({ success: true })))();
  window.fetch = async (url, o = {}) => {
    const u = String(url && url.url || url);
    if (!u.startsWith(BACKEND_URL)) return real(url, o);
    const path = u.slice(BACKEND_URL.length).split('?')[0], body = o.body && typeof o.body === 'string' ? JSON.parse(o.body) : {};
    calls.push([path, body]);
    return new Response(JSON.stringify(answer(path, body)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  window.firebase = { firestore: { FieldValue: { serverTimestamp: () => 'now' } } };
  const nothing = { exists: false, data: () => ({}), docs: [], empty: true, forEach() {} };
  const ref = (path) => new Proxy({
    doc: (id) => ref(`${path}/${id}`), collection: (id) => ref(`${path}/${id}`),
    set: async (data) => { calls.push(['set ' + path, data]); }, update: async () => {}, get: async () => nothing, onSnapshot: () => () => {},
  }, { get: (t, k) => t[k] || (() => ref(path)) });
  fbDb = { collection: (n) => ref(n), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  fbAuth = { currentUser: null, onAuthStateChanged: () => () => {}, createUserWithEmailAndPassword: async (email, password) => {
    calls.push(['account', { email, strong: password.length >= 8 }]);
    fbAuth.currentUser = { uid: 'new-1', email, emailVerified: false, reload: async () => {}, getIdToken: async () => 't', sendEmailVerification: async () => { calls.push(['link', {}]); } };
    return { user: fbAuth.currentUser };
  } };
  _setEmailCodesOn(window.__codes !== false);
  goToSignup();
};

async function signUp(chrome, native, codes) {
  const tag = `${native ? 'Android app' : 'website'}, ${codes ? 'emailed code' : 'no codes'}: `;
  const p = await openApp(chrome, { width: 360, height: 740 });
  await p.run((c) => { window.__codes = c; }, codes);
  await p.run(standIn, native);
  const seen = () => p.run(() => [appState.signupStep, document.getElementById('signupStepCount').textContent, [...document.querySelectorAll('.signup-step.active .auth-error')].map((e) => e.textContent).join('')]);
  const type = (id, v) => p.run((id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, id, v);
  const next = async (ms = 250) => { await p.run(() => document.getElementById('signupCompleteBtn').click()); await sleep(ms); };
  const tap = (sel) => p.run((s) => document.querySelector(s).click(), sel);
  const until = async (f) => { for (let i = 0; i < 60 && !(await p.run(`async () => Boolean(await (${f})())`)); i++) await sleep(100); await sleep(150); };
  const step = async (what, n, error = '') => { const [at, count, err] = await seen(); is(tag + what, [at, count, err], [n, n === 8 ? 'Confirm email' : `Step ${n} of 7`, error]); };
  const shot = (n) => p.shot(`sign-up-${native ? 'app' : 'web'}-${n}`);

  await step('starts on the name', 1); await shot(1);
  await type('signupName', 'Ade'); await type('signupUsername', 'ade_lagos'); await type('signupAge', '17'); await next();
  await step('17 is refused', 1, 'Enter an age from 18 to 99.');
  await type('signupAge', '24'); await type('signupUsername', 'taken_one'); await next(900);
  await step('a taken username is refused', 1, 'That username is taken. Tap a free one below, or try another.');
  await type('signupUsername', 'ade_lagos'); await next(900);
  await step('then who they are', 2);
  await next(); await step('nothing is chosen for them', 2, 'Please choose how you identify.');
  await tap('.gender-option'); is(tag + 'choosing clears the red line', (await seen())[2], '');
  await next(); await step('who they want to meet is asked', 2, 'Choose who you want to meet.');
  await tap('.meet-option[data-val="women"]'); await shot(2); await next();
  await step('photos', 3); await next(); await step('a photo is needed', 3, 'Add your main photo to continue. Every profile needs a real photo.');
  await p.run(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#7a4a2b'; x.fillRect(0, 0, 900, 1200);
    const file = new File([await new Promise((r) => c.toBlob(r, 'image/jpeg'))], 'me.jpg', { type: 'image/jpeg' });
    const box = document.getElementById('signupPhotoFile'), dt = new DataTransfer(); dt.items.add(file); triggerPhotoSlot(0); box.files = dt.files; box.dispatchEvent(new Event('change'));
  });
  await until(() => document.querySelector('.pf-overlay [data-act="use"]')); await tap('.pf-overlay [data-act="use"]');
  await until(() => document.querySelector('#signupSlot0.filled'));
  is(tag + 'the photo is in its place', await p.run(() => [document.getElementById('signupSlot0').classList.contains('filled'), /^data:image/.test(currentUser.image || '')]), [true, true]);
  await step('and the red line is gone', 3); await shot(3); await next();
  await step('what they are looking for', 4); await next(); await step('has to be chosen', 4, 'Choose what you’re looking for.');
  await tap('.signup-intent-pill[data-intent="relationship"]'); await next();
  await step('interests', 5); await tap('#signupScreen .interest-tags-grid button'); await next();
  await step('bio', 6); await type('signupBio', 'Hi'); await next(); await step('a bio has 10 letters or more', 6, 'Write a short bio of at least 10 characters.');
  await type('signupBio', 'Good food and gist'); await type('signupLocation', 'Yaba, Lagos'); await sleep(200);
  is(tag + 'their card shows what they wrote', await p.run(() => ['.mc-name', '.card-meta', '.card-bio'].map((s) => document.querySelector('#signupCard ' + s).textContent)), ['Ade', 'Yaba · Serious relationship', 'Good food and gist']);
  await shot(6); await next(); await step('the login comes last', 7);
  is(tag + 'the button says what it does', await p.run(() => document.getElementById('signupCompleteBtn').textContent), codes ? 'Send code' : 'Create account');
  await p.run(() => { prevSignupStep(); prevSignupStep(); }); is(tag + 'going back keeps the answers', await p.run(() => [appState.signupStep, document.getElementById('signupBio').value, appState.signupInterests.length]), [5, 'Good food and gist', 1]);
  await next(); await next(); await step('and forward again', 7);
  is(tag + 'typing is never interrupted when the server answers', await p.run((c) => { document.getElementById('signupEmail').focus(); _setEmailCodesOn(c); return document.activeElement.id; }, codes), 'signupEmail');
  await type('signupEmail', 'ade@example.com'); await type('signupPassword', 'weak'); await next();
  await step('a weak password is refused', 7, 'Use 8+ characters with a capital letter, a number and a symbol.');
  await type('signupPassword', 'Good-Pass-1'); await type('signupConfirmPassword', 'Good-Pass-2'); await next();
  await step('two different passwords are refused', 7, 'The two passwords don’t match. Type the same password in both boxes.');
  await type('signupConfirmPassword', 'Good-Pass-1'); await type('signupPhone', '8010000000'); await next(500);
  await step('a phone number on another account is refused', 7, 'This phone number is already used.');
  is(tag + 'no account yet', await p.run(() => window.__calls.filter(([c]) => c === 'account').length), 0);
  await type('signupPhone', '8012345678'); await shot(7); await next(600);
  if (codes) {
    await step('the code goes out', 8); await shot(8);
    await type('signupCodeInput', '111111'); await sleep(500);
    await step('a wrong code is refused', 8, 'That code isn’t right.');
    is(tag + 'still no account', await p.run(() => window.__calls.filter(([c]) => c === 'account').length), 0);
    await sleep(1200); // the box waits a moment before it sends another code by itself
    await type('signupCodeInput', '482913');
  }
  await until(() => appState.currentScreen === 'signupSuccess');
  const done = await p.run(() => {
    const c = window.__calls, one = (n) => (c.find(([k]) => k === n) || [])[1], saved = one('set users/new-1') || {};
    return { screen: appState.currentScreen, account: one('account'), proof: (one('/auth/email-code/claim') || {}).proof || '', link: Boolean(one('link')), username: (one('/usernames/claim') || {}).username, phone: (one('/phone/claim') || {}).phone,
      saved: { name: saved.name, age: saved.age, gender: saved.gender, interestedIn: saved.interestedIn, intent: saved.intent, interests: saved.interests, bio: saved.bio, location: saved.location, photos: (saved.photos || []).length } };
  });
  is(tag + 'the account is made with every answer', done, {
    screen: 'signupSuccess', account: { email: 'ade@example.com', strong: true }, proof: codes ? 'proof-1' : '', link: !codes, username: 'ade_lagos', phone: '+2348012345678',
    saved: { name: 'Ade', age: 24, gender: 'Male', interestedIn: 'women', intent: 'relationship', interests: ['Music 🎵'], bio: 'Good food and gist', location: 'Yaba, Lagos', photos: 1 },
  });
  is(tag + 'no errors on the page', p.errors, []);
}

async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome();
  try { await signUp(chrome, false, true); await signUp(chrome, true, true); await signUp(chrome, true, false); } finally { chrome.close(); site.close(); }
  console.log(failures() ? `${failures()} failed` : 'all passed');
  process.exit(failures() ? 1 : 0);
}
main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
