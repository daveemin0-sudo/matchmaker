/* Link-up: a plan to meet, inside a chat. One person suggests what, where and when; it is on when
   both have said they're in.

   It is a message in the chat, so it is deleted, reported and kept offline like any other:
   matches/{id}/messages/linkup_{lid}   { …message, linkupOpen, linkup: { what, place, atMs, in: [uid], state, by, offBy? } }
   state: 'open', 'off' (someone can't, or called it off) or 'moved' (a newer plan took its place;
   one whose time has passed stays as it was: they may well have met).
   Only this server writes linkup (the Firestore rules refuse it from phones), so nobody can say
   "I'm in" for the other person.

   Afterwards each can say whether they met, and whether they'd meet again. That is kept on their own
   account, which only they can read, and never in the chat:
   users/{uid}.met.{messageId}   { met: 'yes' | 'no', again?: 'yes' | 'no', with, atMs } */
const SOON_MS = 5 * 60 * 1000;
const FAR_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_WHAT = 60, MAX_PLACE = 80;

const clean = (v) => (typeof v !== 'string' ? '' : v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim());
// "Sat 27 Dec, 4 pm" on Nigeria's clock, for the words of the message. The card itself shows
// the time on the phone's own clock.
function whenText(atMs) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: false }).formatToParts(new Date(atMs)).map(x => [x.type, x.value]));
  const h = Number(p.hour) % 24;
  return `${p.weekday} ${p.day} ${p.month}, ${h % 12 || 12}${p.minute === '00' ? '' : ':' + p.minute} ${h < 12 ? 'am' : 'pm'}`;
}

