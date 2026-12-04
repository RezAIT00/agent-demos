// ---------------------------------------------------------------------------
// util.js — math helpers, seeded randomness, noise and keyframe tracks.
// Nothing here may use unseeded randomness, and posing a frame never reads the wall clock.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const smoother = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
const easeIn = (t) => Math.pow(clamp(t), 3);
const vlerp = (a, b, t) => V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));

// Deterministic PRNG (mulberry32).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  const r = mulberry32(seed);
  const api = {
    f: r,
    range: (a, b) => a + (b - a) * r(),
    int: (a, b) => Math.floor(a + (b - a + 1) * r()),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    chance: (p) => r() < p,
    gauss: () => {
      const u = Math.max(1e-9, r());
      const v = r();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
    },
    sphere: () => {
      const z = r() * 2 - 1;
      const a = r() * TAU;
      const s = Math.sqrt(1 - z * z);
      return V3(s * Math.cos(a), z, s * Math.sin(a));
    },
    sign: () => (r() < 0.5 ? -1 : 1),
  };
  return api;
}

// Integer hash -> [0,1)
function hashI(n, seed = 0) {
  let h = (Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth 1D value noise in [-1, 1].
function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return lerp(hashI(i, seed) * 2 - 1, hashI(i + 1, seed) * 2 - 1, u);
}

function fbm1(x, seed = 0, oct = 3) {
  let s = 0, a = 0.5, f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * noise1(x * f, seed + o * 17);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

// Keyframed vector track with Catmull-Rom (non-uniform) interpolation.
// keys: [[t, x, y, z], ...]
function track3(keys) {
  const n = keys.length;
  return (t, out) => {
    out = out || V3();
    if (t <= keys[0][0]) return out.set(keys[0][1], keys[0][2], keys[0][3]);
    if (t >= keys[n - 1][0]) return out.set(keys[n - 1][1], keys[n - 1][2], keys[n - 1][3]);
    let i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const dt = k2[0] - k1[0];
    const u = (t - k1[0]) / dt;
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const comp = (c) => {
      const m1 = k2[0] === k0[0] ? 0 : (k2[c] - k0[c]) / (k2[0] - k0[0]);
      const m2 = k3[0] === k1[0] ? 0 : (k3[c] - k1[c]) / (k3[0] - k1[0]);
      return h00 * k1[c] + h10 * dt * m1 + h01 * k2[c] + h11 * dt * m2;
    };
    return out.set(comp(1), comp(2), comp(3));
  };
}

function track1(keys) {
  const t3 = track3(keys.map((k) => [k[0], k[1], 0, 0]));
  const tmp = V3();
  return (t) => t3(t, tmp).x;
}

// Piecewise linear / smooth envelope: [[t, v], ...]
function envLin(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
        return lerp(keys[i - 1][1], keys[i][1], u * u * (3 - 2 * u));
      }
    }
    return keys[keys.length - 1][1];
  };
}

// Attack / exponential decay envelope for events.
const pulse = (t, t0, attack, decay) => {
  const d = t - t0;
  if (d < 0) return 0;
  if (d < attack) return d / attack;
  return Math.exp(-(d - attack) / decay);
};

const quatLook = (() => {
  const m = new THREE.Matrix4();
  const o = new THREE.Vector3();
  // Orientation whose local +X axis points along dir (ships face +X).
  return (dir, up = V3(0, 1, 0), out = new THREE.Quaternion()) => {
    const x = dir.clone().normalize();
    let z = new THREE.Vector3().crossVectors(x, up);
    if (z.lengthSq() < 1e-8) z = new THREE.Vector3().crossVectors(x, V3(0, 0, 1));
    z.normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    m.makeBasis(x, y, z);
    return out.setFromRotationMatrix(m);
  };
})();

// Halton sequence for deterministic sub-pixel / aperture jitter.
function halton(i, base) {
  let f = 1, r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}
