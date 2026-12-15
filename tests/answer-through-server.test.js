/* Answering goes through the server (one short request) instead of Firestore transactions from
   a phone that has just opened the app, and falls back to Firestore when the server can't be
   used. Runs the real claimRingingCall and callServerRequest from script.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'webhook-server', 'index.js'), 'utf8');

function load({ doc, fetchImpl }) {
  const db = {
    doc,
    async runTransaction(fn) {
      const w = [];
      const out = await fn({ get: async () => ({ exists: db.doc !== null, data: () => db.doc }), update: (_r, x) => w.push(x) });
      w.forEach(x => Object.assign(db.doc, x));
      db.used = true;
      return out;
    },
  };
  const sent = [];
  const ctx = {
    Math, Date, JSON, setTimeout, clearTimeout, AbortController,
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } },
    fbDb: db, BACKEND_URL: 'https://api.example',
    fbAuth: { currentUser: { getIdToken: async () => 'tok' } },
    fetch: fetchImpl ? async (url, opts) => { sent.push({ url, opts, body: JSON.parse(opts.body) }); return fetchImpl(url, opts, JSON.parse(opts.body), db); } : undefined,
  };
  const a = src.indexOf('async function claimRingingCall(');
  const b = src.indexOf('function dismissIncomingCall(');
  vm.createContext(ctx);
  vm.runInContext(src.slice(a, b), ctx);
  const cref = { id: 'c1', parent: { parent: { id: 'ada_bob' } } };
  return { ctx, db, sent, cref };
}
const ok = (json) => ({ ok: true, json: async () => json });

test('taking the call goes through the server, as a plain-text request with the token inside', async () => {
  const { ctx, db, sent, cref } = load({ doc: { status: 'ringing' }, fetchImpl: () => ok({ taken: true, call: { offer: { type: 'offer', sdp: 'o' } } }) });
  const into = {};
  assert.equal(await ctx.claimRingingCall(cref, into), true);
  assert.deepEqual(into.offer, { type: 'offer', sdp: 'o' });
  assert.equal(sent[0].url, 'https://api.example/calls/claim');
  assert.equal(sent[0].opts.headers['Content-Type'], 'text/plain', 'no preflight');
  assert.equal(sent[0].opts.headers.Authorization, undefined);
  assert.deepEqual([sent[0].body.matchId, sent[0].body.callId, sent[0].body.idToken], ['ada_bob', 'c1', 'tok']);
  assert.ok(!db.used, 'no Firestore transaction');
});

test('the server saying it already ended is final', async () => {
  const { ctx, db, cref } = load({ doc: { status: 'ringing' }, fetchImpl: () => ok({ taken: false, status: 'ended' }) });
  assert.equal(await ctx.claimRingingCall(cref, {}), false);
  assert.ok(!db.used);
});

test('without the server, Firestore takes the call as before', async () => {
  for (const fetchImpl of [() => { throw new Error('offline'); }, () => ({ ok: false, json: async () => ({}) })]) {
    const { ctx, db, cref } = load({ doc: { status: 'ringing' }, fetchImpl });
    assert.equal(await ctx.claimRingingCall(cref, {}), true);
    assert.equal(db.doc.status, 'connecting');
  }
});

test('a call the server took for us, whose reply was lost, is still ours; another device\'s is not', async () => {
  const lost = load({ doc: { status: 'ringing' }, fetchImpl: (_u, _o, body, db) => { Object.assign(db.doc, { status: 'connecting', claimedBy: body.claimToken }); throw new Error('timeout'); } });
  assert.equal(await lost.ctx.claimRingingCall(lost.cref, {}), true);
  const other = load({ doc: { status: 'connecting', claimedBy: 'someone-else' }, fetchImpl: () => { throw new Error('timeout'); } });
  assert.equal(await other.ctx.claimRingingCall(other.cref, {}), false);
});

test('the answer goes through the server, and Firestore only when the server gave no verdict', () => {
  const accept = src.slice(src.indexOf('async function acceptIncomingCall('), src.indexOf('async function declineIncomingCall('));
  assert.match(accept, /const sent = await callServerRequest\('\/calls\/answer'/);
  assert.match(accept, /const stillOn = \(sent && typeof sent\.ok === 'boolean'\) \? sent\.ok : await fbDb\.runTransaction/);
  assert.match(accept, /st === 'active' && \(\(cur\.data\(\) \|\| \{\}\)\.answer \|\| \{\}\)\.sdp === answer\.sdp\) return true/);
});

test('the server only lets the callee of an active, unblocked match take or answer a call', () => {
  assert.match(server, /app\.post\('\/calls\/claim', callRequestBody,/);
  assert.match(server, /app\.post\('\/calls\/answer', callRequestBody,/);
  assert.match(server, /await assertActiveMatchAccess\(uid, partnerId, matchId\)/);
  assert.match(server, /if \(d\.calleeId && d\.calleeId !== uid\) return null;/);
  assert.match(server, /if \(d\.status !== 'ringing'\) return \{ taken: false/);
  assert.match(server, /if \(d\.status !== 'ringing' && d\.status !== 'connecting'\) return \{ ok: false/);
  assert.match(server, /express\.text\(\{ type: 'text\/plain'/);
});

test('a call coming in opens the connection to the server early', () => {
  const cfg = fs.readFileSync(path.join(root, 'firebase-config.js'), 'utf8');
  assert.match(cfg, /a\.action === 'answer' && a\.type === 'incoming_call'\) warmBackendConnection\(\);\s*if \(!\(await waitForSignedInApp\(\)\)\) return;/);
  assert.match(src, /warmBackendConnection\(\); \/\/ answering won't wait for it/);
});
