// The only module allowed to call fetch or EventSource.
export async function getJson(path) { const r = await fetch(path); const d = await r.json(); if (!r.ok) { const e = new Error((d.error && d.error.message) || 'Request failed'); e.code = d.error && d.error.code; e.status = r.status; throw e; } return d; }
export async function postJson(path, body) { const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : '{}' }); const d = await r.json(); if (!r.ok) { const e = new Error((d.error && d.error.message) || 'Request failed'); e.code = d.error && d.error.code; e.status = r.status; throw e; } return d; }
export function openStream(sessionId, handlers) {
  const es = new EventSource('/api/debates/' + sessionId + '/stream');
  ['turn', 'state', 'verdict', 'done', 'error'].forEach((type) => { es.addEventListener(type, (ev) => { try { const data = JSON.parse(ev.data); if (handlers[type]) handlers[type](data); } catch (e) { /* heartbeat or parse */ } }); });
  es.onerror = () => { if (handlers.onerror) handlers.onerror(); };
  return es;
}
