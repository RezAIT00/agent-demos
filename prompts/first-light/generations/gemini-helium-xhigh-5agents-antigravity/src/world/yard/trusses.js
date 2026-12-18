import * as THREE from 'three';

// Batched InstancedMesh builder for real 3D structural steel:
// diagonal X-braced box trusses, struts, plates, rings, and stanchions.
// Keeps draw calls ultra-low while delivering thousands of crisp silhouette struts.

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpMat = new THREE.Matrix4();
const tmpRight = new THREE.Vector3();
const tmpFwd = new THREE.Vector3();
const tmpBasis = new THREE.Matrix4();

export class InstanceBatch {
  constructor(geometry, material, { castShadow = false, receiveShadow = false, name = 'batch' } = {}) {
    this.geometry = geometry;
    this.material = material;
    this.castShadow = castShadow;
    this.receiveShadow = receiveShadow;
    this.name = name;
    this.matrices = [];
    this.colors = [];
    this.hasColors = false;
  }

  addMatrix(mat4, color = null) {
    this.matrices.push(mat4.clone());
    if (color !== null) {
      this.hasColors = true;
      this.colors.push(color instanceof THREE.Color ? color.clone() : new THREE.Color(color));
    } else if (this.hasColors) {
      this.colors.push(new THREE.Color(0xffffff));
    }
  }

  addBox(pos, size, quat = null, color = null) {
    const q = quat || tmpQuat.identity();
    tmpScale.set(size.x, size.y, size.z);
    tmpMat.compose(pos, q, tmpScale);
    this.addMatrix(tmpMat, color);
  }

  addBoxXYZ(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, color = null) {
    tmpMid.set(x, y, z);
    tmpQuat.setFromEuler(new THREE.Euler(rx, ry, rz));
    tmpScale.set(sx, sy, sz);
    tmpMat.compose(tmpMid, tmpQuat, tmpScale);
    this.addMatrix(tmpMat, color);
  }

  // Places a unit-height (Y=1) geometry stretched from point a to point b with thickness (tx, tz)
  addSegment(a, b, tx, tz = tx, color = null) {
    tmpDir.subVectors(b, a);
    const len = tmpDir.length();
    if (len < 1e-4) return;
    tmpMid.addVectors(a, b).multiplyScalar(0.5);
    tmpDir.divideScalar(len);
    tmpQuat.setFromUnitVectors(UP, tmpDir);
    tmpScale.set(tx, len, tz);
    tmpMat.compose(tmpMid, tmpQuat, tmpScale);
    this.addMatrix(tmpMat, color);
  }

  build() {
    const count = this.matrices.length;
    if (count === 0) return null;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    mesh.name = this.name;
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = this.receiveShadow;
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, this.matrices[i]);
      if (this.hasColors) {
        mesh.setColorAt(i, this.colors[i] || new THREE.Color(0xffffff));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
}

// Compute orthonormal frame around segment direction d (with preferred up vector)
function buildFrame(p0, p1, upHint) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const length = dir.length();
  dir.divideScalar(length || 1);
  const hint = upHint ? upHint.clone() : new THREE.Vector3(0, 1, 0);
  if (Math.abs(dir.dot(hint)) > 0.94) {
    hint.set(0, 0, 1);
    if (Math.abs(dir.dot(hint)) > 0.94) hint.set(1, 0, 0);
  }
  const side = new THREE.Vector3().crossVectors(dir, hint).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  return { dir, side, up, length };
}

/**
 * Generates a full 3D rectangular lattice box girder between p0 and p1:
 * - 4 longitudinal chord beams
 * - intermediate transverse frame rings
 * - alternating X-bracing diagonals on all 4 faces
 * - optional corner gusset blocks
 */
