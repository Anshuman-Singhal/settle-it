'use strict';
// State machine: exact transition table from PLAN Section 4.2.
class ProtocolError extends Error {
  constructor(message) { super(message); this.name = 'ProtocolError'; }
}
const STATES = ['IDLE','OPENING','STEELMAN_ROUND','REBUTTAL','CROSS_EXAMINATION','CLOSING','JUDGING','VERDICT_ISSUED','COMPLETED','ABORTED'];
const TRANSITIONS = [
  { from: 'IDLE', to: 'OPENING' },
  { from: 'OPENING', to: 'STEELMAN_ROUND' },
  { from: 'STEELMAN_ROUND', to: 'REBUTTAL' },
  { from: 'REBUTTAL', to: 'CROSS_EXAMINATION' },
  { from: 'CROSS_EXAMINATION', to: 'CLOSING' },
  { from: 'CLOSING', to: 'JUDGING' },
  { from: 'JUDGING', to: 'VERDICT_ISSUED' },
  { from: 'VERDICT_ISSUED', to: 'COMPLETED' },
];
const TERMINAL = ['COMPLETED', 'ABORTED'];
function canTransition(from, to, session) {
  if (to === 'ABORTED') return !TERMINAL.includes(from);
  const found = TRANSITIONS.some((t) => t.from === from && t.to === to);
  if (!found) return false;
  if (from === 'STEELMAN_ROUND' && to === 'REBUTTAL') {
    if (!session || !session.steelmanStatus) return false;
    const entries = Object.values(session.steelmanStatus);
    if (entries.length < 2) return false;
    return entries.every((s) => (s.accepted === true || s.penalty === true) && s.attempts >= 1 && s.attempts <= 3);
  }
  if (from === 'OPENING' && to === 'STEELMAN_ROUND') return true;
  return true;
}
function assertTransition(from, to, session) {
  if (!canTransition(from, to, session)) throw new ProtocolError('Illegal transition: ' + from + ' to ' + to);
}
module.exports = { ProtocolError, STATES, TRANSITIONS, canTransition, assertTransition };
