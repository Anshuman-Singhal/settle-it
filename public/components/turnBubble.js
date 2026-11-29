import { esc } from './personaCard.js';
import { ACTS } from './phaseIndicator.js';
// Renders one Turn. Single column record, never chat alternation.
const DIVIDER_ACT = { opening: 0, steelman: 1, rebuttal: 2, 'cross-exam': 3, closing: 4, judging: 5 };
export function sideClassFor(personaId, personas) { if (!personas || !personaId) return ''; return personas[0] && personas[0].id === personaId ? 'side-a' : 'side-b'; }
export function stanceLabel(persona) { if (!persona) return ''; const r = (persona.roleLabel || '').toLowerCase(); if (r.includes('affirmative') || r.includes('option a') || r.includes('pro')) return 'FOR THE MOTION'; return 'AGAINST THE MOTION'; }
function words(text) { return String(text || '').trim().split(/\s+/).filter(Boolean).length; }
export function turnHtml(turn, personas, ctx) {
  const c = ctx || {};
  if (turn.kind === 'phase-divider') {
    const act = ACTS[DIVIDER_ACT[turn.phase] != null ? DIVIDER_ACT[turn.phase] : 0];
    const marker = turn.phase === 'judging' ? 'THE BENCH' : 'ACT ' + act.roman;
    return '<div class="act-divider"><div class="divider-rule"><span class="diamond"></span></div><div class="act-marker">' + marker + '</div><div class="act-title">' + esc(act.title) + '</div><div class="act-subtitle">' + esc(act.subtitle) + '</div><div class="divider-text">' + esc(turn.text) + '</div></div>';
  }
  if (turn.kind === 'narration' || turn.kind === 'judging-note') return '<div class="narration"><p>' + esc(turn.text) + '</p></div>';
  if (turn.kind === 'verdict') return '<div class="narration verdict-note"><p>' + esc(turn.text) + '</p><p><a class="btn-secondary btn-link" href="#/verdict/' + esc(turn.sessionId) + '">View verdict</a></p></div>';
  if (turn.kind === 'cross-question' || turn.kind === 'cross-answer') {
    const persona = (personas || []).find((p) => p.id === turn.speakerPersonaId);
    const last = persona ? persona.displayName.split(' ').slice(-1)[0].toUpperCase() : 'COUNSEL';
    const tag = turn.kind === 'cross-question' ? 'Q.' : 'A.';
    const target = turn.kind === 'cross-question' && turn.meta && turn.meta.targetPersonaId ? ' <span class="cross-target">Question for ' + esc(((personas || []).find((p) => p.id === turn.meta.targetPersonaId) || {}).displayName || '') + '</span>' : '';
    return '<div class="cross-row ' + sideClassFor(turn.speakerPersonaId, personas) + '"><span class="cross-label">' + esc(last) + ', ' + tag + '</span><span class="cross-text">' + esc(turn.text) + target + '</span></div>';
  }
  const persona = (personas || []).find((p) => p.id === turn.speakerPersonaId);
  const side = sideClassFor(turn.speakerPersonaId, personas);
  const actLabel = { opening: 'ACT I, OPENING', steelman: 'ACT II, STEELMAN', rebuttal: 'ACT III, REBUTTAL', closing: 'ACT V, CLOSING' }[turn.phase] || turn.phase.toUpperCase();
  let body = '';
  if (turn.kind === 'steelman') {
    const accepted = turn.meta && turn.meta.accepted;
    const pill = c.nextIsFeedback ? '' : '';
    const gate = accepted ? '<span class="gate-pill gate-ok">STEELMAN ACCEPTED : THE FLOOR IS YOURS</span>' : '<span class="gate-pill gate-bad">STEELMAN REJECTED : RESTATE AND TRY AGAIN</span>';
    body = '<div class="steelman-block"><div class="steelman-label">RESTATED, AS REQUIRED BY THE STEELMAN RULE</div><p class="steelman-text">' + esc(turn.text) + '</p><div>' + gate + '</div></div>';
    if (c.attemptNumber && c.attemptNumber > 1) body = '<div class="attempt-label">SECOND ATTEMPT</div>' + body;
  } else if (turn.kind === 'steelman-feedback') {
    const accepted = turn.meta && turn.meta.accepted;
    return '<div class="speaker-block checker-block"><div class="checker-label">Steelman Checker <span class="chip ' + (accepted ? 'chip-ok' : 'chip-bad') + '">' + (accepted ? 'Accepted' : 'Rejected') + '</span></div><p class="body-text">' + esc(turn.text) + '</p></div>';
  } else {
    const paras = String(turn.text || '').split('\n\n');
    body = paras.map((p, i) => {
      if (turn.kind === 'opening' && i === 0) { const w = p.split(' '); const head = w.slice(0, 3).join(' ').toUpperCase(); const rest = w.slice(3).join(' '); return '<p class="body-text"><span class="first-words">' + esc(head) + '</span> ' + esc(rest) + '</p>'; }
      return '<p class="body-text">' + esc(p) + '</p>';
    }).join('');
    if (turn.kind === 'rebuttal' && c.steelmanTurnSeq) body = '<div class="rebuttal-note">REBUTTAL UNLOCKED BY ACCEPTED STEELMAN, TURN ' + String(c.steelmanTurnSeq).padStart(2, '0') + '</div>' + body;
  }
  return '<article class="speaker-block ' + side + '"><span class="turn-marker"></span><div class="nameplate-rule"></div><div class="nameplate-line"><span class="speaker-name">' + esc(turn.speakerLabel) + '</span><span class="stance-lozenge">' + esc(stanceLabel(persona)) + '</span></div><div class="meta-row">TURN ' + String(turn.seq).padStart(2, '0') + ' : ' + actLabel + ' : ' + words(turn.text) + ' WORDS</div>' + body + '<div class="block-footer-rule"></div></article>';
}
