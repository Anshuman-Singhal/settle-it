'use strict';
const test = require('node:test'); const assert = require('node:assert');
const v = require('../compose/validate');
// U6
test('U6 validators accept good and reject malformed output', () => {
  assert.equal(v.validateArguments([{ id: 'a', claim: 'c', evidence: 'e' }]), true); assert.throws(() => v.validateArguments([{ id: 'a' }]));
  assert.equal(v.validateSteelman({ restatementText: 'x', restatementClaimIds: [] }), true); assert.throws(() => v.validateSteelman({}));
  assert.equal(v.validateQuestions([{ questionText: 'Why?' }]), true); assert.throws(() => v.validateQuestions([{}]));
  assert.equal(v.validateAnswer({ answerText: 'x', citedArgumentIds: [] }), true); assert.throws(() => v.validateAnswer({ answerText: 1 }));
  assert.equal(v.validateClosing({ text: 'x', citedArgumentIds: [] }), true); assert.throws(() => v.validateClosing({}));
  assert.equal(v.validateEvaluationInputs({ coverage: 0.5, distortionFlags: [] }), true); assert.throws(() => v.validateEvaluationInputs({}));
});
