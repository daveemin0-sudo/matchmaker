'use strict';
/*
 * Server-side photo verification.
 *
 * The phone only guides the member (face in the oval, turn left, turn right). Whether they
 * are verified is decided here, on the server, from the frames they uploaded. Nothing the
 * phone *says* about its own checks can approve an account.
 *
 * Uses Human (https://github.com/vladmandic/human, MIT) on TensorFlow.js' WebAssembly
 * backend. It runs in a short-lived child process (face-check-worker.js), so the memory
 * goes back as soon as a check finishes and a crash can't take the API down.
 */
const path = require('node:path');
const fs = require('node:fs');

// ---------- Decisions (pure; unit-tested without the models) ----------

// Head turn from the face mesh: where the nose tip sits between the outer eye corners,
// in units of the eye distance. Frames are raw (not mirrored) camera images, so when a
// member turns to THEIR left their nose moves to the image's right: turn > 0.
function headTurn(mesh) {
  if (!Array.isArray(mesh) || mesh.length < 264) return null;
  const nose = mesh[1], a = mesh[33], b = mesh[263];
  if (!nose || !a || !b) return null;
  const eyeDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (!(eyeDist > 4)) return null;
  const midX = (a[0] + b[0]) / 2, midY = (a[1] + b[1]) / 2;
  return { turn: (nose[0] - midX) / eyeDist, pitch: (nose[1] - midY) / eyeDist, eyeDist };
}

// A natural head turn of about 20° gives |turn| ≈ 0.15–0.2. The left and right photos must
// also be far apart from each other (MIN_TURN_SPREAD), so one slightly-angled photo can't pass as both.
const STEP_RULES = {
  center: (t) => Math.abs(t.turn) <= 0.15,
  left: (t) => t.turn >= 0.12,
  right: (t) => t.turn <= -0.12
};
const MIN_TURN_SPREAD = 0.28;
const VERIFY_STEPS = Object.keys(STEP_RULES);

const THRESHOLDS = {
  faceScore: 0.6,          // a face this sure counts
  otherFaceScore: 0.5,     // anyone else this visible means "more than one person"
  minEyeDistPx: 40,        // face big enough to judge
  // Same person in the front and turned photos. Turned faces score lower than two front
  // faces of one person, so the bar is lower than for the profile match.
  sameAcrossFrames: 0.45,
  differentAcrossFrames: 0.3,  // below this, the turned photo is clearly someone else
  // Live photo vs profile photo. Human's guide: "similarity above 50% can be considered a
  // match". Profile photos are often filtered, older or at an angle, so 40%+ also counts
  // when a second, independent pair agrees (another profile photo or another live photo).
  matchProfile: 0.5,
  matchProfileSupported: 0.4,
  clearMismatch: 0.25      // below this for every pair: clearly not the person in the profile
};
// Bump when the rules change: pending checks made under older rules are run again.
const RULES_VERSION = 2;

// Problems the member fixes by simply trying again (decided automatically, no person needed).
const RETRY_REASONS = /^(no_face|more_than_one_face|pose_not_seen|no_front_frame|turns_too_small|incomplete)/;

