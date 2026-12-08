import { wedgeSky, skyAt } from '../src/ephemeris.js';

for (let k = 0; k < 24; k++) {
  const s = wedgeSky(k);
  console.log(
    String(k).padStart(2), `${String(s.hour).padStart(2, '0')}:${s.minute}`,
    'sun az', s.sun.az.toFixed(1).padStart(6), 'alt', s.sun.alt.toFixed(1).padStart(6),
    '| moon az', s.moon.az.toFixed(1).padStart(6), 'alt', s.moon.alt.toFixed(1).padStart(6),
    'illum', (s.moon.illum * 100).toFixed(0), s.moon.waxing ? 'waxing' : 'waning'
  );
}
// rise/set times
for (const body of ['sun', 'moon']) {
  let prev = null;
  for (let m = 0; m <= 30 * 60; m++) {
    const h = m / 60;
    const v = skyAt(h)[body].alt;
    const th = body === 'sun' ? -0.27 : -0.27; // upper limb
    if (prev !== null && (prev - th) * (v - th) < 0) {
      const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      console.log(body, v > prev ? 'rise' : 'set ', `${hh}:${String(mm).padStart(2, '0')}`);
    }
    prev = v;
  }
}
