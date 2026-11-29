'use strict';
// SSE subscriber registry, replay, heartbeat, pacing constant.
const STREAM_STEP_DELAY_MS = 700;
const subscribers = new Map(); // sessionId -> Set(res)
const running = new Map(); // sessionId -> boolean
function subscribe(sessionId, res) { if (!subscribers.has(sessionId)) subscribers.set(sessionId, new Set()); subscribers.get(sessionId).add(res); }
function unsubscribe(sessionId, res) { const s = subscribers.get(sessionId); if (s) s.delete(res); }
function broadcast(sessionId, event) {
  const set = subscribers.get(sessionId); if (!set) return;
  const payload = 'event: ' + event.type + '\ndata: ' + JSON.stringify(event) + '\n\n';
  set.forEach((res) => { try { res.write(payload); } catch (e) { /* ignore */ } });
}
function isRunning(sessionId) { return !!running.get(sessionId); }
async function ensureRun(sessionId, engine, store, opts) {
  const delay = opts && opts.delayMs != null ? opts.delayMs : STREAM_STEP_DELAY_MS;
  if (running.get(sessionId)) return;
  running.set(sessionId, true);
  (async () => {
    try {
      // Small initial pause so the connecting client receives replay first
      if (delay) await new Promise((r) => setTimeout(r, 10));
      let guard = 0;
      while (guard++ < 200) {
        const session = store.getSession(sessionId);
        if (!session || session.state === 'COMPLETED') { broadcast(sessionId, { type: 'done', sessionId, state: 'COMPLETED' }); break; }
        if (session.state === 'ABORTED') { broadcast(sessionId, { type: 'error', sessionId, state: 'ABORTED', error: { code: 'SESSION_ABORTED', message: session.error || 'Session aborted' } }); break; }
        const result = await engine.step(sessionId);
        if (result && result.type === 'verdict' && result.turn) broadcast(sessionId, { type: 'turn', sessionId, state: result.state, turn: result.turn, steelmanStatus: result.steelmanStatus });
        if (result) broadcast(sessionId, result);
        if (result && result.type === 'verdict') {
          const doneStep = await engine.step(sessionId);
          if (doneStep) broadcast(sessionId, doneStep);
          break;
        }
        if (result && result.type === 'done') break;
        if (delay) await new Promise((r) => setTimeout(r, delay));
      }
    } catch (e) {
      broadcast(sessionId, { type: 'error', sessionId, state: 'ABORTED', error: { code: e.code || 'INTERNAL', message: e.message } });
    } finally { running.set(sessionId, false); }
  })();
}
module.exports = { STREAM_STEP_DELAY_MS, subscribe, unsubscribe, broadcast, ensureRun, isRunning };
