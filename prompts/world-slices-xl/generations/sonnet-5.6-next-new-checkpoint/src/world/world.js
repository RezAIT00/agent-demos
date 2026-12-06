// The world registry: static geometry cells, instanced sets, animation callbacks,
// camera colliders and the lamp-light map.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { StaticSet, DynamicSet } from './instances.js';
import { propMaterial } from '../render/props.js';
import { G } from '../render/uniforms.js';
import { rotY, bearing, GRID_SIZE, R_OUTER, HALF_ANGLE } from '../config.js';
import { rng } from '../lib/math.js';

const CELL = { geo: 150, detail: 72, micro: 44 };
const RANGE = { geo: Infinity, detail: 520, micro: 170 };
const SHADOW_MASK = { geo: 0b1111, detail: 0b0111, micro: 0b0011 };

export class WedgeCtx {
  constructor(world, i) {
    this.world = world;
    this.i = i;
    this.group = world.wedges[i].group;
    this.dir = world.wedges[i].dir;
    this.rot = rotY(i);
    this.c = Math.cos(this.rot);
    this.s = Math.sin(this.rot);
    this.terrain = world.terrain;
    this.rng = rng(1000 + i * 77);
  }

  h(x, z) {
    return this.terrain.height(this.i, x, z);
  }
  X(x, z) {
    return this.c * x + this.s * z;
  }
  Z(x, z) {
    return -this.s * x + this.c * z;
  }
  // wedge-local point to world space at the current gap
  toWorld(x, y, z, out = new THREE.Vector3()) {
    const off = G.uOffset.value;
    return out.set(this.X(x, z) + this.dir.x * off, y, this.Z(x, z) + this.dir.z * off);
  }

  cell(kind, x, z) {
    const size = CELL[kind];
    const key = `${this.i}|${kind}|${Math.floor(x / size)}|${Math.floor(z / size)}`;
    let g = this.world.cells.get(key);
    if (!g) this.world.cells.set(key, (g = { geo: new Geo(), kind, w: this.i }));
    return g.geo;
  }
  // always visible / visible nearby / visible only close up
  geo(x, z) {
    return this.cell('geo', x, z);
  }
  detail(x, z) {
    return this.cell('detail', x, z);
  }
  micro(x, z) {
    return this.cell('micro', x, z);
  }

  // static instance; y === null drops it on the terrain
  add(set, x, y, z, yaw = 0, scale = 1, tint = null, w = 0, seed = null) {
    const s = this.world.sets.get(set);
    if (!s) throw new Error('unknown instance set ' + set);
    if (y === null) y = this.h(x, z);
    const sx = Array.isArray(scale) ? scale[0] : scale, sy = Array.isArray(scale) ? scale[1] : scale, sz = Array.isArray(scale) ? scale[2] : scale;
    s.add(this.X(x, z), y, this.Z(x, z), yaw + this.rot, sx, sy, sz, seed ?? this.rng(), tint ? tint[0] : 1, tint ? tint[1] : 1, tint ? tint[2] : 1, w);
  }

  clear(x, z, rx, rz = rx, yaw = null, keep = 0) {
    this.terrain.clearGrass(this.i, x, z, rx, rz, yaw, keep);
  }

