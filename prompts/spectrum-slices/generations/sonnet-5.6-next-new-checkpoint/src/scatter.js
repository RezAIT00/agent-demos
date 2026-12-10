// ───────────────────────── instance placement and level of detail ─────────────────────────
const ASSETS = {};          // name -> { lods: [BufferGeometry], dist: [max distance per lod], shadow: lod count casting }
function defAsset(name, geos, dist, shadow = 1) {
  ASSETS[name] = { name, lods: geos.map((g) => g.build()), dist, shadow, tris: geos.map((g) => g.tris), anchor: geos[0].anchor || null };
}
const STRIDE = 19;          // matrix (16) + tint (3)

// camera path samples, so nothing tall is ever planted where the lens flies
const CAM_SAMPLES = (() => {
  const a = [];
  for (let i = 0; i < 1600; i++) { const p = CAM(i / 40).pos; a.push(p); }
  return a;
})();
function clearOfCamera(x, z, topY, radius) {
  for (let i = 0; i < CAM_SAMPLES.length; i++) {
    const p = CAM_SAMPLES[i];
    const dx = p[0] - x, dz = p[2] - z;
    const rr = radius + 3.5;
    if (dx * dx + dz * dz < rr * rr && p[1] < topY + 2.5) return false;
  }
  return true;
}

const _mm = new THREE.Matrix4();
function packInstance(arr, x, y, z, rot, sx, sy, sz, col, tiltX = 0, tiltZ = 0) {
  _e.set(tiltX, rot, tiltZ, 'YXZ');
  _q.setFromEuler(_e);
  _mm.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  const e = _mm.elements;
  for (let i = 0; i < 16; i++) arr.push(e[i]);
  arr.push(col ? col[0] : 1, col ? col[1] : 1, col ? col[2] : 1);
}

class Scatter {
  constructor(scene, material, depthMaterial) {
    this.scene = scene; this.material = material; this.depthMaterial = depthMaterial;
    this.cells = new Map();         // static cells: key -> {x,y,z,r, lists: {asset: array}}
    this.detail = [];               // detail layer definitions
    this.cache = new Map();         // detail cells
    this.pools = new Map();         // asset|lod -> pool
    this.placed = 0;
  }
  // static instance at local land coordinates
  add(land, name, u, v, opt = {}) {
    const [x, z] = world(land, u, v);
    const y = (opt.y !== undefined ? opt.y : heightAt(land, u, v)) + (opt.dy || 0);
    this.addWorld(name, x, y, z, opt);
  }
  addWorld(name, x, y, z, opt = {}) {
    const C = 90;
    const ix = Math.floor(x / C), iz = Math.floor(z / C);
    const key = ix * 100003 + iz;
    let c = this.cells.get(key);
    if (!c) { c = { x: (ix + 0.5) * C, z: (iz + 0.5) * C, ymin: 1e9, ymax: -1e9, lists: new Map(), r: C * 0.75 + 25 }; this.cells.set(key, c); }
    let l = c.lists.get(name);
    if (!l) { l = []; c.lists.set(name, l); }
    const s = opt.s !== undefined ? opt.s : 1;
    packInstance(l, x, y, z, opt.rot || 0, s * (opt.sx || 1), s * (opt.sy || 1), s * (opt.sz || 1), opt.col, opt.tx || 0, opt.tz || 0);
    c.ymin = Math.min(c.ymin, y); c.ymax = Math.max(c.ymax, y);
    this.placed++;
  }
  // layer generated around the camera: gen(r, u0, v0, size, emit)
  addDetail(land, size, range, gen) { this.detail.push({ id: this.detail.length, land, size, range, gen }); }

  detailCell(layer, iu, iv) {
    const key = `${layer.id}:${iu}:${iv}`;
    let c = this.cache.get(key);
    if (c) return c;
    const r = rng(Math.floor(hash2i(iu, iv, layer.id * 31 + 7) * 4294967296));
    const lists = new Map();
    const land = layer.land;
    let ymin = 1e9, ymax = -1e9;
    const emit = (name, u, v, opt = {}) => {
      if (Math.abs(u) > halfWidth(land, v) - (opt.margin !== undefined ? opt.margin : 0.4)) return;
      if (v < R_TIP + 5 || v > R_END) return;
      const [x, z] = world(land, u, v);
      const y = (opt.y !== undefined ? opt.y : heightAt(land, u, v)) + (opt.dy || 0);
      let l = lists.get(name);
      if (!l) { l = []; lists.set(name, l); }
      const s = opt.s !== undefined ? opt.s : 1;
      packInstance(l, x, y, z, opt.rot || 0, s * (opt.sx || 1), s * (opt.sy || 1), s * (opt.sz || 1), opt.col, opt.tx || 0, opt.tz || 0);
      ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
    };
    const S = layer.size;
    layer.gen(r, iu * S, iv * S, S, emit, land);
    c = { lists, ymin, ymax };
    this.cache.set(key, c);
    if (this.cache.size > 9000) { const first = this.cache.keys().next().value; this.cache.delete(first); }
    return c;
  }

  pool(name, lod) {
    const key = name + '|' + lod;
    let p = this.pools.get(key);
    if (!p) { p = { name, lod, data: new Float32Array(STRIDE * 256), n: 0, mesh: null, cap: 0 }; this.pools.set(key, p); }
    return p;
  }
  push(name, lod, list, from) {
    const p = this.pool(name, lod);
    if ((p.n + 1) * STRIDE > p.data.length) { const d = new Float32Array(p.data.length * 2); d.set(p.data); p.data = d; }
    const d = p.data, o = p.n * STRIDE;
    for (let i = 0; i < STRIDE; i++) d[o + i] = list[from + i];
    p.n++;
  }
  pushAll(name, lod, list) {
    const p = this.pool(name, lod);
    const need = p.n * STRIDE + list.length;
    if (need > p.data.length) { let len = p.data.length; while (len < need) len *= 2; const d = new Float32Array(len); d.set(p.data); p.data = d; }
    p.data.set(list, p.n * STRIDE);
    p.n += list.length / STRIDE;
  }

