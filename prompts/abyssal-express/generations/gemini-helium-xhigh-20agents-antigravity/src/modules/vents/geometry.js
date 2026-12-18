import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

// Zone 3 spans s = 0.36 .. 0.57; mesh smoothly flares & dips into seabed over 0.340 .. 0.590
export const S_START = 0.340;
export const S_END = 0.590;
export const S_CORE0 = 0.364;
export const S_CORE1 = 0.566;

export function getLevelFrame(s, track) {
  const f = track.getFrame(s);
  const right = new THREE.Vector3().crossVectors(WORLD_UP, f.tangent);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  else right.normalize();
  return { pos: f.pos, tangent: f.tangent, right, up: WORLD_UP, s: f.s };
}

function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(x, y, oct = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < oct; i++) {
    sum += noise2D(fx, fy) * amp;
    norm += amp;
    fx = fx * 2.03 + 11.7;
    fy = fy * 2.03 - 7.3;
    amp *= 0.5;
  }
  return sum / norm;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function riftCenterAt(s) {
  return Math.sin(s * 68.0 + 0.4) * 5.5 + Math.sin(s * 149.0 - 0.8) * 3.1;
}

/**
 * Deterministic volcanic rift cross-section height & magma mask relative to track center pos.y.
 * Hard guarantee: solid rock stays <= -22.8 m everywhere within |r| <= 54 m (well clear of tunnel & city!).
 */
export function sampleTerrain(s, r) {
  const rc = riftCenterAt(s);
  const dRift = Math.abs(r - rc);
  const absR = Math.abs(r);

  // Smooth entrance/exit taper at Zone 2 & Zone 4 boundaries
  const endFade = smoothstep(S_START, S_CORE0, s) * (1.0 - smoothstep(S_CORE1, S_END, s));
  const extraFlare = (1.0 - endFade) * 36.0;
  const effR = Math.max(0, absR - extraFlare);

  // Axial trench floor width meanders naturally
  const riftHalfW = 7.2 + 3.2 * (0.5 + 0.5 * Math.sin(s * 95.0 + 1.1));
  const inRift = 1.0 - smoothstep(riftHalfW * 0.42, riftHalfW * 1.45, dRift);

  // Diagonal branching side fissures splitting off the central rift across the shelf
  const branchPhase = Math.sin(s * 210.0 + r * 0.085) * Math.sin(s * 107.0 - r * 0.062);
  const branchDist = Math.abs(branchPhase);
  const branchMask = (1.0 - smoothstep(0.02, 0.14, branchDist)) *
    (1.0 - smoothstep(26.0, 62.0, absR)) *
    smoothstep(riftHalfW * 0.3, riftHalfW * 1.2, dRift);

  // Base shelf elevation around -25.8 m with stepped basalt micro-relief
  const macro = fbm2D(s * 54.0, r * 0.024, 4);
  const crag = fbm2D(s * 130.0 + 5.1, r * 0.065 - 2.3, 3);
  const shelf = -26.2 + (macro - 0.5) * 4.2 + (crag - 0.5) * 2.1;

  // Carve central magma rift gorge down to -35 .. -41 m
  const riftDrop = inRift * (10.5 + macro * 4.5);
  // Carve sharp diagonal lava cracks
  const branchDrop = branchMask * (3.6 + crag * 2.6);

  let h = shelf - riftDrop - branchDrop;

  // Towering flanking volcanic fault cliffs rising steeply outside |effR| = 54 .. 210 m
  const cliffT = smoothstep(54.0, 195.0, effR);
  if (cliffT > 0.0001) {
    const ridged = 1.0 - Math.abs(fbm2D(s * 38.0 + (r > 0 ? 12.4 : -7.9), r * 0.017, 4) * 2.0 - 1.0);
    const fineCliff = fbm2D(s * 92.0, r * 0.048, 3);
    // Stepped basalt fault escarpment terraces
    const stepRaw = Math.pow(cliffT, 1.38);
    const terrace = Math.floor(stepRaw * 5.0) / 5.0;
    const cliffBlend = stepRaw * 0.72 + terrace * 0.28;
    const cliffHeight = cliffBlend * (128.0 + ridged * 72.0 + fineCliff * 28.0);
    // Subtle overhang crags & serrated rims near high walls
    const spireBoost = smoothstep(0.55, 1.0, cliffT) * Math.pow(ridged, 2.2) * 34.0;
    h += (cliffHeight + spireBoost) * endFade;
  }

  // Smooth drop into deeper seabed at outer Zone 2/4 seams so no hard edge appears
  h -= (1.0 - endFade) * 18.0;

  // Hard safety clamp guaranteeing >= 22.8 m clear corridor around track & megacity shelf
  if (absR <= 52.0 && h > -22.8) h = -22.8;

  // Combined magma mask (1 inside central rift & branching fissures, glowing embers up lips)
  const rimGlow = (1.0 - smoothstep(riftHalfW * 0.55, riftHalfW * 2.55, dRift)) * 0.65;
  const magmaMask = Math.min(1.0, Math.max(inRift * 1.15, branchMask * 0.96, rimGlow)) * endFade;

  return { h, magmaMask, riftCenter: rc, endFade };
}

function mergeGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const normH = new Float32Array(totalVerts);
  const rimHeat = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const nh = g.attributes.aNormH;
    const rh = g.attributes.aRimHeat;
    const count = p.count;

    for (let i = 0; i < count; i++) {
      pos[(vOff + i) * 3] = p.getX(i);
      pos[(vOff + i) * 3 + 1] = p.getY(i);
      pos[(vOff + i) * 3 + 2] = p.getZ(i);

      norm[(vOff + i) * 3] = n ? n.getX(i) : 0;
      norm[(vOff + i) * 3 + 1] = n ? n.getY(i) : 1;
      norm[(vOff + i) * 3 + 2] = n ? n.getZ(i) : 0;

      uv[(vOff + i) * 2] = u ? u.getX(i) : 0;
      uv[(vOff + i) * 2 + 1] = u ? u.getY(i) : 0;

      normH[vOff + i] = nh ? nh.getX(i) : 0;
      rimHeat[vOff + i] = rh ? rh.getX(i) : 1;
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[iOff + i] = g.index.getX(i) + vOff;
      }
      iOff += g.index.count;
    } else {
      for (let i = 0; i < count; i++) {
        indices[iOff + i] = vOff + i;
      }
      iOff += count;
    }
    vOff += count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('aNormH', new THREE.BufferAttribute(normH, 1));
  out.setAttribute('aRimHeat', new THREE.BufferAttribute(rimHeat, 1));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

/**
 * Builds the continuous high-detail obsidian trench floor & towering flanking rift cliffs.
 */
