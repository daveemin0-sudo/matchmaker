/* The date check-in: "Are you safe?", asked at the time someone chose in Share my date, with the app
   closed too. The phone keeps the plan (who, where, the friend). This server is told only when to ask.

   date_checks/{uid}_{id} { uid, id, atMs, seq, dueAtMs, asks, fails, doneAtMs? }, written only here.
   `id` stands for the phone the plan is on: a phone holds one plan, so its newest word (the highest
   `seq`, which is that phone's clock) is the one that counts, and two phones never undo each other.

   - Asked when due, 10 minutes later and 30 minutes later, then never again. Nobody else is told
     when there is no answer, and the app says so.
   - Only the person's own answer stops it. Being unmatched or blocked, or the other person calling
     the date off, doesn't: that could be the very reason to ask.
   - Their Reminders switch and the quiet hours don't apply: they asked for this one.
   - The time is in the database, so a restart only delays it. Each ask is claimed for two minutes
     and counted once it has gone out: a server that stops halfway leaves it to be sent again, as
     a second notification in place of the first rather than none.
   - The words say nothing about a date, as somebody else may be looking at the phone. */
const MINUTE = 60 * 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const AGAIN_MS = [10 * MINUTE, 20 * MINUTE]; // after the first ask, after the second
const CLAIM_MS = 2 * MINUTE;
const MAX_FAILS = 5;
const CLOCKS_MS = 10 * MINUTE; // how far a phone's clock may be behind
const KEEP_MS = DAY; // nothing is kept, or asked, a day after its time
const FAR_MS = 62 * DAY;
const ASKS = [
  { title: 'Time to check in', body: 'Tap to say how you’re doing.' },
  { title: 'Checking in again', body: 'Tap to say how you’re doing.' },
  { title: 'Checking in one last time', body: 'We won’t ask again after this. Tap to answer.' }
];

function install(app, d) {
  const { db, requireAuth, limited, sendPushToUser, now = () => Date.now() } = d;
  const fail = (res, status, error) => res.status(status).json({ success: false, error });
  const checks = () => db.collection('date_checks');
  const of = async (uid) => (await checks().where('uid', '==', uid).get()).docs;
  const done = (old, seq) => ({ uid: old.uid, id: old.id, seq, atMs: old.atMs, asks: 0, fails: 0, doneAtMs: now(), dueAtMs: now() + KEEP_MS });

  /* { id, atMs, seq }: ask at atMs, or 0 when they're home or it is off. Answers the time that holds
     (0 for none) and how many phones it can be sent to. */
  app.post('/date-check', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, body = req.body || {}, atMs = Number(body.atMs), seq = Number(body.seq), id = String(body.id || '');
      if (!/^[A-Za-z0-9]{0,40}$/.test(id) || !Number.isFinite(atMs) || !Number.isFinite(seq) || seq <= 0) return fail(res, 400, 'Invalid check-in.');
      if (atMs && (atMs < now() - KEEP_MS || atMs > now() + FAR_MS)) return fail(res, 400, 'Pick a time in the next two months.');
      if (!(await limited('date-check:' + uid, 120, HOUR))) return fail(res, 429, 'Please slow down.');
      let holds = 0;
      if (id) {
        const ref = checks().doc(`${uid}_${id}`);
        holds = await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref), old = snap.exists ? snap.data() || {} : null;
          // One that took the long way round never undoes a newer one. Answered ones are kept for a
          // day, so a late copy of the plan can't start it again.
          if (old && Number(old.seq) >= seq) return old.doneAtMs ? 0 : old.atMs;
          if (!atMs) { if (old) tx.set(ref, done(old, seq)); return 0; }
          tx.set(ref, { uid, id, seq, atMs, asks: 0, fails: 0, dueAtMs: atMs });
          return atMs;
        });
      } else {
        // From a phone that got the notification but doesn't have the plan. It is about what had been
        // asked when they answered (`seq` is that moment), never about a plan for later.
        for (const doc of await of(uid)) await db.runTransaction(async (tx) => {
          const snap = await tx.get(doc.ref), old = snap.exists ? snap.data() || {} : null;
          if (!old || old.doneAtMs || Number(old.atMs) > seq + CLOCKS_MS || (atMs && atMs <= old.atMs)) return;
          // The plan's own phone keeps the last word, so its `seq` stays.
          tx.set(doc.ref, atMs ? { ...old, atMs, asks: 0, fails: 0, dueAtMs: atMs } : done(old, old.seq));
          if (atMs) holds = atMs;
        });
      }
      const devices = holds ? (await db.collection('fcm_tokens').doc(uid).collection('tokens').get()).docs.length : 0;
      return res.json({ success: true, atMs: holds, devices });
    } catch (err) {
      console.error('date check error:', err.message);
      return fail(res, 500, 'Could not set the check-in. Please try again.');
    }
  });

  async function askOne(doc) {
    const claimed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc.ref), s = snap.exists ? snap.data() || {} : null;
      if (!s || Number(s.dueAtMs) > now()) return null;
      if (s.doneAtMs || Number(s.asks) >= ASKS.length || now() > Number(s.atMs) + KEEP_MS) { tx.delete(doc.ref); return null; }
      const next = { ...s, dueAtMs: now() + CLAIM_MS };
      tx.set(doc.ref, next);
      return next;
    });
    if (!claimed) return;
    const n = Number(claimed.asks) || 0;
    let went = false;
    try {
      const r = await sendPushToUser(claimed.uid, { ...ASKS[n], data: { type: 'date_check' }, urgent: true, ttlSeconds: 12 * 3600 });
      went = !(r && r.devices > 0 && !(r.sent > 0)); // no phone to send to is no reason to hurry the next one
    } catch (err) { console.warn('date check push failed:', err.message); }
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc.ref), s = snap.exists ? snap.data() || {} : null;
      if (!s || s.doneAtMs || s.seq !== claimed.seq || s.atMs !== claimed.atMs || s.dueAtMs !== claimed.dueAtMs) return; // answered or changed meanwhile
      const fails = went ? 0 : (Number(s.fails) || 0) + 1;
      if (!went && fails < MAX_FAILS) { tx.set(doc.ref, { ...s, fails, dueAtMs: now() + fails * MINUTE }); return; }
      const asks = n + 1;
      tx.set(doc.ref, { ...s, asks, fails: 0, dueAtMs: asks < ASKS.length ? now() + AGAIN_MS[asks - 1] : Math.max(now(), Number(s.atMs)) + KEEP_MS });
    });
  }

  let sweeping = false;
  async function sweep() {
    if (sweeping) return;
    sweeping = true;
    try {
      const due = (await db.collection('date_checks').where('dueAtMs', '<=', now()).limit(300).get()).docs;
      // Ten at a time; one person's trouble never stops the rest.
      for (let i = 0; i < due.length; i += 10) await Promise.all(due.slice(i, i + 10).map(doc => askOne(doc).catch(err => console.warn('date check failed:', err.message))));
    } catch (err) { console.error('date check sweep error:', err.message); } finally { sweeping = false; }
  }
  const forget = async (uid) => { await Promise.all((await of(uid)).map(d => d.ref.delete())); };
  return { sweep, forget };
}

module.exports = { install };
