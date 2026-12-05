/* Automatic report handling: fair scoring, auto-hide on corroborated reports, one admin decision per case. */
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../webhook-server/moderation');
const { createHarness } = require('./helpers/backend-harness');

const now = Date.now();
const rep = (reporterId, reason, extra = {}) => ({ reporterId, reason, trust: 1, createdAtMs: now - 60000, status: 'open', ...extra });

test('one angry person can never hide anyone, however many times they report', () => {
  const r = m.scoreReportCase([rep('a', 'scam'), rep('a', 'scam'), rep('a', 'violence'), rep('a', 'underage')]);
  assert.equal(r.reporters, 1);
  assert.equal(r.hide, false);
});

test('three trusted people reporting a scammer hides the profile; three low-trust ones do not', () => {
  assert.equal(m.scoreReportCase([rep('a', 'scam'), rep('b', 'scam'), rep('c', 'harassment')]).hide, true);
  const lowTrust = m.scoreReportCase([rep('a', 'spam', { trust: 0.5 }), rep('b', 'spam', { trust: 0.5 }), rep('c', 'spam', { trust: 0.5 })]);
  assert.equal(lowTrust.hide, false);
});

test('two people saying "under 18" hides at once; mild reasons need more people', () => {
  assert.equal(m.scoreReportCase([rep('a', 'underage'), rep('b', 'underage')]).hide, true);
  assert.equal(m.scoreReportCase([rep('a', 'other'), rep('b', 'spam')]).hide, false);
  assert.equal(m.scoreReportCase([rep('a', 'violence'), rep('b', 'violence')]).hide, true, 'two serious corroborated reports');
});

test('dismissed, old, or already-reviewed reports don\'t count', () => {
  const r = m.scoreReportCase([rep('a', 'scam', { status: 'dismissed' }), rep('b', 'scam', { createdAtMs: now - 40 * 86400e3 }), rep('c', 'scam', { createdAtMs: now - 5000 })], { since: now - 3000 });
  assert.equal(r.reporters, 0);
});

test('reporter trust: new accounts and serial reporters count less, verified members more', () => {
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 3600e3 }), 0.5);
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 30 * 86400e3, reportsLast24h: 9 }), 0.5);
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 30 * 86400e3, verified: true }), 1.3);
  assert.equal(m.reporterTrustFrom({ accountAgeMs: 30 * 86400e3, flagged: true }), 0.2);
});

const h = createHarness({ port: 3199, env: {} });
const { state, store } = h;
test.before(() => h.start());
test.beforeEach(() => h.reset());
test.after(() => h.stop());
function user(uid, extra = {}) {
  state.idTokens['tok_' + uid] = { uid, email: uid + '@example.com', ...(extra.admin ? { admin: true } : {}) };
  state.authUsers[uid] = { uid, email: uid + '@example.com', metadata: { creationTime: new Date(now - 60 * 86400e3).toUTCString() } };
  store.set('users/' + uid, { displayName: uid, ...(extra.admin ? { role: 'admin' } : {}), ...(extra.user || {}) });
  store.set('public_profiles/' + uid, { displayName: uid, active: true, image: 'https://x/' + uid + '.jpg' });
  return { Authorization: 'Bearer tok_' + uid };
}

test('end to end: reports build one case; the third trusted report hides the scammer from Discover', async () => {
  user('scammer');
  for (const [who, i] of [['ann', 1], ['ben', 2]]) {
    const r = await h.request('POST', '/reports', { reportedUserId: 'scammer', reason: 'scam', details: 'asked for money ' + i }, user(who));
    assert.equal(r.status, 200, r.body);
  }
  assert.equal(store.get('public_profiles/scammer').active, true, 'two reports: still visible');
  assert.equal(store.get('moderation_cases/scammer').reporters, 2);
  await h.request('POST', '/reports', { reportedUserId: 'scammer', reason: 'scam' }, user('cy'));
  assert.equal(store.get('public_profiles/scammer').active, false, 'hidden automatically');
  assert.equal(store.get('moderation_cases/scammer').hidden, true);
  // Their own profile update can't bring them back while hidden.
  const reg = await h.request('POST', '/profiles/sync', { displayName: 'scammer', age: 30, gender: 'male' }, { Authorization: 'Bearer tok_scammer' });
  assert.equal(reg.status, 200, reg.body);
  assert.equal(store.get('public_profiles/scammer').active, false);
});

test('admin sees cases most urgent first and closes a case with one decision', async () => {
  user('mild'); user('bad');
  await h.request('POST', '/reports', { reportedUserId: 'mild', reason: 'spam' }, user('r1'));
  for (const r of ['r2', 'r3', 'r4']) await h.request('POST', '/reports', { reportedUserId: 'bad', reason: 'harassment' }, user(r));
  const boss = user('boss', { admin: true });
  assert.equal((await h.request('GET', '/admin/report-cases', undefined, user('nobody'))).status, 403);
  const list = await h.request('GET', '/admin/report-cases', undefined, boss);
  assert.equal(list.status, 200, list.body);
  assert.deepEqual(list.json.cases.map(c => c.uid), ['bad', 'mild']);
  assert.equal(list.json.cases[0].hidden, true);
  assert.equal(list.json.cases[0].reports.length, 3);
  const restore = await h.request('POST', '/admin/report-cases/decide', { uid: 'mild', action: 'restore' }, boss);
  assert.equal(restore.status, 200, restore.body);
  assert.equal(store.get('moderation_cases/mild').status, 'closed');
  const sus = await h.request('POST', '/admin/report-cases/decide', { uid: 'bad', action: 'suspend', note: 'Harassment' }, boss);
  assert.equal(sus.status, 200, sus.body);
  assert.equal(store.get('users/bad').suspended, true);
  assert.equal(store.get('public_profiles/bad').active, false);
  const open = await h.request('GET', '/admin/report-cases', undefined, boss);
  assert.equal(open.json.cases.length, 0, 'both cases closed');
  const reportStatuses = [...store.keys()].filter(k => k.startsWith('reports/')).map(k => store.get(k)).filter(r => r.reportedUserId === 'bad').map(r => r.status);
  assert.ok(reportStatuses.every(s => s === 'resolved'));
});

test('restoring someone hidden automatically puts them back in Discover', async () => {
  user('innocent');
  for (const r of ['x1', 'x2', 'x3']) await h.request('POST', '/reports', { reportedUserId: 'innocent', reason: 'fake' }, user(r));
  assert.equal(store.get('public_profiles/innocent').active, false);
  const boss = user('boss', { admin: true });
  await h.request('POST', '/admin/report-cases/decide', { uid: 'innocent', action: 'restore' }, boss);
  assert.equal(store.get('public_profiles/innocent').active, true);
  assert.equal(store.get('moderation_cases/innocent').hidden, false);
});

test('admins are never hidden automatically', async () => {
  user('boss', { admin: true });
  for (const r of ['y1', 'y2', 'y3']) await h.request('POST', '/reports', { reportedUserId: 'boss', reason: 'scam' }, user(r));
  assert.equal(store.get('public_profiles/boss').active, true);
});

test('reports filed before cases existed still show up for review', async () => {
  user('old');
  store.set('reports/legacy1', { reportedBy: 'z1', reportedUserId: 'old', reason: 'spam', status: 'open' });
  const boss = user('boss', { admin: true });
  const list = await h.request('GET', '/admin/report-cases', undefined, boss);
  assert.equal(list.status, 200, list.body);
  assert.deepEqual(list.json.cases.map(c => c.uid), ['old']);
});
