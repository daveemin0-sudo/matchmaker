/* ==========================================================
   hookmebysam — Firebase & Paystack Backend Module
   ========================================================== */

// A person with no photo shows a plain grey silhouette, never a stock photo of someone else.
function noPhotoPlaceholder() {
  return (typeof BROKEN_IMG_PLACEHOLDER !== 'undefined' && BROKEN_IMG_PLACEHOLDER) || '';
}

// 1. YOUR FIREBASE CONFIG KEYS
// Replace the placeholder values below with your keys from https://console.firebase.google.com
const firebaseConfig = {
  apiKey: "AIzaSyCCjBefT39USp6JslywXA-ZCUOK_t9gmUk",
  authDomain: "hookmebysam.firebaseapp.com",
  databaseURL: "https://hookmebysam-default-rtdb.firebaseio.com",
  projectId: "hookmebysam",
  storageBucket: "hookmebysam.firebasestorage.app",
  messagingSenderId: "512221711818",
  appId: "1:512221711818:web:d0c40fcb9f934c4e249333",
  measurementId: "G-XYWLF7VS28"
};

// 2. YOUR PAYSTACK PUBLIC KEY
// Replace with your key from https://dashboard.paystack.com (e.g. pk_test_xxxx or pk_live_xxxx)
const PAYSTACK_PUBLIC_KEY = "pk_test_64c0226b47c23fcdf84f6354d3cc1868e699e62b";

// 3. YOUR WEBHOOK SERVER URL
// Defaults to the deployed Render backend so local Live Server (port 5500) and production
// both work out of the box without requiring a local Node process on port 3001.
// To explicitly test against a local backend server on port 3001, pass ?localBackend=1
// or run localStorage.setItem('localBackend', '1') in the browser console.
const BACKEND_URL = (
  typeof window !== 'undefined' &&
  (new URLSearchParams(window.location.search).get('localBackend') === '1' ||
   (typeof window.localStorage !== 'undefined' && window.localStorage?.getItem('localBackend') === '1') ||
   window.__USE_LOCAL_BACKEND__ === true)
)
  ? `http://${window.location.hostname || '127.0.0.1'}:3001`
  : 'https://matchmaker-ohio.onrender.com';

// On a cold start the app shows saved data straight away while Firebase restores the
// session (usually 1–2 s). Anything that needs the server waits for that instead of failing.
function waitForAuthUser(timeoutMs = 10000) {
  if (fbAuth?.currentUser) return Promise.resolve(fbAuth.currentUser);
  if (!fbAuth || typeof fbAuth.onAuthStateChanged !== 'function') return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (u) => { if (done) return; done = true; clearTimeout(t); try { unsub && unsub(); } catch (_) {} resolve(u || null); };
    const t = setTimeout(() => finish(fbAuth.currentUser), timeoutMs);
    const unsub = fbAuth.onAuthStateChanged((u) => { if (u) finish(u); });
  });
}
window.waitForAuthUser = waitForAuthUser;

async function getBackendAuthHeaders() {
  if (!fbAuth?.currentUser) await waitForAuthUser();
  if (!fbAuth?.currentUser) throw new Error('Sign in required.');
  const token = await fbAuth.currentUser.getIdToken();
  return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
}

/* ==========================================================
   ACCOUNT STANDING: warnings, suspensions, bans and appeals
   A suspended or banned member stays signed in and sees one calm screen: which rule, what
   happened, when it ends (or that it's permanent), and an Appeal button. They can also read
   the Community Guidelines, delete their account or sign out. The server decides everything
   (GET /account/standing, POST /account/appeal); this only shows it.
   ========================================================== */
function isRestrictedStanding(d) {
  return Boolean(d && (d.suspended === true || d.accountStatus === 'suspended' || d.accountStatus === 'banned'));
}
window.isRestrictedStanding = isRestrictedStanding;

const _standingEsc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const _standingDate = (ms) => {
  try { return new Date(ms).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  catch (_) { return new Date(ms).toString(); }
};
function _standingLeft(ms) {
  const left = Math.max(0, ms - Date.now());
  const h = Math.ceil(left / 3600000);
  if (h <= 1) return 'less than an hour';
  if (h < 48) return h + ' hours';
  return Math.ceil(left / 86400000) + ' days';
}
const STANDING_ICONS = {
  ban: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
  suspended: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  warning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/></svg>',
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9.5"/></svg>'
};

async function _standingApi(path, body) {
  const headers = await getBackendAuthHeaders();
  const res = await fetch(BACKEND_URL + path, body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

let _standingTimer = null, _standingUnsub = null, _standingData = null, _standingBusy = false;

function _standingAppealHtml(s) {
  const a = s.appeal;
  if (a && a.status === 'open') {
    return `<div class="standing-box standing-box--wait"><b>Appeal sent ${_standingEsc(_standingDate(a.createdAt))}</b>
      <p>A person on our team is reviewing it, usually within 48 hours. We’ll show the answer here and send you a notification.</p>
      <details><summary>What you wrote</summary><p class="standing-quote">${_standingEsc(a.text)}</p></details></div>`;
  }
  if (a && a.status === 'denied') {
    return `<div class="standing-box"><b>We reviewed your appeal</b><p>${_standingEsc(a.note || 'The decision stays in place.')}</p></div>`;
  }
  if (!s.canAppeal) return '';
  return `<form class="standing-appeal" id="standingAppealForm" ${s.status === 'warning' ? 'hidden' : ''}>
      <label for="standingAppealText"><b>Think we got it wrong?</b> Tell us what happened. A person reads every appeal, and you can appeal once.</label>
      <textarea id="standingAppealText" rows="4" maxlength="1000" minlength="20" placeholder="Explain in your own words…" required></textarea>
      <div class="standing-row"><span class="standing-count" id="standingAppealCount">0 / 1000</span>
      <button type="submit" class="btn btn-primary btn-block standing-btn" id="standingAppealSend">Send appeal</button></div>
      <p class="standing-err" id="standingAppealErr" role="alert"></p>
    </form>`;
}

// The suspension is over, but the reports behind it still wait for a person: the app works, and the
// profile stays out of Discover and search until then.
function _renderHiddenProfile(s) {
  const a = s.action || {};
  return `
    <div class="standing-card" role="document">
      <div class="standing-icon standing-icon--suspended">${STANDING_ICONS.suspended}</div>
      <h2 id="standingTitle">Your profile is hidden for now</h2>
      <p class="standing-when">You can use the app and your chats as normal. New people won’t see you in Discover or search until a person on our team has finished checking the reports about your account.</p>
      <div class="standing-box"><span class="standing-label">What was reported</span><b>${_standingEsc(a.ruleTitle || 'Community Guidelines')}</b><p>${_standingEsc(a.ruleSummary || '')}</p></div>
      ${_standingAppealHtml(s)}
      <div class="standing-actions"><button type="button" class="btn btn-secondary btn-block standing-btn" data-standing="close">Close</button></div>
      <nav class="standing-links" aria-label="More"><a href="/guidelines" target="_blank" rel="noopener">Community Guidelines</a></nav>
    </div>`;
}
async function openAccountReview() {
  try { _standingData = await _standingApi('/account/standing'); }
  catch (err) { if (typeof showToast === 'function') showToast(err.message, 'error'); return; }
  if (_standingData.status === 'active' && !_standingData.hidden) {
    _showHiddenRow(false);
    if (typeof showToast === 'function') showToast('Your profile isn’t hidden any more.', 'success');
    return;
  }
  _standingMount(_standingData);
}
window.openAccountReview = openAccountReview;
function _showHiddenRow(on) {
  const row = document.getElementById('settingsHiddenRow');
  if (row) row.hidden = !on;
}

function _renderStanding(s) {
  if (s.status === 'active' && s.hidden) return _renderHiddenProfile(s);
  const level = s.status === 'banned' ? 'ban' : s.status === 'warning' ? 'warning' : 'suspended';
  const a = s.action || {};
  const title = level === 'ban' ? 'Your account has been banned' : level === 'warning' ? 'You have a warning' : 'Your account is suspended';
  let when = '';
  if (level === 'ban') when = 'This is permanent unless an appeal is accepted.';
  else if (level === 'suspended' && a.endsAt) when = `Ends in ${_standingLeft(a.endsAt)} · ${_standingDate(a.endsAt)}`;
  else if (level === 'suspended') when = 'Until our team has reviewed it.';
  else when = 'Your account works as normal. If it happens again, your account may be suspended.';
  const auto = a.automatic && level === 'suspended' ? '<p class="standing-hint">This happened automatically after several reports. A person is reviewing them, and if there’s no problem your account comes back straight away.</p>' : '';
  const strikes = s.strikes > 1 && level !== 'ban' ? `<p class="standing-hint">This is decision ${_standingEsc(s.strikes)} on your account in the last year. Each one makes the next step stronger: warning, 24 hours, 7 days, 30 days, then a permanent ban.</p>` : '';
  return `
    <div class="standing-card" role="document">
      <div class="standing-icon standing-icon--${level}">${STANDING_ICONS[level]}</div>
      <h2 id="standingTitle">${title}</h2>
      <p class="standing-when">${_standingEsc(when)}</p>
      <div class="standing-box"><span class="standing-label">Rule</span><b>${_standingEsc(a.ruleTitle || 'Community Guidelines')}</b><p>${_standingEsc(a.ruleSummary || '')}</p></div>
      <div class="standing-box"><span class="standing-label">What happened</span><p>${_standingEsc(a.reason || 'Your account broke our Community Guidelines.')}</p></div>
      ${auto}${strikes}
      ${_standingAppealHtml(s)}
      ${level === 'warning'
        ? `<div class="standing-actions"><button type="button" class="btn btn-primary btn-block standing-btn" data-standing="ack">I understand</button>${s.canAppeal ? '<button type="button" class="standing-link" data-standing="show-appeal">Appeal this warning</button>' : ''}</div>`
        : ''}
      <nav class="standing-links" aria-label="More">
        <a href="/guidelines" target="_blank" rel="noopener">Community Guidelines</a>
        ${level === 'warning' ? '' : '<button type="button" class="standing-link" data-standing="signout">Sign out</button><button type="button" class="standing-link standing-link--danger" data-standing="delete">Delete account</button>'}
      </nav>
    </div>`;
}

function _standingClose() {
  clearTimeout(_standingTimer); _standingTimer = null;
  const el = document.getElementById('standingScreen');
  if (el) el.remove();
  document.documentElement.classList.remove('standing-open');
}

function _standingMount(s) {
  let el = document.getElementById('standingScreen');
  if (!el) {
    el = document.createElement('div');
    el.id = 'standingScreen';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'standingTitle');
    document.body.appendChild(el);
    el.addEventListener('click', _standingClick);
    el.addEventListener('submit', _standingSubmit);
    el.addEventListener('input', (e) => {
      if (e.target.id === 'standingAppealText') { const c = document.getElementById('standingAppealCount'); if (c) c.textContent = e.target.value.length + ' / 1000'; }
    });
  }
  const sheet = s.status === 'warning' || s.status === 'active';
  el.className = 'standing-screen' + (sheet ? ' standing-screen--sheet' : '');
  el.innerHTML = _renderStanding(s);
  document.documentElement.classList.toggle('standing-open', !sheet);
  // A timed suspension: check again right after it ends, so they're let back in without doing anything.
  clearTimeout(_standingTimer);
  const ends = s.action && s.action.endsAt;
  if (s.status === 'suspended' && ends) _standingTimer = setTimeout(() => refreshAccountStanding(), Math.min(Math.max(ends - Date.now() + 5000, 5000), 6 * 3600000));
}

async function _standingClick(e) {
  const b = e.target.closest('[data-standing]');
  if (!b || _standingBusy) return;
  const what = b.dataset.standing;
  if (what === 'show-appeal') { const f = document.getElementById('standingAppealForm'); if (f) { f.hidden = false; f.querySelector('textarea')?.focus(); } b.remove(); return; }
  if (what === 'close') { _standingClose(); return; }
  if (what === 'ack') {
    _standingBusy = true;
    try { await _standingApi('/account/standing/ack', { what: 'warning' }); } catch (_) {}
    _standingBusy = false;
    _standingClose();
    return;
  }
  if (what === 'signout') {
    try { await fbAuth.signOut(); } catch (_) {}
    if (typeof handleLogout === 'function') handleLogout();
    window.location.reload();
    return;
  }
  if (what === 'delete') {
    if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'Tap again to delete for good'; return; }
    _standingBusy = true; b.textContent = 'Deleting…';
    try {
      await _standingApi('/account/delete', {});
      try { await fbAuth.signOut(); } catch (_) {}
      if (typeof handleLogout === 'function') handleLogout();
      window.location.reload();
    } catch (err) { b.textContent = err.message; }
    _standingBusy = false;
  }
}

async function _standingSubmit(e) {
  if (e.target.id !== 'standingAppealForm') return;
  e.preventDefault();
  const text = (document.getElementById('standingAppealText')?.value || '').trim();
  const err = document.getElementById('standingAppealErr');
  const btn = document.getElementById('standingAppealSend');
  if (text.length < 20) { if (err) err.textContent = 'Tell us a bit more (at least 20 characters).'; return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    const r = await _standingApi('/account/appeal', { text });
    _standingData = { ..._standingData, appeal: r.appeal, canAppeal: false };
    _standingMount(_standingData);
    if (typeof showToast === 'function') showToast('Appeal sent. We’ll let you know the answer.', 'success');
  } catch (ex) {
    if (err) err.textContent = ex.message;
    if (btn) { btn.disabled = false; btn.textContent = 'Send appeal'; }
  }
}

// Shows a short message the server left: an appeal answer, or a suspension that ended.
function _standingNotice(n) {
  if (!n || document.getElementById('standingScreen')) return;
  const el = document.createElement('div');
  el.id = 'standingScreen';
  el.className = 'standing-screen standing-screen--sheet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'standingTitle');
  el.innerHTML = `<div class="standing-card"><div class="standing-icon standing-icon--ok">${STANDING_ICONS.ok}</div>
    <h2 id="standingTitle">${_standingEsc(n.title || 'Your account is back')}</h2><p class="standing-when">${_standingEsc(n.message || '')}</p>
    <div class="standing-actions"><button type="button" class="btn btn-primary btn-block standing-btn" data-notice-ok>OK</button>${n.type === 'ended_hidden' ? '<button type="button" class="standing-link" data-notice-why>See why, or tell us your side</button>' : ''}</div></div>`;
  document.body.appendChild(el);
  el.querySelector('[data-notice-ok]').addEventListener('click', () => { el.remove(); _standingApi('/account/standing/ack', { what: 'notice' }).catch(() => {}); });
  el.querySelector('[data-notice-why]')?.addEventListener('click', () => { el.remove(); _standingApi('/account/standing/ack', { what: 'notice' }).catch(() => {}); openAccountReview(); });
}

// Asks the server and shows what it says. Returns the status ('active', 'warning', 'suspended', 'banned').
async function refreshAccountStanding({ fromRestricted = false } = {}) {
  let s;
  try { s = await _standingApi('/account/standing'); }
  catch (_) { return null; }
  _standingData = s;
  if (s.status === 'suspended' || s.status === 'banned') {
    _standingMount(s);
  } else if (s.status === 'warning' && !s.acknowledged) {
    _standingMount(s);
  } else {
    const wasOpen = document.documentElement.classList.contains('standing-open');
    _standingClose();
    // Never restart more than once a minute, whatever the records say.
    let lastRestart = 0;
    try { lastRestart = Number(sessionStorage.getItem('hmbs_standing_restart') || 0); } catch (_) {}
    if ((wasOpen || fromRestricted) && Date.now() - lastRestart > 60000) {
      // Let back in: get a fresh sign-in without the restriction, then start the app again.
      try { sessionStorage.setItem('hmbs_standing_restart', String(Date.now())); } catch (_) {}
      try { await fbAuth.currentUser?.getIdToken(true); } catch (_) {}
      if (s.notice) { try { sessionStorage.setItem('hmbs_standing_notice', JSON.stringify(s.notice)); } catch (_) {} }
      window.location.reload();
      return s.status;
    }
    if (s.notice) _standingNotice(s.notice);
  }
  return s.status;
}

// Called when the account record says the member is suspended or banned.
async function showAccountStanding(docData) {
  // A brief screen straight away from what's on the record; the server's full answer follows.
  if (!document.getElementById('standingScreen')) {
    _standingMount({ status: docData && docData.accountStatus === 'banned' ? 'banned' : 'suspended', action: { reason: docData && docData.suspensionReason, ruleTitle: 'Community Guidelines', endsAt: docData?.standing?.endsAtMs || null }, canAppeal: false });
  }
  // Drop the old sign-in so nothing else in the app keeps working on it.
  try { await fbAuth.currentUser?.getIdToken(true); } catch (_) {}
  const status = await refreshAccountStanding({ fromRestricted: true });
  // Changes to their record (an appeal answered, a suspension lifted) show straight away.
  if (!_standingUnsub && fbDb && fbAuth?.currentUser && status && status !== 'active') {
    let t = null;
    _standingUnsub = fbDb.collection('users').doc(fbAuth.currentUser.uid).onSnapshot(() => { clearTimeout(t); t = setTimeout(() => refreshAccountStanding(), 600); }, () => {});
  }
}
window.showAccountStanding = showAccountStanding;
window.refreshAccountStanding = refreshAccountStanding;

// Live account record changes for a member who is using the app.
function handleStandingChange(d) {
  if (!d) return;
  _showHiddenRow(Boolean(d.standing && d.standing.level === 'review' && !isRestrictedStanding(d)));
  if (isRestrictedStanding(d)) { showAccountStanding(d); return; }
  if (d.standing && d.standing.level === 'warning' && !d.standing.ackAtMs) { refreshAccountStanding(); return; }
  if (d.standingNotice && d.standingNotice.seen !== true) _standingNotice(d.standingNotice);
}
window.handleStandingChange = handleStandingChange;

// A notice saved before the app restarted (after being let back in).
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    let n = null;
    try { n = JSON.parse(sessionStorage.getItem('hmbs_standing_notice') || 'null'); sessionStorage.removeItem('hmbs_standing_notice'); } catch (_) {}
    if (n) setTimeout(() => _standingNotice(n), 1200);
  });
}

/* ==========================================================
   FIREBASE ADAPTER FUNCTIONS
   ========================================================== */

let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbStorage = null;
// Parts of Firebase that few visits need: fetched the first time one is used, not before the app
// opens. Resolves to false when it couldn't be fetched, and the next call tries again.
const _firebaseParts = {};
function loadFirebasePart(name) {
  if (typeof firebase === 'undefined') return Promise.resolve(false);
  if (typeof firebase[name] === 'function') return Promise.resolve(true);
  return _firebaseParts[name] || (_firebaseParts[name] = new Promise((done) => {
    const s = document.createElement('script');
    s.src = `https://www.gstatic.com/firebasejs/${firebase.SDK_VERSION || '9.23.0'}/firebase-${name}-compat.js`;
    s.onload = () => done(typeof firebase[name] === 'function');
    s.onerror = () => { s.remove(); delete _firebaseParts[name]; done(false); };
    document.head.appendChild(s);
  }));
}