export function buildTrenchTerrain(track) {
  const segS = 220;
  const segR = 88;
  const maxR = 212;

  const vertCount = (segS + 1) * (segR + 1);
  const positions = new Float32Array(vertCount * 3);
  const magmaAttr = new Float32Array(vertCount);
  const heightRelAttr = new Float32Array(vertCount);
  const absRAttr = new Float32Array(vertCount);
  const riftSAttr = new Float32Array(vertCount);
  const endFadeAttr = new Float32Array(vertCount);
  const indices = [];

  for (let i = 0; i <= segS; i++) {
    const u = i / segS;
    const s = S_START + (S_END - S_START) * u;
    const f = getLevelFrame(s, track);

    for (let j = 0; j <= segR; j++) {
      const v = (j / segR) * 2.0 - 1.0; // -1 .. +1
      // Non-linear distribution: tight resolution across central rift & city shelf, wider on cliffs
      const r = Math.sign(v) * Math.pow(Math.abs(v), 1.48) * maxR;
      const sample = sampleTerrain(s, r);

      const wx = f.pos.x + f.right.x * r;
      const wy = f.pos.y + sample.h;
      const wz = f.pos.z + f.right.z * r;

      const idx = i * (segR + 1) + j;
      positions[idx * 3] = wx;
      positions[idx * 3 + 1] = wy;
      positions[idx * 3 + 2] = wz;

      magmaAttr[idx] = sample.magmaMask;
      heightRelAttr[idx] = sample.h;
      absRAttr[idx] = Math.abs(r);
      riftSAttr[idx] = s;
      endFadeAttr[idx] = sample.endFade;
    }
  }

  for (let i = 0; i < segS; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * (segR + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (segR + 1) + j;
      const d = c + 1;
      // Right-handed upward-facing winding (+right x +tangent = -up, so wind a,c,b & b,c,d)
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aMagma', new THREE.BufferAttribute(magmaAttr, 1));
  geo.setAttribute('aHeightRel', new THREE.BufferAttribute(heightRelAttr, 1));
  geo.setAttribute('aAbsR', new THREE.BufferAttribute(absRAttr, 1));
  geo.setAttribute('aRiftS', new THREE.BufferAttribute(riftSAttr, 1));
  geo.setAttribute('aEndFade', new THREE.BufferAttribute(endFadeAttr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the axial molten magma river surface and branching seabed lava cracks.
 */
export function buildMagmaRivers(track, rand) {
  const segS = 200;
  const segW = 8;
  const allPos = [];
  const allUv = [];
  const allHeat = [];
  const allIdx = [];
  let vBase = 0;

  // Main sinuous axial magma river nestled deep beneath the glass tunnel
  let arcMeters = 0;
  let prevPos = null;
  for (let i = 0; i <= segS; i++) {
    const u = i / segS;
    const s = 0.354 + (0.576 - 0.354) * u;
    const f = getLevelFrame(s, track);
    if (prevPos) arcMeters += f.pos.distanceTo(prevPos);
    prevPos = f.pos.clone();

    const rc = riftCenterAt(s);
    const halfW = 9.4 + 3.4 * (0.5 + 0.5 * Math.sin(s * 95.0 + 1.1));
    const endFade = smoothstep(0.354, 0.372, s) * (1.0 - smoothstep(0.558, 0.576, s));

    for (let j = 0; j <= segW; j++) {
      const vw = j / segW;
      const r = rc + (vw * 2.0 - 1.0) * halfW;
      allPos.push(f.pos.x + f.right.x * r, f.pos.y - 32.2 + Math.sin(s * 120.0 + vw * 3.1) * 0.35, f.pos.z + f.right.z * r);
      allUv.push(vw, arcMeters / 22.0);
      allHeat.push(0.88 * endFade + 0.14);
    }
  }
  for (let i = 0; i < segS; i++) {
    for (let j = 0; j < segW; j++) {
      const a = vBase + i * (segW + 1) + j;
      const b = a + 1;
      const c = vBase + (i + 1) * (segW + 1) + j;
      const d = c + 1;
      allIdx.push(a, c, b, b, c, d);
    }
  }
  vBase += (segS + 1) * (segW + 1);

  // 18 dramatic diagonal branching lava fissures splitting across the seabed under & beside tunnel
  for (let k = 0; k < 18; k++) {
    const sStart = 0.368 + (k / 17) * 0.190 + (rand() - 0.5) * 0.008;
    const side = (k % 2 === 0 ? 1 : -1);
    const ds = (0.011 + rand() * 0.014) * (rand() < 0.5 ? 1 : -0.65);
    const rLen = 28.0 + rand() * 26.0;
    const steps = 20;
    const bW = 3.2 + rand() * 2.8;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const s = sStart + ds * t;
      const f = getLevelFrame(Math.max(0.345, Math.min(0.585, s)), track);
      const rc = riftCenterAt(s);
      const wiggle = Math.sin(t * 9.5 + k * 2.3) * 3.1 + Math.sin(t * 17.0 - k) * 1.1;
      const rCenter = rc + side * (3.5 + t * rLen) + wiggle;
      const half = bW * (1.0 - t * 0.58);
      const samp = sampleTerrain(s, rCenter);
      // Tuck slightly below surrounding shelf rim so edges melt organically into dark obsidian
      const y = f.pos.y + Math.min(-24.8, samp.h + 0.18);

      const px = f.pos.x + f.right.x * rCenter;
      const pz = f.pos.z + f.right.z * rCenter;
      const tx = -f.right.z * side;
      const tz = f.right.x * side;

      allPos.push(px - tx * half, y, pz - tz * half);
      allPos.push(px + tx * half, y, pz + tz * half);
      allUv.push(0.0, t * 2.8, 1.0, t * 2.8);
      const hb = (1.0 - t * 0.42) * 0.88;
      allHeat.push(hb, hb);
    }
    for (let i = 0; i < steps; i++) {
      const a = vBase + i * 2;
      allIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    vBase += (steps + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUv, 2));
  geo.setAttribute('aHeatBias', new THREE.Float32BufferAttribute(allHeat, 1));
  geo.setIndex(allIdx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates vertical additive glow curtain ribbons directly above the axial magma fissure
 * (up from -32 m to -14 m; strictly non-solid soft mist bathing the glass tunnel underside!).
 */
export function buildGlowCurtains(track) {
  const segS = 140;
  const allPos = [];
  const allUv = [];
  const allInt = [];
  const allIdx = [];
  let vBase = 0;

  const offsets = [-3.2, 0.0, 3.2];
  for (let l = 0; l < offsets.length; l++) {
    const off = offsets[l];
    for (let i = 0; i <= segS; i++) {
      const u = i / segS;
      const s = 0.358 + (0.572 - 0.358) * u;
      const f = getLevelFrame(s, track);
      const rc = riftCenterAt(s) + off + Math.sin(u * 25.0 + l * 2.1) * 1.8;
      const endFade = smoothstep(0.358, 0.376, s) * (1.0 - smoothstep(0.556, 0.572, s));
      const bx = f.pos.x + f.right.x * rc;
      const bz = f.pos.z + f.right.z * rc;
      const y0 = f.pos.y - 31.5;
      const y1 = f.pos.y - 11.2 - Math.abs(off) * 0.6;

      allPos.push(bx, y0, bz, bx, y1, bz);
      allUv.push(u, 0, u, 1);
      const intens = endFade * (l === 1 ? 1.0 : 0.72);
      allInt.push(intens, intens);
    }
    for (let i = 0; i < segS; i++) {
      const a = vBase + i * 2;
      allIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    vBase += (segS + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUv, 2));
  geo.setAttribute('aIntensity', new THREE.Float32BufferAttribute(allInt, 1));
  geo.setIndex(allIdx);
  return geo;
}

/**
 * Generates pillow-lava basalt lobe geometry + transforms lining the central magma rift edges.
 */
export function buildPillowLavaData(track, rand) {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = fbm2D(x * 2.1 + 3.4, z * 2.1 + y * 1.4, 3);
    const squashY = y > 0 ? y * 0.62 : y * 0.75;
    const rad = 0.88 + n * 0.28;
    pos.setXYZ(i, x * rad * 1.18, squashY * rad, z * rad * 1.05);
  }
  geo.computeVertexNormals();

  const count = 880;
  const matrices = [];
  const seeds = new Float32Array(count);
  const dummy = new THREE.Object3D();

  // Cluster pillow-lava lobes in overlapping mound banks hugging the trench shoulders
  const bankCount = 110;
  let pIdx = 0;
  for (let b = 0; b < bankCount && pIdx < count; b++) {
    const sBank = 0.360 + (b / (bankCount - 1)) * 0.205 + (rand() - 0.5) * 0.002;
    const rc = riftCenterAt(sBank);
    const side = b % 2 === 0 ? -1 : 1;
    const rBank = rc + side * (8.5 + rand() * 11.5);
    const f = getLevelFrame(sBank, track);
    const perBank = 8;

    for (let k = 0; k < perBank && pIdx < count; k++) {
      const dr = (rand() - 0.5) * 6.5;
      const dz = (rand() - 0.5) * 8.5;
      const rOff = rBank + dr;
      const sLocal = Math.max(0.352, Math.min(0.576, sBank + dz / track.TRACK_LENGTH));
      const samp = sampleTerrain(sLocal, rOff);

      const sx = 1.9 + rand() * 2.4;
      const sy = 1.2 + rand() * 1.4;
      const sz = 2.0 + rand() * 2.8;
      // Seat lobes firmly into the dark basalt lip (NOT floating in the middle of the lava!)
      const yRel = Math.min(-23.3 - sy * 0.55, samp.h + sy * 0.14);

      dummy.position.set(
        f.pos.x + f.right.x * rOff + f.tangent.x * dz,
        f.pos.y + yRel,
        f.pos.z + f.right.z * rOff + f.tangent.z * dz
      );
      dummy.rotation.set(
        (rand() - 0.5) * 0.32,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.32
      );
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      seeds[pIdx] = rand();
      pIdx++;
    }
  }

  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  return { geo, matrices };
}

/**
 * Generates interlocking hexagonal columnar basalt organ-pipe geometry & jagged obsidian shards.
 */
export function buildColumnarBasaltData(track, rand) {
  // Normalized vertical 6-sided basalt prism (y = 0 .. 1) with beveled flat fractured top
  const cyl = new THREE.CylinderGeometry(0.92, 1.0, 1.0, 6, 3, false);
  cyl.translate(0, 0.5, 0);
  const p = cyl.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    // Subtle fracture jitter on side edges & slightly slanted top basalt break
    const bevel = y > 0.96 ? 0.94 : 1.0;
    const slant = y > 0.96 ? (x * 0.03 + z * 0.02) : 0;
    p.setXYZ(i, x * bevel, Math.max(0, y + slant), z * bevel);
  }
  const colGeo = cyl.toNonIndexed(); // crisp flat hex facet normals!
  colGeo.computeVertexNormals();

  const colMatrices = [];
  const colHeat = [];
  const dummy = new THREE.Object3D();

  // ~82 terraced hexagonal organ-pipe clusters lining r = ±27 .. ±126 m
  const clusterCount = 82;
  for (let c = 0; c < clusterCount; c++) {
    const sCenter = 0.358 + (c / (clusterCount - 1)) * 0.210 + (rand() - 0.5) * 0.004;
    const side = c % 2 === 0 ? -1 : 1;
    const rCenter = side * (28.0 + Math.pow(rand(), 0.72) * 92.0);
    const baseHeight = 9.0 + rand() * 24.0 + Math.max(0, (Math.abs(rCenter) - 50.0) * 0.55);
    const colsInCluster = 14 + Math.floor(rand() * 14);
    const hexSpacing = 2.0 + rand() * 1.1;
    const heatBase = Math.max(0.15, 1.1 - (Math.abs(rCenter) - 24.0) / 72.0);
    const f = getLevelFrame(sCenter, track);

    for (let k = 0; k < colsInCluster; k++) {
      const ang = k * 2.39996 + rand() * 0.2;
      const rad = Math.sqrt(k) * hexSpacing * 0.85;
      const dr = Math.cos(ang) * rad;
      const dz = Math.sin(ang) * rad;
      const r = rCenter + dr;
      if (Math.abs(r) < 25.5) continue;

      const sLocal = Math.max(0.345, Math.min(0.585, sCenter + dz / track.TRACK_LENGTH));
      const samp = sampleTerrain(sLocal, r);
      const radialFalloff = Math.max(0.32, 1.0 - rad / (hexSpacing * 4.5));
      const h = baseHeight * radialFalloff * (0.62 + rand() * 0.72);
      const w = hexSpacing * (0.58 + rand() * 0.14);

      dummy.position.set(
        f.pos.x + f.right.x * r + f.tangent.x * dz,
        f.pos.y + samp.h - 2.6,
        f.pos.z + f.right.z * r + f.tangent.z * dz
      );
      dummy.rotation.set(
        (rand() - 0.5) * 0.12,
        Math.floor(rand() * 6) * (Math.PI / 3) + (rand() - 0.5) * 0.06,
        (rand() - 0.5) * 0.12 - side * (Math.abs(r) > 62 ? 0.08 : 0.0)
      );
      dummy.scale.set(w, h + 2.6, w);
      dummy.updateMatrix();
      colMatrices.push(dummy.matrix.clone());
      colHeat.push(heatBase * (0.75 + rand() * 0.5));
    }
  }
  colGeo.setAttribute('aHeatBase', new THREE.InstancedBufferAttribute(new Float32Array(colHeat), 1));

  // Sculpted jagged fractured basalt buttress spires embedded deep into cliff shoulders
  const shardBase = new THREE.CylinderGeometry(0.18, 1.0, 1.0, 8, 5, false);
  shardBase.translate(0, 0.5, 0);
  const sp = shardBase.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const ang = Math.atan2(z, x);
    const ridge = 0.78 + 0.38 * Math.sin(ang * 3.0 + y * 2.2) + 0.22 * (noise2D(ang * 2.0, y * 5.0) - 0.5);
    const bulge = 1.0 - Math.pow(y, 1.35) * 0.55;
    sp.setXYZ(i, x * ridge * bulge * 0.92, y, z * ridge * bulge * 1.25);
  }
  const shardGeo = shardBase.toNonIndexed();
  shardGeo.computeVertexNormals();

  const shardMatrices = [];
  const shardHeat = [];
  for (let i = 0; i < 165; i++) {
    const s = 0.356 + rand() * 0.214;
    const f = getLevelFrame(s, track);
    const side = rand() < 0.5 ? -1 : 1;
    // Keep strictly anchored into lower/mid escarpment bases (not floating midway up sheer wall!)
    const r = side * (48.0 + Math.pow(rand(), 1.25) * 78.0);
    const samp = sampleTerrain(s, r);
    const h = 24.0 + rand() * 48.0;
    const w = 3.8 + rand() * 6.5;

    dummy.position.set(
      f.pos.x + f.right.x * r,
      f.pos.y + samp.h - 14.0,
      f.pos.z + f.right.z * r
    );
    dummy.rotation.set(
      (rand() - 0.5) * 0.24,
      rand() * Math.PI * 2,
      side * (0.06 + rand() * 0.16)
    );
    dummy.scale.set(w, h + 14.0, w * (0.7 + rand() * 0.55));
    dummy.updateMatrix();
    shardMatrices.push(dummy.matrix.clone());
    shardHeat.push(Math.max(0.28, 0.95 - (Math.abs(r) - 44.0) / 100.0));
  }
  shardGeo.setAttribute('aHeatBase', new THREE.InstancedBufferAttribute(new Float32Array(shardHeat), 1));

  return { colGeo, colMatrices, shardGeo, shardMatrices };
}

/**
 * Helper to sculpt a tapered fluted black-smoker pipe with pagoda/beehive mineral flanges.
 */
function buildPipeSubGeo({
  height = 30,
  baseR = 3.2,
  topR = 1.05,
  flanges = 5,
  leanX = 0,
  leanZ = 0,
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0,
  seed = 1,
  rimHeat = 1.0
}) {
  const radSegs = 16;
  const hSegs = 28;
  const positions = [];
  const uvs = [];
  const normH = [];
  const rimAttr = [];
  const indices = [];

  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs; // 0 bottom .. 1 crown
    const taper = baseR * Math.pow(1.0 - v, 0.72) + topR * v;
    // Dramatic mineral pagoda beehive flanges jutting horizontally
    let flange = 0;
    for (let fl = 0; fl < flanges; fl++) {
      const fPos = 0.16 + (fl / Math.max(1, flanges - 0.5)) * 0.70;
      const dist = v - fPos;
      // Sharp overhanging flat underside, sloped upper mineral terrace
      if (dist > -0.025 && dist < 0.065) {
        const shape = dist < 0 ? (dist + 0.025) / 0.025 : 1.0 - dist / 0.065;
        flange += Math.pow(Math.max(0, shape), 0.7) * (0.48 + 0.25 * (1.0 - v)) * (0.8 + 0.35 * hash2D(fl, seed));
      }
    }
    // Slight flare at crown rim
    const crownFlare = smoothstep(0.90, 0.99, v) * 0.22 * topR;
    const cx = offsetX + leanX * Math.pow(v, 1.4);
    const cz = offsetZ + leanZ * Math.pow(v, 1.4);
    const cy = offsetY + v * height;

    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const ang = u * Math.PI * 2.0;
      // Vertical craggy mineral flutes & jagged crown lip
      const flute = Math.sin(ang * 5.0 + seed * 3.1) * 0.14 + Math.cos(ang * 9.0 - v * 6.0 + seed) * 0.09;
      const crag = (noise2D(Math.cos(ang) * 2.2 + seed, v * 8.0 + Math.sin(ang) * 2.2) - 0.5) * 0.28;
      const r = Math.max(0.25, taper * (1.0 + flute + crag) + flange * baseR * 0.42 + crownFlare);
      const lipJagged = v > 0.95 ? (noise2D(ang * 2.4, seed * 7.1) - 0.45) * 1.15 : 0;

      positions.push(cx + Math.cos(ang) * r, cy + lipJagged, cz + Math.sin(ang) * r);
      uvs.push(u, v);
      normH.push(v);
      rimAttr.push(rimHeat);
    }
  }

  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * (radSegs + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (radSegs + 1) + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Dark recessed throat cap sitting down inside the rim
  const crownCenterIdx = positions.length / 3;
  positions.push(offsetX + leanX, offsetY + height - 0.95, offsetZ + leanZ);
  uvs.push(0.5, 1.0);
  normH.push(1.0);
  rimAttr.push(rimHeat * 1.35);
  const topRingStart = hSegs * (radSegs + 1);
  for (let ix = 0; ix < radSegs; ix++) {
    indices.push(topRingStart + ix, crownCenterIdx, topRingStart + ix + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aNormH', new THREE.Float32BufferAttribute(normH, 1));
  geo.setAttribute('aRimHeat', new THREE.Float32BufferAttribute(rimAttr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a talus mound apron that blends each chimney base organically into the seafloor.
 */
function buildTalusGeo(radius = 7.5, height = 5.5, seed = 1) {
  const geo = new THREE.ConeGeometry(radius, height, 14, 3);
  geo.translate(0, height * 0.5 - 1.8, 0);
  const p = geo.attributes.position;
  const nh = new Float32Array(p.count);
  const rh = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = noise2D(x * 0.4 + seed, z * 0.4 - seed);
    p.setXYZ(i, x * (0.85 + n * 0.35), y + (n - 0.5) * 0.9, z * (0.85 + n * 0.35));
    nh[i] = Math.max(0, Math.min(0.25, (y + 1.8) / height * 0.22));
    rh[i] = 0.65;
  }
  geo.setAttribute('aNormH', new THREE.BufferAttribute(nh, 1));
  geo.setAttribute('aRimHeat', new THREE.BufferAttribute(rh, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates 3 distinct sculptural hydrothermal chimney archetypes + places 54 towering
 * black smokers (15 - 56 m tall) strictly >= 28 m from track centerline!
 */
export function buildChimneys(track, rand) {
  // Archetype 0: Grand Cathedral Spire (height ~38 m baseline, scaled to 34-56 m)
  const arch0 = mergeGeometries([
    buildTalusGeo(8.2, 6.2, 11),
    buildPipeSubGeo({ height: 38, baseR: 4.3, topR: 1.55, flanges: 7, seed: 1, rimHeat: 1.15 }),
    buildPipeSubGeo({ height: 24, baseR: 2.3, topR: 0.92, flanges: 4, leanX: -1.6, leanZ: 1.1, offsetX: -2.4, offsetZ: 1.8, seed: 2, rimHeat: 1.0 }),
    buildPipeSubGeo({ height: 17, baseR: 1.9, topR: 0.78, flanges: 3, leanX: 1.4, leanZ: -0.9, offsetX: 2.6, offsetZ: -1.4, seed: 3, rimHeat: 0.95 })
  ]);
  const arch0Vents = [
    { x: 0, y: 37.6, z: 0, r: 1.45 },
    { x: -4.0, y: 23.6, z: 2.9, r: 0.85 },
    { x: 4.0, y: 16.6, z: -2.3, r: 0.72 }
  ];

  // Archetype 1: Beehive Sulfide Mound Tower (height ~26 m baseline)
  const arch1 = mergeGeometries([
    buildTalusGeo(7.5, 5.2, 21),
    buildPipeSubGeo({ height: 26, baseR: 4.8, topR: 1.85, flanges: 8, seed: 5, rimHeat: 1.2 }),
    buildPipeSubGeo({ height: 15, baseR: 2.2, topR: 0.9, flanges: 4, offsetX: 3.1, offsetZ: 2.0, leanX: 0.8, seed: 6, rimHeat: 1.05 })
  ]);
  const arch1Vents = [
    { x: 0, y: 25.5, z: 0, r: 1.72 },
    { x: 3.9, y: 14.6, z: 2.0, r: 0.82 }
  ];

  // Archetype 2: Clustered Black-Smoker Needles (height ~30 m baseline)
  const arch2 = mergeGeometries([
    buildTalusGeo(6.4, 4.6, 31),
    buildPipeSubGeo({ height: 30, baseR: 2.8, topR: 0.95, flanges: 5, leanX: 0.9, leanZ: -0.5, seed: 8, rimHeat: 1.1 }),
    buildPipeSubGeo({ height: 22, baseR: 2.2, topR: 0.82, flanges: 4, leanX: -1.8, leanZ: 0.9, offsetX: -1.9, offsetZ: 1.5, seed: 9, rimHeat: 1.0 }),
    buildPipeSubGeo({ height: 18, baseR: 1.8, topR: 0.72, flanges: 3, leanX: 1.2, leanZ: 1.4, offsetX: 1.6, offsetZ: 1.9, seed: 10, rimHeat: 0.95 })
  ]);
  const arch2Vents = [
    { x: 0.9, y: 29.6, z: -0.5, r: 0.92 },
    { x: -3.7, y: 21.6, z: 2.4, r: 0.78 },
    { x: 2.8, y: 17.6, z: 3.3, r: 0.68 }
  ];

  const archetypes = [
    { geo: arch0, baseH: 38, vents: arch0Vents },
    { geo: arch1, baseH: 26, vents: arch1Vents },
    { geo: arch2, baseH: 30, vents: arch2Vents }
  ];

  // Hand-directed hero chimneys framing t = 17.5, 20.5, 23.5 + mainVent anchor!
  const specs = [
    // t = 17.5 (s = 0.3924) hero frame
    { s: 0.400, r: -33, arch: 0, h: 48, hero: false },
    { s: 0.405, r: +37, arch: 0, h: 52, hero: false },
    { s: 0.413, r: -44, arch: 2, h: 39, hero: false },
    // t = 20.5 (s = 0.4594) HERO mainVent cathedral!
    { s: 0.464, r: -34, arch: 0, h: 55, hero: true },
    { s: 0.471, r: +39, arch: 0, h: 51, hero: false },
    { s: 0.478, r: -48, arch: 1, h: 34, hero: false },
    // t = 23.5 (s = 0.5265) hero frame
    { s: 0.531, r: -33, arch: 0, h: 53, hero: false },
    { s: 0.536, r: +36, arch: 2, h: 44, hero: false },
    { s: 0.543, r: +47, arch: 0, h: 55, hero: false }
  ];

  // Fill remaining 45 chimneys across s = 0.365 .. 0.562 -> 54 total towering black smokers!
  const minDistSq = 14.5 * 14.5;
  const placedXZ = [];
  for (const sp of specs) {
    const f = getLevelFrame(sp.s, track);
    placedXZ.push({ x: f.pos.x + f.right.x * sp.r, z: f.pos.z + f.right.z * sp.r });
  }

  let attempts = 0;
  while (specs.length < 54 && attempts < 800) {
    attempts++;
    const s = 0.365 + rand() * 0.197;
    const side = rand() < 0.5 ? -1 : 1;
    // Stay >= 29 m clear of track centerline so widest flange edge clears >= 23 m cleanly
    const absR = 29.5 + Math.pow(rand(), 0.78) * 62.0;
    const r = side * absR;
    const f = getLevelFrame(s, track);
    const wx = f.pos.x + f.right.x * r;
    const wz = f.pos.z + f.right.z * r;

    let ok = true;
    for (const p of placedXZ) {
      const dx = wx - p.x;
      const dz = wz - p.z;
      if (dx * dx + dz * dz < minDistSq) { ok = false; break; }
    }
    if (!ok) continue;

    placedXZ.push({ x: wx, z: wz });
    const arch = Math.floor(rand() * 3);
    const h = arch === 0
      ? 32.0 + rand() * 24.0
      : arch === 1
        ? 15.5 + rand() * 19.5
        : 18.0 + rand() * 26.0;
    specs.push({ s, r, arch, h, hero: false });
  }

  const placed = [];
  const allVents = [];
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  let mainVentPos = new THREE.Vector3();
  let mainVentSeed = 0;

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const archDef = archetypes[sp.arch];
    const f = getLevelFrame(sp.s, track);
    const samp = sampleTerrain(sp.s, sp.r);

    // Seat firmly into the basalt floor so zero float even on sloped rift terraces
    const baseY = f.pos.y + Math.min(-24.0, samp.h) - 1.2;
    const wx = f.pos.x + f.right.x * sp.r;
    const wz = f.pos.z + f.right.z * sp.r;
    const rotY = rand() * Math.PI * 2;
    const sy = sp.h / archDef.baseH;
    const sx = (0.82 + rand() * 0.34) * (0.72 + sy * 0.28);

    pos.set(wx, baseY, wz);
    quat.setFromAxisAngle(WORLD_UP, rotY);
    scale.set(sx, sy, sx);

    const matrix = new THREE.Matrix4().compose(pos, quat, scale);
    const seed = rand();

    // Transform local vent throats to exact world coordinates for glow discs & smoke plumes
    for (let v = 0; v < archDef.vents.length; v++) {
      const lv = archDef.vents[v];
      const worldVent = new THREE.Vector3(lv.x, lv.y, lv.z).applyMatrix4(matrix);
      allVents.push({
        pos: worldVent,
        radius: lv.r * sx,
        isPrimary: v === 0,
        chimneyH: sp.h,
        seed: seed + v * 0.37,
        hero: sp.hero && v === 0
      });
      if (sp.hero && v === 0) {
        mainVentPos.copy(worldVent);
        mainVentSeed = seed;
      }
    }

    placed.push({
      arch: sp.arch,
      matrix,
      basePos: pos.clone(),
      radius: 4.5 * sx,
      height: sp.h,
      s: sp.s,
      r: sp.r,
      seed,
      hero: sp.hero
    });
  }

  return {
    archetypes,
    placed,
    allVents,
    mainVentPos,
    mainVentSeed
  };
}

/**
 * Generates curved white chitin stalks & feathery scarlet gill plumes for giant Riftia tube worms.
 */
export function buildTubeWormData(chimneyData, track, rand) {
  // Curved organic stalk tube (0 .. ~2.05 m)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.10, 0.72, 0.05),
    new THREE.Vector3(-0.08, 1.42, -0.04),
    new THREE.Vector3(0.02, 2.04, 0.02)
  ]);
  const stalkGeo = new THREE.TubeGeometry(curve, 10, 0.145, 7, false);
  // Gently taper lower stalk slightly thinner than collar
  const sp = stalkGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const y = sp.getY(i);
    const t = Math.max(0, Math.min(1, y / 2.04));
    const taper = 0.62 + t * 0.48;
    const cx = curve.getPointAt(t).x;
    const cz = curve.getPointAt(t).z;
    sp.setXYZ(i, cx + (sp.getX(i) - cx) * taper, y, cz + (sp.getZ(i) - cz) * taper);
  }
  stalkGeo.computeVertexNormals();

  // Vivid crimson feathery gill plume tip (crossed flared petal fins sitting at stalk crown)
  const pPos = [];
  const pNorm = [];
  const pIdx = [];
  let pv = 0;
  const blades = 5;
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2.0;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const nx = -dz;
    const nz = dx;
    const h0 = 1.98;
    const h1 = 2.86;
    const w0 = 0.12;
    const w1 = 0.28;
    pPos.push(
      0.02 + dx * 0.05 - nx * w0, h0, 0.02 + dz * 0.05 - nz * w0,
      0.02 + dx * 0.05 + nx * w0, h0, 0.02 + dz * 0.05 + nz * w0,
      0.02 + dx * 0.24 - nx * w1, h1 - 0.12, 0.02 + dz * 0.24 - nz * w1,
      0.02 + dx * 0.24 + nx * w1, h1 - 0.12, 0.02 + dz * 0.24 + nz * w1,
      0.02 + dx * 0.10, h1 + 0.08, 0.02 + dz * 0.10
    );
    for (let k = 0; k < 5; k++) pNorm.push(dx * 0.65, 0.72, dz * 0.65);
    pIdx.push(pv, pv + 1, pv + 2, pv + 1, pv + 3, pv + 2, pv + 2, pv + 3, pv + 4);
    pv += 5;
  }
  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  plumeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(pNorm, 3));
  plumeGeo.setIndex(pIdx);

  // Cluster ~1,800 giant tube worms around chimney bases, warm lower flanges, and fissure lips!
  const matrices = [];
  const seeds = [];
  const dummy = new THREE.Object3D();

  // Around chimney bases (warm talus aprons!)
  for (const ch of chimneyData.placed) {
    const bouquetCount = ch.hero ? 58 : 26 + Math.floor(rand() * 14);
    for (let w = 0; w < bouquetCount; w++) {
      const ang = rand() * Math.PI * 2;
      const dist = ch.radius * (0.85 + rand() * 0.85);
      const wx = ch.basePos.x + Math.cos(ang) * dist;
      const wz = ch.basePos.z + Math.sin(ang) * dist;
      const wy = ch.basePos.y + 0.7 + rand() * 2.2;
      // Tilt gracefully outward in radiating Riftia bouquet
      dummy.position.set(wx, wy, wz);
      dummy.rotation.set(
        Math.sin(ang) * (0.28 + rand() * 0.42),
        rand() * Math.PI * 2,
        -Math.cos(ang) * (0.28 + rand() * 0.42)
      );
      const sc = 0.85 + rand() * 1.15;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.5), sc);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      seeds.push(rand());
    }
  }

  // Plus warm fissure-edge Riftia colonies flanking the magma trench (visible right out the glass train!)
  for (let cl = 0; cl < 28; cl++) {
    const s = 0.368 + (cl / 27) * 0.188;
    const side = cl % 2 === 0 ? -1 : 1;
    const rc = riftCenterAt(s);
    const r = rc + side * (11.5 + rand() * 11.5);
    const f = getLevelFrame(s, track);
    const samp = sampleTerrain(s, r);
    const bx = f.pos.x + f.right.x * r;
    const bz = f.pos.z + f.right.z * r;
    const by = f.pos.y + Math.min(-24.2, samp.h) - 0.1;

    const perPatch = 10 + Math.floor(rand() * 8);
    for (let w = 0; w < perPatch; w++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * 2.2;
      dummy.position.set(bx + Math.cos(ang) * dist, by, bz + Math.sin(ang) * dist);
      dummy.rotation.set(
        (rand() - 0.5) * 0.55,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.55
      );
      const sc = 0.78 + rand() * 0.95;
      dummy.scale.set(sc, sc * (0.82 + rand() * 0.48), sc);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      seeds.push(rand());
    }
  }

  const seedAttr = new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1);
  stalkGeo.setAttribute('aSeed', seedAttr);
  plumeGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1));

  return { stalkGeo, plumeGeo, matrices };
}