function install(app, d) {
  const { db, admin, requireAuth, limited, assertActiveMatchAccess, tellChat, onPlan = () => {}, now = () => Date.now() } = d;
  const fail = (res, status, error, code) => res.status(status).json({ success: false, error, ...(code ? { code } : {}) });
  const stamp = () => admin.firestore.FieldValue.serverTimestamp();
  const message = (from, text) => ({ sender: from, text, isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: false, duration: '', read: false, timestamp: stamp(), sentFrom: 'linkup' });
  const goneText = 'This chat is no longer available.';

  // Who, and the chat between them. Replies by itself when there isn't one.
  async function chatWith(req, res) {
    const uid = req.user.uid, to = String((req.body || {}).to || '');
    if (!to || to === uid || /[/_]/.test(to)) { fail(res, 400, 'Invalid link-up.'); return null; }
    const matchId = [uid, to].sort().join('_');
    const snap = await assertActiveMatchAccess(uid, to, matchId);
    if ((snap.data() || {}).blocked === true) { fail(res, 403, goneText); return null; }
    const ref = db.collection('matches').doc(matchId);
    return { uid, to, matchId, ref, messages: ref.collection('messages') };
  }

  app.post('/linkup', requireAuth, async (req, res) => {
    try {
      const body = req.body || {}, what = clean(body.what), place = clean(body.place), atMs = Number(body.atMs);
      if (!/^[A-Za-z0-9]{16,40}$/.test(body.lid || '')) return fail(res, 400, 'Invalid link-up.');
      if (what.length < 2) return fail(res, 400, 'Say what you’ll do together.');
      if (place.length < 2) return fail(res, 400, 'Add where you’ll meet.');
      if ([...what].length > MAX_WHAT || [...place].length > MAX_PLACE) return fail(res, 400, 'Make it a little shorter.');
      if (!Number.isFinite(atMs) || atMs < now() + SOON_MS) return fail(res, 400, 'Pick a time that hasn’t passed.');
      if (atMs > now() + FAR_MS) return fail(res, 400, 'Pick a day in the next two months.');
      if (!(await limited('linkup:' + req.user.uid, 20, 60 * 60 * 1000))) return fail(res, 429, 'That’s a lot of plans. Try again later.');
      const c = await chatWith(req, res);
      if (!c) return;
      // They only take messages from verified people: the same goes for plans.
      const [them, me] = await Promise.all([db.collection('users').doc(c.to).get(), db.collection('users').doc(c.uid).get()]);
      if ((((them.data() || {}).privacy) || {}).onlyVerified === true && (me.data() || {}).isVerified !== true) return fail(res, 403, 'They only take messages from verified people. Verify your photo first.', 'verify');

      const msgRef = c.messages.doc('linkup_' + body.lid), text = `Link-up: ${whenText(atMs)}. ${what}, ${place}`;
      const open = await c.messages.where('linkupOpen', '==', true).get();
      const again = await db.runTransaction(async (tx) => {
        const mine = await tx.get(msgRef), old = [];
        if (mine.exists) return true;
        for (const s of open.docs) { const v = await tx.get(s.ref); if (v.exists) old.push(v); }
        for (const v of old) { const m = v.data() || {}; if (m.linkupOpen === true) tx.set(v.ref, { linkupOpen: false, linkup: { ...m.linkup, state: m.linkup.atMs < now() ? m.linkup.state : 'moved' } }, { merge: true }); }
        tx.set(msgRef, { ...message(c.uid, text), linkupOpen: true, linkup: { what, place, atMs, in: [c.uid], state: 'open', by: c.uid } });
        tx.set(c.ref, { lastMessage: text.slice(0, 200), lastSender: c.uid, lastUpdated: stamp() }, { merge: true });
        return false;
      });
      if (!again) Promise.resolve(tellChat(c.uid, c.to, c.matchId, `Link up? ${whenText(atMs)}`)).catch(err => console.warn('link-up push failed:', err.message));
      return res.json({ success: true, id: msgRef.id });
    } catch (err) {
      if (err.code === 'MATCH_ACCESS_DENIED') return fail(res, 403, goneText);
      console.error('link-up error:', err.message);
      return fail(res, 500, 'Could not send your plan. Please try again.');
    }
  });

  app.post('/linkup/met', requireAuth, async (req, res) => {
    try {
      const body = req.body || {}, id = String(body.id || ''), met = body.met, again = body.again;
      if (!/^linkup_[A-Za-z0-9]{16,40}$/.test(id) || !['yes', 'no'].includes(met) || !(again === undefined || (met === 'yes' && ['yes', 'no'].includes(again)))) return fail(res, 400, 'Invalid answer.');
      if (!(await limited('linkup-answer:' + req.user.uid, 60, 60 * 60 * 1000))) return fail(res, 429, 'Please slow down.');
      const c = await chatWith(req, res);
      if (!c) return;
      const snap = await c.messages.doc(id).get(), m = (snap.exists && snap.data()) || {}, plan = m.linkup;
      if (!plan || m.deleted === true) return fail(res, 404, 'That plan was deleted.', 'gone');
      if (plan.state !== 'open' || plan.in.length < 2 || plan.atMs > now()) return fail(res, 409, 'That link-up hasn’t happened.', 'not_yet');
      const answer = { met, ...(again ? { again } : {}), with: c.to, atMs: plan.atMs };
      // Written whole, so changing "yes" to "no" leaves no old "again" behind.
      await db.runTransaction(async (tx) => {
        const ref = db.collection('users').doc(c.uid), me = await tx.get(ref);
        if (me.exists) tx.update(ref, { met: { ...((me.data() || {}).met || {}), [id]: answer } });
      });
      return res.json({ success: true, met: answer });
    } catch (err) {
      if (err.code === 'MATCH_ACCESS_DENIED') return fail(res, 403, goneText);
      console.error('did you meet error:', err.message);
      return fail(res, 500, 'Could not save your answer. Please try again.');
    }
  });

  app.post('/linkup/answer', requireAuth, async (req, res) => {
    try {
      const body = req.body || {}, id = String(body.id || ''), yes = body.answer === 'in';
      if (!/^linkup_[A-Za-z0-9]{16,40}$/.test(id) || !['in', 'out'].includes(body.answer)) return fail(res, 400, 'Invalid answer.');
      if (!(await limited('linkup-answer:' + req.user.uid, 60, 60 * 60 * 1000))) return fail(res, 429, 'Please slow down.');
      const c = await chatWith(req, res);
      if (!c) return;
      const ref = c.messages.doc(id);
      const out = await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref), m = (snap.exists && snap.data()) || {}, plan = m.linkup;
        if (!plan || m.deleted === true) return { gone: true };
        const isIn = plan.in.includes(c.uid);
        if (plan.state === 'moved') return { moved: true };
        if (plan.state === 'off') return yes ? { off: true } : { again: true, plan };
        if (yes && isIn) return { again: true, plan };
        if (plan.atMs < now()) return { past: true };
        const next = yes ? { ...plan, in: [...plan.in, c.uid] } : { ...plan, state: 'off', offBy: c.uid };
        const when = whenText(plan.atMs);
        const text = yes ? `I’m in. See you ${when}.` : isIn ? `I’ve called off our link-up on ${when}.` : `I can’t make ${when}.`;
        tx.set(ref, { linkupOpen: yes, linkup: next }, { merge: true });
        if (yes) onPlan(tx, { matchId: c.matchId, messageId: id, users: [c.uid, c.to], atMs: plan.atMs }); // both are in
        // Said in the chat too, so it is seen however far up the plan is. Tapping it goes to the plan.
        tx.set(c.messages.doc(`${id}_${yes ? 'in' : 'off'}`), { ...message(c.uid, text), replyTo: { id, text: m.text || 'Link-up', senderName: 'Your link-up' } });
        tx.set(c.ref, { lastMessage: text, lastSender: c.uid, lastUpdated: stamp() }, { merge: true });
        return { plan: next, text };
      });
      if (out.gone) return fail(res, 404, 'That plan was deleted.', 'gone');
      if (out.moved) return fail(res, 409, 'There’s a newer plan in this chat.', 'moved');
      if (out.off) return fail(res, 409, 'That plan was called off. Suggest a new one.', 'off');
      if (out.past) return fail(res, 409, 'That time has passed. Suggest a new one.', 'past');
      if (!out.again) Promise.resolve(tellChat(c.uid, c.to, c.matchId, out.text)).catch(err => console.warn('link-up push failed:', err.message));
      return res.json({ success: true, linkup: out.plan });
    } catch (err) {
      if (err.code === 'MATCH_ACCESS_DENIED') return fail(res, 403, goneText);
      console.error('link-up answer error:', err.message);
      return fail(res, 500, 'Could not send your answer. Please try again.');
    }
  });
}

module.exports = { install, whenText };
