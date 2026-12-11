// What stands high: the two-level interchange where the copper spans cross the steel ones, the
// lamplighters and their chain of lanterns on the plate rim, and the choir on the front plate.
import { builder } from './util.js';
import { POSE, FLAG } from './people.js';
import { segDist } from './plan.js';

export function createHeights(ctx, shared, { crowd, props, group }) {
  const { THREE, materials: M, layout } = ctx;
  const plan = shared.plan;
  const r = ctx.rng('city-heights');
  const pick = (a) => a[Math.floor(r() * a.length)];
  const live = ctx.quality === 'live';
  const heard = [...new Set(ctx.score.notes.map((n) => n.note))].map((n) => ({ n, x: layout.notes[n - 1].strike[0] }));
  const noteAt = (x) => heard.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).n;
  const person = (x, y, z, o = {}) => crowd.add({ x, y, z, note: noteAt(x), ...o });
  const parts = builder(THREE);

  // ---------------------------------------------------------------- the interchange
  const DECK = 36.4;
  const plain = layout.strings.filter((s) => !s.wound);
  const plainClear = (x, z) => {
    let best = 1e4;
    for (const s of plain) {
      best = Math.min(best, segDist(x, z, s.agraffe[0], s.agraffe[2], s.bridge[0], s.bridge[2])[0] - s.radius, segDist(x, z, s.bridge[0], s.bridge[2], s.hitch[0], s.hitch[2])[0] - s.radius);
    }
    return best;
  };
  const strutNear = (x, z, d) => layout.plate.struts.some((s) => segDist(x, z, s.points[0][0], s.points[0][2], s.points[1][0], s.points[1][2])[0] < s.width / 2 + d);
  const walkable = (x, z) => plan.inRegion(x, z, 3) && !strutNear(x, z, 3.5);
  /** A mast position near (x, z): in the widest gap between the steel strings. */
  const gapNear = (x, z) => {
    let best = null;
    for (let d = -8; d <= 8; d += 0.6) {
      const c = plainClear(x + d, z);
      const score = Math.min(c, 4) - Math.abs(d) * 0.05;
      if (walkable(x + d, z) && plan.clearOfWorks(x + d, z, 1) && (!best || score > best.score)) best = { x: x + d, z, c, score };
    }
    return best && best.c > 1.9 ? best : null;
  };

  function walkway(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    // in pieces, broken where a gold strut stands in the way
    let run = null;
    const runs = [];
    for (let d = 0; d <= len; d += 2) {
      const x = a[0] + (dx * d) / len, z = a[1] + (dz * d) / len;
      if (walkable(x, z)) {
        if (!run) runs.push((run = { from: d, to: d }));
        run.to = d;
      } else run = null;
    }
    for (const seg of runs) {
      const L = seg.to - seg.from;
      if (L < 12) continue;
      const at = (d, side = 0, h = 0) => [a[0] + (dx * d) / len + Math.cos(yaw) * side, DECK + h, a[1] + (dz * d) / len - Math.sin(yaw) * side];
      for (let d = seg.from; d < seg.to; d += 0.55) parts.box('plank', at(d)[0], DECK - 0.06, at(d)[2], 3.2 + (r() - 0.5) * 0.18, 0.12, 0.5, yaw);
      for (const side of [-1.45, 1.45]) {
        parts.rod('beam', at(seg.from, side, -0.3), at(seg.to, side, -0.3), 0.18, 6);
        for (let d = seg.from; d <= seg.to; d += 2.4) parts.cyl('beam', at(d, side)[0], DECK + 0.55, at(d, side)[2], 0.07, 0.06, 1.15, 6);
        // rope rail with a little sag
        for (let d = seg.from; d + 2.4 <= seg.to; d += 2.4) {
          parts.rod('rope', at(d, side, 1.12), at(d + 1.2, side, 1.03), 0.045, 4);
          parts.rod('rope', at(d + 1.2, side, 1.03), at(d + 2.4, side, 1.12), 0.045, 4);
          parts.rod('rope', at(d, side, 0.55), at(d + 2.4, side, 0.55), 0.025, 3);
        }
      }
      // masts down to the board, in the gaps
      for (let d = seg.from + 6; d < seg.to - 3; d += 26) {
        const p = at(d);
        const m = gapNear(p[0], p[2]);
        if (!m) continue;
        const y = plan.groundY(m.x, m.z);
        parts.cyl('beam', m.x, (y + DECK - 0.3) / 2, m.z, 0.42, 0.32, DECK - 0.3 - y, 8);
        parts.rod('beam', [m.x, DECK - 5, m.z], at(d - 3.5, 0, -0.35), 0.14, 5);
        parts.rod('beam', [m.x, DECK - 5, m.z], at(d + 3.5, 0, -0.35), 0.14, 5);
      }
      for (let d = seg.from + 3; d < seg.to - 2; d += 14) {
        const p = at(d, 1.25);
        props.post(p[0], DECK, p[2], yaw - Math.PI / 2, { glow: 1.5, hue: pick(props.lanternHues) });
      }
      for (let d = seg.from + 2; d < seg.to - 2; d += (live ? 14 : 4.2) + r() * 3) {
        const half = Math.min(d - seg.from, seg.to - d, 3 + r() * 9);
        const side = (r() - 0.5) * 1.8;
        const p = at(d, side);
        const porter = r() < 0.3;
        person(p[0], DECK, p[2], { yaw: yaw + (r() < 0.5 ? Math.PI : 0), halfLen: half > 2 && r() < 0.75 ? half : 0, ...(porter ? { variant: 5, pose: POSE.porter, flags: FLAG.sack | FLAG.hat } : {}) });
      }
    }
  }

  /** A wide stair spiralling round a mast under the strings, then a slim ladder up to the deck. */
  function stair(x, z) {
    const m = gapNear(x, z);
    if (!m) return;
    const base = plan.groundY(m.x, m.z);
    const mid = 25.5;
    parts.cyl('beam', m.x, (base + DECK) / 2, m.z, 0.4, 0.34, DECK - base, 10);
    const steps = Math.ceil((mid - base) / 0.34);
    const R = 3.0;
    const turn = 0.2;
    for (let i = 0; i < steps; i++) {
      const a = i * turn;
      const y = base + (i + 1) * ((mid - base) / steps);
      const cx = m.x + Math.cos(a) * (R / 2 + 0.2), cz = m.z + Math.sin(a) * (R / 2 + 0.2);
      parts.box('plank', cx, y, cz, R, 0.12, 0.62, -a);
      const e = [m.x + Math.cos(a) * (R + 0.15), y, m.z + Math.sin(a) * (R + 0.15)];
      if (i % 3 === 0) parts.rod('rope', e, [e[0], y + 1.1, e[2]], 0.05, 4);
      parts.rod('rope', [e[0], y + 1.1, e[2]], [m.x + Math.cos(a + turn) * (R + 0.15), y + 1.1 + (mid - base) / steps, m.z + Math.sin(a + turn) * (R + 0.15)], 0.05, 4);
      if (i % 11 === 5) {
        const walk = a + turn * 0.5;
        person(m.x + Math.cos(walk) * 2.1, y + 0.05, m.z + Math.sin(walk) * 2.1, { pose: POSE.walk, yaw: -walk + (r() < 0.5 ? 0 : Math.PI), variant: r() < 0.3 ? 5 : undefined });
      }
      if (i % 22 === 8) props.lantern(e[0], y + 2.2, e[2], { glow: 1.1, scale: 0.7 });
    }
    // the top landing and the ladder cage that threads the strings
    parts.cyl('plank', m.x, mid, m.z, R + 0.4, R + 0.4, 0.18, 14);
    for (const s of [-0.3, 0.3]) parts.rod('beam', [m.x + s, mid, m.z + 0.55], [m.x + s, DECK + 1.1, m.z + 0.55], 0.06, 5);
    for (let y = mid + 0.35; y < DECK; y += 0.35) parts.rod('rope', [m.x - 0.3, y, m.z + 0.55], [m.x + 0.3, y, m.z + 0.55], 0.035, 3);
    person(m.x, mid + 0.1, m.z + 1.5, { yaw: Math.PI, pose: POSE.lookUp });
    person(m.x + 1.8, mid + 0.1, m.z - 1, { yaw: 1, pose: POSE.idle });
    parts.cyl('plank', m.x, DECK - 0.1, m.z, 2.6, 2.6, 0.16, 14);
  }

  function station(x, z) {
    if (!walkable(x, z)) return;
    parts.box('plank', x, DECK - 0.16, z, 10, 0.18, 8);
    for (const sx of [-4.8, 4.8]) for (const sz of [-3.8, 3.8]) {
      parts.cyl('beam', x + sx, DECK + 1.4, z + sz, 0.1, 0.09, 2.8, 6);
      props.lantern(x + sx, DECK + 3.3, z + sz, { glow: 1.2, scale: 0.8 });
    }
    // a kiosk with a striped hip of cloth
    parts.box('paint', x - 2.5, DECK + 1.0, z - 2, 3, 2.0, 2.4);
    parts.cyl('roof', x - 2.5, DECK + 2.75, z - 2, 2.6, 0.15, 1.1, 8);
    parts.box('plank', x - 2.5, DECK + 1.1, z - 0.7, 3.2, 0.1, 0.5);
    for (let i = 0; i < 9; i++) {
      const px = x + (r() - 0.35) * 7, pz = z + (r() - 0.3) * 5;
      person(px, DECK - 0.04, pz, { pose: i % 4 === 0 ? POSE.sit : i % 5 === 0 ? POSE.wave : POSE.idle });
    }
    props.place('bench', x + 2.5, DECK - 0.05, z + 2.8, { yaw: Math.PI, radius: 1.3 });
    for (let i = 0; i < 4; i++) props.place(pick(['crate', 'sack', 'barrel']), x + 3.5 + r(), DECK - 0.05, z - 3 + i * 0.8, { scale: 0.65, height: 0.8, radius: 0.7 });
  }

  /**
   * The second level: a hung deck over the first, just under the copper spans, with a switchback
   * stair between the two, a striped shelter and lamps.
   */
  const UPPER = 41.7;
  function upperDeck(x, z, k) {
    if (!walkable(x, z)) return;
    const mid = (DECK + UPPER) / 2;
    parts.box('plank', x + 1, UPPER - 0.14, z, 7.4, 0.22, 5.4);
    for (const sx of [-2.6, 4.6]) {
      for (const sz of [-2.6, 2.6]) {
        parts.cyl('beam', x + sx, (DECK + UPPER) / 2, z + sz, 0.14, 0.12, UPPER - DECK, 7);
        parts.rod('beam', [x + sx, UPPER - 1.7, z + sz], [x + sx * 0.55, UPPER - 0.2, z + sz], 0.09, 5);
      }
    }
    const rail = (p, q) => {
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.2));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const at = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
        parts.rod('beam', at, [at[0], at[1] + 1.1, at[2]], 0.06, 5);
      }
      parts.rod('brass', [p[0], p[1] + 1.12, p[2]], [q[0], q[1] + 1.12, q[2]], 0.08, 5);
      parts.rod('rope', [p[0], p[1] + 0.6, p[2]], [q[0], q[1] + 0.6, q[2]], 0.035, 3);
    };
    rail([x - 2.7, UPPER, z - 2.7], [x + 4.7, UPPER, z - 2.7]);
    rail([x + 4.7, UPPER, z - 2.7], [x + 4.7, UPPER, z + 2.7]);
    rail([x - 0.4, UPPER, z + 2.7], [x + 4.7, UPPER, z + 2.7]);
    // two flights, turning at a landing hung out to one side
    const flight = (a, b, wide = 1.5) => {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        parts.box('plank', a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.07, a[2] + (b[2] - a[2]) * u, Math.abs(b[0] - a[0]) / n + 0.12, 0.13, wide);
      }
      for (const s of [-wide / 2, wide / 2]) rail([a[0], a[1], a[2] + s], [b[0], b[1], b[2] + s]);
    };
    flight([x + 3.6, DECK, z + 4.6], [x - 2.4, mid, z + 4.6]);
    parts.box('plank', x - 3.4, mid - 0.12, z + 3.6, 2.0, 0.2, 3.6);
    for (const sz of [1.9, 5.3]) parts.cyl('beam', x - 4.3, (DECK + mid) / 2, z + sz, 0.1, 0.09, mid - DECK, 6);
    flight([x - 2.4, mid, z + 3.0], [x + 2.2, UPPER, z + 3.0], 1.3);
    // the shelter: four slim posts under a pitched cloth
    for (const sx of [1.6, 4.2]) for (const sz of [-2.2, 0.2]) parts.cyl('beam', x + sx, UPPER + 1.05, z + sz, 0.07, 0.06, 2.1, 5);
    const key = k % 2 ? 'paint' : 'roof';
    parts.box(key, x + 2.9, UPPER + 2.35, z - 1.7, 3.2, 0.1, 1.55, 0, -0.38);
    parts.box(key, x + 2.9, UPPER + 2.35, z - 0.3, 3.2, 0.1, 1.55, 0, 0.38);
    parts.box('plank', x + 2.9, UPPER + 0.95, z - 1.9, 2.8, 0.1, 0.6);
    for (const [px, pz] of [[-2.7, -2.7], [4.7, -2.7], [4.7, 2.7]]) {
      parts.cyl('beam', x + px, UPPER + 1.35, z + pz, 0.08, 0.07, 2.7, 6);
      props.lantern(x + px, UPPER + 3.0, z + pz, { glow: 1.3, scale: 0.75, hue: pick(props.lanternHues) });
    }
    props.garland([x - 2.7, UPPER + 2.7, z - 2.7], [x + 4.7, UPPER + 2.7, z - 2.7], 6, { sag: 0.6, scale: 0.45, glow: 0.8 });
    props.garland([x - 4.3, mid + 2.6, z + 5.3], [x + 4.7, UPPER + 2.7, z + 2.7], 7, { sag: 0.8, scale: 0.45, glow: 0.8 });
    for (let i = 0; i < 6; i++) person(x - 1.6 + r() * 5.6, UPPER, z - 2 + r() * 3.6, { pose: i % 3 === 0 ? POSE.wave : i % 4 === 1 ? POSE.lookUp : POSE.idle });
    person(x - 3.4, mid, z + 3.4, { variant: 5, pose: POSE.porter, flags: FLAG.sack | FLAG.hat, yaw: Math.PI / 2 });
    person(x + 0.2, (DECK + mid) / 2, z + 4.6, { pose: POSE.walk, yaw: -Math.PI / 2 });
  }

  const rows = [-880, -1010, -1160, -1330, -1490];
  const left = (z) => -470 + (z + 880) * 0.055;
  for (const z of rows) walkway([left(z), z], [-196 + (z + 880) * 0.01, z - 18]);
  walkway([-392, -870], [-300, -1010]);
  walkway([-250, -1015], [-352, -1160]);
  walkway([-362, -1170], [-275, -1325]);
  walkway([-270, -1335], [-345, -1490]);
  walkway([-228, -890], [-232, -1480]);
  for (const [x, z] of [[-322, -976], [-300, -1018], [-352, -1165], [-278, -1332], [-345, -1494], [-232, -1166], [-232, -886], [-396, -874], [-306, -1176], [-286, -1076], [-230, -930]]) station(x, z);
  [[-306, -1176], [-286, -1076], [-230, -930], [-322, -976], [-352, -1165], [-232, -1166], [-278, -1332], [-396, -874]].forEach(([x, z], k) => upperDeck(x, z, k));
  for (const [x, z] of [[-208, -898], [-262, -1021], [-205, -1177], [-322, -1180], [-246, -1346], [-308, -1498], [-376, -888], [-404, -1018], [-220, -1500]]) stair(x, z);

  // ---------------------------------------------------------------- lamplighters on the rim
  const rim = ctx.instrument?.plate?.rim ?? layout.plate.sideRail.inner.map(([x, z]) => [x, 20, z]);
  let carry = 0;
  let n = 0;
  for (let i = 0; i + 1 < rim.length; i++) {
    const a = rim[i], b = rim[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (len < 1e-3) continue;
    const tx = (b[0] - a[0]) / len, tz = (b[2] - a[2]) / len;
    for (let d = carry; d < len; d += 12.5) {
      const x = a[0] + tx * d, y = a[1] + ((b[1] - a[1]) * d) / len, z = a[2] + tz * d;
      parts.cyl('beam', x, y + 0.9, z, 0.09, 0.07, 1.8, 6);
      parts.cyl('brass', x, y + 0.12, z, 0.28, 0.2, 0.3, 10);
      props.lantern(x, y + 2.75, z, { scale: 0.95, glow: 1.7, radius: 12 });
      // strung to the next
      if (n % 2 === 0) props.garland([x, y + 1.75, z], [x + tx * 12.5, y + 1.75, z + tz * 12.5], 3, { sag: 0.7, scale: 0.4, glow: 0 });
      if (n % (live ? 12 : 4) === 1) {
        // a lamplighter reaching up with the long pole
        person(x + tx * 1.5, y - 0.1, z + tz * 1.5, { variant: 7, pose: POSE.lamp, yaw: Math.atan2(-tx, -tz), flags: FLAG.staff | FLAG.hat });
      } else if (n % (live ? 12 : 4) === 3) {
        // another on the way to the next lamp
        person(x + tx * 6, y - 0.1, z + tz * 6, { variant: 7, yaw: Math.atan2(tx, tz), halfLen: 4.5, speed: 0.7, flags: FLAG.staff | FLAG.hat });
      } else if (n % 9 === 5) {
        person(x + tx * 5, y - 0.1, z + tz * 5, { variant: 4, pose: POSE.sit, yaw: Math.atan2(tz, -tx) });
      }
      n++;
    }
    carry = (((carry - len) % 12.5) + 12.5) % 12.5;
  }

  // ---------------------------------------------------------------- the choir on the plate
  const topY = layout.plate.topY;
  const choir = { x: 89, z: -296 };
  for (let tier = 0; tier < 3; tier++) {
    const y = topY + 0.5 + tier * 0.6;
    const z = choir.z + tier * 1.7;
    parts.box('stone', choir.x, (topY + y) / 2, z, 20 - 0.5 * tier, y - topY, 1.7);
    const count = 11 - (tier % 2);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1) - 0.5;
      person(choir.x + u * 17.5, y, z - Math.abs(u) * Math.abs(u) * 3 + 0.1, {
        yaw: Math.PI + u * 0.55, pose: POSE.sing, variant: (i + tier) % 2 ? 1 : 3, flags: FLAG.folder,
        colors: {
          aCoat: colour(tier === 1 ? '#b8243a' : '#1d4f8f'),
          aAccent: colour('#f6d46a'),
        },
      });
    }
  }
  function colour(hex) {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  }
  // the one who beats time, lamps, and a few who came to listen
  parts.cyl('stone', choir.x, topY + 0.2, choir.z - 6.5, 1.1, 1.0, 0.4, 16);
  person(choir.x, topY + 0.4, choir.z - 6.5, { yaw: 0, pose: POSE.wave, variant: 7, flags: FLAG.hat });
  for (const sx of [-11.5, 11.5]) {
    props.post(choir.x + sx, topY, choir.z - 1, Math.PI, { glow: 2.2 });
    props.post(choir.x + sx * 0.9, topY, choir.z - 8, Math.PI, { glow: 2.2 });
  }
  props.garland([choir.x - 11.5, topY + 6, choir.z + 5], [choir.x + 11.5, topY + 6, choir.z + 5], 11, { sag: 1.6, scale: 0.7, glow: 1.4 });
  for (const sx of [-11.5, 11.5]) parts.cyl('beam', choir.x + sx, topY + 3, choir.z + 5, 0.14, 0.12, 6, 8);
  for (let i = 0; i < 18; i++) {
    const x = choir.x + (r() - 0.5) * 20, z = choir.z - 9 - r() * 7;
    person(x, topY, z, { yaw: Math.atan2(choir.x - x, choir.z - z), pose: r() < 0.2 ? POSE.cheer : POSE.idle, variant: r() < 0.25 ? 4 : undefined });
  }

  const mats = {
    plank: M.get('hardwood', 'beech', { clearcoat: 0 }),
    beam: M.get('hardwood', 'walnut', { clearcoat: 0 }),
    rope: M.get('cloth', '#a8844e'),
    paint: M.get('paint', 'teal'),
    roof: M.get('roofTile', 'terracotta'),
    brass: M.get('brass'),
    stone: M.get('stone', { color: [0.5, 0.42, 0.3] }),
  };
  for (const [k, g] of parts.chunks()) group.add(Object.assign(new THREE.Mesh(g, mats[k]), { name: `heights-${k}` }));
}
