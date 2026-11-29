'use strict';
// Fixture loader with full Section 9.4 validation at startup in mock mode.
const hotDog = require('./hotDogSandwich');
const sf = require('./sfVsNycJob');
const rw = require('./remoteWorkDefault');
const fixtures = new Map();
[hotDog, sf, rw].forEach((f) => fixtures.set(f.question.id, f));
function fail(rule, msg) { const e = new Error('Fixture validation failed [' + rule + ']: ' + msg); e.rule = rule; throw e; }
function validateFixture(f) {
  if (!f.question || !f.personas || f.personas.length !== 2) fail('shape', 'need question and 2 personas');
  const args = f.arguments || [];
  for (const p of f.personas) {
    const openings = args.filter((a) => a.personaId === p.id && a.phase === 'opening');
    if (openings.length !== 3) fail('opening-count', p.id + ' needs exactly 3 opening arguments');
    const tags = new Set(); openings.forEach((a) => a.tags.forEach((t) => tags.add(t)));
    if (tags.size < 2) fail('opening-tags', p.id + ' needs at least 2 distinct opening tags');
    if (!p.coreClaimIds || p.coreClaimIds.length !== 2) fail('core-claims', p.id + ' needs exactly 2 core claims');
    p.coreClaimIds.forEach((id) => { const a = args.find((x) => x.id === id); if (!a || a.personaId !== p.id || a.phase !== 'opening') fail('core-claims', 'core claim ' + id + ' must be an opening argument of ' + p.id); });
    const rebs = args.filter((a) => a.personaId === p.id && a.phase === 'rebuttal');
    if (rebs.length !== 3) fail('rebuttal-count', p.id + ' needs exactly 3 rebuttal arguments');
    const opp = f.personas.find((x) => x.id !== p.id);
    const oppTags = new Set(); args.filter((a) => a.personaId === opp.id && a.phase === 'opening').forEach((a) => a.tags.forEach((t) => oppTags.add(t)));
    const inter = rebs.filter((a) => (a.respondsToTags || []).some((t) => oppTags.has(t)));
    if (inter.length < 2) fail('rebuttal-intersection', p.id + ' needs at least 2 rebuttals intersecting opponent opening tags');
    if (!rebs.some((a) => a.concedes)) fail('rebuttal-acknowledgement', p.id + ' needs at least 1 rebuttal with a non-null concedes acknowledgement');
    const closings = (f.closings || []).filter((c) => c.personaId === p.id);
    if (closings.length !== 1) fail('closing-count', p.id + ' needs exactly 1 closing entry');
    const carg = args.find((x) => x.id === closings[0].argumentId);
    if (!carg || carg.phase !== 'closing-seed' || carg.personaId !== p.id) fail('closing-ref', 'closing argument ref invalid for ' + p.id);
    const rest = (f.steelmanRestatements || []).filter((r) => r.personaId === p.id);
    if (rest.length !== 3) fail('steelman-count', p.id + ' needs exactly 3 restatements');
    [1, 2, 3].forEach((n) => { if (!rest.some((r) => r.attemptNumber === n)) fail('steelman-attempts', p.id + ' missing attempt ' + n); });
    const a2 = rest.find((r) => r.attemptNumber === 2);
    if (!a2 || a2.coveredClaimIdsDeclared.length < opp.coreClaimIds.length || (a2.distortionFlags || []).length) fail('steelman-attempt2', p.id + ' attempt 2 must have full coverage and no distortion flags');
    const qs = (f.crossExamQuestions || []).filter((q) => q.askerPersonaId === p.id);
    if (qs.length !== 4) fail('cross-questions', p.id + ' needs exactly 4 cross-exam questions');
    qs.forEach((q) => { const ans = (f.crossExamAnswers || []).filter((a) => a.questionId === q.id); if (ans.length !== 1) fail('cross-answers', 'question ' + q.id + ' needs exactly 1 answer'); const sents = ans[0].text.split('.').filter((s) => s.trim().length > 0); if (sents.length < 2 || sents.length > 4) fail('cross-answer-length', 'answer for ' + q.id + ' must be 2 to 4 sentences'); });
    const hints = p.scoreHints || {};
    ['evidenceQuality', 'logicalCoherence', 'responsiveness', 'steelmanFidelity', 'clarityPersuasiveness'].forEach((k) => { if (!Number.isInteger(hints[k]) || hints[k] < 0 || hints[k] > 10) fail('score-hints', p.id + ' bad hint ' + k); });
  }
  return true;
}
function validateAll() { fixtures.forEach((f) => validateFixture(f)); return true; }
function listQuestions() {
  return Array.from(fixtures.values()).map((f) => ({ id: f.question.id, title: f.question.title, category: f.question.category, context: f.question.context, personas: f.personas.map((p) => ({ displayName: p.displayName, roleLabel: p.roleLabel, stance: p.stance })) }));
}
function getQuestion(questionId) { return fixtures.get(questionId) || null; }
function getFixture(questionId) { return fixtures.get(questionId) || null; }
function registerFixtureForTest(fixture) {
  if (process.env.NODE_ENV !== 'test') throw new Error('registerFixtureForTest is test only');
  fixtures.set(fixture.question.id, fixture);
}
function getModeratorTemplates() { return require('./moderatorTemplates'); }
module.exports = { listQuestions, getQuestion, getFixture, validateFixture, validateAll, registerFixtureForTest, getModeratorTemplates };
