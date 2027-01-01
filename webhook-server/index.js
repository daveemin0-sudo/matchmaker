/* hookmebysam production backend: Paystack, Termii OTP, FCM and TURN. */
require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const admin = require('firebase-admin');
const fetch = require('node-fetch');
const linkPreview = require('./link-preview');
const membership = require('./membership');
const gistFeature = require('./gist');
const nudgesFeature = require('./nudges');
const ranking = require('./ranking');
const padiFeature = require('./padi');
const linkupFeature = require('./linkup');
const dateCheckFeature = require('./date-check');
const commentsFeature = require('./comments');
const badgeFeature = require('./badge');
const chatEvidenceFeature = require('./chat-evidence');
const carriedStandingFeature = require('./carried-standing');
const birthdayFeature = require('./birthday');

const app = express();
const PORT = Number(process.env.PORT || 3001);
const FRONTEND_URL = process.env.FRONTEND_URL || '';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || FRONTEND_URL)
  .split(',').map(v => v.trim()).filter(Boolean);

const TERMII_API_KEY = (process.env.TERMII_API_KEY || '').trim().replace(/[\r\n\t]/g, '');
// Phone sign-in is offered in the app only once SMS_SIGNIN=on is set. The key alone isn't enough:
// Termii won't deliver codes in Nigeria until the sender ID is approved (needs a CAC certificate).
const SMS_SIGNIN_ON = String(process.env.SMS_SIGNIN || '').trim().toLowerCase() === 'on';
const TERMII_SENDER_ID = (process.env.TERMII_SENDER_ID || 'N-Alert').trim().replace(/[\r\n\t]/g, '');
// Most Nigerian lines are on DND, and the "generic" route cannot reach them; codes are
// transactional, so the "dnd" route is the default. Newer Termii accounts get their own
// API base URL (shown in the Termii dashboard); set TERMII_BASE_URL to it.
const TERMII_CHANNEL = ['dnd', 'generic'].includes((process.env.TERMII_CHANNEL || '').trim()) ? process.env.TERMII_CHANNEL.trim() : 'dnd';
const TERMII_BASE_URL = ((process.env.TERMII_BASE_URL || 'https://api.ng.termii.com').trim().replace(/\/+$/, '')) || 'https://api.ng.termii.com';
const PAYSTACK_SECRET_KEY = (process.env.PAYSTACK_SECRET_KEY || '').trim().replace(/[\r\n\t]/g, '');
const CLEANUP_SECRET = (process.env.CLEANUP_SECRET || '').trim().replace(/[\r\n\t]/g, '');
const METERED_API_KEY = (process.env.METERED_API_KEY || '').trim().replace(/[\r\n\t]/g, '');
// Accept "name.metered.live" as well as a pasted "https://name.metered.live/".
const METERED_DOMAIN = (process.env.METERED_DOMAIN || '').trim().replace(/[\r\n\t]/g, '').replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
const DAILY_FREE_SWIPES = Math.max(1, Number(process.env.DAILY_FREE_SWIPES || 100));

function nigeriaDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

if (!process.env.PAYSTACK_SECRET_KEY) {
  console.warn('⚠️  PAYSTACK_SECRET_KEY not set in environment. Webhook verification requires PAYSTACK_SECRET_KEY.');
}
if (!process.env.TERMII_API_KEY) {
  console.warn('⚠️  TERMII_API_KEY is not configured. OTP endpoints will be unavailable until it is set.');
}
if (!process.env.CLEANUP_SECRET) {
  console.warn('⚠️  CLEANUP_SECRET is not configured. Scheduled story cleanup will be unavailable until it is set.');
}
if (!process.env.METERED_API_KEY || !process.env.METERED_DOMAIN) {
  console.warn('⚠️  Metered TURN credentials are not configured. Calls will need STUN only until configured.');
}

// One clear configuration report at startup: what is set, what is missing and what stops
// working without it. Values are never printed.
const CONFIG_CHECKS = [
  ['FIREBASE_SERVICE_ACCOUNT_JSON / _BASE64', Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || process.env.FIREBASE_SERVICE_ACCOUNT), 'required: nothing works without it'],
  ['PAYSTACK_SECRET_KEY', Boolean(PAYSTACK_SECRET_KEY), 'payments and webhook refused'],
  ['TERMII_API_KEY', Boolean(TERMII_API_KEY), 'phone sign-in unavailable'],
  ['TERMII_EMAIL_CONFIG_ID', Boolean(process.env.TERMII_EMAIL_CONFIG_ID), 'sign-up confirms email by link, not by code'],
  ['METERED_API_KEY + METERED_DOMAIN', Boolean(METERED_API_KEY && METERED_DOMAIN), 'calls across networks may carry no audio'],
  ['CLEANUP_SECRET', Boolean(CLEANUP_SECRET), 'story cleanup job refused'],
  ['CLOUDINARY_URL (or FIREBASE_STORAGE_BUCKET)', Boolean(process.env.CLOUDINARY_URL || process.env.CLOUDINARY_API_SECRET || process.env.FIREBASE_STORAGE_BUCKET), 'videos cannot be sent'],
  ['SECURITY_LOG_SALT', Boolean(process.env.SECURITY_LOG_SALT), 'log hashes fall back to another secret'],
  ['ALLOWED_ORIGINS', ALLOWED_ORIGINS.length > 0, 'only hookmebysam.com, this project on Vercel and localhost are allowed'],
];
if (PAYSTACK_SECRET_KEY.startsWith('sk_test_')) {
  console.warn('⚠️  PAYSTACK_SECRET_KEY is a TEST key: no real money is collected.');
}
console.log('Configuration: ' + CONFIG_CHECKS.map(([name, ok]) => `${name}=${ok ? 'set' : 'MISSING'}`).join(', '));
for (const [name, ok, effect] of CONFIG_CHECKS) if (!ok) console.warn(`⚠️  ${name} is not set: ${effect}.`);

let serviceAccount = null;
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    serviceAccount = JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8'));
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  } else {
    try { serviceAccount = require('./serviceAccountKey.json'); } catch (_) {}
  }
} catch (err) {
  console.warn('⚠️  Could not parse Firebase service account credentials:', err.message);
}

const FIREBASE_STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || serviceAccount?.storage_bucket || '';

if (serviceAccount) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_PROJECT_ID
      ? `https://${process.env.FIREBASE_PROJECT_ID}.firebaseio.com`
      : undefined,
    ...(FIREBASE_STORAGE_BUCKET ? { storageBucket: FIREBASE_STORAGE_BUCKET } : {})
  });
  console.log('✅ Firebase Admin initialized with service account.');
} else {
  try {
    admin.initializeApp();
    console.log('ℹ️  Firebase Admin initialized with default application credentials.');
  } catch (e) {
    console.warn('⚠️  Firebase Admin initialized in fallback mode. Add FIREBASE_SERVICE_ACCOUNT_JSON in Render.');
  }
}

let db;
try {
  db = admin.firestore();
} catch (e) {
  console.warn('⚠️  Firestore client pending credentials initialization.');
}

// Every 401/403/429/5xx response is recorded, so probing and brute force show up on the
// admin page even on routes that have no explicit event. Handlers that record a more
// specific event set res.locals.securityLogged to avoid counting it twice.
app.use((req, res, next) => {
  res.on('finish', () => {
    if (res.locals.securityLogged) return;
    const code = res.statusCode;
    const p = String(req.originalUrl || req.url || '');
    if (code === 401) securityEvent('unauthenticated', { req });
    else if (code === 403) securityEvent(p.startsWith('/admin') ? 'admin_denied' : 'forbidden', { req });
    else if (code === 429) securityEvent('rate_limited', { req });
    else if (code >= 500) securityEvent('server_error', { req, detail: { status: code } });
  });
  next();
});

app.use(express.json({
  limit: '15mb',
  verify: (req, _res, buf) => { req.rawBody = Buffer.from(buf); }
}));
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: false, limit: '50kb' }));
// CORS. Origins are compared exactly (or by a strict pattern), never by substring:
// "includes('vercel.app')" also matched https://vercel.app.attacker.com and every other
// site anyone has deployed on Vercel. Sign-in uses bearer tokens, not cookies, so CORS is
// defence in depth here rather than the main protection.
const DEFAULT_ORIGINS = ['https://hookmebysam.com', 'https://www.hookmebysam.com'];
const ORIGIN_ALLOWLIST = new Set([...DEFAULT_ORIGINS, ...ALLOWED_ORIGINS]);
// This project's own Vercel deployments (production and previews) only.
const VERCEL_PROJECT_ORIGIN = /^https:\/\/(?:daveemin0-sudo-)?matchmaker(?:-[a-z0-9-]+)?\.vercel\.app$/;

function isAllowedOrigin(origin) {
  if (ORIGIN_ALLOWLIST.has(origin)) return true;
  let url;
  try { url = new URL(origin); } catch (_) { return false; }
  if (url.origin !== origin && !(url.protocol === 'capacitor:' && origin.startsWith('capacitor://localhost'))) return false;
  // The Android app (Capacitor, androidScheme https) runs at https://localhost; local dev
  // uses http://localhost:5500 and 127.0.0.1. Hostname must match exactly.
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
  return VERCEL_PROJECT_ORIGIN.test(origin);
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const originAllowed = !origin || isAllowedOrigin(origin);

  if (origin && originAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Cleanup-Secret');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (origin && !originAllowed) {
    res.locals.securityLogged = true;
    securityEvent('origin_blocked', { req, detail: { origin: String(origin).slice(0, 120) } });
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

// Security headers. This server only returns JSON, so it can be locked down completely.
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

/*
 * Security monitoring. Suspicious activity is written to security_events (server-only),
 * and bursts that cross a threshold raise one security_alerts document per key and window,
 * shown on the admin page and logged with a [SECURITY_ALERT] prefix for the Render logs.
 * IP addresses are stored only as a salted hash (enough to correlate, not to identify), and
 * every document carries expiresAt so a Firestore TTL policy can delete it after 30 days.
 * Writes are capped per key and window so an attacker cannot inflate Firestore costs.
 * Email/password sign-in goes straight from the app to Firebase Auth, which throttles
 * it itself; this server never sees those attempts.
 */
const SECURITY_SALT = (process.env.SECURITY_LOG_SALT || CLEANUP_SECRET || PAYSTACK_SECRET_KEY || 'hmbs-security').trim();
const SECURITY_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const SECURITY_EVENT_WRITES_PER_KEY = 5; // per window, after which only the counter grows

// type -> { severity, threshold (events per key in window that raise an alert), windowMs, by }
// `by` picks the key the burst is counted on: 'ip', 'uid', 'target' or 'global'.
const SECURITY_RULES = {
  unauthenticated:      { severity: 'low',      threshold: 30, windowMs: 5 * 60 * 1000,  by: 'ip' },
  forbidden:            { severity: 'low',      threshold: 20, windowMs: 10 * 60 * 1000, by: 'ip' },
  rate_limited:         { severity: 'medium',   threshold: 10, windowMs: 10 * 60 * 1000, by: 'ip' },
  admin_denied:         { severity: 'high',     threshold: 1,  windowMs: 60 * 60 * 1000, by: 'uid' },
  admin_action:         { severity: 'info',     threshold: 0,  windowMs: 60 * 60 * 1000, by: 'uid', audit: true },
  otp_sent:             { severity: 'info',     threshold: 15, windowMs: 60 * 60 * 1000, by: 'ip' },
  otp_send_burst:       { severity: 'high',     threshold: 60, windowMs: 60 * 60 * 1000, by: 'global' },
  otp_verify_failed:    { severity: 'medium',   threshold: 5,  windowMs: 10 * 60 * 1000, by: 'target' },
  email_code_sent:      { severity: 'info',     threshold: 15, windowMs: 60 * 60 * 1000, by: 'ip' },
  email_code_failed:    { severity: 'medium',   threshold: 5,  windowMs: 10 * 60 * 1000, by: 'target' },
  // Someone tried to put a number that is already on another account on a new one.
  phone_taken:          { severity: 'low',      threshold: 3,  windowMs: 24 * 60 * 60 * 1000, by: 'target' },
  webhook_bad_signature:{ severity: 'high',     threshold: 3,  windowMs: 10 * 60 * 1000, by: 'ip' },
  payment_mismatch:     { severity: 'high',     threshold: 1,  windowMs: 60 * 60 * 1000, by: 'uid' },
  upload_rejected:      { severity: 'medium',   threshold: 10, windowMs: 10 * 60 * 1000, by: 'uid' },
  origin_blocked:       { severity: 'low',      threshold: 50, windowMs: 10 * 60 * 1000, by: 'ip' },
  user_reported:        { severity: 'medium',   threshold: 3,  windowMs: 24 * 60 * 60 * 1000, by: 'target' },
  auto_hidden:          { severity: 'high',     threshold: 1,  windowMs: 60 * 60 * 1000, by: 'target' },
  auto_suspended:       { severity: 'high',     threshold: 1,  windowMs: 60 * 60 * 1000, by: 'target' },
  suspended_access:     { severity: 'medium',   threshold: 5,  windowMs: 60 * 60 * 1000, by: 'uid' },
  account_deleted:      { severity: 'info',     threshold: 0,  windowMs: 60 * 60 * 1000, by: 'uid', audit: true },
  appeal_submitted:     { severity: 'info',     threshold: 0,  windowMs: 60 * 60 * 1000, by: 'uid', audit: true },
  server_error:         { severity: 'medium',   threshold: 20, windowMs: 10 * 60 * 1000, by: 'global' },
};

const securityCounters = new Map(); // `${type}|${key}` -> { start, count, written, alerted }

function hashForLog(value) {
  if (!value) return null;
  return crypto.createHmac('sha256', SECURITY_SALT).update(String(value)).digest('hex').slice(0, 16);
}

function securityEvent(type, { req = null, uid = null, target = null, detail = {} } = {}) {
  const rule = SECURITY_RULES[type];
  if (!rule) return;
  try {
    const ipHash = hashForLog(req ? req.ip : null);
    const actor = uid || (req && req.user && req.user.uid) || null;
    const targetHash = target ? hashForLog(target) : null;
    const key = rule.by === 'global' ? 'all' : rule.by === 'uid' ? (actor || ipHash || 'anon') : rule.by === 'target' ? (targetHash || ipHash || 'anon') : (ipHash || actor || 'anon');
    const counterKey = type + '|' + key;
    const now = Date.now();
    let c = securityCounters.get(counterKey);
    if (!c || now - c.start > rule.windowMs) c = { start: now, count: 0, written: 0, alerted: false };
    c.count += 1;
    securityCounters.set(counterKey, c);

    const safeDetail = {};
    for (const [k, v] of Object.entries(detail || {})) {
      if (v === undefined || v === null) continue;
      safeDetail[k] = typeof v === 'number' || typeof v === 'boolean' ? v : String(v).slice(0, 200);
    }
    const base = {
      type, severity: rule.severity,
      uid: actor, ipHash, targetHash,
      path: req ? String(req.originalUrl || req.url || '').split('?')[0].slice(0, 120) : null,
      method: req ? req.method : null,
      detail: safeDetail,
    };
    if (!db) return;
    const now_ts = admin.firestore.FieldValue.serverTimestamp();
    const expiresAt = admin.firestore.Timestamp.fromMillis(now + SECURITY_RETENTION_MS);
    // Audit events (admin actions, deletions) are always kept; they can't be triggered by outsiders.
    if (rule.audit || c.written < SECURITY_EVENT_WRITES_PER_KEY) {
      c.written += 1;
      db.collection('security_events').doc().set({ ...base, createdAt: now_ts, expiresAt }).catch(err => console.warn('security_events write failed:', err.message));
    }
    if (rule.threshold > 0 && !c.alerted && c.count >= rule.threshold) {
      c.alerted = true;
      const alertId = crypto.createHash('sha256').update(counterKey + '|' + c.start).digest('hex').slice(0, 32);
      const summary = `${c.count} × ${type} in ${Math.round((now - c.start) / 1000)} s` + (rule.by !== 'global' ? ` (same ${rule.by})` : '');
      console.error(`[SECURITY_ALERT] ${rule.severity.toUpperCase()} ${summary} path=${base.path || '-'} uid=${actor || '-'} ip=${ipHash || '-'}`);
      db.collection('security_alerts').doc(alertId).set({
        ...base, count: c.count, windowSeconds: Math.round(rule.windowMs / 1000), summary,
        status: 'open', firstSeenAt: admin.firestore.Timestamp.fromMillis(c.start), lastSeenAt: now_ts, expiresAt
      }, { merge: true }).catch(err => console.warn('security_alerts write failed:', err.message));
    }
  } catch (err) {
    console.warn('securityEvent failed:', err.message);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [k, c] of securityCounters) {
    const rule = SECURITY_RULES[k.split('|')[0]];
    if (!rule || now - c.start > rule.windowMs) securityCounters.delete(k);
  }
  // Hard cap so a flood of distinct IPs cannot grow memory without bound.
  if (securityCounters.size > 50000) securityCounters.clear();
}, 60 * 1000).unref();

const rateBuckets = new Map();

async function persistentRateLimit(key, max, windowMs) {
  try {
    const id = crypto.createHash('sha256').update(String(key)).digest('hex');
    const ref = db.collection('rate_limits').doc(id);
    const now = Date.now();
    let allowed = false;

    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const previous = snap.exists && Array.isArray(snap.data()?.hits) ? snap.data().hits : [];
      const hits = previous
        .map(value => typeof value === 'number' ? value : value?.toMillis?.())
        .filter(value => Number.isFinite(value) && now - value < windowMs);

      allowed = hits.length < max;
      if (allowed) hits.push(now);

      tx.set(ref, {
        hits,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    });

    return allowed;
  } catch (err) {
    console.error('Persistent rate-limit error:', err.message);
    return false;
  }
}

function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const old = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
  old.push(now);
  rateBuckets.set(key, old);
  return old.length <= max;
}
setInterval(() => {
  const now = Date.now();
  for (const [key, values] of rateBuckets) {
    const kept = values.filter(t => now - t < 15 * 60 * 1000);
    if (kept.length) rateBuckets.set(key, kept); else rateBuckets.delete(key);
  }
}, 5 * 60 * 1000).unref();

async function requireAdmin(req, res, next) {
  try {
    const doc = await db.collection('users').doc(req.user.uid).get();
    // ADMIN_EMAILS (Render setting, comma-separated) lets the owner sign in as admin with a
    // Google/verified email without editing the database first.
    const adminEmails = String(process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map(e => e.trim()).filter(Boolean);
    const email = String(req.user.email || '').toLowerCase();
    const byEmail = Boolean(email && req.user.email_verified === true && adminEmails.includes(email));
    if (byEmail && doc.exists && doc.data()?.role !== 'admin') {
      await db.collection('users').doc(req.user.uid).set({ role: 'admin' }, { merge: true });
    }
    if (!byEmail && (!doc.exists || doc.data()?.role !== 'admin')) {
      res.locals.securityLogged = true;
      securityEvent('admin_denied', { req });
      return res.status(403).json({ error: 'Admin access required.' });
    }
    req.adminProfile = doc.data() || { role: 'admin' };
    next();
  } catch (err) {
    console.error('Admin authorization error:', err.message);
    return res.status(500).json({ error: 'Could not verify admin access.' });
  }
}

// What a suspended or banned member can still do: see their standing, appeal, read a notice,
// delete their account, and switch off notifications on a device.
const RESTRICTED_ALLOWED_PATHS = new Set(['/account/standing', '/account/appeal', '/account/standing/ack', '/account/delete', '/fcm/unregister']);

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required.' });
  try {
    const decoded = await admin.auth().verifyIdToken(header.slice(7));
    let userRecord = await admin.auth().getUser(decoded.uid);
    if (userRecord.disabled) {
      res.locals.securityLogged = true;
      securityEvent('suspended_access', { req, uid: decoded.uid });
      return res.status(403).json({ error: 'This account has been suspended.', code: 'account_restricted' });
    }
    // Suspended or banned members keep their sign-in so they can see why and appeal, but every
    // other request is refused. A timed suspension that has run out ends here on its own.
    const claims = userRecord.customClaims || {};
    if (claims.restricted === true) {
      const until = Number(claims.restrictedUntil) || 0;
      if (until && Date.now() >= until && await endSuspensionIfOver(decoded.uid)) {
        userRecord = await admin.auth().getUser(decoded.uid);
      } else if (!RESTRICTED_ALLOWED_PATHS.has(req.path)) {
        res.locals.securityLogged = true;
        securityEvent('suspended_access', { req, uid: decoded.uid });
        return res.status(403).json({ error: 'This account is suspended. Open the app to see why and to appeal.', code: 'account_restricted' });
      } else {
        req.restricted = true;
      }
    }
    req.user = decoded;
    req.userRecord = userRecord;
    next();
  } catch (err) {
    if (err?.code === 'auth/user-disabled') {
      return res.status(403).json({ error: 'This account has been suspended.', code: 'account_restricted' });
    }
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function normalizeNigerianPhone(phone) {
  let p = String(phone || '').trim().replace(/[\s().-]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (p.startsWith('0')) p = '+234' + p.slice(1);
  else if (p.startsWith('234')) p = '+' + p;
  else if (!p.startsWith('+')) p = '+234' + p;
  // "+234 0803 ..." (the 0 kept after the country code) is the same number as +234803...
  if (/^\+2340\d{10}$/.test(p)) p = '+234' + p.slice(5);
  if (!/^\+234\d{10}$/.test(p)) throw new Error('Invalid Nigerian phone number.');
  return p;
}

const VIP_PLANS = {
  // Three levels, each for a week, a month or 3 months. Gold keeps ids 1-3 so payments and
  // members from before the levels existed stay Gold. No lifetime plan: a one-off payment
  // can't cover a member's calls and media for ever (lifetime members keep theirs).
  //   Plus:     unlimited likes and rewinds
  //   Gold:     + see who liked you, + one free Boost a week
  //   Platinum: + your likes, and what you wrote with them, show first in their Discover
  1: { name: '1 Week VIP Gold', amount: 1500, days: 7, level: 'gold' },
  2: { name: '1 Month VIP Gold', amount: 4500, months: 1, level: 'gold' },
  3: { name: '3 Months VIP Gold', amount: 10500, months: 3, level: 'gold' },
  11: { name: '1 Week Hook Me Plus', amount: 1000, days: 7, level: 'plus' },
  12: { name: '1 Month Hook Me Plus', amount: 3000, months: 1, level: 'plus' },
  13: { name: '3 Months Hook Me Plus', amount: 7500, months: 3, level: 'plus' },
  21: { name: '1 Week Hook Me Platinum', amount: 2500, days: 7, level: 'platinum' },
  22: { name: '1 Month Hook Me Platinum', amount: 7500, months: 1, level: 'platinum' },
  23: { name: '3 Months Hook Me Platinum', amount: 18000, months: 3, level: 'platinum' }
};
const VIP_RANK = { plus: 1, gold: 2, platinum: 3 };

// The member's active level ('plus' | 'gold' | 'platinum') or null. Members from before the
// levels existed have no vipLevel and are Gold.
function vipLevelOf(userData = {}) {
  const expiry = userData.vipExpiry?.toDate ? userData.vipExpiry.toDate() : null;
  if (!userData.isVip || !expiry || expiry <= new Date()) return null;
  return VIP_RANK[userData.vipLevel] ? userData.vipLevel : 'gold';
}
function hasVipLevel(userData, needed) {
  const level = vipLevelOf(userData);
  return Boolean(level && VIP_RANK[level] >= VIP_RANK[needed]);
}

/* Super Likes: a weekly allowance for everyone, more on each paid level. Super likes are shown
 * first in the other person's Discover with a "Super liked you" tag. The week starts on Monday,
 * Lagos time. */
const SUPER_LIKES_PER_WEEK = { free: 1, plus: 3, gold: 5, platinum: 10 };
function superLikesPerWeek(userData) { return SUPER_LIKES_PER_WEEK[vipLevelOf(userData) || 'free']; }
function nigeriaWeekKey(date = new Date()) {
  const day = nigeriaDateKey(date); // YYYY-MM-DD in Lagos
  const d = new Date(day + 'T00:00:00Z');
  const back = (d.getUTCDay() + 6) % 7; // days since Monday
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}
function nextWeekStartMs(date = new Date()) {
  const monday = new Date(nigeriaWeekKey(date) + 'T00:00:00+01:00');
  return monday.getTime() + 7 * 24 * 3600 * 1000;
}
/* Rewinds take back a pass. Free accounts get one a day, every paid level gets unlimited. */
const FREE_REWINDS_PER_DAY = 1;
/* Incognito (Platinum): only people you like can see you in Discover and search. */
function incognitoOn(publicData) { return Number(publicData && publicData.incognitoUntil) > Date.now(); }

function expiryForTier(tier) {
  const plan = VIP_PLANS[Number(tier)];
  if (!plan) throw paymentRefused('Invalid VIP tier.');
  if (plan.lifetime) return new Date('2099-12-31T23:59:59.999Z');
  const date = new Date();
  if (plan.days) date.setUTCDate(date.getUTCDate() + plan.days);
  if (plan.months) date.setUTCMonth(date.getUTCMonth() + plan.months);
  return date;
}

// A clear no about a payment. Anything else that goes wrong (the database, Paystack, the network) is
// "ask again", so nobody who has paid is told it failed.
const paymentRefused = (message) => Object.assign(new Error(message), { refused: true });
async function verifyPaystackReference(reference) {
  const secretKey = (PAYSTACK_SECRET_KEY || '').trim().replace(/[\r\n\t]/g, '');
  // No answer yet isn't a no: Paystack busy or out of reach, or the payment still going through.
  const later = () => Object.assign(new Error('Your payment is still being confirmed.'), { later: true });
  let response, data;
  try {
    response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey}` }
    });
    data = await response.json();
  } catch (_) { throw later(); }
  if (response.status >= 500 || response.status === 429 || ['ongoing', 'pending', 'processing', 'queued'].includes(data.data?.status)) throw later();
  if (!response.ok || !data.status || data.data?.status !== 'success') {
    throw paymentRefused((!response.ok || !data.status) && data.message ? data.message : 'This payment didn’t go through.');
  }
  return data.data;
}

// The account's membership record, up to date, read inside a transaction (before any write).
// See membership.js. Accounts from before the record existed, or changed by hand in the
// database, get one made from the user document and their Google Play purchases.
async function loadMembership(tx, uid, cur) {
  const now = Date.now();
  const snap = await tx.get(db.collection('memberships').doc(uid));
  const saved = snap.exists ? snap.data() || {} : null;
  const endMs = playTsMillis(cur.vipExpiry);
  const level = VIP_RANK[cur.vipLevel] ? cur.vipLevel : 'gold';
  if (saved && saved.shown) {
    const w = saved.shown;
    if (w.isVip === (cur.isVip === true) && (!w.isVip || (w.level === level && Math.abs(w.endMs - endMs) < 2000))) return membership.settle(saved, now);
  }
  const m = membership.empty(now);
  const purchases = await tx.get(db.collection('play_purchases').where('uid', '==', uid));
  for (const d of purchases.docs) {
    const r = d.data() || {};
    const end = playTsMillis(r.expiry);
    if (r.voided || r.replaced || !PLAY_PRODUCTS[r.productId] || !PLAY_ENTITLED_STATES.includes(r.state) || !(end > now)) continue;
    m.play[d.id] = playEntry(r.productId, r.basePlanId, end, r.autoRenew === true);
  }
  if (cur.isVip !== true || !(endMs > now)) return m;
  if (saved && saved.bank) for (const [l, ms] of Object.entries(saved.bank)) if (l !== level) m.bank[l] = ms;
  const info = { tier: Number(cur.vipTier) || 0, plan: cur.vipPlan || '', source: cur.vipSource || '' };
  const known = Math.max(0, ...Object.values(m.play).filter(p => p.level === level).map(p => p.endMs));
  if (cur.vipSource === 'google_play' && !known) {
    m.play[cur.vipPlayToken || 'legacy'] = { level, endMs, productId: cur.vipProductId || '', autoRenew: cur.vipAutoRenew === true, tier: info.tier, plan: info.plan };
  } else if (cur.vipSource === 'paystack' || endMs - Math.max(now, known) > 3600 * 1000) {
    // Time beyond the Google Play plan came from the website or an invite. A website payment that
    // doesn't reach past it still counts in full.
    const beyond = endMs - Math.max(now, known);
    m.bank[level] = beyond > 3600 * 1000 ? beyond : endMs - now;
    m.info[level] = { ...info, source: info.source === 'google_play' ? '' : info.source };
  }
  return m;
}
// Saves the record and writes what the member has now to their user document, which the rest of
// the server and the app read.
function saveMembership(tx, uid, cur, record, extra = {}, endedReason = 'expired') {
  const now = Date.now();
  const m = membership.settle(record, now);
  const s = membership.status(m, now);
  const stamp = admin.firestore.FieldValue.serverTimestamp();
  // The Google Play plan to show in Manage membership: the one in use, else one that renews.
  const plays = Object.entries(m.play);
  const live = plays.find(([id]) => s && id === s.tokenId) || plays.find(([, p]) => p.autoRenew) || plays[0] || null;
  const playFields = {
    vipPlayToken: live ? live[0] : null, vipProductId: live ? live[1].productId : null,
    vipAutoRenew: Boolean(live && live[1].autoRenew), vipPlayUntilMs: live ? live[1].endMs : 0
  };
  let patch;
  if (s) {
    const info = (s.kind === 'play' ? m.play[s.tokenId] : m.info[s.level]) || {};
    patch = {
      isVip: true, vipLevel: s.level, vipTier: Number(info.tier) || 0, vipPlan: info.plan || '',
      vipExpiry: admin.firestore.Timestamp.fromMillis(s.endMs), vipSource: s.kind === 'play' ? 'google_play' : (info.source || 'invite'),
      vipEndedReason: null, ...playFields
    };
    if (cur.isVip !== true || cur.vipLevel !== s.level) patch.vipActivatedAt = stamp;
  } else {
    const wasOn = cur.isVip === true;
    patch = { isVip: false, ...playFields, ...(wasOn ? { incognito: false, vipExpiry: admin.firestore.Timestamp.fromMillis(Math.min(now, playTsMillis(cur.vipExpiry) || now)), vipEndedReason: endedReason, vipEndedAt: stamp } : {}) };
  }
  // Incognito comes with Platinum, so it ends when Platinum does.
  if (cur.isVip === true && cur.vipLevel === 'platinum' && (!s || s.level !== 'platinum')) {
    patch.incognito = false;
    tx.set(db.collection('public_profiles').doc(uid), { incognitoUntil: 0 }, { merge: true });
  } else if (s && s.level === 'platinum' && cur.incognito === true) {
    // Platinum renewed or was extended while they're hidden: they stay hidden until the new date.
    tx.set(db.collection('public_profiles').doc(uid), { incognitoUntil: s.endMs }, { merge: true });
  }
  tx.set(db.collection('users').doc(uid), { ...patch, ...extra }, { merge: true });
  tx.set(db.collection('memberships').doc(uid), {
    play: m.play, bank: m.bank, info: m.info, asOf: m.asOf,
    shown: { isVip: Boolean(s), level: s ? s.level : '', endMs: s ? s.endMs : 0 },
    // When to move on to what comes next (sweepMemberships). Far in the future when nothing does.
    checkAtMs: s && s.next ? s.endMs : 9e15, updatedAt: stamp
  });
  return s ? { level: s.level, expiry: new Date(s.endMs) } : null;
}
// Moves members whose level has just ended on to the time they still have at another level.
async function sweepMemberships() {
  const due = await db.collection('memberships').where('checkAtMs', '<=', Date.now()).limit(200).get();
  let moved = 0;
  for (const d of due.docs) {
    try {
      moved += await db.runTransaction(async tx => {
        const snap = await tx.get(db.collection('users').doc(d.id));
        if (!snap.exists) { tx.set(d.ref, { checkAtMs: 9e15 }, { merge: true }); return 0; }
        const cur = snap.data() || {};
        saveMembership(tx, d.id, cur, await loadMembership(tx, d.id, cur));
        return 1;
      });
    } catch (err) { console.error('membership sweep error:', err.message); }
  }
  return moved;
}
if (require.main === module) {
  const run = () => sweepMemberships().then(n => { if (n) console.log('memberships moved to their next level:', n); }).catch(err => console.error('membership sweep error:', err.message));
  setTimeout(run, 20 * 1000).unref();
  setInterval(run, 3 * 60 * 1000).unref();
}

async function grantVip({ reference, uid, tier, payment }) {
  const plan = VIP_PLANS[Number(tier)];
  if (!plan) throw paymentRefused('Invalid VIP tier.');
  if (Number(payment.amount) !== plan.amount * 100 || String(payment.currency || '').toUpperCase() !== 'NGN') {
    throw paymentRefused('Payment amount or currency does not match the selected VIP plan.');
  }

  const ref = db.collection('paystack_transactions').doc(String(reference));
  const result = await db.runTransaction(async tx => {
    const existing = await tx.get(ref);
    if (existing.exists) return false;
    const userRef = db.collection('users').doc(uid);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new Error('User account not found.');
    const cur = userSnap.data() || {};
    const m = await loadMembership(tx, uid, cur);
    // The time paid for is added to what they have; nothing else they paid for is touched.
    const level = plan.level || 'gold';
    m.bank[level] = (m.bank[level] || 0) + (expiryForTier(tier).getTime() - Date.now());
    m.info[level] = { tier: Number(tier), plan: plan.name, source: 'paystack' };
    tx.set(ref, {
      reference: String(reference),
      uid,
      tier: Number(tier),
      amount: Number(payment.amount),
      currency: payment.currency || 'NGN',
      processedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    saveMembership(tx, uid, cur, m, { paystackReference: String(reference), paystackEmail: payment.customer?.email || '' });
    return true;
  });
  return result;
}

/* ---------- Google Play billing (memberships bought in the Play Store app) ----------
   The app sends the purchase token; Google is asked directly whether it is real and active.
   Only then is the membership granted, until the date Google gives. The purchase is tied to
   one Hook Me account: the app passes a hash of the user id to Google, and a token already used
   by another account is refused. Google needs the purchase acknowledged within 3 days, done here
   after granting. The backend's service account needs "View financial data" and "Manage orders
   and subscriptions" in Play Console (Users and permissions).
   Refunds, revokes and lapsed plans: Google tells this server through Real-time developer
   notifications (POST /play/rtdn, a Pub/Sub push), and every 6 hours the server also asks
   Google for refunded purchases (/play/voided-check), so a plan ends even if a notification
   is missed. A notification is only a hint: the server always asks Google before it changes
   anything, so a forged or repeated one can't take a plan away or give one. */
const PLAY_PACKAGE = process.env.PLAY_PACKAGE_NAME || 'com.hookmebysam.app';
const PLAY_PRODUCTS = { hookme_plus: 'plus', hookme_gold: 'gold', hookme_platinum: 'platinum' };
const PLAY_BASE_PLANS = { weekly: { tier: 1, label: '1 Week' }, monthly: { tier: 2, label: '1 Month' }, quarterly: { tier: 3, label: '3 Months' } };
const PLAY_LEVEL_TITLE = { plus: 'Hook Me Plus', gold: 'VIP Gold', platinum: 'Hook Me Platinum' };
const PLAY_LEVEL_BASE = { gold: 0, plus: 10, platinum: 20 };
// A cancelled plan (auto-renew turned off) still runs until its end date, so it counts here.
const PLAY_ENTITLED_STATES = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];
// States where the member no longer has the plan: ended, payment on hold, or paused.
const PLAY_ENDED_STATES = { SUBSCRIPTION_STATE_EXPIRED: 'expired', SUBSCRIPTION_STATE_ON_HOLD: 'payment_on_hold', SUBSCRIPTION_STATE_PAUSED: 'paused', SUBSCRIPTION_STATE_CANCELED: 'expired' };
const PLAY_SUB_REVOKED = 12; // SubscriptionNotification.notificationType for a revoke
const { GoogleAuth, OAuth2Client } = require('google-auth-library');
let _playAuth = null;
async function playAccessToken() {
  if (!serviceAccount) throw new Error('Google Play checks are not configured.');
  if (!_playAuth) {
    _playAuth = new GoogleAuth({ credentials: serviceAccount, scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
  }
  const client = await _playAuth.getClient();
  const t = await client.getAccessToken();
  return typeof t === 'string' ? t : t && t.token;
}
async function playApi(method, path) {
  const token = await playAccessToken();
  const res = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(PLAY_PACKAGE)}/${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error((data && data.error && data.error.message) || `Google Play answered ${res.status}`); e.status = res.status; throw e; }
  return data;
}
const playAccountId = (uid) => crypto.createHash('sha256').update(String(uid)).digest('hex');
// The service account that Google Play checks run as. Its email is not a secret: it is the one
// to invite in Play Console (Users and permissions), so it is logged to make access problems
// easy to match up.
const PLAY_SERVICE_ACCOUNT = (serviceAccount && serviceAccount.client_email) || 'not configured';
console.log(`Google Play checks run as service account: ${PLAY_SERVICE_ACCOUNT} (package ${PLAY_PACKAGE})`);
const playErrorText = (err) => (err && (err.status === 401 || err.status === 403)
  ? `${err.message} [service account ${PLAY_SERVICE_ACCOUNT}, package ${PLAY_PACKAGE}]`
  : (err && err.message));
// Purchase tokens are stored only as a hash.
const playTokenId = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
// The purchase this one replaced, when someone changed plan in Google Play.
const playLinkedTokenId = (sub) => (sub && sub.linkedPurchaseToken ? playTokenId(sub.linkedPurchaseToken) : '');
const playTsMillis = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v && typeof v.toDate === 'function' ? v.toDate().getTime() : 0);
function playLineItem(sub, productId) {
  const items = (sub && sub.lineItems) || [];
  return items.find(l => l.productId === productId) || items[0] || {};
}
function playSubInfo(sub, productId) {
  const state = String((sub && sub.subscriptionState) || '');
  const item = playLineItem(sub, productId);
  const expiry = item.expiryTime ? new Date(item.expiryTime) : null;
  const entitled = PLAY_ENTITLED_STATES.includes(state) && Boolean(expiry) && expiry > new Date();
  const autoRenew = state !== 'SUBSCRIPTION_STATE_CANCELED' && Boolean(item.autoRenewingPlan && item.autoRenewingPlan.autoRenewEnabled !== false);
  return { state, item, expiry, entitled, autoRenew, basePlanId: (item.offerDetails && item.offerDetails.basePlanId) || '' };
}
async function fetchPlaySubscription(purchaseToken) {
  return playApi('GET', `purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`);
}
function playEntry(productId, basePlanId, endMs, autoRenew) {
  const level = PLAY_PRODUCTS[productId];
  const basePlan = PLAY_BASE_PLANS[basePlanId] || PLAY_BASE_PLANS.monthly;
  return { level, endMs, productId, autoRenew, tier: PLAY_LEVEL_BASE[level] + basePlan.tier, plan: `${basePlan.label} ${PLAY_LEVEL_TITLE[level]}` };
}
// Inside a transaction: records what a Play purchase gives now. Changing plan in Google Play makes
// a new purchase that names the one it replaces (linkedTokenId), which stops counting.
async function grantPlayMembership(tx, uid, cur, { basePlanId, expiry, tokenId, productId, autoRenew, linkedTokenId }) {
  const m = await loadMembership(tx, uid, cur);
  delete m.play.legacy;
  if (linkedTokenId) {
    delete m.play[linkedTokenId];
    tx.set(db.collection('play_purchases').doc(linkedTokenId), { replaced: true }, { merge: true });
  }
  m.play[tokenId] = playEntry(productId, basePlanId, expiry.getTime(), autoRenew);
  return saveMembership(tx, uid, cur, m);
}
// Ends what a Play purchase gave, straight away. Time paid for another way carries on. Running it
// twice is harmless.
async function endPlayMembership(uid, tokenId, reason) {
  const userRef = db.collection('users').doc(uid);
  const ended = await db.runTransaction(async tx => {
    const snap = await tx.get(userRef);
    if (!snap.exists) return false;
    const cur = snap.data() || {};
    const m = await loadMembership(tx, uid, cur);
    // Its time may have run out before Google's message came: then it only needs tidying up.
    const had = Boolean(m.play[tokenId] || m.play.legacy) || (cur.isVip === true && cur.vipPlayToken === tokenId);
    if (!had) return false;
    delete m.play[tokenId];
    delete m.play.legacy;
    saveMembership(tx, uid, cur, m, {}, reason);
    return true;
  });
  if (ended) console.log(`Play membership ended (${reason}) for one account.`);
  return ended;
}

app.post('/play/verify', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const productId = String(req.body?.productId || '');
  const purchaseToken = String(req.body?.purchaseToken || '');
  const level = PLAY_PRODUCTS[productId];
  if (!level || !purchaseToken || purchaseToken.length > 4096) return res.status(400).json({ error: 'Unknown plan or missing purchase.' });
  try {
    const sub = await fetchPlaySubscription(purchaseToken);
    const info = playSubInfo(sub, productId);
    const owner = sub.externalAccountIdentifiers && sub.externalAccountIdentifiers.obfuscatedExternalAccountId;
    if (owner && owner !== playAccountId(uid)) return res.status(403).json({ error: 'This purchase belongs to another Hook Me account.' });
    if (!info.entitled) return res.json({ success: false, active: false, state: info.state });

    const tokenId = playTokenId(purchaseToken);
    const tokenRef = db.collection('play_purchases').doc(tokenId);
    const userRef = db.collection('users').doc(uid);
    const granted = await db.runTransaction(async tx => {
      const [tokSnap, userSnap] = await Promise.all([tx.get(tokenRef), tx.get(userRef)]);
      const rec = tokSnap.exists ? (tokSnap.data() || {}) : {};
      if (rec.uid && rec.uid !== uid) return { refused: true };
      // A refunded purchase never turns a plan on again.
      if (rec.voided) return { voided: true };
      if (rec.replaced) return { replaced: true };
      if (!userSnap.exists) throw new Error('User account not found.');
      const out = await grantPlayMembership(tx, uid, userSnap.data() || {}, { basePlanId: info.basePlanId, expiry: info.expiry, tokenId, productId, autoRenew: info.autoRenew, linkedTokenId: playLinkedTokenId(sub) });
      tx.set(tokenRef, { uid, productId, basePlanId: info.basePlanId, expiry: admin.firestore.Timestamp.fromDate(info.expiry), state: info.state, autoRenew: info.autoRenew, testPurchase: Boolean(sub.testPurchase), updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return out;
    });
    if (granted.refused) return res.status(403).json({ error: 'This purchase belongs to another Hook Me account.' });
    if (granted.replaced) return res.json({ success: false, active: false, state: 'REPLACED' });
    if (granted.voided) return res.json({ success: false, active: false, state: 'REFUNDED' });
    if (sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
      await playApi('POST', `purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`).catch(e => console.warn('Play acknowledge failed (will retry next check):', e.message));
    }
    return res.json({ success: true, active: true, level: granted.level, expiry: granted.expiry.toISOString(), autoRenew: info.autoRenew });
  } catch (err) {
    console.error('Play verify error:', playErrorText(err));
    return res.status(err.status === 404 || err.status === 400 || err.status === 410 ? 400 : 502).json({ error: 'Could not confirm the purchase with Google Play.' });
  }
});

// Brings one Play purchase in line with what Google says now: a renewal extends the plan, a
// recovered payment turns it back on, and an expired, revoked, on-hold or paused plan ends now.
async function syncPlayPurchase(purchaseToken, notificationType) {
  const tokenId = playTokenId(purchaseToken);
  const tokenRef = db.collection('play_purchases').doc(tokenId);
  const tokSnap = await tokenRef.get();
  // Not yet confirmed by the app: /play/verify handles it when the app sends it.
  if (!tokSnap.exists) return { result: 'unknown' };
  const rec = tokSnap.data() || {};
  if (rec.voided) return { result: 'refunded', ended: rec.uid ? await endPlayMembership(rec.uid, tokenId, 'refunded') : false };
  let sub;
  try { sub = await fetchPlaySubscription(purchaseToken); }
  catch (e) {
    // Google answers 410 for a purchase that ended long ago.
    if (e.status !== 410) throw e;
    sub = { subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED', lineItems: [] };
  }
  const info = playSubInfo(sub, rec.productId);
  await tokenRef.set({
    state: info.state, autoRenew: info.autoRenew, lastNotificationType: Number(notificationType) || null,
    ...(info.expiry ? { expiry: admin.firestore.Timestamp.fromDate(info.expiry) } : {}),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  if (!rec.uid) return { result: 'no_account' };
  const level = PLAY_PRODUCTS[rec.productId];
  if (info.entitled && level) {
    const userRef = db.collection('users').doc(rec.uid);
    const granted = await db.runTransaction(async tx => {
      const [snap, recNow] = await Promise.all([tx.get(userRef), tx.get(tokenRef)]);
      const r = recNow.data() || {};
      // Refunded, or replaced by another plan, since this check began.
      if (!snap.exists || r.voided || r.replaced) return null;
      return grantPlayMembership(tx, rec.uid, snap.data() || {}, { basePlanId: info.basePlanId || rec.basePlanId, expiry: info.expiry, tokenId, productId: rec.productId, autoRenew: info.autoRenew, linkedTokenId: playLinkedTokenId(sub) });
    });
    return { result: 'active', level: granted && granted.level };
  }
  const reason = PLAY_ENDED_STATES[info.state];
  if (!reason || info.entitled) return { result: 'no_change', state: info.state };
  const why = Number(notificationType) === PLAY_SUB_REVOKED ? 'revoked' : reason;
  return { result: 'ended', ended: await endPlayMembership(rec.uid, tokenId, why) };
}

// A refunded or charged-back purchase: remembered so it can never be used again, and its plan ends.
async function voidPlayPurchase(v) {
  const tokenId = playTokenId(v.purchaseToken);
  const ref = db.collection('play_purchases').doc(tokenId);
  const snap = await ref.get();
  const rec = snap.exists ? (snap.data() || {}) : {};
  if (rec.voided) return { already: true, ended: false };
  await ref.set({
    voided: true, voidedReason: Number(v.voidedReason) || 0, voidedSource: Number(v.voidedSource) || 0,
    voidedAt: admin.firestore.Timestamp.fromMillis(Number(v.voidedTimeMillis) || Date.now()),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  return { already: false, ended: rec.uid ? await endPlayMembership(rec.uid, tokenId, 'refunded') : false };
}
// Google's list of refunded and charged-back purchases since a time (at most 30 days back).
async function fetchVoidedPlayPurchases(sinceMs) {
  const out = [];
  let page = '';
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ type: '1', maxResults: '1000', startTime: String(Math.floor(sinceMs)) });
    if (page) q.set('token', page);
    const r = await playApi('GET', `purchases/voidedpurchases?${q.toString()}`);
    out.push(...((r && r.voidedPurchases) || []).filter(v => v && v.purchaseToken));
    page = r && r.tokenPagination && r.tokenPagination.nextPageToken;
    if (!page) break;
  }
  return out;
}
async function checkVoidedPlayPurchases() {
  const stateRef = db.collection('play_state').doc('voided');
  const snap = await stateRef.get();
  const last = snap.exists ? Number((snap.data() || {}).checkedUntilMs) || 0 : 0;
  const now = Date.now();
  // Overlap the last check by an hour; Google keeps 30 days.
  const since = Math.max(now - 29 * 24 * 3600 * 1000, last ? last - 3600 * 1000 : 0);
  const voided = await fetchVoidedPlayPurchases(since);
  let recorded = 0, ended = 0;
  for (const v of voided) {
    const r = await voidPlayPurchase(v);
    if (!r.already) recorded++;
    if (r.ended) ended++;
  }
  await stateRef.set({ checkedUntilMs: now, lastFound: voided.length, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  return { checked: voided.length, recorded, ended };
}
// A refund notification: confirmed in Google's refund list before the plan ends. If it isn't
// listed yet, the purchase's state is checked now and the 6-hourly check finds the refund later.
async function handleVoidedNotification(purchaseToken) {
  const voided = await fetchVoidedPlayPurchases(Date.now() - 3 * 24 * 3600 * 1000);
  const match = voided.find(v => v.purchaseToken === purchaseToken);
  if (match) return { result: 'refunded', ...(await voidPlayPurchase(match)) };
  return syncPlayPurchase(purchaseToken, 0);
}

// Who may send Play notifications: Pub/Sub's push signed by Google for the backend's own service
// account (or PLAY_RTDN_SERVICE_ACCOUNT), or a push URL carrying ?token=PLAY_RTDN_TOKEN.
const PLAY_RTDN_TOKEN = (process.env.PLAY_RTDN_TOKEN || '').trim();
const _rtdnOidc = new OAuth2Client();
async function playPushAllowed(req) {
  const given = String((req.query && req.query.token) || '');
  if (PLAY_RTDN_TOKEN && given) {
    const a = Buffer.from(given), b = Buffer.from(PLAY_RTDN_TOKEN);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
  const expectedEmail = (process.env.PLAY_RTDN_SERVICE_ACCOUNT || (serviceAccount && serviceAccount.client_email) || '').trim().toLowerCase();
  if (!bearer || !expectedEmail) return false;
  const audience = [`https://${req.get('host')}/play/rtdn`, (process.env.PLAY_RTDN_AUDIENCE || '').trim()].filter(Boolean);
  try {
    const ticket = await _rtdnOidc.verifyIdToken({ idToken: bearer[1], audience });
    const p = ticket.getPayload() || {};
    return p.email_verified === true && String(p.email || '').toLowerCase() === expectedEmail;
  } catch (_) { return false; }
}

// Real-time developer notifications from Google Play, pushed by Pub/Sub. Answering 2xx tells
// Pub/Sub it is handled; a 5xx makes it try again later. Each message is handled once.
app.post('/play/rtdn', async (req, res) => {
  if (!rateLimit('play-rtdn:' + req.ip, 600, 60 * 1000)) return res.status(429).json({ error: 'Too many requests.' });
  if (!PLAY_RTDN_TOKEN && !serviceAccount && !process.env.PLAY_RTDN_SERVICE_ACCOUNT) return res.status(503).json({ error: 'Play notifications are not configured.' });
  if (!(await playPushAllowed(req))) return res.status(401).json({ error: 'Unauthorized' });
  const msg = (req.body && req.body.message) || {};
  let n = null;
  try { n = JSON.parse(Buffer.from(String(msg.data || ''), 'base64').toString('utf8')); } catch (_) {}
  // Unreadable, or for another app: nothing to do, and retrying would not help.
  if (!n || typeof n !== 'object' || n.packageName !== PLAY_PACKAGE) return res.status(204).end();
  const messageId = String(msg.messageId || msg.message_id || '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 100);
  const noteRef = messageId ? db.collection('play_notifications').doc(messageId) : null;
  try {
    if (noteRef) {
      const seen = await noteRef.get();
      if (seen.exists && (seen.data() || {}).done) return res.status(204).end();
    }
    let kind = 'other', type = null, tokenId = null, result = null;
    if (n.testNotification) {
      kind = 'test';
    } else if (n.subscriptionNotification && n.subscriptionNotification.purchaseToken) {
      kind = 'subscription';
      type = Number(n.subscriptionNotification.notificationType) || null;
      tokenId = playTokenId(n.subscriptionNotification.purchaseToken);
      result = await syncPlayPurchase(String(n.subscriptionNotification.purchaseToken), type);
    } else if (n.voidedPurchaseNotification && n.voidedPurchaseNotification.purchaseToken) {
      kind = 'voided';
      tokenId = playTokenId(n.voidedPurchaseNotification.purchaseToken);
      result = await handleVoidedNotification(String(n.voidedPurchaseNotification.purchaseToken));
    }
    const at = admin.firestore.FieldValue.serverTimestamp();
    if (noteRef) await noteRef.set({ done: true, kind, type, tokenId, result: (result && result.result) || null, at, expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + 30 * 24 * 3600 * 1000) }, { merge: true });
    await db.collection('play_state').doc('rtdn').set({ lastKind: kind, lastAt: at, ...(kind === 'test' ? { lastTestAt: at } : {}) }, { merge: true });
    return res.status(204).end();
  } catch (err) {
    console.error('Play notification error:', playErrorText(err));
    return res.status(500).json({ error: 'Could not handle the notification yet.' });
  }
});

// Refund check on demand (the same check runs every 6 hours). Needs X-Cleanup-Secret.
app.post('/play/voided-check', async (req, res) => {
  if (!rateLimit('play-voided:' + req.ip, 10, 60 * 1000)) return res.status(429).json({ error: 'Too many requests.' });
  const provided = Buffer.from(String(req.headers['x-cleanup-secret'] || ''));
  const expected = Buffer.from(CLEANUP_SECRET);
  if (!CLEANUP_SECRET || provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    // Also moves members on to their next level, in case this server slept through it.
    const moved = await sweepMemberships();
    return res.json({ success: true, moved, ...(await checkVoidedPlayPurchases()) });
  } catch (err) {
    console.error('Play refund check error:', playErrorText(err));
    return res.status(502).json({ success: false, error: 'Could not reach Google Play.' });
  }
});
if (require.main === module) {
  const runVoidedCheck = () => checkVoidedPlayPurchases()
    .then(r => { if (r.recorded || r.ended) console.log('Play refund check:', JSON.stringify(r)); })
    .catch(err => console.error('Play refund check error:', playErrorText(err)));
  setTimeout(runVoidedCheck, 2 * 60 * 1000).unref();
  setInterval(runVoidedCheck, 6 * 3600 * 1000).unref();
}

/* Paystack webhook: verify raw signature, then verify transaction server-to-server. */
app.post('/webhook/paystack', async (req, res) => {
  try {
    // Fail closed: an HMAC with an empty key is something anyone can compute.
    if (!PAYSTACK_SECRET_KEY) return res.status(503).json({ error: 'Payments are not configured.' });
    const signature = String(req.headers['x-paystack-signature'] || '');
    const expected = crypto.createHmac('sha512', PAYSTACK_SECRET_KEY)
      .update(req.rawBody || Buffer.from(''))
      .digest('hex');
    if (!signature || signature.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      res.locals.securityLogged = true;
      securityEvent('webhook_bad_signature', { req, detail: { hasSignature: Boolean(signature) } });
      return res.status(401).json({ error: 'Invalid signature' });
    }

    if (req.body?.event !== 'charge.success') return res.status(200).json({ received: true });

    const reference = req.body.data?.reference;
    const metadata = req.body.data?.metadata?.custom_fields || [];
    const userId = metadata.find(f => f.variable_name === 'user_id')?.value;
    const planName = metadata.find(f => f.variable_name === 'plan_name')?.value;
    const tier = Object.entries(VIP_PLANS).find(([, p]) => p.name === planName)?.[0];

    if (!reference || !userId || !tier) return res.status(200).json({ received: true });

    const payment = await verifyPaystackReference(reference);
    const paidEmail = String(payment.customer?.email || '').trim().toLowerCase();
    const userRecord = await admin.auth().getUser(String(userId));
    const accountEmail = String(userRecord.email || '').trim().toLowerCase();
    // Same ownership rule as POST /payment/verify. Phone-only accounts have no
    // email (checkout uses a synthetic <digits>@hookmebysam.com address), so
    // requiring an email match meant the webhook — the safety net for when the
    // browser closes before /payment/verify runs — never granted them VIP.
    // The metadata comes from the transaction Paystack just confirmed with our
    // secret key, and grantVip still pins amount + currency to the plan price.
    const verifiedMetadataUserId = (payment.metadata?.custom_fields || [])
      .find(f => f.variable_name === 'user_id')?.value;
    const ownerByEmail = Boolean(paidEmail && accountEmail && paidEmail === accountEmail);
    const ownerByMetadata = Boolean(verifiedMetadataUserId && String(verifiedMetadataUserId) === String(userId));
    if (!ownerByEmail && !ownerByMetadata) {
      console.warn('Paystack webhook ignored because payment does not belong to this Firebase account:', reference);
      return res.status(200).json({ received: true });
    }
    await grantVip({ reference, uid: String(userId), tier: Number(tier), payment });
    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('Paystack webhook error:', err.message);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

/* Retrieve authenticated user's own profile. Read-only: it never clones a profile to another uid. */
/*
 * People search. Firestore cannot search inside text, so each published profile carries
 * searchKeys: the 2-20 character prefixes of every word of its display name. A search asks
 * Firestore for one key and checks the remaining words here, so a phone never downloads the
 * whole public_profiles collection.
 */
// Nobody may be shown as the app itself ("Hook Me Support", "H00k Me by Sam"): that is how people
// are tricked into sending money or codes. Such a name is replaced wherever others would see it.
function looksLikeTheApp(name) {
  const LOOKALIKES = { 'а': 'a', 'е': 'e', 'о': 'o', 'к': 'k', 'м': 'm', 'н': 'h', 'һ': 'h', 'т': 't', 'с': 'c', 'р': 'p', 'ο': 'o', 'κ': 'k', 'μ': 'm', 'ε': 'e', 'η': 'h', '0': 'o', '3': 'e' };
  const plain = String(name || '').normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu, '').replace(/[^a-z]/gu, c => LOOKALIKES[c] || c);
  // "hook me" however it is spaced, starting a word and with "me" ending one, or run together with
  // anything after it. A real name such as "Shook Mensah" or "Hook Mensah" is fine.
  return /(?:^|[^a-z])(?:the|official|real|admin|team|my)?(?:h[^a-z]*o[^a-z]*o[^a-z]*(?:o[^a-z]*)*k[^a-z]*m[^a-z]*e(?![a-z])|hoo+kme)/.test(plain);
}
function memberName(name, fallback) { return !name || looksLikeTheApp(name) ? fallback : String(name); }

function searchWords(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/).filter(Boolean);
}

function profileSearchKeys(name) {
  const keys = new Set();
  for (const w of searchWords(name).slice(0, 6)) {
    for (let i = 2; i <= Math.min(w.length, 20); i++) keys.add(w.slice(0, i));
  }
  return [...keys].slice(0, 120);
}

app.get('/profiles/me', requireAuth, async (req, res) => {
  if (!rateLimit('profiles-me:' + req.user.uid, 60, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  try {
    const snap = await db.collection('users').doc(req.user.uid).get();
    if (!snap.exists) {
      return res.json({ success: true, exists: false, profile: null });
    }
    return res.json({ success: true, exists: true, profile: snap.data() });
  } catch (err) {
    console.error('profiles/me error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not fetch profile.' });
  }
});

/*
 * Google account linking.
 * If a Google sign-in produced a brand-new Firebase uid while an account with the
 * same verified email already exists (e.g. email/password), link the Google
 * provider to the EXISTING uid and discard the redundant Google-only auth user.
 * The client then re-signs in with the Google credential and lands on the
 * original uid, so profile, chats, matches and followers are all preserved.
 */
app.post('/auth/link-google', requireAuth, async (req, res) => {
  try {
    const newUid = req.user.uid;
    const email = String(req.user.email || '').trim().toLowerCase();
    if (req.user.firebase?.sign_in_provider !== 'google.com' || !email || req.user.email_verified !== true) {
      return res.json({ success: true, linked: false, reason: 'not-applicable' });
    }
    if (!(await persistentRateLimit('link-google:' + newUid, 10, 10 * 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many requests.' });
    }

    const googleRec = await admin.auth().getUser(newUid);
    const googleInfo = googleRec.providerData.find(p => p.providerId === 'google.com');
    // Only ever merge a pure Google-only auth user
    if (!googleInfo || googleRec.providerData.length !== 1) {
      return res.json({ success: true, linked: false, reason: 'already-linked' });
    }

    // Collect other accounts that own this email
    const candidateUids = new Set();
    try {
      const byEmail = await admin.auth().getUserByEmail(email);
      if (byEmail.uid !== newUid) candidateUids.add(byEmail.uid);
    } catch (_) {}
    const fsSnap = await db.collection('users').where('email', 'in', [email, String(req.user.email)]).get();
    fsSnap.forEach(d => { if (d.id !== newUid) candidateUids.add(d.id); });

    let target = null;
    for (const cUid of candidateUids) {
      try {
        const rec = await admin.auth().getUser(cUid);
        if (rec.disabled) continue;
        if (String(rec.email || '').toLowerCase() !== email) continue;
        if (rec.providerData.some(p => p.providerId === 'google.com')) continue;
        if (!target || rec.providerData.some(p => p.providerId === 'password')) target = rec;
      } catch (_) {}
    }
    if (!target) return res.json({ success: true, linked: false, reason: 'no-existing-account' });

    // Retire the redundant Google-only auth user (frees the Google identity), then link it
    await admin.auth().deleteUser(newUid);
    // Pre-hijacking guard: nothing proves the person who registered the
    // existing email/password account actually owns that inbox. If it was
    // never verified, an attacker could have pre-registered the victim's email
    // with a password they know, then wait for the victim to sign in with
    // Google and be merged into it. For unverified targets, drop the password
    // credential and kill existing sessions as part of the merge; the Google
    // sign-in (which Google verified) becomes the only way in.
    const targetWasVerified = target.emailVerified === true;
    await admin.auth().updateUser(target.uid, {
      emailVerified: true,
      providerToLink: { providerId: 'google.com', uid: googleInfo.uid }
    });
    if (!targetWasVerified) {
      // Separate call: link first so the account is never left with no way in.
      await admin.auth().updateUser(target.uid, { providersToUnlink: ['password'] });
      await admin.auth().revokeRefreshTokens(target.uid).catch(() => {});
    }

    // Hide the duplicate profile and flag the real one; existing profile fields are NOT overwritten
    await db.collection('public_profiles').doc(newUid).set({ active: false, mergedInto: target.uid }, { merge: true }).catch(() => {});
    await db.collection('users').doc(newUid).set({ mergedInto: target.uid, accountStatus: 'merged' }, { merge: true }).catch(() => {});
    await db.collection('users').doc(target.uid).set({
      googleLinked: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    console.log(`Linked Google identity to existing account ${target.uid}; removed duplicate ${newUid}`);
    return res.json({ success: true, linked: true, uid: target.uid });
  } catch (err) {
    console.error('link-google error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not link Google account.' });
  }
});

/* Authenticated direct payment verification. Never trusts uid/amount from the browser. */
// Profile photos are shown to everyone in Discovery, so only accept what the app itself
// produces: compressed JPEG/PNG/WebP data URLs (Storage is not provisioned yet), Firebase
// Storage links, Google profile photos, and the Unsplash images older profiles carry.
// Anything else (http://, javascript:, SVG, a tracking pixel on someone's own server that
// would collect every viewer's IP, or a multi-megabyte string) is dropped.
const PHOTO_HOSTS = /^(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com|[a-z0-9-]+\.googleusercontent\.com|images\.unsplash\.com)$/;
const MAX_PHOTO_DATA_URL = 700 * 1024;

function safePhotoUrl(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v)) return v.length <= MAX_PHOTO_DATA_URL ? v : '';
  let url;
  try { url = new URL(v); } catch (_) { return ''; }
  // Our own Cloudinary account (where the app stores uploads) is allowed too, not anyone else's.
  const ownCloudinary = CLOUDINARY && url.hostname === 'res.cloudinary.com' && url.pathname.startsWith(`/${CLOUDINARY.cloud}/image/upload/`);
  return url.protocol === 'https:' && (PHOTO_HOSTS.test(url.hostname) || ownCloudinary) && v.length <= 2048 ? v : '';
}
const safePhotoList = (list) => (Array.isArray(list) ? list : []).map(safePhotoUrl).filter(Boolean).slice(0, 6);

// The optional answers from Edit profile (what they are looking for, work, education, exercise,
// drinking, smoking, height, languages, children and their prompt). They come from the user's own document, which the app
// writes directly, so each one is cut to plain, short text before anyone else sees it. A blank
// answer is published as blank, so an answer someone removes also disappears for others.
const PROFILE_ANSWER_LIMITS = { intent: 40, occupation: 60, education: 60, workout: 60, drinking: 60, smoking: 60, height: 24, languages: 90, children: 30, familyPlans: 30 };
function plainProfileText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function publicProfileAnswers(d = {}) {
  const life = (d.lifestyle && typeof d.lifestyle === 'object') ? d.lifestyle : {};
  const out = {};
  for (const [key, max] of Object.entries(PROFILE_ANSWER_LIMITS)) out[key] = plainProfileText(d[key] || life[key], max);
  out.prompts = (Array.isArray(d.prompts) ? d.prompts : [])
    .filter(p => p && typeof p === 'object')
    .map(p => ({ question: plainProfileText(p.question, 80), answer: plainProfileText(p.answer, 200) }))
    .filter(p => p.question && p.answer)
    .slice(0, 3);
  return out;
}
// The same answers as they go out in a list of profiles: only the ones that are filled in.
function profileAnswersForList(d = {}) {
  const a = publicProfileAnswers(d);
  const out = {};
  for (const [k, v] of Object.entries(a)) if (Array.isArray(v) ? v.length : v) out[k] = v;
  const gist = gistFeature.onCard(d);
  if (gist) out.gist = gist;
  const padi = padiFeature.onProfile(d.padi);
  if (padi.length) out.padi = padi;
  return out;
}

/*
 * Nudity check for profile photos. A photo is published on someone's profile only after the
 * server has checked it (photo_checks/{hash}, server-only). New photos are checked in the
 * background, usually within seconds, then the profile is republished with the photos that
 * passed. A photo that can't be checked (bad file, checker down) is allowed, so a fault never
 * hides everyone's photos; reports still catch anything missed.
 */
const photoCheckId = (url) => crypto.createHash('sha1').update(String(url)).digest('hex');
async function getPhotoChecks(urls) {
  const out = {};
  const uniq = [...new Set(urls.filter(Boolean))];
  if (!uniq.length) return out;
  const snaps = await Promise.all(uniq.map(u => db.collection('photo_checks').doc(photoCheckId(u)).get().catch(() => null)));
  snaps.forEach((snap, i) => { if (snap && snap.exists) out[uniq[i]] = snap.data(); });
  return out;
}
function passedPhotos(urls, checks) { return urls.filter(u => checks[u] && checks[u].explicit !== true); }
const _photoChecksRunning = new Set();
function checkPhotosInBackground(uid, urls, publish) {
  const todo = urls.filter(u => !_photoChecksRunning.has(u));
  if (!todo.length) return Promise.resolve();
  todo.forEach(u => _photoChecksRunning.add(u));
  return runPhotoCheck({ urls: todo, cloud: CLOUDINARY ? CLOUDINARY.cloud : '' }).catch(err => {
    console.warn('photo check failed:', err.message);
    return todo.map(url => ({ url, error: 'check failed' }));
  }).then(async (results) => {
    let blocked = 0;
    for (const r of results) {
      const explicit = r.explicit === true;
      if (explicit) blocked += 1;
      await db.collection('photo_checks').doc(photoCheckId(r.url)).set({
        uid, explicit, scores: r.scores || null, error: r.error || null, checkedAt: admin.firestore.FieldValue.serverTimestamp()
      }).catch(() => {});
    }
    if (blocked) {
      await db.collection('users').doc(uid).set({ photoNotice: { blocked, atMs: Date.now() } }, { merge: true }).catch(() => {});
      securityEvent('upload_rejected', { uid, detail: { reason: 'explicit_photo', count: blocked } });
    }
    await publish().catch(err => console.warn('republish after photo check failed:', err.message));
  }).finally(() => todo.forEach(u => _photoChecksRunning.delete(u)));
}

app.post('/profiles/sync', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('profile-sync:' + uid, 20, 10 * 60 * 1000))) return res.status(429).json({ success:false, error:'Too many profile sync requests.' });
    // A new email account shows in Discover only once its email is confirmed with a code.
    if (await needsEmailCode(req.userRecord)) return emailUnverified(res);
    wantsCache.delete(uid);
    const snap = await db.collection('users').doc(uid).get();
    let d = snap.exists ? (snap.data() || {}) : {};
    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    // A banned member who deleted the account and signs in again with the same email (Google makes
    // a new account by itself): the ban an admin decided still applies. They can appeal it as usual.
    if (d.role !== 'admin' && await isBannedIdentity('email', req.userRecord?.email)) {
      await applyEnforcement(uid, { level: 'ban', rule: 'other', reason: 'An earlier account with this email address was permanently banned, and the ban still applies.' }, { by: 'auto', req });
      return res.status(403).json({ success: false, error: 'This account is suspended. Open the app to see why and to appeal.', code: 'account_restricted' });
    }
    // The same for a suspension or strikes that were running when an earlier account was deleted.
    if ((snap.exists || Number(body.age) >= 18) && await carriedStanding.carryOver(uid, d, req.userRecord || {}, req).catch(err => { console.error('carried standing failed:', err.message); return false; })) {
      return res.status(403).json({ success: false, error: 'This account is suspended. Open the app to see why and to appeal.', code: 'account_restricted' });
    }

    // If user document is missing in Firestore, check if client supplied valid profile fields
    if (!snap.exists && (body.age === undefined || body.age === null)) {
      return res.status(404).json({ success:false, error:'Profile not found.' });
    }

    const docAge = (d.age !== undefined && d.age !== null) ? Number(d.age) : NaN;
    const bodyAge = (body.age !== undefined && body.age !== null) ? Number(body.age) : NaN;
    // With a birthday the age is worked out from it. Members who only ever gave an age keep that.
    const born = await birthdays.settle(uid, d.birthDate || body.birthDate);
    if (born.tooYoung && !born.birthDate) return res.status(400).json({ success: false, error: 'Hook Me by Sam is only for people aged 18 and over.', code: 'too_young' });
    const age = born.birthDate ? Math.min(birthdayFeature.ageOn(born.birthDate), 100)
      : (Number.isFinite(docAge) && docAge >= 18 && docAge <= 100) ? docAge : bodyAge;
    if (!Number.isFinite(age) || age < 18 || age > 100) return res.status(400).json({ success:false, error:'An adult profile age (18+) is required.' });

    // Synchronize client-supplied fields if document was missing or lacked age/photo/name
    const updates = {};
    if (!snap.exists || d.age !== Math.floor(age)) updates.age = Math.floor(age);
    if (born.birthDate && d.birthDate !== born.birthDate) updates.birthDate = born.birthDate;
    if (born.fixed && d.birthdayFixed !== true) updates.birthdayFixed = true;
    if (!d.id) updates.id = uid;
    if (body.displayName && !d.displayName && !d.name) updates.displayName = String(body.displayName).slice(0, 80);
    if (body.name && !d.name) updates.name = String(body.name).slice(0, 80);
    if (body.bio && (!d.bio || d.bio !== body.bio)) updates.bio = String(body.bio).slice(0, 1000);
    if (body.gender && (!d.gender || d.gender !== body.gender)) updates.gender = String(body.gender).slice(0, 40);
    if (body.city && (!d.city || d.city !== body.city)) updates.city = String(body.city).slice(0, 80);
    if (Array.isArray(body.interests) && (!d.interests || !d.interests.length)) {
      updates.interests = body.interests.slice(0, 30).map(v => String(v).slice(0, 40));
    }
    const bodyImage = safePhotoUrl(body.image || body.avatar || (Array.isArray(body.photos) && body.photos[0]) || '');
    if (bodyImage && !d.image && !d.avatar) {
      updates.image = bodyImage;
      updates.avatar = bodyImage;
    }
    if (safePhotoList(body.photos).length > 0 && (!d.photos || !d.photos.length)) {
      updates.photos = safePhotoList(body.photos);
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
      await db.collection('users').doc(uid).set(updates, { merge: true });
      d = Object.assign({}, d, updates);
    }

    // The app saves the town typed at sign-up or in Edit profile as `location`; older
    // profiles may have `city`. Either is published as the city distances are worked out from.
    const city = publicCity(d.city || d.location || body.city || body.location);
    // d.* comes from the user's own Firestore document, which the client writes directly,
    // so it is validated here too before anything is published.
    const finalImage = safePhotoUrl(d.image) || safePhotoUrl(d.avatar) || safePhotoList(d.photos)[0] || bodyImage || '';
    const finalPhotos = safePhotoList(d.photos).length > 0
      ? safePhotoList(d.photos)
      : (safePhotoList(body.photos).length > 0
        ? safePhotoList(body.photos)
        : (finalImage ? [finalImage] : []));

    const chosenName = String(d.displayName || d.name || body.displayName || body.name || 'User').slice(0,80);
    const publicName = d.role === 'admin' ? chosenName : memberName(chosenName, 'User');
    const [modCase, shownBefore] = await Promise.all([
      db.collection('moderation_cases').doc(uid).get().catch(() => null),
      d.isVerified === true ? db.collection('public_profiles').doc(uid).get().catch(() => null) : null
    ]);
    const photosBefore = shownBefore && shownBefore.exists ? profilePhotosOf(shownBefore.data()) : [];
    const hiddenByModeration = Boolean(modCase && modCase.exists && modCase.data().hidden === true);
    // Only photos that passed the nudity check are published; new ones are checked now.
    const candidatePhotos = [...new Set([finalImage, ...finalPhotos].filter(Boolean))];
    const checks = await getPhotoChecks(candidatePhotos);
    const unchecked = candidatePhotos.filter(u => !checks[u]);
    // After a check, which takes a moment: what the account holds by then, in its order, so a photo
    // moved or taken off meanwhile never comes back.
    const publishPhotos = async () => {
      const now = (await db.collection('users').doc(uid).get()).data() || {};
      const main = safePhotoUrl(now.image) || safePhotoUrl(now.avatar), listed = [...new Set([main, ...safePhotoList(now.photos)].filter(Boolean))];
      const ok = passedPhotos(listed, await getPhotoChecks(listed));
      const image = ok.includes(main) ? main : (ok[0] || '');
      await db.collection('public_profiles').doc(uid).set({ image, photos: ok.length ? ok : (image ? [image] : []) }, { merge: true });
    };
    const okNow = passedPhotos(candidatePhotos, checks);
    const imageNow = okNow.includes(finalImage) ? finalImage : (okNow[0] || '');
    await db.collection('public_profiles').doc(uid).set({
      id: uid, displayName: publicName, searchKeys: profileSearchKeys(publicName),
      age: Math.floor(age), gender: String(d.gender || body.gender || '').slice(0,40),
      bio: String(d.bio || body.bio || '').slice(0,1000),
      interests: Array.isArray(d.interests) ? d.interests.slice(0,30).map(v => String(v).slice(0,40)) : (Array.isArray(body.interests) ? body.interests.slice(0,30).map(v => String(v).slice(0,40)) : []),
      image: imageNow,
      photos: okNow.length ? okNow : (imageNow ? [imageNow] : []),
      ...(city ? {city} : {}),
      ...publicProfileAnswers(d),
      active: d.accountStatus !== 'suspended' && d.accountStatus !== 'merged' && d.suspended !== true && !d.deletedAt && !d.mergedInto && !hiddenByModeration,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, {merge:true});
    let checking = 0;
    if (unchecked.length) {
      // Usually done in a moment: wait up to 4 s so new photos show straight away; otherwise
      // the check finishes in the background and republishes.
      const done = checkPhotosInBackground(uid, unchecked, publishPhotos);
      const finished = await Promise.race([done.then(() => true), new Promise(r => setTimeout(() => r(false), 4000))]);
      if (!finished) checking = unchecked.length;
    }
    const latest = unchecked.length ? await getPhotoChecks(candidatePhotos) : checks;
    const blockedNow = candidatePhotos.filter(u => latest[u] && latest[u].explicit === true).length;
    res.json({success:true, profile: d, photos: { published: passedPhotos(candidatePhotos, latest).length, checking, blocked: blockedNow }});
    // The Verified badge goes with the photos: checked in the background if they changed.
    if (d.isVerified === true) badge.photosChanged(uid, photosBefore);
  } catch (err) {
    console.error('profile sync error:', err.message);
    res.status(500).json({success:false,error:'Could not sync profile.'});
  }
});

/*
 * Authenticated media upload proxy (bypasses browser CORS restrictions for storage)
 */
// admin.storage().bucket() THROWS (it does not return undefined) when no default
// bucket was configured, so it cannot be used inside an `a || b || c` chain: the
// throw skipped the hard-coded fallback and every upload fell back to inline data.
function resolveStorageBucketName() {
  if (FIREBASE_STORAGE_BUCKET) return FIREBASE_STORAGE_BUCKET;
  try {
    const defaultName = admin.storage().bucket().name;
    if (defaultName) return defaultName;
  } catch (_) { /* no default bucket configured */ }
  return `${process.env.FIREBASE_PROJECT_ID || 'hookmebysam'}.firebasestorage.app`;
}

function getStorageBucket() {
  return admin.storage().bucket(resolveStorageBucketName());
}

const MEDIA_UPLOAD_ROOTS = new Set(['stories', 'voicenotes', 'chat_media', 'chat_images', 'chat_videos', 'verification', 'announcements', 'profile_photos']);

// Cloudinary: media hosting without a Firebase Blaze plan (free tier, no card). Configure with
// the single CLOUDINARY_URL value from the Cloudinary dashboard: cloudinary://KEY:SECRET@CLOUD.
const CLOUDINARY = (() => {
  const raw = (process.env.CLOUDINARY_URL || '').trim();
  const m = raw.match(/^cloudinary:\/\/([^:]+):([^@]+)@([a-z0-9_-]+)/i);
  if (m) return { key: m[1], secret: m[2], cloud: m[3] };
  const cloud = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const key = (process.env.CLOUDINARY_API_KEY || '').trim();
  const secret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  return cloud && key && secret ? { key, secret, cloud } : null;
})();

// Every upload is tagged with its owner, so deleting an account can delete their media too.
function ownerTag(uid) { return 'owner_' + String(uid).replace(/[^a-zA-Z0-9_-]/g, ''); }
// Cloudinary Admin API: remove everything tagged with this owner, plus any listed public ids.
async function deleteCloudinaryMediaOf(uid, extraUrls = []) {
  if (!CLOUDINARY) return;
  const auth = 'Basic ' + Buffer.from(`${CLOUDINARY.key}:${CLOUDINARY.secret}`).toString('base64');
  const base = `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/resources`;
  const tag = encodeURIComponent(ownerTag(uid));
  for (const type of ['image', 'video']) {
    await fetch(`${base}/${type}/tags/${tag}`, { method: 'DELETE', headers: { Authorization: auth } }).catch(() => {});
  }
  // Older uploads (before tagging) that we can still name, e.g. verification selfies.
  const prefix = `https://res.cloudinary.com/${CLOUDINARY.cloud}/image/upload/`;
  const ids = extraUrls.map(String).filter(u => u.startsWith(prefix))
    .map(u => u.slice(prefix.length).replace(/^v\d+\//, '').replace(/\.[a-z0-9]+$/i, '')).filter(Boolean).slice(0, 100);
  if (ids.length) {
    const qs = ids.map(id => 'public_ids[]=' + encodeURIComponent(id)).join('&');
    await fetch(`${base}/image/upload?${qs}`, { method: 'DELETE', headers: { Authorization: auth } }).catch(() => {});
  }
}

// Takes the owner's tag off one file, so deleting the account doesn't delete it with the rest.
async function keepMediaAsEvidence(url) {
  if (!CLOUDINARY) return;
  const v = String(url || '');
  const m = v.startsWith(`https://res.cloudinary.com/${CLOUDINARY.cloud}/`) && v.match(/\/(image|video)\/upload\/(?:[^/]+\/)*?v\d+\/(.+?)(\.[a-z0-9]+)?$/i);
  if (!m) return;
  const auth = 'Basic ' + Buffer.from(`${CLOUDINARY.key}:${CLOUDINARY.secret}`).toString('base64');
  await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/resources/${m[1]}/upload/${m[2]}`, {
    method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'tags=evidence'
  });
}

async function uploadToCloudinary(buffer, contentType, folder) {
  const timestamp = Math.floor(Date.now() / 1000);
  const ownerUid = String(folder).split('/').filter(Boolean).pop() || '';
  const params = { folder, timestamp, ...(ownerUid ? { tags: ownerTag(ownerUid) } : {}) };
  const toSign = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
  const signature = crypto.createHash('sha1').update(toSign + CLOUDINARY.secret).digest('hex');
  // Cloudinary files audio under "video".
  const resourceType = contentType.startsWith('image/') ? 'image' : 'video';
  const body = new URLSearchParams({
    file: `data:${contentType};base64,${buffer.toString('base64')}`,
    api_key: CLOUDINARY.key, timestamp: String(timestamp), folder, signature, ...(params.tags ? { tags: params.tags } : {})
  });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/${resourceType}/upload`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(`Cloudinary upload failed: HTTP ${res.status} ${String(data?.error?.message || '').slice(0, 160)}`);
  }
  return data.secure_url;
}

// What a file really is, from its first bytes. Uploads must match the type they claim:
// a browser-supplied Content-Type is just a label, and SVG (which can carry script) is
// never accepted. Returns the set of top-level kinds the bytes are valid for.
function sniffMediaKinds(buf) {
  if (!buf || buf.length < 12) return new Set();
  const hex = buf.subarray(0, 16).toString('hex');
  const ascii = (a, b) => buf.subarray(a, b).toString('latin1');
  if (hex.startsWith('ffd8ff')) return new Set(['image']);                      // JPEG
  if (hex.startsWith('89504e470d0a1a0a')) return new Set(['image']);            // PNG
  if (ascii(0, 4) === 'GIF8') return new Set(['image']);                        // GIF
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return new Set(['image']);
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return new Set(['audio']);
  if (ascii(4, 8) === 'ftyp') {                                                 // ISO BMFF
    const brand = ascii(8, 12).toLowerCase();
    if (['heic', 'heix', 'heif', 'mif1', 'msf1', 'avif'].includes(brand)) return new Set(['image']);
    return new Set(['video', 'audio']);                                         // mp4, m4a, mov, 3gp
  }
  if (hex.startsWith('1a45dfa3')) return new Set(['video', 'audio']);           // WebM / Matroska
  if (ascii(0, 4) === 'OggS') return new Set(['audio', 'video']);
  if (ascii(0, 3) === 'ID3' || /^fff[23ab]/.test(hex) || /^fff[19]/.test(hex)) return new Set(['audio']); // MP3, AAC ADTS
  if (ascii(0, 4) === 'fLaC' || ascii(0, 5) === '#!AMR') return new Set(['audio']);
  return new Set();
}

function mediaMatchesClaim(buf, contentType) {
  const kind = String(contentType || '').split('/')[0];
  if (/svg|xml|html/i.test(String(contentType || ''))) return false;
  return sniffMediaKinds(buf).has(kind);
}

/*
 * Direct-to-Cloudinary upload ticket. The phone uploads the file straight to Cloudinary
 * (one hop, with progress, no base64), signed here so the secret never leaves the server.
 * Same path rules as /media/upload: known roots, chat media only inside the caller's live match.
 */
app.post('/media/sign', requireAuth, async (req, res) => {
  try {
    if (!CLOUDINARY) return res.status(404).json({ success: false, error: 'Direct uploads are not set up.' });
    const uid = req.user.uid;
    if (!(await persistentRateLimit('media-upload:' + uid, 60, 60 * 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many uploads. Please try again later.' });
    }
    const kind = req.body?.kind === 'image' ? 'image' : 'video';
    const safePath = String(req.body?.path || '').replace(/[^a-zA-Z0-9_\-\/]/g, '');
    const parts = safePath.split('/').filter(Boolean);
    if (!MEDIA_UPLOAD_ROOTS.has(parts[0])) return res.status(400).json({ success: false, error: 'Unsupported upload path.' });
    if (parts[0] === 'chat_media') {
      const matchId = parts[1] || '';
      const participants = matchId.split('_');
      if (participants.length !== 2 || !participants.includes(uid)) return res.status(403).json({ success: false, error: 'Unauthorized path.' });
      try {
        await assertActiveMatchAccess(uid, participants.find(p => p !== uid) || uid, matchId);
      } catch (accessErr) {
        if (accessErr.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ success: false, error: 'Unauthorized path.' });
        throw accessErr;
      }
    }
    const params = {
      allowed_formats: kind === 'image' ? 'jpg,jpeg,png,webp,heic' : 'mp4,mov,webm,m4v,3gp,mkv',
      folder: `hookme/${safePath}/${uid}`,
      tags: ownerTag(uid),
      timestamp: Math.floor(Date.now() / 1000)
    };
    const toSign = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
    const signature = crypto.createHash('sha1').update(toSign + CLOUDINARY.secret).digest('hex');
    return res.json({
      success: true,
      uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/${kind}/upload`,
      fields: { ...params, api_key: CLOUDINARY.key, signature }
    });
  } catch (err) {
    console.error('media/sign error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not prepare the upload.' });
  }
});

app.post('/media/upload', requireAuth, async (req, res) => {
  try {
    const { dataBase64, contentType, path, fileName } = req.body || {};
    if (!dataBase64) {
      return res.status(400).json({ success: false, error: 'dataBase64 is required.' });
    }
    const uid = req.user.uid;
    if (!(await persistentRateLimit('media-upload:' + uid, 60, 60 * 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many uploads. Please try again later.' });
    }
    const reject = (reason, message) => {
      res.locals.securityLogged = true;
      securityEvent('upload_rejected', { req, detail: { reason, contentType: String(contentType || '').slice(0, 60) } });
      return res.status(400).json({ success: false, error: message });
    };
    const safePath = String(path || 'chat_media').replace(/[^a-zA-Z0-9_\-\/]/g, '');
    const cleanContentType = String(contentType || 'audio/webm').split(';')[0].trim().toLowerCase();

    // This proxy is the fallback for direct Storage uploads, so it must not be
    // weaker than storage.rules / uploadFileToBackend(): known roots only,
    // media content types only, and chat media only inside a live, unblocked
    // match the caller belongs to.
    const pathParts = safePath.split('/').filter(Boolean);
    if (!MEDIA_UPLOAD_ROOTS.has(pathParts[0])) {
      return reject('path', 'Unsupported upload path.');
    }
    if (!/^(image|video|audio)\/[a-z0-9.+-]+$/.test(cleanContentType)) {
      return reject('type', 'Only image, video and audio uploads are allowed.');
    }
    if (pathParts[0] === 'chat_media') {
      const matchId = pathParts[1] || '';
      const participants = matchId.split('_');
      if (participants.length !== 2 || !participants.includes(uid)) {
        return res.status(403).json({ success: false, error: 'Unauthorized path.' });
      }
      const partnerId = participants.find(p => p !== uid) || uid;
      try {
        await assertActiveMatchAccess(uid, partnerId, matchId);
      } catch (accessErr) {
        if (accessErr.code === 'MATCH_ACCESS_DENIED') {
          return res.status(403).json({ success: false, error: 'Unauthorized path.' });
        }
        throw accessErr;
      }
    }

    // Strip data URL prefix if present
    const rawBase64 = dataBase64.includes(';base64,') ? dataBase64.split(';base64,')[1] : dataBase64;
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length > 15 * 1024 * 1024) {
      return reject('size', 'File size exceeds 15MB limit.');
    }
    if (!mediaMatchesClaim(buffer, cleanContentType)) {
      return reject('content', "That file isn't a supported photo, video or audio file.");
    }

    let downloadUrl = null;
    // Without a Firebase bucket, Cloudinary (when configured) hosts the file.
    if (CLOUDINARY && !FIREBASE_STORAGE_BUCKET) {
      try {
        downloadUrl = await uploadToCloudinary(buffer, cleanContentType, `hookme/${safePath}/${uid}`);
      } catch (cloudErr) {
        console.error(cloudErr.message);
        return res.status(502).json({ success: false, error: 'Could not upload the file right now. Please try again.' });
      }
      return res.json({ success: true, url: downloadUrl });
    }
    try {
      const bucket = getStorageBucket();
      const safeName = String(fileName || `file_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const destination = `${safePath}/${uid}/${Date.now()}_${safeName}`;
      const fileRef = bucket.file(destination);

      const downloadToken = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
      await fileRef.save(buffer, {
        metadata: {
          contentType: cleanContentType,
          metadata: {
            firebaseStorageDownloadTokens: downloadToken
          }
        },
        resumable: false
      });

      downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(destination)}?alt=media&token=${downloadToken}`;
    } catch (storageErr) {
      console.warn('Backend storage upload fallback notice:', storageErr.message);
    }

    // If storage bucket isn't configured, return the clean inline data URL (guaranteed fallback)
    if (!downloadUrl) {
      downloadUrl = dataBase64.startsWith('data:') ? dataBase64 : `data:${cleanContentType};base64,${rawBase64}`;
    }

    return res.json({ success: true, url: downloadUrl });
  } catch (err) {
    console.error('media/upload error:', err.message);
    return res.status(500).json({ success: false, error: 'Media upload failed.' });
  }
});

app.get('/profiles/search', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('search:' + uid, 60, 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many searches. Please slow down.' });
    }
    const words = searchWords(String(req.query.q || '').slice(0, 80)).slice(0, 5);
    if (!words.length || words.every(w => w.length < 2)) return res.json({ success: true, users: [] });
    // Query on the longest word (most selective); check every word against the name below.
    const key = words.reduce((a, b) => (b.length > a.length ? b : a)).slice(0, 20);
    const [outgoing, incoming, profiles] = await Promise.all([
      db.collection('blocks').where('blockedBy', '==', uid).get(),
      db.collection('blocks').where('blockedUserId', '==', uid).get(),
      db.collection('public_profiles').where('searchKeys', 'array-contains', key).limit(60).get()
    ]);
    const excluded = new Set([uid]);
    outgoing.forEach(s => { const d = s.data() || {}; if (d.blockedUserId) excluded.add(String(d.blockedUserId)); });
    incoming.forEach(s => { const d = s.data() || {}; if (d.blockedBy) excluded.add(String(d.blockedBy)); });
    // Incognito profiles show only to people they've liked.
    let likedViewer = new Set();
    if (profiles.docs.some(doc => incognitoOn(doc.data() || {}))) {
      const likedMe = await db.collection('swipes').where('toUserId', '==', uid).get();
      likedMe.forEach(s => { const d = s.data() || {}; if (d.fromUserId && d.action !== 'pass') likedViewer.add(String(d.fromUserId)); });
    }
    // Each result gets its distance too, the same way Discover cards do.
    const viewerGeo = cleanCoords(req.query.lat, req.query.lng)
      || (await storedGeoFor([uid])).get(uid)
      || await db.collection('users').doc(uid).get().then(me => { const md = (me.exists && me.data()) || {}; return cityCoords(md.city || md.location); }).catch(() => null);
    const geo = viewerGeo && profiles.size ? await storedGeoFor(profiles.docs.map(doc => doc.id)) : new Map();
    const users = [];
    profiles.forEach(doc => {
      if (users.length >= 20 || excluded.has(doc.id) || doc.id.startsWith('live_')) return;
      const d = doc.data() || {};
      if (d.active !== true) return;
      if (incognitoOn(d) && !likedViewer.has(doc.id)) return;
      const nameWords = searchWords(d.displayName || d.name);
      if (!words.every(w => nameWords.some(nw => nw.startsWith(w)))) return;
      const age = Number(d.age);
      users.push({
        id: doc.id,
        name: d.displayName || d.name || 'User',
        age: Number.isFinite(age) && age >= 18 ? Math.floor(age) : null,
        bio: String(d.bio || '').slice(0, 200),
        gender: d.gender || '',
        image: String(d.image || d.avatar || (Array.isArray(d.photos) && d.photos[0]) || ''),
        tags: Array.isArray(d.interests) ? d.interests : [],
        city: d.city || '',
        ...(viewerGeo ? distanceFields(viewerGeo, geo.get(doc.id) || cityCoords(d.city)) : {}),
        isRealUser: true
      });
    });
    res.json({ success: true, users });
  } catch (err) {
    console.error('profile search error:', err.message);
    res.status(500).json({ success: false, error: 'Search failed.' });
  }
});

/*
 * Voice introductions (max 20 s). Stored in Cloud Storage when it is provisioned, otherwise
 * in a server-only voice_intros/{uid} document (clients have no Firestore access to it).
 * public_profiles only carries { durationSeconds, duration, url? } so Discovery stays light,
 * and the audio is fetched when someone actually presses play.
 */
const VOICE_INTRO_MAX_BYTES = 600 * 1024;
const VOICE_INTRO_MAX_SECONDS = 20;

function voiceIntroDuration(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

app.put('/profiles/voice-intro', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  try {
    if (!(await persistentRateLimit('voice-intro:' + uid, 10, 60 * 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many uploads. Please try again later.' });
    }
    const { dataBase64, contentType } = req.body || {};
    const seconds = Math.round(Number((req.body || {}).durationSeconds));
    const type = String(contentType || '').split(';')[0].trim().toLowerCase();
    if (!/^audio\/[a-z0-9.+-]+$/.test(type)) return res.status(400).json({ success: false, error: 'A voice intro must be audio.' });
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > VOICE_INTRO_MAX_SECONDS) {
      return res.status(400).json({ success: false, error: `A voice intro must be 1 to ${VOICE_INTRO_MAX_SECONDS} seconds.` });
    }
    const raw = String(dataBase64 || '').includes(';base64,') ? String(dataBase64).split(';base64,')[1] : String(dataBase64 || '');
    const buffer = Buffer.from(raw, 'base64');
    if (!buffer.length) return res.status(400).json({ success: false, error: 'The recording is empty.' });
    if (buffer.length > VOICE_INTRO_MAX_BYTES) return res.status(400).json({ success: false, error: 'The recording is too large.' });
    if (!mediaMatchesClaim(buffer, type)) {
      res.locals.securityLogged = true;
      securityEvent('upload_rejected', { req, detail: { reason: 'content', contentType: type } });
      return res.status(400).json({ success: false, error: "That recording isn't a supported audio file." });
    }

    let url = null;
    try {
      const bucket = getStorageBucket();
      const destination = `voice_intros/${uid}/${Date.now()}.${(type.split('/')[1] || 'webm').replace(/[^a-z0-9]/g, '')}`;
      const token = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
      await bucket.file(destination).save(buffer, { metadata: { contentType: type, metadata: { firebaseStorageDownloadTokens: token } }, resumable: false });
      url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(destination)}?alt=media&token=${token}`;
    } catch (storageErr) {
      console.warn('Voice intro: Storage unavailable, keeping audio in Firestore:', storageErr.message);
    }

    const now = admin.firestore.FieldValue.serverTimestamp();
    const meta = { durationSeconds: seconds, duration: voiceIntroDuration(seconds), ...(url ? { url } : {}), updatedAt: now };
    if (url) {
      await db.collection('voice_intros').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; });
    } else {
      await db.collection('voice_intros').doc(uid).set({ ownerId: uid, contentType: type, dataBase64: buffer.toString('base64'), durationSeconds: seconds, updatedAt: now });
    }
    await db.collection('public_profiles').doc(uid).set({ voiceIntro: meta }, { merge: true });
    await db.collection('users').doc(uid).set({ voiceIntro: meta }, { merge: true });
    const { updatedAt, ...publicMeta } = meta;
    return res.json({ success: true, voiceIntro: publicMeta });
  } catch (err) {
    console.error('voice intro upload error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save your voice intro.' });
  }
});

app.delete('/profiles/voice-intro', requireAuth, async (req, res) => {
  if (!rateLimit('voice-intro-del:' + req.user.uid, 20, 60 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const uid = req.user.uid;
  try {
    const remove = admin.firestore.FieldValue.delete ? admin.firestore.FieldValue.delete() : null;
    await Promise.all([
      db.collection('voice_intros').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('public_profiles').doc(uid).set({ voiceIntro: remove }, { merge: true }),
      db.collection('users').doc(uid).set({ voiceIntro: remove }, { merge: true }),
      deleteStoragePrefixes([`voice_intros/${uid}/`]).catch(() => {})
    ]);
    return res.json({ success: true });
  } catch (err) {
    console.error('voice intro delete error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not remove your voice intro.' });
  }
});

// Audio for one person's intro. Anyone signed in may listen, except across a block, and only
// to an active profile (or their own).
app.get('/profiles/:uid/voice-intro', requireAuth, async (req, res) => {
  const viewer = req.user.uid;
  const owner = String(req.params.uid || '');
  try {
    if (!(await persistentRateLimit('voice-intro-play:' + viewer, 120, 60 * 1000))) {
      return res.status(429).json({ success: false, error: 'Too many requests.' });
    }
    if (owner !== viewer) {
      const [a, b, pub] = await Promise.all([
        db.collection('blocks').doc(viewer + '_' + owner).get(),
        db.collection('blocks').doc(owner + '_' + viewer).get(),
        db.collection('public_profiles').doc(owner).get()
      ]);
      if (a.exists || b.exists || !pub.exists || (pub.data() || {}).active !== true) {
        return res.status(404).json({ success: false, error: 'Voice intro not found.' });
      }
    }
    const pub = await db.collection('public_profiles').doc(owner).get();
    const meta = (pub.exists && (pub.data() || {}).voiceIntro) || null;
    if (meta && meta.url) return res.json({ success: true, url: meta.url, duration: meta.duration });
    const doc = await db.collection('voice_intros').doc(owner).get();
    if (!doc.exists) return res.status(404).json({ success: false, error: 'Voice intro not found.' });
    const d = doc.data() || {};
    return res.json({ success: true, contentType: d.contentType, dataBase64: d.dataBase64, duration: meta ? meta.duration : voiceIntroDuration(Number(d.durationSeconds) || 0) });
  } catch (err) {
    console.error('voice intro fetch error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load the voice intro.' });
  }
});

// ── Distance on Discover cards ─────────────────────────────────────────────────────────────
// Each person's rough spot is kept in user_geo/{uid}, a server-only collection, rounded to two
// decimals (about 1 km). Other people only ever get a whole-km distance, never coordinates.
// Without a phone location, the city on the profile stands in, and the distance is marked as
// approximate ("about 120 km away", or just the city when it's the same town).
const CITY_COORDS = {
  // Lagos
  'victoria island': [6.4281, 3.4219], 'ikoyi': [6.4549, 3.4358], 'lekki': [6.4474, 3.4849],
  'ajah': [6.4698, 3.5852], 'ikeja': [6.5954, 3.3364], 'yaba': [6.5095, 3.3711],
  'surulere': [6.4969, 3.3515], 'gbagada': [6.554, 3.385], 'ikorodu': [6.6194, 3.5105],
  'festac': [6.467, 3.283], 'apapa': [6.4489, 3.359], 'oshodi': [6.555, 3.3436],
  'maryland': [6.57, 3.367], 'agege': [6.618, 3.3209], 'badagry': [6.4153, 2.8813],
  'epe': [6.5841, 3.9834], 'lagos': [6.5244, 3.3792],
  // South West
  'abeokuta': [7.1475, 3.3619], 'ijebu ode': [6.8194, 3.9173], 'ijebu': [6.8194, 3.9173],
  'sagamu': [6.8322, 3.6319], 'shagamu': [6.8322, 3.6319], 'sango ota': [6.6918, 3.23],
  'ota': [6.6918, 3.23], 'mowe': [6.8, 3.43],
  'ibadan': [7.3775, 3.947], 'ogbomoso': [8.1333, 4.25], 'ogbomosho': [8.1333, 4.25],
  'oyo': [7.85, 3.9333], 'iseyin': [7.9667, 3.6], 'saki': [8.6667, 3.3833],
  'osogbo': [7.7827, 4.5418], 'oshogbo': [7.7827, 4.5418], 'ile ife': [7.4824, 4.5603],
  'ife': [7.4824, 4.5603], 'ilesa': [7.6167, 4.7333], 'ilesha': [7.6167, 4.7333], 'ede': [7.7333, 4.4333],
  'akure': [7.2571, 5.2058], 'ondo': [7.1, 4.8333], 'owo': [7.1962, 5.5868],
  'ado ekiti': [7.6211, 5.2214], 'ekiti': [7.6211, 5.2214],
  'ilorin': [8.4966, 4.5421], 'offa': [8.15, 4.7167],
  // South South and South East
  'benin city': [6.335, 5.6037], 'benin': [6.335, 5.6037], 'auchi': [7.0667, 6.2667], 'ekpoma': [6.743, 6.1399],
  'warri': [5.5167, 5.75], 'asaba': [6.1985, 6.735], 'sapele': [5.8941, 5.6767], 'ughelli': [5.4899, 5.993],
  'onitsha': [6.1667, 6.7833], 'awka': [6.2104, 7.0719], 'nnewi': [6.0177, 6.917],
  'enugu': [6.4584, 7.5464], 'nsukka': [6.8567, 7.3958], 'owerri': [5.4836, 7.0333],
  'aba': [5.1066, 7.3667], 'umuahia': [5.532, 7.486], 'abakaliki': [6.3249, 8.1137],
  'port harcourt': [4.8156, 7.0498], 'uyo': [5.0377, 7.9128], 'eket': [4.65, 7.9333],
  'calabar': [4.9757, 8.3417], 'yenagoa': [4.9267, 6.2676],
  // North
  'abuja': [9.0765, 7.3986], 'kaduna': [10.5105, 7.4165], 'zaria': [11.0855, 7.7199],
  'kano': [12.0022, 8.592], 'jos': [9.8965, 8.8583], 'minna': [9.6139, 6.5569],
  'lokoja': [7.8023, 6.7333], 'makurdi': [7.7322, 8.5391], 'lafia': [8.4939, 8.515],
  'bauchi': [10.3158, 9.8442], 'gombe': [10.2897, 11.1673], 'maiduguri': [11.8333, 13.15],
  'yola': [9.2035, 12.4954], 'jalingo': [8.8833, 11.3667], 'damaturu': [11.747, 11.9608],
  'sokoto': [13.0059, 5.2476], 'birnin kebbi': [12.4539, 4.1975], 'gusau': [12.1704, 6.6641],
  'katsina': [12.9908, 7.6018], 'dutse': [11.7562, 9.3388]
};
const CITY_KEYS = Object.keys(CITY_COORDS).sort((a, b) => b.length - a.length);

/* "Bodija, Ibadan" → Ibadan's centre. Parts are tried in order and whole words only, so
   "Ibadan, Oyo" is Ibadan and "Kota" never matches "ota". */
function cityCoords(city) {
  for (const part of String(city || '').toLowerCase().split(',')) {
    const words = ' ' + part.replace(/[^a-z]+/g, ' ').trim() + ' ';
    if (words.trim() === '') continue;
    const key = CITY_KEYS.find(k => words.includes(' ' + k + ' '));
    if (key) return { lat: CITY_COORDS[key][0], lng: CITY_COORDS[key][1], approx: true };
  }
  return null;
}

const roundCoord = (n) => Math.round(n * 100) / 100;
function cleanCoords(lat, lng) {
  const a = Number(lat), b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  if (a === 0 && b === 0) return null;
  return { lat: roundCoord(a), lng: roundCoord(b), approx: false };
}

function distanceKmBetween(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Phone locations, kept a few minutes so a Discover page doesn't re-read 200 docs each time.
const geoCache = new Map();
const GEO_CACHE_MS = 10 * 60 * 1000;
async function storedGeoFor(uids) {
  const now = Date.now(), out = new Map(), missing = [];
  for (const id of uids) {
    const hit = geoCache.get(id);
    if (hit && now - hit.at < GEO_CACHE_MS) { if (hit.geo) out.set(id, hit.geo); }
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map(id => db.collection('user_geo').doc(id))).catch(() => []);
    snaps.forEach((s, j) => {
      const d = s && s.exists ? (s.data() || {}) : null;
      const geo = d ? cleanCoords(d.lat, d.lng) : null;
      geoCache.set(chunk[j], { geo, at: now });
      if (geo) out.set(chunk[j], geo);
    });
  }
  if (geoCache.size > 20000) geoCache.clear();
  return out;
}

/* { distanceKm } as a whole number (0 = under 1 km), plus distanceApprox when a city name
   stood in for either person's phone location. Nothing when either spot is unknown. */
function distanceFields(viewer, other) {
  if (!viewer || !other) return {};
  const km = Math.round(distanceKmBetween(viewer, other));
  return { distanceKm: km, ...(viewer.approx || other.approx ? { distanceApprox: true } : {}) };
}

// "📍 Ibadan, Oyo" as typed on a profile → "Ibadan, Oyo" for public_profiles.city.
function publicCity(value) {
  return String(value || '').replace(/^[\s\u{1F4CD}]+/u, '').trim().slice(0, 80);
}

/* Profiles published before the city was copied across have no city, so nobody could see how
   far away they are. Once after each start, fill it in from the town on their own profile.
   Only profiles still missing a city are touched, so later starts write nothing. */
async function backfillPublicCities() {
  let cursor = null, filled = 0;
  for (let page = 0; page < 50; page++) {
    let q = db.collection('public_profiles').orderBy(admin.firestore.FieldPath.documentId()).limit(200);
    if (cursor) q = q.startAfter(cursor);
    const snap = await q.get();
    const missing = snap.docs.filter(doc => !String((doc.data() || {}).city || '').trim() && !doc.id.startsWith('live_'));
    if (missing.length) {
      const own = await db.getAll(...missing.map(doc => db.collection('users').doc(doc.id)));
      const batch = db.batch();
      let n = 0;
      own.forEach((u, i) => {
        const d = u.exists ? (u.data() || {}) : {};
        const city = publicCity(d.city || d.location);
        if (city) { batch.set(missing[i].ref, { city }, { merge: true }); n++; }
      });
      if (n) { await batch.commit(); filled += n; }
    }
    if (snap.size < 200) break;
    cursor = snap.docs[snap.docs.length - 1];
  }
  console.log(`city backfill: ${filled} profiles got their city`);
}

// The phone sends its own location (already rounded) when the person allows it, and clears
// it when they turn location off. Only the server reads user_geo.
app.post('/me/location', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const geo = cleanCoords((req.body || {}).lat, (req.body || {}).lng);
    if (!geo) return res.status(400).json({ success: false, error: 'A valid location is required.' });
    if (!(await persistentRateLimit('location:' + uid, 30, 60 * 60 * 1000))) return res.status(429).json({ success: false, error: 'Too many location updates.' });
    await db.collection('user_geo').doc(uid).set({ lat: geo.lat, lng: geo.lng, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    geoCache.set(uid, { geo, at: Date.now() });
    return res.json({ success: true });
  } catch (err) {
    console.error('location save error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save your location.' });
  }
});

app.delete('/me/location', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    await db.collection('user_geo').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; });
    geoCache.set(uid, { geo: null, at: Date.now() });
    return res.json({ success: true });
  } catch (err) {
    console.error('location delete error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not clear your location.' });
  }
});

// Discovery applies the viewer's preferences here and pages through every active profile.
// It used to take the first 200 active profiles only and leave filtering to the phone, so
// once someone had swiped through those 200, Discovery stayed empty however many people joined.
const DISCOVERY_PAGE = 200;
const DISCOVERY_MAX_PAGES = 5;
const GENDERS_FOR = { men: ['male', 'man'], women: ['female', 'woman'] };

// How long someone passed on stays out of Discover.
const PASS_COMES_BACK_MS = 7 * 24 * 60 * 60 * 1000;
// A swipe's time in ms (Firestore Timestamp, Date or number); 0 when it has none.
function swipeMillis(t) {
  if (!t) return 0;
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (t instanceof Date) return t.getTime();
  if (typeof t === 'number') return t;
  if (typeof t._seconds === 'number') return t._seconds * 1000;
  return 0;
}

/*
 * Discover photos as links, not inside the list. Profile photos are saved as data: URLs on the
 * profile, and /discovery used to send every one of them inside its answer: about 100 KB per
 * person, so 9 people came to about 0.9 MB, downloaded again on every refresh, before a single
 * card could show. Now the list carries a short link per photo, and the photo itself comes from
 * GET /profile-photo/{uid}/{hash}.jpg: the phone fetches the photos side by side, shows the
 * first card as soon as its own photo is in, and keeps each photo in its cache for good (the
 * link changes when the photo does). The hash comes from the photo itself, so only someone who
 * was given the link (a signed-in member, through Discover) can ask for it.
 */
const PHOTO_LINK_TYPES = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const photoLinkHash = (dataUrl) => crypto.createHash('sha256').update(String(dataUrl)).digest('hex').slice(0, 24);
function serverOrigin(req) {
  const host = String(req.get('host') || '');
  return host ? `${req.protocol}://${host}` : '';
}
// A data: URL photo becomes its link; a web link (Cloudinary, Google, …) stays as it is.
function photoLink(origin, uid, value) {
  const v = String(value || '');
  const m = /^data:image\/(jpeg|png|webp);base64,/.exec(v);
  if (!m) return v.startsWith('data:') ? '' : v;
  return `${origin}/profile-photo/${encodeURIComponent(uid)}/${photoLinkHash(v)}.${PHOTO_LINK_TYPES[m[1]]}`;
}

// Decoded photos, by person, kept a while so a photo asked for again costs no database read.
const profilePhotoCache = new Map();
const PROFILE_PHOTO_CACHE_MS = 10 * 60 * 1000;
const PROFILE_PHOTO_CACHE_BYTES = 40 * 1024 * 1024;
let profilePhotoCacheBytes = 0;
function forgetProfilePhotos(uid) {
  const hit = profilePhotoCache.get(uid);
  if (hit) { profilePhotoCacheBytes -= hit.bytes; profilePhotoCache.delete(uid); }
}
// A card asks for several photos of the same person at once: one read serves them all.
const profilePhotoLoads = new Map();
function profilePhotosFor(uid) {
  const hit = profilePhotoCache.get(uid);
  if (hit && Date.now() - hit.at < PROFILE_PHOTO_CACHE_MS) return Promise.resolve(hit.photos);
  if (!profilePhotoLoads.has(uid)) {
    profilePhotoLoads.set(uid, loadProfilePhotos(uid).finally(() => profilePhotoLoads.delete(uid)));
  }
  return profilePhotoLoads.get(uid);
}
async function loadProfilePhotos(uid) {
  forgetProfilePhotos(uid);
  const snap = await db.collection('public_profiles').doc(uid).get();
  const d = snap.exists ? (snap.data() || {}) : {};
  const photos = new Map();
  let bytes = 0;
  if (snap.exists && !d.mergedInto) {
    const all = [d.image, d.avatar].concat(Array.isArray(d.photos) ? d.photos : []);
    for (const v of all) {
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(String(v || ''));
      if (!m) continue;
      const hash = photoLinkHash(v);
      if (photos.has(hash)) continue;
      const buf = Buffer.from(m[2], 'base64');
      photos.set(hash, { buf, type: 'image/' + m[1] });
      bytes += buf.length;
    }
  }
  profilePhotoCache.set(uid, { at: Date.now(), photos, bytes });
  profilePhotoCacheBytes += bytes;
  // Oldest first out once the cache is full.
  for (const key of profilePhotoCache.keys()) {
    if (profilePhotoCacheBytes <= PROFILE_PHOTO_CACHE_BYTES || key === uid) break;
    forgetProfilePhotos(key);
  }
  return photos;
}

app.get('/profile-photo/:uid/:file', async (req, res) => {
  const uid = String(req.params.uid || '');
  const m = /^([a-f0-9]{24})\.(jpg|png|webp)$/.exec(String(req.params.file || ''));
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !m) return res.status(404).end();
  // Only a photo that isn't cached costs a database read, so only those count towards the limit
  // (many phones in Nigeria share one address through their network, so it is generous).
  const fresh = profilePhotoCache.get(uid);
  if (!(fresh && Date.now() - fresh.at < PROFILE_PHOTO_CACHE_MS) && !rateLimit('profile-photo:' + req.ip, 1200, 60 * 1000)) return res.status(429).end();
  try {
    let photo = (await profilePhotosFor(uid)).get(m[1]);
    // A photo added since this person's photos were cached: read their profile again (at most
    // every 20 seconds, so made-up links can't make it read over and over).
    const cached = profilePhotoCache.get(uid);
    if (!photo && cached && Date.now() - cached.at > 20 * 1000) {
      forgetProfilePhotos(uid);
      photo = (await profilePhotosFor(uid)).get(m[1]);
    }
    if (!photo) return res.status(404).end();
    // The link names this exact photo, so it never changes: the phone keeps it.
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', '"' + m[1] + '"');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.headers['if-none-match'] === '"' + m[1] + '"') return res.status(304).end();
    res.setHeader('Content-Type', photo.type);
    res.setHeader('Content-Length', String(photo.buf.length));
    return res.end(photo.buf);
  } catch (err) {
    console.error('profile photo error:', err.message);
    return res.status(500).end();
  }
});

// The ages a member asked to meet, or null when they never chose any. 80 is the end of the slider: no limit.
function agesWanted(d = {}) {
  const a = d.ageWants, min = Number(a && a.min), max = Number(a && a.max);
  return min >= 18 && max >= min ? { min, max: max >= 80 ? 200 : max } : null;
}
// Who each member wants to meet (their own private setting), kept ten minutes so refreshing
// Discover doesn't read it again. Changing it, or saving a profile, counts straight away.
const wantsCache = new Map();
const WANTS_CACHE_MS = 10 * 60 * 1000;
async function wantsFor(ids, agesOut = null) {
  const now = Date.now(), out = new Map(), missing = [];
  for (const id of ids) {
    const hit = wantsCache.get(id);
    if (hit && now - hit.at < WANTS_CACHE_MS) { out.set(id, hit.wants); if (agesOut && hit.ages) agesOut.set(id, hit.ages); } else missing.push(id);
  }
  if (missing.length) {
    if (wantsCache.size > 5000) wantsCache.clear();
    const snaps = await db.getAll(...missing.map(id => db.collection('users').doc(id)), { fieldMask: ['interestedIn', 'ageWants'] });
    for (const s of snaps) {
      const d = (s.exists && s.data()) || {}, wants = String(d.interestedIn || '').toLowerCase(), ages = agesWanted(d);
      wantsCache.set(s.id, { wants, ages, at: now });
      out.set(s.id, wants);
      if (agesOut && ages) agesOut.set(s.id, ages);
    }
  }
  return out;
}

// When each member was last here, for the order of Discover only (ranking.js). Nothing for someone
// who hides their last seen. Kept a few minutes, like the locations above.
const activeCache = new Map();
const ACTIVE_CACHE_MS = 10 * 60 * 1000;
async function lastHereFor(ids) {
  const now = Date.now(), out = new Map(), missing = [];
  for (const id of ids) {
    const hit = activeCache.get(id);
    if (hit && now - hit.at < ACTIVE_CACHE_MS) out.set(id, hit.ms); else missing.push(id);
  }
  if (activeCache.size > 20000) activeCache.clear();
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map(id => db.collection('presence').doc(id)));
    snaps.forEach((s, j) => {
      const p = (s && s.exists && s.data()) || {};
      const ms = p.hidden ? 0 : Math.max(presenceMillis(p.lastSeen), presenceMillis(p.updatedAt));
      activeCache.set(chunk[j], { ms, at: now });
      out.set(chunk[j], ms);
    });
  }
  return out;
}
// What a member tends to like, from the last people they liked. Worked out a few times a day.
const tasteCache = new Map();
const TASTE_CACHE_MS = 6 * 60 * 60 * 1000;
async function tasteOf(uid, likedIds) {
  if (likedIds.length < ranking.TASTE_MIN) return null;
  const hit = tasteCache.get(uid);
  if (hit && Date.now() - hit.at < TASTE_CACHE_MS) return hit.taste;
  const snaps = await db.getAll(...likedIds.slice(0, 30).map(id => db.collection('public_profiles').doc(id)), { fieldMask: ['interests', 'age'] });
  const taste = ranking.tasteFrom(snaps.filter(s => s.exists).map(s => s.data()));
  if (tasteCache.size > 5000) tasteCache.clear();
  tasteCache.set(uid, { taste, at: Date.now() });
  return taste;
}
// More members than one page: each request starts reading at a different place.
let manyProfiles = false;

app.get('/discovery', requireAuth, async (req, res) => {
  try {
    const startedAt = Date.now();
    const uid = req.user.uid;
    // The rate limit and the email check don't depend on each other: one wait, not two.
    const [allowed, needsCode] = await Promise.all([
      persistentRateLimit('discovery:' + uid, 30, 60 * 1000),
      needsEmailCode(req.userRecord)
    ]);
    if (!allowed) {
      console.log('discovery: rate limited');
      return res.status(429).json({success:false,error:'Too many discovery requests. Please slow down.'});
    }
    if (needsCode) return emailUnverified(res);
    const limit = Math.min(Math.max(Number(req.query.limit) || 40, 1), 60);
    const minAge = Math.min(Math.max(Math.floor(Number(req.query.minAge)) || 18, 18), 100);
    const maxAge = Math.max(Math.min(Math.floor(Number(req.query.maxAge)) || 100, 100), minAge);
    let interestedIn = String(req.query.interestedIn || '').trim().toLowerCase();
    // The viewer's spot: the phone's own (sent with the request), else the one it saved, else
    // the city on their profile. Their own doc is only read when it's needed. This runs at the
    // same time as the reads below instead of before them.
    const viewerReady = (async () => {
      let geo = cleanCoords(req.query.lat, req.query.lng);
      if (!geo) geo = (await storedGeoFor([uid])).get(uid) || null;
      let wants = interestedIn;
      if (!['men', 'women', 'everyone'].includes(wants) || !geo) {
        const me = await db.collection('users').doc(uid).get();
        const md = (me.exists && me.data()) || {};
        if (!['men', 'women', 'everyone'].includes(wants)) wants = String(md.interestedIn || 'everyone').toLowerCase();
        if (!geo) geo = cityCoords(md.city || md.location);
      }
      return { geo, wants };
    })();
    // The viewer's own public profile: their gender, and what they have in common with people.
    const viewerProfileReady = db.collection('public_profiles').doc(uid).get().then(s => (s.exists && s.data()) || {}).catch(() => ({}));
    if (['men', 'women', 'everyone'].includes(interestedIn)) {
      const known = wantsCache.get(uid);
      if (known) wantsCache.set(uid, { ...known, wants: interestedIn });
    }
    // Settings > Distance. People whose distance isn't known are still shown.
    const maxDistance = Number(req.query.maxDistance) >= 1 ? Math.min(Math.floor(Number(req.query.maxDistance)), 20000) : null;
    const verifiedOnly = req.query.verifiedOnly === '1';
    // Filters > Looking for. People who haven't said are still shown, as on the phone.
    const wantIntent = ranking.intentKey(req.query.intent);
    const startId = manyProfiles ? ranking.startingId(uid) : null;
    const profilesPage = (cursor) => {
      let q = db.collection('public_profiles').where('active','==',true)
        .orderBy(admin.firestore.FieldPath.documentId()).limit(DISCOVERY_PAGE);
      if (cursor) q = q.startAfter(cursor);
      return q.get();
    };

    // Everything Discover needs that doesn't depend on anything else, read at once: the
    // viewer's spot, blocks, swipes, likes, boosts and the first page of profiles.
    const [viewer, outgoing, incoming, swipes, likedMe, boosted, firstPage] = await Promise.all([
      viewerReady,
      db.collection('blocks').where('blockedBy','==',uid).get(),
      db.collection('blocks').where('blockedUserId','==',uid).get(),
      db.collection('swipes').where('fromUserId','==',uid).get(),
      db.collection('swipes').where('toUserId','==',uid).get(),
      db.collection('public_profiles').where('boostedUntil','>',admin.firestore.Timestamp.now()).limit(30).get().catch(() => ({ docs: [] })),
      profilesPage(startId)
    ]);
    const viewerGeo = viewer.geo;
    interestedIn = viewer.wants;
    const me = await viewerProfileReady, myGender = String(me.gender || '').toLowerCase();
    const viewerGender = GENDERS_FOR.men.includes(myGender) || GENDERS_FOR.women.includes(myGender) ? myGender : '';
    const wantGenders = GENDERS_FOR[interestedIn] || null;
    const origin = serverOrigin(req);
    // Super Likes and Platinum likes (with their note) come first, then profiles boosted right now.
    const priorityNotes = new Map();
    const superLikers = new Set();
    const likedViewer = new Set(), passedViewer = new Set();
    const passBackAfter = Date.now() - PASS_COMES_BACK_MS;
    const priorityLikes = [];
    likedMe.forEach(s => {
      const d = s.data() || {}, from = String(d.fromUserId || ''), at = swipeMillis(d.timestamp || d.createdAt);
      if (!from) return;
      if (d.action === 'pass') { if (at > passBackAfter) passedViewer.add(from); return; }
      likedViewer.add(from);
      if (d.action === 'superlike') superLikers.add(from);
      if (d.priority || d.action === 'superlike') { priorityNotes.set(from, String(d.note || '')); priorityLikes.push({ from, at }); }
    });
    const excluded = new Set([uid]);
    const blockedIds = new Set(), swipedIds = new Set();
    outgoing.forEach(s => { const d=s.data()||{}; if(d.blockedUserId) { excluded.add(String(d.blockedUserId)); blockedIds.add(String(d.blockedUserId)); } });
    incoming.forEach(s => { const d=s.data()||{}; if(d.blockedBy) { excluded.add(String(d.blockedBy)); blockedIds.add(String(d.blockedBy)); } });
    // People they liked stay out of Discover. People they passed come back after a week, as in
    // most dating apps, so a small community doesn't run dry. A pass from unmatching or blocking
    // never comes back (those are blocks too).
    const seenBefore = new Set(), likes = [];
    swipes.forEach(s => {
      const d = s.data() || {};
      if (!d.toUserId) return;
      const when = swipeMillis(d.timestamp || d.createdAt);
      // A swipe with no readable time stays hidden.
      const comesBack = d.action === 'pass' && !d.unmatched && !d.blocked && when > 0 && when < passBackAfter;
      if (comesBack) { seenBefore.add(String(d.toUserId)); return; }
      if (d.action !== 'pass') likes.push({ to: String(d.toUserId), when });
      excluded.add(String(d.toUserId)); swipedIds.add(String(d.toUserId));
    });
    // The newest first, and only people still waiting for an answer, so old ones never push a new
    // Super Like or a Boost out of the thirty looked up below.
    priorityLikes.sort((a, b) => b.at - a.at);
    const priorityIds = [...new Set([...priorityLikes.map(l => l.from), ...boosted.docs.map(d => d.id)])].filter(id => !excluded.has(id));
    // Why each active profile wasn't shown, one reason per person, so an empty Discover can
    // say why ("you've seen everyone") and the server log shows counts (never who).
    const skipped = new Map();
    const skip = (id, reason) => { if (!skipped.has(id)) skipped.set(id, reason); return false; };

    const users = [];
    // Everyone who fits, to be put in order (ranking.js) before the first ones go out.
    const near = [], taken = new Set();
    let aside = 0; // how many of them asked for other ages: they don't count as plenty to choose from
    // People who fit everything but the distance limit. When everyone nearby has been seen,
    // the nearest of these come after them (marked beyondLimit), so Discover isn't left
    // empty while members are still few and far apart.
    const further = [];
    // Profiles that pass the other filters, then their distance from the viewer is added (and
    // the distance limit applied) in one read of their saved locations per page. `first`: Super
    // Likes, Platinum likes and Boosts, which keep the order they came in.
    const gather = async (docs, first = false) => {
      const fits = docs.filter(d => !taken.has(d.id) && fitsViewer(d));
      if (!fits.length) return;
      const ages = new Map(), myAge = Number(me.age);
      const [geo, wants] = await Promise.all([
        viewerGeo ? storedGeoFor(fits.map(d => d.id)) : new Map(),
        viewerGender || myAge ? wantsFor(fits.map(d => d.id), ages).catch(() => new Map()) : new Map()
      ]);
      for (const doc of fits) {
        // It has to suit both: someone who only wants to meet women isn't shown to men (unless
        // they liked this person themselves).
        const theirs = viewerGender ? GENDERS_FOR[wants.get(doc.id)] : null;
        if (theirs && !theirs.includes(viewerGender) && !likedViewer.has(doc.id)) { skip(doc.id, 'theirChoice'); continue; }
        const d = doc.data() || {};
        const dist = viewerGeo ? distanceFields(viewerGeo, geo.get(doc.id) || cityCoords(d.city)) : {};
        taken.add(doc.id);
        const tooFar = maxDistance && dist.distanceKm !== undefined && dist.distanceKm > maxDistance;
        // "You'll be shown first in their Discover" holds however far away they are.
        if (first && (!tooFar || priorityNotes.has(doc.id))) pushProfile(doc, tooFar ? { ...dist, beyondLimit: true } : dist);
        else if (tooFar) further.push({ doc, dist });
        else {
          // Someone who asked for other ages comes last, not never: most wouldn't see them back.
          const asked = ages.get(doc.id);
          const outsideAges = Boolean(asked && myAge && (myAge < asked.min || myAge > asked.max));
          if (outsideAges) aside++;
          near.push({ doc, dist, outsideAges });
        }
      }
    };
    const fitsViewer = (doc) => {
        if (doc.id === uid || doc.id.startsWith('live_')) return false;
        if (swipedIds.has(doc.id)) return skip(doc.id, 'swiped');
        if (blockedIds.has(doc.id)) return skip(doc.id, 'blocked');
        if (excluded.has(doc.id)) return false;
        const d = doc.data() || {}, age = Number(d.age);
        const userImage = String(d.image || d.avatar || (Array.isArray(d.photos) && d.photos[0]) || '');
        if (d.active !== true) return skip(doc.id, 'inactive');
        if (!userImage) return skip(doc.id, 'noPhoto');
        if (!Number.isFinite(age) || age < minAge || age > maxAge) return skip(doc.id, 'age');
        const gender = String(d.gender || '').toLowerCase();
        if (wantGenders && gender && !wantGenders.includes(gender)) return skip(doc.id, 'gender');
        if (verifiedOnly && d.verified !== true) return skip(doc.id, 'verified');
        if (wantIntent && ranking.intentKey(d.intent) && ranking.intentKey(d.intent) !== wantIntent) return skip(doc.id, 'intent');
        // Incognito: only people they've liked see them.
        if (incognitoOn(d) && !likedViewer.has(doc.id)) return skip(doc.id, 'incognito');
        return true;
    };
    const pushProfile = (doc, dist) => {
        if (users.length >= limit || excluded.has(doc.id)) return;
        const d = doc.data() || {}, age = Number(d.age);
        // Photos go out as links (see /profile-photo above), never inside the list.
        const userImage = photoLink(origin, doc.id, d.image || d.avatar || (Array.isArray(d.photos) && d.photos[0]) || '');
        const listed = (Array.isArray(d.photos) ? d.photos : []).map(v => photoLink(origin, doc.id, v)).filter(Boolean);
        const userPhotos = listed.length > 0 ? listed : (userImage ? [userImage] : []);
        excluded.add(doc.id);
        const priority = priorityNotes.has(doc.id);
        users.push({id:doc.id,name:d.displayName||'User',age:Math.floor(age),bio:d.bio||'',gender:d.gender||'',image:userImage,photos:userPhotos,tags:Array.isArray(d.interests)?d.interests:[],city:d.city||'',...profileAnswersForList(d),...(d.voiceIntro&&d.voiceIntro.durationSeconds?{voiceIntro:{duration:d.voiceIntro.duration,hasAudio:true}}:{}),...(priority?{priorityLike:true,likeNote:priorityNotes.get(doc.id)||''}:{}),...(superLikers.has(doc.id)?{superLiked:true}:{}),...(d.verified===true?{isVerified:true}:{}),...(ranking.isNew(joinedMs(doc))?{isNew:true}:{}),...dist,isRealUser:true});
    };
    // When their profile first went up. Firestore keeps that with every document.
    const joinedMs = (doc) => (doc.createTime && typeof doc.createTime.toMillis === 'function' ? doc.createTime.toMillis() : 0);
    if (priorityIds.length) {
      const refs = priorityIds.slice(0, 30).map(id => db.collection('public_profiles').doc(id));
      const snaps = await db.getAll(...refs);
      await gather(snaps.filter(s => s.exists), true);
    }
    // Read until there are plenty to choose from, not just enough to fill the screen.
    const enough = Math.max(limit * 2, 120);
    let cursor = null, wrapped = !startId;
    // (Starting partway costs one page more, for the short one at the end of the list.)
    for (let page = 0; page < DISCOVERY_MAX_PAGES + (startId ? 1 : 0) && near.length - aside < enough; page++) {
      const snap = page === 0 ? firstPage : await profilesPage(cursor);
      await gather(snap.docs);
      if (snap.size === DISCOVERY_PAGE) { manyProfiles = true; cursor = snap.docs[snap.docs.length - 1]; } else {
        if (wrapped) break;
        cursor = null; // the end of the list: carry on from its beginning
      }
      if (!cursor) wrapped = true;
      else if (startId && wrapped && cursor.id > startId) break; // back where it started
    }
    if (near.length) {
      likes.sort((a, b) => b.when - a.when);
      // Without these the order is a little plainer, so a failed read never empties Discover.
      const [lastHere, taste] = await Promise.all([
        lastHereFor(near.map(n => n.doc.id)).catch(() => new Map()),
        tasteOf(uid, likes.map(l => l.to)).catch(() => null)
      ]);
      const people = near.map(({ doc, dist, outsideAges }) => ({
        id: doc.id, doc, dist, outsideAges, profile: doc.data() || {}, distanceKm: dist.distanceKm, activeMs: lastHere.get(doc.id) || 0, joinedMs: joinedMs(doc),
        likedYou: likedViewer.has(doc.id), passedYou: passedViewer.has(doc.id) && !likedViewer.has(doc.id), seenBefore: seenBefore.has(doc.id)
      }));
      for (const n of ranking.rank({ id: uid, interests: me.interests, intent: me.intent, taste }, people)) pushProfile(n.doc, n.dist);
    }
    if (users.length < limit && further.length) {
      further.sort((a, b) => a.dist.distanceKm - b.dist.distanceKm);
      for (const f of further) {
        if (users.length >= limit) break;
        if (!excluded.has(f.doc.id)) pushProfile(f.doc, { ...f.dist, beyondLimit: true });
      }
    }
    const why = {};
    for (const [id, reason] of skipped) if (!users.some(u => u.id === id)) why[reason] = (why[reason] || 0) + 1;
    const pastLimit = users.filter(u => u.beyondLimit).length;
    const body = JSON.stringify({success:true,users,why});
    console.log(`discovery: ${users.length} shown (${pastLimit} past the distance limit); skipped ${JSON.stringify(why)}; limit ${maxDistance || 'none'} km; ages ${minAge}-${maxAge}; wants ${interestedIn}; viewer spot ${viewerGeo ? (viewerGeo.approx ? 'city' : 'phone') : 'unknown'}; ${Date.now() - startedAt} ms, ${Math.round(body.length / 1024)} KB`);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(body);
  } catch (err) {
    console.error('discovery error:', err.message);
    res.status(500).json({success:false,error:'Could not load discovery.'});
  }
});

// Accepts both the reasons the in-app report sheet actually sends
// ('inappropriate', 'spam', 'fake', 'harassment', 'other' — see script.js's
// reportUser()/submitReport()) and the extra categories the admin tooling
// supports, so the default pre-checked radio option never 400s.
const REPORT_REASONS = new Set(['inappropriate','spam','fake','harassment','scam','sexual','underage','violence','other']);

/*
 * Automatic report handling.
 *
 * Every report updates a "case" for the reported person (moderation_cases/{uid}, server-only):
 *  - Each reporter counts once, at their most serious reason.
 *  - Reasons are weighted by harm (underage and violence highest, "other" lowest).
 *  - Reporters are weighted by trust: brand-new accounts, people who report lots of others in
 *    a day, and people who are themselves hidden or suspended count for less; verified
 *    members count for more. One angry person can't take anyone down.
 *  - The case gets a priority score, so the admin page shows the most urgent first.
 * When several trusted people report the same person (or one very serious, corroborated
 * reason), the profile is hidden from Discover and search straight away (not suspended:
 * existing chats keep working) until an admin suspends or restores them.
 */
const { REPORT_WEIGHTS, reporterTrustFrom, scoreReportCase, shouldAutoDismiss } = require('./moderation');

async function accountAgeMs(uid) {
  try {
    const u = await admin.auth().getUser(uid);
    const created = Date.parse(u.metadata?.creationTime || '') || 0;
    return created ? Date.now() - created : Infinity;
  } catch (_) { return Infinity; }
}

/*
 * Automatic actions log. Everything the server decides by itself (verifications, hiding,
 * suspending, closing quiet reports) is recorded here, so the admin board can show it and
 * undo it with one tap.
 */
async function logAutoAction(type, uid, name, detail = {}) {
  try {
    await db.collection('auto_actions').doc().set({ type, uid, name: String(name || '').slice(0, 120), detail, atMs: Date.now(), undone: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp() });
  } catch (err) { console.error('auto action log failed:', err.message); }
}
/*
 * Fair enforcement: warnings, timed suspensions, permanent bans and appeals.
 * The steps and rules are in enforcement.js. A suspended or banned member keeps their sign-in,
 * so they can see which rule, why, when it ends, and appeal; their sign-in carries a
 * "restricted" claim, so requireAuth refuses everything else and the database rules refuse them.
 * Every decision is a record in enforcement_actions (server only): that's the strike history.
 */
const { RULES: ENF_RULES, RULE_IDS: ENF_RULE_IDS, SUSPENSION_DAYS: ENF_SUSPENSION_DAYS, AUTO_SUSPENSION_DAYS, DAY_MS: ENF_DAY_MS, ruleFromReasons,
  countStrikes, recommendAction, normalizeEnforcement, appealState, validAppealText, describeAction, isExpired,
  countsAsStrike, STRIKE_WINDOW_MS, needsPersonBeforeShown } = require('./enforcement');

const STANDING_NOTICES = {
  ended_hidden: { type: 'ended_hidden', title: 'Your suspension has ended', message: 'You can use the app again. Because of what was reported, your profile stays out of Discover and search until a person on our team has finished checking.' },
  ended: { type: 'ended', title: 'Your suspension has ended', message: 'Welcome back. Please keep to the Community Guidelines so it doesn’t happen again.' },
  lifted: { type: 'lifted', title: 'Your account is back', message: 'Our team lifted the suspension on your account. Welcome back.' },
  overturned: { type: 'overturned', title: 'We got this one wrong', message: 'We looked again and removed this decision from your account. Sorry about that.' },
  appeal_accepted: { type: 'appeal_accepted', title: 'Your appeal was accepted', message: 'We removed the decision and the strike from your account. Welcome back.' },
  appeal_reduced: { type: 'appeal_reduced', title: 'Your appeal was accepted', message: 'Your account is back. A warning stays on your account, so please keep to the Community Guidelines.' }
};
const PUSH_FOR_LEVEL = {
  warning: { title: 'You have a warning', body: 'Open Hook Me by Sam to read it.' },
  suspension: { title: 'Your account is suspended', body: 'Open Hook Me by Sam to see why, when it ends, and to appeal.' },
  ban: { title: 'Your account has been banned', body: 'Open Hook Me by Sam to see why and to appeal.' }
};
function httpError(status, message) { return Object.assign(new Error(message), { status }); }

async function memberActions(uid) {
  const snap = await db.collection('enforcement_actions').where('uid', '==', uid).limit(200).get().catch(() => ({ docs: [] }));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
}
async function memberAppeals(uid) {
  const snap = await db.collection('appeals').where('uid', '==', uid).limit(100).get().catch(() => ({ docs: [] }));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

// Adds or removes the "restricted" claim. If claims can't be written, the old lock-out
// (sign-in switched off) is used so a suspension never silently fails.
async function setRestrictedClaim(uid, restricted, untilMs = 0) {
  const rec = await admin.auth().getUser(uid).catch(() => null);
  if (!rec) return;
  const claims = { ...(rec.customClaims || {}) };
  if (restricted) { claims.restricted = true; if (untilMs) claims.restrictedUntil = untilMs; else delete claims.restrictedUntil; }
  else { delete claims.restricted; delete claims.restrictedUntil; }
  try {
    await admin.auth().setCustomUserClaims(uid, claims);
    // Accounts suspended the old way had their sign-in switched off: switch it back on, so they
    // can see why and appeal (or are simply back, when lifted).
    if (rec.disabled) await admin.auth().updateUser(uid, { disabled: false });
  } catch (err) {
    console.error('restricted claim failed:', err.message);
    await admin.auth().updateUser(uid, { disabled: Boolean(restricted) }).catch(() => {});
    if (restricted) await admin.auth().revokeRefreshTokens(uid).catch(() => {});
  }
}

// Records a decision and puts it in force. input: { level, rule, days, reason }.
// carried: a suspension from an earlier account, which keeps its own start and end.
async function applyEnforcement(uid, input, { by = 'admin', byUid = null, req = null, carried = null } = {}) {
  const check = normalizeEnforcement(input);
  if (!check.ok) throw httpError(400, check.error);
  const { level, rule, reason, days } = check.value;
  const userRef = db.collection('users').doc(uid);
  const userSnap = await userRef.get();
  const u = userSnap.exists ? userSnap.data() || {} : {};
  if (u.role === 'admin') throw httpError(400, 'Admin accounts can’t be warned, suspended or banned.');
  const now = Date.now();
  // The decision in force is closed. An automatic suspension that an admin replaces doesn't
  // count as a second strike.
  const held = u.standing && u.standing.level === 'review' ? u.standing.actionId : null;
  const inForce = (await memberActions(uid)).filter(a => (a.status === 'active' || (a.id === held && a.by === 'auto')) && a.id !== carried?.id);
  await Promise.all(inForce.map(a => db.collection('enforcement_actions').doc(a.id).set({ status: a.by === 'auto' ? 'replaced' : 'ended', endedAtMs: now, endNote: 'Replaced by a new decision.' }, { merge: true })));
  const startedAtMs = carried ? carried.startedAtMs : now;
  const endsAtMs = carried ? carried.endsAtMs : level === 'suspension' ? now + days * ENF_DAY_MS : null;
  const ref = carried ? db.collection('enforcement_actions').doc(carried.id) : db.collection('enforcement_actions').doc();
  // A warning is a record only: nothing stays in force, so it never needs lifting.
  const action = { uid, name: String(u.displayName || u.name || '').slice(0, 120), level, rule, reason, days, startedAtMs, endsAtMs, by, byUid, status: level === 'warning' ? 'ended' : 'active', ...(carried ? { carriedFrom: carried.from } : {}), createdAt: admin.firestore.FieldValue.serverTimestamp() };
  await ref.set(action);
  const standing = { actionId: ref.id, level, rule, reason, days, startedAtMs, endsAtMs, by, ackAtMs: null };
  if (level === 'warning') {
    const wasRestricted = u.suspended === true;
    if (wasRestricted) await setRestrictedClaim(uid, false);
    await userRef.set({ standing, standingNotice: null, ...(wasRestricted ? { suspended: false, accountStatus: 'active', unsuspendedAt: admin.firestore.FieldValue.serverTimestamp() } : {}) }, { merge: true });
    if (wasRestricted && !u.deletedAt && !u.mergedInto) await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true }).catch(() => {});
  } else {
    await setRestrictedClaim(uid, true, endsAtMs || 0);
    await userRef.set({ suspended: true, accountStatus: level === 'ban' ? 'banned' : 'suspended', suspendedAt: admin.firestore.FieldValue.serverTimestamp(), suspensionReason: reason, standing, standingNotice: null }, { merge: true });
    await db.collection('public_profiles').doc(uid).set({ active: false }, { merge: true }).catch(() => {});
  }
  securityEvent('admin_action', { req, target: uid, detail: { action: level === 'warning' ? 'warn_user' : level === 'ban' ? 'ban_user' : 'suspend_user', targetUid: uid, rule, days: days || 0, by } });
  sendPushToUser(uid, { ...PUSH_FOR_LEVEL[level], data: { type: 'account_standing' } }).catch(() => {});
  return { id: ref.id, ...action };
}

// Ends whatever is in force: status is 'ended' (time ran out), 'lifted' (an admin let them back
// early; the strike stays) or 'overturned' (a mistake: the strike is removed).
// stayHidden: the time is up but the reports behind it still wait for a person, so the profile
// stays out of Discover and search (standing.level 'review' says so, and can be appealed).
async function liftEnforcement(uid, { status = 'lifted', note = '', notice = null, byUid = null, stayHidden = false } = {}) {
  const now = Date.now();
  const userRef = db.collection('users').doc(uid);
  const u = (await userRef.get()).data() || {};
  const held = status !== 'ended' && u.standing && u.standing.level === 'review' ? u.standing.actionId : null;
  const inForce = (await memberActions(uid)).filter(a => a.status === 'active' || a.id === held);
  await Promise.all(inForce.map(a => db.collection('enforcement_actions').doc(a.id).set({ status, endedAtMs: now, endNote: String(note || '').slice(0, 500), endedBy: byUid || 'auto' }, { merge: true })));
  // Let back in by a person: the email remembered from a deleted, banned account is cleared too,
  // or the ban would come straight back.
  if (status !== 'ended') await forgetBannedIdentity(uid);
  await setRestrictedClaim(uid, false);
  const n = notice ? STANDING_NOTICES[notice] || null : null;
  await userRef.set({ suspended: false, accountStatus: 'active', unsuspendedAt: admin.firestore.FieldValue.serverTimestamp(), standing: stayHidden && u.standing ? { ...u.standing, level: 'review' } : null,
    ...(n ? { standingNotice: { ...n, atMs: now, seen: false } } : {}) }, { merge: true });
  const caseRef = db.collection('moderation_cases').doc(uid);
  if (stayHidden) {
    await caseRef.set({ hidden: true, waitingSinceMs: now }, { merge: true });
  } else {
    if (!u.deletedAt && !u.mergedInto) await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true }).catch(() => {});
    const c = await caseRef.get().catch(() => null);
    // A person decided: those reports are answered, so one more mild one can't bring it all back.
    const decided = byUid ? { status: 'closed', closedAtMs: now } : {};
    if (c && c.exists && (byUid || (c.data() || {}).hidden === true)) await caseRef.set({ hidden: false, waitingSinceMs: null, ...decided }, { merge: true }).catch(() => {});
  }
  if (n) sendPushToUser(uid, { title: n.title, body: n.message, data: { type: 'account_standing' } }).catch(() => {});
  return { ended: inForce.length };
}

// A timed suspension whose time is up ends by itself (on their next request, or the hourly sweep).
async function endSuspensionIfOver(uid, now = Date.now()) {
  const inForce = (await memberActions(uid)).filter(a => a.status === 'active');
  if (!inForce.length) {
    // Nothing on record in force any more: make sure the claim is gone too.
    const u = (await db.collection('users').doc(uid).get()).data() || {};
    if (u.suspended === true) return false;
    await setRestrictedClaim(uid, false);
    return true;
  }
  if (!inForce.every(a => isExpired(a, now))) return false;
  // The account was deleted meanwhile: close the record, and don't bring an empty account back.
  if (!(await db.collection('users').doc(uid).get()).exists) {
    await Promise.all(inForce.map(a => db.collection('enforcement_actions').doc(a.id).set({ status: 'ended', endedAtMs: now, endedBy: 'auto' }, { merge: true })));
    return true;
  }
  const stayHidden = inForce.some(a => a.by === 'auto') && Boolean(await holdFor(uid));
  await liftEnforcement(uid, { status: 'ended', notice: stayHidden ? 'ended_hidden' : 'ended', stayHidden });
  return true;
}
// Reports about someone under 18, threats or a scam that still wait for a person: what the server
// did by itself (suspend, then keep hidden) holds until an admin decides. Null when there are none.
async function holdFor(uid) {
  const snap = await db.collection('moderation_cases').doc(uid).get();
  const c = (snap.exists && snap.data()) || {};
  return c.suspendedBy === 'auto' && needsPersonBeforeShown(c)
    ? { reasons: c.reasons || {}, score: c.score || 0, reporters: c.reporters || 0, trustedReporters: c.trustedReporters || 0, lastReportAtMs: c.lastReportAtMs || null, waitingSinceMs: c.waitingSinceMs || null, reportsOn: c.carriedFrom ? [...c.carriedFrom, uid] : [uid] }
    : null;
}
// The same case on the account they came back with, so an admin still decides it.
async function holdProfile(uid, { uid: from, hold }, actionId, suspended) {
  const { reportsOn, ...reported } = hold, now = Date.now();
  const u = (await db.collection('users').doc(uid).get()).data() || {};
  await db.collection('moderation_cases').doc(uid).set({ uid, name: String(u.displayName || u.name || 'User').slice(0, 120), ...reported, status: 'open', hidden: true, hiddenAtMs: now, hiddenBy: 'auto',
    suspendedBy: 'auto', waitingSinceMs: suspended ? null : (reported.waitingSinceMs || now), carriedFrom: reportsOn }, { merge: true });
  await db.collection('moderation_cases').doc(from).set({ status: 'closed', closedAtMs: now, hidden: false, waitingSinceMs: null, decision: 'moved', decidedBy: 'auto', note: 'They came back on a new account. The reports moved there.' }, { merge: true });
  if (suspended) return;
  await db.collection('public_profiles').doc(uid).set({ active: false }, { merge: true });
  const action = actionId ? (await db.collection('enforcement_actions').doc(actionId).get()).data() : null;
  await db.collection('users').doc(uid).set({
    ...(action ? { standing: { actionId, level: 'review', rule: action.rule, reason: action.reason, days: action.days || null, startedAtMs: action.startedAtMs, endsAtMs: action.endsAtMs || null, by: 'auto', ackAtMs: null } } : {}),
    standingNotice: { ...STANDING_NOTICES.ended_hidden, atMs: now, seen: false }
  }, { merge: true });
}
async function endExpiredSuspensions(now = Date.now()) {
  const snap = await db.collection('enforcement_actions').where('status', '==', 'active').limit(500).get().catch(() => ({ docs: [] }));
  const uids = [...new Set(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(a => isExpired(a, now)).map(a => a.uid))];
  let ended = 0;
  for (const uid of uids) if (await endSuspensionIfOver(uid, now).catch(() => false)) ended += 1;
  return ended;
}

// The automatic suspension from strong reports: temporary, while a person reviews them.
async function suspendAccount(uid, reasons = {}, req = null) {
  return applyEnforcement(uid, {
    level: 'suspension', rule: ruleFromReasons(reasons), days: AUTO_SUSPENSION_DAYS,
    reason: 'Several members reported this account. It’s suspended while our team reviews the reports. If we find no problem, it comes back straight away.'
  }, { by: 'auto', req });
}
async function unsuspendAccount(uid, { byUid = null } = {}) {
  return liftEnforcement(uid, { status: 'overturned', notice: 'overturned', byUid, note: 'An admin reviewed the reports and restored the account.' });
}

// Banned members who delete their account can't just sign up again with the same email.
async function forgetBannedIdentity(uid) {
  try {
    const email = String((await admin.auth().getUser(uid).catch(() => null))?.email || '').toLowerCase();
    if (email) await db.collection('banned_identities').doc(banIdentityKey('email', email)).delete().catch(() => {});
    const saved = await db.collection('banned_identities').where('uid', '==', uid).limit(10).get();
    await Promise.all(saved.docs.map(d => d.ref.delete()));
    await carriedStanding.forget(uid);
  } catch (_) { /* nothing remembered */ }
}
function banIdentityKey(kind, value) {
  return kind + '_' + crypto.createHash('sha256').update('hmbs-ban|' + kind + '|' + String(value || '').trim().toLowerCase()).digest('hex').slice(0, 40);
}
async function isBannedIdentity(kind, value) {
  if (!value) return false;
  const snap = await db.collection('banned_identities').doc(banIdentityKey(kind, value)).get().catch(() => null);
  return Boolean(snap && snap.exists);
}

// Lone mild reports nobody else backed up are closed by themselves after two weeks of quiet.
async function autoDismissQuietCases(now = Date.now()) {
  const snap = await db.collection('moderation_cases').where('status', '==', 'open').limit(300).get();
  let closed = 0;
  for (const d of snap.docs) {
    const c = d.data() || {};
    if (!shouldAutoDismiss(c, now)) continue;
    await d.ref.set({ status: 'closed', closedAtMs: now, decision: 'auto_dismissed', decidedBy: 'auto', note: 'One mild report, nobody else reported them in two weeks.' }, { merge: true });
    const rs = await db.collection('reports').where('reportedUserId', '==', d.id).limit(300).get();
    await Promise.all(rs.docs.filter(r => ['open', 'reviewing'].includes((r.data() || {}).status)).map(r => r.ref.set({ status: 'dismissed', adminNote: 'Closed automatically: no one else reported this person.', reviewedBy: 'auto', reviewedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true })));
    await logAutoAction('report_dismissed', d.id, c.name, { score: c.score || 0, reporters: c.reporters || 0, reasons: c.reasons || {} });
    closed += 1;
  }
  return closed;
}

async function reporterTrust(reporterId) {
  const [userSnap, caseSnap, ageMs, recent] = await Promise.all([
    db.collection('users').doc(reporterId).get(),
    db.collection('moderation_cases').doc(reporterId).get(),
    accountAgeMs(reporterId),
    db.collection('reports').where('reporterId', '==', reporterId).limit(50).get().catch(() => ({ docs: [] }))
  ]);
  const u = userSnap.exists ? userSnap.data() : {};
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const reportsLast24h = recent.docs.filter(d => Number((d.data() || {}).createdAtMs) > dayAgo).length;
  const flagged = u.suspended === true || (caseSnap.exists && caseSnap.data().hidden === true);
  const statuses = recent.docs.map(d => (d.data() || {}).status);
  const dismissedReports = statuses.filter(x => x === 'dismissed').length;
  const decidedReports = statuses.filter(x => x === 'dismissed' || x === 'resolved').length;
  return reporterTrustFrom({ accountAgeMs: ageMs, verified: u.isVerified === true, reportsLast24h, flagged, dismissedReports, decidedReports });
}

// Reports about the account they deleted, when its case moved to this one (see holdProfile).
async function carriedReports(c = {}, limit = 300) {
  const snaps = await Promise.all((Array.isArray(c.carriedFrom) ? c.carriedFrom : []).slice(-5).map(old => db.collection('reports').where('reportedUserId', '==', old).limit(limit).get()));
  return snaps.flatMap(x => x.docs);
}

async function updateReportCase(targetUid, req) {
  const caseRef = db.collection('moderation_cases').doc(targetUid);
  const [caseSnap, reportsSnap, userSnap, ageMs] = await Promise.all([
    caseRef.get(),
    db.collection('reports').where('reportedUserId', '==', targetUid).limit(300).get(),
    db.collection('users').doc(targetUid).get(),
    accountAgeMs(targetUid)
  ]);
  const prev = caseSnap.exists ? caseSnap.data() : {};
  const u = userSnap.exists ? userSnap.data() : {};
  const reports = [...reportsSnap.docs, ...await carriedReports(prev)].map(d => ({ id: d.id, ...d.data() }));
  // A case an admin closed starts again from the next report.
  const since = prev.status === 'closed' ? Number(prev.closedAtMs) || 0 : 0;
  const summary = scoreReportCase(reports, { targetVerified: u.isVerified === true, targetAccountAgeMs: ageMs, since });
  const isAdminTarget = u.role === 'admin';
  const latest = reports.filter(r => (Number(r.createdAtMs) || 0) > since).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  const hideNow = summary.hide && !isAdminTarget && prev.hidden !== true && u.suspended !== true;
  // An admin restored this person: only new, stronger evidence suspends them automatically again.
  const suspendNow = summary.suspend && !isAdminTarget && u.suspended !== true;
  const update = {
    uid: targetUid,
    name: String(u.displayName || u.name || 'User').slice(0, 120),
    score: summary.score, reporters: summary.reporters, trustedReporters: summary.trustedReporters, reasons: summary.reasons,
    lastReportAtMs: latest[0] ? Number(latest[0].createdAtMs) || Date.now() : Date.now(),
    status: latest.length ? 'open' : (prev.status || 'open'),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  if (hideNow || suspendNow) Object.assign(update, { hidden: true, hiddenAtMs: prev.hiddenAtMs || Date.now(), hiddenBy: prev.hiddenBy || 'auto' });
  if (suspendNow) Object.assign(update, { suspendedBy: 'auto', suspendedAtMs: Date.now(), waitingSinceMs: null });
  await caseRef.set(update, { merge: true });
  const why = { score: summary.score, reporters: summary.reporters, trustedReporters: summary.trustedReporters, reasons: summary.reasons };
  if (suspendNow) {
    await suspendAccount(targetUid, summary.reasons, req);
    securityEvent('auto_suspended', { req, target: targetUid, detail: { reportedUserId: targetUid, score: summary.score, reporters: summary.reporters } });
    await logAutoAction('report_suspended', targetUid, update.name, why);
  } else if (hideNow) {
    await db.collection('public_profiles').doc(targetUid).set({ active: false }, { merge: true }).catch(() => {});
    securityEvent('auto_hidden', { req, target: targetUid, detail: { reportedUserId: targetUid, score: summary.score, reporters: summary.reporters } });
    await logAutoAction('report_hidden', targetUid, update.name, why);
  }
  return { ...summary, hidden: hideNow || suspendNow || prev.hidden === true, suspended: suspendNow || u.suspended === true };
}

app.post('/reports', requireAuth, async (req, res) => {
  const reporterId=req.user.uid, reportedUserId=String(req.body.reportedUserId||'').trim();
  const reason=String(req.body.reason||'other').trim().toLowerCase(), details=String(req.body.details||'').trim().slice(0,2000);
  if(!reportedUserId || reportedUserId===reporterId || !REPORT_REASONS.has(reason)) return res.status(400).json({success:false,error:'Invalid report.'});
  if(!(await persistentRateLimit('reports:'+reporterId,10,60*60*1000))) return res.status(429).json({success:false,error:'Too many reports. Please try again later.'});
  try {
    const target=await db.collection('users').doc(reportedUserId).get();
    if(!target.exists) return res.status(404).json({success:false,error:'User not found.'});
    const targetData = target.data() || {};
    // reportedBy (not reporterId) is what GET /admin/reports reads back — keep
    // both in sync so the admin dashboard can actually show who filed it.
    const reportRef=db.collection('reports').doc(), blockRef=db.collection('blocks').doc(reporterId+'_'+reportedUserId), now=admin.firestore.FieldValue.serverTimestamp();
    const trust = await reporterTrust(reporterId).catch(() => 1);
    await db.runTransaction(async tx => {
      tx.set(reportRef,{
        reportedBy: reporterId,
        reporterId,
        reportedUserId,
        reportedUserName: String(targetData.displayName || targetData.name || 'User').slice(0,120),
        reason,
        ...(details?{details}:{}),
        status:'open',
        trust,
        weight: REPORT_WEIGHTS[reason] || 1,
        createdAt:now,
        createdAtMs: Date.now()
      });
      tx.set(blockRef,{blockedBy:reporterId,blockedUserId:reportedUserId,createdAt:now},{merge:true});
    });
    // Several reports against one person in a day is a moderation signal worth surfacing.
    securityEvent('user_reported', { req, target: reportedUserId, detail: { reason, reportedUserId } });
    // View once media this person sent the reporter is kept for the safety team, not deleted.
    const evidence = await keepViewOnceEvidence(reporterId, reportedUserId).catch(() => []);
    if (evidence.length) await reportRef.set({ viewOnceEvidence: evidence }, { merge: true }).catch(() => {});
    const gistSaid = await gist.evidence(reportedUserId, reporterId).catch(() => null);
    if (gistSaid) await reportRef.set(gistSaid, { merge: true }).catch(() => {});
    const padiSaid = await padi.evidence(reportedUserId).catch(() => []);
    if (padiSaid.length) await reportRef.set({ padiNotes: padiSaid }, { merge: true }).catch(() => {});
    const wrote = await comments.evidence(reportedUserId, reporterId).catch(() => []);
    if (wrote.length) await reportRef.set({ likeComments: wrote }, { merge: true }).catch(() => {});
    // The last messages of their chat, also from a chat ended or cleared in the last 30 days.
    const kept = await chatEvidence.saveWithReport(reportRef.id, reporterId, reportedUserId).catch(err => { console.error('report chat copy failed:', err.message); return 0; });
    if (kept) await reportRef.set({ chatMessages: kept }, { merge: true }).catch(() => {});
    await updateReportCase(reportedUserId, req).catch(err => console.error('report case update failed:', err.message));
    res.json({success:true,reportId:reportRef.id,blocked:true});
  } catch(err) {
    console.error('report error:',err.message);
    res.status(500).json({success:false,error:'Could not submit the report.'});
  }
});

/*
 * Ending a conversation. Clients cannot delete the match or the other person's messages
 * (Firestore rules), so the in-app actions that promise this are done here:
 *   clear   - delete every message for both people; the match stays
 *   delete  - delete the match and everything in it for both people
 *   unmatch - delete, and record a block (kind 'unmatch') so neither side can message,
 *             call or re-match, and neither appears in the other's Discovery or search
 * A copy of the last messages is kept for 30 days for the safety team (chat-evidence.js). If it
 * can't be saved, nothing is deleted and the app says to try again.
 */
const END_MATCH_ACTIONS = new Set(['clear', 'delete', 'unmatch']);

app.post('/matches/end', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const partnerId = String((req.body || {}).partnerId || '').trim();
  const action = String((req.body || {}).action || '').trim();
  if (!partnerId || partnerId === uid || partnerId.includes('/') || partnerId.includes('_') || !END_MATCH_ACTIONS.has(action)) {
    return res.status(400).json({ success: false, error: 'Invalid request.' });
  }
  if (!(await persistentRateLimit('end-match:' + uid, 30, 10 * 60 * 1000))) {
    return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  }
  try {
    const matchRef = db.collection('matches').doc([uid, partnerId].sort().join('_'));
    const now = admin.firestore.FieldValue.serverTimestamp();
    if (action === 'clear') {
      // For the person who asked only. The app saves this on their account itself; this answers
      // pages opened before release 211. Nobody can wipe what they said by clearing the chat.
      await db.collection('users').doc(uid).set({ clearedChats: { [partnerId]: Date.now() } }, { merge: true });
      return res.json({ success: true });
    }
    if (action === 'unmatch') {
      await db.collection('blocks').doc(uid + '_' + partnerId).set({ blockedBy: uid, blockedUserId: partnerId, kind: 'unmatch', createdAt: now }, { merge: true });
      await db.collection('swipes').doc(uid + '_' + partnerId).set({ fromUserId: uid, toUserId: partnerId, action: 'pass', unmatched: true, createdAt: now }, { merge: true }).catch(() => {});
    }
    await chatEvidence.keepCopy(uid, partnerId, { ended: true });
    await deleteDocumentTree(matchRef);
    return res.json({ success: true });
  } catch (err) {
    console.error('end match error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not update this conversation.' });
  }
});

app.post('/blocks', requireAuth, async (req, res) => {
  const uid=req.user.uid, blockedUserId=String(req.body.blockedUserId||'').trim();
  if(!blockedUserId || blockedUserId===uid) return res.status(400).json({success:false,error:'Invalid block.'});
  if(!(await persistentRateLimit('blocks:'+uid,30,10*60*1000))) return res.status(429).json({success:false,error:'Too many block requests.'});
  try {
    const target=await db.collection('users').doc(blockedUserId).get();
    if(!target.exists) return res.status(404).json({success:false,error:'User not found.'});
    await db.collection('blocks').doc(uid+'_'+blockedUserId).set({blockedBy:uid,blockedUserId,createdAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
    const matchId = [uid, blockedUserId].sort().join('_');
    // Blocking ends the chat too. It always goes through, copy or not.
    let copied = false;
    if ((await db.collection('matches').doc(matchId).get().catch(() => null))?.exists) {
      copied = await chatEvidence.keepCopy(uid, blockedUserId, { ended: true }).then(() => true).catch(err => { console.error('ended chat copy failed:', err.message); return false; });
    }
    await db.collection('matches').doc(matchId).delete().catch(() => {});
    // The messages go too, as when a chat is ended. Without a copy they stay, for a report.
    if (copied) deleteDocumentTree(db.collection('matches').doc(matchId)).catch(err => console.error('blocked chat clean-up failed:', err.message));
    await db.collection('swipes').doc(uid + '_' + blockedUserId).set({
      fromUserId: uid,
      toUserId: blockedUserId,
      action: 'pass',
      blocked: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(() => {});
    res.json({success:true});
  } catch(err) {
    console.error('block error:',err.message);
    res.status(500).json({success:false,error:'Could not block this user.'});
  }
});

app.delete('/blocks/:blockedUserId', requireAuth, async (req, res) => {
  if (!rateLimit('unblock:' + req.user.uid, 30, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const uid=req.user.uid, blockedUserId=String(req.params.blockedUserId||'').trim();
  if(!blockedUserId || blockedUserId===uid) return res.status(400).json({success:false,error:'Invalid unblock.'});
  try {
    await db.collection('blocks').doc(uid+'_'+blockedUserId).delete();
    res.json({success:true});
  } catch(err) {
    console.error('unblock error:',err.message);
    res.status(500).json({success:false,error:'Could not unblock this user.'});
  }
});

app.post('/payment/verify', requireAuth, async (req, res) => {
  const { reference, tier } = req.body || {};
  if (!reference || !VIP_PLANS[Number(tier)]) {
    return res.status(400).json({ success: false, error: 'Reference and valid tier are required.' });
  }
  if (!rateLimit(`payment:${req.user.uid}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ success: false, error: 'Too many payment verification attempts.' });
  }
  try {
    const payment = await verifyPaystackReference(reference);
    const authenticatedEmail = String(req.user.email || '').trim().toLowerCase();
    const paidEmail = String(payment.customer?.email || '').trim().toLowerCase();
    const metadataFields = payment.metadata?.custom_fields || [];
    const metadataUserId = metadataFields.find(f => f.variable_name === 'user_id')?.value;
    const isOwnerByMetadata = Boolean(metadataUserId && metadataUserId === req.user.uid);
    const isOwnerByEmail = Boolean(authenticatedEmail && paidEmail && authenticatedEmail === paidEmail);
    if (!isOwnerByEmail && !isOwnerByMetadata) {
      res.locals.securityLogged = true;
      securityEvent('payment_mismatch', { req, detail: { reason: 'customer', reference: String(reference).slice(0, 60) } });
      return res.status(403).json({ success: false, error: 'Payment customer does not match the signed-in account.' });
    }
    const granted = await grantVip({
      reference,
      uid: req.user.uid,
      tier: Number(tier),
      payment
    });
    // The level they have now: a lower plan waits until a higher one ends.
    const now = (await db.collection('users').doc(req.user.uid).get()).data() || {};
    return res.json({ success: true, alreadyProcessed: !granted, level: vipLevelOf(now) });
  } catch (err) {
    console.error('Payment verification error:', err.message);
    if (!err.refused) return res.status(503).json({ success: false, error: 'Your payment is still being confirmed.' });
    if (/amount or currency/i.test(err.message || '')) {
      securityEvent('payment_mismatch', { req, detail: { reason: 'amount', reference: String(reference).slice(0, 60), tier: Number(tier) } });
    }
    const safeError = err.message && !err.message.includes('sk_') && !err.message.includes('Bearer') && !err.message.includes('header')
      ? err.message
      : 'Payment could not be verified.';
    return res.status(400).json({ success: false, error: safeError });
  }
});

/* Termii OTP — Firestore-backed pending state so verification survives restarts. */
const otpMemoryCache = new Map();

function otpDocId(phone) {
  return crypto.createHash('sha256').update(phone).digest('hex');
}

async function savePendingOtp(phone, pinId, expiresAtMs) {
  const ref = db.collection('otp_requests').doc(otpDocId(phone));
  await ref.set({
    pinId: String(pinId),
    phoneHash: otpDocId(phone),
    expiresAt: admin.firestore.Timestamp.fromMillis(expiresAtMs),
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  otpMemoryCache.set(phone, { pinId: String(pinId), expiresAt: expiresAtMs });
}

async function loadPendingOtp(phone) {
  const memory = otpMemoryCache.get(phone);
  if (memory && Date.now() <= memory.expiresAt) return { ref: null, ...memory };

  const ref = db.collection('otp_requests').doc(otpDocId(phone));
  const snap = await ref.get();
  if (!snap.exists) return null;
  const data = snap.data();
  const expiresAt = data.expiresAt?.toMillis?.() || 0;
  if (!data.pinId || Date.now() > expiresAt) {
    await ref.delete().catch(() => {});
    otpMemoryCache.delete(phone);
    return null;
  }
  const pending = { ref, pinId: String(data.pinId), expiresAt };
  otpMemoryCache.set(phone, { pinId: pending.pinId, expiresAt });
  return pending;
}

async function verifyTermiiOtp(phone, otp) {
  const pending = await loadPendingOtp(phone);
  if (!pending) return { ok: false, error: 'Code expired. Request a new one.' };

  const response = await fetch(`${TERMII_BASE_URL}/api/sms/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: TERMII_API_KEY, pin_id: pending.pinId, pin: otp })
  });
  const data = await response.json();
  const verified = response.ok &&
    (data.verified === true || data.verified === 'True' || data.verified === 'true');

  if (!verified) return { ok: false, error: 'Incorrect verification code.' };

  if (pending.ref) await pending.ref.delete().catch(() => {});
  else await db.collection('otp_requests').doc(otpDocId(phone)).delete().catch(() => {});
  otpMemoryCache.delete(phone);
  return { ok: true };
}

const NO_PHONE_ACCOUNT_MSG = 'No account uses this number yet. Sign in with your email, then verify your number in Settings to use phone sign-in.';
async function authUserForPhone(phone) {
  try { return await admin.auth().getUserByPhoneNumber(phone); }
  catch (err) { if (err.code === 'auth/user-not-found') return null; throw err; }
}

app.post('/auth/send-otp', async (req, res) => {
  let phone;
  try { phone = normalizeNigerianPhone(req.body?.phone); }
  catch (_) { return res.status(400).json({ success: false, error: 'Enter a valid Nigerian phone number.' }); }

  if (!rateLimit(`otp-send:${phone}`, 3, 10 * 60 * 1000) ||
      !rateLimit(`otp-send-ip:${req.ip}`, 10, 10 * 60 * 1000) ||
      !(await persistentRateLimit(`otp-send:${phone}`, 3, 10 * 60 * 1000)) ||
      !(await persistentRateLimit(`otp-send-ip:${req.ip}`, 10, 10 * 60 * 1000))) {
    return res.status(429).json({ success: false, error: 'Too many OTP requests. Try again later.' });
  }

  // Signing in by phone only works for a number already verified on an account. Say so up
  // front instead of paying for an SMS that can only lead to an empty, separate account.
  if (req.body?.purpose === 'login' && !(await authUserForPhone(phone))) {
    return res.status(404).json({ success: false, code: 'no_account', error: NO_PHONE_ACCOUNT_MSG });
  }

  try {
    const response = await fetch(`${TERMII_BASE_URL}/api/sms/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: TERMII_API_KEY,
        message_type: 'NUMERIC',
        to: phone,
        from: TERMII_SENDER_ID,
        channel: TERMII_CHANNEL,
        pin_attempts: 3,
        pin_time_to_live: 10,
        pin_length: 6,
        pin_placeholder: '< 123456 >',
        message_text: 'Your hookmebysam verification code is < 123456 >. It expires in 10 minutes. Do not share it.',
        pin_type: 'NUMERIC'
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !(data.pinId || data.pin_id)) {
      // Termii's reason (e.g. balance, sender ID, route) goes to the server log only; never the key or number.
      console.error(`Termii send failed: HTTP ${response.status} channel=${TERMII_CHANNEL} sender=${TERMII_SENDER_ID} reason=${String(data.message || data.error || data.status || '').slice(0, 200)}`);
      return res.status(502).json({ success: false, error: 'The SMS service could not send a code right now. Please try again later.' });
    }
    if (!data.pinId) data.pinId = data.pin_id;
    await savePendingOtp(phone, data.pinId, Date.now() + 10 * 60 * 1000);
    securityEvent('otp_sent', { req, target: phone });
    securityEvent('otp_send_burst', { req });
    return res.json({ success: true, message: 'OTP sent. Check your SMS.' });
  } catch (err) {
    console.error('OTP send error:', err.message);
    return res.status(502).json({ success: false, error: 'SMS service is temporarily unavailable.' });
  }
});

app.post('/auth/verify-otp', async (req, res) => {
  let phone;
  try { phone = normalizeNigerianPhone(req.body?.phone); }
  catch (_) { return res.status(400).json({ success: false, error: 'Invalid phone number.' }); }
  const otp = String(req.body?.otp || '').trim();
  if (!/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, error: 'Enter the 6-digit code.' });
  if (!rateLimit(`otp-verify:${phone}`, 5, 10 * 60 * 1000) ||
      !rateLimit(`otp-verify-ip:${req.ip}`, 20, 10 * 60 * 1000) ||
      !(await persistentRateLimit(`otp-verify:${phone}`, 5, 10 * 60 * 1000)) ||
      !(await persistentRateLimit(`otp-verify-ip:${req.ip}`, 20, 10 * 60 * 1000))) {
    return res.status(429).json({ success: false, error: 'Too many verification attempts.' });
  }

  try {
    const result = await verifyTermiiOtp(phone, otp);
    if (!result.ok) {
      securityEvent('otp_verify_failed', { req, target: phone });
      return res.status(400).json({ success: false, error: result.error });
    }

    // Accounts are created with email sign-up. A code for a number that is not on any account
    // must not quietly create a second, empty account.
    const userRecord = await authUserForPhone(phone);
    if (!userRecord) {
      return res.status(404).json({ success: false, code: 'no_account', error: NO_PHONE_ACCOUNT_MSG });
    }
    await db.collection('users').doc(userRecord.uid).set({
      id: userRecord.uid,
      phone,
      phoneVerified: true
    }, { merge: true });

    const token = await admin.auth().createCustomToken(userRecord.uid);
    return res.json({ success: true, token, uid: userRecord.uid });
  } catch (err) {
    console.error('OTP verify error:', err.message);
    return res.status(502).json({ success: false, error: 'Verification service is temporarily unavailable.' });
  }
});

app.post('/auth/verify-phone', requireAuth, async (req, res) => {
  let phone;
  try { phone = normalizeNigerianPhone(req.body?.phone); }
  catch (_) { return res.status(400).json({ success: false, error: 'Invalid phone number.' }); }
  const otp = String(req.body?.otp || '').trim();
  if (!/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, error: 'Enter the 6-digit code.' });
  if (!rateLimit(`otp-phone-verify:${req.user.uid}`, 5, 10 * 60 * 1000)) {
    return res.status(429).json({ success: false, error: 'Too many verification attempts.' });
  }

  try {
    const result = await verifyTermiiOtp(phone, otp);
    if (!result.ok) {
      securityEvent('otp_verify_failed', { req, target: phone });
      return res.status(400).json({ success: false, error: result.error });
    }

    // One number, one account: a number already on another account can't be added here either.
    const userRef = db.collection('users').doc(req.user.uid);
    const mine = (await userRef.get()).data() || {};
    const alreadyMine = samePhone(mine.phone, phone);
    if (await claimPhone(req.user.uid, phone, { alreadyMine }) === 'taken') {
      securityEvent('phone_taken', { req, uid: req.user.uid, target: phone });
      return res.status(409).json({ success: false, code: 'phone_taken', error: PHONE_TAKEN_MSG });
    }

    let updated;
    try {
      updated = await admin.auth().updateUser(req.user.uid, { phoneNumber: phone });
    } catch (err) {
      if (!alreadyMine) await releasePhone(req.user.uid, phone);
      if (err.code === 'auth/phone-number-already-exists') {
        return res.status(409).json({ success: false, code: 'phone_taken', error: PHONE_TAKEN_MSG });
      }
      throw err;
    }

    await userRef.set({
      phone,
      phoneVerified: true
    }, { merge: true });
    let oldPhone = '';
    try { oldPhone = mine.phone ? normalizeNigerianPhone(mine.phone) : ''; } catch (_) {}
    if (oldPhone && oldPhone !== phone) await releasePhone(req.user.uid, oldPhone);

    return res.json({ success: true, uid: updated.uid });
  } catch (err) {
    console.error('Phone verification error:', err.message);
    return res.status(502).json({ success: false, error: 'Verification service is temporarily unavailable.' });
  }
});

/* Email codes. A new email account is confirmed with a 6-digit code before it is made, so
 * every new account has an inbox someone can open. Termii delivers the email from the
 * hookmebysam.com sender set up in its dashboard; this server makes the code, keeps only a
 * hash of it and checks it (Termii's email OTP can't be checked with its Verify Token API).
 *
 * Switched on by TERMII_API_KEY + TERMII_EMAIL_CONFIG_ID (Termii dashboard > Email OTP config).
 * Without them the app keeps the old confirm-by-link email and nothing is required.
 *
 * Sign-up:   /auth/email-code/send {email}  ->  /auth/email-code/verify {email, code} -> proof
 *            account made in the app, then /auth/email-code/claim {proof} marks it confirmed.
 * Signed in: the same send and verify with the account's token confirm its own email.
 *
 * Accounts made before codes were switched on are left as they are. Email accounts made after
 * that and never confirmed can't publish a profile or browse Discover until they enter a code.
 *
 * Only email is sent today. Voice codes (Termii voice token) can be another channel in
 * deliverCode() once Termii turns them on for the account. */
const TERMII_EMAIL_CONFIG_ID = (process.env.TERMII_EMAIL_CONFIG_ID || '').trim().replace(/[\r\n\t]/g, '');
const EMAIL_CODES_ON = Boolean(TERMII_API_KEY && TERMII_EMAIL_CONFIG_ID) &&
  String(process.env.EMAIL_CODES || '').trim().toLowerCase() !== 'off';
const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;       // a code works for 10 minutes
const EMAIL_CODE_RESEND_MS = 60 * 1000;         // a new code at most once a minute
const EMAIL_CODE_MAX_TRIES = 5;                 // wrong tries before the code stops working
const EMAIL_CODE_SENDS_PER_HOUR = 5;            // codes to one address in an hour
const EMAIL_PROOF_TTL_MS = 30 * 60 * 1000;      // time to finish making the account after the code
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function normalizeEmail(value) {
  const e = String(value || '').trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : '';
}
function emailKey(email) {
  return crypto.createHash('sha256').update('email:' + email).digest('hex');
}
function hashCode(code, salt) {
  return crypto.createHash('sha256').update(String(salt) + ':' + String(code)).digest('hex');
}
function sameHash(a, b) {
  const x = Buffer.from(String(a || ''), 'hex');
  const y = Buffer.from(String(b || ''), 'hex');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}
const tsMillis = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number(v) || 0);

// The moment email codes were first switched on. Email accounts made before it are never
// asked for a code. Saved once, so a restart or a redeploy doesn't move it.
let _emailCodesSince = null;
async function emailCodesSince() {
  if (!EMAIL_CODES_ON) return null;
  if (_emailCodesSince) return _emailCodesSince;
  const ref = db.collection('app_config').doc('email_codes');
  const snap = await ref.get();
  let since = snap.exists ? tsMillis((snap.data() || {}).since) : 0;
  if (!since) {
    since = Date.now();
    await ref.set({ since: admin.firestore.Timestamp.fromMillis(since) }, { merge: true });
  }
  _emailCodesSince = since;
  return since;
}

// Does this signed-in account still have to confirm its email with a code?
async function needsEmailCode(userRecord) {
  if (!EMAIL_CODES_ON || !userRecord || userRecord.emailVerified || !userRecord.email) return false;
  const providers = (userRecord.providerData || []).map(p => p && p.providerId).filter(Boolean);
  if (providers.length && !providers.includes('password')) return false; // Google, phone: confirmed elsewhere
  const created = Date.parse(userRecord.metadata && userRecord.metadata.creationTime) || 0;
  const since = await emailCodesSince().catch(() => null);
  return Boolean(since && created && created >= since);
}
const EMAIL_UNVERIFIED = { success: false, code: 'email_unverified', error: 'Confirm your email with the code we sent to finish your account.' };
function emailUnverified(res) {
  res.locals.securityLogged = true; // expected, not a probe
  return res.status(403).json(EMAIL_UNVERIFIED);
}

// Sends the code. One place for every channel; only email exists today.
// Termii gets at most EMAIL_SEND_TIMEOUT_MS to take the email; a hung request used to keep
// the app's "Sending code" spinner going for as long as the connection stayed open.
const EMAIL_SEND_TIMEOUT_MS = 15 * 1000;
async function deliverCode(channel, target, code) {
  if (channel !== 'email') throw new Error('Unsupported code channel.');
  const started = Date.now();
  let response;
  try {
    response = await fetch(`${TERMII_BASE_URL}/api/email/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: TERMII_API_KEY, email_address: target, code, email_configuration_id: TERMII_EMAIL_CONFIG_ID }),
      signal: AbortSignal.timeout(EMAIL_SEND_TIMEOUT_MS)
    });
  } catch (err) {
    console.error(`Termii email code failed: ${err && (err.name === 'TimeoutError' || err.name === 'AbortError') ? 'no answer in ' + EMAIL_SEND_TIMEOUT_MS / 1000 + ' s' : 'network ' + String(err && err.message || '').slice(0, 120)}`);
    return false;
  }
  const took = Date.now() - started;
  if (took > 4000) console.log(`Termii email code: slow answer, ${took} ms`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data || String(data.code || '').toLowerCase() !== 'ok') {
    // Termii's reason goes to the server log only; never the key or the address.
    console.error(`Termii email code failed: HTTP ${response.status} reason=${String((data && (data.message || data.error || data.code)) || '').slice(0, 200)}`);
    return false;
  }
  return true;
}

// mustBeNew (sign-up): an address that already has an account signs in instead.
// The checks before sending run side by side, not one after another, so the code goes out
// sooner.
async function sendEmailCode(req, res, email, { mustBeNew = false } = {}) {
  const key = emailKey(email);
  if (!rateLimit(`email-code-ip:${req.ip}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ success: false, error: 'Too many codes asked for. Please wait a few minutes and try again.' });
  }
  const ref = db.collection('email_codes').doc(key);
  const [existing, allowed, prevSnap] = await Promise.all([
    mustBeNew
      ? admin.auth().getUserByEmail(email).catch(err => { if (err.code === 'auth/user-not-found') return null; throw err; })
      : Promise.resolve(null),
    persistentRateLimit(`email-code-ip:${req.ip}`, 20, 60 * 60 * 1000),
    ref.get()
  ]);
  if (existing) return res.status(409).json({ success: false, code: 'email_in_use', error: 'An account with this email address already exists. Sign in instead.' });
  if (mustBeNew && await isBannedIdentity('email', email)) return res.status(403).json({ success: false, code: 'email_banned', error: 'This email address can’t be used to make a new account.' });
  if (!allowed) {
    return res.status(429).json({ success: false, error: 'Too many codes asked for. Please wait a few minutes and try again.' });
  }
  const prev = prevSnap.data() || {};
  const now = Date.now();
  const lastSent = tsMillis(prev.sentAt);
  if (lastSent && now - lastSent < EMAIL_CODE_RESEND_MS) {
    const retryAfter = Math.ceil((EMAIL_CODE_RESEND_MS - (now - lastSent)) / 1000);
    return res.status(429).json({ success: false, code: 'resend_wait', retryAfter, error: `You can ask for a new code in ${retryAfter} s.` });
  }
  const hourStart = tsMillis(prev.hourStart);
  const inHour = hourStart && now - hourStart < 60 * 60 * 1000 ? Number(prev.hourSends || 0) : 0;
  if (inHour >= EMAIL_CODE_SENDS_PER_HOUR) {
    return res.status(429).json({ success: false, error: 'Too many codes sent to this email. Please try again in an hour.' });
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const salt = crypto.randomBytes(16).toString('hex');
  // The code is saved while Termii sends it (not after), and put back as it was if the
  // email couldn't be sent.
  const saved = ref.set({
    codeHash: hashCode(code, salt), salt, tries: 0,
    sentAt: admin.firestore.Timestamp.fromMillis(now),
    expiresAt: admin.firestore.Timestamp.fromMillis(now + EMAIL_CODE_TTL_MS),
    hourStart: admin.firestore.Timestamp.fromMillis(inHour ? hourStart : now),
    hourSends: inHour + 1,
  });
  const [sent] = await Promise.all([deliverCode('email', email, code), saved]);
  if (!sent) {
    await (prevSnap.exists ? ref.set(prev) : ref.delete()).catch(err => console.error('Email code undo error:', err.message));
    return res.status(502).json({ success: false, error: 'We couldn’t send the code just now. Please try again in a minute.' });
  }
  securityEvent('email_code_sent', { req, target: email });
  return res.json({ success: true, resendAfter: Math.round(EMAIL_CODE_RESEND_MS / 1000), expiresIn: Math.round(EMAIL_CODE_TTL_MS / 1000) });
}

// Checks a code. Answers { ok } or { ok:false, status, body }. A right code is used up.
// Counted in a transaction: guesses sent at the same moment each use up a try, so they can't
// slip past the limit together.
async function checkEmailCode(req, email, code) {
  const ref = db.collection('email_codes').doc(emailKey(email));
  const result = await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const d = snap.exists ? (snap.data() || {}) : null;
    if (!d || !d.codeHash) return { state: 'expired' };
    if (Date.now() > tsMillis(d.expiresAt)) { tx.set(ref, { codeHash: '' }, { merge: true }); return { state: 'expired' }; }
    if (Number(d.tries || 0) >= EMAIL_CODE_MAX_TRIES) return { state: 'spent' };
    if (!sameHash(hashCode(code, d.salt), d.codeHash)) {
      const tries = Number(d.tries || 0) + 1;
      tx.set(ref, { tries }, { merge: true });
      return { state: 'wrong', left: EMAIL_CODE_MAX_TRIES - tries };
    }
    // Used up. sentAt stays so the resend wait still counts.
    tx.set(ref, { codeHash: '', tries: 0 }, { merge: true });
    return { state: 'right' };
  });
  if (result.state === 'right') return { ok: true };
  if (result.state === 'expired') return { ok: false, status: 400, body: { success: false, code: 'code_expired', error: 'That code has expired. Tap Resend for a new one.' } };
  if (result.state === 'spent') return { ok: false, status: 429, body: { success: false, code: 'too_many_tries', error: 'Too many wrong tries. Tap Resend for a new code.' } };
  securityEvent('email_code_failed', { req, target: email });
  const left = result.left;
  return { ok: false, status: 400, body: left > 0
    ? { success: false, code: 'wrong_code', triesLeft: left, error: `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.` }
    : { success: false, code: 'too_many_tries', error: 'Too many wrong tries. Tap Resend for a new code.' } };
}

async function markEmailConfirmed(uid) {
  await Promise.all([
    admin.auth().updateUser(uid, { emailVerified: true }),
    db.collection('users').doc(uid).set({
      emailVerified: true,
      emailVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true })
  ]);
}

// Optional sign-in on the two public routes: with a token, the code goes to (and confirms)
// that account's own email instead of the one in the body.
async function optionalUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const decoded = await admin.auth().verifyIdToken(header.slice(7));
    const record = await admin.auth().getUser(decoded.uid);
    return record.disabled ? null : record;
  } catch (_) { return null; }
}

app.post('/auth/email-code/send', async (req, res) => {
  if (!EMAIL_CODES_ON) return res.status(503).json({ success: false, code: 'email_codes_off', error: 'Email codes aren’t switched on.' });
  try {
    const me = await optionalUser(req);
    if (me) {
      const email = normalizeEmail(me.email);
      if (!email) return res.status(400).json({ success: false, error: 'This account has no email address.' });
      if (me.emailVerified) return res.json({ success: true, alreadyVerified: true });
      return await sendEmailCode(req, res, email);
    }
    const email = normalizeEmail(req.body?.email);
    if (!email) return res.status(400).json({ success: false, error: 'Enter a valid email address, e.g. name@gmail.com.' });
    // Sign-up: an address that already has an account signs in instead.
    return await sendEmailCode(req, res, email, { mustBeNew: true });
  } catch (err) {
    console.error('Email code send error:', err.message);
    return res.status(503).json({ success: false, error: 'We couldn’t send the code just now. Please try again.' });
  }
});

app.post('/auth/email-code/verify', async (req, res) => {
  if (!EMAIL_CODES_ON) return res.status(503).json({ success: false, code: 'email_codes_off', error: 'Email codes aren’t switched on.' });
  const code = String(req.body?.code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ success: false, error: 'Enter the 6-digit code.' });
  if (!rateLimit(`email-verify-ip:${req.ip}`, 30, 10 * 60 * 1000)) {
    return res.status(429).json({ success: false, error: 'Too many tries. Please wait a few minutes and try again.' });
  }
  try {
    const me = await optionalUser(req);
    const email = me ? normalizeEmail(me.email) : normalizeEmail(req.body?.email);
    if (!email) return res.status(400).json({ success: false, error: 'Enter a valid email address.' });
    const result = await checkEmailCode(req, email, code);
    if (!result.ok) return res.status(result.status).json(result.body);
    if (me) {
      await markEmailConfirmed(me.uid);
      return res.json({ success: true, verified: true });
    }
    // Sign-up: a one-time proof the app hands back once the account exists.
    const proof = crypto.randomBytes(24).toString('hex');
    await db.collection('email_proofs').doc(emailKey(email)).set({
      proofHash: hashCode(proof, 'proof'),
      expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + EMAIL_PROOF_TTL_MS),
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return res.json({ success: true, proof, proofExpiresIn: Math.round(EMAIL_PROOF_TTL_MS / 1000) });
  } catch (err) {
    console.error('Email code verify error:', err.message);
    return res.status(503).json({ success: false, error: 'We couldn’t check the code just now. Please try again.' });
  }
});

// After sign-up: the new account hands back the proof for its own email.
app.post('/auth/email-code/claim', requireAuth, async (req, res) => {
  try {
    const record = req.userRecord || await admin.auth().getUser(req.user.uid);
    if (record.emailVerified) return res.json({ success: true, verified: true });
    const email = normalizeEmail(record.email);
    const proof = String(req.body?.proof || '');
    if (!email || !/^[a-f0-9]{48}$/.test(proof)) return res.status(400).json({ success: false, code: 'bad_proof', error: 'Enter the code from your email again.' });
    if (!rateLimit(`email-claim:${req.user.uid}`, 10, 10 * 60 * 1000)) {
      return res.status(429).json({ success: false, error: 'Too many tries. Please wait a few minutes and try again.' });
    }
    const ref = db.collection('email_proofs').doc(emailKey(email));
    const d = (await ref.get()).data() || null;
    if (!d || Date.now() > tsMillis(d.expiresAt) || !sameHash(hashCode(proof, 'proof'), d.proofHash)) {
      return res.status(400).json({ success: false, code: 'bad_proof', error: 'That confirmation has expired. We’ll send you a new code.' });
    }
    await Promise.all([ref.delete(), markEmailConfirmed(req.user.uid)]);
    return res.json({ success: true, verified: true });
  } catch (err) {
    console.error('Email code claim error:', err.message);
    return res.status(503).json({ success: false, error: 'We couldn’t confirm your email just now. Please try again.' });
  }
});

/* One phone number, one account (like WhatsApp). phone_numbers/{+234...} holds which account
 * owns each number; only this server reads or writes it. Accounts from before this rule have
 * no entry there yet, so a number is also "taken" when another account's own record or its
 * Firebase sign-in already has it. Two old accounts that already share a number keep it: only
 * new accounts, or adding the number to another account, are refused. */
const PHONE_TAKEN_MSG = 'This phone number is already used on another Hook Me by Sam account. Sign in to that account, or use a different number.';
function phoneVariants(e164) {
  const local = e164.slice(4);
  return [e164, '234' + local, '0' + local, local];
}
function samePhone(a, b) {
  try { return Boolean(a) && normalizeNigerianPhone(a) === b; } catch (_) { return false; }
}
// The uid of another account that already uses this number, or null.
async function otherAccountWithPhone(phone, uid) {
  const claim = await db.collection('phone_numbers').doc(phone).get();
  const owner = claim.exists ? String((claim.data() || {}).uid || '') : '';
  if (owner && owner !== uid) return owner;
  // Only a real owner returns early. Before sign-up there is no account yet (uid ''), and an
  // empty owner matched it, so numbers on older accounts read as free.
  if (owner && owner === uid) return null;
  const authUser = await authUserForPhone(phone);
  if (authUser && authUser.uid !== uid) return authUser.uid;
  const snap = await db.collection('users').where('phone', 'in', phoneVariants(phone)).limit(10).get();
  const other = snap.docs.find(d => d.id !== uid && !(d.data() || {}).mergedInto && !(d.data() || {}).deletedAt);
  return other ? other.id : null;
}
// Gives the number to this account unless another account has it. Returns 'claimed' or 'taken'.
// The entry is written in a transaction, so two people trying the same new number at the same
// moment can't both get it.
async function claimPhone(uid, phone, { alreadyMine = false } = {}) {
  if (!alreadyMine && await otherAccountWithPhone(phone, uid)) return 'taken';
  const ref = db.collection('phone_numbers').doc(phone);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const owner = snap.exists ? String((snap.data() || {}).uid || '') : '';
    if (owner && owner !== uid) return alreadyMine ? 'claimed' : 'taken';
    if (!owner) tx.set(ref, { uid, claimedAt: admin.firestore.FieldValue.serverTimestamp() });
    return 'claimed';
  });
}
// The account's old number goes back when it changes to another one.
async function releasePhone(uid, phone) {
  if (!phone) return;
  const ref = db.collection('phone_numbers').doc(phone);
  const snap = await ref.get().catch(() => null);
  if (snap && snap.exists && (snap.data() || {}).uid === uid) await ref.delete().catch(() => {});
}

// Before an account is made: is this number free? Only yes or no, and only a few checks per
// connection, so the sign-up form can't be used to look up who is on the app.
app.post('/phone/check', async (req, res) => {
  let phone;
  try { phone = normalizeNigerianPhone(req.body?.phone); }
  catch (_) { return res.status(400).json({ error: 'Enter a 10-digit Nigerian number after +234.' }); }
  if (!rateLimit(`phone-check-ip:${req.ip}`, 10, 10 * 60 * 1000) ||
      !(await persistentRateLimit(`phone-check-ip:${req.ip}`, 30, 60 * 60 * 1000))) {
    return res.status(429).json({ error: 'Too many tries. Please wait a few minutes and try again.' });
  }
  try {
    const taken = Boolean(await otherAccountWithPhone(phone, ''));
    if (taken) securityEvent('phone_taken', { req, target: phone });
    return res.json(taken ? { available: false, error: PHONE_TAKEN_MSG } : { available: true });
  } catch (err) {
    console.error('Phone check error:', err.message);
    return res.status(503).json({ error: 'We couldn’t check that number just now. Please try again.' });
  }
});

// Saves a phone number to the signed-in account (sign-up's optional number). The account's own
// record can't take a phone number from the app any more: it goes through here.
app.post('/phone/claim', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  let phone;
  try { phone = normalizeNigerianPhone(req.body?.phone); }
  catch (_) { return res.status(400).json({ error: 'Enter a 10-digit Nigerian number after +234.' }); }
  if (!rateLimit(`phone-claim:${uid}`, 5, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many tries. Please wait a few minutes and try again.' });
  }
  try {
    const userRef = db.collection('users').doc(uid);
    const mine = (await userRef.get()).data() || {};
    const alreadyMine = samePhone(mine.phone, phone);
    // A verified number is changed in Settings with a code, not here.
    if (mine.phoneVerified === true && mine.phone && !alreadyMine) {
      return res.status(409).json({ code: 'verified_phone', error: 'Change your verified number in Settings.' });
    }
    if (await claimPhone(uid, phone, { alreadyMine }) === 'taken') {
      securityEvent('phone_taken', { req, uid, target: phone });
      return res.status(409).json({ code: 'phone_taken', error: PHONE_TAKEN_MSG });
    }
    if (!alreadyMine) {
      let oldPhone = '';
      try { oldPhone = mine.phone ? normalizeNigerianPhone(mine.phone) : ''; } catch (_) {}
      await userRef.set({ phone, phoneVerified: false }, { merge: true });
      if (oldPhone && oldPhone !== phone) await releasePhone(uid, oldPhone);
    }
    return res.json({ success: true, phone });
  } catch (err) {
    console.error('Phone claim error:', err.message);
    return res.status(503).json({ error: 'We couldn’t save your number just now. Please try again.' });
  }
});

/* Usernames: one per account, unique ignoring capitals (Lagos and lagos are the same name).
 * usernames/{name} holds which account owns each username. Accounts from before this list have
 * no entry yet, so a name is also "taken" when another account's own record already has it.
 * Two old accounts that already share a name keep it; nobody new can take it. The name is
 * saved to the account only by the server (POST /usernames/claim), never by the app. */
const USERNAME_RULE_MSG = 'Use 3 to 30 letters, numbers or underscores.';
const USERNAME_TAKEN_MSG = 'That username is taken. Try one of these, or add a few numbers.';
const RESERVED_USERNAMES = new Set(['admin', 'administrator', 'hookme', 'hookmebysam', 'hook_me_by_sam',
  'support', 'help', 'official', 'moderator', 'mod', 'staff', 'system', 'security', 'team', 'root',
  'null', 'undefined', 'user', 'username', 'me', 'settings', 'account']);
const reservedUsername = (name) => RESERVED_USERNAMES.has(name) || looksLikeTheApp(name);
// Lower-case, no leading @. Returns '' when it doesn't fit the rule.
function normalizeUsername(raw) {
  const v = String(raw == null ? '' : raw).trim().replace(/^@+/, '').toLowerCase();
  return /^[a-z0-9_]{3,30}$/.test(v) ? v : '';
}
// The account that already uses this username (other than uid), or null.
async function otherAccountWithUsername(name, uid) {
  const claim = await db.collection('usernames').doc(name).get();
  const owner = claim.exists ? String((claim.data() || {}).uid || '') : '';
  if (owner && owner !== uid) return owner;
  if (owner && owner === uid) return null;
  const snap = await db.collection('users').where('username', '==', name).limit(10).get();
  const other = snap.docs.find(d => d.id !== uid && !(d.data() || {}).mergedInto && !(d.data() || {}).deletedAt);
  return other ? other.id : null;
}
// Of these names, the ones nobody has yet (in order). Two lookups for the whole list.
async function freeUsernames(names, uid) {
  if (!names.length) return [];
  const claims = await db.getAll(...names.map(n => db.collection('usernames').doc(n)));
  const claimed = new Set(claims.filter(s => s.exists && String((s.data() || {}).uid || '') !== uid).map(s => s.id));
  const inUse = new Set();
  for (let i = 0; i < names.length; i += 10) {
    const snap = await db.collection('users').where('username', 'in', names.slice(i, i + 10)).get();
    snap.docs.forEach(d => {
      const data = d.data() || {};
      if (d.id !== uid && !data.mergedInto && !data.deletedAt) inUse.add(String(data.username));
    });
  }
  return names.filter(n => !claimed.has(n) && !inUse.has(n));
}
// Free usernames made from a name or a wanted username: the name itself, then with numbers or an
// underscore added, like people pick on other apps (lagos, lagos_27, lagos483, lagos_ng).
async function suggestUsernames(seed, uid, count = 4) {
  let base = String(seed || '').toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_]/g, '').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 22);
  if (!base) base = 'hookme';
  const rnd = (min, max) => String(Math.floor(min + Math.random() * (max - min + 1)));
  const year = String(new Date().getFullYear()).slice(2);
  const raw = [base, `${base}_${rnd(10, 99)}`, `${base}${rnd(100, 999)}`, `${base}_ng`, `${base}${year}`,
    `the_${base}`, `${base}_${rnd(100, 999)}`, `${base}${rnd(10, 99)}`, `its_${base}`, `${base}_${rnd(1000, 9999)}`,
    `${base}${rnd(1000, 9999)}`, `${base}_x`];
  const candidates = [...new Set(raw.map(c => c.slice(0, 30)))]
    .filter(c => normalizeUsername(c) === c && !reservedUsername(c));
  const free = await freeUsernames(candidates, uid);
  return free.slice(0, count);
}
// Saves the username to the account unless another account has it. 'claimed' or 'taken'.
// The entry is written in a transaction, so two people taking the same name at the same moment
// can't both get it.
async function claimUsername(uid, name) {
  if (await otherAccountWithUsername(name, uid)) return 'taken';
  const ref = db.collection('usernames').doc(name);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const owner = snap.exists ? String((snap.data() || {}).uid || '') : '';
    if (owner && owner !== uid) return 'taken';
    if (!owner) tx.set(ref, { uid, claimedAt: admin.firestore.FieldValue.serverTimestamp() });
    return 'claimed';
  });
}
async function releaseUsername(uid, name) {
  if (!name) return;
  const ref = db.collection('usernames').doc(name);
  const snap = await ref.get().catch(() => null);
  if (snap && snap.exists && (snap.data() || {}).uid === uid) await ref.delete().catch(() => {});
}

// Is this username free? Answers as the person types (sign-up, Settings, setting up a Google
// account), with free ones to tap. With no username, only suggestions from the name.
// Only yes or no: it never says which account has a name.
app.post('/usernames/check', async (req, res) => {
  if (!rateLimit(`username-check-ip:${req.ip}`, 120, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many tries. Please wait a few minutes and try again.' });
  }
  const wanted = String(req.body?.username || '').trim();
  const nameSeed = String(req.body?.name || '').slice(0, 60);
  try {
    if (!wanted) {
      return res.json({ available: null, suggestions: await suggestUsernames(nameSeed, '') });
    }
    const name = normalizeUsername(wanted);
    if (!name) return res.json({ available: false, code: 'invalid', error: USERNAME_RULE_MSG, suggestions: [] });
    if (reservedUsername(name)) {
      return res.json({ available: false, code: 'reserved', error: 'That username is reserved. Try another one.', suggestions: await suggestUsernames(nameSeed || name, '') });
    }
    if (await otherAccountWithUsername(name, '')) {
      return res.json({ available: false, code: 'taken', username: name, error: USERNAME_TAKEN_MSG, suggestions: await suggestUsernames(name, '') });
    }
    return res.json({ available: true, username: name, suggestions: [] });
  } catch (err) {
    console.error('Username check error:', err.message);
    return res.status(503).json({ error: 'We couldn’t check that username just now. Please try again.' });
  }
});

// Gives the username to the signed-in account. Its old username is freed for someone else.
app.post('/usernames/claim', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const name = normalizeUsername(req.body?.username);
  if (!name) return res.status(400).json({ code: 'invalid', error: USERNAME_RULE_MSG });
  if (reservedUsername(name)) return res.status(409).json({ code: 'reserved', error: 'That username is reserved. Try another one.' });
  if (!rateLimit(`username-claim:${uid}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many tries. Please wait a few minutes and try again.' });
  }
  try {
    const userRef = db.collection('users').doc(uid);
    const mine = (await userRef.get()).data() || {};
    const oldName = normalizeUsername(mine.username);
    if (await claimUsername(uid, name) === 'taken') {
      return res.status(409).json({ code: 'taken', error: USERNAME_TAKEN_MSG, suggestions: await suggestUsernames(name, uid) });
    }
    if (mine.username !== name) {
      await userRef.set({ username: name, usernameUpdatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    }
    if (oldName && oldName !== name) await releaseUsername(uid, oldName);
    return res.json({ success: true, username: name });
  } catch (err) {
    console.error('Username claim error:', err.message);
    return res.status(503).json({ error: 'We couldn’t save your username just now. Please try again.' });
  }
});

/* Swipe writes are server-authoritative. This applies abuse limits and block checks. */
app.post('/swipes/record', requireAuth, async (req, res) => {
  const targetUserId = String(req.body?.targetUserId || '');
  const action = String(req.body?.action || '');
  const comment = String(req.body?.note || '').replace(/\s+/g, ' ').trim();
  if (!targetUserId || targetUserId === req.user.uid || !['like','pass','superlike'].includes(action)) {
    return res.status(400).json({ success: false, error: 'Invalid swipe.' });
  }

  if (!rateLimit(`swipe-rate:${req.user.uid}`, 60, 60 * 1000)) {
    // Not the daily limit: no "limited" flag, so members are never shown the paywall for swiping fast.
    return res.status(429).json({ success: false, code: 'slow_down', error: 'You’re swiping very fast. Wait a moment and try again.' });
  }

  // A comment with the like: free, and held to the same rules as a reply in Gist.
  let note = '';
  if (comment && action !== 'pass') {
    if ([...comment].length > commentsFeature.MAX_COMMENT) return res.status(400).json({ success: false, code: 'comment', error: `Keep it to ${commentsFeature.MAX_COMMENT} characters.` });
    const checked = gistFeature.checkText(comment, true);
    if (checked.error) return res.status(400).json({ success: false, code: 'comment', error: checked.error });
    note = checked.text;
  }

  try {
    if (note && !(await persistentRateLimit('like-comment:' + req.user.uid, 40, 60 * 60 * 1000))) {
      return res.status(429).json({ success: false, code: 'comment', error: 'That’s a lot of comments. You can still like people, or try again later.' });
    }
    const noteAbout = note && req.body?.about ? await commentAbout(req, targetUserId, req.body.about) : null;
    const userRef = db.collection('users').doc(req.user.uid);
    const targetRef = db.collection('users').doc(targetUserId);
    const blockARef = db.collection('blocks').doc(req.user.uid + '_' + targetUserId);
    const blockBRef = db.collection('blocks').doc(targetUserId + '_' + req.user.uid);

    const todayKey = nigeriaDateKey();
    const counterRef = db.collection('swipe_daily').doc(req.user.uid + '_' + todayKey);
    const weekKey = nigeriaWeekKey();
    const superRef = db.collection('superlike_weekly').doc(req.user.uid + '_' + weekKey);

    const result = await db.runTransaction(async tx => {
      const [userSnap, targetSnap, blockASnap, blockBSnap, counterSnap, superSnap, before] = await Promise.all([
        tx.get(userRef), tx.get(targetRef), tx.get(blockARef), tx.get(blockBRef), tx.get(counterRef), tx.get(superRef),
        action === 'pass' ? null : tx.get(db.collection('swipes').where('fromUserId', '==', req.user.uid).where('toUserId', '==', targetUserId))
      ]);

      if (!userSnap.exists || !targetSnap.exists) throw Object.assign(new Error('User not found.'), { code: 'USER_NOT_FOUND' });
      if (blockASnap.exists || blockBSnap.exists) throw Object.assign(new Error('Blocked user.'), { code: 'BLOCKED' });

      const userData = userSnap.data() || {};
      const vipActive = Boolean(
        userData.isVip &&
        userData.vipExpiry?.toDate &&
        userData.vipExpiry.toDate() > new Date()
      );

      // The free daily limit counts likes only. Passing is always free, as the app says.
      const isLike = action !== 'pass';
      const currentCount = counterSnap.exists ? Number(counterSnap.data().count || 0) : 0;
      // The same like sent again (the phone didn't get our first answer on a weak network) is
      // already saved: it must not use up a second like, or a second Super Like.
      const had = new Set((before ? before.docs : []).map(d => (d.data() || {}).action));
      const superAllowance = superLikesPerWeek(userData);
      const superUsed = superSnap.exists ? Number(superSnap.data().count || 0) : 0;
      const saidAlready = note && (before ? before.docs : []).some(d => (d.data() || {}).note === note);
      if (isLike && (!note || saidAlready) && (had.has('superlike') || (action === 'like' && had.has('like')))) {
        return { limited: false, swipesRemaining: vipActive ? null : Math.max(0, DAILY_FREE_SWIPES - currentCount), superLikesLeft: Math.max(0, superAllowance - superUsed) };
      }
      if (isLike && !vipActive && currentCount >= DAILY_FREE_SWIPES) return { limited: true };
      const platinum = hasVipLevel(userData, 'platinum');
      if (action === 'superlike' && superUsed >= superAllowance) return { superLikesUsed: true, superAllowance };

      const swipeRef = db.collection('swipes').doc();
      tx.set(swipeRef, {
        fromUserId: req.user.uid,
        toUserId: targetUserId,
        action,
        // Platinum likes and every Super Like show first in the other person's Discover.
        ...((platinum && isLike) || action === 'superlike' ? { priority: true } : {}),
        ...(note ? { note, ...(noteAbout ? { noteAbout } : {}) } : {}),
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      if (isLike) {
        tx.set(counterRef, {
          uid: req.user.uid,
          day: todayKey,
          count: currentCount + 1,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }
      if (action === 'superlike') {
        tx.set(superRef, { uid: req.user.uid, week: weekKey, count: superUsed + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      }

      return {
        limited: false,
        isNew: isLike && !had.has('like') && !had.has('superlike'), // a like sent again, or one with a comment added, alerts nobody twice
        swipesRemaining: vipActive ? null : Math.max(0, DAILY_FREE_SWIPES - currentCount - (isLike ? 1 : 0)),
        superLikesLeft: Math.max(0, superAllowance - superUsed - (action === 'superlike' ? 1 : 0))
      };
    });

    if (result.superLikesUsed) {
      return res.status(403).json({
        success: false, code: 'superlikes_used', superLikesLeft: 0, perWeek: result.superAllowance, resetsAt: nextWeekStartMs(),
        error: 'You’ve used this week’s Super Likes.'
      });
    }

    if (result.limited) {
      return res.status(429).json({
        success: false,
        limited: true,
        error: `You’ve used today’s ${DAILY_FREE_SWIPES} free likes. Passing is still free.`
      });
    }

    let matched = false;
    let matchId = null;
    if (action === 'like' || action === 'superlike') {
      const reciprocal = await db.collection('swipes')
        .where('fromUserId', '==', targetUserId)
        .where('toUserId', '==', req.user.uid)
        .where('action', 'in', ['like', 'superlike'])
        .limit(1).get();

      if (!reciprocal.empty) {
        const blockA = await blockARef.get();
        const blockB = await blockBRef.get();
        if (blockA.exists || blockB.exists) {
          return res.json({ success: true, matched: false, blocked: true });
        }
        matchId = [req.user.uid, targetUserId].sort().join('_');
        try {
          await db.collection('matches').doc(matchId).create({
            users: [req.user.uid, targetUserId],
            createdAt: admin.firestore.FieldValue.serverTimestamp()
          });
          await gist.onMatch(req.user.uid, targetUserId).catch(err => console.warn('gist replies to chat failed:', err.message));
        } catch (err) {
          if (err.code !== 6) throw err;
        }
        await comments.onMatch(req.user.uid, targetUserId, serverOrigin(req)).catch(err => console.warn('like comments to chat failed:', err.message));
        matched = true;
      }
      if (!matched && result.isNew) nudges.liked(targetUserId, req.user.uid, action === 'superlike').catch(err => console.warn('like alert failed:', err.message));
    }

    return res.json({
      success: true, matched, matchId, superLikesLeft: result.superLikesLeft,
      ...(result.swipesRemaining === null ? {} : { swipesRemaining: result.swipesRemaining })
    });
  } catch (err) {
    if (err.code === 'BLOCKED') return res.status(403).json({ success: false, error: 'You cannot interact with this user.' });
    if (err.code === 'USER_NOT_FOUND') return res.status(404).json({ success: false, error: 'User not found.' });
    console.error('Swipe recording error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not record swipe.' });
  }
});

/* What's left of this week's Super Likes and today's free rewind. */
app.get('/swipes/allowance', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('allowance:' + uid, 60, 60 * 1000))) return res.status(429).json({ success: false, error: 'Please slow down.' });
    const [me, sup, rew] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('superlike_weekly').doc(uid + '_' + nigeriaWeekKey()).get(),
      db.collection('rewind_daily').doc(uid + '_' + nigeriaDateKey()).get()
    ]);
    const d = me.exists ? me.data() : {};
    const perWeek = superLikesPerWeek(d);
    const used = sup.exists ? Number(sup.data().count || 0) : 0;
    const paid = Boolean(vipLevelOf(d));
    const rewUsed = rew.exists ? Number(rew.data().count || 0) : 0;
    return res.json({
      success: true,
      superLikes: { left: Math.max(0, perWeek - used), perWeek, resetsAt: nextWeekStartMs() },
      rewinds: paid ? { unlimited: true } : { unlimited: false, left: Math.max(0, FREE_REWINDS_PER_DAY - rewUsed), perDay: FREE_REWINDS_PER_DAY }
    });
  } catch (err) {
    console.error('allowance error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load your allowance.' });
  }
});

/* Rewind: takes back my pass on someone, so they come back to Discover for good (not only until
 * the app reloads). Only a pass can be taken back: a like may already have made a match. */
app.post('/swipes/undo', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const targetUserId = String(req.body?.targetUserId || '');
  if (!targetUserId || targetUserId === uid) return res.status(400).json({ success: false, error: 'Invalid rewind.' });
  if (!rateLimit(`rewind-rate:${uid}`, 30, 60 * 1000)) return res.status(429).json({ success: false, code: 'slow_down', error: 'Please slow down.' });
  try {
    const mine = await db.collection('swipes').where('fromUserId', '==', uid).where('toUserId', '==', targetUserId).get();
    if (mine.empty) return res.status(404).json({ success: false, code: 'nothing_to_rewind', error: 'There’s nothing to rewind.' });
    if (mine.docs.some(doc => (doc.data() || {}).action !== 'pass')) {
      return res.status(409).json({ success: false, code: 'liked', error: 'You can only rewind a pass.' });
    }
    const dayKey = nigeriaDateKey();
    const rewindRef = db.collection('rewind_daily').doc(uid + '_' + dayKey);
    const allowed = await db.runTransaction(async tx => {
      const [userSnap, rewSnap] = await Promise.all([tx.get(db.collection('users').doc(uid)), tx.get(rewindRef)]);
      const paid = Boolean(vipLevelOf(userSnap.exists ? userSnap.data() : {}));
      const used = rewSnap.exists ? Number(rewSnap.data().count || 0) : 0;
      if (!paid && used >= FREE_REWINDS_PER_DAY) return false;
      if (!paid) tx.set(rewindRef, { uid, day: dayKey, count: used + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return true;
    });
    if (!allowed) return res.status(403).json({ success: false, code: 'rewinds_used', error: 'You’ve used today’s free rewind.' });
    const batch = db.batch();
    mine.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    return res.json({ success: true });
  } catch (err) {
    console.error('rewind error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not rewind just now.' });
  }
});

/* Incognito (Platinum): while on, only people you've liked see you in Discover and search.
 * It ends by itself when Platinum ends. */
app.post('/incognito', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const on = req.body?.on === true;
  try {
    const me = await db.collection('users').doc(uid).get();
    const d = me.exists ? me.data() : {};
    if (on && !hasVipLevel(d, 'platinum')) return res.status(403).json({ success: false, code: 'platinum_required', error: 'Incognito comes with Platinum.' });
    const until = on ? d.vipExpiry.toDate().getTime() : 0;
    await Promise.all([
      db.collection('public_profiles').doc(uid).set({ incognitoUntil: until }, { merge: true }),
      db.collection('users').doc(uid).set({ incognito: on }, { merge: true })
    ]);
    return res.json({ success: true, incognito: on, until: until || null });
  } catch (err) {
    console.error('incognito error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not change Incognito just now.' });
  }
});

/*
 * "Likes you": people who liked me and whom I haven't answered yet (no swipe back, not matched,
 * not blocked either way). Everyone gets the count; Gold and Platinum get who they are.
 */
app.get('/likes/received', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('likes-received:' + uid, 60, 60 * 1000))) return res.status(429).json({ success: false, error: 'Please slow down.' });
    const [me, incoming, mine, blockedByMe, blockedMe] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('swipes').where('toUserId', '==', uid).get(),
      db.collection('swipes').where('fromUserId', '==', uid).get(),
      db.collection('blocks').where('blockedBy', '==', uid).get(),
      db.collection('blocks').where('blockedUserId', '==', uid).get()
    ]);
    // A like that came after you passed them is a new one. Discover can bring them back to you, or
    // you to them, after a week, so an old pass doesn't hide it.
    const answered = new Set(), passedAt = new Map();
    mine.forEach(s => {
      const d = s.data() || {}, to = String(d.toUserId || ''), at = swipeMillis(d.timestamp || d.createdAt);
      if (!to) return;
      if (d.action === 'pass' && !d.unmatched && !d.blocked && at > 0) passedAt.set(to, Math.max(at, passedAt.get(to) || 0));
      else answered.add(to);
    });
    blockedByMe.forEach(s => { const d = s.data() || {}; if (d.blockedUserId) answered.add(String(d.blockedUserId)); });
    blockedMe.forEach(s => { const d = s.data() || {}; if (d.blockedBy) answered.add(String(d.blockedBy)); });
    const latest = new Map();
    incoming.forEach(s => {
      const d = s.data() || {};
      const from = String(d.fromUserId || '');
      if (!from || d.unmatched || answered.has(from) || !['like', 'superlike'].includes(d.action)) return;
      const at = swipeMillis(d.timestamp || d.createdAt);
      if (passedAt.has(from) && !(at > passedAt.get(from))) return;
      const prev = latest.get(from);
      if (!prev || at > prev.at) latest.set(from, { at, superlike: d.action === 'superlike', note: d.note ? String(d.note) : '', about: d.noteAbout || null });
    });
    const ids = [...latest.keys()].sort((a, b) => latest.get(b).at - latest.get(a).at);
    const canSee = hasVipLevel(me.exists ? me.data() : {}, 'gold');
    if (!ids.length) return res.json({ success: true, count: 0, locked: !canSee, likes: [] });
    const refs = ids.slice(0, 60).map(id => db.collection('public_profiles').doc(id));
    if (!canSee) {
      // Only people who are still here count, so nobody pays to see a like from a closed account.
      const here = (await db.getAll(...refs, { fieldMask: ['active'] })).filter(s => s.exists && (s.data() || {}).active !== false).length;
      return res.json({ success: true, count: here + Math.max(0, ids.length - refs.length), locked: true, likes: [] });
    }
    const snaps = await db.getAll(...refs);
    const origin = serverOrigin(req);
    const likes = snaps.filter(s => s.exists && (s.data() || {}).active !== false).map(s => {
      const d = s.data() || {};
      const info = latest.get(s.id);
      // Photos as links, like Discover, not inside the list (about 100 KB each).
      const image = photoLink(origin, s.id, d.image || d.avatar || (Array.isArray(d.photos) && d.photos[0]) || '');
      const listed = (Array.isArray(d.photos) ? d.photos : []).map(v => photoLink(origin, s.id, v)).filter(Boolean);
      return { id: s.id, name: d.displayName || 'User', age: Number(d.age) || null, image,
        photos: listed.length ? listed : (image ? [image] : []),
        bio: d.bio || '', tags: Array.isArray(d.interests) ? d.interests : [], city: d.city || '',
        ...profileAnswersForList(d),
        superlike: info.superlike, note: info.note, ...(info.note && info.about ? { about: { kind: info.about.kind, text: info.about.text || '' } } : {}), likedAt: info.at, isVerified: d.verified === true };
    });
    return res.json({ success: true, count: likes.length, locked: false, likes });
  } catch (err) {
    console.error('likes/received error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load your likes.' });
  }
});

/* Boost: 30 minutes at the front of Discover. Gold and Platinum get one every 7 days. */
const BOOST_MINUTES = 30;
const BOOST_EVERY_DAYS = 7;
app.post('/boost', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const userRef = db.collection('users').doc(uid);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(userRef);
      const d = snap.exists ? snap.data() : {};
      if (!hasVipLevel(d, 'gold')) return { status: 403, body: { success: false, code: 'gold_required', error: 'Boost comes with Gold and Platinum.' } };
      const now = Date.now();
      const until = d.boostedUntil?.toMillis ? d.boostedUntil.toMillis() : 0;
      if (until > now) return { status: 200, body: { success: true, boostedUntil: until, alreadyActive: true } };
      const last = d.lastBoostAt?.toMillis ? d.lastBoostAt.toMillis() : 0;
      const nextAt = last + BOOST_EVERY_DAYS * 24 * 3600 * 1000;
      if (last && nextAt > now) return { status: 429, body: { success: false, code: 'boost_used', nextBoostAt: nextAt, error: 'You have used this week’s Boost.' } };
      const boostedUntil = admin.firestore.Timestamp.fromMillis(now + BOOST_MINUTES * 60 * 1000);
      tx.set(userRef, { lastBoostAt: admin.firestore.Timestamp.fromMillis(now), boostedUntil }, { merge: true });
      tx.set(db.collection('public_profiles').doc(uid), { boostedUntil }, { merge: true });
      return { status: 200, body: { success: true, boostedUntil: boostedUntil.toMillis(), nextBoostAt: now + BOOST_EVERY_DAYS * 24 * 3600 * 1000 } };
    });
    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error('boost error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not start the Boost.' });
  }
});

/*
 * Photo verification.
 *
 * 1. POST /verification/start gives the member a one-time challenge: look straight at the
 *    camera, then turn left and right in a random order. It expires after 15 minutes.
 * 2. The phone guides them live (no photo is taken until the face is in place) and uploads
 *    one frame per step into a folder named after the challenge.
 * 3. POST /verification/submit hands those frames to the server's own face check
 *    (face-check.js). Only that check can verify someone: it needs exactly one face in
 *    every frame, the right head turn in each, the same person in all of them, and a strong
 *    match with a profile photo. Anything less goes to a person in the admin page.
 *    What the phone reports about its own checks is stored for reviewers, never trusted.
 */
const faceCheckLib = require('./face-check');
const { runFaceCheck, runPhotoCheck } = require('./face-check-runner');
const VERIFY_CHALLENGE_TTL_MS = 15 * 60 * 1000;
// Older app versions sent one selfie with a hand pose; those always go to a person.
const LEGACY_VERIFY_POSES = ['thumbs_up', 'peace_sign', 'point_up', 'open_palm', 'hand_on_chin', 'wave', 'touch_ear'];

function verificationFolder() {
  return CLOUDINARY ? `https://res.cloudinary.com/${CLOUDINARY.cloud}/image/upload/` : null;
}
function profilePhotosOf(pub = {}) {
  return (Array.isArray(pub.photos) && pub.photos.length ? pub.photos : [pub.image].filter(Boolean)).filter(u => typeof u === 'string').slice(0, 6);
}
async function approveVerification(uid, extra = {}, badgeOptions) {
  const now = admin.firestore.FieldValue.serverTimestamp();
  await db.collection('verifications').doc(uid).set({ status: 'approved', autoApproved: true, decidedAt: now, ...extra }, { merge: true });
  await db.collection('users').doc(uid).set({ isVerified: true, photoVerification: 'approved', photoVerificationNote: '' }, { merge: true });
  await db.collection('public_profiles').doc(uid).set({ verified: true }, { merge: true });
  await badgeGiven(uid, badgeOptions);
}
// Remembers which photos the badge was given for, and looks again if they were already changed.
async function badgeGiven(uid, options) {
  try { await badge.given(uid, options); badge.photosChanged(uid); }
  catch (err) { console.error('badge photos not saved:', err.message); }
}
// A check that never finished (server restarted mid-check) is run again once; if that
// doesn't finish either, a person looks.
async function settleStaleCheck(uid, userData) {
  if (!userData || userData.photoVerification !== 'checking') return userData;
  const v = await db.collection('verifications').doc(uid).get();
  const vd = v.exists ? v.data() : {};
  const at = vd.submittedAt?.toMillis ? vd.submittedAt.toMillis() : 0;
  const restartedAt = Number(vd.restartedAtMs) || 0;
  if ((at && Date.now() - at < 10 * 60 * 1000) || (restartedAt && Date.now() - restartedAt < 10 * 60 * 1000)) return userData;
  if (!restartedAt && Array.isArray(vd.frames) && Array.isArray(vd.steps) && CLOUDINARY) {
    await db.collection('verifications').doc(uid).set({ restartedAtMs: Date.now() }, { merge: true });
    runCheckAndApply(uid, { steps: vd.steps, frameUrls: vd.frames, profileUrls: vd.profilePhotos || [], cloud: CLOUDINARY.cloud });
    return userData;
  }
  const note = 'A person will check it, usually within a day.';
  await sendVerificationToReview(uid, note, { autoCheck: { verdict: 'error', reasons: ['check_unfinished'], at: Date.now() } });
  return { ...userData, photoVerification: 'pending', photoVerificationNote: note };
}
async function sendVerificationToReview(uid, note, extra = {}) {
  await db.collection('verifications').doc(uid).set({ status: 'pending', ...extra }, { merge: true });
  await db.collection('users').doc(uid).set({ photoVerification: 'pending', photoVerificationNote: note || '' }, { merge: true });
}
async function rejectVerificationAuto(uid, note, extra = {}) {
  const now = admin.firestore.FieldValue.serverTimestamp();
  await db.collection('verifications').doc(uid).set({ status: 'rejected', autoApproved: false, autoRejected: true, decidedAt: now, reason: note, ...extra }, { merge: true });
  await db.collection('users').doc(uid).set({ isVerified: false, photoVerification: 'rejected', photoVerificationNote: note }, { merge: true });
}

// After this many automatic "try again" answers in a day, a person looks instead, so nobody
// gets stuck in a loop.
const AUTO_RETRY_LIMIT = 3;
async function applyFaceCheckResult(uid, result = {}) {
  const verdict = ['approve', 'retry', 'reject', 'review'].includes(result.verdict) ? result.verdict : 'review';
  const autoCheck = { verdict, reasons: result.reasons || [], scores: result.scores || {}, rulesVersion: result.rulesVersion || 1, at: Date.now() };
  const vSnap = await db.collection('verifications').doc(uid).get();
  const v = vSnap.exists ? vSnap.data() : {};
  const name = v.displayName || '';
  if (verdict === 'approve') {
    await approveVerification(uid, { autoCheck, autoRejected: false });
    await logAutoAction('verification_approved', uid, name, { profileMatch: autoCheck.scores.profileMatch ?? null });
    return 'approved';
  }
  if (verdict === 'retry' || verdict === 'reject') {
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    const recent = (Array.isArray(v.autoRejections) ? v.autoRejections : []).filter(t => Number(t) > dayAgo);
    if (recent.length + 1 < AUTO_RETRY_LIMIT) {
      const note = faceCheckLib.reviewMessage(autoCheck.reasons, verdict);
      await rejectVerificationAuto(uid, note, { autoCheck, autoRejections: [...recent, Date.now()] });
      await logAutoAction('verification_rejected', uid, name, { verdict, reasons: autoCheck.reasons, profileMatch: autoCheck.scores.profileMatch ?? null });
      return 'rejected';
    }
    autoCheck.reasons = [...autoCheck.reasons, 'many_tries'];
  }
  await sendVerificationToReview(uid, faceCheckLib.reviewMessage(autoCheck.reasons, 'review'), { autoCheck, autoRejected: false });
  return 'pending';
}
// Runs the face check and applies the answer. A check that crashes is tried once more.
function runCheckAndApply(uid, job, attempt = 1) {
  return runFaceCheck(job).then(
    (result) => applyFaceCheckResult(uid, result),
    async (err) => {
      console.error('verification check failed (try ' + attempt + '):', err.message);
      if (attempt < 2) return runCheckAndApply(uid, job, attempt + 1);
      await sendVerificationToReview(uid, 'A person will check it, usually within a day.', { autoCheck: { verdict: 'error', reasons: ['check_failed'], at: Date.now() } });
      return 'pending';
    }
  ).catch(err => { console.error('verification apply failed:', err.message); return 'error'; });
}
// Checks waiting for a person that were decided under older, stricter rules are run again
// with the current rules (on start, every 6 hours, and from the admin board).
let recheckRunning = false;
async function recheckPendingVerifications(limit = 25) {
  if (recheckRunning || !CLOUDINARY) return { queued: 0, results: [] };
  recheckRunning = true;
  try {
    const snap = await db.collection('verifications').where('status', '==', 'pending').limit(200).get();
    const due = snap.docs.filter(d => {
      const v = d.data() || {};
      return Array.isArray(v.frames) && Array.isArray(v.steps) && v.frames.length === v.steps.length && !v.decidedBy &&
        !(v.autoCheck && Number(v.autoCheck.rulesVersion) >= faceCheckLib.RULES_VERSION);
    }).slice(0, limit);
    const results = [];
    for (const d of due) {
      const v = d.data() || {};
      const pub = await db.collection('public_profiles').doc(d.id).get();
      const profileUrls = pub.exists ? profilePhotosOf(pub.data()) : (v.profilePhotos || []);
      results.push({ uid: d.id, outcome: await runCheckAndApply(d.id, { steps: v.steps, frameUrls: v.frames, profileUrls, cloud: CLOUDINARY.cloud }) });
    }
    return { queued: due.length, results };
  } finally { recheckRunning = false; }
}

app.post('/verification/start', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('verify-start:' + uid, 12, 24 * 3600 * 1000))) return res.status(429).json({ success: false, error: 'Too many tries today. Please try again tomorrow.' });
    if (!CLOUDINARY) return res.status(503).json({ success: false, error: 'Verification isn’t available right now.' });
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) return res.status(404).json({ success: false, error: 'Account not found.' });
    const u = await settleStaleCheck(uid, userSnap.data() || {});
    if (u.isVerified === true) return res.json({ success: true, status: 'approved' });
    if (u.photoVerification === 'checking') return res.json({ success: true, status: 'checking' });
    const challengeId = crypto.randomBytes(12).toString('hex');
    const turns = crypto.randomInt(2) ? ['left', 'right'] : ['right', 'left'];
    const steps = ['center', ...turns];
    await db.collection('verification_challenges').doc(uid).set({ challengeId, steps, expiresAt: Date.now() + VERIFY_CHALLENGE_TTL_MS, used: false, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    return res.json({ success: true, challengeId, steps, uploadPath: `verification/${challengeId}` });
  } catch (err) {
    console.error('verification/start error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not start verification. Please try again.' });
  }
});

app.post('/verification/submit', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!(await persistentRateLimit('verify-submit:' + uid, 10, 24 * 3600 * 1000))) return res.status(429).json({ success: false, error: 'Too many tries today. Please try again tomorrow.' });
    const base = verificationFolder();
    if (!base) return res.status(503).json({ success: false, error: 'Verification isn’t available right now.' });
    const [userSnap, pubSnap] = await Promise.all([db.collection('users').doc(uid).get(), db.collection('public_profiles').doc(uid).get()]);
    if (!userSnap.exists) return res.status(404).json({ success: false, error: 'Account not found.' });
    if ((userSnap.data() || {}).isVerified === true) return res.json({ success: true, status: 'approved' });
    const pub = pubSnap.exists ? pubSnap.data() : {};
    const now = admin.firestore.FieldValue.serverTimestamp();
    const raw = req.body?.checks && typeof req.body.checks === 'object' ? req.body.checks : {};
    let phoneChecks = {};
    try {
      const text = JSON.stringify(raw, (k, v) => (typeof v === 'string' ? v.slice(0, 80) : v));
      if (text && text.length <= 2000) phoneChecks = JSON.parse(text);
    } catch (_) { phoneChecks = {}; }
    const common = { uid, submittedAt: now, displayName: String(pub.displayName || '').slice(0, 80), profilePhotos: profilePhotosOf(pub), phoneChecks, autoApproved: false };

    // Older app: one selfie with a hand pose. A person decides.
    if (!req.body?.challengeId) {
      const selfieUrl = String(req.body?.selfieUrl || '');
      const pose = String(req.body?.pose || '');
      if (!LEGACY_VERIFY_POSES.includes(pose) || !selfieUrl.startsWith(base) || !selfieUrl.includes(`/hookme/verification/${uid}/`)) {
        return res.status(400).json({ success: false, error: 'Invalid selfie.' });
      }
      await db.collection('verifications').doc(uid).set({ ...common, selfieUrl, frames: [selfieUrl], pose, status: 'pending' });
      await db.collection('users').doc(uid).set({ photoVerification: 'pending', photoVerificationNote: '' }, { merge: true });
      return res.json({ success: true, status: 'pending' });
    }

    // Current app: the frames of a live challenge.
    const challengeId = String(req.body.challengeId || '');
    const chRef = db.collection('verification_challenges').doc(uid);
    const chSnap = await chRef.get();
    const ch = chSnap.exists ? chSnap.data() : null;
    if (!ch || ch.challengeId !== challengeId || ch.used === true || !(Number(ch.expiresAt) > Date.now())) {
      return res.status(400).json({ success: false, error: 'This check has expired. Please start again.', code: 'expired' });
    }
    const frames = Array.isArray(req.body.frames) ? req.body.frames.map(String) : [];
    const folder = `/hookme/verification/${challengeId}/${uid}/`;
    if (frames.length !== ch.steps.length || frames.some(f => !f.startsWith(base) || !f.includes(folder) || f.length > 500) || new Set(frames).size !== frames.length) {
      return res.status(400).json({ success: false, error: 'Invalid selfie.' });
    }
    await chRef.set({ used: true }, { merge: true });
    const frontUrl = frames[ch.steps.indexOf('center')] || frames[0];
    const prevV = await db.collection('verifications').doc(uid).get();
    const autoRejections = prevV.exists && Array.isArray(prevV.data().autoRejections) ? prevV.data().autoRejections.slice(-10) : [];
    await db.collection('verifications').doc(uid).set({ ...common, selfieUrl: frontUrl, frames, steps: ch.steps, pose: 'head_turns', status: 'checking', autoCheck: null, autoRejections });
    await db.collection('users').doc(uid).set({ photoVerification: 'checking', photoVerificationNote: '' }, { merge: true });
    res.json({ success: true, status: 'checking' });

    // The check runs after the reply (it can take a little while on a small server);
    // the app shows "Checking…" and asks /verification/status until it's done.
    const job = { steps: ch.steps, frameUrls: frames, profileUrls: profilePhotosOf(pub), cloud: CLOUDINARY.cloud };
    runCheckAndApply(uid, job);
  } catch (err) {
    console.error('verification/submit error:', err.message);
    if (!res.headersSent) return res.status(500).json({ success: false, error: 'Could not send your selfie. Please try again.' });
  }
});

app.get('/verification/status', requireAuth, async (req, res) => {
  try {
    const snap = await db.collection('users').doc(req.user.uid).get();
    const u = await settleStaleCheck(req.user.uid, snap.exists ? snap.data() : {});
    const status = u.isVerified === true ? 'approved' : (['checking', 'pending', 'rejected', 'paused'].includes(u.photoVerification) ? u.photoVerification : 'none');
    return res.json({ success: true, status, note: String(u.photoVerificationNote || '') });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Could not check.' });
  }
});

/*
 * Official "Hook Me by Sam" channel: announcements from the team to every member, shown as a
 * pinned, verified, read-only chat at the top of Messages (like WhatsApp's official account).
 * Only admins can post; members can't reply, so nobody can pretend to be us in it.
 */
const ANNOUNCEMENT_ACTIONS = ['verify', 'upgrade', 'invite', 'discover', 'profile', 'url'];
function cleanAnnouncement(body = {}) {
  const title = String(body.title || '').trim().slice(0, 120);
  const text = String(body.body || '').trim().slice(0, 2000);
  const imageUrl = String(body.imageUrl || '').trim();
  const ctaLabel = String(body.ctaLabel || '').trim().slice(0, 40);
  const ctaAction = ANNOUNCEMENT_ACTIONS.includes(body.ctaAction) ? body.ctaAction : '';
  const ctaUrl = String(body.ctaUrl || '').trim();
  if (!text) return { error: 'Write a message.' };
  if (imageUrl && !/^https:\/\/[^\s"'<>]+$/i.test(imageUrl)) return { error: 'The picture must be an https link.' };
  if (ctaAction === 'url' && !/^https:\/\/[^\s"'<>]+$/i.test(ctaUrl)) return { error: 'The button link must start with https://' };
  if (ctaAction && !ctaLabel) return { error: 'Give the button a label.' };
  return { title, body: text, imageUrl, ctaLabel: ctaAction ? ctaLabel : '', ctaAction, ctaUrl: ctaAction === 'url' ? ctaUrl.slice(0, 500) : '' };
}
function announcementOut(d) {
  const v = d.data() || {};
  return { id: d.id, title: v.title || '', body: v.body || '', imageUrl: v.imageUrl || '', ctaLabel: v.ctaLabel || '', ctaAction: v.ctaAction || '', ctaUrl: v.ctaUrl || '',
    createdAt: Number(v.createdAtMs) || (v.createdAt?.toMillis ? v.createdAt.toMillis() : 0), notified: v.notified || 0 };
}

// Link preview for a chat message (title, description, picture, site). Private addresses
// are refused at connection time; see link-preview.js.
app.get('/links/preview', requireAuth, async (req, res) => {
  if (!rateLimit('link-preview:' + req.user.uid, 60, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const url = String(req.query.url || '');
  if (!url || url.length > 2048) return res.status(400).json({ success: false, error: 'No link.' });
  try {
    const out = await linkPreview.getPreview(url, fetch);
    if (!out.ok) return res.json({ success: true, preview: null });
    const { title, description, image, site } = out;
    res.set('Cache-Control', 'private, max-age=3600');
    return res.json({ success: true, preview: { url: out.url, title, description, image, site } });
  } catch (err) {
    console.error('link preview error:', err.message);
    return res.json({ success: true, preview: null });
  }
});

app.get('/announcements', requireAuth, async (req, res) => {
  try {
    const snap = await db.collection('announcements').orderBy('createdAtMs', 'desc').limit(30).get();
    const items = snap.docs.map(announcementOut).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.json({ success: true, items });
  } catch (err) {
    console.error('announcements error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load messages.' });
  }
});

app.get('/admin/announcements', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await db.collection('announcements').orderBy('createdAtMs', 'desc').limit(50).get();
    const items = snap.docs.map(announcementOut).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.json({ success: true, items });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Could not load announcements.' });
  }
});

app.post('/admin/announcements', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (!rateLimit('admin-announce:' + req.user.uid, 10, 60 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many announcements this hour.' });
    const a = cleanAnnouncement(req.body || {});
    if (a.error) return res.status(400).json({ success: false, error: a.error });
    const notify = req.body?.notify === true;
    const ref = db.collection('announcements').doc();
    const nowMs = Date.now();
    await ref.set({ ...a, createdAt: admin.firestore.FieldValue.serverTimestamp(), createdAtMs: nowMs, createdBy: req.user.uid, notified: 0 });
    securityEvent('admin_action', { req, detail: { action: 'announcement', id: ref.id, notify } });
    res.json({ success: true, id: ref.id });
    if (!notify) return;
    // Phone notifications go out after the reply, a few members at a time.
    (async () => {
      let sent = 0;
      // fcm_tokens/{uid} only holds a sub-collection, so list the member ids rather than query.
      const col = db.collection('fcm_tokens');
      const users = typeof col.listDocuments === 'function' ? await col.listDocuments() : [];
      const ids = users.map(u => u.id).slice(0, 20000);
      for (let i = 0; i < ids.length; i += 20) {
        const chunk = ids.slice(i, i + 20);
        const results = await Promise.all(chunk.map(async uid => {
          // "News from Hook Me" switched off in Settings: it waits in the app, without a notification.
          const who = await db.collection('users').doc(uid).get().catch(() => null);
          if (who && who.exists && !nudgesFeature.wants(who.data(), 'news')) return null;
          return sendPushToUser(uid, { title: a.title || 'Hook Me by Sam', body: a.body.slice(0, 180), data: { type: 'announcement', announcementId: ref.id } }).catch(() => null);
        }));
        sent += results.filter(r => r && r.sent > 0).length;
      }
      await ref.set({ notified: sent }, { merge: true });
    })().catch(err => console.error('announcement push failed:', err.message));
  } catch (err) {
    console.error('admin/announcements error:', err.message);
    if (!res.headersSent) return res.status(500).json({ success: false, error: 'Could not send the announcement.' });
  }
});

app.post('/admin/announcements/delete', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = String(req.body?.id || '');
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return res.status(400).json({ success: false, error: 'Invalid id.' });
    await db.collection('announcements').doc(id).delete();
    securityEvent('admin_action', { req, detail: { action: 'announcement_delete', id } });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Could not delete it.' });
  }
});

app.get('/admin/verifications', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await db.collection('verifications').where('status', '==', 'pending').limit(50).get();
    const map = d => { const v = d.data() || {}; return { uid: d.id, displayName: v.displayName || '', pose: v.pose, selfieUrl: v.selfieUrl, frames: v.frames || [v.selfieUrl].filter(Boolean), steps: v.steps || null, profilePhotos: v.profilePhotos || [], checks: v.autoCheck || v.checks || null, submittedAt: v.submittedAt?.toMillis ? v.submittedAt.toMillis() : null }; };
    const auto = await db.collection('verifications').where('autoApproved', '==', true).limit(50).get().catch(() => ({ docs: [] }));
    return res.json({ success: true, items: snap.docs.map(map), autoApproved: auto.docs.filter(d => (d.data() || {}).status === 'approved').map(map) });
  } catch (err) {
    console.error('admin/verifications error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load verifications.' });
  }
});

app.post('/admin/verifications/decide', requireAuth, requireAdmin, async (req, res) => {
  try {
    const uid = String(req.body?.uid || '');
    const approve = req.body?.approve === true;
    const note = String(req.body?.reason || '').slice(0, 200);
    const ref = db.collection('verifications').doc(uid);
    const snap = await ref.get();
    if (!uid || !snap.exists) return res.status(404).json({ success: false, error: 'Not found.' });
    const now = admin.firestore.FieldValue.serverTimestamp();
    await ref.set({ status: approve ? 'approved' : 'rejected', autoApproved: false, decidedAt: now, decidedBy: req.user.uid, reason: note }, { merge: true });
    await db.collection('users').doc(uid).set({ isVerified: approve, photoVerification: approve ? 'approved' : 'rejected', photoVerificationNote: approve ? '' : (note || 'The selfie did not match your photos or the pose.') }, { merge: true });
    await db.collection('public_profiles').doc(uid).set({ verified: approve }, { merge: true });
    if (approve) await badgeGiven(uid);
    return res.json({ success: true });
  } catch (err) {
    console.error('admin/verifications/decide error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save the decision.' });
  }
});

// Run the automatic check again on every selfie still waiting for a person.
app.post('/admin/verifications/recheck', requireAuth, requireAdmin, async (req, res) => {
  if (!rateLimit('admin-recheck:' + req.user.uid, 6, 60 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many re-checks this hour.' });
  try {
    if (!CLOUDINARY) return res.status(503).json({ success: false, error: 'Verification isn’t set up on the server.' });
    // Each check takes a while on a small server: answer within ~25 seconds with what's done,
    // and let the rest finish in the background (results show on the Automatic page).
    const job = recheckPendingVerifications(25);
    const out = await Promise.race([job, new Promise(r => setTimeout(() => r(null), 25 * 1000).unref())]);
    if (!out) {
      securityEvent('admin_action', { req, detail: { action: 'verification_recheck', finished: false } });
      return res.json({ success: true, finished: false });
    }
    const count = (k) => out.results.filter(r => r.outcome === k).length;
    securityEvent('admin_action', { req, detail: { action: 'verification_recheck', checked: out.queued } });
    return res.json({ success: true, finished: true, checked: out.queued, approved: count('approved'), rejected: count('rejected'), stillPending: count('pending') });
  } catch (err) {
    console.error('admin/verifications/recheck error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not run the check again.' });
  }
});

/* Automatic actions: what the server decided by itself, newest first, each with an Undo. */
const AUTO_ACTION_TYPES = ['verification_approved', 'verification_rejected', 'badge_paused', 'report_hidden', 'report_suspended', 'report_dismissed'];
app.get('/admin/auto-actions', requireAuth, requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 200);
    const snap = await db.collection('auto_actions').orderBy('atMs', 'desc').limit(limit).get();
    const items = snap.docs.map(d => { const v = d.data() || {}; return { id: d.id, type: v.type, uid: v.uid, name: v.name || '', detail: v.detail || {}, at: Number(v.atMs) || 0, undone: v.undone === true, undoneAt: Number(v.undoneAtMs) || null }; })
      .filter(x => AUTO_ACTION_TYPES.includes(x.type)).sort((a, b) => b.at - a.at);
    return res.json({ success: true, items });
  } catch (err) {
    console.error('admin/auto-actions error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load automatic actions.' });
  }
});

app.post('/admin/auto-actions/undo', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.body?.id || '');
  if (!id || id.includes('/')) return res.status(400).json({ success: false, error: 'Invalid action.' });
  if (!rateLimit('admin-undo:' + req.user.uid, 120, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const ref = db.collection('auto_actions').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ success: false, error: 'Not found.' });
    const a = snap.data() || {};
    if (a.undone === true) return res.json({ success: true, already: true });
    const uid = String(a.uid || '');
    const now = admin.firestore.FieldValue.serverTimestamp();
    const by = req.user.uid;
    if (a.type === 'verification_approved') {
      const note = 'An admin removed the badge. You can verify again.';
      await db.collection('verifications').doc(uid).set({ status: 'rejected', autoApproved: false, decidedAt: now, decidedBy: by, reason: note }, { merge: true });
      await db.collection('users').doc(uid).set({ isVerified: false, photoVerification: 'rejected', photoVerificationNote: note }, { merge: true });
      await db.collection('public_profiles').doc(uid).set({ verified: false }, { merge: true });
    } else if (a.type === 'verification_rejected') {
      await approveVerification(uid, { autoApproved: false, autoRejected: false, decidedBy: by });
    } else if (a.type === 'badge_paused') {
      // Only if it's still paused: they may have verified again, or deleted the account, since.
      const u = (await db.collection('users').doc(uid).get()).data() || {};
      if (u.photoVerification === 'paused' && u.isVerified !== true) {
        await approveVerification(uid, { autoApproved: false, decidedBy: by }, { judged: false });
      }
    } else if (a.type === 'report_hidden' || a.type === 'report_suspended') {
      if (a.type === 'report_suspended') await unsuspendAccount(uid, { byUid: by });
      else {
        const u = await db.collection('users').doc(uid).get();
        if (!(u.exists && u.data().suspended === true)) await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true }).catch(() => {});
      }
      await db.collection('moderation_cases').doc(uid).set({ status: 'closed', closedAtMs: Date.now(), hidden: false, waitingSinceMs: null, suspendedBy: null, decision: 'restore', decidedBy: by, note: 'Automatic action undone.' }, { merge: true });
      const rs = await db.collection('reports').where('reportedUserId', '==', uid).limit(300).get();
      await Promise.all(rs.docs.filter(r => ['open', 'reviewing'].includes((r.data() || {}).status)).map(r => r.ref.set({ status: 'dismissed', adminNote: 'No action needed.', reviewedBy: by, reviewedAt: now }, { merge: true })));
    } else if (a.type === 'report_dismissed') {
      await db.collection('moderation_cases').doc(uid).set({ status: 'open', closedAtMs: 0, decision: null, decidedBy: null }, { merge: true });
      const rs = await db.collection('reports').where('reportedUserId', '==', uid).limit(300).get();
      await Promise.all(rs.docs.filter(r => { const v = r.data() || {}; return v.status === 'dismissed' && v.reviewedBy === 'auto'; })
        .map(r => r.ref.set({ status: 'open', adminNote: '', reviewedBy: null }, { merge: true })));
    } else {
      return res.status(400).json({ success: false, error: 'This action can’t be undone.' });
    }
    await ref.set({ undone: true, undoneBy: by, undoneAtMs: Date.now() }, { merge: true });
    securityEvent('admin_action', { req, target: uid, detail: { action: 'undo_' + a.type, targetUid: uid } });
    return res.json({ success: true });
  } catch (err) {
    console.error('admin/auto-actions/undo error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not undo it.' });
  }
});

/* Overview numbers for the admin board. */
async function countOf(query) {
  try { const c = await query.count().get(); return c.data().count; } catch (_) { return null; }
}
app.get('/admin/overview', requireAuth, requireAdmin, async (req, res) => {
  try {
    const dayAgo = Date.now() - 24 * 3600 * 1000, weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const [members, verified, suspended, actions, appeals] = await Promise.all([
      countOf(db.collection('public_profiles')),
      countOf(db.collection('public_profiles').where('verified', '==', true)),
      countOf(db.collection('users').where('suspended', '==', true)),
      db.collection('auto_actions').orderBy('atMs', 'desc').limit(500).get().catch(() => ({ docs: [] })),
      countOf(db.collection('appeals').where('status', '==', 'open'))
    ]);
    const auto = { day: {}, week: {} };
    for (const d of actions.docs) {
      const v = d.data() || {};
      const at = Number(v.atMs) || 0;
      if (!AUTO_ACTION_TYPES.includes(v.type) || v.undone === true) continue;
      if (at > weekAgo) auto.week[v.type] = (auto.week[v.type] || 0) + 1;
      if (at > dayAgo) auto.day[v.type] = (auto.day[v.type] || 0) + 1;
    }
    return res.json({ success: true, members, verified, suspended, appeals, auto });
  } catch (err) {
    console.error('admin/overview error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load the overview.' });
  }
});

/* Find a member by email, phone, user id or name, and act on their account. */
async function adminMemberCard(uid) {
  const [u, pub, authUser, caseSnap, ver, reports] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('public_profiles').doc(uid).get(),
    admin.auth().getUser(uid).catch(() => null),
    db.collection('moderation_cases').doc(uid).get(),
    db.collection('verifications').doc(uid).get(),
    db.collection('reports').where('reportedUserId', '==', uid).limit(100).get().catch(() => ({ docs: [] }))
  ]);
  if (!u.exists && !pub.exists && !authUser) return null;
  const ud = u.exists ? u.data() : {}, p = pub.exists ? pub.data() : {}, c = caseSnap.exists ? caseSnap.data() : {}, v = ver.exists ? ver.data() : {};
  const vipExpiry = ud.vipExpiry?.toMillis ? ud.vipExpiry.toMillis() : 0;
  const actions = await memberActions(uid);
  const strikes = countStrikes(actions);
  const st = ud.standing || null;
  return {
    status: ud.suspended === true ? (ud.accountStatus === 'banned' ? 'banned' : 'suspended') : (st && st.level === 'warning' ? 'warning' : 'active'),
    standing: st ? describeAction(actions.find(x => x.id === st.actionId) || { ...st, id: st.actionId, status: 'active' }) : null,
    strikes, history: actions.slice(0, 8).map(describeAction),
    recommend: Object.fromEntries(ENF_RULE_IDS.map(r => [r, recommendAction(r, strikes)])),
    uid, name: p.displayName || ud.displayName || ud.name || 'User', email: authUser?.email || ud.email || '', phone: ud.phone || authUser?.phoneNumber || '',
    image: p.image || '', photos: Array.isArray(p.photos) ? p.photos.slice(0, 6) : [], age: p.age || null, city: p.city || ud.city || '',
    createdAt: Date.parse(authUser?.metadata?.creationTime || '') || null, lastSignIn: Date.parse(authUser?.metadata?.lastSignInTime || '') || null,
    verified: ud.isVerified === true, verification: v.status || ud.photoVerification || 'none', verificationNote: ud.photoVerificationNote || '',
    suspended: ud.suspended === true, suspensionReason: ud.suspensionReason || '', visible: p.active !== false, hidden: c.hidden === true,
    role: ud.role === 'admin' ? 'admin' : 'member', plan: vipLevelOf(ud) || 'free', planUntil: vipExpiry || null,
    reportsAgainst: reports.docs.length, openReports: reports.docs.filter(d => (d.data() || {}).status === 'open').length
  };
}
app.get('/admin/users/search', requireAuth, requireAdmin, async (req, res) => {
  if (!rateLimit('admin-user-search:' + req.user.uid, 60, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many searches.' });
  const q = String(req.query.q || '').trim().slice(0, 120);
  if (q.length < 2) return res.status(400).json({ success: false, error: 'Type at least 2 characters.' });
  try {
    const uids = new Set();
    if (q.includes('@')) { const a = await admin.auth().getUserByEmail(q.toLowerCase()).catch(() => null); if (a) uids.add(a.uid); }
    if (/^[+\d][\d\s().-]{6,}$/.test(q)) {
      try {
        const phone = normalizeNigerianPhone(q);
        const claim = await db.collection('phone_numbers').doc(phone).get();
        if (claim.exists && claim.data().uid) uids.add(String(claim.data().uid));
        const a = await admin.auth().getUserByPhoneNumber(phone).catch(() => null);
        if (a) uids.add(a.uid);
        const snap = await db.collection('users').where('phone', 'in', phoneVariants(phone)).limit(5).get();
        snap.docs.forEach(d => uids.add(d.id));
      } catch (_) { /* not a Nigerian number */ }
    }
    if (/^[A-Za-z0-9_-]{20,40}$/.test(q)) { const d = await db.collection('users').doc(q).get(); if (d.exists) uids.add(q); }
    if (!uids.size && !q.includes('@')) {
      const variants = [...new Set([q, q.charAt(0).toUpperCase() + q.slice(1), q.toLowerCase()])];
      for (const v of variants) {
        const snap = await db.collection('public_profiles').where('displayName', '>=', v).where('displayName', '<=', v + '\uf8ff').limit(15).get().catch(() => ({ docs: [] }));
        snap.docs.filter(d => String((d.data() || {}).displayName || '').toLowerCase().startsWith(q.toLowerCase())).forEach(d => uids.add(d.id));
        if (uids.size >= 15) break;
      }
    }
    const members = (await Promise.all([...uids].slice(0, 15).map(adminMemberCard))).filter(Boolean);
    return res.json({ success: true, members });
  } catch (err) {
    console.error('admin/users/search error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not search.' });
  }
});

// Give or remove the Verified badge by hand.
app.post('/admin/users/verify', requireAuth, requireAdmin, async (req, res) => {
  const uid = String(req.body?.userId || '');
  const verified = req.body?.verified === true;
  if (!uid || uid.includes('/')) return res.status(400).json({ success: false, error: 'Invalid member.' });
  try {
    const u = await db.collection('users').doc(uid).get();
    if (!u.exists) return res.status(404).json({ success: false, error: 'Member not found.' });
    const now = admin.firestore.FieldValue.serverTimestamp();
    const note = verified ? '' : 'An admin removed the badge. You can verify again.';
    await db.collection('verifications').doc(uid).set({ status: verified ? 'approved' : 'rejected', autoApproved: false, decidedAt: now, decidedBy: req.user.uid, reason: note }, { merge: true });
    await db.collection('users').doc(uid).set({ isVerified: verified, photoVerification: verified ? 'approved' : 'rejected', photoVerificationNote: note }, { merge: true });
    await db.collection('public_profiles').doc(uid).set({ verified }, { merge: true });
    if (verified) await badgeGiven(uid, { judged: false });
    securityEvent('admin_action', { req, target: uid, detail: { action: verified ? 'verify_user' : 'unverify_user', targetUid: uid } });
    return res.json({ success: true });
  } catch (err) {
    console.error('admin/users/verify error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not change the badge.' });
  }
});

/*
 * Invite friends, get Gold. Each member has a short invite code. When someone joins with it
 * and finishes a real profile (with a photo), the inviter gets 7 days of Gold and the new
 * member 3 days. Once per new account, never yourself, and only for accounts made in the
 * last 7 days; at most 30 rewarded invites (210 days) per inviter.
 */
const REFERRAL_DAYS_INVITER = 7;
const REFERRAL_DAYS_INVITEE = 3;
const REFERRAL_MAX = 30;
const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
function newReferralCode() {
  const bytes = crypto.randomBytes(6);
  return [...bytes].map(b => REFERRAL_ALPHABET[b % REFERRAL_ALPHABET.length]).join('');
}
// Invite days go to the level in use when it is Gold or Platinum, otherwise to Gold.
function addInviteDays(m, days) {
  const now = membership.status(m, Date.now());
  const level = now && VIP_RANK[now.level] >= VIP_RANK.gold ? now.level : 'gold';
  m.bank[level] = (m.bank[level] || 0) + days * 24 * 3600 * 1000;
  if (!m.info[level]) m.info[level] = { tier: 0, plan: 'Invite reward', source: 'invite' };
  return m;
}

app.get('/referral', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const userRef = db.collection('users').doc(uid);
    let snap = await userRef.get();
    let code = snap.exists ? String(snap.data().referralCode || '') : '';
    if (!code) {
      for (let i = 0; i < 5 && !code; i++) {
        const candidate = newReferralCode();
        const codeRef = db.collection('referral_codes').doc(candidate);
        const ok = await db.runTransaction(async tx => {
          const c = await tx.get(codeRef);
          if (c.exists) return false;
          tx.set(codeRef, { uid, createdAt: admin.firestore.FieldValue.serverTimestamp() });
          tx.set(userRef, { referralCode: candidate }, { merge: true });
          return true;
        });
        if (ok) code = candidate;
      }
      if (!code) return res.status(500).json({ success: false, error: 'Could not make your invite link.' });
      snap = await userRef.get();
    }
    const d = snap.data() || {};
    return res.json({ success: true, code, link: `https://hookmebysam.com/?ref=${code}`,
      invited: Number(d.referralCount || 0), daysEarned: Number(d.referralDays || 0),
      rewardDays: REFERRAL_DAYS_INVITER, friendDays: REFERRAL_DAYS_INVITEE });
  } catch (err) {
    console.error('referral error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load your invite link.' });
  }
});

app.post('/referral/claim', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const code = String(req.body?.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (!code) return res.status(400).json({ success: false, code: 'bad_code', error: 'No invite code.' });
    if (!(await persistentRateLimit('referral-claim:' + uid, 10, 24 * 3600 * 1000))) return res.status(429).json({ success: false, error: 'Please try again later.' });
    const codeSnap = await db.collection('referral_codes').doc(code).get();
    if (!codeSnap.exists) return res.status(404).json({ success: false, code: 'bad_code', error: 'That invite code doesn’t exist.' });
    const inviter = String(codeSnap.data().uid || '');
    if (!inviter || inviter === uid) return res.status(400).json({ success: false, code: 'own_code', error: 'You can’t use your own invite.' });
    // Only new accounts, and only once they have a real profile.
    const authUser = await admin.auth().getUser(uid);
    const created = Date.parse(authUser.metadata?.creationTime || '') || 0;
    if (!created || Date.now() - created > 7 * 24 * 3600 * 1000) return res.status(409).json({ success: false, code: 'not_new', error: 'Invites are for new accounts.' });
    const pub = await db.collection('public_profiles').doc(uid).get();
    const p = pub.exists ? pub.data() : {};
    const hasPhoto = Boolean(p.image || p.avatar || (Array.isArray(p.photos) && p.photos.length));
    if (!hasPhoto || p.active === false) return res.status(409).json({ success: false, code: 'not_ready', error: 'Finish your profile with a photo first.' });

    const result = await db.runTransaction(async tx => {
      const claimRef = db.collection('referrals').doc(uid);
      const inviterRef = db.collection('users').doc(inviter);
      const meRef = db.collection('users').doc(uid);
      const [claim, inviterSnap, meSnap] = await Promise.all([tx.get(claimRef), tx.get(inviterRef), tx.get(meRef)]);
      if (claim.exists) return { already: true };
      if (!inviterSnap.exists || !meSnap.exists) return { missing: true };
      const inv = inviterSnap.data() || {};
      const rewardInviter = Number(inv.referralCount || 0) < REFERRAL_MAX && inv.suspended !== true;
      const mine = await loadMembership(tx, uid, meSnap.data() || {});
      const theirs = rewardInviter ? await loadMembership(tx, inviter, inv) : null;
      tx.set(claimRef, { inviter, invitee: uid, code, rewarded: rewardInviter, at: admin.firestore.FieldValue.serverTimestamp() });
      saveMembership(tx, uid, meSnap.data() || {}, addInviteDays(mine, REFERRAL_DAYS_INVITEE), { referredBy: inviter });
      if (rewardInviter) {
        saveMembership(tx, inviter, inv, addInviteDays(theirs, REFERRAL_DAYS_INVITER), {
          referralCount: Number(inv.referralCount || 0) + 1,
          referralDays: Number(inv.referralDays || 0) + REFERRAL_DAYS_INVITER
        });
      }
      return { ok: true, rewardInviter };
    });
    if (result.already) return res.json({ success: true, already: true });
    if (result.missing) return res.status(404).json({ success: false, error: 'Account not found.' });
    // Tell the inviter (best effort).
    if (result.rewardInviter) {
      sendPushToUser(inviter, { title: 'Your friend joined Hook Me', body: `You got ${REFERRAL_DAYS_INVITER} days of Gold. Invite more to keep it going.`, data: { type: 'referral_reward' } }).catch(() => {});
    }
    return res.json({ success: true, days: REFERRAL_DAYS_INVITEE });
  } catch (err) {
    console.error('referral/claim error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not apply the invite.' });
  }
});

/* FCM: all public trigger endpoints require a Firebase ID token. */
async function assertActiveMatchAccess(uid, partnerId, matchId) {
  const matchRef = db.collection('matches').doc(String(matchId));
  const [matchSnap, blockAB, blockBA] = await Promise.all([
    matchRef.get(),
    db.collection('blocks').doc(`${uid}_${partnerId}`).get(),
    db.collection('blocks').doc(`${partnerId}_${uid}`).get()
  ]);
  const users = matchSnap.data()?.users;
  if (!matchSnap.exists || !Array.isArray(users) || !users.includes(uid) || !users.includes(partnerId) || blockAB.exists || blockBA.exists) {
    const error = new Error('Match access denied.');
    error.code = 'MATCH_ACCESS_DENIED';
    throw error;
  }
  return matchSnap;
}

// urgent: wakes a sleeping phone at once. ttlSeconds: how long a phone that is off may still get it.
async function sendPushToUser(userId, { title, body, data = {}, urgent = false, ttlSeconds = 0 }) {
  const snap = await db.collection('fcm_tokens').doc(userId).collection('tokens').get();
  const tokenEntries = snap.docs
    .map(d => ({ docId: d.id, token: d.data().token, platform: d.data().platform === 'android' ? 'android' : 'web' }))
    .filter(item => item.token);
  if (!tokenEntries.length) {
    console.warn(`[push] ${data?.type || 'message'} to ${userId}: no registered devices (notifications never enabled on any device)`);
    return { devices: 0, sent: 0, failed: 0, errors: [] };
  }

  const isIncomingCall = data?.type === 'incoming_call';
  const isCallEnded = data?.type === 'call_ended';

  // Muted chat: browsers can't receive a push without showing it, so they get none; the app
  // gets it silently (to report "delivered").
  const webEntries = data?.silent === '1' ? [] : tokenEntries.filter(item => item.platform === 'web');
  const androidEntries = tokenEntries.filter(item => item.platform === 'android');
  const stringData = Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [String(k), String(v)]));

  const payload = {
    tokens: webEntries.map(item => item.token),
    data: Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [String(k), String(v)])),
    webpush: {
      headers: {
        Urgency: isIncomingCall || urgent ? 'high' : 'normal',
        ...(ttlSeconds > 0 ? { TTL: String(ttlSeconds) } : {}),
        // A call push that can't be delivered within a minute is useless (the caller has
        // given up), so it is dropped instead of ringing much later.
        ...(isIncomingCall ? { TTL: '60' } : {})
      },
      notification: isCallEnded ? undefined : {
        title: String(title).slice(0, 120),
        body: String(body || '').slice(0, 500),
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        // One for each chat, and one for each other kind, so they don't replace each other.
        tag: isIncomingCall ? `call_${data.callId}` : (data?.matchId || data?.type || 'hmbs-notif'),
        renotify: true,
        requireInteraction: isIncomingCall,
        vibrate: isIncomingCall ? [600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
        actions: isIncomingCall ? [
          { action: 'answer', title: 'Answer 📞' },
          { action: 'decline', title: 'Decline ✕' }
        ] : [
          { action: 'open', title: 'Open 💬' }
        ]
      },
      fcmOptions: {
        link: isIncomingCall ? `/#chat/${data.callerId || data.matchId}` : (data?.matchId ? `/#chat/${data.matchId}` : '/')
      }
    },
    android: {
      priority: isIncomingCall ? 'high' : 'normal',
      notification: isCallEnded ? undefined : {
        channelId: isIncomingCall ? 'calls' : 'messages',
        priority: isIncomingCall ? 'max' : 'default',
        defaultVibrateTimings: !isIncomingCall,
        vibrateTimingsMillis: isIncomingCall ? [0, 600, 300, 600, 300, 600] : undefined
      }
    }
  };

  if (!isCallEnded && title) {
    payload.notification = {
      title: String(title).slice(0, 120),
      body: String(body || '').slice(0, 500)
    };
  }

  // The Android app: data-only and high priority, so its own service runs at once even when
  // the app is closed and builds the notification itself (a ringing full-screen call, or a
  // message). A notification payload would instead be shown silently by the system.
  const androidPayload = {
    tokens: androidEntries.map(item => item.token),
    data: {
      ...stringData,
      ...(title && !isCallEnded ? { title: String(title).slice(0, 120) } : {}),
      ...(body && !isCallEnded ? { body: String(body).slice(0, 500) } : {})
    },
    android: {
      priority: 'high',
      ...(isIncomingCall ? { ttl: 60 * 1000 } : ttlSeconds > 0 ? { ttl: ttlSeconds * 1000 } : {}),
      ...(isIncomingCall || isCallEnded ? {} : { collapseKey: String(data?.matchId || data?.type || 'hmbs') })
    }
  };

  const empty = { responses: [], successCount: 0, failureCount: 0 };
  const [webResponse, androidResponse] = await Promise.all([
    webEntries.length ? admin.messaging().sendEachForMulticast(payload) : empty,
    androidEntries.length ? admin.messaging().sendEachForMulticast(androidPayload) : empty
  ]);
  const orderedEntries = [...webEntries, ...androidEntries];
  const response = {
    responses: [...webResponse.responses, ...androidResponse.responses],
    successCount: webResponse.successCount + androidResponse.successCount,
    failureCount: webResponse.failureCount + androidResponse.failureCount
  };

  const errors = [];
  for (let i = 0; i < response.responses.length; i++) {
    const err = response.responses[i].error;
    if (err) errors.push(String(err.code || err.message || 'unknown'));
    if (err?.code === 'messaging/registration-token-not-registered' ||
        err?.code === 'messaging/invalid-registration-token') {
      await db.collection('fcm_tokens').doc(userId).collection('tokens').doc(orderedEntries[i].docId).delete().catch(() => {});
      await db.collection('fcm_devices').doc(orderedEntries[i].docId).delete().catch(() => {});
    }
  }
  // One line per push so delivery problems are visible in the Render log (no tokens printed).
  const line = `[push] ${data?.type || 'message'} to ${userId}: devices=${tokenEntries.length}` + (androidEntries.length ? ` (android=${androidEntries.length})` : '') + ` sent=${response.successCount} failed=${response.failureCount}` + (errors.length ? ` errors=${[...new Set(errors)].join(',')}` : '');
  (response.failureCount ? console.warn : console.log)(line);
  return { devices: tokenEntries.length, sent: response.successCount, failed: response.failureCount, errors: [...new Set(errors)] };
}

/*
 * One account per device. A push token identifies a browser on a device, not a person:
 * when a phone or laptop signs into a different account, the device must stop receiving
 * the previous account's calls and messages (an old local copy kept ringing for another
 * account). fcm_devices/{tokenId} records who currently owns each device (server-only).
 */
const FCM_TOKEN_PATTERN = /^[A-Za-z0-9_:\-]{20,4096}$/;
const fcmTokenId = (token) => crypto.createHash('sha256').update(token).digest('hex');

app.post('/fcm/register', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const token = String(req.body?.token || '');
  if (!FCM_TOKEN_PATTERN.test(token)) return res.status(400).json({ success: false, error: 'Invalid token.' });
  const platform = req.body?.platform === 'android' ? 'android' : 'web';
  if (!rateLimit(`fcm-register:${uid}`, 30, 10 * 60 * 1000)) {
    return res.status(429).json({ success: false, error: 'Too many requests.' });
  }
  try {
    const id = fcmTokenId(token);
    const deviceRef = db.collection('fcm_devices').doc(id);
    const device = await deviceRef.get();
    const previousOwner = device.exists ? (device.data() || {}).uid : null;
    if (previousOwner && previousOwner !== uid) {
      await db.collection('fcm_tokens').doc(previousOwner).collection('tokens').doc(id).delete().catch(err => { if (err.code !== 5) throw err; });
      console.log(`[push] device moved from ${previousOwner} to ${uid}`);
    }
    const now = admin.firestore.FieldValue.serverTimestamp();
    await db.collection('fcm_tokens').doc(uid).collection('tokens').doc(id).set({ token, platform, updatedAt: now }, { merge: true });
    await deviceRef.set({ uid, updatedAt: now });
    return res.json({ success: true, movedFromAnotherAccount: Boolean(previousOwner && previousOwner !== uid) });
  } catch (err) {
    console.error('FCM register error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not register this device.' });
  }
});

// Signing out: this device stops receiving the account's calls and messages.
app.post('/fcm/unregister', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const token = String(req.body?.token || '');
  if (!FCM_TOKEN_PATTERN.test(token)) return res.status(400).json({ success: false, error: 'Invalid token.' });
  try {
    const id = fcmTokenId(token);
    await db.collection('fcm_tokens').doc(uid).collection('tokens').doc(id).delete().catch(err => { if (err.code !== 5) throw err; });
    const deviceRef = db.collection('fcm_devices').doc(id);
    const device = await deviceRef.get();
    if (device.exists && (device.data() || {}).uid === uid) await deviceRef.delete();
    return res.json({ success: true });
  } catch (err) {
    console.error('FCM unregister error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not unregister this device.' });
  }
});

app.post('/fcm/new-match', requireAuth, async (req, res) => {
  const matchedUserId = String(req.body?.matchedUserId || '');
  if (!matchedUserId || matchedUserId === req.user.uid) {
    return res.status(400).json({ error: 'A valid matchedUserId is required.' });
  }
  if (!rateLimit(`fcm-match:${req.user.uid}`, 20, 60 * 1000)) {
    return res.status(429).json({ error: 'Too many notification requests.' });
  }

  try {
    const matchId = [req.user.uid, matchedUserId].sort().join('_');
    const [matchDoc, matchedUserDoc] = await Promise.all([
      db.collection('matches').doc(matchId).get(),
      db.collection('users').doc(matchedUserId).get()
    ]);
    const users = matchDoc.data()?.users;
    if (!matchDoc.exists || !Array.isArray(users) || !users.includes(req.user.uid) || !users.includes(matchedUserId)) {
      return res.status(403).json({ error: 'You are not part of this match.' });
    }

    const matchedUserName = memberName(matchedUserDoc.data()?.displayName || matchedUserDoc.data()?.name, 'someone');
    await Promise.all([
      sendPushToUser(req.user.uid, {
        title: '💕 New Match!',
        body: `You matched with ${String(matchedUserName).slice(0, 80)}! Say hello.`,
        data: { type: 'new_match', matchId: matchedUserId }
      }),
      sendPushToUser(matchedUserId, {
        title: '💕 New Match!',
        body: 'Someone liked you back! You have a new match.',
        data: { type: 'new_match', matchId: req.user.uid }
      })
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error('New-match push error:', err.message);
    res.status(500).json({ error: 'Could not send match notification.' });
  }
});

// The app retries a message notification until it gets through (weak networks). The same message
// (sender, chat, message id) is only ever notified once.
const _notifiedMessages = new Map();
function alreadyNotified(key) {
  const now = Date.now();
  if (_notifiedMessages.size > 5000) for (const [k, t] of _notifiedMessages) if (now - t > 30 * 60 * 1000) _notifiedMessages.delete(k);
  if (_notifiedMessages.has(key)) return true;
  _notifiedMessages.set(key, now);
  return false;
}

app.post('/fcm/new-message', requireAuth, async (req, res) => {
  const { toUserId, fromUserName, messageText, matchId, msgId } = req.body || {};
  if (!toUserId || !matchId) return res.status(400).json({ error: 'toUserId and matchId are required.' });
  const dedupeKey = msgId ? `${req.user.uid}:${matchId}:${String(msgId).slice(0, 64)}` : '';
  if (dedupeKey && _notifiedMessages.has(dedupeKey)) return res.json({ success: true, duplicate: true });
  if (!rateLimit(`fcm-message:${req.user.uid}`, 60, 60 * 1000)) {
    return res.status(429).json({ error: 'Too many notification requests.' });
  }
  try {
    const partnerId = String(toUserId);
    await assertActiveMatchAccess(req.user.uid, partnerId, matchId);
    const senderDoc = await db.collection('users').doc(req.user.uid).get();
    const senderName = memberName(senderDoc.data()?.displayName || senderDoc.data()?.name, 'Your match');
    const preview = req.body?.messageText ? String(messageText).slice(0, 60) : '📷 Photo';
    if (dedupeKey && alreadyNotified(dedupeKey)) return res.json({ success: true, duplicate: true });
    await sendPushToUser(partnerId, {
      title: `💬 ${String(senderName).slice(0, 80)}`,
      body: preview,
      data: {
        type: 'new_message', matchId: String(matchId), fromUserId: req.user.uid,
        ...(await chatMutedFor(partnerId, req.user.uid) ? { silent: '1' } : {}),
        // Lets the notification's Reply / Mark as read buttons act for the recipient, in this chat only.
        actionToken: makePushActionToken(partnerId, String(matchId))
      }
    });
    return res.json({ success: true });
  } catch (err) {
    if (dedupeKey) _notifiedMessages.delete(dedupeKey); // let the app's retry try again
    console.error('Message push error:', err.message);
    return res.status(500).json({ error: 'Could not send message notification.' });
  }
});

// ---------- Reply / Mark as read from a notification ----------
// The phone has no sign-in of its own outside the app, so each message notification carries a
// token the server signed: "this person may reply in, or mark read, this one chat", valid 7 days.
const PUSH_ACTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PUSH_ACTION_SECRET = (process.env.PUSH_ACTION_SECRET || '').trim()
  || (serviceAccount && serviceAccount.private_key
    ? crypto.createHash('sha256').update('hookme-push-action:' + serviceAccount.private_key).digest('hex')
    : crypto.randomBytes(32).toString('hex')); // no credentials (tests): tokens last until a restart
function _b64url(buf) { return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function makePushActionToken(uid, matchId, now = Date.now()) {
  const body = _b64url(JSON.stringify({ u: String(uid), m: String(matchId), e: now + PUSH_ACTION_TTL_MS }));
  const sig = _b64url(crypto.createHmac('sha256', PUSH_ACTION_SECRET).update(body).digest());
  return body + '.' + sig;
}
function readPushActionToken(token, now = Date.now()) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig || body.length > 600) return null;
  const want = _b64url(crypto.createHmac('sha256', PUSH_ACTION_SECRET).update(body).digest());
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  try {
    const p = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (!p || typeof p.u !== 'string' || typeof p.m !== 'string' || !(p.e > now)) return null;
    const users = p.m.split('_');
    if (users.length !== 2 || !users.includes(p.u)) return null;
    return { uid: p.u, matchId: p.m, partnerId: users.find(x => x !== p.u) || '' };
  } catch (_) { return null; }
}

// Privacy: someone with read receipts off never sends "read" (WhatsApp rule).
async function readReceiptsOn(uid) {
  try { const d = await db.collection('users').doc(uid).get(); return (d.data()?.privacy || {}).readReceipts !== false; }
  catch (_) { return true; }
}

// Two grey ticks: the other person's messages reached this person's phone.
async function markMatchDeliveredFor(uid, matchId) {
  const snap = await db.collection('matches').doc(matchId).collection('messages').where('read', '==', false).limit(200).get();
  const fresh = snap.docs.filter(d => { const m = d.data() || {}; return m.sender !== uid && !m.deliveredAt; });
  if (!fresh.length) return 0;
  const batch = db.batch();
  const ts = admin.firestore.FieldValue.serverTimestamp();
  fresh.forEach(d => batch.update(d.ref, { deliveredAt: ts }));
  await batch.commit();
  return fresh.length;
}

async function markMatchReadFor(uid, matchId) {
  if (!(await readReceiptsOn(uid))) return markMatchDeliveredFor(uid, matchId).then(() => 0);
  const snap = await db.collection('matches').doc(matchId).collection('messages').where('read', '==', false).limit(200).get();
  const theirs = snap.docs.filter(d => (d.data() || {}).sender !== uid);
  if (!theirs.length) return 0;
  const batch = db.batch();
  const ts = admin.firestore.FieldValue.serverTimestamp();
  theirs.forEach(d => batch.update(d.ref, { read: true, readAt: ts }));
  await batch.commit();
  return theirs.length;
}

app.post('/push/read', async (req, res) => {
  const t = readPushActionToken(req.body?.token);
  if (!t) return res.status(401).json({ success: false, error: 'This notification has expired. Open the app.' });
  if (!rateLimit(`push-read:${t.uid}`, 60, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    await assertActiveMatchAccess(t.uid, t.partnerId, t.matchId);
    const marked = await markMatchReadFor(t.uid, t.matchId);
    return res.json({ success: true, marked });
  } catch (err) {
    if (err.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    console.error('Push read error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not mark as read.' });
  }
});

// The Android app calls this the moment a message notification arrives (app open or closed).
app.post('/push/delivered', async (req, res) => {
  const t = readPushActionToken(req.body?.token);
  if (!t) return res.status(401).json({ success: false, error: 'Expired.' });
  if (!rateLimit(`push-delivered:${t.uid}`, 120, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    await assertActiveMatchAccess(t.uid, t.partnerId, t.matchId);
    return res.json({ success: true, marked: await markMatchDeliveredFor(t.uid, t.matchId) });
  } catch (err) {
    if (err.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    console.error('Push delivered error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not update.' });
  }
});

// The app (web or Android) reports messages it has received, a few chats at a time.
app.post('/messages/delivered', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const ids = Array.isArray(req.body?.matchIds) ? [...new Set(req.body.matchIds.map(String))].slice(0, 20) : [];
  if (!ids.length) return res.status(400).json({ success: false, error: 'matchIds is required.' });
  if (!rateLimit(`msg-delivered:${uid}`, 60, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  let marked = 0;
  for (const matchId of ids) {
    const users = matchId.split('_');
    if (users.length !== 2 || !users.includes(uid)) continue;
    try {
      await assertActiveMatchAccess(uid, users.find(x => x !== uid), matchId);
      marked += await markMatchDeliveredFor(uid, matchId);
    } catch (err) {
      if (err.code !== 'MATCH_ACCESS_DENIED') console.warn('Delivered update failed:', err.message);
    }
  }
  return res.json({ success: true, marked });
});

// Muted chats (users/{uid}.mutedChats: { partnerUid: untilMs, or -1 for always }). Set in the
// app or from a notification's Mute button. A muted chat's messages still arrive, silently.
async function chatMutedFor(uid, partnerId) {
  try {
    const m = ((await db.collection('users').doc(uid).get()).data() || {}).mutedChats || {};
    const until = Number(m[partnerId] || 0);
    return until === -1 || until > Date.now();
  } catch (_) { return false; }
}

const PUSH_MUTE_HOURS = 8; // like WhatsApp's quickest mute
app.post('/push/mute', async (req, res) => {
  const t = readPushActionToken(req.body?.token);
  if (!t) return res.status(401).json({ success: false, error: 'This notification has expired. Open the app.' });
  if (!rateLimit(`push-mute:${t.uid}`, 30, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const until = Date.now() + PUSH_MUTE_HOURS * 3600 * 1000;
    await db.collection('users').doc(t.uid).set({ mutedChats: { [t.partnerId]: until } }, { merge: true });
    return res.json({ success: true, until });
  } catch (err) {
    console.error('Push mute error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not mute.' });
  }
});

// Decline on the phone's own call screen (the app may be closed): the caller sees "declined"
// at once instead of ringing on.
app.post('/push/call-decline', async (req, res) => {
  const t = readPushActionToken(req.body?.token);
  if (!t) return res.status(401).json({ success: false, error: 'Expired.' });
  const callId = String(req.body?.callId || '');
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(callId)) return res.status(400).json({ success: false, error: 'Invalid call.' });
  if (!rateLimit(`push-call-decline:${t.uid}`, 30, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const ref = db.collection('matches').doc(t.matchId).collection('calls').doc(callId);
    const snap = await ref.get();
    const c = snap.exists ? snap.data() || {} : null;
    if (!c || c.calleeId !== t.uid) return res.status(404).json({ success: false, error: 'Not found.' });
    if (c.status !== 'ringing') return res.json({ success: true, status: c.status });
    await ref.set({ status: 'declined', endedAt: admin.firestore.FieldValue.serverTimestamp(), declinedFrom: 'phone' }, { merge: true });
    return res.json({ success: true, status: 'declined' });
  } catch (err) {
    console.error('Call decline error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not decline.' });
  }
});

app.post('/push/reply', async (req, res) => {
  const t = readPushActionToken(req.body?.token);
  if (!t) return res.status(401).json({ success: false, error: 'This notification has expired. Open the app.' });
  const text = String(req.body?.text || '').replace(/\r\n/g, '\n').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ success: false, error: 'Type a message.' });
  if (!rateLimit(`push-reply:${t.uid}`, 30, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many messages. Slow down a little.' });
  try {
    const matchSnap = await assertActiveMatchAccess(t.uid, t.partnerId, t.matchId);
    if (matchSnap.data()?.blocked === true) return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    // The same limits as in the app: a suspended member can't write (a notification from before the
    // suspension still has its Reply box), nor can one without a badge to someone who only takes
    // messages from verified people.
    const [me, them] = await Promise.all([db.collection('users').doc(t.uid).get(), db.collection('users').doc(t.partnerId).get()]);
    if ((me.data() || {}).suspended === true && !(await endSuspensionIfOver(t.uid))) {
      return res.status(403).json({ success: false, code: 'account_restricted', error: 'Your account is suspended. Open the app to see why.' });
    }
    if (((them.data() || {}).privacy || {}).onlyVerified === true && (me.data() || {}).isVerified !== true) {
      return res.status(403).json({ success: false, error: 'They only get messages from verified people. Open the app to verify your photo.' });
    }
    const ts = admin.firestore.FieldValue.serverTimestamp();
    // Same shape as a message sent in the app (firebase-config.js sendRealtimeMessage).
    await db.collection('matches').doc(t.matchId).collection('messages').add({
      sender: t.uid, text, isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: false,
      duration: '', read: false, timestamp: ts, sentFrom: 'notification'
    });
    await db.collection('matches').doc(t.matchId).set({ lastMessage: text.slice(0, 200), lastSender: t.uid, lastUpdated: ts }, { merge: true });
    // Replying means you've seen theirs, like WhatsApp.
    await markMatchReadFor(t.uid, t.matchId).catch(() => {});
    const myName = memberName(me.data()?.displayName || me.data()?.name, 'Your match');
    await sendPushToUser(t.partnerId, {
      title: `💬 ${String(myName).slice(0, 80)}`,
      body: text.slice(0, 60),
      data: { type: 'new_message', matchId: t.matchId, fromUserId: t.uid, actionToken: makePushActionToken(t.partnerId, t.matchId), ...(await chatMutedFor(t.partnerId, t.uid) ? { silent: '1' } : {}) }
    }).catch(err => console.warn('Reply push failed:', err.message));
    return res.json({ success: true });
  } catch (err) {
    if (err.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    console.error('Push reply error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not send. Open the app to try again.' });
  }
});

// ---------- View once photos and videos ----------
// The media link is never put in the chat. It lives in view_once/{id} (server-only); the
// recipient asks for it once, it's marked opened, and the file is deleted shortly after.
// If the recipient reports the sender, recent view-once media is kept as evidence.
const VIEW_ONCE_TTL_MS = 14 * 24 * 3600 * 1000;      // unopened ones expire, like WhatsApp
const VIEW_ONCE_GRACE_MS = 10 * 60 * 1000;           // time to load and watch after opening
const VIEW_ONCE_EVIDENCE_MS = 30 * 24 * 3600 * 1000; // reported: kept for the safety team

function viewOnceMediaUrl(value) {
  const v = String(value || '').trim();
  let url;
  try { url = new URL(v); } catch (_) { return ''; }
  if (url.protocol !== 'https:' || v.length > 2048) return '';
  const ownCloudinary = CLOUDINARY && url.hostname === 'res.cloudinary.com'
    && /^\/[^/]+\/(image|video)\/upload\//.test(url.pathname) && url.pathname.startsWith(`/${CLOUDINARY.cloud}/`);
  const firebase = url.hostname === 'firebasestorage.googleapis.com';
  return ownCloudinary || firebase ? v : '';
}

// Delete one hosted file (Cloudinary or Firebase Storage). Best effort.
async function deleteHostedMedia(rawUrl) {
  const v = String(rawUrl || '');
  try {
    if (CLOUDINARY && v.startsWith(`https://res.cloudinary.com/${CLOUDINARY.cloud}/`)) {
      const m = v.match(/\/(image|video)\/upload\/(?:[^/]+\/)*?v\d+\/(.+?)(\.[a-z0-9]+)?$/i);
      if (!m) return;
      const auth = 'Basic ' + Buffer.from(`${CLOUDINARY.key}:${CLOUDINARY.secret}`).toString('base64');
      await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/resources/${m[1]}/upload?public_ids[]=${encodeURIComponent(m[2])}&invalidate=true`,
        { method: 'DELETE', headers: { Authorization: auth } });
    } else if (v.startsWith('https://firebasestorage.googleapis.com/')) {
      const m = v.match(/\/o\/([^?]+)/);
      if (m) await getStorageBucket().file(decodeURIComponent(m[1])).delete().catch(() => {});
    }
  } catch (err) { console.warn('view-once delete failed:', err.message); }
}

const msOf = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : (typeof t === 'number' ? t : 0));

// Deletes opened (after the grace time), expired and no-longer-needed evidence files.
let _viewOnceSweepAt = 0;
async function sweepViewOnce(force = false) {
  const now = Date.now();
  if (!force && now - _viewOnceSweepAt < 10 * 60 * 1000) return 0;
  _viewOnceSweepAt = now;
  let removed = 0;
  const snap = await db.collection('view_once').where('purged', '==', false).limit(300).get().catch(() => ({ docs: [] }));
  for (const d of snap.docs) {
    const v = d.data() || {};
    const reportedAt = msOf(v.reportedAt) || Number(v.reportedAtMs) || 0;
    const openedAt = Number(v.openedAtMs) || 0;
    const due = reportedAt
      ? now - reportedAt > VIEW_ONCE_EVIDENCE_MS
      : (openedAt ? now - openedAt > VIEW_ONCE_GRACE_MS : now > (Number(v.expiresAtMs) || 0));
    if (!due) continue;
    await deleteHostedMedia(v.url);
    await d.ref.set({ purged: true, url: '', purgedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    if (!v.opened && v.matchId && v.messageId) {
      await db.collection('matches').doc(v.matchId).collection('messages').doc(v.messageId)
        .set({ viewOnceExpired: true }, { merge: true }).catch(() => {});
    }
    removed++;
  }
  return removed;
}
setInterval(() => { sweepViewOnce(true).catch(() => {}); }, 30 * 60 * 1000).unref?.();

// Sender: the file is uploaded as usual, then registered here, which also posts the message.
app.post('/viewonce/send', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const partnerId = String(req.body?.toUserId || '');
  const matchId = [uid, partnerId].sort().join('_');
  const url = viewOnceMediaUrl(req.body?.url);
  const kind = req.body?.kind === 'video' ? 'video' : 'image';
  const localId = String(req.body?.localId || '').slice(0, 80);
  if (!partnerId || partnerId === uid || !url) return res.status(400).json({ success: false, error: 'Invalid view once message.' });
  if (!rateLimit(`viewonce-send:${uid}`, 30, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many messages. Please wait a moment.' });
  try {
    const matchSnap = await assertActiveMatchAccess(uid, partnerId, matchId);
    if (matchSnap.data()?.blocked === true) return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    const ts = admin.firestore.FieldValue.serverTimestamp();
    const voRef = db.collection('view_once').doc();
    const msgRef = db.collection('matches').doc(matchId).collection('messages').doc();
    await voRef.set({ matchId, messageId: msgRef.id, sender: uid, recipient: partnerId, url, kind,
      opened: false, purged: false, createdAt: ts, createdAtMs: Date.now(), expiresAtMs: Date.now() + VIEW_ONCE_TTL_MS });
    await msgRef.set({ sender: uid, text: '', isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: kind === 'video',
      duration: '', read: false, timestamp: ts, viewOnce: true, viewOnceId: voRef.id, viewOnceKind: kind, ...(localId ? { localId } : {}) });
    const preview = kind === 'video' ? '📹 Video (view once)' : '📷 Photo (view once)';
    await db.collection('matches').doc(matchId).set({ lastMessage: preview, lastSender: uid, lastUpdated: ts }, { merge: true });
    const me = await db.collection('users').doc(uid).get();
    const myName = memberName(me.data()?.displayName || me.data()?.name, 'Your match');
    await sendPushToUser(partnerId, {
      title: `💬 ${String(myName).slice(0, 80)}`, body: preview,
      data: { type: 'new_message', matchId, fromUserId: uid, actionToken: makePushActionToken(partnerId, matchId), ...(await chatMutedFor(partnerId, uid) ? { silent: '1' } : {}) }
    }).catch(err => console.warn('view once push failed:', err.message));
    sweepViewOnce().catch(() => {});
    return res.json({ success: true, id: voRef.id, messageId: msgRef.id });
  } catch (err) {
    if (err.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    console.error('view once send error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not send. Please try again.' });
  }
});

// Recipient: open it, once. Returns the link; after this nobody can open it again.
app.post('/viewonce/open', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const id = String(req.body?.id || '');
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) return res.status(400).json({ success: false, error: 'Invalid request.' });
  if (!rateLimit(`viewonce-open:${uid}`, 60, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const ref = db.collection('view_once').doc(id);
    let out = null;
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const v = snap.exists ? snap.data() || {} : null;
      if (!v || v.recipient !== uid) { out = { status: 404, error: 'Not available.' }; return; }
      if (v.opened) { out = { status: 410, error: 'Already opened.' }; return; }
      if (v.purged || Date.now() > (Number(v.expiresAtMs) || 0)) { out = { status: 410, error: 'This expired.' }; return; }
      tx.set(ref, { opened: true, openedAt: admin.firestore.FieldValue.serverTimestamp(), openedAtMs: Date.now() }, { merge: true });
      out = { ok: true, url: v.url, kind: v.kind, matchId: v.matchId, messageId: v.messageId, sender: v.sender };
    });
    if (!out.ok) return res.status(out.status).json({ success: false, error: out.error });
    await assertActiveMatchAccess(uid, out.sender, out.matchId).catch(() => { out.blocked = true; });
    if (out.blocked) return res.status(403).json({ success: false, error: 'This chat is no longer available.' });
    const ts = admin.firestore.FieldValue.serverTimestamp();
    const receipts = await readReceiptsOn(uid);
    await db.collection('matches').doc(out.matchId).collection('messages').doc(out.messageId)
      .set({ viewOnceOpened: true, ...(receipts ? { read: true, readAt: ts } : {}), deliveredAt: ts }, { merge: true }).catch(() => {});
    return res.json({ success: true, url: out.url, kind: out.kind });
  } catch (err) {
    console.error('view once open error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not open. Please try again.' });
  }
});

// Keep recent view-once media from this person to the reporter as evidence for the safety team.
async function keepViewOnceEvidence(reporterId, reportedUserId) {
  const snap = await db.collection('view_once').where('recipient', '==', reporterId).limit(200).get().catch(() => ({ docs: [] }));
  const since = Date.now() - VIEW_ONCE_TTL_MS;
  const kept = [];
  for (const d of snap.docs) {
    const v = d.data() || {};
    if (v.sender !== reportedUserId || v.purged || !v.url || (Number(v.createdAtMs) || 0) < since) continue;
    await d.ref.set({ reportedAt: admin.firestore.FieldValue.serverTimestamp(), reportedAtMs: Date.now() }, { merge: true });
    kept.push({ kind: v.kind === 'video' ? 'video' : 'image', url: v.url, sentAtMs: Number(v.createdAtMs) || null });
  }
  return kept.slice(0, 10);
}

// The caller's photo for the phone's ringing screen. A profile's first photo field can hold a
// picture still being uploaded (a data: link) or nothing, while a later one is a web link: use
// the first web link of image, avatar and photos (strings or { url }), then the public profile,
// then the sign-in account's photo. Before, a non-web first field meant no photo at all.
function firstWebPhoto(d) {
  if (!d) return '';
  const list = [d.image, d.avatar, ...(Array.isArray(d.photos) ? d.photos : []), d.photoURL];
  for (const v of list) {
    const raw = String((v && typeof v === 'object' ? (v.url || v.secure_url) : v) || '');
    if (/^https:\/\//.test(raw) && raw.length <= 1500) return raw;
  }
  return '';
}
function callerPhotoUrl(d) {
  const raw = firstWebPhoto(d);
  if (!raw) return '';
  // Our Cloudinary: ask for a 320px square around the face.
  return raw.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/)/, '$1c_fill,g_face,w_320,h_320,q_auto,f_jpg/$2');
}
async function callerPhotoFor(uid, userData) {
  let url = callerPhotoUrl(userData);
  if (url) return url;
  try {
    const pub = await db.collection('public_profiles').doc(uid).get();
    url = callerPhotoUrl(pub.exists ? pub.data() : null);
    if (url) return url;
  } catch (_) {}
  try { url = callerPhotoUrl({ photoURL: (await admin.auth().getUser(uid)).photoURL }); } catch (_) {}
  return url || '';
}

/*
 * Can a call reach this person at all? With no push device (signed out everywhere, or never
 * allowed notifications) the only way it rings is the app being open somewhere. Their presence
 * record says that: signedIn is false once they log out, and the app writes a heartbeat while
 * open. Hidden presence (last seen set to nobody) tells us nothing, so it counts as reachable,
 * as before. Without this, a call to a logged-out account rang for 45 seconds with no one there.
 */
const CALL_PRESENCE_ONLINE_MS = 3.5 * 60 * 1000;   // same window as "Active now" in the app
const CALL_PRESENCE_RECENT_MS = 10 * 60 * 1000;    // app open in a background tab
const presenceMillis = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : (typeof v === 'number' ? v : 0));
async function callReachableWithoutPush(uid) {
  let p = null;
  try {
    const snap = await db.collection('presence').doc(uid).get();
    p = snap.exists ? (snap.data() || {}) : null;
  } catch (_) { return true; } // can't tell: keep ringing as before
  if (!p) return false;
  if (p.signedIn === false) return false;
  if (p.hidden) return true;
  const last = Math.max(presenceMillis(p.lastSeen), presenceMillis(p.updatedAt));
  if (!last) return false;
  const age = Date.now() - last;
  if (p.isOnline && age < CALL_PRESENCE_ONLINE_MS) return true;
  return age < CALL_PRESENCE_RECENT_MS;
}

// Ends a still-ringing call as unavailable, so the caller's screen says so and the other
// person's app doesn't ring later for a call nobody is waiting on.
async function endCallAsUnavailable(matchId, callId, callerId, calleeId) {
  if (!callId || !/^[A-Za-z0-9_\-]{1,200}$/.test(callId)) return;
  const ref = db.collection('matches').doc(matchId).collection('calls').doc(callId);
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const d = snap.exists ? (snap.data() || {}) : null;
      if (!d || d.status !== 'ringing' || d.callerId !== callerId || d.calleeId !== calleeId) return;
      tx.set(ref, { status: 'ended', unavailable: true, endedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    });
  } catch (err) {
    console.warn('Could not end unavailable call:', err.message);
  }
}

// Records of finished calls (connection details only; the chat keeps its own line about each call).
// They were never removed, and the app watches only the first few calls to a person: once those
// were all old ones, a new call no longer rang in an open app or on the website.
const OLD_CALL_MS = 24 * 3600 * 1000;
async function deleteOldCalls(calleeId, currentCallId = '', now = Date.now()) {
  const snap = await db.collectionGroup('calls').where('calleeId', '==', calleeId).limit(60).get();
  const old = snap.docs.filter(d => {
    const at = d.data()?.createdAt;
    const ms = at && typeof at.toMillis === 'function' ? at.toMillis() : (Number(String(d.id).split('_').pop()) || 0);
    return ms > 0 && now - ms > OLD_CALL_MS && d.id !== currentCallId;
  });
  for (const d of old) await deleteDocumentTree(d.ref);
  return old.length;
}

app.post('/fcm/incoming-call', requireAuth, async (req, res) => {
  if (!(await persistentRateLimit('call-push:' + req.user.uid, 20, 10 * 60 * 1000))) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const { toUserId, callType, callId, matchId } = req.body || {};
  if (!toUserId || !matchId) return res.status(400).json({ error: 'toUserId and matchId are required.' });
  try {
    const partnerId = String(toUserId);
    await assertActiveMatchAccess(req.user.uid, partnerId, matchId);
    const callerDoc = await db.collection('users').doc(req.user.uid).get();
    const callerName = memberName(callerDoc.data()?.displayName || callerDoc.data()?.name, 'Your match');
    const isVideo = callType === 'video';
    const title = `${isVideo ? '📹 Incoming Video Call' : '📞 Incoming Voice Call'}`;
    const body = `${callerName} is calling you... Tap to answer!`;

    const pushResult = await sendPushToUser(partnerId, {
      title,
      body,
      data: {
        type: 'incoming_call',
        callType: String(callType || 'audio'),
        callId: String(callId || ''),
        matchId: String(matchId),
        callerId: req.user.uid,
        callerName: String(callerName),
        // A small copy of their main photo for the phone's incoming-call screen.
        callerPhoto: await callerPhotoFor(req.user.uid, callerDoc.data()),
        // Lets Decline on the phone's call screen reach the caller even with the app closed.
        actionToken: makePushActionToken(partnerId, String(matchId))
      }
    });
    const devices = pushResult?.devices || 0;
    const delivered = (pushResult?.sent || 0) > 0;
    // Nowhere to ring: no device took the push and the app isn't open anywhere (for example
    // they logged out). End the call now as unavailable instead of ringing for nothing.
    const reachable = delivered || (await callReachableWithoutPush(partnerId));
    if (!reachable) {
      await endCallAsUnavailable(String(matchId), String(callId || ''), req.user.uid, partnerId);
      console.log(`[call] ${req.user.uid} -> ${partnerId}: unavailable (no device, not signed in or app not open)`);
    }
    res.json({ success: true, devices, delivered, reachable });
    deleteOldCalls(partnerId, String(callId || '')).catch(err => console.warn('Old call cleanup failed:', err.message));
    return;
  } catch (err) {
    console.error('Call push error:', err.message);
    return res.status(500).json({ error: 'Could not send call notification.' });
  }
});

app.post('/fcm/call-ended', requireAuth, async (req, res) => {
  if (!rateLimit('call-ended:' + req.user.uid, 40, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const { toUserId, callId } = req.body || {};
  if (!toUserId) return res.status(400).json({ error: 'toUserId is required.' });
  try {
    const partnerId = String(toUserId);
    if (!callId) return res.status(400).json({ error: 'callId is required.' });
    // Straight to this match: looking through the first 50 left the other phone ringing for
    // anyone with more matches than that.
    try { await assertActiveMatchAccess(req.user.uid, partnerId, [req.user.uid, partnerId].sort().join('_')); }
    catch (err) {
      if (err.code === 'MATCH_ACCESS_DENIED') return res.status(403).json({ error: 'You are not in an active match with this user.' });
      throw err;
    }
    await sendPushToUser(partnerId, {
      title: 'Call Ended',
      body: 'The call was ended or missed.',
      data: {
        type: 'call_ended',
        callId: String(callId || '')
      }
    });
    return res.json({ success: true });
  } catch (err) {
    return res.json({ success: false });
  }
});

app.post('/stories/cleanup', async (req, res) => {
  if (!rateLimit('cleanup:' + req.ip, 10, 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  // Fail closed: with CLEANUP_SECRET unset, an empty header must not match.
  const providedSecret = Buffer.from(String(req.headers['x-cleanup-secret'] || ''));
  const expectedSecret = Buffer.from(CLEANUP_SECRET);
  if (!CLEANUP_SECRET || providedSecret.length !== expectedSecret.length ||
      !crypto.timingSafeEqual(providedSecret, expectedSecret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const now = admin.firestore.Timestamp.now();
    // Security records older than 30 days. This replaces a Firestore TTL policy, which
    // needs billing enabled on the project; the scheduled job runs twice an hour.
    let securityDeleted = 0;
    for (const col of ['security_events', 'security_alerts', 'play_notifications']) {
      const old = await db.collection(col).where('expiresAt', '<=', now).limit(400).get();
      if (!old.empty) {
        const b = db.batch();
        old.docs.forEach(doc => b.delete(doc.ref));
        await b.commit();
        securityDeleted += old.size;
      }
    }
    const snap = await db.collection('stories').where('expiresAt', '<=', now).limit(100).get();
    if (snap.empty) return res.json({ success: true, deleted: 0, securityDeleted });
    const bucket = getStorageBucket();
    await Promise.all(snap.docs.map(async doc => {
      const storagePath = String(doc.data()?.storagePath || '');
      if (storagePath) {
        await bucket.file(storagePath).delete({ ignoreNotFound: true }).catch(err => {
          console.warn('Story media cleanup warning:', err.message);
        });
      }
    }));

    const batch = db.batch();
    snap.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    return res.json({ success: true, deleted: snap.size, securityDeleted });
  } catch (err) {
    console.error('Story cleanup error:', err.message);
    return res.status(500).json({ error: 'Cleanup failed.' });
  }
});

app.get('/turn/credentials', requireAuth, async (_req, res) => {
  if (!(await persistentRateLimit('turn:' + _req.user.uid, 30, 10 * 60 * 1000))) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const fallbackServers = [
    { urls: "stun:stun.relay.metered.ca:80" },
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ];
  if (!METERED_API_KEY || !METERED_DOMAIN) {
    return res.json(fallbackServers);
  }
  try {
    const response = await fetch(`https://${METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(METERED_API_KEY)}`);
    if (!response.ok) throw new Error(`Metered returned ${response.status}`);
    const servers = await response.json();
    if (!Array.isArray(servers) || !servers.some(sv => [].concat(sv.urls || sv.url || []).some(u => /^turns?:/i.test(u)))) {
      throw new Error('Metered response contained no TURN relay servers');
    }
    res.json(servers);
  } catch (err) {
    // Without a relay, calls between different networks connect but carry no audio or video.
    console.error('TURN credentials unavailable, serving STUN only:', err.message);
    return res.json(fallbackServers);
  }
});

/*
 * Answering a call through this server. From a phone that has only just opened the app, each
 * Firestore transaction (read, then write) took 2.5 to 3.5 s; this server sits next to
 * Firestore, so the same check-and-write is one short request from the phone. The phone falls
 * back to Firestore itself if this server can't be reached.
 * The body is plain text (JSON inside, with the sign-in token) so the browser sends it
 * straight away, without first asking the server whether it may (a CORS preflight).
 */
const callRequestBody = [
  express.text({ type: 'text/plain', limit: '64kb' }),
  (req, res, next) => {
    if (typeof req.body === 'string') {
      try { req.body = JSON.parse(req.body); } catch (_) { return res.status(400).json({ error: 'Bad request.' }); }
    }
    const token = req.body && typeof req.body.idToken === 'string' ? req.body.idToken : '';
    if (token && !req.headers.authorization) req.headers.authorization = 'Bearer ' + token;
    next();
  },
  requireAuth
];

const CALL_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
// The call, if this person is its callee in an active, unblocked match; otherwise null.
async function calleeCallRef(uid, body) {
  const matchId = String((body && body.matchId) || '');
  const callId = String((body && body.callId) || '');
  if (!CALL_ID_RE.test(matchId) || !CALL_ID_RE.test(callId)) return null;
  const parts = matchId.split('_');
  if (parts.length !== 2 || parts[0] === parts[1] || !parts.includes(uid)) return null;
  const partnerId = parts[0] === uid ? parts[1] : parts[0];
  try { await assertActiveMatchAccess(uid, partnerId, matchId); } catch (_) { return null; }
  return db.collection('matches').doc(matchId).collection('calls').doc(callId);
}

// Take a ringing call ("connecting"), so no other device answers it and the caller stops its
// ring timer. Answers { taken, call } where call is the call document (with the offer).
app.post('/calls/claim', callRequestBody, async (req, res) => {
  const uid = req.user.uid;
  if (!rateLimit('call-answer:' + uid, 60, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  const ref = await calleeCallRef(uid, req.body);
  if (!ref) return res.status(403).json({ error: 'Not your call.' });
  const claimToken = String(req.body.claimToken || '').slice(0, 64);
  try {
    const out = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { taken: false, status: 'gone' };
      const d = snap.data() || {};
      if (d.calleeId && d.calleeId !== uid) return null;
      if (d.status !== 'ringing') return { taken: false, status: String(d.status || '') };
      tx.update(ref, { status: 'connecting', answeredAt: admin.firestore.FieldValue.serverTimestamp(), ...(claimToken ? { claimedBy: claimToken } : {}) });
      const call = {};
      for (const k of ['offer', 'type', 'callType', 'callerId', 'callerName', 'calleeId']) if (d[k] !== undefined) call[k] = k === 'callerName' ? memberName(d[k], 'Your match') : d[k];
      return { taken: true, call };
    });
    if (!out) return res.status(403).json({ error: 'Not your call.' });
    return res.json(out);
  } catch (err) {
    console.error('Call claim error:', err.message);
    return res.status(500).json({ error: 'Could not take the call.' });
  }
});

// Send the answer, only while the call is still on (an ended call is never revived).
app.post('/calls/answer', callRequestBody, async (req, res) => {
  const uid = req.user.uid;
  if (!rateLimit('call-answer:' + uid, 60, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  const a = req.body && req.body.answer;
  if (!a || a.type !== 'answer' || typeof a.sdp !== 'string' || !a.sdp || a.sdp.length > 60000) return res.status(400).json({ error: 'Bad answer.' });
  const ref = await calleeCallRef(uid, req.body);
  if (!ref) return res.status(403).json({ error: 'Not your call.' });
  try {
    const out = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const d = snap.exists ? (snap.data() || {}) : {};
      if (d.calleeId && d.calleeId !== uid) return null;
      if (d.status !== 'ringing' && d.status !== 'connecting') return { ok: false, status: String(d.status || 'gone') };
      tx.update(ref, { answer: { type: 'answer', sdp: a.sdp }, status: 'active' });
      return { ok: true };
    });
    if (!out) return res.status(403).json({ error: 'Not your call.' });
    return res.json(out);
  } catch (err) {
    console.error('Call answer error:', err.message);
    return res.status(500).json({ error: 'Could not send the answer.' });
  }
});

async function deleteQueryDocs(query) {
  while (true) {
    const snap = await query.limit(450).get();
    if (snap.empty) return;
    const batch = db.batch();
    snap.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    if (snap.size < 450) return;
  }
}

async function deleteDocumentTree(ref) {
  const collections = await ref.listCollections();
  for (const collection of collections) {
    const docs = await collection.get();
    for (const doc of docs.docs) {
      await deleteDocumentTree(doc.ref);
    }
  }
  await ref.delete().catch(err => {
    if (err.code !== 5) throw err;
  });
}

async function deleteStoragePrefixes(prefixes) {
  const bucket = getStorageBucket();
  for (const prefix of prefixes) {
    let files;
    try {
      [files] = await bucket.getFiles({ prefix });
    } catch (err) {
      // 404 = the bucket itself does not exist (Storage never provisioned), so there
      // is no media to delete. Anything else is a real failure and must surface.
      if (err && err.code === 404) continue;
      throw err;
    }
    await Promise.all(files.map(file => file.delete({ ignoreNotFound: true })));
  }
}

app.post('/account/delete', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  if (!rateLimit(`account-delete:${uid}`, 3, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Account deletion already requested. Please wait.' });
  }

  try {
    // Everyone in a block with them, either way: blocking removes the match but leaves the
    // messages under it, so those chats are found here instead of among the matches below.
    const blockedPairs = (await Promise.all([
      db.collection('blocks').where('blockedBy', '==', uid).get(), db.collection('blocks').where('blockedUserId', '==', uid).get()
    ])).flatMap(s => s.docs.map(d => d.data() || {})).map(b => (b.blockedBy === uid ? b.blockedUserId : b.blockedBy)).filter(Boolean);
    for (const other of new Set(blockedPairs)) await deleteDocumentTree(db.collection('matches').doc([uid, other].sort().join('_')));
    // Remove user-owned collections and personal match trees.
    await deleteQueryDocs(db.collection('stories').where('ownerId', '==', uid));
    await deleteQueryDocs(db.collection('swipes').where('fromUserId', '==', uid));
    await deleteQueryDocs(db.collection('swipes').where('toUserId', '==', uid));
    await deleteQueryDocs(db.collection('blocks').where('blockedBy', '==', uid));
    await deleteQueryDocs(db.collection('blocks').where('blockedUserId', '==', uid));
    // Reports they made about others stay, or someone could be reported, and the record of it
    // lost, when the reporter leaves. Nothing in them says who made them any more.
    const nobody = 'deleted_' + hashForLog(uid);
    await Promise.all((await db.collection('reports').where('reportedBy', '==', uid).get()).docs
      .map(d => d.ref.set({ reportedBy: nobody, reporterId: nobody, reporterDeleted: true }, { merge: true })));
    for (const counter of ['swipe_daily', 'superlike_weekly', 'rewind_daily']) await deleteQueryDocs(db.collection(counter).where('uid', '==', uid));
    await deleteQueryDocs(db.collection('padi_notes').where('owner', '==', uid));
    await deleteQueryDocs(db.collection('padi_codes').where('uid', '==', uid));
    await deleteQueryDocs(db.collection('gist_answers').where('uid', '==', uid));
    await deleteQueryDocs(db.collection('gist_replies').where('from', '==', uid));
    await deleteQueryDocs(db.collection('gist_replies').where('to', '==', uid));
    // Their username is free again.
    await deleteQueryDocs(db.collection('usernames').where('uid', '==', uid));
    // Their phone number is free again for a new account, unless the account is banned: then
    // the number stays taken and the email is remembered (as a one-way hash), so a ban can't be
    // undone by deleting the account and signing up again.
    const deletingUser = (await db.collection('users').doc(uid).get()).data() || {};
    if (deletingUser.accountStatus === 'banned') {
      const banEmail = String(req.userRecord?.email || deletingUser.email || '').toLowerCase();
      if (banEmail) await db.collection('banned_identities').doc(banIdentityKey('email', banEmail)).set({ uid, kind: 'email', atMs: Date.now() }).catch(() => {});
      const phones = await db.collection('phone_numbers').where('uid', '==', uid).get().catch(() => ({ docs: [] }));
      await Promise.all(phones.docs.map(d => d.ref.set({ banned: true, bannedAtMs: Date.now() }, { merge: true })));
    } else {
      // A suspension still running, and recent strikes, are remembered the same way.
      await carriedStanding.remember(uid, deletingUser, req.userRecord || {});
      await deleteQueryDocs(db.collection('phone_numbers').where('uid', '==', uid));
    }
    // View once media they sent or received (files go with their Cloudinary media; records too).
    for (const field of ['sender', 'recipient']) {
      const vo = await db.collection('view_once').where(field, '==', uid).limit(500).get().catch(() => ({ docs: [] }));
      for (const d of vo.docs) {
        const v = d.data() || {};
        // Reported: the safety team still needs it. The record stays, so the usual
        // cleanup removes both when the 30 days for evidence are over.
        if (v.reportedAtMs) {
          if (field === 'sender') await keepMediaAsEvidence(v.url).catch(() => {});
          else await d.ref.set({ recipient: nobody }, { merge: true }).catch(() => {});
          continue;
        }
        await deleteHostedMedia(v.url);
        await d.ref.delete().catch(() => {});
      }
    }
    // Copies of ended chats go, and chats saved with reports are treated like the reports.
    await chatEvidence.accountDeleted(uid, nobody);
    // Reports other members made ABOUT this person are theirs, and are kept (Privacy Policy:
    // records of serious harm), so deleting an account can't erase evidence of abuse.
    await Promise.all((await db.collection('reports').where('reportedUserId', '==', uid).get()).docs
      .map(d => d.ref.set({ reportedUserDeleted: true, reportedUserName: 'Deleted account' }, { merge: true }).catch(() => {})));
    const ownTokens = await db.collection('fcm_tokens').doc(uid).collection('tokens').get();
    await Promise.all(ownTokens.docs.map(d => db.collection('fcm_devices').doc(d.id).delete().catch(() => {})));
    await deleteQueryDocs(db.collection('fcm_tokens').doc(uid).collection('tokens'));

    // Verification selfies, the referral records and the member's media on Cloudinary.
    const [verSnap, userSnapForDelete] = await Promise.all([db.collection('verifications').doc(uid).get(), db.collection('users').doc(uid).get()]);
    const ver = verSnap.exists ? verSnap.data() : {};
    const selfieUrls = [].concat(ver.frames || [], ver.selfieUrl || []).filter(Boolean);
    const myCode = userSnapForDelete.exists ? String((userSnapForDelete.data() || {}).referralCode || '') : '';
    await Promise.all([
      db.collection('verifications').doc(uid).delete().catch(() => {}),
      db.collection('verification_challenges').doc(uid).delete().catch(() => {}),
      db.collection('referrals').doc(uid).delete().catch(() => {}),
      myCode ? db.collection('referral_codes').doc(myCode).delete().catch(() => {}) : null,
      deleteCloudinaryMediaOf(uid, selfieUrls).catch(err => console.warn('Cloudinary cleanup failed:', err.message))
    ]);

    const matches = await db.collection('matches').where('users', 'array-contains', uid).get();
    const matchMediaPrefixes = matches.docs.map(match => `chat_media/${match.id}/`);
    for (const match of matches.docs) {
      await deleteDocumentTree(match.ref);
    }

    await Promise.all([
      db.collection('users').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('public_profiles').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('memberships').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('nudges').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      dateChecks.forget(uid).catch(err => { if (err.code !== 5) throw err; }),
      birthdays.forget(uid).catch(err => { if (err.code !== 5) throw err; }),
      db.collection('user_geo').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('presence').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      db.collection('voice_intros').doc(uid).delete().catch(err => { if (err.code !== 5) throw err; }),
      deleteStoragePrefixes([`stories/${uid}/`, `voicenotes/${uid}/`, `voice_intros/${uid}/`, ...matchMediaPrefixes])
    ]);

    // Delete the Auth account last so a partial cleanup can be retried safely.
    await admin.auth().deleteUser(uid);
    securityEvent('account_deleted', { req, uid });

    return res.json({ success: true });
  } catch (err) {
    console.error('Account deletion error:', err.message);
    return res.status(500).json({ error: 'Could not completely delete the account. Please contact support.' });
  }
});

/* Public profile migration — safe fields only */
app.post('/admin/migrate-public-profiles', requireAuth, requireAdmin, async (req, res) => {
  if (!rateLimit(`admin-migrate-profiles:${req.user.uid}`, 2, 10 * 60 * 1000)) {
    return res.status(429).json({ error: 'Migration already requested recently.' });
  }

  try {
    const snap = await db.collection('users').get();
    let batch = db.batch();
    let writes = 0;
    let migrated = 0;

    const commit = async () => {
      if (writes) {
        await batch.commit();
        batch = db.batch();
        writes = 0;
      }
    };

    for (const doc of snap.docs) {
      const d = doc.data() || {};
      if (!d.name && !d.displayName) continue;

      const publicRef = db.collection('public_profiles').doc(doc.id);
      batch.set(publicRef, {
        id: doc.id,
        name: d.role === 'admin' ? (d.name || d.displayName) : memberName(d.name || d.displayName, 'User'),
        displayName: d.role === 'admin' ? (d.displayName || d.name) : memberName(d.displayName || d.name, 'User'),
        searchKeys: profileSearchKeys(d.role === 'admin' ? (d.displayName || d.name) : memberName(d.displayName || d.name, 'User')),
        // Never invent an age: Discovery and search drop profiles without a real adult age.
        ...(Number.isFinite(Number(d.age)) && Number(d.age) >= 18 ? { age: Math.floor(Number(d.age)) } : {}),
        bio: String(d.bio || '').slice(0, 2000),
        gender: d.gender || '',
        interests: Array.isArray(d.interests) ? d.interests.slice(0, 30) : [],
        city: String(d.city || '').slice(0, 120),
        // No photos here: a member's own app publishes them, once the nudity check has passed them.
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      writes++;
      migrated++;
      if (writes >= 450) await commit();
    }
    await commit();

    securityEvent('admin_action', { req, detail: { action: 'migrate_public_profiles' } });
    return res.json({ success: true, migrated });
  } catch (err) {
    console.error('Public profile migration error:', err.message);
    return res.status(500).json({ error: 'Could not migrate public profiles.' });
  }
});

/* Admin moderation */
app.get('/admin/reports', requireAuth, requireAdmin, async (req, res) => {
  if (!rateLimit(`admin-reports:${req.user.uid}`, 30, 60 * 1000)) {
    return res.status(429).json({ error: 'Too many admin requests.' });
  }
  try {
    const snap = await db.collection('reports').limit(100).get();
    const statusFilter = req.query?.status ? String(req.query.status) : '';
    const reports = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(report => !statusFilter || report.status === statusFilter)
      .sort((a, b) => {
        const at = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const bt = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return bt - at;
      })
      .map(report => ({
        id: report.id,
        reportedBy: report.reportedBy || '',
        reportedUserId: report.reportedUserId || '',
        reportedUserName: report.reportedUserName || 'User',
        reason: report.reason || 'other',
        status: report.status || 'open',
        createdAt: report.createdAt?.toDate ? report.createdAt.toDate().toISOString() : null,
        reviewedAt: report.reviewedAt?.toDate ? report.reviewedAt.toDate().toISOString() : null,
        adminNote: report.adminNote || ''
      }));
    return res.json({ success: true, reports });
  } catch (err) {
    console.error('Admin report list error:', err.message);
    return res.status(500).json({ error: 'Could not load reports.' });
  }
});

// Report cases, most urgent first: hidden-automatically ones, then by priority score.
app.get('/admin/report-cases', requireAuth, requireAdmin, async (req, res) => {
  try {
    const status = String(req.query?.status || 'open');
    if (status !== 'closed') {
      // Reports filed before cases existed: build their cases now (a few at a time).
      const openReports = await db.collection('reports').where('status', '==', 'open').limit(300).get().catch(() => ({ docs: [] }));
      const targets = [...new Set(openReports.docs.map(d => (d.data() || {}).reportedUserId).filter(Boolean))];
      const missing = [];
      for (const t of targets) {
        if (missing.length >= 30) break;
        const c = await db.collection('moderation_cases').doc(t).get();
        if (!c.exists) missing.push(t);
      }
      for (const t of missing) await updateReportCase(t, req).catch(() => {});
    }
    const snap = await db.collection('moderation_cases').where('status', '==', status === 'closed' ? 'closed' : 'open').limit(200).get();
    const cases = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      .sort((a, b) => (Number(Boolean(b.waitingSinceMs && b.hidden)) - Number(Boolean(a.waitingSinceMs && a.hidden))) || (Number(b.hidden === true) - Number(a.hidden === true)) || (b.score || 0) - (a.score || 0) || (b.lastReportAtMs || 0) - (a.lastReportAtMs || 0))
      .slice(0, 60);
    // Recent reports and profile for each case, so the admin can decide in one look.
    const out = await Promise.all(cases.map(async c => {
      const [rs, pub] = await Promise.all([
        db.collection('reports').where('reportedUserId', '==', c.uid).limit(50).get(),
        db.collection('public_profiles').doc(c.uid).get()
      ]);
      const since = status === 'closed' ? 0 : Number(c.closedAtMs) || 0;
      const reports = [...rs.docs, ...await carriedReports(c, 50)].map(d => ({ id: d.id, ...d.data() }))
        .filter(r => (Number(r.createdAtMs) || Date.now()) > since)
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 8)
        .map(r => ({ id: r.id, reason: r.reason, details: r.details || '', reporterId: r.reporterId || r.reportedBy || '', trust: r.trust ?? null, createdAt: Number(r.createdAtMs) || null, status: r.status, evidence: Array.isArray(r.viewOnceEvidence) ? r.viewOnceEvidence : [],
          gistAnswers: Array.isArray(r.gistAnswers) ? r.gistAnswers : (r.gistAnswer ? [r.gistAnswer] : []), gistReplies: Array.isArray(r.gistReplies) ? r.gistReplies : [], padiNotes: Array.isArray(r.padiNotes) ? r.padiNotes : [], likeComments: Array.isArray(r.likeComments) ? r.likeComments : [], chatMessages: Number(r.chatMessages) || 0 }));
      const p = pub.exists ? pub.data() : {};
      const strikes = countStrikes(await memberActions(c.uid));
      const suggestedRule = ruleFromReasons(c.reasons || {});
      return { uid: c.uid, strikes, suggestedRule, recommendStep: recommendAction(suggestedRule, strikes), recommend: Object.fromEntries(ENF_RULE_IDS.map(r => [r, recommendAction(r, strikes)])), name: c.name || p.displayName || 'User', image: p.image || '', photos: Array.isArray(p.photos) ? p.photos.slice(0, 3) : [],
        verified: p.verified === true, score: c.score || 0, reporters: c.reporters || 0, reasons: c.reasons || {}, hidden: c.hidden === true,
        hiddenBy: c.hiddenBy || null, suspendedBy: c.suspendedBy || null, waiting: c.hidden === true && Boolean(c.waitingSinceMs), lastReportAt: c.lastReportAtMs || null, status: c.status, decision: c.decision || null, reports };
    }));
    return res.json({ success: true, cases: out });
  } catch (err) {
    console.error('admin/report-cases error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load reports.' });
  }
});

// The chat saved with a report, only when an admin opens it. Every look is in the event log.
app.get('/admin/reports/chat', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.query?.id || '');
  if (!id || id.includes('/')) return res.status(400).json({ success: false, error: 'Invalid report.' });
  if (!rateLimit('admin-report-chat:' + req.user.uid, 120, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const snap = await db.collection('report_chats').doc(id).get();
    if (!snap.exists) return res.status(404).json({ success: false, error: 'No chat was saved with this report.' });
    const c = snap.data() || {};
    securityEvent('admin_action', { req, target: c.reportedUserId, detail: { action: 'view_report_chat', reportId: id } });
    return res.json({ success: true, messages: c.messages || [], savedAt: Number(c.savedAtMs) || null });
  } catch (err) {
    console.error('admin/reports/chat error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load the chat.' });
  }
});

// One decision closes the whole case: act on the account (a warning, a timed suspension or a
// ban, following the steps in enforcement.js), or restore them (reports dismissed).
app.post('/admin/report-cases/decide', requireAuth, requireAdmin, async (req, res) => {
  const uid = String(req.body?.uid || '');
  const action = String(req.body?.action || '');
  const note = String(req.body?.note || '').slice(0, 500);
  if (!uid || uid === req.user.uid || !['suspend', 'restore'].includes(action)) return res.status(400).json({ success: false, error: 'Invalid decision.' });
  let enforcementInput = null;
  if (action === 'suspend') {
    const caseData = (await db.collection('moderation_cases').doc(uid).get()).data() || {};
    const rule = ENF_RULES[req.body?.rule] ? String(req.body.rule) : ruleFromReasons(caseData.reasons || {});
    const rec = recommendAction(rule, countStrikes(await memberActions(uid)));
    // "Suspend" with no level chosen (older admin pages): the recommended step, at least a 24-hour suspension.
    const fallback = rec.level === 'warning' ? { level: 'suspension', days: 1 } : rec;
    enforcementInput = req.body?.level ? { level: req.body.level, rule, days: req.body?.days, reason: note || ENF_RULES[rule].summary }
      : { level: fallback.level, rule, days: fallback.days, reason: note || ENF_RULES[rule].summary };
    const check = normalizeEnforcement(enforcementInput);
    if (!check.ok) return res.status(400).json({ success: false, error: check.error });
  }
  if (!rateLimit('admin-case:' + req.user.uid, 120, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const caseRef = db.collection('moderation_cases').doc(uid);
    const nowMs = Date.now();
    const prevCase = await caseRef.get();
    const autoSuspended = prevCase.exists && (prevCase.data() || {}).suspendedBy === 'auto';
    const waiting = prevCase.exists && prevCase.data().hidden === true && Boolean(prevCase.data().waitingSinceMs);
    if (action === 'suspend') {
      await applyEnforcement(uid, enforcementInput, { by: 'admin', byUid: req.user.uid, req });
      // A warning is the whole decision: a profile kept hidden for it can be seen again.
      if (waiting && enforcementInput.level === 'warning') await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true }).catch(() => {});
    } else {
      const u = await db.collection('users').doc(uid).get();
      // Restoring someone the server suspended by itself also lifts that suspension, or what is
      // left of it once its time is up.
      if (autoSuspended && u.exists && (u.data().suspended === true || waiting)) await unsuspendAccount(uid, { byUid: req.user.uid });
      else if (!u.exists) {
        // They deleted the account meanwhile: what was remembered for their next one goes too.
        await Promise.all((await memberActions(uid)).filter(a => a.status === 'active').map(a => db.collection('enforcement_actions').doc(a.id).set({ status: 'overturned', endedAtMs: nowMs, endedBy: req.user.uid, endNote: 'An admin reviewed the reports.' }, { merge: true })));
        await forgetBannedIdentity(uid);
      } else if (u.data().suspended !== true) await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true }).catch(() => {});
    }
    await caseRef.set({ status: 'closed', closedAtMs: nowMs, hidden: false, waitingSinceMs: null, decision: action, decidedBy: req.user.uid, note, ...(action === 'restore' ? { suspendedBy: null } : {}) }, { merge: true });
    const open = await db.collection('reports').where('reportedUserId', '==', uid).limit(300).get();
    await Promise.all([...open.docs, ...await carriedReports(prevCase.data() || {})].filter(d => ['open', 'reviewing'].includes((d.data() || {}).status)).map(d => d.ref.set({
      status: action === 'suspend' ? 'resolved' : 'dismissed', adminNote: note || (action === 'suspend' ? 'Account suspended.' : 'No action needed.'),
      reviewedBy: req.user.uid, reviewedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true })));
    securityEvent('admin_action', { req, target: uid, detail: { action: 'report_case_' + action, targetUid: uid } });
    return res.json({ success: true });
  } catch (err) {
    console.error('report-cases/decide error:', err.message);
    return res.status(err.status || 500).json({ success: false, error: err.status ? err.message : 'Could not save the decision.' });
  }
});

app.post('/admin/reports/update', requireAuth, requireAdmin, async (req, res) => {
  const reportId = String(req.body?.reportId || '');
  const status = String(req.body?.status || '');
  const adminNote = String(req.body?.adminNote || '').slice(0, 1000);
  if (!reportId || !['open','reviewing','resolved','dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid report update.' });
  }
  if (!rateLimit(`admin-update:${req.user.uid}`, 60, 60 * 1000)) {
    return res.status(429).json({ error: 'Too many admin updates.' });
  }
  try {
    await db.collection('reports').doc(reportId).update({
      status,
      adminNote,
      reviewedBy: req.user.uid,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    securityEvent('admin_action', { req, detail: { action: 'report_update', reportId: String(req.body?.reportId || ''), status: String(req.body?.status || '') } });
    return res.json({ success: true });
  } catch (err) {
    console.error('Admin report update error:', err.message);
    return res.status(500).json({ error: 'Could not update report.' });
  }
});

/* ---------- Account standing: what a member sees about warnings, suspensions and bans ---------- */
function appealOut(a) {
  return a ? { id: a.id, status: a.status, text: a.text || '', createdAt: Number(a.createdAtMs) || null, decidedAt: Number(a.decidedAtMs) || null, note: a.status === 'open' ? '' : String(a.note || '') } : null;
}
async function standingFor(uid) {
  const [uSnap, actions, appeals] = await Promise.all([db.collection('users').doc(uid).get(), memberActions(uid), memberAppeals(uid)]);
  const u = uSnap.exists ? uSnap.data() || {} : {};
  const st = u.standing || null;
  let current = st ? actions.find(a => a.id === st.actionId) || null : null;
  // Suspended before this system existed: shown with the reason on file, appealable.
  if (!current && (u.suspended === true || u.accountStatus === 'suspended' || u.accountStatus === 'banned')) current = { id: 'legacy_' + uid, level: 'suspension', rule: 'other', reason: u.suspensionReason || 'Community Guidelines violation', status: 'active', startedAtMs: tsMillis(u.suspendedAt) || null, endsAtMs: null, legacy: true };
  const state = appealState(current, appeals);
  // Same test as the app's (isRestrictedStanding), so the two never disagree.
  const restricted = u.suspended === true || u.accountStatus === 'suspended' || u.accountStatus === 'banned';
  const status = restricted ? (u.accountStatus === 'banned' ? 'banned' : 'suspended') : (st && st.level === 'warning' ? 'warning' : 'active');
  // The suspension is over but the profile is still hidden: that can be appealed too.
  const hidden = !restricted && Boolean(st && st.level === 'review');
  const notice = u.standingNotice && u.standingNotice.seen !== true ? { type: u.standingNotice.type, title: u.standingNotice.title, message: u.standingNotice.message, at: u.standingNotice.atMs || null } : null;
  return {
    u, st, current, appeals,
    out: {
      success: true, status, action: describeAction(current), acknowledged: Boolean(st && st.ackAtMs),
      appeal: appealOut(state.appeal || null), canAppeal: (status !== 'active' || hidden) && state.canAppeal, hidden, appealWindowEndsAt: state.windowEndsAtMs || null,
      strikes: countStrikes(actions), notice
    }
  };
}

app.get('/account/standing', requireAuth, async (req, res) => {
  try {
    if (req.restricted) await endSuspensionIfOver(req.user.uid).catch(() => false);
    const { out } = await standingFor(req.user.uid);
    return res.json(out);
  } catch (err) {
    console.error('account/standing error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load your account status.' });
  }
});

// One appeal per decision, one open at a time, a few tries a day. A person reviews every appeal.
app.post('/account/appeal', requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const text = validAppealText(req.body?.text);
  if (!text.ok) return res.status(400).json({ success: false, error: text.error });
  if (!(await persistentRateLimit('appeal:' + uid, 3, 24 * 3600 * 1000))) return res.status(429).json({ success: false, error: 'Too many tries today. Please try again tomorrow.' });
  try {
    const { u, st, current, appeals, out } = await standingFor(uid);
    if (!current || (out.status === 'active' && !out.hidden)) return res.status(409).json({ success: false, error: 'There’s nothing on your account to appeal.' });
    const state = appealState(current, appeals);
    if (!state.canAppeal) {
      const why = { open: 'You already have an appeal waiting. We’ll let you know the answer here.', decided: 'This decision was already reviewed after an appeal.', too_late: 'The time to appeal this decision has passed.' }[state.why] || 'This decision can’t be appealed.';
      return res.status(409).json({ success: false, error: why });
    }
    const ref = db.collection('appeals').doc();
    const now = Date.now();
    const appeal = { uid, name: String(u.displayName || u.name || '').slice(0, 120), actionId: current.id, level: current.level, rule: current.rule || 'other', reason: current.reason || '',
      text: text.value, status: 'open', createdAtMs: now, createdAt: admin.firestore.FieldValue.serverTimestamp() };
    await ref.set(appeal);
    if (st) await db.collection('users').doc(uid).set({ standing: { ...st, appealId: ref.id, appealStatus: 'open' } }, { merge: true });
    securityEvent('appeal_submitted', { req, uid, detail: { level: current.level, rule: current.rule || 'other' } });
    return res.json({ success: true, appeal: appealOut({ id: ref.id, ...appeal }) });
  } catch (err) {
    console.error('account/appeal error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not send your appeal. Please try again.' });
  }
});

// "I understand" on a warning, or a notice (appeal answer, suspension over) the member has read.
app.post('/account/standing/ack', requireAuth, async (req, res) => {
  const what = String(req.body?.what || '');
  if (!['warning', 'notice'].includes(what)) return res.status(400).json({ success: false, error: 'Invalid request.' });
  try {
    const ref = db.collection('users').doc(req.user.uid);
    const u = (await ref.get()).data() || {};
    if (what === 'warning' && u.standing && u.standing.level === 'warning' && !u.standing.ackAtMs) await ref.set({ standing: { ...u.standing, ackAtMs: Date.now() } }, { merge: true });
    if (what === 'notice' && u.standingNotice) await ref.set({ standingNotice: { ...u.standingNotice, seen: true } }, { merge: true });
    return res.json({ success: true });
  } catch (err) {
    console.error('account/standing/ack error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save that.' });
  }
});

/* ---------- Admin: act on an account, lift it, and decide appeals ---------- */
app.get('/admin/enforcement/rules', requireAuth, requireAdmin, (req, res) => {
  res.json({ success: true, rules: ENF_RULE_IDS.map(id => ({ id, title: ENF_RULES[id].title, summary: ENF_RULES[id].summary, serious: ENF_RULES[id].serious === true })), suspensionDays: ENF_SUSPENSION_DAYS });
});

async function adminEnforce(req, res) {
  if (!rateLimit('admin-enforce:' + req.user.uid, 60, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const targetUid = String(req.body?.userId || '');
  if (!targetUid || targetUid === req.user.uid || targetUid.includes('/')) return res.status(400).json({ success: false, error: 'Invalid target user.' });
  try {
    const action = await applyEnforcement(targetUid, { level: req.body?.level, rule: req.body?.rule, days: req.body?.days, reason: req.body?.reason }, { by: 'admin', byUid: req.user.uid, req });
    return res.json({ success: true, action: describeAction(action) });
  } catch (err) {
    console.error('admin enforce error:', err.message);
    return res.status(err.status || 500).json({ success: false, error: err.status ? err.message : 'Could not save the decision.' });
  }
}
app.post('/admin/enforce', requireAuth, requireAdmin, adminEnforce);
// Older admin pages: "Suspend" with a reason only becomes the recommended step for that rule.
app.post('/admin/users/suspend', requireAuth, requireAdmin, async (req, res) => {
  if (!req.body?.level) {
    const rule = ENF_RULES[req.body?.rule] ? req.body.rule : 'other';
    const rec = recommendAction(rule, countStrikes(await memberActions(String(req.body?.userId || ''))));
    req.body = { ...req.body, rule, level: rec.level === 'warning' ? 'suspension' : rec.level, days: rec.days || 1, reason: String(req.body?.reason || 'Community Guidelines violation') };
  }
  return adminEnforce(req, res);
});

async function adminLift(req, res) {
  if (!rateLimit('admin-unsuspend:' + req.user.uid, 60, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
  const targetUid = String(req.body?.userId || '');
  const mistake = req.body?.mistake === true;
  if (!targetUid || targetUid.includes('/')) return res.status(400).json({ success: false, error: 'Invalid target user.' });
  try {
    await liftEnforcement(targetUid, { status: mistake ? 'overturned' : 'lifted', notice: mistake ? 'overturned' : 'lifted', note: String(req.body?.note || '').slice(0, 500), byUid: req.user.uid });
    securityEvent('admin_action', { req, target: targetUid, detail: { action: mistake ? 'overturn_user' : 'unsuspend_user', targetUid } });
    return res.json({ success: true });
  } catch (err) {
    console.error('Admin lift error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not restore user.' });
  }
}
app.post('/admin/enforce/lift', requireAuth, requireAdmin, adminLift);
app.post('/admin/users/unsuspend', requireAuth, requireAdmin, adminLift);

// Appeals, oldest first (first come, first served), each with the decision, the member's words
// and their history, so the admin can decide in one look.
app.get('/admin/appeals', requireAuth, requireAdmin, async (req, res) => {
  try {
    const status = String(req.query?.status || 'open') === 'closed' ? 'closed' : 'open';
    const snap = status === 'open'
      ? await db.collection('appeals').where('status', '==', 'open').limit(200).get()
      : await db.collection('appeals').limit(400).get();
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    list = status === 'open' ? list.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0)).slice(0, 60)
      : list.filter(a => a.status !== 'open').sort((a, b) => (b.decidedAtMs || 0) - (a.decidedAtMs || 0)).slice(0, 60);
    const out = await Promise.all(list.map(async a => {
      const [pub, actions, rs] = await Promise.all([
        db.collection('public_profiles').doc(a.uid).get(),
        memberActions(a.uid),
        db.collection('reports').where('reportedUserId', '==', a.uid).limit(50).get().catch(() => ({ docs: [] }))
      ]);
      const p = pub.exists ? pub.data() : {};
      const action = actions.find(x => x.id === a.actionId) || { id: a.actionId, level: a.level, rule: a.rule, reason: a.reason, status: 'active' };
      return {
        id: a.id, uid: a.uid, name: a.name || p.displayName || 'Member', image: p.image || '', photos: Array.isArray(p.photos) ? p.photos.slice(0, 3) : [],
        text: a.text || '', status: a.status, createdAt: a.createdAtMs || null, decidedAt: a.decidedAtMs || null, decision: a.decision || null, note: a.note || '',
        action: describeAction(action), strikes: countStrikes(actions), history: actions.filter(x => x.id !== action.id).slice(0, 5).map(describeAction),
        reports: rs.docs.map(d => d.data() || {}).sort((x, y) => (y.createdAtMs || 0) - (x.createdAtMs || 0)).slice(0, 5).map(r => ({ reason: r.reason, details: String(r.details || '').slice(0, 300), createdAt: Number(r.createdAtMs) || null }))
      };
    }));
    return res.json({ success: true, appeals: out });
  } catch (err) {
    console.error('admin/appeals error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not load appeals.' });
  }
});

// accept: the decision and its strike are removed and the account comes back.
// reduce: the account comes back, but a warning stays on record.
// deny:   the decision stays; the member sees the short note.
app.post('/admin/appeals/decide', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.body?.id || '');
  const decision = String(req.body?.decision || '');
  const note = String(req.body?.note || '').trim().slice(0, 500);
  if (!id || id.includes('/') || !['accept', 'reduce', 'deny'].includes(decision)) return res.status(400).json({ success: false, error: 'Invalid decision.' });
  if (decision === 'deny' && note.length < 5) return res.status(400).json({ success: false, error: 'Write a short note for the member saying why.' });
  if (!rateLimit('admin-appeal:' + req.user.uid, 120, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests.' });
  try {
    const ref = db.collection('appeals').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ success: false, error: 'Appeal not found.' });
    const a = snap.data() || {};
    if (a.status !== 'open') return res.status(409).json({ success: false, error: 'This appeal was already decided.' });
    const uid = String(a.uid || '');
    const now = Date.now();
    const actionRef = db.collection('enforcement_actions').doc(String(a.actionId || '_'));
    const actionSnap = await actionRef.get();
    const action = actionSnap.exists ? actionSnap.data() || {} : {};
    const userRef = db.collection('users').doc(uid);
    const u = (await userRef.get()).data() || {};
    const isCurrent = (u.standing && u.standing.actionId === a.actionId) || String(a.actionId || '').startsWith('legacy_');
    if (decision === 'deny') {
      await ref.set({ status: 'denied', decision, note, decidedAtMs: now, decidedBy: req.user.uid }, { merge: true });
      if (isCurrent && u.standing) await userRef.set({ standing: { ...u.standing, appealStatus: 'denied' } }, { merge: true });
      sendPushToUser(uid, { title: 'We reviewed your appeal', body: 'Open Hook Me by Sam to see our answer.', data: { type: 'account_standing' } }).catch(() => {});
    } else {
      const status = decision === 'accept' ? 'overturned' : 'reduced';
      if (actionSnap.exists) await actionRef.set({ appealId: id, ...(decision === 'reduce' ? { reducedTo: 'warning' } : {}) }, { merge: true });
      if (isCurrent && u.suspended === true) {
        await liftEnforcement(uid, { status, notice: decision === 'accept' ? 'appeal_accepted' : 'appeal_reduced', note: note || 'Appeal accepted.', byUid: req.user.uid });
      } else {
        // A warning, or a suspension that already ended: fix the record and tell them.
        if (actionSnap.exists) await actionRef.set({ status, endedAtMs: action.endedAtMs || now, endNote: note || 'Appeal accepted.' }, { merge: true });
        const n = STANDING_NOTICES[decision === 'accept' ? 'appeal_accepted' : 'appeal_reduced'];
        // Their profile was still hidden after the suspension: the answer shows it again.
        if (isCurrent && u.standing && u.standing.level === 'review') {
          await db.collection('public_profiles').doc(uid).set({ active: true }, { merge: true });
          await db.collection('moderation_cases').doc(uid).set({ hidden: false, waitingSinceMs: null, status: 'closed', closedAtMs: now }, { merge: true });
        }
        await userRef.set({ ...(isCurrent ? { standing: null } : {}), standingNotice: { ...n, atMs: now, seen: false } }, { merge: true });
        sendPushToUser(uid, { title: n.title, body: n.message, data: { type: 'account_standing' } }).catch(() => {});
      }
      if (decision === 'reduce' && actionSnap.exists && action.level !== 'warning') {
        // The strike that stays is a warning, so it counts like one and isn't in force.
        await actionRef.set({ status: 'reduced', level: 'warning', originalLevel: action.level, days: null, endsAtMs: null }, { merge: true });
      }
      await forgetBannedIdentity(uid);
      await ref.set({ status: decision === 'accept' ? 'accepted' : 'reduced', decision, note, decidedAtMs: now, decidedBy: req.user.uid }, { merge: true });
    }
    securityEvent('admin_action', { req, target: uid, detail: { action: 'appeal_' + decision, targetUid: uid } });
    return res.json({ success: true });
  } catch (err) {
    console.error('admin/appeals/decide error:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save the decision.' });
  }
});

/* Security monitoring for admins: open alerts and the recent event log. */
const SECURITY_SEVERITIES = ['info', 'low', 'medium', 'high'];

function securityDocOut(doc) {
  const d = doc.data() || {};
  const ts = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : (typeof v === 'number' ? v : null));
  return {
    id: doc.id, type: d.type, severity: d.severity, uid: d.uid || null, ipHash: d.ipHash || null,
    targetHash: d.targetHash || null, path: d.path || null, method: d.method || null, detail: d.detail || {},
    count: d.count || null, summary: d.summary || null, status: d.status || null,
    createdAt: ts(d.createdAt), firstSeenAt: ts(d.firstSeenAt), lastSeenAt: ts(d.lastSeenAt),
    acknowledgedBy: d.acknowledgedBy || null,
  };
}

app.get('/admin/security', requireAuth, requireAdmin, async (req, res) => {
  if (!rateLimit(`admin-security:${req.user.uid}`, 60, 60 * 1000)) {
    return res.status(429).json({ error: 'Too many requests.' });
  }
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
    const minSeverity = SECURITY_SEVERITIES.includes(String(req.query.minSeverity)) ? String(req.query.minSeverity) : 'low';
    const keep = (x) => SECURITY_SEVERITIES.indexOf(x.severity) >= SECURITY_SEVERITIES.indexOf(minSeverity);
    const [alerts, events] = await Promise.all([
      db.collection('security_alerts').where('status', '==', 'open').limit(200).get(),
      db.collection('security_events').orderBy('createdAt', 'desc').limit(limit).get(),
    ]);
    const byTime = (a, b) => (b.lastSeenAt || b.createdAt || 0) - (a.lastSeenAt || a.createdAt || 0);
    return res.json({
      alerts: alerts.docs.map(securityDocOut).sort(byTime),
      events: events.docs.map(securityDocOut).filter(e => keep(e) || e.type === 'admin_action'),
    });
  } catch (err) {
    console.error('Admin security fetch error:', err.message);
    return res.status(500).json({ error: 'Could not load security activity.' });
  }
});

app.post('/admin/security/alerts/ack', requireAuth, requireAdmin, async (req, res) => {
  const alertId = String(req.body?.alertId || '');
  if (!/^[a-f0-9]{32}$/.test(alertId)) return res.status(400).json({ error: 'Invalid alert.' });
  try {
    const ref = db.collection('security_alerts').doc(alertId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Alert not found.' });
    await ref.set({ status: 'acknowledged', acknowledgedBy: req.user.uid, acknowledgedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    securityEvent('admin_action', { req, detail: { action: 'acknowledge_alert', alertId } });
    return res.json({ success: true });
  } catch (err) {
    console.error('Alert acknowledge error:', err.message);
    return res.status(500).json({ error: 'Could not update the alert.' });
  }
});

let _healthProbeAt = 0;
const gist = gistFeature.install(app, {
  db, admin, requireAuth, rateLimit, limited: persistentRateLimit, needsEmailCode, emailUnverified, photoLink, serverOrigin,
  incognitoOn, wantsFor, gendersFor: GENDERS_FOR, swipeMillis,
  cloudinaryCloud: CLOUDINARY ? CLOUDINARY.cloud : '', deleteHostedMedia, sendPushToUser, memberName
});

const padi = padiFeature.install(app, { db, requireAuth, rateLimit, limited: persistentRateLimit, photoLink, serverOrigin, sendPushToUser });

// Their photos as this server links to them, each with a short key that outlives a new order.
function photoLinks(origin, uid, d = {}) {
  const all = Array.isArray(d.photos) && d.photos.length ? d.photos : [d.image || d.avatar];
  return all.filter(Boolean).map(v => ({ key: photoLinkHash(v), link: photoLink(origin, uid, v) }));
}
async function commentAbout(req, uid, about) {
  const snap = await db.collection('public_profiles').doc(uid).get(), d = snap.exists ? snap.data() || {} : {};
  return commentsFeature.pickAbout(about, { bio: d.bio, ...profileAnswersForList(d) }, photoLinks(serverOrigin(req), uid, d));
}
const birthdays = birthdayFeature.install({ db });
const badge = badgeFeature.install({
  db, photoKey: photoCheckId, runFaceCheck, cloud: CLOUDINARY ? CLOUDINARY.cloud : '', logAutoAction, sendPushToUser,
  // Every photo on the profile except ones held back for nudity (the same ones sync publishes).
  photosOf: async (u) => {
    const list = safePhotoList(u.photos), all = [...new Set([safePhotoUrl(u.image) || safePhotoUrl(u.avatar) || list[0], ...list].filter(Boolean))];
    const checks = await getPhotoChecks(all);
    return all.filter(p => !(checks[p] && checks[p].explicit === true));
  }
});
const chatEvidence = chatEvidenceFeature.install(app, { db, requireAuth, rateLimit, photoLink, serverOrigin, memberName, keepMediaAsEvidence });
const carriedStanding = carriedStandingFeature.install({
  db, memberActions, countsAsStrike, isExpired, strikeWindowMs: STRIKE_WINDOW_MS, applyEnforcement, holdFor, holdProfile,
  identityKey: banIdentityKey, normalizePhone: normalizeNigerianPhone
});
const comments = commentsFeature.install({ db, admin, photoLinks, memberName });

const nudges = nudgesFeature.install({ db, sendPushToUser, memberName, hasVipLevel, whenText: linkupFeature.whenText, gist: gistFeature });

const dateChecks = dateCheckFeature.install(app, { db, requireAuth, limited: persistentRateLimit, sendPushToUser });

linkupFeature.install(app, {
  onPlan: nudges.plan,
  db, admin, requireAuth, limited: persistentRateLimit, assertActiveMatchAccess,
  tellChat: async (from, to, matchId, body) => {
    const me = (await db.collection('users').doc(from).get()).data() || {};
    return sendPushToUser(to, {
      title: String(memberName(me.displayName || me.name, 'Your match')).slice(0, 80), body: body.slice(0, 100),
      data: { type: 'new_message', matchId, fromUserId: from, actionToken: makePushActionToken(to, matchId), ...(await chatMutedFor(to, from) ? { silent: '1' } : {}) }
    });
  }
});

app.get('/health', async (req, res) => {
  if (!rateLimit('health:' + req.ip, 30, 60 * 1000)) return res.status(429).json({ ok: false, error: 'Too many requests.' });
  try {
    // Public endpoint: probe Firestore at most every 30 s.
    if (Date.now() - _healthProbeAt > 30 * 1000) {
      await db.collection('users').limit(1).get();
      _healthProbeAt = Date.now();
    }
    return res.json({
      ok: true,
      service: 'hookmebysam-backend',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        firebase: true,
        paystack: Boolean(PAYSTACK_SECRET_KEY),
        termii: Boolean(TERMII_API_KEY),
        sms: Boolean(TERMII_API_KEY) && SMS_SIGNIN_ON,
        emailCodes: EMAIL_CODES_ON,
        termiiChannel: TERMII_CHANNEL,
        storage: Boolean(FIREBASE_STORAGE_BUCKET),
        mediaHost: FIREBASE_STORAGE_BUCKET ? 'firebase' : (CLOUDINARY ? 'cloudinary' : 'none'),
        turn: Boolean(METERED_API_KEY && METERED_DOMAIN)
      }
    });
  } catch (err) {
    console.error('Health check failed:', err.message);
    return res.status(503).json({
      ok: false,
      service: 'hookmebysam-backend',
      timestamp: new Date().toISOString()
    });
  }
});
app.get('/', (_req, res) => res.json({ service: 'hookmebysam backend', status: 'online' }));

// Unknown routes and errors return plain JSON. Express's default handler would send an
// HTML page with the stack trace whenever NODE_ENV isn't "production" (it isn't set here),
// e.g. for a request with malformed JSON.
app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
    return res.status(400).json({ error: 'Malformed request body.' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request is too large.' });
  }
  console.error('Unhandled error:', err && err.message);
  return res.status(500).json({ error: 'Something went wrong.' });
});

app.listen(PORT, () => console.log(`hookmebysam backend listening on port ${PORT}`));
// Records when email codes were first switched on, so accounts made before then are never asked.
if (require.main === module && EMAIL_CODES_ON) setTimeout(() => emailCodesSince().catch(err => console.error('email codes start error:', err.message)), 5 * 1000).unref();
if (require.main === module) setTimeout(() => backfillPublicCities().catch(err => console.error('city backfill error:', err.message)), 15 * 1000).unref();
// Automatic moderation in the background: selfies waiting under older rules are checked
// again, and quiet single mild reports are closed. On start, then every 6 hours.
function runAutoModeration() {
  badge.retryDue().then(n => { if (n) console.log('badge checks tried again:', n); }).catch(err => console.error('badge re-check error:', err.message));
  carriedStanding.sweep().catch(err => console.error('carried standing sweep error:', err.message));
  recheckPendingVerifications(25).then(r => { if (r.queued) console.log('auto verification re-check:', JSON.stringify(r.results)); }).catch(err => console.error('auto re-check error:', err.message));
  autoDismissQuietCases().then(n => { if (n) console.log('auto-closed quiet report cases:', n); }).catch(err => console.error('auto dismiss error:', err.message));
}
// Timed suspensions end on their own: on the member's next request, and in this hourly sweep.
function runSuspensionSweep() {
  endExpiredSuspensions().then(n => { if (n) console.log('suspensions ended on time:', n); }).catch(err => console.error('suspension sweep error:', err.message));
}
if (require.main === module) {
  setTimeout(runAutoModeration, 90 * 1000).unref();
  setInterval(runAutoModeration, 6 * 3600 * 1000).unref();
  setTimeout(runSuspensionSweep, 60 * 1000).unref();
  setInterval(runSuspensionSweep, 3600 * 1000).unref();
  // Like alerts held for the morning, chats that are waiting, today's gist, link-ups in 3 hours,
  // and "Did you meet?" the day after one.
  setTimeout(nudges.sweep, 45 * 1000).unref();
  setInterval(nudges.sweep, 10 * 60 * 1000).unref();
  // "Are you safe?" goes out within a minute of its time, and soon after a restart.
  setTimeout(dateChecks.sweep, 10 * 1000).unref();
  setInterval(dateChecks.sweep, 60 * 1000).unref();
}
