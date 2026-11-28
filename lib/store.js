'use strict';
// Data store provided by Agent Bera — do not edit; server.js builds on it.
// Postgres (DATABASE_URL) when available, in-memory otherwise.
// A default collection (init/list/get/create/update/remove) plus named
// collections via store.collection('orders') for multi-resource apps.
let pool = null;
async function db() {
  if (!pool) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}
function tableFor(name) {
  const clean = String(name || 'items').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40) || 'items';
  return clean === 'items' ? 'items' : 'items_' + clean;
}
function makeCollection(name) {
  const table = tableFor(name);
  let dbReady = false;
  let memory = [];
  let nextId = 1;
  async function init(seedItems) {
    const seeds = Array.isArray(seedItems) ? seedItems : [];
    if (process.env.DATABASE_URL) {
      try {
        const p = await db();
        await p.query('CREATE TABLE IF NOT EXISTS ' + table + ' (id SERIAL PRIMARY KEY, data JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT now())');
        const found = await p.query('SELECT COUNT(*)::int AS n FROM ' + table);
        if (found.rows[0].n === 0) {
          for (let i = 0; i < seeds.length; i++) {
            await p.query('INSERT INTO ' + table + ' (id, data) VALUES ($1, $2)', [i + 1, JSON.stringify(seeds[i])]);
          }
          if (seeds.length) await p.query("SELECT setval(pg_get_serial_sequence('" + table + "', 'id'), (SELECT MAX(id) FROM " + table + "))");
        }
        dbReady = true;
        return;
      } catch (e) {
        console.error('[store] database unavailable for ' + table + ', using memory instead:', e.message);
        dbReady = false;
      }
    }
    memory = seeds.map((item, i) => ({ id: i + 1, ...item }));
    nextId = memory.length + 1;
  }
  async function list() {
    if (dbReady) {
      const p = await db();
      const r = await p.query('SELECT id, data FROM ' + table + ' ORDER BY id ASC');
      return r.rows.map(row => ({ id: row.id, ...row.data }));
    }
    return [...memory];
  }
  async function get(id) {
    if (dbReady) {
      const p = await db();
      const r = await p.query('SELECT id, data FROM ' + table + ' WHERE id = $1', [id]);
      return r.rows.length ? { id: r.rows[0].id, ...r.rows[0].data } : null;
    }
    return memory.find(item => item.id === Number(id)) || null;
  }
  async function create(data) {
    if (dbReady) {
      const p = await db();
      const r = await p.query('INSERT INTO ' + table + ' (data) VALUES ($1) RETURNING id', [JSON.stringify(data || {})]);
      return { id: r.rows[0].id, ...(data || {}) };
    }
    const item = { id: nextId++, ...(data || {}) };
    memory.push(item);
    return item;
  }
  async function update(id, data) {
    if (dbReady) {
      const p = await db();
      const r = await p.query('UPDATE ' + table + ' SET data = data || $2::jsonb WHERE id = $1 RETURNING id, data', [id, JSON.stringify(data || {})]);
      return r.rows.length ? { id: r.rows[0].id, ...r.rows[0].data } : null;
    }
    const idx = memory.findIndex(item => item.id === Number(id));
    if (idx < 0) return null;
    memory[idx] = { ...memory[idx], ...(data || {}), id: memory[idx].id };
    return memory[idx];
  }
  async function remove(id) {
    if (dbReady) {
      const p = await db();
      const r = await p.query('DELETE FROM ' + table + ' WHERE id = $1', [id]);
      return r.rowCount > 0;
    }
    const idx = memory.findIndex(item => item.id === Number(id));
    if (idx < 0) return false;
    memory.splice(idx, 1);
    return true;
  }
  return { init, list, get, create, update, remove };
}
const collections = new Map();
function collection(name) {
  const key = tableFor(name);
  if (!collections.has(key)) collections.set(key, makeCollection(name));
  return collections.get(key);
}
const main = collection('items');
module.exports = { init: main.init, list: main.list, get: main.get, create: main.create, update: main.update, remove: main.remove, collection };
