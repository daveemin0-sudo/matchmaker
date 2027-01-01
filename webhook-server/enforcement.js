'use strict';
/*
 * Fair enforcement: the pure rules behind warnings, timed suspensions, permanent bans and
 * appeals (see applyEnforcement / liftEnforcement and the /account/standing and /admin/appeals
 * routes in index.js). Unit-tested in tests/appeals-enforcement.test.js.
 *
 * The steps, like the big apps:
 *   1st time  → a warning (the account keeps working; the member reads it and taps I understand)
 *   2nd time  → suspended for 24 hours
 *   3rd time  → suspended for 7 days
 *   4th time  → suspended for 30 days
 *   5th time  → permanent ban
 * Serious harm (minors, threats or violence, scams and fraud, sexual exploitation, coming back
 * on a new account after a ban) goes straight to a permanent ban. Some rules start further up
 * the steps (hate speech starts at 7 days). Strikes older than a year stop counting.
 * Every decision except a warning someone already accepted can be appealed once, and a person
 * reviews it. Automatic action from reports is never a ban: it is a temporary suspension while
 * the team reviews the reports.
 */

const DAY_MS = 24 * 3600 * 1000;

// The rules a member can be actioned for. Titles and summaries are shown to the member, so
// they're plain words, and they match the Community Guidelines.
const RULES = {
  underage: { title: 'Adults only', summary: 'Members must be 18 or older. Anything that sexualises or puts a minor at risk is never allowed.', serious: true },
  violence: { title: 'No threats or violence', summary: 'Threatening, blackmailing or encouraging violence against anyone, on or off the app.', serious: true },
  scam: { title: 'No scams or money requests', summary: 'Asking members for money, airtime, gift cards, crypto or bank details, or any kind of fraud.', serious: true },
  exploitation: { title: 'No sexual exploitation', summary: 'Sharing intimate photos without consent, sextortion, or offering or buying sex.', serious: true },
  evasion: { title: 'One account per person', summary: 'Making another account to get around a suspension or ban.', serious: true },
  hate: { title: 'No hate speech', summary: 'Attacking people for their ethnicity, tribe, religion, nationality, gender, sexual orientation or disability.', start: 2 },
  harassment: { title: 'Be respectful', summary: 'Harassment, insults, stalking, or pressuring someone after they said no.' },
  sexual: { title: 'Keep it clean', summary: 'Nudity or sexual content in a profile or story, or explicit messages nobody asked for.', start: 1 },
  fake: { title: 'Be yourself', summary: 'A fake profile, someone else’s photos, a false age, or more than one account.', start: 1 },
  privacy: { title: 'Protect privacy', summary: 'Sharing someone’s photos, number, address or chats without their permission.', start: 1 },
  spam: { title: 'No selling or promotion', summary: 'Advertising, selling, or sending people to other apps or accounts.' },
  other: { title: 'Community Guidelines', summary: 'Something else our Community Guidelines don’t allow.' }
};
const RULE_IDS = Object.keys(RULES);

// The steps, in order. Each new strike moves one step up.
const LADDER = [
  { level: 'warning' },
  { level: 'suspension', days: 1 },
  { level: 'suspension', days: 7 },
  { level: 'suspension', days: 30 },
  { level: 'ban' }
];
const LEVELS = ['warning', 'suspension', 'ban'];
const SUSPENSION_DAYS = [1, 3, 7, 14, 30, 90];
const STRIKE_WINDOW_MS = 365 * DAY_MS;
// Decisions that still count as a strike. Overturned on appeal, or replaced by a later decision
// on the same reports (an automatic suspension an admin then confirmed), don't.
const COUNTED_STATUSES = new Set(['active', 'ended', 'lifted', 'reduced']);
// Automatic action from reports: a temporary suspension while the team reviews them.
const AUTO_SUSPENSION_DAYS = 7;
const APPEAL = { minChars: 20, maxChars: 1000, windowDays: 30 };

// What each report reason means as a rule.
const REPORT_REASON_RULE = { underage: 'underage', violence: 'violence', scam: 'scam', sexual: 'sexual', harassment: 'harassment', fake: 'fake', inappropriate: 'sexual', spam: 'spam', other: 'other' };

function ruleOf(id) { return RULES[id] ? id : 'other'; }

// The most serious rule among the reasons people reported (weights from moderation.js order).
function ruleFromReasons(reasons = {}) {
  const order = ['underage', 'violence', 'scam', 'sexual', 'harassment', 'fake', 'inappropriate', 'spam', 'other'];
  const top = order.find(r => Number(reasons[r]) > 0);
  return REPORT_REASON_RULE[top] || 'other';
}