  // camera colliders: oriented box or cylinder, solid from the ground up to `top`
  block(x, z, hw, hd, yaw, top) {
    this.world.colliders[this.i].push({ x, z, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), top, r: Math.hypot(hw, hd) });
  }
  cyl(x, z, r, top) {
    this.world.colliders[this.i].push({ x, z, r, top, round: true });
  }

  lamp(x, y, z, color, radius = 7, intensity = 1) {
    this.world.lamps.push({ X: this.X(x, z), Z: this.Z(x, z), y, color, radius, intensity });
  }

  // a free-standing mesh (usually animated) living on this wedge
  mesh(geometry, { material = null, shadow = 0b0111, name = '', depth = null, layer = 0, parent = null } = {}) {
    if (geometry.isGeo) geometry = geometry.build();
    const mats = material ? { color: material, depth } : propMaterial();
    const m = new THREE.Mesh(geometry, mats.color);
    m.name = name;
    (parent || this.group).add(m);
    if (shadow && mats.depth) this.world.shadows.register(m, mats.depth, shadow);
    if (layer) m.layers.set(layer);
    return m;
  }

  node(x = 0, y = 0, z = 0, yaw = 0, parent = null) {
    const n = new THREE.Group();
    n.position.set(x, y, z);
    n.rotation.y = yaw;
    n.rotation.order = 'YXZ';
    (parent || this.group).add(n);
    return n;
  }

  on(fn) {
    this.world.updaters.push(fn);
  }
}
Geo.prototype.isGeo = true;

export class World {
  constructor({ renderer, scene, camera, terrain, wedges, shadows, pipeline, reversed }) {
    Object.assign(this, { renderer, scene, camera, terrain, wedges, shadows, pipeline, reversed });
    this.cells = new Map();
    this.sets = new Map();
    this.dynamics = new Map();
    this.updaters = [];
    this.heroes = {};   // moving subjects the flight camera frames: t -> [x, y, z, hx, hz]
    this.colliders = Array.from({ length: 8 }, () => []);
    this.lamps = [];
    this.culled = [];
    this.ctx = Array.from({ length: 8 }, (_, i) => new WedgeCtx(this, i));
    this.frustum = new THREE.Frustum();
    this.matrix = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.view = new THREE.Vector3();
    this.lodScale = 1;
  }

  defineSet(name, levels) {
    if (!this.sets.has(name)) this.sets.set(name, new StaticSet(name, levels));
    return this.sets.get(name);
  }
  defineDynamic(name, levels, capacity) {
    if (!this.dynamics.has(name)) this.dynamics.set(name, new DynamicSet(name, levels, capacity));
    return this.dynamics.get(name);
  }

  finalize() {
    const mats = propMaterial();
    for (const [key, cell] of this.cells) {
      if (!cell.geo.count) continue;
      const geometry = cell.geo.build();
      const mesh = new THREE.Mesh(geometry, mats.color);
      mesh.name = key;
      mesh.matrixAutoUpdate = false;
      this.wedges[cell.w].group.add(mesh);
      this.shadows.register(mesh, mats.depth, SHADOW_MASK[cell.kind]);
      if (cell.kind !== 'geo') this.culled.push({ mesh, w: cell.w, range: RANGE[cell.kind], centre: geometry.boundingSphere.center, radius: geometry.boundingSphere.radius });
    }
    this.cells.clear();
    for (const s of this.sets.values()) s.finalize(this.scene, this.shadows);
    for (const d of this.dynamics.values()) d.finalize(this.scene, this.shadows);
    this.bakeLamps();
    this.terrain.updateGrassTexture();
  }

