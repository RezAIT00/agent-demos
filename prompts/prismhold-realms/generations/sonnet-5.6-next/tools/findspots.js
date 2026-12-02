// finds film locations from the pure realm map. node tools/findspots.js [seed]
const PH = require('./shared'); const fs = require('fs');
const seed = +(process.argv[2] || 1234);
const gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn();
const L = PH.LENS_IDS;
const info = (x, z) => R.infoAt(x, 100, z);
// (a) the spot with the most different realms within a radius
let best = null;
for (let z = sp.z - 1500; z <= sp.z + 1500; z += 40) for (let x = sp.x - 1500; x <= sp.x + 1500; x += 40) {
  const ids = new Set(), lens = new Set(); const rad = 250;
  for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, d = rad * (0.45 + 0.55 * ((k * 7) % 5) / 4); const o = info(Math.round(x + Math.cos(a) * d), Math.round(z + Math.sin(a) * d)); ids.add(o.id); lens.add(o.lens); }
  const o = info(x, z); ids.add(o.id); lens.add(o.lens);
  const c = gen.column2D(x, z);
  const score = lens.size * 10 - Math.hypot(x - sp.x, z - sp.z) / 400 - (c.ih < 64 ? 6 : 0);
  if (!best || score > best.score) best = { x, z, n: ids.size, lens: [...lens].map(l => L[l]), score };
}
console.log('junction', JSON.stringify(best));
fs.writeFileSync('work/spots_' + seed + '.json', JSON.stringify({ junction: best }));
