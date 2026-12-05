// ───────────────────────────────────────────────────────────────────────────
// Instanced objects (plants, props, rocks, idle figures) with a chain of levels
// of detail. Instances are binned into cells; each frame every near level packs
// just the instances inside its distance band (and roughly ahead of the camera)
// into one draw call. Selection is a pure function of the camera, so frames are
// reproducible; the cross-fade itself happens in the vertex shader.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

// how far to each side of the view direction instances are kept, and the radius
// within which everything is kept (shadow casters behind the camera)
const KEEP_NEAR = 110;
const _cam = new THREE.Vector3();

export class InstanceSet {
  // def: { name, cell, lods: [{ geometry, material(lodUniform) , range:[in0,in1,out0,out1], cast, bake, refl, far }] }
  constructor(slice, def) {
    this.S = slice;
    this.def = def;
    this.cell = def.cell || 192;
    this.items = [];
    this.count = 0;
    this.live = [];
  }
  // yaw about +y; sy stretches height; tint 0..1 varies colour; seed 0..1 varies animation
  add(x, y, z, yaw = 0, scale = 1, sy = 1, tint = null, seed = null) {
    const r = this.S.rand;
    this.items.push(x, y, z, yaw, scale, sy, tint ?? r(), seed ?? r());
    this.count++;
    return this;
  }
  build() {
    if (!this.count) return;
    const data = this.items;
    const n = this.count;
    // order instances by cell
    const byCell = new Map();
    for (let i = 0; i < n; i++) {
      const key = Math.floor((data[i * 8] + 2048) / this.cell) * 4096 + Math.floor((data[i * 8 + 2] + 2048) / this.cell);
      let list = byCell.get(key);
      if (!list) byCell.set(key, (list = []));
      list.push(i);
    }
    const pos = (this.pos = new Float32Array(n * 4));
    const scl = (this.scl = new Float32Array(n * 4));
    this.cells = [];
    const all = new THREE.Box3();
    const p = new THREE.Vector3();
    let k = 0;
    let maxScale = 0;
    for (const list of byCell.values()) {
      const box = new THREE.Box3();
      const start = k;
      for (const i of list) {
        const o = i * 8;
        pos.set([data[o], data[o + 1], data[o + 2], data[o + 3]], k * 4);
        scl.set([data[o + 4], data[o + 5], data[o + 6], data[o + 7]], k * 4);
        maxScale = Math.max(maxScale, data[o + 4] * Math.max(1, data[o + 5]));
        box.expandByPoint(p.set(data[o], data[o + 1], data[o + 2]));
        k++;
      }
      all.union(box);
      const c = box.getCenter(new THREE.Vector3());
      this.cells.push({ start, end: k, box, cx: c.x, cz: c.z, rad: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 });
    }

    for (const lod of this.def.lods) {
      const base = lod.geometry;
      if (!base.boundingBox) base.computeBoundingBox();
      const bb = base.boundingBox;
      const reach = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z, bb.max.y, 0.1) * maxScale * 1.5;
      const range = lod.range;
      const lodUniform = { value: new THREE.Vector4(...range) };
      const material = lod.material(lodUniform);
      const g = new THREE.InstancedBufferGeometry();
      for (const name in base.attributes) g.setAttribute(name, base.attributes[name]);
      g.setIndex(base.index);
      let live = null;
      if (lod.far) {
        g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 4));
        g.setAttribute('iScl', new THREE.InstancedBufferAttribute(scl, 4));
        g.instanceCount = n;
      } else {
        const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        const aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        aP.setUsage(THREE.DynamicDrawUsage);
        aS.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('iPos', aP);
        g.setAttribute('iScl', aS);
        g.instanceCount = 0;
        live = { g, aP, aS, min: range[0] > 0 ? range[0] : -1, max: range[3] >= 1e7 ? 1e9 : range[3], signature: -1 };
        this.live.push(live);
      }
      const box = all.clone().expandByScalar(reach);
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, material);
      const item = this.S.add(mesh, {
        box,
        min: 0,
        max: Infinity,
        cast: lod.cast ?? true,
        refl: lod.refl ?? true,
        bake: lod.bake ?? false,
      });
      item.set = this;
      item.instanced = g;
      if (live) live.item = item;
    }
    this.items = null;
  }

  // pack the instances each near level needs for a camera at `cam` looking along
  // the horizontal direction (fx, fz) with half-angle cosine `cos`
  update(camera, dirX, dirZ, halfAngle) {
    if (!this.live.length) return;
    // select from a camera snapped to half a metre and about half a degree: the
    // selection stays a pure function of the view, and a still camera costs nothing
    const qx = Math.round(camera.x * 2), qy = Math.round(camera.y * 2), qz = Math.round(camera.z * 2);
    const qfx = Math.round(dirX * 128), qfz = Math.round(dirZ * 128), qh = Math.ceil(halfAngle * 64);
    const k = this.key || (this.key = [NaN, 0, 0, 0, 0, 0]);
    if (k[0] === qx && k[1] === qy && k[2] === qz && k[3] === qfx && k[4] === qfz && k[5] === qh) return;
    k[0] = qx; k[1] = qy; k[2] = qz; k[3] = qfx; k[4] = qfz; k[5] = qh;
    const cam = _cam.set(qx / 2, qy / 2, qz / 2);
    const fl = Math.hypot(qfx, qfz) || 1;
    const fx = qfx / fl, fz = qfz / fl, half = qh / 64 + 0.012;
    const pos = this.pos, scl = this.scl;
    for (const lv of this.live) {
      const outP = lv.aP.array, outS = lv.aS.array;
      let m = 0;
      let sig = 0;
      // a metre of slack for the snapped camera (instances fade to nothing there anyway)
      const min = lv.min - 1, max = lv.max + 1;
      const min2 = min > 0 ? min * min : -1, max2 = max * max;
      for (let c = 0; c < this.cells.length; c++) {
        const cell = this.cells[c];
        const b = cell.box;
        const dx = Math.max(b.min.x - cam.x, 0, cam.x - b.max.x);
        const dy = Math.max(b.min.y - cam.y, 0, cam.y - b.max.y);
        const dz = Math.max(b.min.z - cam.z, 0, cam.z - b.max.z);
        const near2 = dx * dx + dy * dy + dz * dz;
        if (near2 > max2) continue;
        if (min2 > 0) {
          const ex = Math.max(Math.abs(cam.x - b.min.x), Math.abs(cam.x - b.max.x));
          const ey = Math.max(Math.abs(cam.y - b.min.y), Math.abs(cam.y - b.max.y));
          const ez = Math.max(Math.abs(cam.z - b.min.z), Math.abs(cam.z - b.max.z));
          if (ex * ex + ey * ey + ez * ez < min2) continue;
        }
        let wedge = false;
        if (half < 3.1 && near2 > KEEP_NEAR * KEEP_NEAR) {
          const vx = cell.cx - cam.x, vz = cell.cz - cam.z;
          const d = Math.hypot(vx, vz);
          if (d > cell.rad + 1) {
            const ang = Math.acos(Math.max(-1, Math.min(1, (vx * fx + vz * fz) / d)));
            const spread = Math.asin(Math.min(1, cell.rad / d));
            if (ang - spread > half) continue;
            wedge = ang + spread > half;
          }
        }
        const cosH = wedge ? Math.cos(half) : -2;
        for (let i = cell.start; i < cell.end; i++) {
          const o = i * 4;
          const ax = pos[o] - cam.x, ay = pos[o + 1] - cam.y, az = pos[o + 2] - cam.z;
          const d2 = ax * ax + ay * ay + az * az;
          if (d2 > max2 || d2 < min2) continue;
          if (wedge && d2 > KEEP_NEAR * KEEP_NEAR && ax * fx + az * fz < cosH * Math.sqrt(ax * ax + az * az) - 6) continue;
          const q = m * 4;
          outP[q] = pos[o];
          outP[q + 1] = pos[o + 1];
          outP[q + 2] = pos[o + 2];
          outP[q + 3] = pos[o + 3];
          outS[q] = scl[o];
          outS[q + 1] = scl[o + 1];
          outS[q + 2] = scl[o + 2];
          outS[q + 3] = scl[o + 3];
          m++;
          sig = (sig * 31 + i + 1) | 0;
        }
      }
      lv.g.instanceCount = m;
      // only upload when the selection actually changed
      if (sig !== lv.signature) {
        lv.signature = sig;
        lv.aP.clearUpdateRanges();
        lv.aS.clearUpdateRanges();
        if (m) {
          lv.aP.addUpdateRange(0, m * 4);
          lv.aS.addUpdateRange(0, m * 4);
          lv.aP.needsUpdate = true;
          lv.aS.needsUpdate = true;
        }
      }
    }
  }
}
