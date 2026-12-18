import * as THREE from 'three';
import { clamp, lerp, randRange, quatFromUp } from './math.js';
import { applyAbyssalRimShader } from './textures.js';

// Builds a chamfered ancient cyclopean monolith shaft with stepped top crown
function createMonolithShaftGeo() {
  const shape = new THREE.Shape();
  const w = 0.5, d = 0.28, ch = 0.09;
  shape.moveTo(-w + ch, -d);
  shape.lineTo(w - ch, -d);
  shape.lineTo(w, -d + ch);
  shape.lineTo(w, d - ch);
  shape.lineTo(w - ch, d);
  shape.lineTo(-w + ch, d);
  shape.lineTo(-w, d - ch);
  shape.lineTo(-w, -d + ch);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    steps: 4,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2
  });
  // Extrude runs along +Z; rotate so height runs along +Y (y = 0 .. 1)
  geo.rotateX(-Math.PI / 2);

  // Subtle monumental upward taper + broken bevel silhouette at top
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = clamp(y, 0, 1);
    const taper = lerp(1.06, 0.72, t);
    x *= taper;
    z *= lerp(1.08, 0.66, t);
    // Diagonal weathered fracture slant near top
    if (y > 0.90) {
      y += x * 0.14 + z * 0.08;
    }
    pos.setXYZ(i, x, y, z);
  }
  // Clean UV projection so our carved glyph monolith texture maps straight up all 4 faces!
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  geo.computeVertexNormals();
  const n2 = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(n2.getZ(i)) >= Math.abs(n2.getX(i))) {
      uv.setXY(i, x + 0.5, y);
    } else {
      uv.setXY(i, z * 1.7 + 0.5, y);
    }
  }
  uv.needsUpdate = true;
  void norm;
  return geo;
}

// Sleek hexagonal/octagonal broken obsidian obelisk geometry
function createObeliskGeo(broken = false) {
  const geo = new THREE.CylinderGeometry(broken ? 0.36 : 0.30, 0.62, 1.0, 6, 4, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (broken && y > 0.88) {
      // Dramatic diagonal snapped volcanic glass break plane
      y = 0.88 + x * 0.32 - z * 0.18 + Math.sin(Math.atan2(z, x) * 3.0) * 0.025;
    }
    pos.setXYZ(i, x, y, z);
  }
  const sharp = geo.toNonIndexed();
  sharp.computeVertexNormals();
  geo.dispose();
  return sharp;
}

