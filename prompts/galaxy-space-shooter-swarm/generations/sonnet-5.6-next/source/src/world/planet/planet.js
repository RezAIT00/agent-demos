// ASCENDANT WP-B - Planet: cube-sphere quadtree LOD, worker-generated chunks, horizon + frustum culling, crack-free refinement
// (a parent stays drawn until all 4 children are ready), skirts hide LOD seams. Camera-relative: group.position = engine.rel(centre).
import * as THREE from 'three';
import { createTerrainFn } from './terrain-fn.js';
import { GRID, buildIndices, cubeToSphere } from './chunk-build.js';
import makeWorker from './terrain.worker.js?worker';
import { createTerrainMaterial, bindSharedUniforms } from './material.js';
import { SkyIslands } from './skyislands.js';

// ---------------------------------------------------------------------------------------------------------------- worker pool
class WorkerPool {
  constructor(n) {
    this.slots = []; this.cbs = new Map(); this.nextId = 1;
    for (let i = 0; i < n; i++) {
      const s = { w: makeWorker(), inflight: 0 };
      s.w.onmessage = (e) => { s.inflight--; const d = e.data; const cb = this.cbs.get(d.id); this.cbs.delete(d.id); if (cb) cb(d); };
      s.w.onerror = (e) => { console.error('[planet worker]', e.message || e); };
      this.slots.push(s);
    }
  }
  get capacity() { return this.slots.length * 3; }
  get load() { let n = 0; for (const s of this.slots) n += s.inflight; return n; }
  submit(job, cb) {
    let best = this.slots[0];
    for (const s of this.slots) if (s.inflight < best.inflight) best = s;
    job.t = 'job'; job.id = this.nextId++;
    best.inflight++; this.cbs.set(job.id, cb); best.w.postMessage(job);
  }
  drop(pk) { for (const s of this.slots) s.w.postMessage({ t: 'drop', pk }); }
}
let POOL = null;
function getPool() {
  if (!POOL) {
    const hc = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
    POOL = new WorkerPool(Math.max(2, Math.min(4, hc - 2)));
  }
  return POOL;
}
let SHARED_INDEX = null;

// ---------------------------------------------------------------------------------------------------------------- quadtree node
const _d = [0, 0, 0];
class Node {
  constructor(pl, parent, face, level, ix, iy) {
    this.face = face; this.level = level; this.ix = ix; this.iy = iy; this.parent = parent;
    this.children = null; this.state = 0; this.mesh = null; this.lastUsed = 0; this.showFrame = -1; this.shown = false; this.dead = false; this.pri = 0;
    const n = 2 ** level, R = pl.R;
    cubeToSphere(face, -1 + (2 * ix + 1) / n, -1 + (2 * iy + 1) / n, _d);
    this.dx = _d[0]; this.dy = _d[1]; this.dz = _d[2];
    this.size = ((Math.PI / 2) * R) / n;
    // bounding sphere (planet-local). Estimated from the parent until the chunk exists, then exact.
    const hMid = parent ? parent.hMid : 0, hHalf = parent ? parent.hHalf * 0.9 + this.size * 0.05 : pl.terrain.amplitude * 1.2;
    this.hMid = hMid; this.hHalf = hHalf;
    this.bx = this.dx * (R + hMid); this.by = this.dy * (R + hMid); this.bz = this.dz * (R + hMid);
    this.bR = this.size * 0.78 + hHalf;
  }
}