// Initialize Firebase if keys are configured
function initBackend() {
  const isPlaceholder = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("YOUR_");
  if (typeof firebase !== "undefined" && !isPlaceholder) {
    try {
      // Prevent double-initialization on hot reload
      if (firebase.apps && firebase.apps.length > 0) {
        fbApp = firebase.apps[0];
      } else {
        fbApp = firebase.initializeApp(firebaseConfig);
      }
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();
      // Enable Firestore offline persistence so conversations & matches are cached locally in IndexedDB
      if (fbDb && typeof fbDb.enablePersistence === 'function') {
        fbDb.enablePersistence({ synchronizeTabs: true }).then(() => {
          console.log("🔥 Firestore offline persistence enabled (multi-tab sync)");
        }).catch((err) => {
          if (err.code === 'failed-precondition') {
            console.warn("Firestore persistence notice: multiple tabs open");
          } else if (err.code === 'unimplemented') {
            console.warn("Firestore persistence not supported in this browser");
          } else {
            console.warn("Firestore persistence warning:", err.message);
          }
        });
      }
      console.log("🔥 Firebase initialized — project:", firebaseConfig.projectId);
      listenToAuthChanges();

      // Check for Google redirect result (crucial for mobile browsers)
      if (fbAuth && typeof fbAuth.getRedirectResult === 'function') {
        fbAuth.getRedirectResult().then((result) => {
          if (result && result.user) {
            console.log("🔥 Google redirect sign-in success:", result.user.email);
            window.resolveGoogleSignIn(result).then((user) => {
              if (typeof handleGoogleLoginSuccess === 'function') {
                handleGoogleLoginSuccess(user, result.credential);
              } else if (typeof window.handleGoogleLoginSuccess === 'function') {
                window.handleGoogleLoginSuccess(user, result.credential);
              }
            });
          }
        }).catch((err) => {
          console.warn("Google redirect auth error:", err);
          if (err && err.code === 'auth/account-exists-with-different-credential') {
            if (typeof handleAccountExistsWithDifferentCredential === 'function') {
              handleAccountExistsWithDifferentCredential(err);
              return;
            } else if (typeof window.handleAccountExistsWithDifferentCredential === 'function') {
              window.handleAccountExistsWithDifferentCredential(err);
              return;
            }
          }
          if (typeof handleGoogleAuthError === 'function') {
            handleGoogleAuthError(err);
          } else if (typeof window.handleGoogleAuthError === 'function') {
            window.handleGoogleAuthError(err);
          }
        });
      }

      // Sync VIP status shortly after auth resolves
      setTimeout(() => checkAndSyncVipStatus(), 3000);
    } catch (e) {
      console.warn("Firebase init warning:", e.message);
    }
  } else {
    console.log("ℹ️ Running in Local Mode. Firebase keys detected — starting live backend.");
    // Keys are present — try again once Firebase SDK loads
    if (typeof firebase === "undefined") {
      window.addEventListener("load", () => initBackend(), { once: true });
    }
  }
}

// Auto-run if Firebase SDK is already loaded synchronously
if (typeof firebase !== "undefined") {
  initBackend();
}

// Sync only the safe, discoverable subset of the authenticated user's profile.
// The server reads the private user document with Admin SDK and publishes a
// sanitized copy to public_profiles.
async function syncPublicProfileToBackend(payload) {
  if (!fbAuth?.currentUser) return false;
  try {
    const token = await fbAuth.currentUser.getIdToken();
    const body = (payload && typeof payload === 'object' && Object.keys(payload).length > 0)
      ? JSON.stringify(payload)
      : undefined;
    const res = await fetch(BACKEND_URL + '/profiles/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      ...(body ? { body } : {})
    });
    if (res.status === 403) handleEmailUnverified(403, await res.json().catch(() => ({})));
    if (res.ok) {
      // The birthday and age the server settled on (a second change of birthday isn't taken).
      const { profile } = await res.json().catch(() => ({}));
      if (profile && profile.birthDate && typeof takeBirthday === 'function' && typeof currentUser !== 'undefined') takeBirthday(currentUser, profile);
    }
    return res.ok;
  } catch (err) {
    console.warn('Public profile sync failed:', err.message);
    return false;
  }
}

// Retrieve authenticated user's profile from trusted backend
async function fetchUserProfileFromBackend() {
  if (!fbAuth?.currentUser) return null;
  try {
    const token = await fbAuth.currentUser.getIdToken();
    const res = await fetch(BACKEND_URL + '/profiles/me', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.exists && data.profile) {
        return data.profile;
      }
    }
  } catch (err) {
    console.warn('Backend /profiles/me check failed:', err.message);
  }
  return null;
}
window.fetchUserProfileFromBackend = fetchUserProfileFromBackend;
window.BACKEND_URL = BACKEND_URL;

// Account linking for Google sign-in. If the Google identity produced a new
// uid but the same verified email already belongs to an existing account, the
// backend links Google to that existing account; we then sign in again with the
// Google credential so the ORIGINAL uid (profile, chats, matches) is used.
async function resolveGoogleSignIn(result) {
  const user = result && result.user;
  if (!user) return user;
  try {
    const token = await user.getIdToken(true);
    const res = await fetch(BACKEND_URL + '/auth/link-google', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) return user;
    const data = await res.json();
    if (data && data.linked && result.credential) {
      await fbAuth.signOut();
      const relinked = await fbAuth.signInWithCredential(result.credential);
      return relinked.user;
    }
  } catch (err) {
    console.warn('Google account linking check failed:', err.message);
  }
  return fbAuth.currentUser || user;
}
window.resolveGoogleSignIn = resolveGoogleSignIn;

// ----------------------------------------------------------
// AUTHENTICATION
// ----------------------------------------------------------

