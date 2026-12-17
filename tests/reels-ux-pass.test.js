/* Design pass from the UI/UX and animation tips: calm motion (no bounce, small starts),
   rows that come in one after another on a tab switch, picked chips that keep their
   colour on phones and show a tick, errors next to the field they are about, a hint on
   the rating sheet, Delete account kept apart from Sign out, and fewer "AI-made" touches
   (purple Boost, gradient headline text, heavy glow). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const app = read('script.js');
const html = read('index.html');
const tokens = read('css/tokens.css');
const components = read('css/components.css');
const bold = read('css/theme-bold.css');
const shell = read('css/shell.css');
const chat = read('css/chat.css');
const style = read('style.css');
const premium = read('premium.css');
const account = read('css/account.css');

test('everyday motion has no bounce (no easing that overshoots past 1)', () => {
  const overshoot = /cubic-bezier\(\s*[\d.]+\s*,\s*(1\.\d+)/g;
  const allowed = ['super', 'lh-', 'matchBounce', 'reactPop', 'heart'];
  for (const [name, css] of Object.entries({ components, shell, premium })) {
    assert.doesNotMatch(css, overshoot, name + ' has a bouncy easing');
  }
  // Bounce stays only on small celebration moments (super like, the liquid heart, a reaction).
  for (const [name, css] of Object.entries({ bold, style, chat })) {
    for (const line of css.split('\n').filter((l) => /cubic-bezier\(\s*[\d.]+\s*,\s*1\.\d/.test(l))) {
      assert.ok(allowed.some((a) => line.includes(a)), name + ': bounce outside a celebration: ' + line.trim());
    }
  }
  assert.match(bold, /\.nav-pill \{[^}]*transition: transform 320ms var\(--ease-in-out\)/);
});

test('pop-ins start at 95% size, not from far smaller', () => {
  assert.match(chat, /@keyframes sdIn \{ from \{ transform: scale\(\.95\)/);
  assert.match(shell, /@keyframes toast-pop \{ from \{ transform: scale\(0\.95\)/);
  assert.match(style, /@keyframes bubblePop \{\s*from \{ transform: scale\(0\.95\)/);
  assert.match(style, /@keyframes badgePopAnim \{\s*0% \{ transform: scale\(0\.95\)/);
});

test('the chat menu opens with a short fade and scale, and not with reduced motion', () => {
  assert.match(components, /\.menu \{[^}]*animation: menu-in 200ms var\(--ease-out\)/);
  assert.match(components, /@keyframes menu-in \{ from \{ opacity: 0; transform: translateY\(-4px\) scale\(0\.95\); \} \}/);
  assert.match(components, /prefers-reduced-motion: reduce\) \{ \.menu \{ animation: none; \} \}/);
});

test('tab switch staggers list rows, and the row animations do not end the screen transition early', () => {
  const fn = app.slice(app.indexOf('function navAnimate'), app.indexOf('function navBack'));
  assert.match(fn, /e\.target !== el/);
  assert.match(fn, /classList\.add\('rows-in'\)/);
  assert.match(bold, /\.screen\.rows-in \.convo-list > \*/);
  assert.match(bold, /@keyframes row-in/);
  assert.match(bold, /prefers-reduced-motion: reduce\) \{ \.screen\.rows-in/);
});

