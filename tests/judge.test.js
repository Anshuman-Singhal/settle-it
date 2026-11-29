'use strict';
const test = require('node:test'); const assert = require('node:assert');
const judge = require('../engine/judge');
// U4 J1
test('J1 aggregation math and rounding', () => { assert.equal(judge.computeWeightedTotal({ evidenceQuality: 7, logicalCoherence: 8, responsiveness: 7, steelmanFidelity: 9, clarityPersuasiveness: 7 }), 7.65); });
// J2
test('J2 confidence table boundaries', () => {
  assert.deepEqual(judge.confidenceForMargin(0.5, 'tie'), { confidence: 0.5, confidenceLabel: 'Coin flip' });
  assert.deepEqual(judge.confidenceForMargin(0.3, 'win'), { confidence: 0.58, confidenceLabel: 'Lean' });
  assert.deepEqual(judge.confidenceForMargin(0.79, 'win'), { confidence: 0.58, confidenceLabel: 'Lean' });
  assert.deepEqual(judge.confidenceForMargin(0.8, 'win'), { confidence: 0.68, confidenceLabel: 'Lean' });
  assert.deepEqual(judge.confidenceForMargin(1.49, 'win'), { confidence: 0.68, confidenceLabel: 'Lean' });
  assert.deepEqual(judge.confidenceForMargin(1.5, 'win'), { confidence: 0.8, confidenceLabel: 'Clear' });
  assert.deepEqual(judge.confidenceForMargin(2.49, 'win'), { confidence: 0.8, confidenceLabel: 'Clear' });
  assert.deepEqual(judge.confidenceForMargin(2.5, 'win'), { confidence: 0.9, confidenceLabel: 'Strong' });
});
// J3
test('J3 tie outcome', () => {
  const session = { id: 'sess-tie', questionId: 'q', questionTitle: 'Q?', personaIds: ['a', 'b'] };
  const notes = { evidenceQuality: 'n', logicalCoherence: 'n', responsiveness: 'n', steelmanFidelity: 'n', clarityPersuasiveness: 'n' };
  const card = { id: 'score-sess-tie', sessionId: 'sess-tie', perPersona: { a: Object.assign({ evidenceQuality: 7, logicalCoherence: 7, responsiveness: 7, steelmanFidelity: 7, clarityPersuasiveness: 7, weightedTotal: 7, notes }), b: Object.assign({ evidenceQuality: 7, logicalCoherence: 7, responsiveness: 7, steelmanFidelity: 7, clarityPersuasiveness: 9, weightedTotal: 7.2, notes }) } };
  const v = judge.issueVerdict(session, card, { labelById: { a: 'A', b: 'B' } });
  assert.equal(v.outcome, 'tie'); assert.equal(v.winnerPersonaId, null); assert.equal(v.confidence, 0.5); assert.equal(v.confidenceLabel, 'Coin flip');
});
// J4 U5
test('J4 U5 scorecard validation rejects invalid cards', () => {
  const notes = { evidenceQuality: 'n', logicalCoherence: 'n', responsiveness: 'n', steelmanFidelity: 'n', clarityPersuasiveness: 'n' };
  const good = { perPersona: { a: Object.assign({ evidenceQuality: 7, logicalCoherence: 7, responsiveness: 7, steelmanFidelity: 7, clarityPersuasiveness: 7, weightedTotal: 7, notes }) } };
  assert.equal(judge.validateScorecard(JSON.parse(JSON.stringify(good))), true);
  const missing = JSON.parse(JSON.stringify(good)); delete missing.perPersona.a.evidenceQuality; assert.throws(() => judge.validateScorecard(missing));
  const nonInt = JSON.parse(JSON.stringify(good)); nonInt.perPersona.a.evidenceQuality = 7.5; assert.throws(() => judge.validateScorecard(nonInt));
  const oob = JSON.parse(JSON.stringify(good)); oob.perPersona.a.evidenceQuality = 11; assert.throws(() => judge.validateScorecard(oob));
  const noNote = JSON.parse(JSON.stringify(good)); delete noNote.perPersona.a.notes.evidenceQuality; assert.throws(() => judge.validateScorecard(noNote));
  const mismatch = JSON.parse(JSON.stringify(good)); mismatch.perPersona.a.weightedTotal = 9; assert.throws(() => judge.validateScorecard(mismatch));
});
// J5
test('J5 penalty clamp helper', () => {
  const draft = { perPersona: { a: { steelmanFidelity: 9 }, b: { steelmanFidelity: 5 } } };
  const session = { steelmanStatus: { a: { penalty: true }, b: { penalty: false } } };
  const out = judge.applySteelmanPenaltyClamp(draft, session); assert.equal(out.perPersona.a.steelmanFidelity, 3); assert.equal(out.perPersona.b.steelmanFidelity, 5);
});