async function backendSignUp(email, password, userData) {
  if (!fbAuth) return { success: false, mode: 'local' };
  const age = Number(userData?.age);
  if (!Number.isFinite(age) || age < 18 || age > 100) {
    return { success: false, error: 'You must be 18 or older to join.' };
  }
  try {
    const userCredential = await fbAuth.createUserWithEmailAndPassword(email, password);
    const user = userCredential.user;
    
    // Save profile to Firestore
    await fbDb.collection('users').doc(user.uid).set({
      id: user.uid,
      email: email,
      name: userData.name || 'User',
      // The username is saved by the server (claimAccountUsername), which keeps it unique.
      // Only what the person entered: no made-up age, gender, town or stock photo.
      age: Math.floor(age),
      bio: userData.bio || '',
      gender: userData.gender || '',
      interests: userData.interests || [],
      location: userData.location || '',
      image: userData.image || '',
      isVip: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return { success: true, user };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function backendLogIn(email, password) {
  if (!fbAuth) return { success: false, mode: 'local' };
  try {
    const userCredential = await fbAuth.signInWithEmailAndPassword(email, password);
    const user = userCredential.user;
    const doc = await fbDb.collection('users').doc(user.uid).get();
    return { success: true, user, profile: doc.data() };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function loadBlockedUsersFromFirestore() {
  if (!fbDb || !fbAuth?.currentUser) return;
  const uid = fbAuth.currentUser.uid;
  try {
    const snap = await fbDb.collection('blocks').where('blockedBy', '==', uid).get();
    const existing = new Map(
      (typeof blockedUsers !== 'undefined' && Array.isArray(blockedUsers) ? blockedUsers : [])
        .map(item => [item.id, item])
    );
    const ids = [];
    const listed = []; // unmatches are enforced like blocks but aren't shown in the Blocked list
    snap.forEach(doc => {
      const data = doc.data() || {};
      if (data.blockedUserId && data.blockedUserId !== uid) {
        ids.push(data.blockedUserId);
        if (data.kind !== 'unmatch') listed.push(data.blockedUserId);
      }
    });
    window.__blockedUserIds = new Set(ids);
    if (typeof blockedUsers !== 'undefined') {
      blockedUsers = listed.map(id => existing.get(id) || {
        id,
        name: 'Blocked contact',
        image: '',
        blockedAt: Date.now()
      });
    }
  } catch (err) {
    console.warn('Could not load blocked contacts:', err.message);
  }
}

// The optional Edit profile answers. Older versions of the app kept them only on the phone,
// and a phone holding an out-of-date form could save them to the account as blank. When this
// phone still has an answer the account record lacks, it is kept and sent to the account,
// instead of being replaced by the blank and lost at the next sign-out.
const PROFILE_ANSWER_KEYS = ['intent', 'occupation', 'education', 'workout', 'drinking', 'smoking', 'height', 'languages', 'children', 'familyPlans'];
function phoneOnlyProfileAnswers(phone, account) {
  const keep = {};
  if (!phone || typeof phone !== 'object' || !account || typeof account !== 'object') return keep;
  const life = (account.lifestyle && typeof account.lifestyle === 'object') ? account.lifestyle : {};
  const filled = (v) => typeof v === 'string' && v.trim() !== '';
  for (const k of PROFILE_ANSWER_KEYS) {
    // The newer answers never had that fault: blank in the account means they took it off.
    if (['height', 'languages', 'children', 'familyPlans'].includes(k) && k in account) continue;
    if (filled(phone[k]) && !filled(account[k]) && !filled(life[k])) keep[k] = phone[k].trim();
  }
  const hasPrompt = (list) => Array.isArray(list) && list.some(p => p && filled(p.answer));
  if (hasPrompt(phone.prompts) && !hasPrompt(account.prompts)) {
    keep.prompts = phone.prompts.filter(p => p && filled(p.question) && filled(p.answer))
      .slice(0, 3).map(p => ({ question: p.question, answer: p.answer }));
    if (!keep.prompts.length) delete keep.prompts;
  }
  return keep;
}
window.phoneOnlyProfileAnswers = phoneOnlyProfileAnswers;

function listenToAuthChanges() {
  if (!fbAuth) return;
  fbAuth.onAuthStateChanged(async (user) => {
    if (user) {
      // Isolate caches strictly per user ID: purge previous user's data if user switched
      if (typeof window.ensureCacheOwner === 'function') {
        await window.ensureCacheOwner(user.uid);
      } else if (typeof ensureCacheOwner === 'function') {
        await ensureCacheOwner(user.uid);
      }
      window.__currentAuthUid = user.uid;

      // Safely access or create currentUser object
      let targetUser = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : (window.currentUser || {});
       // The server/Firestore account record is the source of truth for VIP.
       if (typeof appState !== 'undefined') appState.isVip = false;
       if (window.appState) window.appState.isVip = false;

       try {
         if (fbDb) {
           let doc = await fbDb.collection('users').doc(user.uid).get();
           let docData = null;

           // Suspended or banned: one screen with the reason, when it ends and an Appeal button.
           if (doc && doc.exists && isRestrictedStanding(doc.data())) {
             targetUser.suspended = true;
             window.currentUser = targetUser;
             showAccountStanding(doc.data());
             return;
           }

           if (doc && doc.exists) {
             const d = doc.data();
             if (d && d.name && !d.name.includes('@')) {
               docData = d;
             }
           }

           // 1. If not found in Firestore doc, query trusted backend /profiles/me (Admin SDK checks email and migrates)
           if (!docData) {
             try {
               const backendProfile = await fetchUserProfileFromBackend();
               if (backendProfile && backendProfile.name && !backendProfile.name.includes('@')) {
                 docData = backendProfile;
                 console.log('✅ Found user profile via backend /profiles/me:', docData.name, docData.username);
               }
             } catch (e) {
               console.warn('Could not query /profiles/me in listenToAuthChanges:', e.message);
             }
           }

           // 2. If still not found, check localStorage profile cache
           if (!docData && user.email) {
             try {
               const cache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
               const cached = cache[user.email.toLowerCase()];
               if (cached && cached.name && !cached.name.includes('@')) {
                 docData = cached;
                 console.log('✅ Restored user profile from local profile cache:', docData.name);
               }
             } catch (_) {}
           }

           // 3. Fallback to localStorage registered users or hmbs_user
           if (!docData && user.email) {
             try {
               const savedUser = JSON.parse(localStorage.getItem('hmbs_user') || 'null');
               if (savedUser && savedUser.email && savedUser.email.toLowerCase() === user.email.toLowerCase() && savedUser.name && !savedUser.name.includes('@')) {
                 docData = savedUser;
               } else {
                 const regUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
                 const localMatch = regUsers.find(u => u.email && u.email.toLowerCase() === user.email.toLowerCase() && u.name && !u.name.includes('@'));
                 if (localMatch) docData = localMatch;
               }
             } catch (_) {}
           }

           if (docData) {
             // Saved copies can be out of date: only the live record (checked above) or the
             // server decides whether the account is suspended.
             if (isRestrictedStanding(docData)) {
               targetUser.suspended = true;
               showAccountStanding(docData);
               return;
             }
             if (typeof takeAgeRange === 'function') takeAgeRange(user.uid, docData);
             const keepFromPhone = phoneOnlyProfileAnswers(targetUser, docData);
             targetUser = Object.assign({}, targetUser, docData, keepFromPhone);
             if (Object.keys(keepFromPhone).length > 0) {
               try {
                 await fbDb.collection('users').doc(user.uid).set(keepFromPhone, { merge: true });
               } catch (e) {
                 console.warn('Could not send saved answers to the account:', e.message);
               }
             }
             targetUser.id = user.uid;
             targetUser.email = (user.email || targetUser.email || '').toLowerCase();
             targetUser.name = docData.name || docData.displayName || targetUser.name || 'User';
             targetUser.displayName = targetUser.name;
             targetUser.username = (docData.username || targetUser.username || '')
               .toLowerCase()
               .replace(/[^a-z0-9_]/g, '');

             const expiryMs = docData.vipExpiry?.toMillis ? docData.vipExpiry.toMillis() : (docData.vipExpiry || 0);
             // Same rule as the server: a membership needs an end date that hasn't passed.
             const vipActive = Boolean(docData.isVip && expiryMs > Date.now());
             if (typeof appState !== 'undefined') {
               appState.isVip = vipActive;
               appState.vipExpiryMs = vipActive ? expiryMs : 0;
               appState.incognito = vipActive && docData.incognito === true;
               appState.vipSource = docData.vipSource || '';
               appState.vipAutoRenew = typeof docData.vipAutoRenew === 'boolean' ? docData.vipAutoRenew : null;
               appState.vipProductId = typeof docData.vipProductId === 'string' ? docData.vipProductId : '';
               appState.vipPlayUntilMs = Number(docData.vipPlayUntilMs) || 0;
               appState.vipLevel = vipActive ? (['plus', 'gold', 'platinum'].includes(docData.vipLevel) ? docData.vipLevel : 'gold') : null;
               appState.lastBoostAt = docData.lastBoostAt?.toMillis ? docData.lastBoostAt.toMillis() : 0;
               appState.boostedUntil = docData.boostedUntil?.toMillis ? docData.boostedUntil.toMillis() : 0;
               if (typeof renderBoostButton === 'function') renderBoostButton();
             }
             targetUser.isVerified = docData.isVerified === true;
             targetUser.photoVerification = docData.photoVerification || '';
             targetUser.photoVerificationNote = docData.photoVerificationNote || '';
             // A profile photo held back by the nudity check: say so once.
             try {
               const pn = docData.photoNotice;
               const seenKey = 'hmbs_photo_notice_seen_' + user.uid;
               if (pn && Number(pn.atMs) > Number(localStorage.getItem(seenKey) || 0)) {
                 localStorage.setItem(seenKey, String(pn.atMs));
                 if (typeof showToast === 'function') showToast(pn.blocked > 1 ? `${pn.blocked} of your photos weren’t added to your profile because they may contain nudity.` : 'One of your photos wasn’t added to your profile because it may contain nudity.', 'error');
               }
             } catch (_) {}
             if (typeof renderVerificationStatus === 'function') { try { renderVerificationStatus(); } catch (_) {} }
             if (typeof tryClaimReferral === 'function') tryClaimReferral();
             // Play Store app: switch on a membership bought or renewed through Google Play.
             if (typeof restorePlayPurchases === 'function') setTimeout(() => restorePlayPurchases(false), 1500);
             if (window.appState) {
               window.appState.isVip = vipActive;
             }

             // Keep local cache updated
             try {
               const cache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
               cache[targetUser.email.toLowerCase()] = { ...targetUser, birthDate: undefined, met: undefined };
               localStorage.setItem('hmbs_profile_cache', JSON.stringify(cache));
             } catch (_) {}

             // Only write to Firestore if document does not exist yet (avoid redundant overwrites)
             if (!doc || !doc.exists) {
               const cleanPayload = {};
               for (const [k, v] of Object.entries(targetUser)) {
                 if (v !== undefined && typeof v !== 'function') {
                   cleanPayload[k] = v;
                 }
               }
               // The username is the server's to save (POST /usernames/claim), so it isn't
               // written here; one that's missing is chosen in the profile set-up.
               delete cleanPayload.username;
               delete cleanPayload.usernameUpdatedAt;
               try {
                 await fbDb.collection('users').doc(user.uid).set(cleanPayload, { merge: true });
               } catch (e) {
                 console.warn('Profile sync notice:', e.message);
               }
             }
           } else {
             // Brand new user without any existing account:
             // Preserve Google display name if valid, but NEVER use email prefix as name or username!
             const gName = (user.displayName || '').trim();
             const cleanName = (gName && !gName.includes('@')) ? gName : '';

             targetUser.id = user.uid;
             targetUser.email = (user.email || '').toLowerCase();
             targetUser.name = cleanName;
             targetUser.displayName = cleanName;
             targetUser.image = user.photoURL || '';
             targetUser.avatar = user.photoURL || '';
             targetUser.photos = user.photoURL ? [user.photoURL] : [];
             targetUser.authProvider = 'google';
             // Do NOT write dummy profile with email prefix to Firestore!
           }

           if (!window.__userSuspensionListenerAttached) {
             window.__userSuspensionListenerAttached = true;
             fbDb.collection('users').doc(user.uid).onSnapshot(s => {
               if (s && s.exists) {
                 const d = s.data();
                 // Suspended, banned, warned, or an appeal answered: shown straight away.
                 handleStandingChange(d);
                 // The Verified badge given, or paused after new photos.
                 if (typeof verificationChanged === 'function') verificationChanged(d);
               }
             }, err => console.warn('Suspension listener error:', err.message));
           }
         }
       } catch (err) {
         // Fail closed when the authoritative profile cannot be read.
         console.warn("Firestore profile read fallback:", err.message);
       }
      
      // Ensure targetUser has at least auth email and uid
      if (user.email) targetUser.email = user.email;
      if (user.uid) targetUser.id = user.uid;
      if (Array.isArray(targetUser.photos) && targetUser.photos.length > 0) {
        targetUser.photos = targetUser.photos.filter(Boolean);
        if (!targetUser.image) targetUser.image = targetUser.photos[0];
        if (!targetUser.avatar) targetUser.avatar = targetUser.photos[0];
      }
      if (targetUser.image || targetUser.avatar) {
        targetUser.image = targetUser.image || targetUser.avatar;
        targetUser.avatar = targetUser.image;
      }
      
      // With a birthday the age is worked out, so it is right on the day it changes.
      if (typeof takeBirthday === 'function') takeBirthday(targetUser, targetUser);
      if (typeof currentUser !== 'undefined') {
        Object.assign(currentUser, targetUser);
      }
      window.currentUser = targetUser;
      if (typeof saveToStorage === 'function') saveToStorage();
      const currentAge = Number(targetUser.age);
      const hasAdultAge = Number.isFinite(currentAge) && currentAge >= 18 && currentAge <= 100;
      const hasGender = Boolean(targetUser.gender && targetUser.gender !== 'unspecified');
      const hasUsername = Boolean(targetUser.username && targetUser.username.length >= 3 && targetUser.username !== 'user');
      const hasName = Boolean(targetUser.name && !targetUser.name.includes('@'));
      const isProfileComplete = Boolean(
        hasAdultAge &&
        hasGender &&
        hasUsername &&
        hasName &&
        !targetUser.suspended &&
        targetUser.onboardingComplete !== false &&
        targetUser.accountStatus !== 'pending_onboarding'
      );

      if (isProfileComplete) {
        await syncPublicProfileToBackend();
        if (typeof window.migrateLocalVoiceIntro === 'function') window.migrateLocalVoiceIntro().catch(() => {});
        await loadBlockedUsersFromFirestore();
        if (typeof appState !== 'undefined') appState.isLoggedIn = true;
        if (window.appState) window.appState.isLoggedIn = true;

        const currentHash = window.location.hash || '';
        const isChatHash = currentHash.startsWith('#chat/');
        const chatPartnerId = isChatHash ? currentHash.replace('#chat/', '').split('?')[0].trim() : (window.appState?.currentChatId || null);

        if (isChatHash && chatPartnerId && typeof openChat === 'function') {
          openChat(chatPartnerId);
        } else if (typeof showScreen === 'function' && window.appState?.currentScreen !== 'chat' && !window.__makingAccount) { // the sign-up shows its own last page
          const cur = (typeof appState !== 'undefined' ? appState.currentScreen : null) || window.appState?.currentScreen;
          const targetScreen = (!cur || cur === 'login' || cur === 'signup') ? 'discovery' : cur;
          showScreen(targetScreen);
        }
        if (typeof initMainApp === 'function') initMainApp();
        if (typeof checkProfileCompletenessAndAlert === 'function') checkProfileCompletenessAndAlert(targetUser);
        if (typeof updateUserPresence === 'function') updateUserPresence(true);
        if (typeof listenForIncomingCalls === 'function') listenForIncomingCalls();
        if (typeof initPushNotifications === 'function') initPushNotifications();
        if (typeof initCommunityStoriesListener === 'function') initCommunityStoriesListener();
      } else {
        if (typeof appState !== 'undefined') appState.isLoggedIn = false;
        if (window.appState) window.appState.isLoggedIn = false;
        document.getElementById('loginScreen')?.classList.remove('active');
        // While the sign-up is saving its answers, it stays open and isn't asked for them again.
        if (!window.__makingAccount) document.getElementById('signupScreen')?.classList.remove('active');
        if (typeof showOnboardingWizard === 'function' && !window.__makingAccount) {
          showOnboardingWizard(targetUser.name || '');
        }
        if (typeof showToast === 'function' && !window.__makingAccount) {
          showToast('Complete your profile to show up in Discover.', 'info');
        }
      }
      
      // Wire up live real-time matches & messages listener immediately upon auth
      if (typeof listenToUserMatches === 'function' && typeof applyMatchesUpdate === 'function') {
        if (window._activeMatchesListener) {
          try { window._activeMatchesListener(); } catch (_) {}
        }
        window._activeMatchesListener = listenToUserMatches(applyMatchesUpdate);
      }
    } else {
      if (window._activeMatchesListener) {
        try { window._activeMatchesListener(); } catch (_) {}
        window._activeMatchesListener = null;
      }
      if (typeof window.purgeUserScopedData === 'function') {
        window.purgeUserScopedData();
      } else if (typeof purgeUserScopedData === 'function') {
        purgeUserScopedData();
      }
      window.__currentAuthUid = null;
       if (typeof appState !== 'undefined') {
         appState.isLoggedIn = false;
         appState.isVip = false;
       }
       if (window.appState) {
         window.appState.isLoggedIn = false;
         window.appState.isVip = false;
       }
      if (typeof window.resetLoginButton === 'function') window.resetLoginButton();
      if (typeof showScreen === 'function') showScreen('login');
      if (typeof updateHeader === 'function') updateHeader('login');
    }
  });
}

// ----------------------------------------------------------
// SWIPES & MATCHING
// ----------------------------------------------------------

// With a comment, a refusal comes back to the sheet that sent it instead of a passing message.
async function recordSwipeInBackend(targetUserId, action, note = '', about = null) {
  if (!fbAuth?.currentUser) await waitForAuthUser();
  if (!fbAuth?.currentUser) return { success: false, matched: false, error: 'Sign in required.' };

  try {
    const token = await fbAuth.currentUser.getIdToken();
    const res = await fetch(BACKEND_URL + '/swipes/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ targetUserId, action, ...(note ? { note, ...(about ? { about } : {}) } : {}) })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data?.success) {
      return { success: true, matched: Boolean(data.matched), matchId: data.matchId || null, swipesRemaining: data.swipesRemaining, superLikesLeft: data.superLikesLeft };
    }

    if (note && data.code === 'comment') return { success: false, matched: false, error: data.error };
    // Only the free daily limit opens the paywall. A 429 without "limited" means "slow down",
    // which can happen to paying members too.
    if (res.status === 429 && data.limited) {
      if (data.error) showToast(data.error, 'gold');
      return { success: false, matched: false, limited: true, error: data.error, swipesRemaining: 0 };
    }
    if (res.status === 429) {
      showToast(data.error || 'You’re swiping very fast. Wait a moment and try again.', 'info');
      return { success: false, matched: false, slowDown: true, error: data.error };
    }
    if (res.status === 403 && data.code === 'superlikes_used') {
      return { success: false, matched: false, superLikesUsed: true, superLikesLeft: 0, resetsAt: data.resetsAt, error: data.error };
    }

    if (res.status === 401) {
      showToast('Your session expired. Please sign in again.', 'error');
      try { await fbAuth.signOut(); } catch (_) {}
      return { success: false, matched: false, error: 'Authentication required.' };
    }

    showToast(data.error || 'Could not save your swipe. Please try again.', 'error');
    return { success: false, matched: false, error: data.error || 'Swipe failed.' };
  } catch (err) {
    console.warn('Backend swipe request failed:', err.message);
    if (note) return { success: false, matched: false, error: 'No connection. Your words are still here, so try again.' };
    showToast('Connection problem. Please try again.', 'error');
    return { success: false, matched: false, error: 'Backend unavailable.' };
  }
}

// Rewind: takes back a pass on the server, so the person stays back in Discover after a reload.
async function undoSwipeInBackend(targetUserId) {
  if (!fbAuth?.currentUser) return { success: false, error: 'Sign in required.' };
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/swipes/undo', { method: 'POST', headers, body: JSON.stringify({ targetUserId }) });
    const data = await res.json().catch(() => ({}));
    return { success: Boolean(res.ok && data.success), code: data.code || '', error: data.error || '' };
  } catch (_) {
    return { success: false, code: 'network', error: 'Connection problem. Please try again.' };
  }
}

// This week's Super Likes left and today's free rewind.
async function fetchSwipeAllowance() {
  if (!fbAuth?.currentUser) return null;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/swipes/allowance', { headers });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.success ? data : null;
  } catch (_) { return null; }
}

// Incognito (Platinum): only people you like can see you.
async function setIncognitoInBackend(on) {
  if (!fbAuth?.currentUser) return { success: false, error: 'Sign in required.' };
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/incognito', { method: 'POST', headers, body: JSON.stringify({ on: Boolean(on) }) });
    const data = await res.json().catch(() => ({}));
    return { success: Boolean(res.ok && data.success), code: data.code || '', error: data.error || '', until: data.until || null };
  } catch (_) {
    return { success: false, code: 'network', error: 'Connection problem. Please try again.' };
  }
}
window.undoSwipeInBackend = undoSwipeInBackend;
window.fetchSwipeAllowance = fetchSwipeAllowance;
window.setIncognitoInBackend = setIncognitoInBackend;

// Fetch all registered users from Firestore for the swipe card stack
async function fetchRealUsersFromFirestore() {
  if (!fbAuth?.currentUser) return [];
  try {
    const headers = await getBackendAuthHeaders();
    // Preferences are applied on the server so it can page past people who don't fit.
    const prefs = (typeof settings !== 'undefined' && settings) || window.settings || {};
    const me = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || {};
    const params = new URLSearchParams({ limit: '60' });
    if (Number(prefs.minAge) >= 18) params.set('minAge', String(prefs.minAge));
    if (Number(prefs.maxAge) >= 18) params.set('maxAge', String(prefs.maxAge));
    if (me.interestedIn) params.set('interestedIn', String(me.interestedIn));
    if (prefs.verifiedOnly) params.set('verifiedOnly', '1');
    // "Looking for", so a narrow choice is filled from everyone and not only from the cards already here.
    const wantIntent = typeof normalizeIntent === 'function' ? normalizeIntent(prefs.intent) : '';
    if (wantIntent) params.set('intent', wantIntent);
    // Settings > Distance, applied on the server so it can page past people who are too far.
    if (Number(prefs.maxDistance) >= 1) params.set('maxDistance', String(Math.floor(Number(prefs.maxDistance))));
    // This phone's own spot (already rounded to about 1 km), so distances show straight away.
    const myGeo = window.__myGeo;
    if (myGeo && Number.isFinite(myGeo.lat) && Number.isFinite(myGeo.lng)) {
      params.set('lat', String(myGeo.lat));
      params.set('lng', String(myGeo.lng));
    }
    // Whether this load had the phone's spot, so Discover loads again once it's known.
    window._discoverySentGeo = params.has('lat');
    const res = await fetch(BACKEND_URL + '/discovery?' + params.toString(), { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      // A new account that hasn't entered its email code yet: ask for it.
      if (handleEmailUnverified(res.status, data)) { window._discoveryWhy = { failed: 'email' }; return []; }
      window._discoveryWhy = { failed: res.status === 429 ? 'busy' : 'error' };
      throw new Error(data.error || 'Discovery request failed.');
    }
    // How many active people the server left out, by reason, so an empty Discover can say why.
    window._discoveryWhy = data.why && typeof data.why === 'object' ? data.why : {};
    if (typeof data.isVip === 'boolean' && typeof appState !== 'undefined') {
      appState.isVip = data.isVip;
      if (typeof updateLimitBadges === 'function') updateLimitBadges();
    }
    if (typeof data.swipesRemaining === 'number' && typeof updateSwipeCounter === 'function') {
      updateSwipeCounter(data.swipesRemaining);
    }
    return Array.isArray(data.users) ? data.users.map(u => ({
      ...u,
      photos: Array.isArray(u.photos) && u.photos.length > 0 ? u.photos : (u.image ? [u.image] : [])
    })) : [];
  } catch (err) {
    console.warn('Error fetching discovery feed:', err.message);
    if (!window._discoveryWhy || !window._discoveryWhy.failed) window._discoveryWhy = { failed: 'offline' };
    return [];
  }
}
// The phone's rough location (rounded to about 1 km) for distances on Discover cards. The
// server keeps it where only it can read it, and other people only ever see a whole-km distance.
async function saveMyLocationToBackend(lat, lng) {
  if (!fbAuth?.currentUser) return false;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/me/location', { method: 'POST', headers, body: JSON.stringify({ lat, lng }) });
    return res.ok;
  } catch (_) {
    return false;
  }
}
async function clearMyLocationInBackend() {
  if (!fbAuth?.currentUser) return false;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/me/location', { method: 'DELETE', headers });
    return res.ok;
  } catch (_) {
    return false;
  }
}
window.saveMyLocationToBackend = saveMyLocationToBackend;
window.clearMyLocationInBackend = clearMyLocationInBackend;

// People search runs on the backend (GET /profiles/search), which queries name prefixes and
// returns at most 20 active, unblocked people. It used to download every public profile.
async function searchUsersInFirestore(queryText) {
  if (!fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') return [];
  const q = String(queryText || '').trim();
  if (q.length < 2) return [];
  try {
    const token = await fbAuth.currentUser.getIdToken();
    // This phone's rough spot (about 1 km), so results show how far away each person is.
    const myGeo = window.__myGeo;
    const near = myGeo && Number.isFinite(myGeo.lat) && Number.isFinite(myGeo.lng) ? `&lat=${myGeo.lat}&lng=${myGeo.lng}` : '';
    const res = await fetch(BACKEND_URL + '/profiles/search?q=' + encodeURIComponent(q) + near, {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) return [];
    const data = await res.json();
    const blocked = window.__blockedUserIds || new Set();
    return Array.isArray(data.users) ? data.users.filter(u => u && u.id && !blocked.has(u.id)) : [];
  } catch (err) {
    console.warn('People search failed:', err.message);
    return [];
  }
}

// Cache of fetched public profiles to eliminate redundant N+1 queries across realtime snapshot updates
const _publicProfilesCache = new Map();

// Helper to resolve partner profile fast from memory cache, local matchedUsers, or Firestore in parallel
// fresh: read it from the database again (their photo, words and answers change).
async function resolvePartnerProfile(partnerId, { fresh = false } = {}) {
  if (!partnerId) return null;
  if (!fresh && _publicProfilesCache.has(partnerId)) {
    return _publicProfilesCache.get(partnerId);
  }
  // Check memory
  if (!fresh && typeof matchedUsers !== 'undefined' && Array.isArray(matchedUsers)) {
    const existing = matchedUsers.find(u => u.id === partnerId);
    if (existing && existing.name && existing.image && !existing.placeholder) {
      _publicProfilesCache.set(partnerId, existing);
      return existing;
    }
  }
  try {
    const userDoc = await fbDb.collection('public_profiles').doc(partnerId).get().catch(() => null);
    if (userDoc && userDoc.exists) {
      const data = userDoc.data();
      const profile = {
        name: data.displayName || data.name || 'Match',
        age: data.age || null,
        bio: data.bio || '',
        image: data.image || data.avatar || noPhotoPlaceholder(),
        interests: data.interests || [],
        // Their own answers from Edit profile, published by the server (only what they filled in).
        ...['intent', 'occupation', 'education', 'workout', 'drinking', 'smoking', 'height', 'languages', 'children', 'familyPlans'].reduce((o, k) => {
          if (typeof data[k] === 'string' && data[k]) o[k] = data[k];
          return o;
        }, {}),
        ...(Array.isArray(data.prompts) && data.prompts.length ? { prompts: data.prompts } : {}),
        ...(Array.isArray(data.padi) && data.padi.length ? { padi: data.padi } : {}),
        profileAt: Date.now()
      };
      _publicProfilesCache.set(partnerId, profile);
      return profile;
    }
  } catch (_) {}
  return null;
}

const _presenceReadAt = {};
// One match as the chat list and the chat use it: their profile, with the chat's latest line.
function matchEntry(partnerId, data, matchData) {
  const answers = {};
  for (const k of ['intent', 'occupation', 'education', 'workout', 'drinking', 'smoking', 'height', 'languages', 'children', 'familyPlans', 'prompts', 'padi', 'profileAt']) {
    if (data[k]) answers[k] = data[k];
  }
  return {
    id: partnerId,
    name: data.displayName || data.name || 'Match',
    age: data.age || null,
    bio: data.bio || '',
    image: data.image || data.avatar || noPhotoPlaceholder(),
    // Interests have two names: "interests" on a profile, "tags" on a match already on this phone.
    tags: data.interests || data.tags || [],
    ...answers,
    matchedAt: matchData.createdAt?.toMillis ? matchData.createdAt.toMillis() : 0,
    distance: '',
    lastMessage: matchData.lastMessage || '',
    lastSender: matchData.lastSender || '',
    lastUpdated: matchData.lastUpdated?.toMillis ? matchData.lastUpdated.toMillis() : (matchData.createdAt?.toMillis ? matchData.createdAt.toMillis() : Date.now()),
    isRealUser: true
  };
}

// Real-time listener for user's matches (Parallelized, cached, non-blocking)
function listenToUserMatches(callback) {
  if (!fbDb || !fbAuth?.currentUser) return null;
  const currentUserId = fbAuth.currentUser.uid;
  // What was still waiting for the server when the app was last closed.
  setTimeout(() => { flushMessagePushes(); flushUnsends(); }, 3000);

  try {
    return fbDb.collection('matches')
      .where('users', 'array-contains', currentUserId)
      .onSnapshot(async (snapshot) => {
        const validMatchDocs = snapshot.docs.filter(doc => {
          const matchData = doc.data();
          if (matchData.blocked === true) return false;
          const partnerId = matchData.users?.find(id => id !== currentUserId);
          if (!partnerId) return false;
          const isBlocked = (window.__blockedUserIds && window.__blockedUserIds.has(partnerId)) ||
            (typeof blockedUsers !== 'undefined' && Array.isArray(blockedUsers) && blockedUsers.some(b => b.id === partnerId));
          return !isBlocked;
        });

        // Parallel resolve of all partner profiles simultaneously
        const profilePromises = validMatchDocs.map(async (doc) => {
          const matchData = doc.data();
          const partnerId = matchData.users?.find(id => id !== currentUserId);
          const data = await resolvePartnerProfile(partnerId);
          if (!data) return null;

          // Cached presence if known
          const presCached = typeof _presenceCache !== 'undefined' ? _presenceCache[partnerId] : null;

          return {
            ...matchEntry(partnerId, data, matchData),
            isOnline: Boolean(presCached?.isOnline),
            lastSeen: presCached?.lastSeen || 0
          };
        });

        const results = await Promise.all(profilePromises);
        const matchedProfiles = results.filter(Boolean);

        // Sort matches by latest updated descending so new messages immediately go to the top
        matchedProfiles.sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0));

        // Immediately invoke callback with ready matches!
        callback(matchedProfiles);

        // Non-blocking background presence refresh (does not stall conversation list)
        (async () => {
          try {
            // Not the ones the chat list follows live already: reading them again with every
            // message cost ten reads each time.
            const followed = typeof _matchesPresenceListeners !== 'undefined' ? _matchesPresenceListeners : {};
            const presChecks = matchedProfiles.slice(0, 10).filter(p => !followed[p.id] && Date.now() - (_presenceReadAt[p.id] || 0) > 60000).map(async (p) => {
              _presenceReadAt[p.id] = Date.now();
              const presDoc = await fbDb.collection('presence').doc(p.id).get().catch(() => null);
              if (presDoc && presDoc.exists) {
                const pd = presDoc.data();
                let lastSeenMs = 0;
                if (typeof pd.lastSeen === 'number') lastSeenMs = pd.lastSeen;
                else if (pd.lastSeen?.toMillis) lastSeenMs = pd.lastSeen.toMillis();
                else if (pd.lastSeen?.seconds) lastSeenMs = pd.lastSeen.seconds * 1000;
                else if (pd.updatedAt) lastSeenMs = pd.updatedAt;
                const isOnline = Boolean(pd.isOnline && lastSeenMs && (Date.now() - lastSeenMs < 4 * 60 * 1000));
                if (typeof _presenceCache !== 'undefined') {
                  _presenceCache[p.id] = { isOnline, lastSeen: lastSeenMs };
                }
                p.isOnline = isOnline;
                p.lastSeen = lastSeenMs;
              }
            });
            await Promise.all(presChecks);
          } catch (_) {}
        })();

      }, (error) => {
        console.warn("Firestore matches listener offline/disabled:", error.message);
      });
  } catch (err) {
    console.warn("listenToUserMatches failed:", err.message);
    return null;
  }
}

// One-shot direct fetch of user matches (Parallelized & fast for pull-to-refresh & app resume)
async function fetchUserMatchesDirectly() {
  if (!fbDb || !fbAuth?.currentUser) return [];
  const currentUserId = fbAuth.currentUser.uid;
  try {
    const snapshot = await fbDb.collection('matches')
      .where('users', 'array-contains', currentUserId)
      .get();

    const validMatchDocs = snapshot.docs.filter(doc => {
      const matchData = doc.data();
      if (matchData.blocked === true) return false;
      const partnerId = matchData.users?.find(id => id !== currentUserId);
      if (!partnerId) return false;
      const isBlocked = (window.__blockedUserIds && window.__blockedUserIds.has(partnerId)) ||
        (typeof blockedUsers !== 'undefined' && Array.isArray(blockedUsers) && blockedUsers.some(b => b.id === partnerId));
      return !isBlocked;
    });

    const profilePromises = validMatchDocs.map(async (doc) => {
      const matchData = doc.data();
      const partnerId = matchData.users?.find(id => id !== currentUserId);
      const data = await resolvePartnerProfile(partnerId);
      if (!data) return null;
      return matchEntry(partnerId, data, matchData);
    });

    const results = await Promise.all(profilePromises);
    const matchedProfiles = results.filter(Boolean);
    matchedProfiles.sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0));
    return matchedProfiles;
  } catch (err) {
    console.warn("fetchUserMatchesDirectly failed:", err.message);
    return [];
  }
}

// ----------------------------------------------------------
// REALTIME MESSAGING
// ----------------------------------------------------------

