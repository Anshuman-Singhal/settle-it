import { turnHtml } from './turnBubble.js';
// Ordered feed with deduplication by turn id and seq insertion, plus auto-scroll rule.
export class TranscriptFeed {
  constructor(el, personas) { this.el = el; this.personas = personas; this.turns = []; this.seen = new Set(); }
  setPersonas(p) { this.personas = p; }
  renderAll(turns) { this.turns = []; this.seen = new Set(); (turns || []).forEach((t) => this._insert(t, false)); this._render(); }
  appendTurn(turn) { if (!turn || this.seen.has(turn.id)) return false; const nearBottom = (this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight) < 120 || !this.el.scrollHeight; this._insert(turn, true); this._render(); if (nearBottom) this.el.scrollTop = this.el.scrollHeight; else this._showPill(); return true; }
  _insert(turn) { this.seen.add(turn.id); this.turns.push(turn); this.turns.sort((a, b) => a.seq - b.seq); }
  _ctxFor(turn) {
    const ctx = {};
    if (turn.kind === 'steelman') { const prior = this.turns.filter((t) => t.kind === 'steelman' && t.speakerPersonaId === turn.speakerPersonaId && t.seq <= turn.seq); ctx.attemptNumber = prior.length; }
    if (turn.kind === 'rebuttal') { const fb = this.turns.filter((t) => t.kind === 'steelman-feedback' && t.meta && t.meta.accepted); if (fb.length) ctx.steelmanTurnSeq = fb[fb.length - 1].seq; }
    return ctx;
  }
  _render() { this.el.innerHTML = '<div class="record-line"></div>' + this.turns.map((t) => turnHtml(t, this.personas, this._ctxFor(t))).join('') + '<button type="button" class="new-pill" hidden>New turns below</button>'; const pill = this.el.querySelector('.new-pill'); if (pill) pill.addEventListener('click', () => { this.el.scrollTop = this.el.scrollHeight; pill.hidden = true; }); }
  _showPill() { const pill = this.el.querySelector('.new-pill'); if (pill) pill.hidden = false; }
}
export function feedHtml() { return '<div class="transcript-feed" aria-live="polite"></div>'; }
