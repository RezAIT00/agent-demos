import { rng } from '../../engine/util.js';
/* Mountains carved by water. The range is pushed up slowly while every stream cuts down in proportion to the square root of the area it drains
 * (stream power law, solved implicitly and in O(n) after Braun & Willett 2013), and no face may stand steeper than its rock can hold. What is
 * left is what one sees in the Lyngen Alps: aretes, horns, ribs and branching gullies that all lead down to the lake. */
export const KMAP = 13000;
// summits: x, z, height of the push (relative), radius
const TOPS = [[-1150, -3650, 2.9, 1050], [-250, -4900, .9, 1500], [1500, -5000, 2.1, 1150], [2900, -3300, .75, 1500], [-2900, -3300, .85, 1500], [-2450, -1150, .7, 1200], [2500, -1250, .95, 1100], [3550, -350, 2.5, 1150], [3300, 1500, .8, 1300], [2500, 2750, 1.9, 1100], [700, 3900, .75, 1500], [-1100, 4100, 1.8, 1200], [-2300, 2000, .8, 1300], [-3700, 600, 2.2, 1300], [-5000, -4300, 1.5, 2000], [4700, -4700, 1.6, 1900], [-5200, 3400, 1.2, 2000], [5200, 3300, 1.3, 1900]]; // a few clear summits with uneven gaps and lower saddles between them
// the same gradient noise as noise3() of util.js: the worker below gets its table and needs no other module
const PERM = (() => { const r = rng(1337), p = [...Array(256).keys()], P = new Uint8Array(512); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), q = p[i]; p[i] = p[j]; p[j] = q; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; return P; })();
/** Runs on its own (also as the text of a worker): everything it needs is inside or in its arguments. */
function carve({ P, TOPS, KMAP }) {
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t, grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  const noise3 = (x, y, z) => { const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255; x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z); const u = fade(x), v = fade(y), w = fade(z), A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(lerp(lerp(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), lerp(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v), lerp(lerp(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), lerp(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w); };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hyp = (x, y) => Math.sqrt(x * x + y * y);
  // 0..1 inside the lake, above 1 on land. x, z in metres
  const lakeE = (x, z) => { const n = .13 * noise3(x * .0021, z * .0021, 3.3) + .07 * noise3(x * .0062, z * .0062, 8.1); const qx = x + 260 * noise3(x * .0011 + 2, z * .0011, 1.7); return hyp(qx / 900, (z + 750) / 1950) + n; };
  const noiseT = (() => { const a = new Float32Array(4096); let x = 12345; for (let i = 0; i < 4096; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; a[i] = x / 2147483648 - 1; } return a; })();
  let N = 0, h = null, area = null; const run = (M, steps, dt) => {
    const dx = KMAP / M, n = M * M, H = new Float32Array(n), U = new Float32Array(n), K = new Float32Array(n), T = new Float32Array(n), fix = new Uint8Array(n);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const k = j * M + i, x = ((i + .5) / M - .5) * KMAP, z = ((j + .5) / M - .5) * KMAP, e = lakeE(x, z); let u = .30; for (const t of TOPS) { const d2 = ((x - t[0]) ** 2 + (z - t[1]) ** 2) / (t[3] * t[3]); u += t[2] * Math.exp(-d2 * 1.1) * .95; } U[k] = u * smooth(1, 1.45, e) * (.85 + .5 * noise3(x * .0013, z * .0013, 5.5)); K[k] = 1 + .9 * noise3(x * .0019, z * .0019, 9.1) + .5 * noise3(x * .006, z * .006, 2.2); T[k] = 1.12 + .75 * noise3(x * .0031, z * .0031, 12.5) + .55 * noise3(x * .011, z * .011, 14.5) + .35 * noise3(x * .035, z * .035, 16.5); const edge = i < 2 || j < 2 || i > M - 3 || j > M - 3; fix[k] = e < 1 || edge ? 1 : 0;
      if (h) { const a = (i + .5) / M * N - .5, b = (j + .5) / M * N - .5, i0 = Math.max(0, Math.min(N - 2, Math.floor(a))), j0 = Math.max(0, Math.min(N - 2, Math.floor(b))), f = Math.min(1, Math.max(0, a - i0)), g = Math.min(1, Math.max(0, b - j0)), q = j0 * N + i0; H[k] = (h[q] * (1 - f) + h[q + 1] * f) * (1 - g) + (h[q + N] * (1 - f) + h[q + N + 1] * f) * g + (fix[k] ? 0 : dx * .30 * noise3(x * .9 / dx, z * .9 / dx, 4.4)); } else H[k] = fix[k] ? 0 : 60 * (e - 1) + 14 * Math.abs(noise3(x * .004, z * .004, 1)) + 6 * noise3(i * .77, j * .77, 6); if (fix[k]) H[k] = edge && e >= 1 ? 150 : 0; }
    const rec = new Int32Array(n), dist = new Float32Array(n), cnt = new Int32Array(n + 1), don = new Int32Array(n), st = new Int32Array(n), A = new Float32Array(n), stk = new Int32Array(n); const off = [1, -1, M, -M, M + 1, M - 1, -M + 1, -M - 1], od = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2]; 
    for (let s = 0; s < steps; s++) {
      cnt.fill(0); for (let k = 0; k < n; k++) { rec[k] = k; dist[k] = dx; if (fix[k]) continue; let best = 0; for (let q = 0; q < 8; q++) { const o = k + off[q], g = (H[k] - H[o]) / od[q] * (1 + .12 * noiseT[(k * 7 + q * 131 + s * 17) & 4095]); if (g > best) { best = g; rec[k] = o; dist[k] = od[q] * dx; } } }
      for (let k = 0; k < n; k++) if (rec[k] !== k) cnt[rec[k] + 1]++; for (let k = 0; k < n; k++) cnt[k + 1] += cnt[k]; const w = cnt.slice(0, n); for (let k = 0; k < n; k++) if (rec[k] !== k) don[w[rec[k]]++] = k; // donors of each cell
      let p = 0; for (let k = 0; k < n; k++) if (rec[k] === k) { let t = 0; stk[t++] = k; while (t) { const c = stk[--t]; st[p++] = c; for (let q = cnt[c]; q < cnt[c + 1]; q++) stk[t++] = don[q]; } }
      A.fill(dx * dx); for (let q = p - 1; q >= 0; q--) { const k = st[q]; if (rec[k] !== k) A[rec[k]] += A[k]; }
      for (let q = 0; q < p; q++) { const k = st[q], r = rec[k]; if (fix[k]) continue; let y = H[k] + U[k] * dt; if (r !== k) { const F = K[k] * .0066 * dt * Math.sqrt(A[k]) / dist[k]; y = (y + F * H[r]) / (1 + F); y = Math.min(y, H[r] + T[k] * dist[k]); } H[k] = y; }
    }
    N = M; h = H; area = A;
  };
  run(200, 70, 24); run(400, 14, 12); run(800, 4, 6);
  // what ice and snow make of it afterwards: hollows and foot slopes are filled to calm aprons, some faces are broad slabs and others stay ribbed, and the massifs stand out against each other
  const n = N * N, dx = KMAP / N, blur = (a, rad, times) => { let x = a, y; for (let q = 0; q < times; q++) { y = new Float32Array(n); for (let j = 0; j < N; j++) { let s = 0; const o = j * N; for (let i = -rad; i <= rad; i++) s += x[o + Math.min(N - 1, Math.max(0, i))]; for (let i = 0; i < N; i++) { y[o + i] = s / (2 * rad + 1); s += x[o + Math.min(N - 1, i + rad + 1)] - x[o + Math.max(0, i - rad)]; } } const z = new Float32Array(n); for (let i = 0; i < N; i++) { let s = 0; for (let j = -rad; j <= rad; j++) s += y[Math.min(N - 1, Math.max(0, j)) * N + i]; for (let j = 0; j < N; j++) { z[j * N + i] = s / (2 * rad + 1); s += y[Math.min(N - 1, j + rad + 1) * N + i] - y[Math.max(0, j - rad) * N + i]; } } x = z; } return x; };
  const b1 = blur(h, 3, 2), b2 = blur(h, 9, 2), c0 = new Float32Array(n), out = new Float32Array(n); for (let k = 0; k < n; k++) c0[k] = smooth(3.2, 6.6, Math.log2(area[k] / (dx * dx) + 1)); // c: how much snow a gully gathers = how much ground drains through it
  const c = new Float32Array(n); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; let m = c0[k]; for (const o of [1, -1, N, -N]) m = Math.max(m, c0[k + o] * .80); for (const o of [N + 1, N - 1, 1 - N, -N - 1]) m = Math.max(m, c0[k + o] * .55); c[k] = m; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = ((i + .5) / N - .5) * KMAP, z = ((j + .5) / N - .5) * KMAP, e = lakeE(x, z); if (e < 1) continue; const shore = smooth(1, 1.14, e), low = 1 - smooth(70, 400, b2[k] + 90 * noise3(x * .0017, z * .0017, 21.5)), slab = smooth(-.10, .34, noise3(x * .00125, z * .00125, 31.5)); const w = Math.max(.90 * low, .62 * slab); let y = h[k] * (1 - w) + b1[k] * w; y = y * (1 - .80 * low) + b2[k] * .80 * low; y += .42 * (b1[k] - b2[k]) * (1 - low); out[k] = y * (.35 + .65 * shore) * Math.min(1, shore * 3 + .15); }
  return { N, h: out, c };
}
let job = null;
/** The carved range { N, h }. In a browser a worker does it while the page builds the other worlds; without workers it simply runs. */
export function erode() {
  return job || (job = new Promise(ok => {
    const A = { P: PERM, TOPS, KMAP }, direct = () => ok(carve(A)); if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof window === 'undefined') return direct();
    try { const url = URL.createObjectURL(new Blob([`const F=${carve.toString()};onmessage=e=>{const r=F(e.data);postMessage(r,[r.h.buffer,r.c.buffer]);}`], { type: 'text/javascript' })), w = new Worker(url), end = () => { w.terminate(); URL.revokeObjectURL(url); }; w.onmessage = e => { end(); ok(e.data); }; w.onerror = e => { e.preventDefault?.(); end(); direct(); }; w.postMessage(A); } catch (e) { direct(); }
  }));
}
if (typeof window !== 'undefined') erode(); // ice is built last: start now
