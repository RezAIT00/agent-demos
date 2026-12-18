import * as THREE from 'three';
import { clamp, lerp, mulberry32, smoothstep } from './noise.js';

// Unit-length parametric cetacean geometry (L = 1.0, nose at z = +0.5, tail notch at z = -0.5, +Y dorsal, +X starboard).
// Every mesh carries synchronized kinematic attributes for vertex-shader swimming:
//   aBodyU    (float): 0 (rostrum tip) .. 1 (peduncle base / fluke tip)
//   aPartType (float): 0 = body/flukes/rostral barnacles, 1 = starboard pectoral, -1 = port pectoral
//   aFinSpan  (float): 0 (shoulder) .. 1 (wingtip) on pectorals; 0 otherwise
//   aShoulder (vec3):  shoulder pivot offset for rigid pectoral rowing + body wave anchor

function humpbackProfile(u) {
  // Real Megaptera novaeangliae silhouette: graceful sleek proportions, broad rounded snout,
  // deep pleated throat pouch, hunched dorsal ridge + low hooked fin at u~0.66, muscular peduncle.
  let halfW, dorsalH, ventralH;

  if (u < 0.28) {
    const t = u / 0.28;
    const snout = Math.pow(Math.sin(t * Math.PI * 0.5), 0.60);
    halfW = lerp(0.006, 0.086, snout);
    dorsalH = lerp(0.004, 0.062, Math.pow(t, 0.64));
    ventralH = lerp(0.006, 0.094, Math.pow(t, 0.58));
  } else if (u < 0.58) {
    const t = (u - 0.28) / 0.30;
    const bell = Math.cos(t * Math.PI * 0.5);
    halfW = lerp(0.048, 0.086, Math.pow(bell, 0.85));
    dorsalH = lerp(0.056, 0.064, Math.sin(t * Math.PI * 0.72));
    ventralH = lerp(0.048, 0.094, Math.pow(bell, 0.84));
  } else {
    const t = (u - 0.58) / 0.42;
    halfW = lerp(0.048, 0.017, Math.pow(t, 0.88));
    // Tall muscular laterally-compressed caudal peduncle joining seamlessly into flukes
    dorsalH = lerp(0.056, 0.028, Math.pow(t, 1.05));
    ventralH = lerp(0.048, 0.026, Math.pow(t, 1.02));
  }

  // Subtle dorsal blowhole splashguard mound (u ~ 0.175)
  const blowhole = Math.exp(-Math.pow((u - 0.175) / 0.038, 2)) * 0.012;
  dorsalH += blowhole;

  // Classic humpback "hump" & low hooked falcate dorsal fin (u ~ 0.64..0.72)
  const hump = Math.exp(-Math.pow((u - 0.635) / 0.055, 2)) * 0.014;
  const finPeak = Math.exp(-Math.pow((u - 0.678) / 0.022, 2)) * 0.028;
  dorsalH += hump + finPeak;

  // Slight spine centerline curve (graceful lifted snout, subtly arched lower back)
  const spineY = 0.008 * Math.sin(u * Math.PI * 1.15) - 0.006 * smoothstep(0.55, 1.0, u);

  return { halfW, dorsalH, ventralH, spineY };
}

