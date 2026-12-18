import * as THREE from 'three';

// Envelope aligned strictly inside CONTRACT.md (up in [-3.8, +0.5], |x| <= 2.0)
// AND strictly inside train_ext hull (Y_BELLY=-3.72, Y_BELT=-1.86..-1.58, Y_CROWN_GLASS=+0.56,
// HW_BELLY=1.48, HW_CHASSIS=2.04, HW_BELT=1.98, LEAD_BODY_FRONT_Z=5.2, LEAD_NOSE_TIP_Z=16.0).
export const CAR_HALF_LEN = 11.0;
export const BELLOWS_GAP = 1.6;
export const CAR_SPACING_M = CAR_HALF_LEN * 2 + BELLOWS_GAP; // 23.6 m center-to-center
export const LEAD_BODY_FRONT_Z = 5.2;
export const LEAD_INTERIOR_NOSE_Z = 9.45; // sits strictly inside train_ext windshield bay (s=0..0.42 => z=5.2..9.73)!

// Exact replica of train_ext's windshield upper arch curve (s in [0..0.42]) so our nose liner
// and cockpit collar nestle cleanly inside train_ext's panoramic glass with zero clipping.
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function evalTrainExtNoseArch(s, theta, inset = 0.09) {
  const len = 10.8;
  const z = LEAD_BODY_FRONT_Z + s * len;
  const widthScale = Math.pow(Math.max(0.0, 1.0 - Math.pow(s, 1.72)), 0.62);
  const hw = Math.max(0.08, 2.10 * widthScale) - inset;
  const yBelly = -3.72 + 0.78 * Math.pow(s, 1.38);
  const yTop = 0.56 - 1.68 * smoothstep(0.0, 0.42, s) - inset * 0.65;
  const midY = 0.5 * (yTop + yBelly);
  const radY = 0.5 * (yTop - yBelly);
  const upperFlatten = smoothstep(0.28, 0.85, s);
  const ca = Math.cos(theta);
  const sa = Math.sin(theta);
  const expX = 0.80 - 0.18 * upperFlatten;
  const expY = 0.86 + 0.35 * upperFlatten;
  const px = Math.sign(ca) * Math.pow(Math.abs(ca), expX) * hw;
  const py = midY + Math.pow(Math.max(0, sa), expY) * radY;
  return new THREE.Vector3(px, Math.max(-1.86, py), z);
}