test('picked chips keep their picked colour on phones and show a tick', () => {
  assert.doesNotMatch(components, /^button\.chip:hover/m);
  assert.match(components, /@media \(hover: hover\) \{\s*button\.chip:not\(\[aria-pressed="true"\]\)/);
  assert.match(components, /\.chip-choice\[aria-pressed="true"\]::before/);
  assert.match(components, /\.choice-grid > \.choice\[aria-checked="true"\]:not\(:has\(\.i\)\)::before/);
});

test('sign-in and sign-up errors point at the field to fix', () => {
  assert.doesNotMatch(app, /Please fill in all fields/);
  assert.match(app, /loginFieldError\('loginEmail', 'Enter the email address you signed up with\.'\)/);
  assert.match(app, /loginFieldError\('loginPassword', 'Enter your password\.'\)/);
  assert.match(app, /tap Forgot password\? to reset it/);
  assert.match(app, /function _formFieldError\(errorEl, message, target\)/);
  for (const id of ['signupName', 'signupAge', 'signupBio', 'signupPhotoGrid', 'signupEmail', 'signupPhone', 'signupPassword', 'signupConfirmPassword']) {
    assert.ok(app.includes(`, '${id}');`), id + ' error points at its field');
  }
  // The error box goes back home before the next check, so server messages still show in place.
  const next = app.slice(app.indexOf('function nextSignupStep'), app.indexOf('function prevSignupStep'));
  assert.match(next, /_formErrorHome\(errorEl\)/);
});

test('_formFieldError moves the message under the field and marks it', () => {
  const src = app.slice(app.indexOf('function _formErrorHome'), app.indexOf('window._formFieldError'));
  const made = [];
  const field = { children: [], appendChild(c) { this.children.push(c); c.parentNode = this; } };
  const input = {
    attrs: {}, focused: false,
    closest: (sel) => (sel === '.field' ? field : null),
    matches: () => true,
    setAttribute(k, v) { this.attrs[k] = v; },
    focus() { this.focused = true; },
    scrollIntoView() {},
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(type, fn) { this.onInput = fn; }
  };
  const errorEl = { textContent: '', parentNode: { name: 'home' }, before(n) { made.push(n); n.parentNode = this.parentNode; }, closest: () => null };
  const document = {
    getElementById: (id) => (id === 'signupName' ? input : null),
    createComment: () => ({ after(el) { el.parentNode = this.parentNode; } }),
    querySelectorAll: () => []
  };
  const run = new Function('document', src + '; return { _formFieldError, _formErrorHome };');
  const { _formFieldError, _formErrorHome } = run(document);
  _formFieldError(errorEl, 'Enter your first name (at least 2 letters).', 'signupName');
  assert.equal(errorEl.textContent, 'Enter your first name (at least 2 letters).');
  assert.equal(errorEl.parentNode, field);
  assert.equal(input.attrs['aria-invalid'], 'true');
  assert.ok(input.focused);
  assert.equal(made.length, 1, 'a marker remembers where the error box lives');
  input.onInput();
  assert.equal(input.attrs['aria-invalid'], undefined, 'typing in the field clears the mark');
  _formErrorHome(errorEl);
  assert.deepEqual(errorEl.parentNode, { name: 'home' });
});

test('error toasts say what happened and what to do', () => {
  for (const old of ['Send error. Please try again.', 'Could not access camera\'', 'Cloud upload failed.', 'Failed to send voice note. Tap to retry.']) {
    assert.ok(!app.includes(old), 'old toast still there: ' + old);
  }
  assert.match(app, /Allow camera access for Hook Me in your phone settings/);
  assert.doesNotMatch(read('firebase-config.js'), /Invalid verification code\. Please try again\./);
});

test('the rating sheet explains why Send is off until a star is picked', () => {
  assert.match(html, /id="ratingHint">Tap a star to choose your rating, then Send\.</);
  const fn = app.slice(app.indexOf('function setRatingScore'), app.indexOf('window.setRatingScore'));
  assert.match(fn, /hint\.hidden = score >= 1/);
});

test('Delete account sits apart from Sign out with a plain note', () => {
  const block = html.slice(html.indexOf('acct-group acct-actions'), html.indexOf('</section>', html.indexOf('acct-group acct-actions')));
  assert.match(block, /class="acct-danger-zone"[\s\S]*handleDeleteAccount\(\)[\s\S]*Deletes your profile, matches and messages for good\./);
  assert.match(account, /\.acct-danger-zone \{[^}]*margin-top: var\(--s-6\)[^}]*border-top/);
});

test('fewer "AI-made" touches: brand Boost, solid headline, soft glow', () => {
  assert.doesNotMatch(bold, /#a78bfa|#7c3aed|#c026d3/);
  assert.match(bold, /\.header-btn-boost\.is-active \{ color: #fff; background: var\(--glow\)/);
  assert.match(bold, /#loginScreen \.lp-lede b \{ display: block; color: var\(--lp-hot\); \}/);
  const glows = [...tokens.matchAll(/--glow-shadow: 0 (\d+)px (\d+)px/g)];
  assert.equal(glows.length, 2);
  for (const g of glows) assert.ok(Number(g[1]) <= 4 && Number(g[2]) <= 12, 'glow is soft');
});

test('legal pages keep lines to a readable length', () => {
  for (const f of ['privacy', 'terms', 'guidelines', 'child-safety', 'copyright', 'delete-account']) {
    assert.match(read(f + '.html'), /\.prose p, \.prose li \{ max-width: 65ch; \}/, f);
  }
});
