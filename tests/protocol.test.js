'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { createStore } = require('../data/transcriptStore');
const { createEngine } = require('../engine/debateEngine');
const expected = require('../data/fixtures/expectedOutcomes');
const { assertGateResolved } = require('../engine/phaseHandlers');
const { ProtocolError } = require('../engine/stateMachine');
const ORDER = ['setup', 'opening', 'steelman', 'rebuttal', 'cross-exam', 'closing', 'judging', 'verdict'];
async function runFixture(id) { const store = createStore({ store: 'memory' }); const engine = createEngine({ mode: 'mock' }, store); const s = engine.createSession(id); engine.startDebate(s.id); await engine.runToCompletion(s.id); return { store, engine, id: s.id }; }
// P1 P3 P5 P8 P9 P10 J6 J7 J8 plus P4 P7
test('P4 handler gate assertion throws ProtocolError', () => { assert.throws(() => assertGateResolved({ personaIds: ['a', 'b'], steelmanStatus: { a: { accepted: false, penalty: false }, b: { accepted: true, penalty: false } } }), ProtocolError); });
for (const qid of Object.keys(expected)) {
  test('protocol invariants for ' + qid, async () => {
    const { store, id } = await runFixture(qid);
    const turns = store.getTurns(id); const exp = expected[qid];
    // P8 turn count
    assert.equal(turns.length, exp.turnCount, 'turn count');
    // P1 phase order non-decreasing and all phases present
    let last = -1; const seen = new Set();
    for (const t of turns) { const idx = ORDER.indexOf(t.phase); assert.ok(idx >= last, 'phase order at seq ' + t.seq); last = idx; seen.add(t.phase); }
    ORDER.forEach((p) => assert.ok(seen.has(p), 'missing phase ' + p));
    // P3 gate enforcement
    const firstReb = turns.find((t) => t.kind === 'rebuttal'); assert.ok(firstReb);
    const session = store.getSession(id);
    for (const pid of session.personaIds) {
      const st = session.steelmanStatus[pid];
      if (st.accepted) { const fb = turns.filter((t) => t.kind === 'steelman-feedback' && t.meta.accepted); assert.ok(fb.length >= 1); }
    }
    const acceptedFbs = turns.filter((t) => t.kind === 'steelman-feedback' && t.meta.accepted);
    // Both personas accepted in shipped fixtures, so first rebuttal is after accepted feedback turns
    assert.ok(firstReb.seq > acceptedFbs[acceptedFbs.length - 1].seq);
    // P5 no rebuttal before any steelman of each persona
    for (const pid of session.personaIds) { const firstSteel = turns.find((t) => t.kind === 'steelman' && t.speakerPersonaId === pid); assert.ok(firstSteel && firstReb.seq > firstSteel.seq); }
    // P9 delivery uniqueness
    const delivered = []; turns.forEach((t) => { if (['opening', 'rebuttal'].includes(t.kind)) delivered.push(...t.argumentIds); if (t.kind === 'closing') delivered.push(...t.argumentIds); });
    assert.equal(new Set(delivered).size, delivered.length, 'duplicate delivery');
    // P10 cross shape
    const cross = turns.filter((t) => t.phase === 'cross-exam' && (t.kind === 'cross-question' || t.kind === 'cross-answer'));
    assert.equal(cross.filter((t) => t.kind === 'cross-question').length, 4); assert.equal(cross.filter((t) => t.kind === 'cross-answer').length, 4);
    for (let i = 0; i < cross.length; i += 2) { assert.equal(cross[i].kind, 'cross-question'); assert.equal(cross[i + 1].kind, 'cross-answer'); assert.equal(cross[i + 1].seq, cross[i].seq + 1); }
    // First cross asker is Debater B
    assert.equal(cross[0].speakerPersonaId, session.personaIds[1]);
    // J7 expected outcomes
    const v = store.getVerdict(id); const sc = store.getScorecard(id);
    assert.equal(v.outcome, exp.outcome); assert.equal(v.winnerPersonaId, exp.winnerPersonaId);
    for (const pid of Object.keys(exp.weightedTotals)) assert.equal(sc.perPersona[pid].weightedTotal, exp.weightedTotals[pid]);
    assert.equal(v.confidence, exp.confidence); assert.equal(v.confidenceLabel, exp.confidenceLabel);
    // J8 reasoning validity
    const names = ['Evidence Quality', 'Logic', 'Responsiveness', 'Steelman Fidelity', 'Clarity and Persuasiveness'];
    assert.ok(names.filter((n) => v.reasoning.includes(n)).length >= 2, v.reasoning);
    assert.ok(v.headline.length <= 120); assert.ok(v.decisiveMoments.length >= 2 && v.decisiveMoments.length <= 3);
  });
}
test('P7 retry success path for designed failing personas', async () => {
  for (const qid of ['hot-dog-sandwich', 'sf-job-vs-nyc']) {
    const { store, id } = await runFixture(qid);
    const attempts = store.getSteelmanAttempts(id);
    const byPersona = {}; attempts.forEach((a) => { byPersona[a.debaterPersonaId] = (byPersona[a.debaterPersonaId] || 0) + 1; });
    const counts = Object.values(byPersona); assert.ok(counts.includes(2), qid + ' should have a 2-attempt persona, got ' + JSON.stringify(byPersona));
    assert.equal(store.getTurns(id).filter((t) => t.text && t.text.includes('did not secure an accepted steelman')).length, 0);
  }
});
test('J6 determinism across two runs in same process', async () => {
  const a = await runFixture('hot-dog-sandwich'); const b = await runFixture('hot-dog-sandwich');
  const strip = (turns) => turns.map((t) => t.text);
  assert.deepEqual(strip(a.store.getTurns(a.id)), strip(b.store.getTurns(b.id)));
  const va = a.store.getVerdict(a.id); const vb = b.store.getVerdict(b.id);
  assert.equal(va.headline, vb.headline); assert.equal(va.margin, vb.margin);
  const sa = a.store.getScorecard(a.id); const sb = b.store.getScorecard(b.id);
  assert.deepEqual(sa.perPersona, sb.perPersona);
});