// Helper: sweep an octagonal sculpted stone rib arch along a 3D curve with taper & vertebrae ribs
function buildRibArch(curve, {
  segments = 36,
  baseRadiusX = 5.4,
  baseRadiusY = 4.2,
  apexScale = 0.62,
  matStone,
  matVein,
  matDark,
  brokenEnd = null
}) {
  const archGroup = new THREE.Group();
  const sMax = brokenEnd ? brokenEnd : 1.0;
  const subPts = [];
  for (let i = 0; i <= segments; i++) {
    subPts.push(curve.getPointAt((i / segments) * sMax));
  }
  const subCurve = new THREE.CatmullRomCurve3(subPts);

  // Build custom tapered octagonal stone tube
  const sides = 8;
  const positions = [];
  const uvs = [];
  const indices = [];
  const frames = subCurve.computeFrenetFrames(segments, false);

  for (let i = 0; i <= segments; i++) {
    const fCurve = i / segments;
    const fFull = fCurve * sMax;
    const p = subPts[i];
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Thicker massive haunches at cliff roots, sleeker Gothic curve near apex
    const archTaper = lerp(1.0, apexScale, Math.sin(Math.min(1, fFull) * Math.PI));
    const ribPulse = 1.0 + Math.pow(Math.sin(fFull * Math.PI * 13.0) * 0.5 + 0.5, 4.0) * 0.22;
    const rx = baseRadiusX * archTaper * ribPulse;
    const ry = baseRadiusY * archTaper * ribPulse;

    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 + Math.PI / 8;
      // Fluted Gothic chamfer cross-section
      const cx = Math.cos(a) * rx;
      const cy = Math.sin(a) * ry;
      const vx = p.x + N.x * cx + B.x * cy;
      const vy = p.y + N.y * cx + B.y * cy;
      const vz = p.z + N.z * cx + B.z * cy;
      positions.push(vx, vy, vz);
      uvs.push(j / sides * 2.0, fCurve * 4.5);
    }
  }
  const stride = sides + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Cap broken jagged end if fractured arch
  if (brokenEnd) {
    const lastStart = segments * stride;
    const endCenter = subPts[segments].clone().addScaledVector(frames.tangents[segments], 2.2);
    const cIdx = positions.length / 3;
    positions.push(endCenter.x, endCenter.y, endCenter.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < sides; j++) {
      indices.push(cIdx, lastStart + j, lastStart + j + 1);
    }
  }

  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ribGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ribGeo.setIndex(indices);
  ribGeo.computeVertexNormals();
  const ribMesh = new THREE.Mesh(ribGeo, matStone);
  archGroup.add(ribMesh);

  // Carved collar vertebrae rings & recessed glowing cyan rune veins flanking inner/front spine
  const collarGeo = new THREE.TorusGeometry(1.0, 0.16, 6, 8);
  const numCollars = Math.max(4, Math.floor(11 * sMax));
  for (let k = 1; k < numCollars; k++) {
    const u = (k / numCollars);
    const pt = subCurve.getPointAt(u);
    const tan = subCurve.getTangentAt(u).normalize();
    const uFull = u * sMax;
    const sc = lerp(1.0, apexScale, Math.sin(uFull * Math.PI));
    const ring = new THREE.Mesh(collarGeo, matDark);
    ring.position.copy(pt);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    ring.scale.set(baseRadiusX * sc * 1.15, baseRadiusY * sc * 1.15, 3.2);
    archGroup.add(ring);
  }

  // Twin glowing turquoise-cyan mineral rune conduits inlaid along the arch flanks!
  for (const flankSign of [-1, 1]) {
    const veinPts = [];
    for (let i = 0; i <= segments; i++) {
      const fFull = (i / segments) * sMax;
      const p = subPts[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const sc = lerp(1.0, apexScale, Math.sin(Math.min(1, fFull) * Math.PI));
      const ribPulse = 1.0 + Math.pow(Math.sin(fFull * Math.PI * 13.0) * 0.5 + 0.5, 4.0) * 0.22;
      veinPts.push(p.clone()
        .addScaledVector(B, flankSign * baseRadiusY * sc * ribPulse * 0.94)
        .addScaledVector(N, -baseRadiusX * sc * 0.35));
    }
    const vCurve = new THREE.CatmullRomCurve3(veinPts);
    const vGeo = new THREE.TubeGeometry(vCurve, Math.max(18, segments), 0.25, 5, false);
    archGroup.add(new THREE.Mesh(vGeo, matVein));
  }

  // Central inner underside rune spine (sleek glowing mineral inlay carved into stone!)
  const spinePts = [];
  for (let i = 0; i <= segments; i++) {
    const fFull = (i / segments) * sMax;
    const p = subPts[i];
    const N = frames.normals[i];
    const sc = lerp(1.0, apexScale, Math.sin(Math.min(1, fFull) * Math.PI));
    const ribPulse = 1.0 + Math.pow(Math.sin(fFull * Math.PI * 13.0) * 0.5 + 0.5, 4.0) * 0.22;
    // Offset slightly downward along world-downward side of normal
    const downBias = N.y > 0 ? -1 : 1;
    spinePts.push(p.clone().addScaledVector(N, downBias * baseRadiusX * sc * ribPulse * 0.96));
  }
  const spGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spinePts), Math.max(18, segments), 0.34, 5, false);
  archGroup.add(new THREE.Mesh(spGeo, matVein));

  return archGroup;
}

