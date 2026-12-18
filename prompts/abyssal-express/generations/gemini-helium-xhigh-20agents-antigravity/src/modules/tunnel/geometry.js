import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Exact frame-aligned swept profile builder matching track.getFrame(s) banking with ZERO twist drift.
// profile: array of { x, y, u, nx?, ny? } in track-local (right, up) coordinates.
// Triangle winding convention:
//   When profile travels CCW in (x, y) (e.g., increasing angle around origin),
//   normal points OUTWARD. For flat upward-facing strips, list profile from +x -> -x.
export function buildSweptProfile(track, {
  s0 = 0.0,
  s1 = 1.0,
  segs = 200,
  profile,
  uvScaleZ = 16.0,
  flipWinding = false
} = {}) {
  const frames = [];
  const arcDists = [];
  let accum = 0;

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const s = s0 + (s1 - s0) * f;
    const fr = track.getFrame(s);
    if (i > 0) accum += fr.pos.distanceTo(frames[i - 1].pos);
    frames.push(fr);
    arcDists.push(accum);
  }

  const cols = profile.length;
  const vertCount = (segs + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const trackS = new Float32Array(vertCount);
  const arcAttr = new Float32Array(vertCount);
  const thetaAttr = new Float32Array(vertCount);

  const pTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();
  const hasExplicitNormals = profile[0].nx !== undefined && profile[0].ny !== undefined;

  for (let i = 0; i <= segs; i++) {
    const fr = frames[i];
    const arc = arcDists[i];
    const vTex = arc / uvScaleZ;
    for (let j = 0; j < cols; j++) {
      const pt = profile[j];
      const idx = i * cols + j;

      pTmp.copy(fr.pos)
        .addScaledVector(fr.right, pt.x)
        .addScaledVector(fr.up, pt.y);

      positions[idx * 3] = pTmp.x;
      positions[idx * 3 + 1] = pTmp.y;
      positions[idx * 3 + 2] = pTmp.z;

      if (hasExplicitNormals) {
        nTmp.set(0, 0, 0)
          .addScaledVector(fr.right, pt.nx)
          .addScaledVector(fr.up, pt.ny)
          .normalize();
        normals[idx * 3] = nTmp.x;
        normals[idx * 3 + 1] = nTmp.y;
        normals[idx * 3 + 2] = nTmp.z;
      }

      uvs[idx * 2] = pt.u !== undefined ? pt.u : j / Math.max(1, cols - 1);
      uvs[idx * 2 + 1] = vTex;
      trackS[idx] = fr.s;
      arcAttr[idx] = arc;
      thetaAttr[idx] = Math.atan2(pt.y, pt.x);
    }
  }

  const indices = [];
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = i * cols + j + 1;
      const c = (i + 1) * cols + j;
      const d = (i + 1) * cols + j + 1;
      if (!flipWinding) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aTrackS', new THREE.BufferAttribute(trackS, 1));
  geo.setAttribute('aArcDist', new THREE.BufferAttribute(arcAttr, 1));
  geo.setAttribute('aTheta', new THREE.BufferAttribute(thetaAttr, 1));
  geo.setIndex(indices);

  if (!hasExplicitNormals) {
    geo.computeVertexNormals();
  }
  return geo;
}

// Helper: build a circular profile (CCW => outward normals)
export function makeCircleProfile(radius, radialSegs = 48, thetaStart = 0, thetaLen = Math.PI * 2) {
  const pts = [];
  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const th = thetaStart + u * thetaLen;
    const cx = Math.cos(th);
    const cy = Math.sin(th);
    pts.push({ x: cx * radius, y: cy * radius, u, nx: cx, ny: cy });
  }
  return pts;
}

// Helper: build a faceted/hard-edged closed polygonal cross-section with crisp outward normals
// points2D: CCW list of [x, y] pairs (will duplicate vertices at corners for razor-sharp bevel lighting)
export function makeHardPolyProfile(points2D) {
  const pts = [];
  const n = points2D.length;
  let perim = 0;
  const lens = [];
  for (let i = 0; i < n; i++) {
    const a = points2D[i];
    const b = points2D[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lens.push(l);
    perim += l;
  }
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = points2D[i];
    const b = points2D[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.max(1e-6, lens[i]);
    // Outward normal for CCW polygon in XY is (dy, -dx)
    const nx = dy / len;
    const ny = -dx / len;
    pts.push({ x: a[0], y: a[1], u: acc / perim, nx, ny });
    acc += len;
    pts.push({ x: b[0], y: b[1], u: acc / perim, nx, ny });
  }
  return pts;
}

// Helper: build a smooth swept helical tube spiraling around track.getFrame(s)
export function buildHelicalRibbon(track, {
  s0,
  s1,
  segs = 140,
  baseRadius = 8.0,
  flareStartS = 0.805,
  flareExtra = 1.65,
  turns = 3.2,
  phase = 0,
  direction = 1,
  tubeRadius = 0.24,
  radialSegs = 8
} = {}) {
  const curvePts = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const s = s0 + (s1 - s0) * f;
    const fr = track.getFrame(s);
    const flare = s > flareStartS
      ? Math.pow(Math.min(1, (s - flareStartS) / Math.max(1e-5, s1 - flareStartS)), 1.7) * flareExtra
      : 0;
    const r = baseRadius + flare;
    const ang = phase + direction * f * turns * Math.PI * 2;
    const p = fr.pos.clone()
      .addScaledVector(fr.right, Math.cos(ang) * r)
      .addScaledVector(fr.up, Math.sin(ang) * r);
    curvePts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(curvePts);
  return new THREE.TubeGeometry(curve, segs, tubeRadius, radialSegs, false);
}

// Utility to normalize geometry attributes before mergeGeometries
function prepForMerge(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never rejects mismatched attrs
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') {
      g.deleteAttribute(k);
    }
  }
  return g;
}

