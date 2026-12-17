// ---------- the land: coast, hills and up to 16 peaks, carved by simulated rain (fixed seed)
const TER = { N: 1024, SIZE: 14336 }; // metres across, centred on (0, -2200)
TER.cx = 0; TER.cz = -2200;
const PEAKS = [[-350, -4300, 1720, 900], [1250, -3900, 1420, 780], [-1900, -3800, 1380, 800], [2850, -4300, 1600, 900], [-3500, -4200, 1500, 880], [4500, -3700, 1280, 860], [-5100, -3500, 1350, 900], [450, -5600, 1650, 950], [-2500, -5700, 1600, 1000],
  [2100, -6000, 1500, 900], [-4600, -5800, 1500, 900], [5600, -5200, 1400, 900], [-700, -6900, 1500, 900], [3700, -6700, 1500, 900], [-6100, -1800, 1100, 700], [6100, -1900, 1100, 700]]; // x, z, height, radius
const coastZ = x => -450 + 1750 * ss(1350, 2350, x) + 1900 * ss(1500, 2700, -x) + 26 * Math.sin(x / 170) + 40 * gnoise(x / 420, 3.3) - 520 * ss(3300, 5200, x) - 700 * ss(3600, 5600, -x);
function landH(x, z) {
  const c = coastZ(x), d = c - z + 34 * gnoise(x / 190, z / 190) * ss(900, 1500, Math.abs(x)), ax = Math.abs(x);
  if (d < 0) return Math.max(-60, d * .075 - 1.2);
  const head = ss(1250, 2300, ax), flat = 1 - head, inl = ss(1150, 2700, d);
  let h = mix(3.2, 3.2 + Math.min(d, 60) * .42, head) * ss(0, 14, d) + flat * ss(80, 1300, d) * 34;
  const n = gnoise(x / 820 + 5, z / 820) * .6 + gnoise(x / 330, z / 330 + 9) * .28 + gnoise(x / 140, z / 140) * .1;
  h += (head * 170 * ss(30, 700, d) + inl * 260) * (.62 + .75 * n);
  return Math.max(h, d > 14 ? 3 : h);
}
const peakG = (p, x, z) => { const dx = (x - p[0]) / p[3], dz = (z - p[1]) / p[3]; return Math.exp(-(dx * dx + dz * dz) * .95); };
function bakeTerrain() {
  const N = TER.N, S = TER.SIZE, cs = S / N, L = new Float32Array(N * N), M = new Float32Array(N * N), H = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = TER.cx + (i + .5) * cs - S / 2, z = TER.cz + (j + .5) * cs - S / 2, k = j * N + i; L[k] = landH(x, z);
    // each peak is a pyramid with a few buttresses; peaks meet along saddles
    const wx = x + 210 * gnoise(x / 900 + 3, z / 900) + 70 * gnoise(x / 310, z / 310 + 8), wz = z + 210 * gnoise(x / 900, z / 900 + 21) + 70 * gnoise(x / 310 + 17, z / 310); let g = 0; for (let i = 0; i < PEAKS.length; i++) { const p = PEAKS[i], dx = wx - p[0], dz = wz - p[1]; if (dx * dx + dz * dz < 9.6 * p[3] * p[3]) { const a = Math.atan2(dz, dx), but = .5 + .5 * Math.cos(a * (3 + i % 2) + i * 2.1 + .7 * Math.sin(a * 2 + i)), r = Math.sqrt(dx * dx + dz * dz + 2600) / p[3] * (1.16 - .30 * but), q = p[2] * 1.02 * Math.pow(Math.max(0, 1 - r / 2.75), 1.5), m = Math.max(q, g), e = Math.max(260 - Math.abs(q - g), 0); g = m + (q > 0 && g > 0 ? e * e / 1040 : 0); } }
    if (g > 1) { let a = 1, f = 1 / 1150, s = 0, w = 1; for (let o = 0; o < 7; o++) { const v = 1 - Math.abs(gnoise(x * f + o * 7.7, z * f - o * 3.1)); const r = v * v; s += (r - .55) * a * w; w = clamp(r * 1.5); a *= .52; f *= 2.07; } g = Math.max(0, g * (1 + .30 * s) + s * 150 * ss(0, 500, g)); }
    M[k] = g;
  }
  for (let k = 0; k < N * N; k++) H[k] = L[k] + M[k];
  // rain: droplets run downhill, pick up and drop sediment
  const R = rng(4242), drops = 420000, H0 = H.slice(); const hg = (x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1]; return [(a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v, (b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u]; };
  for (let n = 0; n < drops; n++) { let x = 2 + R() * (N - 5), y = 2 + R() * (N - 5), dx = 0, dy = 0, v = 1, w = 1, s = 0; if (M[(y | 0) * N + (x | 0)] < 25) continue;
    for (let it = 0; it < 46; it++) { const i = x | 0, j = y | 0, u = x - i, q = y - j, [h, gx, gy] = hg(x, y); dx = dx * .25 - gx * .75; dy = dy * .25 - gy * .75; const l = Math.hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 2 || y < 2 || x > N - 4 || y > N - 4) break;
      const dh = hg(x, y)[0] - h, cap = Math.max(-dh, .25) * v * w * .42; let a; if (s > cap || dh > 0) { a = dh > 0 ? Math.min(dh, s) : (s - cap) * .28; s -= a; } else { a = -Math.min((cap - s) * .28, -dh); s -= a; }
      const k = j * N + i; H[k] += a * (1 - u) * (1 - q); H[k + 1] += a * u * (1 - q); H[k + N] += a * (1 - u) * q; H[k + N + 1] += a * u * q; v = Math.sqrt(Math.max(0, v * v - dh * .12)); w *= .972; } }
  for (let k = 0; k < N * N; k++) M[k] = Math.max(0, M[k] + (H[k] - H0[k]) * ss(5, 80, M[k]));
  TER.L = L; TER.M = M; const out = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, a = j * N + Math.max(i - 1, 0), b = j * N + Math.min(i + 1, N - 1), c = Math.max(j - 1, 0) * N + i, d = Math.min(j + 1, N - 1) * N + i;
    out[k * 4] = L[k]; out[k * 4 + 1] = M[k]; out[k * 4 + 2] = (L[b] + M[b] - L[a] - M[a]) / (2 * cs); out[k * 4 + 3] = (L[d] + M[d] - L[c] - M[c]) / (2 * cs); }
  return out;
}
function terrainAt(x, z) { const N = TER.N, cs = TER.SIZE / N, fx = clamp((x - TER.cx + TER.SIZE / 2) / cs - .5, 0, N - 1.001), fy = clamp((z - TER.cz + TER.SIZE / 2) / cs - .5, 0, N - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, g = A => mix(mix(A[j * N + i], A[j * N + i + 1], u), mix(A[(j + 1) * N + i], A[(j + 1) * N + i + 1], u), v); return [g(TER.L), g(TER.M)]; }
