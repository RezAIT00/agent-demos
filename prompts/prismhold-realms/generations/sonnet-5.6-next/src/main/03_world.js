// ---------------------------------------------------------------------------------------------
// WORLD: worker pool, chunk streaming, block access, incremental light, mesh upload and
// cave (visibility-graph) occlusion culling.
// ---------------------------------------------------------------------------------------------
class WorkerPool {
  constructor(count) {
    const src = document.getElementById('ph-shared').textContent;
    this.url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    this.workers = []; this.callbacks = new Map(); this.nextJob = 1; this.errors = [];
    for (let i = 0; i < count; i++) {
      const w = new Worker(this.url);
      w.load = 0;
      w.onmessage = (e) => {
        const m = e.data; w.load--;
        const cb = this.callbacks.get(m.job); this.callbacks.delete(m.job);
        if (m.type === 'error') { this.errors.push(m.message); console.error('worker: ' + m.message); if (cb) cb(null); return; }
        if (cb) cb(m);
      };
      w.onerror = (e) => { this.errors.push(e.message); console.error('worker crashed', e.message); };
      this.workers.push(w);
    }
  }
  free() { let n = 0; for (const w of this.workers) n += Math.max(0, 2 - w.load); return n; }
  post(msg, cb) {
    let best = this.workers[0];
    for (const w of this.workers) if (w.load < best.load) best = w;
    msg.job = this.nextJob++; best.load++;
    this.callbacks.set(msg.job, cb);
    best.postMessage(msg);
  }
}

const QUAD_INDEX = (() => {
  let attr = null, cap = 0;
  return (quads) => {
    if (quads > cap) {
      cap = Math.max(65536, quads * 2);
      const a = new Uint32Array(cap * 6);
      for (let q = 0, i = 0, v = 0; q < cap; q++, v += 4) { a[i++] = v; a[i++] = v + 1; a[i++] = v + 2; a[i++] = v; a[i++] = v + 2; a[i++] = v + 3; }
      attr = new THREE.BufferAttribute(a, 1);
    }
    return attr;
  };
})();

function chunkGeometry(pass) {
  const g = new THREE.BufferGeometry();
  const ib = new THREE.InterleavedBuffer(new Uint8Array(pass.data), 24);
  for (const [name, off] of [['position', 0], ['aPz', 4], ['a0', 8], ['a1', 12], ['a2', 16], ['a3', 20]]) g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, 4, off, false));
  const quads = pass.verts / 4;
  g.setIndex(QUAD_INDEX(quads));
  g.setDrawRange(0, quads * 6);
  const mid = (pass.minY + pass.maxY) / 2, half = (pass.maxY - pass.minY) / 2 + 1.5;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, mid, 8), Math.sqrt(2 * 9.5 * 9.5 + half * half));
  return g;
}
// the shared quad index must survive disposal; a per-mesh sorted index is released with its mesh
function disposeGeometry(g) { g.userData.dead = true; if (!g.userData.own) g.setIndex(null); g.dispose(); }
const DUMMY_MAT = new THREE.MeshBasicMaterial();

const CKEY = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz; this.key = CKEY(cx, cz);
    this.blocks = null; this.light = null; this.biomes = null; this.realms = null; this.maskUp = 0; this.maskDeep = 0; this.nbUp = 0; this.nbDeep = 0; this.minY = 0; this.maxY = 0;
    this.tiles = new Map(); this.genEnts = null;
    this.meshes = [null, null, null, null, null, null]; this.vis = null; this.anchors = null; this.emitters = null;
    this.ver = 1; this.meshVer = 0; this.pendingVer = 0; this.requested = false; this.modified = false; this.splitSec = 0; this.spawned = false;
    this.visUpper = true; this.visDeep = true;
  }
}