function safeMerge(geos) {
  return mergeGeometries(geos.map(prepForMerge), false);
}

// Heavy bolted titanium circular rib unit (centered in local XY plane, thickness along Z).
// Inner glass clears at r = 7.20 m; ribs clamp tightly around r = 7.26..8.06 m with flared saddle bottom.
export function createRibUnitGeometries(innerRadius = 7.2) {
  const tiParts = [];
  const darkParts = [];
  const cyanParts = [];
  const amberParts = [];

  // 1) Primary forged titanium I-beam outer circular ring via LatheGeometry rotated into XY plane
  // Clean radial separation from glass (innerGlass r=7.20, outerGlass r=7.26) -> ZERO z-fighting!
  const ringProfile = [
    new THREE.Vector2(innerRadius + 0.14, -0.44),
    new THREE.Vector2(innerRadius + 0.28, -0.44),
    new THREE.Vector2(innerRadius + 0.28, -0.18),
    new THREE.Vector2(innerRadius + 0.68, -0.18),
    new THREE.Vector2(innerRadius + 0.68, -0.42),
    new THREE.Vector2(innerRadius + 0.90, -0.42),
    new THREE.Vector2(innerRadius + 0.94, -0.34),
    new THREE.Vector2(innerRadius + 0.94,  0.34),
    new THREE.Vector2(innerRadius + 0.90,  0.42),
    new THREE.Vector2(innerRadius + 0.68,  0.42),
    new THREE.Vector2(innerRadius + 0.68,  0.18),
    new THREE.Vector2(innerRadius + 0.28,  0.18),
    new THREE.Vector2(innerRadius + 0.28,  0.44),
    new THREE.Vector2(innerRadius + 0.14,  0.44),
    new THREE.Vector2(innerRadius + 0.14, -0.44)
  ];
  const mainRing = new THREE.LatheGeometry(ringProfile, 48);
  mainRing.rotateX(Math.PI / 2);
  tiParts.push(mainRing);

  // Inner dark elastomer pressure gasket clamping outside the glass (r = 7.28 .. 7.36 m)
  const gasketProfile = [
    new THREE.Vector2(innerRadius + 0.08, -0.32),
    new THREE.Vector2(innerRadius + 0.17, -0.32),
    new THREE.Vector2(innerRadius + 0.17,  0.32),
    new THREE.Vector2(innerRadius + 0.08,  0.32),
    new THREE.Vector2(innerRadius + 0.08, -0.32)
  ];
  const gasket = new THREE.LatheGeometry(gasketProfile, 48);
  gasket.rotateX(Math.PI / 2);
  darkParts.push(gasket);

  // Dark recessed web band lining the I-beam center groove
  const webRing = new THREE.CylinderGeometry(innerRadius + 0.34, innerRadius + 0.34, 0.34, 48, 1, true);
  webRing.rotateX(Math.PI / 2);
  darkParts.push(webRing);

  // 24 radial heavy gusset brackets + 48 hex flange bolt heads (front & back!)
  const gussetBase = new THREE.BoxGeometry(0.18, 0.72, 0.94);
  const boltBase = new THREE.CylinderGeometry(0.068, 0.068, 0.10, 6);
  boltBase.rotateX(Math.PI / 2);

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const g = gussetBase.clone();
    const r = innerRadius + 0.60;
    g.rotateZ(a - Math.PI / 2);
    g.translate(Math.cos(a) * r, Math.sin(a) * r, 0);
    tiParts.push(g);

    for (const sideZ of [-0.46, 0.46]) {
      const b = boltBase.clone();
      const rb = innerRadius + 0.78;
      b.translate(Math.cos(a) * rb, Math.sin(a) * rb, sideZ);
      darkParts.push(b);

      const bIn = boltBase.clone();
      bIn.scale(0.75, 0.75, 0.9);
      const rbi = innerRadius + 0.21;
      bIn.translate(Math.cos(a) * rbi, Math.sin(a) * rbi, sideZ * 0.98);
      darkParts.push(bIn);
    }
  }

  // Lower flared keel cradle block hugging the spine beams at bottom (-132deg .. -48deg)
  const cradleArc = new THREE.BoxGeometry(3.8, 0.78, 1.18);
  cradleArc.translate(0, -innerRadius - 0.58, 0);
  tiParts.push(cradleArc);

  for (const sx of [-1.55, 1.55]) {
    const bracket = new THREE.BoxGeometry(0.84, 1.52, 1.12);
    bracket.translate(sx, -6.48, 0);
    darkParts.push(bracket);
  }

  // Recessed inward-facing cyan guideway arch accent strips (cleanly inside glass/gasket -> zero z-fighting!)
  const stripGeo = new THREE.BoxGeometry(0.06, 1.15, 0.20);
  const stripAngles = [-0.58, -0.26, 0.26, 0.58, Math.PI - 0.58, Math.PI - 0.26, Math.PI + 0.26, Math.PI + 0.58];
  for (const a of stripAngles) {
    const s = stripGeo.clone();
    const rs = innerRadius - 0.04;
    s.rotateZ(a);
    s.translate(Math.cos(a) * rs, Math.sin(a) * rs, 0);
    cyanParts.push(s);
  }

  // Overhead super-slim hairline LED tick at top-left / top-right shoulders (clean radial offset)
  const pipGeo = new THREE.BoxGeometry(0.10, 0.10, 0.48);
  for (const a of [0.95, 2.19]) {
    const p = pipGeo.clone();
    p.rotateZ(a);
    p.translate(Math.cos(a) * (innerRadius - 0.04), Math.sin(a) * (innerRadius - 0.04), 0);
    cyanParts.push(p);
  }

  // Exterior amber maritime beacons on left/right rib outer shoulders
  const ambGeo = new THREE.BoxGeometry(0.24, 0.24, 0.66);
  for (const a of [0.58, Math.PI - 0.58, -0.38, Math.PI + 0.38]) {
    const p = ambGeo.clone();
    p.rotateZ(a);
    p.translate(Math.cos(a) * (innerRadius + 1.02), Math.sin(a) * (innerRadius + 1.02), 0);
    amberParts.push(p);
  }

  // Dispose temps
  gussetBase.dispose();
  boltBase.dispose();
  cradleArc.dispose();
  stripGeo.dispose();
  pipGeo.dispose();
  ambGeo.dispose();

  return {
    titanium: safeMerge(tiParts),
    darkSteel: safeMerge(darkParts),
    glowCyan: safeMerge(cyanParts),
    glowAmber: safeMerge(amberParts)
  };
}

