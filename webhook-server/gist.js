/* Today's gist: one question a day for everyone, answered in a line or a short voice note.

   gist_answers/{day}_{uid}          { day, uid, text | audioUrl + seconds, atMs }
   gist_replies/{from}_{to}          { day, from, to, text, about, atMs, rid }: one waiting at a time
   Both are read and written only here (the Firestore rules give phones no access).

   A reply goes with a like, so the daily like limit still counts. It waits in the other person's
   Gist until they like back or pass; when they match it becomes the first message in the chat. */
const crypto = require('node:crypto');
const DAY_MS = 24 * 60 * 60 * 1000;
const CHANGES_AT_MS = 17 * 60 * 60 * 1000; // 17:00 UTC is 6 pm in Lagos, all year
const KEEP_DAYS = 7;
const MAX_TEXT = 140;
const MAX_SECONDS = 20;
const LATE_MS = 15 * 60 * 1000;            // someone typing at 6 pm can still send
const PASS_COMES_BACK_MS = 7 * DAY_MS;     // the same as Discover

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
// Everybody can read an answer, so numbers, links and handles stay out of it. Naming an app is
// fine ("WhatsApp voice notes, sorry"): only a way to reach someone there is refused.
const APPS = 'whatsapp|telegram|snapchat|snap|instagram|insta|ig|tiktok|tik tok|tg|facebook|twitter';
const ORDINARY = new Set('dead dry dusty boring empty private trash life love home everything nothing down banned finished full quiet better best sweet mine hers his theirs toxic noise'.split(' '));
const NUMBER_WORD = { double: 2, triple: 3 };
// The same words with their disguises off: emoji, full-width and Arabic digits become 0 to 9, and
// an O, I or L standing in for a digit ("O8O3 I23") counts as one. Only used to check, never shown.
function undisguise(text) {
  const t = text.normalize('NFKC').replace(/[\u00ad\u2060\u20e3\ufe0e\ufe0f]/g, '').toLowerCase()
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, c => String(c.charCodeAt(0) & 15));
  const digits = (s) => s.replace(/o/g, '0').replace(/[il|]/g, '1');
  return t.replace(/(?<![a-z0-9])(?=[oil|]*\d)[\doil|]{2,}(?![a-z0-9])/g, digits)
    .replace(/(?<=\d[\s().,/*-]{0,2})[oil|](?=[\s().,/*-]{0,2}\d)/g, digits);
}
const SPOKEN = { zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
// A number said partly in words ("0803 one two three 4567").
function saidAndTyped(t) {
  const word = Object.keys(SPOKEN).join('|');
  const runs = t.match(new RegExp(`(?:(?:\\b(?:double|triple) )?(?:\\d|\\b(?:${word})\\b)[\\s().,/*+-]*){7,}`, 'g')) || [];
  return runs.some(run => /\d/.test(run) && /[a-z]/.test(run)
    && run.replace(new RegExp(`(?:(double|triple) )?(?:\\b(${word})\\b|(\\d))`, 'g'), (_, times, w, d) => (d || SPOKEN[w]).repeat(NUMBER_WORD[times] || 1)).replace(/\D/g, '').length >= 10);
}
// A Nigerian mobile number broken up with other words or emoji ("0803 suya 123 rice 4567").
function brokenUp(t) {
  const groups = (t.match(/\d+/g) || []).filter(g => !/^(?:19|20)\d\d$/.test(g));
  return groups.some((g, i) => {
    const rest = groups.slice(i).join('');
    return groups.length > i + 1 && g.length >= 3 && ((/^0[789][01]/.test(rest) && rest.length >= 11) || (/^234[789][01]/.test(rest) && rest.length >= 13));
  });
}
const ABOUT_ME = new Set('active always mostly never only rarely still hardly famous popular everywhere barely sometimes usually often funny also just quiet loud myself more less someone nobody better different'.split(' '));
function isPhone(run) {
  const digits = run.replace(/\D/g, ''), parts = run.split(/\D+/).filter(Boolean);
  if (digits.length < 9) return false;
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(run) && !run.startsWith('0')) return false;     // 1,500,000
  if (parts.every(p => /^(?:19|20)\d\d$/.test(p))) return false;                     // 2012 2013 2014
  if (parts.length > 2 && parts.every(p => /^[1-9]\d{0,2}$/.test(p) && Number(p) % 10 === 0)) return false; // 100 200 300
  return true;
}
function saidAsNumber(text) {
  const runs = text.replace(/[^a-z]+/g, ' ').match(/(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)\b ?){6,}/g) || [];
  return runs.some(run => {
    const words = run.trim().split(' ');
    return words.reduce((n, w) => n + (NUMBER_WORD[w] || 1) - (NUMBER_WORD[w] ? 1 : 0), 0) >= 8 && new Set(words).size > 2 && !/^one two three/.test(run);
  });
}
function hasContact(text) {
  const t = undisguise(text);
  if (saidAsNumber(t) || saidAndTyped(t) || brokenUp(t) || (t.match(/\+?\d(?:[\s().,/*-]*\d)+/g) || []).some(isPhone)) return true;
  // Links: a real address, not a full stop with no space after it.
  if (/https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org)\b|\b[a-z0-9-]+\.(?:ng|me|co|io|ly)(?:\/|$)/.test(t)) return true;
  // The same address spelled out: "ada at gmail dot com".
  if (/(?:\bat|@|\(at\)|\[at\]) ?gmail\b/.test(t) || /\b(?!(?:the|a|an|of|this|that|every|my)\b)[a-z0-9-]{2,} ?(?:\(dot\)|\[dot\]|\bdot\b) ?(?:com|net|org)\b/.test(t)) return true;
  // Handles: @ada, ada_lagos, or an app or "my handle" followed by a name.
  if (/(?:^|\s)@(?!(?:home|work|school|church|night|least|all|the|my)\b)[a-z0-9_.]{3,}/.test(t) || /\b[a-z0-9]+(?:[_.][a-z0-9]+)*_[a-z0-9_.]*[a-z0-9]\b/.test(t)) return true;
  if (new RegExp(`\\b(?:find|add|text|message|dm|follow|reach|hit|call|chat|meet|check|write)\\b (?:me|us)(?: up)? (?:on|at|for|via)(?: my)? (?:${APPS})\\b`).test(t)) return true;
  // "add me adalagos on snap", "I'm adalagos on instagram", "ada99 on ig", "insta is ada.lagos"
  if (new RegExp(`\\b(?:add|find|follow|text|message|dm|search|reach|hit|check|chat|buzz) (?:me|us)(?: up)?(?: (?:as|with|by))? [a-z0-9.]{3,} (?:on|for|via)(?: my)? (?:${APPS})\\b`).test(t)) return true;
  const called = t.match(new RegExp(`^(?:i['’]?m|i am|it['’]?s|na) ([a-z0-9.]{4,}) on (?:${APPS})[.!]?$`));
  if (called && !ABOUT_ME.has(called[1]) && !/(?:ing|ly|ed)$/.test(called[1])) return true;
  if (new RegExp(`\\b(?=[a-z.]*\\d)[a-z][a-z0-9.]{4,} on (?:${APPS})\\b|\\b(?:${APPS}) (?:is|na) (?=[a-z0-9.]{5,}(?:[!]|\\.)?(?:$| ))(?:[a-z]+[0-9]+[a-z0-9]*|[a-z0-9]{2,}\\.[a-z][a-z0-9]+)\\b`).test(t)) return true;
  const named = [
    ...t.matchAll(new RegExp(`(i )?\\b(?:${APPS}|handle|username|user name)\\b(?: (?:handle|name|username|id))? ?[:=-] ?([a-z0-9.]{3,})(?=[.!]?$| (?:add|follow|text|dm))`, 'g')),
    ...t.matchAll(new RegExp(`(?:my|the) (?:${APPS}|handle|username|user name)(?: (?:handle|name|username|id))?()? (?:is|na) ([a-z0-9.]{3,})(?=[.!]?$)`, 'g'))
  ];
  if (named.some(m => !m[1] && !ORDINARY.has(m[2].replace(/\.$/, '')))) return true;
  // "insta ada99", "snap adalagos" and nothing else
  return new RegExp(`\\b(?:${APPS}) @?(?=[a-z.]*\\d)[a-z][a-z0-9.]{3,}`).test(t) || /^(?:insta|ig|snap|tg) (?!reel|stor|video|live|vibe|addict|filter|streak|post|meme|model|follow|baddie)[a-z0-9.]{6,}$/.test(t);
}
// Never fine, whoever it is about.
const NEVER = /\b(?:cunt|faggots?|niggers?|rap(?:e|ed|ing)|kill yourself|kys|fuck you)\b/;
// Fine in a story or a song title; not when said to someone. A reply is always said to someone.
const HARSH = 'ashaw[oe]|ashew[oe]|olosho|oloshi|whore|slut|bitch|prostitute|runs girl';
const TO_SOMEONE = new RegExp(`\\b(?:you|u|una|your)(?:['’]?re| are| be| na)?(?: all)?(?: just)?(?: an?| such an?| one)?(?: \\w+)? (?:${HARSH})s?\\b|\\b(?:${HARSH}|fool|idiot)s? like (?:you|u)\\b|\\b(?:you|u|una)(?:['’]?re| are| be| na)?(?: an?| such an?)?(?: big| useless| stupid)? (?:goat|fool|idiot|mumu|olodo|ode)s?(?=$|[,.!])|\\buseless (?:fool|idiot|girl|boy|man|woman)\\b`);
const HARSH_WORD = new RegExp(`\\b(?:${HARSH}|fuck off)s?\\b`);
function checkText(value, toSomeone = false) {
  const text = clean(value), t = text.toLowerCase();
  if (text.length < 2) return { error: 'Write a few words first.' };
  if ([...text].length > MAX_TEXT) return { error: `Keep it to ${MAX_TEXT} characters.` };
  if (hasContact(text)) return { error: 'Leave out phone numbers, links and usernames. You can share those once you match.' };
  if (NEVER.test(t) || TO_SOMEONE.test(t) || (toSomeone && HARSH_WORD.test(t))) return { error: 'Keep it kind. Say it another way and try again.' };
  return { text };
}

function install(app, d) {
  const { db, admin, requireAuth, rateLimit, limited, needsEmailCode, emailUnverified, photoLink, serverOrigin, incognitoOn, wantsFor, gendersFor, swipeMillis, cloudinaryCloud, deleteHostedMedia, sendPushToUser, memberName, now = () => Date.now() } = d;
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
  // The question someone was answering: today's, or the last one for a few minutes after 6 pm.
  function openDay(value) {
    const day = dayOf(now()), asked = Number(value);
    if (asked === day) return day;
    return asked === day - 1 && now() - (day * DAY_MS + CHANGES_AT_MS) < LATE_MS ? asked : null;
  }
  let sweptAt = 0;
  async function sweep(day) {
    if (now() - sweptAt < 60 * 60 * 1000) return;
    sweptAt = now();
    for (const col of [answers(), replies()]) {
      const old = await col.where('day', '<=', day - KEEP_DAYS).limit(200).get();
      for (const s of old.docs) { const v = s.data() || {}; if (v.audioUrl && !v.reported) await deleteHostedMedia(v.audioUrl); await s.ref.delete(); }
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
    mine.forEach(s => { const v = s.data() || {}; const when = swipeMillis(v.timestamp || v.createdAt);
      // A pass wears off after a week, as it does in Discover, unless they were unmatched.
      if (v.action === 'pass' && !v.unmatched && !v.blocked && when > 0 && when < now() - PASS_COMES_BACK_MS) return;
      (v.action === 'pass' ? passed : liked).add(String(v.toUserId)); });
    return { blocked, liked, passed };
  }
  const ageOk = (p) => Number(p.age) >= 18;
  const face = (p) => p.image || p.avatar || (Array.isArray(p.photos) && p.photos[0]) || '';
  const person = (origin, id, p) => ({ id, name: p.displayName || 'User', age: Math.floor(Number(p.age)), image: photoLink(origin, id, face(p)), ...(p.verified === true ? { isVerified: true } : {}) });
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

      const minAge = Math.min(99, Math.max(18, Number(req.query.minAge) || 18)), maxAge = Math.max(minAge, Math.min(99, Number(req.query.maxAge) || 99));
      // The same rules as Discover: it has to suit both people. What each person said about
      // themselves is kept with their answer, so this is settled before any profile is read.
      const suits = (gender, theirWish, age) => {
        const g = String(gender || '').toLowerCase(), theirs = gendersFor[theirWish];
        return !(want && g && !want.includes(g)) && !(theirs && knownGender && !theirs.includes(myGender)) && !(age && (age < minAge || age > maxAge));
      };
      const talk = all.filter(a => a.uid !== uid && !mind.blocked.has(a.uid) && !mind.passed.has(a.uid) && (mind.liked.has(a.uid) || suits(a.gender, a.wants, a.age))).slice(0, 60);
      const asks = waiting.docs.map(s => s.data() || {})
        .filter(r => r.day > day - 3 && !mind.blocked.has(r.from) && !mind.passed.has(r.from) && !mind.liked.has(r.from))
        .sort((a, b) => b.atMs - a.atMs).slice(0, 30);
      const ids = [...new Set([...talk.map(a => a.uid), ...asks.map(r => r.from)])];
      const people = new Map();
      if (ids.length) (await db.getAll(...ids.map(id => db.collection('public_profiles').doc(id)))).forEach(s => { if (s.exists) people.set(s.id, s.data() || {}); });
      const here = (id) => { const p = people.get(id); return p && p.active === true && ageOk(p) && face(p) ? p : null; };
      const origin = serverOrigin(req);
      const replied = new Set(sent.docs.map(s => (s.data() || {}).to));

      const shown = talk.filter(a => {
        const p = here(a.uid);
        if (!p) return false;
        if (mind.liked.has(a.uid)) return true;
        return !incognitoOn(p) && suits(p.gender, a.wants, Number(p.age)); // hidden people stay hidden
      }).slice(0, 40);
      return res.json({
        success: true, day, question: questionFor(day), endsAt: endsAt(day), now: now(), hidden: incognitoOn(pub),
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
      const uid = req.user.uid, body = req.body || {}, day = openDay(body.day);
      if (!(await limited('gist-answer:' + uid, 12, 60 * 60 * 1000))) return fail(res, 429, 'You have changed your answer many times. Try again later.');
      if (await needsEmailCode(req.userRecord)) return emailUnverified(res);
      if (day === null) return fail(res, 409, 'There’s a new question now. Copy your words if you want to keep them.', 'new_question');
      const pubRef = db.collection('public_profiles').doc(uid), snap = await pubRef.get();
      const p = (snap.exists && snap.data()) || {};
      if (p.active !== true || !ageOk(p) || !face(p)) return fail(res, 403, 'Finish your profile and add a photo first, so people know who is talking.', 'profile_needed');

      const wants = (await wantsFor([uid]).catch(() => new Map())).get(uid) || '';
      const entry = { day, uid, atMs: now(), gender: String(p.gender || '').toLowerCase(), age: Math.floor(Number(p.age)), wants };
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
      const was = before.exists ? before.data() || {} : {}, old = was.reported ? '' : was.audioUrl;
      if (old && old !== entry.audioUrl) await deleteHostedMedia(old);
      // A written answer also shows on their Discover card, for a week.
      // One sent just after 6 pm belongs to the last question: it goes on the card, unless
      // they have already answered the new one.
      const today = dayOf(now()), late = day !== today;
      if (!late || !(await answers().doc(`${today}_${uid}`).get()).exists) await pubRef.set({ gist: entry.text ? { question: questionFor(day), answer: entry.text, atMs: entry.atMs } : null }, { merge: true });
      cache.at = 0;
      return res.json({ success: true, mine: said(entry), late });
    } catch (err) {
      console.error('gist answer error:', err.message);
      return fail(res, 500, 'Could not save your answer. Please try again.');
    }
  });

  app.delete('/gist/answer', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid, day = dayOf(now());
      if (!rateLimit('gist-delete:' + uid, 20, 60 * 1000)) return fail(res, 429, 'Please slow down.');
      for (const d of [day, day - 1]) { // and one that went in just after 6 pm
        const snap = await answers().doc(`${d}_${uid}`).get();
        if (snap.exists) { const v = snap.data() || {}; await snap.ref.delete(); if (!v.reported) await deleteHostedMedia(v.audioUrl); }
      }
      await db.collection('public_profiles').doc(uid).set({ gist: null }, { merge: true });
      cache.at = 0;
      return res.json({ success: true });
    } catch (err) {
      console.error('gist delete error:', err.message);
      return fail(res, 500, 'Could not remove your answer. Please try again.');
    }
  });

  // In the chat, a reply says what it was about. Each has a name of its own (rid, made by the
  // phone for each send), so a retry is the same message and a new reply never touches an old one.
  const chatMessage = (r) => ({
    sender: r.from, text: `Your gist: “${r.about}”\n\n${r.text}`, isVoice: false, audioUrl: '', imageUrl: '', videoUrl: '', isVideo: false, duration: '', read: false,
    timestamp: admin.firestore.FieldValue.serverTimestamp(), sentFrom: 'gist'
  });
  function putInChat(tx, matchId, r) {
    const match = db.collection('matches').doc(matchId);
    tx.set(match.collection('messages').doc(`gist_${r.rid}`), chatMessage(r));
    tx.set(match, { lastMessage: r.text.slice(0, 200), lastSender: r.from, lastUpdated: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  }

  app.post('/gist/reply', requireAuth, async (req, res) => {
    try {
      const body = req.body || {}, uid = req.user.uid, to = String(body.to || ''), day = openDay(body.day);
      if (!to || to === uid || /[/_]/.test(to)) return fail(res, 400, 'Invalid reply.');
      if (!(await limited('gist-reply:' + uid, 40, 60 * 60 * 1000))) return fail(res, 429, 'That is a lot of replies. Take a break and try again later.');
      if (day === null) return fail(res, 409, 'There’s a new question now. Copy your words if you want to keep them.', 'new_question');
      const t = checkText(body.text, true);
      if (t.error) return fail(res, 400, t.error);
      const rid = /^[A-Za-z0-9]{16,40}$/.test(body.rid || '') ? body.rid : crypto.randomBytes(12).toString('hex');
      const [answer, blockA, blockB, swipes, theirs, before] = await Promise.all([
        answers().doc(`${day}_${to}`).get(), db.collection('blocks').doc(`${uid}_${to}`).get(), db.collection('blocks').doc(`${to}_${uid}`).get(),
        db.collection('swipes').where('fromUserId', '==', uid).where('toUserId', '==', to).get(),
        db.collection('swipes').where('fromUserId', '==', to).where('toUserId', '==', uid).get(),
        replies().where('from', '==', uid).where('to', '==', to).get()
      ]);
      if (!answer.exists || blockA.exists || blockB.exists) return fail(res, 404, 'That answer is no longer here.');
      // The like comes first (POST /swipes/record), where the daily limit is counted.
      if (!swipes.docs.some(s => ['like', 'superlike'].includes((s.data() || {}).action))) return fail(res, 409, 'Like them first, then reply.', 'like_first');
      const a = answer.data() || {}, today = dayOf(now());
      const theirSwipes = theirs.docs.map(s => s.data() || {}), when = (v) => swipeMillis(v.timestamp || v.createdAt);
      const theyLiked = theirSwipes.find(v => ['like', 'superlike'].includes(v.action)), theyPassed = !theyLiked && theirSwipes.some(v => v.action === 'pass' && (v.unmatched || v.blocked || !(when(v) > 0) || when(v) >= now() - PASS_COMES_BACK_MS));
      // Both liked, a while ago, and there is no match: the chat was deleted.
      const wasEnded = !!theyLiked && Math.max(when(theyLiked), ...swipes.docs.map(s => when(s.data() || {}))) < now() - 60 * 1000;
      // A waiting reply blocks a second one only while they can still see it.
      const showing = (w) => w && w.day > today - 3 && !theyPassed && !theyLiked;
      const r = { day, from: uid, to, text: t.text, about: a.audioUrl ? 'voice answer' : a.text, atMs: now(), rid };
      const matchId = [uid, to].sort().join('_'), matchRef = db.collection('matches').doc(matchId), waitRef = replies().doc(`${uid}_${to}`);
      // Together, so a match made at this very moment can't leave the reply behind.
      const out = await db.runTransaction(async (tx) => {
        const match = await tx.get(matchRef), said = await tx.get(matchRef.collection('messages').doc(`gist_${rid}`)), wait = await tx.get(waitRef);
        if (match.exists && (match.data() || {}).blocked !== true) {
          // The same send again: nothing new, unless the words were changed before the retry.
          if (!said.exists || (said.data() || {}).text !== chatMessage(r).text) putInChat(tx, matchId, r);
          return { matched: true, again: said.exists };
        }
        if (wasEnded) return { ended: true };
        const waiting = wait.exists ? wait.data() || {} : null;
        if (waiting && waiting.rid === rid) { tx.set(waitRef, r); return { matched: false, again: true }; }
        if (showing(waiting) || before.docs.some(s => s.id !== waitRef.id && showing(s.data()))) return { waiting: true };
        before.docs.forEach(s => { if (s.id !== waitRef.id) tx.delete(s.ref); }); // replaced
        tx.set(waitRef, r);
        return { matched: false };
      });
      if (out.waiting) return fail(res, 409, 'Your last reply is still waiting for them.', 'waiting');
      if (out.ended) return fail(res, 409, 'Your chat with them was deleted, so this can’t reach them.', 'ended');
      if (!out.again && !(theyPassed && !out.matched)) {
        // Before a match, a stranger's words and name stay out of the notification.
        const push = out.matched
          ? db.collection('users').doc(uid).get().then(s => sendPushToUser(to, { title: String(memberName((s.data() || {}).displayName || (s.data() || {}).name, 'Someone')).slice(0, 60), body: t.text.slice(0, 100), data: { type: 'new_message', matchId, fromUserId: uid } }))
          : sendPushToUser(to, { title: 'Someone replied to your gist', body: 'Open Gist to see what they said.', data: { type: 'gist_reply' } });
        Promise.resolve(push).catch(err => console.warn('gist push failed:', err.message));
      }
      return res.json({ success: true, matched: out.matched });
    } catch (err) {
      console.error('gist reply error:', err.message);
      return fail(res, 500, 'Could not send your reply. Please try again.');
    }
  });

  return {
    // Two people just matched: the replies that were waiting between them open the chat.
    async onMatch(one, two) {
      const matchId = [one, two].sort().join('_');
      for (const [from, to] of [[one, two], [two, one]]) {
        const snap = await replies().where('from', '==', from).where('to', '==', to).get();
        for (const s of snap.docs) await db.runTransaction(async (tx) => {
          const now2 = await tx.get(s.ref);
          if (!now2.exists) return;
          const r = now2.data() || {};
          putInChat(tx, matchId, { ...r, rid: r.rid || `${r.day}x${from}` });
          tx.delete(s.ref);
        });
      }
    },
    // For a report: what they said, and what they wrote to the person reporting. That is today's
    // answer, the last question's (it may have been on screen when the question changed at 6 pm),
    // and the one on their Discover card, which stays there for a week. A reported recording is
    // kept even if its owner takes the answer down.
    async evidence(uid, reporter) {
      const day = dayOf(now()), out = {}, refs = [day, day - 1].map(d => answers().doc(`${d}_${uid}`));
      const [snaps, sent, pub] = await Promise.all([
        Promise.all(refs.map(r => r.get())), replies().where('from', '==', uid).where('to', '==', reporter).get(),
        db.collection('public_profiles').doc(uid).get()
      ]);
      const kept = [];
      for (const s of snaps) {
        if (!s.exists) continue;
        const v = s.data() || {};
        kept.push({ question: questionFor(v.day), ...said(v) });
        await s.ref.set({ reported: true }, { merge: true });
      }
      const card = onCard((pub.exists && pub.data()) || {}, now());
      if (card && !kept.some(k => k.question === card.question && k.text === card.answer)) kept.push({ question: card.question, text: card.answer });
      if (kept.length) out.gistAnswers = kept;
      if (sent.docs.length) out.gistReplies = sent.docs.map(s => ({ question: questionFor((s.data() || {}).day), text: (s.data() || {}).text }));
      return Object.keys(out).length ? out : null;
    }
  };
}

// On a Discover card for a week after it was said.
function onCard(p, now = Date.now()) {
  const g = p && p.gist;
  return g && typeof g.answer === 'string' && g.answer && typeof g.question === 'string' && now - Number(g.atMs) < 7 * DAY_MS ? { question: g.question, answer: g.answer } : null;
}

module.exports = { install, onCard, dayOf, endsAt, questionFor, checkText, QUESTIONS, MAX_TEXT };
