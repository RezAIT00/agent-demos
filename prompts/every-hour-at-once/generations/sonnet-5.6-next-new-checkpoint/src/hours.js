// Everything that makes one hour its own: real sun and moon, sky, exposure, ambient light,
// haze, weather, and which artificial lights are on.
import { wedgeSky } from './ephemeris.js';
import { skyTable, SKY_W, SKY_H, vToEl, transmittance } from './atmosphere.js';
import { D2R, clamp, smooth, lerp } from './math.js';

export const WEDGES = 24;
export const WEDGE_ANGLE = (Math.PI * 2) / WEDGES;
export const thetaOf = (k) => k * WEDGE_ANGLE; // wedge bisector, clockwise from -Z seen from above

// local compass in wedge k: radially outward = north, clockwise tangent = east
export function compassDir(k, azDeg, altDeg) {
  const th = thetaOf(k);
  const N = [Math.sin(th), 0, -Math.cos(th)];
  const E = [Math.cos(th), 0, Math.sin(th)];
  const a = azDeg * D2R, e = altDeg * D2R;
  const ce = Math.cos(e);
  return [
    ce * (Math.cos(a) * N[0] + Math.sin(a) * E[0]),
    Math.sin(e),
    ce * (Math.cos(a) * N[2] + Math.sin(a) * E[2]),
  ];
}

// indices: 0=5am 1=6am 2=7am 3=8am 4=9am 5=10am 6=11am 7=noon 8=1pm 9=2pm 10=3pm 11=4pm 12=5pm
// 13=6pm 14=7pm 15=8pm 16=9pm 17=10pm 18=11pm 19=0am 20=1am 21=2am 22=3am 23=4am
const OFFICE = [.09, .15, .3, .62, .75, .72, .72, .6, .72, .74, .8, .76, .8, .82, .6, .74, .6, .46, .33, .22, .12, .07, .05, .06];
const RESI = [.14, .3, .28, .14, .07, .06, .05, .06, .05, .05, .14, .07, .12, .33, .56, .68, .7, .64, .5, .33, .18, .09, .06, .08];
const SHOP = [.18, .35, .8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, .95, .72, .4, .22, .12, .08, .16];
const LAMPS = [1, .25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
const NEON = [.12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .12, .75, 1, 1, 1, .95, .85, .65, .4, .28, .2];
export const TRAFFIC = [.14, .34, .62, .92, 1, .75, .75, .82, .75, .75, .65, .86, 1, 1, .85, .72, .66, .56, .46, .36, .22, .13, .08, .13];
export const CROWD = [.1, .28, .55, .85, 1, .8, .8, 1, .85, .75, .6, .9, 1, 1, .92, .92, .88, .74, .46, .3, .18, .08, .045, .09];
const WET = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, .9, .35, .15, .15, .2, .4, .75, .45, .25, .15, .1, .08, .05];
const RAIN = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const HAZE = [.55, 1, .85, .55, .3, .18, .12, .1, .1, .12, .35, .2, .22, .3, .22, .16, .14, .14, .16, .18, .2, .22, .26, .36];
const CIRRUS = [.45, .75, .5, .3, .2, .15, .12, .12, .15, .2, .8, .45, .45, .65, .5, .3, .25, .2, .2, .2, .2, .15, .12, .25];