export function buildMonoliths({ track, checker, rng, textures, obsidianMat, veinMat }) {
  const group = new THREE.Group();
  group.name = 'trench_monoliths_and_arches';
  const upVec = new THREE.Vector3(0, 1, 0);

  // Materials with subtle abyssal Fresnel rim glow so dark stone & obsidian sculpt vividly out of pitch black!
  const monolithMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.monolith.map,
    bumpMap: textures.monolith.bumpMap,
    bumpScale: 1.5,
    roughnessMap: textures.monolith.roughnessMap,
    roughness: 0.58,
    metalness: 0.30,
    emissive: new THREE.Color(0x28e8df),
    emissiveMap: textures.monolith.emissiveMap,
    emissiveIntensity: 1.05,
    envMapIntensity: 1.15
  }), { rimColor: new THREE.Color(0x249ec4), rimStrength: 0.48, rimPower: 2.2, fogFade: 0.0017 });

  const archStoneMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.monolith.map,
    bumpMap: textures.monolith.bumpMap,
    bumpScale: 1.7,
    roughnessMap: textures.monolith.roughnessMap,
    roughness: 0.62,
    metalness: 0.28,
    emissive: new THREE.Color(0x168d9b),
    emissiveMap: textures.monolith.emissiveMap,
    emissiveIntensity: 0.52,
    color: 0x7ea0ba,
    envMapIntensity: 1.1,
    side: THREE.DoubleSide
  }), { rimColor: new THREE.Color(0x2088b2), rimStrength: 0.46, rimPower: 2.1, fogFade: 0.0017 });

  const darkTrimMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    color: 0x1a2a3c,
    roughness: 0.38,
    metalness: 0.68,
    envMapIntensity: 1.3
  }), { rimColor: new THREE.Color(0x2ca2c8), rimStrength: 0.36, rimPower: 2.4, fogFade: 0.0018 });

  const heroVeinMat = veinMat.clone();
  heroVeinMat.uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0x047f99) },
    uPeakColor: { value: new THREE.Color(0x42f6ea) },
    uSpeed: { value: 0.66 },
    uFreq: { value: 0.042 },
    uIntensity: { value: 1.48 }
  };

  // ---- 1. COLOSSAL SUNKEN ANCIENT RIB-ARCHES (s = 0.576 .. 0.728) ----
  const archSpecs = [
    { s: 0.578, span: 78, apex: 62, rx: 6.8, ry: 5.2, lean: -0.05, kind: 'gate' },     // Sunken Threshold Gate!
    { s: 0.598, span: 84, apex: 68, rx: 5.6, ry: 4.5, lean: 0.04, kind: 'full' },      // Towering frame near t=27!
    { s: 0.614, span: 90, apex: 74, rx: 5.8, ry: 4.6, lean: -0.06, kind: 'full' },
    { s: 0.629, span: 92, apex: 72, rx: 6.0, ry: 4.8, lean: 0.07, kind: 'brokenLeft' },
    { s: 0.650, span: 96, apex: 86, rx: 7.4, ry: 5.6, lean: 0.0, kind: 'crown' },      // Cathedral Crown Arch!
    { s: 0.669, span: 88, apex: 70, rx: 5.6, ry: 4.5, lean: 0.05, kind: 'full' },
    { s: 0.688, span: 84, apex: 64, rx: 5.8, ry: 4.6, lean: -0.04, kind: 'full' },     // Framing right ahead at t=31!
    { s: 0.706, span: 86, apex: 68, rx: 6.2, ry: 4.8, lean: 0.06, kind: 'brokenRight' },
    { s: 0.726, span: 92, apex: 72, rx: 6.4, ry: 5.0, lean: -0.05, kind: 'full' }
  ];

  const gateAnchor = new THREE.Object3D();
  gateAnchor.name = 'trenchGateArch';
  const crownAnchor = new THREE.Object3D();
  crownAnchor.name = 'trenchCrownArch';

  const fallenGeo = new THREE.BoxGeometry(11, 8, 22);
  const keystoneGeo = new THREE.OctahedronGeometry(5.6, 0);

  for (const spec of archSpecs) {
    const f = track.getFrame(spec.s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const env = checker.canyonEnvelope(spec.s);
    const footY = f.pos.y - env.floorDrop - 10;
    const apexY = Math.min(f.pos.y + spec.apex, -82);

    const makeSpanPts = (mirror = 1) => {
      const w = Math.max(spec.span, env.baseHalfW * 0.94);
      const leanVec = f.tangent.clone().multiplyScalar(spec.lean * w);
      const p0 = new THREE.Vector3(f.pos.x - hr.x * w * mirror, footY, f.pos.z - hr.z * w * mirror);
      const p1 = new THREE.Vector3(f.pos.x - hr.x * (w * 0.84) * mirror, f.pos.y + spec.apex * 0.42, f.pos.z - hr.z * (w * 0.84) * mirror).addScaledVector(leanVec, 0.35);
      const p2 = new THREE.Vector3(f.pos.x - hr.x * (w * 0.38) * mirror, lerp(f.pos.y + spec.apex * 0.78, apexY, 0.55), f.pos.z - hr.z * (w * 0.38) * mirror).addScaledVector(leanVec, 0.8);
      const p3 = new THREE.Vector3(f.pos.x, apexY, f.pos.z).add(leanVec);
      const p4 = new THREE.Vector3(f.pos.x + hr.x * (w * 0.38) * mirror, lerp(f.pos.y + spec.apex * 0.78, apexY, 0.55), f.pos.z + hr.z * (w * 0.38) * mirror).addScaledVector(leanVec, 0.8);
      const p5 = new THREE.Vector3(f.pos.x + hr.x * (w * 0.84) * mirror, f.pos.y + spec.apex * 0.42, f.pos.z + hr.z * (w * 0.84) * mirror).addScaledVector(leanVec, 0.35);
      const p6 = new THREE.Vector3(f.pos.x + hr.x * w * mirror, footY, f.pos.z + hr.z * w * mirror);
      return [p0, p1, p2, p3, p4, p5, p6];
    };

    if (spec.kind === 'brokenLeft') {
      const cA = new THREE.CatmullRomCurve3(makeSpanPts(1));
      const cB = new THREE.CatmullRomCurve3(makeSpanPts(-1));
      group.add(buildRibArch(cA, {
        segments: 20, baseRadiusX: spec.rx, baseRadiusY: spec.ry, apexScale: 0.68,
        matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat, brokenEnd: 0.39
      }));
      group.add(buildRibArch(cB, {
        segments: 18, baseRadiusX: spec.rx, baseRadiusY: spec.ry, apexScale: 0.68,
        matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat, brokenEnd: 0.30
      }));
      // Fallen carved arch block lodged on chasm floor strictly clear of tunnel
      const fb = new THREE.Mesh(fallenGeo, archStoneMat);
      fb.position.set(f.pos.x - hr.x * 26, f.pos.y - env.floorDrop + 2, f.pos.z - hr.z * 26);
      fb.rotation.set(0.32, rng() * Math.PI, 0.55);
      if (checker.closestInfo(fb.position).dist > 34) group.add(fb);
    } else if (spec.kind === 'brokenRight') {
      const cA = new THREE.CatmullRomCurve3(makeSpanPts(1));
      const cB = new THREE.CatmullRomCurve3(makeSpanPts(-1));
      group.add(buildRibArch(cA, {
        segments: 22, baseRadiusX: spec.rx, baseRadiusY: spec.ry, apexScale: 0.68,
        matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat, brokenEnd: 0.44
      }));
      group.add(buildRibArch(cB, {
        segments: 16, baseRadiusX: spec.rx, baseRadiusY: spec.ry, apexScale: 0.68,
        matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat, brokenEnd: 0.28
      }));
      const fb = new THREE.Mesh(fallenGeo, archStoneMat);
      fb.position.set(f.pos.x + hr.x * 29, f.pos.y - env.floorDrop + 2.5, f.pos.z + hr.z * 29);
      fb.rotation.set(-0.28, rng() * Math.PI, -0.48);
      if (checker.closestInfo(fb.position).dist > 34) group.add(fb);
    } else {
      const pts = makeSpanPts(1);
      const curve = new THREE.CatmullRomCurve3(pts);
      group.add(buildRibArch(curve, {
        segments: spec.kind === 'crown' ? 42 : 34,
        baseRadiusX: spec.rx, baseRadiusY: spec.ry, apexScale: 0.62,
        matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat
      }));

      // Hero triple-ribbed Threshold Gate & Cathedral Crown Arch add twin flanking buttress ribs + hanging rune keystone!
      if (spec.kind === 'gate' || spec.kind === 'crown') {
        const offsetMag = spec.kind === 'crown' ? 14.5 : 10.5;
        for (const os of [-1, 1]) {
          const sPts = pts.map(p => p.clone().addScaledVector(f.tangent, os * offsetMag));
          sPts[3].y -= 6.5;
          group.add(buildRibArch(new THREE.CatmullRomCurve3(sPts), {
            segments: 30,
            baseRadiusX: spec.rx * 0.68, baseRadiusY: spec.ry * 0.68, apexScale: 0.66,
            matStone: archStoneMat, matVein: heroVeinMat, matDark: darkTrimMat
          }));
        }
        // Suspended ancient rune-lit keystone prism (strictly >= 44 m above track!)
        const apexPt = pts[3].clone();
        const keyY = Math.max(apexPt.y - 11.5, f.pos.y + 44);
        const keystone = new THREE.Mesh(keystoneGeo, obsidianMat);
        keystone.position.set(apexPt.x, keyY, apexPt.z);
        keystone.scale.set(1.15, 2.35, 1.15);
        group.add(keystone);

        // Glowing halo torus framing the keystone
        const halo = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.45, 8, 24), heroVeinMat);
        halo.position.copy(keystone.position);
        halo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.tangent);
        group.add(halo);

        // Twin giant dorsal spire horns crowning the arch
        for (const hs of [-1, 1]) {
          const horn = new THREE.Mesh(createObeliskGeo(false), monolithMat);
          horn.position.set(
            apexPt.x + hr.x * hs * 18,
            apexPt.y - 4,
            apexPt.z + hr.z * hs * 18
          );
          horn.scale.set(4.8, 36, 4.8);
          const tiltAxis = hr.clone().multiplyScalar(hs * 0.34).add(upVec).normalize();
          horn.quaternion.copy(quatFromUp(tiltAxis));
          if (horn.position.y + 34 < -45) group.add(horn);
        }

        if (spec.kind === 'gate') {
          gateAnchor.position.copy(apexPt);
          group.add(gateAnchor);
        } else {
          crownAnchor.position.copy(apexPt);
          group.add(crownAnchor);
        }
      }
    }
  }

  // ---- 2. WEATHERED CYCLOPEAN MONOLITHS (22 monumental leaning carved slabs, denser around t=27 & t=31!) ----
  const shaftGeo = createMonolithShaftGeo();
  const plinthGeo = new THREE.BoxGeometry(1.26, 0.12, 0.80);
  const finGeo = new THREE.BoxGeometry(0.14, 0.66, 0.44);
  const runeStripGeo = new THREE.BoxGeometry(0.032, 0.68, 0.44);
  const collarBarGeo = new THREE.BoxGeometry(1.06, 0.036, 0.64);
  const crownGeo = new THREE.BoxGeometry(0.68, 0.075, 0.42);

  const monolithCount = 22;
  for (let i = 0; i < monolithCount; i++) {
    const s = lerp(0.566, 0.738, (i + 0.15 + rng() * 0.7) / monolithCount);
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const side = i % 2 === 0 ? -1 : 1;

    const h = randRange(rng, 78, 152);
    const w = randRange(rng, 16, 28);
    const d = randRange(rng, 14, 24);
    const lat = side * randRange(rng, env.baseHalfW * 0.66, env.baseHalfW * 0.94);
    const baseY = f.pos.y - env.floorDrop - 18 + randRange(rng, -4, 14);
    const maxAllowedH = Math.max(46, (-52) - baseY);
    const finalH = Math.min(h, maxAllowedH);

    // Lean dramatically inward over the abyss!
    const leanInward = randRange(rng, 0.10, 0.28);
    const leanFwd = randRange(rng, -0.10, 0.10);
    const axis = upVec.clone()
      .addScaledVector(hr, -side * leanInward)
      .addScaledVector(f.tangent, leanFwd)
      .normalize();

    const basePos = new THREE.Vector3(f.pos.x + hr.x * lat, baseY, f.pos.z + hr.z * lat);
    const topPos = basePos.clone().addScaledVector(axis, finalH);
    const midPos = basePos.clone().addScaledVector(axis, finalH * 0.5);
    // Strict clearance check including monolith half-width!
    const minReq = 28 + Math.max(w, d) * 0.55;
    if (
      checker.closestInfo(basePos).dist < minReq ||
      checker.closestInfo(midPos).dist < minReq ||
      checker.closestInfo(topPos).dist < minReq
    ) {
      // Shift outward safely
      basePos.addScaledVector(hr, side * 22);
    }

    const mGroup = new THREE.Group();
    mGroup.position.copy(basePos);
    // Orient front rune face toward the track centerline!
    const lookDir = hr.clone().multiplyScalar(-side);
    const localX = new THREE.Vector3().crossVectors(axis, lookDir).normalize();
    const localZ = new THREE.Vector3().crossVectors(localX, axis).normalize();
    const basis = new THREE.Matrix4().makeBasis(localX, axis, localZ);
    mGroup.quaternion.setFromRotationMatrix(basis);

    const shaft = new THREE.Mesh(shaftGeo, monolithMat);
    shaft.scale.set(w, finalH, d);
    mGroup.add(shaft);

    // Stepped cyclopean foundation plinth
    const plinth = new THREE.Mesh(plinthGeo, darkTrimMat);
    plinth.scale.set(w, finalH, d);
    plinth.position.y = finalH * 0.05;
    mGroup.add(plinth);

    // Twin buttress fins tucked cleanly into shaft silhouette
    for (const fs of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, archStoneMat);
      fin.scale.set(w, finalH, d);
      fin.position.set(fs * w * 0.40, finalH * 0.32, 0);
      mGroup.add(fin);
    }

    // Carved collar bands along height (matched to shaft taper!)
    for (const cf of [0.26, 0.54, 0.78]) {
      const col = new THREE.Mesh(collarBarGeo, darkTrimMat);
      col.scale.set(w * lerp(1.02, 0.74, cf), finalH, d * lerp(1.02, 0.70, cf));
      col.position.y = finalH * cf;
      mGroup.add(col);
    }

    // Stepped Ziggurat stone crown
    const crown = new THREE.Mesh(crownGeo, darkTrimMat);
    crown.scale.set(w * 0.78, finalH, d * 0.78);
    crown.position.y = finalH * 0.94;
    mGroup.add(crown);

    // Flush-inlaid pulsing turquoise-cyan mineral rune channels along vertical flanks (zero poking boxes!)
    for (const es of [-1, 1]) {
      const strip = new THREE.Mesh(runeStripGeo, heroVeinMat);
      strip.scale.set(w, finalH, d * 0.56);
      strip.position.set(es * w * 0.32, finalH * 0.40, d * 0.06);
      mGroup.add(strip);
    }

    // Recessed radiant vertical slit glyph on face pointing toward train!
    const slit = new THREE.Mesh(new THREE.BoxGeometry(w * 0.055, finalH * 0.52, 0.75), heroVeinMat);
    slit.position.set(0, finalH * 0.48, d * 0.23);
    mGroup.add(slit);

    group.add(mGroup);
  }

  // ---- 3. BROKEN OBSIDIAN OBELISKS (28 razor-sharp dark volcanic glass spires!) ----
  const obGeoIntact = createObeliskGeo(false);
  const obGeoBroken = createObeliskGeo(true);
  const obRingGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.032, 6, 1, true);
  const shardPlacements = [];
  const brokenPlacements = [];
  const intactPlacements = [];
  const ringPlacements = [];
  const tmpM = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();

  for (let i = 0; i < 28; i++) {
    const s = lerp(0.560, 0.750, rng());
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const side = i % 2 === 0 ? -1 : 1;

    const isBroken = rng() > 0.36;
    const rad = randRange(rng, 3.8, 8.6);
    const h = randRange(rng, 42, 108);
    const lat = side * randRange(rng, Math.max(38, env.baseHalfW * 0.48), env.baseHalfW * 0.88);
    const baseY = f.pos.y - env.floorDrop - 8 + randRange(rng, -4, 18);
    const finalH = Math.min(h, Math.max(28, -58 - baseY));

    const axis = upVec.clone()
      .addScaledVector(hr, -side * randRange(rng, 0.06, 0.34))
      .addScaledVector(f.tangent, randRange(rng, -0.22, 0.22))
      .normalize();

    tmpP.set(f.pos.x + hr.x * lat, baseY, f.pos.z + hr.z * lat);
    const midP = tmpP.clone().addScaledVector(axis, finalH * 0.5);
    const topP = tmpP.clone().addScaledVector(axis, finalH);
    const clearReq = 29 + rad;
    if (
      checker.closestInfo(tmpP).dist < clearReq ||
      checker.closestInfo(midP).dist < clearReq ||
      checker.closestInfo(topP).dist < clearReq
    ) continue;

    tmpQ.copy(quatFromUp(axis)).multiply(new THREE.Quaternion().setFromAxisAngle(upVec, rng() * Math.PI * 2));
    tmpS.set(rad, finalH, rad);
    tmpM.compose(tmpP, tmpQ, tmpS);

    if (isBroken) {
      brokenPlacements.push(tmpM.clone());
      // Fallen snapped tip shard buried at an angle nearby on the trench floor!
      const tipPos = tmpP.clone().addScaledVector(hr, -side * randRange(rng, 8, 16)).addScaledVector(f.tangent, randRange(rng, -12, 12));
      tipPos.y = Math.min(f.pos.y - env.floorDrop + 2, f.pos.y - 42);
      if (checker.closestInfo(tipPos).dist > 32) {
        const sAxis = new THREE.Vector3(-side * 0.85, 0.42, (rng() - 0.5) * 0.6).normalize();
        const sm = new THREE.Matrix4().compose(tipPos, quatFromUp(sAxis), new THREE.Vector3(rad * 0.65, finalH * 0.34, rad * 0.65));
        shardPlacements.push(sm);
      }
    } else {
      intactPlacements.push(tmpM.clone());
    }

    // Glowing rune band collar around obelisk shaft
    for (const bf of [0.32, 0.62]) {
      const bp = tmpP.clone().addScaledVector(axis, finalH * bf);
      const rScale = lerp(1.06, 0.56, bf) * rad * 1.04;
      ringPlacements.push(new THREE.Matrix4().compose(bp, tmpQ, new THREE.Vector3(rScale, finalH * 0.72, rScale)));
    }
  }

  if (brokenPlacements.length) {
    const m = new THREE.InstancedMesh(obGeoBroken, obsidianMat, brokenPlacements.length);
    m.name = 'trench_broken_obelisks';
    brokenPlacements.forEach((mat, idx) => m.setMatrixAt(idx, mat));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }
  if (intactPlacements.length) {
    const m = new THREE.InstancedMesh(obGeoIntact, obsidianMat, intactPlacements.length);
    m.name = 'trench_intact_obelisks';
    intactPlacements.forEach((mat, idx) => m.setMatrixAt(idx, mat));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }
  if (shardPlacements.length) {
    const m = new THREE.InstancedMesh(obGeoIntact, obsidianMat, shardPlacements.length);
    m.name = 'trench_fallen_obsidian_tips';
    shardPlacements.forEach((mat, idx) => m.setMatrixAt(idx, mat));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }
  if (ringPlacements.length) {
    const m = new THREE.InstancedMesh(obRingGeo, heroVeinMat, ringPlacements.length);
    m.name = 'trench_obelisk_rune_bands';
    ringPlacements.forEach((mat, idx) => m.setMatrixAt(idx, mat));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }

  // ---- 4. AMBIENT MINERAL RUNE-DUST MOTES hugging the ancient monoliths ----
  const moteCount = 680;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteSize = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const s = lerp(0.562, 0.742, rng());
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const ang = rng() * Math.PI * 2;
    const rad = randRange(rng, 18, env.baseHalfW * 0.85);
    motePos[i * 3] = f.pos.x + hr.x * Math.cos(ang) * rad;
    motePos[i * 3 + 1] = f.pos.y + Math.sin(ang) * rad * 0.72 + randRange(rng, -12, 34);
    motePos[i * 3 + 2] = f.pos.z + hr.z * Math.cos(ang) * rad;
    motePhase[i] = rng() * Math.PI * 2;
    moteSize[i] = randRange(rng, 1.4, 3.8);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.28 + aPhase) * 3.5;
        p.x += cos(uTime * 0.19 + aPhase * 1.3) * 1.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vTwinkle = 0.45 + 0.55 * sin(uTime * 0.85 + aPhase * 2.1);
        gl_PointSize = clamp(aSize * (280.0 / max(1.0, -mv.z)), 1.5, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        if (r > 0.5) discard;
        float fall = pow(1.0 - r * 2.0, 2.2);
        vec3 col = mix(vec3(0.08, 0.72, 0.92), vec3(0.55, 1.0, 0.98), fall);
        gl_FragColor = vec4(col * fall * vTwinkle * 1.35, fall * vTwinkle * 0.65);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.name = 'trench_rune_dust_motes';
  group.add(motes);

  return {
    group,
    anchors: { trenchGateArch: gateAnchor, trenchCrownArch: crownAnchor },
    stats: {
      arches: archSpecs.length,
      monoliths: monolithCount,
      brokenObelisks: brokenPlacements.length,
      intactObelisks: intactPlacements.length
    },
    update(t) {
      heroVeinMat.uniforms.uTime.value = t;
      moteMat.uniforms.uTime.value = t;
    }
  };
}
