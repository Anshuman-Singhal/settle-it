// Six step phase indicator plus sticky Act ribbon data.
export const ACTS = [
  { key: 'OPENING', roman: 'I', label: 'OPENING', title: 'Opening Statements', subtitle: 'The motion is put, and each side is heard in full.' },
  { key: 'STEELMAN_ROUND', roman: 'II', label: 'STEELMAN', title: 'The Steelman', subtitle: 'Each side shall state the other side fairly, or not at all.' },
  { key: 'REBUTTAL', roman: 'III', label: 'REBUTTAL', title: 'Rebuttal', subtitle: 'Answer what was actually said. Nothing else is on the record.' },
  { key: 'CROSS_EXAMINATION', roman: 'IV', label: 'CROSS-EXAMINATION', title: 'Cross-Examination', subtitle: 'Short questions. Shorter answers.' },
  { key: 'CLOSING', roman: 'V', label: 'CLOSING', title: 'Closing Statements', subtitle: 'The last word belongs to each side in turn.' },
  { key: 'JUDGING', roman: '', label: 'JUDGING', title: 'The Verdict', subtitle: 'The room will now be decided.' },
];
export function stepIndexForState(state) {
  const map = { IDLE: 0, OPENING: 0, STEELMAN_ROUND: 1, REBUTTAL: 2, CROSS_EXAMINATION: 3, CLOSING: 4, JUDGING: 5, VERDICT_ISSUED: 5, COMPLETED: 5 };
  return map[state] != null ? map[state] : 0;
}
export function phaseIndicatorHtml(state, turnCount) {
  const idx = stepIndexForState(state);
  const act = ACTS[idx];
  const segs = ACTS.slice(0, 5).map((a, i) => '<span class="seg ' + (i < idx ? 'seg-done' : i === idx ? 'seg-current' : '') + '"></span>').join('');
  const doneLabel = state === 'COMPLETED' ? ' <span class="verdict-chip">Verdict</span>' : '';
  return '<div class="phase-ribbon"><span class="ribbon-act">ACT ' + (act.roman || 'BENCH') + ' : ' + act.label + '</span><span class="ribbon-segs">' + segs + '</span><span class="ribbon-turn">TURN ' + String(turnCount || 0).padStart(2, '0') + doneLabel + '</span></div>'
    + '<ol class="phase-steps">' + ACTS.map((a, i) => '<li class="' + (i < idx ? 'done' : i === idx ? 'current' : '') + '">' + (i < idx ? '&#10003; ' : '') + a.title + '</li>').join('') + '</ol>';
}
export function actForPhase(phase) {
  const map = { opening: 0, steelman: 1, rebuttal: 2, 'cross-exam': 3, closing: 4, judging: 5, verdict: 5 };
  return ACTS[map[phase] != null ? map[phase] : 0];
}