// A chat loads in parts: its newest 60 messages first, older ones when they are asked for, and
// everything loaded stays live (ticks, reactions, deletions). Each part asks for twice as many as
// there are, in one query from there to the newest, so parts can't overlap or leave a hole.
//   callback(messages, { more, partial })   more: older ones exist on the server;
//                                           partial: from this phone only, the server hasn't answered
// Returns the function that stops it, with:
//   older()      the next part                 whole()      everything (for search)
//   backTo(id)   back to one message           again()      says what it has once more
// The three that load answer true once their messages have been handed to callback.
// sinceMs: this person cleared the chat then, so what came before isn't downloaded.
const CHAT_PART = 60;
const CHAT_PART_WAIT_MS = 6000;
function listenToRealtimeMessages(matchId, callback, sinceMs = 0) {
  if (!fbDb) return null;
  const all = fbDb.collection('matches').doc(matchId).collection('messages');
  const sentAt = (m) => { const t = m && m.timestamp; return t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : Infinity; };
  const stampOf = (ms) => firebase.firestore.Timestamp.fromMillis(ms);
  const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
  let list = [], info = null, live = null, next = null, stopped = false;
  const close = (part) => { if (!part) return; clearTimeout(part.timer); part.closed = true; if (part.off) { try { part.off(); } catch (_) {} } };
  const settle = (part, ok) => { if (part && part.done) { const d = part.done; part.done = null; d(ok); } };

  function show(part, snapshot) {
    const partial = Boolean(snapshot.metadata && snapshot.metadata.fromCache);
    // _pending: still only on this phone (offline or sending), shown with a clock.
    // Deleted messages stay in the list: the chat shows "This message was deleted" in their place.
    const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), _pending: Boolean(doc.metadata && doc.metadata.hasPendingWrites) }));
    const have = new Set(docs.map(m => m.id)), first = docs.length ? sentAt(docs[0]) : Infinity;
    const full = Boolean(part.size) && docs.length >= part.size;
    // A new message pushes the oldest one out of the newest 60. It is still part of the chat.
    // (One that was never accepted has no time yet, and isn't.)
    const before = list.filter(m => !have.has(m.id) && Number.isFinite(sentAt(m)) && (partial || (full && sentAt(m) <= first)));
    list = before.concat(docs);
    info = { more: full || Boolean(part.from), partial };
    callback(list.slice(), { ...info });
    // From now on it runs from its first message, not by number, so that none falls out of it.
    if (before.length && full && !partial && !next && !stopped) load({ from: Math.min(...before.map(sentAt)), same: true });
  }
  function start(part) {
    let messages = all.orderBy('timestamp', 'asc');
    if (part.from) messages = messages.startAt(stampOf(part.from));
    else if (sinceMs > 0) messages = messages.startAfter(stampOf(sinceMs));
    if (part.size) messages = messages.limitToLast(part.size);
    const take = (snapshot) => {
      if (part === next) { close(live); live = part; next = null; clearTimeout(part.timer); }
      show(part, snapshot);
      settle(part, true);
    };
    const off = messages.onSnapshot({ includeMetadataChanges: true }, snapshot => {
      if (stopped || part.closed) return;
      part.last = snapshot;
      // An older part waits for the server, as this phone may hold only some of it. With no
      // network, or a very slow one, what the phone has is shown and the rest follows by itself.
      if (part === next && snapshot.metadata && snapshot.metadata.fromCache && !part.tired && !offline()) return;
      take(snapshot);
    }, (error) => {
      if (part.closed) return;
      console.warn("Firestore messages listener offline/disabled:", error.message);
      if (part === next) next = null; else stop.dead = true;
      settle(part, false);
    });
    part.off = off;
    if (part.closed) { try { off(); } catch (_) {} }
    if (part === next) part.timer = setTimeout(() => { part.tired = true; if (part === next && part.last) take(part.last); }, CHAT_PART_WAIT_MS);
  }
  function load(part) {
    if (stopped || stop.dead) return Promise.resolve(false);
    if (next) { const old = next; next = null; close(old); settle(old, false); }
    part.promise = new Promise(r => { part.done = r; });
    next = part;
    try { start(part); } catch (err) { console.warn('older messages:', err.message); next = null; settle(part, false); }
    return part.promise;
  }
  const soon = (p) => Promise.race([p.catch(() => null), new Promise(r => setTimeout(() => r(null), CHAT_PART_WAIT_MS))]);
  const stop = () => { stopped = true; for (const p of [live, next]) { close(p); settle(p, false); } live = next = null; };
  stop.older = () => next && !next.same ? next.promise : info && !info.more ? Promise.resolve(true) : load({ size: Math.max(CHAT_PART, list.length) * 2 });
  stop.whole = () => info && !info.more && !info.partial ? Promise.resolve(true) : load({});
  stop.backTo = async (id) => {
    const byId = async (source) => {
      // A reply made before the message got its id from the server remembers the phone's own.
      if (String(id).startsWith('local_')) { const s = await all.where('localId', '==', id).limit(1).get({ source }); return s.docs[0] || null; }
      const s = await all.doc(id).get({ source });
      return s.exists ? s : null;
    };
    const doc = await byId('cache').catch(() => null) || await soon(byId('server'));
    const at = doc ? sentAt(doc.data()) : Infinity;
    if (stopped || !doc || !Number.isFinite(at) || at <= sinceMs) return false;
    if (list.some(m => m.id === doc.id)) return true;
    // A little of what came before it too, so it isn't the very first thing on the screen.
    const above = await soon(all.orderBy('timestamp', 'desc').startAfter(stampOf(at)).limit(20).get());
    const from = above && above.docs.length ? sentAt(above.docs[above.docs.length - 1].data()) : at;
    return load({ from: Math.max(Math.min(from, at), sinceMs + 1) });
  };
  stop.again = () => { if (info && !stopped) callback(list.slice(), { ...info }); };
  stop.dead = false;
  try {
    live = { size: CHAT_PART };
    start(live);
    return stop;
  } catch (err) {
    console.warn("listenToRealtimeMessages failed:", err.message);
    return null;
  }
}

// An open plan to meet may be further up than the part of the chat that is loaded.
async function openPlansIn(matchId) {
  if (!fbDb || !matchId) return [];
  const snap = await fbDb.collection('matches').doc(matchId).collection('messages').where('linkupOpen', '==', true).limit(5).get();
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}
window.openPlansIn = openPlansIn;

// ---------- Message notifications that always get through ----------
// After a message reaches the server, the other person is notified through the backend. If that
// call fails (weak network, app closed), it is kept on the phone and retried: at once when the
// network returns, then after 3, 10, 30, 60 s and every 2 minutes, and again on the next start.
// The server ignores a repeat of the same message, so retries never notify twice.
const PUSH_OUTBOX_KEY = 'hmbs_push_outbox';
let _pushOutbox = [];
try { _pushOutbox = JSON.parse(localStorage.getItem(PUSH_OUTBOX_KEY) || '[]').filter(p => p && Date.now() - (p.at || 0) < 24 * 3600 * 1000); } catch (_) { _pushOutbox = []; }
let _pushFlushing = false, _pushTimer = null, _pushTries = 0;
function _savePushOutbox() { try { localStorage.setItem(PUSH_OUTBOX_KEY, JSON.stringify(_pushOutbox.slice(-50))); } catch (_) {} }
function queueMessagePush(p) {
  if (!p || !p.toUserId || !p.matchId) return;
  if (p.msgId && _pushOutbox.some(x => x.msgId === p.msgId)) return;
  _pushOutbox.push({ ...p, at: Date.now() });
  _savePushOutbox();
  flushMessagePushes();
}
async function flushMessagePushes() {
  if (_pushFlushing || !_pushOutbox.length || !fbAuth?.currentUser) return;
  _pushFlushing = true;
  clearTimeout(_pushTimer);
  try {
    const headers = await getBackendAuthHeaders();
    while (_pushOutbox.length) {
      const p = _pushOutbox[0];
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const kill = setTimeout(() => ctrl && ctrl.abort(), 12000);
      let res;
      try { res = await fetch(BACKEND_URL + '/fcm/new-message', { method: 'POST', headers, body: JSON.stringify({ toUserId: p.toUserId, matchId: p.matchId, msgId: p.msgId, messageText: p.messageText, fromUserName: (window.currentUser && window.currentUser.name) || '' }), signal: ctrl ? ctrl.signal : undefined }); }
      finally { clearTimeout(kill); }
      // Sent, or refused for good (not a match any more, bad request): either way, done with it.
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 408)) { _pushOutbox.shift(); _savePushOutbox(); _pushTries = 0; continue; }
      throw new Error('push ' + res.status);
    }
  } catch (_) {
    _pushTries++;
    const wait = [3, 10, 30, 60][_pushTries - 1] || 120;
    _pushTimer = setTimeout(flushMessagePushes, wait * 1000);
  } finally { _pushFlushing = false; }
}
window.addEventListener('online', () => { _pushTries = 0; flushMessagePushes(); });
window.queueMessagePush = queueMessagePush;
window.flushMessagePushes = flushMessagePushes;

async function sendRealtimeMessage(matchId, text, isVoice = false, audioUrl = "", imageUrl = "", replyTo = null, videoUrl = "", isVideo = false, localId = "", duration = "", extra = null) {
  if (!fbDb || !fbAuth?.currentUser || !matchId) return false;
  if (window.currentUser?.suspended === true || (typeof currentUser !== 'undefined' && currentUser?.suspended)) {
    if (typeof showToast === 'function') showToast('Your account is suspended. Messaging is disabled.', 'error');
    return false;
  }
  const currentUserId = fbAuth.currentUser.uid;

  try {
    const matchRef = fbDb.collection('matches').doc(matchId);
    // The phone's copy first (instant, works offline); the server only if the phone has none,
    // and never for more than 4 s. The rules check the match on the server anyway.
    let matchSnap = await matchRef.get({ source: 'cache' }).catch(() => null);
    if (!matchSnap || !matchSnap.exists) {
      matchSnap = await Promise.race([matchRef.get().catch(() => null), new Promise(r => setTimeout(() => r(null), 4000))]);
    }
    if (matchSnap && !matchSnap.exists) {
      if (typeof showToast === 'function') showToast('You can only message people you’ve matched with.', 'info');
      return false;
    }
    let users = (matchSnap && matchSnap.exists) ? matchSnap.data()?.users : null;

    // Auto-resolve users from matchId if match document is not yet initialized
    if (!Array.isArray(users) || users.length !== 2 || !users.includes(currentUserId)) {
      const parts = matchId.split('_');
      if (parts.length === 2 && parts.includes(currentUserId)) {
        users = parts;
      }
    }

    if (!Array.isArray(users) || !users.includes(currentUserId)) {
      console.warn('sendRealtimeMessage: active match not found or access denied');
      return false;
    }

    if (matchSnap && matchSnap.exists && matchSnap.data()?.blocked === true) {
      if (typeof showToast === 'function') showToast('Cannot send message: Match has ended.', 'error');
      return false;
    }

    const partnerId = users.find(id => id !== currentUserId);
    if (partnerId && (
      (window.__blockedUserIds && window.__blockedUserIds.has(partnerId)) ||
      (typeof blockedUsers !== 'undefined' && Array.isArray(blockedUsers) && blockedUsers.some(b => b.id === partnerId))
    )) {
      if (typeof showToast === 'function') showToast('Cannot send message: This user is blocked.', 'error');
      return false;
    }

    const isVideoMsg = Boolean(isVideo || videoUrl);
    const msgData = {
      sender: currentUserId,
      text: text || "",
      isVoice: isVoice,
      audioUrl: audioUrl,
      imageUrl: isVideoMsg ? '' : (imageUrl || ''),
      videoUrl: isVideoMsg ? (videoUrl || imageUrl || '') : '',
      isVideo: isVideoMsg,
      duration: duration || (isVoice ? '0:05' : ''),
      read: false,
      timestamp: firebase.firestore.FieldValue.serverTimestamp()
    };
    if (replyTo) msgData.replyTo = replyTo;
    if (localId) msgData.localId = localId;
    if (extra && extra.sticker === true) msgData.sticker = true;
    if (extra && extra.forwarded === true) msgData.forwarded = true;

    // The chat's latest message (the match itself already exists: only the backend creates one).
    const previewText = (extra && extra.sticker) ? 'Sticker' : text || (isVoice ? '🎤 Voice note' : (isVideoMsg ? '📹 Video' : (imageUrl ? '📷 Photo' : 'New message')));
    // The message and the chat's latest line are saved together, on the phone first (shown with a
    // clock), and sent by Firestore as soon as there is any network, even after the app restarts.
    // Nothing here waits for the server, so a weak connection never holds a message back.
    const msgRef = matchRef.collection('messages').doc();
    const batch = fbDb.batch();
    batch.set(msgRef, msgData);
    batch.set(matchRef, { lastMessage: previewText, lastSender: currentUserId, lastUpdated: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
    batch.commit().then(() => {
      // On the server now: tell the other person (retried until it gets through).
      if (partnerId) queueMessagePush({ toUserId: partnerId, matchId, msgId: msgRef.id, messageText: previewText });
    }).catch((err) => {
      console.warn('message not accepted by the server:', err && err.message);
      try { window.dispatchEvent(new CustomEvent('hmbs-send-failed', { detail: { matchId, localId, partnerId, code: err && err.code } })); } catch (_) {}
    });
    return true;
  } catch (err) {
    console.error("sendRealtimeMessage failed:", err);
    return false;
  }
}

window.deleteRealtimeMessage = deleteRealtimeMessage;

// Clear / delete / unmatch run on the backend: the rules don't let a client delete the match
// or the other person's messages, so doing it here silently failed and the chat came back.
async function endMatchOnServer(partnerId, action) {
  if (!fbAuth?.currentUser || !partnerId) return false;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/matches/end', { method: 'POST', headers, body: JSON.stringify({ partnerId, action }) });
    return res.ok;
  } catch (err) {
    console.warn('endMatchOnServer failed:', err.message);
    return false;
  }
}
window.endMatchOnServer = endMatchOnServer;

// "Clear chat", for me only. Kept on my own account, which only I can write, so the other person
// can't clear or hide anything in my copy. Saved on the phone first and sent when there is network.
function saveChatCleared(partnerId, upTo) {
  const uid = fbAuth?.currentUser?.uid;
  if (!fbDb || !uid || !partnerId || !(upTo > 0)) return;
  fbDb.collection('users').doc(uid).set({ clearedChats: { [partnerId]: upTo } }, { merge: true })
    .catch(err => console.warn('Could not save "clear chat":', err.message));
}
window.saveChatCleared = saveChatCleared;

// "Delete for everyone", like WhatsApp: the message stays for both people as
// "This message was deleted", with its words, media, quote and reactions wiped.
// Step 1 (allowed by every version of the rules) marks it deleted at once, so both phones show
// the note. Step 2 is the server's: it keeps what was said for 30 days in case it is reported, and
// wipes it from the chat. Until the server has answered, step 2 waits on this phone and is tried
// again: when the network returns, every couple of minutes, and at the next start.
const UNSEND_KEY = 'hmbs_unsend';
const UNSEND_GIVE_UP_MS = 7 * 24 * 3600 * 1000;
let _unsendRunning = false, _unsendTimer = null;
function readUnsends() { try { const l = JSON.parse(localStorage.getItem(UNSEND_KEY) || '[]'); return Array.isArray(l) ? l.filter(u => u && u.matchId && u.messageId && u.uid) : []; } catch (_) { return []; } }
function saveUnsends(list) { try { if (list.length) localStorage.setItem(UNSEND_KEY, JSON.stringify(list.slice(-300))); else localStorage.removeItem(UNSEND_KEY); return true; } catch (_) { return false; } }
async function flushUnsends() {
  const uid = fbAuth?.currentUser?.uid;
  if (_unsendRunning || !uid || !readUnsends().some(u => u.uid === uid)) return;
  _unsendRunning = true;
  clearTimeout(_unsendTimer); _unsendTimer = null;
  try {
    // One deleted while it was still being sent has to reach the server first, or there is nothing
    // there to wipe and its words would arrive afterwards.
    await Promise.race([fbDb.waitForPendingWrites(), new Promise((_, no) => setTimeout(() => no(new Error('offline')), 15000))]);
    for (const u of readUnsends().filter(x => x.uid === uid)) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const kill = setTimeout(() => ctrl && ctrl.abort(), 12000);
      let status = 0;
      try { status = (await fetch(BACKEND_URL + '/chats/unsend', { method: 'POST', headers: await getBackendAuthHeaders(), body: JSON.stringify({ matchId: u.matchId, messageId: u.messageId }), signal: ctrl ? ctrl.signal : undefined })).status; }
      catch (_) {} finally { clearTimeout(kill); }
      const late = Date.now() - (u.at || 0) > UNSEND_GIVE_UP_MS;
      if (!((status >= 200 && status < 300) || status === 400 || status === 403 || late)) throw new Error('unsend ' + status);
      if (late && !(status >= 200 && status < 300)) wipeOwnMessage(u.matchId, u.messageId);
      saveUnsends(readUnsends().filter(x => !(x.matchId === u.matchId && x.messageId === u.messageId)));
    }
  } catch (_) {
    _unsendTimer = setTimeout(flushUnsends, 2 * 60 * 1000);
  } finally { _unsendRunning = false; }
  if (!_unsendTimer && readUnsends().some(u => u.uid === uid)) flushUnsends();
}
window.addEventListener('online', () => { flushUnsends(); });
window.flushUnsends = flushUnsends;
// The server couldn't be reached for a week: the words still go.
function wipeOwnMessage(matchId, messageId) {
  return fbDb.collection('matches').doc(matchId).collection('messages').doc(messageId).update({
    deleted: true,
    deletedAt: firebase.firestore.FieldValue.serverTimestamp(),
    text: '',
    imageUrl: '',
    audioUrl: '',
    videoUrl: '',
    replyTo: null,
    reactions: {}
  }).catch(err => console.warn('Could not wipe a deleted message:', err.message));
}
async function deleteRealtimeMessage(matchId, messageId) {
  if (!fbDb || !matchId || !messageId) return false;
  const marked = fbDb.collection('matches').doc(matchId).collection('messages').doc(messageId).update({ deleted: true });
  const uid = fbAuth?.currentUser?.uid;
  // No room on the phone to remember it: wiped from here, without the server's copy.
  if (uid && saveUnsends([...readUnsends().filter(u => !(u.matchId === matchId && u.messageId === messageId)), { uid, matchId, messageId, at: Date.now() }])) flushUnsends();
  else wipeOwnMessage(matchId, messageId);
  try { await marked; return true; } catch (err) { console.warn('deleteRealtimeMessage: could not mark it deleted:', err.message); }
  return false;
}

