/* Notifications the app sends by itself: someone likes you, a chat that is waiting, today's gist and
   a link-up in three hours. The rules for all of them:

   - each kind has its own switch in Settings (users/{uid}.notify: { likes, reminders, gist, news },
     on unless it says false);
   - quiet from 9 pm to 9 am in Lagos (a link-up reminder is about a time they picked, so it isn't
     held back);
   - few: likes at most twice a day, chats once a day and once a week for the same chat, gist once
     a day and only for people who have been answering;
   - a like says nothing about who it is, as the app itself doesn't on the free plan.

   nudges/{uid}        { likeAtMs, likeDueAtMs, likeSuper, remindDay, chats: { partnerId: ms }, gistDay }
   nudges/_server      { chatsToMs, gistDay }: how far the sweep has got
   linkup_due/{id}     { users, matchId, messageId, remindAtMs }: plans both people said yes to
   All written only here. Each one is claimed in a transaction before it is sent, so a second server
   running the same code never sends it again. */
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const LAGOS = HOUR; // UTC+1 all year
const QUIET_FROM = 21, QUIET_TO = 9;
const LIKE_GAP_MS = 8 * HOUR;
const CHAT_WAITS_MS = 20 * HOUR;
const SAME_CHAT_MS = 7 * DAY;
const LINKUP_BEFORE_MS = 3 * HOUR;
const GIST_FROM = 18, GIST_TO = 21;