class World {
  constructor(pool, seed, dim) {
    this.pool = pool; this.seed = seed >>> 0; this.dim = dim;
    this.gen = PH.makeGen(seed, dim);
    this.chunks = new Map();
    this.roots = [new THREE.Group(), new THREE.Group(), new THREE.Group()]; // opaque, cutout, translucent
    for (const r of this.roots) { r.matrixAutoUpdate = false; r.matrixWorldAutoUpdate = false; }
    this.results = []; this.dirty = new Set(); this.genPending = 0; this.meshPending = 0;
    this.disposed = false; this.lastLight = null;
    this.listeners = { chunk: null, block: null };
    this.savedChunks = new Map(); // key -> {blocks, tiles}
    this.spawnQueue = [];
    this.offsets = []; this.offsetsR = -1;
    this.journal = null;
    this.stats = { gen: 0, mesh: 0, quads: 0 };
  }
  chunk(cx, cz) { return this.chunks.get(CKEY(cx, cz)); }
  chunkAt(x, z) { return this.chunks.get(CKEY(x >> 4, z >> 4)); }
  isLoaded(x, z) { const c = this.chunkAt(Math.floor(x), Math.floor(z)); return !!(c && c.blocks); }
  get(x, y, z) {
    if (y < -64) return PH.ID.bedrock;
    if (y > 255) return 0;
    const c = this.chunks.get(CKEY(x >> 4, z >> 4));
    return c && c.blocks ? c.blocks[(x & 15) | ((z & 15) << 4) | ((y + 64) << 8)] : 0;
  }
  id(x, y, z) { return this.get(x, y, z) & 1023; }
  block(x, y, z) { return PH.BLOCKS[this.get(x, y, z) & 1023]; }
  solidAt(x, y, z) { return PH.T_SOLID[this.get(x, y, z) & 1023] === 1; }
  getLightPacked(x, y, z) {
    if (y > 255) return 0xF000;
    if (y < -64) return 0;
    const c = this.chunks.get(CKEY(x >> 4, z >> 4));
    return c && c.light ? c.light[(x & 15) | ((z & 15) << 4) | ((y + 64) << 8)] : 0xF000;
  }
  skyLight(x, y, z) { return (this.getLightPacked(x, y, z) >> 12) & 15; }
  blockLight(x, y, z) { const l = this.getLightPacked(x, y, z); return Math.max((l >> 8) & 15, (l >> 4) & 15, l & 15); }
  biomeAt(x, z) { const c = this.chunkAt(x, z); return c && c.biomes ? c.biomes[((z & 15) << 4) | (x & 15)] : this.gen.biomeAt(x, z); }
  // highest non-air block (for spawning and the map)
  topY(x, z, solidOnly) {
    const c = this.chunkAt(x, z);
    if (!c || !c.blocks) return this.gen.heightAt(x, z);
    for (let y = 255; y >= -64; y--) {
      const v = c.blocks[(x & 15) | ((z & 15) << 4) | ((y + 64) << 8)] & 1023;
      if (v !== 0 && (!solidOnly || PH.T_SOLID[v])) return y;
    }
    return -64;
  }
  tile(x, y, z) { const c = this.chunkAt(x, z); return c ? c.tiles.get(PH.idx(x & 15, y, z & 15)) : undefined; }
  setTile(x, y, z, tile) { const c = this.chunkAt(x, z); if (!c) return; if (tile) { tile.x = x; tile.y = y; tile.z = z; c.tiles.set(PH.idx(x & 15, y, z & 15), tile); } else c.tiles.delete(PH.idx(x & 15, y, z & 15)); c.modified = true; }

