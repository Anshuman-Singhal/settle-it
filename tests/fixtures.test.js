'use strict';
const test = require('node:test'); const assert = require('node:assert');
const loader = require('../data/fixtures');
// U8
test('U8 shipped fixtures pass validation', () => { assert.equal(loader.validateAll(), true); });
test('U8 incomplete fixture fails with rule name', () => {
  const bad = JSON.parse(JSON.stringify(require('../data/fixtures/hotDogSandwich')));
  bad.arguments = bad.arguments.filter((a) => !(a.personaId === 'hot-dog-yes' && a.phase === 'opening')).concat(bad.arguments.filter((a) => a.personaId === 'hot-dog-yes' && a.phase === 'opening').slice(0, 2));
  assert.throws(() => loader.validateFixture(bad), /opening-count/);
});
test('U8 at least two personas fail attempt 1 and recover on attempt 2', () => {
  let failing = 0;
  for (const id of ['hot-dog-sandwich', 'sf-job-vs-nyc', 'remote-work-default']) {
    const f = loader.getFixture(id);
    for (const p of f.personas) { const opp = f.personas.find((x) => x.id !== p.id); const a1 = f.steelmanRestatements.find((r) => r.personaId === p.id && r.attemptNumber === 1); const cov = a1.coveredClaimIdsDeclared.filter((c) => opp.coreClaimIds.includes(c)).length / opp.coreClaimIds.length; if (cov < 0.75) failing++; }
  }
  assert.ok(failing >= 2, 'failing personas: ' + failing);
});
