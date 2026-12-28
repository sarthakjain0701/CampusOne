// Keep new routine runs separate from retained historical evidence.
const run = process.env.CAMPUS_RUN
if (run && !/^[a-zA-Z0-9_-]+$/.test(run)) throw Error('Invalid run name')
module.exports = run ? '/local-' + run : process.env.CAMPUS_PHASE5B ? '/phase5b'
  : process.env.CAMPUS_PHASE4 ? '/phase4' : '/local'
