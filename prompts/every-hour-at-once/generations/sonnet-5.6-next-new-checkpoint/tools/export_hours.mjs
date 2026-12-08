// Writes hours/sun_moon.json from the same modules the renderer uses, with a check against the
// Hong Kong Observatory's published rise and set times.  Usage: node tools/export_hours.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, DAY, MINUTE_PAST, skyAt } from '../src/ephemeris.js';
import { buildHours } from '../src/hours.js';
import { SKY_W, SKY_H, elToV } from '../src/atmosphere.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const round = (v, n = 3) => +(+v).toFixed(n);
const rgb = (a) => a.map((v) => round(v, 4));
// scene-referred linear colour -> a screen preview (Reinhard + sRGB), only so a reader can picture it
const hex = (c) => '#' + c.map((v) => {
  const t = Math.max(0, v) / (1 + Math.max(0, v));
  const s = t <= 0.0031308 ? 12.92 * t : 1.055 * Math.pow(t, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, s) * 255).toString(16).padStart(2, '0');
}).join('');
const colour = (c) => ({ linear: rgb(c), preview: hex(c) });
const norm = (c) => { const m = Math.max(...c, 1e-9); return c.map((v) => v / m); };

// find rise / set to the minute (apparent altitude of the upper limb crossing the horizon)
function events(body, dayOffset) {
  const out = {};
  let prev = skyAt(0, dayOffset)[body].alt + 0.26;
  for (let m = 1; m < 24 * 60; m++) {
    const cur = skyAt(m / 60, dayOffset)[body].alt + 0.26;
    const stamp = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (prev < 0 && cur >= 0) out.rise = stamp;
    if (prev >= 0 && cur < 0) out.set = stamp;
    prev = cur;
  }
  return out;
}

const hours = buildHours();
const sample = (h, el, dAzDeg) => {
  const j = Math.min(SKY_H - 1, Math.max(0, Math.floor(elToV((el * Math.PI) / 180) * SKY_H)));
  const i = Math.min(SKY_W - 1, Math.floor((dAzDeg / 180) * SKY_W));
  const o = (j * SKY_W + i) * 3;
  return [h.table[o], h.table[o + 1], h.table[o + 2]];
};

const doc = {
  site: SITE,
  date: `${DAY.year}-${String(DAY.month).padStart(2, '0')}-${String(DAY.day).padStart(2, '0')} 05:00 to ${DAY.year}-09-23 05:00, Hong Kong time (UTC+8)`,
  sampled_at: `each wedge is lit for hh:${MINUTE_PAST}`,
  angles: 'degrees; azimuth clockwise from true north; altitude is apparent (refraction included, Moon topocentric)',
  frames: 'inside every wedge, radially outward is north and the clockwise tangent is east, so each wedge casts its own correct shadows',
  colours: 'linear = scene-referred linear RGB in the renderer\'s exposed units; preview = that value through a simple tone curve, for reading only',
  method: 'Sun and Moon from the algorithms in J. Meeus, Astronomical Algorithms (2nd ed.), chapters 25, 47, 40, 48, implemented in src/ephemeris.js. Sky colours from a single-scattering atmosphere (src/atmosphere.js) plus twilight, airglow and city-glow terms (src/hours.js).',
  sources: [
    'Hong Kong Observatory open data, sunrise/sunset (SRS): https://data.weather.gov.hk/weatherAPI/opendata/opendata.php?dataType=SRS&year=2026&month=9&day=22&rformat=json',
    'Hong Kong Observatory open data, moonrise/moonset (MRS): https://data.weather.gov.hk/weatherAPI/opendata/opendata.php?dataType=MRS&year=2026&month=9&day=22&rformat=json (and day=23)',
    'Hong Kong Observatory almanac 2026: https://www.hko.gov.hk/en/gts/astron2026/almanac2026_index.htm',
    'Moon phases, September 2026 (full moon 26 Sep): https://www.moongiant.com/moonphases/september/2026/ and https://www.almanac.com/tool/2026-moon-phase-calendar',
  ],
  check_against_observatory: {
    '2026-09-22': {
      observatory: { sunrise: '06:12', sun_transit: '12:16', sunset: '18:20', moonrise: '15:35', moonset: '01:54' },
      this_model: { sun: events('sun', 0), moon: events('moon', 0) },
    },
    '2026-09-23': {
      observatory: { sunrise: '06:12', sunset: '18:19', moonrise: '16:12', moonset: '02:49' },
      this_model: { sun: events('sun', 1), moon: events('moon', 1) },
    },
  },
  hours: hours.map((h) => ({
    wedge: h.k,
    clockwise_angle_deg: h.k * 15,
    local_time: `${String(h.hour).padStart(2, '0')}:${String(h.minute).padStart(2, '0')}`,
    date: h.sky.dayOffset ? '2026-09-23' : '2026-09-22',
    film_seconds: [6 + 3.75 * h.k, round(9.75 + 3.75 * h.k, 2)],
    sun: { azimuth: round(h.sunAz, 2), altitude: round(h.sunAlt, 2), direct_colour: h.useSun ? colour(norm(h.sunColor)) : null, atmospheric_transmittance_rgb: h.useSun ? rgb(h.sunColor) : null },
    moon: { azimuth: round(h.moonAz, 2), altitude: round(h.moonAlt, 2), illuminated: round(h.moonIllum, 3), waxing: h.sky.moon.waxing },
    key_light: { from: h.useSun ? 'sun' : h.moonAlt > -1 && h.moonI[2] > 0 ? 'moon' : 'none (city glow only)', colour: colour(h.keyI) },
    sky: {
      zenith: colour(sample(h, 89, 90)),
      horizon_towards_sun: colour(sample(h, 2, 1)),
      horizon_away_from_sun: colour(sample(h, 2, 179)),
      haze: colour(h.fog),
      cloud_sea_tops: colour(h.cloudLit),
      cloud_sea_hollows: colour(h.cloudDark),
    },
    ambient: { from_above: colour(h.ambUp), from_sides: colour(h.ambSide), from_below: colour(h.ambDown) },
    exposure: round(h.exposure, 2),
    weather: { rain: h.rain, wet_ground: h.wet, haze: h.haze, cirrus: h.cirrus, stars: round(h.starAmt, 2) },
    lights_on: { street_lamps: h.lamps, neon: h.neon, shopfronts: h.shop, office_windows: h.office, home_windows: h.resi },
  })),
};

fs.mkdirSync(path.join(ROOT, 'hours'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'hours', 'sun_moon.json'), JSON.stringify(doc, null, 1));
console.log(JSON.stringify(doc.check_against_observatory));
for (const h of doc.hours) console.log(h.wedge, h.local_time, 'sun', h.sun.altitude, h.sun.azimuth, 'moon', h.moon.altitude, h.moon.illuminated, h.key_light.from, h.sky.zenith.preview, h.sky.horizon_towards_sun.preview, h.key_light.colour.preview);
