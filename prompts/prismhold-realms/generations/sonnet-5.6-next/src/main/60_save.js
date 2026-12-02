// ---------------------------------------------------------------------------------------------
// SAVING: every world lives in IndexedDB: metadata, player, simulation state, entities,
// villages, boss progress and the changed chunk columns (run-length encoded).
// ---------------------------------------------------------------------------------------------
const rleEncode = (blocks) => {
  const out = [];
  for (let i = 0; i < blocks.length;) { const v = blocks[i]; let n = 1; while (i + n < blocks.length && blocks[i + n] === v && n < 65535) n++; out.push(v, n); i += n; }
  return Uint16Array.from(out);
};
const rleDecode = (data) => {
  const out = new Uint16Array(PH.C.COL_VOL);
  let o = 0;
  for (let i = 0; i < data.length; i += 2) { out.fill(data[i], o, o + data[i + 1]); o += data[i + 1]; }
  return out;
};

class SaveSystem {
  constructor() { this.db = null; this.memory = new Map(); }
  open() {
    if (this.opening) return this.opening;
    this.opening = new Promise((resolve) => {
      let req;
      try { req = indexedDB.open('prismhold', 1); } catch (e) { console.warn('IndexedDB unavailable', e); resolve(null); return; }
      req.onupgradeneeded = () => { const db = req.result; db.createObjectStore('worlds', { keyPath: 'id' }); db.createObjectStore('data', { keyPath: 'id' }); db.createObjectStore('chunks', { keyPath: 'key' }).createIndex('world', 'world'); };
      req.onsuccess = () => { this.db = req.result; resolve(this.db); };
      req.onerror = () => { console.warn('IndexedDB failed', req.error); resolve(null); };
    });
    return this.opening;
  }
  run(stores, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(stores, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
      const r = fn(tx);
      if (r) r.onsuccess = () => { result = r.result; };
    });
  }
  async list() {
    await this.open(); if (!this.db) return [];
    const all = await this.run(['worlds'], 'readonly', (tx) => tx.objectStore('worlds').getAll());
    return all.sort((a, b) => b.saved - a.saved);
  }
  // collect the whole game into plain data
  snapshot(game) {
    const st = game.state;
    const dims = {};
    for (let d = 0; d < 3; d++) {
      const w = game.worlds[d]; if (!w) { if (game.dimStore[d]) dims[d] = game.dimStore[d]; continue; }
      const mgr = d === game.world.dim ? game.entities : null;
      const chunks = new Map(w.savedChunks);
      for (const c of w.chunks.values()) if (c.modified && c.blocks) chunks.set(c.key, { blocks: c.blocks, tiles: [...c.tiles] });
      const spawned = new Set([...(game.spawnedChunks[d] || [])]);
      for (const c of w.chunks.values()) if (c.spawned) spawned.add(c.key);
      const ents = mgr ? mgr.list.filter(e => !e.removed && !e.dead && (e.persistent || e.type === 'item')).map(e => e.save()).filter(Boolean) : (game.dimStore[d] ? game.dimStore[d].entities : []);
      dims[d] = { chunks, entities: ents, spawned: [...spawned], seeded: game.spawnedSeeds[d] || [] };
    }
    if (game.spawner) dims[game.world.dim].seeded = [...game.spawner.seeded];
    return {
      state: JSON.parse(JSON.stringify(st)), player: game.player.save(), progress: Object.assign({}, game.progress.done), weather: { kind: game.weather.kind, timer: game.weather.timer, level: game.weather.level, storm: game.weather.storm, wetness: game.weather.wetness, snowCover: game.weather.snowCover },
      villages: game.villages ? game.villages.save() : null, bosses: game.bosses ? game.bosses.save() : null, worldSpawn: game.worldSpawn, rng: game.rng.state(), dims,
    };
  }
  async save(game) {
    if (!game.worldMeta || !game.playing) return false;
    await this.open(); if (!this.db) return false;
    if (this.saving) { await this.saving; }
    const snap = this.snapshot(game);
    const meta = Object.assign(game.worldMeta, { saved: Date.now(), day: game.state.day, mode: game.state.mode, dead: !!(game.state.mode === 'hardcore' && game.player.dead) });
    const id = meta.id;
    const chunkRows = [];
    const dims = {};
    for (const d in snap.dims) {
      const dd = snap.dims[d];
      const keys = [];
      for (const [key, c] of dd.chunks) { const rowKey = id + ':' + d + ':' + key; keys.push(key); chunkRows.push({ key: rowKey, world: id, rle: rleEncode(c.blocks), tiles: JSON.parse(JSON.stringify(c.tiles)) }); }
      dims[d] = { entities: dd.entities, spawned: dd.spawned, seeded: dd.seeded, keys };
    }
    const data = Object.assign({ id }, snap, { dims });
    this.saving = this.run(['worlds', 'data', 'chunks'], 'readwrite', (tx) => {
      tx.objectStore('worlds').put(meta);
      tx.objectStore('data').put(data);
      const cs = tx.objectStore('chunks'); for (const row of chunkRows) cs.put(row);
    }).catch((e) => { console.warn('save failed', e); return false; });
    await this.saving; this.saving = null;
    return true;
  }
  async load(id) {
    await this.open(); if (!this.db) return null;
    const meta = await this.run(['worlds'], 'readonly', (tx) => tx.objectStore('worlds').get(id));
    const data = await this.run(['data'], 'readonly', (tx) => tx.objectStore('data').get(id));
    if (!meta || !data) return null;
    for (const d in data.dims) {
      const dd = data.dims[d], chunks = new Map();
      for (const key of dd.keys) {
        const row = await this.run(['chunks'], 'readonly', (tx) => tx.objectStore('chunks').get(id + ':' + d + ':' + key));
        if (row) chunks.set(key, { blocks: rleDecode(row.rle), tiles: row.tiles });
      }
      dd.chunks = chunks;
    }
    return { meta, data };
  }
  async remove(id) {
    await this.open(); if (!this.db) return;
    const keys = await this.run(['chunks'], 'readonly', (tx) => tx.objectStore('chunks').index('world').getAllKeys(id));
    await this.run(['worlds', 'data', 'chunks'], 'readwrite', (tx) => { tx.objectStore('worlds').delete(id); tx.objectStore('data').delete(id); const s = tx.objectStore('chunks'); for (const k of keys) s.delete(k); });
  }
}
