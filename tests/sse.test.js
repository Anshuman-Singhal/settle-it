'use strict';
const test = require('node:test'); const assert = require('node:assert');
process.env.SETTLE_IT_STREAM_DELAY_MS = '0';
const http = require('http');
const { buildApp } = require('../server/index');
function collectStream(base, id, timeoutMs) {
  return new Promise((resolve, reject) => {
    const events = [];
    const req = http.get(base + '/api/debates/' + id + '/stream', (res) => {
      let buf = '';
      res.on('data', (chunk) => { buf += chunk.toString(); let idx; while ((idx = buf.indexOf('\n\n')) >= 0) { const raw = buf.slice(0, idx); buf = buf.slice(idx + 2); if (raw.startsWith(':')) continue; const m = raw.match(/event: (.+)\ndata: (.+)/s); if (m) { try { events.push({ type: m[1], data: JSON.parse(m[2]) }); } catch (e) { /* ignore */ } if (m[1] === 'done') { resolve(events); } } } });
      res.on('end', () => resolve(events));
    });
    req.on('error', reject);
    setTimeout(() => resolve(events), timeoutMs || 15000);
  });
}
async function start() { const app = buildApp({ SETTLE_IT_MODE: 'mock', SETTLE_IT_STORE: 'memory' }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r)); return { app, base: 'http://127.0.0.1:' + app.server.address().port }; }
async function create(base) { const res = await fetch(base + '/api/debates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId: 'remote-work-default' }) }); const d = await res.json(); return d.session.id; }
// I3
test('I3 SSE flow order and transcript equality', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  const id = await create(base);
  const events = await collectStream(base, id);
  const types = events.map((e) => e.type);
  assert.ok(types.includes('verdict')); assert.ok(types.includes('done'));
  assert.ok(types.indexOf('verdict') < types.lastIndexOf('done'), 'verdict before done');
  const turnEvents = events.filter((e) => e.type === 'turn' && e.data.turn);
  const seqs = turnEvents.map((e) => e.data.turn.seq);
  const sorted = seqs.slice().sort((a, b) => a - b); assert.deepEqual(seqs, sorted, 'turn events in seq order');
  const trRes = await fetch(base + '/api/debates/' + id + '/transcript'); const tr = await trRes.json();
  const uniqueIds = new Set(turnEvents.map((e) => e.data.turn.id));
  assert.equal(uniqueIds.size, tr.turns.length, 'stream turns equal transcript turns without duplicates beyond replay handling');
  assert.equal(tr.turns.length, 27);
});
// I4
test('I4 refresh safety: reconnect replays complete transcript with no duplicate ids in transcript', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  const id = await create(base);
  const first = await collectStream(base, id, 3000);
  assert.ok(first.length > 0);
  const second = await collectStream(base, id);
  assert.ok(second.map((e) => e.type).includes('done'));
  const trRes = await fetch(base + '/api/debates/' + id + '/transcript'); const tr = await trRes.json();
  const ids = tr.turns.map((x) => x.id); assert.equal(new Set(ids).size, ids.length);
  assert.equal(tr.turns.length, 27);
});
