/* Today's gist: one question a day for everyone, answered in a line or a short voice note.

   gist_answers/{day}_{uid}          { day, uid, text | audioUrl + seconds, atMs }
   gist_replies/{day}_{from}_{to}    { day, from, to, text, about, atMs }
   Both are read and written only here (the Firestore rules give phones no access).

   A reply goes with a like, so the daily like limit still counts. It waits in the other person's
   Gist until they like back or pass; when they match it becomes the first message in the chat. */
const DAY_MS = 24 * 60 * 60 * 1000;
const CHANGES_AT_MS = 17 * 60 * 60 * 1000; // 17:00 UTC is 6 pm in Lagos, all year
const KEEP_DAYS = 7;
const MAX_TEXT = 140;
const MAX_SECONDS = 20;

const QUESTIONS = [
  'Which jollof wins?',
  'What song gets you on the dance floor every single time?',
  'What is your real order at the buka?',
  'Island or mainland, and why?',
  'What is the best thing your mum cooks?',
  'What did you believe as a child that makes you laugh now?',
  'What is your Sunday like, honestly?',
  'What can you talk about for an hour without stopping?',
  'What is the pettiest reason you said no to someone?',
  'Suya at midnight or puff-puff in the morning?',
  'What is one place in Nigeria everybody should see?',
  'What makes you leave a party early?',
  'Which film can you quote from start to finish?',
  'What is your best excuse for being late?',
  'What small thing makes your whole day better?',
  'What was the last thing that made you laugh out loud?',
  'What food do you refuse to share?',
  'What would you do with a free Friday and a full tank?',
  'What is your most Nigerian habit?',
  'Who taught you to dance, and did it work?',
  'What is the best advice an auntie ever gave you?',
  'What is your go-to karaoke song?',
  'Pounded yam, eba or amala?',
  'What do your friends always call you for?',
  'What is one thing you are proud of this year?',
  'What is your idea of a perfect first date?',
  'What is the bravest thing you have done?',
  'What do you do when NEPA takes the light?',
  'Which smell takes you straight back home?',
  'What is one rule in your house as a child that made no sense?',
  'What is your hidden talent?',
  'Beach, bush or city for a weekend away?',
  'What is the best gift you ever gave someone?',
  'What do you spend too much money on?',
  'What is your danfo or keke story?',
  'What makes someone attractive straight away?',
  'Which language do you want to learn, and for who?',
  'What is one thing you will never eat again?',
  'What was your first job, and how did it go?',
  'What would your friends say is your best quality?',
  'Early morning or late night, and what are you doing then?',
  'What is your comfort meal after a bad day?',
  'What is the most fun wedding you have been to?',
  'What is one thing you are learning right now?',
  'Garri with sugar, milk or groundnut?',
  'Which song is on repeat for you this week?',
  'What is your best NYSC or school story?',
  'What is something you changed your mind about?',
  'What do you do first when you wake up?',
  'If you opened a restaurant, what would it be called?',
  'What is a compliment you still remember?',
  'What is your weakness: small chops, asun or pepper soup?',
  'What is the longest you have waited for someone?',
  'What are you like when you really like someone?',
  'Which holiday did your family do best?',
  'What is one thing on your list for next year?',
  'What is your honest texting style?',
  'What game can nobody beat you at?',
  'What is the best thing about where you live?',
  'What would make you say yes to a second date?',
];

