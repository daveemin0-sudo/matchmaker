/* Birthdays. A member types theirs once, at sign-up or in Edit profile. It is kept here, where no app
   can write (birth_dates/{uid}, which the database rules give nobody access to), so an account can't be
   given another age by changing its own record. It may be corrected once, for a mistyped year; after
   that it stays. Members who joined with only an age have no record here and keep that age.

   birth_dates/{uid} { birthDate: 'YYYY-MM-DD', changes, setAtMs } */
const ADULT = 18, OLDEST = 100, CORRECTIONS = 1;
const lagosToday = (ms = Date.now()) => new Date(ms + 3600 * 1000).toISOString().slice(0, 10);

// The date itself when it is a real day that has been, otherwise ''.
function realDate(value, today = lagosToday()) {
  const v = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  const day = v ? new Date(v + 'T00:00:00Z') : null;
  return day && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === v && v >= '1900-01-01' && v <= today ? v : '';
}
function ageOn(birthDate, today = lagosToday()) {
  const [y, m, d] = birthDate.split('-').map(Number), [Y, M, D] = today.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
}

function install({ db }) {
  const ref = (uid) => db.collection('birth_dates').doc(uid);
  /* `wanted` is what the account says. Answers { birthDate, fixed, tooYoung }: the birthday that holds
     ('' if there is none), whether it can still be corrected, and whether `wanted` is under 18. */
  async function settle(uid, wanted) {
    const asked = realDate(wanted);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref(uid));
      const kept = snap.exists ? snap.data() : null;
      const holds = kept ? { birthDate: kept.birthDate, fixed: (kept.changes || 0) >= CORRECTIONS } : { birthDate: '', fixed: false };
      if (!asked || asked === holds.birthDate) return holds;
      const age = ageOn(asked);
      if (age < ADULT) return { ...holds, tooYoung: true };
      if (age > OLDEST || holds.fixed) return holds;
      const changes = kept ? (kept.changes || 0) + 1 : 0;
      tx.set(ref(uid), { birthDate: asked, changes, setAtMs: Date.now() });
      return { birthDate: asked, fixed: changes >= CORRECTIONS };
    });
  }
  const forget = (uid) => ref(uid).delete();
  return { settle, forget };
}

module.exports = { install, ageOn, realDate, lagosToday };
