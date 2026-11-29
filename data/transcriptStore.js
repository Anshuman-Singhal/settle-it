'use strict';
// Store factory selecting memory or file implementation from config.
const { MemoryStore } = require('./storeMemory');
const { FileStore } = require('./storeFile');
function createStore(config, opts) {
  const o = opts || {};
  if (o.store) return o.store;
  if (config && config.store === 'file') return new FileStore(o.dir);
  return new MemoryStore();
}
module.exports = { createStore };
