'use strict';
// Node http server: static serving with traversal protection, routing, JSON parsing.
const http = require('http');
const fs = require('fs');
const path = require('path');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
function createHttpServer(ctx, publicDir) {
  const routes = require('./routes').createRoutes(ctx);
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname.startsWith('/api')) {
        let parsed = null;
        if (req.method === 'POST') {
          const chunks = []; for await (const c of req) chunks.push(c);
          const raw = Buffer.concat(chunks).toString('utf8');
          if (raw.trim()) { try { parsed = JSON.parse(raw); } catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'INVALID_BODY', message: 'Invalid JSON body' } })); return; } }
          else parsed = {};
        }
        const handled = await routes.handle(req, res, pathname, parsed);
        if (handled) return;
      }
      // Static
      let rel = pathname === '/' ? '/index.html' : pathname;
      const resolved = path.normalize(path.join(publicDir, rel));
      if (!resolved.startsWith(path.normalize(publicDir))) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'INVALID_BODY', message: 'Invalid path' } })); return; }
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const ext = path.extname(resolved);
        res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream' });
        res.end(fs.readFileSync(resolved)); return;
      }
      if ((req.headers.accept || '').includes('text/html')) { const idx = path.join(publicDir, 'index.html'); if (fs.existsSync(idx)) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(fs.readFileSync(idx)); return; } }
      res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }));
    } catch (e) { if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'INTERNAL', message: 'Internal error' } })); } }
  });
  return server;
}
module.exports = { createHttpServer };
