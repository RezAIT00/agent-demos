// ---------------------------------------------------------------------------
// Pluck towers: one brass needle per note.  The steel pick tip sits at exactly
// r = 255 m at the note's angle; the lantern ring flares on its note.
// ---------------------------------------------------------------------------
const LANTERN_H = 36.5, BALCONY_H = 41.5;
const towerType = n => n.role === 'hook' ? 0 : (n.id * 5 + 2) % 3;
const HERO_BRACERS = [];        // the citizens bracing on the hook tower

// a frame on one face of an n-gon around the tower axis
function faceFrame(F, a, apo) {
  return new Frame(F.p(apo * Math.sin(a), 0, apo * Math.cos(a)), F.n(Math.cos(a), 0, -Math.sin(a)), F.y, F.n(Math.sin(a), 0, Math.cos(a)));
}
function towerWindow(gb, G, cx, y, w, h, id, lit, arched = true) {
  const z = 0.085;
  if (lit > 0.25) gb.set(M.EMIT, lit > 0.9 ? [0.55, 0.62, 0.85] : [1.0, 0.57 + lit * 0.12, 0.24], id, 0, 0);
  else gb.set(M.GLASS, [1, 1, 1], id);
  gb.quad(G.p(cx - w / 2, y, z), G.p(cx + w / 2, y, z), G.p(cx + w / 2, y + h, z), G.p(cx - w / 2, y + h, z), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  if (arched) for (let i = 0; i < 6; i++) {
    const a0 = PI * i / 6, a1 = PI * (i + 1) / 6;
    gb.triP(G.p(cx, y + h, z), G.p(cx + Math.cos(a0) * w / 2, y + h + Math.sin(a0) * w / 2, z), G.p(cx + Math.cos(a1) * w / 2, y + h + Math.sin(a1) * w / 2, z), [[0, 0], [1, 0], [1, 1]]);
  }
  gb.set(M.BRASS, [0.9, 0.74, 0.44], id);
  gb.box(G, cx, y - 0.06, 0.12, w + 0.26, 0.12, 0.16, { skip: 'k' });
  for (const s of [-1, 1]) gb.box(G, cx + s * (w / 2 + 0.05), y + h / 2, 0.1, 0.09, h, 0.1, { skip: 'k' });
  gb.box(G, cx, y + h / 2, 0.095, 0.05, h, 0.04, { skip: 'k' });
  gb.box(G, cx, y + h * 0.62, 0.095, w, 0.05, 0.04, { skip: 'k' });
  if (arched) for (let i = 0; i < 6; i++) {
    const a0 = PI * i / 6, a1 = PI * (i + 1) / 6, R = w / 2 + 0.05;
    gb.beam(G, [cx + Math.cos(a0) * R, y + h + Math.sin(a0) * R, 0.1], [cx + Math.cos(a1) * R, y + h + Math.sin(a1) * R, 0.1], 0.09);
  } else gb.box(G, cx, y + h + 0.06, 0.12, w + 0.2, 0.12, 0.14, { skip: 'k' });
}

function archBetween(gb, G, halfW, ySpring, rise, yTop, depth, id) {
  // a semi-elliptical arch with spandrels, on the plane of frame G
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = PI - PI * i / n, a1 = PI - PI * (i + 1) / n;
    const x0 = Math.cos(a0) * halfW, x1 = Math.cos(a1) * halfW;
    const y0 = ySpring + Math.sin(a0) * rise, y1 = ySpring + Math.sin(a1) * rise;
    gb.set(M.ASHLAR, [0.98, 0.88, 0.68], id, 0.37);
    gb.quad(G.p(x0, y0, 0), G.p(x1, y1, 0), G.p(x1, yTop, 0), G.p(x0, yTop, 0), [[x0, y0], [x1, y1], [x1, yTop], [x0, yTop]]);
    gb.quad(G.p(x1, y1, -depth), G.p(x0, y0, -depth), G.p(x0, yTop, -depth), G.p(x1, yTop, -depth), [[x1, y1], [x0, y0], [x0, yTop], [x1, yTop]]);
    gb.set(M.ASHLAR, [0.8, 0.7, 0.55], id, 0.61);
    gb.quad(G.p(x0, y0, -depth), G.p(x1, y1, -depth), G.p(x1, y1, 0), G.p(x0, y0, 0), [[0, 0], [0.5, 0], [0.5, depth], [0, depth]]);
    gb.set(M.BRASS, [0.95, 0.8, 0.48], id);
    gb.beam(G, [x0 * 0.99, y0, 0.06], [x1 * 0.99, y1, 0.06], 0.17);
  }
  gb.set(M.BRASS, [0.95, 0.8, 0.48], id);
  gb.sphere(G, 0, ySpring + rise + 0.2, 0.1, 0.22, 8, 5);
}