// Heavy every-4th-bay sculpted aerospace hydro-stabilizer blisters & ballast fins
export function createHeavyRibExtras(innerRadius = 7.2) {
  const tiParts = [];
  const darkParts = [];
  const ambParts = [];

  for (const side of [-1, 1]) {
    // Sculpted beveled trapezoidal fairing wing hugging lower flank
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -0.82);
    wingShape.lineTo(2.05, -0.44);
    wingShape.lineTo(2.35, 0.0);
    wingShape.lineTo(2.05, 0.44);
    wingShape.lineTo(0, 0.82);
    wingShape.closePath();
    const wing = new THREE.ExtrudeGeometry(wingShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.16,
      bevelSegments: 2
    });
    wing.translate(0, 0, -0.75);
    if (side < 0) wing.scale(-1, 1, 1);
    wing.translate(side * (innerRadius + 0.72), -1.75, 0);
    tiParts.push(wing);

    // Flush cylindrical ballast trim-pod at nacelle tip
    const pod = new THREE.CylinderGeometry(0.38, 0.38, 2.9, 14);
    pod.rotateX(Math.PI / 2);
    pod.translate(side * (innerRadius + 2.92), -1.75, 0);
    darkParts.push(pod);

    const nose1 = new THREE.SphereGeometry(0.38, 12, 8);
    nose1.translate(side * (innerRadius + 2.92), -1.75, 1.45);
    const nose2 = new THREE.SphereGeometry(0.38, 12, 8);
    nose2.translate(side * (innerRadius + 2.92), -1.75, -1.45);
    tiParts.push(nose1, nose2);

    // Pod tip amber strobe collar
    const mk = new THREE.CylinderGeometry(0.41, 0.41, 0.42, 12);
    mk.rotateX(Math.PI / 2);
    mk.translate(side * (innerRadius + 2.92), -1.75, 0.7);
    ambParts.push(mk);
  }

  return {
    titanium: safeMerge(tiParts),
    darkSteel: safeMerge(darkParts),
    glowAmber: safeMerge(ambParts)
  };
}

// Instanced cross-bracing ladder trusses along longitudinal bottom spine beams (up = -5.5 m)
export function createSpineBraceGeometry() {
  const parts = [];
  // Cross tie spanning twin steel spine beams at x = +/-1.55, y = -5.50
  const cross = new THREE.BoxGeometry(3.45, 0.22, 0.34);
  cross.translate(0, -5.50, 0);
  parts.push(cross);

  // Twin V-struts down to central keel conduit (0, -6.12)
  for (const side of [-1, 1]) {
    const v = new THREE.BoxGeometry(0.18, 1.68, 0.24);
    v.rotateZ(side * 1.18);
    v.translate(side * 0.78, -5.81, 0);
    parts.push(v);

    // Diagonal brace out to lower haunch conduit (+/-4.05, -5.18)
    const h = new THREE.BoxGeometry(2.65, 0.20, 0.26);
    h.rotateZ(side * 0.14);
    h.translate(side * 2.82, -5.34, 0);
    parts.push(h);
  }

  return safeMerge(parts);
}

