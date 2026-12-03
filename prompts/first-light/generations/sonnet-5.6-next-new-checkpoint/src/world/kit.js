// Geometry cache, instancing collector ("Kit") and a flat-shaded mesh builder.
// The whole world is assembled from these so that thousands of parts cost few draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { trs, toV } from './util.js';

const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

// Unit box with chamfered edges (bevel as a fraction of the unit size).
function chamferBox(b) {
  const B = new Builder();
  const h = 0.5;
  const i = h - b;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const axes = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
  ];
  const mk = (a, s, u, w, su, sw, du, dw) => {
    const p = [0, 0, 0];
    p[a] = s * du;
    p[axes[a][1]] = u * su;
    p[axes[a][2]] = w * sw;
    return v(p[0], p[1], p[2]);
  };
  // faces
  for (let a = 0; a < 3; a++) {
    for (const s of [-1, 1]) {
      const c = [mk(a, s, -1, -1, i, i, h), mk(a, s, 1, -1, i, i, h), mk(a, s, 1, 1, i, i, h), mk(a, s, -1, 1, i, i, h)];
      if (s < 0) c.reverse();
      B.quad(c[0], c[1], c[2], c[3]);
    }
  }
  // edge bevels
  for (let a = 0; a < 3; a++) {
    // edges parallel to axis a
    const u = axes[a][1];
    const w = axes[a][2];
    for (const su of [-1, 1]) {
      for (const sw of [-1, 1]) {
        const pt = (t, onU) => {
          const p = [0, 0, 0];
          p[a] = t * i;
          p[u] = su * (onU ? h : i);
          p[w] = sw * (onU ? i : h);
          return v(p[0], p[1], p[2]);
        };
        let c = [pt(-1, true), pt(1, true), pt(1, false), pt(-1, false)];
        if (su * sw > 0) c.reverse();
        B.quad(c[0], c[1], c[2], c[3]);
      }
    }
  }
  // corners
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const a = v(sx * h, sy * i, sz * i);
        const bb = v(sx * i, sy * h, sz * i);
        const c = v(sx * i, sy * i, sz * h);
        if (sx * sy * sz > 0) B.tri(a, bb, c);
        else B.tri(a, c, bb);
      }
    }
  }
  return B.build(false);
}

