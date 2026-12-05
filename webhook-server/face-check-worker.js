'use strict';
// Child process: runs one verification check and exits (see face-check.js).
const { runVerification } = require('./face-check');
process.on('message', async (job) => {
  try {
    const result = await runVerification(job);
    process.send({ ok: true, result }, () => process.exit(0));
  } catch (e) {
    process.send({ ok: false, error: String((e && e.message) || e) }, () => process.exit(1));
  }
});