export function createNoseWindshieldLinerGeometry(sMax = 0.40, sSegs = 14, thetaSegs = 32, inset = 0.09) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let is = 0; is <= sSegs; is++) {
    const us = is / sSegs;
    const s = us * sMax;
    for (let it = 0; it <= thetaSegs; it++) {
      const ut = it / thetaSegs;
      const theta = 0.05 * Math.PI + ut * 0.90 * Math.PI;
      const p = evalTrainExtNoseArch(s, theta, inset);
      positions.push(p.x, p.y, p.z);
      uvs.push(us * 0.4, ut);
    }
  }
  const stride = thetaSegs + 1;
  for (let is = 0; is < sSegs; is++) {
    for (let it = 0; it < thetaSegs; it++) {
      const a = is * stride + it;
      const b = (is + 1) * stride + it;
      const c = (is + 1) * stride + (it + 1);
      const d = is * stride + (it + 1);
      indices.push(a, d, c, a, c, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Deterministic arc-length lookup on track.TRACK_CURVE so Car 2 sits
 * at the exact 23.6 m center-to-center spacing behind Car 1 along any curve.
 */
export function createArcTable(track, samples = 2048) {
  const curve = track.TRACK_CURVE;
  const sArr = new Float64Array(samples + 1);
  const lArr = new Float64Array(samples + 1);
  let prev = curve.getPointAt(0);
  let acc = 0;
  sArr[0] = 0;
  lArr[0] = 0;
  for (let i = 1; i <= samples; i++) {
    const s = i / samples;
    const p = curve.getPointAt(s);
    acc += p.distanceTo(prev);
    sArr[i] = s;
    lArr[i] = acc;
    prev = p;
  }

  function sToMeters(s) {
    const sc = Math.max(0, Math.min(1, s));
    const f = sc * samples;
    const i0 = Math.min(samples - 1, Math.floor(f));
    const frac = f - i0;
    return lArr[i0] + (lArr[i0 + 1] - lArr[i0]) * frac;
  }

  function metersToS(m) {
    const mc = Math.max(0, Math.min(acc, m));
    let lo = 0;
    let hi = samples;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (lArr[mid] <= mc) lo = mid;
      else hi = mid;
    }
    const seg = Math.max(1e-9, lArr[lo + 1] - lArr[lo]);
    const frac = (mc - lArr[lo]) / seg;
    return Math.max(0.0001, Math.min(0.9999, sArr[lo] + (sArr[lo + 1] - sArr[lo]) * frac));
  }

  function offsetS(sBase, deltaMeters) {
    return metersToS(sToMeters(sBase) + deltaMeters);
  }

  return { totalLen: acc, sToMeters, metersToS, offsetS };
}

/**
 * Exact cabin cross-section envelope parameters at car-local z.
 */
export function getCabinSection(z, isLead = false) {
  let wScale = 1.0;
  let yFloor = -3.56;
  let yLower = -2.84;
  let yBelt = -1.90;
  let yCrown = 0.45; // strictly <= +0.50 m and under train_ext Y_CROWN_GLASS (+0.56)

  // Slight elegant waist rise near non-nose ends to mirror train_ext beltYAtZ
  const rearDist = z - (-CAR_HALF_LEN);
  if (rearDist < 3.0) {
    const u = Math.max(0, 1 - rearDist / 3.0);
    yBelt += 0.22 * u * u;
  }
  if (!isLead) {
    const frontDist = CAR_HALF_LEN - z;
    if (frontDist < 3.0) {
      const u = Math.max(0, 1 - frontDist / 3.0);
      yBelt += 0.22 * u * u;
    }
  } else if (z > LEAD_BODY_FRONT_Z) {
    // Sleek bullet-train cockpit nose taper inside train_ext nose cone (5.2 .. 16.0)
    const u = Math.max(0, Math.min(1, (z - LEAD_BODY_FRONT_Z) / (LEAD_INTERIOR_NOSE_Z - LEAD_BODY_FRONT_Z)));
    wScale = 1.0 - 0.56 * Math.pow(u, 1.65);
    yCrown = 0.45 - 1.98 * Math.pow(u, 1.55);
    yBelt = -1.90 - 0.48 * Math.pow(u, 1.45);
    yFloor = -3.56 + 0.42 * Math.pow(u, 2.2);
    yLower = -2.84 + 0.08 * Math.pow(u, 1.8);
  }

  return {
    wScale,
    hwFloor: 1.40 * wScale,
    hwLower: 1.86 * wScale, // <= 2.00 and inside train_ext HW_CHASSIS=2.04
    hwBelt: 1.88 * wScale,  // <= 2.00 and inside train_ext HW_BELT=1.98
    yFloor,
    yLower,
    yBelt,
    yCrown
  };
}

/**
 * Sample the curved panoramic dome arch point for theta in [0..PI]:
 * 0 = right beltline (+x), PI/2 = zenith crown (0, yCrown), PI = left beltline (-x).
 */
export function sampleDomePoint(sec, theta, inset = 0) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  // Super-ellipse blend for spacious luxury shoulder headroom
  const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.86);
  const sy = Math.pow(Math.max(0, s), 0.78);
  const rx = Math.max(0.15, sec.hwBelt - inset);
  const ry = Math.max(0.15, sec.yCrown - sec.yBelt - inset * 0.75);
  return new THREE.Vector2(sx * rx, sec.yBelt + sy * ry);
}

/**
 * Full structural cross-section loop from left lower corner -> left wall -> dome -> right wall -> right lower corner.
 */
