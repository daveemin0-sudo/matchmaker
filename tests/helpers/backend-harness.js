/* Loads the REAL webhook-server/index.js with firebase-admin, node-fetch and
 * dotenv stubbed, so routes can be exercised over HTTP with no network and no
 * credentials. Each test file runs in its own process, so each picks its own
 * port.
 */
const http = require('node:http');
const Module = require('node:module');
const path = require('node:path');

const SERVER_FILE = path.resolve(__dirname, '../../webhook-server/index.js');

function createHarness({ port, env = {} }) {
  let txQueue = Promise.resolve();
  const store = new Map(); // "collection/doc" -> data
  const state = {
    faceJobs: [], faceCheck: null, photoJobs: [], explicitUrls: null,
    paystackVerifyResponse: null,
    fetchUrls: [],
    fetchBodies: [],       // [{ url, body }] parsed JSON bodies sent out
    termiiEmail: null,     // { status, json } for Termii's email code API; default: sent
    playSubscription: null, playStatus: 200, playAcks: [],
    playSubscriptions: null, // purchase token -> subscription (overrides playSubscription)
    playVoided: null,        // Google's list of refunded purchases: [{ purchaseToken, voidedTimeMillis, ... }]
    oidcTokens: {},          // bearer token -> Google-signed OIDC payload (Pub/Sub push)
    authUsers: {},   // uid -> user record
    idTokens: {},    // bearer token -> decoded token ({ uid, email, ... })
    authCalls: [],   // [{ fn, args }]
    storageSaves: [],
    pushes: [],
    pushFail: null,
    defaultBucketConfigured: false,
    bucketMissing: false,
  };

  function docRef(col, id) {
    const key = `${col}/${id}`;
    return {
      _key: key,
      id,
      // A read is a snapshot; slowReads makes it take a moment, as over a network, so races show.
      get: async () => {
        const exists = store.has(key), value = store.get(key);
        if (state.slowReads) await new Promise((r) => setTimeout(r, state.slowReads));
        return { id, exists, data: () => value, ref: docRef(col, id) };
      },
      set: async (data, opts) => {
        const prev = opts && opts.merge ? (store.get(key) || {}) : {};
        store.set(key, { ...prev, ...data });
      },
      create: async (data) => {
        if (store.has(key)) { const e = new Error('exists'); e.code = 6; throw e; }
        store.set(key, data);
      },
      update: async (data) => {
        if (!store.has(key)) { const e = new Error('not found'); e.code = 5; throw e; }
        store.set(key, { ...store.get(key), ...data });
      },
      delete: async () => { store.delete(key); },
      collection: (name) => query(`${key}/${name}`, []),
      // Subcollections are derived from stored keys, like Firestore's listCollections().
      listCollections: async () => {
        const names = new Set();
        for (const k of store.keys()) {
          if (k.startsWith(key + '/')) names.add(k.slice(key.length + 1).split('/')[0]);
        }
        return [...names].map(name => query(`${key}/${name}`, []));
      },
    };
  }

  // opts: { ordered: sort by document id, after: id to start after, max: limit }
  // opts.group: a collection group, i.e. every collection of that name, wherever it is.
  function query(col, filters, opts = {}) {
    const run = () => {
      let docs = [];
      for (const [key, data] of store) {
        const parts = key.split('/');
        if (opts.group ? (parts.length % 2 !== 0 || parts.at(-2) !== col) : (!key.startsWith(col + '/') || key.slice(col.length + 1).includes('/'))) continue;
        const ok = filters.every(([field, op, value]) => {
          if (op === '==') return data[field] === value;
          if (op === 'in') return value.includes(data[field]);
          if (op === 'array-contains') return Array.isArray(data[field]) && data[field].includes(value);
          if (op === '<=') { const m = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : v); return m(data[field]) <= m(value); }
          if (op === '>') { const m = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : v); return data[field] != null && m(data[field]) > m(value); }
          return true;
        });
        if (ok) { const id = parts.at(-1); docs.push({ id, data: () => data, ref: docRef(parts.slice(0, -1).join('/'), id) }); }
      }
      // orderBy a field: like Firestore, documents without it are left out.
      if (opts.by) {
        const [field, dir] = opts.by, v = (d) => { const x = d.data()[field]; return x && typeof x.toMillis === 'function' ? x.toMillis() : x; };
        docs = docs.filter(d => d.data()[field] !== undefined).sort((a, b) => (v(a) < v(b) ? -1 : v(a) > v(b) ? 1 : 0) * (dir === 'desc' ? -1 : 1));
      } else if (opts.ordered || opts.after !== undefined) docs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      if (opts.after !== undefined) docs = docs.filter(d => d.id > opts.after);
      if (opts.max !== undefined) docs = docs.slice(0, opts.max);
      return docs;
    };
    const q = {
      doc: (id) => docRef(col, id === undefined ? 'auto_' + Math.random().toString(36).slice(2, 12) : id),
      add: async (data) => { const r = docRef(col, 'auto_' + Math.random().toString(36).slice(2, 12)); await r.set(data); return r; },
      where: (f, o, v) => query(col, [...filters, [f, o, v]], opts),
      orderBy: (f, dir) => query(col, filters, f === '__name__' ? { ...opts, ordered: true } : { ...opts, by: [f, dir] }),
      startAfter: (cursor) => query(col, filters, { ...opts, after: typeof cursor === 'string' ? cursor : cursor.id }),
      limit: (n) => query(col, filters, { ...opts, max: n }),
      get: async () => { state.queryReads = (state.queryReads || 0) + 1; const docs = run(); return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) }; },
    };
    return q;
  }

  const db = {
    collectionGroup: (name) => query(name, [], { group: true }),
    collection: (col) => ({
      doc: (id) => docRef(col, id === undefined ? 'auto_' + Math.random().toString(36).slice(2, 12) : id),
      where: (f, o, v) => query(col, [[f, o, v]]),
      orderBy: (f, dir) => query(col, []).orderBy(f, dir),
      limit: (n) => query(col, [], { max: n }),
      get: () => query(col, []).get(),
    }),
    getAll: async (...refs) => Promise.all(refs.filter(r => typeof r.get === 'function').map(r => r.get())), // the last one may be { fieldMask }
    batch: () => {
      const ops = [];
      return {
        delete: (ref) => ops.push(() => ref.delete()),
        update: (ref, data) => ops.push(() => ref.update(data)),
        set: (ref, data, o) => ops.push(() => ref.set(data, o)),
        commit: async () => { for (const op of ops) await op(); }
      };
    },
    // One at a time, so requests that arrive together see each other's writes, like Firestore.
    runTransaction: (fn) => {
      let wrote = false;
      const run = txQueue.then(() => fn({
        get: async (ref) => { if (wrote) throw new Error('Firestore transactions require all reads to be executed before all writes.'); return ref.get(); },
        set: (ref, data, opts) => {
          wrote = true;
          if (JSON.stringify(data, (k, v) => (v === undefined ? '__undefined__' : v)).includes('__undefined__')) throw new Error('Firestore refuses undefined values: ' + ref._key);
          const prev = opts && opts.merge ? (store.get(ref._key) || {}) : {};
          store.set(ref._key, { ...prev, ...data });
        },
        update: (ref, data) => {
          wrote = true;
          if (!store.has(ref._key)) { const e = new Error('not found'); e.code = 5; throw e; }
          store.set(ref._key, { ...store.get(ref._key), ...data });
        },
        delete: (ref) => { wrote = true; store.delete(ref._key); },
      }));
      txQueue = run.catch(() => {});
      return run;
    },
  };

  const auth = {
    verifyIdToken: async (token) => { if (!state.idTokens[token]) throw new Error('bad token'); return state.idTokens[token]; },
    getUser: async (uid) => { if (!state.authUsers[uid]) { const e = new Error('no user'); e.code = 'auth/user-not-found'; throw e; } return state.authUsers[uid]; },
    getUserByEmail: async (email) => {
      const found = Object.values(state.authUsers).find((u) => String(u.email || '').toLowerCase() === email);
      if (!found) { const e = new Error('no user'); e.code = 'auth/user-not-found'; throw e; }
      return found;
    },
    getUserByPhoneNumber: async (phone) => {
      const found = Object.values(state.authUsers).find((u) => u.phoneNumber === phone);
      if (!found) { const e = new Error('no user'); e.code = 'auth/user-not-found'; throw e; }
      return found;
    },
    createCustomToken: async (uid) => 'custom-token-' + uid,
    deleteUser: async (uid) => { state.authCalls.push({ fn: 'deleteUser', args: [uid] }); delete state.authUsers[uid]; },
    updateUser: async (uid, patch) => { state.authCalls.push({ fn: 'updateUser', args: [uid, patch] }); },
    setCustomUserClaims: async (uid, claims) => { state.authCalls.push({ fn: 'setCustomUserClaims', args: [uid, claims] }); if (state.authUsers[uid]) state.authUsers[uid] = { ...state.authUsers[uid], customClaims: { ...(claims || {}) } }; },
    revokeRefreshTokens: async (uid) => { state.authCalls.push({ fn: 'revokeRefreshTokens', args: [uid] }); },
  };

  const adminStub = (() => {
    const firestoreFn = () => db;
    firestoreFn.FieldValue = { serverTimestamp: () => '__SERVER_TS__' };
    // Reads back like the real one, so one event can follow another in a test.
    const stamp = (ms) => ({ _ms: ms, _date: new Date(ms), toMillis: () => ms, toDate: () => new Date(ms) });
    firestoreFn.Timestamp = { fromDate: (d) => stamp(d.getTime()), fromMillis: stamp, now: () => stamp(Date.now()) };
    firestoreFn.FieldPath = { documentId: () => '__name__' };
    return {
      initializeApp: () => {},
      credential: { cert: () => ({}) },
      firestore: firestoreFn,
      auth: () => auth,
      // Push: records each multicast; state.pushFail makes every device fail with that code.
      messaging: () => ({
        sendEachForMulticast: async (p) => {
          state.pushes.push(p);
          const fail = state.pushFail;
          return {
            successCount: fail ? 0 : p.tokens.length,
            failureCount: fail ? p.tokens.length : 0,
            responses: p.tokens.map(() => (fail ? { success: false, error: { code: fail } } : { success: true })),
          };
        },
      }),
      // Mirrors real firebase-admin: bucket() with no name THROWS when no default
      // bucket is configured, and a bucket that was never provisioned answers 404.
      storage: () => ({
        bucket: (name) => {
          if (!name && !state.defaultBucketConfigured) {
            throw new Error('Bucket name not specified or invalid. Specify a valid bucket name via the storageBucket option when initializing the app, or specify the bucket name explicitly when calling the getBucket() method.');
          }
          const missing = () => { const e = new Error('The specified bucket does not exist.'); e.code = 404; throw e; };
          return {
            name: name || 'demo-bucket',
            file: (dest) => ({
              save: async (buf, opts) => {
                if (state.bucketMissing) missing();
                state.storageSaves.push({ bucket: name || 'demo-bucket', dest, size: buf.length, contentType: opts.metadata.contentType });
              },
              delete: async () => { if (state.bucketMissing) missing(); },
            }),
            getFiles: async () => { if (state.bucketMissing) missing(); return [[]]; },
          };
        },
      }),
    };
  })();

  function start() {
    const realLoad = Module._load;
    Module._load = function (request) {
      if (request === 'firebase-admin') return adminStub;
      if (request === 'node-fetch') return async (url, opts = {}) => {
        state.fetchUrls.push(String(url));
        try { state.fetchBodies.push({ url: String(url), body: opts.body ? JSON.parse(opts.body) : null }); } catch (_) { state.fetchBodies.push({ url: String(url), body: opts.body }); }
        if (String(url).includes('/api/email/otp/send')) {
          const t = state.termiiEmail || { status: 200, json: { code: 'ok', message: 'Successfully Sent' } };
          return { ok: t.status >= 200 && t.status < 300, status: t.status, json: async () => t.json };
        }
        // Google Play's subscription API: tests set state.playSubscription (or a status to fail with).
        if (String(url).includes('androidpublisher.googleapis.com')) {
          if (String(url).includes(':acknowledge')) { state.playAcks.push(String(url)); return { ok: true, status: 200, json: async () => ({}) }; }
          if (state.playStatus && state.playStatus !== 200) return { ok: false, status: state.playStatus, json: async () => ({ error: { message: 'stub' } }) };
          if (String(url).includes('/purchases/voidedpurchases')) return { ok: true, status: 200, json: async () => ({ voidedPurchases: state.playVoided || [] }) };
          const tokenMatch = String(url).match(/subscriptionsv2\/tokens\/([^/?]+)/);
          const tok = tokenMatch ? decodeURIComponent(tokenMatch[1]) : '';
          if (state.playSubscriptions && tok in state.playSubscriptions) {
            const s = state.playSubscriptions[tok];
            if (typeof s === 'number') return { ok: false, status: s, json: async () => ({ error: { message: 'stub' } }) };
            return { ok: true, status: 200, json: async () => s };
          }
          return { ok: true, status: 200, json: async () => state.playSubscription || {} };
        }
        return { ok: true, json: async () => state.paystackVerifyResponse };
      };
      if (request === 'google-auth-library') return {
        GoogleAuth: class { async getClient() { return { getAccessToken: async () => ({ token: 'play-test-token' }) }; } },
        // Google-signed OIDC tokens (Pub/Sub push): tests list the valid ones in state.oidcTokens.
        OAuth2Client: class {
          async verifyIdToken({ idToken, audience }) {
            const p = state.oidcTokens[idToken];
            const auds = [].concat(audience || []);
            if (!p || !auds.includes(p.aud)) throw new Error('bad token');
            return { getPayload: () => p };
          }
        },
      };
      if (request === 'dotenv') return { config: () => {} };
      // The real face check runs models in a child process; tests decide its result.
      if (request === './face-check-runner') return {
        runFaceCheck: (job) => { state.faceJobs.push(job); return state.faceCheck ? state.faceCheck(job) : Promise.resolve({ verdict: 'review', reasons: ['stub'], scores: {} }); },
        // Photo nudity check: everything passes unless a test says otherwise.
        runPhotoCheck: (job) => { state.photoJobs.push(job); return Promise.resolve((job.urls || []).map(url => ({ url, scores: { neutral: 1 }, explicit: Boolean(state.explicitUrls && state.explicitUrls.has(url)) }))); }
      };
      return realLoad.apply(this, arguments);
    };
    // Make sure nothing from the developer's shell leaks into the server.
    for (const k of ['CLEANUP_SECRET', 'TERMII_API_KEY', 'FIREBASE_SERVICE_ACCOUNT_JSON', 'FIREBASE_SERVICE_ACCOUNT_BASE64', 'FIREBASE_SERVICE_ACCOUNT']) delete process.env[k];
    Object.assign(process.env, { PORT: String(port), FIREBASE_PROJECT_ID: 'demo-test', PAYSTACK_SECRET_KEY: 'sk_test_unit_secret' }, env);
    try { require(SERVER_FILE); } finally { Module._load = realLoad; }
    return new Promise((r) => setTimeout(r, 300)); // let app.listen bind
  }

  function request(method, pathname, bodyObj, headers = {}) {
    return new Promise((resolve, reject) => {
      const body = bodyObj === undefined ? null : Buffer.from(JSON.stringify(bodyObj));
      const req = http.request({
        host: '127.0.0.1', port, path: pathname, method,
        headers: { ...(body ? { 'Content-Type': 'application/json', 'Content-Length': body.length } : {}), ...headers },
      }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => { let json = null; try { json = JSON.parse(data); } catch (_) {} resolve({ status: res.statusCode, body: data, json }); });
      });
      req.on('error', reject);
      req.end(body || undefined);
    });
  }

  const reset = () => { state.slowReads = 0; state.faceJobs = []; state.faceCheck = null; state.photoJobs = []; state.explicitUrls = null; store.clear(); state.paystackVerifyResponse = null; state.fetchUrls = []; state.fetchBodies = []; state.termiiEmail = null; state.playSubscription = null; state.playStatus = 200; state.playAcks = []; state.playSubscriptions = null; state.playVoided = null; state.oidcTokens = {}; state.authUsers = {}; state.idTokens = {}; state.authCalls = []; state.storageSaves = []; state.pushes = []; state.pushFail = null; state.defaultBucketConfigured = false; state.bucketMissing = false; };
  const stop = () => setTimeout(() => process.exit(0), 50).unref();

  return { store, state, db, start, request, reset, stop };
}

module.exports = { createHarness };
