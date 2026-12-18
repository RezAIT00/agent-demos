import * as THREE from 'three';
import {
  Y_BELLY,
  Y_CHASSIS_SEAM,
  Y_CROWN_GLASS,
  HW_BELLY,
  HW_CHASSIS,
  HW_WAIST_MAX,
  HW_BELT,
  beltYAtZ
} from './constants.js';

// Smoothstep helper
function ss(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// General parametric loft builder.
// rings: array of { z, pts: [[x, y], ...] } ordered from smaller z to larger z.
// pts in each ring ordered CCW when looking from +Z toward -Z (produces outward normals).
export function buildLoft(rings, { uCoords = null, vCoords = null, closedU = false } = {}) {
  const ringCount = rings.length;
  const ptCount = rings[0].pts.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < ringCount; i++) {
    const r = rings[i];
    const v = vCoords ? vCoords[i] : i / Math.max(1, ringCount - 1);
    for (let j = 0; j < ptCount; j++) {
      const [x, y] = r.pts[j];
      const z = Array.isArray(r.z) ? r.z[j] : r.z;
      positions.push(x, y, z);
      const u = uCoords ? uCoords[j] : j / Math.max(1, ptCount - 1);
      uvs.push(u, v);
    }
  }

  const segU = closedU ? ptCount : ptCount - 1;
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < segU; j++) {
      const jNext = closedU ? (j + 1) % ptCount : j + 1;
      const a = i * ptCount + j;
      const b = i * ptCount + jNext;
      const c = (i + 1) * ptCount + j;
      const d = (i + 1) * ptCount + jNext;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Evaluate main hull lower cross-section points from RIGHT beltline -> belly -> LEFT beltline (going CW? wait!)
// Careful! We want CCW order looking from +Z to -Z:
//   start at LEFT beltline (-x, beltY) -> left waist -> left rocker -> left belly -> right belly -> right rocker -> right waist -> RIGHT beltline (+x, beltY).
// Let's verify angle: left is π, belly is 3π/2, right is 2π (0). Increasing angle = CCW! Outward normal!
export function sampleLowerHullPts(z, zRear, zFront, sideSegs = 6) {
  const by = beltYAtZ(z, zRear, zFront);
  const rightSide = [
    [HW_BELLY * 0.65, Y_BELLY],
    [HW_BELLY, Y_BELLY + 0.08],
    [HW_CHASSIS * 0.94, Y_BELLY + 0.44],
    [HW_CHASSIS, Y_CHASSIS_SEAM - 0.14],
    [HW_WAIST_MAX, -2.42],
    [HW_BELT + 0.06, by - 0.24],
    [HW_BELT, by]
  ];
  const pts = [];
  // Left side from beltline down to belly center (reverse order with negated X)
  for (let k = rightSide.length - 1; k >= 0; k--) {
    pts.push([-rightSide[k][0], rightSide[k][1]]);
  }
  pts.push([0, Y_BELLY - 0.03]);
  // Right side from belly center up to beltline
  for (let k = 0; k < rightSide.length; k++) {
    pts.push([rightSide[k][0], rightSide[k][1]]);
  }
  return pts;
}

// Lower carbon belly tub only (from left lower seam down to center and back up to right lower seam)
export function buildLowerCarbonTub(zRear, zFront, zSegs = 12) {
  const rings = [];
  const vCoords = [];
  for (let i = 0; i <= zSegs; i++) {
    const f = i / zSegs;
    const z = zRear + (zFront - zRear) * f;
    const rightHalf = [
      [HW_BELLY * 0.58, Y_BELLY],
      [HW_BELLY, Y_BELLY + 0.08],
      [HW_CHASSIS * 0.94, Y_BELLY + 0.42],
      [HW_CHASSIS, Y_CHASSIS_SEAM - 0.06],
      [HW_CHASSIS + 0.02, Y_CHASSIS_SEAM + 0.08]
    ];
    const pts = [];
    for (let k = rightHalf.length - 1; k >= 0; k--) pts.push([-rightHalf[k][0], rightHalf[k][1]]);
    pts.push([0, Y_BELLY - 0.03]);
    for (let k = 0; k < rightHalf.length; k++) pts.push([rightHalf[k][0], rightHalf[k][1]]);
    rings.push({ z, pts });
    vCoords.push(f * ((zFront - zRear) / 22.0));
  }
  return buildLoft(rings, { vCoords });
}

// Brushed titanium upper-side shoulder skin (separate left & right strips from chassis seam up to beltline)
export function buildSideTitaniumPanels(zRear, zFront, zSegs = 16) {
  function buildOneSide(sign) {
    const rings = [];
    const vCoords = [];
    for (let i = 0; i <= zSegs; i++) {
      const f = i / zSegs;
      const z = zRear + (zFront - zRear) * f;
      const by = beltYAtZ(z, zRear, zFront);
      // From top -> bottom on LEFT (-1), bottom -> top on RIGHT (+1) so CCW normal faces outward!
      const raw = [
        [HW_CHASSIS + 0.02, Y_CHASSIS_SEAM + 0.04],
        [HW_WAIST_MAX, -2.52],
        [HW_WAIST_MAX - 0.02, -2.24],
        [HW_BELT + 0.05, by - 0.16],
        [HW_BELT, by],
        [HW_BELT - 0.14, by + 0.04] // crisp top sill return flange sealing glass
      ];
      const ordered = sign > 0 ? raw : [...raw].reverse();
      rings.push({ z, pts: ordered.map(([x, y]) => [sign * x, y]) });
      vCoords.push(f);
    }
    return buildLoft(rings, { vCoords });
  }
  return {
    left: buildOneSide(-1),
    right: buildOneSide(1)
  };
}

// Exact outward-oriented side livery quad strip conforming to the titanium shoulder curvature!
// Right side (+X): u=0 at zFront, u=1 at zRear (reads left-to-right from outside starboard!).
// Left side (-X):  u=0 at zRear, u=1 at zFront (reads left-to-right from outside port!).
export function buildLiveryStrip(zRear, zFront, sign, zSegs = 18) {
  const rows = [
    { frac: 0.0, x: HW_BELT + 0.022, yOff: -0.02 },
    { frac: 0.35, x: HW_WAIST_MAX + 0.008, yOff: -0.34 },
    { frac: 0.72, x: HW_WAIST_MAX + 0.024, yOff: -0.68 },
    { frac: 1.0, x: HW_CHASSIS + 0.036, yOff: -0.96 }
  ];
  const positions = [];
  const uvs = [];
  const indices = [];
  const rCount = rows.length;

  for (let i = 0; i <= zSegs; i++) {
    const f = i / zSegs;
    const z = zRear + (zFront - zRear) * f;
    const by = beltYAtZ(z, zRear, zFront);
    const u = sign > 0 ? (1.0 - f) : f;
    for (let j = 0; j < rCount; j++) {
      const r = rows[j];
      const y = by + r.yOff * (1.0 - 0.14 * Math.pow(Math.abs(f * 2 - 1), 3.0));
      positions.push(sign * r.x, y, z);
      // CanvasTexture flipY=true -> v=1 is top of canvas, v=0 is bottom
      uvs.push(u, 1.0 - r.frac);
    }
  }

  for (let i = 0; i < zSegs; i++) {
    for (let j = 0; j < rCount - 1; j++) {
      const a = i * rCount + j;       // (z_i, top)
      const b = i * rCount + (j + 1); // (z_i, bot)
      const c = (i + 1) * rCount + j; // (z_{i+1}, top)
      const d = (i + 1) * rCount + (j + 1);
      if (sign > 0) {
        // Outward normal +X: (c-a) x (b-a) = (+dz) x (-dy) = (+X)
        indices.push(a, c, b);
        indices.push(c, d, b);
      } else {
        // Outward normal -X: (b-a) x (c-a) = (-dy) x (+dz) = (-X)
        indices.push(a, b, c);
        indices.push(b, d, c);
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

// Panoramic curved glass dome arching cleanly from RIGHT beltline over the top to LEFT beltline!
// Angle CCW from +X (0) -> +Y (π/2) -> -X (π) gives outward normals!
export function buildGlassCanopy(zRear, zFront, zSegs = 16, uSegs = 28) {
  const rings = [];
  const vCoords = [];
  for (let i = 0; i <= zSegs; i++) {
    const f = i / zSegs;
    const z = zRear + (zFront - zRear) * f;
    const by = beltYAtZ(z, zRear, zFront);
    const crown = Y_CROWN_GLASS - 0.02 * Math.pow(Math.abs(f * 2 - 1), 4.0);
    const spanY = crown - by;
    const pts = [];
    for (let j = 0; j <= uSegs; j++) {
      const a = (j / uSegs) * Math.PI; // 0 = right, π/2 = top, π = left
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Super-elliptical bullet-train dome profile (steep clear viewing walls, lush rounded crown)
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * (HW_BELT - 0.06);
      const y = by + Math.pow(sa, 0.84) * spanY;
      pts.push([x, y]);
    }
    rings.push({ z, pts });
    vCoords.push(f);
  }
  const uCoords = Array.from({ length: uSegs + 1 }, (_, j) => j / uSegs);
  return buildLoft(rings, { uCoords, vCoords });
}

// Single arch profile points (used to sweep structural titanium ribs & window frames)
export function getCanopyArchCurve(z, zRear, zFront, segs = 24) {
  const by = beltYAtZ(z, zRear, zFront);
  const f = (z - zRear) / Math.max(0.01, zFront - zRear);
  const crown = Y_CROWN_GLASS - 0.02 * Math.pow(Math.abs(f * 2 - 1), 4.0);
  const spanY = crown - by;
  const pts = [];
  for (let j = 0; j <= segs; j++) {
    const a = (j / segs) * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * (HW_BELT - 0.03);
    const y = by + Math.pow(sa, 0.84) * spanY;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts);
}

// Sculpted aerodynamic duckbill bullet nose (dir = +1) or symmetric ducktail cone (dir = -1)!
// Seamless continuity at body junction zBase = dir * 5.2, extending to zTip = dir * 16.0.
export function buildAeroCone(dir = +1, { zSegs = 40, uSegs = 48 } = {}) {
  const zBase = dir * 5.2;
  const zTip = dir * 16.0;
  const len = 10.8; // |zTip - zBase|

  // We sample parameter s from 0 (body junction at zBase) to 1 (tip at zTip).
  // Remember loft winding needs rings ordered from smaller Z to larger Z!
  function evalRing(s) {
    const z = zBase + dir * (s * len);

    // Sleek Shinkansen L0 / manta width envelope
    const widthScale = Math.pow(Math.max(0.0, 1.0 - Math.pow(s, 1.72)), 0.62);
    const hw = Math.max(0.06, HW_WAIST_MAX * widthScale);

    // Belly sweeps upward smoothly into razor splitter chin
    const yBellyBase = Y_BELLY;
    const yBelly = yBellyBase + 0.78 * Math.pow(s, 1.38) + 0.14 * ss(0.75, 1.0, s);

    // Upper centerline sweeps gracefully down through cockpit canopy slope (s=0..0.38) into long duckbill snout (s=0.38..1.0)
    const slopeDrop =
      s < 0.42
        ? -1.68 * ss(0.0, 0.42, s)
        : -1.68 - 1.74 * Math.pow((s - 0.42) / 0.58, 1.15);
    let yTop = Y_CROWN_GLASS + slopeDrop;
    // Slight sculptural beak curve dipping cleanly at very tip
    yTop -= 0.08 * ss(0.84, 1.0, s);
    // Guarantee non-degenerate ring thickness
    if (yTop < yBelly + 0.12) yTop = yBelly + 0.12;

    // Slight sporty shoulder cheekbone bulge around headlight zone (s ~ 0.40 .. 0.74)
    const cheekBulge = Math.sin(Math.PI * Math.max(0, Math.min(1, (s - 0.34) / 0.42))) * 0.14 * (1 - s * 0.4);
    const pts = [];
    for (let j = 0; j < uSegs; j++) {
      const a = (j / uSegs) * Math.PI * 2; // 0=+X, pi/2=+Y, pi=-X, 3pi/2=-Y (CCW!)
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const midY = 0.5 * (yTop + yBelly);
      const radY = 0.5 * (yTop - yBelly);

      // Upper dome flattens into wider sculpted duckbill hood towards nose tip
      const upperFlatten = ss(0.28, 0.85, s);
      let px;
      let py;

      if (sa >= 0) {
        // Upper hemisphere
        const expX = 0.80 - 0.18 * upperFlatten;
        const expY = 0.86 + 0.35 * upperFlatten;
        px = Math.sign(ca) * Math.pow(Math.abs(ca), expX) * hw;
        py = midY + Math.pow(sa, expY) * radY;

        // Subtle sculpted double-shoulder fender ridges around headlight pods
        const fenderMask = Math.exp(-Math.pow((Math.abs(ca) - 0.64) / 0.22, 2.0));
        py += fenderMask * cheekBulge * sa;
      } else {
        // Lower hemisphere: wide flat aero splitter chin
        const expX = 0.70;
        const expY = 0.58;
        px = Math.sign(ca) * Math.pow(Math.abs(ca), expX) * hw * 0.96;
        py = midY - Math.pow(Math.abs(sa), expY) * radY;
      }

      // Slight concave aero air-curtain tuck right under nose sides near s=0.55..0.9
      const tuck = ss(0.45, 0.88, s) * (1 - Math.abs(sa));
      px *= 1.0 - tuck * 0.08;

      pts.push([px, py]);
    }
    return { z, pts, s };
  }

  // Exact ring ordering from smaller Z to larger Z so winding stays outward!
  const rings = [];
  const vCoords = [];
  for (let i = 0; i <= zSegs; i++) {
    const raw = i / zSegs;
    const s = dir > 0 ? raw : (1.0 - raw);
    const r = evalRing(s);
    rings.push({ z: r.z, pts: r.pts });
    vCoords.push(s);
  }

  const uCoords = Array.from({ length: uSegs }, (_, j) => j / uSegs);
  const geo = buildLoft(rings, { uCoords, vCoords, closedU: true });

  // Also build recessed aerodynamic nose-tip cap to make the mesh completely watertight
  const tipRing = evalRing(1.0);
  const tipCenter = new THREE.Vector3(
    0,
    tipRing.pts.reduce((acc, p) => acc + p[1], 0) / tipRing.pts.length,
    zTip + dir * 0.04
  );
  return {
    shellGeo: geo,
    tipCenter,
    evalSurfacePoint(s, angle) {
      const r = evalRing(s);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const jFloat = ((angle % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * uSegs;
      const j0 = Math.floor(jFloat) % uSegs;
      const j1 = (j0 + 1) % uSegs;
      const frac = jFloat - Math.floor(jFloat);
      const x = r.pts[j0][0] * (1 - frac) + r.pts[j1][0] * frac;
      const y = r.pts[j0][1] * (1 - frac) + r.pts[j1][1] * frac;
      return new THREE.Vector3(x, y, r.z);
    },
    tipCapGeo: buildCapFan(tipRing.pts, tipRing.z, tipCenter, dir)
  };
}

function buildCapFan(pts, zRing, center, dir) {
  const positions = [center.x, center.y, center.z];
  const uvs = [0.5, 0.5];
  const indices = [];
  for (let j = 0; j < pts.length; j++) {
    positions.push(pts[j][0], pts[j][1], zRing);
    uvs.push(0.5 + pts[j][0] * 0.5, 0.5 + pts[j][1] * 0.5);
  }
  for (let j = 0; j < pts.length; j++) {
    const a = 1 + j;
    const b = 1 + ((j + 1) % pts.length);
    if (dir > 0) indices.push(0, a, b);
    else indices.push(0, b, a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Wraparound curved glass windshield overlay nested cleanly atop the aero cone's cockpit zone
export function buildNoseWindshield(dir = +1, { sStart = 0.0, sEnd = 0.44, sSegs = 16, uSegs = 28 } = {}) {
  const zBase = dir * 5.2;
  const len = 10.8;
  const rings = [];
  const vCoords = [];

  for (let i = 0; i <= sSegs; i++) {
    const raw = i / sSegs;
    const sNorm = dir > 0 ? raw : (1.0 - raw);
    const s = sStart + (sEnd - sStart) * sNorm;
    const z = zBase + dir * (s * len);

    const widthScale = Math.pow(Math.max(0.0, 1.0 - Math.pow(s, 1.72)), 0.62);
    const hw = Math.max(0.1, HW_WAIST_MAX * widthScale);

    const yBelly = Y_BELLY + 0.78 * Math.pow(s, 1.38) + 0.14 * ss(0.75, 1.0, s);
    const slopeDrop = s < 0.42
      ? -1.68 * ss(0.0, 0.42, s)
      : -1.68 - 1.74 * Math.pow((s - 0.42) / 0.58, 1.15);
    const yTop = Y_CROWN_GLASS + slopeDrop + 0.015;
    const midY = 0.5 * (yTop + yBelly);
    const radY = 0.5 * (yTop - yBelly);

    // Wide unobstructed panoramic cockpit glass wrapping down to the beltline A-pillars
    const sideHalfAngle = 1.56 * (1.0 - 0.10 * sNorm);
    const pts = [];
    for (let j = 0; j <= uSegs; j++) {
      const a = Math.PI * 0.5 - sideHalfAngle + (j / uSegs) * sideHalfAngle * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const upperFlatten = ss(0.28, 0.85, s);
      const expX = 0.80 - 0.18 * upperFlatten;
      const expY = 0.86 + 0.35 * upperFlatten;
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), expX) * (hw - 0.03);
      const y = midY + Math.pow(Math.max(0, sa), expY) * radY;
      pts.push([x, y]);
    }
    rings.push({ z, pts });
    vCoords.push(sNorm);
  }
  const uCoords = Array.from({ length: uSegs + 1 }, (_, j) => j / uSegs);
  return buildLoft(rings, { uCoords, vCoords });
}

// Lower solid hull under the cockpit windshield (s = 0..0.44), leaving upper dome genuinely OPEN!
export function buildConeCockpitBase(dir = +1, { sStart = 0.0, sEnd = 0.44, sSegs = 16, uSegs = 28 } = {}) {
  const zBase = dir * 5.2;
  const len = 10.8;
  const rings = [];
  const vCoords = [];

  for (let i = 0; i <= sSegs; i++) {
    const raw = i / sSegs;
    const sNorm = dir > 0 ? raw : (1.0 - raw);
    const s = sStart + (sEnd - sStart) * sNorm;
    const z = zBase + dir * (s * len);

    const widthScale = Math.pow(Math.max(0.0, 1.0 - Math.pow(s, 1.72)), 0.62);
    const hw = Math.max(0.1, HW_WAIST_MAX * widthScale);

    const yBelly = Y_BELLY + 0.78 * Math.pow(s, 1.38) + 0.14 * ss(0.75, 1.0, s);
    const slopeDrop = s < 0.42
      ? -1.68 * ss(0.0, 0.42, s)
      : -1.68 - 1.74 * Math.pow((s - 0.42) / 0.58, 1.15);
    const yTop = Y_CROWN_GLASS + slopeDrop;
    const midY = 0.5 * (yTop + yBelly);
    const radY = 0.5 * (yTop - yBelly);

    // Traverse lower CCW arc from LEFT sill (slightly above beltline so zero notch gap!) -> belly -> RIGHT sill
    const startA = Math.PI - 0.14 + 0.14 * sNorm;
    const endA = Math.PI * 2 + 0.14 - 0.14 * sNorm;
    const pts = [];
    for (let j = 0; j <= uSegs; j++) {
      const a = startA + (j / uSegs) * (endA - startA);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      if (sa >= 0) {
        const upperFlatten = ss(0.28, 0.85, s);
        const expX = 0.80 - 0.18 * upperFlatten;
        const expY = 0.86 + 0.35 * upperFlatten;
        pts.push([Math.sign(ca) * Math.pow(Math.abs(ca), expX) * hw, midY + Math.pow(sa, expY) * radY]);
      } else {
        pts.push([Math.sign(ca) * Math.pow(Math.abs(ca), 0.70) * hw * 0.96, midY - Math.pow(Math.abs(sa), 0.58) * radY]);
      }
    }
    rings.push({ z, pts });
    vCoords.push(sNorm);
  }
  const uCoords = Array.from({ length: uSegs + 1 }, (_, j) => j / uSegs);
  return buildLoft(rings, { uCoords, vCoords });
}

// Solid sculpted duckbill nose tip / tail cone shell (s = 0.42..1.0)
export function buildConeNoseShell(dir = +1, { sStart = 0.42, zSegs = 28, uSegs = 48 } = {}) {
  const zBase = dir * 5.2;
  const zTip = dir * 16.0;
  const len = 10.8;

  function evalRing(s) {
    const z = zBase + dir * (s * len);
    const widthScale = Math.pow(Math.max(0.0, 1.0 - Math.pow(s, 1.72)), 0.62);
    const hw = Math.max(0.05, HW_WAIST_MAX * widthScale);

    const yBelly = Y_BELLY + 0.78 * Math.pow(s, 1.38) + 0.14 * ss(0.75, 1.0, s);
    const slopeDrop = s < 0.42
      ? -1.68 * ss(0.0, 0.42, s)
      : -1.68 - 1.74 * Math.pow((s - 0.42) / 0.58, 1.15);
    let yTop = Y_CROWN_GLASS + slopeDrop - 0.08 * ss(0.84, 1.0, s);
    if (yTop < yBelly + 0.10) yTop = yBelly + 0.10;

    const cheekBulge = Math.sin(Math.PI * Math.max(0, Math.min(1, (s - 0.34) / 0.42))) * 0.18 * (1 - s * 0.32);
    const pts = [];
    for (let j = 0; j < uSegs; j++) {
      const a = (j / uSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const midY = 0.5 * (yTop + yBelly);
      const radY = 0.5 * (yTop - yBelly);
      const upperFlatten = ss(0.28, 0.85, s);
      let px, py;
      if (sa >= 0) {
        const expX = 0.80 - 0.18 * upperFlatten;
        const expY = 0.86 + 0.35 * upperFlatten;
        px = Math.sign(ca) * Math.pow(Math.abs(ca), expX) * hw;
        py = midY + Math.pow(sa, expY) * radY;
        const fenderMask = Math.exp(-Math.pow((Math.abs(ca) - 0.64) / 0.22, 2.0));
        py += fenderMask * cheekBulge * sa;
      } else {
        px = Math.sign(ca) * Math.pow(Math.abs(ca), 0.70) * hw * 0.96;
        py = midY - Math.pow(Math.abs(sa), 0.58) * radY;
      }
      const tuck = ss(0.45, 0.88, s) * (1 - Math.abs(sa));
      px *= 1.0 - tuck * 0.08;
      pts.push([px, py]);
    }
    return { z, pts, s };
  }

  const rings = [];
  const vCoords = [];
  for (let i = 0; i <= zSegs; i++) {
    const raw = i / zSegs;
    const sNorm = dir > 0 ? raw : (1.0 - raw);
    const s = sStart + (1.0 - sStart) * sNorm;
    const r = evalRing(s);
    rings.push({ z: r.z, pts: r.pts });
    vCoords.push(s);
  }
  const uCoords = Array.from({ length: uSegs }, (_, j) => j / uSegs);
  const shellGeo = buildLoft(rings, { uCoords, vCoords, closedU: true });
  const tipRing = evalRing(1.0);
  const tipCenter = new THREE.Vector3(
    0,
    tipRing.pts.reduce((acc, p) => acc + p[1], 0) / tipRing.pts.length,
    zTip + dir * 0.05
  );
  // Bulkhead closing back of solid nose cowl into dashboard shelf (so zero hollow leak)
  const cowlBackRing = evalRing(sStart);
  const cowlBackCenter = new THREE.Vector3(0, -2.55, cowlBackRing.z);
  return {
    shellGeo,
    tipCenter,
    tipCapGeo: buildCapFan(tipRing.pts, tipRing.z, tipCenter, dir),
    cowlBackGeo: buildCapFan(cowlBackRing.pts, cowlBackRing.z, cowlBackCenter, -dir),
    evalRing
  };
}

// Sleek chamfered maglev induction skirt pod extruded along Z
export function createExtrudedWingGeo(profilePts, depth, bevelSize = 0.04, bevelThickness = 0.05) {
  const shape = new THREE.Shape();
  shape.moveTo(profilePts[0][0], profilePts[0][1]);
  for (let i = 1; i < profilePts.length; i++) {
    shape.lineTo(profilePts[i][0], profilePts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness
  });
  geo.center();
  return geo;
}
