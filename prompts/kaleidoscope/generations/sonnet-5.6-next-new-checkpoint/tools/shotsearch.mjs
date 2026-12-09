// Find unobstructed camera angles for the chamber tour and the dive from the recorded tumbling.
import fs from 'node:fs';
const read = (f) => fs.readFileSync('src/' + f, 'utf8').replace(/^export\s+/gm, '');
const api = new Function(read('util.js') + read('sim.js') + 'return {simulate, simSample, SIM, makeTrack, ROLL_KEYS, CELL_KEYS, pieceDefs};')();
const roll = api.makeTrack(api.ROLL_KEYS), cell = api.makeTrack(api.CELL_KEYS);
const sim = (() => { const j = JSON.parse(fs.readFileSync(new URL('../.tmp/sim_edge.json', import.meta.url))); const b = Buffer.from(j.data, 'base64'); return { N: j.N, nrec: j.nrec, s0: j.s0, rate: j.rate, defs: api.simulate(api.SIM.seed, roll, cell).defs, data: new Float32Array(b.buffer, b.byteOffset, b.length / 4) }; })();
const defs = sim.defs;
const qrot = (q, v) => { const [x, y, z, w] = q; const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const world = (s) => {
  const r = roll(s), qr = [0, 0, Math.sin(r / 2), Math.cos(r / 2)];
  return defs.map((d, i) => { const o = api.simSample(sim, i, s); return { p: qrot(qr, o.p), q: qmul(qr, o.q), r: d.r * (d.kind === 'bead' ? 1 : d.kind === 'shard' ? 0.85 : 0.78), d }; });
};
const segHit = (a, b, c, r) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const t = Math.max(0, Math.min(1, (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2])));
  return Math.hypot(a[0] + d[0] * t - c[0], a[1] + d[1] * t - c[1], a[2] + d[2] * t - c[2]) < r;
};
function visibility(W, T, C) {
  const t = W[T];
  let clear = 0, n = 0;
  for (const rho of [0.6, 1.6, 2.6]) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const off = qrot(t.q, [Math.cos(a) * rho, Math.sin(a) * rho, 1.3]);
    const pt = [t.p[0] + off[0], t.p[1] + off[1], t.p[2] + off[2]];
    n++;
    if (!W.some((o, i) => i !== T && segHit(C, pt, o.p, o.r))) clear++;
  }
  return clear / n;
}
const clearance = (W, C) => Math.min(...W.map((o) => Math.hypot(o.p[0] - C[0], o.p[1] - C[1], o.p[2] - C[2]) - o.r / (o.d.kind === 'place' ? 0.78 : 1)));

// the dive: which place body can be approached along its own window?
console.log('--- dive (s = 14.4 .. 16)');
const dive = [];
for (let T = 0; T < 8; T++) {
  for (const blend of [0.1, 0.3, 0.5, 0.7]) {
    let vis = 1, clr = 1e9, face = 1;
    for (const [s, d] of [[14.35, 13.5], [14.75, 10], [15.1, 8], [15.4, 6.4], [15.65, 5.4], [16.0, 4.2]]) {
      const W = world(s), t = W[T], n = qrot(t.q, [0, 0, 1]);
      const dir = norm([n[0] * (1 - blend), n[1] * (1 - blend), n[2] * (1 - blend) + blend]);
      const C = [t.p[0] + dir[0] * d, t.p[1] + dir[1] * d, t.p[2] + dir[2] * d];
      vis = Math.min(vis, visibility(W, T, C));
      clr = Math.min(clr, clearance(W.filter((_, i) => i !== T), C));
      face = Math.min(face, n[2]);
    }
    const W = world(15), up = qrot(W[T].q, [0, 1, 0]);
    dive.push({ T, blend, vis, clr, face, up: up[1] });
  }
}
dive.sort((a, b) => (b.vis + Math.min(b.clr, 2) * 0.3 + b.face * 0.5 + b.up * 0.3) - (a.vis + Math.min(a.clr, 2) * 0.3 + a.face * 0.5 + a.up * 0.3));
for (const d of dive.slice(0, 6)) console.log(JSON.stringify(d, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));

// the tour: best viewpoint per body at the three key times
for (const [label, s0] of [['A', 11.2], ['B', 12.25], ['C', 13.3]]) {
  console.log('--- tour', label, s0);
  const res = [];
  for (let T = 0; T < 8; T++) {
    let best = null;
    for (const dist of [11.5, 13.5, 15.5]) for (const ax of [-0.45, -0.22, 0, 0.22, 0.45]) for (const ay of [-0.3, 0, 0.22, 0.45]) {
      let vis = 0, clr = 1e9, face = 0, C = null;
      for (const ds of [-0.45, 0, 0.45]) {
        const W = world(s0 + ds), t = W[T], n = qrot(t.q, [0, 0, 1]);
        const dir = norm([n[0] * 0.4 + ax, n[1] * 0.4 + ay, n[2] * 0.4 + 0.6]);
        const c = [t.p[0] + dir[0] * dist, t.p[1] + dir[1] * dist, t.p[2] + dir[2] * dist];
        vis += visibility(W, T, c) / 3;
        clr = Math.min(clr, clearance(W, c));
        face += (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2]) / 3;
        if (ds === 0) C = [c[0] - t.p[0], c[1] - t.p[1], c[2] - t.p[2]];
      }
      const score = vis * 2 + Math.min(clr, 3) * 0.25 + face - Math.abs(ax) * 0.1 - Math.abs(ay) * 0.1;
      if (!best || score > best.score) best = { T, score, vis, clr, face, off: C };
    }
    res.push(best);
  }
  res.sort((a, b) => b.score - a.score);
  for (const d of res.slice(0, 5)) console.log(JSON.stringify(d, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
}