/**
 * Generates instanced billowing volumetric smoke plume data emitting from every chimney vent.
 */
export function buildPlumeGeometry(allVents, rand) {
  const puffs = [];
  for (const v of allVents) {
    const count = v.isPrimary ? (v.hero ? 48 : 34) : 14;
    const maxRise = v.isPrimary ? (v.hero ? 84.0 : 48.0 + rand() * 34.0) : 24.0 + rand() * 18.0;
    const baseScale = v.radius * (v.isPrimary ? 2.75 : 2.35);
    const speed = (v.isPrimary ? 0.11 : 0.135) + rand() * 0.04;
    // Deep-sea thermal plume drift gently to +X/+Z with individual variation
    const driftX = 12.0 + rand() * 14.0;
    const driftZ = 7.0 + (rand() - 0.35) * 12.0;

    for (let i = 0; i < count; i++) {
      puffs.push({
        ox: v.pos.x + (rand() - 0.5) * v.radius * 0.45,
        oy: v.pos.y - 0.6,
        oz: v.pos.z + (rand() - 0.5) * v.radius * 0.45,
        phase: (i / count + rand() * 0.06) % 1.0,
        speed: speed * (0.9 + rand() * 0.2),
        maxRise: maxRise * (0.85 + rand() * 0.3),
        baseScale: baseScale * (0.85 + rand() * 0.35),
        driftX: driftX + (rand() - 0.5) * 5.0,
        driftZ: driftZ + (rand() - 0.5) * 5.0
      });
    }
  }

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseQuad.index;
  geo.attributes.position = baseQuad.attributes.position;
  geo.attributes.uv = baseQuad.attributes.uv;
  geo.instanceCount = puffs.length;

  const origins = new Float32Array(puffs.length * 3);
  const params = new Float32Array(puffs.length * 4);
  const drifts = new Float32Array(puffs.length * 2);

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    origins[i * 3] = p.ox;
    origins[i * 3 + 1] = p.oy;
    origins[i * 3 + 2] = p.oz;

    params[i * 4] = p.phase;
    params[i * 4 + 1] = p.speed;
    params[i * 4 + 2] = p.maxRise;
    params[i * 4 + 3] = p.baseScale;

    drifts[i * 2] = p.driftX;
    drifts[i * 2 + 1] = p.driftZ;
  }

  geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
  geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
  geo.setAttribute('aDrift', new THREE.InstancedBufferAttribute(drifts, 2));
  return geo;
}

