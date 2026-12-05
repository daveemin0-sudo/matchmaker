'use strict';
// Child process: runs one check (face verification or photo nudity check) and exits.
process.on('message', async (job) => {
  try {
    const result = job && job.kind === 'photos'
      ? await require('./photo-check').runPhotoCheck(job)
      : await require('./face-check').runVerification(job);
    process.send({ ok: true, result }, () => process.exit(0));
  } catch (e) {
    process.send({ ok: false, error: String((e && e.message) || e) }, () => process.exit(1));
  }
});
