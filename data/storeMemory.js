'use strict';
// In-memory store. Data is lost on server restart.
class MemoryStore {
  constructor() { this.sessions = new Map(); this.turns = new Map(); this.attempts = new Map(); this.scorecards = new Map(); this.verdicts = new Map(); }
  saveSession(s) { this.sessions.set(s.id, JSON.parse(JSON.stringify(s))); }
  getSession(id) { const s = this.sessions.get(id); return s ? JSON.parse(JSON.stringify(s)) : null; }
  appendTurn(sessionId, turn) {
    if (!this.turns.has(sessionId)) this.turns.set(sessionId, []);
    const arr = this.turns.get(sessionId);
    const seq = arr.length + 1;
    const stored = Object.assign({}, turn, { seq, id: 'turn-' + sessionId + '-' + String(seq).padStart(3, '0') });
    arr.push(stored);
    return JSON.parse(JSON.stringify(stored));
  }
  getTurns(sessionId) { return JSON.parse(JSON.stringify(this.turns.get(sessionId) || [])); }
  saveSteelmanAttempt(sessionId, attempt) { if (!this.attempts.has(sessionId)) this.attempts.set(sessionId, []); this.attempts.get(sessionId).push(JSON.parse(JSON.stringify(attempt))); }
  getSteelmanAttempts(sessionId) { return JSON.parse(JSON.stringify(this.attempts.get(sessionId) || [])); }
  saveScorecard(sessionId, card) { this.scorecards.set(sessionId, JSON.parse(JSON.stringify(card))); }
  getScorecard(sessionId) { const c = this.scorecards.get(sessionId); return c ? JSON.parse(JSON.stringify(c)) : null; }
  saveVerdict(sessionId, v) { this.verdicts.set(sessionId, JSON.parse(JSON.stringify(v))); }
  getVerdict(sessionId) { const v = this.verdicts.get(sessionId); return v ? JSON.parse(JSON.stringify(v)) : null; }
  listSessions() { return Array.from(this.sessions.values()); }
}
module.exports = { MemoryStore };
