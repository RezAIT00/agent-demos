// Small array vector helpers (pure, so the choreography and the contact check run in Node).
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Math.hypot is many times slower than this, and these run millions of times while building
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const dist = (a, b) => len([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
export const norm = (a) => {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a, b, u) => a + (b - a) * u;
export const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const smoother = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** Right-handed frame {o, x, y, z} from a forward direction (-z) and an approximate up. */
export function frame(o, fwd, up) {
  const f = norm(fwd);
  let x = cross(f, up);
  if (len(x) < 1e-6) x = cross(f, [1, 0, 0]);
  x = norm(x);
  const y = cross(x, f);
  return { o, x, y, z: [-f[0], -f[1], -f[2]] };
}
export const toWorld = (F, p) => [
  F.o[0] + F.x[0] * p[0] + F.y[0] * p[1] + F.z[0] * p[2],
  F.o[1] + F.x[1] * p[0] + F.y[1] * p[1] + F.z[1] * p[2],
  F.o[2] + F.x[2] * p[0] + F.y[2] * p[1] + F.z[2] * p[2],
];
export const dirToWorld = (F, p) => [
  F.x[0] * p[0] + F.y[0] * p[1] + F.z[0] * p[2],
  F.x[1] * p[0] + F.y[1] * p[1] + F.z[1] * p[2],
  F.x[2] * p[0] + F.y[2] * p[1] + F.z[2] * p[2],
];
export const toLocal = (F, p) => {
  const d = sub(p, F.o);
  return [dot(d, F.x), dot(d, F.y), dot(d, F.z)];
};

// 3x3 rotations as column arrays [x, y, z]
export const rotX = (a) => ({ x: [1, 0, 0], y: [0, Math.cos(a), Math.sin(a)], z: [0, -Math.sin(a), Math.cos(a)] });
export const rotY = (a) => ({ x: [Math.cos(a), 0, -Math.sin(a)], y: [0, 1, 0], z: [Math.sin(a), 0, Math.cos(a)] });
export const rotZ = (a) => ({ x: [Math.cos(a), Math.sin(a), 0], y: [-Math.sin(a), Math.cos(a), 0], z: [0, 0, 1] });
export const matMul = (A, B) => ({ x: dirToWorld(A, B.x), y: dirToWorld(A, B.y), z: dirToWorld(A, B.z) });
export const withOrigin = (R, o) => ({ o, x: R.x, y: R.y, z: R.z });

/** Rotate v about unit axis by angle (Rodrigues). */
export function rotateAbout(v, axis, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const k = cross(axis, v);
  const d = dot(axis, v) * (1 - c);
  return [v[0] * c + k[0] * s + axis[0] * d, v[1] * c + k[1] * s + axis[1] * d, v[2] * c + k[2] * s + axis[2] * d];
}

/**
 * Keyframe track: keys [[time, value(number|array), ease?]], smooth (monotone Hermite) and
 * held outside. ease 'step' keeps the previous value until the key.
 */
export function track(keys) {
  const n = keys.length;
  const vec = Array.isArray(keys[0][1]);
  const dims = vec ? keys[0][1].length : 1;
  const get = (i, c) => (vec ? keys[i][1][c] : keys[i][1]);
  const slopes = [];
  for (let i = 0; i < n; i++) {
    const m = [];
    for (let c = 0; c < dims; c++) {
      if (i === 0 || i === n - 1) { m.push(0); continue; }
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0];
      const d0 = (get(i, c) - get(i - 1, c)) / h0, d1 = (get(i + 1, c) - get(i, c)) / h1;
      if (d0 * d1 <= 0) m.push(0);
      else {
        const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
        m.push((w1 + w2) / (w1 / d0 + w2 / d1));
      }
    }
    slopes.push(m);
  }
  return (t) => {
    let i = 0;
    if (t <= keys[0][0]) return vec ? keys[0][1].slice() : keys[0][1];
    if (t >= keys[n - 1][0]) return vec ? keys[n - 1][1].slice() : keys[n - 1][1];
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
    const out = [];
    for (let c = 0; c < dims; c++) {
      out.push(get(i, c) * (2 * u3 - 3 * u2 + 1) + h * slopes[i][c] * (u3 - 2 * u2 + u)
        + get(i + 1, c) * (-2 * u3 + 3 * u2) + h * slopes[i + 1][c] * (u3 - u2));
    }
    return vec ? out : out[0];
  };
}
