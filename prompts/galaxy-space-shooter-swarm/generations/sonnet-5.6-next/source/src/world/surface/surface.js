// B2 surface life - SurfaceSystem: deterministic hashed-cell props around the camera, three distance rings, tile cache, instanced GPU buffers.
// Camera-relative: instance data is stored relative to a per-ring ANCHOR (planet-local doubles); the ring group is placed with engine.rel() in sync().
import * as THREE from 'three';
import { ATMOS_GLSL } from '../atmosphere.js';
import { SOLID_VS, solidFS, HALO_VS, haloFS, SHADOW_VS, SHADOW_FS, BEAM_FS } from './shaders.js';
import { ThrusterDust } from './dust.js';
import { LandmarkLayer } from './landmarks.js';
import { SPECIES, crownFor, TREE_LOOK } from './geo.js';
import { getKit, RING_CFG } from './kits.js';
import { GroundParticles } from './particles.js';
import { TileGen, windFor } from './tilegen.js';
import makeWorker from './surface.worker.js?worker';
import { QPI, clamp, ihash, FACE_N, faceDir, faceAngles } from './util.js';

const _d = { x: 0, y: 0, z: 0 }, _ang = { al: 0, be: 0 };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const IDENT = new THREE.Quaternion();
const PRI = [0, 1, 0, 2];
// near-camera LOD: instances of these species closer than HERO_R (at rebuild time) are drawn with a lod-3 "hero" mesh instead of the mid/far mesh
const HERO_FNS = new Set(['conifer', 'broadleaf', 'boulder', 'crystal', 'palm', 'shrub', 'cactus', 'fungus', 'spire', 'alienTree', 'basalt', 'glowStalk']);
const HERO_R = 72;
function inClear(cl, n, x, y, z) { for (let i = 0; i < n; i++) { const c = cl[i], dx = x - c.x, dy = y - c.y, dz = z - c.z; if (dx * dx + dy * dy + dz * dz < c.r2) return true; } return false; }
const QUALITY = { ultra: 1.0, high: 0.75, medium: 0.5, low: 0.3 };
const LAYER_NEAR_ONLY = 4;   // R0/R1 props only ever exist inside the near depth pass (0.1..600 m): draw them once, not in the mid pass as well

class Ring {
  constructor(sys, idx, cfg, kr) {
    this.sys = sys; this.idx = idx; this.cfg = cfg; this.kr = kr;
    const R = sys.R;
    this.tc = cfg.tile;
    this.NT = Math.max(2, Math.round((Math.PI / 2) * R / cfg.cell / this.tc));
    this.N = this.NT * this.tc;
    this.ca = (Math.PI / 2) / this.N;
    this.tileA = this.ca * this.tc;
    this.cellM = this.ca * R; this.tileM = this.tileA * R;
    this.tiles = new Map(); this.queue = []; this.qi = 0;
    this.active = false; this.dirty = false; this.lastKey = -1; this.lastBuild = -99; this.fresh = 0;
    this.anchor = new THREE.Vector3();
    this.group = new THREE.Group(); this.group.visible = false; this.group.name = 'surface-ring' + idx;
    sys.group.add(this.group);
    this.nearOnly = idx < 2;
    this.U = { uClear: { value: new THREE.Vector4() } };   // landing clearing, anchor-local (shared by all of this ring's materials)
    this.rules = kr.rules;
    this.maxSum = 0; for (const r of this.rules) this.maxSum += r.max;
    // species slots (an entry with n variants expands into n slots)
    this.specs = []; this.entryBase = []; this.built = 0;
    const boxCells = Math.pow((2 * (cfg.radius + 1.2 * this.tileM)) / this.cellM, 2);
    kr.species.forEach((en, ei) => {
      this.entryBase.push(this.specs.length);
      let mx = 0; for (const r of this.rules) if (r.sp === ei) mx += r.max;
      for (let v = 0; v < en.n; v++) this.specs.push({ en, ei, v, cap: Math.min(60000, Math.ceil((boxCells * mx / en.n) * 1.2) + 40) });
    });
    this.slots = new Array(this.specs.length).fill(null);
    this.twins = new Array(this.specs.length).fill(null); this.hasTwins = false; this._twinBuild = false;
    for (const sp of this.specs) { sp.hero = (idx === 1 || idx === 2) && HERO_FNS.has(sp.en.fn) && sp.en.hero !== false; if (sp.hero) this.hasTwins = true; }
  }
  get ready() { return this.built >= this.specs.length; }
  _layer(m) { if (this.nearOnly || this._twinBuild) m.layers.set(LAYER_NEAR_ONLY); return m; }
  /** hero (lod-3) twins are heavier to build: one per frame, only once the camera is within ~4 km of the ground and the normal slots exist */
  buildTwinStep() {
    if (!this.hasTwins || !this.ready) return false;
    for (let i = 0; i < this.specs.length; i++) {
      const sp = this.specs[i];
      if (sp.hero && !this.twins[i]) {
        this._twinBuild = true;
        try { this.twins[i] = this._makeSlot(sp.en, sp.ei, sp.v, Math.min(sp.cap, 420), 3); } finally { this._twinBuild = false; }
        this.dirty = true;
        return true;
      }
    }
    return false;
  }
  twinsLeft() { let n = 0; if (this.hasTwins) for (let i = 0; i < this.specs.length; i++) if (this.specs[i].hero && !this.twins[i]) n++; return n; }

