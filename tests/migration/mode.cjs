// Direct Node invocations and the emulator runner share the same default.
// Only an explicit reference request may select the pinned application.
const {CAMPUS_REFERENCE, CAMPUS_VITE} = process.env
if (CAMPUS_REFERENCE === '1' && CAMPUS_VITE) throw Error('Conflicting application modes')
if (CAMPUS_VITE && !['dev','preview'].includes(CAMPUS_VITE)) throw Error('Unknown Vite mode')
module.exports = CAMPUS_REFERENCE === '1' ? null : CAMPUS_VITE || 'preview'
