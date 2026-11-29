#!/usr/bin/env bash
# One command demo: runs the test suite, then one full fixture debate end to end, printing the verdict.
set -e
cd "$(dirname "$0")"
echo "== Settle It: test suite =="
node --test tests/*.test.js
echo ""
echo "== Settle It: full fixture debate (hot-dog-sandwich) =="
node -e "
const { buildApp } = require('./server/index.js');
(async () => {
  const app = buildApp(Object.assign({}, process.env));
  const s = app.engine.createSession('hot-dog-sandwich');
  app.engine.startDebate(s.id);
  await app.engine.runToCompletion(s.id);
  const session = app.store.getSession(s.id);
  const turns = app.store.getTurns(s.id);
  const verdict = app.store.getVerdict(s.id);
  const scorecard = app.store.getScorecard(s.id);
  console.log('State: ' + session.state + ' | Turns: ' + turns.length);
  console.log('Scores: ' + Object.entries(scorecard.perPersona).map(([k, v]) => k + ' ' + v.weightedTotal.toFixed(2)).join(' vs '));
  console.log('Verdict: ' + verdict.winnerLabel + ' wins | margin ' + verdict.margin.toFixed(2) + ' | confidence ' + Math.round(verdict.confidence * 100) + '% (' + verdict.confidenceLabel + ')');
  console.log('Headline: ' + verdict.headline);
  console.log('Reasoning: ' + verdict.reasoning);
})().catch((e) => { console.error(e); process.exit(1); });
"
echo ""
echo "Demo complete. Run the web app with: node server/index.js (then open http://127.0.0.1:5177)"
