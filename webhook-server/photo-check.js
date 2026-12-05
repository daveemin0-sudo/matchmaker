'use strict';
/*
 * Nudity check for photos (NSFWJS MobileNetV2 by Infinite Red, MIT; model files in
 * models/nsfw). Each photo gets five scores that add up to 1: Drawing, Hentai, Neutral,
 * Porn, Sexy. "Explicit" means Porn + Hentai is high. Swimwear and similar ("Sexy") is
 * allowed on profiles, as on other dating apps.
 * Runs in the same short-lived worker process as the face check (see face-check-worker.js).
 */
const path = require('node:path');
const fs = require('node:fs');
const { decodeRgb, fetchImageBytes, allowedPhotoUrl } = require('./face-check');

const CLASSES = ['drawing', 'hentai', 'neutral', 'porn', 'sexy'];
// Profile photos: block at 0.7 (a wrong block is annoying, so be fairly sure). Chats only
// blur, so the app uses a lower bar there.
const EXPLICIT_THRESHOLD = 0.7;
function isExplicit(scores) { return (Number(scores.porn) || 0) + (Number(scores.hentai) || 0) >= EXPLICIT_THRESHOLD; }

let _model = null, _tf = null;
async function loadModel() {
  if (_model) return { model: _model, tf: _tf };
  const tf = require('@tensorflow/tfjs-core');
  const wasm = require('@tensorflow/tfjs-backend-wasm');
  const tfl = require('@tensorflow/tfjs-layers');
  if (tf.getBackend() !== 'wasm') {
    wasm.setWasmPaths(path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm')) + '/');
    await tf.setBackend('wasm');
    await tf.ready();
  }
  const dir = path.join(__dirname, 'models', 'nsfw');
  const json = JSON.parse(fs.readFileSync(path.join(dir, 'model.json'), 'utf8'));
  const bin = fs.readFileSync(path.join(dir, 'group1-shard1of1.bin'));
  _model = await tfl.loadLayersModel({ load: async () => ({ modelTopology: json.modelTopology, weightSpecs: json.weightsManifest[0].weights, weightData: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) }) });
  _tf = tf;
  return { model: _model, tf };
}

async function classifyBuffer(buf) {
  const { model, tf } = await loadModel();
  const img = decodeRgb(buf);
  const out = tf.tidy(() => {
    const t = tf.div(tf.cast(tf.tensor3d(img.data, [img.height, img.width, 3], 'int32'), 'float32'), 255);
    return model.predict(tf.expandDims(tf.image.resizeBilinear(t, [224, 224], true), 0));
  });
  const p = await out.data();
  out.dispose();
  const scores = {};
  CLASSES.forEach((c, i) => { scores[c] = Math.round(p[i] * 1000) / 1000; });
  return scores;
}

// job: { urls, cloud } -> [{ url, scores, explicit, error? }]
async function runPhotoCheck(job) {
  const results = [];
  for (const url of (job.urls || []).slice(0, 12)) {
    if (!allowedPhotoUrl(url, job.cloud)) { results.push({ url, error: 'not allowed' }); continue; }
    try {
      const scores = await classifyBuffer(await fetchImageBytes(url, job.cloud));
      results.push({ url, scores, explicit: isExplicit(scores) });
    } catch (e) {
      results.push({ url, error: String((e && e.message) || e).slice(0, 120) });
    }
  }
  return results;
}

module.exports = { runPhotoCheck, isExplicit, EXPLICIT_THRESHOLD, CLASSES };
