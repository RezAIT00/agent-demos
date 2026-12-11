// Everyday life between the houses: plaza crowds and their furniture, street walkers, lamp posts,
// garlands and washing, roof telescopes, gardens, dogs, dust boulders, rising dust and the one
// fallen hair.
import { PLAZAS, STREET_GAP, STREET_W, GRAIN, ACROSS, fromUV, toUV, pointInPolygon } from './plan.js';
import { builder, mat } from './util.js';
import { POSE, FLAG } from './people.js';

export function createDetails(ctx, shared, { town, crowd, props, group }) {
  const { THREE, materials: M, score, layout } = ctx;
  const plan = shared.plan;
  const loop = shared.loop;
  const r = ctx.rng('city-details');
  const pick = (a) => a[Math.floor(r() * a.length)];
  const live = ctx.quality === 'live';
  const gy = (x, z) => plan.groundY(x, z);
  const free = (x, z, rad) => plan.inRegion(x, z, rad) && plan.clearOfWorks(x, z, rad) && plan.onOneLevel(x, z, rad);

  // whose sound a crowd listens for: the note struck nearest to them across the piano
  const heard = [...new Set(score.notes.map((n) => n.note))].map((n) => ({ n, x: layout.notes[n - 1].strike[0] }));
  const noteAt = (x) => heard.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).n;

  // ---------------------------------------------------------------- what is already built on
  const cells = new Set();
  const key = (x, z) => (Math.floor(x / 2) + 4096) * 8192 + Math.floor(z / 2) + 4096;
  for (const h of town.houses) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    for (let a = -h.w / 2; a <= h.w / 2 + 0.01; a += h.w / Math.ceil(h.w / 1.2)) {
      for (let b = -h.d / 2; b <= h.d / 2 + 0.01; b += h.d / Math.ceil(h.d / 1.2)) cells.add(key(h.x + a * c + b * s, h.z - a * s + b * c));
    }
  }
  const built = (x, z, rad = 0) => {
    if (!rad) return cells.has(key(x, z));
    for (let dx = -rad; dx <= rad; dx += 1.6) for (let dz = -rad; dz <= rad; dz += 1.6) if (cells.has(key(x + dx, z + dz))) return true;
    return false;
  };

  shared.occupied = built;
  const person = (x, y, z, o = {}) => crowd.add({ x, y, z, note: noteAt(x), ...o });
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

  // ---------------------------------------------------------------- plazas
  const furniture = builder(THREE);
  function fountain(x, y, z) {
    const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
    furniture.add('stone', lathe([[3.6, 0], [3.7, 0.5], [3.95, 0.75], [3.5, 0.8], [3.25, 0.35], [0.2, 0.3]]), mat(THREE, x, y, z));
    furniture.add('water', new THREE.CircleGeometry(3.35, 40), mat(THREE, x, y + 0.6, z, 0, -Math.PI / 2));
    furniture.add('stone', lathe([[0.6, 0.3], [0.45, 1.0], [0.3, 2.0], [1.5, 2.35], [1.6, 2.55], [0.2, 2.5], [0.18, 3.3], [0.7, 3.55], [0.75, 3.7], [0.05, 3.65]], 28), mat(THREE, x, y, z));
    furniture.sphere('brass', x, y + 4.0, z, 0.28, 14, 10);
    for (let i = 0; i < 8; i++) {
      // thin arcs of water falling from the upper bowl
      const a = (i / 8) * Math.PI * 2;
      let prev = null;
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const p = [x + Math.cos(a) * (1.5 + u * 1.1), y + 2.5 + u * 0.5 - u * u * 2.4, z + Math.sin(a) * (1.5 + u * 1.1)];
        if (prev) furniture.rod('water', prev, p, 0.05, 4);
        prev = p;
      }
    }
  }
  function bandstand(x, y, z) {
    furniture.cyl('stone', x, y + 0.35, z, 5.2, 4.9, 0.7, 8);
    furniture.cyl('stone', x, y + 0.1, z, 5.9, 5.8, 0.2, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = [x + Math.cos(a) * 4.5, y + 0.7, z + Math.sin(a) * 4.5];
      furniture.cyl('trim', p[0], y + 2.5, p[2], 0.13, 0.11, 3.6, 10);
      const b = a + Math.PI / 4;
      const q = [x + Math.cos(b) * 4.5, y + 0.7, z + Math.sin(b) * 4.5];
      if (i % 4 !== 2) furniture.rod('brass', [p[0], y + 1.75, p[2]], [q[0], y + 1.75, q[2]], 0.06, 6);
      props.garland([p[0], y + 4.2, p[2]], [q[0], y + 4.2, q[2]], 4, { sag: 0.5, scale: 0.5, glow: 0.5 });
    }
    furniture.cyl('roof', x, y + 5.6, z, 5.6, 0.5, 2.4, 8);
    furniture.cyl('brass', x, y + 7.3, z, 0.16, 0.05, 1.2, 8);
    furniture.sphere('brass', x, y + 6.95, z, 0.3, 12, 8);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rad = i % 3 === 0 ? 1.4 : 3;
      person(x + Math.cos(a) * rad, y + 0.7, z + Math.sin(a) * rad, { yaw: face(Math.cos(a), Math.sin(a), 0, 0) + Math.PI, pose: POSE.sing, variant: pick([0, 1, 2, 3, 7]) });
    }
  }
  function bigTree(x, y, z, room) {
    const scale = Math.min(1.9, room / 6);
    furniture.cyl('stone', x, y + 0.25, z, 3.4, 3.3, 0.5, 24);
    furniture.cyl('soil', x, y + 0.52, z, 3.0, 3.0, 0.08, 24);
    if (scale > 0.8) props.tree(x, y + 0.5, z, scale);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const p = [x + Math.cos(a) * 3.9, z + Math.sin(a) * 3.9];
      props.place('bench', p[0], y, p[1], { yaw: Math.PI / 2 - a, height: 1, radius: 1.3 });
      if (r() < 0.8) person(p[0], y, p[1], { yaw: Math.PI / 2 - a, pose: POSE.sit });
    }
  }

  const hero = PLAZAS.find((p) => p.name === 'hero');
  // the fallen hair lies across the first plaza
  const hairA = [hero.x - hero.r * 0.97, hero.z + 9], hairB = [hero.x + hero.r * 0.95, hero.z - 11];
  const hairAt = (u) => {
    const x = hairA[0] + (hairB[0] - hairA[0]) * u;
    const z = hairA[1] + (hairB[1] - hairA[1]) * u + Math.sin(u * Math.PI * 2.2 + 0.4) * 2.4;
    return [x, gy(x, z), z];
  };
  const nearHair = (x, z, d) => {
    for (let u = 0; u <= 1; u += 0.04) {
      const p = hairAt(u);
      if (Math.hypot(p[0] - x, p[2] - z) < d) return true;
    }
    return false;
  };

  PLAZAS.forEach((p, pi) => {
    const y = gy(p.x, p.z) + 0.16;
    const room = plan.headroom(p.x, p.z, 4);
    let core = 0;
    if (free(p.x, p.z, 6)) {
      if (p.square && room > 10) { bigTree(p.x, y, p.z, room); core = 5; }
      else if (p.r >= 28 && room > 9) { bandstand(p.x, y, p.z); core = 6; }
      else if (p.r >= 14 && p.name !== 'hero') { fountain(p.x, y, p.z); core = 4.4; }
    }
    // the hero square keeps its middle for the log
    if (p.name === 'hero' && free(p.x + 3, p.z - 15, 4)) fountain(p.x + 3, y, p.z - 15);
    const clearHere = (x, z, rad) => free(x, z, rad) && !(p.name === 'hero' && (nearHair(x, z, rad + 0.5) || Math.hypot(x - p.x - 3, z - p.z + 15) < 4.6 + rad));

    // lamp posts round the edge, strung with small lanterns
    const posts = Math.max(6, Math.round((p.r * 2 * Math.PI) / 15));
    let prev = null, first = null;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * Math.PI * 2 + pi;
      const x = p.x + Math.cos(a) * p.r * 0.87, z = p.z + Math.sin(a) * p.r * 0.87;
      if (!clearHere(x, z, 0.8) || built(x, z, 1)) { prev = null; continue; }
      const here = [x, y, z];
      props.post(x, y, z, face(x, z, p.x, p.z), { hue: pick(props.lanternHues), glow: 1.4 });
      if (prev && r() < 0.75 && plan.headroom(x, z) > 5) props.garland([prev[0], y + 3.3, prev[2]], [x, y + 3.3, z], 5);
      prev = here;
      first ||= here;
    }
    // benches, planters, trade goods
    for (let i = 0; i < p.r * 0.7; i++) {
      const a = r() * Math.PI * 2;
      const rad = p.r * (0.55 + r() * 0.4);
      const x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
      if (!clearHere(x, z, 1.6) || built(x, z, 1.6)) continue;
      const kind = r();
      if (kind < 0.3) {
        const yaw = face(x, z, p.x, p.z);
        props.place('bench', x, y, z, { yaw, height: 1, radius: 1.3 });
        if (r() < 0.65) person(x, y, z, { yaw, pose: POSE.sit });
        if (r() < 0.4) person(x + Math.cos(yaw) * 0.65, y, z - Math.sin(yaw) * 0.65, { yaw, pose: POSE.sit });
      } else if (kind < 0.45) props.place('bed', x, y - 0.05, z, { yaw: face(x, z, p.x, p.z), scale: 0.9, height: 0.8, radius: 2 });
      else if (kind < 0.58 && plan.headroom(x, z, 3) > 7) props.tree(x, y, z, 0.65 + r() * 0.35);
      else {
        for (let k = 0; k < 2 + r() * 4; k++) {
          const kk = r() < 0.4 ? 'barrel' : r() < 0.7 ? 'crate' : 'sack';
          props.place(kk, x + (r() - 0.5) * 2.2, y, z + (r() - 0.5) * 2.2, { scale: 0.8 + r() * 0.35, height: 1, radius: 0.8 });
        }
      }
    }
    // the crowd: little knots of talk, watchers, children, dogs
    const target = Math.min(live ? 28 : 95, Math.round(p.r * p.r * 0.085));
    let n = 0;
    for (let tries = 0; n < target && tries < target * 6; tries++) {
      const a = r() * Math.PI * 2;
      const rad = core + 1 + Math.sqrt(r()) * (p.r * 0.92 - core - 1);
      const x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
      if (!clearHere(x, z, 1.1) || built(x, z, 0.8)) continue;
      const roll = r();
      if (roll < 0.42) {
        const k = 2 + Math.floor(r() * 3);
        for (let j = 0; j < k; j++) {
          const b = (j / k) * Math.PI * 2 + r();
          const px = x + Math.cos(b) * 0.7, pz = z + Math.sin(b) * 0.7;
          person(px, y, pz, { yaw: face(px, pz, x, z) });
          n++;
        }
      } else if (roll < 0.62) {
        person(x, y, z, { halfLen: 2 + r() * 8, yaw: r() * 6.28 });
        n++;
      } else if (roll < 0.9) {
        // watching the strings, some waving
        person(x, y, z, { yaw: face(x, z, p.x, p.z) + (r() - 0.5), pose: r() < 0.25 ? POSE.wave : r() < 0.2 ? POSE.cheer : POSE.idle });
        n++;
      } else {
        person(x, y, z, { variant: 4, halfLen: 2 + r() * 5, speed: 2.4 + r(), yaw: r() * 6.28 });
        if (r() < 0.7) props.dog(x + 0.9, y, z + 0.5, { halfLen: r() < 0.5 ? 3 + r() * 5 : 0, speed: 2 });
        n++;
      }
    }
    // an arc of railing with children on it
    const a0 = r() * Math.PI * 2;
    for (let i = 0; i < Math.round(p.r * 0.55); i++) {
      const a = a0 + (i * 2.4) / (p.r * 0.97);
      const x = p.x + Math.cos(a) * p.r * 0.97, z = p.z + Math.sin(a) * p.r * 0.97;
      if (!clearHere(x, z, 1.4) || built(x, z, 1.2)) continue;
      const yaw = Math.atan2(Math.cos(a), Math.sin(a)); // facing out
      props.place('rail', x, y, z, { yaw, height: 1.1, radius: 1.3 });
      if (r() < 0.45) {
        const bx = Math.cos(a) * 0.42, bz = Math.sin(a) * 0.42;
        if (r() < 0.5) person(x - bx, y, z - bz, { variant: 4, yaw, pose: POSE.lean });
        else person(x, y + 0.72, z, { variant: 4, yaw: yaw + Math.PI, pose: POSE.sit });
      }
    }
  });

  // railings round the wells, where people look down into the courtyards
  for (const w of plan.wells) {
    const rad = w.rx + 7.2;
    const n = Math.round((rad * 2 * Math.PI) / 2.42);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = w.x + Math.cos(a) * rad, z = w.z + Math.sin(a) * rad;
      if (i % 11 === 0 || !plan.inRegion(x, z, 0.6) || plan.levelAt(x, z) !== 'deck' || built(x, z)) continue;
      props.place('rail', x, 15.5, z, { yaw: Math.atan2(Math.cos(a), Math.sin(a)), height: 1.1, radius: 1.3 });
      const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      if (r() < 0.1) person(x + Math.cos(a) * 0.45, 15.5, z + Math.sin(a) * 0.45, { yaw, pose: POSE.lean });
      if (i % 11 === 5) props.post(x + Math.cos(a) * 0.9, 15.5, z + Math.sin(a) * 0.9, yaw, { glow: 1.2 });
    }
  }

  // ---------------------------------------------------------------- listeners under the melody
  // where each tune note's wave will run overhead, a knot of people has come out to hear it pass
  const tune = [...new Set(score.notes.filter((n) => n.hand === 'R').map((n) => n.note))];
  for (const note of tune) {
    const s = layout.strings[layout.notes[note - 1].stringIds[0]];
    for (const u of [0.38, 0.66]) {
      const cx = s.agraffe[0] + (s.bridge[0] - s.agraffe[0]) * u;
      const cz = s.agraffe[2] + (s.bridge[2] - s.agraffe[2]) * u;
      // the nearest open ground, spiralling outwards
      let spot = null;
      for (let k = 0; k < 90 && !spot; k++) {
        const a = k * 2.399, rad = Math.sqrt(k) * 1.6;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if (free(x, z, 1.2) && !built(x, z, 1.2) && !nearHair(x, z, 2)) spot = [x, z];
      }
      if (!spot) continue;
      const count = live ? 3 : 6 + Math.floor(r() * 5);
      for (let j = 0, tries = 0; j < count && tries < count * 5; tries++) {
        const x = spot[0] + (r() - 0.5) * 5, z = spot[1] + (r() - 0.5) * 5;
        if (!free(x, z, 0.6) || built(x, z, 0.5)) continue;
        // all turned towards the hammers, where the sound comes from
        person(x, gy(x, z) + 0.12, z, { note, yaw: face(x, z, s.strike[0], s.strike[2]) + (r() - 0.5) * 0.8, pose: r() < 0.3 ? POSE.lookUp : POSE.idle });
        j++;
      }
      if (r() < 0.6 && free(spot[0], spot[1], 0.5)) props.post(spot[0], gy(spot[0], spot[1]) + 0.1, spot[1], r() * 6.28, { hue: pick(props.lanternHues), glow: 1.1 });
    }
  }

  // ---------------------------------------------------------------- streets
  const along = Math.atan2(GRAIN[0], GRAIN[1]);
  const houseNear = new Set();
  for (const h of town.houses) houseNear.add(`${h.side}:${Math.round(h.street / STREET_GAP)}:${Math.round(h.u / 3)}`);
  const hasHouse = (side, k, u) => [-1, 0, 1].some((d) => houseNear.has(`${side}:${k}:${Math.round(u / 3) + d}`));
  for (const s of town.streets) {
    const k = Math.round(s.v / STREET_GAP);
    // walkers, strolling both ways
    for (let u = s.u0 + 2 + r() * 8; u < s.u1 - 2; u += (live ? 44 : 17) + r() * 14) {
      const v = s.v + (r() - 0.5) * 2.6;
      const [x, z] = fromUV(u, v);
      const half = Math.min(u - s.u0, s.u1 - u, 4 + r() * 18);
      const yaw = along + (r() < 0.5 ? Math.PI : 0);
      const y = gy(x, z) + 0.12;
      if (r() < 0.2) {
        // a pair stopped to chat
        person(x, y, z, { yaw: along });
        const [x2, z2] = fromUV(u + 1.0, v);
        person(x2, y, z2, { yaw: along + Math.PI });
        continue;
      }
      const porter = r() < 0.12;
      person(x, y, z, { yaw, halfLen: half > 2 ? half : 0, ...(porter ? { variant: 5, pose: POSE.porter, flags: FLAG.sack | FLAG.hat } : {}) });
      if (r() < 0.07) {
        const [dx, dz] = fromUV(u, v + 0.8);
        props.dog(dx, y, dz, { yaw, halfLen: half > 2 ? half : 0, speed: 1.1 });
      }
    }
    // lamp posts, alternating sides
    let side = 1;
    for (let u = s.u0 + 4 + r() * 6; u < s.u1 - 2; u += 17 + r() * 6) {
      side = -side;
      const [x, z] = fromUV(u, s.v + side * (STREET_W / 2 - 0.18));
      props.post(x, gy(x, z) + 0.2, z, Math.atan2(-side * ACROSS[0], -side * ACROSS[1]), { hue: r() < 0.7 ? '#ffa62e' : pick(props.lanternHues), glow: 1.5 });
    }
    // garlands from house to house over the street
    for (let u = s.u0 + 8 + r() * 14; u < s.u1 - 3; u += 21 + r() * 16) {
      if (!hasHouse(0, k, u) || !hasHouse(1, k - 1, u)) continue;
      const a = fromUV(u, s.v - STREET_W / 2 - 0.2), b = fromUV(u + (r() - 0.5) * 5, s.v + STREET_W / 2 + 0.2);
      const h = 4.6 + r() * 2.4;
      if (plan.headroom(...fromUV(u, s.v), 2) < h + 1) continue;
      props.garland([a[0], gy(...a) + h, a[1]], [b[0], gy(...b) + h, b[1]], 5 + Math.floor(r() * 3), { sag: 0.8 });
    }
    // small stones and weeds underfoot
    for (let u = s.u0; u < s.u1; u += 3.1) {
      const edge = r() < 0.5 ? -1 : 1;
      const [x, z] = fromUV(u + r() * 3, s.v + edge * (STREET_W / 2 + r() * 0.25));
      if (r() < 0.5) props.place('pebble', x, gy(x, z) + 0.1, z, { scale: 0.07 + r() * 0.2, height: 0.2, radius: 1 });
      if (r() < 0.35) props.place('tuft', x, gy(x, z) + 0.02, z, { scale: 0.5 + r() * 0.5, height: 0.4, radius: 0.8 });
    }
  }

  // ---------------------------------------------------------------- the avenues across the grain
  for (const u of town.avenues) {
    for (let v = town.vRange[0]; v < town.vRange[1]; v += live ? 22 : 9) {
      const [xm, zm] = fromUV(u, v);
      if (!plan.inRegion(xm, zm, 4.5) || !plan.clearOfWorks(xm, zm, 3.6) || !plan.onOneLevel(xm, zm, 4.2) || plan.plazaAt(xm, zm, 2)) continue;
      for (const side of [-1, 1]) {
        const [x, z] = fromUV(u + side * 3.9, v + (side > 0 ? 3 : 0));
        const room = plan.headroom(x, z, 2.5);
        if (room > 6 && r() < 0.8) props.tree(x, gy(x, z), z, Math.min(room / 7.5, 0.75 + r() * 0.35));
      }
      const [lx, lz] = fromUV(u + (r() < 0.5 ? -2.6 : 2.6), v + 4.5);
      if (r() < 0.5) props.post(lx, gy(lx, lz) + 0.15, lz, r() * 6.28, { hue: pick(props.lanternHues), glow: 1.5 });
      const walkers = live ? 0 : Math.floor(r() * 2.4);
      for (let i = 0; i < walkers; i++) {
        const [x, z] = fromUV(u + (r() - 0.5) * 4.5, v + r() * 7);
        person(x, gy(x, z) + 0.18, z, { yaw: Math.atan2(ACROSS[0], ACROSS[1]) + (r() < 0.5 ? Math.PI : 0), halfLen: r() < 0.7 ? 4 + r() * 8 : 0 });
      }
    }
  }

  // ---------------------------------------------------------------- houses: doorsteps and washing
  const back = new Map();
  for (const h of town.houses) {
    const k = Math.round((h.street - (h.side ? STREET_GAP : 0)) / STREET_GAP);
    if (h.side === 1) {
      const list = back.get(k) ?? [];
      list.push(h);
      back.set(k, list);
    }
  }
  const out = (h, d, lateral = 0) => [h.x + Math.sin(h.yaw) * d + Math.cos(h.yaw) * lateral, h.z + Math.cos(h.yaw) * d - Math.sin(h.yaw) * lateral];
  for (const h of town.houses) {
    const front = h.d / 2 + 0.55;
    if (r() < (live ? 0.02 : 0.07)) {
      const [x, z] = out(h, front, (r() - 0.5) * h.w * 0.6);
      person(x, h.y + 0.12, z, { yaw: h.yaw + (r() - 0.5), pose: r() < 0.35 ? POSE.sit : POSE.idle });
    }
    if (r() < 0.3) {
      const [x, z] = out(h, h.d / 2 + 0.45, (r() < 0.5 ? -1 : 1) * h.w * (0.34 + r() * 0.12));
      props.place(r() < 0.5 ? 'barrel' : r() < 0.5 ? 'crate' : 'sack', x, h.y + 0.1, z, { scale: 0.65 + r() * 0.3, height: 0.8, radius: 0.7 });
    }
    if (r() < 0.45) {
      const [x, z] = out(h, h.d / 2 + 0.3, (r() - 0.5) * h.w);
      props.place('tuft', x, h.y + 0.02, z, { scale: 0.6 + r() * 0.5, height: 0.4, radius: 0.8 });
    }
    if (h.side === 0 && r() < 0.3) {
      const k = Math.round(h.street / STREET_GAP);
      const other = (back.get(k) ?? []).find((o) => Math.abs(o.u - h.u) < (o.w + h.w) / 2 - 1);
      if (other) {
        const a = out(h, -h.d / 2 - 0.02, (r() - 0.5) * h.w * 0.5);
        const b = out(other, -other.d / 2 - 0.02, (r() - 0.5) * other.w * 0.5);
        const ya = 2.6 + r() * 1.8;
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 9) props.laundry([a[0], h.y + ya, a[1]], [b[0], other.y + ya + (r() - 0.5), b[1]]);
      }
    }
  }

  // roofs: telescopes trained on the stage lights, a few washing lines, people looking up
  for (const f of town.roofs) {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    const at = (a, b) => [f.x + (a * c + b * s) * f.scale, f.z + (-a * s + b * c) * f.scale];
    if (r() < 0.72) {
      const [x, z] = at(r() * 1.6 - 0.8, r() - 0.5);
      props.place('telescope', x, f.y, z, { yaw: 0, scale: 0.85, height: 2.4, radius: 1.4 });
      if (r() < 0.7) person(x - 0.75, f.y, z - 0.55, { yaw: face(0, 0, 0.75, 0.55), pose: r() < 0.5 ? POSE.lean : POSE.lookUp });
    } else if (r() < 0.6) {
      const a = at(-2.1, -1.4), b = at(2.1, -1.4);
      furniture.rod('wood', [a[0], f.y, a[1]], [a[0], f.y + 1.9, a[1]], 0.05, 5);
      furniture.rod('wood', [b[0], f.y, b[1]], [b[0], f.y + 1.9, b[1]], 0.05, 5);
      props.laundry([a[0], f.y + 1.85, a[1]], [b[0], f.y + 1.85, b[1]]);
    }
    if (r() < 0.3) {
      const [x, z] = at(r() * 3 - 1.5, 1.2);
      person(x, f.y, z, { yaw: f.yaw, pose: r() < 0.5 ? POSE.wave : POSE.lean });
    }
  }

  // ---------------------------------------------------------------- yards and waste ground
  for (const g of town.gardens) {
    const y = gy(g.x, g.z);
    if (g.kind === 'park') {
      const room = plan.headroom(g.x, g.z, 3);
      for (let i = 0; i < 3; i++) {
        const [x, z] = fromUV(g.u + (r() - 0.5) * 4, g.v + (r() - 0.5) * 5);
        if (room > 6.5 && !built(x, z, 1)) props.tree(x, y, z, Math.min(room / 7, 0.65 + r() * 0.55));
        const x2 = x + (r() - 0.5) * 3, z2 = z + (r() - 0.5) * 3;
        props.place('tuft', x2, y, z2, { scale: 1.2 + r() * 1.2, height: 0.5, radius: 1.5 });
        props.place('tuft', x2 + 1.2, y, z2 - 0.9, { scale: 1.0 + r(), height: 0.5, radius: 1.5 });
      }
      if (r() < 0.25) {
        props.place('bench', g.x, y, g.z, { yaw: along, radius: 1.3 });
        person(g.x, y, g.z, { yaw: along, pose: POSE.sit });
      }
    } else if (g.kind === 'yard') {
      props.place('bed', g.x, y, g.z, { yaw: along, scale: 0.8 + r() * 0.2, height: 0.8, radius: 2 });
      if (plan.headroom(g.x, g.z, 3) > 6.5 && r() < 0.7) {
        const [x, z] = fromUV(g.u + (r() - 0.5), g.v + (r() < 0.5 ? -2.2 : 2.2));
        if (!built(x, z, 1)) props.tree(x, y, z, 0.6 + r() * 0.35);
      }
      if (r() < 0.4) person(g.x + 1.7, y, g.z, { yaw: -Math.PI / 2, pose: r() < 0.5 ? POSE.lean : POSE.idle });
    } else {
      for (let i = 0; i < 4; i++) {
        const x = g.x + (r() - 0.5) * 2.5, z = g.z + (r() - 0.5) * 2.5;
        props.place('tuft', x, y, z, { scale: 0.8 + r(), height: 0.5, radius: 1 });
      }
      if (r() < 0.35) props.place('rock', g.x, y + 0.2, g.z, { scale: 0.4 + r() * 0.7, height: 0.8, radius: 1.4, rx: r(), rz: r() });
      else if (plan.headroom(g.x, g.z, 3) > 6.5 && r() < 0.4) props.tree(g.x, y, g.z, 0.55 + r() * 0.3);
    }
  }

  // ---------------------------------------------------------------- open ground: dust and grass
  const outline = layout.soundboard.outline;
  const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
  const box = [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs), Math.max(...zs)];
  const spot = (rad) => {
    const x = box[0] + r() * (box[1] - box[0]), z = box[2] + r() * (box[3] - box[2]);
    return pointInPolygon(layout.plate.sideRail.inner, x, z) && free(x, z, rad) && !built(x, z, rad) ? [x, z] : null;
  };
  const streetOffset = (x, z) => {
    const v = toUV(x, z)[1];
    return Math.abs(v - Math.round(v / STREET_GAP) * STREET_GAP);
  };
  for (let i = 0; i < (live ? 2500 : 11000); i++) {
    const s = spot(0.8);
    if (!s) continue;
    const [x, z] = s;
    if (streetOffset(x, z) < STREET_W / 2 + 0.3 || plan.plazaAt(x, z, 0.5)) continue;
    const y = gy(x, z);
    const roll = r();
    if (roll < 0.52) props.place('tuft', x, y, z, { scale: 0.8 + r() * 1.3, height: 0.6, radius: 1.2 });
    else if (roll < 0.8) props.place('pebble', x, y + 0.08, z, { scale: 0.12 + r() * 0.4, height: 0.3, radius: 1 });
    else if (roll < 0.87 && plan.headroom(x, z, 3) > 6.5) props.tree(x, y, z, 0.55 + r() * 0.5);
    else if (roll < 0.89) props.place('rock', x, y + 0.3, z, { scale: 0.5 + r() * 1.2, height: 1.2, radius: 1.5, rx: r() * 0.5, rz: r() * 0.5 });
  }
  // a few great dust boulders at the edges of squares, with people on them
  for (const p of PLAZAS) {
    for (let i = 0; i < 3; i++) {
      const a = r() * Math.PI * 2;
      const x = p.x + Math.cos(a) * p.r * 1.02, z = p.z + Math.sin(a) * p.r * 1.02;
      if (!free(x, z, 2.4) || built(x, z, 2.4)) continue;
      const s = 1.3 + r() * 0.8;
      props.place('rock', x, gy(x, z) + s * 0.45, z, { yaw: r() * 6, scale: s, height: s, radius: 1.5 });
      if (r() < 0.7) person(x, gy(x, z) + s * 0.45 + s * 0.68 - 0.1, z, { variant: 4, pose: r() < 0.5 ? POSE.wave : POSE.idle });
    }
  }

  buildHair();
  buildMotes();

  // ---------------------------------------------------------------- static furniture meshes
  const mats = {
    stone: M.get('stone', { color: [0.55, 0.46, 0.34] }),
    water: M.get('steel', 'default', { color: [0.05, 0.22, 0.27], roughness: 0.07 }),
    brass: M.get('brass'),
    trim: M.get('paint', 'cream'),
    roof: M.get('roofTile', 'green'),
    soil: M.get('stone', { color: [0.07, 0.04, 0.022] }),
    wood: M.get('hardwood', 'beech'),
  };
  for (const [k, g] of furniture.chunks()) group.add(Object.assign(new THREE.Mesh(g, mats[k]), { name: `furniture-${k}` }));

  // ---------------------------------------------------------------- the fallen hair
  function buildHair() {
    const R = 0.46;
    const n = 900, m = 20;
    const pos = [], idx = [], uv = [];
    const tint = [], dark = new THREE.Color('#3a1f0e'), body = new THREE.Color('#9a6530'), lip = new THREE.Color('#e9bd7a'), c3 = new THREE.Color();
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => {
      const p = hairAt(i / 29);
      return new THREE.Vector3(p[0], p[1] + 0.16 + R * 0.92, p[2]);
    }));
    const frames = curve.computeFrenetFrames(n, false);
    const len = curve.getLength();
    for (let i = 0; i <= n; i++) {
      const c = curve.getPointAt(i / n);
      const s = (i / n) * len;
      const taper = Math.min(1, Math.min(s / 3 + 0.2, (len - s) / 7 + 0.1));
      for (let j = 0; j <= m; j++) {
        const th = (j / m) * Math.PI * 2;
        // overlapping cuticle scales with ragged edges
        const phase = s / 0.8 + 0.4 * Math.sin(th * 3 + Math.floor(s / 0.8) * 2.1) + 0.14 * Math.sin(th * 7 + s);
        const f = phase - Math.floor(phase);
        const scale = 1 + 0.24 * f;
        // each scale darkens into the shadow under its neighbour and pales at its raised lip
        c3.copy(dark).lerp(body, Math.min(1, f * 2.4)).lerp(lip, Math.max(0, (f - 0.62) / 0.38));
        c3.multiplyScalar(0.9 + 0.16 * Math.sin(th * 11 + Math.sin(s * 0.21) * 3));
        tint.push(c3.r, c3.g, c3.b);
        const rad = R * taper * scale;
        const N = frames.normals[i], B = frames.binormals[i];
        pos.push(c.x + (N.x * Math.cos(th) + B.x * Math.sin(th)) * rad, c.y + (N.y * Math.cos(th) + B.y * Math.sin(th)) * rad, c.z + (N.z * Math.cos(th) + B.z * Math.sin(th)) * rad);
        uv.push(s, j / m);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        const a = i * (m + 1) + j;
        idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const hairMat = M.get('hair', '#b9793a', { roughness: 0.52 });
    group.add(Object.assign(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0 })), { name: 'hair' }));
    // the broken end has split into fibres
    const fray = builder(THREE);
    const tip = curve.getPointAt(0.995), dir = curve.getTangentAt(0.995);
    for (let i = 0; i < 14; i++) {
      const a = [tip.x - dir.x * 0.6, tip.y, tip.z - dir.z * 0.6];
      const b = [tip.x + dir.x * (0.6 + r() * 1.6) + (r() - 0.5) * 1.1, tip.y - 0.3 + r() * 0.55, tip.z + dir.z * (0.6 + r() * 1.6) + (r() - 0.5) * 1.1];
      fray.rod('k', a, b, 0.07, 5, 0.015);
    }
    group.add(Object.assign(new THREE.Mesh(fray.geometry('k'), hairMat), { name: 'hair' }));
    // children astride it, a bench for the tired, one climbing over
    for (let i = 0; i < 9; i++) {
      const u = 0.14 + i * 0.087 + (r() - 0.5) * 0.04;
      const p = hairAt(u), q = hairAt(u + 0.01);
      const yaw = Math.atan2(q[0] - p[0], q[2] - p[2]) + (r() < 0.5 ? 1 : -1) * Math.PI / 2;
      if (r() < 0.7) person(p[0], p[1] + 0.16 + R * 2 - 0.36, p[2], { variant: r() < 0.6 ? 4 : undefined, yaw, pose: POSE.sit });
      else person(p[0] + Math.sin(yaw) * 0.7, p[1] + 0.16, p[2] + Math.cos(yaw) * 0.7, { yaw: yaw + Math.PI, pose: POSE.lean });
    }
  }

  // ---------------------------------------------------------------- dust rising in the crescendo
  function buildMotes() {
    const where = PLAZAS.slice(0, 6);
    const count = live ? 250 : 1500;
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), M.get('lantern', 'white', { uGlow: 0.9 }), count);
    for (let i = 0; i < count; i++) {
      const p = where[i % where.length];
      const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * p.r * 1.5;
      const x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad;
      mesh.setMatrixAt(i, mat(THREE, x, gy(x, z) + r() * 3, z, r() * 6, r() * 6, 0, 0.025 + r() * r() * 0.12));
    }
    M.animate(mesh, {
      key: 'city-motes',
      uniforms: { uTau: ctx.uniforms.uTau, uLoop: { value: loop }, uShake: shared.uShake },
      pars: 'uniform float uTau; uniform float uLoop; uniform float uShake;',
      position: /* glsl */ `
        float size = length(instanceMatrix[0].xyz);
        float ph = fract(sin(instanceMatrix[3].x * 12.9898 + instanceMatrix[3].z * 4.1414) * 43758.5453);
        float rise = fract(ph + uTau * floor(0.11 * uLoop + 0.5) / uLoop);
        float seen = uShake * smoothstep(0.0, 0.12, rise) * smoothstep(1.0, 0.65, rise);
        transformed *= seen;
        transformed.y += rise * 11.0 / size;
        transformed.x += sin(rise * 9.0 + ph * 31.0) * 0.7 / size;`,
    });
    mesh.userData.castShadow = false;
    mesh.userData.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = 'motes';
    group.add(mesh);
  }
}