  bakeLamps() {
    const N = 2048;
    const acc = new Float32Array(N * N * 3);
    const base = new Float32Array(N * N).fill(-1e9);
    const weight = new Float32Array(N * N);
    const px = GRID_SIZE / N;
    for (const L of this.lamps) {
      const r = L.radius * 1.7;
      const i0 = Math.max(0, Math.floor((L.X - r + GRID_SIZE / 2) / px)), i1 = Math.min(N - 1, Math.ceil((L.X + r + GRID_SIZE / 2) / px));
      const j0 = Math.max(0, Math.floor((L.Z - r + GRID_SIZE / 2) / px)), j1 = Math.min(N - 1, Math.ceil((L.Z + r + GRID_SIZE / 2) / px));
      for (let j = j0; j <= j1; j++) {
        const Z = (j + 0.5) * px - GRID_SIZE / 2;
        for (let i = i0; i <= i1; i++) {
          const X = (i + 0.5) * px - GRID_SIZE / 2;
          const d = Math.hypot(X - L.X, Z - L.Z) / L.radius;
          if (d > 1.7) continue;
          const k = j * N + i;
          const f = Math.exp(-d * d * 2.4) * L.intensity;
          acc[k * 3] += L.color[0] * f;
          acc[k * 3 + 1] += L.color[1] * f;
          acc[k * 3 + 2] += L.color[2] * f;
          const wgt = f + 1e-4;
          if (wgt > weight[k]) { weight[k] = wgt; base[k] = L.y; }
        }
      }
    }
    const data = new Uint8Array(N * N * 4);
    for (let k = 0; k < N * N; k++) {
      data[k * 4] = Math.min(255, Math.sqrt(Math.min(1, acc[k * 3])) * 255);
      data[k * 4 + 1] = Math.min(255, Math.sqrt(Math.min(1, acc[k * 3 + 1])) * 255);
      data[k * 4 + 2] = Math.min(255, Math.sqrt(Math.min(1, acc[k * 3 + 2])) * 255);
      data[k * 4 + 3] = base[k] > -1e8 ? Math.round(((base[k] + 256) / 512) * 255) : 0;
    }
    const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    G.uLamp.value = tex;
  }

  // disc-space (gap closed) coordinates and sector of a world position
  locate(p) {
    let a = Math.atan2(p.x, -p.z);
    let w = Math.round(a / (Math.PI / 4));
    w = ((w % 8) + 8) % 8;
    const off = G.uOffset.value;
    const X = p.x - this.wedges[w].dir.x * off, Z = p.z - this.wedges[w].dir.z * off;
    const ctx = this.ctx[w];
    const x = ctx.c * X - ctx.s * Z, z = ctx.s * X + ctx.c * Z;
    return { w, x, z, X, Z };
  }

  // top of whatever is solid beneath a wedge-local point
  surfaceHeight(w, x, z, margin = 0) {
    let h = this.terrain.height(w, x, z);
    for (const c of this.colliders[w]) {
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz > (c.r + margin) ** 2) continue;
      if (c.round) { h = Math.max(h, c.top); continue; }
      const u = c.c * dx - c.s * dz, v = c.s * dx + c.c * dz;
      if (Math.abs(u) <= c.hw + margin && Math.abs(v) <= c.hd + margin) h = Math.max(h, c.top);
    }
    return h;
  }

  // signed lateral distance to the nearest cut face or rim (positive inside the wedge)
  edgeDistance(x, z) {
    const dFace = x * Math.sin(HALF_ANGLE) - Math.abs(z) * Math.cos(HALF_ANGLE);
    return Math.min(dFace, R_OUTER - Math.hypot(x, z));
  }

  groundDistance(p) {
    const L = this.locate(p);
    const inside = this.edgeDistance(L.x, L.z);
    if (inside > 0) {
      const h = this.terrain.height(L.w, L.x, L.z);
      if (p.y >= h) return p.y - h;
      return Math.max(1, Math.min(inside, h - p.y));
    }
    const above = Math.max(0, p.y - 20);
    return Math.max(2, Math.hypot(inside, above));
  }

  update(t, camera) {
    const offset = G.uOffset.value;
    for (const fn of this.updaters) fn(t, camera, offset);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
    this.frustum.setFromProjectionMatrix(this.matrix, camera.coordinateSystem, camera.reversedDepth);
    const view = camera.position;
    const high = view.y > 520;
    for (const s of this.sets.values()) s.update(view, this.frustum, offset, this.sphere, high);
    // distance-culled static detail
    const local = this.view;
    let w = -1;
    for (const c of this.culled) {
      if (c.w !== w) {
        w = c.w;
        this.wedges[w].group.updateMatrixWorld(true);
        local.copy(view);
        this.wedges[w].group.worldToLocal(local);
      }
      c.mesh.visible = local.distanceTo(c.centre) - c.radius < c.range * this.lodScale;
    }
    this.terrainRenderer.update(view, this.lodScale);
  }

  preRender() {}
}
