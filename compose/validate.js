'use strict';
// One validator per composer method. Engine calls these on every composed result.
function need(cond, msg) { if (!cond) throw new Error('Validation failed: ' + msg); }
function validateArguments(v) { need(Array.isArray(v) && v.length > 0, 'arguments array'); v.forEach((a) => { need(a.id && a.claim && a.evidence, 'argument fields'); }); return true; }
function validateSteelman(v) { need(v && typeof v.restatementText === 'string' && Array.isArray(v.restatementClaimIds), 'steelman shape'); return true; }
function validateQuestions(v) { need(Array.isArray(v), 'questions array'); v.forEach((q) => need(q.questionText, 'questionText')); return true; }
function validateAnswer(v) { need(v && typeof v.answerText === 'string' && Array.isArray(v.citedArgumentIds), 'answer shape'); return true; }
function validateClosing(v) { need(v && typeof v.text === 'string' && Array.isArray(v.citedArgumentIds), 'closing shape'); return true; }
function validateEvaluationInputs(v) { need(v && typeof v.coverage === 'number' && Array.isArray(v.distortionFlags), 'evaluation shape'); return true; }
function validateScorecard(v) { const { validateScorecard: vs } = require('../engine/judge'); return vs(v); }
module.exports = { validateArguments, validateSteelman, validateQuestions, validateAnswer, validateClosing, validateEvaluationInputs, validateScorecard };
