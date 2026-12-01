// ---------------------------------------------------------------- atmosphere model
// az: degrees from north (-Z) toward west (-X). el: degrees above the horizon.
const TIME_KEYS = [
  // night
  { h: 0.0, az: -30, el: -38, sun: [0, 0, 0], zen: [0.0030, 0.0052, 0.0125], hor: [0.0125, 0.0185, 0.034], horSun: [0.0125, 0.018, 0.033], glow: [0, 0, 0], gnd: [0.008, 0.011, 0.019], fog: [0.011, 0.016, 0.029], fogSun: [0.011, 0.016, 0.029], cLit: [0.018, 0.026, 0.046], cShade: [0.0038, 0.0052, 0.0095], ambUp: [0.020, 0.030, 0.058], ambSide: [0.014, 0.019, 0.033], ambDown: [0.006, 0.007, 0.011], disk: [0, 0, 0], stars: 1, exp: 2.1 },
  { h: 4.6, az: -62, el: -13, sun: [0, 0, 0], zen: [0.006, 0.010, 0.026], hor: [0.030, 0.034, 0.058], horSun: [0.085, 0.055, 0.068], glow: [0.02, 0.008, 0.006], gnd: [0.018, 0.02, 0.03], fog: [0.028, 0.034, 0.052], fogSun: [0.06, 0.044, 0.056], cLit: [0.07, 0.05, 0.065], cShade: [0.012, 0.014, 0.024], ambUp: [0.034, 0.046, 0.080], ambSide: [0.028, 0.033, 0.050], ambDown: [0.012, 0.012, 0.016], disk: [0, 0, 0], stars: 0.7, exp: 1.85 },
  // dawn
  { h: 6.4, az: -74, el: 4.5, sun: [2.1, 1.35, 0.95], zen: [0.062, 0.095, 0.165], hor: [0.30, 0.30, 0.35], horSun: [1.05, 0.66, 0.46], glow: [0.55, 0.30, 0.18], gnd: [0.15, 0.155, 0.175], fog: [0.23, 0.25, 0.30], fogSun: [0.64, 0.46, 0.35], cLit: [0.95, 0.66, 0.52], cShade: [0.10, 0.115, 0.16], ambUp: [0.19, 0.24, 0.34], ambSide: [0.19, 0.185, 0.21], ambDown: [0.065, 0.06, 0.058], disk: [20, 11, 6.5], stars: 0.0, exp: 1.12 },
  { h: 9.0, az: -118, el: 24, sun: [3.2, 2.85, 2.4], zen: [0.11, 0.18, 0.32], hor: [0.43, 0.46, 0.50], horSun: [0.66, 0.60, 0.52], glow: [0.24, 0.19, 0.12], gnd: [0.20, 0.205, 0.215], fog: [0.31, 0.34, 0.39], fogSun: [0.55, 0.50, 0.42], cLit: [1.05, 0.98, 0.88], cShade: [0.17, 0.19, 0.24], ambUp: [0.28, 0.35, 0.48], ambSide: [0.25, 0.26, 0.28], ambDown: [0.095, 0.088, 0.078], disk: [26, 23, 18], stars: 0, exp: 0.92 },
  { h: 13.0, az: -205, el: 41, sun: [3.5, 3.25, 2.85], zen: [0.115, 0.185, 0.34], hor: [0.44, 0.47, 0.51], horSun: [0.58, 0.56, 0.52], glow: [0.16, 0.14, 0.10], gnd: [0.21, 0.21, 0.215], fog: [0.33, 0.36, 0.41], fogSun: [0.50, 0.48, 0.44], cLit: [1.1, 1.06, 0.98], cShade: [0.19, 0.21, 0.26], ambUp: [0.30, 0.37, 0.50], ambSide: [0.26, 0.27, 0.29], ambDown: [0.10, 0.093, 0.083], disk: [28, 26, 22], stars: 0, exp: 0.86 },
  { h: 16.2, az: -296, el: 20, sun: [4.6, 3.25, 1.85], zen: [0.082, 0.125, 0.235], hor: [0.40, 0.33, 0.31], horSun: [1.15, 0.70, 0.35], glow: [0.55, 0.29, 0.10], gnd: [0.19, 0.155, 0.14], fog: [0.27, 0.235, 0.235], fogSun: [0.80, 0.50, 0.26], cLit: [1.35, 0.86, 0.50], cShade: [0.125, 0.12, 0.155], ambUp: [0.22, 0.26, 0.37], ambSide: [0.26, 0.21, 0.18], ambDown: [0.095, 0.072, 0.052], disk: [30, 18, 7], stars: 0, exp: 0.94 },
  // the dying sun
  { h: 17.6, az: -326, el: 7.2, sun: [5.6, 2.30, 0.78], zen: [0.040, 0.052, 0.112], hor: [0.255, 0.150, 0.140], horSun: [1.75, 0.60, 0.15], glow: [1.05, 0.30, 0.055], gnd: [0.145, 0.085, 0.075], fog: [0.150, 0.103, 0.108], fogSun: [0.95, 0.36, 0.11], cLit: [1.65, 0.60, 0.215], cShade: [0.062, 0.043, 0.064], ambUp: [0.150, 0.170, 0.282], ambSide: [0.258, 0.168, 0.142], ambDown: [0.084, 0.054, 0.040], disk: [6.6, 1.38, 0.20], stars: 0, exp: 1.06 },
  { h: 18.4, az: -331, el: 1.6, sun: [2.6, 0.72, 0.22], zen: [0.022, 0.028, 0.075], hor: [0.145, 0.072, 0.088], horSun: [1.25, 0.27, 0.058], glow: [0.72, 0.13, 0.025], gnd: [0.078, 0.042, 0.048], fog: [0.085, 0.054, 0.073], fogSun: [0.55, 0.15, 0.058], cLit: [1.15, 0.27, 0.095], cShade: [0.034, 0.022, 0.042], ambUp: [0.074, 0.086, 0.165], ambSide: [0.122, 0.070, 0.077], ambDown: [0.038, 0.024, 0.023], disk: [10, 1.7, 0.32], stars: 0.08, exp: 1.34 },
  { h: 19.4, az: -337, el: -6, sun: [0, 0, 0], zen: [0.008, 0.012, 0.038], hor: [0.036, 0.030, 0.058], horSun: [0.24, 0.062, 0.058], glow: [0.10, 0.018, 0.012], gnd: [0.023, 0.020, 0.033], fog: [0.030, 0.028, 0.050], fogSun: [0.095, 0.040, 0.050], cLit: [0.16, 0.052, 0.060], cShade: [0.010, 0.010, 0.022], ambUp: [0.038, 0.047, 0.098], ambSide: [0.038, 0.030, 0.050], ambDown: [0.014, 0.012, 0.016], disk: [0, 0, 0], stars: 0.55, exp: 1.9 },
  { h: 21.0, az: -345, el: -22, sun: [0, 0, 0], zen: [0.0032, 0.0056, 0.0138], hor: [0.0135, 0.020, 0.037], horSun: [0.016, 0.020, 0.037], glow: [0, 0, 0], gnd: [0.009, 0.012, 0.021], fog: [0.012, 0.018, 0.032], fogSun: [0.013, 0.018, 0.032], cLit: [0.019, 0.027, 0.048], cShade: [0.004, 0.0055, 0.010], ambUp: [0.021, 0.031, 0.060], ambSide: [0.015, 0.020, 0.034], ambDown: [0.006, 0.007, 0.011], disk: [0, 0, 0], stars: 1, exp: 2.1 },
  { h: 24.0, az: -390, el: -38, sun: [0, 0, 0], zen: [0.0030, 0.0052, 0.0125], hor: [0.0125, 0.0185, 0.034], horSun: [0.0125, 0.018, 0.033], glow: [0, 0, 0], gnd: [0.008, 0.011, 0.019], fog: [0.011, 0.016, 0.029], fogSun: [0.011, 0.016, 0.029], cLit: [0.018, 0.026, 0.046], cShade: [0.0038, 0.0052, 0.0095], ambUp: [0.020, 0.030, 0.058], ambSide: [0.014, 0.019, 0.033], ambDown: [0.006, 0.007, 0.011], disk: [0, 0, 0], stars: 1, exp: 2.1 },
];