export class Planet {
  constructor(engine, body, opts = {}) {
    this.engine = engine; this.body = body; this.desc = body.desc;
    this.terrain = createTerrainFn(this.desc);
    this.R = this.desc.radius || body.radius;
    this.group = new THREE.Group();
    this.group.name = 'planet:' + (this.desc.id != null ? this.desc.id : this.desc.seed);
    engine.scene.add(this.group);
    // the terrain shades its own water unless WP-C's Ocean will render this planet's sea (factory present AND desc.ocean set)
    const hasOcean = !!(engine.factories && engine.factories.ocean && this.desc.ocean);
    this.material = createTerrainMaterial(engine, this.desc, this.terrain, { waterMode: opts.waterMode != null ? opts.waterMode : hasOcean ? 0 : 1 });
    if (!SHARED_INDEX) SHARED_INDEX = new THREE.BufferAttribute(buildIndices(), 1);
    this.pool = getPool();
    this.pk = String(this.desc.id != null ? this.desc.id : '') + ':' + this.desc.seed + ':' + this.desc.type;
    this.tauBase = opts.tau || 10.0; // px per quad at 720p; scaled with sqrt-ish resolution so 1080p/1440p keep the same angular detail at lower cost
    this.tau = this.tauBase;
    this.maxLevel = Math.max(1, Math.floor(Math.log2(((Math.PI / 2) * this.R) / (GRID * 0.25))));
    this.roots = [0, 1, 2, 3, 4, 5].map((f) => new Node(this, null, f, 0, 0, 0));
    this.frame = 0; this.inflight = 0; this.done = []; this.needed = []; this.shownList = []; this.ready = []; this.nextShown = [];
    this.camLocal = new THREE.Vector3(); this.camDir = new THREE.Vector3(); this.camR = 0;
    this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._camInv = new THREE.Quaternion(); this._m4 = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3();
    this._needCount = 0; this.cacheMax = 450; this.disposed = false;
    this.stats = { drawn: 0, ready: 0, level: 0, inflight: 0 };
    this.order = 55;
    this.profile = false;
    // WP-B3: floating sky islands on lush jungle / terran / crystal worlds (opts.skyIslands === false disables; engine.forceSkyIslands forces them on for dev scenes)
    this.skyIslands = null;
    const urlOff = typeof location !== 'undefined' && /[?&]islands=0/.test(location.search); // QA / perf A-B switch
    if (!urlOff && opts.skyIslands !== false && (opts.skyIslands === true || engine.forceSkyIslands === true || SkyIslands.suits(this.desc))) { try { this.skyIslands = new SkyIslands(this, engine); } catch (e) { console.warn('[planet] sky islands disabled:', e); } }
    this._prewarm(engine);
    if (engine.on) { this._offQ = engine.on('quality', (name) => this.setQuality(name)); if (engine.quality) this.setQuality(engine.quality); }
  }

  /** Compile the terrain program now (async, KHR_parallel_shader_compile when available) so the first chunk draw never hitches. Must use the HDR target (program variants depend on output colour space). */
  _prewarm(engine) {
    this.progReady = true;
    try {
      const r = engine.renderer;
      if (!r || !r.compile || engine.noPrewarm) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
      g.setAttribute('aEnv', new THREE.BufferAttribute(new Float32Array(12), 4));
      const m = new THREE.Mesh(g, this.material); m.frustumCulled = false;
      const sc = new THREE.Scene(); sc.add(m);
      const prev = r.getRenderTarget();
      r.setRenderTarget(engine.hdr || null);
      const pr = r.compileAsync ? r.compileAsync(sc, engine.camera) : (r.compile(sc, engine.camera), null);
      r.setRenderTarget(prev);
      if (pr && pr.then) {
        // hold the chunks back until the (slow, ~1 s on D3D) terrain program is linked: a first draw would stall the whole frame. pending() stays > 0 meanwhile,
        // so D2's far-body impostor keeps showing and captures wait.
        this.progReady = false; this._compiling = true;
        const done = () => {
          this.progReady = true; this._compiling = false; g.dispose();
          if (this._matDisposePending) { this._matDisposePending = false; this.material.dispose(); } // disposed mid-compile: three's compileAsync poll would throw on a disposed material
        };
        pr.then(done, done);
      } else g.dispose();
    } catch (e) { this.progReady = true; this._compiling = false; /* pre-warm is an optimisation only */ }
  }

