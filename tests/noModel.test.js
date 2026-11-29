'use strict';
// Proof that no model is involved: a full debate runs with fetch disabled,
// two runs are identical, and the shipped source contains no provider surface.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { buildApp } = require('../server/index');
const ROOT = path.join(__dirname, '..');

function stripTimes(value) {
  const copy = JSON.parse(JSON.stringify(value));
  const walk = (o) => {
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (o && typeof o === 'object') {
      delete o.createdAt;
      delete o.updatedAt;
      Object.values(o).forEach(walk);
    }
  };
  walk(copy);
  return copy;
}

test('no-model tripwire: full debate completes with fetch throwing and zero fetch calls', async () => {
  let fetchCount = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => { fetchCount++; throw new Error('Network is disabled by the no-model test'); };
  try {
    const app = buildApp({ SETTLE_IT_STORE: 'memory' });
    const session = app.engine.createSession('hot-dog-sandwich');
    app.engine.startDebate(session.id);
    await app.engine.runToCompletion(session.id);
    const stored = app.store.getSession(session.id);
    assert.equal(stored.state, 'COMPLETED');
    const verdict = app.store.getVerdict(session.id);
    assert.ok(verdict, 'a verdict exists');
    assert.ok(verdict.winnerLabel);
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('determinism: two fresh runs of hot-dog-sandwich are deep-equal', async () => {
  async function runOnce() {
    const app = buildApp({ SETTLE_IT_STORE: 'memory' });
    const session = app.engine.createSession('hot-dog-sandwich', { sessionId: 'sess-determinism' });
    app.engine.startDebate(session.id);
    await app.engine.runToCompletion(session.id);
    return {
      verdict: stripTimes(app.store.getVerdict(session.id)),
      scorecard: stripTimes(app.store.getScorecard(session.id)),
      turns: stripTimes(app.store.getTurns(session.id)),
    };
  }
  const a = await runOnce();
  const b = await runOnce();
  assert.deepEqual(a.verdict, b.verdict);
  assert.deepEqual(a.scorecard, b.scorecard);
  assert.deepEqual(a.turns, b.turns);
});

test('static scan: no provider calls, keys, or live mode surface in shipped source', () => {
  const banned = ['fetch(', 'XMLHttpRequest', 'api.openai.com', 'api.anthropic.com', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'liveClient', 'createLiveClient', 'SETTLE_IT_MODE', 'SETTLE_IT_LLM'];
  const dirs = ['engine', 'agents', 'compose', 'server', 'data'];
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
    }
  }
  dirs.forEach((d) => walk(path.join(ROOT, d)));
  assert.ok(files.length > 0, 'scan found source files');
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const term of banned) {
      assert.ok(!content.includes(term), path.relative(ROOT, file) + ' contains banned term: ' + term);
    }
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'llm')), false, 'llm directory must not exist');
  assert.equal(fs.existsSync(path.join(ROOT, 'llm', 'liveClient.js')), false, 'llm/liveClient.js must not exist');
});
