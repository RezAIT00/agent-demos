// ---------------------------------------------------------------------------
// Weather model: every system (waves, foam, spray, clouds, sail plan, rain,
// sound) reads the same small set of physical parameters.
// ---------------------------------------------------------------------------
const beaufortWind = B => 0.836 * Math.pow(Math.max(0, B), 1.5);       // U10 m/s
const windBeaufort = U => Math.pow(Math.max(0, U) / 0.836, 2 / 3);

// Sea state derived from wind alone (used by the wind slider and as preset base)
function seaFromWind(U) {
  return {
    seaHs: Math.min(11.5, 0.0145 * U * U),
    seaL: clamp(0.28 * U * U + 4.0, 5, 190),
    chop: lerp(0.75, 1.08, smooth(3, 14, U)) - 0.08 * smooth(22, 30, U),
    foam: smooth(5.2, 22, U),
    streaks: smooth(13, 27, U),
    spray: smooth(8, 24, U),
  };
}

// Sail plan the way a crew would set it for a given wind (continuous, 0..1)
function sailPlanFor(U) {
  const B = windBeaufort(U);
  return {
    royal: 1 - smooth(5.3, 6.2, B),
    tgallant: 1 - smooth(6.1, 7.0, B),
    reef: smooth(6.4, 8.8, B) * 0.72,
    course: 1 - smooth(8.2, 9.2, B),
    jibOuter: 1 - smooth(5.6, 6.6, B),
    jibInner: 1 - smooth(7.4, 8.4, B),
    staysail: 1 - smooth(6.4, 7.6, B),
    spanker: 1 - smooth(6.8, 7.8, B),
    storm: smooth(8.4, 9.3, B),
    topsail: 1 - 0.0 * B,
  };
}

const shipSpeedFor = U => makeCurve([[0, 0.2], [2.5, 1.25], [5, 2.9], [9.5, 5.2], [15, 6.1], [22, 5.1], [30, 3.8]])(U);
const heelFor = U => makeCurve([[0, 0], [2.5, 3.2], [5, 5.0], [9.5, 8.2], [15, 11.5], [23, 13.5], [30, 14.5]])(U);

// Presets. wind in m/s; windDir = direction the wind blows TOWARD (deg, 0 = +x = ship's bow).
const PRESETS = {
  calm: {
    name: 'Calm dawn', wind: 2.6, windDir: 38, swellHs: 0.46, swellL: 92, swellDir: 205,
    cloudCover: 0.07, cloudType: 0.10, cloudBase: 1900, cloudThick: 700, cloudDensity: 0.38, cirrus: 0.62,
    vis: 24000, fogH: 700, fogPatch: 0.0, mist: 0.80, haze: 1.8, rain: 0, lightning: 0, wet: 0.0, overcast: 0.0,
  },
  trade: {
    name: 'Trade wind', wind: 9.6, windDir: 36, swellHs: 0.9, swellL: 130, swellDir: 60,
    cloudCover: 0.40, cloudType: 0.55, cloudBase: 900, cloudThick: 1500, cloudDensity: 1.0, cirrus: 0.18,
    vis: 36000, fogH: 1200, fogPatch: 0.0, mist: 0.0, haze: 1.0, rain: 0, lightning: 0, wet: 0.06, overcast: 0.0,
  },
  fog: {
    name: 'Sea fog', wind: 3.8, windDir: 32, swellHs: 1.1, swellL: 118, swellDir: 70,
    cloudCover: 0.80, cloudType: 0.08, cloudBase: 500, cloudThick: 700, cloudDensity: 0.7, cirrus: 0.0,
    vis: 330, fogH: 95, fogPatch: 0.8, mist: 0.5, haze: 2.5, rain: 0, lightning: 0, wet: 0.55, overcast: 0.35,
  },
  gale: {
    name: 'Gale & thunderstorm', wind: 24.0, windDir: 40, swellHs: 1.6, swellL: 190, swellDir: 28,
    cloudCover: 0.97, cloudType: 0.92, cloudBase: 520, cloudThick: 3600, cloudDensity: 1.5, cirrus: 0.0,
    vis: 3200, fogH: 600, fogPatch: 0.25, mist: 0.2, haze: 2.6, rain: 0.92, lightning: 9, wet: 1.0, overcast: 0.92,
  },
  clearing: {
    name: 'Clearing', wind: 11.5, windDir: 40, swellHs: 3.6, swellL: 165, swellDir: 36,
    cloudCover: 0.43, cloudType: 0.6, cloudBase: 950, cloudThick: 1700, cloudDensity: 1.05, cirrus: 0.12,
    vis: 24000, fogH: 800, fogPatch: 0.0, mist: 0.05, haze: 1.2, rain: 0, lightning: 0, wet: 0.82, overcast: 0.0,
    seaHsOverride: 1.9, seaLOverride: 62, foamOverride: 0.14, streaksOverride: 0.05, sprayOverride: 0.18, biolum: 1.0,
  },
};

function fullWeather(p) {
  const s = seaFromWind(p.wind);
  const w = Object.assign({}, p, s);
  if (p.seaHsOverride !== undefined) w.seaHs = p.seaHsOverride;
  if (p.seaLOverride !== undefined) w.seaL = p.seaLOverride;
  if (p.foamOverride !== undefined) w.foam = p.foamOverride;
  if (p.streaksOverride !== undefined) w.streaks = p.streaksOverride;
  if (p.sprayOverride !== undefined) w.spray = p.sprayOverride;
  w.biolum = p.biolum || 0;
  w.speed = shipSpeedFor(p.wind);
  w.heel = heelFor(p.wind);
  w.sails = sailPlanFor(p.wind);
  return w;
}

