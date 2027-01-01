/* Release 208: email sign-up with the welcome steps, Discover with nobody left, a calmer card, plan
   prices and the Filters dot. The whole sign-up is pressed through in tests/browser/sign-up.js. */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const fs = require('node:fs'), path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('script.js'), html = read('index.html'), look = read('css/look.css'), gist = read('gist-view.js');
const between = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));

test('email sign-up asks the same questions, in the same order, as the welcome steps', () => {
  const screen = between(html, 'id="signupScreen"', 'id="signupSuccessScreen"'), wizard = html.slice(html.indexOf('id="onboardingWizard"'));
  const at = ['signupName', 'signupUsername', 'signupBirthday', 'genderLabel', 'signupMeetLabel', 'signupIntentGrid', 'signupPhotoGrid', 'signupInterestCount', 'signupBio', 'signupCard', 'signupEmail', 'signupPassword', 'signupCodeInput'].map((id) => screen.indexOf(`id="${id}"`));
  assert.ok(at.every((n, i) => n > 0 && (!i || n > at[i - 1])), String(at));
  for (const title of ['Who are you hoping to meet?', 'Let them see your face', 'What are you looking for?', 'What are you into?']) assert.ok(screen.includes(title) && wizard.includes(title), title);
  for (let n = 1; n <= 6; n++) for (const id of ['signupStep', 'signupError', 'signupTitle']) assert.equal(html.split(`id="${id}${n}"`).length, 2, id + n);
});

const card = () => {
  const ctx = vm.createContext({ escHtml: (s) => String(s).replace(/</g, '&lt;'), normalizeIntent: (v) => v || '' });
  vm.runInContext(between(js, 'const CARD_INTENTS', "// When there's no one left") + '\nthis.meta = cardMetaLine; this.says = cardSays; this.quote = cardQuote; this.fits = CARD_SAYS_FITS;', ctx);
  return ctx;
};
const words = (h) => h.replace(/<[^>]+>/g, '');

test('the card says where they are and what they want, and never a job title cut in half', () => {
  const c = card();
  assert.equal(words(c.meta({ location: 'Lekki Phase 1, Lagos', intent: 'relationship', occupation: 'Contemporary Art Curator & Host' })), 'Lekki Phase 1 · Serious relationship');
  assert.equal(words(c.meta({ intent: 'friendship' })), 'New friends');
  assert.equal(words(c.meta({ location: 'Yaba' })), 'Yaba');
  assert.equal(c.meta({}), '');
  assert.ok(c.meta({ location: '<b>' }).includes('&lt;b>'));
  assert.match(js, /\['briefcase', 'Work', profile\.occupation \|\| profile\.job\]/, 'their work is on the full profile');
});

test('the card picks an answer that fits, and a long one stops at the end of a phrase', () => {
  const c = card(), long = 'Explore every rooftop lounge in Lagos, discover hidden art spots, and exchange Spotify blends.';
  const prompts = [{ question: 'A', answer: long }, { question: 'B', answer: 'Suya after midnight.' }];
  assert.equal(c.says({ prompts }).question, 'B');
  assert.equal(c.says({ prompts: [prompts[0]] }).question, 'A');
  assert.equal(c.says({ gist: { question: 'G', answer: long }, prompts }).question, 'G', 'today’s gist still comes first');
  assert.equal(c.says({ padi: [{ name: 'Tolu', text: 'Kind' }], prompts }).question, 'My padi Tolu says');
  assert.equal(c.says({}), null);
  assert.equal(c.quote('Suya after midnight.'), 'Suya after midnight.');
  assert.equal(c.quote(long), 'Explore every rooftop lounge in Lagos, discover hidden art spots…');
  assert.equal(c.quote('one two three four five six seven eight nine ten eleven twelve thirteen fourteen'), 'one two three four five six seven eight nine ten eleven twelve…');
  assert.ok(c.quote('x'.repeat(300)).length <= c.fits + 1, 'one endless word is still cut');
});

test('the Filters dot shows only when the member narrowed something', () => {
  const run = (settings) => { const ctx = vm.createContext({ settings }); vm.runInContext(js.match(/const DISCOVERY_DEFAULTS = .*;/)[0] + between(js, 'function hasNarrowFilters()', 'function updateFilterActiveDot()') + 'this.r = hasNarrowFilters();', ctx); return ctx.r; };
  const start = { maxDistance: 50, minAge: 18, maxAge: 50, intent: 'all' };
  assert.equal(run(start), false, 'the settings everyone starts with');
  assert.equal(run({}), false);
  assert.equal(run({ ...start, maxDistance: 200 }), false, 'looking further hides nobody');
  for (const change of [{ maxDistance: 20 }, { minAge: 25 }, { maxAge: 35 }, { intent: 'friendship' }]) assert.equal(run({ ...start, ...change }), true, JSON.stringify(change));
  // The same answer decides whether an empty Discover blames the filters.
  assert.match(between(js, 'function updateEmptyStateFeedback()', 'function applyDiscoveryFilters('), /const isCustom = hasNarrowFilters\(\);/);
  assert.match(between(js, 'function updateFilterActiveDot()', 'function discoveryEmptyReason()'), /hasNarrowFilters\(\) \|\| settings\.verifiedOnly/);
});

test('Discover with nobody left shows today’s question, asks at most once a minute, and nothing when it can’t load', () => {
  const box = { hidden: true, innerHTML: '', closest: () => null };
  let loads = 0;
  const ctx = vm.createContext({ Date, appState: { currentScreen: 'discovery' }, document: { getElementById: (id) => (id === 'emptyGist' ? box : null), addEventListener() {} }, escHtml: (s) => String(s).replace(/</g, '&lt;'), mediaUrl: (u) => u, _gist: null, _gistState: 'idle', loadGist: (force, peek) => { loads++; assert.equal(peek, true); } });
  vm.runInContext(between(gist, 'let _emptyGistOn', "document.addEventListener('click'") + 'this.go = renderEmptyGist;', ctx);
  ctx.go(true); ctx.go(true); ctx.go();
  assert.equal(loads, 1); assert.equal(box.hidden, true);
  ctx._gist = { question: 'Which <jollof>?', mine: null, answers: [{ id: 'a', image: 'a.jpg' }, { id: 'b' }] };
  ctx.go();
  assert.equal(box.hidden, false);
  assert.match(box.innerHTML, /Which &lt;jollof>\?/); assert.match(box.innerHTML, /2 people answered/); assert.match(box.innerHTML, /data-empty-gist="answer"/);
  ctx._gist.mine = { text: 'Mine' }; ctx.go(); assert.match(box.innerHTML, /data-empty-gist="see"/);
  ctx.go(false); assert.equal(box.hidden, true, 'not under "couldn’t load people"');
  assert.match(gist, /if \(!peek\) markGistSeen\(\);\n/, 'seeing it on Discover leaves the new-question dot on Gist');
});

test('prices use a font that has the naira sign, and the verified tick is one solid blue', () => {
  assert.match(look, /\.plan-price, #paywallModal \.plan-price \{ font-family: var\(--font-ui\); letter-spacing: 0; \}/);
  assert.match(look, /\.verified-icon, [^{]*\{ color: #fff !important; fill: #1D9BF0; stroke: #fff; filter: none; \}/);
});
