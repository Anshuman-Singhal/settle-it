'use strict';
const test = require('node:test'); const assert = require('node:assert');
const sel = require('../engine/argumentSelector');
const fixture = require('../data/fixtures/hotDogSandwich');
// U2
test('U2 opening top 2 by strength', () => { const r = sel.selectOpeningArguments(fixture.arguments, 'hot-dog-yes', 11); assert.deepEqual(r.map((a) => a.id), ['hd-y-open-1', 'hd-y-open-2']); });
test('U2 rebuttal tag intersection ranking', () => { const r = sel.selectRebuttalArguments(fixture.arguments, 'hot-dog-yes', ['definition', 'structure', 'usage', 'language'], []); assert.equal(r.length, 2); assert.ok(r[0].respondsToTags.length); });
test('U2 fallback fill on synthetic bank', () => {
  const bank = [{ id: 'x1', personaId: 'p', phase: 'rebuttal', claim: 'c', evidence: 'e', tags: ['z'], strength: 5, respondsToTags: ['nope'] }, { id: 'x2', personaId: 'p', phase: 'rebuttal', claim: 'c', evidence: 'e', tags: ['z'], strength: 9, respondsToTags: ['nope'] }];
  const r = sel.selectRebuttalArguments(bank, 'p', ['other'], []); assert.equal(r.length, 2); assert.equal(r[0].id, 'x2');
});
test('U2 closing selection and no-repeat', () => { const c = sel.selectClosingArgument(fixture.arguments, 'hot-dog-yes', []); assert.equal(c.id, 'hd-y-cls-1'); const used = sel.selectOpeningArguments(fixture.arguments, 'hot-dog-yes', 11); const r = sel.selectRebuttalArguments(fixture.arguments, 'hot-dog-yes', ['definition'], used.map((a) => a.id)); assert.ok(!r.some((a) => used.some((u) => u.id === a.id))); });
test('U2 shipped fixtures do not exercise rebuttal fallback', () => {
  for (const f of [fixture, require('../data/fixtures/sfVsNycJob'), require('../data/fixtures/remoteWorkDefault')]) {
    for (const p of f.personas) { const opp = f.personas.find((x) => x.id !== p.id); const tags = []; f.arguments.filter((a) => a.personaId === opp.id && a.phase === 'opening').slice(0, 2).forEach((a) => a.tags.forEach((t) => tags.push(t))); assert.equal(sel.rebuttalFallbackExercised(f.arguments, p.id, tags, []), false, p.id); }
  }
});
// U9
test('U9 hashOrder determinism', () => { assert.equal(sel.hashOrder('abc', 11), sel.hashOrder('abc', 11)); assert.notEqual(sel.hashOrder('abc', 11), sel.hashOrder('abd', 11)); });
