// Fly the film's camera path through the geometry it must not touch and report clearances.
import fs from 'node:fs';
import { Film } from '../src/film.js';
import * as C from '../src/world/constants.js';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const pass = read('pass.json'), layout = read('model/layout.json').xz, freq = read('model/freq.json');
const n = pass.tokens.length;
const attn = new Float32Array(8 * 8 * n * n);
pass.attention.forEach((layer, l) => layer.forEach((head, h) => head.forEach((row, q) => row.forEach((w, k) => { attn[((l * 8 + h) * n + q) * n + k] = w; }))));
const ids = pass.tokens.map((t) => t.id);
const towers = C.towerList(n);
const mx = Math.max(...freq);
const monoH = freq.map((c) => C.monolithHeight(c, mx));
const best = pass.final_top50[0];
const data = { n, focus: n - 1, ids, attn, final: { ids: pass.final_top50.map((t) => t.id), probs: pass.final_top50.map((t) => t.probability) } };
const lift = { base: { x: layout[best.id][0], y: C.ROOF_Y + C.spireHeight(best.probability) + 24, z: layout[best.id][1] } };
const labels = []; labels[best.id] = best.text;
const film = new Film({ city: { data, towers, monoH, lift }, labels, layout });
const forest = C.forestLayout(towers);

// signed distance to a box (centre, half extents) in a frame rotated by yaw about y
const box = (p, c, h, yaw = 0) => {
  let dx = p[0] - c[0], dz = p[2] - c[2];
  const dy = p[1] - c[1];
  if (yaw) { const cs = Math.cos(yaw), sn = Math.sin(yaw); [dx, dz] = [cs * dx - sn * dz, sn * dx + cs * dz]; }
  const qx = Math.abs(dx) - h[0], qy = Math.abs(dy) - h[1], qz = Math.abs(dz) - h[2];
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(0, Math.max(qx, qy, qz));
};
const focus = towers[n - 1];

function clearance(p) {
  let best = 1e9, what = '';
  const take = (d, w) => { if (d < best) { best = d; what = w; } };
  take(p[1], 'ground');
  if (p[1] < 45) layout.forEach(([x, z], v) => { if (Math.abs(x - p[0]) < 40 && Math.abs(z - p[2]) < 40) take(box(p, [x, monoH[v] / 2, z], [6.1, monoH[v] / 2, 3.3]), 'monolith ' + v); });
  for (const t of towers) {
    if (Math.abs(t.x - p[0]) > 60) continue;
    const local = (dx, dz) => [t.x + Math.cos(t.yaw) * dx + Math.sin(t.yaw) * dz, t.z - Math.sin(t.yaw) * dx + Math.cos(t.yaw) * dz];
    if (p[1] > 118 && p[1] < 1401) {
      take(Math.hypot(p[0] - t.x, p[2] - t.z) - (C.SHAFT_R + 0.4), 'shaft ' + t.i);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [x, z] = local(sx * 10.9, sz * 10.9); take(box(p, [x, 760, z], [1.2, 640, 1.2], t.yaw), 'column ' + t.i); }
      for (const sx of [-14.35, 14.35]) { const [x, z] = local(sx, 0); take(box(p, [x, 760, z], [1.4, 640, 2.9], t.yaw), 'stair/lift ' + t.i); }
      const l = Math.max(0, Math.min(7, Math.floor((p[1] - 120) / 160)));
      for (let k = Math.max(0, l - 1); k <= Math.min(7, l + 1); k++) {
        take(box(p, [t.x, C.layerY(k) - 0.9, t.z], [12.7, 0.9, 12.7], t.yaw) , 'slab ' + t.i);
        take(box(p, [t.x, C.layerY(k) + C.MLP_FLOOR - 0.45, t.z], [12.5, 0.45, 12.5], t.yaw), 'mlp slab ' + t.i);
        for (let h = 0; h < 8; h++) { const [x, z] = local(0, (h % 2 ? -1 : 1) * 15.1); take(box(p, [x, C.deckY(k, h) + 0.1, z], [20, 1.0, 2.05], t.yaw), `deck ${t.i} L${k + 1}H${h + 1}`); }
      }
    }
    take(box(p, [t.x, 113, t.z], [20, 6.5, 15.2], t.yaw), 'podium ' + t.i);
    if (p[1] < 108) for (const s of [-10.5, 10.5]) take(box(p, [t.x, 53, t.z + s], [6, 53, 4.7], t.yaw), 'pier?');
  }
  const r = Math.hypot(p[0] - focus.x, p[2] - focus.z);
  for (let l = 0; l < 8; l++) {
    const y = C.layerY(l) + C.MLP_FLOOR;
    if (p[1] < y - 8 || p[1] > y + 20) continue;
    for (const R of forest.radii) take(Math.hypot(Math.max(Math.abs(r - (R + 0.37)) - 2.13, 0), Math.max(y - 1.15 - p[1], 0, p[1] - y)), 'walkway L' + (l + 1));
    for (const q of forest.neurons) if (Math.abs(q.x - p[0]) < 8 && Math.abs(q.z - p[2]) < 8) take(box(p, [q.x, y + 7.8, q.z], [1.15, 7.8, 1.15]), 'neuron tower L' + (l + 1));
    if (r < C.FOREST_OUTER) for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16 * Math.PI * 2;
      const u = (p[0] - focus.x) * Math.cos(a) + (p[2] - focus.z) * Math.sin(a), v = -(p[0] - focus.x) * Math.sin(a) + (p[2] - focus.z) * Math.cos(a);
      if (u > 12) take(Math.hypot(Math.max(Math.abs(v) - 0.75, 0), Math.max(y - 4.5 - p[1], 0, p[1] - y + 1)), 'girder L' + (l + 1));
    }
  }
  if (p[1] > 1380) {
    for (let x = -1830; x <= 1951; x += 90) take(Math.hypot(Math.max(Math.abs(p[0] - x) - 0.7, 0), Math.max(1395.8 - p[1], 0, p[1] - 1399)), 'roof beam x');
    for (let z = -830; z <= 831; z += 83) take(Math.hypot(Math.max(Math.abs(p[2] - z) - 0.45, 0), Math.max(1395.6 - p[1], 0, p[1] - 1397.5)), 'roof beam z');
    for (let v = 0; v < 4096; v++) {
      const [x, z] = layout[v];
      if (Math.abs(x - p[0]) > 12 || Math.abs(z - p[2]) > 12) continue;
      const pr = pass.final_probabilities_all_4096[v];
      const h = C.spireHeight(pr);
      take(box(p, [x, 1398 + h / 2, z], [1.6, h / 2 + 2, 1.6]), 'spire ' + v);
    }
  }
  return [best, what];
}