  /** build one species slot (geometry + materials); returns true while more remain. */
  buildStep() {
    if (this.ready) return false;
    const i = this.built, sp = this.specs[i];
    this.slots[i] = this._makeSlot(sp.en, sp.ei, sp.v, sp.cap);
    this.built++;
    return !this.ready;
  }
  _makeSlot(en, ei, v, cap, lodOverride = null) {
    const sys = this.sys, build = SPECIES[en.fn];
    const seed = ihash(sys.seed, this.idx * 31 + ei, v, 77) || 1;
    let { geo, halo } = build(lodOverride != null ? lodOverride : en.lod != null ? en.lod : this.cfg.lod, seed, en.o);
    if (en.mat.noHalo && halo) { halo.dispose(); halo = null; }
    const array = new Float32Array(cap * 12);
    const ib = new THREE.InstancedInterleavedBuffer(array, 12, 1);
    ib.setUsage(THREE.DynamicDrawUsage);
    const aPos = new THREE.InterleavedBufferAttribute(ib, 4, 0), aQuat = new THREE.InterleavedBufferAttribute(ib, 4, 4), aData = new THREE.InterleavedBufferAttribute(ib, 4, 8);
    const rad = this.cfg.radius * 1.2 + this.tileM * 2;
    const attach = (g) => { g.setAttribute('iPos', aPos); g.setAttribute('iQuat', aQuat); g.setAttribute('iData', aData); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rad); g.boundingBox = null; };
    attach(geo);
    let ext = 0; { const pa = geo.attributes.position.array; for (let i = 0; i < pa.length; i += 3) ext = Math.max(ext, Math.hypot(pa[i], pa[i + 1], pa[i + 2])); }
    if (halo) { const pa = halo.attributes.position.array, ra = halo.attributes.aRad.array; for (let i = 0; i < ra.length; i++) ext = Math.max(ext, Math.hypot(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]) + Math.abs(ra[i])); }
    const mat = sys.makeMaterial({ ...(TREE_LOOK[en.fn] || {}), crown: crownFor(en.fn, en.o), ...en.mat }, this.cfg, false, ext * 1.15, this.U);
    const mesh = this._layer(new THREE.Mesh(geo, mat)); mesh.visible = false; mesh.name = en.fn + v;
    this.group.add(mesh);
    // shadow caster params from the geometry (height, lateral radius)
    let shH = 0, shR = 0; { const pa = geo.attributes.position.array; for (let i = 0; i < pa.length; i += 3) { shH = Math.max(shH, pa[i + 1]); shR = Math.max(shR, Math.hypot(pa[i], pa[i + 2])); } shR *= 0.8; }
    let smesh = null, sgeo = null;
    if (shH >= 1.1 && en.mat.shadow !== false && this.sys.shadows) {
      sgeo = new THREE.InstancedBufferGeometry();
      sgeo.setIndex([0, 1, 2, 0, 2, 3]);
      sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      sgeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
      attach(sgeo);
      smesh = this._layer(new THREE.Mesh(sgeo, sys.makeShadowMaterial(en.mat, this.cfg, ext * 1.15 + shH, shR, shH, this.U))); smesh.visible = false; smesh.renderOrder = 3; smesh.name = en.fn + v + '-shadow';
      this.group.add(smesh);
    }
    let hmesh = null;
    if (halo) {
      attach(halo);
      hmesh = this._layer(new THREE.Mesh(halo, sys.makeMaterial(en.mat, this.cfg, true, ext * 1.15, this.U))); hmesh.visible = false; hmesh.renderOrder = 5; hmesh.name = en.fn + v + '-halo';
      this.group.add(hmesh);
    }
    return { en, ei, geo, halo, ib, array, cap, n: 0, mesh, hmesh, smesh, sgeo };
  }

  deactivate() {
    this.active = false; this.hasAnchor = false; this.group.visible = false; this.queue.length = 0; this.qi = 0; this.lastKey = -1; this.dirty = false;
    for (const s of this.slots) { if (!s) continue; s.n = 0; s.geo.instanceCount = 0; if (s.halo) s.halo.instanceCount = 0; if (s.sgeo) s.sgeo.instanceCount = 0; }
    for (const s of this.twins) if (s) { s.n = 0; s.geo.instanceCount = 0; if (s.halo) s.halo.instanceCount = 0; if (s.sgeo) s.sgeo.instanceCount = 0; }
    this.tiles.clear();   // tile cache is cheap to rebuild and unbounded growth is worse
  }

  camKey(sys) {
    const c = sys.camLocal, il = 1 / sys.camR;
    // dominant-axis face + tile index
    const x = c.x * il, y = c.y * il, z = c.z * il, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    const f = ax >= ay && ax >= az ? (x >= 0 ? 0 : 1) : ay >= az ? (y >= 0 ? 2 : 3) : (z >= 0 ? 4 : 5);
    faceAngles(f, x, y, z, _ang);
    const ti = clamp(Math.floor((_ang.al + QPI) / this.tileA), 0, this.NT - 1), tj = clamp(Math.floor((_ang.be + QPI) / this.tileA), 0, this.NT - 1);
    return (f * this.NT + ti) * this.NT + tj;
  }

  computeWanted(sys) {
    const c = sys.camLocal, r = sys.camR, ux = c.x / r, uy = c.y / r, uz = c.z / r, R = sys.R;
    const want = this.cfg.radius + 1.0 * this.tileM, keep = this.cfg.radius + 2.4 * this.tileM;
    const ext = (want / R) * 1.5, NT = this.NT, tA = this.tileA;
    // drop far tiles
    let removed = false;
    for (const [k, t] of this.tiles) {
      const dot = t.dx * ux + t.dy * uy + t.dz * uz, th = Math.acos(Math.min(1, dot));
      if (th * R > keep) { this.tiles.delete(k); removed = true; }
    }
    let added = false;
    for (let f = 0; f < 6; f++) {
      const n = FACE_N[f];
      if (ux * n[0] + uy * n[1] + uz * n[2] < 0.3) continue;
      faceAngles(f, ux, uy, uz, _ang);
      const a0 = _ang.al - ext, a1 = _ang.al + ext, b0 = _ang.be - ext, b1 = _ang.be + ext;
      if (a1 < -QPI || a0 > QPI || b1 < -QPI || b0 > QPI) continue;
      const ti0 = Math.max(0, Math.floor((a0 + QPI) / tA)), ti1 = Math.min(NT - 1, Math.floor((a1 + QPI) / tA));
      const tj0 = Math.max(0, Math.floor((b0 + QPI) / tA)), tj1 = Math.min(NT - 1, Math.floor((b1 + QPI) / tA));
      for (let ti = ti0; ti <= ti1; ti++) for (let tj = tj0; tj <= tj1; tj++) {
        const key = (f * NT + ti) * NT + tj;
        if (this.tiles.has(key)) continue;
        faceDir(f, -QPI + (ti + 0.5) * tA, -QPI + (tj + 0.5) * tA, _d);
        const dot = _d.x * ux + _d.y * uy + _d.z * uz, th = Math.acos(Math.min(1, dot));
        if (th * R > want) continue;
        this.tiles.set(key, { key, f, ti, tj, ready: false, sent: false, id: 0, sp: null, ox: _d.x * R, oy: _d.y * R, oz: _d.z * R, dx: _d.x, dy: _d.y, dz: _d.z, dist: th * R });
        added = true;
      }
    }
    // rebuild queue (nearest first)
    const q = [];
    for (const t of this.tiles.values()) if (!t.ready) {
      const dot = t.dx * ux + t.dy * uy + t.dz * uz; t.dist = Math.acos(Math.min(1, dot)) * R; q.push(t);
    }
    q.sort((a, b) => a.dist - b.dist);
    this.queue = q; this.qi = 0;
    if (removed || added) this.dirty = true;
  }

  update(sys) {
    const want = this.ready && sys.groundAlt < this.cfg.maxAlt * (this.active ? 1.15 : 1.0);
    if (!want) { if (this.active) this.deactivate(); return; }
    if (!this.active) { this.active = true; this.lastKey = -1; }
    const key = this.camKey(sys);
    if (key !== this.lastKey) { this.lastKey = key; this.computeWanted(sys); }
  }

  /** generate queued tiles until `budget` cost units are spent; returns leftover budget. */
  process(sys, budget) {
    while (budget > 0 && this.qi < this.queue.length) {
      const t = this.queue[this.qi++];
      if (t.ready || !this.tiles.has(t.key)) continue;
      t.sent = true;
      budget -= this.genTile(sys, t);
      this.fresh++; this.dirty = true;
    }
    return budget;
  }

  genTile(sys, t) {
    const r = sys.gen.gen(this.idx, t.f, t.ti, t.tj, t.ox, t.oy, t.oz);
    t.sp = r.sp; t.ready = true;
    return r.units;
  }

  /** worker path: hand queued tiles to the worker pool, nearest first, keeping a small in-flight window. */
  dispatch(sys) {
    while (this.qi < this.queue.length && sys.inflight < sys.maxInflight) {
      const t = this.queue[this.qi++];
      if (t.ready || t.sent || !this.tiles.has(t.key)) continue;
      t.sent = true; t.id = ++sys.jobId;
      sys.send(this.idx, t);
    }
  }

  maybeRebuild(sys) {
    if (!this.dirty && this.hasTwins && this.hasAnchor && sys.camLocal.distanceToSquared(this.anchor) > 484) this.dirty = true;   // re-sort near/far every ~22 m
    if (!this.dirty) return;
    const idle = this.qi >= this.queue.length && sys.inflight === 0;
    if (!idle && sys.frameNo - this.lastBuild < 8) return;
    this.lastBuild = sys.frameNo; this.dirty = false; this.fresh = 0;
    const c = sys.camLocal, ax = c.x, ay = c.y, az = c.z, HR2 = HERO_R * HERO_R;
    this.anchor.set(ax, ay, az);
    const cl = sys.landmarks ? sys.landmarks.clearNear(c, this.cfg.radius + 100) : [], ncl = cl.length;
    for (const s of this.slots) s.n = 0;
    for (const s of this.twins) if (s) s.n = 0;
    for (const t of this.tiles.values()) {
      if (!t.ready) continue;
      const dx = t.ox - ax, dy = t.oy - ay, dz = t.oz - az;
      for (let sI = 0; sI < t.sp.length; sI++) {
        const en = t.sp[sI]; if (!en) continue;
        const slot = this.slots[sI], twin = this.twins[sI], src = en.arr;
        if (twin) {
          for (let i = 0, so = 0; i < en.n; i++, so += 12) {
            const px = src[so] + dx, py = src[so + 1] + dy, pz = src[so + 2] + dz;
            if (ncl && inClear(cl, ncl, px, py, pz)) continue;
            const tg = (px * px + py * py + pz * pz < HR2 && twin.n < twin.cap) ? twin : slot;
            if (tg.n >= tg.cap) continue;
            const dst = tg.array, o = tg.n++ * 12;
            dst[o] = px; dst[o + 1] = py; dst[o + 2] = pz; dst[o + 3] = src[so + 3]; dst[o + 4] = src[so + 4]; dst[o + 5] = src[so + 5]; dst[o + 6] = src[so + 6]; dst[o + 7] = src[so + 7];
            dst[o + 8] = src[so + 8]; dst[o + 9] = src[so + 9]; dst[o + 10] = src[so + 10]; dst[o + 11] = src[so + 11];
          }
          continue;
        }
        if (ncl) {
          const dstf = slot.array;
          for (let i = 0, so = 0; i < en.n && slot.n < slot.cap; i++, so += 12) {
            const px = src[so] + dx, py = src[so + 1] + dy, pz = src[so + 2] + dz;
            if (inClear(cl, ncl, px, py, pz)) continue;
            const o = slot.n++ * 12;
            dstf[o] = px; dstf[o + 1] = py; dstf[o + 2] = pz; dstf[o + 3] = src[so + 3]; dstf[o + 4] = src[so + 4]; dstf[o + 5] = src[so + 5]; dstf[o + 6] = src[so + 6]; dstf[o + 7] = src[so + 7];
            dstf[o + 8] = src[so + 8]; dstf[o + 9] = src[so + 9]; dstf[o + 10] = src[so + 10]; dstf[o + 11] = src[so + 11];
          }
          continue;
        }
        const n = Math.min(en.n, slot.cap - slot.n);
        if (n <= 0) continue;
        const dst = slot.array;
        for (let i = 0, so = 0, o = slot.n * 12; i < n; i++, so += 12, o += 12) {
          dst[o] = src[so] + dx; dst[o + 1] = src[so + 1] + dy; dst[o + 2] = src[so + 2] + dz;
          dst[o + 3] = src[so + 3]; dst[o + 4] = src[so + 4]; dst[o + 5] = src[so + 5]; dst[o + 6] = src[so + 6]; dst[o + 7] = src[so + 7];
          dst[o + 8] = src[so + 8]; dst[o + 9] = src[so + 9]; dst[o + 10] = src[so + 10]; dst[o + 11] = src[so + 11];
        }
        slot.n += n;
      }
    }
    const fin = (s) => {
      s.geo.instanceCount = s.n; s.mesh.visible = s.n > 0;
      if (s.halo) { s.halo.instanceCount = s.n; s.hmesh.visible = s.n > 0; }
      if (s.sgeo) { s.sgeo.instanceCount = s.n; s.smesh.visible = s.n > 0; }
      s.ib.clearUpdateRanges(); if (s.n > 0) s.ib.addUpdateRange(0, s.n * 12);
      s.ib.needsUpdate = true;
    };
    for (const s of this.slots) fin(s);
    for (const s of this.twins) if (s) fin(s);
    this.group.visible = true;
    this.hasAnchor = true;
  }

  pending() { return (this.ready ? 0 : this.specs.length - this.built) + (this.ready && this.sys.groundAlt < 4000 ? this.twinsLeft() : 0) + (this.active ? (this.queue.length - this.qi) + (this.dirty ? 1 : 0) : 0); }

  dispose() {
    for (const s of this.twins) { if (!s) continue; s.geo.dispose(); s.mesh.material.dispose(); if (s.halo) { s.halo.dispose(); s.hmesh.material.dispose(); } if (s.sgeo) { s.sgeo.dispose(); s.smesh.material.dispose(); } }
    for (const s of this.slots) { if (!s) continue; s.geo.dispose(); s.mesh.material.dispose(); if (s.halo) { s.halo.dispose(); s.hmesh.material.dispose(); } if (s.sgeo) { s.sgeo.dispose(); s.smesh.material.dispose(); } }
    this.sys.group.remove(this.group);
  }
}

