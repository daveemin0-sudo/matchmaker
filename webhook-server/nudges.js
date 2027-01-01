/* Notifications the app sends by itself: someone likes you, a chat that is waiting, today's gist and
   a link-up in three hours, or how yesterday's went. The rules for all of them:

   - each kind has its own switch in Settings (users/{uid}.notify: { likes, reminders, gist, news },
     on unless it says false);
   - quiet from 9 pm to 9 am in Lagos (a link-up reminder is about a time they picked, so it isn't
     held back);
   - few: likes at most twice a day, chats (waiting or gone quiet) once a day and once a week for
     the same chat, gist once a day and only for people who have been answering;
   - a like says nothing about who it is, as the app itself doesn't on the free plan.

   nudges/{uid}        { likeAtMs, likeDueAtMs, likers: { id: { atMs, super } }, remindDay,
                         chats: { partnerId: ms }, quietChats: { partnerId: ms }, later: [chat], laterDay }
   nudges/_server      { chatsToMs, quietToMs, gistDay }: how far the sweep has got
   linkup_due/{id}     { users, matchId, messageId, remindAtMs }: plans both people said yes to
   met_due/{id}        { users, matchId, messageId, askAtMs }: the same plans, for "Did you meet?"
   All written only here. Each one is claimed in a transaction before it is sent, so a second server
   running the same code never sends it again. */
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const LAGOS = HOUR; // UTC+1 all year
const QUIET_FROM = 21, QUIET_TO = 9;
const LIKE_GAP_MS = 8 * HOUR;
const CHAT_WAITS_MS = 20 * HOUR;
const SAME_CHAT_MS = 7 * DAY;
const CHAT_QUIET_MS = 5 * DAY;
const QUIET_CHATS_FROM = 17; // at the end of the day, so that someone waiting for a reply comes first
const LINKUP_BEFORE_MS = 3 * HOUR;
// "Did you meet?" comes at 11 the next morning. A plan for 2 am still belongs to the night before.
const MET_HOUR = 11, NIGHT_ENDS = 5;
const metAskAt = (atMs) => (lagosDay(atMs - NIGHT_ENDS * HOUR) + 1) * DAY - LAGOS + MET_HOUR * HOUR;
const MET_LATE_MS = 2 * DAY;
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
const millis = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number(v) || 0);
const listed = (names) => names.length < 3 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`;

function install(d) {
  const { db, sendPushToUser, memberName, hasVipLevel, whenText, gist, now = () => Date.now() } = d;
  const state = (uid) => db.collection('nudges').doc(uid);
  const server = () => db.collection('nudges').doc('_server');
  const userOf = async (uid) => { const s = await db.collection('users').doc(uid).get(); return s.exists ? s.data() || {} : null; };
  const nameOf = (u) => String(memberName((u || {}).displayName || (u || {}).name, 'your match')).slice(0, 40);
  const send = (uid, push) => Promise.resolve(sendPushToUser(uid, push)).catch(err => console.warn('nudge push failed:', err.message));

  // One person's trouble never stops the rest.
  const each = async (what, run) => { try { await run(); } catch (err) { console.warn(`${what} failed:`, err.message); } };

  // ── Likes ──
  const likePush = (user, isSuper) => ({
    title: isSuper ? 'Someone sent you a Super Like' : 'Someone likes you',
    body: hasVipLevel(user, 'gold') ? 'Open Likes you to see who.'
      : isSuper ? 'Look out for them in Discover. Like them back and it’s a match.'
      : 'They could be in your Discover. Like them back and it’s a match.',
    data: { type: 'new_like' }
  });
  // In the app right now: it shows new likes itself.
  async function isHere(uid) {
    const s = await db.collection('presence').doc(uid).get(), p = s.exists ? s.data() || {} : {};
    return p.isOnline === true && now() - millis(p.lastSeen) < 3 * 60 * 1000;
  }
  const MAX_LIKERS = 5; // enough to tell later that one of them is still waiting
  async function liked(to, from, isSuper) {
    const before = await state(to).get(), b = before.exists ? before.data() || {} : {};
    // One is on its way already: nothing more to read or write for a busy profile.
    if (Number(b.likeDueAtMs) > 0 && Object.keys(b.likers || {}).length >= MAX_LIKERS && !isSuper) return 'later';
    const user = await userOf(to);
    if (!canReach(user) || !wants(user, 'likes') || await isHere(to)) return 'no';
    const sendNow = await db.runTransaction(async tx => {
      const snap = await tx.get(state(to)), s = snap.exists ? snap.data() || {} : {};
      const waiting = Number(s.likeDueAtMs) > 0;
      const at = waiting ? Number(s.likeDueAtMs) : awake(Math.max(now(), (Number(s.likeAtMs) || 0) + LIKE_GAP_MS));
      if (!waiting && at <= now()) { tx.set(state(to), { likeAtMs: now(), likeDueAtMs: 0 }, { merge: true }); return true; }
      const likers = waiting ? { ...(s.likers || {}) } : {};
      if (Object.keys(likers).length < MAX_LIKERS || isSuper) likers[from] = { atMs: now(), super: isSuper === true };
      tx.set(state(to), { ...s, likeDueAtMs: at, likers });
      return false;
    });
    if (sendNow) await send(to, likePush(user, isSuper));
    return sendNow ? 'sent' : 'later';
  }
  // Still worth telling: no answer since, no block, and their profile is still up.
  async function stillWaiting(uid, liker, atMs) {
    const [mine, one, two, them] = await Promise.all([
      db.collection('swipes').where('fromUserId', '==', uid).where('toUserId', '==', liker).get(),
      db.collection('blocks').doc(`${uid}_${liker}`).get(), db.collection('blocks').doc(`${liker}_${uid}`).get(),
      db.collection('public_profiles').doc(liker).get()
    ]);
    const answered = mine.docs.some(s => { const d = s.data() || {}; return d.action !== 'pass' || millis(d.timestamp || d.createdAt) >= atMs; });
    return !answered && !one.exists && !two.exists && them.exists && (them.data() || {}).active !== false;
  }
  async function dueLikes() {
    const due = await db.collection('nudges').where('likeDueAtMs', '>', 0).where('likeDueAtMs', '<=', now()).limit(300).get();
    for (const doc of due.docs) await each('like alert', async () => {
      const was = await db.runTransaction(async tx => {
        const snap = await tx.get(doc.ref), s = snap.exists ? snap.data() || {} : {};
        if (!(Number(s.likeDueAtMs) > 0) || Number(s.likeDueAtMs) > now()) return null;
        tx.set(doc.ref, { ...s, likeAtMs: now(), likeDueAtMs: 0, likers: {} });
        return s;
      });
      if (!was) return;
      const user = await userOf(doc.id);
      if (!canReach(user) || !wants(user, 'likes') || await isHere(doc.id)) return;
      const likers = Object.entries(was.likers || {}).sort((a, b) => Number(b[1].super) - Number(a[1].super));
      for (const [id, l] of likers) if (await stillWaiting(doc.id, id, Number(l.atMs) || 0)) return send(doc.id, likePush(user, l.super === true));
    });
  }

  // ── Chats that are waiting: their message has had no answer for 20 hours, or nobody has written ──
  const between = (field, from, to) => db.collection('matches').where(field, '>', new Date(from)).where(field, '<=', new Date(to)).limit(1000).get();
  const read = (doc) => { const m = doc.data() || {}; return Array.isArray(m.users) && m.users.length === 2 && m.blocked !== true ? m : null; };
  async function waitingChats() {
    const to = now() - CHAT_WAITS_MS;
    const from = await db.runTransaction(async tx => {
      const snap = await tx.get(server()), last = Number((snap.exists ? snap.data() || {} : {}).chatsToMs) || to - HOUR;
      if (to - last < 50 * 60 * 1000) return 0;
      tx.set(server(), { chatsToMs: to }, { merge: true });
      return Math.max(last, to - DAY);
    });
    if (!from) return;
    const [quiet, fresh] = await Promise.all([between('lastUpdated', from, to), between('createdAt', from, to)]);
    const people = new Map();
    const add = (uid, kind, chat) => { if (!people.has(uid)) people.set(uid, { reply: [], hello: [] }); people.get(uid)[kind].push(chat); };
    quiet.docs.forEach(doc => {
      const m = read(doc), said = String((m || {}).lastMessage || '');
      // A call or a deleted message isn't something to answer.
      if (!m || !m.users.includes(m.lastSender) || !said || /^(\S+ )?(missed |declined )?(voice|video|audio) call/i.test(said) || said === 'This message was deleted') return;
      const other = m.users.find(u => u !== m.lastSender);
      add(other, 'reply', { id: doc.id, partner: m.lastSender, atMs: millis(m.lastUpdated) });
    });
    fresh.docs.forEach(doc => {
      const m = read(doc);
      if (m && !m.lastSender) m.users.forEach(u => add(u, 'hello', { id: doc.id, partner: m.users.find(x => x !== u) }));
    });
    // Ones that came up after that day's reminder had gone out: today is their turn.
    const held = await db.collection('nudges').where('laterDay', '>', 0).where('laterDay', '<', lagosDay(now())).limit(300).get();
    held.docs.forEach(doc => ((doc.data() || {}).later || []).forEach(c => {
      const has = people.get(doc.id);
      if (c && c.id && !(has && [...has.reply, ...has.hello].some(x => x.id === c.id))) add(doc.id, c.kind === 'hello' ? 'hello' : 'reply', c);
    }));
    for (const [uid, waiting] of people) await each('chat reminder', () => remind(uid, waiting));
  }
  // ── Chats that went quiet: two people who were talking, and nothing for five days ──
  // Only on a day without another chat reminder, and it never stands in the way of one.
  async function quietChats() {
    if (lagosHour(now()) < QUIET_CHATS_FROM) return;
    const to = now() - CHAT_QUIET_MS;
    const from = await db.runTransaction(async tx => {
      const snap = await tx.get(server()), last = Number((snap.exists ? snap.data() || {} : {}).quietToMs) || to - DAY;
      if (to - last < 12 * HOUR) return 0;
      tx.set(server(), { quietToMs: to }, { merge: true });
      return Math.max(last, to - 2 * DAY);
    });
    if (!from) return;
    const people = new Map();
    for (const doc of (await between('lastUpdated', from, to)).docs) {
      const m = read(doc);
      if (m && m.lastSender) for (const u of m.users) people.set(u, [...(people.get(u) || []), { id: doc.id, partner: m.users.find(x => x !== u), atMs: millis(m.lastUpdated) }]);
    }
    for (const [uid, chats] of people) await each('quiet chat', () => remind(uid, { reply: [], hello: [], quiet: chats }));
  }
  async function remind(uid, waiting) {
    const user = await userOf(uid), today = lagosDay(now());
    if (!canReach(user) || !wants(user, 'reminders')) return;
    const names = new Map();
    // How the chat stands now. Calls are messages too, but they don't change the match's last line.
    const newest = async (c) => {
      const snap = await db.collection('matches').doc(c.id).collection('messages').orderBy('timestamp', 'desc').limit(1).get();
      return snap.docs.length ? snap.docs[0].data() || {} : null;
    };
    // They were really talking, and it has stopped. Never tells anyone to write again to someone
    // who has left two of their messages without an answer.
    const wentQuiet = async (c) => {
      const snap = await db.collection('matches').doc(c.id).collection('messages').orderBy('timestamp', 'desc').limit(20).get();
      const all = snap.docs.map(s => s.data() || {}), said = all.filter(m => !m.isCall && m.deleted !== true);
      const wrote = (id) => said.filter(m => m.sender === id).length;
      return all.length > 0 && millis(all[0].timestamp) <= now() - CHAT_QUIET_MS && wrote(uid) > 1 && wrote(c.partner) > 1
        && said.slice(0, 2).some(m => m.sender === c.partner);
    };
    const usable = async (list, kind) => {
      const out = [];
      for (const c of list.slice(0, 10)) {
        if (mutedFor(user, c.partner, now())) continue;
        if (c.atMs && Number((user.clearedChats || {})[c.partner]) >= c.atMs) continue; // they cleared it
        const them = await userOf(c.partner);
        if (!canReach(them)) continue;
        if (kind === 'quiet') { if (!await wentQuiet(c)) continue; }
        else {
          const last = await newest(c);
          if (kind === 'hello' ? last : !last || last.sender !== c.partner || last.isCall || last.deleted === true) continue;
        }
        if (c.later && !(await db.collection('matches').doc(c.id).get()).exists) continue; // unmatched since
        names.set(c.partner, nameOf(them)); out.push(c);
      }
      return out;
    };
    let kind = '', chosen = [];
    for (const k of ['reply', 'hello', 'quiet']) if (!chosen.length && (waiting[k] || []).length) { kind = k; chosen = await usable(waiting[k], k); }
    if (!chosen.length) {
      if (waiting.reply.concat(waiting.hello).some(c => c.later)) await state(uid).set({ later: [], laterDay: 0 }, { merge: true });
      return;
    }
    const list = await db.runTransaction(async tx => {
      const snap = await tx.get(state(uid)), s = snap.exists ? snap.data() || {} : {};
      if (kind === 'quiet') {
        const week = (map) => Object.fromEntries(Object.entries(map || {}).filter(([, at]) => now() - at < SAME_CHAT_MS));
        const told = { ...week(s.chats), ...week(s.quietChats) }, fresh = chosen.filter(c => !told[c.partner]);
        if (s.remindDay === today || !fresh.length) return [];
        tx.set(state(uid), { ...s, remindDay: today, quietChats: { ...week(s.quietChats), ...Object.fromEntries(fresh.map(c => [c.partner, now()])) } });
        return fresh;
      }
      if (s.remindDay === today) {
        const kept = s.laterDay === today ? s.later || [] : [];
        const more = chosen.filter(c => !kept.some(k => k.id === c.id)).map(c => ({ id: c.id, partner: c.partner, atMs: c.atMs || 0, kind, later: true }));
        tx.set(state(uid), { later: [...kept, ...more].slice(0, 5), laterDay: today }, { merge: true });
        return [];
      }
      const before = Object.fromEntries(Object.entries(s.chats || {}).filter(([, at]) => now() - at < SAME_CHAT_MS));
      const fresh = chosen.filter(c => !before[c.partner]);
      if (!fresh.length) { if (s.laterDay) tx.set(state(uid), { later: [], laterDay: 0 }, { merge: true }); return []; }
      // The whole map is written again, so chats from over a week ago drop out of it.
      tx.set(state(uid), { ...s, remindDay: today, later: [], laterDay: 0, chats: { ...before, ...Object.fromEntries(fresh.map(c => [c.partner, now()])) } });
      return fresh;
    });
    if (!list.length) return;
    const first = names.get(list[0].partner), many = listed(list.map(c => names.get(c.partner)));
    const one = list.length === 1;
    // No matchId: with it, this would take the place of the message's own notification, and its Reply button.
    const data = one ? { type: 'reminder', fromUserId: list[0].partner } : { type: 'chats_waiting' };
    await send(uid, kind === 'quiet'
      ? { title: one ? `Your chat with ${first} has gone quiet` : `${list.length} chats have gone quiet`, body: one ? 'Ask something new. There are ideas in the chat.' : `Pick up where you left off with ${many}. There are ideas in each chat.`, data }
      : kind === 'reply'
      ? { title: one ? `Reply to ${first}?` : `${list.length} chats are waiting for you`, body: one ? 'You haven’t answered their last message yet.' : `From ${many}.`, data }
      : { title: one ? `Say hello to ${first}` : `Say hello to ${many}`, body: one ? 'You matched, and nobody has written yet. There are ideas in the chat.' : 'You matched, and nobody has written yet. There are ideas in each chat.', data });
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
    for (const uid of uids) await each('gist alert', async () => {
      const user = await userOf(uid);
      if (canReach(user) && wants(user, 'gist')) await send(uid, { title: 'Today’s gist is up', body: question, data: { type: 'gist_today' } });
    });
  }

  // ── A link-up both said yes to, three hours before ──
  function plan(tx, { matchId, messageId, users, atMs }) {
    const remindAtMs = atMs - LINKUP_BEFORE_MS;
    if (remindAtMs > now()) tx.set(db.collection('linkup_due').doc(`${matchId}_${messageId}`), { users, matchId, messageId, remindAtMs });
    tx.set(db.collection('met_due').doc(`${matchId}_${messageId}`), { users, matchId, messageId, askAtMs: metAskAt(atMs) });
  }
  async function linkupsSoon() {
    const due = await db.collection('linkup_due').where('remindAtMs', '<=', now()).limit(200).get();
    for (const doc of due.docs) await each('link-up reminder', async () => {
      const p = await db.runTransaction(async tx => {
        const snap = await tx.get(doc.ref);
        if (!snap.exists) return null;
        tx.delete(doc.ref);
        return snap.data() || {};
      });
      if (!p || !Array.isArray(p.users)) return;
      const match = db.collection('matches').doc(p.matchId);
      const [chat, said] = await Promise.all([match.get(), match.collection('messages').doc(p.messageId).get()]);
      const m = said.exists ? said.data() || {} : {}, l = m.linkup;
      // Called off, replaced, deleted, unmatched, or too late to be of use.
      if (!chat.exists || (chat.data() || {}).blocked === true || !l || m.deleted === true || l.state !== 'open' || (l.in || []).length < 2 || l.atMs < now() + 15 * 60 * 1000) return;
      const people = await Promise.all(p.users.map(userOf));
      if (!people.every(canReach)) return;
      for (let i = 0; i < 2; i++) {
        if (!wants(people[i], 'reminders')) continue;
        const time = whenText(l.atMs).split(', ').pop();
        await send(p.users[i], { title: `${time}: link-up with ${nameOf(people[1 - i])}`, body: `${l.what}, ${l.place}. Meet in public and tell a friend where you’ll be.`, data: { type: 'reminder', fromUserId: p.users[1 - i] } });
      }
    });
  }

  // ── The day after: did they meet? Each is asked apart, and neither sees the other's answer ──
  async function didTheyMeet() {
    const due = await db.collection('met_due').where('askAtMs', '<=', now()).limit(200).get();
    for (const doc of due.docs) await each('did you meet', async () => {
      const p = await db.runTransaction(async tx => {
        const snap = await tx.get(doc.ref);
        if (!snap.exists) return null;
        tx.delete(doc.ref);
        return snap.data() || {};
      });
      if (!p || !Array.isArray(p.users) || Number(p.askAtMs) < now() - MET_LATE_MS) return;
      const match = db.collection('matches').doc(p.matchId);
      const [chat, said, ...blocks] = await Promise.all([match.get(), match.collection('messages').doc(p.messageId).get(),
        ...[p.users, [...p.users].reverse()].map(([a, b]) => db.collection('blocks').doc(`${a}_${b}`).get())]);
      const m = said.exists ? said.data() || {} : {}, l = m.linkup;
      // Called off, replaced, deleted, unmatched or blocked.
      if (!chat.exists || (chat.data() || {}).blocked === true || blocks.some(b => b.exists) || !l || m.deleted === true || l.state !== 'open' || (l.in || []).length < 2) return;
      const people = await Promise.all(p.users.map(userOf));
      if (!people.every(canReach)) return;
      for (let i = 0; i < 2; i++) {
        if (!wants(people[i], 'reminders') || ((people[i].met || {})[p.messageId] || {}).met) continue;
        const name = nameOf(people[1 - i]);
        await send(p.users[i], { title: `Did you and ${name} meet?`, body: `Tell us in the chat. ${name} won’t see your answer.`, data: { type: 'reminder', fromUserId: p.users[1 - i] } });
      }
    });
  }

  async function sweep() {
    const steps = [linkupsSoon, ...(isQuiet(now()) ? [] : [didTheyMeet, dueLikes, waitingChats, quietChats, gistIsUp])];
    for (const step of steps) {
      try { await step(); } catch (err) { console.error(`nudges ${step.name} error:`, err.message); }
    }
  }
  return { liked, plan, sweep };
}

module.exports = { install, awake, isQuiet, wants, metAskAt };
