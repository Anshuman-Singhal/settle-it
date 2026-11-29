import { getJson, postJson } from '../lib/api.js';
import { esc } from '../components/personaCard.js';
export async function mountQuestionPicker(el) {
  let config = { customQuestionsEnabled: false }; let questions = [];
  try { config = await getJson('/api/config'); const d = await getJson('/api/questions'); questions = d.questions; } catch (e) { el.innerHTML = '<p class="error-text">Could not load questions.</p>'; return () => {}; }
  const badge = 'Deterministic engine: no language model';
  const customDisabled = !config.customQuestionsEnabled;
  el.innerHTML = '<section class="picker"><h1 class="picker-title">Settle It</h1><p class="tagline">Bring a question. Watch it argued fairly.</p><p class="mode-badge">' + esc(badge) + '</p>'
    + '<div class="question-cards">' + questions.map((q) => '<article class="q-card"><div class="q-cat">' + esc(q.category.toUpperCase()) + '</div><h2>' + esc(q.title) + '</h2><p>' + esc(q.context) + '</p><div class="chips">' + q.personas.map((p) => '<span class="chip-persona">' + esc(p.roleLabel) + ': ' + esc(p.stance) + '</span>').join('') + '</div><button type="button" class="btn-primary" data-start="' + esc(q.id) + '">PUT IT TO THE ROOM</button></article>').join('') + '</div>'
    + '<section class="custom-panel"><label class="field-label" for="cq-title">THE MOTION BEFORE THE ROOM</label><input id="cq-title" class="text-input" placeholder="Put a question to the room..." ' + (customDisabled ? 'disabled' : '') + '><textarea id="cq-context" class="text-area" placeholder="Optional context" ' + (customDisabled ? 'disabled' : '') + '></textarea><button type="button" class="btn-secondary" id="cq-submit" ' + (customDisabled ? 'disabled' : '') + '>Start custom debate</button>' + (customDisabled ? '<p class="note">Custom motions are not supported. The engine debates its three curated motions, each with a complete argument bank, and no language model is involved.</p>' : '') + '</section>'
    + '<div class="chips-row"><span class="example-chip">Should voting be mandatory?</span><span class="example-chip">Is cereal a soup?</span></div>'
    + '<p class="footer-note">Verdicts reflect the judging rubric, not ground truth.</p></section>';
  el.querySelectorAll('[data-start]').forEach((btn) => {
    btn.addEventListener('click', async () => { btn.disabled = true; try { const d = await postJson('/api/debates', { questionId: btn.getAttribute('data-start') }); window.location.hash = '#/debate/' + d.session.id; } catch (e) { btn.disabled = false; } });
  });
  const submit = el.querySelector('#cq-submit');
  if (submit) submit.addEventListener('click', async () => { const title = el.querySelector('#cq-title').value.trim(); if (title.length < 10 || title.length > 200) return; const context = el.querySelector('#cq-context').value.trim(); const d = await postJson('/api/debates', { customQuestion: { title, context } }); window.location.hash = '#/debate/' + d.session.id; });
  return () => {};
}