function blueWhaleProfile(u) {
  // Real Balaenoptera musculus silhouette: ultra-sleek, flat broad U-rostrum, long streamlined body,
  // tiny falcate dorsal fin far aft at u~0.75, long slender peduncle.
  let halfW, dorsalH, ventralH;

  if (u < 0.25) {
    const t = u / 0.25;
    // Wide flat U-shaped rostrum tip
    const snout = Math.pow(Math.sin(t * Math.PI * 0.5), 0.50);
    halfW = lerp(0.008, 0.072, snout);
    dorsalH = lerp(0.004, 0.050, Math.pow(t, 0.66));
    ventralH = lerp(0.005, 0.076, Math.pow(t, 0.62));
  } else if (u < 0.62) {
    const t = (u - 0.25) / 0.37;
    const bell = Math.cos(t * Math.PI * 0.5);
    halfW = lerp(0.044, 0.072, Math.pow(bell, 0.9));
    dorsalH = lerp(0.044, 0.054, Math.pow(bell, 0.78));
    ventralH = lerp(0.042, 0.076, Math.pow(bell, 0.85));
  } else {
    const t = (u - 0.62) / 0.38;
    halfW = lerp(0.044, 0.011, Math.pow(t, 0.95));
    dorsalH = lerp(0.044, 0.025, Math.pow(t, 1.05));
    ventralH = lerp(0.042, 0.024, Math.pow(t, 1.02));
  }

  // Distinct blowhole splashguard crest (u ~ 0.16)
  dorsalH += Math.exp(-Math.pow((u - 0.165) / 0.032, 2)) * 0.009;
  // Tiny classic blue whale dorsal fin far back (u ~ 0.75)
  dorsalH += Math.exp(-Math.pow((u - 0.755) / 0.016, 2)) * 0.016;

  const spineY = 0.004 * Math.sin(u * Math.PI) - 0.003 * smoothstep(0.65, 1.0, u);
  return { halfW, dorsalH, ventralH, spineY };
}

function evalBodyPoint(u, theta, isHumpback, out) {
  const z = 0.5 - u;
  const p = isHumpback ? humpbackProfile(u) : blueWhaleProfile(u);

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta); // +1 ventral (-Y), -1 dorsal (+Y)
  const isVentral = cosT > 0;
  let ry = isVentral ? p.ventralH : p.dorsalH;
  let rx = p.halfW;

  // Slightly flatten dorsal crown of rostrum (iconic baleen whale flat U-head)
  if (!isVentral && u < 0.22) {
    const flat = (1.0 - smoothstep(0.0, 0.22, u)) * (isHumpback ? 0.34 : 0.48);
    ry *= (1.0 - flat * Math.pow(-cosT, 2));
  }

  // Sculpted dorsal rostral median ridge (sharp keel down center of snout)
  let ridge = 0;
  if (!isVentral && u > 0.01 && u < 0.19) {
    const rEnv = smoothstep(0.005, 0.04, u) * (1.0 - smoothstep(0.14, 0.19, u));
    ridge += rEnv * Math.pow(Math.max(0, -cosT), 10) * (isHumpback ? 0.007 : 0.010);
  }

  // Subtle pinched dorsal fin crest (sharpens the humpback dorsal fin & tail stock keel!)
  let finPinch = 1.0;
  if (!isVentral && u > 0.60 && u < 0.74 && isHumpback) {
    const fEnv = Math.exp(-Math.pow((u - 0.678) / 0.025, 2));
    finPinch = 1.0 - fEnv * Math.pow(Math.max(0, -cosT), 2.5) * 0.72;
  } else if (!isVentral && u > 0.72 && u < 0.79 && !isHumpback) {
    const fEnv = Math.exp(-Math.pow((u - 0.755) / 0.017, 2));
    finPinch = 1.0 - fEnv * Math.pow(Math.max(0, -cosT), 2.2) * 0.68;
  }

  // Crisp ventral & dorsal peduncle keel knuckles (u = 0.74..0.99)
  let pedKeel = 0;
  if (u > 0.72) {
    const kEnv = smoothstep(0.72, 0.85, u) * (1.0 - smoothstep(0.95, 1.0, u));
    const knuckle = isHumpback ? (0.85 + 0.15 * Math.sin(u * 135.0)) : 1.0;
    pedKeel = kEnv * Math.pow(Math.abs(cosT), 9) * (isHumpback ? 0.008 : 0.005) * knuckle;
  }

  // Physical sculpted ventral throat pleats (refined subtle accordion ridges!)
  let pleatDisp = 0;
  if (isVentral) {
    const pleatU = smoothstep(0.03, 0.08, u) * (1.0 - smoothstep(0.45, 0.57, u));
    const dv = theta <= Math.PI ? theta / (Math.PI * 2) : (Math.PI * 2 - theta) / (Math.PI * 2);
    const pleatV = smoothstep(0.0, 0.12, cosT);
    const freq = isHumpback ? 34 : 84;
    const wave = Math.cos(dv * freq * Math.PI * 2.0);
    pleatDisp = wave * pleatU * pleatV * (isHumpback ? 0.0024 : 0.0012);
  }

  // Subtle sculpted upper-jaw lip shelf wrapping to eye brow boss
  let jawFlare = 0;
  if (u > 0.04 && u < 0.27) {
    const jEnv = smoothstep(0.03, 0.10, u) * (1.0 - smoothstep(0.22, 0.27, u));
    jawFlare = jEnv * Math.exp(-Math.pow((Math.abs(sinT) - 0.92) / 0.18, 2)) * 0.0045;
  }

  // Subtle elliptical eye brow bulge at u ~ 0.23
  const eyeU = isHumpback ? 0.232 : 0.215;
  const eyeBulge = Math.exp(-Math.pow((u - eyeU) / 0.020, 2))
    * Math.exp(-Math.pow((cosT + 0.06) / 0.20, 2))
    * Math.pow(Math.abs(sinT), 3)
    * 0.008;

  // Tail-end smooth fillet into fluke root (no pinched pencil point!)
  const rEnd = u > 0.96 ? lerp(1.0, 0.82, smoothstep(0.96, 1.0, u)) : 1.0;

  const x = sinT * (rx * finPinch + jawFlare + eyeBulge) * rEnd;
  const y = p.spineY - cosT * (ry + ridge + pedKeel + pleatDisp) * (u > 0.96 ? lerp(1.0, 0.62, smoothstep(0.96, 1.0, u)) : 1.0);

  out.set(x, y, z);
  return out;
}

