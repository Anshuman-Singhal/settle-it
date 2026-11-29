'use strict';
// All /api route handlers, error shaping, scoreHints stripping.
const { listQuestions, getFixture } = require('../data/fixtures');
const { MAX_STEELMAN_ATTEMPTS } = require('../engine/steelmanChecker');
const sse = require('./sse');
function sendJson(res, status, obj) { const body = JSON.stringify(obj); res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(body); }
function sendError(res, status, code, message) { sendJson(res, status, { error: { code, message } }); }
function stripHints(persona) { const c = Object.assign({}, persona); delete c.scoreHints; return c; }
function createRoutes(ctx) {
  const { config, engine, store } = ctx;
  async function handle(req, res, pathname, parsed) {
    if (pathname === '/api/health' && req.method === 'GET') { sendJson(res, 200, { status: 'ok', engine: 'deterministic', version: '1.0.0' }); return true; }
    if (pathname === '/api/config' && req.method === 'GET') { sendJson(res, 200, { engine: 'deterministic', customQuestionsEnabled: false, maxSteelmanAttempts: MAX_STEELMAN_ATTEMPTS }); return true; }
    if (pathname === '/api/questions' && req.method === 'GET') { sendJson(res, 200, { questions: listQuestions() }); return true; }
    const qMatch = pathname.match(/^\/api\/questions\/(.+)$/);
    if (qMatch && req.method === 'GET') { const f = getFixture(decodeURIComponent(qMatch[1])); if (!f) { sendError(res, 404, 'NOT_FOUND', 'Question not found'); return true; } sendJson(res, 200, { question: f.question, personas: f.personas.map(stripHints) }); return true; }
    if (pathname === '/api/debates' && req.method === 'POST') {
      let body = {};
      try { body = parsed || {}; } catch (e) { sendError(res, 400, 'INVALID_BODY', 'Invalid request body'); return true; }
      if (body.customQuestion) {
        sendError(res, 400, 'CUSTOM_NOT_SUPPORTED', 'Custom motions are not supported. The engine debates its curated motions, each with a complete argument bank, and involves no language model.'); return true;
      }
      if (!body.questionId) { sendError(res, 400, 'INVALID_BODY', 'questionId is required'); return true; }
      const fixture = getFixture(body.questionId);
      if (!fixture) { sendError(res, 400, 'UNKNOWN_QUESTION', 'Unknown questionId'); return true; }
      const session = engine.createSession(body.questionId);
      engine.startDebate(session.id);
      sendJson(res, 201, { session: engine.getSession(session.id), question: fixture.question });
      return true;
    }
    const stepMatch = pathname.match(/^\/api\/debates\/(.+)\/step$/);
    if (stepMatch && req.method === 'POST') {
      const id = decodeURIComponent(stepMatch[1]); const session = store.getSession(id);
      if (!session) { sendError(res, 404, 'NOT_FOUND', 'Session not found'); return true; }
      if (session.state === 'ABORTED') { sendError(res, 409, 'SESSION_ABORTED', session.error || 'Session aborted'); return true; }
      if (session.state === 'COMPLETED') { sendJson(res, 200, { type: 'done', sessionId: id, state: 'COMPLETED' }); return true; }
      try { const result = await engine.step(id); sendJson(res, 200, result); } catch (e) { if (e.code === 'SESSION_ABORTED') sendError(res, 409, 'SESSION_ABORTED', e.message); else sendError(res, 500, 'INTERNAL', e.message); }
      return true;
    }
    const streamMatch = pathname.match(/^\/api\/debates\/(.+)\/stream$/);
    if (streamMatch && req.method === 'GET') {
      const id = decodeURIComponent(streamMatch[1]); const session = store.getSession(id);
      if (!session) { sendError(res, 404, 'NOT_FOUND', 'Session not found'); return true; }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      const turns = store.getTurns(id);
      turns.forEach((t) => { res.write('event: turn\ndata: ' + JSON.stringify({ type: 'turn', sessionId: id, state: session.state, turn: t, steelmanStatus: session.steelmanStatus }) + '\n\n'); });
      res.write('event: state\ndata: ' + JSON.stringify({ type: 'state', sessionId: id, state: session.state, steelmanStatus: session.steelmanStatus }) + '\n\n');
      if (session.state === 'COMPLETED') {
        const v = store.getVerdict(id);
        if (v) res.write('event: verdict\ndata: ' + JSON.stringify({ type: 'verdict', sessionId: id, state: 'COMPLETED', verdict: v }) + '\n\n');
        res.write('event: done\ndata: ' + JSON.stringify({ type: 'done', sessionId: id, state: 'COMPLETED' }) + '\n\n');
        setTimeout(() => res.end(), 250); return true;
      }
      sse.subscribe(id, res);
      const hb = setInterval(() => { try { res.write(': heartbeat\n\n'); } catch (e) { /* ignore */ } }, 15000);
      req.on('close', () => { clearInterval(hb); sse.unsubscribe(id, res); });
      // Start run loop (owned by registry, not by this connection). Tests use delay 0 via env override.
      const delay = process.env.SETTLE_IT_STREAM_DELAY_MS != null ? parseInt(process.env.SETTLE_IT_STREAM_DELAY_MS, 10) : undefined;
      sse.ensureRun(id, engine, store, delay != null ? { delayMs: delay } : {});
      // When run finishes, sse broadcasts done; close handling: poll for completion
      const poll = setInterval(() => { const s = store.getSession(id); if (!s || s.state === 'COMPLETED' || s.state === 'ABORTED') { clearInterval(poll); clearInterval(hb); setTimeout(() => { try { res.end(); } catch (e) { /* ignore */ } }, 250); } }, 200);
      req.on('close', () => clearInterval(poll));
      return true;
    }
    const transcriptMatch = pathname.match(/^\/api\/debates\/(.+)\/transcript$/);
    if (transcriptMatch && req.method === 'GET') { const id = decodeURIComponent(transcriptMatch[1]); const session = store.getSession(id); if (!session) { sendError(res, 404, 'NOT_FOUND', 'Session not found'); return true; } sendJson(res, 200, { sessionId: id, state: session.state, turns: store.getTurns(id) }); return true; }
    const verdictMatch = pathname.match(/^\/api\/debates\/(.+)\/verdict$/);
    if (verdictMatch && req.method === 'GET') { const id = decodeURIComponent(verdictMatch[1]); const session = store.getSession(id); if (!session) { sendError(res, 404, 'NOT_FOUND', 'Session not found'); return true; } if (session.state !== 'COMPLETED') { sendError(res, 409, 'VERDICT_NOT_READY', 'Verdict is not ready'); return true; } sendJson(res, 200, { verdict: store.getVerdict(id), scorecard: store.getScorecard(id) }); return true; }
    const getMatch = pathname.match(/^\/api\/debates\/(.+)$/);
    if (getMatch && req.method === 'GET') { const id = decodeURIComponent(getMatch[1]); const session = store.getSession(id); if (!session) { sendError(res, 404, 'NOT_FOUND', 'Session not found'); return true; } const f = getFixture(session.questionId); sendJson(res, 200, { session, question: f ? f.question : null, personas: f ? f.personas.map(stripHints) : [] }); return true; }
    if (pathname.startsWith('/api')) { sendError(res, 404, 'NOT_FOUND', 'Not found'); return true; }
    return false;
  }
  return { handle, sendJson, sendError };
}
module.exports = { createRoutes };
