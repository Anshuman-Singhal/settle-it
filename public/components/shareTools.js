// Share tools: copy link, copy summary, manual canvas PNG at 1200 by 630.
// Layout constants for the PNG (margins, font sizes, wrap by character count).
const PNG_W = 1200; const PNG_H = 630; const MARGIN = 64; const TITLE_SIZE = 44; const BODY_SIZE = 26; const SMALL_SIZE = 20; const WRAP_CHARS = 52;
function wrap(text, chars) { const words = String(text).split(' '); const lines = []; let cur = ''; words.forEach((w) => { if ((cur + ' ' + w).trim().length > chars) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }); if (cur.trim()) lines.push(cur.trim()); return lines; }
export function summaryText(verdict, scorecard, personas) {
  const totals = personas.map((p) => p.displayName + ' (' + p.roleLabel + '): ' + (scorecard ? scorecard.perPersona[p.id].weightedTotal.toFixed(2) : '')).join(', ');
  return ['Settle It verdict', 'Question: ' + verdict.questionTitle, 'Outcome: ' + (verdict.outcome === 'tie' ? 'Split decision' : verdict.winnerLabel + ' wins'), 'Scores: ' + totals, 'Headline: ' + verdict.headline, 'Reasoning: ' + verdict.reasoning].join('\n');
}
export async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true;
}
export function shareToolsHtml(sessionId) {
  return '<div class="share-tools"><button type="button" class="btn-primary" data-share="link">SHARE THE VERDICT</button><button type="button" class="btn-secondary" data-share="summary">COPY SUMMARY</button><button type="button" class="btn-secondary" data-share="png">DOWNLOAD PNG</button><p class="share-caption">Link works while this local demo server is running and the debate is in its history.</p><p class="share-status" role="status"></p></div>';
}
export function bindShareTools(root, verdict, scorecard, personas) {
  const status = root.querySelector('.share-status');
  root.querySelectorAll('[data-share]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.getAttribute('data-share');
      try {
        if (kind === 'link') { await copyText(window.location.origin + '/#/verdict/' + verdict.sessionId); if (status) status.textContent = 'Link copied.'; }
        if (kind === 'summary') { await copyText(summaryText(verdict, scorecard, personas)); if (status) status.textContent = 'Summary copied.'; }
        if (kind === 'png') { downloadPng(verdict, scorecard, personas); if (status) status.textContent = 'PNG downloaded.'; }
      } catch (e) { if (status) status.textContent = 'Copy failed in this browser.'; }
    });
  });
}
export function downloadPng(verdict, scorecard, personas) {
  const canvas = document.createElement('canvas'); canvas.width = PNG_W; canvas.height = PNG_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F8F1DE'; ctx.fillRect(0, 0, PNG_W, PNG_H);
  ctx.strokeStyle = '#A68F5A'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, PNG_W - 20, PNG_H - 20); ctx.strokeRect(22, 22, PNG_W - 44, PNG_H - 44);
  ctx.fillStyle = '#9A7B2D'; ctx.font = '600 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('THE VERDICT : SETTLE IT', PNG_W / 2, 84);
  ctx.fillStyle = '#14100B'; ctx.font = '600 ' + TITLE_SIZE + 'px Georgia, serif';
  wrap(verdict.headline, 34).slice(0, 3).forEach((line, i) => ctx.fillText(line, PNG_W / 2, 150 + i * 52));
  ctx.font = BODY_SIZE + 'px Georgia, serif'; ctx.fillStyle = '#1C150E';
  ctx.fillText(verdict.outcome === 'tie' ? 'Split decision' : verdict.winnerLabel + ' wins', PNG_W / 2, 330);
  const totals = personas.map((p) => p.roleLabel + ' ' + (scorecard ? scorecard.perPersona[p.id].weightedTotal.toFixed(2) : '')).join('  :  ');
  ctx.fillText(totals, PNG_W / 2, 380);
  ctx.fillText('Confidence ' + Math.round(verdict.confidence * 100) + '% (' + verdict.confidenceLabel + ') : margin ' + verdict.margin.toFixed(2), PNG_W / 2, 424);
  ctx.font = SMALL_SIZE + 'px Georgia, serif'; ctx.fillStyle = '#5C4F3A';
  wrap(verdict.reasoning, WRAP_CHARS).slice(0, 4).forEach((line, i) => ctx.fillText(line, PNG_W / 2, 472 + i * 28));
  ctx.fillText(verdict.sharePath, PNG_W / 2, 596);
  const a = document.createElement('a'); a.download = 'settle-it-verdict-' + verdict.sessionId + '.png'; a.href = canvas.toDataURL('image/png'); a.click();
}