function attachKinematics(geo, { bodyUArr, partType, finSpanArr = null, shoulder = [0, 0, 0] }) {
  const n = geo.attributes.position.count;
  geo.setAttribute('aBodyU', new THREE.BufferAttribute(bodyUArr, 1));
  const ptArr = new Float32Array(n);
  ptArr.fill(partType);
  geo.setAttribute('aPartType', new THREE.BufferAttribute(ptArr, 1));
  const fsArr = finSpanArr || new Float32Array(n);
  geo.setAttribute('aFinSpan', new THREE.BufferAttribute(fsArr, 1));
  const shArr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    shArr[i * 3] = shoulder[0];
    shArr[i * 3 + 1] = shoulder[1];
    shArr[i * 3 + 2] = shoulder[2];
  }
  geo.setAttribute('aShoulder', new THREE.BufferAttribute(shArr, 3));
  return geo;
}

function buildBodyLoft(isHumpback, uSegs = 104, vSegs = 48) {
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const bodyUArr = new Float32Array(vertCount);
  const indices = [];
  const tmp = new THREE.Vector3();

  let ptr = 0;
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const theta = v * Math.PI * 2.0;
      evalBodyPoint(u, theta, isHumpback, tmp);
      positions[ptr * 3] = tmp.x;
      positions[ptr * 3 + 1] = tmp.y;
      positions[ptr * 3 + 2] = tmp.z;
      uvs[ptr * 2] = u;
      uvs[ptr * 2 + 1] = v;
      bodyUArr[ptr] = u;
      ptr++;
    }
  }

  const row = vSegs + 1;
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = i * row + (j + 1);
      const d = (i + 1) * row + (j + 1);
      // Verified outward CCW winding: (b-a) x (c-a) = dU x dTheta = outward!
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Stitch seam normals cleanly at v=0 / v=1 (j=0 and j=vSegs) so ventral midline has ZERO lighting seam!
  const norm = geo.attributes.normal;
  for (let i = 0; i <= uSegs; i++) {
    const i0 = i * row;
    const i1 = i * row + vSegs;
    const nx = 0.5 * (norm.getX(i0) + norm.getX(i1));
    const ny = 0.5 * (norm.getY(i0) + norm.getY(i1));
    const nz = 0.5 * (norm.getZ(i0) + norm.getZ(i1));
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  return attachKinematics(geo, { bodyUArr, partType: 0 });
}

