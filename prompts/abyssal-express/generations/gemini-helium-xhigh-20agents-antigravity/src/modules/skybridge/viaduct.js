import * as THREE from 'three';
import {
  createWhiteCladdingTextures,
  createGunmetalTextures,
  createMarineConcreteTextures,
  createCableBumpTexture,
  createDeckSurfaceTexture,
  createGlowSpriteTexture
} from './textures.js';

// Deterministic Mulberry32 PRNG
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Compute plumb horizontal frame aligned with track tangent projected on XZ plane.
// Ensures towers/piers plunging into the ocean stand strictly upright against gravity.
function getHorizFrame(track, s) {
  const f = track.getFrame(s);
  const fwd = new THREE.Vector3(f.tangent.x, 0, f.tangent.z);
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
  else fwd.normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  return { pos: f.pos.clone(), fwd, right, up, trackFrame: f };
}

// Loft a 2D closed cross-section along track frames (s0 -> s1).
function buildLoftedTrackGeometry(track, s0, s1, segments, profilePts, vScale = 0.04) {
  const nProf = profilePts.length;
  const positions = new Float32Array((segments + 1) * (nProf + 1) * 3);
  const uvs = new Float32Array((segments + 1) * (nProf + 1) * 2);
  const indices = [];

  // Cumulative perimeter for clean U coordinate
  const perim = [0];
  let totalPerim = 0;
  for (let p = 0; p < nProf; p++) {
    const a = profilePts[p];
    const b = profilePts[(p + 1) % nProf];
    totalPerim += Math.hypot(b[0] - a[0], b[1] - a[1]);
    perim.push(totalPerim);
  }

  let accLen = 0;
  let prevPos = null;
  let vIdx = 0;
  let uvIdx = 0;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const s = s0 + (s1 - s0) * u;
    const f = track.getFrame(s);
    if (prevPos) accLen += f.pos.distanceTo(prevPos);
    prevPos = f.pos.clone();

    for (let p = 0; p <= nProf; p++) {
      const pt = profilePts[p % nProf];
      const wx = f.pos.x + f.right.x * pt[0] + f.up.x * pt[1];
      const wy = f.pos.y + f.right.y * pt[0] + f.up.y * pt[1];
      const wz = f.pos.z + f.right.z * pt[0] + f.up.z * pt[1];
      positions[vIdx++] = wx;
      positions[vIdx++] = wy;
      positions[vIdx++] = wz;
      uvs[uvIdx++] = perim[p] / Math.max(1e-4, totalPerim);
      uvs[uvIdx++] = accLen * vScale;
    }
  }

  const stride = nProf + 1;
  for (let i = 0; i < segments; i++) {
    for (let p = 0; p < nProf; p++) {
      const a = i * stride + p;
      const b = a + 1;
      const c = (i + 1) * stride + p;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Loft an open ribbon along track frames (used for deck bed, rails, glass walls, uplights).
function buildTrackRibbonGeometry(track, s0, s1, segments, pts2D, vScale = 0.06, bothSides = false, normalizeV = false) {
  const m = pts2D.length;
  const positions = new Float32Array((segments + 1) * m * 3);
  const uvs = new Float32Array((segments + 1) * m * 2);
  const indices = [];

  const arc = [0];
  let total = 0;
  for (let p = 1; p < m; p++) {
    total += Math.hypot(pts2D[p][0] - pts2D[p - 1][0], pts2D[p][1] - pts2D[p - 1][1]);
    arc.push(total);
  }

  let accLen = 0;
  let prev = null;
  let vi = 0;
  let ui = 0;
  for (let i = 0; i <= segments; i++) {
    const s = s0 + (s1 - s0) * (i / segments);
    const f = track.getFrame(s);
    if (prev) accLen += f.pos.distanceTo(prev);
    prev = f.pos.clone();
    for (let p = 0; p < m; p++) {
      const [rx, uy] = pts2D[p];
      positions[vi++] = f.pos.x + f.right.x * rx + f.up.x * uy;
      positions[vi++] = f.pos.y + f.right.y * rx + f.up.y * uy;
      positions[vi++] = f.pos.z + f.right.z * rx + f.up.z * uy;
      uvs[ui++] = total > 1e-4 ? arc[p] / total : 0;
      uvs[ui++] = normalizeV ? (i / segments) : (accLen * vScale);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let p = 0; p < m - 1; p++) {
      const a = i * m + p;
      const b = a + 1;
      const c = (i + 1) * m + p;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
      if (bothSides) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Cap a track-aligned 2D closed profile at parameter s.
function buildTrackCapGeometry(track, s, profilePts, flip = false) {
  const f = track.getFrame(s);
  const shape = new THREE.Shape();
  profilePts.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const rx = pos.getX(i);
    const uy = pos.getY(i);
    pos.setXYZ(
      i,
      f.pos.x + f.right.x * rx + f.up.x * uy,
      f.pos.y + f.right.y * rx + f.up.y * uy,
      f.pos.z + f.right.z * rx + f.up.z * uy
    );
  }
  if (flip) {
    const idx = geo.index;
    for (let i = 0; i < idx.count; i += 3) {
      const tmp = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, tmp);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted vertical harp-pylon leg lofted along world Y from yMin to yMax.
// Cross-section is a sleek chamfered hexagonal airfoil with recessed side flutes.
function buildPylonLegGeometry(frame, sideSign, yMin, yMax, trackY, vRepeats = 4.0) {
  const rows = 44;
  // Base octagonal-airfoil profile normalized (x = across right, z = along fwd)
  const baseProfile = [
    [ 0.00,  0.56],
    [ 0.34,  0.42],
    [ 0.50,  0.16],
    [ 0.38,  0.00], // subtle recessed shadow waist
    [ 0.50, -0.16],
    [ 0.34, -0.42],
    [ 0.00, -0.56],
    [-0.34, -0.42],
    [-0.50, -0.16],
    [-0.38,  0.00],
    [-0.50,  0.16],
    [-0.34,  0.42]
  ];
  const nP = baseProfile.length;
  const positions = new Float32Array((rows + 1) * (nP + 1) * 3);
  const uvs = new Float32Array((rows + 1) * (nP + 1) * 2);
  const indices = [];

  function legCenterAndSize(y) {
    const t = (y - yMin) / (yMax - yMin);
    const tDeck = Math.max(0, Math.min(1, (y - trackY) / (yMax - trackY)));
    // Wishbone sweep: wide anchored at ocean, graceful inward curve rising to twin harp pinnacle
    let lateral;
    if (y < trackY) {
      const b = Math.max(0, Math.min(1, (trackY - y) / (trackY - yMin)));
      lateral = 12.6 + b * 3.4 + Math.pow(b, 1.8) * 1.4; // 12.6m at deck -> 17.4m at sea floor
    } else {
      // Smooth inward arch above deck while keeping wide clear corridor past deck wings
      lateral = 12.6 - Math.pow(tDeck, 1.25) * 5.6 + Math.sin(tDeck * Math.PI) * 1.15;
    }
    // Iconic forward bow lean (calatrava dynamic tension)
    const fwdShift = -1.6 + Math.pow(t, 1.55) * 9.8;
    // Graceful airfoil taper from heavy sea-caisson base to razor pinnacle
    const widthX = THREE.MathUtils.lerp(5.1, 2.05, Math.pow(t, 0.85));
    const depthZ = THREE.MathUtils.lerp(11.4, 4.15, Math.pow(t, 0.78));
    // Subtle waist flare around deck portal collar
    const collarBoost = Math.exp(-Math.pow((y - (trackY - 7.5)) / 10.0, 2)) * 0.9;
    return {
      cx: lateral * sideSign,
      cz: fwdShift,
      wx: widthX + collarBoost * 0.7,
      dz: depthZ + collarBoost * 1.3
    };
  }

  let vi = 0;
  let ui = 0;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    const { cx, cz, wx, dz } = legCenterAndSize(y);
    for (let p = 0; p <= nP; p++) {
      const [px, pz] = baseProfile[p % nP];
      const lx = cx + px * wx;
      const lz = cz + pz * dz;
      const wp = frame.pos.clone()
        .addScaledVector(frame.right, lx)
        .addScaledVector(frame.fwd, lz);
      positions[vi++] = wp.x;
      positions[vi++] = y;
      positions[vi++] = wp.z;
      uvs[ui++] = p / nP;
      uvs[ui++] = v * vRepeats;
    }
  }

  const stride = nP + 1;
  for (let r = 0; r < rows; r++) {
    for (let p = 0; p < nP; p++) {
      const a = r * stride + p;
      const b = a + 1;
      const c = (r + 1) * stride + p;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap top pinnacle cleanly
  const topCenter = legCenterAndSize(yMax);
  const topWp = frame.pos.clone()
    .addScaledVector(frame.right, topCenter.cx)
    .addScaledVector(frame.fwd, topCenter.cz);
  const capVertIdx = positions.length / 3;
  const posExt = new Float32Array(positions.length + 3);
  posExt.set(positions);
  posExt[positions.length] = topWp.x;
  posExt[positions.length + 1] = yMax + 1.4;
  posExt[positions.length + 2] = topWp.z;
  const uvExt = new Float32Array(uvs.length + 2);
  uvExt.set(uvs);
  uvExt[uvs.length] = 0.5;
  uvExt[uvs.length + 1] = 1.0;

  const topRow = rows * stride;
  for (let p = 0; p < nP; p++) {
    indices.push(topRow + p, topRow + p + 1, capVertIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posExt, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvExt, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, legCenterAndSize };
}

// Sculpted concrete ship-prow wave-breaker caisson sitting around Y = -22 .. +topY.
function buildWaveBreakerCaisson(lengthZ, widthX, yMin, yMax) {
  const shape = new THREE.Shape();
  const hw = widthX * 0.5;
  const hl = lengthZ * 0.5;
  const prow = hl * 1.28;
  // Pointed hydro-prow facing +Z and -Z to cleave ocean swells
  shape.moveTo(0, prow);
  shape.bezierCurveTo(hw * 0.72, hl * 0.95, hw, hl * 0.55, hw, hl * 0.25);
  shape.lineTo(hw, -hl * 0.25);
  shape.bezierCurveTo(hw, -hl * 0.55, hw * 0.72, -hl * 0.95, 0, -prow);
  shape.bezierCurveTo(-hw * 0.72, -hl * 0.95, -hw, -hl * 0.55, -hw, -hl * 0.25);
  shape.lineTo(-hw, hl * 0.25);
  shape.bezierCurveTo(-hw, hl * 0.55, -hw * 0.72, hl * 0.95, 0, prow);

  const height = yMax - yMin;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.9,
    bevelSize: 0.75,
    bevelSegments: 3,
    curveSegments: 16
  });
  // Rotate so extrusion axis runs vertically along +Y (shape X -> X, shape Y -> Z)
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yMin, 0);

  // Remap UVs so v=0 at yMin and v=1 at yMax for wet tidal line texture alignment!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const u = (Math.atan2(pz, px) / (Math.PI * 2) + 0.5) * 3.0;
    const v = Math.max(0, Math.min(1, (py - yMin) / Math.max(1e-3, height)));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted 4-legged concrete coastal tetrapod armor block.
function buildTetrapodGeometry(armLen = 2.6, rBase = 0.78, rTip = 0.42) {
  // Regular tetrahedron arm directions
  const dirs = [
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(Math.sqrt(8 / 9), -1 / 3, 0),
    new THREE.Vector3(-Math.sqrt(2 / 9), -1 / 3, Math.sqrt(2 / 3)),
    new THREE.Vector3(-Math.sqrt(2 / 9), -1 / 3, -Math.sqrt(2 / 3))
  ];
  const baseArm = new THREE.CylinderGeometry(rTip, rBase, armLen, 7, 1);
  baseArm.translate(0, armLen * 0.42, 0);
  const posArr = [];
  const normArr = [];
  const idxArr = [];
  let offset = 0;
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();

  for (const dir of dirs) {
    q.setFromUnitVectors(up, dir.clone().normalize());
    m.makeRotationFromQuaternion(q);
    const g = baseArm.clone();
    g.applyMatrix4(m);
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const idx = g.index.array;
    for (let i = 0; i < p.length; i++) posArr.push(p[i]);
    for (let i = 0; i < n.length; i++) normArr.push(n[i]);
    for (let i = 0; i < idx.length; i++) idxArr.push(idx[i] + offset);
    offset += g.attributes.position.count;
    g.dispose();
  }
  baseArm.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  merged.setIndex(idxArr);
  return merged;
}

// Helper to orient a unit-Y cylinder strictly between world points A and B.
function orientSegmentMatrix(a, b, radius, outMat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(1e-4, dir.length());
  dir.multiplyScalar(1 / len);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  outMat.compose(mid, q, new THREE.Vector3(radius, len, radius));
}

export function createViaduct({ renderer, seed, track }) {
  const rng = makeRng(seed + 4099);
  const maxAniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);

  const root = new THREE.Group();
  root.name = 'sky_viaduct';

  const sStart = track.BREACH_S + 0.004;
  const sEnd = 0.9999;

  // --- Shared procedural PBR textures ---
  const whiteTex = createWhiteCladdingTextures(seed, maxAniso);
  const gunTex = createGunmetalTextures(seed, maxAniso);
  const concTex = createMarineConcreteTextures(seed, maxAniso);
  const cableBump = createCableBumpTexture(maxAniso);
  const deckTex = createDeckSurfaceTexture(seed, maxAniso);
  const glowTex = createGlowSpriteTexture();

  // --- Materials ---
  const matWhite = new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    map: whiteTex.map,
    roughnessMap: whiteTex.roughnessMap,
    bumpMap: whiteTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.42,
    metalness: 0.16
  });

  const matDeckWhite = new THREE.MeshStandardMaterial({
    color: 0xf0f3f7,
    map: whiteTex.map,
    roughnessMap: whiteTex.roughnessMap,
    bumpMap: whiteTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.36,
    metalness: 0.22
  });

  const matGunmetal = new THREE.MeshStandardMaterial({
    color: 0x364150,
    map: gunTex.map,
    roughnessMap: gunTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.86
  });

  const matDeckBed = new THREE.MeshStandardMaterial({
    color: 0x262e39,
    map: deckTex,
    roughness: 0.62,
    metalness: 0.32
  });

  const matCable = new THREE.MeshStandardMaterial({
    color: 0xd9dee6,
    bumpMap: cableBump,
    bumpScale: 0.06,
    roughness: 0.24,
    metalness: 0.92,
    emissive: 0x3b2618,
    emissiveIntensity: 0.18
  });

  const matConcrete = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    map: concTex.map,
    roughnessMap: concTex.roughnessMap,
    bumpMap: concTex.bumpMap,
    bumpScale: 0.18,
    roughness: 0.88,
    metalness: 0.04
  });

  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffe4c4,
    roughness: 0.08,
    metalness: 0.10,
    transmission: 0.0,
    transparent: true,
    opacity: 0.34,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const matGoldGlow = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffcb76').multiplyScalar(1.08),
    toneMapped: false
  });

  const matPylonWash = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffbe66').multiplyScalar(0.86),
    toneMapped: false
  });

  const matDamper = new THREE.MeshStandardMaterial({
    color: 0x566478,
    map: gunTex.map,
    roughnessMap: gunTex.roughnessMap,
    roughness: 0.26,
    metalness: 0.90,
    emissive: 0x261a10,
    emissiveIntensity: 0.12
  });

  const matBeacon = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff4936').multiplyScalar(2.0),
    toneMapped: false
  });

  // Dynamic maglev induction strip shader (gold/cyan traveling wave ahead of trainS(t))
  const guidewayUniforms = {
    uTime: { value: 0 },
    uTrainS: { value: track.BREACH_S },
    uS0: { value: sStart },
    uS1: { value: sEnd }
  };
  const matMaglevStrip = new THREE.ShaderMaterial({
    uniforms: guidewayUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTrainS;
      uniform float uS0;
      uniform float uS1;
      varying vec2 vUv;
      void main() {
        float s = mix(uS0, uS1, vUv.y);
        float distAhead = s - uTrainS;
        float _lp = (distAhead - 0.009) / 0.014;
        float leadPulse = exp(-_lp * _lp);
        float _tt = (distAhead + 0.018) / 0.032;
        float tailTrail = exp(-_tt * _tt) * 0.55;
        float chevron = 0.72 + 0.28 * sin(vUv.y * 880.0 - uTime * 18.0);
        vec3 baseGold = vec3(1.0, 0.74, 0.36) * 0.72;
        vec3 surgeCyan = vec3(0.45, 0.94, 1.0) * 1.55;
        vec3 col = baseGold * chevron + surgeCyan * (leadPulse + tailTrail * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    toneMapped: false
  });

  // =========================================================================
  // 1. CURVED AERODYNAMIC BRIDGE DECK (up strictly in [-8.3, -4.40] m!)
  // =========================================================================
  const deckGroup = new THREE.Group();
  deckGroup.name = 'curved_aero_deck';

  // Sleek Calatrava airfoil-box cross-section (CCW looking forward along +Z).
  // CRITICAL: Every point within |x| <= 3.8 has y <= -4.40 m so up > -4.2 is 100% open!
  const deckProfile = [
    [-7.95, -4.74], // Left knife-edge aero wingtip
    [-7.35, -4.60], // Left stay-cable anchor shoulder
    [-5.10, -4.48], // Left parapet deck shoulder
    [-4.30, -4.46],
    [-2.26, -4.44],
    [-2.14, -4.40], // Left maglev rail crest (strictly -4.40 <= -4.20!)
    [-1.66, -4.40],
    [-1.56, -4.51], // Central stator trough drop
    [ 1.56, -4.51],
    [ 1.66, -4.40], // Right maglev rail crest
    [ 2.14, -4.40],
    [ 2.26, -4.44],
    [ 4.30, -4.46],
    [ 5.10, -4.48], // Right parapet deck shoulder
    [ 7.35, -4.60], // Right stay-cable anchor shoulder
    [ 7.95, -4.74], // Right knife-edge aero wingtip
    [ 7.30, -5.06], // Under-wing cove lip
    [ 5.75, -5.58], // Under-wing concave fairing
    [ 4.35, -6.58], // Box girder chine
    [ 2.55, -8.12], // Deep tapered box-girder keel
    [-2.55, -8.12],
    [-4.35, -6.58],
    [-5.75, -5.58],
    [-7.30, -5.06]
  ];

  const deckSegs = 180;
  const deckGeo = buildLoftedTrackGeometry(track, sStart, sEnd, deckSegs, deckProfile, 0.032);
  const deckMesh = new THREE.Mesh(deckGeo, matDeckWhite);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  deckGroup.add(deckMesh);

  // Clean start & end endcaps
  deckGroup.add(new THREE.Mesh(buildTrackCapGeometry(track, sStart, deckProfile, true), matGunmetal));
  deckGroup.add(new THREE.Mesh(buildTrackCapGeometry(track, sEnd, deckProfile, false), matGunmetal));

  // Dark slate maglev central guideway bed ribbon
  const bedRibbonGeo = buildTrackRibbonGeometry(
    track, sStart, sEnd, deckSegs,
    [[-1.55, -4.49], [1.55, -4.49]],
    0.05, true
  );
  const bedMesh = new THREE.Mesh(bedRibbonGeo, matDeckBed);
  bedMesh.receiveShadow = true;
  deckGroup.add(bedMesh);

  // Twin brushed gunmetal induction rails + outer edge curb trim
  for (const side of [-1, 1]) {
    const railPts = [
      [side * 1.66, -4.39],
      [side * 2.14, -4.39]
    ];
    if (side < 0) railPts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, railPts, 0.05, true),
      matGunmetal
    ));

    // Dynamic glowing maglev guide strip inlaid along each rail
    const stripPts = [
      [side * 1.84, -4.382],
      [side * 1.96, -4.382]
    ];
    if (side < 0) stripPts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, stripPts, 1.0, true, true),
      matMaglevStrip
    ));

    // Sleek wingtip gunmetal nose bullnose strip
    const tipPts = [
      [side * 7.82, -4.69],
      [side * 8.02, -4.74],
      [side * 7.82, -4.88]
    ];
    if (side < 0) tipPts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, tipPts, 0.05, true),
      matGunmetal
    ));

    // Continuous recessed warm-gold under-wing architectural uplight cove (just below shell!)
    const covePts = [
      [side * 5.95, -5.55],
      [side * 6.55, -5.35]
    ];
    if (side < 0) covePts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, covePts, 0.04, true),
      matGoldGlow
    ));

    // Sleek gunmetal longitudinal torque-keel fin beneath the box girder
    const keelPts = [
      [side * 1.85, -8.10],
      [side * 1.95, -8.42],
      [side * 2.15, -8.42],
      [side * 2.25, -8.10]
    ];
    if (side < 0) keelPts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, keelPts, 0.05, true),
      matGunmetal
    ));

    // Outer canted glass acoustic wind-screens (|right| = 4.45..4.95, strictly outside ±2.3 train!)
    const glassPts = [
      [side * 4.42, -4.46],
      [side * 4.92, -3.26]
    ];
    if (side < 0) glassPts.reverse();
    const glassRibbon = new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, glassPts, 0.04, true),
      matGlass
    );
    glassRibbon.renderOrder = 2;
    deckGroup.add(glassRibbon);

    // Sleek top handrail cap along glass windscreen
    const capPts = [
      [side * 4.86, -3.24],
      [side * 4.98, -3.24]
    ];
    if (side < 0) capPts.reverse();
    deckGroup.add(new THREE.Mesh(
      buildTrackRibbonGeometry(track, sStart, sEnd, deckSegs, capPts, 0.05, true),
      matGunmetal
    ));
  }

  // Instanced under-deck cantilevered diaphragm ribs + parapet mullions + parapet golden uplights
  const ribSpacing = 0.0022; // ~13.5 m apart
  const ribSamples = [];
  for (let s = sStart + 0.001; s <= sEnd - 0.001; s += ribSpacing) ribSamples.push(s);

  const ribShape = new THREE.Shape();
  ribShape.moveTo(-7.15, -5.08);
  ribShape.lineTo(7.15, -5.08);
  ribShape.lineTo(4.65, -6.70);
  ribShape.lineTo(2.70, -8.52);
  ribShape.lineTo(-2.70, -8.52);
  ribShape.lineTo(-4.65, -6.70);
  ribShape.closePath();
  const ribGeo = new THREE.ExtrudeGeometry(ribShape, { depth: 0.42, bevelEnabled: false });
  ribGeo.translate(0, 0, -0.21);
  const ribInst = new THREE.InstancedMesh(ribGeo, matGunmetal, ribSamples.length);
  ribInst.receiveShadow = true;

  const mullionGeo = new THREE.BoxGeometry(0.14, 1.38, 0.18);
  const mullionInst = new THREE.InstancedMesh(mullionGeo, matGunmetal, ribSamples.length * 2);

  const lampPostGeo = new THREE.BoxGeometry(0.16, 0.56, 0.22);
  const lampBulbGeo = new THREE.BoxGeometry(0.24, 0.18, 0.52);
  const lampPostInst = new THREE.InstancedMesh(lampPostGeo, matGunmetal, ribSamples.length * 2);
  const lampBulbInst = new THREE.InstancedMesh(lampBulbGeo, matGoldGlow, ribSamples.length * 2);

  // Soft warm-gold glow halo planes (billboard sprites via InstancedMesh -> no heavy 160 Sprite nodes!)
  const haloPositions = [];
  const matHalo = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#ffca74'),
    transparent: true,
    opacity: 0.40,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const dummy = new THREE.Object3D();
  let mi = 0;
  for (let i = 0; i < ribSamples.length; i++) {
    const f = track.getFrame(ribSamples[i]);
    dummy.position.copy(f.pos);
    dummy.quaternion.copy(f.quaternion);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(i, dummy.matrix);

    for (const side of [-1, 1]) {
      // Canted mullion matching glass wind-fin angle
      const mPos = f.pos.clone()
        .addScaledVector(f.right, side * 4.68)
        .addScaledVector(f.up, -3.86);
      dummy.position.copy(mPos);
      dummy.quaternion.copy(f.quaternion);
      dummy.rotateZ(side * -0.40);
      dummy.updateMatrix();
      mullionInst.setMatrixAt(mi, dummy.matrix);

      // Architectural parapet warm-gold uplight bollard
      const pPos = f.pos.clone()
        .addScaledVector(f.right, side * 4.60)
        .addScaledVector(f.up, -4.18);
      dummy.position.copy(pPos);
      dummy.quaternion.copy(f.quaternion);
      dummy.updateMatrix();
      lampPostInst.setMatrixAt(mi, dummy.matrix);

      const bPos = f.pos.clone()
        .addScaledVector(f.right, side * 4.54)
        .addScaledVector(f.up, -3.90);
      dummy.position.copy(bPos);
      dummy.quaternion.copy(f.quaternion);
      dummy.updateMatrix();
      lampBulbInst.setMatrixAt(mi, dummy.matrix);

      // Place additive halo sprites on every other fixture for clean cinema sparkle without blow-out
      if (i % 2 === 0) {
        haloPositions.push(bPos.clone().addScaledVector(f.up, 0.15));
      }
      mi++;
    }
  }
  ribInst.instanceMatrix.needsUpdate = true;
  mullionInst.instanceMatrix.needsUpdate = true;
  lampPostInst.instanceMatrix.needsUpdate = true;
  lampBulbInst.instanceMatrix.needsUpdate = true;

  deckGroup.add(ribInst, mullionInst, lampPostInst, lampBulbInst);

  for (const hp of haloPositions) {
    const sp = new THREE.Sprite(matHalo);
    sp.position.copy(hp);
    sp.scale.set(3.4, 3.4, 1);
    deckGroup.add(sp);
  }

  root.add(deckGroup);

  // =========================================================================
  // 2. THREE TWIN HARP-PYLON SUSPENSION TOWERS + 216 STAY CABLES
  // =========================================================================
  const towerSpecs = [
    { s: 0.864, apexY: 145.0, name: 'harp_pylon_1' },
    { s: 0.916, apexY: 148.5, name: 'harp_pylon_2' },
    { s: 0.968, apexY: 145.5, name: 'harp_pylon_3' }
  ];

  const beaconSprites = [];
  const matBeaconGlow = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color('#ff4a30'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  // Collect all stay cable transforms for crisp instanced metallic rendering
  const cableMatrices = [];
  const damperMatrices = [];
  const blisterMatrices = [];
  const saddleMatrices = [];
  const tmpMat = new THREE.Matrix4();
  const unitY = new THREE.Vector3(0, 1, 0);

  // Also collect footing centers for animated sea-foam rings & tetrapods
  const footingSites = [];

  for (const spec of towerSpecs) {
    const hFrame = getHorizFrame(track, spec.s);
    const trackY = hFrame.pos.y;
    const towerGroup = new THREE.Group();
    towerGroup.name = spec.name;

    const legFns = {};

    for (const side of [-1, 1]) {
      const { geo, legCenterAndSize } = buildPylonLegGeometry(hFrame, side, -22.0, spec.apexY, trackY, 5.0);
      legFns[side] = legCenterAndSize;
      const legMesh = new THREE.Mesh(geo, matWhite);
      legMesh.castShadow = true;
      legMesh.receiveShadow = true;
      towerGroup.add(legMesh);

      // Sculpted recessed gunmetal architectural spine strip up front & back of leg
      for (const faceSign of [-1, 1]) {
        const spinePts = [];
        for (let r = 0; r <= 24; r++) {
          const y = THREE.MathUtils.lerp(4.0, spec.apexY - 1.2, r / 24);
          const { cx, cz, dz } = legCenterAndSize(y);
          const wp = hFrame.pos.clone()
            .addScaledVector(hFrame.right, cx)
            .addScaledVector(hFrame.fwd, cz + faceSign * (dz * 0.565));
          spinePts.push(new THREE.Vector3(wp.x, y, wp.z));
        }
        const spineCurve = new THREE.CatmullRomCurve3(spinePts);
        const spineGeo = new THREE.TubeGeometry(spineCurve, 28, 0.24, 6, false);
        towerGroup.add(new THREE.Mesh(spineGeo, matGunmetal));
      }

      // Warm-gold vertical wash uplight strips inlaid along inner harp leg face (Y = trackY+2 .. trackY+64)
      const stripPts = [];
      for (let r = 0; r <= 12; r++) {
        const y = THREE.MathUtils.lerp(Math.max(8, trackY - 3), Math.min(spec.apexY - 22, trackY + 62), r / 12);
        const { cx, cz, wx } = legCenterAndSize(y);
        const wp = hFrame.pos.clone()
          .addScaledVector(hFrame.right, cx - side * (wx * 0.395))
          .addScaledVector(hFrame.fwd, cz);
        stripPts.push(new THREE.Vector3(wp.x, y, wp.z));
      }
      const stripGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripPts), 14, 0.17, 6, false);
      towerGroup.add(new THREE.Mesh(stripGeo, matPylonWash));

      // Sleek tapered airfoil collar pinstripes wrapping leg seamlessly (no boxy protrusion!)
      for (const bandY of [trackY + 18, trackY + 42, 92, 110, 126, 139]) {
        if (bandY > spec.apexY - 3) continue;
        const { cx, cz, wx, dz } = legCenterAndSize(bandY);
        const collarShape = new THREE.Shape();
        const cw = wx * 0.52;
        const cd = dz * 0.57;
        collarShape.moveTo(0, cd);
        collarShape.lineTo(cw * 0.72, cd * 0.74);
        collarShape.lineTo(cw * 1.03, cd * 0.28);
        collarShape.lineTo(cw * 1.03, -cd * 0.28);
        collarShape.lineTo(cw * 0.72, -cd * 0.74);
        collarShape.lineTo(0, -cd);
        collarShape.lineTo(-cw * 0.72, -cd * 0.74);
        collarShape.lineTo(-cw * 1.03, -cd * 0.28);
        collarShape.lineTo(-cw * 1.03, cd * 0.28);
        collarShape.lineTo(-cw * 0.72, cd * 0.74);
        collarShape.closePath();
        const collarGeo = new THREE.ExtrudeGeometry(collarShape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.10, bevelSize: 0.08, bevelSegments: 1 });
        collarGeo.rotateX(-Math.PI / 2);
        collarGeo.translate(0, -0.31, 0);
        const band = new THREE.Mesh(collarGeo, matDamper);
        const wp = hFrame.pos.clone()
          .addScaledVector(hFrame.right, cx)
          .addScaledVector(hFrame.fwd, cz);
        band.position.set(wp.x, bandY, wp.z);
        band.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hFrame.right, hFrame.up, hFrame.fwd));
        towerGroup.add(band);
      }

      // Sleek aviation pinnacle mast & glowing red/amber warning beacon
      const top = legCenterAndSize(spec.apexY);
      const topWp = hFrame.pos.clone()
        .addScaledVector(hFrame.right, top.cx)
        .addScaledVector(hFrame.fwd, top.cz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 6.2, 8), matGunmetal);
      mast.position.set(topWp.x, spec.apexY + 3.8, topWp.z);
      towerGroup.add(mast);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), matBeacon);
      beacon.position.set(topWp.x, spec.apexY + 7.1, topWp.z);
      towerGroup.add(beacon);

      const bSprite = new THREE.Sprite(matBeaconGlow.clone());
      bSprite.position.set(topWp.x, spec.apexY + 7.1, topWp.z);
      bSprite.scale.set(11, 11, 1);
      bSprite.userData.phase = rng() * Math.PI * 2;
      beaconSprites.push(bSprite);
      towerGroup.add(bSprite);

      // Wave-breaker ship-prow concrete footing at Y = -22 .. +6.4 m around each pylon leg
      const base = legCenterAndSize(0.0);
      const baseWp = hFrame.pos.clone()
        .addScaledVector(hFrame.right, base.cx)
        .addScaledVector(hFrame.fwd, base.cz);
      const caissonGeo = buildWaveBreakerCaisson(24.0, 12.6, -22.0, 6.2);
      const caisson = new THREE.Mesh(caissonGeo, matConcrete);
      caisson.position.set(baseWp.x, 0, baseWp.z);
      caisson.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hFrame.right, hFrame.up, hFrame.fwd));
      caisson.castShadow = true;
      caisson.receiveShadow = true;
      towerGroup.add(caisson);

      // Stepped architectural plinth cap collar crowning the caisson at Y = +6.2 .. +8.4 m
      const plinth = new THREE.Mesh(buildWaveBreakerCaisson(17.5, 9.2, 6.0, 8.6), matWhite);
      plinth.position.set(baseWp.x, 0, baseWp.z);
      plinth.quaternion.copy(caisson.quaternion);
      towerGroup.add(plinth);

      footingSites.push({
        pos: new THREE.Vector3(baseWp.x, 0, baseWp.z),
        right: hFrame.right.clone(),
        fwd: hFrame.fwd.clone(),
        radiusX: 9.8,
        radiusZ: 17.5,
        tetrapodCount: 18
      });

      // Stay cables: 9 back-span + 9 forward-span = 18 gleaming radial harp cables per leg (72 per tower!)
      const cablesPerDir = 9;
      for (const dirSign of [-1, 1]) {
        for (let ci = 0; ci < cablesPerDir; ci++) {
          const frac = ci / (cablesPerDir - 1);
          const ds = (0.0042 + ci * 0.00232) * dirSign;
          const sAnchor = THREE.MathUtils.clamp(spec.s + ds, sStart + 0.001, sEnd - 0.001);
          const af = track.getFrame(sAnchor);
          const deckAnchor = af.pos.clone()
            .addScaledVector(af.right, side * 7.45)
            .addScaledVector(af.up, -4.62);

          // Upper pylon anchor rises smoothly along the bow-curved leg (semi-fan harp!)
          const anchorY = THREE.MathUtils.lerp(Math.max(trackY + 26, 75), spec.apexY - 4.2, frac);
          const lc = legFns[side](anchorY);
          const towerAnchor = hFrame.pos.clone()
            .addScaledVector(hFrame.right, lc.cx)
            .addScaledVector(hFrame.fwd, lc.cz + dirSign * (lc.dz * 0.36));
          towerAnchor.y = anchorY;

          // Slightly thicker cables on outer long stays so they glint cleanly against the sunset sky
          const cRad = THREE.MathUtils.lerp(0.145, 0.205, frac);
          orientSegmentMatrix(deckAnchor, towerAnchor, cRad, tmpMat);
          cableMatrices.push(tmpMat.clone());

          // Sleek hydraulic damper sleeve rising 3.8 m from deck anchor
          const cableDir = new THREE.Vector3().subVectors(towerAnchor, deckAnchor).normalize();
          const damperEnd = deckAnchor.clone().addScaledVector(cableDir, 3.8);
          orientSegmentMatrix(deckAnchor, damperEnd, cRad * 1.48, tmpMat);
          damperMatrices.push(tmpMat.clone());

          // Cast gunmetal deck blister housing bolted into wingtip
          const qBlister = new THREE.Quaternion().setFromUnitVectors(unitY, cableDir);
          tmpMat.compose(deckAnchor, qBlister, new THREE.Vector3(1, 1, 1));
          blisterMatrices.push(tmpMat.clone());

          // Machined upper saddle collar on pylon face
          tmpMat.compose(towerAnchor, qBlister, new THREE.Vector3(1, 1, 1));
          saddleMatrices.push(tmpMat.clone());
        }
      }
    }

    // Massive under-deck portal cross-head beam supporting the curved box girder cleanly
    const portalY = trackY - 10.6;
    const portalLeft = legFns[-1](portalY);
    const portalRight = legFns[1](portalY);
    const spanW = Math.abs(portalRight.cx - portalLeft.cx) + 2.0;
    const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 3.8, 7.6), matWhite);
    const portalMid = hFrame.pos.clone().addScaledVector(hFrame.fwd, (portalLeft.cz + portalRight.cz) * 0.5);
    portalBeam.position.set(portalMid.x, portalY + 0.6, portalMid.z);
    portalBeam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hFrame.right, hFrame.up, hFrame.fwd));
    portalBeam.castShadow = true;
    portalBeam.receiveShadow = true;
    towerGroup.add(portalBeam);

    // Elastomeric gunmetal bearing pedestals between portal beam and deck keel (-8.12 m)
    for (const bx of [-2.4, 2.4]) {
      const brg = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 5.2), matGunmetal);
      const bp = hFrame.pos.clone()
        .addScaledVector(hFrame.right, bx)
        .addScaledVector(hFrame.up, -8.8);
      brg.position.copy(bp);
      brg.quaternion.copy(portalBeam.quaternion);
      towerGroup.add(brg);
    }

    // Sculpted arch-haunched cross-bracing tie beams high above train (Y = 92, 110, 126, 139 m)
    for (const tieY of [92, 110, 126, 139]) {
      if (tieY > spec.apexY - 3) continue;
      const l = legFns[-1](tieY);
      const r = legFns[1](tieY);
      const pL = hFrame.pos.clone().addScaledVector(hFrame.right, l.cx).addScaledVector(hFrame.fwd, l.cz);
      const pR = hFrame.pos.clone().addScaledVector(hFrame.right, r.cx).addScaledVector(hFrame.fwd, r.cz);
      pL.y = tieY;
      pR.y = tieY;
      const beamLen = pL.distanceTo(pR);
      const hb = beamLen * 0.5;
      const mid = new THREE.Vector3().addVectors(pL, pR).multiplyScalar(0.5);

      // Haunched seagull-arch cross beam (taller sculptural flare at legs, razor-thin waist mid-span!)
      const archShape = new THREE.Shape();
      archShape.moveTo(-hb, 1.35);
      archShape.quadraticCurveTo(0, 0.55, hb, 1.35);
      archShape.lineTo(hb, -1.65);
      archShape.quadraticCurveTo(0, -0.35, -hb, -1.65);
      archShape.closePath();
      const tieGeo = new THREE.ExtrudeGeometry(archShape, {
        depth: 1.9,
        bevelEnabled: true,
        bevelThickness: 0.22,
        bevelSize: 0.14,
        bevelSegments: 2,
        curveSegments: 18
      });
      tieGeo.translate(0, 0, -0.95);
      const tie = new THREE.Mesh(tieGeo, matWhite);
      tie.position.copy(mid);
      tie.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hFrame.right, hFrame.up, hFrame.fwd));
      towerGroup.add(tie);

      // Subtle satin-gunmetal edge spine + warm-gold soffit strip hugging underside arch
      const soffitPts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        const x = THREE.MathUtils.lerp(-hb * 0.84, hb * 0.84, u);
        const yOff = -1.65 + Math.sin(u * Math.PI) * 1.15;
        soffitPts.push(new THREE.Vector3(x, yOff - 0.14, 0));
      }
      const soffitCurve = new THREE.CatmullRomCurve3(soffitPts);
      const soffit = new THREE.Mesh(new THREE.TubeGeometry(soffitCurve, 14, 0.16, 6, false), matPylonWash);
      soffit.position.copy(mid);
      soffit.quaternion.copy(tie.quaternion);
      towerGroup.add(soffit);
    }

    root.add(towerGroup);
  }

  // Instantiate all 216 stay cables, dampers, blisters & saddles in 4 ultra-fast draw calls!
  const cableGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  const cableInst = new THREE.InstancedMesh(cableGeo, matCable, cableMatrices.length);
  cableMatrices.forEach((m, i) => cableInst.setMatrixAt(i, m));
  cableInst.instanceMatrix.needsUpdate = true;

  const damperGeo = new THREE.CylinderGeometry(1, 1.06, 1, 8, 1);
  const damperInst = new THREE.InstancedMesh(damperGeo, matDamper, damperMatrices.length);
  damperMatrices.forEach((m, i) => damperInst.setMatrixAt(i, m));
  damperInst.instanceMatrix.needsUpdate = true;

  const blisterGeo = new THREE.ConeGeometry(0.68, 1.9, 8);
  const blisterInst = new THREE.InstancedMesh(blisterGeo, matGunmetal, blisterMatrices.length);
  blisterMatrices.forEach((m, i) => blisterInst.setMatrixAt(i, m));
  blisterInst.instanceMatrix.needsUpdate = true;

  const saddleGeo = new THREE.BoxGeometry(1.1, 1.4, 1.25);
  const saddleInst = new THREE.InstancedMesh(saddleGeo, matGunmetal, saddleMatrices.length);
  saddleMatrices.forEach((m, i) => saddleInst.setMatrixAt(i, m));
  saddleInst.instanceMatrix.needsUpdate = true;

  root.add(cableInst, damperInst, blisterInst, saddleInst);

  // =========================================================================
  // 3. BREACH LAUNCH ABUTMENT, APPROACH V-PIER & TERMINAL ANCHOR PIER
  // =========================================================================
  const piersGroup = new THREE.Group();
  piersGroup.name = 'approach_and_terminal_piers';

  // (a) Breach Launch Apron flanking raker struts (s = sStart, clear of train breach!)
  {
    const hf = getHorizFrame(track, sStart);
    const trackPtDeck = hf.trackFrame.pos.clone().addScaledVector(hf.trackFrame.up, -7.8);
    for (const side of [-1, 1]) {
      const caissonPos = hf.pos.clone()
        .addScaledVector(hf.right, side * 12.2)
        .addScaledVector(hf.fwd, 4.5);
      const strutTop = trackPtDeck.clone().addScaledVector(hf.right, side * 3.8);
      const strutBot = new THREE.Vector3(caissonPos.x, 1.8, caissonPos.z);
      const strutGeo = new THREE.CylinderGeometry(1.05, 1.55, 1, 10);
      const strut = new THREE.Mesh(strutGeo, matWhite);
      orientSegmentMatrix(strutBot, strutTop, 1.0, tmpMat);
      strut.matrixAutoUpdate = false;
      strut.matrix.copy(tmpMat);
      piersGroup.add(strut);

      const cGeo = buildWaveBreakerCaisson(11.5, 6.8, -22.0, 3.6);
      const cMesh = new THREE.Mesh(cGeo, matConcrete);
      cMesh.position.set(caissonPos.x, 0, caissonPos.z);
      cMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hf.right, hf.up, hf.fwd));
      piersGroup.add(cMesh);

      footingSites.push({
        pos: new THREE.Vector3(caissonPos.x, 0, caissonPos.z),
        right: hf.right.clone(),
        fwd: hf.fwd.clone(),
        radiusX: 5.5,
        radiusZ: 8.6,
        tetrapodCount: 8
      });
    }
  }

  // (b) Sculpted flared V-pier supporting the rising approach ramp (s = 0.840, Y ≈ 24.8 m)
  {
    const hf = getHorizFrame(track, 0.840);
    const capY = hf.pos.y - 8.6;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.4, 5.2), matWhite);
    cap.position.set(hf.pos.x, capY, hf.pos.z);
    cap.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hf.right, hf.up, hf.fwd));
    piersGroup.add(cap);

    for (const side of [-1, 1]) {
      const top = hf.pos.clone().addScaledVector(hf.right, side * 3.8);
      top.y = capY - 0.5;
      const bot = hf.pos.clone().addScaledVector(hf.right, side * 1.8);
      bot.y = 4.0;
      const legGeo = new THREE.CylinderGeometry(1.15, 1.65, 1, 10);
      const leg = new THREE.Mesh(legGeo, matWhite);
      orientSegmentMatrix(bot, top, 1.0, tmpMat);
      leg.matrixAutoUpdate = false;
      leg.matrix.copy(tmpMat);
      piersGroup.add(leg);
    }

    const cGeo = buildWaveBreakerCaisson(18.0, 10.6, -22.0, 4.8);
    const cMesh = new THREE.Mesh(cGeo, matConcrete);
    cMesh.position.set(hf.pos.x, 0, hf.pos.z);
    cMesh.quaternion.copy(cap.quaternion);
    piersGroup.add(cMesh);

    footingSites.push({
      pos: new THREE.Vector3(hf.pos.x, 0, hf.pos.z),
      right: hf.right.clone(),
      fwd: hf.fwd.clone(),
      radiusX: 8.2,
      radiusZ: 13.0,
      tetrapodCount: 14
    });
  }

  // (c) Grand sculpted coastal terminal anchor abutment pier at s = 0.996 (Y ≈ 54 m)
  {
    const hf = getHorizFrame(track, 0.996);
    const capY = hf.pos.y - 8.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(17.5, 4.2, 12.0), matWhite);
    cap.position.set(hf.pos.x, capY - 1.2, hf.pos.z);
    cap.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hf.right, hf.up, hf.fwd));
    piersGroup.add(cap);

    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(4.2, capY + 20.0, 9.5), matWhite);
      const cp = hf.pos.clone().addScaledVector(hf.right, side * 5.6);
      col.position.set(cp.x, (capY - 22.0) * 0.5, cp.z);
      col.quaternion.copy(cap.quaternion);
      piersGroup.add(col);
    }

    const cGeo = buildWaveBreakerCaisson(24.0, 18.0, -22.0, 6.4);
    const cMesh = new THREE.Mesh(cGeo, matConcrete);
    cMesh.position.set(hf.pos.x, 0, hf.pos.z);
    cMesh.quaternion.copy(cap.quaternion);
    piersGroup.add(cMesh);

    footingSites.push({
      pos: new THREE.Vector3(hf.pos.x, 0, hf.pos.z),
      right: hf.right.clone(),
      fwd: hf.fwd.clone(),
      radiusX: 13.0,
      radiusZ: 18.0,
      tetrapodCount: 18
    });
  }

  root.add(piersGroup);

  // =========================================================================
  // 4. INSTANCED COASTAL TETRAPODS & ANIMATED SEA-FOAM COLLAR RINGS (Y = 0)
  // =========================================================================
  const totalTetrapods = footingSites.reduce((acc, s) => acc + s.tetrapodCount, 0);
  const tetraGeo = buildTetrapodGeometry(2.8, 0.85, 0.44);
  const tetraInst = new THREE.InstancedMesh(tetraGeo, matConcrete, totalTetrapods);
  tetraInst.receiveShadow = true;

  let ti = 0;
  for (const site of footingSites) {
    for (let k = 0; k < site.tetrapodCount; k++) {
      const ang = (k / site.tetrapodCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const distJitter = 0.88 + rng() * 0.30;
      const ox = Math.cos(ang) * site.radiusX * distJitter;
      const oz = Math.sin(ang) * site.radiusZ * distJitter;
      const wp = site.pos.clone()
        .addScaledVector(site.right, ox)
        .addScaledVector(site.fwd, oz);
      dummy.position.set(wp.x, -0.35 + (rng() - 0.5) * 1.1, wp.z);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      const sc = 0.85 + rng() * 0.42;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tetraInst.setMatrixAt(ti++, dummy.matrix);
    }
  }
  tetraInst.instanceMatrix.needsUpdate = true;
  root.add(tetraInst);

  // Animated sea-foam surf ring shader hugging ocean waterline around every footing
  const foamUniforms = {
    uTime: { value: 0 }
  };
  const matFoamRing = new THREE.ShaderMaterial({
    uniforms: foamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ripple1 = sin(r * 28.0 - uTime * 3.1 + sin(ang * 5.0) * 1.2);
        float ripple2 = sin(r * 16.0 - uTime * 2.0 + cos(ang * 7.0 + uTime * 0.4) * 1.4);
        float ringEnv = smoothstep(0.28, 0.46, r) * (1.0 - smoothstep(0.62, 0.99, r));
        float crest = smoothstep(0.15, 0.85, 0.5 + 0.35 * ripple1 + 0.25 * ripple2);
        float alpha = ringEnv * (0.28 + 0.72 * crest) * 0.72;
        if (alpha < 0.02) discard;
        // Sunset-warmed surf foam
        vec3 col = mix(vec3(0.86, 0.78, 0.76), vec3(1.0, 0.91, 0.80), crest);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const foamPlaneGeo = new THREE.PlaneGeometry(1, 1);
  foamPlaneGeo.rotateX(-Math.PI / 2);
  for (const site of footingSites) {
    const fm = new THREE.Mesh(foamPlaneGeo, matFoamRing);
    fm.position.set(site.pos.x, 0.42, site.pos.z);
    fm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(site.right, new THREE.Vector3(0, 1, 0), site.fwd));
    fm.scale.set(site.radiusX * 3.3, 1, site.radiusZ * 3.1);
    fm.renderOrder = 3;
    root.add(fm);
  }

  function update(t) {
    guidewayUniforms.uTime.value = t;
    guidewayUniforms.uTrainS.value = track.trainS(t);
    foamUniforms.uTime.value = t;

    // Gentle aviation beacon pulse (0.72 Hz — completely calm and flash-safe)
    for (const sp of beaconSprites) {
      const pulse = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 4.5 + sp.userData.phase), 2.5);
      sp.material.opacity = 0.25 + pulse * 0.72;
      const sc = 8.0 + pulse * 5.5;
      sp.scale.set(sc, sc, 1);
    }
  }

  const anchors = {
    viaductTower1: getHorizFrame(track, 0.864).pos,
    viaductTower2: getHorizFrame(track, 0.916).pos,
    viaductTower3: getHorizFrame(track, 0.968).pos
  };

  return { root, update, anchors, towerSpecs };
}