const NUMERIC_KEYS = ['wind', 'windDir', 'swellHs', 'swellL', 'swellDir', 'cloudCover', 'cloudType', 'cloudBase', 'cloudThick', 'cloudDensity', 'cirrus',
  'vis', 'fogH', 'fogPatch', 'mist', 'haze', 'rain', 'lightning', 'wet', 'overcast', 'seaHs', 'seaL', 'chop', 'foam', 'streaks', 'spray', 'biolum', 'speed', 'heel'];

function lerpWeather(a, b, t) {
  const w = {};
  for (const k of NUMERIC_KEYS) {
    if (k === 'vis') w[k] = Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t));
    else if (k === 'windDir' || k === 'swellDir') { let d = ((b[k] - a[k] + 540) % 360) - 180; w[k] = a[k] + d * t; }
    else w[k] = lerp(a[k], b[k], t);
  }
  w.sails = {};
  for (const k in a.sails) w.sails[k] = lerp(a.sails[k], b.sails[k], t);
  return w;
}

// ---------------------------------------------------------------------------
// Sun and moon. tod = hours (may run past 24 in the film).
// ---------------------------------------------------------------------------
const SUN_EL_KEYS = [[0, -38], [3, -24], [4.2, -13], [5.0, -7.2], [5.6, -0.6], [5.9, 2.8], [6.5, 9], [9, 34], [12, 56], [15, 36], [17, 15], [18.0, 5.0], [18.6, -0.8], [19.4, -8], [21, -22], [22.5, -33], [24, -38]];
const sunElCurve = makeCurve(SUN_EL_KEYS);
function sunAzimuth(tod) {
  const h = ((tod % 24) + 24) % 24;
  if (h >= 5.5 && h <= 18.5) return 14 + (h - 5.5) / 13 * 152;
  const u = h > 18.5 ? (h - 18.5) / 11 : (h + 5.5) / 11;
  return 166 + u * 208;
}
function sunDirAt(tod, out = V3()) {
  const h = ((tod % 24) + 24) % 24;
  return dirFromAzEl(sunAzimuth(h), sunElCurve(h), out);
}
function moonDirAt(tod, phase, out = V3()) {
  const h = ((tod % 24) + 24) % 24;
  const night = h < 12 ? h + 24 : h;
  const az = 57 + (night - 28.4) * 5.5;
  const el = clamp(12.0 - Math.pow((night - 28.4) / 5.0, 2) * 10, -12, 55);
  return dirFromAzEl(az, el, out);
}

// ---------------------------------------------------------------------------
// The 60 s film: continuous weather + time of day.
// ---------------------------------------------------------------------------
const FILM_LEN = 60;
const FILM_WEATHER_KEYS = [
  [0.0, 'calm'], [6.4, 'calm'], [9.4, 'trade'], [19.0, 'trade'], [25.2, 'lightair'], [27.6, 'fog'], [34.2, 'fog'],
  [36.6, 'building'], [39.6, 'gale'], [42.0, 'storm'], [47.6, 'storm'], [50.2, 'clearing'], [60.0, 'clearing'],
];
const FILM_TOD = makeCurve([
  [0, 5.86], [3, 6.0], [6.4, 6.35], [8.0, 8.6], [9.6, 11.2], [18, 13.4], [22, 14.8], [26.2, 17.1], [27.6, 18.05], [34.2, 18.5],
  [36.5, 18.80], [38.2, 19.05], [40.5, 20.6], [43, 22.0], [47.6, 23.2], [50.0, 27.45], [55, 28.2], [57.5, 28.72], [60, 29.24],
]);

let FILM_STATES = null;
function filmStates() {
  if (FILM_STATES) return FILM_STATES;
  const calm = fullWeather(PRESETS.calm), trade = fullWeather(PRESETS.trade), fog = fullWeather(PRESETS.fog),
    gale = fullWeather(PRESETS.gale), clearing = fullWeather(PRESETS.clearing);
  const lightair = fullWeather(Object.assign({}, PRESETS.trade, { wind: 6.2, cloudCover: 0.52, cloudType: 0.35, vis: 12000, haze: 1.7, mist: 0.25, wet: 0.15 }));
  const building = fullWeather(Object.assign({}, PRESETS.gale, { wind: 16.5, cloudCover: 0.88, cloudType: 0.62, cloudBase: 650, cloudThick: 2300, vis: 7000, rain: 0.25, lightning: 2, wet: 0.75, overcast: 0.65, swellHs: 1.5 }));
  const storm = fullWeather(Object.assign({}, PRESETS.gale, { wind: 25.6, rain: 1.0, lightning: 12 }));
  FILM_STATES = { calm, trade, lightair, fog, building, gale, storm, clearing };
  return FILM_STATES;
}
function filmWeather(t) {
  const S = filmStates();
  const K = FILM_WEATHER_KEYS;
  if (t <= K[0][0]) return lerpWeather(S[K[0][1]], S[K[0][1]], 0);
  for (let i = 0; i < K.length - 1; i++) {
    if (t <= K[i + 1][0]) {
      const u = smooth(0, 1, (t - K[i][0]) / (K[i + 1][0] - K[i][0]));
      return lerpWeather(S[K[i][1]], S[K[i + 1][1]], u);
    }
  }
  return lerpWeather(S[K[K.length - 1][1]], S[K[K.length - 1][1]], 0);
}
const filmTod = t => FILM_TOD(t);