export class SurfaceSystem {
  constructor(engine, body, opts = {}) {
    this.engine = engine; this.body = body; this.opts = opts;
    const desc = (this.desc = body.desc || {});
    this.R = body.radius || desc.radius || 1e6;
    this.type = desc.type || 'terran';
    this.seed = (desc.seed >>> 0) || 1;
    this.order = 62;
    this.kit = getKit(this.type);
    this.atmos = opts.atmos || null;
    this.group = new THREE.Group(); this.group.name = 'surface';
    engine.scene.add(this.group);
    if (engine.passes && engine.passes[2]) engine.passes[2].layers.enable(LAYER_NEAR_ONLY);
    this.terrain = null; this.planet = null;
    const td = desc.terrain || {};
    this.sea = td.seaLevel == null ? -1e9 : td.seaLevel + 0.8; this.alt0 = td.seaLevel == null ? 0 : td.seaLevel;
    this.density = opts.density != null ? opts.density : (QUALITY[engine.quality] != null ? QUALITY[engine.quality] : 1);
    this.budget = opts.budget || 220;
    this.pass2 = opts.pass2 !== false;
    this.shadows = opts.shadows !== false; this.shadowStrength = opts.shadowStrength != null ? opts.shadowStrength : 1;
    this.frameNo = 0; this.buildRing = -1; this._act = [];
    this.camLocal = new THREE.Vector3(); this.camR = this.R; this.groundAlt = 1e9; this.groundH = 0;
    this.env = { alt: 0, T: 0.5, H: 0.5, S: 0, fert: 0, warm: 0, cold: 0, flat: 1, tl: 1, cl1: 0.5, cl2: 0.5 };
    // wind: planet-local axis, deterministic per planet
    const wd = windFor(this.seed);
    this.windAxis = new THREE.Vector3(...wd.axis);
    this.flow = new THREE.Vector3(wd.flow.x, wd.flow.y, wd.flow.z);
    this.gen = null; this.workers = []; this.inflight = 0; this.jobId = 0; this.maxInflight = 8;
    // shared uniform objects
    this.U = {
      uUpView: { value: new THREE.Vector3(0, 1, 0) }, uWindAxis: { value: this.windAxis },
      uAmbSky: { value: new THREE.Vector3(0.1, 0.1, 0.1) }, uAmbGnd: { value: new THREE.Vector3(0.05, 0.05, 0.05) }, uSunLocal: { value: new THREE.Vector3(0, 1, 0) },
    };
    if (this.atmos && this.atmos.uniforms) Object.assign(this.U, this.atmos.uniforms);
    this.rings = this.kit.rings.map((kr, i) => new Ring(this, i, RING_CFG[i], kr));
    this.particles = opts.particles === false ? null : new GroundParticles(engine, this, this.kit.particles);
    this.mist = opts.particles === false || !this.kit.mist ? null : new GroundParticles(engine, this, this.kit.mist);
    this.stats = { instances: 0, tiles: 0, units: 0 };
    this._offQ = engine.on ? engine.on('quality', () => { const d = QUALITY[engine.quality]; if (d != null && opts.density == null) this.setDensity(d); }) : null;
    // WP-B2b: landing clearing, thruster ground-effect dust, landmarks
    this.clear = { local: new THREE.Vector3(), r: 0, target: 0 };
    this.dust = opts.dust === false ? null : new ThrusterDust(engine, this);
    this.landmarks = opts.landmarks === false ? null : new LandmarkLayer(engine, this);
    this._offs = [];
    if (engine.on) {
      const mine = (e) => !(e && e.body && e.body !== this.body);
      this._offs.push(engine.on('landed', (e) => {
        if (!mine(e)) return;
        const ship = engine.player && engine.player.ship;
        if (ship) { this.clear.local.copy(ship.pos).sub(this.body.centerUniv).applyQuaternion(_q.copy(this.body.quat || IDENT).invert()); this.clear.target = opts.clearRadius || 32; }
        if (this.dust) this.dust.burst('land');
      }));
      this._offs.push(engine.on('takeoff', (e) => { if (!mine(e)) return; this.clear.target = 0; if (this.dust) this.dust.burst('takeoff'); }));
    }
    this._lastBudgetUse = 0;
  }