function eave(gb, F, y, r, id, temple) {
  if (temple) {
    gb.set(M.VERDIGRIS, [1, 1, 1], id, 0.2);
    gb.lathe(F, 0, 0, [[r + 1.0, y + 0.08], [r + 0.62, y + 0.28], [r + 0.2, y + 0.62], [r - 0.15, y + 1.05]], 16, { a0: PI / 8 });
    gb.set(M.AGED, [0.9, 0.72, 0.42], id);
    gb.lathe(F, 0, 0, [[r - 0.1, y - 0.22], [r + 1.0, y + 0.08]], 16, { a0: PI / 8 });
    gb.set(M.BRASS, [1, 0.86, 0.52], id);
    for (let i = 0; i < 8; i++) {
      const a = PI / 8 + i / 8 * TAU, x = (r + 1.0) * Math.sin(a), z = (r + 1.0) * Math.cos(a);
      gb.sphere(F, x, y + 0.18, z, 0.15, 6, 4, 1.4);
      gb.beam(F, [x, y + 0.1, z], [x * 1.09, y + 0.46, z * 1.09], 0.08);
    }
  } else {
    gb.set(M.BRASS, [0.95, 0.8, 0.5], id);
    gb.lathe(F, 0, 0, [[r - 0.05, y - 0.28], [r + 0.34, y - 0.04], [r + 0.4, y + 0.2], [r + 0.3, y + 0.3], [r - 0.05, y + 0.36]], 16, { a0: PI / 8 });
  }
}

function towerBalcony(gb, F, y, R, id, hero) {
  const a0 = PI - 1.75, a1 = PI + 1.75, n = hero ? 28 : 14;
  const P = (a, rr, yy) => F.p(Math.sin(a) * rr, yy, Math.cos(a) * rr);
  for (let i = 0; i < n; i++) {
    const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n;
    gb.set(M.TIMBER, [0.85, 0.6, 0.38], id, 0.4);
    gb.quad(P(p, 1.2, y), P(p, R, y), P(q, R, y), P(q, 1.2, y), [[p * 3, 0], [p * 3, R - 1.2], [q * 3, R - 1.2], [q * 3, 0]]);
    gb.set(M.AGED, [0.9, 0.72, 0.42], id);
    gb.quad(P(p, R, y - 0.34), P(q, R, y - 0.34), P(q, R, y), P(p, R, y), [[p * R, 0], [q * R, 0], [q * R, 0.34], [p * R, 0.34]]);
    gb.quad(P(p, R, y - 0.34), P(p, 1.2, y - 0.8), P(q, 1.2, y - 0.8), P(q, R, y - 0.34), [[0, 0], [2, 0], [2, 1], [0, 1]]);
    gb.set(M.BRASS, [1, 0.85, 0.52], id);
    gb.beam(WORLD, P(p, R - 0.12, y + 1.08), P(q, R - 0.12, y + 1.08), 0.14);
    gb.beam(WORLD, P(p, R - 0.12, y + 0.16), P(q, R - 0.12, y + 0.16), 0.07);
  }
  // the two straight ends
  for (const [a, dir] of [[a0, -1], [a1, 1]]) {
    gb.set(M.AGED, [0.8, 0.64, 0.38], id);
    const A = P(a, 1.2, y - 0.8), B = P(a, R, y - 0.34), C = P(a, R, y), D = P(a, 1.2, y);
    if (dir > 0) gb.quad(A, B, C, D, [[0, 0], [2, 0], [2, 0.5], [0, 0.5]]); else gb.quad(B, A, D, C, [[0, 0], [2, 0], [2, 0.5], [0, 0.5]]);
    gb.set(M.BRASS, [1, 0.85, 0.52], id);
    gb.beam(WORLD, P(a, 1.35, y + 1.08), P(a, R - 0.12, y + 1.08), 0.12);
    for (let k = 0; k <= 4; k++) gb.beam(WORLD, P(a, 1.4 + (R - 1.52) * k / 4, y), P(a, 1.4 + (R - 1.52) * k / 4, y + 1.08), 0.06);
  }
  const posts = hero ? 46 : 24;
  for (let i = 0; i <= posts; i++) {
    const a = a0 + (a1 - a0) * i / posts;
    const big = i % 6 === 0;
    gb.set(M.BRASS, [1, 0.85, 0.52], id);
    gb.beam(WORLD, P(a, R - 0.12, y), P(a, R - 0.12, y + 1.08), big ? 0.12 : 0.055);
    if (big) { const p = P(a, R - 0.12, y + 1.2); gb.sphere(new Frame(p, F.x, F.y, F.z), 0, 0, 0, 0.11, 8, 5); }
    else if (hero) { const p = P(a, R - 0.12, y + 0.62); gb.sphere(new Frame(p, F.x, F.y, F.z), 0, 0, 0, 0.065, 6, 4, 1.6); }
  }
  // scrolled brackets
  gb.set(M.AGED, [0.95, 0.76, 0.45], id);
  for (let i = 0; i < 5; i++) {
    const a = a0 + (a1 - a0) * (i + 0.5) / 5;
    gb.beam(WORLD, P(a, R - 0.35, y - 0.38), P(a, 1.75, y - 1.7), 0.17);
    gb.beam(WORLD, P(a, 1.7, y - 1.9), P(a, 1.7, y - 0.8), 0.14);
  }
}