// Compute exact surface point on humpback/blue pectoral fin (side = +1 starboard, -1 port)
function evalPectoralPoint(s, phi, side, isHumpback, shoulder, out) {
  const spanLen = isHumpback ? 0.31 : 0.15;
  const maxChord = isHumpback ? 0.076 : 0.044;

  // Graceful swept-back falcon-wing hydrofoil curve (never stiff 90° airplane wings!)
  const sweepZ = isHumpback
    ? -(Math.pow(s, 1.18) * 0.225 + Math.sin(s * Math.PI * 0.85) * 0.018)
    : -(Math.pow(s, 1.18) * 0.105);
  const archY = isHumpback
    ? (Math.sin(s * Math.PI * 0.65) * 0.010 - Math.pow(s, 1.3) * 0.032)
    : (-Math.pow(s, 1.2) * 0.018);
  const spanX = side * (s * spanLen);

  // Airfoil chord envelope along span
  let chord = maxChord * (isHumpback
    ? (0.72 + 0.42 * Math.sin(Math.pow(s, 0.7) * Math.PI)) * (1.0 - Math.pow(s, 2.3) * 0.88)
    : (0.85 + 0.25 * Math.sin(s * Math.PI)) * (1.0 - Math.pow(s, 1.8) * 0.90));
  chord = Math.max(0.004, chord);

  // Iconic humpback leading-edge scalloped tubercles (8 hydrodynamic bumps!)
  let leadBump = 0;
  let trailNotch = 0;
  if (isHumpback) {
    const bumpEnv = smoothstep(0.04, 0.16, s) * (1.0 - smoothstep(0.84, 0.99, s));
    leadBump = bumpEnv * Math.pow(0.5 + 0.5 * Math.sin(s * Math.PI * 16.0 - 0.6), 1.6) * 0.014;
    trailNotch = bumpEnv * Math.sin(s * Math.PI * 11.0 + 1.1) * 0.003;
  }

  // Hydrofoil section (rounded thick leading edge, razor sharp trailing edge)
  const chordT = 0.5 * (1.0 - Math.cos(phi)); // 0 = leading (+Z), 1 = trailing (-Z)
  const thickProfile = Math.sin(phi) * (1.0 - 0.52 * chordT) * (1.0 - smoothstep(0.82, 1.0, s) * 0.78);
  const maxThick = isHumpback ? 0.017 : 0.0095;
  const localY = -thickProfile * maxThick * (0.45 + 0.55 * (1.0 - s * 0.65));

  // Camber / twist so wingtips feather gracefully upward at speed
  const twist = s * (isHumpback ? 0.16 : 0.10);
  const zLead = shoulder[2] + sweepZ + chord * 0.34 + leadBump;
  const zTrail = shoulder[2] + sweepZ - chord * 0.66 + trailNotch;
  const localZ = lerp(zLead, zTrail, chordT);
  const yCenter = shoulder[1] + archY + (chordT - 0.5) * chord * Math.sin(twist);

  out.set(shoulder[0] + spanX, yCenter + localY, localZ);
  return out;
}