// cloud sea seen from above: [lit tops], [hollows] — the ring of colour around the disc
const CLOUD = [
  [[0.16, 0.17, 0.36], [0.035, 0.04, 0.11]], // 5
  [[1.25, 0.56, 0.5], [0.2, 0.13, 0.26]], // 6 pink dawn
  [[1.25, 0.82, 0.62], [0.33, 0.29, 0.42]], // 7
  [[1.12, 0.98, 0.86], [0.4, 0.45, 0.6]], // 8
  [[1.05, 1.03, 1.0], [0.42, 0.52, 0.72]], // 9
  [[1.06, 1.06, 1.05], [0.44, 0.55, 0.76]], // 10
  [[1.1, 1.1, 1.09], [0.46, 0.56, 0.77]], // 11
  [[1.16, 1.15, 1.12], [0.48, 0.58, 0.78]], // 12
  [[1.12, 1.1, 1.06], [0.46, 0.55, 0.74]], // 13
  [[1.08, 1.03, 0.96], [0.43, 0.5, 0.68]], // 14
  [[0.62, 0.66, 0.74], [0.2, 0.24, 0.34]], // 15 rain
  [[1.12, 0.96, 0.74], [0.38, 0.4, 0.56]], // 16
  [[1.38, 0.86, 0.36], [0.34, 0.24, 0.34]], // 17 gold
  [[1.4, 0.5, 0.22], [0.26, 0.1, 0.27]], // 18 sunset
  [[0.44, 0.24, 0.68], [0.08, 0.06, 0.22]], // 19 violet
  [[0.13, 0.15, 0.44], [0.025, 0.035, 0.13]], // 20
  [[0.075, 0.11, 0.3], [0.014, 0.022, 0.08]], // 21
  [[0.06, 0.09, 0.24], [0.011, 0.018, 0.062]], // 22
  [[0.05, 0.075, 0.2], [0.009, 0.015, 0.05]], // 23
  [[0.04, 0.062, 0.165], [0.008, 0.012, 0.04]], // 0
  [[0.032, 0.046, 0.12], [0.006, 0.009, 0.028]], // 1
  [[0.022, 0.032, 0.082], [0.004, 0.006, 0.019]], // 2
  [[0.012, 0.017, 0.044], [0.003, 0.004, 0.011]], // 3 black
  [[0.022, 0.03, 0.082], [0.005, 0.007, 0.022]], // 4
];

