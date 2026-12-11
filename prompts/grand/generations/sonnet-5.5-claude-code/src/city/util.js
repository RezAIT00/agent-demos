// Shared helpers for the city: a part-binned geometry builder, transforms, and the instanced
// level-of-detail field every crowd of objects goes through (houses, citizens, props).

export function mat(THREE, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz),
  );
}

// primitive shapes as flat triangle soup, made once per size and then only moved into place
const shapes = new Map();
const soupOf = (geometry) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  return { pos: g.attributes.position.array, uv: g.attributes.uv?.array ?? null, nrm: g.attributes.normal.array };
};
const shape = (key, make) => {
  let sh = shapes.get(key);
  if (!sh) shapes.set(key, (sh = soupOf(make())));
  return sh;
};

/** A float array that grows. */
function floats() {
  return { a: new Float32Array(1024), n: 0 };
}
function reserve(f, more) {
  if (f.n + more <= f.a.length) return;
  const a = new Float32Array(Math.max(f.a.length * 2, f.n + more));
  a.set(f.a);
  f.a = a;
}

/** Triangles collected per part name, then one geometry per part. */
export function builder(THREE) {
  const bins = new Map(); // key -> { pos, uv, nrm, pieces: [start, count, centreX, centreZ, ...] }
  const frames = [new THREE.Matrix4()];
  const normalMatrix = new THREE.Matrix3();
  const m4 = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const top = () => frames[frames.length - 1];

  /** Append a soup moved by matrix m. */
  function put(key, sh, m) {
    let b = bins.get(key);
    if (!b) bins.set(key, (b = { pos: floats(), uv: floats(), nrm: floats(), pieces: [] }));
    const count = sh.pos.length / 3;
    reserve(b.pos, count * 3);
    reserve(b.nrm, count * 3);
    reserve(b.uv, count * 2);
    const e = m.elements;
    const k = normalMatrix.getNormalMatrix(m).elements;
    const P = b.pos.a, N = b.nrm.a, U = b.uv.a;
    const start = b.pos.n / 3;
    let o = b.pos.n;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < count * 3; i += 3) {
      const x = sh.pos[i], y = sh.pos[i + 1], z = sh.pos[i + 2];
      const px = e[0] * x + e[4] * y + e[8] * z + e[12];
      const pz = e[2] * x + e[6] * y + e[10] * z + e[14];
      P[o + i] = px;
      P[o + i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o + i + 2] = pz;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (pz < z0) z0 = pz;
      if (pz > z1) z1 = pz;
      const a = sh.nrm[i], c = sh.nrm[i + 1], d = sh.nrm[i + 2];
      const nx = k[0] * a + k[3] * c + k[6] * d;
      const ny = k[1] * a + k[4] * c + k[7] * d;
      const nz = k[2] * a + k[5] * c + k[8] * d;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      N[o + i] = nx / l;
      N[o + i + 1] = ny / l;
      N[o + i + 2] = nz / l;
    }
    if (sh.uv) U.set(sh.uv, b.uv.n);
    else U.fill(0, b.uv.n, b.uv.n + count * 2);
    b.pos.n += count * 3;
    b.nrm.n += count * 3;
    b.uv.n += count * 2;
    b.pieces.push(start, count, (x0 + x1) / 2, (z0 + z1) / 2);
  }

  /** Flat-shaded triangles from corner points. */
  function raw(key, corners, uvs) {
    const count = corners.length;
    const pos = new Array(count * 3), nrm = new Array(count * 3), uv = new Array(count * 2);
    for (let t = 0; t < count; t += 3) {
      const a = corners[t], b = corners[t + 1], c = corners[t + 2];
      const ux = c[0] - b[0], uy = c[1] - b[1], uz = c[2] - b[2];
      const vx = a[0] - b[0], vy = a[1] - b[1], vz = a[2] - b[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let i = t; i < t + 3; i++) {
        pos[i * 3] = corners[i][0];
        pos[i * 3 + 1] = corners[i][1];
        pos[i * 3 + 2] = corners[i][2];
        nrm[i * 3] = nx;
        nrm[i * 3 + 1] = ny;
        nrm[i * 3 + 2] = nz;
        uv[i * 2] = uvs[i][0];
        uv[i * 2 + 1] = uvs[i][1];
      }
    }
    put(key, { pos, uv, nrm }, top());
  }

  const placed = (x, y, z, ry, rx, rz, sx, sy, sz) => {
    quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    local.compose(at.set(x, y, z), quat, size.set(sx, sy, sz));
    return m4.multiplyMatrices(top(), local);
  };

  function assemble(b, ranges) {
    let count = 0;
    for (let i = 0; i < ranges.length; i += 2) count += ranges[i + 1];
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    let o = 0;
    for (let i = 0; i < ranges.length; i += 2) {
      const s = ranges[i], n = ranges[i + 1];
      pos.set(b.pos.a.subarray(s * 3, (s + n) * 3), o * 3);
      nrm.set(b.nrm.a.subarray(s * 3, (s + n) * 3), o * 3);
      uv.set(b.uv.a.subarray(s * 2, (s + n) * 2), o * 2);
      o += n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.computeBoundingSphere();
    return g;
  }

  return {
    push(m) { frames.push(top().clone().multiply(m)); },
    pop() { frames.pop(); },
    with(m, fn) { frames.push(top().clone().multiply(m)); fn(); frames.pop(); },
    /** p0..p3 counter-clockwise seen from the lit side. uv: [[u,v]x4] */
    quad(key, p0, p1, p2, p3, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      raw(key, [p0, p1, p2, p0, p2, p3], [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]]);
    },
    tri(key, p0, p1, p2, uv = [[0, 0], [1, 0], [0.5, 1]]) {
      raw(key, [p0, p1, p2], uv);
    },
    /** Any three geometry, placed by an optional matrix. */
    add(key, geometry, m) {
      put(key, soupOf(geometry), m ? m4.multiplyMatrices(top(), m) : top());
    },
    box(key, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
      put(key, shape('box', () => new THREE.BoxGeometry(1, 1, 1)), placed(x, y, z, ry, rx, rz, w, h, d));
    },
    cyl(key, x, y, z, r0, r1, h, seg = 8, ry = 0, rx = 0, rz = 0, open = false) {
      const sh = shape(`cyl ${r0} ${r1} ${h} ${seg} ${open}`, () => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open));
      put(key, sh, placed(x, y, z, ry, rx, rz, 1, 1, 1));
    },
    /** Cylinder from a to b. */
    rod(key, a, b, r, seg = 6, r2 = r) {
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = dir.length();
      if (!(len > 1e-6)) return;
      quat.setFromUnitVectors(up, dir.divideScalar(len));
      local.compose(at.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), quat, size.set(r, len, r));
      const taper = Math.round((r2 / r) * 1000) / 1000;
      put(key, shape(`rod ${seg} ${taper}`, () => new THREE.CylinderGeometry(taper, 1, 1, seg, 1, true)), m4.multiplyMatrices(top(), local));
    },
    sphere(key, x, y, z, r, ws = 8, hs = 6, sx = 1, sy = 1, sz = 1) {
      put(key, shape(`sphere ${r} ${ws} ${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), placed(x, y, z, 0, 0, 0, sx, sy, sz));
    },
    keys() { return [...bins.keys()]; },
    geometry(key) {
      const b = bins.get(key);
      return b ? assemble(b, [0, b.pos.n / 3]) : null;
    },
    geometries() {
      const out = {};
      for (const k of bins.keys()) out[k] = this.geometry(k);
      return out;
    },
    /** Like geometries(), but cut into square tiles of the plan so the camera can cull them. */
    chunks(tile = 160) {
      const out = [];
      for (const [key, b] of bins) {
        const tiles = new Map();
        const p = b.pieces;
        for (let i = 0; i < p.length; i += 4) {
          const id = `${Math.floor(p[i + 2] / tile)},${Math.floor(p[i + 3] / tile)}`;
          let l = tiles.get(id);
          if (!l) tiles.set(id, (l = []));
          l.push(p[i], p[i + 1]);
        }
        for (const l of tiles.values()) out.push([key, assemble(b, l)]);
      }
      return out;
    },
  };
}

/**
 * Instances shared by several levels of detail. Which instance is drawn at which level is a pure
 * function of the (quantised) camera pose, so a frame renders the same whatever came before.
 *
 * items:  [{ x, y, z, r, matrix: Matrix4, colors: {key: Color}, attr: {name: number[]} }]
 * levels: [{ dist, parts: [{ geometry, material, color?: key, cast?: bool, spec?: animateSpec }] }]
 * mirror: parts drawn for every item, only into reflections (never into the main view).
 */
export function lodField(ctx, group, { name, items, levels, mirror = null, attrs = {}, keep = 45, maxCount = items.length }) {
  const { THREE, materials } = ctx;
  const n = items.length;
  const matrices = new Float32Array(n * 16);
  items.forEach((it, i) => matrices.set(it.matrix.elements, i * 16));

  const makeAttr = (size, count = Math.max(1, maxCount)) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };

  const makeLevel = (parts, tag, count, mirrored = false) => {
    const matrixAttr = makeAttr(16, count);
    const colorAttrs = {};
    const custom = {};
    for (const [k, size] of Object.entries(attrs)) custom[k] = makeAttr(size, count);
    const meshes = [];
    for (const part of parts) {
      if (!part.geometry) continue;
      // clone so that levels sharing a geometry still get their own instance attributes
      const geometry = part.geometry.clone();
      for (const [k, a] of Object.entries(custom)) geometry.setAttribute(k, a);
      const mesh = new THREE.InstancedMesh(geometry, part.material, Math.max(1, count));
      mesh.name = `${name}:${tag}`;
      mesh.instanceMatrix = matrixAttr;
      if (part.color) {
        colorAttrs[part.color] ||= makeAttr(3, count);
        mesh.instanceColor = colorAttrs[part.color];
      }
      mesh.frustumCulled = false;
      mesh.count = 0;
      if (mirrored) {
        // the lid sees the cheap complete copy instead
        mesh.onBeforeRender = (renderer, scene, camera) => {
          if (camera !== ctx.camera) {
            mesh.userData.full = mesh.count;
            mesh.count = 0;
          }
        };
        mesh.onAfterRender = () => {
          if (mesh.userData.full !== undefined) mesh.count = mesh.userData.full;
          mesh.userData.full = undefined;
        };
      }
      if (part.cast !== undefined) mesh.userData.castShadow = part.cast;
      if (part.receive !== undefined) mesh.userData.receiveShadow = part.receive;
      if (part.spec) materials.animate(mesh, part.spec);
      group.add(mesh);
      meshes.push(mesh);
    }
    return { matrixAttr, colorAttrs, custom, meshes, list: [] };
  };

  const built = levels.map((l, i) => ({ dist: l.dist, ...makeLevel(l.parts, `lod${i}`, Math.min(maxCount, l.cap ?? maxCount), !!mirror), cap: Math.min(maxCount, l.cap ?? maxCount) }));

  function write(level, list) {
    const count = list.length;
    const m = level.matrixAttr.array;
    for (let j = 0; j < count; j++) {
      const i = list[j];
      const o = i * 16;
      const t = j * 16;
      for (let k = 0; k < 16; k++) m[t + k] = matrices[o + k];
    }
    for (const [key, a] of Object.entries(level.colorAttrs)) {
      const arr = a.array;
      for (let j = 0; j < count; j++) {
        const c = items[list[j]].colors[key];
        arr[j * 3] = c.r;
        arr[j * 3 + 1] = c.g;
        arr[j * 3 + 2] = c.b;
      }
    }
    for (const [key, a] of Object.entries(level.custom)) {
      const arr = a.array;
      const size = a.itemSize;
      for (let j = 0; j < count; j++) {
        const src = items[list[j]].attr[key];
        for (let k = 0; k < size; k++) arr[j * size + k] = src[k];
      }
    }
    const touched = [level.matrixAttr, ...Object.values(level.colorAttrs), ...Object.values(level.custom)];
    for (const a of touched) {
      a.clearUpdateRanges();
      if (count) a.addUpdateRange(0, count * a.itemSize);
      a.needsUpdate = true;
    }
    for (const mesh of level.meshes) {
      mesh.count = count;
      mesh.visible = count > 0;
    }
  }

  // the mirrored (lid) view gets its own cheap, complete copy
  if (mirror) {
    const level = makeLevel(mirror, 'mirror', n);
    write(level, items.map((_, i) => i));
    for (const mesh of level.meshes) {
      mesh.userData.castShadow = false;
      mesh.userData.receiveShadow = false;
      mesh.visible = true;
      mesh.count = n;
      mesh.onBeforeRender = (renderer, scene, camera) => {
        mesh.count = camera === ctx.camera ? 0 : n;
      };
      mesh.onAfterRender = () => {
        mesh.count = n;
      };
    }
  }

  const frustum = new THREE.Frustum();
  const view = new THREE.PerspectiveCamera();
  const pv = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  let lastKey = '';

  return {
    items,
    levels: built,
    update(pose) {
      if (pose.key === lastKey) return;
      lastKey = pose.key;
      view.position.copy(pose.position);
      view.quaternion.copy(pose.quaternion);
      view.fov = Math.min(150, pose.fov * 1.12 + 9);
      view.aspect = 0.8 * 1.15;
      view.near = 0.1;
      view.far = 1e6;
      view.updateProjectionMatrix();
      view.updateMatrixWorld();
      pv.multiplyMatrices(view.projectionMatrix, view.matrixWorld.clone().invert());
      frustum.setFromProjectionMatrix(pv);
      for (const l of built) l.list.length = 0;
      const k = pose.pixelScale; // distance multiplier: long lenses see detail further
      const px = pose.position.x;
      const py = pose.position.y;
      const pz = pose.position.z;
      for (let i = 0; i < n; i++) {
        const it = items[i];
        const dx = it.x - px;
        const dy = it.y - py;
        const dz = it.z - pz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const d = dist * k;
        let li = 0;
        while (li < built.length && d >= built[li].dist) li++;
        if (li >= built.length) continue;
        if (dist > keep + it.r) {
          sphere.center.set(it.x, it.y, it.z);
          sphere.radius = it.r + 10;
          if (!frustum.intersectsSphere(sphere)) continue;
        }
        while (li < built.length && built[li].list.length >= built[li].cap) li++;
        if (li < built.length) built[li].list.push(i);
      }
      for (const l of built) write(l, l.list);
    },
  };
}

/** The pose the level-of-detail fields work from: quantised so it only changes now and then. */
export function lodPose(THREE) {
  const pose = { key: '', position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 40, pixelScale: 1 };
  return (camera) => {
    const p = camera.position;
    const q = camera.quaternion;
    const near = 6;
    const parts = [
      Math.round(p.x / near), Math.round(p.y / near), Math.round(p.z / near),
      Math.round(q.x * 30), Math.round(q.y * 30), Math.round(q.z * 30), Math.round(q.w * 30), Math.round(camera.fov / 2),
    ];
    const key = parts.join(',');
    if (key !== pose.key) {
      pose.key = key;
      pose.position.set(parts[0] * near, parts[1] * near, parts[2] * near);
      pose.quaternion.set(parts[3] / 30, parts[4] / 30, parts[5] / 30, parts[6] / 30).normalize();
      pose.fov = parts[7] * 2;
      // 1 at a 40 degree vertical field of view; below 1 for long lenses
      pose.pixelScale = Math.tan((Math.max(8, pose.fov) * Math.PI) / 360) / Math.tan((40 * Math.PI) / 360);
    }
    return pose;
  };
}