function crowdOnTower(F, a, rad, y, kind, n) {
  const p = F.p(Math.sin(a) * rad, y, Math.cos(a) * rad);
  const phi = Math.atan2(-p[2], p[1]);
  return { x: p[0], phi, h: Math.hypot(p[1], p[2]) - R_CYL, yaw: a, kind, tower: n.id };
}

function buildTower(gb, n) {
  const id = n.id, hero = n === HOOK, type = towerType(n);
  const F = cylFrame(n.x, n.phi, 0);
  const r = rngTools(7000 + id * 13);
  const brassT = [[1, 0.86, 0.56], [0.94, 0.74, 0.46], [1, 0.9, 0.66]][id % 3];

  // ---- four legs and the arches the street runs through
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    gb.set(M.ASHLAR, [0.82, 0.72, 0.56], id, r());
    gb.box(F, sx * 3.05, 0.15, sz * 3.05, 1.66, 1.0, 1.66, { skip: 'b' });
    gb.set(M.ASHLAR, [1, 0.9, 0.7], id, r());
    gb.box(F, sx * 3.05, 3.45, sz * 3.05, 1.34, 5.6, 1.34, { skip: 'bt' });
    gb.set(M.BRASS, brassT, id);
    gb.box(F, sx * 3.05, 0.78, sz * 3.05, 1.56, 0.24, 1.56);
    gb.box(F, sx * 3.05, 4.18, sz * 3.05, 1.52, 0.2, 1.52);
    gb.beam(F, [sx * 3.76, 0.9, sz * 3.76], [sx * 3.76, 6.1, sz * 3.76], 0.13);
  }
  archBetween(gb, new Frame(F.p(0, 0, 3.68), F.x, F.y, F.z), 2.38, 4.1, 1.75, 6.4, 0.5, id);
  archBetween(gb, new Frame(F.p(0, 0, -3.68), F.n(-1, 0, 0), F.y, F.n(0, 0, -1)), 2.38, 4.1, 1.75, 6.4, 0.5, id);
  archBetween(gb, new Frame(F.p(3.68, 0, 0), F.n(0, 0, -1), F.y, F.n(1, 0, 0)), 2.38, 4.1, 1.75, 6.4, 0.5, id);
  archBetween(gb, new Frame(F.p(-3.68, 0, 0), F.z, F.y, F.n(-1, 0, 0)), 2.38, 4.1, 1.75, 6.4, 0.5, id);
  // lantern under the arch
  gb.set(M.AGED, [0.8, 0.64, 0.38], id); gb.beam(F, [0, 6.4, 0], [0, 5.0, 0], 0.07);
  gb.set(M.EMIT, [1, 0.58, 0.22], id, 0, 2); gb.sphere(F, 0, 4.8, 0, 0.28, 8, 6, 1.35);

  // platform and its balustrade
  gb.set(M.ASHLAR, [1, 0.92, 0.74], id, r());
  gb.box(F, 0, 6.75, 0, 7.7, 0.7, 7.7);
  gb.set(M.BRASS, brassT, id);
  gb.box(F, 0, 6.5, 0, 7.9, 0.14, 7.9); gb.box(F, 0, 7.12, 0, 7.9, 0.1, 7.9);
  const c = [[-3.7, 3.7], [3.7, 3.7], [3.7, -3.7], [-3.7, -3.7]];
  for (let i = 0; i < 4; i++) railing(gb, F, c[i], c[(i + 1) % 4], 7.15, 0.95, 0.62);
  for (const [x, z] of c) {
    gb.set(M.BRASS, brassT, id);
    gb.prism(F, x, z, 7.15, 8.5, 0.2, 0.14, 6);
    gb.set(M.EMIT, [1, 0.6, 0.24], id, 0, 0); gb.sphere(F, x, 8.72, z, 0.24, 8, 6);
  }

  // ---- the shaft: tiers of an octagon, 7 m -> 36 m
  const radAt = y => lerp(2.9, 1.85, clamp((y - 7) / 29));
  const tiers = type === 0 ? [7.1, 14.6, 21.6, 28.4, 35.2] : type === 1 ? [7.1, 16.2, 24.4, 29.8, 35.2] : [7.1, 12.4, 17.6, 22.8, 28.0, 35.2];
  for (let k = 0; k < tiers.length - 1; k++) {
    const y0 = tiers[k], y1 = tiers[k + 1], r0 = radAt(y0), r1 = radAt(y1);
    const upper = k >= (tiers.length - 1) / 2;
    if (type === 1 && k === 2) continue;                 // the clock chamber goes here
    if (type === 0) gb.set(upper ? M.BRASS : M.AGED, brassT, id, r());
    else if (type === 1) gb.set(upper ? M.AGED : M.ASHLAR, upper ? brassT : [0.96, 0.86, 0.66], id, r());
    else gb.set(upper ? M.AGED : (id % 2 ? M.PLASTER : M.BRICK), upper ? brassT : (id % 2 ? PLASTER_COLORS[id % PLASTER_COLORS.length] : [1, 0.92, 0.86]), id, r());
    gb.prism(F, 0, 0, y0, y1, r0, r1, 8);
    // ribs on the corners
    gb.set(M.BRASS, brassT, id);
    for (let i = 0; i < 8; i++) {
      const a = PI / 8 + i / 8 * TAU;
      gb.beam(F, [Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(a) * r1, y1, Math.cos(a) * r1], 0.16);
    }
    // windows on each face
    const ym = (y0 + y1) / 2, apo = radAt(ym) * Math.cos(PI / 8);
    const wh = Math.min(2.3, (y1 - y0) * 0.36);
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      const G = faceFrame(F, a, apo);
      if (i % 2 === 0 || type === 2) towerWindow(gb, G, 0, y0 + (y1 - y0) * 0.30, Math.min(0.72, apo * 0.4), wh, id, r(), type !== 2);
      else {
        gb.set(M.ENGRAVED, brassT, id, r());
        const pw = apo * 0.52;
        gb.quad(G.p(-pw / 2, y0 + 1.1, 0.07), G.p(pw / 2, y0 + 1.1, 0.07), G.p(pw / 2, y1 - 1.0, 0.07), G.p(-pw / 2, y1 - 1.0, 0.07),
          [[0, 0], [pw * 7, 0], [pw * 7, (y1 - y0 - 2.1) * 7], [0, (y1 - y0 - 2.1) * 7]]);
      }
    }
    // apartments: little iron balconies with washing and flowers
    if (type === 2) for (let i = 0; i < 2; i++) {
      const a = (r.int(0, 3) * 2) * PI / 4, G = faceFrame(F, a, radAt(y0) * Math.cos(PI / 8));
      gb.set(M.ASHLAR, [0.9, 0.82, 0.66], id);
      gb.box(G, 0, y0 + 0.75, 0.5, 1.7, 0.16, 1.0);
      gb.set(M.AGED, [0.5, 0.4, 0.28], id);
      railing(gb, G, [-0.8, 0.94], [0.8, 0.94], y0 + 0.83, 0.9, 0.26);
      if (r.chance(0.6)) { gb.set(M.CLOTH, r.pick(FLAG_COLORS), id, 0, 0); gb.box(G, r.range(-0.4, 0.4), y0 + 1.25, 1.0, 0.55, 0.7, 0.04); }
    }
    eave(gb, F, y1, r1, id, type === 0);
  }
  if (type === 1) {
    const y0 = tiers[2], y1 = tiers[3];
    gb.set(M.ASHLAR, [1, 0.9, 0.7], id, r());
    gb.box(F, 0, (y0 + y1) / 2, 0, 4.3, y1 - y0, 4.3);
    gb.set(M.BRASS, brassT, id);
    gb.box(F, 0, y0 + 0.1, 0, 4.7, 0.28, 4.7); gb.box(F, 0, y1 - 0.1, 0, 4.7, 0.28, 4.7);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { gb.prism(F, sx * 2.15, sz * 2.15, y0, y1, 0.22, 0.22, 8); gb.sphere(F, sx * 2.15, y1 + 0.35, sz * 2.15, 0.32, 8, 6, 1.4); }
    for (let i = 0; i < 4; i++) {
      const G = faceFrame(F, i * PI / 2, 2.15);
      const cy = (y0 + y1) / 2, s = 1.8;
      gb.set(M.CLOCK, [1, 1, 1], id, r());
      gb.quad(G.p(-s, cy - s, 0.08), G.p(s, cy - s, 0.08), G.p(s, cy + s, 0.08), G.p(-s, cy + s, 0.08), [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
      gb.set(M.BRASS, brassT, id);
      for (let j = 0; j < 24; j++) {
        const a = j / 24 * TAU, b = (j + 1) / 24 * TAU;
        gb.beam(G, [Math.cos(a) * 1.72, cy + Math.sin(a) * 1.72, 0.14], [Math.cos(b) * 1.72, cy + Math.sin(b) * 1.72, 0.14], 0.18);
      }
    }
  }

  // ---- ring of lanterns: flares on the note
  gb.set(M.AGED, [0.9, 0.7, 0.4], id);
  gb.lathe(F, 0, 0, [[1.8, 35.2], [2.65, 35.55], [2.75, 35.8], [1.7, 36.1]], 32);
  gb.set(M.EMIT, [1.0, 0.60, 0.24], id, 0, 2);
  gb.lathe(F, 0, 0, [[2.73, 35.58], [2.82, 35.68], [2.76, 35.8]], 32);
  const nL = 9;
  for (let i = 0; i < nL; i++) {
    const a = (i + 0.5) / nL * TAU, x = Math.sin(a) * 3.15, z = Math.cos(a) * 3.15;
    gb.set(M.BRASS, brassT, id);
    gb.beam(F, [Math.sin(a) * 2.3, 36.0, Math.cos(a) * 2.3], [x, 37.45, z], 0.1);
    gb.beam(F, [x, 37.45, z], [x, 37.15, z], 0.07);
    gb.prism(F, x, z, 36.98, 37.2, 0.5, 0.08, 6);
    gb.prism(F, x, z, 35.86, 36.0, 0.06, 0.36, 6);
    gb.set(M.EMIT, [1.0, 0.62, 0.26], id, 0, 2);
    gb.prism(F, x, z, 36.0, 36.98, 0.36, 0.48, 6);
    gb.set(M.BRASS, brassT, id);
    for (let k = 0; k < 6; k++) { const b = PI / 6 + k / 6 * TAU; gb.beam(F, [x + Math.sin(b) * 0.37, 36.0, z + Math.cos(b) * 0.37], [x + Math.sin(b) * 0.49, 36.98, z + Math.cos(b) * 0.49], 0.05); }
  }

  // ---- top drum, balcony, roof
  gb.set(M.AGED, brassT, id, r());
  gb.prism(F, 0, 0, 35.9, 44.0, 1.72, 1.45, 8);
  for (let i = 0; i < 8; i++) {
    const G = faceFrame(F, i * PI / 4, 1.58 * Math.cos(PI / 8));
    if (i === 4) {
      gb.set(M.EMIT, [1.0, 0.62, 0.3], id, 0, 0);
      gb.quad(G.p(-0.45, BALCONY_H, 0.12), G.p(0.45, BALCONY_H, 0.12), G.p(0.45, BALCONY_H + 1.95, 0.12), G.p(-0.45, BALCONY_H + 1.95, 0.12), [[0, 0], [1, 0], [1, 1], [0, 1]]);
      gb.set(M.BRASS, brassT, id);
      for (const s of [-1, 1]) gb.box(G, s * 0.5, BALCONY_H + 1.0, 0.14, 0.13, 2.1, 0.14);
      gb.box(G, 0, BALCONY_H + 2.05, 0.14, 1.2, 0.18, 0.16);
    } else towerWindow(gb, G, 0, BALCONY_H + 0.5, 0.42, 1.05, id, r(), true);
  }
  eave(gb, F, 39.2, 1.62, id, false);
  towerBalcony(gb, F, BALCONY_H, 3.4, id, hero);
  gb.set(M.VERDIGRIS, [1, 1, 1], id, 0.7);
  gb.lathe(F, 0, 0, [[2.1, 43.75], [1.55, 44.35], [1.05, 45.0], [0.62, 46.2], [0.42, 47.1]], 16, { a0: PI / 8 });
  gb.set(M.BRASS, brassT, id);
  gb.lathe(F, 0, 0, [[1.4, 43.5], [2.15, 43.7], [2.1, 43.82]], 16, { a0: PI / 8 });
  for (let i = 0; i < 8; i++) {
    const a = PI / 8 + i / 8 * TAU;
    gb.beam(F, [Math.sin(a) * 2.1, 43.75, Math.cos(a) * 2.1], [Math.sin(a) * 0.45, 47.05, Math.cos(a) * 0.45], 0.09);
    gb.sphere(F, Math.sin(a) * 2.14, 43.62, Math.cos(a) * 2.14, 0.13, 6, 4, 1.5);
  }

  // ---- the spire and its steel pick (flexes in the shader)
  gb.set(M.BRASS, brassT, id);
  const zs = 0.42;
  gb.lathe(F, 0, zs * 0.5, [[0.46, 46.9], [0.62, 47.2], [0.3, 47.6], [0.27, 48.9], [0.5, 49.25], [0.24, 49.6], [0.2, 50.8], [0.38, 51.1], [0.19, 51.45]], 14);
  gb.lathe(F, 0, zs, [[0.19, 51.4], [0.16, 52.3], [0.3, 52.45], [0.3, 52.65]], 14);
  // blade: tip at exactly (0, 55, 0)
  const bw = hero ? 1.9 : 1;                              // the first needle carries a heavy blade
  const T0 = F.p(-0.22 * bw, 55.0, 0), T1 = F.p(0.22 * bw, 55.0, 0);
  const A = F.p(-0.72 * bw, 52.55, 0.18), B = F.p(0.72 * bw, 52.55, 0.18), C = F.p(0.72 * bw, 52.55, 0.82), D = F.p(-0.72 * bw, 52.55, 0.82);
  const uvQ = [[0, 0], [1.4, 0], [1.1, 2.5], [0.3, 2.5]], uvT = [[0, 0], [0.6, 0], [0.3, 2.5]];
  if (!hero) {
    gb.set(M.STEEL, [0.82, 0.86, 0.98], id);
    gb.quad(B, A, T0, T1, uvQ);
    gb.quad(D, C, T1, T0, uvQ);
    gb.triP(A, D, T0, uvT);
    gb.triP(C, B, T1, uvT);
  } else {
    // polished brass body under a steel point
    const f = 0.68, y = 52.55 + 2.45 * f, x = (0.72 - 0.5 * f) * bw;
    const M0 = F.p(-x, y, 0.18 * (1 - f)), M1 = F.p(x, y, 0.18 * (1 - f));
    const N0 = F.p(-x, y, 0.82 * (1 - f)), N1 = F.p(x, y, 0.82 * (1 - f));
    gb.set(M.BRASS, [1.0, 0.84, 0.50], id);
    gb.quad(B, A, M0, M1, uvQ);
    gb.quad(D, C, N1, N0, uvQ);
    gb.quad(A, D, N0, M0, uvQ);
    gb.quad(C, B, M1, N1, uvQ);
    gb.set(M.STEEL, [1.35, 1.30, 1.25], id);
    gb.quad(M1, M0, T0, T1, uvQ);
    gb.quad(N0, N1, T1, T0, uvQ);
    gb.triP(M0, N0, T0, uvT);
    gb.triP(N1, M1, T1, uvT);
    gb.set(M.AGED, [0.9, 0.68, 0.40], id);
    for (const s of [-1, 1]) gb.beam(F, [s * 0.72 * bw, 52.55, 0.19], [s * x, y, 0.19 * (1 - f)], 0.12);
    gb.beam(F, [0, 52.55, 0.19], [0, y, 0.19 * (1 - f)], 0.12);
    gb.beam(F, [-x, y, 0.19 * (1 - f)], [x, y, 0.19 * (1 - f)], 0.12);
  }
  gb.set(M.BRASS, brassT, id);
  gb.box(F, 0, 52.55, 0.5, 1.62 * bw, 0.18, 0.8);
  if (type === 1 || hero) {
    // a wind pennant on the spire
    gb.set(M.CLOTH, hero ? col('#b02e24') : FLAG_COLORS[id % FLAG_COLORS.length], id, 0, 0);
    const q0 = F.p(0, 50.9, zs * 0.5), q1 = F.p(0, 50.2, zs * 0.5), q2 = F.p(0.1, 50.45, -2.4);
    gb.triP(q0, q1, q2, [[0, 0], [0, 0.7], [2.4, 0.35]]);
    gb.triP(q1, q0, q2, [[0, 0.7], [0, 0], [2.4, 0.35]]);
  }

  // ---- citizens near the top
  if (hero) {
    // bracing with both hands on the rail
    for (const a of [PI - 0.95, PI - 0.38, PI + 0.22, PI + 0.80]) {
      const c2 = crowdOnTower(F, a, 3.4 - 0.62, BALCONY_H, 4, n);
      CROWD.push(c2); HERO_BRACERS.push(c2);
    }
    CROWD.push(crowdOnTower(F, PI + 1.42, 2.4, BALCONY_H, 3, n));
    CROWD.push(crowdOnTower(F, PI - 1.45, 2.5, BALCONY_H, 2, n));
  } else {
    const count = r.int(0, 3);
    for (let i = 0; i < count; i++) CROWD.push(crowdOnTower(F, PI + r.range(-1.45, 1.45), r.range(2.2, 2.85), BALCONY_H, r.chance(0.4) ? 3 : 2, n));
  }
  CROWD.push(crowdOnTower(F, r.range(0, TAU), 3.1, 7.12, 2, n));
  // brackets under the platform for the hero
  if (hero) {
    gb.set(M.AGED, [0.95, 0.76, 0.45], id);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      gb.beam(F, [Math.sin(a) * 1.8, 33.4, Math.cos(a) * 1.8], [Math.sin(a) * 2.6, 35.5, Math.cos(a) * 2.6], 0.14);
      gb.sphere(F, Math.sin(a) * 2.62, 35.4, Math.cos(a) * 2.62, 0.18, 6, 5);
    }
  }
}

