'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { canTransition, TRANSITIONS } = require('../engine/stateMachine');
// U1 / P2
test('U1 P2 transition table accepts exactly the listed transitions', () => {
  const okSession = { steelmanStatus: { a: { accepted: true, attempts: 1, penalty: false }, b: { accepted: true, attempts: 1, penalty: false } } };
  TRANSITIONS.forEach((t) => { assert.equal(canTransition(t.from, t.to, okSession), true, t.from + ' to ' + t.to); });
  assert.equal(canTransition('OPENING', 'REBUTTAL', okSession), false);
  assert.equal(canTransition('STEELMAN_ROUND', 'CLOSING', okSession), false);
  assert.equal(canTransition('REBUTTAL', 'OPENING', okSession), false);
  assert.equal(canTransition('COMPLETED', 'OPENING', okSession), false);
  assert.equal(canTransition('OPENING', 'OPENING', okSession), false);
});
test('P2 steelman gate guard blocks rebuttal when unresolved', () => {
  const bad = { steelmanStatus: { a: { accepted: false, attempts: 1, penalty: false }, b: { accepted: true, attempts: 1, penalty: false } } };
  assert.equal(canTransition('STEELMAN_ROUND', 'REBUTTAL', bad), false);
  const pen = { steelmanStatus: { a: { accepted: false, attempts: 3, penalty: true }, b: { accepted: true, attempts: 1, penalty: false } } };
  assert.equal(canTransition('STEELMAN_ROUND', 'REBUTTAL', pen), true);
});
