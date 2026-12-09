// Spectral thin-film reflectance: the colour of heat blued steel is computed, not painted.
// Iron-oxide film (n 2.35, k 0.25) on steel; CIE 1931 fit by Wyman, Sloan & Shirley (2013).
const C = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
  sqrt: (a) => { const r = Math.hypot(a[0], a[1]), x = Math.sqrt((r + a[0]) / 2), y = Math.sign(a[1] || 1) * Math.sqrt(Math.max(0, r - a[0]) / 2); return [x, y]; },
  exp: (a) => [Math.exp(a[0]) * Math.cos(a[1]), Math.exp(a[0]) * Math.sin(a[1])],
};
const g = (x, mu, s1, s2) => Math.exp(-0.5 * ((x - mu) / (x < mu ? s1 : s2)) ** 2);
const cie = (l) => [
  1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2),
  0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1),
  1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8),
];
const steel = (l) => [2.45 + 0.5 * Math.min(1, Math.max(0, (l - 420) / 130)), 2.75 + 0.55 * Math.min(1, Math.max(0, (l - 420) / 260))];

function reflectance(l, d, cos1, film) {
  const n1 = [1, 0], n2 = film, n3 = steel(l);
  const sin2 = 1 - cos1 * cos1;
  const cosIn = (n) => C.sqrt(C.sub([1, 0], C.div([sin2, 0], C.mul(n, n))));
  const c1 = [cos1, 0], c2 = cosIn(n2), c3 = cosIn(n3);
  const rs = (na, ca, nb, cb) => C.div(C.sub(C.mul(na, ca), C.mul(nb, cb)), C.add(C.mul(na, ca), C.mul(nb, cb)));
  const rp = (na, ca, nb, cb) => C.div(C.sub(C.mul(nb, ca), C.mul(na, cb)), C.add(C.mul(nb, ca), C.mul(na, cb)));
  const beta = C.mul(C.mul([(2 * Math.PI * d) / l, 0], n2), c2);
  const ph = C.exp(C.mul([0, 2], beta));
  let R = 0;
  for (const f of [rs, rp]) {
    const r12 = f(n1, c1, n2, c2), r23 = f(n2, c2, n3, c3);
    const r = C.div(C.add(r12, C.mul(r23, ph)), C.add([1, 0], C.mul(C.mul(r12, r23), ph)));
    R += 0.5 * (r[0] * r[0] + r[1] * r[1]);
  }
  return R;
}

export function filmRGB(d, cos1, film = [2.35, 0.25]) {
  let X = 0, Y = 0, Z = 0, Yn = 0, Xn = 0, Zn = 0;
  for (let l = 380; l <= 740; l += 8) {
    const R = reflectance(l, d, Math.max(0.05, cos1), film);
    const [x, y, z] = cie(l);
    X += R * x; Y += R * y; Z += R * z; Xn += x; Yn += y; Zn += z;
  }
  // white balance to D65
  X *= 0.9505 / Xn; Y *= 1 / Yn; Z *= 1.089 / Zn;
  return [
    Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z),
    Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z),
    Math.max(0, 0.0557 * X - 0.2040 * Y + 1.0570 * Z),
  ];
}

// Film thickness whose normal-incidence colour is the deepest, most saturated blue (about 290 C).
export function blueThickness() {
  let best = 60, score = -1;
  for (let d = 30; d <= 110; d += 0.5) {
    const [r, gg, b] = filmRGB(d, 1);
    const s = (b - Math.max(r, gg * 0.8)) * (b / (r + gg + b + 1e-4));
    if (s > score) { score = s; best = d; }
  }
  return best;
}
export function filmLUT() {
  const d = blueThickness();
  const lut = [];
  for (let i = 0; i < 16; i++) lut.push(filmRGB(d, i / 15));
  return { d, lut };
}
