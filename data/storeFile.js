'use strict';
// JSON file per session store under data/sessions/ (or SETTLE_IT_SESSIONS_DIR).
const fs = require('fs');
const path = require('path');
class FileStore {
  constructor(dir) { this.dir = dir || process.env.SETTLE_IT_SESSIONS_DIR || path.join(__dirname, 'sessions'); fs.mkdirSync(this.dir, { recursive: true }); this.cache = new Map(); }
  _file(id) { return path.join(this.dir, id + '.json'); }
  _load(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    try { const data = JSON.parse(fs.readFileSync(this._file(id), 'utf8')); this.cache.set(id, data); return data; } catch (e) { return null; }
  }
  _persist(id) { const d = this.cache.get(id); if (d) fs.writeFileSync(this._file(id), JSON.stringify(d, null, 2)); }
  _ensure(id) { let d = this._load(id); if (!d) { d = { session: null, turns: [], attempts: [], scorecard: null, verdict: null }; this.cache.set(id, d); } return d; }
  saveSession(s) { const d = this._ensure(s.id); d.session = JSON.parse(JSON.stringify(s)); this._persist(s.id); }
  getSession(id) { const d = this._load(id); return d && d.session ? JSON.parse(JSON.stringify(d.session)) : null; }
  appendTurn(sessionId, turn) { const d = this._ensure(sessionId); const seq = d.turns.length + 1; const stored = Object.assign({}, turn, { seq, id: 'turn-' + sessionId + '-' + String(seq).padStart(3, '0') }); d.turns.push(stored); this._persist(sessionId); return JSON.parse(JSON.stringify(stored)); }
  getTurns(sessionId) { const d = this._load(sessionId); return d ? JSON.parse(JSON.stringify(d.turns)) : []; }
  saveSteelmanAttempt(sessionId, a) { const d = this._ensure(sessionId); d.attempts.push(JSON.parse(JSON.stringify(a))); this._persist(sessionId); }
  getSteelmanAttempts(sessionId) { const d = this._load(sessionId); return d ? JSON.parse(JSON.stringify(d.attempts)) : []; }
  saveScorecard(sessionId, c) { const d = this._ensure(sessionId); d.scorecard = JSON.parse(JSON.stringify(c)); this._persist(sessionId); }
  getScorecard(sessionId) { const d = this._load(sessionId); return d && d.scorecard ? JSON.parse(JSON.stringify(d.scorecard)) : null; }
  saveVerdict(sessionId, v) { const d = this._ensure(sessionId); d.verdict = JSON.parse(JSON.stringify(v)); this._persist(sessionId); }
  getVerdict(sessionId) { const d = this._load(sessionId); return d && d.verdict ? JSON.parse(JSON.stringify(d.verdict)) : null; }
  listSessions() { try { return fs.readdirSync(this.dir).filter((f) => f.endsWith('.json')).map((f) => this.getSession(f.replace('.json', ''))).filter(Boolean); } catch (e) { return []; } }
}
module.exports = { FileStore };
