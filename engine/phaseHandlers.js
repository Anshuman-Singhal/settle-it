'use strict';
// One handler per phase. Rebuttal entry is double guarded: the state machine
// transition guard plus assertGateResolved at handler start (defense in depth).
const { ProtocolError } = require('./stateMachine');
const { MAX_STEELMAN_ATTEMPTS } = require('./steelmanChecker');
const debater = require('../agents/debaterAgent');
const moderator = require('../agents/moderatorAgent');
const { buildJudgingInput } = require('../agents/judgeAgent');
const judge = require('./judge');

function assertGateResolved(session) {
  if (!session || !session.steelmanStatus) throw new ProtocolError('Steelman gate not resolved: missing steelmanStatus');
  for (const pid of session.personaIds) {
    const s = session.steelmanStatus[pid];
    if (!s || !(s.accepted === true || s.penalty === true)) throw new ProtocolError('Steelman gate not resolved for ' + pid);
  }
  return true;
}
function labelOf(fixture, pid) { const p = fixture.personas.find((x) => x.id === pid); return p.displayName + ' (' + p.roleLabel + ')'; }
function personaOf(fixture, pid) { return fixture.personas.find((x) => x.id === pid); }
function shortKey(pid) { const parts = pid.split('-'); return parts[parts.length - 1]; }
function draft(session, fields) {
  return Object.assign({ sessionId: session.id, state: session.state, speakerPersonaId: null, argumentIds: [], steelmanAttemptId: null, meta: {}, createdAt: new Date().toISOString() }, fields);
}

