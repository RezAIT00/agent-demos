// plans the trailer's locations from the pure realm map. node tools/plan_film.js [seed]  -> work/film_plan.json
const PH = require('./shared'); const fs = require('fs');
const seed = +(process.argv[2] || 1234), gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn(), L = PH.LENS_IDS, LI = PH.LENS_INDEX;
const nom = (x, z) => R.nominalInfoAt(x, 100, z), h = (x, z) => gen.heightAt(Math.floor(x), Math.floor(z));
const village = gen.locate('structure', 'village', 0, 0);
const plan = { seed, spawn: sp, village: { x: village.x, z: village.z } };
// ---- (2) the drone flight: a ray from the village through four or more realms on dry land
const NICE = new Set([LI.classic, LI.watercolor, LI.woodblock, LI.photoreal, LI.anime, LI.paper, LI.clay, LI.console, LI.neon]);
let bestRay = null;
for (let k = 0; k < 120; k++) {
  const a = k / 120 * Math.PI * 2; const runs = []; let last = null, start = 0, wet = 0;
  for (let d = 0; d <= 1500; d += 8) {
    const x = village.x + Math.cos(a) * d, z = village.z + Math.sin(a) * d, c = nom(x, z);
    if (h(x, z) < 63) wet++;
    if (!last || c.id !== last.id) { if (last) runs.push({ lens: last.lens, name: last.name, from: start, to: d }); last = c; start = d; }
  }
  runs.push({ lens: last.lens, name: last.name, from: start, to: 1500 });
  // take the first four runs; each should be long enough to enjoy and the whole flight dry
  let total = 0, ok = 0; const pick = [];
  for (const r of runs) { if (pick.length === 4) break; const len = r.to - r.from; if (len < 110 && pick.length) continue; pick.push(r); }
  if (pick.length < 4) continue;
  const end = Math.min(1500, pick[3].from + 170); const nice = pick.filter(r => NICE.has(r.lens)).length;
  let w = 0; for (let d = 0; d <= end; d += 8) if (h(village.x + Math.cos(a) * d, village.z + Math.sin(a) * d) < 62) w++;
  const score = nice * 5 - w * 0.4 - end / 150 + (pick.map(r => r.lens).includes(LI.watercolor) ? 3 : 0) + (pick.map(r => r.lens).includes(LI.woodblock) ? 3 : 0) + (pick.map(r => r.lens).includes(LI.photoreal) ? 3 : 0);
  if (!bestRay || score > bestRay.score) bestRay = { a, score, end, runs: pick.map(r => [L[r.lens], r.name, r.from, r.to]), wet: w };
}
plan.flight = bestRay;
// ---- (3) a high view where five or more different Lenses lie within reach of a camera that sits over a pretty realm
let junction = null;
for (let z = sp.z - 2200; z <= sp.z + 2200; z += 48) for (let x = sp.x - 2200; x <= sp.x + 2200; x += 48) {
  const c = nom(x, z); if (!NICE.has(c.lens)) continue;
  const lens = new Set(); for (let k = 0; k < 36; k++) { const a = k / 36 * 6.283, d = 80 + 230 * ((k * 5) % 7) / 6; lens.add(nom(x + Math.cos(a) * d, z + Math.sin(a) * d).lens); }
  const ground = h(x, z); const score = lens.size * 10 - Math.hypot(x - sp.x, z - sp.z) / 500 - (ground < 64 ? 5 : 0);
  if (!junction || score > junction.score) junction = { x, z, lens: lens.size, here: L[c.lens], score, ground };
}
plan.junction = junction;
fs.writeFileSync('work/film_plan.json', JSON.stringify(plan, null, 1));
console.log(JSON.stringify(plan, null, 1));
