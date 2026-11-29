'use strict';
// Judge scoring: aggregation and confidence are always local code.
const { noteFor } = require('../data/fixtures/judgeNoteTemplates');
const RUBRIC_WEIGHTS = { evidenceQuality: 0.25, logicalCoherence: 0.25, responsiveness: 0.2, steelmanFidelity: 0.2, clarityPersuasiveness: 0.1 };
const CRITERIA = ['evidenceQuality', 'logicalCoherence', 'responsiveness', 'steelmanFidelity', 'clarityPersuasiveness'];
const DISPLAY = { evidenceQuality: 'Evidence Quality', logicalCoherence: 'Logic', responsiveness: 'Responsiveness', steelmanFidelity: 'Steelman Fidelity', clarityPersuasiveness: 'Clarity and Persuasiveness' };
function round2(n) { return Math.round(n * 100) / 100; }
function computeWeightedTotal(scores) {
  let total = 0;
  CRITERIA.forEach((c) => { total += scores[c] * RUBRIC_WEIGHTS[c]; });
  return round2(total);
}
function validateScorecard(card) {
  if (!card || !card.perPersona) throw new Error('Invalid scorecard: missing perPersona');
  for (const pid of Object.keys(card.perPersona)) {
    const p = card.perPersona[pid];
    for (const c of CRITERIA) {
      if (!(c in p)) throw new Error('Invalid scorecard: missing criterion ' + c);
      if (!Number.isInteger(p[c]) || p[c] < 0 || p[c] > 10) throw new Error('Invalid scorecard: bad score for ' + c);
      if (!p.notes || !p.notes[c]) throw new Error('Invalid scorecard: missing note for ' + c);
    }
    if (p.weightedTotal != null && Math.abs(p.weightedTotal - computeWeightedTotal(p)) > 0.01) throw new Error('Invalid scorecard: weightedTotal mismatch');
  }
  return true;
}
function confidenceForMargin(margin, outcome) {
  if (outcome === 'tie') return { confidence: 0.5, confidenceLabel: 'Coin flip' };
  if (margin < 0.8) return { confidence: 0.58, confidenceLabel: 'Lean' };
  if (margin < 1.5) return { confidence: 0.68, confidenceLabel: 'Lean' };
  if (margin < 2.5) return { confidence: 0.8, confidenceLabel: 'Clear' };
  return { confidence: 0.9, confidenceLabel: 'Strong' };
}
function applySteelmanPenaltyClamp(scorecardDraft, session) {
  // Clamp helper: when penalty is true, steelmanFidelity must be 3 or lower in a draft.
  const out = JSON.parse(JSON.stringify(scorecardDraft));
  if (session && session.steelmanStatus) {
    for (const pid of Object.keys(out.perPersona || {})) {
      const st = session.steelmanStatus[pid];
      if (st && st.penalty && out.perPersona[pid].steelmanFidelity > 3) out.perPersona[pid].steelmanFidelity = 3;
    }
  }
  return out;
}
// judgingInput: { session, transcript, personas, acceptedSteelman, steelmanStatus, fixtures? , verdictTemplates, crossAnswerTurns }
function scoreDebate(judgingInput) {
  const session = judgingInput.session;
  const perPersona = {};
  for (const persona of judgingInput.personas) {
    const hints = persona.scoreHints;
    if (!hints) throw new Error('Missing scoreHints for ' + persona.id);
    const scores = {};
    CRITERIA.forEach((c) => { scores[c] = hints[c]; });
    const st = (judgingInput.steelmanStatus || session.steelmanStatus || {})[persona.id] || { accepted: false, attempts: 0, penalty: false };
    // Step 2: steelman adjustment
    if (st.penalty) scores.steelmanFidelity = 2;
    else if (st.accepted && st.attempts === 1) scores.steelmanFidelity = Math.min(10, scores.steelmanFidelity + 1);
    else if (st.accepted && st.attempts === 2) scores.steelmanFidelity = scores.steelmanFidelity + 0;
    else if (st.accepted && st.attempts === 3) scores.steelmanFidelity = Math.max(0, scores.steelmanFidelity - 1);
    // Step 3: responsiveness adjustment
    const answers = (judgingInput.crossAnswerTurns || []).filter((t) => t.speakerPersonaId === persona.id);
    if (answers.length === 2 && answers.every((t) => (t.argumentIds || []).length > 0)) scores.responsiveness = Math.min(10, scores.responsiveness + 1);
    const notes = {};
    CRITERIA.forEach((c) => { notes[c] = noteFor(c, scores[c], { penalty: st.penalty, attempts: st.attempts }); });
    perPersona[persona.id] = Object.assign({}, scores, { weightedTotal: computeWeightedTotal(scores), notes });
  }
  const card = { id: 'score-' + session.id, sessionId: session.id, criteria: CRITERIA.slice(), perPersona, weights: Object.assign({}, RUBRIC_WEIGHTS), createdAt: new Date().toISOString() };
  validateScorecard(card);
  return card;
}
function topGapCriteria(scorecard, ids) {
  const gaps = CRITERIA.map((c) => ({ c, gap: Math.abs(scorecard.perPersona[ids[0]][c] - scorecard.perPersona[ids[1]][c]) }));
  gaps.sort((a, b) => b.gap - a.gap);
  return gaps.slice(0, 2).map((g) => g.c);
}
function issueVerdict(session, scorecard, opts) {
  const o = opts || {};
  const ids = session.personaIds;
  const t0 = scorecard.perPersona[ids[0]].weightedTotal;
  const t1 = scorecard.perPersona[ids[1]].weightedTotal;
  const margin = round2(Math.abs(t0 - t1));
  let outcome, winnerPersonaId, loserPersonaId, winnerLabel;
  const labelById = o.labelById || {};
  if (margin < 0.3) { outcome = 'tie'; winnerPersonaId = null; loserPersonaId = null; winnerLabel = 'Split decision'; }
  else {
    outcome = 'win';
    winnerPersonaId = t0 > t1 ? ids[0] : ids[1];
    loserPersonaId = winnerPersonaId === ids[0] ? ids[1] : ids[0];
    winnerLabel = labelById[winnerPersonaId] || winnerPersonaId;
  }
  const conf = confidenceForMargin(margin, outcome);
  const gaps = topGapCriteria(scorecard, ids);
  const c1 = DISPLAY[gaps[0]]; const c2 = DISPLAY[gaps[1]];
  let headline, reasoning, decisiveMoments;
  const templates = o.verdictTemplates;
  if (templates) {
    const key = outcome === 'tie' ? 'tie' : (winnerPersonaId === ids[0] ? 'winA' : 'winB');
    const tpl = templates[key];
    const loserLabel = loserPersonaId ? (labelById[loserPersonaId] || loserPersonaId) : 'Neither side';
    const fillFn = (s) => s.split('{criterion1}').join(c1).split('{criterion2}').join(c2).split('{winnerLabel}').join(winnerLabel).split('{loserLabel}').join(loserLabel);
    headline = fillFn(tpl.headline);
    reasoning = fillFn(tpl.reasoning);
    decisiveMoments = tpl.decisiveMoments.map(fillFn);
  } else if (outcome === 'tie') {
    headline = 'Split decision: neither side separated on the rubric.';
    reasoning = 'Neither side scored higher on ' + c1 + ' and ' + c2 + ' by enough to separate. The steelman round and cross-examination are reflected in the per-criterion scores.';
    decisiveMoments = ['Steelman round: both sides were held to the same gate.', 'Cross-examination: answers were closely matched.'];
  } else {
    headline = winnerLabel + ' wins on ' + c1.toLowerCase() + ' and ' + c2.toLowerCase() + '.';
    if (headline.length > 120) headline = headline.slice(0, 117) + '...';
    // Fallback format specified in PLAN Section 5.3
    reasoning = winnerLabel + ' scored higher on ' + c1 + ' and ' + c2 + '. The steelman round and cross-examination are reflected in the per-criterion scores.';
    decisiveMoments = ['Steelman round: the gate record favored ' + winnerLabel + '.', 'Cross-examination: responsiveness separated the sides on ' + c1 + '.'];
  }
  if (headline.length > 120) headline = headline.slice(0, 120);
  return { id: 'verdict-' + session.id, sessionId: session.id, questionId: session.questionId, questionTitle: session.questionTitle, outcome, winnerPersonaId, winnerLabel, loserPersonaId, margin, confidence: conf.confidence, confidenceLabel: conf.confidenceLabel, headline, reasoning, decisiveMoments, scorecardId: scorecard.id, sharePath: '/#/verdict/' + session.id, createdAt: new Date().toISOString() };
}
module.exports = { RUBRIC_WEIGHTS, CRITERIA, DISPLAY, computeWeightedTotal, validateScorecard, confidenceForMargin, applySteelmanPenaltyClamp, scoreDebate, issueVerdict, topGapCriteria };