export function sampleFullRibPoints(sec, domeSegs = 28, inset = 0) {
  const pts = [];
  pts.push(new THREE.Vector2(-sec.hwFloor + inset * 0.4, sec.yFloor));
  pts.push(new THREE.Vector2(-sec.hwLower + inset * 0.8, sec.yLower));
  for (let i = domeSegs; i >= 0; i--) {
    const theta = (i / domeSegs) * Math.PI;
    pts.push(sampleDomePoint(sec, theta, inset));
  }
  pts.push(new THREE.Vector2(sec.hwLower - inset * 0.8, sec.yLower));
  pts.push(new THREE.Vector2(sec.hwFloor - inset * 0.4, sec.yFloor));
  return pts;
}

/**
 * Builds a swept curved rectangular/chamfered arch rib following the cabin cross-section.
 */
export function createArchRibGeometry(z, isLead, { depthZ = 0.16, radialThick = 0.12, domeSegs = 32, inset = 0.015, thetaMin = 0, thetaMax = Math.PI, includeLowerWalls = true } = {}) {
  const sec = getCabinSection(z, isLead);
  const pts2 = [];
  if (includeLowerWalls && thetaMin <= 0.01 && thetaMax >= Math.PI - 0.01) {
    pts2.push(new THREE.Vector2(-sec.hwFloor + inset * 0.4, sec.yFloor));
    pts2.push(new THREE.Vector2(-sec.hwLower + inset * 0.8, sec.yLower));
  }
  for (let i = domeSegs; i >= 0; i--) {
    const f = i / domeSegs;
    const theta = thetaMin + (thetaMax - thetaMin) * f;
    pts2.push(sampleDomePoint(sec, theta, inset));
  }
  if (includeLowerWalls && thetaMin <= 0.01 && thetaMax >= Math.PI - 0.01) {
    pts2.push(new THREE.Vector2(sec.hwLower - inset * 0.8, sec.yLower));
    pts2.push(new THREE.Vector2(sec.hwFloor - inset * 0.4, sec.yFloor));
  }

  // Taper rib thickness thinner toward zenith crown so roof stays extraordinarily open & sculptural!
  const positions = [];
  const uvs = [];
  const indices = [];

  const n = pts2.length;
  const ringPts = 4; // 4 corners of rectangular cross-section (inner-rear, outer-rear, outer-front, inner-front)

  for (let i = 0; i < n; i++) {
    const p = pts2[i];
    const pPrev = pts2[Math.max(0, i - 1)];
    const pNext = pts2[Math.min(n - 1, i + 1)];
    const tx = pNext.x - pPrev.x;
    const ty = pNext.y - pPrev.y;
    const len = Math.hypot(tx, ty) || 1;
    // Inward normal pointing toward interior center (0, -2.1)
    let nx = -ty / len;
    let ny = tx / len;
    if (nx * (0 - p.x) + ny * (-2.1 - p.y) < 0) {
      nx = -nx; ny = -ny;
    }

    const crownFrac = THREE.MathUtils.clamp((p.y - sec.yBelt) / Math.max(0.2, sec.yCrown - sec.yBelt), 0, 1);
    const localThick = radialThick * (1.0 - 0.36 * crownFrac);
    const localDz = depthZ * (1.0 - 0.28 * crownFrac);

    const hz = localDz * 0.5;
    const ox = p.x;
    const oy = p.y;
    const ix = p.x + nx * localThick;
    const iy = p.y + ny * localThick;

    // Ring ordering counter-clockwise around the cross-section
    positions.push(
      ix, iy, z - hz,
      ox, oy, z - hz,
      ox, oy, z + hz,
      ix, iy, z + hz
    );
    const vCoord = i / (n - 1);
    uvs.push(
      0, vCoord * 4,
      0.33, vCoord * 4,
      0.66, vCoord * 4,
      1, vCoord * 4
    );
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * ringPts;
    const b = (i + 1) * ringPts;
    for (let k = 0; k < ringPts; k++) {
      const k2 = (k + 1) % ringPts;
      indices.push(a + k, b + k, b + k2);
      indices.push(a + k, b + k2, a + k2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the continuous panoramic glass canopy vault (or lower hull wall) along z0..z1.
 */
export function createLongitudinalShellGeometry(z0, z1, isLead, {
  zSegs = 28,
  thetaSegs = 32,
  mode = 'dome', // 'dome' | 'lowerLeft' | 'lowerRight'
  inset = 0.025
} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  if (mode === 'dome') {
    for (let iz = 0; iz <= zSegs; iz++) {
      const uz = iz / zSegs;
      const z = z0 + (z1 - z0) * uz;
      const sec = getCabinSection(z, isLead);
      for (let it = 0; it <= thetaSegs; it++) {
        const ut = it / thetaSegs;
        const theta = ut * Math.PI;
        const p = sampleDomePoint(sec, theta, inset);
        positions.push(p.x, p.y, z);
        uvs.push(uz, ut);
      }
    }
    const stride = thetaSegs + 1;
    for (let iz = 0; iz < zSegs; iz++) {
      for (let it = 0; it < thetaSegs; it++) {
        const a = iz * stride + it;
        const b = (iz + 1) * stride + it;
        const c = (iz + 1) * stride + (it + 1);
        const d = iz * stride + (it + 1);
        // Outward-facing normal winding; shader renders BackSide for interior reflections
        indices.push(a, d, c);
        indices.push(a, c, b);
      }
    }
  } else {
    const sign = mode === 'lowerRight' ? 1 : -1;
    const rows = 5;
    for (let iz = 0; iz <= zSegs; iz++) {
      const uz = iz / zSegs;
      const z = z0 + (z1 - z0) * uz;
      const sec = getCabinSection(z, isLead);
      const profile = [
        new THREE.Vector2(sign * (sec.hwFloor - inset * 0.4), sec.yFloor),
        new THREE.Vector2(sign * (sec.hwFloor * 0.65 + sec.hwLower * 0.35 - inset * 0.6), sec.yFloor + 0.16),
        new THREE.Vector2(sign * (sec.hwLower - inset * 0.7), sec.yLower),
        new THREE.Vector2(sign * ((sec.hwLower + sec.hwBelt) * 0.5 - inset * 0.8), (sec.yLower + sec.yBelt) * 0.5),
        new THREE.Vector2(sign * (sec.hwBelt - inset * 0.85), sec.yBelt)
      ];
      for (let ir = 0; ir < rows; ir++) {
        const p = profile[ir];
        positions.push(p.x, p.y, z);
        uvs.push(uz * 3, ir / (rows - 1));
      }
    }
    for (let iz = 0; iz < zSegs; iz++) {
      for (let ir = 0; ir < rows - 1; ir++) {
        const a = iz * rows + ir;
        const b = (iz + 1) * rows + ir;
        const c = (iz + 1) * rows + (ir + 1);
        const d = iz * rows + (ir + 1);
        if (sign > 0) {
          indices.push(a, b, c);
          indices.push(a, c, d);
        } else {
          indices.push(a, c, b);
          indices.push(a, d, c);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek longitudinal trim rail (waist sill, upper haunch brass rail, or LED cove strip).
 */
export function createLongitudinalRailGeometry(z0, z1, isLead, pointFn, { zSegs = 28, radius = 0.032, radialSegs = 6 } = {}) {
  const pts = [];
  for (let i = 0; i <= zSegs; i++) {
    const z = z0 + (z1 - z0) * (i / zSegs);
    const sec = getCabinSection(z, isLead);
    const p = pointFn(sec, z);
    pts.push(new THREE.Vector3(p.x, p.y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, zSegs, radius, radialSegs, false);
}

/**
 * Builds a sculpted luxury cabin floor slab following the tapered nose profile.
 */
export function createFloorSlabGeometry(z0, z1, isLead, { zSegs = 24, halfWidthRatio = 1.0, yOffset = 0, thickness = 0.14 } = {}) {
  const shape = new THREE.Shape();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= zSegs; iz++) {
    const u = iz / zSegs;
    const z = z0 + (z1 - z0) * u;
    const sec = getCabinSection(z, isLead);
    const hw = sec.hwFloor * halfWidthRatio;
    const yTop = sec.yFloor + yOffset;
    const yBot = yTop - thickness;
    // 4 vertices per slice: left-top, right-top, right-bot, left-bot
    positions.push(
      -hw, yTop, z,
      hw, yTop, z,
      hw, yBot, z,
      -hw, yBot, z
    );
    uvs.push(
      0, u * 1.0,
      1, u * 1.0,
      1, u * 1.0,
      0, u * 1.0
    );
  }
  for (let iz = 0; iz < zSegs; iz++) {
    const a = iz * 4;
    const b = (iz + 1) * 4;
    // Top face (+Y)
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    // Right face (+X)
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
    // Bottom face (-Y)
    indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
    // Left face (-X)
    indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
  }
  // End caps
  indices.push(0, 1, 2, 0, 2, 3);
  const last = zSegs * 4;
  indices.push(last + 0, last + 2, last + 1, last + 0, last + 3, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved holographic display surface (gentle concave arc toward viewer).
 */
export function createCurvedHudGeometry(width, height, arcAngle = 0.42, segs = 24) {
  const geo = new THREE.PlaneGeometry(width, height, segs, 6);
  const pos = geo.attributes.position;
  const r = width / Math.max(0.01, arcAngle);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const ang = x / r;
    pos.setX(i, Math.sin(ang) * r);
    // Curves back toward camera (-Z) on left/right edges for wraparound cockpit feel
    pos.setZ(i, -(r - Math.cos(ang) * r));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a sculptural luxury first-class lounge suite:
 * - Brushed-brass pedestal base & footrest bar
 * - Curved matte-carbon monocoque outer shell
 * - Oiled American walnut flanking cheek panels
 * - Multi-cushion stitched cognac leather seat pan, lumbar/shoulder backrest, wing headrest & ottoman
 * - Integrated gooseneck brushed-brass reading halo lamp
 */
export function createLoungeSeat({ mats, haloTex, side = 1, isCaptain = false, includeLamp = true, rand }) {
  const g = new THREE.Group();
  const s = isCaptain ? 0.96 : 1.0;

  // Pedestal base plate & fluted brass column
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * s, 0.34 * s, 0.04, 18),
    mats.brass
  );
  basePlate.position.y = 0.02;
  g.add(basePlate);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095 * s, 0.135 * s, 0.30, 14),
    mats.carbon
  );
  ped.position.y = 0.19;
  g.add(ped);

  const pedRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.115 * s, 0.014, 8, 18),
    mats.brass
  );
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 0.31;
  g.add(pedRing);

  // Curved carbon monocoque outer shell (profile extruded cleanly across seat width)
  const shellShape = new THREE.Shape();
  shellShape.moveTo(0.26, 0.34);
  shellShape.quadraticCurveTo(-0.08, 0.31, -0.25, 0.38);
  shellShape.quadraticCurveTo(-0.34, 0.44, -0.44, 0.72);
  shellShape.quadraticCurveTo(-0.56, 1.04, -0.60, 1.24);
  shellShape.lineTo(-0.53, 1.26);
  shellShape.quadraticCurveTo(-0.46, 1.04, -0.35, 0.74);
  shellShape.quadraticCurveTo(-0.26, 0.48, -0.18, 0.43);
  shellShape.lineTo(0.26, 0.39);
  shellShape.closePath();

  const shellW = isCaptain ? 0.62 : 0.68;
  const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
    depth: shellW,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3
  });
  shellGeo.center();
  // Rotate so shape's +X faces +Z forward
  shellGeo.rotateY(-Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, mats.carbon);
  shell.position.set(0, 0.78, -0.14);
  g.add(shell);

  // Dark walnut sculpted veneer side cheeks
  for (const dir of [-1, 1]) {
    const cheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.34, 0.56),
      mats.walnut
    );
    cheek.position.set(dir * (shellW * 0.5 + 0.018), 0.56, -0.02);
    cheek.rotation.x = -0.16;
    g.add(cheek);

    // Sleek brushed-brass armrest ribbon crowning each cheek
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * (shellW * 0.5 + 0.01), 0.74, -0.26),
      new THREE.Vector3(dir * (shellW * 0.5 + 0.02), 0.73, 0.06),
      new THREE.Vector3(dir * (shellW * 0.5 + 0.015), 0.67, 0.25),
      new THREE.Vector3(dir * (shellW * 0.5 + 0.01), 0.44, 0.28)
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 14, 0.024, 8, false), mats.brass);
    g.add(arm);

    // Soft padded leather arm bolster
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.034, 0.36),
      mats.leatherDark
    );
    pad.position.set(dir * (shellW * 0.5 + 0.015), 0.755, 0.01);
    g.add(pad);
  }

  // Rounded contoured seat cushion with wrapped front bullnose edge
  const seatMat = isCaptain ? mats.leatherDark : mats.leather;
  const seatPanShape = new THREE.Shape();
  seatPanShape.moveTo(-0.27, -0.05);
  seatPanShape.lineTo(0.24, -0.05);
  seatPanShape.quadraticCurveTo(0.31, -0.05, 0.30, 0.015);
  seatPanShape.quadraticCurveTo(0.29, 0.068, 0.22, 0.068);
  seatPanShape.lineTo(-0.25, 0.058);
  seatPanShape.quadraticCurveTo(-0.30, 0.04, -0.27, -0.05);
  const panGeo = new THREE.ExtrudeGeometry(seatPanShape, {
    depth: shellW - 0.09,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 3
  });
  panGeo.center();
  panGeo.rotateY(-Math.PI / 2);
  const seatPan = new THREE.Mesh(panGeo, seatMat);
  seatPan.position.set(0, 0.45, 0.03);
  seatPan.rotation.x = -0.09;
  g.add(seatPan);

  // Side thigh bolsters (tapered smoothly into seat sides)
  for (const dir of [-1, 1]) {
    const bol = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.42, 6, 12),
      seatMat
    );
    bol.rotation.x = Math.PI / 2 - 0.09;
    bol.position.set(dir * (shellW * 0.5 - 0.055), 0.495, 0.03);
    g.add(bol);
  }

  // Softly beveled stitched backrest cushion (kept low <= 1.24 m above platform so cabinPov clears!)
  const backH = isCaptain ? 0.64 : 0.70;
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.05, -backH * 0.5);
  backShape.lineTo(0.045, -backH * 0.5);
  backShape.quadraticCurveTo(0.072, 0, 0.045, backH * 0.5);
  backShape.lineTo(-0.05, backH * 0.5);
  backShape.closePath();
  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: shellW - 0.11,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.020,
    bevelSegments: 3
  });
  backGeo.center();
  backGeo.rotateY(-Math.PI / 2);
  const backPad = new THREE.Mesh(backGeo, seatMat);
  backPad.position.set(0, 0.79, -0.24);
  backPad.rotation.x = -0.34;
  g.add(backPad);

  // Sculpted plush cream headrest pillow + smoothly curved wrap-around side bolsters (zero boxy tabs!)
  const headH = isCaptain ? 0.16 : 0.19;
  const headPad = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.072, shellW * 0.40, 8, 14),
    isCaptain ? mats.leather : mats.leatherCream
  );
  headPad.rotation.z = Math.PI / 2;
  headPad.scale.set(1.0, 0.85, 0.72);
  headPad.position.set(0, 1.13, -0.36);
  headPad.rotation.x = -0.26;
  g.add(headPad);

  for (const dir of [-1, 1]) {
    const wing = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.040, headH * 0.72, 6, 10),
      seatMat
    );
    wing.position.set(dir * (shellW * 0.30), 1.07, -0.31);
    wing.rotation.y = -dir * 0.48;
    wing.rotation.x = -0.30;
    wing.rotation.z = dir * 0.12;
    g.add(wing);
  }

  // Brass emblem clasp bar on back shell (visible from behind / trailing angles!)
  const clasp = new THREE.Mesh(
    new THREE.BoxGeometry(shellW * 0.55, 0.024, 0.022),
    mats.brass
  );
  clasp.position.set(0, 0.94, -0.45);
  clasp.rotation.x = -0.34;
  g.add(clasp);

  // Subtle rounded reclining calf ottoman (non-captain suites)
  if (!isCaptain) {
    const ottoShape = new THREE.Shape();
    ottoShape.moveTo(-0.13, -0.028);
    ottoShape.lineTo(0.11, -0.028);
    ottoShape.quadraticCurveTo(0.15, 0.0, 0.11, 0.035);
    ottoShape.lineTo(-0.12, 0.035);
    ottoShape.closePath();
    const ottoGeo = new THREE.ExtrudeGeometry(ottoShape, {
      depth: shellW - 0.16,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    ottoGeo.center();
    ottoGeo.rotateY(-Math.PI / 2);
    const otto = new THREE.Mesh(ottoGeo, seatMat);
    otto.position.set(0, 0.31, 0.41);
    otto.rotation.x = 0.72;
    g.add(otto);
  }

  // Brass-and-walnut floating cocktail side table outboard of lounge chair
  if (!isCaptain) {
    const tx = side * (shellW * 0.5 + 0.16);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.44, 8),
      mats.brass
    );
    stem.position.set(tx, 0.22, 0.24);
    g.add(stem);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.13, 0.022, 18),
      mats.walnut
    );
    top.position.set(tx, 0.45, 0.24);
    g.add(top);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.008, 6, 22),
      mats.brass
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(tx, 0.455, 0.24);
    g.add(rim);

    // Optional crystal tumbler catching warm amber glint
    if (rand && rand() > 0.35) {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.026, 0.085, 12),
        mats.crystal
      );
      glass.position.set(tx + (rand() - 0.5) * 0.05, 0.505, 0.24 + (rand() - 0.5) * 0.04);
      g.add(glass);
    }
  }

  // Delicate gooseneck ceiling/shoulder reading halo lamp
  let haloMat = null;
  if (includeLamp && !isCaptain) {
    const lx = side * (shellW * 0.45);
    const lampCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx, 0.72, -0.34),
      new THREE.Vector3(lx * 1.08, 1.06, -0.44),
      new THREE.Vector3(lx * 0.96, 1.24, -0.32),
      new THREE.Vector3(lx * 0.80, 1.20, -0.18)
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(lampCurve, 14, 0.0085, 6, false), mats.brass);
    g.add(stem);

    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.034, 0.055, 12),
      mats.brass
    );
    shade.position.set(lx * 0.80, 1.18, -0.18);
    shade.rotation.x = 0.55;
    g.add(shade);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 10, 8),
      mats.warmFilament
    );
    bulb.position.set(lx * 0.80, 1.16, -0.16);
    g.add(bulb);

    haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffd08c,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(lx * 0.80, 1.13, -0.14);
    halo.scale.set(0.36, 0.36, 1);
    g.add(halo);
  }

  return { group: g, haloMat };
}

