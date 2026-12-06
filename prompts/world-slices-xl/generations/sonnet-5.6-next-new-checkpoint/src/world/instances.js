// Disc-wide instancing. Instances are stored in disc space (wedges closed); the vertex
// shader pushes them out with their wedge, so one draw call serves all eight wedges.
import * as THREE from 'three';

export const STRIDE = 12;     // iPos(4) iScale(4) iTint(4)

function instancedGeometry(base, buffer) {
  const g = new THREE.InstancedBufferGeometry();
  for (const name in base.attributes) g.setAttribute(name, base.attributes[name]);
  g.setIndex(base.index);
  g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(buffer, 4, 0));
  g.setAttribute('iScale', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  g.setAttribute('iTint', new THREE.InterleavedBufferAttribute(buffer, 4, 8));
  g.instanceCount = 0;
  return g;
}

// level = { geometry, material: {color, depth}, near, far, cell, shadow, extra }
// near/far are the switch distances; cross-fading happens around them in the shader.
export const fadeRange = (near, far) => {
  const fn = near > 0 ? Math.max(2, near * 0.08) : 0;
  const ff = far < 1e7 ? Math.max(2, far * 0.08) : 0;
  return [near > 0 ? near - fn : 0, near > 0 ? near + fn : 0, far < 1e7 ? far - ff : 1e9, far < 1e7 ? far + ff : 2e9];
};

export class StaticSet {
  constructor(name, levels) {
    this.name = name;
    this.levels = levels;
    this.data = [];
    this.count = 0;
  }

  add(X, Y, Z, yaw, sx, sy, sz, seed, r = 1, g = 1, b = 1, w = 0) {
    this.data.push(X, Y, Z, yaw, sx, sy, sz, seed, r, g, b, w);
    this.count++;
  }

  finalize(scene, shadows) {
    if (!this.count) return;
    const src = new Float32Array(this.data);
    this.data = null;
    for (const L of this.levels) {
      const cell = L.cell;
      const map = new Map();
      for (let i = 0; i < this.count; i++) {
        const o = i * STRIDE;
        const key = Math.floor((src[o] + 4096) / cell) * 8192 + Math.floor((src[o + 2] + 4096) / cell);
        let list = map.get(key);
        if (!list) map.set(key, (list = []));
        list.push(i);
      }
      // reorder instance data so that each cell is one contiguous run
      const sorted = new Float32Array(this.count * STRIDE);
      const cells = [];
      let at = 0;
      for (const list of map.values()) {
        let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, big = 1;
        const start = at;
        for (const i of list) {
          const o = i * STRIDE;
          sorted.set(src.subarray(o, o + STRIDE), at * STRIDE);
          at++;
          x0 = Math.min(x0, src[o]); x1 = Math.max(x1, src[o]);
          y0 = Math.min(y0, src[o + 1]); y1 = Math.max(y1, src[o + 1]);
          z0 = Math.min(z0, src[o + 2]); z1 = Math.max(z1, src[o + 2]);
          big = Math.max(big, src[o + 5], src[o + 4]);
        }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
        const a = Math.round(Math.atan2(cx, -cz) / (Math.PI / 4)) * (Math.PI / 4);
        cells.push({
          start, n: list.length, cx, cy, cz, dx: Math.sin(a), dz: -Math.cos(a),
          r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + (L.size || 8) * big,
        });
      }
      const out = new Float32Array(this.count * STRIDE);
      const buffer = new THREE.InstancedInterleavedBuffer(out, STRIDE, 1);
      buffer.setUsage(THREE.DynamicDrawUsage);
      const geo = instancedGeometry(L.geometry, buffer);
      const mesh = new THREE.Mesh(geo, L.material.color);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = this.name;
      mesh.visible = false;
      scene.add(mesh);
      if (L.shadow) shadows.register(mesh, L.material.depth, L.shadow);
      L.run = { sorted, out, buffer, mesh, geo, cells, sig: -1, picked: new Int32Array(cells.length) };
    }
  }

