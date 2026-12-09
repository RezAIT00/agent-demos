// Film time t (seconds, 0..40) -> time-lapse factor k(t) and world time tau(t).
export const FILM = 40;

const sm = (a) => a * a * (3 - 2 * a);

// [t0, t1, k0, k1] : k moves exponentially (eased) from k0 to k1 between t0 and t1.
export const K_SEGMENTS = [
  [0.0, 11.0, 1, 1],
  [11.0, 13.0, 1, 40],
  [13.0, 15.0, 40, 900],
  [15.0, 17.5, 900, 3200],
  [17.5, 19.5, 3200, 3456],
  [19.5, 24.6, 3456, 3456],
  [24.6, 27.2, 3456, 1.05e7],
  [27.2, 32.0, 1.05e7, 1.05e7],
  [32.0, 34.2, 1.05e7, 1],
  [34.2, 40.0, 1, 1],
];

export function kAt(t) {
  if (t <= 0) return 1;
  if (t >= FILM) return 1;
  for (const [a, b, k0, k1] of K_SEGMENTS) {
    if (t >= a && t <= b) {
      const s = sm((t - a) / (b - a));
      return Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * s);
    }
  }
  return 1;
}

const STEP = 1 / 2000;
const N = Math.round(FILM / STEP);
const TAU = new Float64Array(N + 1);
for (let i = 1; i <= N; i++) {
  const t = (i - 1) * STEP;
  TAU[i] = TAU[i - 1] + STEP * (kAt(t) + 4 * kAt(t + STEP / 2) + kAt(t + STEP)) / 6;
}

// World seconds elapsed since the first frame. Extends at real time outside the film.
export function tauAt(t) {
  if (t <= 0) return t;
  if (t >= FILM) return TAU[N] + (t - FILM);
  const x = t / STEP, i = Math.floor(x), f = x - i;
  return TAU[i] + (TAU[Math.min(N, i + 1)] - TAU[i]) * f;
}
export const TAU_END = TAU[N];
