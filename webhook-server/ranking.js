/* The order people come in on Discover.

   /discovery decides who may be shown (blocks, ages, who wants to meet whom, distance). This
   decides who comes first, from what makes a like likely to go somewhere: someone who is around
   to answer, close enough to meet, with things in common and a profile worth reading. New people
   get a lift in their first week, and a small shuffle each day keeps the order from being the
   same for everyone, every day.

   Three promises:
   - Someone who hides their last seen is scored as average, never worse, and nothing here is
     sent to phones, so the order gives away nobody's activity and nobody's likes.
   - Money changes nothing here. Super Likes, Platinum likes and Boosts go in front of this list.
   - Everyone who fits stays in the list. This only moves people; it never drops them. */
const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_DAYS = 7;

const INTENTS = new Set(['relationship', 'long-term dating', 'casual dating', 'friendship', 'figuring it out', 'marriage']);
// The same older words as INTENT_ALIASES in script.js.
const INTENT_ALIASES = {
  'longterm': 'long-term dating', 'long-term': 'long-term dating', 'long term': 'long-term dating',
  'dating': 'casual dating', 'casual': 'casual dating', 'friends': 'friendship',
  'figuring_out': 'figuring it out', 'figuring out': 'figuring it out'
};
function intentKey(value) {
  const v = String(value || '').trim().toLowerCase();
  return INTENT_ALIASES[v] || (INTENTS.has(v) ? v : '');
}
// Answers that lead to the same place count as close, not the same.
const SERIOUS = new Set(['relationship', 'long-term dating', 'marriage']);
function intentPoints(mine, theirs) {
  const a = intentKey(mine), b = intentKey(theirs);
  if (!a || !b) return 4;
  if (a === b) return 10;
  if (SERIOUS.has(a) && SERIOUS.has(b)) return 7;
  return SERIOUS.has(a) !== SERIOUS.has(b) && (a === 'casual dating' || b === 'casual dating') ? 0 : 3;
}

const words = (list) => [...new Set((Array.isArray(list) ? list : []).map(v => String(v || '').trim().toLowerCase()).filter(Boolean))];

// When they were last here. Unknown or hidden: the middle, so hiding it never costs anyone.
function activityPoints(activeMs, now) {
  if (!activeMs) return 14;
  const days = (now - activeMs) / DAY_MS;
  return days < 1 ? 28 : days < 3 ? 23 : days < 7 ? 16 : days < 14 ? 8 : days < 30 ? 3 : 0;
}
// Next door 20, 25 km 7, 100 km almost nothing. Unknown: a little under 25 km.
function distancePoints(km) {
  return Number.isFinite(km) ? 20 * Math.exp(-Math.max(0, km) / 25) : 6;
}
// A profile worth stopping at: photos first, then words.
function profilePoints(p) {
  const photos = new Set([p.image, ...(Array.isArray(p.photos) ? p.photos : [])].filter(Boolean)).size;
  const prompts = (Array.isArray(p.prompts) ? p.prompts : []).filter(q => q && q.answer).length;
  return (photos >= 4 ? 7 : photos >= 3 ? 6 : photos === 2 ? 3 : 0)
    + (String(p.bio || '').trim().length >= 20 ? 2 : 0) + Math.min(3, prompts * 1.5)
    + (p.verified === true ? 4 : 0) + (p.voiceIntro ? 1 : 0);
}
function newPoints(joinedMs, now) {
  const days = joinedMs ? (now - joinedMs) / DAY_MS : Infinity;
  return days >= 0 && days < NEW_DAYS ? 12 * (1 - days / NEW_DAYS) : 0;
}
const isNew = (joinedMs, now = Date.now()) => newPoints(joinedMs, now) > 0;

/* What someone tends to like, from the profiles of people they liked lately: which interests come
   up, and around what age. Null until there are enough to mean something. */
const TASTE_MIN = 5;
function tasteFrom(profiles) {
  const list = (profiles || []).filter(Boolean);
  if (list.length < TASTE_MIN) return null;
  const interests = new Map();
  for (const p of list) for (const w of words(p.interests)) interests.set(w, (interests.get(w) || 0) + 1 / list.length);
  const ages = list.map(p => Number(p.age)).filter(Number.isFinite).sort((a, b) => a - b);
  return { interests, age: ages.length ? ages[Math.floor(ages.length / 2)] : null };
}
function tastePoints(taste, p) {
  if (!taste) return 0;
  const shared = words(p.interests).reduce((n, w) => n + (taste.interests.get(w) || 0), 0);
  const apart = Number.isFinite(taste.age) ? Number(p.age) - taste.age : NaN;
  return Math.min(8, shared * 4) + (Number.isFinite(apart) ? 5 * Math.exp(-((apart / 6) ** 2)) : 0);
}

// The same number from 0 to 1 for the same words, all day.
function steady(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/* viewer: { id, interests, intent, taste }
   person: { id, profile, distanceKm, activeMs, joinedMs, likedYou, passedYou, seenBefore, outsideAges } */
function score(viewer, person, now = Date.now()) {
  const p = person.profile || {}, mine = new Set(words(viewer.interests));
  return activityPoints(person.activeMs, now)
    + distancePoints(person.distanceKm)
    + Math.min(3, words(p.interests).filter(w => mine.has(w)).length) * 4
    + intentPoints(viewer.intent, p.intent)
    + profilePoints(p)
    + newPoints(person.joinedMs, now)
    + tastePoints(viewer.taste, p)
    + (person.likedYou ? 14 : 0)       // both would say yes
    + (person.passedYou ? -20 : 0)     // they said no this week
    + (person.seenBefore ? -12 : 0)    // you passed them before; new faces come first
    + (person.outsideAges && !person.likedYou ? -200 : 0) // they asked for other ages: after everyone else
    + 10 * steady(`${viewer.id}|${person.id}|${Math.floor(now / DAY_MS)}`);
}
function rank(viewer, people, now = Date.now()) {
  return people.map(person => ({ person, points: score(viewer, person, now) }))
    .sort((a, b) => b.points - a.points || (a.person.id < b.person.id ? -1 : 1))
    .map(x => x.person);
}

// Where to start reading when there are more members than one request reads: a different place for
// each person each day, in the alphabet of account ids, so nobody's id keeps them at the back.
function startingId(uid, now = Date.now()) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const day = Math.floor(now / DAY_MS);
  return [0, 1, 2].map(i => abc[Math.floor(steady(`${uid}|${day}|${i}`) * abc.length)]).join('');
}

module.exports = { rank, score, intentKey, tasteFrom, isNew, startingId, TASTE_MIN, NEW_DAYS };
