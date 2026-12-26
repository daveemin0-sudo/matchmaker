/* My padi says: a friend writes one line about a member, without needing an account.

   padi_codes/{code}   { uid, atMs }                                   the member's private link
   padi_notes/{id}     { owner, name, known, text, shown, atMs }       what friends wrote
   Both are read and written only here (the Firestore rules give phones no access).

   Nothing a friend writes is public until the member chooses to show it, and the member can
   never change a friend's words: only show, hide or delete them. */
const crypto = require('node:crypto');
const { checkText } = require('./gist');

const KNOWN = ['Less than a year', '1 to 3 years', '4 to 9 years', '10 years or more', 'We’re family'];
const MAX_SHOWN = 3;
const MAX_KEPT = 20;
const CODE = /^[A-Za-z0-9]{12}$/;
const LINK = 'https://hookmebysam.com/padi?c=';

// The same sum as cloth.js, for someone who hasn't chosen a cloth.
function clothFromId(id) {
  let h = 2166136261;
  for (const ch of String(id)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `${(h >>> 3) % 8}-${(h >>> 11) % 6}`;
}
const newCode = () => { let c = ''; while (c.length < 12) c += crypto.randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, ''); return c.slice(0, 12); };
function friendName(value) {
  const name = String(typeof value === 'string' ? value : '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]{1,23}$/u.test(name) ? name : '';
}
// As it goes out on a profile: checked again, because it is shown to everyone.
function onProfile(list) {
  return (Array.isArray(list) ? list : []).filter(n => n && typeof n.text === 'string' && n.text && typeof n.name === 'string' && n.name)
    .slice(0, MAX_SHOWN).map(n => ({ name: n.name.slice(0, 24), known: KNOWN.includes(n.known) ? n.known : '', text: n.text.slice(0, 140) }));
}

function install(app, d) {
  const { db, requireAuth, rateLimit, limited, photoLink, serverOrigin, sendPushToUser, now = () => Date.now() } = d;
  const codes = () => db.collection('padi_codes'), notes = () => db.collection('padi_notes');
  const fail = (res, status, error, code) => res.status(status).json({ success: false, error, ...(code ? { code } : {}) });
  const mineOut = (s) => { const n = s.data() || {}; return { id: s.id, name: n.name, known: n.known, text: n.text, shown: n.shown === true, atMs: n.atMs }; };
  const byNew = (a, b) => b.atMs - a.atMs;

  async function publish(uid) {
    const snap = await notes().where('owner', '==', uid).get();
    const shown = snap.docs.map(s => s.data() || {}).filter(n => n.shown === true).sort(byNew);
    await db.collection('public_profiles').doc(uid).set({ padi: onProfile(shown) }, { merge: true });
  }

  app.get('/padi', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      if (!rateLimit('padi:' + uid, 40, 60 * 1000)) return fail(res, 429, 'Please slow down.');
      const snap = await notes().where('owner', '==', uid).get();
      return res.json({ success: true, notes: snap.docs.map(mineOut).sort(byNew), maxShown: MAX_SHOWN });
    } catch (err) {
      console.error('padi error:', err.message);
      return fail(res, 500, 'Could not load what your friends said.');
    }
  });

  // The member's link. { renew: true } makes a new one, and the old one stops working.
  app.post('/padi/link', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      if (!(await limited('padi-link:' + uid, 20, 60 * 60 * 1000))) return fail(res, 429, 'Please try again later.');
      const old = await codes().where('uid', '==', uid).get();
      if (old.docs.length && (req.body || {}).renew !== true) return res.json({ success: true, link: LINK + old.docs[0].id });
      const code = newCode();
      await codes().doc(code).set({ uid, atMs: now() });
      for (const s of old.docs) await s.ref.delete();
      return res.json({ success: true, link: LINK + code });
    } catch (err) {
      console.error('padi link error:', err.message);
      return fail(res, 500, 'Could not make your link. Please try again.');
    }
  });

  app.post('/padi/decide', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, { id, action } = req.body || {};
      if (!rateLimit('padi-decide:' + uid, 40, 60 * 1000)) return fail(res, 429, 'Please slow down.');
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(id) || !['show', 'hide', 'delete'].includes(action)) return fail(res, 400, 'Invalid request.');
      const ref = notes().doc(id), snap = await ref.get();
      if (!snap.exists || (snap.data() || {}).owner !== uid) return fail(res, 404, 'That note is no longer here.');
      if (action === 'show') {
        if (!(await db.collection('public_profiles').doc(uid).get()).exists) return fail(res, 403, 'Finish your profile first.', 'profile_needed');
        const all = await notes().where('owner', '==', uid).get();
        if (all.docs.filter(s => s.id !== id && (s.data() || {}).shown === true).length >= MAX_SHOWN) return fail(res, 409, `You can show ${MAX_SHOWN} at a time. Hide one first.`, 'full');
        await ref.set({ shown: true }, { merge: true });
      } else if (action === 'hide') await ref.set({ shown: false }, { merge: true });
      else await ref.delete();
      if (action === 'show' || (snap.data() || {}).shown === true) await publish(uid);
      return res.json({ success: true });
    } catch (err) {
      console.error('padi decide error:', err.message);
      return fail(res, 500, 'That didn’t save. Please try again.');
    }
  });

  // ── The friend's page (hookmebysam.com/padi?c=…): no account, so everything is counted per network ──
  async function ownerOf(code) {
    if (!CODE.test(code || '')) return null;
    const c = await codes().doc(code).get();
    if (!c.exists) return null;
    const uid = (c.data() || {}).uid;
    const [pub, user] = await Promise.all([db.collection('public_profiles').doc(uid).get(), db.collection('users').doc(uid).get()]);
    const p = (pub.exists && pub.data()) || null;
    if (!p || p.active !== true) return null;
    return { uid, p, u: (user.exists && user.data()) || {}, first: (String(p.displayName || '').trim().split(/\s+/)[0] || 'Your friend').slice(0, 24) };
  }

  app.get('/padi/page/:code', async (req, res) => {
    try {
      if (!rateLimit('padi-page:' + req.ip, 60, 60 * 1000)) return fail(res, 429, 'Please try again in a minute.');
      const o = await ownerOf(req.params.code);
      if (!o) return fail(res, 404, 'This link no longer works. Ask your friend for a new one.');
      res.set('Cache-Control', 'no-store');
      return res.json({ success: true, name: o.first, image: photoLink(serverOrigin(req), o.uid, o.p.image || o.p.avatar || (Array.isArray(o.p.photos) && o.p.photos[0]) || ''), cloth: /^[0-7]-[0-5]$/.test(o.p.cloth || '') ? o.p.cloth : clothFromId(o.uid), known: KNOWN });
    } catch (err) {
      console.error('padi page error:', err.message);
      return fail(res, 500, 'Something went wrong. Please try again.');
    }
  });

  app.post('/padi/page/:code', async (req, res) => {
    try {
      if (!(await limited('padi-write:' + req.ip, 15, 60 * 60 * 1000))) return fail(res, 429, 'Too many notes from here. Please try again later.');
      const o = await ownerOf(req.params.code);
      if (!o) return fail(res, 404, 'This link no longer works. Ask your friend for a new one.');
      const b = req.body || {}, name = friendName(b.name);
      if (!name) return fail(res, 400, 'Write your first name, using letters only.');
      if (!KNOWN.includes(b.known)) return fail(res, 400, 'Choose how long you’ve known each other.');
      const t = checkText(b.text);
      if (t.error) return fail(res, 400, t.error.replace(' You can share those once you match.', ''));
      const all = await notes().where('owner', '==', o.uid).get();
      const again = all.docs.some(s => { const n = s.data() || {}; return n.name === name && n.text === t.text; });
      if (!again) {
        if (all.docs.length >= MAX_KEPT) return fail(res, 409, `${o.first} has plenty of notes already. Tell them you tried.`);
        await notes().doc(crypto.randomBytes(12).toString('hex')).set({ owner: o.uid, name, known: b.known, text: t.text, shown: false, atMs: now() });
        sendPushToUser(o.uid, { title: `${name} wrote about you`, body: 'Read it and choose if it shows on your profile.', data: { type: 'padi_note' } }).catch(err => console.warn('padi push failed:', err.message));
      }
      const ref = /^[A-Z0-9]{4,12}$/i.test(o.u.referralCode || '') ? o.u.referralCode : '';
      return res.json({ success: true, join: 'https://hookmebysam.com/' + (ref ? `?ref=${ref}` : '') });
    } catch (err) {
      console.error('padi write error:', err.message);
      return fail(res, 500, 'That didn’t send. Please try again.');
    }
  });

  return {
    async evidence(uid) {
      const p = (await db.collection('public_profiles').doc(uid).get()).data() || {};
      return onProfile(p.padi);
    }
  };
}

module.exports = { install, clothFromId, onProfile, friendName, KNOWN, MAX_SHOWN };
