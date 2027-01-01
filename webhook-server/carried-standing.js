'use strict';
/*
 * Deleting an account doesn't wipe a suspension.
 *
 * When someone with a suspension still running, or strikes from the last year, deletes their
 * account, those are remembered under a scrambled (one-way) copy of their email address and of a
 * phone number they had confirmed, like a ban is. A new account with the same email or number gets
 * them back: the suspension ends when it would have ended anyway, and the strikes still count.
 * Nothing is written for anyone with a clean record. Once carried over, or a year after the last
 * strike, the copy is deleted.
 *
 * carried_standing/{email_… or phone_…} (server only):
 *   { uid, kind, atMs, expiresAtMs, strikes: [...], hold: reports still waiting for a person, or null }
 */
function install(d) {
  const { db, identityKey, memberActions, countsAsStrike, isExpired, strikeWindowMs, normalizePhone, applyEnforcement, holdFor, holdProfile } = d;
  const col = () => db.collection('carried_standing');
  const phoneOf = (v) => { try { return v ? normalizePhone(v) : ''; } catch (_) { return ''; } };
  const emailOf = (v) => String(v || '').trim().toLowerCase();

  // The account is being deleted. Only a number they proved is theirs: anyone can type a number,
  // and its real owner has done nothing wrong.
  async function remember(uid, user = {}, record = {}) {
    const now = Date.now();
    const strikes = (await memberActions(uid)).filter(a => countsAsStrike(a, now));
    const hold = await holdFor(uid);
    if (!strikes.length && !hold) return false;
    const running = strikes.find(a => a.status === 'active' && a.level === 'suspension' && !isExpired(a, now));
    const keep = strikes.map(a => ({
      id: a.id, level: a.level, rule: a.rule || 'other', days: a.days || null, startedAtMs: Number(a.startedAtMs) || now, endsAtMs: a.endsAtMs || null,
      by: a.by || 'admin', running: a === running, reason: a === running ? String(a.reason || '') : ''
    }));
    const expiresAtMs = Math.max(...keep.map(a => a.startedAtMs + strikeWindowMs), ...keep.map(a => Number(a.endsAtMs) || 0), now + 30 * 24 * 3600 * 1000);
    // Only an email they showed was theirs: its real owner may be someone else.
    const ids = [['email', record.emailVerified === false ? '' : emailOf(record.email || user.email)], ['phone', phoneOf(record.phoneNumber)], ['phone', user.phoneVerified === true ? phoneOf(user.phone) : '']].filter(([, v]) => v);
    for (const [kind, v] of ids) await col().doc(identityKey(kind, v)).set({ uid, kind, atMs: now, expiresAtMs, strikes: keep, hold: hold || null });
    return ids.length > 0;
  }

  // A new account: does its email or number come with a suspension or strikes? Returns true when
  // the account is suspended now.
  async function carryOver(uid, user = {}, record = {}, req = null) {
    if (user.role === 'admin') return false;
    const keys = [...new Set([['email', emailOf(record.email)], ['phone', phoneOf(record.phoneNumber)], ['phone', user.phoneVerified === true ? phoneOf(user.phone) : '']].filter(([, v]) => v).map(([kind, v]) => identityKey(kind, v)))];
    const found = (await Promise.all(keys.map(k => col().doc(k).get()))).filter(s => s.exists).map(s => s.data() || {});
    const now = Date.now(), madeAt = Date.parse((record.metadata && record.metadata.creationTime) || '') || 0;
    const seen = new Set();
    let suspended = false;
    for (const m of found) {
      // Creation times are to the second, so an account made right after the deletion still counts.
      if (!m.uid || m.uid === uid || seen.has(m.uid) || !(m.expiresAtMs > now) || (madeAt && madeAt + 1000 < m.atMs)) continue;
      seen.add(m.uid);
      let current = null;
      for (const a of m.strikes || []) {
        const id = `carried_${uid}_${a.id}`;
        const ref = db.collection('enforcement_actions').doc(id), there = await ref.get();
        if (a.running && Number(a.endsAtMs) > now) {
          // Already carried over and ended by an admin since: that decision stands.
          if (!there.exists || (there.data() || {}).status === 'active') current = { ...a, id };
          continue;
        }
        if (!there.exists) {
          await ref.set({ uid, name: String(user.displayName || user.name || '').slice(0, 120), level: a.level, rule: a.rule, reason: 'From an earlier account.', days: a.days, startedAtMs: a.startedAtMs,
            endsAtMs: a.endsAtMs, endedAtMs: a.endsAtMs || a.startedAtMs, by: a.by, byUid: null, status: 'ended', carriedFrom: m.uid });
        }
      }
      if (m.hold) await holdProfile(uid, m, (m.strikes || []).filter(a => a.by === 'auto').map(a => `carried_${uid}_${a.id}`)[0] || null, Boolean(current));
      if (current) {
        const reason = `${current.reason.slice(0, 400)} This carries on from your earlier account and ends when it would have ended.`.trim();
        await applyEnforcement(uid, { level: 'suspension', rule: current.rule, days: current.days || 1, reason }, { by: current.by, req, carried: { id: current.id, startedAtMs: current.startedAtMs, endsAtMs: current.endsAtMs, from: m.uid } });
        suspended = true;
      }
      await forget(m.uid);
    }
    return suspended;
  }

  // Carried over, or a person let them back: the copy isn't needed any more.
  async function forget(uid) {
    const saved = await col().where('uid', '==', uid).limit(10).get();
    await Promise.all(saved.docs.map(s => s.ref.delete()));
  }
  async function sweep() {
    const old = await col().where('expiresAtMs', '<=', Date.now()).limit(300).get();
    await Promise.all(old.docs.map(s => s.ref.delete()));
    return old.docs.length;
  }
  return { remember, carryOver, forget, sweep };
}

module.exports = { install };
