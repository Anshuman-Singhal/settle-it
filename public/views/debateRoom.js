import { getJson, openStream } from '../lib/api.js';
import { esc, personaCardHtml } from '../components/personaCard.js';
import { phaseIndicatorHtml } from '../components/phaseIndicator.js';
import { caseCaption } from '../components/verdictCard.js';
import { TranscriptFeed } from '../components/transcriptFeed.js';
import { compactScorecardHtml, DISPLAY_NAME } from '../components/scorecardTable.js';
export async function mountDebateRoom(el, sessionId) {
  let stream = null; let pollTimer = null; let destroyed = false;
  let data;
  try { data = await getJson('/api/debates/' + sessionId); } catch (e) { el.innerHTML = '<p class="error-text">Debate not found.</p>'; return () => {}; }
  const transcriptData = await getJson('/api/debates/' + sessionId + '/transcript');
  const { session, question, personas } = data;
  el.innerHTML = '<section class="room"><div class="case-caption"><div class="caption-kicker">IN THE DELIBERATION ROOM</div><div class="double-rule center"><span></span><span class="brass-line"></span></div><div class="caption-inre">' + esc(caseCaption(question.title)) + '</div><h1 class="question-title">' + esc(question.title) + '</h1><p class="case-meta">CASE NO. 0147 &middot; TWO COUNSEL &middot; ONE BENCH &middot; STEELMAN RULE IN FORCE</p>'
    + '<div class="sides-row">' + personas.map((p, i) => '<div class="side-cell ' + (i === 0 ? 'side-a' : 'side-b') + '"><div class="side-name">' + esc(p.displayName) + '</div><div class="side-stance">' + (i === 0 ? 'FOR THE MOTION' : 'AGAINST THE MOTION') + '</div></div>').join('<div class="vs">v.</div>') + '</div>'
    + '<p class="room-context">' + esc(question.context) + '</p><p><a href="#/">Back to questions</a></p></div>'
    + '<div id="phase-slot"></div><details class="how-note"><summary>How the steelman rule works</summary><p>No debater may rebut until the Steelman Checker accepts that debater restatement of the opposing position. Rejection, feedback, and retry appear in the record.</p></details>'
    + '<div class="persona-row" id="persona-row"></div>'
    + '<div class="room-grid"><div class="transcript-feed" id="feed" aria-live="polite"></div><aside class="sidebar"><h3>THE BENCH</h3><div id="side-score">' + Object.keys(DISPLAY_NAME).map((k) => '<p><strong>' + DISPLAY_NAME[k] + '</strong></p>').join('') + '<p>Scores appear with the verdict.</p></div><div id="side-verdict"></div></aside></div>'
    + '<div id="room-banner" class="banner" hidden>Live connection interrupted. Reconnecting from the transcript.</div><div id="end-slot"></div></section>';
  const feedEl = el.querySelector('#feed');
  const feed = new TranscriptFeed(feedEl, personas);
  feed.renderAll(transcriptData.turns);
  let currentState = session.state; let turnCount = transcriptData.turns.length;
  function refreshChrome(state, steelmanStatus) {
    currentState = state || currentState;
    el.querySelector('#phase-slot').innerHTML = phaseIndicatorHtml(currentState, turnCount);
    const st = steelmanStatus || session.steelmanStatus;
    el.querySelector('#persona-row').innerHTML = personas.map((p, i) => personaCardHtml(p, st[p.id], i === 0 ? 'side-a' : 'side-b')).join('');
    if (currentState === 'JUDGING') el.querySelector('#side-score').innerHTML = '<p>Judging in progress.</p>';
  }
  refreshChrome(session.state, session.steelmanStatus);
  function showVerdictButton() { const html = '<p><a class="btn-primary btn-link" href="#/verdict/' + sessionId + '">View verdict</a></p>'; el.querySelector('#side-verdict').innerHTML = html; el.querySelector('#end-slot').innerHTML = html; getJson('/api/debates/' + sessionId + '/verdict').then((v) => { el.querySelector('#side-score').innerHTML = compactScorecardHtml(v.scorecard, personas); }).catch(() => {}); }
  if (session.state === 'COMPLETED') showVerdictButton();
  async function pollFallback() {
    if (pollTimer || destroyed) return;
    el.querySelector('#room-banner').hidden = false;
    pollTimer = setInterval(async () => {
      try { const t = await getJson('/api/debates/' + sessionId + '/transcript'); t.turns.forEach((turn) => { if (feed.appendTurn(turn)) turnCount = turn.seq; }); const s = await getJson('/api/debates/' + sessionId); refreshChrome(s.session.state, s.session.steelmanStatus); if (s.session.state === 'COMPLETED') { clearInterval(pollTimer); pollTimer = null; showVerdictButton(); } } catch (e) { /* keep polling */ }
    }, 1500);
  }
  stream = openStream(sessionId, {
    turn: (ev) => { if (ev.turn && feed.appendTurn(ev.turn)) turnCount = ev.turn.seq; refreshChrome(ev.state, ev.steelmanStatus); },
    state: (ev) => refreshChrome(ev.state, ev.steelmanStatus),
    verdict: () => { refreshChrome('COMPLETED', session.steelmanStatus); },
    done: () => { refreshChrome('COMPLETED', session.steelmanStatus); showVerdictButton(); if (stream) stream.close(); },
    error: () => { pollFallback(); },
    onerror: () => { pollFallback(); },
  });
  return () => { destroyed = true; if (stream) stream.close(); if (pollTimer) clearInterval(pollTimer); };
}