  // -------------------------------------------------------------------------------------------
  set(x, y, z, v, opts = {}) {
    if (y < -64 || y > 255) return false;
    const c = this.chunks.get(CKEY(x >> 4, z >> 4));
    if (!c || !c.blocks) return false;
    const i = (x & 15) | ((z & 15) << 4) | ((y + 64) << 8);
    const old = c.blocks[i];
    if (old === v) return false;
    if (this.journal) this.journal.push(x, y, z, old);
    c.blocks[i] = v;
    c.modified = true;
    const oi = old & 1023, ni = v & 1023;
    if (oi !== ni && c.tiles.has(i) && !opts.keepTile) c.tiles.delete(i);
    const relight = PH.T_LOP[oi] !== PH.T_LOP[ni] || PH.emitOf(old) !== PH.emitOf(v);
    this.touch(x, y, z);
    if (relight) this.relight(x, y, z);
    if (!opts.noUpdate && this.listeners.block) this.listeners.block(x, y, z, old, v, opts);
    return true;
  }
  touch(x, y, z) {
    const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15;
    const mark = (a, b) => { const c = this.chunks.get(CKEY(a, b)); if (c && c.blocks) { c.ver++; this.dirty.add(c); } };
    mark(cx, cz);
    const ex = lx === 0 ? -1 : lx === 15 ? 1 : 0, ez = lz === 0 ? -1 : lz === 15 ? 1 : 0;
    if (ex) mark(cx + ex, cz);
    if (ez) mark(cx, cz + ez);
    if (ex && ez) mark(cx + ex, cz + ez);
  }
  // incremental flood-fill light update around one changed cell, for all four channels
  relight(x, y, z) {
    const touched = new Set();
    let lc = null, lcx = 1e9, lcz = 1e9;
    const chunkFor = (px, pz) => { const a = px >> 4, b = pz >> 4; if (a !== lcx || b !== lcz) { lc = this.chunks.get(CKEY(a, b)); lcx = a; lcz = b; } return lc; };
    const idxOf = (px, py, pz) => (px & 15) | ((pz & 15) << 4) | ((py + 64) << 8);
    for (let ch = 0; ch < 4; ch++) {
      const shift = ch === 0 ? 12 : (3 - ch) * 4, mask = 15 << shift;
      const get = (px, py, pz) => { if (py > 255) return ch === 0 ? 15 : 0; if (py < -64) return 0; const c = chunkFor(px, pz); return c && c.light ? (c.light[idxOf(px, py, pz)] >> shift) & 15 : -1; };
      const put = (px, py, pz, val) => { const c = chunkFor(px, pz); const i = idxOf(px, py, pz); c.light[i] = (c.light[i] & ~mask) | (val << shift); touched.add(c); const ex = (px & 15) === 0 ? -1 : (px & 15) === 15 ? 1 : 0, ez = (pz & 15) === 0 ? -1 : (pz & 15) === 15 ? 1 : 0; if (ex) { const n = this.chunks.get(CKEY(c.cx + ex, c.cz)); if (n) touched.add(n); } if (ez) { const n = this.chunks.get(CKEY(c.cx, c.cz + ez)); if (n) touched.add(n); } };
      const blockAt = (px, py, pz) => { const c = chunkFor(px, pz); return c && c.blocks ? c.blocks[idxOf(px, py, pz)] : 0; };
      const emit = (v) => ch === 0 ? 0 : (PH.emitOf(v) >> ((3 - ch) * 4)) & 15;
      const start = get(x, y, z);
      if (start < 0) continue;
      const rq = [], aq = [], re = [];
      if (start > 0) { put(x, y, z, 0); rq.push(x, y, z, start); }
      for (let h = 0; h < rq.length; h += 4) {
        const px = rq[h], py = rq[h + 1], pz = rq[h + 2], lv = rq[h + 3];
        for (let d = 0; d < 6; d++) {
          const D = PH.DIRS[d], nx = px + D[0], ny = py + D[1], nz = pz + D[2];
          if (ny > 255 || ny < -64) continue;
          const nl = get(nx, ny, nz);
          if (nl <= 0) continue;
          if (nl < lv || (ch === 0 && d === 3 && lv === 15 && nl === 15)) {
            put(nx, ny, nz, 0); rq.push(nx, ny, nz, nl);
            if (emit(blockAt(nx, ny, nz)) > 0) re.push(nx, ny, nz);
          } else aq.push(nx, ny, nz);
        }
      }
      re.push(x, y, z);
      for (let h = 0; h < re.length; h += 3) { const e = emit(blockAt(re[h], re[h + 1], re[h + 2])); if (e > 0 && e > get(re[h], re[h + 1], re[h + 2])) { put(re[h], re[h + 1], re[h + 2], e); aq.push(re[h], re[h + 1], re[h + 2]); } }
      for (let d = 0; d < 6; d++) { const D = PH.DIRS[d]; if (get(x + D[0], y + D[1], z + D[2]) > 0) aq.push(x + D[0], y + D[1], z + D[2]); }
      if (ch === 0 && y === 255 && PH.T_LOP[blockAt(x, y, z) & 1023] < 15) { put(x, y, z, 15); aq.push(x, y, z); }
      for (let h = 0; h < aq.length; h += 3) {
        const px = aq[h], py = aq[h + 1], pz = aq[h + 2], lv = get(px, py, pz);
        if (lv <= 1) continue;
        for (let d = 0; d < 6; d++) {
          const D = PH.DIRS[d], nx = px + D[0], ny = py + D[1], nz = pz + D[2];
          if (ny > 255 || ny < -64) continue;
          const nl = get(nx, ny, nz);
          if (nl < 0) continue;
          const op = PH.T_LOP[blockAt(nx, ny, nz) & 1023];
          if (op >= 15) continue;
          const v = (ch === 0 && d === 3 && lv === 15 && op === 0) ? 15 : lv - Math.max(1, op);
          if (v > nl) { put(nx, ny, nz, v); aq.push(nx, ny, nz); }
        }
      }
    }
    for (const c of touched) { c.ver++; this.dirty.add(c); }
  }