// After the newest message is deleted or edited, point the match summary (what the chat list
// shows) at the newest message that's still there, so nobody sees words that no longer exist.
async function refreshMatchPreview(matchId) {
  if (!fbDb || !matchId || !fbAuth?.currentUser) return;
  try {
    const matchRef = fbDb.collection('matches').doc(matchId);
    const snap = await matchRef.collection('messages').orderBy('timestamp', 'desc').limit(10).get();
    const doc = snap.docs.find(d => { const m = d.data() || {}; return !m.viewOnceOpened; });
    if (!doc) {
      await matchRef.set({ lastMessage: '', lastSender: '' }, { merge: true });
      return;
    }
    const m = doc.data() || {};
    // The newest one was deleted for everyone: the chat list says so (the sender's says "You deleted this message").
    const text = m.deleted ? 'This message was deleted' : m.text || (m.viewOnce ? (m.viewOnceKind === 'video' ? '📹 Video (view once)' : '📷 Photo (view once)')
      : (m.isVoice ? '🎤 Voice note' : (m.videoUrl ? '📹 Video' : (m.imageUrl ? '📷 Photo' : ''))));
    await matchRef.set({ lastMessage: text, lastSender: m.sender || '', lastUpdated: m.timestamp || firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
  } catch (err) {
    console.warn('refreshMatchPreview failed:', err.message);
  }
}
window.refreshMatchPreview = refreshMatchPreview;

async function editRealtimeMessage(matchId, messageId, newText) {
  if (!fbDb || !matchId || !messageId) return;
  try {
    await fbDb.collection('matches').doc(matchId).collection('messages').doc(messageId).update({
      text: newText,
      edited: true,
      editedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (err) {
    console.warn("editRealtimeMessage error:", err.message);
  }
}

async function reactRealtimeMessage(matchId, messageId, emoji, fallbackLocalId) {
  if (!fbDb || !fbAuth?.currentUser || !matchId || !emoji) return;
  
  let resolvedId = messageId;
  
  // If no direct Firestore doc ID, try to find by localId field
  if (!resolvedId && fallbackLocalId) {
    try {
      const snap = await fbDb.collection('matches').doc(matchId).collection('messages')
        .where('localId', '==', fallbackLocalId).limit(1).get();
      if (!snap.empty) {
        resolvedId = snap.docs[0].id;
      }
    } catch (e) {
      console.warn("reactRealtimeMessage localId lookup failed:", e.message);
    }
  }
  
  if (!resolvedId) {
    console.warn("reactRealtimeMessage: no valid messageId to react to", { matchId, messageId, fallbackLocalId });
    return;
  }
  
  const uid = fbAuth.currentUser.uid;
  const msgRef = fbDb.collection('matches').doc(matchId).collection('messages').doc(resolvedId);
  try {
    await fbDb.runTransaction(async (transaction) => {
      const doc = await transaction.get(msgRef);
      if (!doc.exists) {
        console.warn("reactRealtimeMessage: doc not found", resolvedId);
        return;
      }
      const data = doc.data() || {};
      const reactions = data.reactions || {};
      const currentList = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];
      let updatedList;
      if (currentList.includes(uid)) {
        updatedList = currentList.filter(id => id !== uid);
      } else {
        // One reaction per person: remove my earlier one first.
        Object.keys(reactions).forEach(k => {
          if (Array.isArray(reactions[k])) reactions[k] = reactions[k].filter(id => id !== uid);
          if (!reactions[k] || !reactions[k].length) delete reactions[k];
        });
        updatedList = [...currentList, uid];
      }
      if (updatedList.length) reactions[emoji] = updatedList; else delete reactions[emoji];
      transaction.update(msgRef, { reactions: reactions });
      console.log("reactRealtimeMessage: updated reaction", { resolvedId, emoji, count: updatedList.length });
    });
  } catch (err) {
    console.warn("reactRealtimeMessage error:", err.message);
  }
}

// ----------------------------------------------------------
// CLOUD FILE UPLOADS (Profile Photo, Voice Note, Chat Media)
// ----------------------------------------------------------

// When the project's Cloud Storage bucket does not exist (e.g. Spark plan, Storage
// never set up) every upload attempt is doomed. Trying it first used to delay each
// photo / voice note by ~10s before the inline fallback delivered it. Remember the
// failure (30 min, per device) so later sends skip straight to the inline path.
const STORAGE_UNAVAILABLE_KEY = 'hm_storage_unavailable_until';
const STORAGE_UNAVAILABLE_TTL_MS = 30 * 60 * 1000;
// Largest file we will inline as a data URL (base64 is ~4/3 the size and a Firestore
// document is capped at 1 MiB).
const INLINE_MEDIA_MAX_BYTES = 600 * 1024;

function markCloudStorageUnavailable() {
  window._firebaseStorageDisabled = true;
  try { localStorage.setItem(STORAGE_UNAVAILABLE_KEY, String(Date.now() + STORAGE_UNAVAILABLE_TTL_MS)); } catch (_) {}
}
try {
  if (Number(localStorage.getItem(STORAGE_UNAVAILABLE_KEY) || 0) > Date.now()) window._firebaseStorageDisabled = true;
} catch (_) {}

const BACKEND_MEDIA_KEY = 'hm_backend_media';
try { window._backendMediaUpload = localStorage.getItem(BACKEND_MEDIA_KEY) === '1'; } catch (_) { window._backendMediaUpload = false; }
// Videos travel as base64 in one request (15 MB limit on the server, base64 adds a third).
const BACKEND_MEDIA_MAX_BYTES = 10 * 1024 * 1024;
function canUploadMedia() {
  if (!fbAuth?.currentUser) return false;
  return Boolean(window._backendMediaUpload || (fbApp && !window._firebaseStorageDisabled));
}
window.canUploadMedia = canUploadMedia;

async function uploadViaBackendProxy(file, storagePath, contentType, safeName) {
  if (file.size > BACKEND_MEDIA_MAX_BYTES) {
    window._lastMediaUploadError = 'too_big';
    return null;
  }
  const token = await fbAuth.currentUser.getIdToken();
  const base64 = await readFileAsDataUrl(file);
  if (!base64) return null;
  const res = await fetch(BACKEND_URL + '/media/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ dataBase64: base64, contentType, path: storagePath, fileName: safeName })
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data?.success && data?.url) return data.url;
  window._lastMediaUploadError = data?.error || `Upload failed (HTTP ${res.status})`;
  return null;
}

// Straight to Cloudinary with a ticket signed by the server: one hop, real progress, and no
// base64 (a third smaller and no 10 MB proxy limit). onProgress(0..1) drives the bubble's ring.
function setUploadProgress(id, fraction) {
  if (!id) return;
  document.querySelectorAll(`[data-upload-id="${CSS.escape(String(id))}"]`).forEach(el => {
    el.style.setProperty('--p', String(Math.max(0, Math.min(1, fraction))));
    el.classList.toggle('has-progress', fraction > 0);
  });
}
window.setUploadProgress = setUploadProgress;

async function uploadDirectToCloudinary(file, storagePath, kind) {
  const headers = await getBackendAuthHeaders();
  const signRes = await fetch(BACKEND_URL + '/media/sign', { method: 'POST', headers, body: JSON.stringify({ path: storagePath, kind }) });
  const ticket = await signRes.json().catch(() => ({}));
  if (!signRes.ok || !ticket.uploadUrl) throw new Error(ticket.error || 'no_ticket');
  return new Promise((resolve, reject) => {
    const form = new FormData();
    Object.entries(ticket.fields).forEach(([k, v]) => form.append(k, String(v)));
    form.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', ticket.uploadUrl);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setUploadProgress(file._hmMsgId, e.loaded / e.total); };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch (_) {}
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) resolve(data.secure_url);
      else reject(new Error((data.error && data.error.message) || `HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('network'));
    xhr.ontimeout = () => reject(new Error('timeout'));
    xhr.timeout = 5 * 60 * 1000;
    xhr.send(form);
  });
}

// Ask the backend once whether a Storage bucket is configured. Until it says yes, small
// photos and voice notes go inline with the message: trying an unprovisioned bucket first
// cost ~8 s (client put timeout) plus the backend's own failed attempt, ~16 s per voice note.
window._cloudStorageConfirmed = false;
function checkCloudStorageAvailability() {
  if (typeof BACKEND_URL === 'undefined' || typeof fetch !== 'function') return Promise.resolve();
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = setTimeout(() => ctrl && ctrl.abort(), 60000);
  return fetch(BACKEND_URL + '/health', ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' }).then(r => r.json()).then(h => {
    const storage = h && h.dependencies && h.dependencies.storage;
    // No Firebase bucket, but the backend hosts media itself (Cloudinary): send files there.
    const viaBackend = Boolean(h && h.dependencies && h.dependencies.mediaHost === 'cloudinary');
    window._backendMediaUpload = viaBackend;
    try { localStorage.setItem(BACKEND_MEDIA_KEY, viaBackend ? '1' : '0'); } catch (_) {}
    if (storage === true) {
      // Configured on the server. A failure this device actually saw (remembered for
      // 30 minutes) still wins, so a configured-but-broken bucket doesn't bring the wait back.
      window._cloudStorageConfirmed = true;
    } else if (storage === false) {
      markCloudStorageUnavailable();
    }
  }).catch(() => {}).finally(() => clearTimeout(t));
}
setTimeout(checkCloudStorageAvailability, 0);
// Re-ask (at most every 20 s) when a video is about to be sent and media hosting isn't known yet.
let _mediaHostCheckedAt = 0;
async function refreshMediaHost() {
  if (Date.now() - _mediaHostCheckedAt < 20000) return;
  _mediaHostCheckedAt = Date.now();
  await checkCloudStorageAvailability();
}
window.refreshMediaHost = refreshMediaHost;

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function uploadFileToBackend(file, path, returnMetadata = false, customContentType = '') {
  window._lastMediaUploadError = null;
  if ((!fbApp && !window._backendMediaUpload) || !fbAuth?.currentUser) {
    window._lastMediaUploadError = !fbApp ? 'Firebase Storage is not initialized.' : 'Sign in before uploading.';
    return null;
  }
  if (window._firebaseStorageDisabled || !window._cloudStorageConfirmed) {
    // Storage not confirmed available: no network round trip. Small non-video files are
    // inlined (same result the backend fallback produced, minus the ~16 s wait).
    const contentType = customContentType || file.type || '';
    const looksVideo = contentType.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(file.name || '');
    const isAudioType = contentType.startsWith('audio/');
    if ((!looksVideo || isAudioType) && file.size <= INLINE_MEDIA_MAX_BYTES) {
      const inline = await readFileAsDataUrl(file);
      if (inline) return returnMetadata ? { url: inline, storagePath: '' } : inline;
    }
    if (window._backendMediaUpload) {
      const parts = String(path).split('/').filter(Boolean);
      const sp = (parts[0] === 'chat_images' || parts[0] === 'chat_videos') ? `chat_media/${parts[1] || ''}` : parts.join('/');
      const ct = contentType || (looksVideo ? 'video/mp4' : 'application/octet-stream');
      const name = String(file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
      const kind = ct.startsWith('image/') ? 'image' : (ct.startsWith('video/') || looksVideo ? 'video' : '');
      if (kind) {
        try {
          const url = await uploadDirectToCloudinary(file, sp, kind);
          return returnMetadata ? { url, storagePath: sp } : url;
        } catch (e) {
          console.warn('Direct upload failed, trying the server route:', e?.message);
        }
      }
      try {
        const url = await uploadViaBackendProxy(file, sp, ct, name);
        return url ? (returnMetadata ? { url, storagePath: sp } : url) : null;
      } catch (e) {
        window._lastMediaUploadError = e?.message || 'Upload failed';
        return null;
      }
    }
    if (window._firebaseStorageDisabled) {
      window._lastMediaUploadError = 'Firebase Storage is not provisioned on this plan.';
      return null;
    }
    // Status still unknown and the file is too big to inline: try Storage as before.
  }
  try {
    const uid = fbAuth.currentUser.uid;
    const pathParts = String(path).split('/').filter(Boolean);
    const root = pathParts[0];
    const matchId = root === 'chat_media' && pathParts.length > 1 ? pathParts[1] : '';
    const allowedRoots = new Set(['stories', 'voicenotes', 'chat_media', 'chat_images', 'chat_videos']);
    if (!allowedRoots.has(root) || !fbAuth?.currentUser) return null;
    if (root === 'chat_media' && !matchId) {
      window._lastMediaUploadError = 'Chat media requires a match scope.';
      return null;
    }
    const isVid = Boolean(
      (file.type && file.type.startsWith('video/')) ||
      (file.name && file.name.match(/\.(mp4|mov|webm|m4v|3gp|mkv)$/i)) ||
      (customContentType && customContentType.startsWith('video/')) ||
      path === 'chat_videos'
    );
    const isAud = Boolean(
      (file.type && file.type.startsWith('audio/')) ||
      (file.name && file.name.match(/\.(webm|mp3|m4a|wav|ogg|aac)$/i)) ||
      (customContentType && customContentType.startsWith('audio/')) ||
      path === 'voicenotes'
    );
    const defaultExt = isAud ? '.webm' : (isVid ? '.mp4' : '.jpg');
    const safeName = String(file.name || ('file' + defaultExt)).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const storagePath = (root === 'chat_images' || root === 'chat_videos' || (root === 'chat_media' && matchId))
      ? `chat_media/${matchId}`
      : root;
    if (!fbStorage && await loadFirebasePart('storage')) fbStorage = firebase.storage();
    if (!fbStorage) throw new Error('Firebase Storage could not be loaded.');
    const storageRef = fbStorage.ref(`${storagePath}/${uid}/${Date.now()}_${safeName}`);
    const metadata = {
      contentType: customContentType || file.type || (isAud ? 'audio/webm' : (isVid ? 'video/mp4' : 'image/jpeg'))
    };

    let snapshot;
    try {
      const putPromise = storageRef.put(file, metadata);
      // Small files (photos, voice notes) should upload in a couple of seconds; a long
      // wait here just delays delivery. Videos legitimately need longer.
      const putTimeoutMs = isVid ? 25000 : 8000;
      const putTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Storage put timeout')), putTimeoutMs));
      snapshot = await Promise.race([putPromise, putTimeout]);
      const downloadUrl = await snapshot.ref.getDownloadURL();
      return returnMetadata ? { url: downloadUrl, storagePath: snapshot.ref.fullPath } : downloadUrl;
    } catch (putErr) {
      if (putErr?.code === 'storage/bucket-not-found' || putErr?.code === 'storage/project-not-found') {
        markCloudStorageUnavailable();
      }
      window._lastMediaUploadError = `Storage upload failed: ${putErr?.code || 'unknown'} — ${putErr?.message || 'unknown error'}`;
      console.warn('Direct Firebase Storage put failed/timed out, attempting backend upload fallback:', putErr?.message);

      // Attempt backend proxy upload to bypass browser CORS / client storage restrictions
      try {
        const token = await fbAuth.currentUser.getIdToken();
        const base64 = await readFileAsDataUrl(file);
        if (base64) {
          const res = await fetch(BACKEND_URL + '/media/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + token
            },
            body: JSON.stringify({
              dataBase64: base64,
              contentType: metadata.contentType,
              path: storagePath,
              fileName: safeName
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.success && data?.url) {
              // The backend only answers with an inline data: URL when it could not
              // save to a bucket, so Cloud Storage is unusable: stop retrying it.
              if (String(data.url).startsWith('data:')) markCloudStorageUnavailable();
              return returnMetadata ? { url: data.url, storagePath: `${storagePath}/${uid}/${safeName}` } : data.url;
            }
          }
        }
      } catch (backendErr) {
        console.warn('Backend upload proxy error:', backendErr.message);
      }
      return null;
    }
  } catch (err) {
    if (err?.code === 'storage/bucket-not-found' || err?.code === 'storage/project-not-found') {
      markCloudStorageUnavailable();
    }
    window._lastMediaUploadError = window._lastMediaUploadError || `Storage error: ${err?.code || 'unknown'} — ${err?.message || 'unknown error'}`;
    return null;
  }
}

// ----------------------------------------------------------
// PAYSTACK PAYMENT INTEGRATION
// ----------------------------------------------------------

// Paystack's script loads only when someone is about to pay (the paywall opens), not with the app.
let _paystackLoading = null;
function loadPaystack() {
  if (typeof PaystackPop !== 'undefined') return Promise.resolve(true);
  if (_paystackLoading) return _paystackLoading;
  _paystackLoading = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://js.paystack.co/v1/inline.js';
    s.async = true;
    s.onload = () => resolve(typeof PaystackPop !== 'undefined');
    s.onerror = () => { _paystackLoading = null; resolve(false); };
    document.head.appendChild(s);
  });
  return _paystackLoading;
}
window.loadPaystack = loadPaystack;

async function triggerPaystackPayment(planName, amountInNaira, onSuccessCallback) {
  if (!fbAuth?.currentUser) {
    showToast("Sign in to get a membership.", "error");
    return;
  }
  if (!PAYSTACK_PUBLIC_KEY || PAYSTACK_PUBLIC_KEY.includes("REPLACE_WITH_YOUR_LIVE_PAYSTACK_PUBLIC_KEY")) {
    showToast("VIP payments are not configured for production yet.", "error");
    return;
  }
  const customerEmail = fbAuth.currentUser.email || window.currentUser?.email || (fbAuth.currentUser.phoneNumber ? `${fbAuth.currentUser.phoneNumber.replace(/[^0-9]/g, '')}@hookmebysam.com` : 'user@hookmebysam.com');
  if (!customerEmail) {
    showToast("Add an email address to your account first, so we can send your receipt.", "error");
    return;
  }
  if (!(await loadPaystack())) {
    showToast("Couldn't reach Paystack. Check your connection and try again.", "error");
    return;
  }

  const handler = PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: customerEmail,
    amount: amountInNaira * 100,
    currency: "NGN",
    ref: 'HMBS_' + Math.floor((Math.random() * 1000000000) + 1),
    metadata: {
      custom_fields: [
        { display_name: "Plan Name", variable_name: "plan_name", value: planName },
        { display_name: "User ID", variable_name: "user_id", value: fbAuth.currentUser.uid }
      ]
    },
    callback: function(response) {
      showToast('Payment received. Activating Gold…', 'success');
      if (onSuccessCallback) onSuccessCallback(response);
    },
    onClose: function() {
      showToast("Payment window closed.", "info");
    }
  });

  handler.openIframe();
}

// Asks the backend to confirm — server-to-server, with Paystack's secret
// key — that this reference really was paid, for the right amount, and
// hasn't been redeemed before. The client-side "success" callback above
// proves nothing on its own; this is the step that actually matters.
async function verifyPaymentOnBackend(reference, tier) {
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/payment/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reference, tier }),
    });
    const data = await res.json();
    if (data.success) return { success: true, level: data.level || '' };
    // Our server or Paystack busy isn't a no: the payment is asked about again.
    // Nor is a sign-in that couldn't be checked just now.
    if (res.status >= 500 || res.status === 429 || res.status === 401) return { success: false, later: true };
    return { success: false, error: data.error || 'Could not confirm payment.' };
  } catch (err) {
    console.error('Backend payment verification failed:', err);
    return { success: false, later: true };
  }
}

// ----------------------------------------------------------
// TERMII OTP — Nigerian Phone Number SMS Verification
// (Calls your webhook-server which talks to Termii API)
// ----------------------------------------------------------

function ensureRecaptchaVerifier() {
  if (typeof firebase === 'undefined' || !fbAuth) return null;
  if (window.recaptchaVerifier) return window.recaptchaVerifier;

  let container = document.getElementById('recaptcha-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'recaptcha-container';
    container.style.display = 'none';
    document.body.appendChild(container);
  }

  try {
    window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => {
        try {
          if (window.recaptchaVerifier) {
            window.recaptchaVerifier.clear();
            window.recaptchaVerifier = null;
          }
        } catch (_) {}
      }
    });
    return window.recaptchaVerifier;
  } catch (e) {
    console.warn('Could not initialize Firebase RecaptchaVerifier:', e);
    return null;
  }
}

async function sendOtpToPhone(phoneNumber, opts = {}) {
  window._otpSendError = null;
  window._devPhoneOtp = null;
  window._devPhoneOtpMessage = null;
  window._phoneConfirmationResult = null;

  // 1. Attempt backend webhook (Termii SMS) with a quick 3-second timeout
  try {
    const controller = new AbortController();
    // The backend can take 30+ s to wake on Render's free tier.
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(`${BACKEND_URL}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneNumber, purpose: opts.purpose || undefined }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // The server answered with a reason (no account, too many tries, SMS service down):
      // show it instead of a generic message, and don't try other routes.
      if (data && data.error) { window._otpSendError = data.error; return false; }
    }
    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        return true;
      }
    }
  } catch (err) {
    console.warn('Backend send-otp not reachable:', err?.message || err);
  }

  // 2. Attempt Firebase client-side Phone Auth (Google SMS)
  if (typeof firebase !== 'undefined' && fbAuth) {
    try {
      const verifier = ensureRecaptchaVerifier();
      if (verifier) {
        const confirmationResult = await fbAuth.signInWithPhoneNumber(phoneNumber, verifier);
        window._phoneConfirmationResult = confirmationResult;
        return true;
      }
    } catch (fbErr) {
      console.warn('Firebase signInWithPhoneNumber notice:', fbErr.code, fbErr.message);
      try {
        if (window.recaptchaVerifier) {
          window.recaptchaVerifier.clear();
          window.recaptchaVerifier = null;
        }
      } catch (_) {}
    }
  }

  if (window._otpSendError) return false;
  // No code could be sent. Never invent one: a code shown on screen proves nothing about
  // owning the number, and the app used to treat it as a successful sign-in.
  window._otpSendError = "We couldn't send a code right now. Please try again in a minute.";
  return false;
}

async function verifyOtp(phoneNumber, otpCode) {
  const cleanOtp = String(otpCode || '').trim();


  // B. Check Firebase confirmationResult
  if (window._phoneConfirmationResult) {
    try {
      const userCredential = await window._phoneConfirmationResult.confirm(cleanOtp);
      window._phoneConfirmationResult = null;
      return { success: true, uid: userCredential.user.uid };
    } catch (fbErr) {
      console.warn('Firebase confirmationResult confirm failed:', fbErr.message);
      showToast(fbErr.message || 'Wrong code. Try again.', 'error');
      return { success: false, error: fbErr.message };
    }
  }

  // C. Check Backend server
  try {
    const res = await fetch(`${BACKEND_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneNumber, otp: cleanOtp })
    });
    const data = await res.json();
    if (data.success && data.token) {
      // Sign in to Firebase with the custom token from the server
      if (fbAuth) {
        await fbAuth.signInWithCustomToken(data.token);
      }
      return { success: true, uid: data.uid };
    } else {
      return { success: false, error: data.error || 'That code is not right. Try again.' };
    }
  } catch (err) {
    return { success: false, error: 'Could not check the code. Check your connection and try again.' };
  }
}

// Same backend endpoint as verifyOtp(), but for an ALREADY-signed-in user
// re-verifying/adding a phone number in Settings. Deliberately does NOT
// sign in with the returned custom token — that token belongs to a
// phone-identified user record, and blindly signing in with it would
// swap the active session away from the user's real (email-based)
// account. This just confirms code ownership; the caller decides what
// to do with that confirmation (here: save the number to their profile).
async function verifyPhoneOwnershipOnly(phoneNumber, otpCode) {
  const cleanOtp = String(otpCode || '').trim();


  // B. Check Firebase confirmationResult
  if (window._phoneConfirmationResult) {
    try {
      await window._phoneConfirmationResult.confirm(cleanOtp);
      window._phoneConfirmationResult = null;
      if (fbDb && fbAuth?.currentUser) {
        try {
          await fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
            phone: phoneNumber,
            phoneVerified: true,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        } catch (e) {
          console.warn('Firestore phone update notice:', e.message);
        }
      }
      return { success: true };
    } catch (fbErr) {
      console.warn('Firebase confirmationResult confirm failed:', fbErr.message);
    }
  }

  // C. Check Backend server
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/auth/verify-phone', {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone: phoneNumber, otp: cleanOtp })
    });
    const data = await res.json();
    if (data.success) {
      return { success: true };
    }
    showToast(data.error || 'Wrong OTP. Try again.', 'error');
    return { success: false, error: data.error };
  } catch (err) {
    console.warn('Backend verify-phone unreachable:', err.message);
  }

  showToast('We couldn’t check that code just now. Check your connection and try again.', 'error');
  return { success: false };
}

// One phone number, one account. Before an account is made, ask the server whether a number
// is free; once it exists, the server saves the number to it (the app can't write it itself).
// Both answer { ok, taken, error }. ok:false with taken:false means the server couldn't answer.
async function checkPhoneAvailable(phoneNumber) {
  try {
    const res = await fetch(BACKEND_URL + '/phone/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneNumber })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.available === true) return { ok: true, taken: false };
    if (res.ok && data.available === false) return { ok: false, taken: true, error: data.error };
    return { ok: false, taken: false, error: data.error };
  } catch (err) {
    console.warn('Phone check unreachable:', err.message);
    return { ok: false, taken: false };
  }
}

async function claimAccountPhone(phoneNumber) {
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/phone/claim', {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone: phoneNumber })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) return { ok: true, taken: false, phone: data.phone };
    return { ok: false, taken: data.code === 'phone_taken', error: data.error };
  } catch (err) {
    console.warn('Phone claim unreachable:', err.message);
    return { ok: false, taken: false };
  }
}
window.checkPhoneAvailable = checkPhoneAvailable;
window.claimAccountPhone = claimAccountPhone;

// Usernames are unique. checkUsernameAvailable asks whether a username is free (or, with no
// username, for free ones made from the name) and answers
// { ok, available, taken, error, suggestions }. ok:false means the server couldn't answer.
// claimAccountUsername saves one to the signed-in account (the app can't write it itself) and
// answers { ok, taken, username, error, suggestions }.
async function checkUsernameAvailable(username, name) {
  try {
    const res = await fetch(BACKEND_URL + '/usernames/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username || '', name: name || '' })
    });
    const data = await res.json().catch(() => ({}));
    const suggestions = Array.isArray(data.suggestions) ? data.suggestions.slice(0, 6) : [];
    if (!res.ok) return { ok: false, available: null, taken: false, error: data.error, suggestions: [] };
    return {
      ok: true,
      available: data.available === true ? true : (data.available === false ? false : null),
      taken: data.code === 'taken' || data.code === 'reserved',
      code: data.code || '',
      username: data.username || '',
      error: data.error || '',
      suggestions
    };
  } catch (err) {
    console.warn('Username check unreachable:', err.message);
    return { ok: false, available: null, taken: false, suggestions: [] };
  }
}

async function claimAccountUsername(username) {
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/usernames/claim', {
      method: 'POST',
      headers,
      body: JSON.stringify({ username })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) return { ok: true, taken: false, username: data.username };
    return {
      ok: false,
      taken: data.code === 'taken' || data.code === 'reserved',
      invalid: data.code === 'invalid',
      error: data.error,
      suggestions: Array.isArray(data.suggestions) ? data.suggestions.slice(0, 6) : []
    };
  } catch (err) {
    console.warn('Username claim unreachable:', err.message);
    return { ok: false, taken: false, suggestions: [] };
  }
}
window.checkUsernameAvailable = checkUsernameAvailable;
window.claimAccountUsername = claimAccountUsername;

// ----------------------------------------------------------
// EMAIL CODES — a 6-digit code (sent by Termii from hookmebysam.com) confirms the email.
// Sign-up: requestEmailCode({ email }) -> verifyEmailCode({ email, code }) gives a proof the
// new account hands back with claimEmailProof(proof). Signed in: { authed: true } sends to and
// confirms the account's own email. Each answers { ok, code, error, ... }.
// ----------------------------------------------------------
async function _emailCodePost(path, body, authed) {
  try {
    const headers = authed ? await getBackendAuthHeaders() : { 'Content-Type': 'application/json' };
    const res = await fetch(BACKEND_URL + path, { method: 'POST', headers, body: JSON.stringify(body || {}) });
    const data = await res.json().catch(() => ({}));
    return { ok: Boolean(res.ok && data.success), status: res.status, ...data, error: data.error || '' };
  } catch (err) {
    console.warn('Email code request failed:', err.message);
    return { ok: false, status: 0, code: 'network', error: 'Connection problem. Check your internet and try again.' };
  }
}
function requestEmailCode({ email = '', authed = false } = {}) {
  return _emailCodePost('/auth/email-code/send', authed ? {} : { email }, authed);
}
function verifyEmailCode({ email = '', code = '', authed = false } = {}) {
  return _emailCodePost('/auth/email-code/verify', authed ? { code } : { email, code }, authed);
}
function claimEmailProof(proof) {
  return _emailCodePost('/auth/email-code/claim', { proof }, true);
}
// The server answers 403 { code: 'email_unverified' } to a new email account that hasn't
// entered its code yet (Discover, publishing the profile). The app then asks for the code.
function handleEmailUnverified(status, data) {
  if (status !== 403 || !data || data.code !== 'email_unverified') return false;
  if (typeof window.openEmailCodeModal === 'function') window.openEmailCodeModal({ auto: true });
  return true;
}
window.requestEmailCode = requestEmailCode;
window.verifyEmailCode = verifyEmailCode;
window.claimEmailProof = claimEmailProof;
window.handleEmailUnverified = handleEmailUnverified;

// ----------------------------------------------------------
// VIP STATUS VERIFIER — Re-check from Firestore on app load
// Prevents VIP expiry bypass via localStorage manipulation
// ----------------------------------------------------------
async function checkAndSyncVipStatus() {
  if (!fbDb || !fbAuth?.currentUser) return;
  if (typeof appState !== 'undefined') appState.isVip = false;
  if (window.appState) window.appState.isVip = false;

  try {
    const doc = await fbDb.collection('users').doc(fbAuth.currentUser.uid).get();
    if (!doc.exists) return;
    const data = doc.data();
    const expiryMs = data.vipExpiry?.toMillis ? data.vipExpiry.toMillis() : 0;
    const isVip = Boolean(data.isVip && expiryMs > Date.now());
    if (typeof appState !== 'undefined') { appState.isVip = isVip; appState.vipExpiryMs = isVip ? expiryMs : 0; }
    if (window.appState) window.appState.isVip = isVip;
    if (typeof renderSettingsScreen === 'function') renderSettingsScreen();
    console.log(`👑 VIP Status: ${isVip ? 'ACTIVE' : 'INACTIVE'} | Expires: ${data.vipExpiry?.toDate?.()?.toDateString?.() || 'N/A'}`);
  } catch (e) {
    console.warn('Could not sync VIP status:', e);
  }
}

// Initialize when page loads
window.addEventListener("load", () => {
  initBackend();
});

/* ==========================================================
   ANDROID APP (Capacitor): native push, calls and notification taps
   In the Android app this site runs inside the app. Pushes go to the app's own Firebase
   service instead of the browser's (WebView has no web push), so calls ring full screen and
   messages arrive with the app closed. The bridge is the HookPush plugin in android/.
   ========================================================== */

// The app opened from the phone without a network, and the phone no longer had Firebase's own files:
// nothing live can work, so the page loads again, once, when the network is back.
function reloadForFirebase() {
  if (typeof firebase !== 'undefined' || !navigator.onLine || document.visibilityState === 'hidden') return;
  try { if (sessionStorage.getItem('hmbs_firebase_reload')) return; sessionStorage.setItem('hmbs_firebase_reload', '1'); } catch (_) { return; }
  location.reload();
}
if (typeof firebase === 'undefined' && typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('online', () => setTimeout(reloadForFirebase, 2000));
  document.addEventListener('visibilitychange', reloadForFirebase);
}

function isNativeApp() {
  try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (_) { return false; }
}
window.isNativeApp = isNativeApp;

let _hookPush = null;
function nativePushPlugin() {
  if (!isNativeApp()) return null;
  if (_hookPush) return _hookPush;
  const cap = window.Capacitor;
  _hookPush = (cap.Plugins && cap.Plugins.HookPush) || (typeof cap.registerPlugin === 'function' ? cap.registerPlugin('HookPush') : null);
  return _hookPush;
}

window._nativeNotifPermission = 'default';
function setNativeNotifStatus(s) {
  if (!s) return;
  window._nativeNotifStatus = s;
  window._nativeNotifPermission = s.display === 'prompt' ? 'default' : s.display;
}

async function refreshNativeNotifPermission() {
  const plugin = nativePushPlugin();
  if (!plugin) return null;
  try { setNativeNotifStatus(await plugin.checkPermission()); } catch (_) {}
  return window._nativeNotifStatus || null;
}
window.refreshNativeNotifPermission = refreshNativeNotifPermission;

// Same values as the browser's Notification.permission, in the app and on the web:
// 'default' | 'granted' | 'denied', or 'unsupported'.
function notifPermission() {
  if (nativePushPlugin()) return window._nativeNotifPermission;
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}
window.notifPermission = notifPermission;

async function requestNotifPermission() {
  const plugin = nativePushPlugin();
  if (plugin) {
    try { setNativeNotifStatus(await plugin.requestPermission()); } catch (_) {}
    return window._nativeNotifPermission;
  }
  if (!('Notification' in window)) return 'unsupported';
  try { return await Notification.requestPermission(); } catch (_) { return Notification.permission; }
}
window.requestNotifPermission = requestNotifPermission;

// Blocked in the app: open the phone's notification settings for it. Returns false on the web.
function openAppNotificationSettings() {
  const plugin = nativePushPlugin();
  if (!plugin) return false;
  plugin.openNotificationSettings().catch(() => {});
  return true;
}
window.openAppNotificationSettings = openAppNotificationSettings;

// The app stops ringing when a call is answered or declined in the app itself.
function cancelNativeCallRinging(callId) {
  const plugin = nativePushPlugin();
  if (plugin) plugin.cancelCall(callId ? { callId: String(callId) } : {}).catch(() => {});
}
window.cancelNativeCallRinging = cancelNativeCallRinging;

/* First time on a phone: "Set up calls" walk-through, like other apps do after sign-up.
   One step at a time (notifications, microphone and camera, full screen calls, and battery
   only if it's on Restricted): a few words on why, then Allow. Skipped steps can be finished
   later in Settings > Calls on this phone. Shown once per phone. */
const PHONE_SETUP_KEY = 'hmbs_phone_setup_v1';
let _phoneSetupRun = null;
function runPhoneSetup() {
  if (_phoneSetupRun) return _phoneSetupRun;
  _phoneSetupRun = (async () => {
    const plugin = nativePushPlugin();
    if (!plugin) return;
    try { if (localStorage.getItem(PHONE_SETUP_KEY)) return; } catch (_) {}
    let d = {};
    try { d = await plugin.getDiagnostics(); } catch (_) {}
    // Back from the phone's settings page: carry on.
    const backFromSettings = () => new Promise((resolve) => {
      let left = false;
      const on = () => {
        if (document.visibilityState === 'hidden') { left = true; return; }
        if (left) { document.removeEventListener('visibilitychange', on); setTimeout(resolve, 300); }
      };
      document.addEventListener('visibilitychange', on);
      setTimeout(() => { document.removeEventListener('visibilitychange', on); resolve(); }, 120000);
    });
    const steps = [];
    if (d.display !== 'granted') steps.push({ icon: 'bell', title: 'Turn on notifications',
      text: 'So you know the moment someone messages you, likes you back or calls.',
      allow: () => requestNotifPermission() });
    if (d.microphone === false) steps.push({ icon: 'mic', title: 'Allow microphone and camera',
      text: 'For voice notes, and voice and video calls. Only used when you record or are in a call.',
      allow: () => plugin.requestCallPermissions() });
    if (d.fullScreen === false) steps.push({ icon: 'phone', title: 'Show calls full screen',
      text: 'Calls fill the screen like a normal phone call, even when your phone is locked. On the next screen, turn on “Allow full screen notifications”, then come back.',
      allow: async () => { await plugin.openFullScreenSettings(); await backFromSettings(); } });
    if (d.backgroundRestricted === true) steps.push({ icon: 'zap', title: 'Let calls through',
      text: 'Battery for Hook Me by Sam is set to Restricted, so calls can’t ring. On the next screen tap Battery and choose Optimized, then come back.',
      allow: async () => { await plugin.openAppSettings(); await backFromSettings(); } });
    if (!steps.length) { try { localStorage.setItem(PHONE_SETUP_KEY, '1'); } catch (_) {} return; }

    const ov = document.createElement('div');
    ov.className = 'ps-wrap';
    ov.id = 'phoneSetup';
    ov.innerHTML = '<div class="ps" role="dialog" aria-modal="true" aria-labelledby="psTitle"></div>';
    document.body.appendChild(ov);
    const box = ov.querySelector('.ps');
    let skipped = 0;
    const show = (i) => new Promise((resolve) => {
      const st = steps[i];
      box.innerHTML = `
        <p class="ps-count">${i + 1} of ${steps.length}</p>
        <span class="ps-icon" aria-hidden="true"><svg class="i"><use href="#i-${st.icon}"/></svg></span>
        <h2 class="ps-title" id="psTitle"></h2>
        <p class="ps-text"></p>
        <div class="ps-acts"><button type="button" class="btn btn-primary btn-lg btn-block" data-ps="allow">Allow</button>
        <button type="button" class="btn btn-ghost btn-block" data-ps="skip">Not now</button></div>`;
      box.querySelector('.ps-title').textContent = st.title;
      box.querySelector('.ps-text').textContent = st.text;
      box.querySelector('[data-ps="allow"]').onclick = async (e) => { e.currentTarget.disabled = true; try { await st.allow(); } catch (_) {} resolve(); };
      box.querySelector('[data-ps="skip"]').onclick = () => { skipped++; resolve(); };
    });
    ov.classList.add('open');
    if (typeof dialogOpened === 'function') dialogOpened(ov, { close: () => {} });
    for (let i = 0; i < steps.length; i++) await show(i);
    box.innerHTML = `
      <span class="ps-icon is-done" aria-hidden="true"><svg class="i"><use href="#i-check"/></svg></span>
      <h2 class="ps-title" id="psTitle">${skipped ? 'Almost there' : 'You’re all set'}</h2>
      <p class="ps-text">${skipped ? 'You can finish the rest any time in Settings, under Calls on this phone.' : 'Messages and calls will reach you, even when the app is closed.'}</p>
      <div class="ps-acts"><button type="button" class="btn btn-primary btn-lg btn-block" data-ps="done">Done</button></div>`;
    await new Promise((resolve) => { box.querySelector('[data-ps="done"]').onclick = resolve; });
    try { localStorage.setItem(PHONE_SETUP_KEY, '1'); localStorage.setItem(FULLSCREEN_ASKED_KEY, String(Date.now())); } catch (_) {}
    if (typeof dialogClosed === 'function') dialogClosed(ov);
    ov.remove();
  })();
  return _phoneSetupRun;
}
window.runPhoneSetup = runPhoneSetup;

/* Leaving the app: after a minute in the background, Hook Me stops its live connection to the
   server (chats, matches, online status), so it doesn't keep the phone's radio awake. Messages
   and calls still arrive as push notifications, like WhatsApp; everything catches up as soon as
   the app is opened again. Not during a call, and only once anything being sent has gone. */
let _bgNetTimer = 0, _bgNetOff = false;
document.addEventListener('visibilitychange', () => {
  if (!nativePushPlugin() || typeof fbDb === 'undefined' || !fbDb) return;
  clearTimeout(_bgNetTimer);
  if (document.visibilityState === 'hidden') {
    _bgNetTimer = setTimeout(async () => {
      if (document.visibilityState !== 'hidden') return;
      if (typeof activePeerConnection !== 'undefined' && activePeerConnection) return;
      try { await fbDb.waitForPendingWrites(); } catch (_) {}
      if (document.visibilityState !== 'hidden') return;
      try { await fbDb.disableNetwork(); _bgNetOff = true; } catch (_) {}
    }, 60000);
  } else if (_bgNetOff) {
    _bgNetOff = false;
    fbDb.enableNetwork().catch(() => {});
  }
});

async function initNativePush() {
  const plugin = nativePushPlugin();
  // First time on this phone: a short walk-through asks for each permission in turn
  // (notifications, microphone and camera, full screen calls), so nothing is left for Settings.
  if (typeof runPhoneSetup === 'function') { try { await runPhoneSetup(); } catch (_) {} }
  const permission = await requestNotifPermission();
  if (permission !== 'granted') return (window._pushStatus = { ok: false, reason: 'permission-' + permission });
  let token = null;
  let tokenError = '';
  try {
    token = (await plugin.getToken())?.token || null;
  } catch (err) {
    tokenError = err?.code || err?.message || 'unknown';
  }
  if (!token) return (window._pushStatus = { ok: false, reason: 'token', detail: tokenError || 'no token' });
  window._fcmToken = token;
  // Calls need the microphone (and camera for video). Ask now, while the phone is in use:
  // asked during a call answered on the lock screen, the request is hidden behind it.
  if (typeof plugin.requestCallPermissions === 'function') {
    try { await plugin.requestCallPermissions(); } catch (_) {}
  }
  const saved = await saveFcmToken(token, 'android');
  window._pushStatus = saved ? { ok: true, native: true } : { ok: false, reason: 'save' };
  if (saved) setTimeout(maybeAskFullScreenCalls, 1500);
  return window._pushStatus;
}

// Android 14+ only lets an app take over the screen for calls once the person allows it.
// Ask once a week at most; without it calls still ring, as a pop-up instead of full screen.
const FULLSCREEN_ASKED_KEY = 'hmbs_fullscreen_calls_asked';
const BATTERY_ASKED_KEY = 'hmbs_battery_asked';
async function maybeAskFullScreenCalls() {
  const plugin = nativePushPlugin();
  const status = await refreshNativeNotifPermission();
  if (!plugin || !status) return;
  // Calls are sent as high-priority pushes, which Android delivers even to an app on
  // "Optimized" battery (that's how WhatsApp rings without Unrestricted). Only "Restricted"
  // stops them, so that's the one battery setting we ask about.
  let diag = null;
  try { diag = await plugin.getDiagnostics(); } catch (_) {}
  if (diag && diag.backgroundRestricted === true && typeof confirmDialog === 'function') {
    let asked = 0;
    try { asked = Number(localStorage.getItem(BATTERY_ASKED_KEY) || 0); } catch (_) {}
    if (asked < Date.now() - 7 * 24 * 3600 * 1000) {
      try { localStorage.setItem(BATTERY_ASKED_KEY, String(Date.now())); } catch (_) {}
      const go = await confirmDialog({
        title: 'Calls can’t reach you',
        message: 'Battery for Hook Me by Sam is set to Restricted, so calls can’t ring.\n1. Tap Open settings\n2. Tap Battery\n3. Choose Optimized',
        confirmLabel: 'Open settings',
        cancelLabel: 'Not now'
      });
      if (go) { plugin.openAppSettings().catch(() => {}); return; }
    }
  }
  if (status.fullScreen !== false) return;
  try {
    // Without it a call can't wake the phone, so ask again daily (not weekly) until it is on.
    if (Number(localStorage.getItem(FULLSCREEN_ASKED_KEY) || 0) > Date.now() - 24 * 3600 * 1000) return;
    localStorage.setItem(FULLSCREEN_ASKED_KEY, String(Date.now()));
  } catch (_) {}
  if (typeof confirmDialog !== 'function') return;
  const ok = await confirmDialog({
    title: 'Show calls full screen?',
    message: 'Turn on "Full screen notifications" for Hook Me by Sam so calls fill the screen like a normal phone call, even when your phone is locked.',
    confirmLabel: 'Open settings',
    cancelLabel: 'Not now'
  });
  if (ok) plugin.openFullScreenSettings().catch(() => {});
}

// Settings → Notifications in the app (like WhatsApp): the message tone and the ringtone, each
// picked from the phone's own sound list (Samsung's on a Samsung) without leaving the app, plus a
// vibrate switch for each. Returns false where it can't open (the website, or an older app build
// without it), so the caller can do what it did before.
async function openNotificationSoundsSheet() {
  const plugin = nativePushPlugin();
  if (!plugin || typeof plugin.getSoundSettings !== 'function') return false;
  let settings;
  try { settings = await plugin.getSoundSettings(); } catch (_) { return false; }
  if (!settings || !settings.message || !settings.call) return false;

  document.getElementById('notifSoundsSheet')?.remove();
  const chevron = '<svg class="i row-trail" aria-hidden="true"><use href="#i-chevron-right"/></svg>';
  const section = (kind, label, rowTitle) => `
        <p class="section-label">${label}</p>
        <div class="acct-card">
          <button type="button" class="row" data-pick="${kind}">
            <span class="row-body"><span class="row-title">${rowTitle}</span><span class="row-sub" data-sound-title="${kind}"></span></span>
            ${chevron}
          </button>
          <label class="row">
            <span class="row-body"><span class="row-title">Vibrate</span></span>
            <span class="switch"><input type="checkbox" data-vibrate="${kind}" aria-label="Vibrate for ${kind === 'call' ? 'calls' : 'messages'}"><span class="track"></span></span>
          </label>
        </div>`;
  const ov = document.createElement('div');
  ov.id = 'notifSoundsSheet';
  ov.className = 'sheet-overlay open';
  ov.style.display = 'flex';
  ov.innerHTML = `
    <div class="sheet notif-sounds" role="dialog" aria-modal="true" aria-labelledby="notifSoundsTitle">
      <div class="sheet-body">
        <h2 class="sheet-title" id="notifSoundsTitle">Notifications</h2>
        ${section('message', 'Messages', 'Notification tone')}
        ${section('call', 'Calls', 'Ringtone')}
        <p class="section-label">More</p>
        <div class="acct-card">
          <button type="button" class="row" data-more>
            <span class="row-body"><span class="row-title">More notification settings</span><span class="row-sub">Pop-ups, lock screen and turning notifications off, in your phone's settings</span></span>
            ${chevron}
          </button>
        </div>
      </div>
      <div class="sheet-foot"><button type="button" class="btn btn-primary" data-close>Done</button></div>
    </div>`;

  const render = (s) => {
    if (!s) return;
    for (const kind of ['message', 'call']) {
      const k = s[kind];
      if (!k) continue;
      const t = ov.querySelector(`[data-sound-title="${kind}"]`);
      if (t) t.textContent = k.title || 'Default';
      const v = ov.querySelector(`[data-vibrate="${kind}"]`);
      if (v) v.checked = k.vibrate !== false;
    }
  };
  render(settings);

  let picking = false;
  ov.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (picking) return; // one sound list at a time
      picking = true;
      const kind = btn.getAttribute('data-pick');
      try {
        const r = await plugin.pickSound({ kind });
        render(r);
        if (r && r.denied && typeof showToast === 'function') {
          showToast('To use a sound you added yourself, allow Hook Me to use music and audio. Your old sound is still on.', 'warning');
        }
      } catch (_) {
        // No sound list on this phone: the phone's own settings for this app have one.
        plugin.openNotificationSettings().catch(() => {});
      } finally {
        picking = false;
      }
    });
  });
  ov.querySelectorAll('[data-vibrate]').forEach((input) => {
    input.addEventListener('change', () => {
      const kind = input.getAttribute('data-vibrate');
      const on = input.checked;
      plugin.setVibrate({ kind, on }).then(render).catch(() => { input.checked = !on; });
    });
  });
  ov.querySelector('[data-more]').addEventListener('click', () => {
    plugin.openNotificationSettings().catch(() => {});
  });
  const close = () => { if (typeof dialogClosed === 'function') dialogClosed(ov); ov.remove(); };
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(ov);
  if (typeof dialogOpened === 'function') dialogOpened(ov, { close, focus: '[data-close]' });
  return true;
}
window.openNotificationSoundsSheet = openNotificationSoundsSheet;

// Settings → "Calls on this phone": what the phone allows, a button to fix each part, and what
// happened to the last pushes (recorded by the app). Answers "why didn't it ring?".
async function openCallCheck() {
  const plugin = nativePushPlugin();
  if (!plugin) return;
  let d = {};
  try { d = await plugin.getDiagnostics(); } catch (err) { d = { error: err?.message || String(err) }; }
  setNativeNotifStatus(d);
  const items = [
    { ok: d.display === 'granted' && d.enabled !== false, title: 'Notifications', fix: 'openNotificationSettings',
      sub: 'For new messages and calls.' },
    { ok: d.callsChannel === 'on', title: 'Ringtone', fix: 'openNotificationSettings',
      sub: d.callsChannel === 'on' ? 'Calls ring out loud and pop up.' : 'Turn on sound and pop-up for "Calls".' },
    { ok: d.fullScreen !== false, title: 'Full screen calls', fix: 'openFullScreenSettings',
      sub: 'Calls fill the screen when the phone is locked.' },
    { ok: d.microphone !== false, title: 'Microphone', fix: 'requestCallPermissions',
      sub: d.microphone === false ? 'Needed to talk on calls.' : 'Used to talk on calls.' },
    { ok: d.backgroundRestricted !== true, title: 'Battery', fix: 'openAppSettings',
      sub: d.backgroundRestricted === true
        ? 'Set to Restricted, so calls can’t ring. Tap Fix, then Battery, and choose Optimized.'
        : (d.batteryUnrestricted ? 'Unrestricted. Optimized also works and uses less battery.' : 'Optimized. Calls still ring when the app is closed.') },
  ];
  const icons = ['bell', 'bell-ring', 'phone-call', 'mic', 'zap'];
  const rows = items.map((it, i) => `
    <div class="row">
      <span class="row-icon"><svg class="i" aria-hidden="true"><use href="#i-${icons[i]}"/></svg></span>
      <span class="row-body">
        <span class="row-title"></span>
        <span class="row-sub"></span>
        <span class="perm-status${it.ok ? ' is-ok' : ' is-bad'}">${it.ok ? 'Ready' : 'Needs a change'}</span>
      </span>
      ${it.ok ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-fix="${i}">Fix</button>`}
    </div>`).join('');
  const allOk = items.every(it => it.ok);
  const { overlay: ov, close } = openSheetDialog({
    id: 'callCheckSheet',
    title: 'Calls on this phone',
    sub: allOk
      ? 'All set. Calls will ring on this phone, even when the app is closed.'
      : 'Tap Fix next to each item so calls always reach you.',
    body: `<div class="list call-check-list">${rows}</div>`,
    foot: '<button type="button" class="btn btn-primary btn-block" data-sheet-close>Done</button>'
  });
  ov.querySelectorAll('.call-check-list .row').forEach((row, i) => {
    row.querySelector('.row-title').textContent = items[i].title;
    row.querySelector('.row-sub').textContent = items[i].sub;
  });
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fix]');
    if (!b) return;
    const it = items[Number(b.getAttribute('data-fix'))];
    Promise.resolve(plugin[it.fix]()).then((r) => {
      // Microphone refused for good: only the app's settings can turn it back on.
      if (it.fix === 'requestCallPermissions' && r && r.microphone === false) plugin.openAppSettings().catch(() => {});
    }).catch(() => {});
    close();
  });
}
window.openCallCheck = openCallCheck;

function waitForSignedInApp(timeoutMs = 25000) {
  return new Promise((resolve) => {
    const started = Date.now();
    (function check() {
      if (fbAuth?.currentUser && fbDb && typeof openChat === 'function') return setTimeout(() => resolve(true), 150);
      if (Date.now() - started > timeoutMs) return resolve(false);
      setTimeout(check, 250);
    })();
  });
}

// The app reports each tap twice on purpose (an event, and a stored copy taken on start-up,
// because an event can be lost while the page reloads). Handle each one once.
const _handledNativeActions = new Map();
function firstTimeNativeAction(a) {
  const key = [a.action, a.type, a.callId || '', a.matchId || ''].join('|');
  const now = Date.now();
  for (const [k, t] of _handledNativeActions) if (now - t > 120000) _handledNativeActions.delete(k);
  if (_handledNativeActions.has(key)) return false;
  _handledNativeActions.set(key, now);
  return true;
}

// A call is coming in: open the connection to the server now, so answering doesn't wait for it.
function warmBackendConnection() {
  try { if (typeof fetch === 'function') fetch(BACKEND_URL + '/', { cache: 'no-store' }).catch(() => {}); } catch (_) {}
}

function nativeLog(message) {
  const plugin = nativePushPlugin();
  if (plugin && typeof plugin.log === 'function') plugin.log({ message: String(message) }).catch(() => {});
}

// The call has ended: the app stops showing over the lock screen.
function nativeCallEnded() {
  const plugin = nativePushPlugin();
  if (plugin && typeof plugin.callEnded === 'function') plugin.callEnded().catch(() => {});
}
window.nativeCallEnded = nativeCallEnded;

// The call is connected (or just turned into a video call): Android treats it as a real call, so
// another app's call goes on hold, and a video call shrinks into a floating box when you leave.
function nativeCallStarted(info) {
  const plugin = nativePushPlugin();
  if (plugin && typeof plugin.callStarted === 'function') plugin.callStarted(info || {}).catch(() => {});
}
window.nativeCallStarted = nativeCallStarted;

// Mute changed: the floating call box shows Mute or Unmute to match.
function nativeCallMuted(muted) {
  const plugin = nativePushPlugin();
  if (plugin && typeof plugin.callMuted === 'function') plugin.callMuted({ muted: Boolean(muted) }).catch(() => {});
}
window.nativeCallMuted = nativeCallMuted;

// The app's call screen is showing: remove the phone's instant "Connecting…" cover.
function nativeHideConnecting() {
  const plugin = nativePushPlugin();
  if (plugin && typeof plugin.hideConnecting === 'function') plugin.hideConnecting().catch(() => {});
}
window.nativeHideConnecting = nativeHideConnecting;

// "Answer" on the call screen: the call connects at once. If the in-app "is calling" box is
// already up for this call, it is answered for the person, never shown as a second step.
window._nativeAnsweredCallId = null;

// A notification was tapped, or a call answered from the lock screen / call screen.
async function handleNativeNotificationAction(a) {
  if (!a || a.test === '1') return; // test notifications just open the app
  if (!firstTimeNativeAction(a)) return;
  if (a.action === 'hangup') return handleNativeHangup(a);
  if (a.action === 'answer' && a.callId) window._nativeAnsweredCallId = String(a.callId);
  // Answering: open the connection to the server while the app finishes starting.
  if (a.action === 'answer' && a.type === 'incoming_call') warmBackendConnection();
  if (!(await waitForSignedInApp())) return;
  if (typeof openFromPush === 'function' && openFromPush(a.type)) return;
  // fromUserId (newer pushes) is the person; matchId is the chat ("uidA_uidB"), which openChat maps.
  const chatTarget = a.callerId || a.fromUserId || a.matchId;
  if (a.type === 'incoming_call' && a.callId && a.matchId) {
    const openTheChat = () => { if (typeof openChat === 'function' && chatTarget) openChat(chatTarget); };
    const answering = a.action === 'answer' && typeof acceptIncomingCall === 'function';
    // Answering: the chat opens once the call is connected, so loading it doesn't slow the call.
    if (!answering) openTheChat();
    // The in-app call listener may have connected it already (see showIncomingCallPrompt).
    const connectedElsewhere = () => a.action === 'answer' &&
      (window._nativeAnsweredCallId !== String(a.callId) || (typeof activePeerConnection !== 'undefined' && activePeerConnection));
    try {
      if (connectedElsewhere()) { if (answering) openTheChat(); return; }
      if (answering) {
        // Answer at once: taking the call checks it still rings and loads it, so a separate
        // read first only added a wait.
        nativeLog('answered: app ready, connecting the call');
        window._nativeAnsweredCallId = null;
        pendingIncomingCall = { callId: a.callId, matchId: a.matchId, callerId: a.callerId || a.fromUserId, callerName: a.callerName, callType: a.callType };
        Promise.resolve(acceptIncomingCall()).catch(() => {}).then(openTheChat);
        return;
      }
      const cref = fbDb.collection('matches').doc(a.matchId).collection('calls').doc(a.callId);
      const snap = await cref.get({ source: 'server' }).catch(() => cref.get());
      if (connectedElsewhere()) return;
      if (snap.exists && snap.data()?.status === 'ringing') {
        const callData = { callerName: a.callerName, ...snap.data(), matchId: a.matchId };
        if (a.action === 'answer' && typeof acceptIncomingCall === 'function') {
          nativeLog('answered: connecting the call');
          window._nativeAnsweredCallId = null;
          pendingIncomingCall = { callId: a.callId, ...callData };
          acceptIncomingCall();
        } else if (typeof showIncomingCallPrompt === 'function') {
          showIncomingCallPrompt(a.callId, callData);
        }
      } else {
        nativeLog('answered, but the call had already ended');
        window._nativeAnsweredCallId = null;
        if (a.action === 'answer') nativeCallEnded();
        if (typeof showToast === 'function') showToast('That call has already ended.', 'info');
      }
    } catch (err) {
      console.warn('Could not open the call from the notification:', err?.message);
    }
    return;
  }
  if (chatTarget && typeof openChat === 'function') openChat(chatTarget);
}

// "End" on the phone's Connecting… cover, before the app's call screen was ready.
async function handleNativeHangup(a) {
  window._nativeAnsweredCallId = null;
  if (!(await waitForSignedInApp())) return;
  if (typeof activePeerConnection !== 'undefined' && activePeerConnection && typeof endCall === 'function') {
    endCall();
  } else if (a.callId && a.matchId && typeof declineIncomingCall === 'function') {
    declineIncomingCall({ callId: a.callId, matchId: a.matchId, callerId: a.callerId });
  }
  nativeLog('ended from the Connecting screen');
}

// A push that arrived while the app is open on screen (the app shows no system notification
// for calls and messages then): same handling as the browser's foreground messages.
function handleNativeForegroundPush(data) {
  if (!data) return;
  // The call stopped: the caller hung up, or Decline was pressed on the phone's call screen.
  if (data.type === 'call_ended') {
    if (typeof dismissIncomingCall === 'function') {
      // Declined on the phone: also write it from here, in case the phone couldn't reach the server.
      if (data.declinedHere === '1' && typeof pendingIncomingCall !== 'undefined' && pendingIncomingCall &&
          (!data.callId || String(pendingIncomingCall.callId) === String(data.callId)) && typeof declineIncomingCall === 'function') {
        declineIncomingCall();
      } else {
        dismissIncomingCall(data.callId || null, 'ended');
      }
    }
    return;
  }
  if (!fbAuth?.currentUser) return;
  if (data.type === 'incoming_call' && data.test !== '1') {
    warmBackendConnection();
    if (typeof showIncomingCallPrompt === 'function' && data.callId && data.matchId && fbDb) {
      fbDb.collection('matches').doc(data.matchId).collection('calls').doc(data.callId).get().then(snap => {
        if (snap.exists && snap.data()?.status === 'ringing') showIncomingCallPrompt(data.callId, { ...snap.data(), matchId: data.matchId });
      }).catch(err => console.warn('Could not load incoming call:', err.message));
    }
  } else if (data.type === 'new_message' && (data.body || data.title) && typeof showToast === 'function' &&
             !(typeof isForOpenChat === 'function' && isForOpenChat(data)) && !(typeof isForMutedChat === 'function' && isForMutedChat(data))) {
    // Not for the chat that's open: you see that one arrive in the chat itself.
    showToast(data.body || data.title, 'info');
  }
}

function setupNativeApp() {
  const plugin = nativePushPlugin();
  if (!plugin || window._nativeAppSetup) return;
  window._nativeAppSetup = true;
  document.documentElement.classList.add('is-native-app');
  plugin.addListener('notificationAction', (a) => { handleNativeNotificationAction(a); });
  if (typeof plugin.takePendingAction === 'function') {
    plugin.takePendingAction().then((r) => { if (r && r.action) handleNativeNotificationAction(r.action); }).catch(() => {});
  }
  plugin.addListener('pushReceived', (d) => { handleNativeForegroundPush(d); });
  // The phone put the call on hold for another call, or took it off hold.
  plugin.addListener('callHold', (e) => { if (typeof window.onPhoneCallHold === 'function') window.onPhoneCallHold(e || {}); });
  // The phone ended the call (a headset button, or another call that could not wait).
  plugin.addListener('callEndedByPhone', (e) => { if (typeof window.onPhoneEndedCall === 'function') window.onPhoneEndedCall(e || {}); });
  // The call shrank into the floating box, or came back to full screen.
  // Mute or Hang up tapped on the floating call box.
  plugin.addListener('callBoxAction', (e) => { if (typeof window.onCallBoxAction === 'function') window.onCallBoxAction(e && e.action); });
  plugin.addListener('pictureInPicture', (e) => { if (typeof window.onCallFloatingBox === 'function') window.onCallFloatingBox(Boolean(e && e.on)); });
  plugin.addListener('tokenRefreshed', (e) => {
    if (e?.token && fbAuth?.currentUser) { window._fcmToken = e.token; saveFcmToken(e.token, 'android'); }
  });
  refreshNativeNotifPermission();
  // Back from the phone's settings: pick up a permission that was just turned on.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshNativeNotifPermission().then(() => { if (typeof renderNotifRow === 'function') renderNotifRow(); });
    }
  });
}
setupNativeApp();
// The app's bridge script can land after this file on older Android WebViews.
document.addEventListener('DOMContentLoaded', setupNativeApp);
window.addEventListener('load', setupNativeApp);

