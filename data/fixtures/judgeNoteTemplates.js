'use strict';
// Per criterion note templates by score band.
const NOTES = {
  evidenceQuality: { high: 'Concrete examples and clear definitions supported the claims.', mid: 'Evidence was relevant, with some claims resting on assertion.', low: 'Evidence was thin or largely asserted without support.' },
  logicalCoherence: { high: 'Premises were applied consistently from opening to closing.', mid: 'The line of reasoning held together with minor drift.', low: 'The reasoning shifted premises across phases.' },
  responsiveness: { high: 'Answered the opposing arguments and questions directly.', mid: 'Answered most opposing points, with some repetition of the opening.', low: 'Repeated the opening more than answering the opposition.' },
  steelmanFidelity: { high: 'Steelman accepted promptly with full coverage.', mid: 'Steelman was accepted and covered the core claims.', low: 'Steelman coverage was limited.' },
  clarityPersuasiveness: { high: 'Plain, well ordered, and convincing to a neutral reader.', mid: 'Clear overall, with passages that needed tightening.', low: 'Hard to follow in places, which weakened the case.' },
};
function bandFor(score) { return score >= 8 ? 'high' : score >= 5 ? 'mid' : 'low'; }
function noteFor(criterion, score, opts) {
  const o = opts || {};
  if (criterion === 'steelmanFidelity') {
    if (o.penalty) return 'Steelman was never accepted, so fidelity is scored at the penalty level.';
    if (o.attempts && o.attempts > 1) return 'Steelman accepted on attempt ' + o.attempts + ', after a rejected first restatement.';
    if (o.attempts === 1) return 'Steelman accepted on the first attempt with full coverage.';
  }
  return NOTES[criterion][bandFor(score)];
}
module.exports = { NOTES, bandFor, noteFor };
