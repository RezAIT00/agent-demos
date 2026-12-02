// more film locations from the realm map: borders on flat ground, a canyon in a Blueprint realm, a tunnel that crosses into the Neon Deep
const PH = require('./shared'); const fs = require('fs');
const seed = +(process.argv[2] || 1234), gen = PH.makeGen(seed, 0), R = gen.realms, L = PH.LENS_IDS, LI = PH.LENS_INDEX;
const plan = JSON.parse(fs.readFileSync('work/film_plan.json', 'utf8'));
const nom = (x, z) => R.nominalInfoAt(x, 100, z), h = (x, z) => gen.heightAt(Math.floor(x), Math.floor(z));
const J = plan.junction;
const flat = (x, z, r) => { let lo = 999, hi = -999; for (let dz = -r; dz <= r; dz += 8) for (let dx = -r; dx <= r; dx += 8) { const y = h(x + dx, z + dz); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
// ---- borders on flat dry ground, scored by nearness to the junction (so the descent from the aerial lands next to them)
const bs = JSON.parse(fs.readFileSync('work/borders_' + seed + '.json', 'utf8'));
const out = { borders: [] };
// scan the whole map for border points on flat land, any pair, nearest the junction first
const found = [];
for (let z = J.z - 900; z <= J.z + 900; z += 16) for (let x = J.x - 900; x <= J.x + 900; x += 16) {
  const a = nom(x, z), b = nom(x + 12, z), c = nom(x, z + 12); const o = b.id !== a.id ? b : c.id !== a.id ? c : null; if (!o) continue;
  const [lo, hi] = flat(x, z, 40); if (lo < 64 || hi - lo > 5) continue;
  const dxn = b.id !== a.id ? 1 : 0, dzn = c.id !== a.id && !dxn ? 1 : 0;
  found.push({ x, z, a: L[a.lens], b: L[o.lens], an: a.name, bn: o.name, d: Math.round(Math.hypot(x - J.x, z - J.z)), range: hi - lo, nx: dxn, nz: dzn });
}
found.sort((p, q) => p.d - q.d);
const seenPairs = new Set(); for (const f of found) { const k = [f.a, f.b].sort().join('|'); if (seenPairs.has(k) || out.borders.length >= 8) continue; seenPairs.add(k); out.borders.push(f); }
console.log('borders near junction', JSON.stringify(out.borders.map(b => [b.a, b.b, b.x, b.z, b.d, b.range])));
// ---- blueprint canyon: blueprint realm column strips with big relief
const can = [];
for (let z = plan.spawn.z - 2200; z <= plan.spawn.z + 2200; z += 32) for (let x = plan.spawn.x - 2200; x <= plan.spawn.x + 2200; x += 32) {
  if (nom(x, z).lens !== LI.blueprint) continue; const [lo, hi] = flat(x, z, 48); if (hi - lo < 16 || lo < 55) continue;
  can.push({ x, z, lo, hi, biome: PH.BIOMES[gen.column2D(x, z).biome].name, d: Math.round(Math.hypot(x - plan.spawn.x, z - plan.spawn.z)) });
}
can.sort((p, q) => (q.hi - q.lo) - (p.hi - p.lo));
out.canyon = can.slice(0, 8); console.log('canyon candidates', JSON.stringify(out.canyon.slice(0, 5)));
// ---- a tunnel at y = TY running along +x where the Neon Deep begins: surface -> deep over ~100 blocks
const tun = [];
for (let z = plan.spawn.z - 1200; z <= plan.spawn.z + 1200; z += 24) for (let x = plan.spawn.x - 1200; x <= plan.spawn.x + 1200; x += 24) {
  const TY = 8; let s0 = false, flip = -1, mono = true, prev = null;
  for (let d = 0; d <= 130; d += 6) { const deep = R.isDeep(x + d, TY, z); if (prev !== null && deep !== prev) { if (flip >= 0 && prev === true) mono = false; if (flip < 0) flip = d; else mono = false; } prev = deep; if (d === 0) s0 = deep; }
  if (s0 || !prev || flip < 40 || flip > 90 || !mono) continue;
  const top = h(x, z); const lens = nom(x, z); if (top < 66) continue; // dry land above
  tun.push({ x, z, flip, surface: L[lens.lens], name: lens.name, top, d: Math.round(Math.hypot(x - plan.spawn.x, z - plan.spawn.z)) });
}
tun.sort((p, q) => p.d - q.d); out.tunnel = tun.slice(0, 10); console.log('tunnel candidates', tun.length, JSON.stringify(out.tunnel.slice(0, 6)));
fs.writeFileSync('work/film_plan2.json', JSON.stringify(out, null, 1));