  // -------------------------------------------------------------------------------------------
  ringOffsets(r) {
    if (this.offsetsR === r) return this.offsets;
    const list = [];
    for (let dz = -r - 2; dz <= r + 2; dz++) for (let dx = -r - 2; dx <= r + 2; dx++) { const d = Math.hypot(dx, dz); if (d <= r + 1.9) list.push([dx, dz, d]); }
    list.sort((a, b) => a[2] - b[2]);
    this.offsets = list; this.offsetsR = r;
    return list;
  }
  neighboursReady(c) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(CKEY(c.cx + dx, c.cz + dz)); if (!n || !n.blocks) return false; }
    return true;
  }
  requestGen(cx, cz) {
    const c = new Chunk(cx, cz);
    this.chunks.set(c.key, c);
    this.genPending++;
    this.pool.post({ type: 'gen', seed: this.seed, dim: this.dim, cx, cz }, (m) => {
      this.genPending--;
      if (!m || this.disposed || this.chunks.get(c.key) !== c) return;
      this.acceptGen(c, m);
    });
  }
  acceptGen(c, m) {
    c.blocks = m.blocks; c.biomes = m.biomes; c.genEnts = m.ents; c.realms = m.realms;
    if (this.onRealms) this.onRealms(c);
    for (const t of m.tiles) c.tiles.set(PH.idx(t.x - c.cx * 16, t.y, t.z - c.cz * 16), { type: t.type, x: t.x, y: t.y, z: t.z, data: t.data });
    const saved = this.savedChunks.get(c.key);
    if (saved) {
      c.blocks = saved.blocks.slice(); c.tiles = new Map(saved.tiles.map(([k, t]) => [k, structuredClone(t)])); c.modified = true; c.spawned = true;
    }
    this.stats.gen++;
    if (c.genEnts && c.genEnts.length && !c.spawned) this.spawnQueue.push(c);
  }
  // returns spawn records for newly loaded chunks, ordered by chunk key so results never depend on timing
  takeSpawns() {
    if (!this.spawnQueue.length) return [];
    const q = this.spawnQueue.sort((a, b) => a.key - b.key); this.spawnQueue = [];
    const out = [];
    for (const c of q) { if (c.spawned) continue; c.spawned = true; for (const e of c.genEnts) out.push(e); c.genEnts = null; }
    return out;
  }
  splitFor(c) {
    if (this.dim !== 0) return -64;
    let min = 255;
    for (let z = 1; z < 16; z += 4) for (let x = 1; x < 16; x += 4) {
      let y = 200;
      while (y > -64 && !PH.T_OPAQUE[c.blocks[x | (z << 4) | ((y + 64) << 8)] & 1023]) y--;
      if (y < min) min = y;
    }
    return Math.floor((min - 6) / 16) * 16;
  }
  requestMesh(c) {
    const cols = [], biomes = [], lights = [];
    let haveLight = !!c.light;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = this.chunks.get(CKEY(c.cx + dx, c.cz + dz));
      cols.push(n.blocks); biomes.push(n.biomes); if (!n.light) haveLight = false; lights.push(n.light);
    }
    const split = this.splitFor(c);
    c.requested = true; c.pendingVer = c.ver;
    this.meshPending++;
    this.pool.post({ type: 'mesh', cx: c.cx, cz: c.cz, cols, biomes, lights: haveLight ? lights : null, splitY: split, ver: c.ver, realms: c.realms, seed: this.seed, dim: this.dim }, (m) => {
      this.meshPending--;
      if (!m || this.disposed || this.chunks.get(c.key) !== c) { c.requested = false; return; }
      m.splitSec = (split + 64) >> 4;
      this.results.push([c, m]);
    });
  }
  applyMesh(c, m) {
    c.requested = false;
    if (m.ver < c.meshVer) return;
    if (m.light && (!c.light || m.ver === c.ver)) c.light = m.light;
    c.meshVer = m.ver; c.vis = m.vis; c.anchors = m.anchors; c.emitters = m.emitters; c.splitSec = m.splitSec;
    for (let k = 0; k < 6; k++) {
      const pass = m.passes[k];
      let mesh = c.meshes[k];
      if (mesh) { this.stats.quads -= mesh.userData.quads; disposeGeometry(mesh.geometry); }
      if (!pass.verts) { if (mesh) { this.roots[k % 3].remove(mesh); c.meshes[k] = null; } continue; }
      const geo = chunkGeometry(pass);
      (this.warmQ || (this.warmQ = [])).push(geo);
      if (!mesh) {
        mesh = new THREE.Mesh(geo, DUMMY_MAT);
        mesh.position.set(c.cx * 16, 0, c.cz * 16); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.matrixWorld.copy(mesh.matrix);
        mesh.matrixWorldAutoUpdate = false;
        mesh.userData.chunk = c; mesh.userData.deep = k >= 3;
        this.roots[k % 3].add(mesh); c.meshes[k] = mesh;
      } else mesh.geometry = geo;
      mesh.userData.quads = pass.verts / 4; this.stats.quads += pass.verts / 4; mesh.userData.mask = pass.mask || 0; mesh.userData.minY = pass.minY; mesh.userData.maxY = pass.maxY;
      if (k % 3 === 2) { mesh.userData.data = new Uint8Array(pass.data); mesh.userData.sortPos = null; mesh.userData.minY = pass.minY; }
    }
    { let up = 0, dp = 0; for (let k = 0; k < 6; k++) { const mm = c.meshes[k]; if (mm) { if (k < 3) up |= mm.userData.mask; else dp |= mm.userData.mask; } } c.maskUp = up; c.maskDeep = dp; this.maskVer = (this.maskVer || 0) + 1; }
    this.stats.mesh++;
    if (c.meshVer >= c.ver) this.dirty.delete(c);
  }
  // -------------------------------------------------------------------------------------------
  // push new chunk buffers to the GPU a few at a time, off screen, so a mesh that swings into view never pays for its upload in one frame
  warm(n = 10) {
    const q = this.warmQ; if (!q || !q.length) return;
    const W = this._warm || (this._warm = (() => { const scene = new THREE.Scene(), m = new THREE.Mesh(new THREE.BufferGeometry(), DUMMY_MAT); m.frustumCulled = false; scene.add(m); return { scene, m, rt: new THREE.WebGLRenderTarget(1, 1) }; })());
    const r = GFX.r, prev = r.getRenderTarget();
    r.setRenderTarget(W.rt);
    for (let k = 0; k < n && q.length; k++) { const g = q.shift(); if (g.userData.dead) continue; W.m.geometry = g; r.render(W.scene, GFX.fsCam); }
    r.setRenderTarget(prev);
  }
  update(px, pz, radius, budgetMs = 6) {
    // freeing a GPU buffer the last frame still reads makes the driver wait, so unloaded chunks release a few buffers per frame
    if (this.disposeQ && this.disposeQ.length) for (let k = 0; k < 8 && this.disposeQ.length; k++) disposeGeometry(this.disposeQ.shift());
    const pcx = Math.floor(px / 16), pcz = Math.floor(pz / 16);
    // upload finished meshes within a time budget so streaming never hitches
    if (this.results.length) {
      this.results.sort((a, b) => Math.hypot(a[0].cx - pcx, a[0].cz - pcz) - Math.hypot(b[0].cx - pcx, b[0].cz - pcz));
      const t0 = performance.now();
      let n = 0;
      while (this.results.length && (n < 2 || performance.now() - t0 < budgetMs)) { const [c, m] = this.results.shift(); if (this.chunks.get(c.key) === c) this.applyMesh(c, m); n++; }
    }
    let free = this.pool.free() - 0;
    // edits first: they must feel immediate
    if (this.dirty.size) for (const c of this.dirty) {
      if (c.meshVer >= c.ver) { this.dirty.delete(c); continue; }
      if (c.meshVer > 0 && !(c.requested && c.pendingVer === c.ver) && this.neighboursReady(c) && Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) <= radius + 1) {
        if (!c.requested) this.requestMesh(c);
      }
    }
    const offs = this.ringOffsets(radius);
    free = this.pool.free();
    let genBudget = 6;
    for (let k = 0; k < offs.length && free > 0; k++) {
      const [dx, dz, d] = offs[k];
      const cx = pcx + dx, cz = pcz + dz;
      let c = this.chunks.get(CKEY(cx, cz));
      if (!c) { if (genBudget > 0 && this.genPending < this.pool.workers.length * 2) { this.requestGen(cx, cz); free--; genBudget--; } continue; }
      if (d <= radius + 0.5 && c.blocks && !c.meshVer && !c.requested && this.results.length < 24 && this.neighboursReady(c)) { this.requestMesh(c); free--; }
    }
    // unload far chunks
    if (!this.film) {
      const limit = radius + 4;
      for (const c of this.chunks.values()) if (Math.abs(c.cx - pcx) > limit || Math.abs(c.cz - pcz) > limit) this.unload(c);
    }
  }
  unload(c) {
    if (c.modified && c.blocks) this.savedChunks.set(c.key, { blocks: c.blocks, tiles: [...c.tiles] });
    for (let k = 0; k < 6; k++) if (c.meshes[k]) { this.stats.quads -= c.meshes[k].userData.quads; c.meshes[k].geometry.userData.dead = true; (this.disposeQ || (this.disposeQ = [])).push(c.meshes[k].geometry); this.roots[k % 3].remove(c.meshes[k]); c.meshes[k] = null; }
    this.chunks.delete(c.key); this.dirty.delete(c);
  }
  // true when every chunk within radius is generated, meshed and up to date
  isReady(px, pz, radius) {
    const pcx = Math.floor(px / 16), pcz = Math.floor(pz / 16);
    if (this.results.length) return false;
    for (const [dx, dz, d] of this.ringOffsets(radius)) {
      if (d > radius + 0.5) continue;
      const c = this.chunks.get(CKEY(pcx + dx, pcz + dz));
      if (!c || !c.blocks || !c.meshVer || c.meshVer < c.ver) return false;
    }
    return true;
  }
  async waitReady(px, pz, radius, timeoutMs = 120000) {
    const t0 = performance.now();
    for (;;) {
      this.update(px, pz, radius, 1e9);
      if (this.isReady(px, pz, radius)) return true;
      if (performance.now() - t0 > timeoutMs) { console.warn('waitReady timed out'); return false; }
      await new Promise(res => setTimeout(res, 2));
    }
  }
  dispose() {
    this.disposed = true;
    for (const c of [...this.chunks.values()]) this.unload(c);
    this.savedChunks.clear(); this.results.length = 0;
  }

  // -------------------------------------------------------------------------------------------
  // Occlusion culling: walk the section visibility graph outward from the camera.
  cull(camera, radius) {
    const pcx = Math.floor(camera.position.x / 16), pcz = Math.floor(camera.position.z / 16);
    const psy = Math.max(0, Math.min(19, Math.floor((camera.position.y + 64) / 16)));
    const R = radius + 1, D = R * 2 + 1, total = D * D * 20;
    if (!this.cullSeen || this.cullSeen.length !== total) { this.cullSeen = new Uint8Array(total); this.cullQ = new Int32Array(total * 2); }
    const seen = this.cullSeen, q = this.cullQ; seen.fill(0);
    const frustum = (this.frustum || (this.frustum = new THREE.Frustum()));
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const box = (this.cbox || (this.cbox = new THREE.Box3()));
    for (const c of this.chunks.values()) { c.visUpper = false; c.visDeep = false; }
    const start = this.chunks.get(CKEY(pcx, pcz));
    if (!start || !start.vis || this.noCull) { for (const c of this.chunks.values()) { c.visUpper = true; c.visDeep = true; } }
    else {
      let head = 0, tail = 0;
      const si = R + R * D + psy * D * D;
      seen[si] = 1; q[tail++] = si; q[tail++] = 255; // fromFace none, dirs none
      while (head < tail) {
        const i = q[head++], info = q[head++];
        const from = info & 255, dirs = info >> 8;
        const gx = i % D, gz = ((i / D) | 0) % D, sy = (i / (D * D)) | 0;
        const c = this.chunks.get(CKEY(pcx + gx - R, pcz + gz - R));
        if (!c) continue;
        if (sy >= c.splitSec) c.visUpper = true; else c.visDeep = true;
        for (let d = 0; d < 6; d++) {
          if (dirs & (1 << (d ^ 1))) continue;
          if (from !== 255 && c.vis && !(c.vis[sy * 6 + from] & (1 << d))) continue;
          const V = PH.DIRS[d], nx = gx + V[0], ny = sy + V[1], nz = gz + V[2];
          if (nx < 0 || nx >= D || nz < 0 || nz >= D || ny < 0 || ny >= 20) continue;
          const ni = nx + nz * D + ny * D * D;
          if (seen[ni]) continue;
          const wx = (pcx + nx - R) * 16, wz = (pcz + nz - R) * 16, wy = ny * 16 - 64;
          box.min.set(wx - 1, wy - 1, wz - 1); box.max.set(wx + 17, wy + 17, wz + 17);
          if (!frustum.intersectsBox(box)) continue;
          seen[ni] = 1; q[tail++] = ni; q[tail++] = (d ^ 1) | ((dirs | (1 << d)) << 8);
        }
      }
      // columns touching the camera are always drawn (shadow casters and near geometry)
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const c = this.chunks.get(CKEY(pcx + dx, pcz + dz)); if (c) { c.visUpper = true; if (psy < c.splitSec + 1) c.visDeep = true; } }
    }
    let drawn = 0;
    for (const c of this.chunks.values()) for (let k = 0; k < 6; k++) { const m = c.meshes[k]; if (m) { m.userData.vis = m.visible = k >= 3 ? c.visDeep : c.visUpper; if (m.visible) drawn++; } }
    this.stats.drawn = drawn; this.lensBit = 0;
  }
  // visibility used while rendering shadow maps: surface meshes always cast
  shadowVisibility(on) {
    const bit = this.lensBit || 0;
    for (const c of this.chunks.values()) for (let k = 0; k < 6; k++) { const m = c.meshes[k]; if (m) m.visible = (!bit || ((k < 3 ? c.nbUp : c.nbDeep) & bit) !== 0) && (on ? (k < 3 || c.visDeep) : (k >= 3 ? c.visDeep : c.visUpper)); }
  }
  // ---- realms: which Lens each column and block wears --------------------------------------------
  lensAtColumn(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    const c = this.chunks.get(CKEY(x >> 4, z >> 4));
    return c && c.realms ? c.realms[((z & 15) << 4) | (x & 15)] : this.gen.realms.lensAt(x, z);
  }
  lensAtBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const c = this.chunks.get(CKEY(x >> 4, z >> 4));
    if (c && c.realms) { const i = ((z & 15) << 4) | (x & 15), dy = c.realms[256 + i]; if (dy) { const d = dy - 64; if (y < d - 4) return 2; if (y < d + 4 && this.gen.realms.isDeep(x, y, z)) return 2; } return c.realms[i]; }
    return this.gen.realms.lensAtBlock(x, y, z);
  }
  realmInfo(x, y, z) { return this.gen.realms.infoAt(x, y, z); }
  realmNominal(x, y, z) { return this.gen.realms.nominalInfoAt(x, y, z); }
  // a chunk is drawn for a Lens when it, or a neighbour within one chunk, holds blocks of that Lens (the margin keeps screen-space effects honest at borders)
  computeNbMasks() {
    if (this.nbVer === this.maskVer) return; this.nbVer = this.maskVer;
    for (const c of this.chunks.values()) { let u = 0, d = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(CKEY(c.cx + dx, c.cz + dz)); if (n) { u |= n.maskUp; d |= n.maskDeep; } } c.nbUp = u; c.nbDeep = d; }
  }
  setLensFilter(bit) {
    this.lensBit = bit;
    for (const c of this.chunks.values()) for (let k = 0; k < 6; k++) { const m = c.meshes[k]; if (m) m.visible = !!m.userData.vis && (!bit || ((k < 3 ? c.nbUp : c.nbDeep) & bit) !== 0); }
  }
  // the lens bits of the chunks that are currently in view
  visibleLensMask() { let m = 0; for (const c of this.chunks.values()) { if (c.visUpper) m |= c.maskUp; if (c.visDeep) m |= c.maskDeep; } return m; }

  // keep nearby transparent quads sorted back-to-front
  // `all` (film frames): every nearby transparent mesh is sorted from this very camera, so a frame never depends on how many came before
  sortTransparent(camPos, all) {
    let budget = all ? 1e9 : 3;
    for (const c of this.chunks.values()) {
      if (budget <= 0) break;
      for (const k of [2, 5]) {
        const m = c.meshes[k];
        if (!m || !m.visible) continue;
        const dx = c.cx * 16 + 8 - camPos.x, dz = c.cz * 16 + 8 - camPos.z;
        if (dx * dx + dz * dz > 48 * 48) continue;
        const p = m.userData.sortPos;
        if (!all && p && p.distanceToSquared(camPos) < 2.5) continue;
        this.sortMesh(m, camPos); budget--;
      }
    }
  }
  sortMesh(m, camPos) {
    const data = m.userData.data;
    if (!data) return;
    const quads = m.userData.quads, d16 = new Int16Array(data.buffer);
    const keys = new Float32Array(quads), order = new Uint32Array(quads);
    const ox = m.position.x - camPos.x, oz = m.position.z - camPos.z;
    for (let qi = 0; qi < quads; qi++) {
      const a = qi * 4 * 12, b = a + 24;
      const x = (d16[a] + d16[b]) / 128 + ox, y = (d16[a + 1] + d16[b + 1]) / 128 - camPos.y, z = (d16[a + 2] + d16[b + 2]) / 128 + oz;
      keys[qi] = x * x + y * y + z * z; order[qi] = qi;
    }
    order.sort((a, b) => keys[b] - keys[a]);
    const idx = new Uint32Array(quads * 6);
    for (let i = 0, o = 0; i < quads; i++) { const v = order[i] * 4; idx[o++] = v; idx[o++] = v + 1; idx[o++] = v + 2; idx[o++] = v; idx[o++] = v + 2; idx[o++] = v + 3; }
    const geo = m.geometry;
    if (geo.userData.own && geo.index.count === idx.length) { geo.index.array.set(idx); geo.index.needsUpdate = true; }
    else { geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.userData.own = true; }
    m.userData.sortPos = camPos.clone();
  }
  // generate-and-mesh helper used by tests: hash of a column's blocks
  chunkHash(cx, cz) {
    const c = this.chunk(cx, cz);
    if (!c || !c.blocks) return null;
    let h = 0x811c9dc5;
    for (let i = 0; i < c.blocks.length; i++) h = Math.imul(h ^ c.blocks[i], 0x01000193);
    return (h >>> 0).toString(16);
  }
}