// frames: [{ step, faces, score, eyeDist, turn, embedding }]; profile: [{ embedding }]
// similarity(a, b) -> 0..1.
// Returns { verdict: 'approve' | 'retry' | 'reject' | 'review', reasons: [], scores, rulesVersion }.
//   approve: verified.  retry: the photos weren't usable, try again.  reject: clearly not the
//   person in the profile photos (or no face in them).  review: genuinely unclear, a person looks.
function decideVerification({ steps, frames, profile, similarity }) {
  const reasons = [];
  const scores = { frames: [], profileMatch: null, profileFaces: 0, supportingPairs: 0 };
  const out = (verdict) => ({ verdict, reasons, scores, rulesVersion: RULES_VERSION });
  if (!Array.isArray(steps) || !Array.isArray(frames) || frames.length !== steps.length) {
    reasons.push('incomplete');
    return out('retry');
  }
  let center = null;
  const good = [];
  frames.forEach((f, i) => {
    const step = steps[i];
    const rule = STEP_RULES[step];
    const ok = Boolean(f && f.faces === 1 && f.score >= THRESHOLDS.faceScore && f.eyeDist >= THRESHOLDS.minEyeDistPx &&
      typeof f.turn === 'number' && rule && rule({ turn: f.turn }) && Array.isArray(f.embedding));
    scores.frames.push({ step, faces: f ? f.faces : 0, score: f ? round(f.score) : 0, turn: f && typeof f.turn === 'number' ? round(f.turn) : null, ok });
    if (!f || f.faces === 0) reasons.push(`no_face:${step}`);
    else if (f.faces > 1) reasons.push(`more_than_one_face:${step}`);
    else if (!ok) reasons.push(`pose_not_seen:${step}`);
    if (ok) good.push(f);
    if (step === 'center' && ok) center = f;
  });
  if (!center) {
    if (!reasons.length) reasons.push('no_front_frame');
    return out('retry');
  }
  const li = steps.indexOf('left'), ri = steps.indexOf('right');
  if (li >= 0 && ri >= 0 && frames[li] && frames[ri] && typeof frames[li].turn === 'number' && typeof frames[ri].turn === 'number' &&
      frames[li].turn - frames[ri].turn < MIN_TURN_SPREAD && !reasons.some(r => r.startsWith('pose_not_seen'))) {
    reasons.push('turns_too_small');
  }
  // Same person in every live photo?
  let unclearAcross = false, clearlyDifferent = false;
  frames.forEach((f, i) => {
    if (steps[i] === 'center' || !f || !Array.isArray(f.embedding)) return;
    const s = similarity(center.embedding, f.embedding);
    scores.frames[i].sameAsFront = round(s);
    if (s < THRESHOLDS.differentAcrossFrames) { clearlyDifferent = true; reasons.push(`different_person:${steps[i]}`); }
    else if (!(s >= THRESHOLDS.sameAcrossFrames)) { unclearAcross = true; reasons.push(`unsure_same_person:${steps[i]}`); }
  });
  // The live photos weren't usable: try again (before judging the profile match).
  if (reasons.some(r => RETRY_REASONS.test(r))) return out('retry');

  // Profile match: the best of every usable live photo against every profile photo.
  const prof = (profile || []).filter(p => p && Array.isArray(p.embedding));
  scores.profileFaces = prof.length;
  if (!prof.length) { reasons.push('no_profile_face'); return out('reject'); }
  const pairs = [];
  good.forEach((f, fi) => prof.forEach((p, pi) => pairs.push({ fi, pi, s: similarity(f.embedding, p.embedding) })));
  pairs.sort((a, b) => b.s - a.s);
  const best = pairs[0];
  scores.profileMatch = round(best.s);
  // Support: any other pair (a different profile photo, or another live photo) that also agrees.
  const support = pairs.slice(1).filter(x => x.s >= THRESHOLDS.matchProfileSupported);
  scores.supportingPairs = support.length;
  const matched = best.s >= THRESHOLDS.matchProfile || (best.s >= THRESHOLDS.matchProfileSupported && support.length >= 1);

  if (clearlyDifferent) return out(best.s < THRESHOLDS.clearMismatch ? 'reject' : 'review');
  if (best.s < THRESHOLDS.clearMismatch) { reasons.push('profile_mismatch'); return out('reject'); }
  if (!matched) { reasons.push('profile_unsure'); return out('review'); }
  if (unclearAcross) return out(best.s >= THRESHOLDS.matchProfile ? 'approve' : 'review');
  return out('approve');
}
function round(n) { return Math.round(Number(n) * 100) / 100; }

// The Verified badge after a change of photos: which profile photos still show the person in the
// verification photos? Same bar as verifying: a strong match, or a fair one that a second pair
// (another live photo or another profile photo) agrees with.
// live: [{ embedding }], photos: [{ url, embedding }]. Returns { matched: [urls that pass on
// their own], anyMatch }.
function matchBadgePhotos({ live, photos, similarity }) {
  const matched = [];
  let best = 0, fair = 0;
  for (const p of photos) {
    if (!p || !Array.isArray(p.embedding)) continue;
    const scores = live.map(f => Number(similarity(f.embedding, p.embedding)) || 0);
    const top = Math.max(0, ...scores), agree = scores.filter(s => s >= THRESHOLDS.matchProfileSupported).length;
    best = Math.max(best, top); fair += agree;
    if (top >= THRESHOLDS.matchProfile || agree >= 2) matched.push(p.url);
  }
  return { matched, anyMatch: best >= THRESHOLDS.matchProfile || (best >= THRESHOLDS.matchProfileSupported && fair >= 2) };
}