async function handleOpening(rt) {
  const { session, fixture } = rt;
  if (rt.sub === 0 || rt.sub === 1) {
    const persona = fixture.personas[rt.sub];
    const args = await debater.produceOpening(rt.composer, { fixture, selfPersona: persona, sessionId: session.id });
    args.forEach((a) => { rt.used.add(a.id); rt.delivered.push(a); });
    rt.sub++;
    return draft(session, { phase: 'opening', speakerType: 'debater', speakerPersonaId: persona.id, speakerLabel: labelOf(fixture, persona.id), kind: 'opening', text: debater.renderArguments(args), argumentIds: args.map((a) => a.id) });
  }
  rt.sub = 0;
  return { divider: true, nextState: 'STEELMAN_ROUND', draft: draft(session, { phase: 'steelman', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 2: Steelman Round. Each debater must restate the opposing position fairly before any rebuttal.' }) };
}

async function handleSteelman(rt) {
  const { session, fixture, store } = rt;
  if (rt.stage === 'divider') {
    rt.stage = 'attempt'; rt.personaIdx = 0; rt.attempt = 1;
    return { divider: true, nextState: 'REBUTTAL', draft: draft(session, { phase: 'rebuttal', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 3: Rebuttal.' }) };
  }
  if (rt.stage === 'escalation') {
    rt.stage = 'attempt';
    const persona = fixture.personas[rt.personaIdx];
    const text = moderator.narrationFor('steelman-escalation', { debaterLabel: labelOf(fixture, persona.id) });
    // advance to next persona after emitting escalation
    rt.personaIdx++; rt.attempt = 1;
    if (rt.personaIdx >= 2) rt.stage = 'divider';
    return draft(session, { phase: 'steelman', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'narration', text });
  }
  const persona = fixture.personas[rt.personaIdx];
  const opponent = fixture.personas[rt.personaIdx === 0 ? 1 : 0];
  if (rt.stage === 'attempt') {
    const ctx = { fixture, selfPersona: persona, opponentPersona: opponent, sessionId: session.id, attemptNumber: rt.attempt, transcript: store.getTurns(session.id) };
    const out = await debater.produceSteelman(rt.composer, ctx);
    // Assert no repeated restatement text
    rt.priorSteelmanTexts = rt.priorSteelmanTexts || {};
    const prior = rt.priorSteelmanTexts[persona.id] || [];
    if (prior.includes(out.restatementText)) throw new ProtocolError('Repeated steelman restatement for ' + persona.id);
    prior.push(out.restatementText); rt.priorSteelmanTexts[persona.id] = prior;
    const evaluation = await rt.composer.evaluateSteelman({ restatementText: out.restatementText, restatementClaimIds: out.restatementClaimIds, coveredClaimIdsDeclared: out.coveredClaimIdsDeclared || out.restatementClaimIds, distortionFlags: out.distortionFlags || [], opponentArguments: fixture.arguments.filter((a) => a.personaId === opponent.id), opponentPersona: opponent });
    const attemptId = 'steel-' + session.id + '-' + shortKey(persona.id) + '-' + rt.attempt;
    const attempt = { id: attemptId, sessionId: session.id, debaterPersonaId: persona.id, opponentPersonaId: opponent.id, attemptNumber: rt.attempt, restatementText: out.restatementText, restatementClaimIds: out.restatementClaimIds, evaluation, createdAt: new Date().toISOString() };
    store.saveSteelmanAttempt(session.id, attempt);
    session.steelmanStatus[persona.id].attempts = rt.attempt;
    if (evaluation.accepted) session.steelmanStatus[persona.id].accepted = true;
    if (!evaluation.accepted && rt.attempt >= MAX_STEELMAN_ATTEMPTS) session.steelmanStatus[persona.id].penalty = true;
    rt.pending = { attempt, evaluation, persona, opponent };
    rt.stage = 'feedback';
    return draft(session, { phase: 'steelman', speakerType: 'debater', speakerPersonaId: persona.id, speakerLabel: labelOf(fixture, persona.id), kind: 'steelman', text: out.restatementText, steelmanAttemptId: attemptId, meta: { accepted: evaluation.accepted } });
  }
  // feedback stage
  const { evaluation, persona: p2, opponent: o2, attempt } = rt.pending;
  const statusWord = evaluation.accepted ? 'restatement accepted' : 'restatement rejected';
  const text = 'On behalf of ' + labelOf(fixture, o2.id) + ': ' + statusWord + '. ' + evaluation.reason;
  rt.pending = null;
  if (evaluation.accepted) { rt.personaIdx++; rt.attempt = 1; rt.stage = rt.personaIdx >= 2 ? 'divider' : 'attempt'; }
  else if (rt.attempt >= MAX_STEELMAN_ATTEMPTS) { rt.stage = 'escalation'; }
  else { rt.attempt++; rt.stage = 'attempt'; }
  return draft(session, { phase: 'steelman', speakerType: 'checker', speakerLabel: 'Steelman Checker', kind: 'steelman-feedback', text, steelmanAttemptId: attempt.id, meta: { accepted: evaluation.accepted } });
}

async function handleRebuttal(rt) {
  assertGateResolved(rt.session); // handler assertion, second layer of the double guard
  const { session, fixture } = rt;
  if (rt.sub === 0 || rt.sub === 1) {
    const persona = fixture.personas[rt.sub];
    const opponent = fixture.personas[rt.sub === 0 ? 1 : 0];
    const oppArgs = rt.delivered.filter((a) => a.personaId === opponent.id);
    const oppTags = []; oppArgs.forEach((a) => a.tags.forEach((t) => { if (!oppTags.includes(t)) oppTags.push(t); }));
    const args = await debater.produceRebuttal(rt.composer, { fixture, selfPersona: persona, opponentPersona: opponent, sessionId: session.id, opponentDeliveredTags: oppTags, usedArgumentIds: Array.from(rt.used) });
    args.forEach((a) => { rt.used.add(a.id); rt.delivered.push(a); });
    let text = debater.renderArguments(args);
    const ack = args[0] && args[0].concedes ? args[0].concedes : null;
    if (ack) text = ack + '\n\n' + text;
    rt.sub++;
    return draft(session, { phase: 'rebuttal', speakerType: 'debater', speakerPersonaId: persona.id, speakerLabel: labelOf(fixture, persona.id), kind: 'rebuttal', text, argumentIds: args.map((a) => a.id) });
  }
  rt.sub = 0;
  return { divider: true, nextState: 'CROSS_EXAMINATION', draft: draft(session, { phase: 'cross-exam', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 3 is complete. Phase 4: Cross-Examination.' }) };
}

async function buildCrossQueue(rt) {
  const { fixture, session } = rt;
  const A = fixture.personas[0]; const B = fixture.personas[1];
  const deliveredBy = (pid) => rt.delivered.filter((a) => a.personaId === pid);
  const qB = await debater.produceCrossExamQuestions(rt.composer, { fixture, selfPersona: B, opponentPersona: A, sessionId: session.id, opponentArguments: deliveredBy(A), usedQuestionIds: [] });
  const qA = await debater.produceCrossExamQuestions(rt.composer, { fixture, selfPersona: A, opponentPersona: B, sessionId: session.id, opponentArguments: deliveredBy(B), usedQuestionIds: qB.map((q) => q.id) });
  const queue = [];
  queue.push({ type: 'question', asker: B, target: A, question: qB[0] });
  queue.push({ type: 'answer', asker: B, target: A, question: qB[0] });
  queue.push({ type: 'question', asker: B, target: A, question: qB[1] });
  queue.push({ type: 'answer', asker: B, target: A, question: qB[1] });
  queue.push({ type: 'question', asker: A, target: B, question: qA[0] });
  queue.push({ type: 'answer', asker: A, target: B, question: qA[0] });
  queue.push({ type: 'question', asker: A, target: B, question: qA[1] });
  queue.push({ type: 'answer', asker: A, target: B, question: qA[1] });
  return queue;
}
async function handleCross(rt) {
  const { session, fixture } = rt;
  if (!rt.crossQueue) rt.crossQueue = await buildCrossQueue(rt);
  if (rt.sub < 8) {
    const item = rt.crossQueue[rt.sub];
    const idxWithinAsker = rt.sub === 0 || rt.sub === 1 ? 0 : rt.sub === 2 || rt.sub === 3 ? 1 : rt.sub === 4 || rt.sub === 5 ? 0 : 1;
    rt.sub++;
    if (item.type === 'question') {
      return draft(session, { phase: 'cross-exam', speakerType: 'debater', speakerPersonaId: item.asker.id, speakerLabel: labelOf(fixture, item.asker.id), kind: 'cross-question', text: item.question.questionText, meta: { targetPersonaId: item.target.id, questionIndex: idxWithinAsker + 1 } });
    }
    const out = await debater.produceCrossExamAnswer(rt.composer, { fixture, selfPersona: item.target, sessionId: session.id }, item.question);
    return draft(session, { phase: 'cross-exam', speakerType: 'debater', speakerPersonaId: item.target.id, speakerLabel: labelOf(fixture, item.target.id), kind: 'cross-answer', text: out.answerText, argumentIds: out.citedArgumentIds });
  }
  rt.sub = 0; rt.crossQueue = null;
  return { divider: true, nextState: 'CLOSING', draft: draft(session, { phase: 'closing', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 5: Closing Statements.' }) };
}
async function handleClosing(rt) {
  const { session, fixture } = rt;
  if (rt.sub === 0 || rt.sub === 1) {
    const persona = fixture.personas[rt.sub];
    const out = await debater.produceClosing(rt.composer, { fixture, selfPersona: persona, sessionId: session.id, usedArgumentIds: Array.from(rt.used) });
    if (out.argument) rt.used.add(out.argument.id);
    rt.sub++;
    return draft(session, { phase: 'closing', speakerType: 'debater', speakerPersonaId: persona.id, speakerLabel: labelOf(fixture, persona.id), kind: 'closing', text: out.text, argumentIds: out.citedArgumentIds });
  }
  rt.sub = 0;
  return { divider: true, nextState: 'JUDGING', draft: draft(session, { phase: 'judging', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 6: Judging. The judge is scoring the full transcript.' }) };
}
async function handleJudging(rt) {
  const { session, fixture, store } = rt;
  if (rt.sub === 0) {
    rt.sub++;
    return draft(session, { phase: 'judging', speakerType: 'moderator', speakerLabel: 'Moderator', kind: 'judging-note', text: 'The judge is reviewing evidence quality, logic, responsiveness, steelman fidelity, and clarity.' });
  }
  const turns = store.getTurns(session.id);
  const attempts = store.getSteelmanAttempts ? store.getSteelmanAttempts(session.id) : [];
  const input = buildJudgingInput(session, turns, attempts, fixture);
  const scorecard = judge.scoreDebate(input);
  store.saveScorecard(session.id, scorecard);
  const labelById = {}; fixture.personas.forEach((p) => { labelById[p.id] = p.displayName + ' (' + p.roleLabel + ')'; });
  const verdict = judge.issueVerdict(session, scorecard, { verdictTemplates: fixture.verdictTemplates, labelById });
  store.saveVerdict(session.id, verdict);
  session.verdictId = verdict.id;
  rt.verdict = verdict; rt.scorecard = scorecard;
  return { verdictTurn: true, draft: draft(session, { phase: 'verdict', speakerType: 'judge', speakerLabel: 'Judge', kind: 'verdict', text: verdict.headline + ' ' + verdict.reasoning }) };
}
module.exports = { assertGateResolved, handleOpening, handleSteelman, handleRebuttal, handleCross, handleClosing, handleJudging, labelOf };