  update(view, frustum, offset, sphere, high) {
    for (const L of this.levels) {
      const R = L.run;
      if (!R) continue;
      const [a, , , d] = fadeRange(L.near, L.far);
      let n = 0, sig = 17, total = 0;
      for (let c = 0; c < R.cells.length; c++) {
        const C = R.cells[c];
        const x = C.cx + C.dx * offset, z = C.cz + C.dz * offset;
        const dist = Math.hypot(view.x - x, view.y - C.cy, view.z - z);
        if (dist - C.r > d || dist + C.r < a) continue;
        // keep a ring around the viewer regardless of view direction, so shadows stay put
        if (dist - C.r > (L.keep ?? 90)) {
          sphere.center.set(x, C.cy, z);
          sphere.radius = C.r + (L.margin ?? 20);
          if (!frustum.intersectsSphere(sphere)) continue;
        }
        R.picked[n++] = c;
        sig = (Math.imul(sig, 31) + c + 1) | 0;
        total += C.n;
      }
      sig = (sig * 31 + total) | 0;
      if (sig !== R.sig) {
        R.sig = sig;
        let at = 0;
        for (let k = 0; k < n; k++) {
          const C = R.cells[R.picked[k]];
          R.out.set(R.sorted.subarray(C.start * STRIDE, (C.start + C.n) * STRIDE), at * STRIDE);
          at += C.n;
        }
        R.buffer.clearUpdateRanges();
        R.buffer.addUpdateRange(0, at * STRIDE);
        R.buffer.needsUpdate = true;
        R.geo.instanceCount = at;
        R.mesh.visible = at > 0;
      }
      if (L.shadow && L.wide) {
        // from high up the far level must also feed the closer cascades
        for (let i = 0; i < 3; i++) {
          if (high) R.mesh.layers.enable(1 + i);
          else if (!(L.shadow & (1 << i))) R.mesh.layers.disable(1 + i);
        }
      }
    }
  }
}

// Instances that move every frame. push() chooses the level(s) by distance.
export class DynamicSet {
  constructor(name, levels, capacity) {
    this.name = name;
    this.levels = levels;
    this.capacity = capacity;
  }

  finalize(scene, shadows) {
    for (const L of this.levels) {
      const out = new Float32Array(this.capacity * STRIDE);
      const buffer = new THREE.InstancedInterleavedBuffer(out, STRIDE, 1);
      buffer.setUsage(THREE.DynamicDrawUsage);
      const geo = instancedGeometry(L.geometry, buffer);
      const mesh = new THREE.Mesh(geo, L.material.color);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = this.name;
      mesh.visible = false;
      scene.add(mesh);
      if (L.shadow) shadows.register(mesh, L.material.depth, L.shadow);
      L.run = { out, buffer, mesh, geo, n: 0, range: fadeRange(L.near, L.far) };
    }
  }

  begin() {
    for (const L of this.levels) L.run.n = 0;
  }

  // dist = distance from the viewer, used to pick levels
  push(dist, X, Y, Z, yaw, sx, sy, sz, seed, r, g, b, w) {
    for (const L of this.levels) {
      const R = L.run;
      if (dist < R.range[0] || dist > R.range[3] || R.n >= this.capacity) continue;
      const o = R.n * STRIDE, a = R.out;
      a[o] = X; a[o + 1] = Y; a[o + 2] = Z; a[o + 3] = yaw;
      a[o + 4] = sx; a[o + 5] = sy; a[o + 6] = sz; a[o + 7] = seed;
      a[o + 8] = r; a[o + 9] = g; a[o + 10] = b; a[o + 11] = w;
      R.n++;
    }
  }

  end() {
    for (const L of this.levels) {
      const R = L.run;
      R.geo.instanceCount = R.n;
      R.mesh.visible = R.n > 0;
      if (!R.n) continue;
      R.buffer.clearUpdateRanges();
      R.buffer.addUpdateRange(0, R.n * STRIDE);
      R.buffer.needsUpdate = true;
    }
  }
}
