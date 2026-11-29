import { getJson } from '../lib/api.js';
import { esc } from '../components/personaCard.js';
import { verdictCardHtml } from '../components/verdictCard.js';
import { scorecardTableHtml } from '../components/scorecardTable.js';
import { shareToolsHtml, bindShareTools } from '../components/shareTools.js';
import { TranscriptFeed } from '../components/transcriptFeed.js';
export async function mountVerdictView(el, sessionId) {
  let data;
  try { data = await getJson('/api/debates/' + sessionId); } catch (e) { el.innerHTML = '<p class="error-text">Debate not found.</p>'; return () => {}; }
  const { personas, question } = data;
  let verdictData = null;
  try { verdictData = await getJson('/api/debates/' + sessionId + '/verdict'); } catch (e) {
    if (e.status === 409) { el.innerHTML = '<section class="verdict-page"><p>This debate has not finished yet.</p><p><a class="btn-primary btn-link" href="#/debate/' + sessionId + '">Back to debate room</a></p><button type="button" class="btn-secondary" id="retry">Retry</button></section>'; el.querySelector('#retry').addEventListener('click', () => window.location.reload()); return () => {}; }
    throw e;
  }
  const { verdict, scorecard } = verdictData;
  const transcriptData = await getJson('/api/debates/' + sessionId + '/transcript');
  el.innerHTML = '<section class="verdict-page">' + verdictCardHtml(verdict, scorecard, personas, question)
    + '<p class="reasoning-bench"><span class="bench-label">REASONING</span></p><p class="judge-reasoning">' + esc(verdict.reasoning) + '</p>'
    + scorecardTableHtml(scorecard, personas)
    + '<h3>Decisive moments</h3><ul class="moments">' + verdict.decisiveMoments.map((m) => '<li><span class="column-mark">|</span> ' + esc(m) + '</li>').join('') + '</ul>'
    + shareToolsHtml(sessionId)
    + '<p class="verdict-actions"><a href="#/debate/' + sessionId + '">Back to debate</a> &middot; <a href="#/">New debate</a> &middot; <a href="#/">HEAR THE NEXT CASE</a></p>'
    + '<details><summary>Full transcript</summary><div class="transcript-feed" id="v-feed" aria-live="polite"></div></details></section>';
  bindShareTools(el, verdict, scorecard, personas);
  const feed = new TranscriptFeed(el.querySelector('#v-feed'), personas);
  feed.renderAll(transcriptData.turns);
  // Verdict reveal: count up is handled by CSS class; figure already rendered.
  return () => {};
}
