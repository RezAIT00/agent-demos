import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/optics.js', import.meta.url), 'utf8');
const m = new Function(src + '\nreturn {GLASSES,BANDS,FILM_FAN,EDGE_AZ,EDGE_NM,sellmeier,tracePrism,minDevIncidence,computeFan,bravais,bandLinearRGB,SUN_ELEV,DEG};')();
const {GLASSES,BANDS,FILM_FAN,EDGE_AZ,sellmeier,tracePrism,DEG,bandLinearRGB,computeFan,SUN_ELEV} = m;
const g = GLASSES[2];
console.log('SF11 nd check', sellmeier(g,587.56).toFixed(5), 'Vd', ((sellmeier(g,587.56)-1)/(sellmeier(g,486.13)-sellmeier(g,656.27))).toFixed(2));
console.log('i0 deg', (FILM_FAN.i0/DEG).toFixed(3), 'mid dev', (FILM_FAN.mid/DEG).toFixed(3));
for (const b of BANDS) {
  const a = FILM_FAN.azimuth(b.hi), c = FILM_FAN.azimuth(b.lo);
  const w = Math.abs(c-a);
  console.log(b.key.padEnd(7), 'n', sellmeier(g,b.hi).toFixed(5), sellmeier(g,b.lo).toFixed(5), 'az', (a/DEG).toFixed(3), (c/DEG).toFixed(3), 'width deg', (w/DEG).toFixed(3), 'W@4.5km', (w*4500).toFixed(1), 'rgb', bandLinearRGB(b.lo,b.hi).map(v=>v.toFixed(3)).join(','));
}
for (let gi=0; gi<GLASSES.length; gi++){ const f = computeFan(gi,0); console.log(GLASSES[gi].name, 'fan', (f.azimuth(700)/DEG).toFixed(2), (f.azimuth(380)/DEG).toFixed(2)); }
