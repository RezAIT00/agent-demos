// Builds the eight countries, then the effects shared by the whole disc.
import { japan } from './japan.js';
import { egypt } from './egypt.js';
import { iceland } from './iceland.js';
import { brazil } from './brazil.js';
import { usa } from './usa.js';
import { india } from './india.js';
import { australia } from './australia.js';
import { kenya } from './kenya.js';
import { defineRocks } from './common.js';

const BUILDERS = [japan, egypt, iceland, brazil, usa, india, australia, kenya];

export async function buildCountries(world, progress) {
  defineRocks(world);
  for (let i = 0; i < 8; i++) {
    await progress(i / 8);
    BUILDERS[i](world.ctx[i], world);
  }
  commonEffects(world);
  await progress(1);
}

// the molten heart: embers climbing the central well
function commonEffects(world) {
  const { fx } = world;
  fx.add(-1, 'embers', 0, -300, 0, { radius: 58 });
  fx.add(-1, 'emberFine', 0, -285, 0, { radius: 44 });
  fx.add(-1, 'emberFine', 0, -210, 0, { radius: 66, count: 900 });
  // sparks drawn out along every gap from the heart, thickest nearest to it
  for (let k = 0; k < 8; k++) {
    const b = (k + 0.5) * (Math.PI / 4), sx = Math.sin(b), sz = -Math.cos(b);
    for (let r = 190, n = 0; r <= 1030; r += 120, n++) {
      fx.add(-1, 'emberFine', sx * r, -165 - n * 5, sz * r, { radius: 17, count: Math.round(300 - n * 24) });
      if (n % 2 === 0) fx.add(-1, 'embers', sx * (r + 50), -230, sz * (r + 50), { radius: 14, count: 40 });
    }
  }
}

// after the water has found the rim: spray clouds under every cascade
export function afterEdges(world) {
  const { water, fx } = world;
  for (const { w, run } of water.rimRuns || []) {
    const mid = run[run.length >> 1];
    const n = Math.max(1, Math.round(run.length / 40));
    for (let i = 0; i < n; i++) {
      const q = run[Math.floor(((i + 0.5) / n) * run.length)];
      fx.add(w, 'bigmist', q.x + q.nx * 34, mid.level - 470, q.z + q.nz * 34, { radius: 18 });
    }
    for (let i = 0; i < n; i++) {
      const q = run[Math.floor(((i + 0.5) / n) * run.length)];
      fx.add(w, 'mist', q.x + q.nx * 3, q.level - 6, q.z + q.nz * 3, { radius: 8, scale: 1.2, count: 34 });
    }
  }
}
