import { esc } from './personaCard.js';
// Official record scorecard table. Design labels mapped from rubric keys.
export const CRITERIA_ORDER = [
  ['logicalCoherence', 'Strength of Argument', 'Logic'],
  ['evidenceQuality', 'Use of Evidence', 'Evidence Quality'],
  ['steelmanFidelity', 'Fairness of Steelman', 'Steelman Fidelity'],
  ['responsiveness', 'Responsiveness', 'Responsiveness'],
  ['clarityPersuasiveness', 'Clarity', 'Clarity and Persuasiveness'],
];
export const DISPLAY_NAME = { evidenceQuality: 'Evidence Quality', logicalCoherence: 'Logic', responsiveness: 'Responsiveness', steelmanFidelity: 'Steelman Fidelity', clarityPersuasiveness: 'Clarity and Persuasiveness' };
export const WEIGHTS = { evidenceQuality: 0.25, logicalCoherence: 0.25, responsiveness: 0.2, steelmanFidelity: 0.2, clarityPersuasiveness: 0.1 };
export function scorecardTableHtml(scorecard, personas) {
  if (!scorecard) return '';
  const a = personas[0]; const b = personas[1];
  const winId = scorecard.perPersona[a.id].weightedTotal > scorecard.perPersona[b.id].weightedTotal ? a.id : scorecard.perPersona[b.id].weightedTotal > scorecard.perPersona[a.id].weightedTotal ? b.id : null;
  const rows = CRITERIA_ORDER.map(([key, label]) => '<tr><td>' + label + '</td><td class="score">' + Number(scorecard.perPersona[a.id][key]).toFixed(1) + '</td><td class="score">' + Number(scorecard.perPersona[b.id][key]).toFixed(1) + '</td><td class="note-cell">' + esc(scorecard.perPersona[a.id].notes[key]) + '</td></tr>').join('');
  const totalA = '<td class="score total ' + (winId === a.id ? 'winner-box' : '') + '">' + scorecard.perPersona[a.id].weightedTotal.toFixed(2) + '</td>';
  const totalB = '<td class="score total ' + (winId === b.id ? 'winner-box' : '') + '">' + scorecard.perPersona[b.id].weightedTotal.toFixed(2) + '</td>';
  const notes = personas.map((p) => '<h4>' + esc(p.displayName) + '</h4>' + CRITERIA_ORDER.map(([key, label]) => '<p><strong>' + label + ':</strong> ' + esc(scorecard.perPersona[p.id].notes[key]) + '</p>').join('')).join('');
  return '<section class="scorecard"><div class="scorecard-head"><div class="bench-label">FROM THE BENCH</div><div class="judge-name">The Hon. A. Whitmore, Presiding</div><div class="double-rule"><span></span><span class="brass-line"></span></div></div><table class="score-table"><thead><tr><th>CRITERION</th><th>FOR</th><th>AGAINST</th><th class="notes-col">NOTES</th></tr></thead><tbody>' + rows + '<tr class="total-row"><td>TOTAL</td>' + totalA + totalB + '<td class="notes-col"></td></tr></tbody></table><div class="notes-block">' + notes + '</div></section>';
}
export function compactScorecardHtml(scorecard, personas) {
  if (!scorecard) return '<p>Scores appear with the verdict.</p>';
  return personas.map((p) => '<p>' + esc(p.displayName) + ': ' + scorecard.perPersona[p.id].weightedTotal.toFixed(2) + '</p>').join('');
}
