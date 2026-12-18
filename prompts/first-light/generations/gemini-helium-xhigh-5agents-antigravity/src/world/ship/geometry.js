// Shared parametric hull profile, exact lofting helpers, and surface sampling.
// Single source of truth so hull armor, greebles, weld zone, decals, and flying
// assembly modules seat flush with outward normals and zero guesswork.

import * as THREE from 'three';

// Each station defines a symmetric 12-vertex cross-section in (z, y) going
// clockwise when viewed from +X (bow looking aft toward -X):
//   0: Dorsal center spine (z=0, y=yTop)
//   1: Dorsal flat edge    (z=zDT, y=yDT)
//   2: Upper shoulder      (z=zUS, y=yUS)
//   3: Upper flank chine   (z=zUF, y=yUF)
//   4: Lower flank chine   (z=zLF, y=yLF)
//   5: Ventral bevel       (z=zVB, y=yVB)
//   6: Ventral keel center (z=0, y=yBot)
//   7..11: Port mirrors of 5..1
export function ringPoints(p) {
  return [
    [0, p.yTop],
    [p.zDT, p.yDT],
    [p.zUS, p.yUS],
    [p.zUF, p.yUF],
    [p.zLF, p.yLF],
    [p.zVB, p.yVB],
    [0, p.yBot],
    [-p.zVB, p.yVB],
    [-p.zLF, p.yLF],
    [-p.zUF, p.yUF],
    [-p.zUS, p.yUS],
    [-p.zDT, p.yDT],
  ];
}

// Forward Armored Hull (x = +38 .. +258)
export const FORWARD_STATIONS = [
  { x: 256, yTop: 10.5, zDT: 6.0,  yDT: 10.0, zUS: 13.0, yUS: 6.0,  zUF: 18.0, yUF: 1.5,  zLF: 15.5, yLF: -5.5, zVB: 8.5,  yVB: -9.5,  yBot: -10.5 },
  { x: 232, yTop: 15.0, zDT: 8.5,  yDT: 14.3, zUS: 18.5, yUS: 9.2,  zUF: 25.5, yUF: 3.0,  zLF: 22.0, yLF: -8.5, zVB: 12.0, yVB: -13.5, yBot: -14.8 },
  { x: 196, yTop: 22.0, zDT: 12.0, yDT: 21.0, zUS: 25.5, yUS: 14.5, zUF: 34.5, yUF: 6.0,  zLF: 30.5, yLF: -11.5,zVB: 17.0, yVB: -17.5, yBot: -19.2 },
  { x: 162, yTop: 28.5, zDT: 15.0, yDT: 27.6, zUS: 30.0, yUS: 20.5, zUF: 40.5, yUF: 9.5,  zLF: 37.5, yLF: -13.5,zVB: 21.0, yVB: -20.8, yBot: -22.5 },
  { x: 138, yTop: 31.0, zDT: 16.0, yDT: 30.0, zUS: 31.5, yUS: 22.8, zUF: 42.5, yUF: 11.2, zLF: 39.5, yLF: -14.2,zVB: 22.0, yVB: -21.8, yBot: -23.5 },
  { x: 108, yTop: 31.2, zDT: 16.2, yDT: 30.2, zUS: 31.8, yUS: 23.0, zUF: 43.0, yUF: 11.5, zLF: 40.0, yLF: -14.5,zVB: 22.5, yVB: -22.2, yBot: -24.0 },
  { x: 72,  yTop: 31.0, zDT: 16.2, yDT: 30.0, zUS: 31.6, yUS: 22.8, zUF: 42.6, yUF: 11.2, zLF: 39.6, yLF: -14.5,zVB: 22.0, yVB: -22.2, yBot: -24.0 },
  { x: 42,  yTop: 28.5, zDT: 14.5, yDT: 27.4, zUS: 28.5, yUS: 20.0, zUF: 38.0, yUF: 9.0,  zLF: 34.5, yLF: -13.5,zVB: 18.5, yVB: -20.5, yBot: -22.0 },
  { x: 24,  yTop: 22.0, zDT: 11.0, yDT: 21.0, zUS: 20.0, yUS: 15.0, zUF: 25.0, yUF: 6.5,  zLF: 23.0, yLF: -11.0,zVB: 12.5, yVB: -16.5, yBot: -18.0 },
];

