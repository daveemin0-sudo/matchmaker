/* Static guards for frontend bugs that were reproduced in headless Chromium.
 * They only check the fix is still present in source; the real reproduction
 * (document-load counter across a fresh first login, hero vs card geometry at
 * 390x844 / 360x640 / 430x932) was done in a browser, see the commit messages. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');

test('an app update never reloads the page (no double load); the app opens from the phone and updates in the background', () => {
  const html = read('index.html');
  assert.doesNotMatch(html + read('script.js'), /addEventListener\('controllerchange'/);
  assert.doesNotMatch(read('script.js'), /location\.reload\(\); return; \}/);
  const sw = read('sw.js');
  assert.match(sw, /e\.respondWith\(staleWhileRevalidate\(new Request\("\/"\), e\)\)/, 'the page: saved copy at once, refreshed in the background');
  assert.match(sw, /if \(req\.mode === "navigate" && IN_APP\) return;/, 'in the Android app the page comes from the network, so Capacitor can add its bridge');
  assert.match(sw, /const IN_APP = \/; wv\\\)\/\.test/);
  assert.match(sw, /url\.pathname === "\/" \|\| url\.pathname === "\/index\.html"/, 'other pages (admin, delete account, legal) are not replaced by the app');
  assert.match(sw, /\.map\(p => \(p === "\/" \? p : `\$\{p\}\?v=\$\{V\}`\)\)/, 'the shell is saved under the exact addresses the page asks for');
  assert.match(read('script.js'), /navigator\.serviceWorker\.register\('\/sw\.js', \{ updateViaCache: 'none' \}\)/, 'registered for everyone, in the app too');
  assert.doesNotMatch(html, /js\.paystack\.co/, 'Paystack loads only when someone is about to pay');
  const v = JSON.parse(read('vercel.json'));
  const rule = (src) => v.headers.find(h => h.source === src)?.headers.find(x => x.key === 'Cache-Control')?.value;
  assert.equal(rule('/(sw|firebase-messaging-sw)\\.js'), 'no-cache');
  assert.match(rule('/css/(.*)'), /immutable/);
});

test('auth screens scroll inside the screen so the form is never clipped on short phones', () => {
  const css = read('css/auth.css');
  const rule = css.match(/\.auth-screen \{[\s\S]*?\}/);
  assert.ok(rule, '.auth-screen rule not found in css/auth.css');
  assert.match(rule[0], /overflow-y:\s*auto/);
});

test('sign-up: terms/privacy are real buttons that open the legal modals, and the last step says "Create account"', () => {
  const html = read('index.html');
  assert.match(html, /<button[^>]*onclick="openTermsModal\(\)"[^>]*>Terms of Service<\/button>/);
  assert.match(html, /<button[^>]*onclick="openPrivacyModal\(\)"[^>]*>Privacy Policy<\/button>/);
  // With email codes on, the login step sends the code and the code step creates the account; with them off, the login step does.
  assert.match(read('script.js'), /step === SIGNUP_LOGIN \? \(codesOn \? 'Send code' : 'Create account'\) : 'Continue'/);
  assert.match(read('script.js'), /step === SIGNUP_CODE \? 'Confirm and create account'/);
});

test('welcome screen carries no invented statistics', () => {
  const html = read('index.html');
  const screen = html.match(/id="signupSuccessScreen"[\s\S]*?<!-- =+\s*SCREEN: DISCOVERY/);
  assert.ok(screen, 'signupSuccessScreen block not found');
  assert.doesNotMatch(screen[0], /500\+|98%|4\.9|Match Rate|Active Users|might already like/i);
});

test('the browser never stores a recoverable copy of the password in the Firebase sign-up path', () => {
  const js = read('script.js');
  const start = js.indexOf('createUserWithEmailAndPassword');
  const end = js.indexOf('INTELLIGENT MATCHMAKING', start);
  assert.ok(start > 0 && end > start);
  assert.doesNotMatch(js.slice(start, end), /passwordHash|btoa\(password\)/);
});

test('voice-intro pill is anchored to the top of the photo, not the bottom where the bio is drawn', () => {
  const css = read('css/discovery.css');
  const rule = css.match(/\.card-distance-badge, \.card-voice-intro-btn \{[\s\S]*?\n\}|\.card-voice-intro-btn \{[\s\S]*?\n\}/);
  assert.ok(rule, '.card-voice-intro-btn rule not found');
  assert.match(rule[0], /top:/);
  assert.doesNotMatch(rule[0], /bottom:/, 'bottom-anchored pill covers the end of .card-info .card-bio');
});
