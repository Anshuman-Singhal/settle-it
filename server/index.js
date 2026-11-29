'use strict';
// Entry point: loads config, validates fixtures, builds engine and store, starts server.
const path = require('path');
const { loadConfig } = require('./config');
const { createStore } = require('../data/transcriptStore');
const { createEngine } = require('../engine/debateEngine');
const { createHttpServer } = require('./httpServer');
function buildApp(envOverrides) {
  const config = loadConfig(envOverrides || process.env);
  require('../data/fixtures').validateAll();
  const store = createStore(config);
  const engine = createEngine(config, store);
  const publicDir = path.join(__dirname, '..', 'public');
  const server = createHttpServer({ config, engine, store }, publicDir);
  return { config, store, engine, server };
}
if (require.main === module) {
  const { config, server } = buildApp();
  server.listen(config.port, '127.0.0.1', () => { console.log('Settle It listening on http://127.0.0.1:' + config.port + ' engine=deterministic'); });
}
module.exports = { buildApp };
