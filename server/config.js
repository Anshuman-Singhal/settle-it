'use strict';
// Reads and validates environment variables once at startup.
// The engine is deterministic: there are no API keys and no model configuration.
function loadConfig(env) {
  const e = env || process.env;
  const store = e.SETTLE_IT_STORE || 'memory';
  if (store !== 'memory' && store !== 'file') throw new Error('Invalid SETTLE_IT_STORE: ' + store);
  const port = parseInt(e.PORT || '5177', 10);
  return Object.freeze({ store, port });
}
module.exports = { loadConfig };