const WEATHERS = {
  clear:    { label: 'Clear',        cover: 0.455, cdens: 1.0,  dark: 0.0,  fog: 1.0, mist: 1.0, rain: 0.0, wet: 0.0, ash: 0.0, wind: 0.60, bolt: 0.0, sunDim: 0.0,  grey: 0.0,  ashTone: 0.0 },
  overcast: { label: 'Overcast',     cover: 0.745, cdens: 1.15, dark: 0.30, fog: 1.5, mist: 1.2, rain: 0.0, wet: 0.08, ash: 0.0, wind: 0.85, bolt: 0.0, sunDim: 0.80, grey: 0.68, ashTone: 0.0 },
  rain:     { label: 'Rain',         cover: 0.80,  cdens: 1.3,  dark: 0.46, fog: 2.1, mist: 1.25, rain: 0.7, wet: 1.0, ash: 0.0, wind: 1.05, bolt: 0.0, sunDim: 0.88, grey: 0.72, ashTone: 0.0 },
  storm:    { label: 'Thunderstorm', cover: 0.855, cdens: 1.55, dark: 0.68, fog: 2.2, mist: 1.15, rain: 1.0, wet: 1.0, ash: 0.0, wind: 1.9,  bolt: 1.0, sunDim: 0.93, grey: 0.74, ashTone: 0.0 },
  ashfall:  { label: 'Ash Fall',     cover: 0.70,  cdens: 1.2,  dark: 0.38, fog: 2.5, mist: 1.0, rain: 0.0, wet: 0.0, ash: 1.0, wind: 0.5,  bolt: 0.0, sunDim: 0.55, grey: 0.38, ashTone: 1.0 },
  fog:      { label: 'Thick Fog',    cover: 0.50,  cdens: 1.0,  dark: 0.12, fog: 6.2, mist: 2.2, rain: 0.0, wet: 0.22, ash: 0.0, wind: 0.28, bolt: 0.0, sunDim: 0.45, grey: 0.35, ashTone: 0.0 },
};
const WEATHER_KEYS = Object.keys(WEATHERS.clear).filter((k) => k !== 'label');

