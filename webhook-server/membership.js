/* What a member has paid for, kept apart so one purchase can never erase another.

   Each account has one record (memberships/{uid}, server only):
     play  Google Play plans by purchase: { [tokenId]: { level, endMs, productId, autoRenew, tier, plan } }
           Google sets their end dates, so their time always runs on the calendar.
     bank  time paid on the website or earned from invites, by level, in milliseconds. It is used
           only while it is what the member is getting: it waits behind a Google Play plan of the
           same or a higher level, and behind website time of a higher level.
     asOf  when the bank was last counted down.
     shown what was last written to the user document, to notice a change made by hand there.
   The highest level comes first; at the same level Google Play time goes before banked time.
   A refund removes only the plan that was refunded. No Firestore here, so it is easy to test. */
const RANK = { plus: 1, gold: 2, platinum: 3 };
const LEVELS = ['platinum', 'gold', 'plus'];

const empty = (now) => ({ play: {}, bank: {}, info: {}, asOf: now });
const copy = (m) => ({ ...m, play: { ...(m.play || {}) }, bank: { ...(m.bank || {}) }, info: { ...(m.info || {}) } });

// What the member is getting at a moment, and until when if nothing else changes.
function at(m, t) {
  let play = null;
  for (const [tokenId, p] of Object.entries(m.play || {})) {
    if (!RANK[p.level] || !(p.endMs > t)) continue;
    if (!play || RANK[p.level] > RANK[play.level] || (p.level === play.level && p.endMs > play.until)) play = { kind: 'play', level: p.level, until: p.endMs, tokenId };
  }
  const level = LEVELS.find(l => (m.bank || {})[l] > 0);
  if (level && (!play || RANK[level] > RANK[play.level])) return { kind: 'bank', level, until: t + m.bank[level] };
  return play;
}

// Counts the record down to `now`: banked time that was in use is gone, ended plans are dropped.
function settle(record, now) {
  const m = copy(record);
  let t = Math.min(Number(m.asOf) || now, now);
  while (t < now) {
    const s = at(m, t);
    if (!s) break;
    const to = Math.min(now, s.until);
    if (s.kind === 'bank') m.bank[s.level] -= to - t;
    t = to;
  }
  for (const l of Object.keys(m.bank)) if (!(m.bank[l] > 0)) delete m.bank[l];
  for (const [id, p] of Object.entries(m.play)) if (!(p.endMs > now)) delete m.play[id];
  m.asOf = now;
  return m;
}

// The level now, when that level ends, and what comes after it (null if nothing).
function status(record, now) {
  const m = settle(record, now);
  const first = at(m, now);
  if (!first) return null;
  let t = now, sim = m, s = first;
  while (s && s.level === first.level) {
    t = s.until;
    sim = settle(sim, t);
    s = at(sim, t);
  }
  return { level: first.level, kind: first.kind, tokenId: first.tokenId || null, endMs: t, next: s ? s.level : null };
}

module.exports = { RANK, empty, copy, settle, status };
