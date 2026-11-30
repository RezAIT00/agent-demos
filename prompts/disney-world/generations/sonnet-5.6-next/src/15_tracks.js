// ───────────────────────────── swept track helpers ─────────────────────────────
/** Merge many oriented boxes into one geometry. boxes: {p, q, s, c} */
function mergedBoxes(boxes) {
  const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const up = unit.attributes.position, un = unit.attributes.normal;
  const n = up.count;
  const pos = new Float32Array(boxes.length * n * 3), nor = new Float32Array(boxes.length * n * 3), col = new Float32Array(boxes.length * n * 3);
  const v = new THREE.Vector3(), c = new THREE.Color();
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3();
  boxes.forEach((b, k) => {
    m.compose(b.p, b.q, b.s);
    nm.getNormalMatrix(m);
    c.set(b.c);
    for (let i = 0; i < n; i++) {
      const o = (k * n + i) * 3;
      v.fromBufferAttribute(up, i).applyMatrix4(m);
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      v.fromBufferAttribute(un, i).applyMatrix3(nm).normalize();
      nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function boxMesh(boxes, matOpts = {}) {
  const mesh = new THREE.Mesh(mergedBoxes(boxes), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, ...matOpts }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
const _xa = new THREE.Vector3(1, 0, 0);
/** a box stretched between two points */
function beamBox(a, b, thick, height, color, extend = 0.05) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  d.normalize();
  const yaw = Math.atan2(-d.z, d.x), pit = Math.asin(clamp(d.y, -1, 1));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, pit, 'YZX'));
  return { p: new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, s: new THREE.Vector3(len + extend, height, thick), c: color };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** ties + twin rails following a Path */
function railTrack(path, { gauge = 1.2, tie = 1.15, tieColor = 0x6b4630, railColor = 0xb9bfcc, y = 0, ballast = null } = {}) {
  const boxes = [];
  const n = Math.round(path.length / tie);
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const d = (i / n) * path.length;
    path.at(d, p); path.tan(d, t);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-t.z, t.x), Math.asin(clamp(t.y, -1, 1)), 'YZX'));
    boxes.push({ p: V3(p.x, p.y + y + 0.1, p.z), q, s: V3(0.45, 0.2, gauge + 0.9), c: i % 3 ? tieColor : shade(tieColor, 0.82) });
    if (ballast !== null) boxes.push({ p: V3(p.x, p.y + y - 0.06, p.z), q, s: V3(tie + 0.12, 0.2, gauge + 1.8), c: shade(ballast, 0.92 + hash2(i, 3) * 0.16) });
  }
  const m = Math.round(path.length / 1.4);
  for (const side of [-gauge / 2, gauge / 2]) {
    let prev = null;
    for (let i = 0; i <= m; i++) {
      const d = (i / m) * path.length;
      path.at(d, p); path.tan(d, t);
      const l = Math.hypot(t.x, t.z) || 1;
      const cur = V3(p.x - (t.z / l) * side, p.y + y + 0.3, p.z + (t.x / l) * side);
      if (prev) boxes.push(beamBox(prev, cur, 0.2, 0.22, railColor));
      prev = cur;
    }
  }
  return boxMesh(boxes, { roughness: 0.45, metalness: 0.35 });
}

/** place a train: cars follow each other along the path; returns the update fn */
function followPath(cars, path, d, spacing, yOff = 0) {
  for (let i = 0; i < cars.length; i++) path.place(cars[i], d - i * spacing, yOff);
}