  makeMaterial(over, ringCfg, halo, extent = 20, ringU = null, variant = 'solid') {
    if (variant === 'halo') halo = true;
    const m = { sway: 0.3, swaySpeed: 1.5, hue: 0.3, toneA: [1, 1, 1], toneB: [1, 1, 1], glow: 1, pulse: 0, spec: 0, gloss: 32, trans: 0, rim: 0, snow: 0, double: false, ao: 0.45, ...over };
    const glsl = this.atmos ? this.atmos.glsl : ATMOS_GLSL;
    const u = {
      ...this.engine.shared, ...this.U,
      uFade: { value: new THREE.Vector2(ringCfg.fade[0], ringCfg.fade[1]) },
      uSwayAmp: { value: m.sway * this.kit.wind.amp * 3.0 }, uSwaySpeed: { value: m.swaySpeed * this.kit.wind.speed / 1.5 },
      uExtent: { value: extent }, uClear: ringU ? ringU.uClear : { value: new THREE.Vector4() }, uShrink: { value: m.shrink != null ? m.shrink : 1 }, uHue: { value: m.hue }, uGlowMul: { value: m.glow }, uPulse: { value: m.pulse },
      uToneA: { value: new THREE.Vector3(...m.toneA) }, uToneB: { value: new THREE.Vector3(...m.toneB) },
      uCrown: { value: this.pass2 && m.crown ? new THREE.Vector4(m.crown.c[0], m.crown.c[1], m.crown.c[2], m.crown.k) : new THREE.Vector4(0, 0, 0, 0) }, uCrownMode: { value: m.crown ? m.crown.mode : 0 },
      uLeaf: { value: this.pass2 ? (m.leaf || 0) : 0 }, uLeafScale: { value: m.leafScale || 2.5 }, uBark: { value: this.pass2 ? (m.bark || 0) : 0 }, uLean: { value: this.pass2 ? (m.lean || 0) : 0 }, uAspect: { value: this.pass2 ? (m.aspect || 0) : 0 },
      uAo: { value: m.ao }, uIrid: { value: m.irid || 0 }, uSpark: { value: m.spark || 0 }, uSpec: { value: m.spec }, uGloss: { value: m.gloss }, uTrans: { value: m.trans }, uRim: { value: m.rim }, uSnow: { value: m.snow },
    };
    if (variant === 'beam') return new THREE.ShaderMaterial({ uniforms: u, vertexShader: SOLID_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    if (halo) {
      return new THREE.ShaderMaterial({ uniforms: u, vertexShader: HALO_VS, fragmentShader: haloFS(glsl), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    }
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: SOLID_VS, fragmentShader: solidFS(glsl), side: m.double ? THREE.DoubleSide : THREE.FrontSide, defines: m.double ? { DOUBLE: '' } : {} });
  }

  /** lazily create the tile generator (sync fallback) and the worker pool the first time a ring needs tiles */
  _ensureGen() {
    if (this.gen) return;
    this.gen = new TileGen(this.terrain, this.desc, this.R, this.density);
    if (this.opts.workers === false || typeof Worker === 'undefined') return;
    try {
      const nw = this.opts.workerCount || 2;
      for (let i = 0; i < nw; i++) {
        const w = makeWorker();
        w.onmessage = (e) => this._onMsg(e.data);
        w.onerror = (e) => { console.error('[surface] worker error', e && e.message); this._disableWorkers(); };
        w.postMessage({ t: 'init', desc: this.desc, R: this.R, density: this.density });
        this.workers.push({ w, inflight: 0 });
      }
    } catch (err) { console.error('[surface] workers unavailable, generating on the main thread:', err); this._disableWorkers(); }
  }
  _disableWorkers() {
    for (const wk of this.workers) { try { wk.w.terminate(); } catch (e) { /* ignore */ } }
    this.workers.length = 0; this.inflight = 0;
    for (const r of this.rings) { for (const t of r.tiles.values()) if (!t.ready) t.sent = false; r.lastKey = -1; }
  }
  send(ringIdx, t) {
    let bi = 0; for (let i = 1; i < this.workers.length; i++) if (this.workers[i].inflight < this.workers[bi].inflight) bi = i;
    const wk = this.workers[bi]; wk.inflight++; this.inflight++;
    wk.w.postMessage({ t: 'tile', id: t.id, ring: ringIdx, key: t.key, w: bi, f: t.f, ti: t.ti, tj: t.tj, ox: t.ox, oy: t.oy, oz: t.oz });
  }
  _onMsg(m) {
    if (m.t === 'tile') {
      const wk = this.workers[m.w]; if (wk) wk.inflight--;
      this.inflight = Math.max(0, this.inflight - 1);
      const ring = this.rings[m.ring], t = ring && ring.tiles.get(m.key);
      if (t && t.id === m.id) { t.sp = m.sp; t.ready = true; ring.dirty = true; }
    } else if (m.t === 'error') { console.error('[surface] worker failed:', m.message); this._disableWorkers(); }
  }

  makeShadowMaterial(over, ringCfg, extent, shR, shH, ringU = null, fadeOv = null) {
    const m = { shadowK: 0.55, ...over };
    const u = {
      ...this.engine.shared, uSunLocal: this.U.uSunLocal,
      uFade: { value: fadeOv ? new THREE.Vector2(fadeOv[0], fadeOv[1]) : new THREE.Vector2(Math.min(ringCfg.fade[0], 380), Math.min(ringCfg.fade[1], 640)) },
      uShR: { value: shR }, uShH: { value: shH }, uShK: { value: m.shadowK * this.shadowStrength }, uExtent: { value: extent },
      uClear: ringU ? ringU.uClear : { value: new THREE.Vector4() },
    };
    return new THREE.ShaderMaterial({
      uniforms: u, vertexShader: SHADOW_VS, fragmentShader: SHADOW_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  }

  /** nearest loaded landmark ('monolith'|'beacon'|'wreck'|'arch'|'ruins'|'spires') to a universe position, or null (landmarks load within ~10.8 km when below ~9.5 km altitude) */
  nearestLandmark(posUniv, type = null) { return this.landmarks ? this.landmarks.nearest(posUniv, type) : null; }

  /** change prop density at runtime (quality presets): drops the tile cache and restarts generation. */
  setDensity(d) {
    if (Math.abs(d - this.density) < 1e-3) return;
    this.density = d;
    for (const wk of this.workers) { try { wk.w.terminate(); } catch (e) { /* ignore */ } }
    this.workers.length = 0; this.inflight = 0; this.gen = null;
    for (const r of this.rings) { r.tiles.clear(); r.queue.length = 0; r.qi = 0; r.lastKey = -1; r.dirty = true; }
  }

  _resolveTerrain() {
    const pl = this.body.parts && this.body.parts.planet;
    const t = this.opts.terrain || (pl && pl.terrain);
    if (t) { this.terrain = t; this.planet = pl || null; }
  }

  update(dt, engine) {
    this.frameNo++;
    if (!this.terrain) this._resolveTerrain();
    if (!this.terrain) return;
    const body = this.body;
    _q.copy(body.quat || IDENT).invert();
    const c = this.camLocal.copy(engine.camPos).sub(body.centerUniv).applyQuaternion(_q);
    const r = (this.camR = c.length());
    if (r < this.R * 0.5) return;
    const il = 1 / r;
    this.groundH = this.terrain.height(c.x * il, c.y * il, c.z * il);
    this.groundAlt = r - this.R - this.groundH;
    if (this.buildRing < 0 || this.rings[this.buildRing].ready) { this.buildRing = -1; for (let i = this.rings.length - 1; i >= 0; i--) if (!this.rings[i].ready) { this.buildRing = i; break; } }
    if (this.buildRing >= 0) this.rings[this.buildRing].buildStep();
    else if (this.groundAlt < 4000) { for (const rg of this.rings) if (rg.buildTwinStep()) break; }
    const P = this.prof; let t0 = P ? performance.now() : 0;
    for (const ring of this.rings) ring.update(this);
    if (P) { const t = performance.now(); P.wanted = (P.wanted || 0) + (t - t0); t0 = t; }
    // budget: nearest ring first but every active ring gets a share
    const act = this._act; act.length = 0;
    for (const q of this.rings) if (q.active) act.push(q);
    if (act.length) {
      if (!this.gen) this._ensureGen();
      // priority rotates 0,1,0,2 (near ring gets half the frames)
      const pri = PRI[this.frameNo & 3];
      let first = null; for (const q of act) if (q.idx === pri) first = q;
      if (this.workers.length) {
        if (first) first.dispatch(this);
        for (const q of act) if (q !== first) q.dispatch(this);
      } else {
        let budget = this.budget * (dt > 0 ? 1 : 12);   // offline/capture steps (dt = 0) may spend much more per call
        if (first) budget = first.process(this, budget);
        for (const q of act) if (q !== first && budget > 0) budget = q.process(this, budget);
      }
    }
    if (P) { const t = performance.now(); P.gen = (P.gen || 0) + (t - t0); t0 = t; }
    for (const ring of act) ring.maybeRebuild(this);
    if (P) { const t = performance.now(); P.rebuild = (P.rebuild || 0) + (t - t0); t0 = t; }
    if (this.particles) this.particles.update(dt, engine, this);
    if (this.mist) this.mist.update(dt, engine, this);
    { const cl = this.clear; if (cl.r !== cl.target) { const d = cl.target - cl.r, st = (d > 0 ? 24 : 8) * dt; cl.r = Math.abs(d) <= st ? cl.target : cl.r + Math.sign(d) * st; } }
    if (this.dust) this.dust.update(dt, engine, this);
    if (this.landmarks) this.landmarks.update(this);
    if (P) { P.n = (P.n || 0) + 1; }
  }

  sync(engine) {
    const body = this.body, ik = _q2.copy(engine.camQuat).invert();
    if (this.camR > 0) {
      _v.copy(this.camLocal).multiplyScalar(1 / this.camR).applyQuaternion(body.quat || IDENT);   // planet up in universe axes
      this.U.uUpView.value.copy(_v).applyQuaternion(ik);
    }
    this.U.uSunLocal.value.copy(engine.sunDirUniv).applyQuaternion(_q2.copy(body.quat || IDENT).invert());
    const sc = engine.sunColor, am = this.kit.amb;
    this.U.uAmbSky.value.set(sc.x * am.sky[0], sc.y * am.sky[1], sc.z * am.sky[2]);
    this.U.uAmbGnd.value.set(sc.x * am.gnd[0], sc.y * am.gnd[1], sc.z * am.gnd[2]);
    let inst = 0;
    for (const ring of this.rings) {
      const vis = ring.active && ring.hasAnchor;
      ring.group.visible = vis;
      if (!vis) continue;
      _v2.copy(ring.anchor).applyQuaternion(body.quat || IDENT).add(body.centerUniv);
      engine.rel(_v2, ring.group.position);
      ring.group.quaternion.copy(body.quat || IDENT);
      const cl = this.clear, cu = ring.U.uClear.value;
      if (cl.r > 0) cu.set(cl.local.x - ring.anchor.x, cl.local.y - ring.anchor.y, cl.local.z - ring.anchor.z, cl.r); else cu.w = 0;
      for (const s of ring.slots) if (s) inst += s.n;
      for (const s of ring.twins) if (s) inst += s.n;
    }
    this.stats.instances = inst;
    if (this.particles) this.particles.sync(engine, this);
    if (this.mist) this.mist.sync(engine, this);
    if (this.dust) this.dust.sync(engine, this);
    if (this.landmarks) this.landmarks.sync(engine, this);
  }

  pending() {
    let n = this.inflight;
    for (const r of this.rings) n += r.pending();
    if (this.landmarks) n += this.landmarks.pending();
    return n;
  }

  dispose() {
    if (this._offQ) this._offQ();
    for (const off of this._offs || []) off();
    for (const wk of this.workers) { try { wk.w.terminate(); } catch (e) { /* ignore */ } }
    this.workers.length = 0;
    for (const r of this.rings) r.dispose();
    if (this.particles) this.particles.dispose();
    if (this.mist) this.mist.dispose();
    if (this.dust) this.dust.dispose();
    if (this.landmarks) this.landmarks.dispose();
    this.engine.scene.remove(this.group);
  }
}
