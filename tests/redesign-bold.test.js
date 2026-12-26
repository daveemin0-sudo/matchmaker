/* "Lagos Bold" redesign (style choice C): loaded last, self-hosted font, one app name,
   four tabs with Settings under Profile, interest labels without emoji. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the new look loads last and its font is self-hosted and cached offline', () => {
  const html = read('index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m => m[1]);
  assert.deepEqual(links.slice(-2), ['css/theme-bold.css', 'css/cloth.css']);
  assert.match(read('css/tokens.css'), /font-family: "Bricolage Grotesque";\s*src: url\("\.\.\/fonts\/bricolage-grotesque-latin-wght-normal\.woff2"\)/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'fonts', 'bricolage-grotesque-latin-wght-normal.woff2')));
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'fonts', 'OFL-BricolageGrotesque.txt')), 'font licence shipped');
  const sw = read('sw.js');
  assert.match(sw, /"\/css\/theme-bold\.css"/);
  assert.match(sw, /"\/fonts\/bricolage-grotesque-latin-wght-normal\.woff2"/);
  assert.doesNotMatch(read('css/theme-bold.css'), /#[0-9A-Fa-f]{6}[^;]*;[^\n]*\/\* raw/, 'tokens, not stray colours');
});

test('one app name everywhere people can see it', () => {
  const html = read('index.html');
  const app = read('script.js');
  for (const src of [html, app]) {
    assert.doesNotMatch(src, /<b>hookme<\/b>|HookMeBySam|HookMe Gold|hookmebysam is for adults|Welcome to hookmebysam/);
  }
  assert.match(html, /<h1 class="gate-title" id="ageGateTitle">Hook Me by Sam is for adults<\/h1>/);
  assert.match(html, /<h1 class="lp-word" aria-label="Hook Me by Sam">/);
});

test('four tabs: Settings opens from a gear on Profile and counts as the Profile tab', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('<nav class="bottom-nav"'), html.indexOf('</nav>', html.indexOf('<nav class="bottom-nav"')));
  assert.deepEqual([...nav.matchAll(/data-tab="([a-zA-Z]+)"/g)].map(m => m[1]), ['discovery', 'matches', 'chatsList', 'profile']);
  assert.match(html, /id="headerSettingsBtn" onclick="switchTab\('settings'\)" aria-label="Settings"/);
  const app = read('script.js');
  assert.match(app, /setHeaderBtnVisible\(settingsBtn, screenId === 'profile'\)/);
  assert.match(app, /screenId === 'settings' \? 'profile' : screenId/);
  // Back from Settings returns to the screen it was opened from (Profile), through the navigation stack.
  assert.match(app, /if \(i >= 0\) _navStack = _navStack\.slice\(0, i\);[\s\S]{0,120}_navStack\.push\(entry\);/);
});

test('interest labels drop emoji but keep the words', () => {
  const app = read('script.js');
  const fn = app.match(/function tagLabel[\s\S]*?\n}/)[0];
  const tagLabel = new Function(fn + '; return tagLabel;')();
  assert.equal(tagLabel('Travel ✈️'), 'Travel');
  assert.equal(tagLabel('Coffee ☕'), 'Coffee');
  assert.equal(tagLabel('Afrobeats'), 'Afrobeats');
  assert.match(app, /escHtml\(tagLabel\(t\)\)/);
});

test('Discover: actions sit on the photo above the cards, text stays white on photos in both themes', () => {
  const css = read('css/theme-bold.css');
  assert.match(css, /\.action-row \{ z-index: 20; \}/);
  assert.match(css, /#todayTopPickCard \{ display: none !important; \}/);
  assert.match(css, /\.profile-card \.card-info h2,[\s\S]*?color: #FFFFFF !important/);
});

test('round 2: Discover bar without the report flag, one demo notice, chat keeps its full height', () => {
  const app = read('script.js');
  assert.match(app, /setHeaderBtnVisible\(reportBtn, false\);/);
  assert.doesNotMatch(app, /showToast\('Demo mode: you are looking at sample profiles\.'/);
  assert.match(app, /demoBanner\.style\.display = \(screenId === 'discovery' &&/);
  const css = read('css/theme-bold.css');
  assert.match(css, /\.app-shell:has\(#chatScreen\.active\) #demoModeBanner \{ display: none !important; \}/);
  assert.match(css, /\.chat-send-btn, \.chat-mic-btn \{ display: flex !important; align-items: center; justify-content: center; \}/);
  assert.match(css, /@media \(max-width: 379px\) \{\s*\.main-header-logo \.brand-word b \{ display: none; \}/);
});

test('round 3: no action buttons over the empty Discover, VIP pill off the app name, slim call lines', () => {
  const css = read('css/theme-bold.css');
  assert.match(css, /#discoveryScreen:has\(#stackEmpty:not\(\[style\*="none"\]\)\) \.action-row \{ display: none !important; \}/);
  assert.match(css, /\.main-header-logo \+ \.header-vip-badge \{ display: none !important; \}/);
  assert.match(css, /#chatsNewMatchesRow \{ padding: 4px var\(--s-4\)/);
  assert.match(css, /\.msg-call-card \{[\s\S]*?border-radius: var\(--r-pill\);/);
});

// Sign-in poster: typed text must stay white in the light theme, and autofill must not repaint the fields.
test('sign-in poster keeps typed text readable in light theme and after autofill', () => {
  const css = read('css/theme-bold.css');
  assert.match(css, /\[data-theme\] #loginScreen\.login-poster input\.input \{[^}]*color: #fff !important;[^}]*-webkit-text-fill-color: #fff !important/);
  assert.match(css, /#loginScreen\.login-poster input\.input:is\(:-webkit-autofill[^{]*\{[^}]*box-shadow: 0 0 0 1000px #08060B inset !important/);
});