// Midship Inner Armored Core Spine (x = -132 .. +32) — waisted so external trusswork,
// cryo tank farm, hangars & pipes shine dramatically!
export const MIDSHIP_CORE_STATIONS = [
  { x: 30,   yTop: 18.0, zDT: 8.5, yDT: 17.5, zUS: 14.5, yUS: 12.5, zUF: 17.5, yUF: 5.5, zLF: 17.0, yLF: -8.0, zVB: 11.0, yVB: -13.0, yBot: -14.5 },
  { x: -10,  yTop: 16.5, zDT: 8.0, yDT: 16.0, zUS: 13.5, yUS: 11.2, zUF: 16.2, yUF: 5.0, zLF: 15.8, yLF: -7.5, zVB: 10.2, yVB: -12.0, yBot: -13.5 },
  { x: -60,  yTop: 16.5, zDT: 8.0, yDT: 16.0, zUS: 13.5, yUS: 11.2, zUF: 16.2, yUF: 5.0, zLF: 15.8, yLF: -7.5, zVB: 10.2, yVB: -12.0, yBot: -13.5 },
  { x: -110, yTop: 18.0, zDT: 8.8, yDT: 17.4, zUS: 15.0, yUS: 12.5, zUF: 18.5, yUF: 6.0, zLF: 18.0, yLF: -8.5, zVB: 11.5, yVB: -13.5, yBot: -15.0 },
  { x: -136, yTop: 23.0, zDT: 11.5,yDT: 22.0, zUS: 21.0, yUS: 16.5, zUF: 27.0, yUF: 8.0, zLF: 26.0, yLF: -11.5,zVB: 15.0, yVB: -18.0, yBot: -20.0 },
];

// Aft Reactor & Drive Engineering Block (x = -258 .. -132)
export const AFT_STATIONS = [
  { x: -128, yTop: 23.5, zDT: 11.8, yDT: 22.5, zUS: 21.5, yUS: 17.0, zUF: 27.5, yUF: 8.5,  zLF: 26.5, yLF: -12.0, zVB: 15.5, yVB: -18.5, yBot: -20.5 },
  { x: -152, yTop: 29.0, zDT: 15.5, yDT: 28.0, zUS: 31.0, yUS: 21.5, zUF: 40.5, yUF: 10.5, zLF: 39.0, yLF: -14.5, zVB: 23.5, yVB: -23.0, yBot: -25.0 },
  { x: -184, yTop: 31.5, zDT: 17.5, yDT: 30.2, zUS: 34.5, yUS: 23.2, zUF: 44.0, yUF: 11.8, zLF: 43.0, yLF: -15.8, zVB: 26.5, yVB: -24.5, yBot: -26.5 },
  { x: -222, yTop: 31.0, zDT: 17.5, yDT: 29.6, zUS: 34.0, yUS: 22.8, zUF: 43.5, yUF: 11.5, zLF: 42.5, yLF: -15.8, zVB: 26.5, yVB: -24.2, yBot: -26.2 },
  { x: -252, yTop: 27.5, zDT: 15.5, yDT: 26.2, zUS: 30.5, yUS: 20.0, zUF: 39.5, yUF: 9.8,  zLF: 38.5, yLF: -14.2, zVB: 23.5, yVB: -21.8, yBot: -23.8 },
  { x: -262, yTop: 24.5, zDT: 14.0, yDT: 23.2, zUS: 28.0, yUS: 17.5, zUF: 36.5, yUF: 8.2,  zLF: 36.0, yLF: -13.0, zVB: 21.5, yVB: -19.8, yBot: -21.5 },
];