// What the member sees when the check doesn't verify them.
function reviewMessage(reasons = [], verdict = 'review') {
  const r = reasons.join(' ');
  if (verdict === 'retry' || verdict === 'reject') {
    if (/more_than_one_face/.test(r)) return 'We saw more than one face. Try again with only you in the picture.';
    if (/no_face|no_front_frame|incomplete/.test(r)) return 'We couldn’t see your face clearly. Try again in good light with your face inside the oval.';
    if (/pose_not_seen|turns_too_small/.test(r)) return 'We didn’t see your head turn far enough. Try again and turn a little more each way.';
    if (/no_profile_face/.test(r)) return 'None of your profile photos shows your face clearly. Add a clear photo of your face, then try again.';
    if (/profile_mismatch|different_person/.test(r)) return 'Your photos didn’t match the face in your profile photos. Make sure your profile photos show you, then try again.';
    return 'That didn’t work. Please try again.';
  }
  if (/more_than_one_face/.test(r)) return 'We saw more than one face. A person will check it.';
  if (/profile_unsure|profile_mismatch|different_person|unsure_same_person/.test(r)) return 'We couldn’t fully confirm it matches your profile photos. A person will check it, usually within a day.';
  return 'A person will check it, usually within a day.';
}

// ---------- Where photos may be fetched from (no fetching arbitrary URLs) ----------
function allowedPhotoUrl(url, cloud) {
  const u = String(url || '');
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(u)) return true;
  if (cloud && u.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`)) return true;
  return /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com|lh3\.googleusercontent\.com)\//.test(u);
}
// Ask Cloudinary for a small JPEG: quick to fetch, simple to decode.
function smallImageUrl(url, cloud) {
  const base = cloud ? `https://res.cloudinary.com/${cloud}/image/upload/` : null;
  if (base && url.startsWith(base)) return base + 'f_jpg,q_85,w_720,h_720,c_limit/' + url.slice(base.length);
  return url;
}

// ---------- Image decoding ----------
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 720;
async function fetchImageBytes(url, cloud) {
  if (url.startsWith('data:')) return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(smallImageUrl(url, cloud), { signal: ctrl.signal, redirect: 'error' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_BYTES) throw new Error('too big');
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error('too big');
    return buf;
  } finally { clearTimeout(timer); }
}
function decodeRgb(buf) {
  let width, height, data, channels;
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const jpeg = require('jpeg-js');
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 40, maxMemoryUsageInMB: 256 });
    ({ width, height, data } = img); channels = 3;
  } else if (buf[0] === 0x89 && buf[1] === 0x50) {
    const { PNG } = require('pngjs');
    const img = PNG.sync.read(buf);
    ({ width, height, data } = img); channels = 4;
  } else {
    throw new Error('unsupported image');
  }
  // Downscale (box filter) so big photos stay quick and small in memory.
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  const out = new Int32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y / scale), y1 = Math.max(y0 + 1, Math.min(height, Math.floor((y + 1) / scale)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / scale), x1 = Math.max(x0 + 1, Math.min(width, Math.floor((x + 1) / scale)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy += 1) for (let xx = x0; xx < x1; xx += 1) {
        const i = (yy * width + xx) * channels; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      const o = (y * w + x) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
    }
  }
  return { width: w, height: h, data: out };
}

