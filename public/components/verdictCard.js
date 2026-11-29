import { esc } from './personaCard.js';
import { DISPLAY_NAME } from './scorecardTable.js';
// Shareable verdict card DOM with id verdict-card, per PLAN Section 8.6.
export function captionFor(title) {
  const clean = String(title || '').replace(/\?$/, '');
  const titled = clean.replace(/\b\w/g, (ch) => ch.toUpperCase());
  return 'In re: ' + titled + (titled.toLowerCase().startsWith('the ') || titled.toLowerCase().includes('hot dog') ? '' : '');
}
export function caseCaption(title) {
  // Restate the question as a titled matter, for example In re: The Hot Dog Question.
  const t = String(title || '').toLowerCase();
  if (t.includes('hot dog')) return 'In re: The Hot Dog Question';
  if (t.includes('sf job') || t.includes('san francisco') || t.includes('nyc')) return 'In re: The Two Offers Question';
  if (t.includes('remote')) return 'In re: The Remote Work Question';
  const words = String(title || '').replace(/[?]/g, '').split(' ').filter(Boolean).slice(0, 4).join(' ');
  return 'In re: The ' + words.replace(/\b\w/g, (c) => c.toUpperCase()) + ' Question';
}
export function topGaps(scorecard, personas) {
  const keys = Object.keys(DISPLAY_NAME);
  const gaps = keys.map((k) => ({ k, gap: Math.abs(scorecard.perPersona[personas[0].id][k] - scorecard.perPersona[personas[1].id][k]) }));
  gaps.sort((x, y) => y.gap - x.gap);
  return gaps.slice(0, 2);
}
export function verdictCardHtml(verdict, scorecard, personas, question) {
  const winner = personas.find((p) => p.id === verdict.winnerPersonaId);
  const outcomeLine = verdict.outcome === 'tie' ? 'Split decision' : verdict.winnerLabel + ' wins';
  const pct = Math.round(verdict.confidence * 100);
  const gaps = scorecard ? topGaps(scorecard, personas) : [];
  const gapLines = gaps.map((g) => {
    const w = verdict.winnerPersonaId || personas[0].id; const l = personas.find((p) => p.id !== w).id;
    return '<div>' + DISPLAY_NAME[g.k] + ': ' + scorecard.perPersona[w][g.k] + ' to ' + scorecard.perPersona[l][g.k] + '</div>';
  }).join('');
  const totals = personas.map((p) => esc(p.roleLabel) + ' ' + (scorecard ? scorecard.perPersona[p.id].weightedTotal.toFixed(2) : '')).join(' : ');
  const carried = verdict.outcome === 'tie' ? 'SPLIT DECISION OF THE BENCH' : 'CARRIED BY THE SIDE ' + (winner && personas[0].id === winner.id ? 'FOR THE MOTION' : 'AGAINST THE MOTION');
  return '<div id="verdict-card" class="verdict-card"><div class="verdict-inner">'
    + '<div class="seal seal-lg">S</div><div class="verdict-kicker">THE VERDICT</div>'
    + '<div class="verdict-caption">' + esc(caseCaption(question ? question.title : verdict.questionTitle)) + '</div>'
    + '<div class="verdict-rule"></div>'
    + '<div class="ruling-line">' + esc(verdict.headline) + '</div>'
    + '<div class="winner-line">' + esc(carried) + '</div>'
    + '<div class="outcome-line">Settle It : ' + esc(outcomeLine) + '</div>'
    + '<div class="confidence-block"><div class="conf-label">CONFIDENCE OF THE BENCH</div><div class="conf-figure">' + pct + '%</div><div class="conf-track"><span style="width:' + pct + '%"></span></div><div class="conf-sub">Confidence ' + pct + '% (' + esc(verdict.confidenceLabel) + ') : margin ' + verdict.margin.toFixed(2) + '</div></div>'
    + '<p class="verdict-reasoning">' + esc(verdict.reasoning) + '</p>'
    + '<div class="gap-lines">' + gapLines + '</div>'
    + '<div class="score-strip">' + esc(totals) + '</div>'
    + '<div class="card-footer"><span>SETTLE IT</span><span>S</span><span>CASE NO. 0147</span></div>'
    + '<div class="share-path">' + esc(verdict.sharePath) + '</div>'
    + '</div></div>';
}