// Monumental pressurized emergency bulkhead collar at zone borders (-100m, -200m, -320m, etc.)
// Strictly clears inner glass r >= 7.22 m so train & cabin cameras never clip!
export function createBulkheadCollar({
  innerRadius = 7.2,
  stencilMap,
  stencilEmissiveMap,
  sidePlacardMap,
  sidePlacardEmissiveMap,
  titaniumMat,
  darkSteelMat,
  accentHex = 0x2de8ff,
  warningHex = 0xffa626
}) {
  const group = new THREE.Group();
  const tiGeos = [];
  const dkGeos = [];

  // Twin massive outer containment flange rings (front & back of 15 m collar drum)
  const flangeProf = [
    new THREE.Vector2(innerRadius + 0.10, -1.65),
    new THREE.Vector2(innerRadius + 3.65, -1.65),
    new THREE.Vector2(innerRadius + 4.10, -1.10),
    new THREE.Vector2(innerRadius + 4.10,  1.10),
    new THREE.Vector2(innerRadius + 3.65,  1.65),
    new THREE.Vector2(innerRadius + 0.10,  1.65),
    new THREE.Vector2(innerRadius + 0.10, -1.65)
  ];
  for (const zOff of [-6.0, 6.0]) {
    const f = new THREE.LatheGeometry(flangeProf, 36);
    f.rotateX(Math.PI / 2);
    f.translate(0, 0, zOff);
    tiGeos.push(f);

    // Dark recessed bolt-collar seat between flange and glass
    const g = new THREE.CylinderGeometry(innerRadius + 0.28, innerRadius + 0.28, 2.5, 48, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, zOff);
    dkGeos.push(g);
  }

  // Internal axial rib buttresses tucked strictly INSIDE the stencil drum (r = 7.38..8.85 m -> ZERO stencil clipping!)
  const buttBase = new THREE.BoxGeometry(0.85, 1.50, 10.6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = buttBase.clone();
    b.rotateZ(a - Math.PI / 2);
    b.translate(Math.cos(a) * (innerRadius + 1.05), Math.sin(a) * (innerRadius + 1.05), 0);
    tiGeos.push(b);
  }
  buttBase.dispose();

  // Left & Right retracted hydraulic blast-door armor housings (with flat side mounts for upright depth placards!)
  for (const side of [-1, 1]) {
    const pod = new THREE.BoxGeometry(2.15, 5.2, 10.2);
    pod.translate(side * (innerRadius + 3.15), 0.1, 0);
    tiGeos.push(pod);

    const frame = new THREE.BoxGeometry(0.45, 4.1, 9.0);
    frame.translate(side * (innerRadius + 4.30), 0.1, 0);
    dkGeos.push(frame);

    // Twin hydraulic ballast / equalizer cylinders clustered cleanly along upper/lower haunches
    for (const ang of [side > 0 ? 0.88 : Math.PI - 0.88, side > 0 ? -0.84 : Math.PI + 0.84]) {
      const tank = new THREE.CylinderGeometry(0.88, 0.88, 10.2, 16);
      tank.rotateX(Math.PI / 2);
      tank.translate(Math.cos(ang) * (innerRadius + 3.25), Math.sin(ang) * (innerRadius + 3.25), 0);
      dkGeos.push(tank);

      const cap = new THREE.SphereGeometry(0.88, 14, 10);
      const c1 = cap.clone(); c1.translate(Math.cos(ang) * (innerRadius + 3.25), Math.sin(ang) * (innerRadius + 3.25), 5.1);
      const c2 = cap.clone(); c2.translate(Math.cos(ang) * (innerRadius + 3.25), Math.sin(ang) * (innerRadius + 3.25), -5.1);
      tiGeos.push(c1, c2);
      cap.dispose();
    }
  }

  // Heavy lower keel saddle pad underneath bulkhead connecting seamlessly to giant seabed pier
  const keelPad = new THREE.BoxGeometry(9.6, 2.2, 14.5);
  keelPad.translate(0, -innerRadius - 1.5, 0);
  dkGeos.push(keelPad);

  const tiMesh = new THREE.Mesh(safeMerge(tiGeos), titaniumMat);
  const dkMesh = new THREE.Mesh(safeMerge(dkGeos), darkSteelMat);
  group.add(tiMesh, dkMesh);

  // Exterior bolted armor containment drum (r = 9.48 m, clean industrial band — zero sideways giant letters!)
  const armorBandMat = titaniumMat.clone();
  armorBandMat.color = new THREE.Color(0x9cb0c2);
  const outerDrumGeo = new THREE.CylinderGeometry(innerRadius + 2.28, innerRadius + 2.28, 8.6, 48, 1, true);
  outerDrumGeo.rotateX(Math.PI / 2);
  const outerDrum = new THREE.Mesh(outerDrumGeo, armorBandMat);
  group.add(outerDrum);

  // Throat & outer armor drum recessed architectural glow rings
  const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const trimRingGeo = new THREE.TorusGeometry(innerRadius + 2.34, 0.14, 8, 48);
  for (const tz of [-3.9, 3.9]) {
    const tr = new THREE.Mesh(trimRingGeo, accentMat);
    tr.position.z = tz;
    group.add(tr);
  }

  // Upright horizontal side depth placards on LEFT, RIGHT, AND sleek angled top crown crest!
  // Reads crystal-clear "-100m" / "-200m" / "-320m" upright from ANY exterior side or overhead chase camera!
  if (sidePlacardMap) {
    const placardMat = new THREE.MeshStandardMaterial({
      map: sidePlacardMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: sidePlacardEmissiveMap,
      emissiveIntensity: 1.4,
      roughness: 0.36,
      metalness: 0.25
    });
    const placGeo = new THREE.PlaneGeometry(8.5, 3.5);
    const rightPlac = new THREE.Mesh(placGeo, placardMat);
    rightPlac.position.set(innerRadius + 4.56, 0.1, 0);
    rightPlac.rotation.y = Math.PI / 2;
    group.add(rightPlac);

    const leftPlac = new THREE.Mesh(placGeo, placardMat);
    leftPlac.position.set(-(innerRadius + 4.56), 0.1, 0);
    leftPlac.rotation.y = -Math.PI / 2;
    group.add(leftPlac);

    // Sleek angled upper-shoulder readouts (visible from elevated chase cameras!)
    const shoulderGeo = new THREE.PlaneGeometry(7.2, 2.95);
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(shoulderGeo, placardMat);
      const a = Math.PI / 2 - side * (46 * Math.PI / 180);
      const sr = innerRadius + 2.52;
      sh.position.set(Math.cos(a) * sr, Math.sin(a) * sr, 0);
      sh.rotation.order = 'ZYX';
      sh.rotation.z = side * (44 * Math.PI / 180);
      sh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(sh);
    }
  }

  // Interior overhead stenciled depth arch (readable left-to-right from inside cabin looking forward!)
  // Clone texture to flip U horizontally so BackSide ceiling reads naturally left->right.
  const innerMap = stencilMap.clone();
  innerMap.needsUpdate = true;
  innerMap.wrapS = THREE.RepeatWrapping;
  innerMap.repeat.set(-1, 1);
  innerMap.offset.set(1, 0);
  const innerEmissive = stencilEmissiveMap.clone();
  innerEmissive.needsUpdate = true;
  innerEmissive.wrapS = THREE.RepeatWrapping;
  innerEmissive.repeat.set(-1, 1);
  innerEmissive.offset.set(1, 0);

  const stencilMatInner = new THREE.MeshStandardMaterial({
    map: innerMap,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: innerEmissive,
    emissiveIntensity: 1.5,
    roughness: 0.35,
    metalness: 0.25,
    side: THREE.BackSide
  });
  const innerDrumGeo = new THREE.CylinderGeometry(innerRadius + 0.14, innerRadius + 0.14, 5.2, 40, 1, true, Math.PI * 0.62, Math.PI * 0.76);
  innerDrumGeo.rotateX(Math.PI / 2);
  const innerDrum = new THREE.Mesh(innerDrumGeo, stencilMatInner);
  group.add(innerDrum);

  // Throat recessed architectural glow rings framing front & back entry portals
  for (const zOff of [-7.58, -4.45, 4.45, 7.58]) {
    const ringGeo = new THREE.TorusGeometry(innerRadius + 0.18, 0.12, 8, 56);
    const ring = new THREE.Mesh(ringGeo, accentMat);
    ring.position.z = zOff;
    group.add(ring);
  }

  // Slow pulsing amber maritime warning beacon pods mounted on upper bulkhead crown & shoulders
  const warnMat = new THREE.MeshBasicMaterial({ color: warningHex });
  for (const [bx, by] of [
    [-6.6, 8.7], [6.6, 8.7], [0, 11.45],
    [-11.8, 2.5], [11.8, 2.5]
  ]) {
    for (const bz of [-6.0, 6.0]) {
      const bGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.72, 10);
      const bm = new THREE.Mesh(bGeo, warnMat);
      bm.position.set(bx, by, bz);
      if (Math.abs(bx) > 10) bm.rotation.z = Math.PI / 2;
      group.add(bm);
    }
  }

  return { group, beaconMat: warnMat, accentMat };
}