const GRADE_DEFAULT = { lift: [0.0, 0.0, 0.004], gamma: [1, 1, 1], gain: [1, 1, 1], sat: 1.0, contrast: 1.04, shadowTint: [0.93, 0.98, 1.10], highTint: [1.06, 1.0, 0.92], vignette: 0.30, bloom: 0.055 };
const PRESETS = {
  dyingsun:    { label: 'Dying Sun',    hour: 17.6, weather: 'clear', grade: {}, over: {} },
  ashendusk:   { label: 'Ashen Dusk',   hour: 18.25, weather: 'ashfall', grade: { sat: 0.78, contrast: 1.06, shadowTint: [0.97, 0.97, 1.02], highTint: [1.08, 0.99, 0.88], vignette: 0.36 }, over: { skyMul: [1.02, 0.82, 0.70], fogMul: [1.12, 0.92, 0.78], sunMul: [1.05, 0.82, 0.7], expMul: 1.02 } },
  bloodmoon:   { label: 'Blood Moon',   hour: 23.2, weather: 'clear', grade: { sat: 0.98, contrast: 1.08, lift: [0.003, 0.0, 0.003], shadowTint: [0.95, 0.95, 1.09], highTint: [1.09, 0.97, 0.91], vignette: 0.38, bloom: 0.07 }, over: { moonDisk: [2.5, 0.15, 0.052], moonLight: [0.80, 0.235, 0.165], moonSize: 4.6, moonAz: 38, moonEl: 15.5, zen: [0.0080, 0.0026, 0.0062], hor: [0.068, 0.0115, 0.0125], horSun: [0.20, 0.026, 0.017], gnd: [0.028, 0.0070, 0.0095], fog: [0.036, 0.0100, 0.0135], fogSun: [0.115, 0.020, 0.015], cLit: [0.16, 0.025, 0.017], cShade: [0.008, 0.0028, 0.0050], ambUp: [0.078, 0.052, 0.088], ambSide: [0.066, 0.034, 0.048], ambDown: [0.024, 0.012, 0.015], expMul: 1.16, stars: 0.55 } },
  greydawn:    { label: 'Grey Dawn',    hour: 6.7, weather: 'overcast', grade: { sat: 0.62, contrast: 1.02, shadowTint: [0.94, 0.99, 1.08], highTint: [1.0, 1.0, 1.0], lift: [0.004, 0.005, 0.008], vignette: 0.26 }, over: { fogMul: [1.0, 1.04, 1.1], cover: 0.70, expMul: 1.04 } },
  thunderstorm:{ label: 'Thunderstorm', hour: 17.1, weather: 'storm', grade: { sat: 0.80, contrast: 1.09, shadowTint: [0.90, 0.99, 1.12], highTint: [0.99, 1.0, 1.04], vignette: 0.38, bloom: 0.065 }, over: { skyMul: [0.72, 0.84, 1.04], fogMul: [0.72, 0.86, 1.08], expMul: 1.10 } },
  moonlitmist: { label: 'Moonlit Mist', hour: 22.0, weather: 'fog', grade: { sat: 0.86, contrast: 1.07, lift: [0.0, 0.002, 0.008], shadowTint: [0.90, 0.99, 1.14], highTint: [0.97, 1.0, 1.06], vignette: 0.34, bloom: 0.07 }, over: { moonDisk: [3.4, 3.9, 4.6], moonLight: [0.34, 0.47, 0.74], moonSize: 2.1, moonAz: 24, moonEl: 27, ambUp: [0.034, 0.055, 0.104], ambSide: [0.026, 0.040, 0.070], fog: [0.026, 0.042, 0.074], fogSun: [0.075, 0.105, 0.165], expMul: 1.0 } },
};
const WEATHER_ORDER = ['clear', 'overcast', 'rain', 'storm', 'ashfall', 'fog'];