// The day a moment belongs to, and when the next question comes.
const dayOf = (ms) => Math.floor((ms - CHANGES_AT_MS) / DAY_MS);
const questionFor = (day) => QUESTIONS[((day % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length];
const endsAt = (day) => (day + 1) * DAY_MS + CHANGES_AT_MS;

const clean = (v) => (typeof v !== 'string' ? '' : v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim());
// Everybody can read an answer, so numbers, links and handles stay out of it.
function hasContact(text) {
  const t = text.toLowerCase();
  return /(?:\d[\s().-]*){7,}/.test(t) || /https?:|www\.|\b[a-z0-9-]+\.(?:com|ng|me|net|org|co|io|ly)\b/.test(t) || /(?:^|\s)@[a-z0-9_.]{3,}/.test(t) || /\b(?:whatsapp|telegram|snapchat|instagram)\b/.test(t);
}
function checkText(value) {
  const text = clean(value);
  if (text.length < 2) return { error: 'Write a few words first.' };
  if ([...text].length > MAX_TEXT) return { error: `Keep it to ${MAX_TEXT} characters.` };
  if (hasContact(text)) return { error: 'Leave out phone numbers, links and usernames. You can share those once you match.' };
  return { text };
}

function install(app, d) {
  const { db, admin, requireAuth, rateLimit, limited, needsEmailCode, emailUnverified, photoLink, serverOrigin, clothOf, incognitoOn, wantsFor, gendersFor, cloudinaryCloud, deleteHostedMedia, sendPushToUser, memberName, now = Date.now } = d;
  const answers = () => db.collection('gist_answers'), replies = () => db.collection('gist_replies');
  const fail = (res, status, error, code) => res.status(status).json({ success: false, error, ...(code ? { code } : {}) });

  // Everyone opens Gist around the same time, so a day's answers are kept for a few seconds.
  let cache = { day: null, at: 0, docs: [] };
  async function answersOn(day) {
    if (cache.day === day && now() - cache.at < 15000) return cache.docs;
    const snap = await answers().where('day', '==', day).limit(400).get();
    cache = { day, at: now(), docs: snap.docs.map(s => s.data() || {}).sort((a, b) => b.atMs - a.atMs) };
    return cache.docs;
  }
  let sweptAt = 0;
  async function sweep(day) {
    if (now() - sweptAt < 60 * 60 * 1000) return;
    sweptAt = now();
    for (const col of [answers(), replies()]) {
      const old = await col.where('day', '<=', day - KEEP_DAYS).limit(200).get();
      for (const s of old.docs) { const v = s.data() || {}; if (v.audioUrl) await deleteHostedMedia(v.audioUrl); await s.ref.delete(); }
    }
  }

  // Blocks (both ways) and what this member has already decided about people.
  async function decisions(uid) {
    const [byMe, ofMe, mine] = await Promise.all([
      db.collection('blocks').where('blockedBy', '==', uid).get(),
      db.collection('blocks').where('blockedUserId', '==', uid).get(),
      db.collection('swipes').where('fromUserId', '==', uid).get()
    ]);
    const blocked = new Set(), liked = new Set(), passed = new Set();
    byMe.forEach(s => blocked.add(String((s.data() || {}).blockedUserId)));
    ofMe.forEach(s => blocked.add(String((s.data() || {}).blockedBy)));
    mine.forEach(s => { const v = s.data() || {}; (v.action === 'pass' ? passed : liked).add(String(v.toUserId)); });
    return { blocked, liked, passed };
  }
  const ageOk = (p) => Number(p.age) >= 18;
  const face = (p) => p.image || p.avatar || (Array.isArray(p.photos) && p.photos[0]) || '';
  const person = (origin, id, p) => ({ id, name: p.displayName || 'User', age: Math.floor(Number(p.age)), image: photoLink(origin, id, face(p)), ...(clothOf(p) ? { cloth: clothOf(p) } : {}), ...(p.verified === true ? { isVerified: true } : {}) });
  const said = (a) => (a.audioUrl ? { audioUrl: a.audioUrl, seconds: a.seconds } : { text: a.text });

  app.get('/gist', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      if (!rateLimit('gist:' + uid, 40, 60 * 1000)) return fail(res, 429, 'Please slow down.');
      if (await needsEmailCode(req.userRecord)) return emailUnverified(res);
      const day = dayOf(now());
      const [all, mine, waiting, sent, meSnap, myPublicSnap, mind] = await Promise.all([
        answersOn(day), answers().doc(`${day}_${uid}`).get(),
        replies().where('to', '==', uid).get(), replies().where('from', '==', uid).get(),
        db.collection('users').doc(uid).get(), db.collection('public_profiles').doc(uid).get(), decisions(uid)
      ]);
      sweep(day).catch(err => console.warn('gist sweep failed:', err.message));
      const me = (meSnap.exists && meSnap.data()) || {}, pub = (myPublicSnap.exists && myPublicSnap.data()) || {};
      const myGender = String(pub.gender || '').toLowerCase();
      const want = gendersFor[String(me.interestedIn || '').toLowerCase()];
      const knownGender = Object.values(gendersFor).some(list => list.includes(myGender));

      const talk = all.filter(a => a.uid !== uid && !mind.blocked.has(a.uid) && !mind.passed.has(a.uid)).slice(0, 80);
      const asks = waiting.docs.map(s => s.data() || {})
        .filter(r => r.day > day - 3 && !mind.blocked.has(r.from) && !mind.passed.has(r.from) && !mind.liked.has(r.from))
        .sort((a, b) => b.atMs - a.atMs).slice(0, 30);
      const ids = [...new Set([...talk.map(a => a.uid), ...asks.map(r => r.from)])];
      const people = new Map();
      if (ids.length) (await db.getAll(...ids.map(id => db.collection('public_profiles').doc(id)))).forEach(s => { if (s.exists) people.set(s.id, s.data() || {}); });
      const wants = knownGender && talk.length ? await wantsFor(talk.map(a => a.uid)).catch(() => new Map()) : new Map();
      const here = (id) => { const p = people.get(id); return p && p.active === true && ageOk(p) && face(p) ? p : null; };
      const origin = serverOrigin(req);
      const replied = new Set(sent.docs.map(s => s.data() || {}).filter(r => r.day === day).map(r => r.to));

      const shown = talk.filter(a => {
        const p = here(a.uid);
        if (!p) return false;
        if (mind.liked.has(a.uid)) return true;
        // The same rules as Discover: it has to suit both people, and hidden people stay hidden.
        const gender = String(p.gender || '').toLowerCase(), theirs = gendersFor[wants.get(a.uid)];
        return !incognitoOn(p) && !(want && gender && !want.includes(gender)) && !(theirs && !theirs.includes(myGender));
      }).slice(0, 40);
      return res.json({
        success: true, day, question: questionFor(day), endsAt: endsAt(day),
        mine: mine.exists ? said(mine.data() || {}) : null,
        answers: shown.map(a => ({ ...person(origin, a.uid, people.get(a.uid)), ...said(a), liked: mind.liked.has(a.uid), replied: replied.has(a.uid) })),
        replies: asks.filter(r => here(r.from)).map(r => ({ ...person(origin, r.from, people.get(r.from)), reply: r.text, question: questionFor(r.day), atMs: r.atMs }))
      });
    } catch (err) {
      console.error('gist error:', err.message);
      return fail(res, 500, 'Could not load today’s gist.');
    }
  });

  app.post('/gist/answer', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, body = req.body || {}, day = dayOf(now());
      if (!(await limited('gist-answer:' + uid, 12, 60 * 60 * 1000))) return fail(res, 429, 'You have changed your answer many times. Try again later.');
      if (await needsEmailCode(req.userRecord)) return emailUnverified(res);
      if (Number(body.day) !== day) return fail(res, 409, 'There is a new question now.', 'new_question');
      const pubRef = db.collection('public_profiles').doc(uid), snap = await pubRef.get();
      const p = (snap.exists && snap.data()) || {};
      if (p.active !== true || !ageOk(p) || !face(p)) return fail(res, 403, 'Finish your profile and add a photo first, so people know who is talking.', 'profile_needed');

      const entry = { day, uid, atMs: now() };
      if (body.audioUrl) {
        const url = String(body.audioUrl), seconds = Math.round(Number(body.seconds));
        // Only a recording this member uploaded to our own media account.
        const mine = cloudinaryCloud && url.length < 600 && url.startsWith(`https://res.cloudinary.com/${cloudinaryCloud}/video/upload/`) && url.includes(`/hookme/voicenotes/${uid}/`) && !/[\s"'<>\\?#]|\.\./.test(url);
        if (!mine || !(seconds >= 1 && seconds <= MAX_SECONDS)) return fail(res, 400, 'That recording could not be used. Please record it again.');
        Object.assign(entry, { audioUrl: url, seconds });
      } else {
        const t = checkText(body.text);
        if (t.error) return fail(res, 400, t.error);
        entry.text = t.text;
      }
      const ref = answers().doc(`${day}_${uid}`), before = await ref.get();
      await ref.set(entry);
      const old = before.exists ? (before.data() || {}).audioUrl : '';
      if (old && old !== entry.audioUrl) await deleteHostedMedia(old);
      // A written answer also shows on their Discover card, for a week.
      await pubRef.set({ gist: entry.text ? { question: questionFor(day), answer: entry.text, atMs: entry.atMs } : null }, { merge: true });
      cache.at = 0;
      return res.json({ success: true, mine: said(entry) });
    } catch (err) {
      console.error('gist answer error:', err.message);
      return fail(res, 500, 'Could not save your answer. Please try again.');
    }
  });

  app.delete('/gist/answer', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, ref = answers().doc(`${dayOf(now())}_${uid}`);
      if (!rateLimit('gist-delete:' + uid, 20, 60 * 1000)) return fail(res, 429, 'Please slow down.');
      const snap = await ref.get();
      if (snap.exists) { await ref.delete(); await deleteHostedMedia((snap.data() || {}).audioUrl); }
      await db.collection('public_profiles').doc(uid).set({ gist: null }, { merge: true });
      cache.at = 0;
      return res.json({ success: true });
    } catch (err) {
      console.error('gist delete error:', err.message);
      return fail(res, 500, 'Could not remove your answer. Please try again.');
    }
  });

  // In the chat, a reply says what it was about.
  async function putInChat(matchId, r) {
    const ts = admin.firestore.FieldValue.serverTimestamp(), match = db.collection('matches').doc(matchId);
    const text = `Your gist: “${r.about}”\n\n${r.text}`;
    // The day and the two people name the message, so the same reply is never written twice.
    await match.collection('messages').doc(`gist_${r.day}_${r.from}`).set({
      sender: r.from, text, isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: false, duration: '', read: false, timestamp: ts, sentFrom: 'gist'
    });
    await match.set({ lastMessage: r.text.slice(0, 200), lastSender: r.from, lastUpdated: ts }, { merge: true });
  }

  app.post('/gist/reply', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, to = String((req.body || {}).to || ''), day = dayOf(now());
      if (!to || to === uid || /[/_]/.test(to)) return fail(res, 400, 'Invalid reply.');
      if (!(await limited('gist-reply:' + uid, 40, 60 * 60 * 1000))) return fail(res, 429, 'That is a lot of replies. Take a break and try again later.');
      if (Number((req.body || {}).day) !== day) return fail(res, 409, 'There is a new question now.', 'new_question');
      const t = checkText((req.body || {}).text);
      if (t.error) return fail(res, 400, t.error);
      const [answer, blockA, blockB, swipes] = await Promise.all([
        answers().doc(`${day}_${to}`).get(), db.collection('blocks').doc(`${uid}_${to}`).get(), db.collection('blocks').doc(`${to}_${uid}`).get(),
        db.collection('swipes').where('fromUserId', '==', uid).where('toUserId', '==', to).get()
      ]);
      if (!answer.exists || blockA.exists || blockB.exists) return fail(res, 404, 'That answer is no longer here.');
      // The like comes first (POST /swipes/record), where the daily limit is counted.
      if (!swipes.docs.some(s => ['like', 'superlike'].includes((s.data() || {}).action))) return fail(res, 409, 'Like them first, then reply.', 'like_first');
      const a = answer.data() || {};
      const r = { day, from: uid, to, text: t.text, about: a.audioUrl ? 'voice answer' : a.text, atMs: now() };
      const matchId = [uid, to].sort().join('_');
      const [match, meSnap, had] = await Promise.all([db.collection('matches').doc(matchId).get(), db.collection('users').doc(uid).get(), replies().doc(`${day}_${uid}_${to}`).get()]);
      const matched = match.exists && (match.data() || {}).blocked !== true;
      if (matched) await putInChat(matchId, r); else await replies().doc(`${day}_${uid}_${to}`).set(r);
      if (!had.exists) {
        const name = memberName((meSnap.data() || {}).displayName || (meSnap.data() || {}).name, 'Someone');
        sendPushToUser(to, { title: `${String(name).slice(0, 60)} replied to your gist`, body: t.text.slice(0, 100), data: matched ? { type: 'new_message', matchId, fromUserId: uid } : { type: 'gist_reply' } }).catch(err => console.warn('gist push failed:', err.message));
      }
      return res.json({ success: true, matched });
    } catch (err) {
      console.error('gist reply error:', err.message);
      return fail(res, 500, 'Could not send your reply. Please try again.');
    }
  });

  return {
    // Two people just matched: the replies that were waiting between them open the chat.
    async onMatch(one, two) {
      for (const [from, to] of [[one, two], [two, one]]) {
        const snap = await replies().where('from', '==', from).where('to', '==', to).get();
        for (const s of snap.docs.sort((x, y) => (x.data().atMs || 0) - (y.data().atMs || 0))) {
          await putInChat([one, two].sort().join('_'), s.data() || {});
          await s.ref.delete();
        }
      }
    },
    // What they said today, kept with a report made about them.
    async evidence(uid) {
      const snap = await answers().doc(`${dayOf(now())}_${uid}`).get();
      return snap.exists ? { question: questionFor(dayOf(now())), ...said(snap.data() || {}) } : null;
    }
  };
}

// On a Discover card for a week after it was said.
function onCard(p, now = Date.now()) {
  const g = p && p.gist;
  return g && typeof g.answer === 'string' && g.answer && typeof g.question === 'string' && now - Number(g.atMs) < 7 * DAY_MS ? { question: g.question, answer: g.answer } : null;
}

module.exports = { install, onCard, dayOf, endsAt, questionFor, checkText, QUESTIONS, MAX_TEXT };
