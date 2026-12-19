'use strict';
// Automatic report handling: the pure scoring rules (see updateReportCase in index.js).
const REPORT_WEIGHTS = { underage: 10, violence: 8, scam: 6, sexual: 5, harassment: 4, fake: 4, inappropriate: 3, spam: 2, other: 1 };
const CASE_WINDOW_MS = 30 * 24 * 3600 * 1000;
const AUTO_HIDE_RULES = { minReporters: 3, minScoreWithReporters: 8, score: 15, underageReporters: 2 };
// Strong enough to suspend the account without waiting for an admin (who can still undo it).
const AUTO_SUSPEND_RULES = { trustedReporters: 4, score: 30, underageTrusted: 3 };
// A lone mild report nobody else backed up is closed by itself after this long.
const AUTO_DISMISS_RULES = { maxScore: 3, maxReporters: 1, quietMs: 14 * 24 * 3600 * 1000 };

function reporterTrustFrom({ accountAgeMs = 0, verified = false, reportsLast24h = 0, flagged = false, dismissedReports = 0, decidedReports = 0 }) {
  let t = 1;
  if (accountAgeMs < 24 * 3600 * 1000) t *= 0.5;          // made today
  else if (accountAgeMs < 7 * 24 * 3600 * 1000) t *= 0.8;  // this week
  if (verified) t *= 1.3;
  if (reportsLast24h > 5) t *= 0.5;                        // reporting lots of people
  if (flagged) t *= 0.2;                                   // hidden or suspended themselves
  // Most of their earlier reports were found to be nothing: their reports count less.
  if (dismissedReports >= 3 && decidedReports > 0 && dismissedReports / decidedReports >= 0.6) t *= 0.4;
  return Math.round(t * 100) / 100;
}

// Pure: reports -> case summary and whether to hide. Unit-tested.
function scoreReportCase(reports, { targetVerified = false, targetAccountAgeMs = Infinity, now = Date.now(), since = 0 } = {}) {
  const byReporter = new Map();
  for (const r of reports) {
    if (!r || r.status === 'dismissed') continue;
    const at = Number(r.createdAtMs) || 0;
    if (at && (now - at > CASE_WINDOW_MS || at <= since)) continue;
    const w = REPORT_WEIGHTS[r.reason] || 1;
    const trust = typeof r.trust === 'number' ? r.trust : 1;
    const who = r.reporterId || r.reportedBy || r.id;
    const prev = byReporter.get(who);
    if (!prev || w * trust > prev.w * prev.trust) byReporter.set(who, { w, trust, reason: r.reason });
  }
  let score = 0;
  const reasons = {};
  let underage = 0, trusted = 0, underageTrusted = 0;
  for (const v of byReporter.values()) {
    score += v.w * v.trust;
    reasons[v.reason] = (reasons[v.reason] || 0) + 1;
    if (v.reason === 'underage') { underage += 1; if (v.trust >= 0.8) underageTrusted += 1; }
    if (v.trust >= 0.8) trusted += 1;
  }
  if (targetVerified) score *= 0.8;
  if (targetAccountAgeMs < 7 * 24 * 3600 * 1000) score *= 1.2;
  score = Math.round(score * 10) / 10;
  const reporters = byReporter.size;
  const hide = (trusted >= AUTO_HIDE_RULES.minReporters && score >= AUTO_HIDE_RULES.minScoreWithReporters) ||
    (score >= AUTO_HIDE_RULES.score && reporters >= 2) ||
    underage >= AUTO_HIDE_RULES.underageReporters;
  const suspend = (trusted >= AUTO_SUSPEND_RULES.trustedReporters && score >= AUTO_SUSPEND_RULES.score) ||
    underageTrusted >= AUTO_SUSPEND_RULES.underageTrusted;
  return { score, reporters, trustedReporters: trusted, reasons, hide: hide || suspend, suspend };
}

// Pure: should this open case be closed by itself? (one mild report, nobody backed it up, quiet for 2 weeks)
function shouldAutoDismiss(c = {}, now = Date.now()) {
  if (!c || c.status !== 'open' || c.hidden === true) return false;
  const last = Number(c.lastReportAtMs) || 0;
  return (Number(c.score) || 0) <= AUTO_DISMISS_RULES.maxScore && (Number(c.reporters) || 0) <= AUTO_DISMISS_RULES.maxReporters &&
    last > 0 && now - last >= AUTO_DISMISS_RULES.quietMs;
}

module.exports = { REPORT_WEIGHTS, CASE_WINDOW_MS, AUTO_HIDE_RULES, AUTO_SUSPEND_RULES, AUTO_DISMISS_RULES, reporterTrustFrom, scoreReportCase, shouldAutoDismiss };