// Build a clean faceted/beveled BufferGeometry loft with physical meter-scale UVs
// and capped ends. Uses non-indexed flat/hard-chamfered normals per facet strip so
// beveled armor plates catch razor-sharp specular highlights from sunrise light!
export function buildLoftGeometry(stations, uvScale = 24, { capFront = true, capBack = true, creaseDot = 0.88 } = {}) {
  const rings = stations.map((s) => {
    const pts = ringPoints(s);
    return pts.map(([z, y]) => new THREE.Vector3(s.x, y, z));
  });

  const nRing = rings[0].length;
  const positions = [];
  const normals = [];
  const uvs = [];

  // Precompute perimeter distance around first reference ring for stable meter-scale V
  const vCoords = [0];
  const midRing = rings[Math.floor(rings.length / 2)];
  for (let j = 0; j < nRing; j++) {
    const a = midRing[j];
    const b = midRing[(j + 1) % nRing];
    vCoords.push(vCoords[j] + a.distanceTo(b));
  }

  // Note on winding: stations can go +X -> -X or -X -> +X. Ensure outward winding.
  const dirSign = stations[stations.length - 1].x < stations[0].x ? 1 : -1;

  const pushTri = (a, b, c, uva, uvb, uvc) => {
    const e1 = new THREE.Vector3().subVectors(b, a);
    const e2 = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uvs.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
  };

  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const u0 = stations[i].x / uvScale;
    const u1 = stations[i + 1].x / uvScale;

    for (let j = 0; j < nRing; j++) {
      const jn = (j + 1) % nRing;
      const v0 = vCoords[j] / uvScale;
      const v1 = vCoords[j + 1] / uvScale;

      const p00 = r0[j];
      const p01 = r0[jn];
      const p10 = r1[j];
      const p11 = r1[jn];

      // Determine winding so normal points away from centerline (x, 0, 0)
      const cx = (p00.x + p01.x + p10.x + p11.x) * 0.25;
      const cy = (p00.y + p01.y + p10.y + p11.y) * 0.25;
      const cz = (p00.z + p01.z + p10.z + p11.z) * 0.25;
      const radial = new THREE.Vector3(0, cy, cz);

      const testN = new THREE.Vector3()
        .subVectors(p10, p00)
        .cross(new THREE.Vector3().subVectors(p01, p00));
      if (testN.dot(radial) >= 0) {
        pushTri(p00, p10, p11, [u0, v0], [u1, v0], [u1, v1]);
        pushTri(p00, p11, p01, [u0, v0], [u1, v1], [u0, v1]);
      } else {
        pushTri(p00, p11, p10, [u0, v0], [u1, v1], [u1, v0]);
        pushTri(p00, p01, p11, [u0, v0], [u0, v1], [u1, v1]);
      }
      void cx;
      void dirSign;
      void creaseDot;
    }
  }

  const capRing = (ring, wantDirX) => {
    const center = new THREE.Vector3();
    for (const p of ring) center.add(p);
    center.divideScalar(ring.length);
    for (let j = 0; j < nRing; j++) {
      const a = ring[j];
      const b = ring[(j + 1) % nRing];
      const testN = new THREE.Vector3().subVectors(a, center).cross(new THREE.Vector3().subVectors(b, center));
      const uva = [a.z / uvScale, a.y / uvScale];
      const uvb = [b.z / uvScale, b.y / uvScale];
      const uvc = [center.z / uvScale, center.y / uvScale];
      if (testN.x * wantDirX >= 0) {
        pushTri(center, a, b, uvc, uva, uvb);
      } else {
        pushTri(center, b, a, uvc, uvb, uva);
      }
    }
  };

  if (capFront) {
    const first = stations[0].x >= stations[stations.length - 1].x ? rings[0] : rings[rings.length - 1];
    capRing(first, 1);
  }
  if (capBack) {
    const last = stations[0].x < stations[stations.length - 1].x ? rings[0] : rings[rings.length - 1];
    capRing(last, -1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  // Bake ship-local X directly for invariant bow-to-stern power ripple shader
  const shipX = new Float32Array(positions.length / 3);
  for (let i = 0; i < shipX.length; i++) shipX[i] = positions[i * 3];
  geom.setAttribute('aShipX', new THREE.BufferAttribute(shipX, 1));
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

// Evaluate interpolated ring points along a sorted station array (monotone X)
export function interpolateStation(stations, x) {
  const asc = stations[0].x < stations[stations.length - 1].x;
  const list = asc ? stations : [...stations].reverse();
  if (x <= list[0].x) return ringPoints(list[0]).map(([z, y]) => new THREE.Vector3(x, y, z));
  if (x >= list[list.length - 1].x) {
    return ringPoints(list[list.length - 1]).map(([z, y]) => new THREE.Vector3(x, y, z));
  }
  for (let i = 0; i < list.length - 1; i++) {
    const s0 = list[i];
    const s1 = list[i + 1];
    if (x >= s0.x && x <= s1.x) {
      const t = (x - s0.x) / (s1.x - s0.x);
      const r0 = ringPoints(s0);
      const r1 = ringPoints(s1);
      return r0.map(([z0, y0], j) => new THREE.Vector3(x, y0 + (r1[j][1] - y0) * t, z0 + (r1[j][0] - z0) * t));
    }
  }
  return ringPoints(list[0]).map(([z, y]) => new THREE.Vector3(x, y, z));
}

// Sample an exact point + orthonormal tangent frame on hull facet `faceIdx` (0..11)
// at axial coordinate `x` and across-face parameter `s` (0..1).
// Returns { pos, normal, tangentX, tangentS } where normal points strictly outward!
export function sampleHullFace(stations, x, faceIdx, s = 0.5) {
  const dx = 0.5;
  const xMin = Math.min(stations[0].x, stations[stations.length - 1].x);
  const xMax = Math.max(stations[0].x, stations[stations.length - 1].x);
  const xc = Math.max(xMin + 0.01, Math.min(xMax - 0.01, x));
  const x0 = Math.max(xMin, xc - dx);
  const x1 = Math.min(xMax, xc + dx);

  const r = interpolateStation(stations, xc);
  const r0 = interpolateStation(stations, x0);
  const r1 = interpolateStation(stations, x1);

  const j = ((faceIdx % 12) + 12) % 12;
  const jn = (j + 1) % 12;

  const pA = r[j];
  const pB = r[jn];
  const pos = new THREE.Vector3().lerpVectors(pA, pB, s);

  const pA0 = r0[j], pB0 = r0[jn];
  const pA1 = r1[j], pB1 = r1[jn];
  const pos0 = new THREE.Vector3().lerpVectors(pA0, pB0, s);
  const pos1 = new THREE.Vector3().lerpVectors(pA1, pB1, s);

  const tangentS = new THREE.Vector3().subVectors(pB, pA).normalize();
  const rawTanX = new THREE.Vector3().subVectors(pos1, pos0).normalize();
  const normal = new THREE.Vector3().crossVectors(rawTanX, tangentS).normalize();

  // Orient outward away from centerline
  if (normal.dot(new THREE.Vector3(0, pos.y, pos.z)) < 0) normal.negate();

  // Gram-Schmidt tangentX so {tangentX, normal, tangentS} is clean right-handed frame
  const tangentX = rawTanX.clone().addScaledVector(normal, -rawTanX.dot(normal)).normalize();
  const bitangent = new THREE.Vector3().crossVectors(tangentX, normal).normalize();

  return {
    pos,
    normal,
    tangentX,
    tangentS: bitangent,
    faceWidth: pA.distanceTo(pB),
    pA,
    pB,
  };
}

// Compute quaternion aligning local +X -> tangentX, local +Y -> normal, local +Z -> tangentS
export function basisQuaternion(tangentX, normal, tangentZ) {
  const m = new THREE.Matrix4().makeBasis(tangentX, normal, tangentZ);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

// Create a BoxGeometry whose UVs are scaled strictly in real-world meters on all 6 faces
// so long beams, armor plates, and thin edges never show stretched plank-like textures.
export function makeMetricBoxGeometry(w, h, d, uvScale = 20) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // BoxGeometry face order: +X (d,h), -X (d,h), +Y (w,d), -Y (w,d), +Z (w,h), -Z (w,h)
  const dims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f];
    const base = f * 4;
    for (let k = 0; k < 4; k++) {
      uv.setXY(base + k, uv.getX(base + k) * (su / uvScale), uv.getY(base + k) * (sv / uvScale));
    }
  }
  uv.needsUpdate = true;
  return g;
}

