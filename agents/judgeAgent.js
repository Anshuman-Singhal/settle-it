'use strict';
// Judge agent: assembles judging input. Never produces debate turns.
function buildJudgingInput(session, turns, attempts, fixture) {
  const crossAnswerTurns = (turns || []).filter((t) => t.kind === 'cross-answer');
  return { session, transcript: turns || [], personas: fixture ? fixture.personas : [], acceptedSteelman: (attempts || []).filter((a) => a.evaluation && a.evaluation.accepted), steelmanStatus: session.steelmanStatus, crossAnswerTurns, verdictTemplates: fixture ? fixture.verdictTemplates : null, fixture };
}
module.exports = { buildJudgingInput };
