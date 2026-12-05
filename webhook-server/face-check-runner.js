'use strict';
// Runs a verification check in a child process, one at a time, with a time limit.
// One at a time keeps memory low on a small server; the child exits after each check.
const { fork } = require('node:child_process');
const path = require('node:path');

const TIME_LIMIT_MS = 150 * 1000;
let queue = Promise.resolve();

function runOnce(job) {
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, 'face-check-worker.js'), [], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], execArgv: ['--max-old-space-size=320'] });
    let done = false;
    const finish = (fn, value) => { if (done) return; done = true; clearTimeout(timer); try { child.kill(); } catch (_) {} fn(value); };
    const timer = setTimeout(() => finish(reject, new Error('face check timed out')), TIME_LIMIT_MS);
    child.on('message', (m) => (m && m.ok ? finish(resolve, m.result) : finish(reject, new Error((m && m.error) || 'face check failed'))));
    child.on('error', (e) => finish(reject, e));
    child.on('exit', (code) => finish(reject, new Error('face check stopped (' + code + ')')));
    child.send(job);
  });
}

function runFaceCheck(job) {
  const next = queue.then(() => runOnce(job));
  queue = next.catch(() => {});
  return next;
}

// Same worker and queue for the photo nudity check.
function runPhotoCheck(job) { return runFaceCheck({ ...job, kind: 'photos' }); }

module.exports = { runFaceCheck, runPhotoCheck };