  // choose what to draw for this camera. jitter dithers the LOD boundaries across sub-frames.
  update(camPos, frustum, jitter, farScale = 1) {
    for (const p of this.pools.values()) p.n = 0;
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    const sphere = new THREE.Sphere();
    const jit = 1 + (jitter - 0.5) * 0.16;
    // the live view swaps to the lighter models sooner than the film does
    const sw = jit * (this.lod || 1);
    for (const c of this.cells.values()) {
      const my = (c.ymin + c.ymax) / 2;
      const dx = c.x - cx, dz = c.z - cz, dy = my - cy;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const rad = c.r + (c.ymax - c.ymin) / 2;
      sphere.center.set(c.x, my, c.z); sphere.radius = rad;
      const nearAll = d < rad + 110;
      if (!nearAll && !frustum.intersectsSphere(sphere)) continue;
      for (const [name, list] of c.lists) {
        const a = ASSETS[name];
        const D = a.dist;
        const maxD = D[D.length - 1] * farScale;
        if (d - rad > maxD) continue;
        // whole cell in one level?
        let lo = 0; while (lo < D.length - 1 && d - rad > D[lo] * sw) lo++;
        let hi = 0; while (hi < D.length - 1 && d + rad > D[hi] * sw) hi++;
        if (lo === hi && d + rad < maxD) { this.pushAll(name, lo, list); continue; }
        for (let k = 0; k < list.length; k += STRIDE) {
          const ex = list[k + 12] - cx, ey = list[k + 13] - cy, ez = list[k + 14] - cz;
          const dd = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (dd > maxD * jit) continue;
          let l = 0; while (l < D.length - 1 && dd > D[l] * sw) l++;
          this.push(name, l, list, k);
        }
      }
    }
    // detail layers
    for (const layer of this.detail) {
      const land = layer.land, S = layer.size, R = layer.range[1];
      const [cu, cv] = toLocal(land, cx, cz);
      const v0 = Math.max(R_TIP, cv - R - S), v1 = Math.min(R_END, cv + R + S);
      for (let iv = Math.floor(v0 / S); iv * S < v1; iv++) {
        const vm = (iv + 0.5) * S;
        const hw = halfWidth(land, vm);
        const u0 = Math.max(-hw - S, cu - R - S), u1 = Math.min(hw + S, cu + R + S);
        for (let iu = Math.floor(u0 / S); iu * S < u1; iu++) {
          const um = (iu + 0.5) * S;
          if (um + S / 2 < -hw || um - S / 2 > hw) continue;
          const [x, z] = world(land, um, vm);
          const dx = x - cx, dz = z - cz;
          const gy = 6;
          const d = Math.sqrt(dx * dx + dz * dz + (cy - gy) * (cy - gy));
          if (d - S > R * jit || d + S < layer.range[0] * jit) continue;
          sphere.center.set(x, gy, z); sphere.radius = S * 0.8 + 22;
          if (d > 60 && !frustum.intersectsSphere(sphere)) continue;
          const cell = this.detailCell(layer, iu, iv);
          for (const [name, list] of cell.lists) {
            const a = ASSETS[name], D = a.dist;
            for (let k = 0; k < list.length; k += STRIDE) {
              const ex = list[k + 12] - cx, ey = list[k + 13] - cy, ez = list[k + 14] - cz;
              const dd = Math.sqrt(ex * ex + ey * ey + ez * ez);
              if (dd > R * jit || dd < layer.range[0] * jit) continue;
              let l = 0; while (l < D.length - 1 && dd > D[l] * sw) l++;
              if (dd > D[D.length - 1] * jit) continue;
              this.push(name, l, list, k);
            }
          }
        }
      }
    }
    this.commit();
  }
  commit() {
    for (const p of this.pools.values()) {
      if (p.n > p.cap) {
        if (p.mesh) { this.scene.remove(p.mesh); p.mesh.dispose(); }
        p.cap = Math.ceil(p.n * 1.4) + 32;
        const geo = ASSETS[p.name].lods[p.lod];
        const m = new THREE.InstancedMesh(geo, this.material, p.cap);
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.cap * 3), 3);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.instanceColor.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.userData.depthMat = this.depthMaterial;
        m.userData.shadow = p.lod < ASSETS[p.name].shadow;
        // fixed draw order, so a frame never depends on which frames came before it
        m.renderOrder = Object.keys(ASSETS).indexOf(p.name) * 8 + p.lod;
        this.scene.add(m);
        p.mesh = m;
      }
      const m = p.mesh;
      if (!m) continue;
      m.count = p.n;
      m.visible = p.n > 0;
      if (!p.n) continue;
      const M = m.instanceMatrix.array, C = m.instanceColor.array, d = p.data;
      for (let i = 0; i < p.n; i++) {
        const o = i * STRIDE, o16 = i * 16;
        for (let k = 0; k < 16; k++) M[o16 + k] = d[o + k];
        C[i * 3] = d[o + 16]; C[i * 3 + 1] = d[o + 17]; C[i * 3 + 2] = d[o + 18];
      }
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, p.n * 16); m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, p.n * 3); m.instanceColor.needsUpdate = true;
    }
  }
}
