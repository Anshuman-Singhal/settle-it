'use strict';
// Debater agent: phase specific outputs via the composer only.
const validate = require('../compose/validate');
function renderArguments(args) { return args.map((a) => a.claim + ' ' + a.evidence).join('\n\n'); }
async function produceOpening(composer, ctx) { const v = await composer.composeOpening(ctx); validate.validateArguments(v); return v; }
async function produceSteelman(composer, ctx) { const v = await composer.composeSteelman(ctx); validate.validateSteelman(v); return v; }
async function produceRebuttal(composer, ctx) { const v = await composer.composeRebuttal(ctx); validate.validateArguments(v); return v; }
async function produceCrossExamQuestions(composer, ctx) { const v = await composer.composeCrossExamQuestions(ctx); validate.validateQuestions(v); return v; }
async function produceCrossExamAnswer(composer, ctx, question) { const v = await composer.composeCrossExamAnswer(ctx, question); validate.validateAnswer(v); return v; }
async function produceClosing(composer, ctx) { const v = await composer.composeClosing(ctx); validate.validateClosing(v); return v; }
module.exports = { renderArguments, produceOpening, produceSteelman, produceRebuttal, produceCrossExamQuestions, produceCrossExamAnswer, produceClosing };
