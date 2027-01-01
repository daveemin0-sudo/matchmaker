'use strict';
/*
 * The Verified badge after a change of photos.
 *
 * A badge says "the person in the live selfie is the person in these photos", so it can't stay on
 * a profile whose photos were all swapped for someone else's. When a verified member's photos
 * change, this runs in the background, after the save has already been answered:
 *   - every photo they were verified with is still there, or one the check matched is: nothing to do;
 *   - otherwise the photos are compared with the verification selfie we already keep. One that
 *     shows the same person is enough. None: the badge is paused, the app says why, and the member
 *     can verify again;
 *   - no selfie to compare with (verified by hand, or a selfie that can't be read): the badge stays
 *     while at least one photo from when it was given is still there;
 *   - a fault on our side never pauses a badge: it stays, and the check is tried again later.
 * A badge that a person gave by hand or after looking is trusted further: one of the photos they
 * looked at is enough to keep it, whatever the automatic check makes of it.
 *
 * Kept on verifications/{uid} (server only):
 *   badgePhotos   the photos it was given for, or last confirmed with (as short keys)
 *   badgeMatched  the ones the check matched to the selfie
 *   badgeSeen     the set of photos last decided on, so the same photos aren't checked twice
 *   badgeCheckDue a check that hasn't finished yet
 */
const NOTES = {
  no_match: 'Your profile photos changed, and we couldn’t find you in the new ones. Add a clear photo of your face, then verify again. It takes about a minute.',
  not_compared: 'All the photos you were verified with have been replaced. Verify again with your new ones. It takes about a minute.'
};

