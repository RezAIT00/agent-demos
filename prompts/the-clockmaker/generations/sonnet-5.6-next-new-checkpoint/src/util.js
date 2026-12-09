export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

// Monotone-friendly cubic Hermite through (t, v) keys, C1 and periodic if asked.
export function spline(keys, x, { period = 0, mono = false } = {}) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && x >= keys[i + 1][0]) i++;
  const get = (j) => {
    if (period) {
      const m = n - 1; // last key repeats the first
      const k = ((j % m) + m) % m;
      return [keys[k][0] + Math.floor(j / m) * period, keys[k][1]];
    }
    return keys[Math.max(0, Math.min(n - 1, j))];
  };
  const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
  const h = p2[0] - p1[0];
  const slope = (a, b) => (b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]));
  let m1 = slope(p0, p2), m2 = slope(p1, p3);
  if (mono) {
    const d0 = slope(p0, p1), d1 = slope(p1, p2), d2 = slope(p2, p3);
    const fc = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
    m1 = p0[0] === p1[0] ? d1 : fc(d0, d1);
    m2 = p3[0] === p2[0] ? d1 : fc(d1, d2);
  }
  const s = clamp((x - p1[0]) / h);
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p1[1] + (s3 - 2 * s2 + s) * h * m1 + (-2 * s3 + 3 * s2) * p2[1] + (s3 - s2) * h * m2;
}