// World-vertical massive twin A-frame seabed anchor pylon descending straight in world -Y
// from a tunnel saddle cradle at frame f.
export function buildSeabedPylonGroup({
  frame,
  isMajor = false,
  dropDepth = 220,
  concreteMat,
  titaniumMat,
  darkSteelMat,
  beaconMat
}) {
  const g = new THREE.Group();
  const s = frame.s;

  // Position origin right at track center, rotated only around world Y (gravity-vertical piers!)
  const yaw = Math.atan2(frame.tangent.x, frame.tangent.z);
  g.position.copy(frame.pos);
  g.rotation.set(0, yaw, 0);

  const concGeos = [];
  const steelGeos = [];
  const beaconGeos = [];

  const spreadTop = isMajor ? 5.2 : 3.9;
  const spreadBot = spreadTop + dropDepth * (isMajor ? 0.088 : 0.062);
  const colRTop = isMajor ? 1.85 : 1.32;
  const colRBot = isMajor ? 3.15 : 2.25;
  const startY = -7.65;
  const endY = startY - dropDepth;

  // Curved steel saddle cap hugging the underside of the tunnel
  const capW = isMajor ? 12.2 : 8.6;
  const capZ = isMajor ? 8.2 : 2.8;
  const cap = new THREE.BoxGeometry(capW, 1.8, capZ);
  cap.translate(0, -8.35, 0);
  steelGeos.push(cap);

  // Side saddle cradle cheeks embracing bottom haunches (safely below up = -4.6 m!)
  for (const side of [-1, 1]) {
    const cheek = new THREE.BoxGeometry(1.5, 4.4, capZ * 0.85);
    cheek.rotateZ(side * -0.45);
    cheek.translate(side * (isMajor ? 7.3 : 6.7), -5.85, 0);
    steelGeos.push(cheek);
  }

  // Twin battered concrete columns descending straight toward the abyssal floor
  for (const side of [-1, 1]) {
    const col = new THREE.CylinderGeometry(colRTop, colRBot, dropDepth, 8);
    // Elongate slightly along Z for strong hydrodynamic profile
    col.scale(1.0, 1.0, isMajor ? 1.48 : 1.22);
    const tilt = Math.atan2((spreadBot - spreadTop), dropDepth);
    col.rotateZ(side * tilt);
    col.translate(side * (spreadTop + spreadBot) * 0.5, startY - dropDepth * 0.5, 0);
    concGeos.push(col);

    // Flanged titanium pier jacket capital at top
    const jacket = new THREE.CylinderGeometry(colRTop + 0.35, colRTop + 0.55, 8.5, 8);
    jacket.scale(1.0, 1.0, isMajor ? 1.45 : 1.2);
    jacket.translate(side * spreadTop, startY - 3.8, 0);
    steelGeos.push(jacket);
  }

  // Horizontal cross-strut diaphragms + tiny bathymetric beacons every 28 m down the legs
  const stepY = 28;
  for (let dy = 14; dy < dropDepth - 10; dy += stepY) {
    const frac = dy / dropDepth;
    const xCur = spreadTop + (spreadBot - spreadTop) * frac;
    const yCur = startY - dy;
    const span = xCur * 2.0 + colRTop;
    const beam = new THREE.BoxGeometry(span, isMajor ? 1.85 : 1.25, isMajor ? 2.6 : 1.55);
    beam.translate(0, yCur, 0);
    concGeos.push(beam);

    // Tiny vertical beacon pips on outer edges of each diaphragm
    for (const side of [-1, 1]) {
      const pip = new THREE.BoxGeometry(0.45, 0.9, 0.45);
      pip.translate(side * (xCur + colRTop * 1.1), yCur, (isMajor ? 2.2 : 1.2));
      beaconGeos.push(pip);
      const pip2 = pip.clone();
      pip2.translate(0, 0, -(isMajor ? 4.4 : 2.4));
      beaconGeos.push(pip2);
    }

    // Steel collar cuff wrapping legs at diaphragm elevation
    for (const side of [-1, 1]) {
      const cuff = new THREE.CylinderGeometry(colRTop + (colRBot - colRTop) * frac + 0.28, colRTop + (colRBot - colRTop) * frac + 0.28, 1.4, 8);
      cuff.translate(side * xCur, yCur, 0);
      steelGeos.push(cuff);
    }
  }

  // Subtle diagonal X-brace truss on top 28 m bay
  const braceLen = Math.hypot(spreadTop * 2.05, 24);
  const braceAng = Math.atan2(spreadTop * 2.05, 24);
  for (const dir of [-1, 1]) {
    const xb = new THREE.BoxGeometry(0.48, braceLen, 0.58);
    xb.rotateZ(dir * braceAng);
    xb.translate(0, startY - 14, 0);
    steelGeos.push(xb);
  }

  // Diagonal tension guy-cables fanning outward in deep trench/vent zones
  if (isMajor && s > 0.35 && s < 0.78) {
    for (const side of [-1, 1]) {
      const cLen = 140;
      const cab = new THREE.CylinderGeometry(0.14, 0.14, cLen, 6);
      cab.rotateZ(side * 0.62);
      cab.translate(side * 44, -66, 0);
      steelGeos.push(cab);
    }
  }

  g.add(new THREE.Mesh(safeMerge(concGeos), concreteMat));
  g.add(new THREE.Mesh(safeMerge(steelGeos), isMajor ? titaniumMat : darkSteelMat));
  if (beaconGeos.length) {
    g.add(new THREE.Mesh(safeMerge(beaconGeos), beaconMat));
  }
  return g;
}

