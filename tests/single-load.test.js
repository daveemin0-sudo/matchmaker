/* Opening the app shows saved content once, then quietly refreshes it: no blank, no second load. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const fb = fs.readFileSync(path.join(__dirname, '..', 'firebase-config.js'), 'utf8');
const between = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));

test('the second start-up pass (after sign-in is restored) keeps what is on screen', () => {
  const init = between('function initMainApp() {', 'function isContactBlocked');
  assert.doesNotMatch(init, /profileStack = \[\];/, 'clearing the cards caused the blank');
  assert.match(init, /if \(!profileStack\.length\) restoreDiscoveryCache\(\);/);
  assert.match(init, /if \(firstRun \|\| !document\.querySelector\('#cardStack \.profile-card'\)\) renderCardStack\(\);/);
  assert.match(init, /if \(!firstRun\) return; \/\/ the rest is one-time setup/);
  const oneTime = init.slice(init.indexOf('if (!firstRun) return;'));
  assert.match(oneTime, /serviceWorker\.register/);
  assert.match(oneTime, /initPullToRefresh\(\)/);
});

test('Discover: saved cards at once, no "nobody here" flash while signing in, fresh cards keep the top card', () => {
  const load = between('async function loadProfilesForDiscovery() {', 'function checkProfileCompletenessAndAlert');
  assert.doesNotMatch(load, /_masterDiscoveryPool = \[\];\s*\}\s*\} else/, 'no wiping the pool before sign-in');
  assert.match(load, /applyDiscoveryFilters\(\{ keepTop: true \}\)/);
  const filters = between('function applyDiscoveryFilters(options = {}) {', 'window.applyDiscoveryFilters');
  assert.match(filters, /options\.keepTop && shownBefore\.length/);
  assert.match(filters, /appState\.isDragging/);
  assert.match(app, /if \(isRealUserLoggedIn\(\) && !\(profileStack && profileStack\.length\) && !document\.querySelector\('#cardStack \.profile-card'\)\) \{\s*showSkeletonCards\(\);/);
  const save = between('function saveDiscoveryCache() {', 'function restoreDiscoveryCache');
  assert.match(save, /\^https:/, 'only web photo links are saved, never big data URLs');
  assert.match(save, /DISCOVERY_CACHE_MAX/);
});

test('Likes you: the last answer shows at once and only redraws if it changed', () => {
  const fn = between('async function refreshLikesYou() {', 'window.refreshLikesYou');
  assert.match(fn, /restoreLikesYou\(\); renderLikesYou\(\);/);
  assert.match(fn, /if \(changed\) renderLikesYou\(\);/);
});

test('a swipe or request in the first second waits for sign-in instead of being lost', () => {
  assert.match(fb, /function waitForAuthUser\(/);
  assert.match(fb, /async function getBackendAuthHeaders\(\) \{\s*if \(!fbAuth\?\.currentUser\) await waitForAuthUser\(\);/);
  assert.match(fb, /async function recordSwipeInBackend\([^)]*\) \{\s*if \(!fbAuth\?\.currentUser\) await waitForAuthUser\(\);/);
});

test('no broken-image icons: missing photos show a letter, failed photos a placeholder', () => {
  const tile = app.slice(app.indexOf('function renderLikesYou() {'), app.indexOf('function openLikerProfile('));
  assert.match(tile, /l\.image \? `<img src=/);
  assert.match(tile, /like-tile-initial/);
  assert.match(app, /document\.addEventListener\('error', \(e\) => \{\s*const img = e\.target;/);
  assert.match(app, /img\.src = BROKEN_IMG_PLACEHOLDER;/);
  const save = app.slice(app.indexOf('function saveLikesYou() {'), app.indexOf('async function refreshLikesYou'));
  assert.match(save, /u\.length < 60000/, 'small inline photos survive a restart');
});
