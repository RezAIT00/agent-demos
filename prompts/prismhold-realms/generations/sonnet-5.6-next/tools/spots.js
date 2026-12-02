// find film locations on a seed: node tools/spots.js 1234
const PH = require('./shared');
const seed = +process.argv[2] || 1234, gen = PH.makeGen(seed, 0), BI = PH.BI, names = Object.keys(BI);
const nameOf = (id) => names.find(k => BI[k] === id);
const H = (x, z) => gen.column2D(x, z).ih, B = (x, z) => nameOf(gen.column2D(x, z).biome);
const out = {};
// coast: ocean to the east, beach/land to the west, with a long ocean fetch
let best = null;
for (let x = -300; x <= 500; x += 12) for (let z = -400; z <= 400; z += 12) {
  const b = B(x, z); if (b !== 'beach') continue;
  let ocean = 0; for (let k = 1; k <= 14; k++) { const q = B(x + k * 12, z); if (/ocean/.test(q)) ocean++; }
  let landW = 0; for (let k = 1; k <= 6; k++) { const q = B(x - k * 12, z); if (!/ocean/.test(q) && H(x - k * 12, z) > 62) landW++; }
  const d = Math.hypot(x - 20, z - 100);
  if (ocean >= 13 && landW >= 5 && (!best || d < best.d)) best = { x, z, d };
}
out.coastEastOcean = best;
console.log(JSON.stringify(out), 'cherry', B(-121, 104), H(-121, 104), 'jungle', B(305, -96), H(305, -96), 'badlands', B(-151, 622), H(-151, 622), 'alpine', B(-235, 343), H(-235, 343));
const v = gen.locate('structure', 'village', 0, 0); console.log('village', v.x, v.y, v.z, JSON.stringify(v.plan.info.gather), 'beds', v.plan.info.beds.length, 'farms', JSON.stringify(v.plan.info.farms.slice(0, 2)), 'stations', JSON.stringify(v.plan.info.stations));
// a stone mass for the underground sets
for (const [x, z] of [[400, 400], [-400, 300], [600, -200], [-600, -500]]) { let solid = 0; for (let y = -40; y <= 30; y += 5) { const c = gen.carvedAt ? gen.carvedAt(x, y, z) : 0; if (!c) solid++; } console.log('set', x, z, B(x, z), H(x, z)); }
