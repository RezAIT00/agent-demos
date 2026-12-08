// Real sun and moon positions for Hong Kong, from Jean Meeus, "Astronomical Algorithms" (2nd ed.):
// Sun: chapter 25 (low-precision, ~0.01 deg). Moon: chapter 47 (main periodic terms of ELP-2000/82,
// ~0.1 deg), with topocentric parallax (ch. 40) and refraction (ch. 16, Saemundsson).

export const SITE = { name: 'Hong Kong', lat: 22.3, lon: 114.17, tz: 8 };
export const DAY = { year: 2026, month: 9, day: 22 }; // clear autumn day, waxing gibbous moon
export const MINUTE_PAST = 15; // every wedge is sampled at h:15 local time

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const norm360 = (a) => ((a % 360) + 360) % 360;
const sind = (a) => Math.sin(a * D2R);
const cosd = (a) => Math.cos(a * D2R);

export function julianDay(year, month, day, hourUTC) {
  let Y = year, M = month;
  if (M <= 2) { Y -= 1; M += 12; }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + hourUTC / 24 + B - 1524.5;
}

function nutationObliquity(T) {
  const Om = 125.04452 - 1934.136261 * T;
  const L = 280.4665 + 36000.7698 * T;
  const Lm = 218.3165 + 481267.8813 * T;
  const dpsi = (-17.2 * sind(Om) - 1.32 * sind(2 * L) - 0.23 * sind(2 * Lm) + 0.21 * sind(2 * Om)) / 3600;
  const deps = (9.2 * cosd(Om) + 0.57 * cosd(2 * L) + 0.1 * cosd(2 * Lm) - 0.09 * cosd(2 * Om)) / 3600;
  const eps0 = 23.43929111 - (46.815 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
  return { dpsi, eps: eps0 + deps };
}

export function sunEquatorial(jde) {
  const T = (jde - 2451545.0) / 36525;
  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sind(M) +
    (0.019993 - 0.000101 * T) * sind(2 * M) + 0.000289 * sind(3 * M);
  const trueLong = L0 + C;
  const nu = M + C;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * cosd(nu)); // AU
  const Om = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * sind(Om);
  const { eps } = nutationObliquity(T);
  const ra = norm360(Math.atan2(cosd(eps) * sind(lambda), cosd(lambda)) * R2D);
  const dec = Math.asin(sind(eps) * sind(lambda)) * R2D;
  return { ra, dec, dist: R * 149597870.7, lambda };
}

// Moon periodic terms: [D, M, M', F, coefficient]
const LR = [
  [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],
  [0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],
  [2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],
  [0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],
  [4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],
  [2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
  [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],
  [2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],
];
const B = [
  [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],
  [2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],
  [2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],
  [2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],
];

export function moonEquatorial(jde) {
  const T = (jde - 2451545.0) / 36525;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
  const F = norm360(93.272095 + 483202.0175233 * T - 0.0036539 * T * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;
  const A3 = 313.45 + 481266.484 * T;
  let sl = 0, sr = 0, sb = 0;
  for (const [d, m, mp, f, l, r] of LR) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const ef = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sl += l * ef * sind(arg);
    sr += r * ef * cosd(arg);
  }
  for (const [d, m, mp, f, b] of B) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const ef = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sb += b * ef * sind(arg);
  }
  sl += 3958 * sind(A1) + 1962 * sind(Lp - F) + 318 * sind(A2);
  sb += -2235 * sind(Lp) + 382 * sind(A3) + 175 * sind(A1 - F) + 175 * sind(A1 + F) + 127 * sind(Lp - Mp) - 115 * sind(Lp + Mp);
  const { dpsi, eps } = nutationObliquity(T);
  const lambda = Lp + sl / 1e6 + dpsi;
  const beta = sb / 1e6;
  const dist = 385000.56 + sr / 1000;
  const ra = norm360(Math.atan2(sind(lambda) * cosd(eps) - Math.tan(beta * D2R) * sind(eps), cosd(lambda)) * R2D);
  const dec = Math.asin(sind(beta) * cosd(eps) + cosd(beta) * sind(eps) * sind(lambda)) * R2D;
  return { ra, dec, dist, lambda, beta };
}

function siderealDeg(jdUT) {
  const T = (jdUT - 2451545.0) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jdUT - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000);
}

// azimuth measured clockwise from north; altitude in degrees (apparent, with refraction)
function horizontal(eq, jdUT, parallaxKm) {
  const lst = siderealDeg(jdUT) + SITE.lon;
  let H = norm360(lst - eq.ra);
  let ra = eq.ra, dec = eq.dec;
  if (parallaxKm) {
    // topocentric correction (Meeus ch. 40)
    const sinPi = 6378.14 / parallaxKm;
    const u = Math.atan(0.99664719 * Math.tan(SITE.lat * D2R));
    const rs = 0.99664719 * Math.sin(u);
    const rc = Math.cos(u);
    const dAlpha = Math.atan2(-rc * sinPi * sind(H), cosd(dec) - rc * sinPi * cosd(H)) * R2D;
    dec = Math.atan2((sind(dec) - rs * sinPi) * Math.cos(dAlpha * D2R), cosd(dec) - rc * sinPi * cosd(H)) * R2D;
    ra += dAlpha;
    H -= dAlpha;
  }
  const lat = SITE.lat;
  const alt = Math.asin(sind(lat) * sind(dec) + cosd(lat) * cosd(dec) * cosd(H)) * R2D;
  const az = norm360(Math.atan2(sind(H), cosd(H) * sind(lat) - Math.tan(dec * D2R) * cosd(lat)) * R2D + 180);
  const refr = alt > -1.5 ? (1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R)) / 60 : 0;
  return { az, alt: alt + refr, geomAlt: alt, ra, dec };
}

export function skyAt(localHourDecimal, dayOffset = 0) {
  // local civil time on DAY (+dayOffset), HKT = UTC+8
  const jdUT = julianDay(DAY.year, DAY.month, DAY.day + dayOffset, localHourDecimal - SITE.tz);
  const deltaT = 71 / 86400; // TT - UT, 2026
  const jde = jdUT + deltaT;
  const s = sunEquatorial(jde);
  const m = moonEquatorial(jde);
  const sun = horizontal(s, jdUT);
  const moon = horizontal(m, jdUT, m.dist);
  // Illuminated fraction (Meeus ch. 48)
  const psi = Math.acos(sind(s.dec) * sind(m.dec) + cosd(s.dec) * cosd(m.dec) * cosd(s.ra - m.ra));
  const i = Math.atan2(s.dist * Math.sin(psi), m.dist - s.dist * Math.cos(psi));
  const illum = (1 + Math.cos(i)) / 2;
  const waxing = norm360(m.lambda - s.lambda) < 180;
  return { sun: { az: sun.az, alt: sun.alt }, moon: { az: moon.az, alt: moon.alt, illum, waxing } };
}

// 24 wedges: index 0 = 5 a.m. ... index 18 = 11 p.m., 19 = midnight ... 23 = 4 a.m. (next calendar day)
export function wedgeClock(k) {
  const h = 5 + k;
  return h < 24 ? { hour: h, dayOffset: 0 } : { hour: h - 24, dayOffset: 1 };
}

export function wedgeSky(k) {
  const { hour, dayOffset } = wedgeClock(k);
  return { hour, dayOffset, minute: MINUTE_PAST, ...skyAt(hour + MINUTE_PAST / 60, dayOffset) };
}
