// ───────────────────────── optics: the law ─────────────────────────
// Sellmeier coefficients (formula n² = 1 + Σ Bi λ²/(λ² − Ci), λ in µm) from the
// Schott catalogue as published in the refractiveindex.info database.
const GLASSES = [
  { name: 'N-BK7', nd: 1.5168, vd: 64.17, B: [1.03961212, 0.231792344, 1.01046945], C: [0.00600069867, 0.0200179144, 103.560653] },
  { name: 'F2', nd: 1.62004, vd: 36.37, B: [1.34533359, 0.209073176, 0.937357162], C: [0.00997743871, 0.0470450767, 111.886764] },
  { name: 'SF11', nd: 1.78472, vd: 25.76, B: [1.73848403, 0.311168974, 1.17490871], C: [0.0136068604, 0.0615960463, 121.922711] },
  { name: 'SF57', nd: 1.84666, vd: 23.83, B: [1.81651371, 0.428893641, 1.07186278], C: [0.0143704198, 0.0592801172, 121.419942] },
  { name: 'N-SF66', nd: 1.92286, vd: 20.88, B: [2.0245976, 0.470187196, 2.59970433], C: [0.0147053225, 0.0692998276, 161.817601] },
];
const FILM_GLASS = 2; // SF11

const BANDS = [
  { key: 'red', lo: 620, hi: 700 },
  { key: 'orange', lo: 590, hi: 620 },
  { key: 'yellow', lo: 570, hi: 590 },
  { key: 'green', lo: 495, hi: 570 },
  { key: 'blue', lo: 450, hi: 495 },
  { key: 'indigo', lo: 425, hi: 450 },
  { key: 'violet', lo: 380, hi: 425 },
];

const DEG = Math.PI / 180;
const SUN_ELEV = 12 * DEG;           // low morning sun
const SUN_DIAM = 0.533 * DEG;        // angular diameter of the sun
const APEX = 60 * DEG;
const REF_NM = 500;                  // wavelength set at minimum deviation (middle of the visible)

function sellmeier(glass, nm) {
  const l2 = (nm / 1000) ** 2;
  let s = 1;
  for (let i = 0; i < 3; i++) s += glass.B[i] * l2 / (l2 - glass.C[i]);
  return Math.sqrt(s);
}

// Skew rays through a prism with vertical faces (Bravais): the vertical direction
// cosine is conserved, and the horizontal projection obeys Snell with n'.
function bravais(n, elev) {
  return Math.sqrt(n * n - Math.sin(elev) ** 2) / Math.cos(elev);
}

// Trace through both faces. i1 = angle of incidence on the first face (horizontal projection).
// Returns horizontal deviation (rad), exit angle from the second face normal, internal angles.
function tracePrism(n, i1, elev = SUN_ELEV) {
  const np = bravais(n, elev);
  const r1 = Math.asin(Math.sin(i1) / np);
  const r2 = APEX - r1;
  const s = np * Math.sin(r2);
  if (Math.abs(s) >= 1) return null;           // total internal reflection
  const i2 = Math.asin(s);
  return { np, r1, r2, i2, deviation: i1 + i2 - APEX };
}

// Incidence angle that gives minimum deviation for a reference wavelength.
function minDevIncidence(glass, nmRef = 550, elev = SUN_ELEV) {
  const np = bravais(sellmeier(glass, nmRef), elev);
  return Math.asin(np * Math.sin(APEX / 2));
}

// CIE 1931 2° colour matching functions, multi-lobe Gaussian fit of
// Wyman, Sloan & Shirley, JCGT 2(2), 2013.
function cmf(nm) {
  const g = (x, mu, s1, s2) => Math.exp(-0.5 * ((x - mu) / (x < mu ? s1 : s2)) ** 2);
  return [
    1.056 * g(nm, 599.8, 37.9, 31.0) + 0.362 * g(nm, 442.0, 16.0, 26.7) - 0.065 * g(nm, 501.1, 20.4, 26.2),
    0.821 * g(nm, 568.8, 46.9, 40.5) + 0.286 * g(nm, 530.9, 16.3, 31.1),
    1.217 * g(nm, 437.0, 11.8, 36.0) + 0.681 * g(nm, 459.0, 26.0, 13.8),
  ];
}
function planck(nm, T = 5772) {
  const l = nm * 1e-9;
  return 1 / (l ** 5 * (Math.exp(0.014387769 / (l * T)) - 1));
}
function xyzToLinearRGB([x, y, z]) {
  return [
    3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    -0.9692660 * x + 1.8760108 * y + 0.0415560 * z,
    0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  ];
}

// Honest sunlight colour of one band: integrate the solar spectrum (5772 K) over the band,
// convert to linear sRGB, and clip the out-of-gamut part toward the same luminance.
function bandLinearRGB(lo, hi) {
  let X = 0, Y = 0, Z = 0;
  for (let nm = lo + 0.5; nm < hi; nm += 1) {
    const p = planck(nm), c = cmf(nm);
    X += c[0] * p; Y += c[1] * p; Z += c[2] * p;
  }
  let rgb = xyzToLinearRGB([X, Y, Z]);
  const m = Math.min(...rgb);
  if (m < 0) rgb = rgb.map((v) => v - m);
  const mx = Math.max(...rgb);
  return rgb.map((v) => v / mx);
}

// Everything the film needs from the optics, for a glass and a prism turn (rad).
//   azimuth(nm): horizontal azimuth of the exit ray; 0 = middle of the SF11 film fan.
//   NaN where the wavelength is totally internally reflected.
// Other glasses are set to their own minimum deviation at REF_NM and the prism is
// re-aimed so that REF_NM stays on the same line over the lands; the fan then
// narrows or widens about that line exactly as the glass disperses.
function computeFan(glassIndex = FILM_GLASS, turn = 0) {
  const glass = GLASSES[glassIndex];
  const film = GLASSES[FILM_GLASS];
  const iFilm = minDevIncidence(film, REF_NM);
  const devOf = (g, nm, i1) => {
    const t = tracePrism(sellmeier(g, nm), i1);
    return t ? t.deviation : NaN;
  };
  const mid = (devOf(film, 380, iFilm) + devOf(film, 700, iFilm)) / 2;   // film fan centre
  const i0 = minDevIncidence(glass, REF_NM);
  const anchor = devOf(film, REF_NM, iFilm) - mid;
  const base = devOf(glass, REF_NM, i0);
  const azimuth = (nm) => devOf(glass, nm, i0 + turn) - base + anchor;
  return { glass, glassIndex, i0, iFilm, mid, azimuth, turn };
}

const FILM_FAN = computeFan(FILM_GLASS, 0);
// Band edge azimuths (rad), left (red, 700 nm) to right (violet, 380 nm).
const EDGE_NM = [700, 620, 590, 570, 495, 450, 425, 380];
const EDGE_AZ = EDGE_NM.map((nm) => FILM_FAN.azimuth(nm));