export const G = {
  box: () => cached('box', () => new THREE.BoxGeometry(1, 1, 1)),
  chamfer: () => cached('chamfer', () => chamferBox(0.08)),
  // radius 1, height 1, axis Y
  cyl: (seg = 10) => cached('cyl' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg, 1, false)),
  tube: (seg = 16) => cached('tube' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg, 1, true)),
  cone: (top = 0.5, seg = 12) => cached(`cone${top}_${seg}`, () => new THREE.CylinderGeometry(top, 1, 1, seg, 1, false)),
  sphere: (w = 16, h = 10) => cached(`sph${w}_${h}`, () => new THREE.SphereGeometry(1, w, h)),
  dome: (w = 20, h = 8) => cached(`dome${w}_${h}`, () => new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, Math.PI / 2)),
  torus: (tube = 0.1, rs = 8, ts = 24) => cached(`tor${tube}_${rs}_${ts}`, () => new THREE.TorusGeometry(1, tube, rs, ts)),
  disc: (seg = 20) => cached('disc' + seg, () => new THREE.CircleGeometry(1, seg)),
  plane: () => cached('plane', () => new THREE.PlaneGeometry(1, 1)),
  rounded: (w, h, d, r, seg = 3) => cached(`rb${w}_${h}_${d}_${r}_${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r)),
};

const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();

export class Kit {
  constructor() {
    this.map = new Map();
    this.stack = [new THREE.Matrix4()];
    this.count = 0;
  }

  // --- transform stack: everything added between push/pop is placed in that frame
  push(matrix) {
    this.stack.push(this.top.clone().multiply(matrix));
    return this;
  }
  at(pos, rot = null) {
    return this.push(trs(pos, null, rot));
  }
  pop() {
    this.stack.pop();
    return this;
  }
  get top() {
    return this.stack[this.stack.length - 1];
  }

  // opts: color (THREE.Color), lamp [shipX, random, appearAt, mode], shadow:false
  add(geometry, material, matrix, opts = null) {
    const key = geometry.uuid + '|' + material.uuid;
    let b = this.map.get(key);
    if (!b) {
      b = { geometry, material, matrices: [], colors: [], lamps: [], hasColor: false, hasLamp: !!material.userData.isLamp };
      this.map.set(key, b);
    }
    const m = this.top.clone().multiply(matrix);
    b.matrices.push(m);
    const color = opts && opts.color;
    if (color) b.hasColor = true;
    b.colors.push(color || null);
    if (b.hasLamp) {
      const l = (opts && opts.lamp) || [null, Math.abs(Math.sin(this.count * 12.9898) * 43758.5453) % 1, 0, 0];
      // ship-space x defaults to the final position of the part
      b.lamps.push([l[0] === null || l[0] === undefined ? m.elements[12] : l[0], l[1], l[2], l[3]]);
    }
    this.count++;
    return this;
  }

  box(material, pos, size, rot = null, opts = null) {
    return this.add(G.box(), material, trs(pos, size, rot), opts);
  }
  chamfer(material, pos, size, rot = null, opts = null) {
    return this.add(G.chamfer(), material, trs(pos, size, rot), opts);
  }
  sphere(material, pos, r, opts = null, w = 16, h = 10) {
    return this.add(G.sphere(w, h), material, trs(pos, [r, r, r]), opts);
  }
  dome(material, pos, r, rot = null, opts = null) {
    return this.add(G.dome(), material, trs(pos, [r, r, r], rot), opts);
  }
  // cylinder from p0 to p1
  beam(material, p0, p1, radius, seg = 8, opts = null, geometry = null) {
    const a = toV(p0);
    const b = toV(p1);
    _d.subVectors(b, a);
    const len = _d.length();
    if (len < 1e-6) return this;
    _d.divideScalar(len);
    _q.setFromUnitVectors(_up, _d);
    _mid.addVectors(a, b).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(_mid, _q, _s.set(radius, len, radius));
    return this.add(geometry || G.cyl(seg), material, m, opts);
  }
  // square-section bar from p0 to p1; `up` orients the section
  bar(material, p0, p1, w, h = w, up = null, opts = null, geometry = null) {
    const a = toV(p0);
    const b = toV(p1);
    _x.subVectors(b, a);
    const len = _x.length();
    if (len < 1e-6) return this;
    _x.divideScalar(len);
    _y.copy(up || _up);
    _y.addScaledVector(_x, -_y.dot(_x));
    if (_y.lengthSq() < 1e-6) _y.set(0, 0, 1).addScaledVector(_x, -_x.z);
    _y.normalize();
    _z.crossVectors(_x, _y);
    const m = new THREE.Matrix4().makeBasis(_x, _y, _z);
    m.scale(_s.set(len, h, w));
    m.setPosition(_mid.addVectors(a, b).multiplyScalar(0.5));
    return this.add(geometry || G.box(), material, m, opts);
  }
  torus(material, pos, radius, tube, rot = null, opts = null, ts = 32) {
    const ratio = Math.round((tube / radius) * 1000) / 1000;
    return this.add(G.torus(ratio, 8, ts), material, trs(pos, [radius, radius, radius], rot), opts);
  }

  // Square lattice truss between two points: 4 chords, frames and diagonals.
  truss(material, p0, p1, size, bay = size * 1.1, chordR = size * 0.07, braceR = size * 0.035, up = null) {
    const a = toV(p0).clone();
    const b = toV(p1).clone();
    const x = new THREE.Vector3().subVectors(b, a);
    const len = x.length();
    x.divideScalar(len);
    const y = new THREE.Vector3().copy(up || _up);
    y.addScaledVector(x, -y.dot(x));
    if (y.lengthSq() < 1e-6) y.set(0, 0, 1).addScaledVector(x, -x.z);
    y.normalize();
    const z = new THREE.Vector3().crossVectors(x, y);
    const h = size / 2;
    const corner = (t, i) => {
      const sy = i === 0 || i === 1 ? 1 : -1;
      const sz = i === 0 || i === 3 ? 1 : -1;
      return a.clone().addScaledVector(x, t).addScaledVector(y, sy * h).addScaledVector(z, sz * h);
    };
    for (let i = 0; i < 4; i++) this.beam(material, corner(0, i), corner(len, i), chordR, 6);
    const n = Math.max(1, Math.round(len / bay));
    const step = len / n;
    for (let k = 0; k <= n; k++) {
      const t = k * step;
      for (let i = 0; i < 4; i++) {
        this.beam(material, corner(t, i), corner(t, (i + 1) % 4), braceR * 1.15, 4);
        if (k < n) {
          const flip = (k + i) % 2 === 0;
          this.beam(material, corner(t, flip ? i : (i + 1) % 4), corner(t + step, flip ? (i + 1) % 4 : i), braceR, 4);
        }
      }
      // gusset nodes
      for (let i = 0; i < 4; i++) this.box(material, corner(t, i), [chordR * 3, chordR * 3, chordR * 3]);
    }
    return this;
  }

  build(parent, { castShadow = true, receiveShadow = true, name = '' } = {}) {
    const meshes = [];
    for (const b of this.map.values()) {
      const n = b.matrices.length;
      let geometry = b.geometry;
      if (b.hasLamp) {
        geometry = geometry.clone();
        const arr = new Float32Array(n * 4);
        b.lamps.forEach((l, i) => arr.set(l, i * 4));
        geometry.setAttribute('aLamp', new THREE.InstancedBufferAttribute(arr, 4));
      }
      const mesh = new THREE.InstancedMesh(geometry, b.material, n);
      for (let i = 0; i < n; i++) mesh.setMatrixAt(i, b.matrices[i]);
      if (b.hasColor) {
        const white = new THREE.Color(1, 1, 1);
        for (let i = 0; i < n; i++) mesh.setColorAt(i, b.colors[i] || white);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      const lit = !b.material.userData.noShadow;
      mesh.castShadow = castShadow && lit;
      mesh.receiveShadow = receiveShadow && lit;
      mesh.name = name;
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.map.clear();
    return meshes;
  }
}

// Non-indexed, flat-shaded geometry builder with per-vertex colour.
export class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.color = new THREE.Color(1, 1, 1);
  }
  tri(a, b, c, color = this.color) {
    const ux = b.x - a.x,
      uy = b.y - a.y,
      uz = b.z - a.z;
    const vx = c.x - a.x,
      vy = c.y - a.y,
      vz = c.z - a.z;
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-10) return this;
    nx /= l;
    ny /= l;
    nz /= l;
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    for (let i = 0; i < 3; i++) this.c.push(color.r, color.g, color.b);
    return this;
  }
  // a,b,c,d counter-clockwise seen from outside
  quad(a, b, c, d, color = this.color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
    return this;
  }
  get empty() {
    return this.p.length === 0;
  }
  build(withColor = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (withColor) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export function mesh(geometry, material, parent, { pos = null, rot = null, scale = null, shadow = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (pos) m.position.copy(toV(pos));
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  const lit = !material.userData?.noShadow;
  m.castShadow = shadow && lit;
  m.receiveShadow = shadow && lit;
  parent.add(m);
  return m;
}
