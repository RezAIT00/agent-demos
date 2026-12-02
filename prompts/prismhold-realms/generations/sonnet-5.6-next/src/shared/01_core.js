// ---------------------------------------------------------------------------------------------
// CORE: constants, seeded random numbers, integer hashes and our own simplex noise.
// Used by the main thread and every worker. No Math.random anywhere in the project.
// ---------------------------------------------------------------------------------------------
var PH = (typeof PH !== 'undefined') ? PH : {};
(function () {
  'use strict';
  const C = PH.C = {
    CW: 16, Y_MIN: -64, Y_MAX: 255, H: 320, SEA: 63, SECTIONS: 20,
    COL_VOL: 16 * 16 * 320,
  };
  // column index: x | z<<4 | (y-Y_MIN)<<8
  PH.idx = (x, y, z) => x | (z << 4) | ((y + 64) << 8);

  // ---- hashing ------------------------------------------------------------------------------
  function hash32(a) {
    a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
    a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
    return (a ^ (a >>> 16)) >>> 0;
  }
  PH.hash32 = hash32;
  PH.hashStr = function (s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return hash32(h >>> 0);
  };
  PH.hashI = (seed, x, y, z) => hash32((seed ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x1b873593)) >>> 0);
  PH.hashF = (seed, x, y, z) => PH.hashI(seed, x, y, z) / 4294967296;

  // ---- sfc32 generator ----------------------------------------------------------------------
  PH.rng = function (seed) {
    let a = hash32(seed >>> 0), b = hash32(a + 0x9e3779b9), c = hash32(b + 0x9e3779b9), d = hash32(c + 0x9e3779b9);
    const f = function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
    for (let i = 0; i < 12; i++) f();
    f.int = (n) => Math.floor(f() * n);
    f.range = (lo, hi) => lo + f() * (hi - lo);
    f.irange = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    f.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
    f.state = () => [a, b, c, d];
    f.restore = (s) => { a = s[0]; b = s[1]; c = s[2]; d = s[3]; };
    return f;
  };

  // ---- math ---------------------------------------------------------------------------------
  PH.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  PH.lerp = (a, b, t) => a + (b - a) * t;
  PH.smooth = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  // piecewise-linear spline through [[x, y], ...]
  PH.spline = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        let t = (x - x0) / (x1 - x0); t = t * t * (3 - 2 * t) * 0.6 + t * 0.4;
        return y0 + (y1 - y0) * t;
      }
    }
    return pts[pts.length - 1][1];
  };

  // ---- simplex noise (original implementation of the standard algorithm) ---------------------
  const G3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  PH.Noise = function (seed) {
    const perm = new Uint8Array(512), pm12 = new Uint8Array(512);
    const r = PH.rng(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = r.int(i + 1); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }
    const F2 = 0.5 * (Math.sqrt(3) - 1), U2 = (3 - Math.sqrt(3)) / 6;
    function n2(xin, yin) {
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * U2;
      const x0 = xin - i + t, y0 = yin - j + t;
      const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
      const x1 = x0 - i1 + U2, y1 = y0 - j1 + U2, x2 = x0 - 1 + 2 * U2, y2 = y0 - 1 + 2 * U2;
      const ii = i & 255, jj = j & 255;
      let n = 0, a = 0.5 - x0 * x0 - y0 * y0;
      if (a > 0) { const g = pm12[ii + perm[jj]] * 3; a *= a; n += a * a * (G3[g] * x0 + G3[g + 1] * y0); }
      let b = 0.5 - x1 * x1 - y1 * y1;
      if (b > 0) { const g = pm12[ii + i1 + perm[jj + j1]] * 3; b *= b; n += b * b * (G3[g] * x1 + G3[g + 1] * y1); }
      let c = 0.5 - x2 * x2 - y2 * y2;
      if (c > 0) { const g = pm12[ii + 1 + perm[jj + 1]] * 3; c *= c; n += c * c * (G3[g] * x2 + G3[g + 1] * y2); }
      return 70 * n;
    }
    const F3 = 1 / 3, U3 = 1 / 6;
    function n3(xin, yin, zin) {
      const s = (xin + yin + zin) * F3;
      const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
      const t = (i + j + k) * U3;
      const x0 = xin - i + t, y0 = yin - j + t, z0 = zin - k + t;
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      const x1 = x0 - i1 + U3, y1 = y0 - j1 + U3, z1 = z0 - k1 + U3;
      const x2 = x0 - i2 + 2 * U3, y2 = y0 - j2 + 2 * U3, z2 = z0 - k2 + 2 * U3;
      const x3 = x0 - 0.5, y3 = y0 - 0.5, z3 = z0 - 0.5;
      const ii = i & 255, jj = j & 255, kk = k & 255;
      let n = 0, a = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
      if (a > 0) { const g = pm12[ii + perm[jj + perm[kk]]] * 3; a *= a; n += a * a * (G3[g] * x0 + G3[g + 1] * y0 + G3[g + 2] * z0); }
      let b = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
      if (b > 0) { const g = pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3; b *= b; n += b * b * (G3[g] * x1 + G3[g + 1] * y1 + G3[g + 2] * z1); }
      let c = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
      if (c > 0) { const g = pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3; c *= c; n += c * c * (G3[g] * x2 + G3[g + 1] * y2 + G3[g + 2] * z2); }
      let d = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
      if (d > 0) { const g = pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3; d *= d; n += d * d * (G3[g] * x3 + G3[g + 1] * y3 + G3[g + 2] * z3); }
      return 32 * n;
    }
    function fbm2(x, y, oct, lac = 2, gain = 0.5) {
      let a = 1, f = 1, s = 0, norm = 0;
      for (let o = 0; o < oct; o++) { s += a * n2(x * f + o * 31.7, y * f - o * 17.3); norm += a; a *= gain; f *= lac; }
      return s / norm;
    }
    function fbm3(x, y, z, oct) {
      let a = 1, f = 1, s = 0, norm = 0;
      for (let o = 0; o < oct; o++) { s += a * n3(x * f + o * 11.1, y * f + o * 7.7, z * f - o * 5.3); norm += a; a *= 0.5; f *= 2; }
      return s / norm;
    }
    // ridged multifractal in [0,1]
    function ridge2(x, y, oct) {
      let a = 1, f = 1, s = 0, norm = 0;
      for (let o = 0; o < oct; o++) { let v = 1 - Math.abs(n2(x * f + o * 5.9, y * f + o * 13.1)); s += a * v * v; norm += a; a *= 0.5; f *= 2.03; }
      return s / norm;
    }
    return { n2, n3, fbm2, fbm3, ridge2 };
  };
})();
