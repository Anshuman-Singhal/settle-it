'use strict';
// Steelman checker: sole acceptance authority, acting as opponent proxy.
const MAX_STEELMAN_ATTEMPTS = 3;
const DISTORTION_TEXT = {
  'adds-claim': 'adds a claim the opponent did not make',
  'weakens-claim': 'states the opposing claim more weakly than it was made',
  'mocks-position': 'uses dismissive framing',
  'wrong-target': 'restates a different position',
};
function evaluateSteelman(input) {
  // input: { restatementText, restatementClaimIds, coveredClaimIdsDeclared, distortionFlags, opponentArguments, opponentPersona }
  const core = input.opponentPersona.coreClaimIds || [];
  const declared = input.coveredClaimIdsDeclared || input.restatementClaimIds || [];
  const covered = core.filter((id) => declared.includes(id));
  const missing = core.filter((id) => !declared.includes(id));
  const flags = input.distortionFlags || [];
  const coverage = core.length ? Math.round((covered.length / core.length) * 100) / 100 : 0;
  const accepted = coverage >= 0.75 && flags.length === 0;
  let reason;
  if (accepted) {
    reason = 'Restatement covers ' + covered.length + ' of ' + core.length + ' core claims and adds no claim the opponent did not make.';
  } else {
    const parts = [];
    if (missing.length) {
      const byId = {};
      (input.opponentArguments || []).forEach((a) => { byId[a.id] = a; });
      const missingText = missing.map((id) => byId[id] ? '"' + byId[id].claim + '"' : id).join('; ');
      parts.push('Missing core claims: ' + missingText + '.');
    }
    flags.forEach((f) => parts.push('Distortion: ' + (DISTORTION_TEXT[f] || f) + '.'));
    if (!parts.length) parts.push('Coverage below the 0.75 threshold.');
    reason = parts.join(' ');
  }
  return { accepted, coverage, coveredClaimIds: covered, missingClaimIds: missing, distortionFlags: flags.slice(), reason };
}
module.exports = { MAX_STEELMAN_ATTEMPTS, evaluateSteelman, DISTORTION_TEXT };