  // ------------------------------------------------------------------------------------------------------------- public API
  setQuality(q) { this.qualityK = q === 'ultra' ? 0.78 : q === 'medium' ? 1.35 : 1; if (this.skyIslands) this.skyIslands.setQuality(q); }
  pending() { return this.inflight + this.done.length + this._needCount + (this.progReady === false ? 1 : 0); }
  /** metres above desc.radius (terrain only, ignoring sea) - same field the workers use. */
  heightAt(d) { return this.terrain.height(d.x, d.y, d.z); }
  /** posUniv -> { altitude, groundAlt, seaAlt|null, normal (univ), up (univ), biome, onWater } */
  surfaceAt(posUniv, out = {}) {
    const b = this.body, T = this.terrain;
    const p = this._v.copy(posUniv).sub(b.centerUniv).applyQuaternion(this._q2.copy(b.quat).invert());
    const r = p.length() || 1;
    const dx = p.x / r, dy = p.y / r, dz = p.z / r;
    const h = T.height(dx, dy, dz);
    const sea = T.seaLevel;
    out.groundAlt = r - (this.R + h);
    out.seaAlt = sea == null ? null : r - (this.R + sea);
    out.altitude = sea == null ? out.groundAlt : r - (this.R + Math.max(h, sea));
    out.onWater = sea != null && h < sea;
    // normal by central differences over a few metres (scales with height so it stays stable when far away)
    const e = Math.max(1.5, Math.min(60, out.groundAlt * 0.02)) / this.R;
    let ax = 0, ay = 1, az = 0; if (Math.abs(dy) > 0.9) { ax = 1; ay = 0; }
    let t1x = dy * az - dz * ay, t1y = dz * ax - dx * az, t1z = dx * ay - dy * ax; const l1 = Math.hypot(t1x, t1y, t1z); t1x /= l1; t1y /= l1; t1z /= l1;
    const t2x = dy * t1z - dz * t1y, t2y = dz * t1x - dx * t1z, t2z = dx * t1y - dy * t1x;
    const R = this.R;
    const hx0 = T.height(dx - t1x * e, dy - t1y * e, dz - t1z * e), hx1 = T.height(dx + t1x * e, dy + t1y * e, dz + t1z * e);
    const hz0 = T.height(dx - t2x * e, dy - t2y * e, dz - t2z * e), hz1 = T.height(dx + t2x * e, dy + t2y * e, dz + t2z * e);
    // surface points: P = dir*(R+h); tangent vectors
    const px1 = (dx + t1x * e) * (R + hx1) - (dx - t1x * e) * (R + hx0), py1 = (dy + t1y * e) * (R + hx1) - (dy - t1y * e) * (R + hx0), pz1 = (dz + t1z * e) * (R + hx1) - (dz - t1z * e) * (R + hx0);
    const px2 = (dx + t2x * e) * (R + hz1) - (dx - t2x * e) * (R + hz0), py2 = (dy + t2y * e) * (R + hz1) - (dy - t2y * e) * (R + hz0), pz2 = (dz + t2z * e) * (R + hz1) - (dz - t2z * e) * (R + hz0);
    let nx = py1 * pz2 - pz1 * py2, ny = pz1 * px2 - px1 * pz2, nz = px1 * py2 - py1 * px2;
    const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
    if (nx * dx + ny * dy + nz * dz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (!out.normal) out.normal = new THREE.Vector3(); if (!out.up) out.up = new THREE.Vector3();
    out.normal.set(nx, ny, nz).applyQuaternion(b.quat);
    out.up.set(dx, dy, dz).applyQuaternion(b.quat);
    out.biome = T.biome(dx, dy, dz, h).id;
    return out;
  }

  // ------------------------------------------------------------------------------------------------------------- frame
  update(dt, engine) {
    if (this.disposed) return;
    const t0 = this.profile ? performance.now() : 0;
    const f = ++this.frame, b = this.body, R = this.R, T = this.terrain;
    if (this.progReady === false && f > 900) this.progReady = true; // safety: never stay invisible if the compile promise is lost
    // camera in planet-local frame (doubles)
    this._q.copy(b.quat).invert();
    this.camLocal.copy(engine.camPos).sub(b.centerUniv).applyQuaternion(this._q);
    this.camR = this.camLocal.length() || 1;
    this.camDir.copy(this.camLocal).multiplyScalar(1 / this.camR);
    // LOD constants
    const fovRad = (engine.fov * Math.PI) / 180, hpx = engine.height * engine.pixelRatio;
    this.tau = this.tauBase * Math.pow(Math.max(hpx, 360) / 720, 0.6) * (this.qualityK || 1);
    this.focal = hpx / (2 * Math.tan(fovRad / 2));
    const ty = Math.tan(fovRad / 2) * 1.3, tx = ty * (engine.width / engine.height) * 1.1;
    this._tx = tx; this._ty = ty; this._ilx = 1 / Math.sqrt(1 + tx * tx); this._ily = 1 / Math.sqrt(1 + ty * ty);
    this._camInv.copy(engine.camQuat).invert();
    const Ro = R + T.minHeight;
    this._th1 = this.camR > Ro ? Math.acos(Ro / this.camR) : 0;
    this._th2 = Math.acos(Ro / (R + T.maxHeight));

    // 1) turn finished jobs into meshes (<= 4 uploads / frame)
    for (let k = 0; k < 4 && this.done.length; k++) {
      const { n, data } = this.done.shift();
      if (n.dead || this.disposed) continue;
      this._makeMesh(n, data);
    }
    // 2) select the cut
    this.needed.length = 0; this.nextShown.length = 0;
    for (const r of this.roots) this._visit(r, engine);
    for (const n of this.shownList) if (n.showFrame !== f && n.shown) { n.shown = false; this.group.remove(n.mesh); }
    const t = this.shownList; this.shownList = this.nextShown; this.nextShown = t;
    // 3) dispatch work, closest first
    this._needCount = 0;
    if (this.needed.length) {
      this.needed.sort((a, b2) => a.pri - b2.pri);
      let cap = this.pool.capacity - this.pool.load;
      for (const n of this.needed) {
        if (n.state !== 0) continue;
        if (cap > 0) { cap--; this._submit(n); } else this._needCount++;
      }
    }
    // 4) evict stale
    if (this.ready.length > this.cacheMax && (f & 15) === 0) this._evict(f);
    this.stats.drawn = this.shownList.length; this.stats.ready = this.ready.length; this.stats.inflight = this.inflight;
    if (this.skyIslands) this.skyIslands.update(dt, engine);
    if (this.profile) { const d = performance.now() - t0; this.stats.updateMs = (this.stats.updateMs || d) * 0.95 + d * 0.05; if (d > (this.stats.updateMaxMs || 0)) this.stats.updateMaxMs = d; }
  }

  sync(engine) {
    engine.rel(this.body.centerUniv, this.group.position);
    this.group.quaternion.copy(this.body.quat);
    bindSharedUniforms(this.material, engine);
    const u = this.material.uniforms;
    this._q.copy(engine.camQuat).invert().multiply(this.body.quat);
    this._m4.makeRotationFromQuaternion(this._q);
    u.uL2V.value.setFromMatrix4(this._m4);
    u.uPix.value = (2 * Math.tan((engine.fov * Math.PI) / 360)) / (engine.height * engine.pixelRatio);
    if (this.skyIslands) this.skyIslands.sync(engine);
  }

  dispose() {
    this.disposed = true;
    if (this._offQ) this._offQ();
    if (this.skyIslands) { this.skyIslands.dispose(); this.skyIslands = null; }
    const kill = (n) => { n.dead = true; if (n.mesh) { n.mesh.geometry.dispose(); n.mesh = null; } if (n.children) for (const c of n.children) kill(c); };
    for (const r of this.roots) kill(r);
    this.engine.scene.remove(this.group);
    if (this._compiling) { // never dispose the material while compileAsync is still polling it (intermittent 'isReady' TypeError)
      this._matDisposePending = true;
      setTimeout(() => { if (this._matDisposePending) { this._matDisposePending = false; this.material.dispose(); } }, 4000);
    } else this.material.dispose();
    this.pool.drop(this.pk);
    this.shownList.length = 0; this.ready.length = 0; this.done.length = 0;
  }

  // ------------------------------------------------------------------------------------------------------------- LOD internals
  _visit(n, engine) {
    n.lastUsed = this.frame;
    const b = this.body, v = this._v3;
    // bounding sphere centre in planet-local -> view space
    v.set(n.bx, n.by, n.bz).applyQuaternion(b.quat).add(b.centerUniv).sub(engine.camPos).applyQuaternion(this._camInv);
    const rad = n.bR;
    // horizon cull
    const cosT = n.dx * this.camDir.x + n.dy * this.camDir.y + n.dz * this.camDir.z;
    const theta = Math.acos(cosT > 1 ? 1 : cosT < -1 ? -1 : cosT);
    if (theta - Math.min(3.2, (rad * 1.0) / this.R) > this._th1 + this._th2 + 0.03) return;
    // frustum cull (used only to forbid refinement; three culls drawing)
    const x = v.x, y = v.y, z = v.z;
    const inView = !((-x - this._tx * z) * this._ilx < -rad || (x - this._tx * z) * this._ilx < -rad || (-y - this._ty * z) * this._ily < -rad || (y - this._ty * z) * this._ily < -rad);
    const dist = Math.max(Math.sqrt(x * x + y * y + z * z) - rad, 0);
    n.pri = dist;
    let split = false;
    if (inView && n.level < this.maxLevel) {
      const spacing = n.size / GRID;
      // grazing-angle foreshortening: a ground quad seen edge-on is compressed along the view ray, so near the horizon far fewer segments are needed
      const cl = this.camLocal, wx = n.bx - cl.x, wy = n.by - cl.y, wz = n.bz - cl.z;
      const wl = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
      let facing = (wx * n.dx + wy * n.dy + wz * n.dz) / wl; if (facing < 0) facing = -facing;
      split = (spacing * this.focal * (0.55 + 0.45 * facing)) / Math.max(dist, 1e-3) > this.tau;
    }
    if (split) {
      if (!n.children) {
        n.children = [];
        for (let c = 0; c < 4; c++) n.children.push(new Node(this, n, n.face, n.level + 1, n.ix * 2 + (c & 1), n.iy * 2 + (c >> 1)));
      }
      let all = true;
      for (const c of n.children) {
        c.lastUsed = this.frame;
        if (c.state !== 2) { all = false; if (c.state === 0) { this._pri(c, engine); this.needed.push(c); } }
      }
      if (all) { for (const c of n.children) this._visit(c, engine); return; }
    }
    if (n.state !== 2) { if (n.state === 0) { this._pri(n, engine); this.needed.push(n); } return; }
    this._show(n);
  }
  _pri(c, engine) { // distance priority for not-yet-built nodes (from the estimated centre)
    const v = this._v2.set(c.bx, c.by, c.bz).sub(this.camLocal);
    c.pri = Math.max(v.length() - c.bR, 0);
  }
  _show(n) {
    if (this.progReady === false) return; // program still compiling: draw nothing (no stall)
    n.showFrame = this.frame;
    if (!n.shown) { n.shown = true; this.group.add(n.mesh); }
    this.nextShown.push(n);
  }
  _submit(n) {
    n.state = 1; this.inflight++;
    this.pool.submit({ pk: this.pk, desc: this.desc, face: n.face, level: n.level, ix: n.ix, iy: n.iy }, (data) => { this.inflight--; this.done.push({ n, data }); });
  }
  _makeMesh(n, d) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3));
    g.setAttribute('aEnv', new THREE.BufferAttribute(d.env, 4));
    g.setIndex(SHARED_INDEX);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.bs[0], d.bs[1], d.bs[2]), d.bs[3]);
    const mesh = new THREE.Mesh(g, this.material);
    const [ox, oy, oz] = d.origin;
    mesh.position.set(ox, oy, oz); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    const mx = ((ox % 4096) + 4096) % 4096, my = ((oy % 4096) + 4096) % 4096, mz = ((oz % 4096) + 4096) % 4096;
    mesh.onBeforeRender = (r, s, c, geo, mat) => { const u = mat.uniforms; u.uOrigin.value.set(ox, oy, oz); u.uOffA.value.set(mx, my, mz); mat.uniformsNeedUpdate = true; };
    n.mesh = mesh; n.state = 2;
    n.bx = ox + d.bs[0]; n.by = oy + d.bs[1]; n.bz = oz + d.bs[2]; n.bR = d.bs[3];
    n.hMid = (d.hMin + d.hMax) * 0.5; n.hHalf = (d.hMax - d.hMin) * 0.5;
    this.ready.push(n);
  }
  _evict(f) {
    const old = this.ready.filter((n) => f - n.lastUsed > 90 && !n.shown).sort((a, b) => a.lastUsed - b.lastUsed);
    let drop = this.ready.length - Math.floor(this.cacheMax * 0.8);
    for (const n of old) {
      if (drop <= 0) break;
      if (n.children) continue; // evict leaves first; parents follow on later passes
      n.mesh.geometry.dispose(); n.mesh = null; n.state = 0;
      if (n.parent) n.parent.children = n.parent.children.some((c) => c !== n && c.state === 2) ? n.parent.children : null;
      drop--;
    }
    this.ready = this.ready.filter((n) => n.state === 2);
  }
}