// Build a form-fitting 12-vertex chamfered armor collar/band hugging a station loft
// from xStart to xEnd, expanded outward radially by `expand` meters — zero boxy corners!
export function buildHullCollarGeometry(stations, xStart, xEnd, expand = 0.75, uvScale = 20) {
  const xa = Math.max(xStart, xEnd);
  const xb = Math.min(xStart, xEnd);
  const ra = interpolateStation(stations, xa);
  const rb = interpolateStation(stations, xb);

  const expandRing = (ring, amt) =>
    ring.map((p) => {
      const radial = new THREE.Vector3(0, p.y, p.z);
      const len = radial.length();
      if (len < 0.001) return p.clone();
      return p.clone().addScaledVector(radial.divideScalar(len), amt);
    });

  const outerA = expandRing(ra, expand);
  const outerB = expandRing(rb, expand);
  const innerA = ra;
  const innerB = rb;

  const positions = [];
  const normals = [];
  const uvs = [];
  const pushTri = (a, b, c, uva, uvb, uvc) => {
    const e1 = new THREE.Vector3().subVectors(b, a);
    const e2 = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uvs.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
  };

  const nRing = outerA.length;
  for (let j = 0; j < nRing; j++) {
    const jn = (j + 1) % nRing;
    const wSeg = outerA[j].distanceTo(outerA[jn]) / uvScale;
    const lSeg = (xa - xb) / uvScale;

    // Outer band face
    const p00 = outerA[j], p01 = outerA[jn], p10 = outerB[j], p11 = outerB[jn];
    const radial = new THREE.Vector3(0, (p00.y + p01.y) * 0.5, (p00.z + p01.z) * 0.5);
    const tn = new THREE.Vector3().subVectors(p10, p00).cross(new THREE.Vector3().subVectors(p01, p00));
    if (tn.dot(radial) >= 0) {
      pushTri(p00, p10, p11, [0, 0], [lSeg, 0], [lSeg, wSeg]);
      pushTri(p00, p11, p01, [0, 0], [lSeg, wSeg], [0, wSeg]);
    } else {
      pushTri(p00, p11, p10, [0, 0], [lSeg, wSeg], [lSeg, 0]);
      pushTri(p00, p01, p11, [0, 0], [0, wSeg], [lSeg, wSeg]);
    }

    // Forward (+X) bevel cap rim
    const ia = innerA[j], ian = innerA[jn];
    const tCapA = new THREE.Vector3().subVectors(p01, p00).cross(new THREE.Vector3().subVectors(ia, p00));
    if (tCapA.x >= 0) {
      pushTri(p00, p01, ian, [0, 0], [wSeg, 0], [wSeg, expand / uvScale]);
      pushTri(p00, ian, ia, [0, 0], [wSeg, expand / uvScale], [0, expand / uvScale]);
    } else {
      pushTri(p00, ian, p01, [0, 0], [wSeg, expand / uvScale], [wSeg, 0]);
      pushTri(p00, ia, ian, [0, 0], [0, expand / uvScale], [wSeg, expand / uvScale]);
    }

    // Aft (-X) bevel cap rim
    const ib = innerB[j], ibn = innerB[jn];
    const tCapB = new THREE.Vector3().subVectors(p11, p10).cross(new THREE.Vector3().subVectors(ib, p10));
    if (tCapB.x <= 0) {
      pushTri(p10, p11, ibn, [0, 0], [wSeg, 0], [wSeg, expand / uvScale]);
      pushTri(p10, ibn, ib, [0, 0], [wSeg, expand / uvScale], [0, expand / uvScale]);
    } else {
      pushTri(p10, ibn, p11, [0, 0], [wSeg, expand / uvScale], [wSeg, 0]);
      pushTri(p10, ib, ibn, [0, 0], [0, expand / uvScale], [wSeg, expand / uvScale]);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  stampShipX(g, 0);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// Helper to stamp aShipX onto any BufferGeometry transformed by a local matrix or offset
export function stampShipX(geometry, xOffset = 0, matrix = null) {
  const pos = geometry.attributes.position;
  const arr = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (matrix) v.applyMatrix4(matrix);
    arr[i] = v.x + xOffset;
  }
  geometry.setAttribute('aShipX', new THREE.BufferAttribute(arr, 1));
  return geometry;
}

// Exact hero weld anchor coordinate & tangent basis (shared across hull/weldZone/greebles/index)
export function getWeldFrame() {
  // Forward starboard upper shoulder bevel (facet 1: dorsal flat -> upper shoulder)
  // Positioned right where sunlight rakes across the bevel and the bridge rises behind!
  return sampleHullFace(FORWARD_STATIONS, 126.0, 1, 0.48);
}

// Exact engine layout specification (7 fusion torch bells, strictly non-intersecting)
export const ENGINE_SPECS = [
  { id: 'main_center', role: 'primary',   xExit: -296.0, y: -2.0,  z: 0.0,   rExit: 10.6, rThroat: 3.1, length: 38.0 },
  { id: 'main_stbd',   role: 'primary',   xExit: -292.0, y: -2.0,  z: 26.2,  rExit: 9.8,  rThroat: 2.9, length: 35.0 },
  { id: 'main_port',   role: 'primary',   xExit: -292.0, y: -2.0,  z: -26.2, rExit: 9.8,  rThroat: 2.9, length: 35.0 },
  { id: 'sec_up_stbd', role: 'secondary', xExit: -284.0, y: 14.5,  z: 15.2,  rExit: 5.5,  rThroat: 1.7, length: 26.0 },
  { id: 'sec_up_port', role: 'secondary', xExit: -284.0, y: 14.5,  z: -15.2, rExit: 5.5,  rThroat: 1.7, length: 26.0 },
  { id: 'sec_lo_stbd', role: 'secondary', xExit: -284.0, y: -16.5, z: 15.2,  rExit: 5.5,  rThroat: 1.7, length: 26.0 },
  { id: 'sec_lo_port', role: 'secondary', xExit: -284.0, y: -16.5, z: -15.2, rExit: 5.5,  rThroat: 1.7, length: 26.0 },
];
