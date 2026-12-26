/* A comment with a like: a few words about one photo or one answer on someone's profile.
   Free for everyone. It is kept on the like itself:
   swipes/{id} { …, note, noteAbout?: { kind, text, photo? } }

   Who sees it before a match is unchanged: Gold sees it in Likes you, and Platinum likes and
   Super Likes show it first in Discover. For everyone else it becomes the first message in the
   chat when they match, so nothing anyone writes is lost. */
const KINDS = new Set(['photo', 'prompt', 'gist', 'padi', 'bio']);
const MAX_COMMENT = 140;
const same = (a, b) => String(a || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim();
const short = (v) => { const t = [...String(v || '').replace(/\s+/g, ' ').trim()]; return t.length > 120 ? t.slice(0, 119).join('') + '…' : t.join(''); };

// What the comment is about, taken from their profile and never from the phone's word for it.
// Something they have changed or removed since is simply left out.
function pickAbout(about, profile, links) {
  if (!about || typeof about !== 'object' || !KINDS.has(about.kind)) return null;
  const said = String(about.text || ''), p = profile || {};
  if (about.kind === 'photo') {
    const hit = links.find(l => l.link && l.link.split('/').pop() === said.split('/').pop());
    return hit ? { kind: 'photo', text: '', photo: hit.key } : null;
  }
  if (!said.trim()) return null;
  const texts = { prompt: (p.prompts || []).map(x => x && x.answer), padi: (p.padi || []).map(x => x && x.text), gist: [p.gist && p.gist.answer], bio: [p.bio] }[about.kind];
  const hit = texts.find(t => t && same(t, said));
  return hit ? { kind: about.kind, text: short(hit) } : null;
}

function install(d) {
  const { db, admin, photoLinks, memberName } = d;
  const stampMs = (v) => (v && v.toMillis ? v.toMillis() : Number(new Date(v)) || 0);

  // The newest comment from one person to another, if their like still stands.
  function latestComment(docs) {
    return docs.map(s => ({ id: s.id, ...(s.data() || {}) }))
      .filter(v => v.note && !v.unmatched && !v.blocked && ['like', 'superlike'].includes(v.action))
      .sort((a, b) => stampMs(b.timestamp) - stampMs(a.timestamp))[0] || null;
  }

  // They matched: what each wrote with their like opens the chat. Safe to run twice.
  async function onMatch(one, two, origin) {
    const match = db.collection('matches').doc([one, two].sort().join('_')), swipes = db.collection('swipes');
    const [a, b, profOne, profTwo] = await Promise.all([
      swipes.where('fromUserId', '==', one).where('toUserId', '==', two).get(), swipes.where('fromUserId', '==', two).where('toUserId', '==', one).get(),
      db.collection('public_profiles').doc(one).get(), db.collection('public_profiles').doc(two).get()
    ]);
    // The earlier comment first, so the chat reads in the order things were said.
    const said = [{ from: one, to: two, c: latestComment(a.docs), prof: profTwo }, { from: two, to: one, c: latestComment(b.docs), prof: profOne }]
      .filter(x => x.c).sort((x, y) => stampMs(x.c.timestamp) - stampMs(y.c.timestamp));
    for (const { from, to, c, prof } of said) {
      const p = (prof.exists && prof.data()) || {}, about = c.noteAbout || null;
      const name = memberName(p.displayName || p.name, 'Your match');
      const photo = about && about.photo ? (photoLinks(origin, to, p).find(l => l.key === about.photo) || {}).link || '' : '';
      const ref = match.collection('messages').doc(`like_${c.id}`);
      await db.runTransaction(async (tx) => {
        const [m, there] = [await tx.get(match), await tx.get(ref)];
        if (!m.exists || (m.data() || {}).blocked === true || there.exists) return;
        tx.set(ref, {
          sender: from, text: c.note, isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: false, duration: '', read: false,
          timestamp: admin.firestore.FieldValue.serverTimestamp(), sentFrom: 'like',
          ...(about ? { replyTo: { id: '', text: about.kind === 'photo' ? 'Photo' : about.text, senderName: `${name}’s profile`, ...(photo ? { imageUrl: photo } : {}) } } : {})
        });
        tx.set(match, { lastMessage: c.note.slice(0, 200), lastSender: from, lastUpdated: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      });
    }
  }

  // Kept with a report: what the reported person wrote to the reporter with a like.
  async function evidence(uid, reporter) {
    const s = await db.collection('swipes').where('fromUserId', '==', uid).where('toUserId', '==', reporter).get();
    return s.docs.map(x => x.data() || {}).filter(v => v.note).slice(0, 5).map(v => ({ text: String(v.note), atMs: stampMs(v.timestamp) }));
  }
  return { onMatch, evidence };
}

module.exports = { install, pickAbout, MAX_COMMENT };
