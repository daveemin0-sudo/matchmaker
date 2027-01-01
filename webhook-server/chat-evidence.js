'use strict';
/*
 * What was said in a chat, kept for safety.
 *
 * Ending, clearing or deleting a chat removes it for both people, and that used to remove the
 * proof of a threat or a scam with it. So did "Delete for everyone". Three things are kept, and
 * only the server can read them (no database rule mentions them, so the rules refuse everyone):
 *
 *   report_chats/{reportId}  the last messages of the chat, saved with a report and shown to the
 *                            safety team next to it. Each message says "reporter" or "reported",
 *                            never an account id.
 *   ended_chats/{id}         a copy of the last 50 messages of a chat that was ended or cleared.
 *                            Deleted after 30 days. A report made in that time takes it along.
 *   removed_messages/{id}    one message its sender deleted for everyone: what it said, and its file.
 *                            Deleted after 30 days. A report made in that time takes it along.
 *
 * Nothing records who ended a chat, so nothing can give it away.
 */
const KEEP_MESSAGES = 50;
const KEEP_MS = 30 * 24 * 3600 * 1000;
const MAX_WITH_REPORT = 150; // the chat now, plus what was cleared or ended before it
const MAX_TEXT = 1000;
const SWEEP_EVERY_MS = 10 * 60 * 1000;