// Dramatic reinforced helical glass breach tower + world-horizontal Y=0 wave-deflector collar
// + open-air launch portal crown at s = BREACH_S + 0.006!
export function createBreachCollarAssembly({
  track,
  titaniumMat,
  darkSteelMat,
  armorMat,
  cyanGlowMat,
  goldBeaconMat
}) {
  const group = new THREE.Group();
  const breachS = track.BREACH_S;
  const portalEndS = breachS + 0.006;
  const breachFrame = track.getFrame(breachS);
  const portalFrame = track.getFrame(portalEndS);

  // 1) Helical glass-tube diagrid exoskeleton wrapping the steep spiral ascent (s = 0.74 -> portalEndS)
  const helixGeos = [];
  const helixStartS = 0.74;
  const starts = 4;
  for (let i = 0; i < starts; i++) {
    const phase = (i / starts) * Math.PI * 2;
    helixGeos.push(buildHelicalRibbon(track, {
      s0: helixStartS,
      s1: portalEndS,
      segs: 150,
      baseRadius: 7.92,
      flareStartS: breachS - 0.014,
      flareExtra: 1.45,
      turns: 2.35,
      phase,
      direction: 1,
      tubeRadius: 0.24,
      radialSegs: 8
    }));
    helixGeos.push(buildHelicalRibbon(track, {
      s0: helixStartS,
      s1: portalEndS,
      segs: 150,
      baseRadius: 8.18,
      flareStartS: breachS - 0.014,
      flareExtra: 1.55,
      turns: 2.35,
      phase: phase + Math.PI / starts,
      direction: -1,
      tubeRadius: 0.20,
      radialSegs: 8
    }));
  }

  // Heavy flared collar hoop rings tightening right through the breach zone (last ~90 m)
  const extraRings = 8;
  for (let k = 0; k < extraRings; k++) {
    const u = k / (extraRings - 1);
    const rs = (breachS - 0.016) + u * (portalEndS - (breachS - 0.016));
    const fr = track.getFrame(rs);
    const r = 8.05 + Math.pow(u, 1.8) * 1.52;
    const hoop = new THREE.TorusGeometry(r, 0.28 + u * 0.14, 10, 48);
    hoop.applyQuaternion(fr.quaternion);
    hoop.translate(fr.pos.x, fr.pos.y, fr.pos.z);
    helixGeos.push(hoop);
  }
  const helixMesh = new THREE.Mesh(safeMerge(helixGeos), titaniumMat);
  group.add(helixMesh);

  // 2) World-horizontal Y = 0 elliptical wave-deflector breakwater skirt collar!
  // Carefully sized around the exact oblique intersection ellipse of the climbing +17.7deg tube:
  // Tube outer radius ~8.1 m, pitch ~17.7deg => sin(17.7deg) = 0.304 => longitudinal semi-axis = 26.6 m!
  // Inner rim of breakwater stays strictly OUTSIDE the tube intersection so ZERO clipping occurs!
  const pitch = Math.asin(THREE.MathUtils.clamp(breachFrame.tangent.y, 0.12, 0.98));
  const sinP = Math.sin(pitch);
  const innerRx = 9.0;                    // transverse (right) clearance > 8.1 m
  const innerRz = 9.0 / sinP;             // longitudinal clearance along heading (~29.6 m!)
  const outerRx = 15.8;
  const outerRz = innerRz + 10.2;

  const collarGrp = new THREE.Group();
  const hYaw = Math.atan2(breachFrame.tangent.x, breachFrame.tangent.z);
  collarGrp.position.set(breachFrame.pos.x, 0.0, breachFrame.pos.z);
  collarGrp.rotation.set(0, hYaw, 0);

  // Extruded elliptical breakwater deck apron spanning Y = -1.6 .. +1.65 m
  const shape = new THREE.Shape();
  const segs = 64;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * outerRx;
    const y = Math.sin(a) * outerRz;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= segs; i++) {
    const a = -(i / segs) * Math.PI * 2;
    const x = Math.cos(a) * innerRx;
    const y = Math.sin(a) * innerRz;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);

  const deckGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.1,
    bevelEnabled: true,
    bevelThickness: 0.72,
    bevelSize: 0.65,
    bevelSegments: 2,
    curveSegments: 32
  });
  // Extrude is along +Z -> rotate X -90deg so hole is horizontal in world XZ, deck spans Y = -1.8..+1.3
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.translate(0, -1.85, 0);
  collarGrp.add(new THREE.Mesh(deckGeo, armorMat));

  // Sweeping submerged breakwater baffle skirt wall plunging downward to Y = -14 m around outer perimeter
  const skirtShape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * (outerRx - 0.3);
    const y = Math.sin(a) * (outerRz - 0.3);
    if (i === 0) skirtShape.moveTo(x, y);
    else skirtShape.lineTo(x, y);
  }
  const skirtHole = new THREE.Path();
  for (let i = 0; i <= segs; i++) {
    const a = -(i / segs) * Math.PI * 2;
    const x = Math.cos(a) * (outerRx - 1.9);
    const y = Math.sin(a) * (outerRz - 1.9);
    if (i === 0) skirtHole.moveTo(x, y);
    else skirtHole.lineTo(x, y);
  }
  skirtShape.holes.push(skirtHole);
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, { depth: 11.5, bevelEnabled: false });
  skirtGeo.rotateX(-Math.PI / 2);
  skirtGeo.translate(0, -13.2, 0);
  collarGrp.add(new THREE.Mesh(skirtGeo, darkSteelMat));

  // 24 radial heavy steel breakwater buttress fins seated squarely on the flat apron (ZERO overhang slivers!)
  const finGeos = [];
  const beaconGeos = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const ix = Math.cos(a) * (innerRx + 0.65);
    const iz = Math.sin(a) * (innerRz + 0.65);
    const ox = Math.cos(a) * (outerRx - 0.55);
    const oz = Math.sin(a) * (outerRz - 0.55);
    const mx = 0.5 * (ix + ox);
    const mz = 0.5 * (iz + oz);
    const len = Math.hypot(ox - ix, oz - iz);
    const yawFin = Math.atan2(ox - ix, oz - iz);

    const fin = new THREE.BoxGeometry(0.92, 1.95, len);
    fin.rotateY(yawFin);
    fin.translate(mx, 1.72, mz);
    finGeos.push(fin);

    // Tall coastal hazard beacon bollard seated cleanly atop outer buttress pad
    const bx = Math.cos(a) * (outerRx - 1.15);
    const bz = Math.sin(a) * (outerRz - 1.15);
    const bollard = new THREE.CylinderGeometry(0.28, 0.38, 2.35, 10);
    bollard.translate(bx, 2.75, bz);
    finGeos.push(bollard);

    const tip = new THREE.SphereGeometry(0.32, 10, 8);
    tip.translate(bx, 4.02, bz);
    beaconGeos.push(tip);
  }
  collarGrp.add(new THREE.Mesh(safeMerge(finGeos), titaniumMat));
  collarGrp.add(new THREE.Mesh(safeMerge(beaconGeos), goldBeaconMat));

  // Luminous glowing cyan-white waterline rim strip tracing the inner elliptical splash collar
  const rimPts = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    rimPts.push(new THREE.Vector3(Math.cos(a) * (innerRx + 0.35), 2.02, Math.sin(a) * (innerRz + 0.35)));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  collarGrp.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 96, 0.22, 6, true), cyanGlowMat));

  group.add(collarGrp);

  // 3) Monumental Open-Air Flared Launch Portal Crown right at s = BREACH_S + 0.006 (Y = +10.58 m)
  const portalGrp = new THREE.Group();
  portalGrp.position.copy(portalFrame.pos);
  portalGrp.quaternion.copy(portalFrame.quaternion);

  const pTiGeos = [];
  const pDkGeos = [];

  // Heavy chamfered open-air launch ring bezel capping the glass tube cleanly
  const crownProf = [
    new THREE.Vector2(7.24, -2.8),
    new THREE.Vector2(10.3, -2.8),
    new THREE.Vector2(10.9, -0.8),
    new THREE.Vector2(11.1,  1.2),
    new THREE.Vector2(9.65,  2.4),
    new THREE.Vector2(7.32,  2.1),
    new THREE.Vector2(7.24, -2.8)
  ];
  const crown = new THREE.LatheGeometry(crownProf, 48);
  crown.rotateX(Math.PI / 2);
  pTiGeos.push(crown);

  // Dark inner thermal-seal throat gasket framing exit mouth
  const seal = new THREE.CylinderGeometry(7.24, 7.24, 3.6, 48, 1, true);
  seal.rotateX(Math.PI / 2);
  pDkGeos.push(seal);

  // Thick sculpted beveled airfoil upper visor hood extending forward over portal crest (never paper-thin!)
  const visorShape = new THREE.Shape();
  const vSegs = 32;
  const vStart = Math.PI * 0.12;
  const vEnd = Math.PI * 0.88;
  for (let i = 0; i <= vSegs; i++) {
    const a = vStart + (i / vSegs) * (vEnd - vStart);
    const x = Math.cos(a) * 10.65;
    const y = Math.sin(a) * 10.65;
    if (i === 0) visorShape.moveTo(x, y);
    else visorShape.lineTo(x, y);
  }
  for (let i = vSegs; i >= 0; i--) {
    const a = vStart + (i / vSegs) * (vEnd - vStart);
    const x = Math.cos(a) * 9.65;
    const y = Math.sin(a) * 9.65;
    visorShape.lineTo(x, y);
  }
  visorShape.closePath();
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 4.8,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.25,
    bevelSegments: 2
  });
  visorGeo.translate(0, 0.1, 0.2);
  pTiGeos.push(visorGeo);

  // Twin swept-back aviation/maritime beacon masts crowning the exit portal
  for (const side of [-1, 1]) {
    const mast = new THREE.CylinderGeometry(0.18, 0.38, 9.2, 8);
    mast.rotateZ(side * -0.18);
    mast.rotateX(-0.22);
    mast.translate(side * 8.4, 10.6, -1.2);
    pDkGeos.push(mast);

    const light = new THREE.SphereGeometry(0.45, 12, 10);
    light.translate(side * 9.2, 14.9, -2.2);
    const lMesh = new THREE.Mesh(light, goldBeaconMat);
    portalGrp.add(lMesh);
  }

  // Sleek tapered aerodynamic side cheek fairings wrapping the portal crown shoulder (no blocky shelf!)
  for (const side of [-1, 1]) {
    const wing = new THREE.CylinderGeometry(0.85, 1.45, 5.4, 12);
    wing.rotateX(Math.PI / 2);
    wing.scale(0.85, 0.55, 1.0);
    wing.translate(side * 9.85, -1.5, -0.4);
    pTiGeos.push(wing);
  }

  portalGrp.add(new THREE.Mesh(safeMerge(pTiGeos), titaniumMat));
  portalGrp.add(new THREE.Mesh(safeMerge(pDkGeos), darkSteelMat));

  // Crisp luminous launch throat ring framing exit aperture
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(7.38, 0.16, 10, 56), cyanGlowMat);
  exitRing.position.z = 2.05;
  portalGrp.add(exitRing);
  const exitRingBack = new THREE.Mesh(new THREE.TorusGeometry(7.38, 0.12, 8, 56), cyanGlowMat);
  exitRingBack.position.z = -2.6;
  portalGrp.add(exitRingBack);

  group.add(portalGrp);

  return { group, portalAnchor: portalGrp, collarGroup: collarGrp };
}
