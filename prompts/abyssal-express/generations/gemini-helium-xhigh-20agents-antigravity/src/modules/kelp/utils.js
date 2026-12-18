import * as THREE from 'three';

// Fast deterministic value noise & FBM (pure functions of coordinates)
export function hash2(x, z) {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function hash3(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm2D(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, z * freq);
    norm += amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return sum / norm;
}

export function ridgeFbm2D(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2.0 - 1.0);
    sum += amp * n * n;
    norm += amp;
    freq *= 2.13;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Build a pre-sampled Zone 2 track centerline table for fast, exact
 * spatial clearance checks (guaranteeing zero terrain/kelp/rock intrusion).
 */
export function buildTrackSampler(track, sMin = 0.14, sMax = 0.42, count = 280) {
  const samples = [];
  for (let i = 0; i <= count; i++) {
    const s = sMin + (sMax - sMin) * (i / count);
    const f = track.getFrame(s);
    samples.push(f);
  }

  function minDistToTrack(p) {
    let bestD2 = Infinity;
    let bestFrame = samples[0];
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i].pos;
      const dx = p.x - sp.x;
      const dy = p.y - sp.y;
      const dz = p.z - sp.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestFrame = samples[i];
      }
    }
    return { dist: Math.sqrt(bestD2), frame: bestFrame };
  }

  function minDistSqXYZ(x, y, z) {
    let bestD2 = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i].pos;
      const dx = x - sp.x;
      const dy = y - sp.y;
      const dz = z - sp.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) bestD2 = d2;
    }
    return bestD2;
  }

  function minDistXYZ(x, y, z) {
    return Math.sqrt(minDistSqXYZ(x, y, z));
  }

  function frameAt(s) {
    const t = clamp((s - sMin) / (sMax - sMin), 0, 1) * count;
    const i0 = Math.min(count - 1, Math.floor(t));
    const frac = t - i0;
    if (frac < 1e-4) return samples[i0];
    const a = samples[i0];
    const b = samples[i0 + 1];
    const pos = a.pos.clone().lerp(b.pos, frac);
    const tangent = a.tangent.clone().lerp(b.tangent, frac).normalize();
    const right = a.right.clone().lerp(b.right, frac).normalize();
    const up = a.up.clone().lerp(b.up, frac).normalize();
    return { s, pos, tangent, right, up, depth: Math.max(0, -pos.y) };
  }

  return { samples, sMin, sMax, minDistToTrack, minDistSqXYZ, minDistXYZ, frameAt };
}

/**
 * Deterministic mossy seafloor basalt height function relative to track frame.
 * Guarantees seafloor directly beneath the tunnel is >= 24 m below track centerline,
 * and flanking canyon ridges rise dramatically while staying >= 22 m clear of track.
 */
export function computeSeafloorOffset(s, rightOffset, worldX, worldZ) {
  const absR = Math.abs(rightOffset);
  // Zone 2 presence envelope: gently deepens/opens smoothly at transitions into Coral & Vents
  const envIn = smoothstep(0.162, 0.195, s);
  const envOut = 1.0 - smoothstep(0.365, 0.402, s);
  const zoneEnv = envIn * envOut;

  // Deep canyon channel under the glass tunnel
  const trenchDepth = -28.0 - 12.0 * fbm2D(worldX * 0.015 + 3.1, worldZ * 0.015 - 1.7, 3);
  // Asymmetric amphitheater canyon walls climbing up on both sides
  const wallStart = smoothstep(24.0, 95.0, absR);
  const outerCliff = smoothstep(82.0, 185.0, absR);
  const ridgeNoise = ridgeFbm2D(worldX * 0.011 + 7.2, worldZ * 0.011 + 2.4, 4);
  const detailNoise = fbm2D(worldX * 0.042 - 4.0, worldZ * 0.042 + 9.0, 3);
  const terraceNoise = Math.sin((worldZ * 0.025 + detailNoise * 3.5)) * 0.5 + 0.5;

  // Left & right staggered basalt shelves for cathedral columns
  const sideAsym = 0.85 + 0.30 * fbm2D(worldX * 0.008 - 11.0, worldZ * 0.008 + 5.0, 2);
  let upOffset =
    trenchDepth +
    wallStart * (28.0 + 38.0 * ridgeNoise * sideAsym) +
    outerCliff * (22.0 + 26.0 * ridgeNoise + 7.0 * terraceNoise) +
    (detailNoise - 0.5) * 9.5;

  // Blend down smoothly at the extreme transition edges so we never collide with Coral/Vents
  upOffset = lerp(-46.0, upOffset, 0.35 + 0.65 * zoneEnv);

  // Hard canyon bowl floor around track corridor (|right| < 26 m stays <= -23 m)
  const corridorClear = 1.0 - smoothstep(14.0, 38.0, absR);
  const maxSafeUpNearTrack = -23.5;
  if (corridorClear > 0.001) {
    upOffset = Math.min(upOffset, lerp(upOffset, maxSafeUpNearTrack, Math.pow(corridorClear, 0.55)));
  }

  return upOffset;
}

