import { buildHours } from '../src/hours.js';
const t0 = performance.now();
const hs = buildHours();
console.log('built in', (performance.now() - t0).toFixed(0), 'ms');
const f = (a) => a.map((v) => v.toFixed(3)).join(',');
for (const h of hs) {
  console.log(String(h.k).padStart(2), 'el', h.sunAlt.toFixed(1).padStart(6), 'exp', h.exposure.toFixed(1).padStart(6),
    'key', f(h.keyI), 'up', f(h.ambUp), 'side', f(h.ambSide), 'fog', f(h.fog));
}
