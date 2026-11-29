'use strict';
// Deterministic mock argument selection. No Math.random anywhere.
function hashOrder(key, seed) {
  // FNV-1a stable hash, returns a number used only to rotate equally eligible items.
  let h = 0x811c9dc5;
  const s = String(key) + ':' + String(seed == null ? 0 : seed);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function bankIndex(bank, item) { return bank.indexOf(item); }
function selectOpeningArguments(bank, personaId, seed) {
  const cands = bank.filter((a) => a.personaId === personaId && a.phase === 'opening');
  const sorted = cands.slice().sort((x, y) => (y.strength - x.strength) || (bankIndex(bank, x) - bankIndex(bank, y)));
  return sorted.slice(0, 2);
}
function selectRebuttalArguments(bank, personaId, opponentDeliveredTags, usedArgumentIds) {
  const used = new Set(usedArgumentIds || []);
  const tags = new Set(opponentDeliveredTags || []);
  const cands = bank.filter((a) => a.personaId === personaId && a.phase === 'rebuttal' && !used.has(a.id));
  const scored = cands.map((a) => {
    const inter = (a.respondsToTags || []).filter((t) => tags.has(t)).length;
    return { a, score: inter * 10 + a.strength, inter };
  });
  scored.sort((x, y) => (y.score - x.score) || (bankIndex(bank, x.a) - bankIndex(bank, y.a)));
  const picked = scored.slice(0, 2).map((s) => s.a);
  // Fallback fill is already covered by the sort (highest strength unused fill remaining slots).
  return picked;
}
function rebuttalFallbackExercised(bank, personaId, opponentDeliveredTags, usedArgumentIds) {
  const tags = new Set(opponentDeliveredTags || []);
  const picked = selectRebuttalArguments(bank, personaId, opponentDeliveredTags, usedArgumentIds);
  return picked.some((a) => !(a.respondsToTags || []).some((t) => tags.has(t)));
}
function selectClosingArgument(bank, personaId, usedArgumentIds) {
  const used = new Set(usedArgumentIds || []);
  const cands = bank.filter((a) => a.personaId === personaId && a.phase === 'closing-seed' && !used.has(a.id));
  const sorted = cands.slice().sort((x, y) => (y.strength - x.strength) || (bankIndex(bank, x) - bankIndex(bank, y)));
  return sorted[0] || null;
}
function selectSteelmanRestatement(bank, personaId, attemptNumber) {
  return bank.find((r) => r.personaId === personaId && r.attemptNumber === attemptNumber) || null;
}
function selectCrossExamQuestions(bank, askerPersonaId, opponentArguments, usedQuestionIds) {
  const used = new Set(usedQuestionIds || []);
  const oppTags = new Set();
  const oppIds = new Set();
  (opponentArguments || []).forEach((a) => { oppIds.add(a.id); (a.tags || []).forEach((t) => oppTags.add(t)); });
  const cands = bank.filter((q) => q.askerPersonaId === askerPersonaId && !used.has(q.id));
  const scored = cands.map((q, idx) => {
    let score = 0;
    (q.targetTags || []).forEach((t) => { if (oppTags.has(t)) score += 10; });
    if (q.targetArgumentId && oppIds.has(q.targetArgumentId)) score += 5;
    return { q, score, idx };
  });
  scored.sort((x, y) => (y.score - x.score) || (x.idx - y.idx));
  return scored.slice(0, 2).map((s) => s.q);
}
function selectCrossExamAnswer(answers, question, selfPersona) {
  return answers.find((a) => a.questionId === question.id && a.personaId === (selfPersona.id || selfPersona)) || null;
}
module.exports = { hashOrder, selectOpeningArguments, selectRebuttalArguments, rebuttalFallbackExercised, selectClosingArgument, selectSteelmanRestatement, selectCrossExamQuestions, selectCrossExamAnswer };
