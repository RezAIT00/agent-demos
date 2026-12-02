// finds a good dry standing place deep inside one realm of every Lens. node tools/plan_stills.js [seed] -> work/stills_plan.json
const PH = require('./shared'); const fs = require('fs');
const seed = +(process.argv[2] || 1234), gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn(), L = PH.LENS_IDS;
const nom = (x, z) => R.nominalInfoAt(x, 100, z), h = (x, z) => gen.heightAt(Math.floor(x), Math.floor(z));
const plan = { seed, spawn: sp, interiors: [] };
for (let lens = 0; lens < 12; lens++) {
  let best = null;
  const cells = R.allCells().filter(k => k.lens === lens && Math.hypot(k.x - sp.x, k.z - sp.z) < 2300).sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z)).slice(0, 4);
  for (const k of cells) {
    for (let iz = -9; iz <= 9; iz++) for (let ix = -9; ix <= 9; ix++) {
      const x = k.x + ix * 22, z = k.z + iz * 22, here = nom(x, z); if (here.lens !== lens) continue;
      const g = h(x, z); if (g < 67 || g > 118) continue;
      let margin = 1e9; for (let a = 0; a < 16; a++) { const ang = a / 16 * 6.2832; for (let d = 20; d <= 140; d += 10) { if (nom(x + Math.cos(ang) * d, z + Math.sin(ang) * d).lens !== lens) { margin = Math.min(margin, d); break; } } if (margin === 1e9 && a === 15) margin = 140; }
      if (margin < 70) continue;
      // a view: the direction in which the land rises or stays interesting and dry for 90 blocks
      let bestYaw = 0, bestS = -1e9;
      for (let a = 0; a < 24; a++) {
        const ang = a / 24 * 6.2832; let rise = 0, wet = 0, hi = -1e9, lo = 1e9, cnt = 0; for (let d = 12; d <= 110; d += 12) { const gg = h(x + Math.cos(ang) * d, z + Math.sin(ang) * d); if (gg < 65) wet++; rise += gg - g; hi = Math.max(hi, gg); lo = Math.min(lo, gg); cnt++; }
        rise /= cnt; let s = -Math.abs(rise - 1.5) * 0.6 + Math.min(14, hi - lo) * 0.25 - wet * 3 - (hi - g > 16 ? 8 : 0); if (s > bestS) { bestS = s; bestYaw = ang; }
      }
      const score = Math.min(margin, 110) * 0.3 + bestS * 2 - Math.abs(g - 78) * 0.15;
      if (!best || score > best.score) best = { lens, id: L[lens], x, z, y: g, margin, ang: bestYaw, score, realm: here.name };
    }
  }
  plan.interiors.push(best);
  console.log(L[lens], best ? JSON.stringify(best) : 'NONE');
}
fs.writeFileSync('work/stills_plan.json', JSON.stringify(plan, null, 1));
