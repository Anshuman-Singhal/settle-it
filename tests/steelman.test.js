'use strict';
process.env.NODE_ENV = 'test';
const test = require('node:test'); const assert = require('node:assert');
const { evaluateSteelman, MAX_STEELMAN_ATTEMPTS } = require('../engine/steelmanChecker');
const fixture = require('../data/fixtures/hotDogSandwich');
function oppArgs(pid) { return fixture.arguments.filter((a) => a.personaId === pid); }
function persona(pid) { return fixture.personas.find((p) => p.id === pid); }
// U3
test('U3 coverage full, partial, boundary', () => {
  assert.equal(evaluateSteelman({ coveredClaimIdsDeclared: ['hd-n-open-1', 'hd-n-open-2'], distortionFlags: [], opponentArguments: oppArgs('hot-dog-no'), opponentPersona: persona('hot-dog-no') }).coverage, 1);
  const half = evaluateSteelman({ coveredClaimIdsDeclared: ['hd-n-open-1'], distortionFlags: [], opponentArguments: oppArgs('hot-dog-no'), opponentPersona: persona('hot-dog-no') });
  assert.equal(half.coverage, 0.5); assert.equal(half.accepted, false); assert.ok(half.reason.includes('sandwich'));
  const four = { coreClaimIds: ['a', 'b', 'c', 'd'] };
  assert.equal(evaluateSteelman({ coveredClaimIdsDeclared: ['a', 'b', 'c'], distortionFlags: [], opponentArguments: [], opponentPersona: four }).accepted, true);
  assert.equal(evaluateSteelman({ coveredClaimIdsDeclared: ['a', 'b'], distortionFlags: [], opponentArguments: [], opponentPersona: { coreClaimIds: ['a', 'b', 'c'] } }).accepted, false);
});
test('U3 each distortion flag forces rejection', () => {
  for (const flag of ['adds-claim', 'weakens-claim', 'mocks-position', 'wrong-target']) {
    const r = evaluateSteelman({ coveredClaimIdsDeclared: ['hd-n-open-1', 'hd-n-open-2'], distortionFlags: [flag], opponentArguments: oppArgs('hot-dog-no'), opponentPersona: persona('hot-dog-no') });
    assert.equal(r.accepted, false, flag);
  }
  assert.equal(MAX_STEELMAN_ATTEMPTS, 3);
});
// P7 helper is in protocol tests; P6 synthetic always-fail
test('P6 retry cap with synthetic always-fail fixture', async () => {
  const base = JSON.parse(JSON.stringify(require('../data/fixtures/remoteWorkDefault')));
  // Convert to a test fixture with distinct failing restatements for rw-pro
  base.question = Object.assign({}, base.question, { id: 'test-always-fail', title: 'Test question for the gate?' });
  base.personas.forEach((p) => { p.questionId = 'test-always-fail'; });
  base.steelmanRestatements.filter((r) => r.personaId === 'rw-pro').forEach((r, i) => { r.coveredClaimIdsDeclared = ['rw-c-open-1']; r.text = 'A deliberately incomplete restatement number ' + (i + 1) + ' that covers only mentorship.'; });
  const loader = require('../data/fixtures'); loader.registerFixtureForTest(base);
  // registerFixture replaces by question id only; need personas fixture lookup: engine uses getFixture which returns this object
  const { createStore } = require('../data/transcriptStore'); const store = createStore({ store: 'memory' });
  const { createEngine } = require('../engine/debateEngine'); const engine = createEngine({ mode: 'mock' }, store);
  const session = engine.createSession('test-always-fail', { fixture: base }); engine.startDebate(session.id);
  const fin = await engine.runToCompletion(session.id);
  assert.equal(fin.state, 'COMPLETED');
  const attempts = store.getSteelmanAttempts(session.id).filter((a) => a.debaterPersonaId === 'rw-pro');
  assert.equal(attempts.length, 3);
  assert.equal(store.getSession(session.id).steelmanStatus['rw-pro'].penalty, true);
  const turns = store.getTurns(session.id);
  const esc = turns.filter((t) => t.kind === 'narration' && t.text.includes('did not secure an accepted steelman'));
  assert.equal(esc.length, 1);
  const sc = store.getScorecard(session.id); assert.equal(sc.perPersona['rw-pro'].steelmanFidelity, 2);
});