const lagosHour = (ms) => new Date(ms + LAGOS).getUTCHours();
const lagosDay = (ms) => Math.floor((ms + LAGOS) / DAY);
const isQuiet = (ms) => lagosHour(ms) >= QUIET_FROM || lagosHour(ms) < QUIET_TO;
// This moment, or 9 in the morning if it falls in the quiet hours.
function awake(ms) {
  if (!isQuiet(ms)) return ms;
  const day = lagosDay(ms) + (lagosHour(ms) >= QUIET_FROM ? 1 : 0);
  return day * DAY - LAGOS + QUIET_TO * HOUR;
}
const wants = (user, kind) => ((user || {}).notify || {})[kind] !== false;
const canReach = (u) => Boolean(u) && u.suspended !== true && !u.deletedAt && !u.mergedInto && !['suspended', 'merged'].includes(u.accountStatus);
const mutedFor = (u, id, at) => { const until = Number((u.mutedChats || {})[id] || 0); return until === -1 || until > at; };
const listed = (names) => names.length < 3 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`;

function install(d) {
  const { db, sendPushToUser, memberName, hasVipLevel, unansweredLikes, whenText, gist, now = () => Date.now() } = d;
  const state = (uid) => db.collection('nudges').doc(uid);
  const server = () => db.collection('nudges').doc('_server');
  const userOf = async (uid) => { const s = await db.collection('users').doc(uid).get(); return s.exists ? s.data() || {} : null; };
  const nameOf = (u) => String(memberName((u || {}).displayName || (u || {}).name, 'your match')).slice(0, 40);
  const send = (uid, push) => Promise.resolve(sendPushToUser(uid, push)).catch(err => console.warn('nudge push failed:', err.message));

  // ── Likes ──
  const likePush = (user, isSuper) => ({
    title: isSuper ? 'Someone sent you a Super Like' : 'Someone likes you',
    body: hasVipLevel(user, 'gold') ? 'Open Likes you to see who.'
      : isSuper ? 'They come first in your Discover. Like them back and it’s a match.'
      : 'They could be in your Discover. Like them back and it’s a match.',
    data: { type: 'new_like' }
  });
  // In the app right now: it shows new likes itself.
  async function isHere(uid) {
    const s = await db.collection('presence').doc(uid).get(), p = s.exists ? s.data() || {} : {};
    const seen = p.lastSeen && typeof p.lastSeen.toMillis === 'function' ? p.lastSeen.toMillis() : Number(p.lastSeen) || 0;
    return p.isOnline === true && now() - seen < 3 * 60 * 1000;
  }
  async function liked(to, isSuper) {
    const user = await userOf(to);
    if (!canReach(user) || !wants(user, 'likes') || await isHere(to)) return 'no';
    const sendNow = await db.runTransaction(async tx => {
      const snap = await tx.get(state(to)), s = snap.exists ? snap.data() || {} : {};
      if (Number(s.likeDueAtMs) > 0) { if (isSuper && !s.likeSuper) tx.set(state(to), { likeSuper: true }, { merge: true }); return false; }
      const at = awake(Math.max(now(), (Number(s.likeAtMs) || 0) + LIKE_GAP_MS));
      tx.set(state(to), at <= now() ? { likeAtMs: now(), likeDueAtMs: 0, likeSuper: false } : { likeDueAtMs: at, likeSuper: isSuper === true }, { merge: true });
      return at <= now();
    });
    if (sendNow) await send(to, likePush(user, isSuper));
    return sendNow ? 'sent' : 'later';
  }
  async function dueLikes() {
    const due = await db.collection('nudges').where('likeDueAtMs', '>', 0).where('likeDueAtMs', '<=', now()).limit(300).get();
    for (const doc of due.docs) {
      const was = await db.runTransaction(async tx => {
        const snap = await tx.get(doc.ref), s = snap.exists ? snap.data() || {} : {};
        if (!(Number(s.likeDueAtMs) > 0) || Number(s.likeDueAtMs) > now()) return null;
        tx.set(doc.ref, { likeAtMs: now(), likeDueAtMs: 0, likeSuper: false }, { merge: true });
        return s;
      });
      if (!was) continue;
      const user = await userOf(doc.id);
      // They may have answered it since, in Discover or in Likes you.
      if (!canReach(user) || !wants(user, 'likes') || await isHere(doc.id)) continue;
      const waiting = [...(await unansweredLikes(doc.id)).values()];
      if (waiting.length) await send(doc.id, likePush(user, was.likeSuper === true && waiting.some(l => l.superlike)));
    }
  }

  // ── Chats that are waiting: their message has had no answer for 20 hours, or nobody has written ──
  async function waitingChats() {
    const to = now() - CHAT_WAITS_MS;
    const from = await db.runTransaction(async tx => {
      const snap = await tx.get(server()), last = Number((snap.exists ? snap.data() || {} : {}).chatsToMs) || to - HOUR;
      if (to - last < 50 * 60 * 1000) return 0;
      tx.set(server(), { chatsToMs: to }, { merge: true });
      return Math.max(last, to - DAY);
    });
    if (!from) return;
    const between = (field) => db.collection('matches').where(field, '>', new Date(from)).where(field, '<=', new Date(to)).limit(1000).get();
    const [quiet, fresh] = await Promise.all([between('lastUpdated'), between('createdAt')]);
    const people = new Map();
    const add = (uid, kind, chat) => { if (!people.has(uid)) people.set(uid, { reply: [], hello: [] }); people.get(uid)[kind].push(chat); };
    const read = (doc) => { const m = doc.data() || {}; return Array.isArray(m.users) && m.users.length === 2 && m.blocked !== true ? m : null; };
    quiet.docs.forEach(doc => {
      const m = read(doc), said = String((m || {}).lastMessage || '');
      // A call or a deleted message isn't something to answer.
      if (!m || !m.users.includes(m.lastSender) || !said || /^(\S+ )?(missed |declined )?(voice|video|audio) call/i.test(said) || said === 'This message was deleted') return;
      const other = m.users.find(u => u !== m.lastSender);
      add(other, 'reply', { id: doc.id, partner: m.lastSender, atMs: m.lastUpdated && typeof m.lastUpdated.toMillis === 'function' ? m.lastUpdated.toMillis() : Number(m.lastUpdated) || 0 });
    });
    fresh.docs.forEach(doc => {
      const m = read(doc);
      if (m && !m.lastSender) m.users.forEach(u => add(u, 'hello', { id: doc.id, partner: m.users.find(x => x !== u) }));
    });
    for (const [uid, waiting] of people) {
      try { await remind(uid, waiting); } catch (err) { console.warn('chat reminder failed:', err.message); }
    }
  }
  async function remind(uid, waiting) {
    const user = await userOf(uid), today = lagosDay(now());
    if (!canReach(user) || !wants(user, 'reminders')) return;
    const names = new Map();
    const usable = async (list) => {
      const out = [];
      for (const c of list.slice(0, 10)) {
        if (mutedFor(user, c.partner, now())) continue;
        if (c.atMs && Number((user.clearedChats || {})[c.partner]) >= c.atMs) continue; // they cleared it
        const them = await userOf(c.partner);
        if (!canReach(them)) continue;
        names.set(c.partner, nameOf(them)); out.push(c);
      }
      return out;
    };
    const replies = await usable(waiting.reply), hellos = replies.length ? [] : await usable(waiting.hello);
    const chosen = replies.length ? replies : hellos;
    if (!chosen.length) return;
    const list = await db.runTransaction(async tx => {
      const snap = await tx.get(state(uid)), s = snap.exists ? snap.data() || {} : {};
      if (s.remindDay === today) return [];
      const before = Object.fromEntries(Object.entries(s.chats || {}).filter(([, at]) => now() - at < SAME_CHAT_MS));
      const fresh = chosen.filter(c => !before[c.partner]);
      if (!fresh.length) return [];
      // The whole map is written again, so chats from over a week ago drop out of it.
      tx.set(state(uid), { ...s, remindDay: today, chats: { ...before, ...Object.fromEntries(fresh.map(c => [c.partner, now()])) } });
      return fresh;
    });
    if (!list.length) return;
    const first = names.get(list[0].partner), many = listed(list.map(c => names.get(c.partner)));
    const one = list.length === 1;
    await send(uid, replies.length
      ? { title: one ? `Reply to ${first}?` : `${list.length} chats are waiting for you`, body: one ? 'You haven’t answered their last message yet.' : `From ${many}.`, data: { type: 'reminder', ...(one ? { matchId: list[0].id, fromUserId: list[0].partner } : {}) } }
      : { title: one ? `Say hello to ${first}` : `Say hello to ${many}`, body: one ? 'You matched, and nobody has written yet. There are ideas in the chat.' : 'You matched, and nobody has written yet. There are ideas in each chat.', data: { type: 'reminder', ...(one ? { matchId: list[0].id, fromUserId: list[0].partner } : {}) } });
  }

  // ── Today's gist, from 6 pm, for people who answered in the last three days ──
  async function gistIsUp() {
    const hour = lagosHour(now());
    if (hour < GIST_FROM || hour >= GIST_TO) return;
    const day = gist.dayOf(now());
    const mine = await db.runTransaction(async tx => {
      const snap = await tx.get(server());
      if ((snap.exists ? snap.data() || {} : {}).gistDay === day) return false;
      tx.set(server(), { gistDay: day }, { merge: true });
      return true;
    });
    if (!mine) return;
    const answered = (n) => db.collection('gist_answers').where('day', '==', n).limit(1000).get();
    const [today, ...recent] = await Promise.all([day, day - 1, day - 2, day - 3].map(answered));
    const done = new Set(today.docs.map(s => (s.data() || {}).uid));
    const uids = new Set(recent.flatMap(r => r.docs.map(s => (s.data() || {}).uid)).filter(u => u && !done.has(u)));
    const question = gist.questionFor(day);
    for (const uid of uids) {
      const user = await userOf(uid);
      if (canReach(user) && wants(user, 'gist')) await send(uid, { title: 'Today’s gist is up', body: question, data: { type: 'gist_today' } });
    }
  }

  // ── A link-up both said yes to, three hours before ──
  function plan(tx, { matchId, messageId, users, atMs }) {
    const remindAtMs = atMs - LINKUP_BEFORE_MS;
    if (remindAtMs > now()) tx.set(db.collection('linkup_due').doc(`${matchId}_${messageId}`), { users, matchId, messageId, remindAtMs });
  }
  async function linkupsSoon() {
    const due = await db.collection('linkup_due').where('remindAtMs', '<=', now()).limit(200).get();
    for (const doc of due.docs) {
      const p = await db.runTransaction(async tx => {
        const snap = await tx.get(doc.ref);
        if (!snap.exists) return null;
        tx.delete(doc.ref);
        return snap.data() || {};
      });
      if (!p || !Array.isArray(p.users)) continue;
      const match = db.collection('matches').doc(p.matchId);
      const [chat, said] = await Promise.all([match.get(), match.collection('messages').doc(p.messageId).get()]);
      const m = said.exists ? said.data() || {} : {}, l = m.linkup;
      // Called off, replaced, deleted, unmatched, or too late to be of use.
      if (!chat.exists || (chat.data() || {}).blocked === true || !l || m.deleted === true || l.state !== 'open' || (l.in || []).length < 2 || l.atMs < now() + 15 * 60 * 1000) continue;
      const people = await Promise.all(p.users.map(userOf));
      if (!people.every(canReach)) continue;
      for (let i = 0; i < 2; i++) {
        if (!wants(people[i], 'reminders')) continue;
        const time = whenText(l.atMs).split(', ').pop();
        await send(p.users[i], { title: `${time}: link-up with ${nameOf(people[1 - i])}`, body: `${l.what}, ${l.place}. Meet in public and tell a friend where you’ll be.`, data: { type: 'reminder', matchId: p.matchId, fromUserId: p.users[1 - i] } });
      }
    }
  }

  async function sweep() {
    const steps = [linkupsSoon, ...(isQuiet(now()) ? [] : [dueLikes, waitingChats, gistIsUp])];
    for (const step of steps) {
      try { await step(); } catch (err) { console.error(`nudges ${step.name} error:`, err.message); }
    }
  }
  return { liked, plan, sweep };
}

module.exports = { install, awake, isQuiet, wants };
