// Along the film's own chamber camera (Edge tumbling): what fills the view, and how close are pieces?
//   node tools/viewscore.mjs 8.6 16 0.2
import fs from 'node:fs';
import * as THREE from '../node_modules/three/build/three.module.js';
const read = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/^export\s+/gm, '').replace(/^import\s+.*$/gm, '');
const film = read('film.js');
const cut = film.slice(0, film.indexOf('// ---- the tulip field flight'));
const api = new Function('THREE', read('util.js') + read('sim.js') + cut + 'return {simulate, simSample, SIM, KAL, makeTrack, ROLL_KEYS, CELL_KEYS, kaleidoCamera};')(THREE);
const roll = api.makeTrack(api.ROLL_KEYS), cell = api.makeTrack(api.CELL_KEYS);
const j = JSON.parse(fs.readFileSync(new URL('../.tmp/sim_edge.json', import.meta.url)));
const buf = Buffer.from(j.data, 'base64');
const sim = { N: j.N, nrec: j.nrec, s0: j.s0, rate: j.rate, defs: api.simulate(api.SIM.seed, roll, cell).defs, data: new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4) };
const PLACE = [7, 5, 1, 3, 2, 6, 0, 4]; // as in kaleido.js assignments()
const NAMES = ['tulip', 'reef', 'lava', 'neon', 'falls', 'blossom', 'hotlake', 'desert'];
const kal = { sim, roll, placeBody: (i) => PLACE.indexOf(i) };
const [a, b, step] = process.argv.slice(2).map(Number);
for (let t = a; t <= b + 1e-6; t += step) {
  const cam = api.kaleidoCamera(t, kal), s = t <= 32 ? t : t - 40, r = roll(s);
  const qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r);
  const bodies = sim.defs.map((d, i) => ({ d, i, p: new THREE.Vector3(...api.simSample(sim, i, s).p).applyQuaternion(qr), r: d.r * (d.kind === 'bead' ? 1 : d.kind === 'shard' ? 0.85 : 0.92) }));
  const ty = Math.tan((cam.vfov * Math.PI) / 360), tx = ty * 0.8, per = {};
  let n = 0, place = 0, other = 0;
  for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) {
    const d = new THREE.Vector3((((x + 0.5) / 16) * 2 - 1) * tx, (1 - ((y + 0.5) / 20) * 2 - (cam.shiftY || 0)) * ty, -1).normalize().applyQuaternion(cam.quat);
    let best = 1e9, hit = -1;
    for (const o of bodies) { const c = o.p.clone().sub(cam.pos); const al = c.dot(d); if (al < 0) continue; if (c.lengthSq() - al * al < o.r * o.r && al < best) { best = al; hit = o.i; } }
    n++;
    if (hit >= 0) { per[hit] = (per[hit] || 0) + 1; if (sim.defs[hit].kind === 'place') place++; else other++; }
  }
  const clr = Math.min(...bodies.map((o) => o.p.distanceTo(cam.pos) - o.r));
  const top = Object.entries(per).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([k, v]) => `${sim.defs[+k].kind === 'place' ? NAMES[PLACE[+k]] : sim.defs[+k].kind + k}:${(v / n).toFixed(2)}`);
  console.log(t.toFixed(2), 'places', (place / n).toFixed(2), 'beads+shards', (other / n).toFixed(2), 'clear', clr.toFixed(1), 'z', cam.pos.z.toFixed(1), top.join(' '));
}
