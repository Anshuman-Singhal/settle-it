'use strict';
// Debate engine: owns one session lifecycle, drives the loop one turn at a time.
const crypto = require('crypto');
const { assertTransition, ProtocolError } = require('./stateMachine');
const handlers = require('./phaseHandlers');
const moderator = require('../agents/moderatorAgent');
const { getFixture } = require('../data/fixtures');
const { createComposer } = require('../compose/composer');

function createEngine(config, store) {
  const composer = createComposer();
  const runtimes = new Map();
  function newSession(questionId, options) {
    const o = options || {};
    const fixture = o.fixture || getFixture(questionId);
    if (!fixture) { const e = new Error('Unknown question: ' + questionId); e.code = 'UNKNOWN_QUESTION'; throw e; }
    const id = o.sessionId || ('sess-' + crypto.randomUUID().slice(0, 8));
    const steelmanStatus = {};
    fixture.personas.forEach((p) => { steelmanStatus[p.id] = { accepted: false, attempts: 0, penalty: false }; });
    const session = { id, questionId: fixture.question.id, questionTitle: fixture.question.title, mode: 'deterministic', state: 'IDLE', personaIds: fixture.personas.map((p) => p.id), seed: fixture.question.fixtureSeed, turnCount: 0, steelmanStatus, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), verdictId: null, error: null };
    store.saveSession(session);
    runtimes.set(id, { session, fixture, store, composer, used: new Set(), delivered: [], sub: 0, stage: 'attempt', personaIdx: 0, attempt: 1, pending: null, crossQueue: null, verdict: null, scorecard: null });
    return session;
  }
  function emit(rt, draftObj) {
    const d = draftObj.draft || draftObj;
    // For divider drafts, state on the turn should reflect the state during emission (current state before transition)
    const stored = store.appendTurn(rt.session.id, d);
    rt.session.turnCount = stored.seq;
    rt.session.updatedAt = new Date().toISOString();
    store.saveSession(rt.session);
    return stored;
  }
  function transition(rt, to) { assertTransition(rt.session.state, to, rt.session); rt.session.state = to; store.saveSession(rt.session); }
  function startDebate(sessionId) {
    const rt = runtimes.get(sessionId); if (!rt) throw new Error('Unknown session ' + sessionId);
    const s = rt.session;
    if (s.state !== 'IDLE') return s;
    const A = rt.fixture.personas[0]; const B = rt.fixture.personas[1];
    const label = (p) => p.displayName + ' (' + p.roleLabel + ')';
    const t1 = { sessionId: s.id, phase: 'setup', state: s.state, speakerType: 'moderator', speakerPersonaId: null, speakerLabel: 'Moderator', kind: 'narration', text: moderator.narrationFor('debate-start', { questionTitle: s.questionTitle, personaALabel: label(A), personaBLabel: label(B) }), argumentIds: [], steelmanAttemptId: null, meta: {}, createdAt: new Date().toISOString() };
    emit(rt, t1);
    transition(rt, 'OPENING');
    const t2 = { sessionId: s.id, phase: 'opening', state: s.state, speakerType: 'moderator', speakerPersonaId: null, speakerLabel: 'Moderator', kind: 'phase-divider', text: 'Phase 1: Opening Statements', argumentIds: [], steelmanAttemptId: null, meta: {}, createdAt: new Date().toISOString() };
    emit(rt, t2);
    return rt.session;
  }
  async function step(sessionId) {
    const rt = runtimes.get(sessionId);
    if (!rt) { // try to reload from store (file store across restarts is limited; runtimes are in-process)
      const s = store.getSession(sessionId); if (!s) return null; throw new Error('Session runtime not found for ' + sessionId);
    }
    const s = rt.session;
    // Always read fresh session state from store copy? rt.session is authoritative in-process.
    if (s.state === 'COMPLETED') return { type: 'done', sessionId, state: 'COMPLETED', steelmanStatus: s.steelmanStatus };
    if (s.state === 'ABORTED') { const e = new Error(s.error || 'Session aborted'); e.code = 'SESSION_ABORTED'; throw e; }
    if (s.state === 'IDLE') startDebate(sessionId);
    try {
      let result;
      if (s.state === 'OPENING') result = await handlers.handleOpening(rt);
      else if (s.state === 'STEELMAN_ROUND') result = await handlers.handleSteelman(rt);
      else if (s.state === 'REBUTTAL') result = await handlers.handleRebuttal(rt);
      else if (s.state === 'CROSS_EXAMINATION') result = await handlers.handleCross(rt);
      else if (s.state === 'CLOSING') result = await handlers.handleClosing(rt);
      else if (s.state === 'JUDGING') result = await handlers.handleJudging(rt);
      else if (s.state === 'VERDICT_ISSUED') { transition(rt, 'COMPLETED'); return { type: 'done', sessionId, state: 'COMPLETED', steelmanStatus: s.steelmanStatus }; }
      else throw new ProtocolError('No handler for state ' + s.state);
      const isWrapper = !!(result && (result.divider || result.verdictTurn));
      const d = result.draft || result;
      d.state = s.state;
      const stored = emit(rt, d);
      if (result && result.divider && result.nextState) {
        // Fix stored turn state: divider belongs to the phase it introduces; keep as emitted.
        transition(rt, result.nextState);
        return { type: 'turn', sessionId, state: s.state, turn: stored, steelmanStatus: JSON.parse(JSON.stringify(s.steelmanStatus)) };
      }
      if (result && result.verdictTurn) {
        transition(rt, 'VERDICT_ISSUED');
        const verdict = store.getVerdict(sessionId);
        // Emit verdict event semantics: this step returns the verdict turn; next step returns verdict/done handling.
        // To satisfy API contract, return verdict type now and mark a flag so next step completes.
        rt.pendingVerdictEvent = verdict;
        return { type: 'verdict', sessionId, state: s.state, turn: stored, verdict, steelmanStatus: JSON.parse(JSON.stringify(s.steelmanStatus)) };
      }
      // Auto transitions after phase content turns
      if (s.state === 'OPENING') { /* divider handles transition */ }
      return { type: 'turn', sessionId, state: s.state, turn: stored, steelmanStatus: JSON.parse(JSON.stringify(s.steelmanStatus)) };
    } catch (err) {
      if (s.state === 'VERDICT_ISSUED') throw err;
      s.state = 'ABORTED'; s.error = err.message; store.saveSession(s);
      const wrapped = new Error(err.message); wrapped.code = 'SESSION_ABORTED'; wrapped.cause = err; throw wrapped;
    }
  }
  // step wrapper to handle VERDICT_ISSUED -> COMPLETED with a verdict-then-done sequence:
  // The SSE layer sends verdict then done by calling step until done; our step above returns verdict on the judging verdict turn,
  // and the following call hits VERDICT_ISSUED branch and returns done.
  async function runToCompletion(sessionId, onTurn) {
    if (runtimes.get(sessionId) && runtimes.get(sessionId).session.state === 'IDLE') startDebate(sessionId);
    let guard = 0;
    while (guard++ < 200) {
      const r = await step(sessionId);
      if (onTurn && r && r.turn) onTurn(r);
      if (r && r.type === 'verdict' && onTurn) onTurn(r);
      if (r && r.type === 'done') break;
      // After verdict event, one more step completes
      if (r && r.type === 'verdict') { const d = await step(sessionId); if (onTurn && d) onTurn(d); break; }
    }
    return store.getSession(sessionId);
  }
  function getSession(sessionId) {
    const rt = runtimes.get(sessionId);
    if (rt) return rt.session;
    return store.getSession(sessionId);
  }
  function registerRuntimeForExisting(session, fixture) { if (!runtimes.has(session.id)) runtimes.set(session.id, { session, fixture, store, composer, used: new Set(), delivered: [], sub: 0, stage: 'attempt', personaIdx: 0, attempt: 1, pending: null, crossQueue: null }); }
  return { createSession: newSession, startDebate, step, runToCompletion, getSession, runtimes, composer, store };
}
module.exports = { createEngine };