const msOf = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : (typeof t === 'number' ? t : 0));
const webLink = (v) => { const s = String(v || ''); return /^https:\/\//i.test(s) && s.length <= 2048 ? s : ''; };

// One message, cut down to what a person reviewing a report needs.
function plainMessage(id, m = {}) {
  const kind = m.deleted === true ? 'deleted' : m.viewOnce === true ? 'view_once' : m.isCall === true ? 'call'
    : m.isVoice === true || m.audioUrl ? 'voice' : m.isVideo === true || m.videoUrl ? 'video'
    : m.sticker === true ? 'sticker' : m.imageUrl ? 'photo' : 'text';
  const url = kind === 'voice' ? m.audioUrl : kind === 'video' ? (m.videoUrl || m.imageUrl) : kind === 'photo' || kind === 'sticker' ? m.imageUrl : '';
  return { id: String(id), from: String(m.sender || ''), kind, text: String(m.text || '').slice(0, MAX_TEXT).replace(/[\uD800-\uDBFF]$/, ''), url: webLink(url), atMs: msOf(m.timestamp) };
}

function install(app, d) {
  const { db, requireAuth, rateLimit, photoLink, serverOrigin, memberName, keepMediaAsEvidence } = d;
  const pairId = (a, b) => [a, b].sort().join('_');
  const live = (v, now = Date.now()) => Number(v.expiresAtMs) > now;

  async function lastMessages(matchId) {
    const snap = await db.collection('matches').doc(matchId).collection('messages').orderBy('timestamp', 'desc').limit(KEEP_MESSAGES).get();
    return snap.docs.map(s => plainMessage(s.id, s.data() || {})).sort((a, b) => a.atMs - b.atMs);
  }

  // Called just before a chat is ended or cleared. ended: the match goes too, so it shows in
  // both people's "Recently ended chats".
  async function keepCopy(one, two, { ended }) {
    const matchId = pairId(one, two);
    const [match, messages] = await Promise.all([db.collection('matches').doc(matchId).get(), lastMessages(matchId)]);
    if (!messages.length && !(ended && match.exists)) return false;
    const now = Date.now();
    // Their name and photo as they are now, for the list: someone who was blocked isn't shown new ones.
    const faces = {};
    if (ended && match.exists) for (const id of [one, two]) {
      const p = (await db.collection('public_profiles').doc(id).get()).data() || {};
      faces[id] = { name: String(memberName(p.displayName, 'Member')).trim().split(/\s+/)[0] || 'Member', photo: photoLink('', id, p.image || (p.photos || [])[0] || '') || '' };
    }
    await db.collection('ended_chats').doc().set({
      faces, matchId, users: [one, two].sort(), kind: ended && match.exists ? 'ended' : 'cleared', messages, endedAtMs: now, expiresAtMs: now + KEEP_MS
    });
    return true;
  }

  // Saves the chat between these two with a report. Returns how many messages were kept.
  async function saveWithReport(reportId, reporterId, reportedId) {
    const matchId = pairId(reporterId, reportedId);
    const [now, copies, gone] = await Promise.all([
      lastMessages(matchId),
      db.collection('ended_chats').where('matchId', '==', matchId).limit(50).get(),
      db.collection('removed_messages').where('matchId', '==', matchId).limit(500).get()
    ]);
    const all = new Map();
    for (const c of copies.docs) { const v = c.data() || {}; if (live(v)) for (const m of v.messages || []) all.set(m.id, m); }
    for (const m of now) if (m.kind !== 'deleted' || !all.has(m.id)) all.set(m.id, m);
    // What was deleted for everyone goes back in its place, marked as deleted.
    for (const c of gone.docs) { const v = c.data() || {}; if (live(v) && v.message) all.set(v.message.id, { ...v.message, removed: true }); }
    const messages = [...all.values()].filter(m => m.from === reporterId || m.from === reportedId)
      .sort((a, b) => a.atMs - b.atMs).slice(-MAX_WITH_REPORT)
      .map(({ kind, text, url, atMs, from, removed }) => ({ by: from === reporterId ? 'reporter' : 'reported', kind, text, url, atMs, ...(removed ? { removed: true } : {}) }));
    if (!messages.length) return 0;
    await db.collection('report_chats').doc(reportId).set({ reportId, reporterId, reportedUserId: reportedId, messages, savedAtMs: Date.now() });
    return messages.length;
  }

  // An account is being deleted. Copies of its ended chats go with it, like its chats. Reports
  // stay, like the reports themselves: what this person said about themselves as a reporter is
  // taken out, and the files they sent someone who reported them are kept with the report.
  async function accountDeleted(uid, nobody) {
    const copies = await db.collection('ended_chats').where('users', 'array-contains', uid).get();
    await Promise.all(copies.docs.map(s => s.ref.delete()));
    const gone = await db.collection('removed_messages').where('users', 'array-contains', uid).get();
    await Promise.all(gone.docs.map(s => s.ref.delete()));
    const mine = await db.collection('report_chats').where('reporterId', '==', uid).get();
    await Promise.all(mine.docs.map(s => s.ref.set({ reporterId: nobody, messages: ((s.data() || {}).messages || []).filter(m => m.by !== 'reporter') }, { merge: true })));
    const about = await db.collection('report_chats').where('reportedUserId', '==', uid).get();
    const files = new Set(about.docs.flatMap(s => ((s.data() || {}).messages || []).filter(m => m.by === 'reported' && m.url && m.kind !== 'sticker').map(m => m.url)));
    for (const url of files) await keepMediaAsEvidence(url).catch(() => {});
  }

  let sweptAt = 0;
  async function sweep(force = false) {
    const now = Date.now();
    if (!force && now - sweptAt < SWEEP_EVERY_MS) return 0;
    sweptAt = now;
    let removed = 0;
    for (const col of ['ended_chats', 'removed_messages']) for (;;) {
      const snap = await db.collection(col).where('expiresAtMs', '<=', now).limit(300).get();
      await Promise.all(snap.docs.map(s => s.ref.delete()));
      removed += snap.docs.length;
      if (snap.docs.length < 300) break;
    }
    return removed;
  }
  setInterval(() => { sweep(true).catch(err => console.error('ended chats sweep error:', err.message)); }, 30 * 60 * 1000).unref?.();

  // "Delete for everyone". The sender's phone has already marked the message deleted, which hides it
  // on both phones. Here what it said is put aside for 30 days and wiped from the chat.
  app.post('/chats/unsend', requireAuth, async (req, res) => {
    const uid = req.user.uid, matchId = String(req.body?.matchId || ''), messageId = String(req.body?.messageId || '');
    const users = matchId.split('_');
    if (users.length !== 2 || !users.includes(uid) || !/^[\w.-]{1,200}$/.test(matchId) || !/^[\w-]{1,200}$/.test(messageId)) return res.status(400).json({ success: false, error: 'Invalid message.' });
    if (!rateLimit('unsend:' + uid, 200, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    try {
      const ref = db.collection('matches').doc(matchId).collection('messages').doc(messageId);
      const snap = await ref.get(), m = snap.exists ? snap.data() || {} : null;
      if (!m) return res.json({ success: true }); // the chat has ended, and its copy has it
      if (m.sender !== uid) return res.status(403).json({ success: false, error: 'You can only delete your own messages.' });
      const said = plainMessage(messageId, { ...m, deleted: false });
      // Asked twice, or wiped by an older version of the app: there is nothing left to keep.
      if (said.text || said.url || m.imageUrl || m.audioUrl || m.videoUrl) {
        const now = Date.now(), copy = db.collection('removed_messages').doc(`${matchId}_${messageId}`);
        // The first copy stands: writing other words into the message afterwards doesn't change it.
        if (!(await copy.get()).exists) await copy.set({ matchId, users: [...users].sort(), message: said, removedAtMs: now, expiresAtMs: now + KEEP_MS });
      }
      await ref.update({ deleted: true, deletedAt: new Date(), text: '', imageUrl: '', audioUrl: '', videoUrl: '', replyTo: null, reactions: {} });
      return res.json({ success: true });
    } catch (err) {
      if (err.code === 5) return res.json({ success: true }); // gone in the meantime
      console.error('unsend error:', err.message);
      return res.status(500).json({ success: false, error: 'Could not delete the message.' });
    }
  });

  // "Recently ended chats": who, their photo and when, for 30 days, so someone who was unmatched
  // can still report. Nothing else, and never who ended it.
  app.get('/chats/ended', requireAuth, async (req, res) => {
    const uid = req.user.uid;
    if (!rateLimit('ended-chats:' + uid, 30, 10 * 60 * 1000)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    try {
      sweep().catch(err => console.error('ended chats sweep error:', err.message));
      const [copies, reports] = await Promise.all([
        db.collection('ended_chats').where('users', 'array-contains', uid).limit(300).get(),
        db.collection('reports').where('reporterId', '==', uid).limit(300).get()
      ]);
      const reported = new Set(reports.docs.map(s => (s.data() || {}).reportedUserId));
      const latest = new Map(), faces = new Map();
      for (const s of copies.docs) {
        const v = s.data() || {}, other = (v.users || []).find(u => u !== uid);
        if (v.kind === 'ended' && live(v) && other && !(latest.get(other) >= v.endedAtMs)) { latest.set(other, Number(v.endedAtMs)); faces.set(other, (v.faces || {})[other] || {}); }
      }
      const newest = [...latest].sort((a, b) => b[1] - a[1]).slice(0, 50);
      const origin = serverOrigin(req);
      const chats = await Promise.all(newest.map(async ([other, endedAt]) => {
        const [u, p, match] = await Promise.all([
          db.collection('users').doc(other).get(), db.collection('public_profiles').doc(other).get(), db.collection('matches').doc(pairId(uid, other)).get()
        ]);
        const who = (u.exists && u.data()) || null, prof = (p.exists && p.data()) || null;
        // Their account is gone, or the two of them matched again and can use the chat itself.
        if (!who || !prof || who.deletedAt || who.mergedInto || match.exists) return null;
        const face = faces.get(other);
        return { id: other, name: face.name || 'Member', photo: String(face.photo || '').replace(/^(?=\/)/, origin), endedAt, reported: reported.has(other) };
      }));
      return res.json({ success: true, chats: chats.filter(Boolean) });
    } catch (err) {
      console.error('chats/ended error:', err.message);
      return res.status(500).json({ success: false, error: 'Could not load your ended chats.' });
    }
  });

  return { keepCopy, saveWithReport, accountDeleted, sweep };
}

module.exports = { install, plainMessage, KEEP_MESSAGES, KEEP_MS };