const EXPOSURE_TRIM = [1, 1.05, 0.92, 0.95, 0.98, 0.96, 0.95, 0.93, 0.95, 0.97, 0.9, 1.0, 1.0, 1.05, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

export function buildHours() {
  const hours = [];
  const tNoon = transmittance(0, Math.sin(68 * D2R), [0, 0, 0]);
  for (let k = 0; k < WEDGES; k++) {
    const sky = wedgeSky(k);
    const sunAlt = sky.sun.alt, moonAlt = sky.moon.alt;
    const sunDir = compassDir(k, sky.sun.az, sunAlt);
    const moonDir = compassDir(k, sky.moon.az, moonAlt);
    const T = transmittance(0, Math.sin(Math.max(sunAlt, 0.4) * D2R), [0, 0, 0]);
    const sunUp = smooth(-0.9, 0.9, sunAlt);
    const rain = RAIN[k];

    const dayness = smooth(-6, 10, sunAlt);
    const twilight = smooth(-19, -7, sunAlt) * (1 - smooth(-1, 8, sunAlt));
    const night = 1 - smooth(-14, 1, sunAlt);

    // exposure: partial compensation, so golden hours stay moody and noon is bright
    const eh = Math.max(0.02, ((T[0] + T[1] + T[2]) / 3) * Math.max(0, Math.sin(sunAlt * D2R)) + 0.07 * dayness);
    const exposure = Math.min(46, 9.4 * Math.pow(((tNoon[0] + tNoon[1] + tNoon[2]) / 3) * 0.93 / eh, 0.52)) * EXPOSURE_TRIM[k];

    // key light: the sun while it is up, otherwise the moon
    const sunI = [0, 0, 0];
    const sunStrength = exposure * 0.36 * sunUp * (rain ? 0.16 : 1);
    // grazing light is golden-orange rather than the pure red of the direct beam alone
    const low = 1 - smooth(1, 12, sunAlt);
    const warm = [T[0], Math.max(T[1], T[0] * 0.46), Math.max(T[2], T[0] * 0.2)];
    for (let c = 0; c < 3; c++) sunI[c] = lerp(T[c], warm[c], low) * sunStrength;
    if (sunAlt < 6 && sunAlt > -1) { // keep the first and last rays readable
      const boost = 1 + 1.3 * (1 - smooth(1, 6, sunAlt));
      for (let c = 0; c < 3; c++) sunI[c] *= boost;
    }
    const moonUp = smooth(-1, 8, moonAlt) * night;
    const moonK = moonUp * sky.moon.illum;
    const moonI = [0.15 * moonK, 0.21 * moonK, 0.36 * moonK];
    const useSun = sunAlt > -0.9;
    // surfaces are never lit from lower than 10 degrees: grazing light turns every bump into a chequer
    const lift = (d) => { const m = Math.sin(10 * (Math.PI / 180)); if (d[1] >= m) return d; const s = Math.sqrt(1 - m * m) / (Math.hypot(d[0], d[2]) || 1); return [d[0] * s, m, d[2] * s]; };
    const keyDir = useSun ? lift(sunDir) : moonAlt > -1 ? lift(moonDir) : [0.3, 0.8, 0.4];
    const keyI = useSun ? sunI : moonI;

    // sky table in exposed units
    const lightEl = Math.max(sunAlt, -12) * D2R;
    const table = skyTable(lightEl, dayness > 0 || twilight > 0 ? exposure * (sunAlt > -8 ? 1 : 0) : 0);
    const moonTable = moonK > 0.01 ? skyTable(Math.max(moonAlt, 3) * D2R, 0.13 * moonK, [0.55, 0.72, 1.0]) : null;
    const sunAz = sky.sun.az * D2R, moonAz = sky.moon.az * D2R;
    for (let j = 0; j < SKY_H; j++) {
      const el = vToEl((j + 0.5) / SKY_H);
      const h = Math.pow(1 - Math.min(1, Math.abs(el) / (Math.PI / 2)), 3);
      for (let i = 0; i < SKY_W; i++) {
        const dAz = ((i + 0.5) / SKY_W) * Math.PI;
        const idx = (j * SKY_W + i) * 3;
        let r = table[idx], g = table[idx + 1], b = table[idx + 2];
        const toward = Math.pow(0.5 + 0.5 * Math.cos(dAz), 3);
        // deep twilight the single-scattering model cannot reach
        if (twilight > 0) {
          r += twilight * (lerp(0.011, 0.05, h) + 0.13 * toward * h * h);
          g += twilight * (lerp(0.028, 0.085, h) + 0.052 * toward * h * h);
          b += twilight * (lerp(0.095, 0.2, h) + 0.05 * toward * h * h);
        }
        if (night > 0) { // airglow and the city's own glow on the haze
          r += night * (lerp(0.0035, 0.011, h) + 0.05 * h * h * h);
          g += night * (lerp(0.0065, 0.017, h) + 0.028 * h * h * h);
          b += night * (lerp(0.018, 0.036, h) + 0.022 * h * h * h);
        }
        if (moonTable) {
          r += moonTable[idx]; g += moonTable[idx + 1]; b += moonTable[idx + 2];
        }
        if (rain) { // an overcast veil, brighter low in the west where the shower is passing
          const grey = (r + g + b) / 3;
          const veil = lerp(0.3, 0.62, h) + 0.1 * toward;
          r = lerp(r, grey * 0.2 + veil * 0.82, 0.8); g = lerp(g, grey * 0.2 + veil * 0.88, 0.8); b = lerp(b, grey * 0.2 + veil * 1.0, 0.78);
        }
        table[idx] = r; table[idx + 1] = g; table[idx + 2] = b;
      }
    }

    // irradiance from the sky table -> ambient for up, sideways and the ground bounce
    const up = [0, 0, 0], hor = [0, 0, 0];
    let wu = 0, wh = 0;
    for (let j = 0; j < SKY_H; j++) {
      const v0 = j / SKY_H, v1 = (j + 1) / SKY_H;
      const el = vToEl((v0 + v1) / 2);
      if (el < 0) continue;
      const dEl = vToEl(v1) - vToEl(v0);
      const sa = Math.cos(el) * dEl;
      for (let i = 0; i < SKY_W; i += 4) {
        const idx = (j * SKY_W + i) * 3;
        const a = Math.sin(el) * sa, b = Math.cos(el) * sa;
        for (let c = 0; c < 3; c++) { up[c] += table[idx + c] * a; hor[c] += table[idx + c] * b; }
        wu += a; wh += b;
      }
    }
    for (let c = 0; c < 3; c++) { up[c] /= wu; hor[c] /= wh; }
    const ambUp = [up[0] * 1.05, up[1] * 1.05, up[2] * 1.1];
    const ambSide = [lerp(up[0], hor[0], 0.6) * 0.82, lerp(up[1], hor[1], 0.6) * 0.82, lerp(up[2], hor[2], 0.6) * 0.86];
    const sunGround = Math.max(0, Math.sin(sunAlt * D2R));
    const ambDown = [0, 1, 2].map((c) => (sunI[c] * sunGround + up[c]) * [0.17, 0.15, 0.12][c] + night * [0.03, 0.019, 0.011][c]);
    // city light scattered back down at night
    const glow = smooth(-2, -12, sunAlt) * (0.35 + 0.65 * Math.max(NEON[k], SHOP[k]));
    for (let c = 0; c < 3; c++) {
      ambSide[c] += glow * [0.105, 0.07, 0.056][c];
      ambUp[c] += glow * [0.037, 0.032, 0.04][c];
      ambDown[c] += glow * [0.1, 0.064, 0.042][c];
    }

    // the night is deep blue rather than black: moonlit air
    for (let c = 0; c < 3; c++) {
      ambUp[c] += night * [0.026, 0.047, 0.1][c];
      ambSide[c] += night * [0.018, 0.032, 0.068][c];
    }

    // after moonset the city's own skyglow is all there is; Hong Kong never goes properly dark
    const smallHours = k === 20 ? 1.6 : k >= 21 ? 2.6 : 1;
    for (let c = 0; c < 3; c++) { ambUp[c] *= smallHours; ambSide[c] *= smallHours; ambDown[c] *= 1 + (smallHours - 1) * 0.4; }

    // by day the sky and the bright city fill the shadows generously, or street shade goes black
    const fill = smooth(2, 22, sunAlt);
    for (let c = 0; c < 3; c++) { ambUp[c] *= 1 + 1.05 * fill; ambSide[c] *= 1 + 0.7 * fill; ambDown[c] *= 1 + 0.25 * fill; }

    // haze colour: the horizon sky, averaged around
    const fog = [0, 0, 0];
    let fw = 0;
    for (let j = 0; j < SKY_H; j++) {
      const el = vToEl((j + 0.5) / SKY_H);
      if (el < 0.01 || el > 0.1) continue;
      for (let i = 0; i < SKY_W; i += 2) {
        const idx = (j * SKY_W + i) * 3;
        for (let c = 0; c < 3; c++) fog[c] += table[idx + c];
        fw++;
      }
    }
    for (let c = 0; c < 3; c++) fog[c] = (fog[c] / fw) * 0.9;

    const lampsOn = LAMPS[k];
    // artificial light brightness relative to the exposure of this hour
    const emis = lerp(1.0, 0.3, dayness) + 0.08 * twilight;

    hours.push({
      k, hour: sky.hour, minute: sky.minute, sky, sunAlt, moonAlt,
      sunAz: sky.sun.az, moonAz: sky.moon.az, moonIllum: sky.moon.illum,
      sunDir, moonDir, keyDir, keyI, sunI, moonI, useSun,
      sunColor: T,
      exposure, table, ambUp, ambSide, ambDown, fog,
      fogDensity: 0.00007 + 0.00009 * HAZE[k] + rain * 0.0003,
      haze: HAZE[k], wet: WET[k], rain,
      emis, lamps: lampsOn, neon: NEON[k], office: OFFICE[k], resi: RESI[k], shop: SHOP[k],
      traffic: TRAFFIC[k], crowd: CROWD[k],
      night, dayness, twilight,
      cloudLit: CLOUD[k][0], cloudDark: CLOUD[k][1],
      cirrus: CIRRUS[k],
      starAmt: smooth(-8, -18, sunAlt) * 0.8,
      sunAzRad: sunAz, moonAzRad: moonAz,
    });
  }
  return hours;
}

// The disc breathes: gaps widen to ~60 m and close to ~30 m over 50 s (widest in the opening frame).
// Each wedge slides out along its bisector by this much; a gap is 2 * GAP_HALF + 0.261 * slide.
export const GAP_HALF = 10; // metres each face is set back from the 15 degree boundary
export const breathe = (t) => 38 + 115 * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / 50));

// piecewise smooth looping keyframes over the 100 s film
export function loopKeys(t, keys) {
  t = ((t % 100) + 100) % 100;
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t >= t0 && t <= t1) return lerp(v0, v1, smooth(t0, t1, t));
  }
  return keys[keys.length - 1][1];
}

// 7 p.m. towers light floor by floor; after midnight they go dark floor by floor
export function officeFraction(k, t, base) {
  if (k === 14) return loopKeys(t, [[0, 0.6], [18, 0.25], [56, 0.14], [66, 0.93], [86, 0.9], [100, 0.6]]);
  if (k === 19) return loopKeys(t, [[0, 0.45], [40, 0.55], [70, 0.8], [76.8, 0.74], [83, 0.1], [92, 0.14], [100, 0.45]]);
  return base;
}

export { clamp };