/**
 * Sleek Fresnel rim-lit velvet passenger silhouette seated inside a lounge chair,
 * sculpted with continuous Lathe torso, draped shoulders, and seamless curved arm splines
 * gazing gracefully upward through the panoramic glass roof (zero plastic mannequin look!).
 */
export function createPassengerSilhouette({ mats, side = 1, rand, isCaptain = false }) {
  const g = new THREE.Group();
  const bodyMat = isCaptain ? mats.passengerCaptain : (rand() > 0.5 ? mats.passengerA : mats.passengerB);
  const scale = isCaptain ? 0.96 : 0.92 + rand() * 0.10;

  // Sculpted pelvis bridge uniting thighs seamlessly into the Lathe torso (zero hip gap!)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.155 * scale, 16, 12), bodyMat);
  pelvis.scale.set(1.18, 0.62, 0.92);
  pelvis.position.set(0, 0.56, -0.04);
  g.add(pelvis);

  // Seated tailored trousers / thighs flowing seamlessly into draped coat hem
  for (const dir of [-1, 1]) {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.088 * scale, 0.56, -0.06),
      new THREE.Vector3(dir * 0.102 * scale, 0.555, 0.16),
      new THREE.Vector3(dir * 0.112 * scale, 0.50, 0.34),
      new THREE.Vector3(dir * 0.115 * scale, 0.33, 0.44),
      new THREE.Vector3(dir * 0.116 * scale, 0.21, 0.46)
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 18, 0.064 * scale, 10, false), bodyMat);
    g.add(leg);

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.058 * scale, 10, 8), bodyMat);
    shoe.scale.set(0.82, 0.62, 1.55);
    shoe.position.set(dir * 0.118 * scale, 0.20, 0.50);
    g.add(shoe);
  }

  // Smooth sculpted Lathe torso + draped shoulders + tailored high-collar silhouette
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.56, -0.08);
  const recline = isCaptain ? -0.18 : -0.34 - rand() * 0.06;
  torsoPivot.rotation.x = recline;
  g.add(torsoPivot);

  const profile = [
    new THREE.Vector2(0.01, 0.00),
    new THREE.Vector2(0.145 * scale, 0.02),
    new THREE.Vector2(0.150 * scale, 0.10 * scale),
    new THREE.Vector2(0.128 * scale, 0.20 * scale),
    new THREE.Vector2(0.152 * scale, 0.31 * scale),
    new THREE.Vector2(0.205 * scale, 0.40 * scale), // natural draped shoulders
    new THREE.Vector2(0.188 * scale, 0.44 * scale),
    new THREE.Vector2(0.088 * scale, 0.48 * scale), // turtleneck / tailored collar slope
    new THREE.Vector2(0.056 * scale, 0.52 * scale),
    new THREE.Vector2(0.01, 0.52 * scale)
  ];
  const torsoGeo = new THREE.LatheGeometry(profile, 22);
  torsoGeo.scale(1.10, 1.0, 0.68);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torsoPivot.add(torso);

  // Seamless continuous arm splines draped gracefully over armrests (subtle awe gesture on occasional pax)
  const gestureUp = !isCaptain && rand() > 0.72;
  for (const dir of [-1, 1]) {
    const isGesture = gestureUp && dir === side; // gently rests elbow/hand up near panoramic window sill
    const armPts = isGesture
      ? [
          new THREE.Vector3(dir * 0.185 * scale, 0.41 * scale, -0.01),
          new THREE.Vector3(dir * 0.245 * scale, 0.32 * scale, 0.07),
          new THREE.Vector3(dir * 0.265 * scale, 0.28 * scale, 0.22),
          new THREE.Vector3(dir * 0.255 * scale, 0.40 * scale, 0.30)
        ]
      : [
          new THREE.Vector3(dir * 0.185 * scale, 0.41 * scale, -0.01),
          new THREE.Vector3(dir * 0.245 * scale, 0.30 * scale, 0.05),
          new THREE.Vector3(dir * 0.255 * scale, 0.19 * scale, 0.16),
          new THREE.Vector3(dir * 0.225 * scale, 0.18 * scale, 0.29)
        ];
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 16, 0.044 * scale, 10, false),
      bodyMat
    );
    torsoPivot.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 10, 8), bodyMat);
    hand.scale.set(0.85, 0.75, 1.25);
    hand.position.copy(armPts[3]);
    torsoPivot.add(hand);
  }

  // Smooth sculpted head gazing gracefully upward through the panoramic dome
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.50 * scale, 0.01);
  const baseTiltUp = isCaptain ? -0.10 : -0.42 - rand() * 0.20;
  const baseYaw = isCaptain ? 0 : -side * (0.14 + rand() * 0.24);
  headPivot.rotation.set(baseTiltUp, baseYaw, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * scale, 0.054 * scale, 0.09 * scale, 14), bodyMat);
  neck.position.y = 0.03 * scale;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.092 * scale, 18, 16), bodyMat);
  head.scale.set(0.84, 1.12, 1.04);
  head.position.set(0, 0.125 * scale, 0.012);
  headPivot.add(head);

  return {
    group: g,
    torsoPivot,
    headPivot,
    baseRecline: recline,
    baseTiltUp,
    baseYaw,
    phase: rand() * Math.PI * 2
  };
}