function dirFromAzEl(azDeg, elDeg, out = V3()) {
  const a = azDeg * DEG, e = elDeg * DEG;
  return out.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

function sampleTimeKeys(hour) {
  const h = mod(hour, 24);
  let i = 0;
  while (i < TIME_KEYS.length - 2 && TIME_KEYS[i + 1].h <= h) i++;
  const a = TIME_KEYS[i], b = TIME_KEYS[i + 1];
  const t = sat((h - a.h) / (b.h - a.h));
  const out = {};
  for (const k of Object.keys(a)) {
    if (k === 'h') continue;
    out[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k], t);
  }
  return out;
}

function mixWeather(a, b, t) {
  const o = {};
  for (const k of WEATHER_KEYS) o[k] = lerp(a[k], b[k], t);
  return o;
}

// Combine hour + weather + preset overrides into every number the renderer needs.
// 'preset' is {over, grade} (already blended), 'extra' can force a sun breakthrough.
function computeEnvironment(hour, w, over = {}, grade = {}, extra = {}) {
  const k = sampleTimeKeys(hour);
  const O = (name) => over[name] ?? null;
  const v3 = (arr) => new THREE.Color(arr[0], arr[1], arr[2]);
  const mulArr = (a, m) => (m ? [a[0] * m[0], a[1] * m[1], a[2] * m[2]] : a);
  const mixArr = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const lumA = (a) => a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  const amtOver = over.amount ?? (Object.keys(over).length ? 1 : 0);
  const pick = (name, base) => (O(name) ? mixArr(base, O(name), amtOver) : base);

  const sunDir = dirFromAzEl(k.az, k.el);
  const sunBreak = extra.sunBreak || 0;
  const grey = w.grey * (1 - sunBreak * 0.75);
  // overcast skies drift toward a neutral slate of the same brightness
  const greyOf = (c, tone = [0.93, 0.98, 1.08], gain = 1.0) => {
    const l = lumA(c) * gain;
    return mixArr(c, [l * tone[0], l * tone[1], l * tone[2]], grey);
  };
  const ashT = [1.12, 0.98, 0.86];
  const tone = (c, g = 1) => (w.ashTone > 0 ? mixArr(greyOf(c, [0.93, 0.98, 1.08], g), mulArr(greyOf(c), ashT), w.ashTone) : greyOf(c, [0.93, 0.98, 1.08], g));
  const skyMul = O('skyMul') ? mixArr([1, 1, 1], over.skyMul, amtOver) : null;
  const fogMul = O('fogMul') ? mixArr([1, 1, 1], over.fogMul, amtOver) : null;
  const darkMul = 1 - w.dark * 0.34;

  let zen = mulArr(tone(pick('zen', k.zen), 1.35), skyMul);
  let hor = mulArr(tone(pick('hor', k.hor), 0.9), skyMul);
  let horSun = mulArr(tone(pick('horSun', k.horSun), 0.55), skyMul);
  const glow = mulArr(pick('glow', k.glow), skyMul).map((c) => c * (1 - w.sunDim * 0.85 * (1 - sunBreak)));
  let gnd = mulArr(tone(pick('gnd', k.gnd), 0.9), fogMul);
  let fog = mulArr(tone(pick('fog', k.fog), 0.95), fogMul);
  let fogSun = mulArr(mixArr(tone(pick('fogSun', k.fogSun), 0.7), tone(pick('fog', k.fog)), w.sunDim * 0.7 * (1 - sunBreak)), fogMul);
  zen = zen.map((c) => c * darkMul); hor = hor.map((c) => c * darkMul); horSun = horSun.map((c) => c * darkMul);
  const cLit = mixArr(tone(pick('cLit', k.cLit), 0.75), pick('cLit', k.cLit), sunBreak).map((c) => c * (1 - w.dark * 0.45 * (1 - sunBreak)));
  const cShade = tone(pick('cShade', k.cShade), 1.1).map((c) => c * (1 - w.dark * 0.35));

  const sunMul = O('sunMul') ? mixArr([1, 1, 1], over.sunMul, amtOver) : [1, 1, 1];
  const sunLight = mulArr(k.sun, sunMul).map((c) => c * (1 - w.sunDim * (1 - sunBreak * 0.92)));
  const disk = mulArr(k.disk, sunMul);

  // the moon rises opposite the dead sun
  const moonAz = O('moonAz') != null ? over.moonAz : 22;
  const moonEl = O('moonEl') != null ? over.moonEl : clamp(30 - k.el * 1.4, -20, 34);
  const moonDir = dirFromAzEl(moonAz, moonEl);
  const nightAmt = smooth(2.0, -7.0, k.el);
  const moonDisk = pick('moonDisk', [1.9, 2.1, 2.4]);
  const moonLightBase = pick('moonLight', [0.15, 0.21, 0.34]);
  const moonLight = moonLightBase.map((c) => c * nightAmt * (1 - w.sunDim * 0.62));

  // one shadowed directional light: sun by day, moon by night
  const useSun = k.el > -0.8 && nightAmt < 0.5;
  const lightDir = (useSun ? sunDir : moonDir).clone();
  if (lightDir.y < 0.045) { lightDir.y = 0.045; lightDir.normalize(); }
  const horizonFade = useSun ? smooth(-0.8, 2.2, k.el) : smooth(0.5, 0.25, nightAmt) * 0 + smooth(0.45, 0.85, nightAmt);
  const lightColor = (useSun ? sunLight : moonLight).map((c) => c * horizonFade);

  const ambGain = 1 + grey * 0.18;
  const ambUp = mulArr(tone(pick('ambUp', k.ambUp), 1.05), skyMul).map((c) => c * ambGain * (1 - w.dark * 0.22));
  const ambSide = mulArr(tone(pick('ambSide', k.ambSide), 1.05), skyMul).map((c) => c * ambGain * (1 - w.dark * 0.22));
  const ambDown = tone(pick('ambDown', k.ambDown)).map((c) => c * (1 - w.dark * 0.2));

  const stars = (O('stars') != null ? lerp(k.stars, over.stars, amtOver) : k.stars) * sat(1 - (w.cover - 0.45) * 2.2);
  const g = Object.assign({}, GRADE_DEFAULT, grade);

  return {
    hour, sunDir, moonDir, lightDir, isSun: useSun,
    lightColor: v3(lightColor), sunLight: v3(sunLight),
    zen: v3(zen), hor: v3(hor), horSun: v3(horSun), glow: v3(glow), gnd: v3(gnd),
    fog: v3(fog), fogSun: v3(fogSun), cLit: v3(cLit), cShade: v3(cShade),
    disk: v3(disk), diskRadius: 3.3 * DEG, diskVis: smooth(-4.2, -0.5, k.el),
    moonDisk: v3(moonDisk.map((c) => c * smooth(0.25, 0.8, nightAmt))), moonRadius: (O('moonSize') != null ? lerp(1.6, over.moonSize, amtOver) : 1.6) * DEG,
    ambUp: v3(ambUp), ambSide: v3(ambSide), ambDown: v3(ambDown),
    stars, night: nightAmt,
    cover: over.cover != null && Math.abs(w.cover - WEATHERS.overcast.cover) < 0.01 ? over.cover : w.cover,
    cdens: w.cdens, dark: w.dark,
    fogDensity: 0.00105 * w.fog, fogFalloff: 0.014 / (1 + (w.fog - 1) * 0.10), mist: 0.0105 * w.mist,
    rain: w.rain, ash: w.ash, wind: w.wind, bolt: w.bolt, sunBreak,
    exposure: k.exp * (O('expMul') != null ? lerp(1, over.expMul, amtOver) : 1) * (1 + grey * 0.05),
    grade: g,
  };
}