export function addBoxTruss(
  chordBatch,
  strutBatch,
  p0,
  p1,
  width,
  height,
  bays,
  chordSize = 0.65,
  strutSize = 0.28,
  { upHint = null, gussets = false, gussetBatch = null, doubleX = true, chordColor = null, strutColor = null } = {}
) {
  const { dir, side, up, length } = buildFrame(p0, p1, upHint);
  if (length < 0.1 || bays < 1) return;

  const hw = width * 0.5;
  const hh = height * 0.5;

  const cornerOffsets = [
    new THREE.Vector3().addScaledVector(side, -hw).addScaledVector(up, -hh), // 0: bottom-left
    new THREE.Vector3().addScaledVector(side, hw).addScaledVector(up, -hh),  // 1: bottom-right
    new THREE.Vector3().addScaledVector(side, hw).addScaledVector(up, hh),   // 2: top-right
    new THREE.Vector3().addScaledVector(side, -hw).addScaledVector(up, hh),  // 3: top-left
  ];

  // 4 full-length chords
  for (let c = 0; c < 4; c++) {
    tmpA.copy(p0).add(cornerOffsets[c]);
    tmpB.copy(p1).add(cornerOffsets[c]);
    chordBatch.addSegment(tmpA, tmpB, chordSize, chordSize, chordColor);
  }

  const bayLen = length / bays;
  const pts0 = cornerOffsets.map(() => new THREE.Vector3());
  const pts1 = cornerOffsets.map(() => new THREE.Vector3());
  const facePairs = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ];

  // Transverse rings at every station 0..bays
  for (let i = 0; i <= bays; i++) {
    const d = i * bayLen;
    for (let c = 0; c < 4; c++) {
      pts0[c].copy(p0).addScaledVector(dir, d).add(cornerOffsets[c]);
    }
    for (const [ia, ib] of facePairs) {
      strutBatch.addSegment(pts0[ia], pts0[ib], strutSize * 1.15, strutSize * 1.15, strutColor);
    }
    if (gussets && gussetBatch) {
      const gs = chordSize * 1.55;
      for (let c = 0; c < 4; c++) {
        gussetBatch.addBox(pts0[c], new THREE.Vector3(gs, gs, gs), tmpQuat.setFromUnitVectors(UP, dir), chordColor);
      }
    }
  }

  // Diagonals in each bay
  for (let i = 0; i < bays; i++) {
    const d0 = i * bayLen;
    const d1 = (i + 1) * bayLen;
    for (let c = 0; c < 4; c++) {
      pts0[c].copy(p0).addScaledVector(dir, d0).add(cornerOffsets[c]);
      pts1[c].copy(p0).addScaledVector(dir, d1).add(cornerOffsets[c]);
    }
    for (let f = 0; f < 4; f++) {
      const [ia, ib] = facePairs[f];
      if (doubleX) {
        strutBatch.addSegment(pts0[ia], pts1[ib], strutSize, strutSize, strutColor);
        strutBatch.addSegment(pts0[ib], pts1[ia], strutSize, strutSize, strutColor);
      } else {
        if ((i + f) % 2 === 0) {
          strutBatch.addSegment(pts0[ia], pts1[ib], strutSize, strutSize, strutColor);
        } else {
          strutBatch.addSegment(pts0[ib], pts1[ia], strutSize, strutSize, strutColor);
        }
      }
    }
  }
}

/**
 * Generates a planar ladder/catwalk truss face (2 chords + rungs + X/Warren bracing)
 */
export function addFlatTruss(
  chordBatch,
  strutBatch,
  p0,
  p1,
  width,
  bays,
  chordSize = 0.4,
  strutSize = 0.2,
  sideHint = new THREE.Vector3(0, 0, 1),
  color = null
) {
  const { dir, length } = buildFrame(p0, p1, sideHint);
  if (length < 0.1 || bays < 1) return;
  tmpFwd.copy(dir);
  tmpRight.crossVectors(tmpFwd, sideHint);
  if (tmpRight.lengthSq() < 1e-4) {
    tmpRight.crossVectors(tmpFwd, new THREE.Vector3(0, 1, 0));
  }
  tmpRight.normalize();
  const hw = width * 0.5;
  const o0 = tmpRight.clone().multiplyScalar(-hw);
  const o1 = tmpRight.clone().multiplyScalar(hw);

  tmpA.copy(p0).add(o0);
  tmpB.copy(p1).add(o0);
  chordBatch.addSegment(tmpA, tmpB, chordSize, chordSize, color);
  tmpA.copy(p0).add(o1);
  tmpB.copy(p1).add(o1);
  chordBatch.addSegment(tmpA, tmpB, chordSize, chordSize, color);

  const a0 = new THREE.Vector3();
  const b0 = new THREE.Vector3();
  const a1 = new THREE.Vector3();
  const b1 = new THREE.Vector3();
  for (let i = 0; i <= bays; i++) {
    const f = i / bays;
    a0.lerpVectors(p0, p1, f).add(o0);
    b0.lerpVectors(p0, p1, f).add(o1);
    strutBatch.addSegment(a0, b0, strutSize, strutSize, color);
    if (i < bays) {
      const f1 = (i + 1) / bays;
      a1.lerpVectors(p0, p1, f1).add(o0);
      b1.lerpVectors(p0, p1, f1).add(o1);
      if (i % 2 === 0) strutBatch.addSegment(a0, b1, strutSize * 0.85, strutSize * 0.85, color);
      else strutBatch.addSegment(b0, a1, strutSize * 0.85, strutSize * 0.85, color);
    }
  }
}

// Helper to orient a box or cylinder matrix strictly along p0->p1 with explicit side vector
export function composeAlignedBox(p0, p1, width, height, upHint = UP) {
  const { dir, side, up, length } = buildFrame(p0, p1, upHint);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  tmpBasis.makeBasis(side, dir, up);
  const quat = new THREE.Quaternion().setFromRotationMatrix(tmpBasis);
  return {
    matrix: new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(width, length, height)),
    length,
    mid,
    dir,
    side,
    up,
    quat,
  };
}