function buildPectoralFin(side, isHumpback, shoulder, sSegs = 48, pSegs = 24) {
  const vertCount = (sSegs + 1) * (pSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const bodyUArr = new Float32Array(vertCount);
  const finSpanArr = new Float32Array(vertCount);
  const indices = [];
  const tmp = new THREE.Vector3();
  const baseBodyU = 0.5 - shoulder[2];

  let ptr = 0;
  for (let i = 0; i <= sSegs; i++) {
    const s = i / sSegs;
    for (let j = 0; j <= pSegs; j++) {
      const v = j / pSegs;
      const phi = v * Math.PI * 2.0;
      evalPectoralPoint(s, phi, side, isHumpback, shoulder, tmp);
      positions[ptr * 3] = tmp.x;
      positions[ptr * 3 + 1] = tmp.y;
      positions[ptr * 3 + 2] = tmp.z;
      uvs[ptr * 2] = s;
      uvs[ptr * 2 + 1] = v;
      // All flipper vertices evaluate body wave at the shoulder station so root stays welded to thorax!
      bodyUArr[ptr] = baseBodyU;
      finSpanArr[ptr] = s;
      ptr++;
    }
  }

  const row = pSegs + 1;
  for (let i = 0; i < sSegs; i++) {
    for (let j = 0; j < pSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = i * row + (j + 1);
      const d = (i + 1) * row + (j + 1);
      if (side > 0) {
        indices.push(a, c, b, c, d, b);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Stitch leading-edge seam normals
  const norm = geo.attributes.normal;
  for (let i = 0; i <= sSegs; i++) {
    const i0 = i * row;
    const i1 = i * row + pSegs;
    const nx = 0.5 * (norm.getX(i0) + norm.getX(i1));
    const ny = 0.5 * (norm.getY(i0) + norm.getY(i1));
    const nz = 0.5 * (norm.getZ(i0) + norm.getZ(i1));
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  return attachKinematics(geo, { bodyUArr, partType: side > 0 ? 1 : -1, finSpanArr, shoulder });
}

// Broad crescent whale tail flukes with deep central V-notch & serrated humpback trailing edge
function buildTailFlukes(isHumpback, sSegs = 64, pSegs = 22) {
  const vertCount = (sSegs + 1) * (pSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const bodyUArr = new Float32Array(vertCount);
  const indices = [];

  const halfSpan = isHumpback ? 0.172 : 0.125;
  const maxChord = isHumpback ? 0.092 : 0.070;
  // Slightly overlap fluke base inside muscular peduncle end so zero gap/crease ever appears!
  const baseZ = -0.470;
  const pedY = isHumpback ? -0.005 : -0.003;

  let ptr = 0;
  for (let i = 0; i <= sSegs; i++) {
    const uTex = i / sSegs;
    const s = uTex * 2.0 - 1.0; // -1 (port tip) .. 0 (notch) .. +1 (starboard tip)
    const absS = Math.abs(s);

    // Swept leading edge curves smoothly aft toward tips
    const leadZ = baseZ + (isHumpback ? 0.024 : 0.018) * (1.0 - Math.pow(absS, 1.35)) - Math.pow(absS, 1.65) * 0.068;
    // Deep iconic central V-notch + gracefully curved concave trailing edge
    const notch = Math.exp(-Math.pow(absS / 0.068, 2.0)) * (isHumpback ? 0.030 : 0.018);
    // Humpback trailing edge scalloped serrations!
    const serrate = isHumpback
      ? smoothstep(0.08, 0.18, absS) * (1.0 - smoothstep(0.86, 0.99, absS))
        * (Math.sin(absS * Math.PI * 14.0) * 0.0055 + Math.sin(absS * Math.PI * 29.0) * 0.002)
      : 0;
    const trailCurve = lerp(-maxChord * 0.85, -maxChord * 0.10, Math.pow(absS, 1.15));
    const trailZ = leadZ + trailCurve + notch + serrate;
    const chordLen = Math.max(0.005, leadZ - trailZ);

    const x = s * halfSpan;
    const tipCurl = Math.pow(absS, 2.2) * (isHumpback ? 0.012 : 0.006);

    for (let j = 0; j <= pSegs; j++) {
      const v = j / pSegs;
      const phi = v * Math.PI * 2.0;
      const chordT = 0.5 * (1.0 - Math.cos(phi));
      const z = lerp(leadZ, trailZ, chordT);
      const thickEnv = (1.0 - Math.pow(absS, 1.4) * 0.88) * (1.0 - 0.55 * chordT);
      const halfThick = Math.max(0.0008, (isHumpback ? 0.013 : 0.010) * thickEnv);
      const y = pedY + tipCurl - Math.sin(phi) * halfThick;

      positions[ptr * 3] = x;
      positions[ptr * 3 + 1] = y;
      positions[ptr * 3 + 2] = z;
      uvs[ptr * 2] = uTex;
      uvs[ptr * 2 + 1] = v;
      // Fluke tips extend past u=1.0 -> shader gives realistic trailing pitch flex!
      bodyUArr[ptr] = clamp(0.5 - z, 0.96, 1.16);
      ptr++;
    }
  }

  const row = pSegs + 1;
  for (let i = 0; i < sSegs; i++) {
    for (let j = 0; j < pSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = i * row + (j + 1);
      const d = (i + 1) * row + (j + 1);
      indices.push(a, c, b, c, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Stitch leading-edge seam normals
  const norm = geo.attributes.normal;
  for (let i = 0; i <= sSegs; i++) {
    const i0 = i * row;
    const i1 = i * row + pSegs;
    const nx = 0.5 * (norm.getX(i0) + norm.getX(i1));
    const ny = 0.5 * (norm.getY(i0) + norm.getY(i1));
    const nz = 0.5 * (norm.getZ(i0) + norm.getZ(i1));
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  return attachKinematics(geo, { bodyUArr, partType: 0 });
}

// Build merged 3D sensory tubercles & chalky volcano-shaped acorn barnacles welded to rostrum, chin & flipper edges!
function buildHumpbackBarnacles(seed, shoulderLeft, shoulderRight) {
  const rng = mulberry32(seed + 444);
  const posList = [];
  const normList = [];
  const uvList = [];
  const bodyUList = [];
  const partTypeList = [];
  const finSpanList = [];
  const shoulderList = [];
  const idxList = [];

  // Mini volcano/dome geometry stamped into merged buffer
  function stampBump(cx, cy, cz, normal, rBase, rTop, height, bodyU, partType, finSpan, shoulder) {
    const baseVert = posList.length / 3;
    const segs = 7;
    const up = normal.clone().normalize();
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(ref, up).normalize();
    const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();

    // Base ring + rim ring + inner recessed crater center
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const jitter = 0.85 + 0.30 * Math.sin(a * 3.0 + cx * 40.0);
      const bx = cx + (t1.x * ca + t2.x * sa) * rBase * jitter;
      const by = cy + (t1.y * ca + t2.y * sa) * rBase * jitter;
      const bz = cz + (t1.z * ca + t2.z * sa) * rBase * jitter;
      posList.push(bx, by, bz);
      normList.push(t1.x * ca + t2.x * sa, t1.y * ca + t2.y * sa, t1.z * ca + t2.z * sa);
      uvList.push(k / segs, 0);

      const tx = cx + up.x * height + (t1.x * ca + t2.x * sa) * rTop * jitter;
      const ty = cy + up.y * height + (t1.y * ca + t2.y * sa) * rTop * jitter;
      const tz = cz + up.z * height + (t1.z * ca + t2.z * sa) * rTop * jitter;
      posList.push(tx, ty, tz);
      normList.push(up.x * 0.7 + (t1.x * ca + t2.x * sa) * 0.3, up.y * 0.7 + (t1.y * ca + t2.y * sa) * 0.3, up.z * 0.7 + (t1.z * ca + t2.z * sa) * 0.3);
      uvList.push(k / segs, 1);

      for (let m = 0; m < 2; m++) {
        bodyUList.push(bodyU);
        partTypeList.push(partType);
        finSpanList.push(finSpan);
        shoulderList.push(shoulder[0], shoulder[1], shoulder[2]);
      }
    }
    // Crater center
    const centerIdx = posList.length / 3;
    posList.push(cx + up.x * height * 0.65, cy + up.y * height * 0.65, cz + up.z * height * 0.65);
    normList.push(up.x, up.y, up.z);
    uvList.push(0.5, 0.5);
    bodyUList.push(bodyU);
    partTypeList.push(partType);
    finSpanList.push(finSpan);
    shoulderList.push(shoulder[0], shoulder[1], shoulder[2]);

    for (let k = 0; k < segs; k++) {
      const kNext = (k + 1) % segs;
      const b0 = baseVert + k * 2;
      const t0 = b0 + 1;
      const b1 = baseVert + kNext * 2;
      const t1Idx = b1 + 1;
      idxList.push(b0, b1, t0, t0, b1, t1Idx, t0, t1Idx, centerIdx);
    }
  }

  const p = new THREE.Vector3();
  const pU = new THREE.Vector3();
  const pT = new THREE.Vector3();
  const dU = new THREE.Vector3();
  const dT = new THREE.Vector3();
  const n = new THREE.Vector3();

  const bodySurfaceNormal = (u, theta) => {
    evalBodyPoint(u, theta, true, p);
    evalBodyPoint(Math.min(1, u + 0.002), theta, true, pU);
    evalBodyPoint(u, theta + 0.01, true, pT);
    dU.subVectors(pU, p);
    dT.subVectors(pT, p);
    return n.crossVectors(dU, dT).normalize();
  };

  // 1. Rostral median ridge tubercles + barnacles (7–9 iconic knobs!)
  for (let i = 0; i < 8; i++) {
    const u = 0.025 + i * 0.020 + (rng() - 0.5) * 0.005;
    const theta = Math.PI + (rng() - 0.5) * 0.14;
    const norm = bodySurfaceNormal(u, theta);
    stampBump(p.x, p.y, p.z, norm, 0.006 + rng() * 0.0025, 0.0032, 0.0045 + rng() * 0.002, u, 0, 0, [0, 0, 0]);
  }
  // 2. Lateral upper-jaw rostral tubercle rows (port & starboard!)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const u = 0.02 + i * 0.022 + (rng() - 0.5) * 0.006;
      const theta = side > 0 ? (Math.PI * 0.66 + (rng() - 0.5) * 0.12) : (Math.PI * 1.34 + (rng() - 0.5) * 0.12);
      const norm = bodySurfaceNormal(u, theta);
      stampBump(p.x, p.y, p.z, norm, 0.0055 + rng() * 0.0025, 0.003, 0.0042 + rng() * 0.002, u, 0, 0, [0, 0, 0]);
    }
    // 3. Lower jaw & chin barnacle crust (visible dramatically from inside the cabin looking UP!)
    for (let i = 0; i < 14; i++) {
      const u = 0.01 + rng() * 0.13;
      const theta = side > 0 ? (rng() * 0.95) : (Math.PI * 2 - rng() * 0.95);
      const norm = bodySurfaceNormal(u, theta);
      stampBump(p.x, p.y, p.z, norm, 0.0042 + rng() * 0.0038, 0.0026 + rng() * 0.0014, 0.0032 + rng() * 0.0028, u, 0, 0, [0, 0, 0]);
    }
    // 4. Throat edge clusters scattered sparsely on underside pleats
    for (let i = 0; i < 8; i++) {
      const u = 0.14 + rng() * 0.24;
      const theta = side > 0 ? (0.15 + rng() * 0.55) : (Math.PI * 2 - 0.15 - rng() * 0.55);
      const norm = bodySurfaceNormal(u, theta);
      stampBump(p.x, p.y, p.z, norm, 0.0032 + rng() * 0.0024, 0.0019, 0.0025 + rng() * 0.0016, u, 0, 0, [0, 0, 0]);
    }
    // 5. Pectoral leading-edge barnacle crowns riding welded flush on every scalloped tubercle!
    const sh = side > 0 ? shoulderRight : shoulderLeft;
    const baseBodyU = 0.5 - sh[2];
    for (let i = 0; i < 8; i++) {
      const s = 0.10 + i * 0.115;
      evalPectoralPoint(s, 0.0, side, true, sh, p);
      const norm = new THREE.Vector3(side * 0.15, (rng() - 0.5) * 0.3, 0.95).normalize();
      stampBump(p.x, p.y, p.z, norm, 0.0032 + rng() * 0.0014, 0.0020, 0.0024 + rng() * 0.0012, baseBodyU, side > 0 ? 1 : -1, s, sh);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvList, 2));
  geo.setAttribute('aBodyU', new THREE.Float32BufferAttribute(bodyUList, 1));
  geo.setAttribute('aPartType', new THREE.Float32BufferAttribute(partTypeList, 1));
  geo.setAttribute('aFinSpan', new THREE.Float32BufferAttribute(finSpanList, 1));
  geo.setAttribute('aShoulder', new THREE.Float32BufferAttribute(shoulderList, 3));
  geo.setIndex(idxList);
  return geo;
}

// Recessed glossy wet eye spheres welded to the skull
function buildEyePair(isHumpback) {
  const u = isHumpback ? 0.232 : 0.215;
  const p = isHumpback ? humpbackProfile(u) : blueWhaleProfile(u);
  const eyeX = p.halfW * 0.96;
  const eyeY = p.spineY + 0.003;
  const eyeZ = 0.5 - u;
  const r = isHumpback ? 0.0048 : 0.0035;

  const base = new THREE.SphereGeometry(r, 12, 10);
  const left = base.clone();
  left.translate(-eyeX, eyeY, eyeZ);
  const right = base.clone();
  right.translate(eyeX, eyeY, eyeZ);
  base.dispose();

  attachKinematics(left, { bodyUArr: new Float32Array(left.attributes.position.count).fill(u), partType: 0 });
  attachKinematics(right, { bodyUArr: new Float32Array(right.attributes.position.count).fill(u), partType: 0 });
  return { left, right };
}

export function buildWhaleGeometrySet(species, seed = 801) {
  const isHumpback = species === 'humpback';
  const body = buildBodyLoft(isHumpback, isHumpback ? 104 : 92, isHumpback ? 48 : 40);

  const shoulderU = isHumpback ? 0.305 : 0.275;
  const sp = isHumpback ? humpbackProfile(shoulderU) : blueWhaleProfile(shoulderU);
  // Embed shoulder slightly deeper inside thorax so pectoral roots look organically fused at all angles
  const shoulderRight = [sp.halfW * 0.62, sp.spineY - sp.ventralH * 0.30, 0.5 - shoulderU];
  const shoulderLeft = [-sp.halfW * 0.62, sp.spineY - sp.ventralH * 0.30, 0.5 - shoulderU];

  const pecRight = buildPectoralFin(1, isHumpback, shoulderRight, isHumpback ? 48 : 30, isHumpback ? 24 : 18);
  const pecLeft = buildPectoralFin(-1, isHumpback, shoulderLeft, isHumpback ? 48 : 30, isHumpback ? 24 : 18);
  const flukes = buildTailFlukes(isHumpback, isHumpback ? 64 : 46, 22);
  const barnacles = isHumpback ? buildHumpbackBarnacles(seed, shoulderLeft, shoulderRight) : null;
  const eyes = buildEyePair(isHumpback);

  // Local tip coordinates for hydrodynamic vortex bubbles
  const tipRight = new THREE.Vector3();
  const tipLeft = new THREE.Vector3();
  evalPectoralPoint(0.96, Math.PI, 1, isHumpback, shoulderRight, tipRight);
  evalPectoralPoint(0.96, Math.PI, -1, isHumpback, shoulderLeft, tipLeft);

  return {
    body,
    pecRight,
    pecLeft,
    flukes,
    barnacles,
    eyes,
    localAnchors: {
      shoulderLeft,
      shoulderRight,
      tipLeft,
      tipRight,
      blowhole: new THREE.Vector3(0, (isHumpback ? 0.068 : 0.048), isHumpback ? 0.325 : 0.335),
      flukeLeftTip: new THREE.Vector3(isHumpback ? -0.165 : -0.118, -0.002, isHumpback ? -0.55 : -0.54),
      flukeRightTip: new THREE.Vector3(isHumpback ? 0.165 : 0.118, -0.002, isHumpback ? -0.55 : -0.54)
    }
  };
}

// Sleek sculpted mini remora / pilot fish geometry (~1.0 unit long, scaled down to ~1.2..1.9 m)
export function buildPilotFishGeometry() {
  const segsU = 14;
  const segsV = 10;
  const positions = new Float32Array((segsU + 1) * (segsV + 1) * 3);
  const indices = [];
  const uArr = new Float32Array((segsU + 1) * (segsV + 1));

  let ptr = 0;
  for (let i = 0; i <= segsU; i++) {
    const u = i / segsU;
    const z = 0.5 - u;
    let w, h;
    if (u < 0.78) {
      const f = u / 0.78;
      w = Math.sin(Math.pow(f, 0.7) * Math.PI) * 0.095;
      h = Math.sin(Math.pow(f, 0.65) * Math.PI) * 0.14;
    } else {
      // Forked caudal fin fan!
      const f = (u - 0.78) / 0.22;
      w = lerp(0.015, 0.006, f);
      h = lerp(0.032, 0.19, f);
    }
    for (let j = 0; j <= segsV; j++) {
      const theta = (j / segsV) * Math.PI * 2;
      positions[ptr * 3] = Math.sin(theta) * w;
      positions[ptr * 3 + 1] = -Math.cos(theta) * h;
      positions[ptr * 3 + 2] = z;
      uArr[ptr] = u;
      ptr++;
    }
  }

  const row = segsV + 1;
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = i * row + (j + 1);
      const d = (i + 1) * row + (j + 1);
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aFishU', new THREE.BufferAttribute(uArr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