// ---------- The model (only loaded inside the worker process) ----------
let _human = null;
async function loadHuman() {
  if (_human) return _human;
  // The package's "exports" map doesn't expose the WebAssembly build, so locate it next to the main file.
  const humanDir = path.resolve(path.dirname(require.resolve('@vladmandic/human')), '..');
  const humanEntry = path.join(humanDir, 'dist', 'human.node-wasm.js');
  const wasmDir = path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm'));
  // Human loads models with fetch(); serve file:// from disk for it.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, opts) => {
    const u = String(input && input.url ? input.url : input);
    if (u.startsWith('file://')) {
      const file = new URL(u);
      return new Response(fs.readFileSync(file), { status: 200, headers: { 'content-type': u.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
    }
    return realFetch(input, opts);
  };
  const H = require(humanEntry);
  const Human = H.Human || H.default;
  const human = new Human({
    modelBasePath: 'file://' + path.join(humanDir, 'models') + '/',
    wasmPath: 'file://' + wasmDir + '/',
    backend: 'wasm', debug: false, cacheSensitivity: 0, warmup: 'none',
    face: { enabled: true, detector: { rotation: true, maxDetected: 4, minConfidence: 0.4 }, mesh: { enabled: true }, iris: { enabled: false },
      description: { enabled: true }, emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
    hand: { enabled: false }, body: { enabled: false }, object: { enabled: false }, segmentation: { enabled: false }, gesture: { enabled: false }
  });
  await human.load();
  _human = human;
  return human;
}

async function analyzeImage(human, buf) {
  const img = decodeRgb(buf);
  const tensor = human.tf.tensor4d(img.data, [1, img.height, img.width, 3], 'int32');
  try {
    const r = await human.detect(tensor);
    const faces = (r.face || []).filter(f => f.score >= THRESHOLDS.otherFaceScore).sort((a, b) => b.score - a.score);
    const top = faces[0];
    const geo = top ? headTurn(top.mesh) : null;
    return {
      faces: faces.length,
      score: top ? top.score : 0,
      eyeDist: geo ? geo.eyeDist : 0,
      turn: geo ? geo.turn : null,
      embedding: top && Array.isArray(top.embedding) && top.embedding.length ? Array.from(top.embedding) : null
    };
  } finally { tensor.dispose(); }
}

// job: { steps, frameUrls, profileUrls, cloud }
async function runVerification(job) {
  const human = await loadHuman();
  const frames = [];
  for (const url of job.frameUrls) {
    try { frames.push(await analyzeImage(human, await fetchImageBytes(url, job.cloud))); }
    catch (e) { frames.push({ faces: 0, score: 0, error: String(e.message || e) }); }
  }
  const profile = [];
  for (const url of (job.profileUrls || []).filter(u => allowedPhotoUrl(u, job.cloud)).slice(0, 4)) {
    try {
      const a = await analyzeImage(human, await fetchImageBytes(url, job.cloud));
      if (a.faces >= 1 && a.embedding) profile.push(a);
    } catch (_) { /* unreadable photo: skipped */ }
  }
  const similarity = (a, b) => human.match.similarity(a, b);
  return decideVerification({ steps: job.steps, frames, profile, similarity });
}

const photoIsGone = (e) => /^(HTTP (400|404|410|415)\b|too big)/.test(String(e && e.message));
// One photo for the badge check. `fault` means "couldn't get it just now" (never held against the
// member); `unreadable` means the file itself is gone or isn't a photo we can read.
async function faceForBadge(human, url, cloud) {
  if (!allowedPhotoUrl(url, cloud)) return { unreadable: true };
  let buf;
  try { buf = await fetchImageBytes(url, cloud); }
  catch (e) { return photoIsGone(e) ? { unreadable: true } : { fault: true }; }
  // A kind of picture this check can't open (WebP, say) proves nothing either way.
  try { decodeRgb(buf); } catch (_) { return { unreadable: true, unsure: true }; }
  return analyzeImage(human, buf);
}
// job: { frameUrls, photoUrls, cloud }. Returns { usable, matched, anyMatch, fault }.
// It stops at the first photo that matches: one is enough to keep the badge. Tests pass their own
// look (one photo -> its face) and similarity, so the steps run without the models.
async function runBadgeCheck(job, tools = null) {
  const human = tools ? null : await loadHuman();
  const look = tools ? tools.look : (url) => faceForBadge(human, url, job.cloud);
  const similarity = tools ? tools.similarity : (a, b) => human.match.similarity(a, b);
  const live = [];
  let fault = false;
  for (const url of (job.frameUrls || []).slice(0, 3)) {
    const a = await look(url);
    if (a.fault) fault = true;
    else if (a.faces === 1 && a.score >= THRESHOLDS.faceScore && a.eyeDist >= THRESHOLDS.minEyeDistPx && a.embedding) live.push(a);
  }
  if (!live.length) return { usable: false, matched: [], anyMatch: false, fault };
  const photos = [];
  let unsure = false;
  fault = false;
  for (const url of (job.photoUrls || []).slice(0, 8)) {
    const a = await look(url);
    if (a.fault) { fault = true; continue; }
    if (a.unsure) unsure = true;
    if (a.faces >= 1 && a.embedding) photos.push({ url, embedding: a.embedding });
    const so = matchBadgePhotos({ live, photos, similarity });
    if (so.anyMatch) return { usable: true, ...so, fault: false };
  }
  return { usable: true, matched: [], anyMatch: false, fault, ...(unsure ? { unsure: true } : {}) };
}

module.exports = { matchBadgePhotos, runBadgeCheck, photoIsGone, fetchImageBytes, MIN_TURN_SPREAD, headTurn, decideVerification, reviewMessage, allowedPhotoUrl, smallImageUrl, decodeRgb, runVerification, VERIFY_STEPS, THRESHOLDS, RULES_VERSION };
