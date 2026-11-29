'use strict';
// Moderator templates shared across fixtures. No LLM access for the moderator.
const DISTORTION_WORDING = {
  'adds-claim': 'adds a claim the opponent did not make',
  'weakens-claim': 'states the opposing claim more weakly than it was made',
  'mocks-position': 'uses dismissive framing',
  'wrong-target': 'restates a different position',
};
const TEMPLATES = {
  'debate-start': 'This debate is now in session. The question before the room is: {questionTitle}. {personaALabel} will speak first, followed by {personaBLabel}. The steelman rule is in force: no rebuttal until each side has restated the other fairly.',
  'steelman-escalation': '{debaterLabel} did not secure an accepted steelman in three attempts. Rebuttal will proceed, the judge has been notified, and a steelman penalty applies.',
};
function fill(template, vars) {
  let out = template;
  Object.keys(vars || {}).forEach((k) => { out = out.split('{' + k + '}').join(vars[k]); });
  return out;
}
function narrationFor(eventType, ctx) {
  const c = ctx || {};
  if (eventType === 'debate-start') return fill(TEMPLATES['debate-start'], { questionTitle: c.questionTitle, personaALabel: c.personaALabel, personaBLabel: c.personaBLabel });
  if (eventType === 'steelman-escalation') return fill(TEMPLATES['steelman-escalation'], { debaterLabel: c.debaterLabel });
  if (eventType === 'phase-divider') return c.text || '';
  return c.text || '';
}
module.exports = { TEMPLATES, DISTORTION_WORDING, narrationFor, fill };