const p = [0, 0, 0], q = [0, 0, 0];
let prev = null, maxSpeed = 0, maxAcc = 0, prevV = null;
const accs = [];
const rows = [];
for (let f = 0; f <= 3600; f++) {
  const t = f / 60;
  film.posAt(t, p); film.targetAt(t, q);
  const [d, w] = clearance(p);
  rows.push({ t, d, w });
  if (prev) {
    const v = [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]].map((x) => x * 60);
    const sp = Math.hypot(...v);
    if (sp > maxSpeed) maxSpeed = sp;
    if (prevV) { const ac = Math.hypot(v[0] - prevV[0], v[1] - prevV[1], v[2] - prevV[2]) * 60; accs.push([ac, t, sp]); maxAcc = Math.max(maxAcc, ac); }
    prevV = v;
  }
  prev = [...p];
}
// report every stretch closer than 1.6 m
let run = null;
for (const r of [...rows, { t: 99, d: 99 }]) {
  if (r.d < 1.6) { if (!run) run = { a: r.t, b: r.t, d: r.d, w: r.w }; run.b = r.t; if (r.d < run.d) { run.d = r.d; run.w = r.w; } }
  else if (run) { console.log(`t ${run.a.toFixed(2)}-${run.b.toFixed(2)}  min ${run.d.toFixed(2)} m  ${run.w}`); run = null; }
}
accs.sort((a, b) => b[0] - a[0]);
const seen = [];
for (const [ac, t, sp] of accs) { if (seen.every((s) => Math.abs(s - t) > 1.5)) { console.log(`  acc ${ac.toFixed(0)} at ${t.toFixed(2)} s (speed ${sp.toFixed(0)})`); seen.push(t); } if (seen.length >= 8) break; }
// view turn rate
let q0 = null, maxTurn = 0; const turns = [];
for (let f = 0; f <= 3600; f++) {
  const t = f / 60; film.posAt(t, p); film.targetAt(t, q);
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d);
  const u = d.map((x) => x / L);
  if (q0) { const a = Math.acos(Math.min(1, u[0] * q0[0] + u[1] * q0[1] + u[2] * q0[2])) * 180 / Math.PI * 60; turns.push([a, t]); }
  q0 = u;
}
turns.sort((a, b) => b[0] - a[0]);
const seen2 = [];
for (const [a, t] of turns) { if (seen2.every((s) => Math.abs(s - t) > 1.5)) { console.log(`  turn ${a.toFixed(0)} deg/s at ${t.toFixed(2)} s`); seen2.push(t); } if (seen2.length >= 8) break; }
console.log(`max speed ${maxSpeed.toFixed(0)} m/s, max acceleration ${maxAcc.toFixed(0)} m/s^2`);
const pos = (t) => { film.posAt(t, p); return p.map((x) => x.toFixed(0)).join(','); };
console.log([0, 4.7, 12.45, 17.2, 31, 40, 52, 60].map((t) => `${t}:[${pos(t)}]`).join(' '));
