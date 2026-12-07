/* utilities: math, seeded randomness, noise, curves */
// the size of the visitor's window in CSS pixels; the film is shot at exactly this default
const V = { w: 1920, h: 1080 };
const U = (() => {
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const inv = (a, b, x) => clamp((x - a) / (b - a));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeIn = t => t * t * t;
  const minJerk = t => { t = clamp(t); return t * t * t * (10 - 15 * t + 6 * t * t); };
  const TAU = Math.PI * 2;

  function rng(seed) {
    let a = seed >>> 0;
    const f = () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    f.range = (lo, hi) => lo + (hi - lo) * f();
    f.int = n => Math.floor(f() * n);
    f.gauss = () => { let u = 0, v = 0; while (!u) u = f(); v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
    return f;
  }
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };

  // simplex noise 3D (seeded permutation)
  const perm = new Uint8Array(512);
  { const r = rng(1337); const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = r.int(i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const G3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  function noise3(x, y, z) {
    const F = 1 / 3, G = 1 / 6;
    const s = (x + y + z) * F, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
    else { if (y0 < z0) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
    const c = (dx, dy, dz, gi) => { let tt = .6 - dx*dx - dy*dy - dz*dz; if (tt < 0) return 0; tt *= tt; const g = G3[gi % 12]; return tt * tt * (g[0]*dx + g[1]*dy + g[2]*dz); };
    const ii = i & 255, jj = j & 255, kk = k & 255;
    return 32 * (c(x0, y0, z0, perm[ii + perm[jj + perm[kk]]])
      + c(x0 - i1 + G, y0 - j1 + G, z0 - k1 + G, perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]])
      + c(x0 - i2 + 2*G, y0 - j2 + 2*G, z0 - k2 + 2*G, perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]])
      + c(x0 - 1 + 3*G, y0 - 1 + 3*G, z0 - 1 + 3*G, perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]]));
  }

  // monotone-friendly C1 Hermite spline over keyframes [{t, v:[...]}], velocities by Catmull-Rom in time
  function spline(keys) {
    const n = keys.length, dim = keys[0].v.length;
    const m = keys.map((k, i) => {
      const out = new Array(dim).fill(0);
      if (i === 0 || i === n - 1 || k.stop) return out;
      const a = keys[i - 1], b = keys[i + 1];
      for (let d = 0; d < dim; d++) {
        const s0 = (k.v[d] - a.v[d]) / (k.t - a.t), s1 = (b.v[d] - k.v[d]) / (b.t - k.t);
        // harmonic-style blend limits overshoot
        out[d] = s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
      }
      return out;
    });
    return function (t, out = new Array(dim)) {
      if (t <= keys[0].t) { for (let d = 0; d < dim; d++) out[d] = keys[0].v[d]; return out; }
      if (t >= keys[n - 1].t) { for (let d = 0; d < dim; d++) out[d] = keys[n - 1].v[d]; return out; }
      let i = 0; while (t > keys[i + 1].t) i++;
      const a = keys[i], b = keys[i + 1], h = b.t - a.t, s = (t - a.t) / h;
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2*s3 - 3*s2 + 1, h10 = s3 - 2*s2 + s, h01 = -2*s3 + 3*s2, h11 = s3 - s2;
      for (let d = 0; d < dim; d++) out[d] = h00*a.v[d] + h10*h*m[i][d] + h01*b.v[d] + h11*h*m[i + 1][d];
      return out;
    };
  }

  const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const hexLin = c => hex(c).map(lin);
  function parseColor(s) {
    if (!s || s === 'transparent') return [0, 0, 0, 0];
    if (s[0] === '#') return [...hex(s), 1];
    const m = s.match(/[\d.]+%?/g); if (!m) return [0, 0, 0, 0];
    return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : parseFloat(m[3]) * (m[3].endsWith('%') ? .01 : 1)];
  }
  const css = (c, a) => `rgba(${Math.round(c[0]*255)},${Math.round(c[1]*255)},${Math.round(c[2]*255)},${a === undefined ? (c[3] ?? 1) : a})`;

  const yieldFrame = () => new Promise(r => setTimeout(r, 0));
  return { clamp, lerp, inv, smooth, smoother, easeInOut, easeOut, easeIn, minJerk, TAU, rng, hash, noise3, spline, hex, lin, hexLin, parseColor, css, yieldFrame };
})();
