// Hash router for the three views, with teardown including EventSource cleanup.
import { mountQuestionPicker } from './views/questionPicker.js';
import { mountDebateRoom } from './views/debateRoom.js';
import { mountVerdictView } from './views/verdictView.js';
let teardown = null;
export async function route() {
  const app = document.getElementById('app');
  if (teardown) { try { teardown(); } catch (e) { /* ignore */ } teardown = null; }
  const hash = window.location.hash || '#/';
  const debate = hash.match(/^#\/debate\/(.+)$/);
  const verdict = hash.match(/^#\/verdict\/(.+)$/);
  if (debate) teardown = await mountDebateRoom(app, decodeURIComponent(debate[1]));
  else if (verdict) teardown = await mountVerdictView(app, decodeURIComponent(verdict[1]));
  else if (hash === '#/' || hash === '#' || hash === '') teardown = await mountQuestionPicker(app);
  else { window.location.hash = '#/'; }
  window.scrollTo(0, 0);
}
export function startRouter() { window.addEventListener('hashchange', route); route(); }
