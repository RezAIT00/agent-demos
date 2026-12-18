import * as THREE from 'three';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Fast deterministic integer hash -> [0, 1)
export function hash2(ix, iy, seed = 0) {
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise2(x, y, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function fbm2(x, y, seed = 0, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2(x * freq, y * freq, seed + i * 197);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

export function ridged2(x, y, seed = 0, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2(x * freq, y * freq, seed + i * 313);
    const r = 1 - Math.abs(n * 2 - 1);
    val += amp * r * r;
    norm += amp;
    amp *= 0.52;
    freq *= 2.07;
  }
  return val / norm;
}

export function randRange(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

// Precomputed track centerline polyline for exact spatial clearance tests
export function createTrackChecker(track, sMin = 0.45, sMax = 0.90, samples = 900) {
  const pts = [];
  const frames = [];
  for (let i = 0; i <= samples; i++) {
    const s = lerp(sMin, sMax, i / samples);
    const f = track.getFrame(s);
    pts.push(f.pos);
    frames.push(f);
  }

  function minDistSq(p) {
    let best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const dz = p.z - q.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) best = d2;
    }
    return best;
  }

  function minDist(p) {
    return Math.sqrt(minDistSq(p));
  }

  // Exact distance to polyline segments near closest sample
  function closestInfo(p) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      const dz = p.z - q.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    let segBest = bestD2;
    const tmp = new THREE.Vector3();
    for (let k = Math.max(0, bestIdx - 2); k < Math.min(pts.length - 1, bestIdx + 2); k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const ab2 = abx * abx + aby * aby + abz * abz || 1e-6;
      const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / ab2, 0, 1);
      tmp.set(a.x + abx * t, a.y + aby * t, a.z + abz * t);
      const d2 = p.distanceToSquared(tmp);
      if (d2 < segBest) segBest = d2;
    }
    return { dist: Math.sqrt(segBest), frame: frames[bestIdx] };
  }

  // Check if a segment a->b stays strictly >= minClear from track
  function segmentMinDist(a, b, steps = 16) {
    let best = Infinity;
    const tmp = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      tmp.lerpVectors(a, b, i / steps);
      const d = closestInfo(tmp).dist;
      if (d < best) best = d;
    }
    return best;
  }

  // Trench wall profile envelope: returns half-width from track centerline and floor depth below track
  // Zone 4 (0.56..0.74) is cathedral trench; Zone 5 (0.74..0.805) opens into caldera amphitheater for caissons.
  function canyonEnvelope(s) {
    // Entry flare coming out of Zone 3 vents (0.54..0.57)
    const entryFlare = 1 - smoothstep(0.535, 0.578, s);
    // Hero Leviathan cathedral pocket (wide vault for 260 m coiled creature)
    const leviathanPocket = Math.exp(-Math.pow((s - 0.642) / 0.048, 2));
    // Exit amphitheater opening for helical ascent tower & anchor caissons
    const exitOpen = smoothstep(0.715, 0.785, s);
    // Taper height softly at both outer edges so zero hard seam exists
    const edgeFade = smoothstep(0.532, 0.562, s) * (1 - smoothstep(0.790, 0.816, s));

    const baseHalfW = 54 + 16 * leviathanPocket + 62 * entryFlare + 74 * exitOpen;
    const floorDrop = 46 + 18 * leviathanPocket + 14 * entryFlare + 32 * exitOpen; // below track centerline (m)
    // Wall top target in world Y (soars high in Zone 4, steps down cleanly in Zone 5 well below Y = 0)
    const worldWallTop = lerp(-158, -198, smoothstep(0.69, 0.77, s)) - 34 * exitOpen;

    return {
      baseHalfW,
      floorDrop,
      worldWallTop,
      edgeFade,
      leviathanPocket,
      exitOpen,
      entryFlare
    };
  }

  // Shared deterministic floor Y (relative to track frame upOffset) at (s, rightOffset)
  // Guaranteed strictly <= -36 m below track centerline near center and matches canyon.js terrain.
  function floorUpOffset(s, rightOffset) {
    const env = canyonEnvelope(s);
    const absR = Math.abs(rightOffset);
    const sideSign = rightOffset >= 0 ? 1 : -1;
    const wNoise = (fbm2(s * 34, sideSign * 3.7 + 1.1, 401, 3) - 0.5) * 14;
    const innerHalfW = env.baseHalfW + wNoise;
    const uWall = clamp((absR - innerHalfW * 0.42) / (innerHalfW * 0.62), 0, 1);
    const shelf = Math.pow(uWall, 2.2) * 26;
    const f = track.getFrame(s);
    const floorNoise = (fbm2(s * 55, rightOffset * 0.035, 911, 3) - 0.5) * 10;
    const ridgeNoise = ridged2(s * 42, rightOffset * 0.025, 1307, 3) * 8;
    const base = -env.floorDrop + floorNoise + ridgeNoise * 0.6 + shelf;
    // Keep strictly below -34 m for the central corridor
    if (absR < 38) {
      return Math.min(base, -34);
    }
    return Math.min(base, f.pos.y < -150 ? -10 : -28);
  }

  return { pts, frames, minDistSq, minDist, closestInfo, segmentMinDist, canyonEnvelope, floorUpOffset };
}

// Compute quaternion rotating +Y axis to align with target direction vector
export function quatFromUp(dir) {
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  q.setFromUnitVectors(up, dir.clone().normalize());
  return q;
}

// Build a world-space point using track frame plus vertical world offset option
export function framePoint(f, rightOffset, upOffset, forwardOffset = 0) {
  return f.pos.clone()
    .addScaledVector(f.right, rightOffset)
    .addScaledVector(f.up, upOffset)
    .addScaledVector(f.tangent, forwardOffset);
}
