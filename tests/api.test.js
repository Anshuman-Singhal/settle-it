'use strict';
const test = require('node:test'); const assert = require('node:assert');
process.env.SETTLE_IT_STREAM_DELAY_MS = '0';
const { buildApp } = require('../server/index');
async function start() { const app = buildApp({ SETTLE_IT_MODE: 'mock', SETTLE_IT_STORE: 'memory' }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r)); const port = app.server.address().port; return { app, base: 'http://127.0.0.1:' + port }; }
async function req(base, method, path, body) { const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); let data = null; const text = await res.text(); try { data = JSON.parse(text); } catch (e) { data = text; } return { status: res.status, data }; }
// I1 I2 I5 I6 I7
test('I1 HTTP flow completes a debate via step path', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  const created = await req(base, 'POST', '/api/debates', { questionId: 'hot-dog-sandwich' }); assert.equal(created.status, 201);
  const id = created.data.session.id; assert.equal(created.data.session.state, 'OPENING');
  let done = false; let guard = 0;
  while (!done && guard++ < 100) { const r = await req(base, 'POST', '/api/debates/' + id + '/step', {}); if (r.data.type === 'done') done = true; if (r.data.type === 'verdict') { const d = await req(base, 'POST', '/api/debates/' + id + '/step', {}); if (d.data.type === 'done') done = true; } }
  assert.ok(done);
  const tr = await req(base, 'GET', '/api/debates/' + id + '/transcript'); assert.equal(tr.data.turns.length, 29);
  const v = await req(base, 'GET', '/api/debates/' + id + '/verdict'); assert.equal(v.status, 200); assert.equal(v.data.verdict.winnerPersonaId, 'hot-dog-no');
  // I7 spot invariant
  const firstReb = tr.data.turns.find((x) => x.kind === 'rebuttal'); const fbs = tr.data.turns.filter((x) => x.kind === 'steelman-feedback' && x.meta.accepted); assert.ok(firstReb.seq > fbs[fbs.length - 1].seq);
});
test('I2 HTTP errors', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  assert.equal((await req(base, 'POST', '/api/debates', { questionId: 'nope' })).data.error.code, 'UNKNOWN_QUESTION');
  const custom = await req(base, 'POST', '/api/debates', { customQuestion: { title: 'Should our team adopt a four day week?' } }); assert.equal(custom.status, 400); assert.equal(custom.data.error.code, 'CUSTOM_NOT_SUPPORTED');
  const created = await req(base, 'POST', '/api/debates', { questionId: 'hot-dog-sandwich' });
  const early = await req(base, 'GET', '/api/debates/' + created.data.session.id + '/verdict'); assert.equal(early.status, 409); assert.equal(early.data.error.code, 'VERDICT_NOT_READY');
  const missing = await req(base, 'GET', '/api/debates/sess-missing'); assert.equal(missing.status, 404); assert.equal(missing.data.error.code, 'NOT_FOUND');
});
test('I5 questions API has no scoreHints anywhere', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  const list = await req(base, 'GET', '/api/questions'); assert.equal(list.data.questions.length, 3);
  assert.ok(!JSON.stringify(list.data).includes('scoreHints'));
  const one = await req(base, 'GET', '/api/questions/hot-dog-sandwich'); assert.ok(!JSON.stringify(one.data).includes('scoreHints'));
});
test('I6 static serving and traversal protection', async (t) => {
  const { app, base } = await start(); t.after(() => app.server.close());
  const home = await fetch(base + '/'); assert.equal(home.status, 200); const html = await home.text(); assert.ok(html.includes('Settle It') || html.includes('SETTLE IT'));
  const trav = await fetch(base + '/..%2F..%2FPLAN.md'); assert.ok([400, 404].includes(trav.status)); const body = await trav.text(); assert.ok(!body.includes('Steelman Checker (engine'));
  const health = await req(base, 'GET', '/api/health'); assert.deepEqual(health.data, { status: 'ok', engine: 'deterministic', version: '1.0.0' });
});