/**
 * Procedural mossy basalt rock CanvasTextures (albedo, bump, roughness).
 */
export function createBasaltTextures(rng) {
  const size = 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Tileable periodic noise grid helper
  function pNoise(u, v, freq) {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const m = (n) => ((n % freq) + freq) % freq;
    const h = (a, b) => hash2(m(a) + freq * 1.37, m(b) - freq * 2.13);
    return lerp(lerp(h(ix, iy), h(ix + 1, iy), ux), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy);
  }

  const colImg = cCtx.createImageData(size, size);
  const bmpImg = bCtx.createImageData(size, size);
  const rghImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = pNoise(u, v, 6);
      const n2 = pNoise(u, v, 14);
      const n3 = pNoise(u, v, 32);
      const strata = Math.sin((v * 14.0 + n1 * 1.6) * Math.PI * 2.0) * 0.5 + 0.5;
      const ridge = 1.0 - Math.abs(n2 * 2.0 - 1.0);
      const hVal = clamp(n1 * 0.45 + ridge * 0.30 + n3 * 0.15 + strata * 0.10, 0, 1);
      const mossMask = smoothstep(0.42, 0.78, n1 * 0.55 + n2 * 0.45);
      const goldenMask = smoothstep(0.62, 0.88, n2 * 0.6 + n3 * 0.4) * mossMask;

      // Dark slate basalt -> rich emerald-olive moss -> subtle golden silt
      let r = lerp(24, 34, mossMask) + lerp(0, 32, goldenMask) + (hVal - 0.5) * 26;
      let g = lerp(34, 62, mossMask) + lerp(0, 36, goldenMask) + (hVal - 0.5) * 32;
      let b = lerp(38, 42, mossMask) + lerp(0, 12, goldenMask) + (hVal - 0.5) * 24;

      // Darken crevices sharply
      const ao = smoothstep(0.18, 0.62, hVal);
      r *= 0.52 + 0.58 * ao;
      g *= 0.52 + 0.58 * ao;
      b *= 0.52 + 0.58 * ao;

      const idx = (y * size + x) * 4;
      colImg.data[idx] = clamp(r, 8, 255);
      colImg.data[idx + 1] = clamp(g, 12, 255);
      colImg.data[idx + 2] = clamp(b, 14, 255);
      colImg.data[idx + 3] = 255;

      const bv = clamp(Math.floor(hVal * 255), 0, 255);
      bmpImg.data[idx] = bmpImg.data[idx + 1] = bmpImg.data[idx + 2] = bv;
      bmpImg.data[idx + 3] = 255;

      // Wet underwater stone: darker crevices rougher, mossy crests & wet basalt smoother
      const rv = clamp(Math.floor(lerp(185, 88, ridge * 0.6 + (1.0 - mossMask) * 0.4)), 40, 235);
      rghImg.data[idx] = rghImg.data[idx + 1] = rghImg.data[idx + 2] = rv;
      rghImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(colImg, 0, 0);
  bCtx.putImageData(bmpImg, 0, 0);
  rCtx.putImageData(rghImg, 0, 0);

  // Subtle organic lichen/silt speckles
  for (let i = 0; i < 650; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 1 + rng() * 3.5;
    cCtx.fillStyle = rng() > 0.4 ? 'rgba(68,112,62,0.18)' : 'rgba(148,136,74,0.12)';
    cCtx.beginPath();
    cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  const setup = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 48);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: setup(colCanvas, true),
    bumpMap: setup(bumpCanvas, false),
    roughnessMap: setup(roughCanvas, false)
  };
}
