// ---------------------------------------------------------------- world container
const CELL = 46;
// detail classes: 0 structure (never distance-culled), 1 medium, 2 fine, 3 tiny
const DETAIL_DIST = [Infinity, 290, 128, 66];

class Bucket {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.mat = []; this.uv = []; this.idx = []; this.n = 0; this.extra = null; this.parts = []; this.verts = 0; this.tris = 0; }
}

class World {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = true;
    this.buckets = new Map();
    this.instances = new Map();
    this.casters = [];
    this.nonCasters = [];
    this.culled = [];
    this.lods = [];
    this.colliders = [];
    this.dynamicColliders = [];
    this.hash = new Map();
    this.holes = [];
    this.floorPoly = null;
    this.pavingSegs = [];
    this.lights = [];
    this.interiors = [];
    this.shadowVersion = 0;
    this.updaters = [];
    this.minimap = { walls: [], buildings: [], water: [], paths: [], labels: [], towers: [] };
    this.interactables = [];
    this.tris = 0;
    this.census = new Map();
    this._mat = new THREE.Matrix4(); this._nm = new THREE.Matrix3(); this._v = V3();
  }

  // ---------------------------------------------------------- static geometry
  // add(geometry, matrix, {layer, tint:[r,g,b], ao, detail, cast, material, extra})
  add(geom, matrix, o = {}) {
    const material = o.material || sharedSurface();
    const detail = o.detail || 0;
    const cast = o.cast !== false;
    const pos = geom.attributes.position;
    let nrm = geom.attributes.normal;
    if (!nrm) { geom.computeVertexNormals(); nrm = geom.attributes.normal; }
    const m = matrix || this._mat.identity();
    // choose the cell from the transformed bounding-box centre
    if (!geom.boundingBox) geom.computeBoundingBox();
    const bb = geom.boundingBox;
    const c = this._v.addVectors(bb.min, bb.max).multiplyScalar(0.5).applyMatrix4(m);
    const cellSize = detail === 0 ? CELL * 2.4 : detail === 1 ? CELL * 1.7 : CELL;
    const key = `${o.group || ''}|${Math.floor(c.x / cellSize)},${Math.floor(c.z / cellSize)}|${detail}|${cast ? 1 : 0}|${material.id}`;
    let b = this.buckets.get(key);
    if (!b) { b = new Bucket(); b.material = material; b.detail = detail; b.cast = cast; b.opts = o; this.buckets.set(key, b); b.censusName = 'merged:' + (o.group || 'misc') + ':d' + detail; }
    this._nm.getNormalMatrix(m);
    const e = m.elements, ne = this._nm.elements;
    const base = b.verts;
    const count = pos.count;
    const layer = o.layer ?? L.ASHLAR, ao = o.ao ?? 1;
    const tint = o.tint || [1, 1, 1];
    const P = pos.array, N = nrm.array, S = pos.isInterleavedBufferAttribute;
    const srcCol = (o.useColor || o.keepMat) && geom.attributes.color ? geom.attributes.color : null;
    const srcMat = o.keepMat ? geom.attributes.aMat : null;
    const srcAO = geom.attributes.bakedAO || null;
    const uv = geom.attributes.uv;
    for (let i = 0; i < count; i++) {
      const x = S ? pos.getX(i) : P[i * 3], y = S ? pos.getY(i) : P[i * 3 + 1], z = S ? pos.getZ(i) : P[i * 3 + 2];
      b.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      let tx = ne[0] * nx + ne[3] * ny + ne[6] * nz, ty = ne[1] * nx + ne[4] * ny + ne[7] * nz, tz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
      const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      b.nrm.push(tx / l, ty / l, tz / l);
      if (srcCol) b.col.push(srcCol.getX(i) * tint[0], srcCol.getY(i) * tint[1], srcCol.getZ(i) * tint[2]);
      else b.col.push(tint[0], tint[1], tint[2]);
      if (srcMat) b.mat.push(srcMat.getX(i), srcMat.getY(i) * ao);
      else b.mat.push(layer, srcAO ? ao * srcAO.getX(i) : ao);
      if (uv) b.uv.push(uv.getX(i), uv.getY(i)); else b.uv.push(0, 0);
    }
    if (o.extra) {
      if (!b.extra) b.extra = {};
      for (const [name, data] of Object.entries(o.extra)) {
        const arr = b.extra[name] || (b.extra[name] = { size: data.size, data: [] });
        if (data.perVertex) for (let i = 0; i < count * data.size; i++) arr.data.push(data.perVertex[i]);
        else for (let i = 0; i < count; i++) for (let k = 0; k < data.size; k++) arr.data.push(data.value[k]);
      }
    }
    const flip = m.determinant() < 0;
    const idx = geom.index;
    if (idx) {
      const a = idx.array;
      for (let i = 0; i < idx.count; i += 3) b.idx.push(base + a[i], base + a[i + (flip ? 2 : 1)], base + a[i + (flip ? 1 : 2)]);
    } else {
      for (let i = 0; i < count; i += 3) b.idx.push(base + i, base + i + (flip ? 2 : 1), base + i + (flip ? 1 : 2));
    }
    b.verts += count;
    return b;
  }

  // ---------------------------------------------------------- instanced repeats
  // inst(key, geometry, matrix, {layer, color:[r,g,b], detail, cast, material, ao, far})
  inst(name, geom, matrix, o = {}) {
    const material = o.material || sharedSurface();
    const detail = o.detail ?? 1;
    const p = this._v.setFromMatrixPosition(matrix);
    const cs = detail >= 3 ? CELL : detail === 2 ? CELL * 1.5 : CELL * 3.1;
    const key = `${name}|${Math.floor(p.x / cs)},${Math.floor(p.z / cs)}|${detail}|${o.layer ?? L.ASHLAR}|${material.id}|${o.cast === false ? 0 : 1}|${o.far || 0}`;
    let g = this.instances.get(key);
    if (!g) { g = { name, geom, material, detail, o, matrices: [], colors: [] }; this.instances.set(key, g); }
    g.matrices.push(matrix.clone());
    const c = o.color || [1, 1, 1];
    g.colors.push(c[0], c[1], c[2]);
  }

  // a standalone mesh (moving parts, terrain): geometry gets the surface attributes
  mesh(geom, o = {}) {
    prepareGeometry(geom, o);
    const material = o.material || sharedSurface();
    const mesh = new THREE.Mesh(geom, material);
    if (o.matrix) { mesh.applyMatrix4(o.matrix); }
    (o.parent || this.scene).add(mesh);
    this.register(mesh, o);
    return mesh;
  }

  register(mesh, o = {}) {
    const cast = o.cast !== false && !!mesh.material.userData.depth;
    mesh.userData.maxCascade = o.maxCascade ?? 3;
    mesh.userData.noPointShadow = !!o.noPointShadow;
    mesh.userData.noWindowShadow = !!o.noWindowShadow;
    (cast ? this.casters : this.nonCasters).push(mesh);
  }

  finalize() {
    for (const b of this.buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setAttribute('aMat', new THREE.Float32BufferAttribute(b.mat, 2));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      if (b.extra) for (const [name, a] of Object.entries(b.extra)) g.setAttribute(name, new THREE.Float32BufferAttribute(a.data, a.size));
      g.setIndex(b.verts > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, b.material);
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.register(mesh, { cast: b.cast, maxCascade: b.detail >= 3 ? 0 : b.detail === 2 ? 1 : b.detail === 1 ? 2 : 3, noPointShadow: false, noWindowShadow: b.material.userData.isGlass });
      mesh.userData.worldSphere = g.boundingSphere.clone();
      if (b.detail > 0) this.culled.push({ mesh, sphere: mesh.userData.worldSphere, dist: DETAIL_DIST[b.detail] });
      this.tris += b.idx.length / 3;
      this.census.set(b.censusName, (this.census.get(b.censusName) || 0) + b.idx.length / 3);
      b.pos = b.nrm = b.col = b.mat = b.uv = b.idx = null;
    }
    this.buckets.clear();
    for (const it of this.instances.values()) {
      const src = it.geom;
      const g = new THREE.BufferGeometry();
      for (const name of Object.keys(src.attributes)) g.setAttribute(name, src.attributes[name]);
      if (src.index) g.setIndex(src.index);
      prepareGeometry(g, it.o);
      const n = it.matrices.length;
      const mesh = new THREE.InstancedMesh(g, it.material, n);
      for (let i = 0; i < n; i++) mesh.setMatrixAt(i, it.matrices[i]);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(it.colors), 3);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.register(mesh, { cast: it.o.cast !== false, maxCascade: it.detail >= 3 ? 0 : it.detail === 2 ? 1 : it.detail === 1 ? 2 : 3, noPointShadow: it.detail >= 3 });
      mesh.userData.worldSphere = mesh.boundingSphere.clone();
      if (it.detail > 0 || it.o.far) this.culled.push({ mesh, sphere: mesh.userData.worldSphere, dist: it.o.far || DETAIL_DIST[it.detail] });
      this.tris += ((src.index ? src.index.count : src.attributes.position.count) / 3) * n;
      this.census.set('inst:' + it.name, (this.census.get('inst:' + it.name) || 0) + ((src.index ? src.index.count : src.attributes.position.count) / 3) * n);
    }
    this.instances.clear();
  }

  addLOD(obj, near, far, dist) { this.lods.push({ obj, near, far, dist }); }

  updateVisibility(camera) {
    const p = camera.position;
    // detailBoost: film frames and stills are not on a clock, so they keep small things much further out
    const k = Q.detail * (camera.fov < 35 ? 1.6 : 1) * (this.detailBoost || 1);
    for (const c of this.culled) c.mesh.visible = c.sphere.center.distanceTo(p) - c.sphere.radius < c.dist * k;
    for (const l of this.lods) {
      const d = l.obj.distanceTo(p);
      const useNear = d < l.dist * k;
      l.near.visible = useNear;
      if (l.far) l.far.visible = !useNear;
    }
    for (const u of this.updaters) u(p);
  }

  forceAllVisible() {
    const saved = this.culled.map((c) => c.mesh.visible);
    const lodSaved = this.lods.map((l) => [l.near.visible, l.far ? l.far.visible : false]);
    for (const c of this.culled) c.mesh.visible = true;
    for (const l of this.lods) { l.near.visible = true; if (l.far) l.far.visible = false; }
    return { saved, lodSaved };
  }
  restoreVisible(v) {
    this.culled.forEach((c, i) => { c.mesh.visible = v.saved[i]; });
    this.lods.forEach((l, i) => { l.near.visible = v.lodSaved[i][0]; if (l.far) l.far.visible = v.lodSaved[i][1]; });
  }

  // ---------------------------------------------------------- collision
  _insert(c, minx, minz, maxx, maxz) {
    const S = 6;
    for (let i = Math.floor(minx / S); i <= Math.floor(maxx / S); i++) {
      for (let j = Math.floor(minz / S); j <= Math.floor(maxz / S); j++) {
        const k = i * 4096 + j;
        let a = this.hash.get(k);
        if (!a) this.hash.set(k, (a = []));
        a.push(c);
      }
    }
  }
  // box given by its centre and half extents, rotated by yaw
  box(x, y, z, hx, hy, hz, yaw = 0, surf = 'stone', opts = {}) {
    const c = { t: 0, x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y0: y - hy, y1: y + hy, surf, on: true, tag: opts.tag };
    if (opts.dynamic) { this.dynamicColliders.push(c); return c; }
    const ex = Math.abs(c.c) * hx + Math.abs(c.s) * hz, ez = Math.abs(c.s) * hx + Math.abs(c.c) * hz;
    this.colliders.push(c);
    this._insert(c, x - ex, z - ez, x + ex, z + ez);
    return c;
  }
  // box described by its floor level, in a local frame: frame = {x, y, z, yaw}
  fbox(f, lx, ly, lz, hx, hy, hz, surf, opts, yawAdd = 0) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    return this.box(f.x + c * lx + s * lz, f.y + ly, f.z - s * lx + c * lz, hx, hy, hz, f.yaw + yawAdd, surf, opts);
  }
  cyl(x, z, r, y0, y1, surf = 'stone', opts = {}) {
    const c = { t: 1, x, z, r, y0, y1, surf, on: true, tag: opts.tag };
    this.colliders.push(c);
    this._insert(c, x - r, z - r, x + r, z + r);
    return c;
  }
  // walkable slope: top rises from yA (local -z end) to yB (local +z end)
  ramp(x, z, hx, hz, yaw, y0, yA, yB, surf = 'stone') {
    const c = { t: 2, x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y0, yA, yB, y1: Math.max(yA, yB), surf, on: true };
    const ex = Math.abs(c.c) * hx + Math.abs(c.s) * hz, ez = Math.abs(c.s) * hx + Math.abs(c.c) * hz;
    this.colliders.push(c);
    this._insert(c, x - ex, z - ez, x + ex, z + ez);
    return c;
  }
  // ramp from point a to point b with a given width
  rampAB(a, b, width, surf = 'stone', thickness = 0.8) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    return this.ramp((a.x + b.x) / 2, (a.z + b.z) / 2, width / 2, len / 2, Math.atan2(dx, dz), Math.min(a.y, b.y) - thickness, a.y, b.y, surf);
  }
  // helical stair. angle(a) = atan2(dz, dx); height rises by 'pitch' per turn as angle advances by dir
  spiral(x, z, r0, r1, a0, dir, y0, y1, pitch, surf = 'stone', opts = {}) {
    const c = { t: 3, x, z, r0, r1, a0, dir, y0, y1, pitch, surf, on: true, rail: opts.rail !== false, r0f: opts.r0f, r1f: opts.r1f };
    const R = Math.max(r1, opts.r1max || r1);
    this.colliders.push(c);
    this._insert(c, x - R, z - R, x + R, z + R);
    return c;
  }
  // circular barrier with angular gaps [[a0,a1],...] (radians, atan2(dz,dx))
  ring(x, z, r, th, y0, y1, gaps = [], surf = 'stone') {
    const c = { t: 4, x, z, r, th, y0, y1, gaps, surf, on: true };
    this.colliders.push(c);
    this._insert(c, x - r - th, z - r - th, x + r + th, z + r + th);
    return c;
  }
  hole(x, z, hx, hz, yaw = 0) { this.holes.push({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw) }); }

  near(x, z) {
    const a = this.hash.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    return a || EMPTY;
  }
  onPlateau(x, z) {
    if (!this.floorPoly || !pointInPoly(x, z, this.floorPoly)) return false;
    for (const h of this.holes) {
      const dx = x - h.x, dz = z - h.z;
      if (Math.abs(h.c * dx - h.s * dz) < h.hx && Math.abs(h.s * dx + h.c * dz) < h.hz) return false;
    }
    return true;
  }

  // ---------------------------------------------------------- lights
  light(o) {
    const l = Object.assign({
      id: this.lights.length, kind: 'torch', pos: V3(), color: [1.0, 0.52, 0.18], intensity: 18, radius: 12, flicker: 0.22,
      seed: ihash(this.lights.length, 7, 3) * 100, lit: true, flame: 0, interior: -1, shadow: false, embers: false, power: 1, offset: V3(), group: null, haze: 1,
    }, o);
    l.shadowPos = l.shadowPos || l.pos.clone();
    this.lights.push(l);
    return l;
  }

  interior(x, y, z, hx, hy, hz, yaw = 0, o = {}) {
    const EYE = { cathedral: 1.5, throne: 1.65, undercroft: 1.8, cistern: 2.5, crypt: 2.0, reliquary: 1.7, gate: 1.15, cloister: 1.12, tower: 1.35, guard: 1.35, house: 1.3, chapel: 1.35, vestibule: 1.35, stairS: 1.5, stairN: 1.5, cryptstair: 1.8, secretstair: 1.7 };
    const it = { x, y, z, hx, hy, hz, yaw, sky: o.sky ?? 0.12, haze: o.haze ?? 0.0, warm: o.warm ?? 0.5, feather: o.feather ?? 0.8, name: o.name || '', reverb: o.reverb || null, eye: o.eye ?? EYE[o.name] ?? 1.3 };
    this.interiors.push(it);
    return this.interiors.length - 1;
  }
  writeInteriorUniforms() {
    G.uInteriorCount.value = Math.min(this.interiors.length, MAX_INTERIORS);
    this.interiors.slice(0, MAX_INTERIORS).forEach((it, i) => {
      G.uIntA.value[i].set(it.x, it.y, it.z, Math.cos(it.yaw));
      G.uIntB.value[i].set(it.hx, it.hy, it.hz, Math.sin(it.yaw));
      G.uIntC.value[i].set(it.sky, it.haze, it.warm, it.feather);
    });
  }
  interiorAt(p) {
    let best = { weight: 0, it: null, sky: 1 };
    for (const it of this.interiors) {
      const dx = p.x - it.x, dy = p.y - it.y, dz = p.z - it.z, c = Math.cos(it.yaw), s = Math.sin(it.yaw);
      const m = Math.max(Math.abs(c * dx - s * dz) - it.hx, Math.abs(dy) - it.hy, Math.abs(s * dx + c * dz) - it.hz);
      const w = 1 - smooth(-Math.max(it.feather, 0.6) * 2, 0.4, m);
      if (w > best.weight) best = { weight: w, it, sky: lerp(1, it.sky, w) };
    }
    return best;
  }
}
const EMPTY = [];

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// give any BufferGeometry the attributes the surface shaders expect
function prepareGeometry(g, o = {}) {
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.aMat || o.layer !== undefined) {
    const a = new Float32Array(n * 2);
    const src = g.attributes.bakedAO;
    for (let i = 0; i < n; i++) { a[i * 2] = o.layer ?? L.ASHLAR; a[i * 2 + 1] = (o.ao ?? 1) * (src ? src.getX(i) : 1); }
    g.setAttribute('aMat', new THREE.BufferAttribute(a, 2));
  }
  if (!g.attributes.color) {
    const t = o.tint || [1, 1, 1];
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = t[0]; a[i * 3 + 1] = t[1]; a[i * 3 + 2] = t[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
