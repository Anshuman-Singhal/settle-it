'use strict';
// This module composes debate content deterministically from the fixture argument banks via engine/argumentSelector.js; there is no model behind it.
const sel = require('../engine/argumentSelector');
const { evaluateSteelman } = require('../engine/steelmanChecker');
function createComposer() {
  return {
    async composeOpening(ctx) { return sel.selectOpeningArguments(ctx.fixture.arguments, ctx.selfPersona.id, ctx.fixture.question.fixtureSeed); },
    async composeSteelman(ctx) { const entry = sel.selectSteelmanRestatement(ctx.fixture.steelmanRestatements, ctx.selfPersona.id, ctx.attemptNumber || 1); if (!entry) throw new Error('No steelman entry'); return { restatementText: entry.text, restatementClaimIds: entry.coveredClaimIdsDeclared.slice(), coveredClaimIdsDeclared: entry.coveredClaimIdsDeclared.slice(), distortionFlags: (entry.distortionFlags || []).slice(), entryId: entry.id }; },
    async composeRebuttal(ctx) { return sel.selectRebuttalArguments(ctx.fixture.arguments, ctx.selfPersona.id, ctx.opponentDeliveredTags || [], ctx.usedArgumentIds || []); },
    async composeCrossExamQuestions(ctx) { return sel.selectCrossExamQuestions(ctx.fixture.crossExamQuestions, ctx.selfPersona.id, ctx.opponentArguments || [], ctx.usedQuestionIds || []); },
    async composeCrossExamAnswer(ctx, question) { const ans = sel.selectCrossExamAnswer(ctx.fixture.crossExamAnswers, question, ctx.selfPersona); if (!ans) throw new Error('No answer for ' + question.id); const text = ans.concedes ? ans.text + ' ' + ans.concedes : ans.text; return { answerText: text, citedArgumentIds: ans.citedArgumentIds.slice(), raw: ans }; },
    async composeClosing(ctx) {
      const arg = sel.selectClosingArgument(ctx.fixture.arguments, ctx.selfPersona.id, ctx.usedArgumentIds || []);
      const closing = ctx.fixture.closings.find((c) => c.personaId === ctx.selfPersona.id);
      const text = arg.claim + ' ' + arg.evidence + ' ' + closing.opponentStrongestPoint + ' ' + closing.whyWeStillHold;
      return { text, citedArgumentIds: [arg.id], argument: arg, closing };
    },
    async evaluateSteelman(input) { return evaluateSteelman(input); },
  };
}
module.exports = { createComposer };