function install(d) {
  const { db, photoKey, photosOf, runFaceCheck, cloud, logAutoAction, sendPushToUser } = d;
  const verification = (uid) => db.collection('verifications').doc(uid);
  const keysOf = (photos) => [...new Set((photos || []).filter(Boolean).map(photoKey))];
  const setName = (keys) => photoKey([...keys].sort().join(','));
  const selfiesOf = (v) => [...new Set([].concat(v.frames || [], v.selfieUrl || []).filter(u => typeof u === 'string' && u))].slice(0, 3);

  // The badge was just given. judged: it was given for the photos sent with the selfie, rather
  // than for the ones on the profile now (an admin's "Give badge").
  async function given(uid, { judged = true } = {}) {
    const [uSnap, vSnap] = await Promise.all([db.collection('users').doc(uid).get(), verification(uid).get()]);
    const v = (vSnap.exists && vSnap.data()) || {};
    const then = judged ? keysOf(v.profilePhotos) : [];
    const keys = then.length ? then : keysOf(await photosOf(uSnap.data() || {}));
    await verification(uid).set({ badgePhotos: keys, badgeMatched: [], badgeSeen: '', badgeCheckDue: false }, { merge: true });
  }

  async function compare(v, photos) {
    const selfies = selfiesOf(v);
    if (!cloud || !selfies.length) return { cannot: true };
    let r;
    try { r = await runFaceCheck({ kind: 'badge', frameUrls: selfies, photoUrls: photos, cloud }); }
    catch (err) { console.error('badge check failed:', err.message); return { fault: true }; }
    if (!r || typeof r.usable !== 'boolean' || !Array.isArray(r.matched)) return { fault: true };
    if (!r.usable) return r.fault ? { fault: true } : { cannot: true };
    if (r.anyMatch) return { match: true, matched: r.matched };
    if (r.fault) return { fault: true };
    return r.unsure ? { cannot: true } : { match: false };
  }

  async function pause(uid, name, detail) {
    await verification(uid).set({ status: 'paused', pausedAtMs: Date.now(), badgeCheckDue: false }, { merge: true });
    await db.collection('public_profiles').doc(uid).set({ verified: false }, { merge: true });
    await db.collection('users').doc(uid).set({ isVerified: false, photoVerification: 'paused', photoVerificationNote: NOTES[detail.why] }, { merge: true });
    await logAutoAction('badge_paused', uid, name, detail);
    Promise.resolve(sendPushToUser(uid, { title: 'Your Verified badge is paused', body: 'Your profile photos changed. Open Hook Me by Sam to verify again.', data: { type: 'badge_paused' } })).catch(() => {});
  }

  // before: the photos the profile showed until this save. Only used the first time, for members
  // verified before this check existed.
  async function review(uid, before) {
    for (let round = 0; round < 3; round++) {
      const [uSnap, vSnap] = await Promise.all([db.collection('users').doc(uid).get(), verification(uid).get()]);
      const u = (uSnap.exists && uSnap.data()) || {}, v = (vSnap.exists && vSnap.data()) || {};
      if (u.isVerified !== true || u.deletedAt || u.mergedInto) {
        if (v.badgeCheckDue) await verification(uid).set({ badgeCheckDue: false }, { merge: true });
        return 'no_badge';
      }
      const photos = await photosOf(u), keys = keysOf(photos);
      if (!keys.length) return 'kept'; // no photos to vouch for; the next one added is looked at
      let known = Array.isArray(v.badgePhotos) ? v.badgePhotos : null;
      if (!known) {
        known = keysOf(before);
        if (!known.length) known = keysOf(v.profilePhotos);
        if (!known.length) known = keys;
        await verification(uid).set({ badgePhotos: known }, { merge: true });
      }
      const now = new Set(keys), seen = setName(keys);
      const settled = known.every(k => now.has(k)) || (v.badgeMatched || []).some(k => now.has(k)) || v.badgeSeen === seen;
      if (settled) {
        if (v.badgeCheckDue) await verification(uid).set({ badgeCheckDue: false }, { merge: true });
        return 'kept';
      }
      // Written down first: if the server restarts during the check, the next sweep picks it up.
      await verification(uid).set({ badgeCheckDue: true }, { merge: true });
      const old = photos.filter(p => known.includes(photoKey(p)));
      const result = await compare(v, [...old, ...photos.filter(p => !old.includes(p))]);
      if (result.fault) return 'later';
      // Changed again while the check ran? Decide on what's there now.
      const again = ((await db.collection('users').doc(uid).get()).data()) || {};
      if (again.isVerified !== true) continue;
      if (setName(keysOf(await photosOf(again))) !== seen) continue;
      if (result.match) {
        await verification(uid).set({ badgePhotos: keys, badgeMatched: keysOf(result.matched), badgeSeen: seen, badgeCheckDue: false }, { merge: true });
        return 'kept';
      }
      const byPerson = v.autoApproved !== true;
      if (old.length && (result.cannot || byPerson)) {
        await verification(uid).set({ badgeSeen: seen, badgeCheckDue: false }, { merge: true });
        return 'kept';
      }
      await pause(uid, u.displayName || u.name || '', { why: result.cannot ? 'not_compared' : 'no_match', photos: keys.length });
      return 'paused';
    }
    return 'later';
  }

  // One check at a time for each member; a save that comes in meanwhile is looked at right after.
  const running = new Map();
  function photosChanged(uid, before = []) {
    const now = running.get(uid);
    if (now) { now.again = true; return now.done; }
    const job = { again: false, done: null };
    running.set(uid, job);
    job.done = (async () => {
      try {
        let out;
        do { job.again = false; out = await review(uid, before); } while (job.again);
        return out;
      } catch (err) { console.error('badge review error:', err.message); return 'later'; }
      finally { running.delete(uid); }
    })();
    return job.done;
  }

  // Checks that couldn't finish (a fault, or a restart in the middle).
  async function retryDue(limit = 25) {
    const snap = await db.collection('verifications').where('badgeCheckDue', '==', true).limit(limit).get();
    for (const s of snap.docs) await photosChanged(s.id);
    return snap.docs.length;
  }

  return { given, photosChanged, retryDue };
}

module.exports = { install, NOTES };
