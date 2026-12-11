// Trade: markets with striped awnings along the long treble bridge (and along its foot), and the
// harbour among the tuning pins, with jetties where the cable cars dock.
import { builder, mat, lodField } from './util.js';
import { pathDist, segDist } from './plan.js';
import { POSE, FLAG } from './people.js';

const STRIPE = ['#c22b2b', '#12807e', '#e89a14', '#2457a8', '#6e2c8c', '#23713f', '#d9496f'];
const GOODS = ['fruit', 'pots', 'cloth'];

export function createQuays(ctx, shared, { crowd, props, group }) {
  const { THREE, materials: M, layout } = ctx;
  const plan = shared.plan;
  const r = ctx.rng('city-quays');
  const pick = (a) => a[Math.floor(r() * a.length)];
  const live = ctx.quality === 'live';
  const heard = [...new Set(ctx.score.notes.map((n) => n.note))].map((n) => ({ n, x: layout.notes[n - 1].strike[0] }));
  const noteAt = (x) => heard.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).n;
  const person = (x, y, z, o = {}) => crowd.add({ x, y, z, note: noteAt(x), ...o });

  // ---------------------------------------------------------------- stall models
  // local frame: the counter faces +z; 3.2 wide, 2.4 deep
  function stall(goods, lod) {
    const b = builder(THREE);
    const rr = ctx.rng('stall-' + goods);
    const back = 3.15, front = 2.45;
    // striped awning: sloped sheet with a sag, uv.x across the width
    const rows = lod ? 1 : 4, cols = lod ? 2 : 8;
    const at = (u, v) => {
      const x = -1.8 + 3.6 * u;
      const sag = lod ? 0 : 0.07 * Math.sin(Math.PI * v) * (0.4 + Math.abs(Math.sin(u * Math.PI * 4)));
      return [x, back + (front - back) * v - sag, -1.2 + 2.6 * v];
    };
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
        b.quad('awning', at(u0, v0), at(u0, v1), at(u1, v1), at(u1, v0), [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
      }
    }
    if (lod < 2) {
      // scalloped valance
      for (let i = 0; i < 8; i++) {
        const u0 = i / 8, u1 = (i + 1) / 8, um = (u0 + u1) / 2;
        const p0 = at(u0, 1), p1 = at(u1, 1), pm = at(um, 1);
        b.quad('awning', p0, [p0[0], p0[1] - 0.2, p0[2]], [p1[0], p1[1] - 0.2, p1[2]], p1, [[u0, 1], [u0, 1], [u1, 1], [u1, 1]]);
        b.tri('awning', [p0[0], p0[1] - 0.2, p0[2]], [pm[0], pm[1] - 0.46, pm[2]], [p1[0], p1[1] - 0.2, p1[2]], [[u0, 1], [um, 1], [u1, 1]]);
      }
      for (const [x, z, h] of [[-1.55, -1.1, back - 0.05], [1.55, -1.1, back - 0.05], [-1.55, 1.25, front - 0.05], [1.55, 1.25, front - 0.05]]) {
        b.cyl('wood', x, h / 2, z, 0.07, 0.06, h, lod ? 4 : 8);
      }
    }
    // counter, with a cloth hung round its front
    b.box('wood', 0, 0.95, 0.75, 3.0, 0.1, 0.95);
    b.box('wood', 0, 0.46, 0.55, 2.9, 0.92, 0.5);
    if (lod === 0) {
      const n = 24;
      for (let i = 0; i < n; i++) {
        const x0 = -1.5 + (3 * i) / n, x1 = -1.5 + (3 * (i + 1)) / n;
        const z0 = 1.2 + 0.05 * Math.sin(i * 2.1), z1 = 1.2 + 0.05 * Math.sin((i + 1) * 2.1);
        b.quad('skirt', [x0, 0.2, z0], [x1, 0.2, z1], [x1, 1.0, 1.23], [x0, 1.0, 1.23]);
      }
      // shelves behind, with jars
      b.box('wood', 0, 1.35, -1.05, 2.9, 0.07, 0.35);
      b.box('wood', 0, 1.9, -1.05, 2.9, 0.07, 0.35);
      for (let i = 0; i < 9; i++) {
        const x = -1.25 + i * 0.31;
        b.cyl(i % 2 ? 'g1' : 'g2', x, 1.53, -1.05, 0.1, 0.07, 0.28, 8);
        b.sphere(i % 3 ? 'g3' : 'g1', x, 2.06, -1.05, 0.11, 8, 6);
      }
      // baskets on the ground in front
      for (const x of [-1.15, 0.95]) {
        b.add('wood', new THREE.CylinderGeometry(0.36, 0.27, 0.36, 14, 1, true), mat(THREE, x, 0.18, 1.65));
        b.add('wood', new THREE.TorusGeometry(0.36, 0.035, 5, 18), mat(THREE, x, 0.36, 1.65, 0, Math.PI / 2));
        for (let i = 0; i < 14; i++) b.sphere(x < 0 ? 'g1' : 'g2', x + (rr() - 0.5) * 0.46, 0.34 + rr() * 0.08, 1.65 + (rr() - 0.5) * 0.46, 0.11, 8, 6);
      }
    }
    // the goods on the counter
    const ws = lod ? 5 : 9, hs = lod ? 4 : 6;
    if (goods === 'fruit') {
      for (let c = 0; c < 4; c++) {
        const x = -1.08 + c * 0.72;
        const key = ['g1', 'g2', 'g3', 'g1'][c];
        if (lod === 2) { b.cyl(key, x, 1.17, 0.75, 0.34, 0.05, 0.34, 6); continue; }
        for (let layer = 0; layer < 3; layer++) {
          const n = 4 - layer;
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < Math.max(1, n - 1); j++) b.sphere(key, x + (i - (n - 1) / 2) * 0.17, 1.09 + layer * 0.14, 0.75 + (j - (n - 2) / 2) * 0.19, 0.09, ws, hs);
          }
        }
      }
    } else if (goods === 'pots') {
      const prof = [[0.01, 0], [0.12, 0.01], [0.19, 0.14], [0.14, 0.27], [0.08, 0.33], [0.11, 0.38]].map(([a, y]) => new THREE.Vector2(a, y));
      for (let i = 0; i < 11; i++) {
        const x = -1.25 + (i % 6) * 0.5 + (i > 5 ? 0.25 : 0);
        const z = i > 5 ? 0.98 : 0.55;
        const s = 0.8 + rr() * 0.7;
        b.add(['g1', 'g2', 'g3'][i % 3], new THREE.LatheGeometry(prof, lod ? 6 : 14), mat(THREE, x, 1.0, z, rr() * 6, 0, 0, s));
      }
    } else {
      for (let i = 0; i < 13; i++) {
        const key = ['g1', 'g2', 'g3'][i % 3];
        if (i < 9) b.add(key, new THREE.CylinderGeometry(0.12, 0.12, 0.85, lod ? 6 : 14), mat(THREE, -1.25 + (i % 5) * 0.28 + (i > 4 ? 0.14 : 0), 1.12 + (i > 4 ? 0.2 : 0), 0.75, 0, Math.PI / 2));
        else b.box(key, 0.5 + (i - 9) * 0.27, 1.05 + (i % 2) * 0.1, 0.75, 0.24, 0.1 + (i % 2) * 0.1, 0.7);
      }
      if (lod === 0) {
        // lengths of dyed cloth hung from the back rail
        for (let i = 0; i < 4; i++) b.quad(['g1', 'g2', 'g3', 'g1'][i], [-1.4 + i * 0.75, 1.9, -1.15], [-0.85 + i * 0.75, 1.9, -1.15], [-0.85 + i * 0.75, 2.95, -1.12], [-1.4 + i * 0.75, 2.95, -1.12]);
      }
    }
    return b.geometries();
  }
  const goodsMats = {
    fruit: [M.get('paint', 'coral', { roughness: 0.34 }), M.get('paint', 'saffron', { roughness: 0.34 }), M.get('paint', '#5fa832', { roughness: 0.34 })],
    pots: [M.get('plaster', 'terracotta'), M.get('paint', '#1f5fa8', { roughness: 0.2 }), M.get('paint', 'cream', { roughness: 0.2 })],
    cloth: [M.get('cloth', '#b8244a'), M.get('cloth', '#127f86'), M.get('cloth', '#e0a020')],
  };

  const stalls = GOODS.map(() => []);
  /** A stall at (x, y, z) facing yaw, with its keeper and customers. */
  function addStall(x, y, z, yaw, { customers = 2, scale = 1, hue = null } = {}) {
    const g = Math.floor(r() * GOODS.length);
    const color = new THREE.Color(hue ?? pick(STRIPE));
    const m = mat(THREE, x, y, z, yaw, 0, 0, scale);
    stalls[g].push({ x, y: y + 1.6 * scale, z, r: 2.6 * scale, matrix: m, colors: { c: color } });
    const at = (a, b) => new THREE.Vector3(a, 0, b).applyMatrix4(m);
    const keeper = at((r() - 0.5) * 1.4, -0.25);
    person(keeper.x, y, keeper.z, { yaw, pose: r() < 0.3 ? POSE.wave : POSE.idle });
    for (let i = 0; i < customers; i++) {
      if (r() > 0.7) continue;
      const p = at((i - (customers - 1) / 2) * 1.1 + (r() - 0.5) * 0.4, 2.05 + r() * 0.3);
      person(p.x, y, p.z, { yaw: yaw + Math.PI + (r() - 0.5) * 0.5, flags: r() < 0.4 ? FLAG.bag : undefined });
    }
    const lamp = at(1.5, 1.35);
    props.lantern(lamp.x, y + 2.3, lamp.z, { scale: 0.62, glow: 1.1, radius: 7 });
    if (r() < 0.5) {
      const c = at(-2.0, 0.2);
      props.place(r() < 0.5 ? 'crate' : 'sack', c.x, y, c.z, { scale: 0.6 + r() * 0.2, height: 0.8, radius: 0.6 });
    }
  }

  // ---------------------------------------------------------------- along the long bridge
  const bridge = layout.bridges.long;
  const taken = [];
  const farEnough = (x, z, d) => !taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < d);
  const samples = [];
  for (let i = 0; i + 1 < bridge.path.length; i++) {
    const a = bridge.path[i], b = bridge.path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let d = 0; d < len; d += 1) {
      const tx = (b[0] - a[0]) / len, tz = (b[2] - a[2]) / len;
      samples.push({ x: a[0] + tx * d, y: a[1] + ((b[1] - a[1]) * d) / len, z: a[2] + tz * d, tx, tz });
    }
  }
  // on the bridge top, between the trichords
  for (const off of [-5.4, 5.4, 0]) {
    for (const s of samples) {
      const x = s.x - s.tz * off, z = s.z + s.tx * off;
      if (plan.stringClear(x, z) < 3.0 || !farEnough(x, z, 5.2) || z > layout.soundboard.bellyZ(x) - 1) continue;
      taken.push([x, z]);
      // face along the bridge, to the passers-by in the middle
      const yaw = off > 0 ? Math.atan2(s.tz, -s.tx) : off < 0 ? Math.atan2(-s.tz, s.tx) : Math.atan2(s.tx, s.tz);
      if (r() < 0.62) addStall(x, s.y, z, yaw);
      else {
        const k = 2 + Math.floor(r() * 3);
        for (let i = 0; i < k; i++) person(x + (r() - 0.5) * 1.8, s.y, z + (r() - 0.5) * 1.8, { variant: r() < 0.25 ? 5 : undefined });
        if (r() < 0.5) props.place(r() < 0.5 ? 'barrel' : 'sack', x + 1.4, s.y, z - 0.6, { scale: 0.7, height: 1, radius: 0.7 });
      }
    }
  }
  // walkers along the bridge where the way is clear
  for (let i = 4; i < samples.length - 4; i += live ? 40 : 13) {
    const s = samples[i];
    const x = s.x - s.tz * 2.4, z = s.z + s.tx * 2.4;
    if (plan.stringClear(x, z) < 1.6 || !farEnough(x, z, 2.2)) continue;
    person(x, s.y, z, { yaw: r() * 6.28, pose: r() < 0.5 ? POSE.idle : POSE.wave });
  }
  // and a second market on the board along the bridge foot
  for (const side of [-1, 1]) {
    for (let i = 0; i < samples.length; i += 6) {
      const s = samples[i];
      const off = side * (bridge.width / 2 + 5.5 + r() * 2);
      const x = s.x - s.tz * off, z = s.z + s.tx * off;
      if (r() < 0.45 || !farEnough(x, z, 6.5)) continue;
      if (!plan.inRegion(x, z, 2.4) || !plan.clearOfWorks(x, z, 2.2) || !plan.onOneLevel(x, z, 2.4) || plan.headroom(x, z, 2.4) < 3.9) continue;
      if (shared.occupied(x, z, 2.4)) continue;
      taken.push([x, z]);
      addStall(x, plan.groundY(x, z) + 0.12, z, Math.atan2(s.x - x, s.z - z), { customers: 3 });
    }
  }

  // ---------------------------------------------------------------- harbour among the tuning pins
  const pins = layout.tuningPins.map((p) => p.base);
  const topY = layout.plate.topY;
  const plateY = (x, z) => (ctx.instrument ? ctx.instrument.plateTopY(x, z) : z < -170 && z > -440 ? topY : null);
  const pinClear = (x, z, d) => !pins.some((p) => Math.abs(p[0] - x) < d && Math.abs(p[2] - z) < d && Math.hypot(p[0] - x, p[2] - z) < d);
  const onPlate = (x, z, w) => {
    for (const [dx, dz] of [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]]) {
      const y = plateY(x + dx, z + dz);
      if (y === null || Math.abs(y - topY) > 0.6) return false;
    }
    return true;
  };
  const quay = builder(THREE);
  const planks = (cx, y, cz, w, d, yaw = 0) => {
    const m = mat(THREE, cx, y, cz, yaw);
    quay.with(m, () => {
      for (let x = -w / 2 + 0.24; x < w / 2; x += 0.5) quay.box('wood', x, -0.06, (r() - 0.5) * 0.12, 0.45, 0.12, d + (r() - 0.5) * 0.16);
      quay.box('dark', 0, -0.22, d / 2 - 0.25, w, 0.2, 0.22);
      quay.box('dark', 0, -0.22, -d / 2 + 0.25, w, 0.2, 0.22);
    });
  };

  // Quays: three stone causeways that wander with the shore, each its own width, edged with
  // timber, lined with lamps and sheds, and joined by short crooked lanes that never line up.
  const decks = [];
  const quayY = topY + 0.32;
  const stretch = (p, q, w) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const nx = Math.cos(yaw) * (w / 2), nz = -Math.sin(yaw) * (w / 2);
    quay.box('quay', (p[0] + q[0]) / 2, quayY - 0.17, (p[1] + q[1]) / 2, w, 0.34, len + 0.5, yaw);
    for (const side of [-1, 1]) quay.rod('dark', [p[0] + nx * side, quayY, p[1] + nz * side], [q[0] + nx * side, quayY, q[1] + nz * side], 0.24, 6);
  };
  const sheds = [];
  const shed = (x, z, yaw) => {
    const w = 5 + r() * 4, d = 3.6 + r() * 1.4, h = 2.8 + r() * 1.6, rise = 1.4 + r() * 1.2;
    const rad = Math.hypot(w, d) / 2;
    if (!onPlate(x, z, rad) || !pinClear(x, z, rad + 0.8) || sheds.some((o) => Math.hypot(o[0] - x, o[1] - z) < rad + o[2] + 0.6)) return;
    if (decks.some((o) => Math.hypot(o[0] - x, o[2] - z) < d / 2 + 2.4)) return;
    sheds.push([x, z, rad]);
    const roof = pick(['shedRed', 'shedRed', 'shedSlate', 'shedGreen']);
    quay.with(mat(THREE, x, topY, z, yaw), () => {
      quay.box(r() < 0.5 ? 'shedLight' : 'shedWarm', 0, h / 2, 0, w, h, d);
      const hw = w / 2 + 0.3, hd = d / 2 + 0.35, top = h + rise;
      quay.quad(roof, [-hw, h, hd], [hw, h, hd], [hw, top, 0], [-hw, top, 0]);
      quay.quad(roof, [hw, h, -hd], [-hw, h, -hd], [-hw, top, 0], [hw, top, 0]);
      for (const e of [-1, 1]) quay.tri('shedWarm', [(e * w) / 2, h, e * (d / 2)], [(e * w) / 2, h, -e * (d / 2)], [(e * w) / 2, top - 0.15, 0]);
      for (const face of [-1, 1]) {
        for (let u = -w / 2 + 1.1; u < w / 2 - 0.8; u += 1.7) {
          if (r() < 0.65) quay.box('lit', u, h * 0.55, face * (d / 2 + 0.02), 0.75, 0.9, 0.06);
        }
        quay.box('dark', w / 2 - 1.0, 0.95, face * (d / 2 + 0.03), 0.95, 1.9, 0.08);
      }
    });
    props.lantern(x + Math.sin(yaw) * (d / 2 + 0.5), topY + h * 0.95, z + Math.cos(yaw) * (d / 2 + 0.5), { scale: 0.7, glow: 1.2, radius: 8 });
  };
  const rows = [[-219, 7, 0.4], [-291, 13, 2.2], [-384, 15, 4.4]];
  const quayZ = ([z0, amp, ph], x) => z0 + amp * Math.sin(x * 0.019 + ph) + 0.45 * amp * Math.sin(x * 0.053 + ph * 2.3);
  rows.forEach((row) => {
    let prev = null;
    for (let x = -330, i = 0; x < 190; x += 4, i++) {
      const z = quayZ(row, x);
      const w = 4.8 + 2.4 * Math.max(0, Math.sin(x * 0.031 + row[2] * 3));
      const ok = onPlate(x, z, w / 2) && pinClear(x, z, w / 2 + 0.9);
      if (ok && prev) stretch(prev, [x, z], w);
      if (ok) decks.push([x, quayY, z]);
      prev = ok ? [x, z] : null;
    }
  });
  rows.forEach((row) => {
    for (let x = -322; x < 185; x += 11 + r() * 7) {
      const first = r() < 0.5 ? -1 : 1;
      for (const side of r() < 0.45 ? [first, -first] : [first]) {
        shed(x + (r() - 0.5) * 4, quayZ(row, x) + side * (6.4 + r() * 2.6), (side < 0 ? 0 : Math.PI) + (r() - 0.5) * 0.5);
      }
    }
  });
  // the crooked lanes between them
  for (let k = 0; k < 2; k++) {
    for (let x0 = -300 + k * 63; x0 < 180; x0 += 112 + r() * 40) {
      const bend = (r() - 0.5) * 34;
      const za = quayZ(rows[k], x0), zb = quayZ(rows[k + 1], x0 + bend);
      let prev = null;
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const x = x0 + bend * u + 7 * Math.sin(u * Math.PI * 2) * (k ? -1 : 1);
        const z = za + (zb - za) * u;
        const ok = onPlate(x, z, 1.6) && pinClear(x, z, 2.4);
        if (ok && prev) stretch(prev, [x, z], 2.7);
        if (ok && i > 1 && i < 13 && i % 2) decks.push([x, quayY, z]);
        prev = ok ? [x, z] : null;
      }
    }
  }
  decks.forEach(([x, y, z, dir], i) => {
    const roll = r();
    // across the quay, from its middle
    const ax = Math.cos(dir), az = -Math.sin(dir);
    if (roll < 0.2) person(x, y, z, { variant: 5, pose: POSE.porter, flags: FLAG.sack | FLAG.hat, halfLen: 2.4, yaw: dir });
    else if (roll < 0.36) person(x + (r() - 0.5), y, z + (r() - 0.5), { pose: r() < 0.3 ? POSE.wave : POSE.idle });
    else if (roll < 0.56) {
      const kind = pick(['barrel', 'crate', 'crate', 'sack', 'sack']);
      const side = r() < 0.5 ? -1.7 : 1.7;
      for (let k = 0; k < 1 + r() * 4; k++) {
        const along = (r() - 0.5) * 2.4;
        props.place(kind, x + ax * side + Math.sin(dir) * along, y, z + az * side + Math.cos(dir) * along, { scale: 0.8 + r() * 0.4, height: 0.9, radius: 0.8 });
      }
    }
    if (i % 3 === 1 && pinClear(x + ax * 2.3, z + az * 2.3, 1)) {
      const side = i % 6 === 1 ? 2.3 : -2.3;
      props.post(x + ax * side, y, z + az * side, dir - Math.sign(side) * (Math.PI / 2), { glow: 1.8 });
    }
    if (i % 29 === 11) addStall(x + ax * 1.2, y, z + az * 1.2, dir - Math.PI / 2, { customers: 2, scale: 0.9 });
  });
  // strings of lamps hung between neighbouring tuning pins
  const byRow = [...layout.tuningPins].filter((p) => p.base[0] > -330 && p.base[0] < 190).sort((a, b) => a.base[0] - b.base[0]);
  for (let i = 0; i + 1 < byRow.length; i += live ? 21 : 8) {
    const a = byRow[i];
    const b = byRow.slice(i + 1, i + 40).find((q) => { const d = Math.hypot(q.base[0] - a.base[0], q.base[2] - a.base[2]); return d > 9 && d < 20; });
    if (!b) continue;
    const y = topY + 9 + r() * 7;
    if (plan.headroom((a.base[0] + b.base[0]) / 2, (a.base[2] + b.base[2]) / 2, 6) + plan.groundY(a.base[0], a.base[2]) < y + 2) continue;
    props.garland([a.base[0], y, a.base[2]], [b.base[0], y + r() * 2 - 1, b.base[2]], 5, { sag: 1.4, scale: 0.7, glow: 0.8 });
  }
  // piers on pilings between the rows of tuning pins, above the wire: the pins are the bollards
  const DECK = 37.4;
  const pinOf = new Map(layout.tuningPins.map((p) => [p.stringId, p]));
  const pinsOf = (n) => layout.notes[n - 1].stringIds.map((id) => pinOf.get(id)).filter(Boolean);
  const allPins = layout.tuningPins;
  const pierClear = (x, z, half) => allPins.every((p) => Math.hypot(p.base[0] - x, p.base[2] - z) > p.radius + half + 0.05);
  const gondolas = builder(THREE);
  for (let n = 21, pier = 0; n < 63; n += 1) {
    const a = pinsOf(n), b = pinsOf(n + 1);
    if (a.length < 3 || b.length < 3) continue;
    const mid = (k) => [(a[k].base[0] + b[k].base[0]) / 2, (a[k].base[2] + b[k].base[2]) / 2];
    const p0 = mid(0), p2 = mid(2);
    const dx = p2[0] - p0[0], dz = p2[1] - p0[1];
    const l = Math.hypot(dx, dz);
    const ux = dx / l, uz = dz / l;
    const yaw = Math.atan2(ux, uz);
    // as long a run as stays clear of every pin
    let from = null, to = null, best = null;
    for (let d = -12; d <= l + 14; d += 1) {
      const x = p0[0] + ux * d, z = p0[1] + uz * d;
      if (pierClear(x, z, 0.8)) {
        if (from === null) from = d;
        to = d;
        if (!best || to - from > best[1] - best[0]) best = [from, to];
      } else from = null;
    }
    if (!best || best[1] - best[0] < 18) continue;
    if (pier++ % 2) continue;
    [from, to] = best;
    const at = (d, side = 0, y = DECK) => [p0[0] + ux * d + uz * side, y, p0[1] + uz * d - ux * side];
    const c = at((from + to) / 2);
    planks(c[0], DECK, c[2], 1.7, to - from, yaw);
    for (let d = from + 1.5; d < to; d += 7.5) {
      for (const side of [-0.85, 0.85]) {
        const q = at(d, side);
        if (plan.stringClear(q[0], q[2]) > 0.9) quay.rod('dark', [q[0], topY, q[2]], [q[0], DECK, q[2]], 0.24, 7);
      }
    }
    for (const d of [from + 0.6, to - 0.6]) {
      const q = at(d, 0.75);
      props.post(q[0], DECK, q[2], yaw - Math.PI / 2, { glow: 1.6 });
    }
    // a cableway of the harbour's own, with cars lying at the pier: bright hulls, as boats are
    const h0 = at(from + 0.3, -0.7, DECK + 6.9), h1 = at(to - 0.3, -0.7, DECK + 6.9);
    quay.rod('dark', [h0[0], DECK, h0[2]], h0, 0.2, 6);
    quay.rod('dark', [h1[0], DECK, h1[2]], h1, 0.2, 6);
    quay.rod('rope', h0, h1, 0.09, 4);
    const docks = [];
    for (let d = from + 3; d < to - 3 && docks.length < 3; d += 1) {
      const q = at(d, -0.5);
      if (pierClear(q[0], q[2], 1.55) && (!docks.length || d - docks[docks.length - 1] > 8)) docks.push(d);
    }
    if (!docks.length) docks.push(from + (to - from) * 0.4);
    for (const dock of docks) {
      const car = mat(THREE, ...at(dock, -0.35, DECK + 0.12), yaw, 0, 0, 1.5);
      gondolas.with(car, () => {
        const key = pick(['red', 'teal', 'gold', 'blue']);
        gondolas.box(key, 0, 0.1, 0, 1.3, 0.18, 2.7);
        for (const s of [-0.62, 0.62]) {
          gondolas.box(key, s, 0.55, 0, 0.09, 0.75, 2.7);
          for (const z of [-1.3, 0, 1.3]) gondolas.cyl('brass', s, 1.6, z, 0.035, 0.035, 1.4, 6);
          // a cream strake and portholes along the hull
          gondolas.box('cream', s * 1.06, 0.84, 0, 0.05, 0.1, 2.74);
          for (let z = -0.9; z <= 0.91; z += 0.6) gondolas.add('brass', new THREE.TorusGeometry(0.15, 0.035, 5, 12), mat(THREE, s * 1.1, 0.46, z, Math.PI / 2));
        }
        for (const z of [-1.32, 1.32]) gondolas.box(key, 0, 0.55, z, 1.3, 0.75, 0.09);
        gondolas.cyl('cream', 0, 2.35, 0, 0.95, 0.95, 0.1, 16);
        gondolas.box(key, 0, 2.5, 0, 1.55, 0.18, 3.0);
        for (const z of [-0.8, 0.8]) {
          gondolas.rod('brass', [0, 2.5, z], [-0.35, 4.45, z], 0.06, 5);
          gondolas.add('brass', new THREE.TorusGeometry(0.2, 0.06, 6, 14), mat(THREE, -0.35, 4.42, z, Math.PI / 2));
        }
      });
      const rider = at(dock, -0.35);
      person(rider[0], DECK + 0.4, rider[2], { yaw: yaw + (r() - 0.5), pose: r() < 0.5 ? POSE.wave : POSE.idle });
      const lampAt = at(dock + 1.9, -0.4);
      props.lantern(lampAt[0], DECK + 5.4, lampAt[2], { scale: 0.7, glow: 1.2, radius: 8 });
    }
    // pennants down the pier
    for (let d = from + 1; d < to - 1; d += 2.6) {
      const p = at(d, -0.7, DECK + 6.8), q = at(d + 1.3, -0.7, DECK + 6.8), m = at(d + 0.65, -0.7, DECK + 5.7);
      gondolas.tri(pick(['red', 'teal', 'gold', 'blue', 'cream']), p, m, q);
      gondolas.tri(pick(['red', 'gold', 'cream']), q, m, p);
    }
    // porters, dockers and their goods
    for (let d = from + 3; d < to - 3; d += 3.6 + r() * 3) {
      const q = at(d, 0.1 + r() * 0.35);
      const roll = r();
      if (roll < 0.3) {
        const half = Math.min(d - from - 1.5, to - 1.5 - d, 6);
        person(q[0], DECK + 0.02, q[2], { variant: 5, pose: POSE.porter, flags: FLAG.sack | FLAG.hat, yaw, halfLen: half > 2 ? half : 0, speed: 0.7 });
      } else if (roll < 0.5) person(q[0], DECK + 0.02, q[2], { yaw: r() * 6.28 });
      else if (roll < 0.8) {
        const s = at(d, 0.55);
        props.place(pick(['barrel', 'crate', 'sack']), s[0], DECK, s[2], { scale: 0.55 + r() * 0.2, height: 0.7, radius: 0.6 });
      }
    }
    // down to the plate at the front end
    const end = at(to - 0.5, 1.15);
    for (const side of [-0.35, 0.35]) {
      const q = at(to + 0.2, side);
      quay.rod('brass', [q[0], topY, q[2]], [q[0], DECK + 1.1, q[2]], 0.06, 5);
    }
    for (let y = topY + 0.4; y < DECK; y += 0.42) quay.rod('wood', at(to + 0.2, -0.35, y), at(to + 0.2, 0.35, y), 0.05, 4);
    person(end[0], DECK + 0.02, end[2], { yaw: yaw + Math.PI, pose: POSE.lookUp });
    // bunting from pin to pin on either side
    for (const row of [a, b]) {
      for (let k = 0; k < 2; k++) {
        const u = row[k].base, v = row[k + 1].base;
        if (r() < 0.6) props.garland([u[0], 44.6, u[2]], [v[0], 44.6, v[2]], 6, { sag: 1.1, scale: 0.55, glow: 0.7 });
      }
    }
  }
  const carMats = {
    red: M.get('paint', '#c4232c'), teal: M.get('paint', 'teal'), gold: M.get('paint', 'saffron'), blue: M.get('paint', '#2457a8'),
    cream: M.get('paint', 'cream'), brass: M.get('brass'),
  };
  for (const [k, g] of gondolas.chunks()) group.add(Object.assign(new THREE.Mesh(g, carMats[k]), { name: `gondola-${k}` }));

  // stairs hung beside the agraffe towers, down to the plate
  for (const note of [24, 28, 33, 38, 43, 49, 55, 61, 66]) {
    const a = layout.strings[layout.notes[note - 1].stringIds[0]].agraffe;
    const b = layout.strings[layout.notes[note].stringIds[0]].agraffe;
    const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2 + 1.5;
    const top = Math.min(a[1], b[1]) - 4.5;
    // walk toward the pins until there is plate to stand on and the way is clear
    let end = 0;
    for (let d = 14; d <= 70 && !end; d += 4) if (onPlate(x, z + d, 1.2) && pinClear(x, z + d, 1.8)) end = d;
    if (!end) continue;
    let clear = true;
    for (let d = 0; d <= end; d += 2) if (!pinClear(x, z + d, 1.5)) clear = false;
    if (!clear) continue;
    planks(x, top, z, 3.0, 3.0);
    for (const sx of [-1.4, 1.4]) {
      quay.rod('rope', [x + sx, top, z - 1.4], [x + sx, a[1] + 1, z - 2.4], 0.07, 4);
      quay.rod('brass', [x + sx * 0.7, top + 1.1, z], [x + sx * 0.7, topY + 1.4, z + end], 0.06, 5);
    }
    const steps = Math.max(2, Math.ceil((top - topY) / 0.4));
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const y = top + (topY + 0.3 - top) * u;
      quay.box('wood', x, y - 0.08, z + 1.2 + (end - 1.2) * u, 1.8, 0.14, Math.max(0.55, (end / steps) * 1.1));
      if (i % 8 === 4) {
        person(x, y, z + 1.2 + (end - 1.2) * u, { pose: POSE.walk, yaw: r() < 0.5 ? 0 : Math.PI, variant: r() < 0.4 ? 5 : undefined });
        props.lantern(x + 1.3, y + 2.2, z + 1.2 + (end - 1.2) * u, { glow: 1.0, scale: 0.6 });
      }
    }
    person(x, top, z, { yaw: r() * 6.28, pose: r() < 0.5 ? POSE.idle : POSE.lookUp });
  }

  // cranes
  for (let i = 0, placed = 0; i < 400 && placed < 9; i++) {
    const x = -280 + r() * 440, z = -220 - r() * 190;
    if (!onPlate(x, z, 3) || !pinClear(x, z, 3.4) || !farEnough(x, z, 36)) continue;
    // no taller than the strings overhead allow
    const room = plan.headroom(x, z, 7) + plan.groundY(x, z) - topY;
    if (room < 11) continue;
    taken.push([x, z]);
    placed++;
    const yaw = r() * 6.28, h = Math.min(room - 2, 11 + r() * 6);
    const m = mat(THREE, x, topY, z, yaw);
    quay.with(m, () => {
      quay.cyl('dark', 0, 0.5, 0, 1.3, 1.1, 1.0, 10);
      quay.cyl('wood', 0, h / 2, 0, 0.42, 0.28, h, 8);
      quay.rod('wood', [0, h * 0.55, 0], [0, h + 0.5, 6.5], 0.2, 6);
      quay.rod('rope', [0, h, 0], [0, h + 0.5, 6.5], 0.045, 3);
      quay.rod('rope', [0, h + 0.5, 6.5], [0, h * 0.34, 6.5], 0.04, 3);
      quay.box('paint', 0, h * 0.34 - 0.7, 6.5, 1.4, 1.2, 1.4, 0.4);
    });
    person(x + Math.sin(yaw + 1) * 2.2, topY + 0.1, z + Math.cos(yaw + 1) * 2.2, { variant: 5, pose: POSE.lamp });
  }

  // jetties where the docked cable cars lie, each with a long stair down to the pin field
  for (const [note, k, s] of [[5, 0, 0.035], [11, 0, 0.038], [18, 1, 0.045]]) {
    const info = layout.notes[note - 1];
    const st = layout.strings[info.stringIds[Math.min(k, info.stringIds.length - 1)]];
    const p = st.agraffe.map((a, i) => a + (st.bridge[i] - a) * s);
    const floor = p[1] - (st.radius + 0.9) - 2.75;
    const yaw = Math.atan2(st.bridge[0] - st.agraffe[0], st.bridge[2] - st.agraffe[2]);
    const sx = Math.cos(yaw), sz = -Math.sin(yaw); // square to the string
    const cx = p[0] + sx * 3.7, cz = p[2] + sz * 3.7;
    planks(cx, floor, cz, 4.6, 11, yaw);
    // stair toward the pins
    const from = [cx + Math.sin(yaw + Math.PI) * 5.5, floor, cz + Math.cos(yaw + Math.PI) * 5.5];
    const to = [from[0] + 4, topY + 0.3, -268];
    const steps = Math.ceil((floor - to[1]) / 0.42);
    const heading = Math.atan2(to[0] - from[0], to[2] - from[2]);
    for (let i = 0; i < steps; i++) {
      const u = i / steps;
      const q = from.map((a, j) => a + (to[j] - a) * u);
      quay.box('wood', q[0], q[1] - 0.1, q[2], 2.2, 0.14, 1.0, heading);
      if (i % 9 === 4) {
        // trestle legs
        for (const side of [-1, 1]) {
          const lx = q[0] + Math.cos(heading) * side * 1.05, lz = q[2] - Math.sin(heading) * side * 1.05;
          quay.rod('dark', [lx, Math.max(topY, q[1] - 40), lz], [lx, q[1], lz], 0.16, 6);
        }
        if (r() < 0.8) person(q[0], q[1], q[2], { pose: POSE.walk, yaw: heading + (r() < 0.5 ? Math.PI : 0), variant: r() < 0.5 ? 5 : undefined });
        props.lantern(q[0] + Math.cos(heading) * 1.2, q[1] + 2.0, q[2] - Math.sin(heading) * 1.2, { glow: 1.0, scale: 0.7 });
      }
    }
    for (const side of [-1, 1]) {
      const off = (v) => [v[0] + Math.cos(heading) * side * 1.1, v[1] + 1.1, v[2] - Math.sin(heading) * side * 1.1];
      quay.rod('brass', off(from), off(to), 0.07, 6);
    }
    // legs of the jetty and the people waiting on it
    for (const a of [-4.6, 0, 4.6]) {
      const lx = cx + Math.sin(yaw) * a + sx * 1.9, lz = cz + Math.cos(yaw) * a + sz * 1.9;
      quay.rod('dark', [lx, topY, lz], [lx, floor, lz], 0.24, 8);
      props.post(lx, floor, lz, yaw - Math.PI / 2, { glow: 1.5 });
    }
    for (let i = 0; i < 9; i++) {
      const a = (r() - 0.5) * 9, d = (r() - 0.35) * 2.6;
      person(cx + Math.sin(yaw) * a + sx * d, floor, cz + Math.cos(yaw) * a + sz * d, { variant: i < 3 ? 5 : undefined, yaw: yaw - Math.PI / 2 + (r() - 0.5), pose: i % 4 === 0 ? POSE.wave : POSE.idle });
    }
    for (let i = 0; i < 6; i++) {
      const a = (r() - 0.5) * 9;
      props.place(pick(['crate', 'sack', 'barrel']), cx + Math.sin(yaw) * a + sx * 1.6, floor, cz + Math.cos(yaw) * a + sz * 1.6, { scale: 0.65 + r() * 0.25, height: 0.8, radius: 0.7 });
    }
  }
  // ---------------------------------------------------------------- the bridge market
  // The long bridge is a high curved wall of spruce-brown beech under the treble strings: along its
  // keyboard side hangs a street of its own, bracketed off the wall, striped awnings all the way.
  {
    const FACE = bridge.width / 2; // the wall
    const Y = bridge.path[0][1] - 6.8;
    const run = samples.filter((s) => s.x > -60 && s.x < 440);
    const at = (s, off, y = Y) => [s.x - s.tz * off, y, s.z + s.tx * off];
    for (let i = 0; i + 3 < run.length; i += 3) {
      const a = run[i], b = run[i + 3];
      const p = at(a, FACE + 2.6), q = at(b, FACE + 2.6);
      const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
      const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
      quay.box('wood', (p[0] + q[0]) / 2, Y - 0.14, (p[2] + q[2]) / 2, 5.0, 0.26, len + 0.2, yaw);
      // the beam along the open edge, the rail and its posts
      quay.rod('dark', at(a, FACE + 5.1, Y - 0.4), at(b, FACE + 5.1, Y - 0.4), 0.22, 6);
      quay.rod('brass', at(a, FACE + 4.95, Y + 1.15), at(b, FACE + 4.95, Y + 1.15), 0.09, 6);
      quay.rod('brass', at(a, FACE + 4.95, Y), at(a, FACE + 4.95, Y + 1.15), 0.07, 5);
      quay.rod('rope', at(a, FACE + 4.95, Y + 0.6), at(b, FACE + 4.95, Y + 0.6), 0.035, 3);
    }
    for (let i = 2; i < run.length; i += 7) {
      const s = run[i];
      // brackets back to the wall
      quay.rod('dark', at(s, FACE + 4.6, Y - 0.3), at(s, FACE - 0.1, Y - 4.6), 0.22, 6);
      quay.rod('dark', at(s, FACE - 0.1, Y - 0.3), at(s, FACE - 0.1, Y - 4.8), 0.18, 5);
    }
    // stalls backed to the wall, counters to the passers-by
    let k = 0;
    for (let i = 3; i + 3 < run.length; i += 5) {
      const s = run[i];
      if (k % 9 === 8) {
        // a gap in the row: barrels, sacks and people leaning on the wall
        const p = at(s, FACE + 1.1);
        for (let n = 0; n < 3; n++) props.place(pick(['barrel', 'crate', 'sack']), p[0] + (r() - 0.5) * 2, Y, p[2] + (r() - 0.5) * 1.2, { scale: 0.7 + r() * 0.2, height: 0.8, radius: 0.7 });
      } else {
        const p = at(s, FACE + 1.22);
        addStall(p[0], Y, p[2], Math.atan2(-s.tz, s.tx), { customers: 2, scale: 0.92, hue: STRIPE[k % STRIPE.length] });
      }
      k++;
    }
    for (let i = 1; i < run.length; i += 4.2 | 0) {
      const s = run[i];
      const p = at(s, FACE + 3.6 + r() * 1.0);
      if (r() < 0.55) person(p[0], Y, p[2], { yaw: Math.atan2(s.tx, s.tz) + (r() < 0.5 ? Math.PI : 0), variant: r() < 0.2 ? 5 : undefined, flags: r() < 0.3 ? FLAG.bag : undefined, pose: r() < 0.2 ? POSE.porter : undefined });
    }
    // lamps strung along the open edge
    let prev = null;
    for (let i = 0; i < run.length; i += 11) {
      const s = run[i];
      const base = at(s, FACE + 5.0);
      quay.rod('dark', base, [base[0], Y + 3.9, base[2]], 0.09, 6);
      const top = [base[0], Y + 3.85, base[2]];
      if (prev) props.garland(prev, top, 6, { sag: 0.65, scale: 0.55, glow: 0.9 });
      prev = top;
    }
  }

  // ---------------------------------------------------------------- the inhabited agraffe towers
  // balconies, lit windows and catwalks round the brass columns that hold the strings
  {
    const topY = layout.plate.topY;
    let last = null;
    for (const a of layout.agraffes) {
      if (a.note < 21 || a.note > 64) continue;
      const st = layout.strings[layout.notes[a.note - 1].stringIds[0]];
      // toward the bridge: the side the town sees
      const dx = st.bridge[0] - st.agraffe[0], dz = st.bridge[2] - st.agraffe[2];
      const front = Math.atan2(dx, dz);
      const [cx, , cz] = a.center;
      const spot = (angle, rad, y) => [cx + Math.sin(front + angle) * rad, y, cz + Math.cos(front + angle) * rad];
      const floors = [topY + 4.4, topY + 9.3];
      floors.forEach((y, level) => {
        const outer = level ? 4.9 : 5.5;
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a0 = -1.7 + (3.4 * i) / n, a1 = -1.7 + (3.4 * (i + 1)) / n, am = (a0 + a1) / 2;
          const mid = spot(am, (2.6 + outer) / 2, y);
          quay.box('wood', mid[0], y - 0.1, mid[2], (3.4 / n) * outer * 1.02, 0.18, outer - 2.6, front + am);
          quay.rod('brass', spot(a0, outer - 0.12, y + 1.05), spot(a1, outer - 0.12, y + 1.05), 0.07, 5);
          quay.rod('brass', spot(a0, outer - 0.12, y), spot(a0, outer - 0.12, y + 1.05), 0.05, 4);
          if (i % 2) quay.rod('dark', spot(am, outer - 0.5, y - 0.2), spot(am, 2.7, y - 2.2), 0.13, 5);
        }
        quay.rod('brass', spot(1.7, outer - 0.12, y), spot(1.7, outer - 0.12, y + 1.05), 0.05, 4);
        // a door and two lit windows in the column behind
        // (set into the waisted column: its radius differs from floor to floor)
        for (const [angle, w, h, up] of [[-0.75, 0.75, 1.0, 1.55], [0, 0.95, 1.9, 0.95], [0.75, 0.75, 1.0, 1.55]]) {
          const rad = level ? 2.68 : up > 1 ? 2.8 : 3.0;
          const p = spot(angle, rad, y + up);
          quay.box('frame', p[0], p[1], p[2], w + 0.22, h + 0.22, 0.34, front + angle);
          const q = spot(angle, rad + 0.19, y + up);
          quay.box('lit', q[0], q[1], q[2], w, h, 0.04, front + angle);
        }
        const lamp = spot((r() - 0.5) * 2.4, outer - 0.1, y - 0.35);
        props.lantern(lamp[0], lamp[1], lamp[2], { scale: 0.7, glow: 1.0, radius: 8 });
        if (r() < 0.8) {
          const p = spot((r() - 0.5) * 2.6, outer - 0.8, y);
          person(p[0], y, p[2], { yaw: front + (r() - 0.5), pose: r() < 0.4 ? POSE.lean : r() < 0.5 ? POSE.wave : POSE.idle });
        }
      });
      // a catwalk across to the next tower, hung with lamps
      if (last && Math.hypot(cx - last.x, cz - last.z) < 20) {
        const y = floors[1];
        const from = last.spot(1.45, 4.6, y), to = spot(-1.45, 4.6, y);
        const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
        const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
        quay.box('wood', (from[0] + to[0]) / 2, y - 0.12, (from[2] + to[2]) / 2, 1.3, 0.14, len, yaw);
        for (const h of [0.55, 1.05]) quay.rod('rope', [from[0], y + h, from[2]], [to[0], y + h, to[2]], 0.04, 3);
        if (a.note % 2) props.garland([from[0], y + 2.4, from[2]], [to[0], y + 2.4, to[2]], 3, { sag: 0.7, scale: 0.45, glow: 0.8 });
      }
      last = { x: cx, z: cz, spot };
    }
  }

  const quayMats = {
    quay: M.get('stone', { color: [0.125, 0.088, 0.064] }),
    shedLight: M.get('plaster', '#a89a80'),
    shedWarm: M.get('plaster', '#8c5a44'),
    shedRed: M.get('roofTile', '#6c3322'),
    shedSlate: M.get('roofTile', '#2b3342'),
    shedGreen: M.get('roofTile', '#1c4634'),
    lit: M.get('lantern', 'amber', { uGlow: 3.0 }),
    frame: M.get('paint', 'cream'),
    wood: M.get('hardwood', 'beech', { clearcoat: 0 }),
    dark: M.get('hardwood', 'walnut', { clearcoat: 0 }),
    rope: M.get('cloth', '#8a6b40'),
    paint: M.get('paint', 'teal'),
    brass: M.get('brass', 'old'),
  };
  for (const [k, g] of quay.chunks()) group.add(Object.assign(new THREE.Mesh(g, quayMats[k]), { name: `quay-${k}` }));

  // ---------------------------------------------------------------- promenades on the hitch rails
  // the cast rails are broad flat causeways behind the hitch pins: a market strip along the sea wall
  const hitch = layout.strings.map((s) => s.hitch);
  const struts = ctx.instrument?.plate?.struts ?? [];
  for (const rail of ctx.instrument?.plate?.hitchRails ?? []) {
    const y = rail.topY + 0.02;
    const clear = (x, z, rad) =>
      plan.inRegion(x, z, rad) &&
      !hitch.some((p) => Math.abs(p[0] - x) < rad + 2.4 && Math.abs(p[2] - z) < rad + 2.4) &&
      !plan.bridges.some((b) => pathDist(b.path, x, z)[0] < b.width / 2 + rad + 1) &&
      !struts.some((s) => segDist(x, z, s.path[0][0], s.path[0][2], s.path[s.path.length - 1][0], s.path[s.path.length - 1][2])[0] < s.width / 2 + rad + 0.5);
    const head = (x, z, rad) => plan.headroom(x, z, rad) + plan.groundY(x, z) - y;
    const edge = rail.width / 2 - 5.5;
    const step = live ? 11 : 4.5;
    let acc = 0, i = 0;
    for (let k = 0; k + 1 < rail.path.length; k++) {
      const a = rail.path[k], b = rail.path[k + 1];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const tx = (b[0] - a[0]) / len, tz = (b[2] - a[2]) / len;
      const yaw = Math.atan2(tx, tz);
      for (; acc < len; acc += step, i++) {
        // side < 0 is away from the strings
        const at = (side, along = 0) => [a[0] + tx * (acc + along) - tz * side, a[2] + tz * (acc + along) + tx * side];
        const inward = Math.atan2(-tz, tx);
        const [sx, sz] = at(-edge + 2.4);
        if (i % 3 !== 2 && clear(sx, sz, 2.1) && head(sx, sz, 2.1) > 3.6) addStall(sx, y, sz, inward, { customers: 3 });
        if (i % 3 === 0) {
          const [x, z] = at(i % 2 ? edge : -edge);
          if (clear(x, z, 0.8) && head(x, z, 0.8) > 4.2) props.post(x, y, z, inward + (i % 2 ? Math.PI : 0), { hue: pick(props.lanternHues), glow: 1.1 });
        }
        for (let n = 0; n < 2; n++) {
          const [x, z] = at(-edge + 6 + r() * (2 * edge - 6), r() * step);
          if (!clear(x, z, 0.8) || head(x, z, 0.8) < 1.95) continue;
          const roll = r();
          if (roll < 0.36) {
            const half = 3 + r() * 6;
            if (clear(x + tx * half, z + tz * half, 0.6) && clear(x - tx * half, z - tz * half, 0.6)) person(x, y, z, { yaw, halfLen: half });
          } else if (roll < 0.66) {
            const count = 2 + Math.floor(r() * 3);
            for (let j = 0; j < count; j++) {
              const px = x + Math.cos((j / count) * 6.28) * 0.7, pz = z + Math.sin((j / count) * 6.28) * 0.7;
              if (clear(px, pz, 0.3)) person(px, y, pz, { yaw: Math.atan2(x - px, z - pz) });
            }
          } else if (roll < 0.84) {
            for (let j = 0; j < 1 + r() * 3; j++) {
              const px = x + (r() - 0.5) * 2, pz = z + (r() - 0.5) * 2;
              if (clear(px, pz, 0.5)) props.place(r() < 0.4 ? 'barrel' : r() < 0.7 ? 'crate' : 'sack', px, y, pz, { scale: 0.8 + r() * 0.35, height: 1, radius: 0.8 });
            }
          } else if (roll < 0.9 && head(x, z, 2) > 5) props.tree(x, y, z, 0.45 + r() * 0.2);
          else {
            props.place('bench', x, y, z, { yaw: inward, height: 1, radius: 1.3 });
            person(x, y, z, { yaw: inward, pose: POSE.sit });
          }
        }
      }
      acc -= len;
    }
  }

  // ---------------------------------------------------------------- stall instances
  const fields = [];
  const awning = M.get('awning', { color: '#ffffff', uColor2: '#f4ead0' });
  const near = (d) => (live ? d * 0.6 : d);
  GOODS.forEach((goods, g) => {
    if (!stalls[g].length) return;
    const geos = [0, 1, 2].map((l) => stall(goods, l));
    const [m1, m2, m3] = goodsMats[goods];
    const matOf = {
      awning: { material: awning, color: 'c' },
      wood: { material: M.get('hardwood', 'beech') },
      skirt: { material: M.get('cloth', '#d8c39a', { side: 'double' }) },
      g1: { material: m1 }, g2: { material: m2 }, g3: { material: m3 },
    };
    const parts = (l, cast) => Object.entries(geos[l]).map(([k, geometry]) => ({ geometry, ...matOf[k], cast }));
    fields.push(lodField(ctx, group, {
      name: `stall-${goods}`, items: stalls[g], keep: 20,
      levels: [
        { dist: near(100), cap: 90, parts: parts(0, true) },
        { dist: near(340), cap: 260, parts: parts(1, true) },
        { dist: 2500, parts: parts(2, false) },
      ],
      mirror: parts(2, false),
    }));
  });
  return fields;
}
