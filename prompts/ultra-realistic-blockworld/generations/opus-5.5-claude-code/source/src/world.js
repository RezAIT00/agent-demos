// ===================== world: chunk streaming, worker pool, edits, queries =====================
const EMITTER_IDS = new Set();
class World {
  constructor(seed) {
    this.seed = seed; this.gen = new WorldGen(seed);
    this.chunks = new Map(); this.edits = new Map(); this.meta = { blockEntities: {} };
    this.jobs = new Map(); this.jobId = 1;
    const n = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 2));
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    this.workers = [];
    for (let i = 0; i < n; i++) { const w = new Worker(url); w.postMessage({ type: 'init', seed }); w.busy = 0; w.onmessage = e => this.onMsg(w, e.data); w.onerror = e => console.error('worker', e.message); this.workers.push(w); }
    this.genQ = []; this.meshQ = []; this.urgent = []; this.center = [0, 0]; this.listeners = { chunkMeshed: [], chunkUnload: [], chunkLoaded: [] };
    this.meshVersion = 0; this.stats = { gen: 0, mesh: 0 };
    this.hold = false; // demo: pause unloading
  }
  key(cx, cz) { return cx + ',' + cz; }
  on(ev, fn) { this.listeners[ev].push(fn); }
  emit(ev, a) { for (const f of this.listeners[ev]) f(a); }
  getChunk(cx, cz) { return this.chunks.get(this.key(cx, cz)); }
  // ---- block access
  getBlock(x, y, z) {
    if (y < 0) return B.bedrock; if (y >= WORLD_H) return 0;
    const c = this.chunks.get(this.key(x >> 4, z >> 4)); if (!c || !c.blocks) return -1;
    return c.blocks[IDX(x & 15, y, z & 15)];
  }
  getMeta(x, y, z) { const c = this.chunks.get(this.key(x >> 4, z >> 4)); if (!c || !c.blocks || y < 0 || y >= WORLD_H) return 0; return c.meta[IDX(x & 15, y, z & 15)]; }
  getLight(x, y, z) { // returns [sky, r, g, b] 0..15
    if (y >= WORLD_H) return [15, 0, 0, 0]; if (y < 0) return [0, 0, 0, 0];
    const c = this.chunks.get(this.key(x >> 4, z >> 4)); if (!c || !c.light) return [15, 0, 0, 0];
    const v = c.light[IDX(x & 15, y, z & 15)]; return [v >> 12, (v >> 8) & 15, (v >> 4) & 15, v & 15];
  }
  lightAtSmooth(p) { // trilinear-ish sample at world position (for entities)
    const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z); const o = [0, 0, 0, 0]; let n = 0;
    for (const [dx, dy, dz] of [[0, 0, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const id = this.getBlock(x + dx, y + dy, z + dz); if (id > 0 && OPAQUE[id]) continue; const l = this.getLight(x + dx, y + dy, z + dz); const w = dx || dz || dy ? 0.5 : 1; for (let k = 0; k < 4; k++) o[k] += l[k] * w; n += w; }
    if (!n) return [0, 0, 0, 0]; return o.map(v => v / n);
  }
  isSolid(x, y, z) { const id = this.getBlock(x, y, z); if (id < 0) return true; if (!SOLID[id]) return false; if (id === B.door || id === B.door_top) { return !(this.getMeta(x, y, z) & 4); } return true; }
  setBlock(x, y, z, id, meta = 0, record = true) {
    if (y < 1 || y >= WORLD_H) return false;
    const cx = x >> 4, cz = z >> 4; const c = this.chunks.get(this.key(cx, cz)); if (!c || !c.blocks) return false;
    const i = IDX(x & 15, y, z & 15); const old = c.blocks[i];
    c.blocks[i] = id; c.meta[i] = meta;
    if (record) { const k = this.key(cx, cz); let e = this.edits.get(k); if (!e) { e = new Map(); this.edits.set(k, e); } e.set(i, id | (meta << 8)); }
    // remesh: this chunk, plus neighbours if near the border or if light sources/opacity changed
    const lightChange = EMIT[old * 3] || EMIT[id * 3] || EMIT[old * 3 + 2] || EMIT[id * 3 + 2] || OPAQUE[old] !== OPAQUE[id];
    const lx = x & 15, lz = z & 15; const R = lightChange ? 15 : 1;
    const set = new Set([this.key(cx, cz)]);
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const nx = dx < 0 ? lx < R : dx > 0 ? lx > 15 - R : true, nz = dz < 0 ? lz < R : dz > 0 ? lz > 15 - R : true;
      if ((dx || dz) && nx && nz) set.add(this.key(cx + dx, cz + dz));
    }
    for (const k of set) { const ch = this.chunks.get(k); if (ch && ch.blocks) this.requestMesh(ch, true); }
    this.updateEmitters(c);
    this.emit('chunkLoaded', c);
    return true;
  }
  // ---- streaming
  update(px, pz) {
    const cx = Math.floor(px / 16), cz = Math.floor(pz / 16); this.center = [cx, cz];
    const R = QUALITY.renderDist, RG = R + 1;
    for (let dz = -RG; dz <= RG; dz++) for (let dx = -RG; dx <= RG; dx++) {
      const d2 = dx * dx + dz * dz; if (d2 > (RG + 0.5) * (RG + 0.5)) continue;
      const k = this.key(cx + dx, cz + dz); if (!this.chunks.has(k)) { const c = { cx: cx + dx, cz: cz + dz, state: 'queued', meshes: {}, foliage: false, ver: 0 }; this.chunks.set(k, c); this.genQ.push(c); }
    }
    // foliage ring changes
    const FD = QUALITY.foliageDist;
    for (const c of this.chunks.values()) {
      if (c.state !== 'meshed' && c.state !== 'meshing') continue;
      const d = Math.hypot(c.cx - cx, c.cz - cz); const want = d <= FD + 0.5;
      if (want !== c.foliage && !c.queuedMesh && !(c.meshing > 0)) this.requestMesh(c, false);
    }
    // unload far
    if (!this.hold) for (const [k, c] of this.chunks) { const d = Math.hypot(c.cx - cx, c.cz - cz); if (d > RG + 2.5) this.unload(k, c); }
    this.meshQ = this.meshQ.filter(c => { if (!c.dead && this.neighborsReady(c)) return true; c.queuedMesh = false; return false; });
    this.genQ.sort((a, b) => this.dist2(a) - this.dist2(b));
    this.meshQ.sort((a, b) => this.dist2(a) - this.dist2(b));
    this.pump();
  }
  dist2(c) { const dx = c.cx - this.center[0], dz = c.cz - this.center[1]; return dx * dx + dz * dz; }
  unload(k, c) {
    for (const m of Object.values(c.meshes)) if (m) { m.parent && m.parent.remove(m); m.geometry.dispose(); }
    c.meshes = {}; c.dead = true; this.chunks.delete(k); this.emit('chunkUnload', c);
  }
  requestMesh(c, urgent) {
    if (c.queuedMesh) { if (urgent && !this.urgent.includes(c)) { this.meshQ = this.meshQ.filter(x => x !== c); this.urgent.push(c); } else if (urgent) c.dirtyAgain = true; return; }
    c.queuedMesh = true; (urgent ? this.urgent : this.meshQ).push(c);
    this.pump();
  }
  neighborsReady(c) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(this.key(c.cx + dx, c.cz + dz)); if (!n || !n.blocks) return false; } return true; }
  pump() {
    for (const w of this.workers) {
      while (w.busy < 2) {
        let job = null;
        // urgent remeshes first
        while (this.urgent.length && !job) { const c = this.urgent.shift(); if (c.dead) continue; if (!this.neighborsReady(c)) { c.queuedMesh = false; continue; } job = this.meshJob(c); }
        if (!job && this.genQ.length && (this.genQ.length > 0 && (this.meshQ.length < 24 || this.dist2(this.genQ[0]) < this.dist2(this.meshQ[0] || { cx: 1e9, cz: 1e9 })))) { const c = this.genQ.shift(); if (c.dead) continue; c.state = 'gen'; job = { type: 'gen', cx: c.cx, cz: c.cz }; }
        if (!job) { let i = 0; while (i < this.meshQ.length) { const c = this.meshQ[i]; if (c.dead) { this.meshQ.splice(i, 1); continue; } if (this.neighborsReady(c)) { this.meshQ.splice(i, 1); job = this.meshJob(c); break; } i++; } }
        if (!job && this.genQ.length) { const c = this.genQ.shift(); if (!c.dead) { c.state = 'gen'; job = { type: 'gen', cx: c.cx, cz: c.cz }; } }
        if (!job) break;
        job.id = this.jobId++; this.jobs.set(job.id, job); w.busy++;
        w.postMessage(job);
      }
    }
  }
  meshJob(c) {
    const chunks = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(this.key(c.cx + dx, c.cz + dz)); chunks.push({ blocks: n.blocks, meta: n.meta, biome: n.biome, flow: n.flow, cold: n.cold }); }
    const d = Math.hypot(c.cx - this.center[0], c.cz - this.center[1]);
    const foliage = d <= QUALITY.foliageDist + 0.5;
    c.queuedMesh = false; c.meshing = (c.meshing || 0) + 1; c.ver++;
    return { type: 'mesh', cx: c.cx, cz: c.cz, chunks, gen: c.ver, opts: { foliage, grassDensity: QUALITY.grass }, foliage };
  }
  onMsg(w, m) {
    w.busy--; const job = this.jobs.get(m.id); this.jobs.delete(m.id);
    const c = this.chunks.get(this.key(m.cx, m.cz));
    if (m.type === 'gen') {
      this.stats.gen++;
      if (c && !c.dead) {
        c.blocks = m.blocks; c.meta = m.meta; c.biome = m.biome; c.flow = m.flow; c.cold = m.cold; c.state = 'ready';
        const e = this.edits.get(this.key(c.cx, c.cz)); if (e) for (const [i, v] of e) { c.blocks[i] = v & 255; c.meta[i] = v >> 8; }
        this.updateEmitters(c);
        // any neighbour (incl. self) whose 3x3 is now complete gets meshed
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = this.chunks.get(this.key(c.cx + dx, c.cz + dz)); if (n && n.blocks && n.state === 'ready' && !n.queuedMesh && this.neighborsReady(n)) { n.state = 'meshing'; this.requestMesh(n, false); } }
        this.emit('chunkLoaded', c);
      }
    } else if (m.type === 'mesh') {
      this.stats.mesh++;
      if (c && !c.dead) {
        c.meshing--; if (m.gen === c.ver || c.meshing === 0) { this.applyMesh(c, m, job ? job.foliage : false); }
        if (c.dirtyAgain) { c.dirtyAgain = false; this.requestMesh(c, true); }
      }
    } else if (m.type === 'lod') { this.onLod && this.onLod(m); }
    this.pump();
  }
  applyMesh(c, m, foliage) {
    c.light = m.light; c.foliage = foliage; c.state = 'meshed'; this.meshVersion++;
    const X = c.cx * 16, Z = c.cz * 16;
    const setGeo = (key, data, build) => {
      const old = c.meshes[key];
      if (!data) { if (old) { old.parent && old.parent.remove(old); old.geometry.dispose(); c.meshes[key] = null; } return; }
      const geo = build(data);
      const y0 = data.y0, y1 = data.y1; const cy = (y0 + y1) / 2;
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, cy, 8), Math.hypot(8.5, (y1 - y0) / 2 + 1, 8.5));
      geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1, y0 - 1, -1), new THREE.Vector3(17, y1 + 1, 17));
      if (old) { old.geometry.dispose(); old.geometry = geo; return; }
      const mesh = new THREE.Mesh(geo, MATS.terrain); mesh.position.set(X, 0, Z); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      if (key === 'opaque') mesh.userData.pass = { pre: MATS.terrainPre, main: MATS.terrain, shadow: MATS.terrainShadow };
      else if (key === 'detail') mesh.userData.pass = { pre: MATS.detailPre, main: MATS.detail, shadow: MATS.detailShadow };
      if (key === 'trans') { mesh.material = MATS.glass; mesh.renderOrder = 2; RENDER_.transScene.add(mesh); }
      else if (key === 'water') { mesh.material = MATS.water; mesh.renderOrder = 1; RENDER_.transScene.add(mesh); }
      else RENDER_.scene.add(mesh);
      c.meshes[key] = mesh;
    };
    const terrainGeo = d => { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(d.pos, 4)); g.setAttribute('aLit', new THREE.BufferAttribute(d.lit, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(d.tint, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); return g; };
    setGeo('opaque', m.opaque, terrainGeo);
    setGeo('trans', m.trans, terrainGeo);
    setGeo('detail', m.detail, d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('aNrm', new THREE.BufferAttribute(d.nrm, 4)); g.setAttribute('aUV', new THREE.BufferAttribute(d.uv, 4)); g.setAttribute('aLit', new THREE.BufferAttribute(d.lit, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(d.tint, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); return g; });
    setGeo('water', m.water, d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('aLit', new THREE.BufferAttribute(d.lit, 4)); g.setAttribute('aFlow', new THREE.BufferAttribute(d.flow, 4)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); return g; });
    this.emit('chunkMeshed', c);
  }
  updateEmitters(c) {
    const em = []; const b = c.blocks; let lavaN = 0;
    for (let i = 0; i < CH_VOL; i++) {
      const id = b[i]; if (!id) continue;
      if (id === B.torch || id === B.lamp || id === B.furnace_lit || id === B.crystal || id === B.glow_fungus || (id === B.lava && b[i + 256] !== B.lava && (lavaN++ % 6 === 0))) {
        const x = i & 15, z = (i >> 4) & 15, y = i >> 8; em.push([c.cx * 16 + x, y, c.cz * 16 + z, id]);
      }
    }
    c.emitters = em;
  }
  isMeshedAround(x, z, r) {
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dz * dz > (r + 0.5) * (r + 0.5)) continue; const c = this.chunks.get(this.key(cx + dx, cz + dz)); if (!c || c.state !== 'meshed' || c.queuedMesh || c.meshing > 0) return false; }
    return true;
  }
  pending() { return this.genQ.length + this.meshQ.length + this.urgent.length + this.jobs.size; }
  // ---- voxel raycast (DDA)
  raycast(o, d, maxD, opts = {}) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
    let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
    let n = [0, 0, 0], t = 0;
    for (let i = 0; i < 256 && t <= maxD; i++) {
      const id = this.getBlock(x, y, z);
      if (id > 0 && (opts.water ? true : (id !== B.water && id !== B.lava)) && (RENDER[id] !== RT.plant || !opts.solidOnly)) {
        // thin blocks: plants/torches are hit only near their footprint
        return { x, y, z, id, n, t };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; }
      else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
    }
    return null;
  }
  // ---- persistence
  serialize() { const o = {}; for (const [k, m] of this.edits) o[k] = Array.from(m.entries()); return o; }
  load(o) { this.edits.clear(); for (const k in o) this.edits.set(k, new Map(o[k])); }
}
let RENDER_ = null; // renderer singleton (set in main)
// ---- 64^3 voxel light volume around the camera (fog glow, cave darkness)
class LightVolume {
  constructor() { this.N = 64; this.data = new Uint8Array(64 * 64 * 64 * 4); this.back = new Uint8Array(64 * 64 * 64 * 4); this.tex = new THREE.Data3DTexture(this.data, 64, 64, 64); this.tex.format = THREE.RGBAFormat; this.tex.type = THREE.UnsignedByteType; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true; this.origin = V3(1e9, 0, 0); this.ver = -1; this.t = 0; this.job = null; }
  fillSlices(d, ox, oy, oz, z0, z1) {
    const N = this.N, W = G.world;
    for (let z = z0; z < z1; z++) for (let x = 0; x < N; x++) {
      const wx = ox + x, wz = oz + z; const c = W.chunks.get(W.key(wx >> 4, wz >> 4)); const L = c && c.light; const lx = wx & 15, lz = wz & 15;
      for (let y = 0; y < N; y++) {
        const wy = oy + y; let v = 15 << 12; if (wy < 0) v = 0; else if (wy < WORLD_H && L) v = L[IDX(lx, wy, lz)];
        const k = ((z * N + y) * N + x) * 4; d[k] = ((v >> 8) & 15) * 17; d[k + 1] = ((v >> 4) & 15) * 17; d[k + 2] = (v & 15) * 17; d[k + 3] = (v >> 12) * 17;
      }
    }
  }
  publish(ox, oy, oz) { this.tex.image.data = this.data; this.tex.needsUpdate = true; const fu = RENDER_.fogU; fu.uLightVol.value = this.tex; fu.uLightVolOrigin.value.set(ox, oy, oz); fu.uLightVolOn.value = 1; }
  update(cam, force) {
    const ox = Math.floor(cam.x) - 32, oy = Math.floor(cam.y) - 32, oz = Math.floor(cam.z) - 32;
    if (force) { this.job = null; this.origin.set(ox, oy, oz); this.fillSlices(this.data, ox, oy, oz, 0, this.N); this.publish(ox, oy, oz); return; }
    if (this.job) { // time-sliced rebuild into the back buffer
      const j = this.job; const z1 = Math.min(this.N, j.z + 16); this.fillSlices(this.back, j.ox, j.oy, j.oz, j.z, z1); j.z = z1;
      if (j.z >= this.N) { const t = this.data; this.data = this.back; this.back = t; this.origin.set(j.ox, j.oy, j.oz); this.publish(j.ox, j.oy, j.oz); this.job = null; }
      return;
    }
    this.t -= 1;
    const moved = Math.abs(ox - this.origin.x) > 3 || Math.abs(oy - this.origin.y) > 3 || Math.abs(oz - this.origin.z) > 3;
    if (!moved && (this.ver === G.world.meshVersion || this.t > 0)) return;
    this.t = 20; this.ver = G.world.meshVersion; this.job = { ox, oy, oz, z: 0 };
  }
}