// How many strikes still count: decisions in the last year that weren't overturned.
function countsAsStrike(a, now = Date.now()) {
  return Boolean(a && COUNTED_STATUSES.has(a.status) && (Number(a.startedAtMs) || 0) > now - STRIKE_WINDOW_MS);
}
function countStrikes(actions = [], now = Date.now()) {
  return actions.filter(a => countsAsStrike(a, now)).length;
}

// Reports so serious that a profile hidden by them isn't shown again until a person has decided,
// even when the automatic suspension has run its time.
const PERSON_DECIDES = new Set(['underage', 'violence', 'scam']);
function needsPersonBeforeShown(c = {}) {
  return Boolean(c && c.status === 'open' && c.hidden === true && PERSON_DECIDES.has(ruleFromReasons(c.reasons || {})));
}

// The step this rule and history point to. The admin can still choose another.
function recommendAction(rule, priorStrikes = 0) {
  const r = RULES[ruleOf(rule)];
  if (r.serious) return { level: 'ban' };
  const i = Math.min((r.start || 0) + Math.max(0, Number(priorStrikes) || 0), LADDER.length - 1);
  return { ...LADDER[i] };
}

// Checks what an admin (or the server) asked for. Returns { ok, error, value }.
function normalizeEnforcement(input = {}) {
  const level = String(input.level || '');
  if (!LEVELS.includes(level)) return { ok: false, error: 'Choose a warning, a suspension or a ban.' };
  const rule = String(input.rule || '');
  if (!RULES[rule]) return { ok: false, error: 'Choose which rule was broken.' };
  const reason = String(input.reason || '').trim().slice(0, 500);
  if (reason.length < 3) return { ok: false, error: 'Write a short reason the member will see.' };
  let days = null;
  if (level === 'suspension') {
    days = Math.round(Number(input.days));
    if (!Number.isFinite(days) || days < 1 || days > 365) return { ok: false, error: 'Choose how long the suspension lasts.' };
  }
  return { ok: true, value: { level, rule, reason, days } };
}

// Can this member appeal this decision now?
//   - one appeal per decision, and only one open appeal at a time
//   - while a suspension or ban is in force, or up to 30 days after the decision (a warning,
//     or a suspension that already ended)
function appealState(action, appeals = [], now = Date.now()) {
  if (!action) return { canAppeal: false, why: 'none' };
  const forThis = appeals.filter(a => a && a.actionId === action.id);
  const latest = forThis.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))[0] || null;
  if (latest) return { canAppeal: false, why: latest.status === 'open' ? 'open' : 'decided', appeal: latest };
  if (appeals.some(a => a && a.status === 'open')) return { canAppeal: false, why: 'open' };
  const started = Number(action.startedAtMs) || 0;
  const inForce = action.status === 'active';
  const windowEnds = started + APPEAL.windowDays * DAY_MS;
  if (!inForce && now > windowEnds) return { canAppeal: false, why: 'too_late' };
  return { canAppeal: true, why: 'ok', windowEndsAtMs: inForce ? null : windowEnds };
}

function validAppealText(text) {
  const t = String(text || '').trim();
  if (t.length < APPEAL.minChars) return { ok: false, error: `Tell us a bit more (at least ${APPEAL.minChars} characters).` };
  if (t.length > APPEAL.maxChars) return { ok: false, error: `Keep it under ${APPEAL.maxChars} characters.` };
  return { ok: true, value: t };
}

// What the member is shown about a decision.
function describeAction(a) {
  if (!a) return null;
  const rule = ruleOf(a.rule);
  return {
    id: a.id, level: a.level, rule, ruleTitle: RULES[rule].title, ruleSummary: RULES[rule].summary,
    reason: String(a.reason || ''), days: a.days || null, startedAt: Number(a.startedAtMs) || null,
    endsAt: a.level === 'suspension' ? Number(a.endsAtMs) || null : null, permanent: a.level === 'ban',
    automatic: a.by === 'auto', status: a.status
  };
}

// Is a timed suspension over?
function isExpired(a, now = Date.now()) {
  return Boolean(a && a.level === 'suspension' && Number(a.endsAtMs) > 0 && now >= Number(a.endsAtMs));
}

module.exports = {
  DAY_MS, RULES, RULE_IDS, LADDER, LEVELS, SUSPENSION_DAYS, STRIKE_WINDOW_MS, COUNTED_STATUSES, AUTO_SUSPENSION_DAYS, APPEAL,
  REPORT_REASON_RULE, ruleOf, ruleFromReasons, countStrikes, countsAsStrike, needsPersonBeforeShown, recommendAction, normalizeEnforcement, appealState, validAppealText, describeAction, isExpired
};