/**
 * Generates rising thermal bubbles & glowing volcanic ember spark Points geometries.
 */
export function buildParticleData(allVents, track, rand) {
  // Thermal bubbles streaming from warm vents and fissure flanks (~1,800)
  const bCount = 1800;
  const bPos = new Float32Array(bCount * 3);
  const bParams = new Float32Array(bCount * 4);
  for (let i = 0; i < bCount; i++) {
    let x, y, z, riseH, sz;
    if (i < bCount * 0.62) {
      const v = allVents[Math.floor(rand() * allVents.length)];
      const ang = rand() * Math.PI * 2;
      const rad = rand() * v.radius * 2.2;
      x = v.pos.x + Math.cos(ang) * rad;
      y = v.pos.y - rand() * v.chimneyH * 0.7;
      z = v.pos.z + Math.sin(ang) * rad;
      riseH = 26.0 + rand() * 38.0;
      sz = 0.25 + rand() * 0.48;
    } else {
      const s = 0.360 + rand() * 0.205;
      const f = getLevelFrame(s, track);
      const rc = riftCenterAt(s);
      const r = rc + (rand() - 0.5) * 34.0;
      x = f.pos.x + f.right.x * r;
      y = f.pos.y - 29.0 + rand() * 5.0;
      z = f.pos.z + f.right.z * r;
      riseH = 28.0 + rand() * 34.0;
      sz = 0.22 + rand() * 0.40;
    }
    bPos[i * 3] = x;
    bPos[i * 3 + 1] = y;
    bPos[i * 3 + 2] = z;
    bParams[i * 4] = rand();
    bParams[i * 4 + 1] = 0.14 + rand() * 0.16;
    bParams[i * 4 + 2] = riseH;
    bParams[i * 4 + 3] = sz;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aParams', new THREE.BufferAttribute(bParams, 4));

  // Incandescent volcanic embers / glowing ash rising from magma fissures & smoker throats (~2,800)
  const eCount = 2800;
  const ePos = new Float32Array(eCount * 3);
  const eParams = new Float32Array(eCount * 4);
  for (let i = 0; i < eCount; i++) {
    let x, y, z, riseH, sz;
    if (i < eCount * 0.45) {
      const v = allVents[Math.floor(rand() * allVents.length)];
      const ang = rand() * Math.PI * 2;
      const rad = rand() * v.radius * 1.1;
      x = v.pos.x + Math.cos(ang) * rad;
      y = v.pos.y;
      z = v.pos.z + Math.sin(ang) * rad;
      riseH = 38.0 + rand() * 52.0;
      sz = 0.28 + rand() * 0.56;
    } else {
      const s = 0.360 + rand() * 0.205;
      const f = getLevelFrame(s, track);
      const rc = riftCenterAt(s);
      // Keep sparks mostly sweeping outside tunnel sides & rising out of glowing rift floor
      const r = rc + (rand() < 0.35 ? (rand() - 0.5) * 14.0 : (rand() < 0.5 ? -1 : 1) * (10.5 + rand() * 32.0));
      x = f.pos.x + f.right.x * r;
      y = f.pos.y - 30.5 + rand() * 6.0;
      z = f.pos.z + f.right.z * r;
      riseH = 34.0 + rand() * 48.0;
      sz = 0.24 + rand() * 0.52;
    }
    ePos[i * 3] = x;
    ePos[i * 3 + 1] = y;
    ePos[i * 3 + 2] = z;
    eParams[i * 4] = rand();
    eParams[i * 4 + 1] = 0.08 + rand() * 0.14;
    eParams[i * 4 + 2] = riseH;
    eParams[i * 4 + 3] = sz;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  sparkGeo.setAttribute('aParams', new THREE.BufferAttribute(eParams, 4));

  return { bubbleGeo, sparkGeo };
}