/* ==========================================================
   PUSH NOTIFICATIONS — Firebase Cloud Messaging (FCM)
   ========================================================== */

let _fcmMessaging = null;

// Call this once after login to register the device for push
// Returns { ok, reason } so Settings can say exactly why this phone isn't getting pushes.
async function initPushNotifications() {
  if (nativePushPlugin()) return initNativePush();
  if (!fbApp || typeof firebase === 'undefined' || typeof Notification === 'undefined' || !(await loadFirebasePart('messaging'))) {
    return (window._pushStatus = { ok: false, reason: 'unsupported' });
  }

  try {
    _fcmMessaging = firebase.messaging();

    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch (_) {}
    }
    if (permission !== 'granted') {
      console.info('Push notification permission:', permission);
      return (window._pushStatus = { ok: false, reason: 'permission-' + permission });
    }

    const VAPID_KEY = 'BLp3qjWUxvFZkjtXaP7Xs4o4Oidsgz2segUhkRBeJWCWnYS283ds9P0c2Ao86eqxSjSZvGphASeN5Y6Ty7bC3h8';

    // Always subscribe through the app's own worker (sw.js). If it wasn't ready within 3 s,
    // the SDK used to register a second worker (firebase-messaging-sw.js) and subscribe
    // through that one instead, so a device could hold two subscriptions, one of them stale.
    let serviceWorkerRegistration = null;
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
        serviceWorkerRegistration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000))
        ]).catch(() => null);
        // Remove any leftover subscription made through the second worker.
        const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
        for (const r of regs) {
          if (r !== serviceWorkerRegistration && /firebase-cloud-messaging-push-scope/.test(r.scope || '')) {
            await r.unregister().catch(() => {});
          }
        }
      } catch (_) {}
    }
    if (!serviceWorkerRegistration) {
      return (window._pushStatus = { ok: false, reason: 'service-worker', detail: 'background worker not ready' });
    }

    const tokenOptions = { vapidKey: VAPID_KEY, serviceWorkerRegistration };

    let tokenError = '';
    const token = await _fcmMessaging.getToken(tokenOptions).catch(err => {
      console.warn('FCM getToken error:', err?.message);
      tokenError = err?.code || err?.message || 'unknown';
      return null;
    });
    if (!token) return (window._pushStatus = { ok: false, reason: 'token', detail: tokenError || 'no token' });

    console.log('📱 FCM token registered:', token.substring(0, 20) + '...');
    window._fcmToken = token;
    const saved = await saveFcmToken(token);
    window._pushStatus = saved ? { ok: true } : { ok: false, reason: 'save' };

    // Registration can run again (Settings test); attach the listeners only once, or every
    // incoming call and message would be handled twice.
    if (window._pushListenersAttached) return window._pushStatus;
    window._pushListenersAttached = true;

    // Handle foreground messages (app is open)
    _fcmMessaging.onMessage((payload) => {
      console.log('📬 Foreground push received:', payload);
      const data = payload.data || {};
      const { title, body } = payload.notification || {};
      if (data.type === 'incoming_call') {
        // The push only names the call. Load the call itself (its video/voice type and the
        // connection offer needed to answer) before ringing, as the notification-click path does.
        if (typeof showIncomingCallPrompt === 'function' && data.callId && data.matchId && fbDb) {
          fbDb.collection('matches').doc(data.matchId).collection('calls').doc(data.callId).get().then(snap => {
            if (snap.exists && snap.data()?.status === 'ringing') {
              showIncomingCallPrompt(data.callId, { ...snap.data(), matchId: data.matchId });
            }
          }).catch(err => console.warn('Could not load incoming call:', err.message));
        }
      } else if ((title || body) && !(typeof isForOpenChat === 'function' && isForOpenChat(data)) && !(typeof isForMutedChat === 'function' && isForMutedChat(data))) {
        showToast(body || title, 'info');
      }
    });

    // Listen for push-click messages from the service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', async (event) => {
        if (event.data?.type === 'PUSH_NOTIFICATION_CLICK' && event.data.matchId) {
          if (typeof openChat === 'function') openChat(event.data.matchId);
        } else if (event.data?.type === 'INCOMING_CALL_CLICK' && event.data.matchId) {
          const { matchId, callId, autoAnswer } = event.data;
          if (typeof openChat === 'function') openChat(matchId);
          if (callId && fbDb && fbAuth?.currentUser) {
            try {
              const cDoc = await fbDb.collection('matches').doc(matchId).collection('calls').doc(callId).get();
              if (cDoc.exists && cDoc.data()?.status === 'ringing') {
                const callData = { ...cDoc.data(), matchId };
                if (autoAnswer && typeof acceptIncomingCall === 'function') {
                  pendingIncomingCall = { callId, ...callData };
                  acceptIncomingCall();
                } else if (typeof showIncomingCallPrompt === 'function') {
                  showIncomingCallPrompt(callId, callData);
                }
              }
            } catch (err) {
              console.warn('Handle incoming call SW message error:', err);
            }
          }
        }
      });
    }
    return window._pushStatus;
  } catch (err) {
    console.warn('Push notification setup error:', err);
    return (window._pushStatus = { ok: false, reason: 'setup', detail: err?.message || String(err) });
  }
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function saveFcmToken(token, platform = 'web') {
  if (!fbAuth?.currentUser || !fbDb) return;
  // Through the backend: it also removes this device from any account it was registered
  // to before, so a shared phone or laptop only gets the signed-in account's calls.
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(BACKEND_URL + '/fcm/register', { method: 'POST', headers, body: JSON.stringify({ token, platform }) });
    if (res.ok) return true;
  } catch (_) { /* backend unreachable: fall back to writing the token directly */ }
  const uid = fbAuth.currentUser.uid;
  try {
    await fbDb
      .collection('fcm_tokens')
      .doc(uid)
      .collection('tokens')
      .doc(await sha256Hex(token))
      .set({
        token,
        platform,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    return true;
  } catch (e) {
    console.warn('Could not save FCM token:', e);
    return false;
  }
}

// Signing out: stop this device receiving the account's calls and messages. Must run while
// still signed in. Never throws and never blocks sign-out for more than ~4 s.
async function unregisterThisDeviceFromPush() {
  if (!fbAuth?.currentUser) return;
  const work = (async () => {
    // The token may not have been loaded yet this session (signed out soon after opening the
    // app): ask for it, so this device still stops ringing for the account that left.
    let token = window._fcmToken;
    if (!token) {
      try { const plugin = nativePushPlugin(); if (plugin) token = (await plugin.getToken())?.token || null; } catch (_) {}
    }
    if (token) {
      try {
        const headers = await getBackendAuthHeaders();
        await fetch(BACKEND_URL + '/fcm/unregister', { method: 'POST', headers, body: JSON.stringify({ token }) });
      } catch (_) {
        try { await fbDb.collection('fcm_tokens').doc(fbAuth.currentUser.uid).collection('tokens').doc(await sha256Hex(token)).delete(); } catch (_) {}
      }
    }
    try { if (_fcmMessaging) await _fcmMessaging.deleteToken(); } catch (_) {}
    try { const plugin = nativePushPlugin(); if (plugin) await plugin.deleteToken(); } catch (_) {}
    window._fcmToken = null;
    window._pushStatus = null;
  })();
  await Promise.race([work, new Promise(r => setTimeout(r, 4000))]);
}
window.unregisterThisDeviceFromPush = unregisterThisDeviceFromPush;

/* ==========================================================
   TYPING INDICATORS
   ========================================================== */

// "They're typing": one small note per chat holding when each person last typed (server time).
function sendTyping(matchId) {
  const uid = fbAuth?.currentUser?.uid;
  if (!fbDb || !uid || !matchId) return;
  fbDb.collection('matches').doc(matchId).collection('meta').doc('typing')
    .set({ [uid]: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true })
    .catch(() => {});
}
window.sendTyping = sendTyping;

// callback(ms, saved): when the other person last typed, 0 if never; saved: this phone's own copy,
// before the server has answered. Returns the way to stop.
function listenToTyping(matchId, partnerUid, callback) {
  if (!fbDb || !matchId || !partnerUid) return null;
  return fbDb.collection('matches').doc(matchId).collection('meta').doc('typing')
    .onSnapshot((snap) => {
      const at = snap.exists ? (snap.data() || {})[partnerUid] : null;
      callback(at && typeof at.toMillis === 'function' ? at.toMillis() : 0, snap.metadata?.fromCache === true);
    }, () => {});
}
window.listenToTyping = listenToTyping;

/* ==========================================================
   READ RECEIPTS
   ========================================================== */

// Mark all messages in a match as read by the current user
async function markMessagesReadInFirestore(matchId) {
  if (!fbDb || !fbAuth?.currentUser) return;
  // Read receipts off (Settings > Privacy): never tell the sender. Their ticks stay at
  // "delivered", which the app reports separately.
  if (typeof readReceiptsEnabled === 'function' && !readReceiptsEnabled()) {
    if (typeof reportMessagesDelivered === 'function') reportMessagesDelivered([matchId]);
    return;
  }
  // Only when the chat is really on screen, not an open chat left in the background or a
  // chat whose messages arrived while you were in the list.
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (typeof isChatOnScreen === 'function') {
    const me = fbAuth.currentUser.uid;
    const parts = String(matchId).split('_');
    const partner = parts.length === 2 ? parts.find(x => x !== me) : '';
    if (partner && !isChatOnScreen(partner)) return;
  }
  const uid = fbAuth.currentUser.uid;
  try {
    // `sender != uid` combined with `read == false` needs a composite index that was never
    // defined, so this query always failed (silently). Filter the sender here instead.
    // A hundred at a time: after a long time away, some are further up than the part that is loaded.
    for (let round = 0; round < 5; round++) {
      const snap = await fbDb
        .collection('matches')
        .doc(matchId)
        .collection('messages')
        .where('read', '==', false)
        .limit(100)
        .get();

      const theirs = snap.docs.filter(doc => (doc.data() || {}).sender !== uid);
      if (!theirs.length) return;
      const batch = fbDb.batch();
      const readAt = firebase.firestore.FieldValue.serverTimestamp();
      theirs.forEach(doc => batch.update(doc.ref, { read: true, readAt }));
      await batch.commit();
      if (snap.docs.length < 100) return;
    }
  } catch (e) {
    console.warn('Could not mark messages read:', e.message);
  }
}

/* ==========================================================
   STORIES BACKEND — Firestore-backed with 24hr expiry
   ========================================================== */

// Upload a story to Firestore
async function uploadStoryToFirestore(storyData) {
  if (!fbDb || !fbAuth?.currentUser) return null;
  const uid = fbAuth.currentUser.uid;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
  const docId = storyData.docId || storyData.id || ('story_' + uid + '_' + Date.now());

  try {
    const isVid = Boolean(
      storyData.isVideo ||
      storyData.video ||
      storyData.mediaType === 'video' ||
      (storyData.mediaUrl && storyData.mediaUrl.match(/\.(mp4|webm|mov|m4v)(\?.*)?$/i)) ||
      (storyData.image && storyData.image.match(/\.(mp4|webm|mov|m4v)(\?.*)?$/i))
    );
    const mediaUrl = storyData.video || storyData.mediaUrl || storyData.image || '';
    if (!mediaUrl || mediaUrl.startsWith('blob:')) {
      console.warn('Cannot upload local blob URL to Firestore stories feed');
      return null;
    }
    // Prevent exceeding Firestore 1MB document limit with large base64 data
    if (mediaUrl.length > 500000 && !mediaUrl.startsWith('http')) {
      console.warn('Media payload too large for Firestore document (>500KB). Must use Cloud Storage HTTPS URL.');
      return null;
    }

    await fbDb.collection('stories').doc(docId).set({
      ownerId: uid,
      ownerName: storyData.name || currentUser?.name || 'You',
      ownerAvatar: storyData.thumb || currentUser?.avatar || currentUser?.image || '',
      mediaUrl: mediaUrl,
      mediaType: isVid ? 'video' : 'image',
      storagePath: storyData.storagePath || '',
      location: storyData.location || currentUser?.location || 'Lagos',
      bio: storyData.bio || '',
      tags: storyData.tags || [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      expiresAt: firebase.firestore.Timestamp.fromDate(expiresAt),
      viewCount: 0
    });
    console.log('✅ Story uploaded to Firestore:', docId);

    // Automatically purge older story docs for this user so old deleted pictures NEVER linger for other users
    try {
      const snap = await fbDb.collection('stories').where('ownerId', '==', uid).get();
      if (!snap.empty && snap.size > 1) {
        const batch = fbDb.batch();
        let purged = 0;
        snap.forEach(d => {
          if (d.id !== docId) {
            batch.delete(d.ref);
            purged++;
          }
        });
        if (purged > 0) {
          await batch.commit();
          console.log(`Cleaned up ${purged} older story doc(s) from Firestore for user ${uid}`);
        }
      }
    } catch (_) {}

    return docId;
  } catch (e) {
    console.error('Story upload error:', e);
    return null;
  }
}

async function deleteStoryFromFirestore(storyId, storyData = null, deleteAllForUser = false) {
  if (!fbDb || !fbAuth?.currentUser) return false;
  const uid = fbAuth.currentUser.uid;
  try {
    if (storyId) {
      await fbDb.collection('stories').doc(storyId).delete().catch(() => {});
    }
    const snap = await fbDb.collection('stories').where('ownerId', '==', uid).get();
    if (!snap.empty) {
      const batch = fbDb.batch();
      let deleteCount = 0;
      snap.forEach(doc => {
        const d = doc.data() || {};
        const matchesId = doc.id === storyId || (storyData && (doc.id === storyData.id || doc.id === storyData.docId));
        const matchesMedia = storyData && (
          (storyData.image && d.mediaUrl === storyData.image) ||
          (storyData.video && d.mediaUrl === storyData.video) ||
          (storyData.mediaUrl && d.mediaUrl === storyData.mediaUrl)
        );
        const matchesPath = storyData && storyData.storagePath && d.storagePath === storyData.storagePath;
        if (deleteAllForUser || matchesId || matchesMedia || matchesPath || snap.size === 1) {
          batch.delete(doc.ref);
          deleteCount++;
        }
      });
      if (deleteCount > 0) {
        await batch.commit();
        console.log(`✅ Deleted ${deleteCount} story doc(s) from Firestore for user ${uid}`);
      }
    }
    return true;
  } catch (err) {
    console.error("deleteStoryFromFirestore error:", err);
    return false;
  }
}

// Fetch all active (non-expired) stories from Firestore
async function fetchActiveStoriesFromFirestore() {
  if (!fbDb) return [];
  try {
    const snap = await fbDb.collection('stories').limit(60).get();
    const nowMs = Date.now();
    const stories = [];
    snap.forEach(doc => {
      const d = doc.data() || {};
      const exp = d.expiresAt?.toMillis ? d.expiresAt.toMillis() : null;
      if (!exp || exp > nowMs) {
        const isVid = d.mediaType === 'video' || Boolean(d.mediaUrl && d.mediaUrl.match(/\.(mp4|webm|mov|m4v)(\?.*)?$/i));
        const userAvatar = d.ownerAvatar || '';
        stories.push({
          id: doc.id,
          ownerId: d.ownerId,
          name: d.ownerName || 'HookMe Member',
          image: d.mediaUrl || d.image || userAvatar,
          video: isVid ? (d.mediaUrl || d.image || '') : '',
          isVideo: isVid,
          thumb: userAvatar || d.thumb || (isVid ? '' : (d.mediaUrl || d.image)) || '',
          location: d.location || 'Lagos',
          bio: d.bio || '',
          tags: d.tags || [],
          createdAt: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
          expiresAt: exp
        });
      }
    });
    return stories.sort((a, b) => b.createdAt - a.createdAt);
  } catch (e) {
    console.warn('fetchActiveStories error:', e);
    return [];
  }
}

// Real-time listener for community stories
function listenToCommunityStories(callback) {
  if (!fbDb) return null;
  try {
    return fbDb.collection('stories').limit(60).onSnapshot(snap => {
      const nowMs = Date.now();
      const stories = [];
      snap.forEach(doc => {
        const d = doc.data() || {};
        const exp = d.expiresAt?.toMillis ? d.expiresAt.toMillis() : null;
        if (!exp || exp > nowMs) {
          const isVid = d.mediaType === 'video' || Boolean(d.mediaUrl && d.mediaUrl.match(/\.(mp4|webm|mov|m4v)(\?.*)?$/i));
          const userAvatar = d.ownerAvatar || '';
          stories.push({
            id: doc.id,
            ownerId: d.ownerId,
            name: d.ownerName || 'HookMe Member',
            image: d.mediaUrl || d.image || userAvatar,
            video: isVid ? (d.mediaUrl || d.image || '') : '',
            isVideo: isVid,
            thumb: userAvatar || d.thumb || (isVid ? '' : (d.mediaUrl || d.image)) || '',
            location: d.location || 'Lagos',
            bio: d.bio || '',
            tags: d.tags || [],
            createdAt: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
            expiresAt: exp
          });
        }
      });
      callback(stories.sort((a, b) => b.createdAt - a.createdAt));
    }, err => {
      console.warn('Community stories listener error:', err.message);
    });
  } catch (e) {
    return null;
  }
}

// Record that the current user viewed a story
async function recordStoryView(storyId) {
  if (!fbDb || !fbAuth?.currentUser) return;
  const uid = fbAuth.currentUser.uid;
  try {
    // Record the viewer
    await fbDb
      .collection('story_views')
      .doc(storyId)
      .collection('viewers')
      .doc(uid)
      .set({ viewedAt: firebase.firestore.FieldValue.serverTimestamp() });

    // Increment view count on the story doc
    await fbDb.collection('stories').doc(storyId).update({
      viewCount: firebase.firestore.FieldValue.increment(1)
    });
  } catch (e) {
    // Non-critical
  }
}

// Get viewers list for a story (for "Seen by X people")
async function fetchStoryViewers(storyId) {
  if (!fbDb) return [];
  try {
    const snap = await fbDb
      .collection('story_views')
      .doc(storyId)
      .collection('viewers')
      .orderBy('viewedAt', 'desc')
      .limit(50)
      .get();
    return snap.docs.map(d => ({ uid: d.id, ...d.data() }));
  } catch (e) {
    return [];
  }
}

/* ==========================================================
   MESSAGE REACTIONS
   ========================================================== */

// Add/toggle a reaction emoji on a message
async function reactToMessage(matchId, messageId, emoji) {
  if (!fbDb || !fbAuth?.currentUser) return;
  const uid = fbAuth.currentUser.uid;
  try {
    const msgRef = fbDb
      .collection('matches')
      .doc(matchId)
      .collection('messages')
      .doc(messageId);

    const doc = await msgRef.get();
    if (!doc.exists) return;

    const reactions = doc.data().reactions || {};
    const existingReactors = reactions[emoji] || [];

    let updated;
    if (existingReactors.includes(uid)) {
      // Toggle off
      updated = existingReactors.filter(id => id !== uid);
    } else {
      // Add reaction
      updated = [...existingReactors, uid];
    }

    reactions[emoji] = updated;
    await msgRef.update({ reactions });
  } catch (e) {
    console.warn('reactToMessage error:', e);
  }
}