'use strict';
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { MemoryStore } = require('../data/storeMemory');
const { FileStore } = require('../data/storeFile');
// U7
test('U7 memory store seq with no gaps and round trip', () => {
  const s = new MemoryStore(); const session = { id: 'sess-x', state: 'IDLE' }; s.saveSession(session); assert.equal(s.getSession('sess-x').state, 'IDLE');
  const t1 = s.appendTurn('sess-x', { text: 'a' }); const t2 = s.appendTurn('sess-x', { text: 'b' });
  assert.equal(t1.seq, 1); assert.equal(t2.seq, 2); assert.equal(t1.id, 'turn-sess-x-001'); assert.deepEqual(s.getTurns('sess-x').map((t) => t.seq), [1, 2]);
});
// I8
test('I8 file store reads back session and verdict in a fresh instance', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'settle-store-'));
  const { createEngine } = require('../engine/debateEngine');
  const store1 = new FileStore(dir); const engine = createEngine({ mode: 'mock' }, store1);
  const session = engine.createSession('remote-work-default'); engine.startDebate(session.id);
  await engine.runToCompletion(session.id);
  const store2 = new FileStore(dir);
  assert.equal(store2.getSession(session.id).state, 'COMPLETED');
  assert.ok(store2.getVerdict(session.id)); assert.ok(store2.getTurns(session.id).length >= 27);
});