// ---------------------------------------------------------------- sky GLSL
const GLSL_SKY = /* glsl */`
uniform vec3 uSunDir, uMoonDir;
uniform vec3 uSkyZen, uSkyHor, uSkyHorSun, uSkyGlow, uSkyGnd, uFogCol, uFogSunCol;
uniform vec3 uDiskCol, uMoonDisk;
uniform float uDiskRadius, uDiskVis, uMoonRadius, uStars;
uniform vec3 uFlashCol; uniform vec4 uFlashDir; // xyz dir, w intensity
uniform float uTimeSky;
vec3 skyGradient(vec3 d) {
  float y = d.y;
  vec2 dh = normalize(d.xz + 1e-5), sh = normalize(uSunDir.xz + 1e-5);
  float az = saturate(dot(dh, sh) * 0.5 + 0.5);
  float toward = pow(az, 4.0);
  vec3 hor = mix(uSkyHor, uSkyHorSun, toward);
  vec3 c = mix(hor, uSkyZen, pow(saturate(y * 1.15), 0.46));
  c = mix(c, hor * 1.08, exp(-max(y, 0.0) * 13.0) * 0.55);
  float cs = saturate(dot(d, uSunDir));
  c += uSkyGlow * (pow(cs, 5.0) * 0.30 + pow(cs, 40.0) * 0.75) * (0.30 + 0.70 * exp(-abs(y) * 4.0));
  float cm = saturate(dot(d, uMoonDir));
  c += uMoonDisk * (pow(cm, 90.0) * 0.012 + pow(cm, 800.0) * 0.045);
  c = mix(c, mix(uSkyGnd, uFogSunCol * 0.45, toward * 0.65), smoothstep(0.015, -0.16, y));
  c += uFlashCol * uFlashDir.w * (0.06 + 0.5 * pow(saturate(dot(d, uFlashDir.xyz) * 0.5 + 0.5), 6.0)) * saturate(y * 2.0 + 0.7);
  return c;
}
vec3 sunAndMoon(vec3 d, sampler3D noise3) {
  vec3 c = vec3(0.0);
  // the dying sun: vast, limb darkened, banded by haze, wrapped in a ragged corona
  float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  if (uDiskVis > 0.001) {
    float R = uDiskRadius;
    float rr = ang / R;
    vec3 sx = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))), sy = cross(sx, uSunDir);
    vec2 sp = vec2(dot(d, sx), dot(d, sy)) / R;
    if (rr < 1.03) {
      float mu = sqrt(saturate(1.0 - rr * rr));
      vec3 limb = vec3(0.34 + 0.66 * pow(mu, 0.55), 0.18 + 0.82 * pow(mu, 0.85), 0.08 + 0.92 * pow(mu, 1.35));
      float gran = texture(noise3, vec3(sp * 0.9, 0.17)).g;
      float cells = texture(noise3, vec3(sp * 0.31 + 0.4, 0.61)).a;
      float spots = smoothstep(0.60, 0.74, texture(noise3, vec3(sp * 0.43, 0.83)).a);
      vec3 body = uDiskCol * limb * (0.80 + 0.30 * gran) * (0.80 + 0.40 * cells) * (1.0 - spots * 0.55);
      float bands = texture(noise3, vec3(sp.y * 0.74, sp.x * 0.05, 0.29)).a;
      body *= 1.0 - smoothstep(0.50, 0.66, bands) * 0.62 * smoothstep(0.7, -0.6, sp.y);
      c += body * smoothstep(1.012, 0.985, rr) * uDiskVis;
    }
    if (rr >= 0.97) {
      float a = atan(sp.y, sp.x);
      float flare = texture(noise3, vec3(a * 0.42, rr * 0.11, 0.47)).a;
      float cor = exp(-(rr - 1.0) * 4.6) * (0.45 + 1.25 * flare * flare) * 0.17 + exp(-(rr - 1.0) * 0.85) * 0.022;
      c += uDiskCol * vec3(1.0, 0.82, 0.66) * cor * smoothstep(0.97, 1.03, rr) * uDiskVis;
    }
  }
  if (dot(uMoonDisk, vec3(1.0)) > 0.001) {
    float ma = acos(clamp(dot(d, uMoonDir), -1.0, 1.0)) / uMoonRadius;
    vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoonDir);
    vec2 mp = vec2(dot(d, mx), dot(d, my)) / uMoonRadius;
    if (ma < 1.02) {
      float mz = sqrt(saturate(1.0 - ma * ma));
      vec3 sph = vec3(mp, mz);
      float maria = texture(noise3, sph * 0.55 + 0.2).a;
      float cr = texture(noise3, sph * 1.9).g, cr2 = texture(noise3, sph * 4.3 + 0.5).b;
      float shade = (0.55 + 0.45 * pow(mz, 0.5)) * (1.0 - smoothstep(0.47, 0.66, maria) * 0.52) * (0.72 + 0.4 * cr) * (0.82 + 0.3 * cr2);
      c += uMoonDisk * shade * smoothstep(1.012, 0.985, ma);
    }
    c += uMoonDisk * exp(-max(ma - 1.0, 0.0) * 2.4) * 0.028 * smoothstep(0.97, 1.05, ma);
  }
  if (uStars > 0.001 && d.y > -0.05) {
    for (int k = 0; k < 2; k++) {
      float sc = k == 0 ? 230.0 : 430.0;
      vec3 p = d * sc; vec3 cell = floor(p);
      float h = hash13(cell);
      if (h > (k == 0 ? 0.987 : 0.983)) {
        vec3 sp = cell + 0.2 + 0.6 * hash33(cell);
        float dd = length(p - normalize(sp) * length(p));
        float m = pow(hash13(cell + 7.0), 5.0);
        float tw = 0.78 + 0.22 * sin(uTimeSky * (1.7 + h * 5.0) + h * 300.0);
        c += mix(vec3(0.6, 0.72, 1.0), vec3(1.0, 0.86, 0.7), hash13(cell + 3.0)) * smoothstep(0.16 + m * 0.10, 0.0, dd) * (0.05 + m * 0.95) * tw * uStars * saturate(d.y * 7.0);
      }
    }
    vec3 mwn = normalize(vec3(0.52, 0.35, -0.78));
    float band = exp(-pow(dot(d, mwn) * 4.2, 2.0));
    float dust = texture(noise3, d * 1.7).a * texture(noise3, d * 4.9).g;
    c += vec3(0.0075, 0.0085, 0.0135) * band * smoothstep(0.12, 0.55, dust) * uStars * saturate(d.y * 5.0);
  }
  return c;
}
`;