// star of light where a pick is straining against its tooth
const GLINTS = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(8), 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 1080 } },
    vertexShader: `attribute vec2 aI; uniform float uH; varying float vI;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.);
        mv.xyz *= 1. - 3./max(-mv.z, 6.);              // sit just proud of the steel
        gl_Position = projectionMatrix*mv; vI = aI.x;
        gl_PointSize = aI.x > 0. ? clamp(aI.y*projectionMatrix[1][1]*uH*.5/max(-mv.z, 1.), 1., 640.) : 0.; }`,
    fragmentShader: `varying float vI;
      void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = length(q);
        float core = exp(-r*r*52.), halo = exp(-r*r*8.)*.09;
        float rays = exp(-abs(q.y)*40.)*exp(-abs(q.x)*3.4) + exp(-abs(q.x)*40.)*exp(-abs(q.y)*5.);
        gl_FragColor = vec4(vec3(1.,.66,.28)*(core*1.15 + halo + rays*.45)*vI*(1. - smoothstep(.8, 1., r)), 1.); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
})();

function buildTowers() {
  for (const n of NOTES) buildTower(chunkAt(n.x, n.phi).tower, n);
}

// ------------------------------------------------------------ per-frame state
const towerData = new Float32Array(N_TOWERS * 4);
const towerTex = new THREE.DataTexture(towerData, N_TOWERS, 1, THREE.RGBAFormat, THREE.FloatType);
towerTex.magFilter = towerTex.minFilter = THREE.NearestFilter;
towerTex.needsUpdate = true;
G.uTowerTex.value = towerTex;

const lanternWorld = (n, rot, out = V3()) => cylPos(n.x, n.phi + rot, R_CYL + LANTERN_H, out);

function updateTowers(t, camPos, rot) {
  const active = [];
  for (let i = 0; i < N_TOWERS; i++) {
    const n = NOTES[i];
    const f = flareAt(n, t);
    towerData[i * 4] = f; towerData[i * 4 + 1] = spireFlex(n, t);
    if (f > 0.03) active.push([n, f]);
  }
  towerTex.needsUpdate = true;
  const tmp = V3();
  // where a pick is pressing a tooth, the strained metal glints
  let slot = 0;
  const gp = GLINTS.geometry.attributes.position, gi = GLINTS.geometry.attributes.aI;
  gi.array.fill(0);
  for (let i = 0; i < N_TOWERS && slot < 4; i++) {
    const n = NOTES[i];
    const th = wrapPi(n.phi + rot);
    if (th < -CONTACT_TH || th > 0.0005 || n.t < t) continue;
    cylPos(n.x, th, n === HOOK ? R_PICK - 0.2 : R_PICK - 1.6, tmp);
    if (tmp.distanceToSquared(camPos) > 320 * 320) continue;
    const e = (0.25 + 0.75 * clamp(1 + th / CONTACT_TH)) * (n === HOOK ? 6.5 : 7);
    G.uFlPos.value[slot].set(tmp.x, tmp.y, tmp.z, n === HOOK ? 17 : 12);
    G.uFlCol.value[slot].set(1.0 * e, 0.60 * e, 0.24 * e);
    const u = clamp(1 + th / CONTACT_TH), flicker = 1 + 0.17 * Math.sin(t * 61 + n.id) + 0.11 * Math.sin(t * 37);
    cylPos(n.x, th, n === HOOK ? R_PICK + 0.35 : R_PICK - 0.15, tmp);
    gp.setXYZ(slot, tmp.x, tmp.y, tmp.z);
    gi.setXY(slot, (n === HOOK ? 1.1 + 1.5 * u : 1.8 * u * u) * flicker, n === HOOK ? 5.2 : 3.6);
    slot++;
  }
  gp.needsUpdate = true; gi.needsUpdate = true;
  // the brightest flares become real lights
  for (const a of active) {
    lanternWorld(a[0], rot, tmp);
    a.push(a[1] / (1 + tmp.distanceToSquared(camPos) / 250000));
  }
  active.sort((a, b) => b[2] - a[2] || a[0].id - b[0].id);
  for (let k = slot; k < NFL; k++) {
    const a = active[k - slot];
    if (a) {
      lanternWorld(a[0], rot, tmp);
      G.uFlPos.value[k].set(tmp.x, tmp.y, tmp.z, 46);
      const e = a[1] * 26 * Math.min(1.2, a[0].vel);
      G.uFlCol.value[k].set(1.0 * e, 0.54 * e, 0.19 * e);
    } else { G.uFlPos.value[k].set(0, 0, 0, 0); G.uFlCol.value[k].set(0, 0, 0); }
  }
}
