// ---------------------------------------------------------------------------
// Below decks: great cabin, saloon and officers' cabins, galley, fo'c'sle and
// cargo hold. Everything that would swing, sway or slosh does.
// ---------------------------------------------------------------------------
const CABIN_FLOOR = 2.0;
const cabinCeil = x => poopY(x) - 0.13;
const focsFloor = x => sheerY(x) - 0.62;
const focsCeil = x => focsY(x) - 0.12;
const HOLD_FLOOR = -4.02;
const holdCeil = x => (x > FOCS_X - 0.2 ? Math.min(sheerY(x) - 0.16, focsFloor(x) - 0.08) : sheerY(x) - 0.16);
const innerHalf = (x, y, t = 0.27) => Math.max(hullHalf(x, y) - t, 0.05);
function wellLining(G, [xa, xb, za, zb], room, barX) {
  if (barX !== undefined) G.box(0.062, 0.06, zb - za + 0.04, mT(barX, cabinCeil(barX) + 0.008, (za + zb) / 2), { mat: MAT.VARNISH, room, bevel: 0.012 });
  const board = (x, z, sx, sz) => {
    const lo = cabinCeil(x) + 0.055, hi = poopDeckY(x, z) - 0.004;
    G.box(sx, hi - lo, sz, mT(x, (lo + hi) / 2, z), { mat: MAT.VARNISH, room, bevel: 0.004 });
  };
  for (const x of [xa - 0.013, xb + 0.013]) board(x, (za + zb) / 2, 0.026, zb - za + 0.052);
  for (const z of [za - 0.013, zb + 0.013]) board((xa + xb) / 2, z, xb - xa, 0.026);
}
// stowage packed against the ship's side takes her shape instead of passing through it
function keepInsideHull(G, margin = 0.14) {
  let moved = 0;
  for (let i = 0; i < G.count; i++) {
    const x = G.p[i * 3], y = G.p[i * 3 + 1], z = G.p[i * 3 + 2], b = hullHalf(x, y);
    if (b > 0.3 && Math.abs(z) > b - margin) { G.p[i * 3 + 2] = Math.sign(z) * (b - margin); moved++; }
  }
  return moved;
}

function buildInteriorLights(ship, hang, add) {
  const warm = [1.0, 0.56, 0.22];
  hang('cabin lamp', V3(-27.25, cabinCeil(-27.25) - 0.02, 0.35), 0.28, 1.1, EMIT.CABINLAMP, ROOM.CABIN, warm, 1.25, 9, { shadow: 6, pend: 1 });
  hang('saloon lamp', V3(-21.0, cabinCeil(-21) - 0.02, 0.62), 0.2, 1.0, EMIT.CABINLAMP, ROOM.SALOON, warm, 0.85, 8, { shadow: 5, pend: 1 });
  hang('galley lamp', V3(4.25, sheerY(4.25) + 2.1, -0.75), 0.14, 0.9, EMIT.CABINLAMP, ROOM.GALLEY, warm, 0.7, 7, { shadow: 4, pend: 1 });
  hang('focsle lantern', V3(24.55, focsCeil(24.55) - 0.02, 0.0), 0.2, 0.9, EMIT.CABINLAMP, ROOM.FOCSLE, warm, 0.62, 8, { shadow: 5, pend: 2 });
  hang('hold lantern', V3(6.3, holdCeil(6.3) - 0.1, 1.45), 0.85, 1.15, EMIT.CABINLAMP, ROOM.HOLD, warm, 3.4, 14, { shadow: 6, pend: 2 });
  const day = (room, pos, axis, cos, intensity, range, size = 0.5, color = [1, 1, 1]) => add({ name: 'daylight ' + room, room, pos, axis: axis.normalize(), cos, intensity, range, color, type: 3, size, group: 'daylight', vol: 0 });
  for (const z of [-1.7, 0, 1.7]) day(ROOM.CABIN, V3(transomX(3.3, z) + 0.42, 3.42, z), V3(1, -0.38, 0), 0.12, 0.85, 7.5);
  day(ROOM.CABIN, V3(-26.4, cabinCeil(-26.4) + 0.05, 0), V3(0, -1, 0), 0.2, 0.75, 6);
  day(ROOM.SALOON, V3(-21.65, cabinCeil(-21.65) + 0.05, 0), V3(0, -1, 0), 0.2, 0.7, 6);
  day(ROOM.SALOON, V3(-18.7, cabinCeil(-18.7) + 0.05, -1.8), V3(-0.2, -1, 0.15), 0.25, 0.9, 6);
  for (const [x, s] of [[-22.55, -1], [-22.5, 1], [-20.0, 1]]) day(ROOM.SALOON, V3(x, 3.45, s * (innerHalf(x, 3.45, 0.3) - 0.12)), V3(0, -0.45, -s), 0.15, 0.4, 3.6, 0.2);
  for (const s of [-1, 1]) day(ROOM.GALLEY, V3(5.0, sheerY(5) + 1.45, s * (GALLEY_BOX.hz - 0.2)), V3(0, -0.35, -s), 0.1, 0.45, 5, 0.35);
  day(ROOM.GALLEY, V3(3.15, sheerY(3.15) + 1.25, -GALLEY_BOX.hz + 0.15), V3(0.1, -0.3, 1), 0.2, 0.9, 5, 0.45);
  day(ROOM.FOCSLE, V3(21.9, focsCeil(21.9) + 0.02, 0.85), V3(0.2, -1, -0.2), 0.25, 1.1, 7, 0.45);
  day(ROOM.FOCSLE, V3(27.6, focsCeil(27.6) - 0.35, 1.3), V3(-1, -0.3, -0.4), 0.15, 0.25, 5, 0.3);
  day(ROOM.HOLD, V3(-6.3, holdCeil(-6.3) + 0.2, 0), V3(0, -1, 0), 0.38, 2.6, 11, 0.8);
  day(ROOM.HOLD, V3(9.3, holdCeil(9.3) + 0.1, 0), V3(0, -1, 0), 0.4, 0.8, 8, 0.5);
  day(ROOM.HOLD, V3(21.75, holdCeil(21.75) + 0.3, -0.85), V3(-0.25, -1, 0), 0.4, 0.45, 7, 0.4);
  DECK_PRISMS.forEach(([x, z], i) => { if (x < 17) day(ROOM.HOLD, V3(x, holdCeil(x) - 0.02, z), V3(0, -1, 0), 0.62, 0.42, 6.5, 0.12, i % 2 ? [0.55, 1.0, 0.86] : [0.62, 0.92, 1.0]); });
  add({ name: 'stove fire', room: ROOM.GALLEY, pos: V3(6.45, sheerY(6.5) + 0.48, 0.05), axis: V3(-1, 0, 0), cos: 0, intensity: 0.32, range: 4.2, color: [1.0, 0.34, 0.07], type: 1, size: 0.18, group: 'fire', vol: 0.3 });
}

class Interior {
  constructor(ship) {
    this.ship = ship;
    this.world = ship.world;
    this.mats = ship.mats;
    this.swing = [];     // things that rotate about a pivot with a pendulum
    this.liquids = [];
    this.G = {};
  }
  geo(room) { return this.G[room] || (this.G[room] = new Geo()); }
  // a rigid object hung from a pivot: swings by pendulum class about chosen axes
  hanging(geo, pivot, cls, o = {}) {
    const mesh = this.ship.addMoving(geo, this.mats, { room: o.room || 0, rooms: o.room ? [o.room] : null, interior: !!o.room });
    this.swing.push({ mesh, pivot, cls, phase: this.swing.length * 2.17, rollK: o.rollK === undefined ? 1 : o.rollK, pitchK: o.pitchK === undefined ? 1 : o.pitchK, limit: o.limit || 0.6 });
    return mesh;
  }
  liquid(center, radius, color, o = {}) {
    const G = new Geo();
    const seg = 24;
    const a = [MAT.PLAIN, o.room || 0, 0.06, 0], t = color;
    const c = G.vert(V3(0, 0, 0), V3(0, 1, 0), 0, 0, a, t);
    const ids = [];
    for (let i = 0; i <= seg; i++) { const q = i / seg * TAU; ids.push(G.vert(V3(Math.cos(q) * radius, 0, Math.sin(q) * radius), V3(0, 1, 0), Math.cos(q), Math.sin(q), a, t)); }
    for (let i = 0; i < seg; i++) G.tri(c, ids[i + 1], ids[i]);
    const mesh = this.ship.addMoving(G.build(), this.mats, { room: o.room || 0, rooms: [o.room || 0], interior: true, cast: false });
    this.liquids.push({ mesh, center, cls: o.cls || 4, phase: this.liquids.length * 1.3, slosh: o.slosh || 1, sx: o.sx || 1, sz: o.sz || 1 });
  }

  build() {
    this.greatCabin();
    this.saloon();
    this.galley();
    this.focsle();
    this.hold();
    this.clutterCabin();
    this.clutterSaloon();
    this.clutterGalley();
    this.clutterFocsle();
    this.clutterHold();
    for (const room in this.G) {
      const r = Number(room), G = this.G[room];
      for (let i = 0; i < G.count; i++) G.a[i * 4 + 1] = r;     // each builder holds exactly one room
      if (r !== ROOM.GALLEY) this.clamped = (this.clamped || 0) + keepInsideHull(G);
      this.ship.addStatic(G, this.mats, { room: r, rooms: [r], interior: true, refl: false });
    }
  }

  // ---- shared room shell ------------------------------------------------
  floorPlanks(G, x0, x1, yfn, halfFn, mat, o = {}) {
    G.grid(40, 24, (i, j) => {
      const x = lerp(x0, x1, i / 40), y = yfn(x), t = j / 24 * 2 - 1, z = t * halfFn(x, y);
      return { p: V3(x, y, z), u: x, v: z, a: [0, o.holes ? 1 : 0] };
    }, { mat, room: o.room, tint: o.tint, flip: true });
  }
  deckhead(G, x0, x1, yfn, halfFn, room, beamStep, beamMat) {
    G.grid(40, 24, (i, j) => {
      const x = lerp(x0, x1, i / 40), t = j / 24 * 2 - 1, y = yfn(x) + 0.1 * (1 - t * t);
      return { p: V3(x, y, t * halfFn(x, y - 0.1)), u: x, v: t * 4, a: [1, 1] };
    }, { mat: MAT.BEAM, room });
    for (let x = x0 + 0.35; x < x1 - 0.1; x += beamStep) {
      const hw = halfFn(x, yfn(x) - 0.1);
      const hole = Object.values(OPENINGS).find(h => x > h[0] - 0.06 && x < h[1] + 0.06 && yfn(x) > 1.0);
      const runs = hole ? [[-hw, hole[2] - 0.08], [hole[3] + 0.08, hw]] : [[-hw, hw]];
      for (const [za, zb] of runs) {
        if (zb - za < 0.15) continue;
        const pts = []; for (let i = 0; i <= 12; i++) { const z = lerp(za, zb, i / 12); pts.push(V3(x, yfn(x) + 0.1 * (1 - (z / hw) * (z / hw)) - 0.07, z)); }
        sweepRect(G, pts, 0.13, 0.15, { mat: beamMat, room });
      }
      // grown knees bracing each beam end to the side
      for (const s of [-1, 1]) {
        const y = yfn(x) - 0.13, z = s * (hw - 0.02);
        const knee = spline([V3(x, y, z - s * 0.5), V3(x, y - 0.06, z - s * 0.19), V3(x, y - 0.22, z - s * 0.07), V3(x, y - 0.55, s * (halfFn(x, y - 0.55) - 0.125))], 14);
        sweepRect(G, knee, 0.1, t => 0.07 + 0.1 * Math.sin(Math.PI * t), { mat: beamMat, room });
      }
    }
  }
  sides(G, x0, x1, loFn, hiFn, mat, room, inset = 0.27, o = {}) {
    for (const s of [-1, 1]) {
      G.grid(48, 14, (i, j) => {
        const x = lerp(x0, x1, i / 48), y = lerp(loFn(x), hiFn(x) + 0.06, j / 14);
        return { p: V3(x, y, s * innerHalf(x, y, inset)), u: x * (s > 0 ? 1 : -1), v: y - loFn(x), a: [o.p1 || 0, 0] };
      }, { mat, room, flip: s > 0 });
    }
  }
  bulkhead(G, x, yLo, yHi, mat, room, door) {
    const seg = (za, zb, ya, yb) => {
      if (zb - za < 0.02 || yb - ya < 0.02) return;
      G.grid(Math.max(2, Math.round((zb - za) * 5)), 6, (i, j) => {
        const y = lerp(ya, yb, j / 6);
        const hw = innerHalf(x, y);
        const z = clamp(lerp(za, zb, i / Math.max(2, Math.round((zb - za) * 5))), -hw, hw);
        return { p: V3(x, y, z), u: z, v: y - yLo, a: [1, 0] };
      }, { mat, room, flip: x < ({ [ROOM.CABIN]: -27.4, [ROOM.SALOON]: -20.0, [ROOM.FOCSLE]: 24.8, [ROOM.HOLD]: 3.0 })[room] });
    };
    if (!door) { seg(-6, 6, yLo, yHi); return; }
    seg(-6, door[0], yLo, yHi); seg(door[1], 6, yLo, yHi); seg(door[0], door[1], door[2], yHi);
    for (const z of door.slice(0, 2)) G.box(0.14, door[2] - yLo, 0.09, mT(x, (yLo + door[2]) / 2, z), { mat: MAT.VARNISH, room });
    G.box(0.14, 0.1, door[1] - door[0] + 0.14, mT(x, door[2] + 0.04, (door[0] + door[1]) / 2), { mat: MAT.VARNISH, room });
  }

  bookRow(G, x, y, z0, z1, room, seed, along = 'z') {
    const rnd = mulberry32(seed);
    const cols = [[0.16, 0.025, 0.018], [0.022, 0.05, 0.085], [0.03, 0.075, 0.035], [0.12, 0.07, 0.026], [0.04, 0.025, 0.02], [0.2, 0.15, 0.09]];
    let z = z0;
    while (z < z1 - 0.05) {
      const w = 0.028 + rnd() * 0.04, h = 0.19 + rnd() * 0.09, lean = rnd() < 0.07 ? 0.22 : 0;
      const m = new THREE.Matrix4().compose(V3(x, y + h / 2, z + w / 2), new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), lean), V3(1, 1, 1));
      G.box(0.15 + rnd() * 0.03, h, w - 0.004, m, { mat: MAT.BOOK, room, tint: cols[(rnd() * cols.length) | 0], bevel: 0.006 });
      z += w + (lean ? 0.05 : 0.001);
    }
  }

  greatCabin() {
    const room = ROOM.CABIN, G = this.geo(room), GL = this.ship.glass;
    const x0 = -31.05, x1 = -23.85;
    const aftX = (y, z) => transomX(y, z) + 0.24;
    // floor with its painted floorcloth
    G.grid(40, 28, (i, j) => {
      const t = j / 28 * 2 - 1;
      const x = lerp(aftX(CABIN_FLOOR, t * 3) - 0.1, x1, i / 40);
      return { p: V3(x, CABIN_FLOOR, t * innerHalf(x, 2.25, 0.2)), u: x, v: t * innerHalf(x, 2.25, 0.2), a: [0.4, 0] };
    }, { mat: MAT.VARNISH, room, tint: [0.75, 0.68, 0.6], flip: true });
    // Turkey carpet: field, borders and fringe
    const rug = (sx, sz, y, tint) => G.box(sx, 0.012, sz, mT(-27.55, CABIN_FLOOR + y, 0.15), { mat: MAT.FABRIC, room, tint, bevel: 0.004 });
    rug(3.5, 2.7, 0.008, [0.12, 0.016, 0.012]); rug(3.2, 2.4, 0.012, [0.035, 0.04, 0.085]); rug(2.9, 2.1, 0.016, [0.16, 0.025, 0.016]);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) G.box(0.13, 0.004, 0.13, mAt(V3(-28.75 + i * 0.3, CABIN_FLOOR + 0.0245, -0.6 + k * 0.3), 0, Math.PI / 4), { mat: MAT.FABRIC, room, tint: (i + k) % 2 ? [0.22, 0.14, 0.06] : [0.03, 0.04, 0.09], bevel: 0 });
    this.deckhead(G, x0 + 0.35, x1, cabinCeil, (x, y) => innerHalf(x, y, 0.2), room, 0.92, MAT.BEAM);
    wellLining(G, OPENINGS.cabinSky, room, -27.25);
    for (const s of [-1, 1]) G.grid(52, 14, (i, j) => {
      const u = i / 52, v = j / 14, y = lerp(CABIN_FLOOR, cabinCeil(lerp(-30.6, x1, u)) + 0.08, v), edge = innerHalf(-30.55, y, 0.25);
      const xa = Math.min(aftX(y, s * edge) - 0.08, -30.6), x = lerp(xa, x1, u);
      return { p: V3(x, y, s * innerHalf(Math.max(x, -30.55), y, x < -30.2 ? 0.25 : 0.27)), u: x * (s > 0 ? 1 : -1), v: y - CABIN_FLOOR, a: [0, 0] };
    }, { mat: MAT.PANEL, room, flip: s > 0 });
    for (const s of [-1, 1]) G.grid(10, 14, (i, j) => {
      const u = i / 10, v = j / 14, y = lerp(CABIN_FLOOR - 0.06, cabinCeil(-30.2) + 0.14, v);
      const ax = -29.75, az = innerHalf(ax, y, 0.2), bz = Math.min(2.56, innerHalf(-30.6, y, 0.2) - 0.05), bx = aftX(y, s * bz) + 0.03;
      return { p: V3(lerp(ax, bx, u), y, s * lerp(az, bz, u)), u: u * 1.4, v: y - CABIN_FLOOR, a: [0, 0] };
    }, { mat: MAT.PANEL, room, flip: s < 0 });
    // dado and cornice mouldings along the sides
    for (const s of [-1, 1]) for (const [yy, w, h, mt] of [[0.08, 0.06, 0.16, MAT.VARNISH], [0.92, 0.07, 0.065, MAT.VARNISH], [1.78, 0.05, 0.05, MAT.BRASS]]) {
      const pts = []; for (let i = 0; i <= 30; i++) { const x = lerp(-30.45, x1, i / 30); pts.push(V3(x, CABIN_FLOOR + yy, s * (innerHalf(x, CABIN_FLOOR + yy) - w / 2))); }
      sweepRect(G, pts, w, h, { mat: mt, room, p1: 0.5 });
    }
    // inner face of the stern, with the five window openings
    const W = STERN_WIN;
    const zs = [-3.6, ...W.zs.flatMap(c => [c - W.hw, c + W.hw]), 3.6];
    const panel = (za, zb, ya, yb) => G.grid(6, 5, (i, j) => { const y = lerp(ya, yb, j / 5); const bt = innerHalf(-30.6, y, 0.2); const z = clamp(lerp(za, zb, i / 6), -bt, bt); return { p: V3(aftX(y, z), y, z), u: z, v: y - CABIN_FLOOR, a: [0, 0] }; }, { mat: MAT.PANEL, room, flip: true });
    for (let i = 0; i < zs.length - 1; i += 2) panel(zs[i], zs[i + 1], W.y0, W.y1);
    panel(-3.6, 0, CABIN_FLOOR, W.y0); panel(0, 3.6, CABIN_FLOOR, W.y0);
    panel(-3.6, 0, W.y1, cabinCeil(-30.8) + 0.2); panel(0, 3.6, W.y1, cabinCeil(-30.8) + 0.2);
    for (const zc of W.zs) {
      const rim = (y, a, b) => [0, 1, 2, 3, 4].map(i => V3(aftX(y, lerp(a, b, i / 4)) + 0.025, y, lerp(a, b, i / 4)));
      sweepRect(G, rim(W.y0, zc - W.hw - 0.04, zc + W.hw + 0.04), 0.1, 0.07, { mat: MAT.VARNISH, room });
      sweepRect(G, rim(W.y1, zc - W.hw - 0.04, zc + W.hw + 0.04), 0.08, 0.065, { mat: MAT.VARNISH, room });
      for (const e of [-1, 1]) G.tube([V3(aftX(W.y0, zc + e * W.hw) + 0.03, W.y0, zc + e * W.hw), V3(aftX(W.y1, zc + e * W.hw) + 0.03, W.y1, zc + e * W.hw)], 0.032, 8, { mat: MAT.VARNISH, room, square: 1, up: V3(1, 0, 0) });
      // reveals through the thickness of the stern and the leaded panes
      for (const e of [-1, 1]) G.prism([V3(transomX(W.y0, zc + e * W.hw), W.y0, zc + e * W.hw), V3(aftX(W.y0, zc + e * W.hw), W.y0, zc + e * W.hw), V3(aftX(W.y1, zc + e * W.hw), W.y1, zc + e * W.hw), V3(transomX(W.y1, zc + e * W.hw), W.y1, zc + e * W.hw)], V3(), { mat: MAT.VARNISH, room });
      G.prism([V3(transomX(W.y0, zc - W.hw), W.y0, zc - W.hw), V3(aftX(W.y0, zc - W.hw), W.y0, zc - W.hw), V3(aftX(W.y0, zc + W.hw), W.y0, zc + W.hw), V3(transomX(W.y0, zc + W.hw), W.y0, zc + W.hw)], V3(), { mat: MAT.WHITE, room });
      const gx = (y, z) => transomX(y, z) + 0.05;
      GL.quad(V3(gx(W.y0, zc - W.hw), W.y0, zc - W.hw), V3(gx(W.y0, zc + W.hw), W.y0, zc + W.hw), V3(gx(W.y1, zc + W.hw), W.y1, zc + W.hw), V3(gx(W.y1, zc - W.hw), W.y1, zc - W.hw), { kind: 3 });
      G.tube([V3(gx(W.y0, zc), W.y0, zc), V3(gx(W.y1, zc), W.y1, zc)], 0.016, 6, { mat: MAT.WHITE, room, up: V3(1, 0, 0) });
      G.tube([0, 1, 2, 3, 4].map(i => { const z = lerp(zc - W.hw, zc + W.hw, i / 4); return V3(gx(W.y0 + 0.46, z), W.y0 + 0.46, z); }), 0.016, 6, { mat: MAT.WHITE, room, up: V3(1, 0, 0) });
    }
    // window seat with buttoned cushions
    const seat = []; for (let i = 0; i <= 24; i++) { const z = lerp(-2.9, 2.9, i / 24); seat.push(V3(aftX(2.5, z) + 0.28, CABIN_FLOOR + 0.4, z)); }
    sweepRect(G, seat, 0.56, 0.1, { mat: MAT.VARNISH, room });
    sweepRect(G, seat.map(p => p.clone().add(V3(0.26, -0.2, 0))), 0.05, 0.36, { mat: MAT.PANEL, room });
    for (let k = -3; k <= 2; k++) {
      const za = k * 0.92 + 0.03, zb = za + 0.86;
      const pts = [0, 1, 2, 3, 4].map(i => { const z = lerp(za, zb, i / 4); return V3(aftX(2.5, z) + 0.29, CABIN_FLOOR + 0.51 + 0.012 * Math.sin(Math.PI * i / 4), z); });
      sweepRect(G, pts, 0.5, 0.115, { mat: MAT.FABRIC, room, tint: [0.018, 0.062, 0.042], chamfer: 0.42 });
    }
    // forward bulkhead with the door to the saloon
    this.bulkhead(G, x1, CABIN_FLOOR, cabinCeil(x1) + 0.12, MAT.PANEL, room, [-1.2, -0.12, 3.86]);
    // ---- chart table ----
    const T = V3(-27.45, CABIN_FLOOR + 0.82, 0.38);
    G.box(1.7, 0.065, 1.32, mT(T.x, T.y - 0.033, T.z), { mat: MAT.VARNISH, room });
    for (const [dx, dz, sx, sz] of [[0, 0.675, 1.74, 0.035], [0, -0.675, 1.74, 0.035], [0.87, 0, 0.035, 1.36], [-0.87, 0, 0.035, 1.36]]) G.box(sx, 0.06, sz, mT(T.x + dx, T.y + 0.012, T.z + dz), { mat: MAT.VARNISH, room });
    for (const dx of [-0.74, 0.74]) for (const dz of [-0.55, 0.55]) turnedPost(G, V3(T.x + dx, CABIN_FLOOR, T.z + dz), 0.76, 0.055, MAT.VARNISH, { room });
    G.box(1.46, 0.16, 1.08, mT(T.x, T.y - 0.15, T.z), { mat: MAT.PANEL, room });
    for (const dz of [-0.3, 0.3]) G.add(new THREE.SphereGeometry(0.022, 10, 8), mT(T.x + 0.74, T.y - 0.15, T.z + dz), { mat: MAT.BRASS, p1: 0.9, room });
    // the chart
    G.grid(30, 20, (i, j) => {
      const u = i / 30, v = j / 20;
      const curl = Math.pow(Math.max(0, u - 0.9) * 10, 2) * 0.035 + Math.pow(Math.max(0, 0.06 - v) * 16, 2) * 0.012;
      return { p: V3(T.x + 0.56 - v * 1.12, T.y + 0.006 + curl + 0.0025 * Math.sin(u * 17) * Math.sin(v * 11), T.z - 0.5 + u * 1.04), u, v };
    }, { mat: MAT.PAPER, room, flip: true });
    // parallel rules, dividers, pencil and a brass paperweight
    const y = T.y + 0.018;
    for (const off of [0, 0.075]) { const m = mAt(V3(T.x + 0.16 - off, y, T.z - 0.12 + off * 0.5), 0, 0.5); G.box(0.045, 0.011, 0.46, m, { mat: MAT.PLAIN, tint: [0.012, 0.008, 0.006], p1: 0.28, room }); G.box(0.01, 0.014, 0.46, m.clone().multiply(mT(0.022, 0.001, 0)), { mat: MAT.BRASS, p1: 0.88, room }); }
    for (const dz of [-0.13, 0.13]) G.tube([V3(T.x + 0.19, y + 0.013, T.z - 0.14 + dz), V3(T.x + 0.12, y + 0.013, T.z - 0.09 + dz)], 0.006, 6, { mat: MAT.BRASS, p1: 0.9, room });
    {
      const a = V3(T.x - 0.2, y + 0.012, T.z + 0.2);
      for (const s of [-1, 1]) { G.tube([a, V3(a.x + 0.2, y, a.z + s * 0.045)], t => 0.007 * (1 - t * 0.7), 6, { mat: MAT.BRASS, p1: 0.95, room }); }
      G.add(new THREE.TorusGeometry(0.014, 0.005, 6, 14), mAt(a, Math.PI / 2), { mat: MAT.BRASS, p1: 0.95, room });
      G.tube([V3(T.x - 0.05, y + 0.006, T.z - 0.34), V3(T.x + 0.1, y + 0.006, T.z - 0.27)], 0.0055, 6, { mat: MAT.PLAIN, tint: [0.35, 0.18, 0.03], p1: 0.5, room });
      G.lathe([[0, 0], [0.045, 0], [0.042, 0.018], [0.018, 0.028], [0.02, 0.05], [0, 0.058]], 18, mT(T.x + 0.42, T.y + 0.008, T.z + 0.4), { mat: MAT.BRASS, p1: 0.75, room });
    }
    // sextant resting in its open box
    {
      const c = V3(T.x - 0.52, T.y + 0.012, T.z - 0.34);
      G.box(0.36, 0.015, 0.34, mT(c.x, c.y, c.z), { mat: MAT.VARNISH, room });
      for (const [dx, dz, sx, sz] of [[0, 0.17, 0.37, 0.016], [0, -0.17, 0.37, 0.016], [0.18, 0, 0.016, 0.34], [-0.18, 0, 0.016, 0.34]]) G.box(sx, 0.085, sz, mT(c.x + dx, c.y + 0.045, c.z + dz), { mat: MAT.VARNISH, room });
      G.box(0.015, 0.33, 0.36, mAt(V3(c.x - 0.25, c.y + 0.22, c.z), 0, 0, 0.5), { mat: MAT.VARNISH, room });
      G.box(0.33, 0.006, 0.31, mT(c.x, c.y + 0.012, c.z), { mat: MAT.FABRIC, room, tint: [0.02, 0.07, 0.04] });
      const o = V3(c.x + 0.02, c.y + 0.06, c.z + 0.08);
      const arc = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 - 0.55 + i / 24 * 1.1; arc.push(V3(o.x + Math.cos(a) * 0.01 + Math.sin(a + Math.PI / 2) * 0.23, o.y, o.z + Math.sin(a) * 0.23)); }
      G.tube(arc, 0.011, 6, { mat: MAT.BRASS, p1: 0.93, room });
      for (const e of [0, 12, 24]) G.tube([o, arc[e]], 0.0065, 5, { mat: MAT.BRASS, p1: 0.8, room });
      G.cyl(V3(o.x - 0.1, o.y + 0.022, o.z - 0.09), V3(o.x + 0.06, o.y + 0.022, o.z - 0.1), 0.021, 0.019, 12, { mat: MAT.PLAIN, tint: [0.014, 0.012, 0.01], p1: 0.3, room });
      for (const dx of [-0.11, 0.065]) G.add(new THREE.TorusGeometry(0.021, 0.004, 6, 16), mAt(V3(o.x + dx, o.y + 0.022, o.z - 0.095), 0, Math.PI / 2), { mat: MAT.BRASS, p1: 0.9, room });
      G.box(0.035, 0.05, 0.006, mAt(V3(o.x + 0.07, o.y + 0.02, o.z - 0.02), 0, 0.7), { mat: MAT.BRASS, p1: 0.95, room });
    }
    // chronometer in its gimballed box
    {
      const c = V3(T.x + 0.56, T.y + 0.012, T.z - 0.46);
      G.box(0.25, 0.15, 0.25, mT(c.x, c.y + 0.075, c.z), { mat: MAT.VARNISH, room });
      G.add(new THREE.TorusGeometry(0.092, 0.012, 8, 28), mAt(V3(c.x, c.y + 0.158, c.z), Math.PI / 2), { mat: MAT.BRASS, p1: 0.95, room });
      G.add(new THREE.CircleGeometry(0.084, 28), mAt(V3(c.x, c.y + 0.154, c.z), -Math.PI / 2), { mat: MAT.PLAIN, tint: [0.62, 0.59, 0.5], p1: 0.3, room });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; G.box(0.004, 0.002, 0.016, mAt(V3(c.x + Math.cos(a) * 0.065, c.y + 0.157, c.z + Math.sin(a) * 0.065), 0, -a + Math.PI / 2), { mat: MAT.PLAIN, tint: [0.01, 0.008, 0.006], p1: 0.4, room, bevel: 0 }); }
      for (const [a, l] of [[0.7, 0.045], [3.9, 0.064]]) G.box(0.0045, 0.002, l, mAt(V3(c.x + Math.sin(a) * l / 2, c.y + 0.159, c.z + Math.cos(a) * l / 2), 0, a), { mat: MAT.IRON, room, bevel: 0 });
      G.box(0.012, 0.19, 0.25, mAt(V3(c.x + 0.19, c.y + 0.2, c.z), 0, 0, -0.55), { mat: MAT.VARNISH, room });
    }
    // two chairs drawn up to the table
    for (const [cx, cz, ry] of [[-26.15, 0.55, -1.7], [-28.2, -0.95, 0.5]]) {
      const m = mAt(V3(cx, CABIN_FLOOR, cz), 0, ry);
      const put = (sx, sy, sz, x, y2, z, mt, tint) => G.box(sx, sy, sz, m.clone().multiply(mT(x, y2, z)), { mat: mt, room, tint });
      put(0.46, 0.06, 0.46, 0, 0.46, 0, MAT.VARNISH); put(0.4, 0.045, 0.4, 0, 0.505, 0, MAT.FABRIC, [0.11, 0.015, 0.012]);
      for (const dx of [-0.19, 0.19]) { for (const dz of [-0.19, 0.19]) G.cyl(V3(dx, 0, dz).applyMatrix4(m), V3(dx, 0.45, dz).applyMatrix4(m), 0.022, 0.028, 8, { mat: MAT.VARNISH, room }); G.cyl(V3(dx, 0.47, -0.2).applyMatrix4(m), V3(dx, 0.98, -0.26).applyMatrix4(m), 0.028, 0.022, 8, { mat: MAT.VARNISH, room }); }
      put(0.44, 0.1, 0.035, 0, 0.93, -0.255, MAT.VARNISH); put(0.4, 0.05, 0.025, 0, 0.72, -0.235, MAT.VARNISH);
    }
    // ---- bunk on the starboard side ----
    {
      const bx0 = -26.1, bx1 = -24.05;
      const zin = innerHalf(-25.1, 2.7) - 0.98;
      G.box(bx1 - bx0, 0.5, 0.06, mT((bx0 + bx1) / 2, CABIN_FLOOR + 0.42, zin), { mat: MAT.PANEL, room });
      G.box(bx1 - bx0, 0.12, 0.08, mT((bx0 + bx1) / 2, CABIN_FLOOR + 0.72, zin), { mat: MAT.VARNISH, room });
      G.box(0.07, 1.0, 0.98, mT(bx0, CABIN_FLOOR + 0.6, zin + 0.49), { mat: MAT.PANEL, room });
      G.grid(24, 16, (i, j) => { const u = i / 24, v = j / 16; const x = lerp(bx0 + 0.07, bx1 - 0.05, u), z = lerp(zin + 0.04, zin + 0.96, v); const fold = 0.028 * Math.sin(u * 21 + v * 5) * Math.sin(v * 8) + 0.05 * Math.sin(Math.PI * v) * (u < 0.7 ? 1 : 0.4); return { p: V3(x, CABIN_FLOOR + 0.63 + fold, z), u: u * 2, v }; }, { mat: MAT.FABRIC, room, tint: [0.19, 0.035, 0.028], flip: true });
      G.add(new THREE.SphereGeometry(0.2, 18, 12), new THREE.Matrix4().compose(V3(bx1 - 0.3, CABIN_FLOOR + 0.7, zin + 0.5), new THREE.Quaternion(), V3(1.0, 0.42, 1.75)), { mat: MAT.FABRIC, room, tint: [0.62, 0.6, 0.52] });
      G.box(bx1 - bx0 - 0.1, 0.06, 0.34, mT((bx0 + bx1) / 2, CABIN_FLOOR + 1.45, zin + 0.8), { mat: MAT.VARNISH, room });
      this.bookRow(G, -24.9, CABIN_FLOOR + 1.48, zin + 0.66, zin + 0.67 + 0.001, room, 3);
    }
    // iron-bound sea chest
    {
      const m = mAt(V3(-29.2, CABIN_FLOOR, innerHalf(-29.2, 2.3) - 0.42), 0, 0.06);
      G.box(1.0, 0.44, 0.52, m.clone().multiply(mT(0, 0.23, 0)), { mat: MAT.VARNISH, room, tint: [0.8, 0.7, 0.6] });
      G.lathe([[0.0, -0.5], [0.15, -0.5], [0.15, 0.5], [0, 0.5]], 16, m.clone().multiply(mT(0, 0.45, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(0.55, 1, 1.72)), { mat: MAT.VARNISH, room, tint: [0.75, 0.65, 0.56] });
      for (const dx of [-0.38, 0, 0.38]) G.box(0.055, 0.47, 0.54, m.clone().multiply(mT(dx, 0.235, 0)), { mat: MAT.IRON, room });
      G.box(0.1, 0.12, 0.03, m.clone().multiply(mT(0, 0.36, -0.275)), { mat: MAT.BRASS, p1: 0.55, room });
    }
    // bookshelves with fiddle rails on the forward bulkhead
    for (let s = 0; s < 3; s++) {
      const sy = CABIN_FLOOR + 0.95 + s * 0.34;
      G.box(0.22, 0.035, 1.65, mT(x1 - 0.13, sy, 1.05), { mat: MAT.VARNISH, room });
      this.bookRow(G, x1 - 0.12, sy + 0.018, 0.28, 1.84 - s * 0.14, room, 40 + s);
      G.tube([V3(x1 - 0.245, sy + 0.085, 0.23), V3(x1 - 0.245, sy + 0.085, 1.88)], 0.011, 8, { mat: MAT.BRASS, p1: 0.85, room });
      for (let k = 0; k < 5; k++) G.cyl(V3(x1 - 0.245, sy, 0.23 + k * 0.41), V3(x1 - 0.245, sy + 0.085, 0.23 + k * 0.41), 0.007, 0.007, 6, { mat: MAT.BRASS, p1: 0.7, room });
    }
    // aneroid barometer and ship's clock on the bulkhead
    const dial = (z, yy, r, hands) => {
      const m = mAt(V3(x1 - 0.045, yy, z), 0, -Math.PI / 2);
      G.add(new THREE.CircleGeometry(r * 1.38, 32), m.clone().multiply(mT(0, 0, -0.005)), { mat: MAT.VARNISH, room });
      G.add(new THREE.TorusGeometry(r, r * 0.17, 10, 40), m.clone().multiply(mT(0, 0, 0.025)), { mat: MAT.BRASS, p1: 0.96, room });
      G.add(new THREE.CircleGeometry(r, 36), m.clone().multiply(mT(0, 0, 0.012)), { mat: MAT.PLAIN, tint: [0.68, 0.66, 0.58], p1: 0.2, room });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; G.box(0.006, r * 0.16, 0.002, m.clone().multiply(mT(Math.sin(a) * r * 0.76, Math.cos(a) * r * 0.76, 0.016)).multiply(new THREE.Matrix4().makeRotationZ(-a)), { mat: MAT.IRON, room, bevel: 0 }); }
      for (const [a, l, wd] of hands) G.box(wd, l, 0.002, m.clone().multiply(mT(Math.sin(a) * l * 0.42, Math.cos(a) * l * 0.42, 0.02)).multiply(new THREE.Matrix4().makeRotationZ(-a)), { mat: MAT.IRON, room, bevel: 0 });
      G.add(new THREE.SphereGeometry(0.012, 10, 8), m.clone().multiply(mT(0, 0, 0.022)), { mat: MAT.BRASS, p1: 0.9, room });
      GL.disc(V3(x1 - 0.085, yy, z), 0.001);
    };
    dial(-1.75, CABIN_FLOOR + 1.45, 0.14, [[-0.7, 0.11, 0.008]]);
    dial(-2.25, CABIN_FLOOR + 1.45, 0.13, [[4.35, 0.07, 0.011], [0.3, 0.105, 0.007]]);
    // sideboard to port with a decanter and glasses held in fiddles
    {
      const z = -(innerHalf(-26.6, 2.8) - 0.28);
      G.box(1.6, 0.86, 0.5, mT(-26.6, CABIN_FLOOR + 0.43, z), { mat: MAT.PANEL, room });
      G.box(1.68, 0.05, 0.56, mT(-26.6, CABIN_FLOOR + 0.885, z), { mat: MAT.VARNISH, room });
      for (const dz of [-0.27, 0.27]) G.box(1.68, 0.07, 0.028, mT(-26.6, CABIN_FLOOR + 0.94, z + dz), { mat: MAT.VARNISH, room });
      this.decanter(G, V3(-26.95, CABIN_FLOOR + 0.91, z + 0.02), room);
      for (let i = 0; i < 4; i++) this.tumbler(G, V3(-26.55 + i * 0.16, CABIN_FLOOR + 0.91, z + (i % 2 ? 0.07 : -0.05)), room, i < 2 ? 0.035 : 0.0);
    }
    this.decanter(G, V3(T.x - 0.62, T.y + 0.01, T.z + 0.46), room);
    this.tumbler(G, V3(T.x - 0.4, T.y + 0.01, T.z + 0.5), room, 0.032);
    // coat swinging on its peg
    this.oilskin(V3(x1 - 0.1, CABIN_FLOOR + 1.72, 2.55), room, [0.018, 0.022, 0.035], -Math.PI / 2);
  }

  decanter(G, p, room) {
    const GL = this.ship.glass;
    const prof = [[0.001, 0.004], [0.082, 0.006], [0.086, 0.03], [0.082, 0.12], [0.05, 0.17], [0.024, 0.19], [0.022, 0.25], [0.031, 0.26]];
    const g = new Geo(); g.lathe(prof, 20, mT(p.x, p.y, p.z), { mat: 1, tint: [0.86, 0.94, 0.9] });
    for (let i = 0; i < g.count; i++) { g.a[i * 4] = 1; g.a[i * 4 + 1] = room; }
    GL.g.append(g);
    G.add(new THREE.SphereGeometry(0.031, 12, 9), mT(p.x, p.y + 0.29, p.z), { mat: MAT.PLAIN, tint: [0.35, 0.42, 0.4], p1: 0.05, p2: 0.6, room });
    G.lathe([[0.001, 0.008], [0.076, 0.012], [0.078, 0.07]], 20, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint: [0.14, 0.035, 0.004], p1: 0.08, room });
    this.liquid(V3(p.x, p.y + 0.071, p.z), 0.077, [0.16, 0.042, 0.005], { room });
  }
  tumbler(G, p, room, fill) {
    const GL = this.ship.glass;
    const g = new Geo(); g.lathe([[0.001, 0.003], [0.033, 0.004], [0.041, 0.11]], 16, mT(p.x, p.y, p.z), { mat: 1, tint: [0.88, 0.95, 0.92] });
    for (let i = 0; i < g.count; i++) { g.a[i * 4] = 1; g.a[i * 4 + 1] = room; }
    GL.g.append(g);
    G.add(new THREE.TorusGeometry(0.05, 0.007, 6, 20), mAt(V3(p.x, p.y + 0.012, p.z), Math.PI / 2), { mat: MAT.VARNISH, room });
    if (fill > 0) { G.lathe([[0.001, 0.006], [0.03, 0.007], [0.034, fill]], 16, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint: [0.13, 0.02, 0.008], p1: 0.1, room }); this.liquid(V3(p.x, p.y + fill, p.z), 0.033, [0.15, 0.025, 0.008], { room }); }
  }
  // oilskin coat and sou'wester hanging from a peg
  oilskin(peg, room, tint, face) {
    const G = new Geo();
    const rnd = mulberry32(Math.round(peg.x * 100 + peg.z * 10));
    const lean = (rnd() - 0.5) * 0.12;
    const body = (y, w, d, x) => ({ y, w, d, x });
    const rings = [body(0.015, 0.018, 0.016, 0), body(-0.07, 0.045, 0.035, 0.0), body(-0.19, 0.12, 0.052, 0.015), body(-0.34, 0.17, 0.05, 0.04), body(-0.55, 0.12, 0.052, 0.05), body(-0.82, 0.155, 0.06, 0.03), body(-1.08, 0.195, 0.05, -0.01)];
    G.grid(40, rings.length - 1, (i, j) => {
      const r = rings[j], a = i / 40 * TAU, hang = j / (rings.length - 1);
      const fold = 1 + 0.34 * Math.sin(a * 6 + j * 0.9) * Math.min(1, j / 2) + 0.14 * Math.sin(a * 13 + j * 2.3);
      const hem = j === rings.length - 1 ? 0.09 * Math.sin(a * 2 + peg.x) + 0.04 * Math.sin(a * 7) : 0;
      return { p: V3(Math.cos(a) * r.w * fold + r.x + lean * hang, r.y + hem + (j === 3 ? -0.06 * Math.cos(a) : 0), Math.sin(a) * r.d * fold + 0.075), u: i * 0.04, v: j * 0.18 };
    }, { mat: MAT.OILSKIN, room, tint });
    G.tube(spline([V3(-0.07, -0.13, 0.12), V3(-0.19, -0.5, 0.14), V3(-0.16 + lean, -0.97, 0.11)], 18), t => lerp(0.05, 0.036, t) * (1 + 0.24 * Math.sin(t * 29)), 10, { mat: MAT.OILSKIN, room, tint });
    G.tube(spline([V3(0.09, -0.2, 0.12), V3(0.2, -0.47, 0.13), V3(0.05 + lean, -0.66, 0.15)], 14), t => lerp(0.048, 0.032, t) * (1 + 0.2 * Math.sin(t * 31)), 10, { mat: MAT.OILSKIN, room, tint });
    G.add(new THREE.TorusGeometry(0.03, 0.006, 6, 16), mT(0, 0.035, 0.06), { mat: MAT.HEMP, room });
    const m = this.hanging(G.build(), peg, 2, { room, pitchK: 0.5, rollK: 0.8, limit: 0.32 });
    m.userData.yaw = face;
    this.swing[this.swing.length - 1].yaw = face;
    const peg_ = this.geo(room);
    peg_.cyl(peg.clone().add(V3(0, 0.02, 0)), peg.clone().add(V3(0, 0.02, 0)).add(V3(0, 0.03, 0.12).applyAxisAngle(V3(0, 1, 0), face)), 0.018, 0.022, 8, { mat: MAT.VARNISH, room });
    return rnd;
  }

  saloon() {
    const room = ROOM.SALOON, G = this.geo(room);
    const x0 = -23.83, x1 = POOP_X - 0.12;
    this.floorPlanks(G, x0, x1, () => CABIN_FLOOR, (x) => innerHalf(x, 2.2, 0.2), MAT.VARNISH, { room, tint: [0.7, 0.62, 0.55] });
    this.deckhead(G, x0, x1, cabinCeil, (x, y) => innerHalf(x, y, 0.2), room, 0.92, MAT.BEAM);
    wellLining(G, OPENINGS.saloonSky, room, -21.35);
    this.sides(G, x0, x1, () => CABIN_FLOOR, cabinCeil, MAT.PANEL, room);
    this.bulkhead(G, x0 + 0.01, CABIN_FLOOR, cabinCeil(x0) + 0.12, MAT.PANEL, room, [-1.2, -0.12, 3.86]);
    G.cyl(V3(mastXAt('mizzen', CABIN_FLOOR), CABIN_FLOOR - 0.05, 0), V3(mastXAt('mizzen', cabinCeil(-20)), cabinCeil(-20) + 0.16, 0), MASTS.mizzen.r * 1.02, MASTS.mizzen.r * 1.01, 24, { mat: MAT.SPAR, room });
    this.bulkhead(G, x1, CABIN_FLOOR, cabinCeil(x1) + 0.12, MAT.PANEL, room, null);
    // officers' cabins either side, behind panelled partitions with louvred doors
    for (const s of [-1, 1]) {
      const z = s * 2.55;
      const doorsAt = s < 0 ? [-22.7] : [-22.7, -20.2, -17.6];
      let cur = x0 + 0.05;
      const wallSeg = (a, b, ya, yb) => G.box(b - a, yb - ya, 0.05, mT((a + b) / 2, (ya + yb) / 2, z), { mat: MAT.PANEL, room, bevel: 0.004 });
      const ceil = cabinCeil(-20) + 0.06;
      for (const dx of doorsAt) { wallSeg(cur, dx - 0.36, CABIN_FLOOR, ceil); wallSeg(dx - 0.36, dx + 0.36, CABIN_FLOOR + 1.82, ceil); cur = dx + 0.36; doorPanel(G, mAt(V3(dx, CABIN_FLOOR, z - s * 0.035), 0, s < 0 ? 0 : Math.PI), 0.66, 1.76, { room, louvres: true, swing: s < 0 ? 1.2 : dx < -21 ? 0.95 : dx < -19 ? 1.3 : 0.6 }); }
      const end = s < 0 ? -20.0 : x1;
      if (end > cur) wallSeg(cur, end, CABIN_FLOOR, ceil);
    }
    this.officersCabins();
    // dining table with fiddles, benches, and the swinging tray above it
    const tc = V3(-21.35, CABIN_FLOOR + 0.78, 0.2);
    G.box(2.1, 0.06, 0.98, mT(tc.x, tc.y - 0.03, tc.z), { mat: MAT.VARNISH, room });
    for (const dz of [-0.5, 0.5]) G.box(2.12, 0.055, 0.03, mT(tc.x, tc.y + 0.012, tc.z + dz), { mat: MAT.VARNISH, room });
    for (const dx of [-0.75, 0.75]) turnedPost(G, V3(tc.x + dx, CABIN_FLOOR, tc.z), 0.72, 0.09, MAT.VARNISH, { room });
    for (const dz of [-0.82, 0.82]) { G.box(2.0, 0.07, 0.32, mT(tc.x, CABIN_FLOOR + 0.46, tc.z + dz), { mat: MAT.VARNISH, room }); G.box(1.9, 0.055, 0.28, mT(tc.x, CABIN_FLOOR + 0.52, tc.z + dz), { mat: MAT.FABRIC, room, tint: [0.1, 0.016, 0.014] }); for (const dx of [-0.8, 0.8]) G.box(0.08, 0.44, 0.24, mT(tc.x + dx, CABIN_FLOOR + 0.22, tc.z + dz), { mat: MAT.VARNISH, room }); }
    for (let i = 0; i < 4; i++) {
      const px = tc.x - 0.75 + i * 0.5, pz = tc.z + (i % 2 ? 0.24 : -0.24);
      G.lathe([[0, 0.004], [0.095, 0.006], [0.13, 0.022], [0.135, 0.028], [0.1, 0.014], [0, 0.012]], 24, mT(px, tc.y, pz), { mat: MAT.PLAIN, tint: [0.62, 0.6, 0.53], p1: 0.18, room });
      G.lathe([[0, 0.002], [0.038, 0.004], [0.045, 0.085], [0.04, 0.085], [0.033, 0.012], [0, 0.012]], 16, mT(px + 0.17, tc.y, pz + 0.02), { mat: MAT.PLAIN, tint: [0.42, 0.45, 0.46], p1: 0.3, p2: 0.8, room });
    }
    {
      const t = new Geo();
      const drop = 0.62;
      t.box(1.15, 0.035, 0.4, mT(0, -drop, 0), { mat: MAT.VARNISH, room });
      for (const dz of [-0.2, 0.2]) t.box(1.17, 0.07, 0.025, mT(0, -drop + 0.035, dz), { mat: MAT.VARNISH, room });
      for (const dx of [-0.55, 0.55]) for (const dz of [-0.17, 0.17]) t.tube([V3(dx, -drop, dz), V3(dx * 0.88, 0, 0)], 0.0075, 6, { mat: MAT.BRASS, p1: 0.85, room });
      for (let i = 0; i < 5; i++) t.lathe([[0, 0], [0.03, 0], [0.036, 0.09], [0.03, 0.09], [0.026, 0.01], [0, 0.01]], 14, mT(-0.4 + i * 0.2, -drop + 0.018, (i % 2 ? 0.06 : -0.06)), { mat: MAT.PLAIN, tint: [0.32, 0.4, 0.38], p1: 0.06, p2: 0.5, room });
      t.lathe([[0, 0], [0.06, 0.004], [0.064, 0.16], [0.02, 0.21], [0.018, 0.27], [0, 0.27]], 16, mT(0.42, -drop + 0.018, 0), { mat: MAT.PLAIN, tint: [0.015, 0.05, 0.022], p1: 0.08, room });
      this.hanging(t.build(), V3(tc.x, cabinCeil(tc.x) - 0.0, tc.z), 2, { room });
    }
    // the companion ladder up to the poop
    stairs(G, -19.75, CABIN_FLOOR, -18.35, poopDeckY(-18.8, -1.8) - 0.1, -1.8, 0.78);
    for (let i = 0; i < G.count; i++) G.a[i * 4 + 1] = G.a[i * 4 + 1] || room;
    this.oilskin(V3(-17.0, CABIN_FLOOR + 1.72, -3.2), room, [0.12, 0.07, 0.016], Math.PI / 2);
  }

  galley() {
    const room = ROOM.GALLEY, G = this.geo(room);
    const { x0, x1, hz, h } = GALLEY_BOX;
    const fy = x => sheerY(x) + 0.155;
    const Y = fy(5);
    // brick-red tiled sole and the inner lining with its openings
    G.grid(22, 18, (i, j) => { const x = lerp(x0 + 0.06, x1 - 0.06, i / 22), z = lerp(-hz + 0.06, hz - 0.06, j / 18); return { p: V3(x, fy(x) + 0.012, z), u: x, v: z, a: [1, 0] }; }, { mat: MAT.HOLDWOOD, room, flip: true });
    const inner = hz - 0.065;
    const wall = (side, ops) => {
      const z = side * inner;
      const seg = (a, b, v0, v1) => { if (b - a > 0.02 && v1 - v0 > 0.02) G.grid(2, 2, (i, j) => { const x = lerp(a, b, i / 2); return { p: V3(x, fy(x) + lerp(v0, v1, j / 2), z), u: x, v: lerp(v0, v1, j / 2), a: [1, 0] }; }, { mat: MAT.BEAM, room, flip: side > 0 }); };
      let cur = x0 + 0.06;
      for (const o of ops) { seg(cur, o.a - 0.02, 0, h - 0.06); seg(o.a - 0.02, o.b + 0.02, 0, o.v0 - 0.02); seg(o.a - 0.02, o.b + 0.02, o.v1 + 0.02, h - 0.06); cur = o.b + 0.02; }
      seg(cur, x1 - 0.06, 0, h - 0.06);
    };
    wall(1, [{ a: 3.0, b: 3.55, v0: 1.0, v1: 1.5 }, { a: 4.7, b: 5.25, v0: 1.0, v1: 1.5 }, { a: 6.35, b: 6.9, v0: 1.0, v1: 1.5 }]);
    wall(-1, [{ a: 2.75, b: 3.55, v0: 0.07, v1: 1.77 }, { a: 4.7, b: 5.25, v0: 1.0, v1: 1.5 }, { a: 6.35, b: 6.9, v0: 1.0, v1: 1.5 }]);
    for (const x of [x0 + 0.065, x1 - 0.065]) G.box(0.01, h - 0.08, 2 * inner, mT(x, fy(x) + (h - 0.08) / 2, 0), { mat: MAT.BEAM, room });
    for (let x = x0 + 0.55; x < x1; x += 1.05) G.box(0.11, 0.12, 2 * inner, mT(x, fy(x) + h - 0.05, 0), { mat: MAT.BEAM, room });
    // the iron galley range with its firebox, oven and rail
    const sx = 6.9, sz = 0.05;
    G.box(0.95, 0.78, 1.55, mT(sx, Y + 0.39, sz), { mat: MAT.IRON, room, bevel: 0.03 });
    G.box(1.06, 0.05, 1.68, mT(sx, Y + 0.805, sz), { mat: MAT.IRON, room });
    const face = sx - 0.48;
    for (const [dz, w, hh, yy] of [[-0.45, 0.44, 0.34, 0.45], [0.45, 0.44, 0.34, 0.45], [0, 0.34, 0.2, 0.24]]) {
      G.box(0.03, hh, w, mT(face - 0.008, Y + yy, sz + dz), { mat: MAT.IRON, room });
      G.add(new THREE.TorusGeometry(0.02, 0.007, 6, 14), mAt(V3(face - 0.035, Y + yy + 0.02, sz + dz + w * 0.3), 0, Math.PI / 2), { mat: MAT.BRASS, p1: 0.7, room });
    }
    // the glowing mouth of the firebox behind its bars
    G.add(new THREE.PlaneGeometry(0.34, 0.17), mAt(V3(face - 0.029, Y + 0.47, sz), 0, -Math.PI / 2), { mat: MAT.LAMPGLASS, p1: EMIT.STOVE, room });
    for (let k = -3; k <= 3; k++) G.box(0.018, 0.18, 0.016, mT(face - 0.038, Y + 0.47, sz + k * 0.052), { mat: MAT.IRON, room });
    for (let k = 0; k < 14; k++) G.add(new THREE.IcosahedronGeometry(0.03, 0), mT(face - 0.03, Y + 0.395 + ihash(k) * 0.03, sz - 0.15 + ihash(k + 9) * 0.3), { mat: MAT.LAMPGLASS, p1: EMIT.STOVE, room });
    G.tube([V3(face - 0.1, Y + 0.84, sz - 0.86), V3(face - 0.1, Y + 0.84, sz + 0.86)], 0.017, 8, { mat: MAT.BRASS, p1: 0.9, room });
    for (const dz of [-0.84, 0, 0.84]) G.cyl(V3(face + 0.02, Y + 0.81, sz + dz), V3(face - 0.1, Y + 0.84, sz + dz), 0.012, 0.012, 6, { mat: MAT.IRON, room });
    G.cyl(V3(6.7, Y + 0.83, 0.95), V3(6.7, Y + h, 0.95), 0.11, 0.1, 14, { mat: MAT.IRON, room });
    // pots, and the kettle whose spout steams
    const pot = (px, pz, r, hh, copper) => {
      G.lathe([[0, 0], [r * 0.93, 0], [r, 0.03], [r, hh], [r * 1.07, hh + 0.012], [r * 0.92, hh + 0.02], [r * 0.25, hh + 0.055], [0, hh + 0.06]], 26, mT(px, Y + 0.832, pz), copper ? { mat: MAT.PLAIN, tint: [0.55, 0.22, 0.11], p1: 0.32, p2: 0.9, room } : { mat: MAT.IRON, room });
      G.add(new THREE.SphereGeometry(0.028, 10, 8), mT(px, Y + 0.832 + hh + 0.07, pz), { mat: MAT.BRASS, p1: 0.6, room });
      for (const s of [-1, 1]) G.add(new THREE.TorusGeometry(0.04, 0.009, 6, 16), mAt(V3(px, Y + 0.832 + hh * 0.75, pz + s * (r + 0.03)), Math.PI / 2), { mat: MAT.IRON, room });
    };
    pot(6.75, -0.48, 0.2, 0.26, true); pot(7.08, 0.38, 0.15, 0.18, false);
    const k = V3(6.68, Y + 0.832, 0.22);
    G.lathe([[0, 0], [0.12, 0], [0.145, 0.05], [0.13, 0.14], [0.07, 0.185], [0.03, 0.195], [0.03, 0.215], [0, 0.22]], 24, mT(k.x, k.y, k.z), { mat: MAT.PLAIN, tint: [0.5, 0.2, 0.1], p1: 0.25, p2: 0.95, room });
    G.tube(spline([V3(k.x - 0.11, k.y + 0.07, k.z), V3(k.x - 0.2, k.y + 0.12, k.z), V3(k.x - 0.235, k.y + 0.2, k.z)], 12), t => lerp(0.03, 0.013, t), 10, { mat: MAT.PLAIN, tint: [0.5, 0.2, 0.1], p1: 0.25, p2: 0.95, room });
    const handle = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; handle.push(V3(k.x, k.y + 0.17 + Math.sin(a) * 0.12, k.z + Math.cos(a) * 0.1)); }
    G.tube(handle, 0.012, 6, { mat: MAT.IRON, room });
    this.kettleSpout = V3(k.x - 0.25, k.y + 0.23, k.z);
    // pans and ladles swaying from the overhead rack
    G.tube([V3(4.75, Y + h - 0.2, 0.55), V3(6.15, Y + h - 0.2, 0.55)], 0.016, 8, { mat: MAT.IRON, room });
    for (let i = 0; i < 6; i++) {
      const P = new Geo(), px = 4.82 + i * 0.25, len = 0.12 + (i % 3) * 0.05;
      P.add(new THREE.TorusGeometry(0.022, 0.006, 6, 12), mAt(V3(0, -0.02, 0), 0, Math.PI / 2), { mat: MAT.IRON, room });
      P.tube([V3(0, -0.04, 0), V3(0, -len - 0.08, 0)], 0.011, 6, { mat: MAT.IRON, room });
      if (i % 3 === 2) P.lathe([[0, 0], [0.05, 0.008], [0.062, 0.05], [0.056, 0.05], [0.045, 0.016], [0, 0.008]], 18, mT(0, -len - 0.13, 0), { mat: MAT.IRON, room });
      else P.lathe([[0, 0], [0.095 - i * 0.006, 0], [0.115 - i * 0.006, 0.055], [0.105 - i * 0.006, 0.055], [0.09 - i * 0.006, 0.01], [0, 0.01]], 22, mAt(V3(0, -len - 0.18, 0), 0, 0, Math.PI / 2), i % 2 ? { mat: MAT.PLAIN, tint: [0.5, 0.2, 0.1], p1: 0.3, p2: 0.9, room } : { mat: MAT.IRON, room });
      this.hanging(P.build(), V3(px, Y + h - 0.2, 0.55), 1, { room });
    }
    // dresser with plates, a work table with bread, and a water breaker
    for (let s = 0; s < 2; s++) { const yy = Y + 1.05 + s * 0.34; G.box(1.5, 0.03, 0.2, mT(4.4, yy, inner - 0.11), { mat: MAT.CRATE, room }); G.tube([V3(3.7, yy + 0.08, inner - 0.21), V3(5.1, yy + 0.08, inner - 0.21)], 0.01, 6, { mat: MAT.VARNISH, room }); for (let i = 0; i < 7; i++) G.add(new THREE.CylinderGeometry(0.1, 0.085, 0.016, 22), mAt(V3(3.82 + i * 0.19, yy + 0.12, inner - 0.05), Math.PI / 2 - 0.15), { mat: MAT.PLAIN, tint: [0.62, 0.6, 0.52], p1: 0.22, room }); }
    G.box(1.35, 0.06, 0.62, mT(4.35, Y + 0.84, inner - 0.36), { mat: MAT.CRATE, room });
    for (const dx of [-0.6, 0.6]) G.box(0.08, 0.82, 0.5, mT(4.35 + dx, Y + 0.41, inner - 0.36), { mat: MAT.CRATE, room });
    G.add(new THREE.SphereGeometry(0.12, 18, 12), new THREE.Matrix4().compose(V3(4.05, Y + 0.93, inner - 0.36), new THREE.Quaternion(), V3(1.5, 0.62, 0.9)), { mat: MAT.BURLAP, room, tint: [1.5, 1.05, 0.7] });
    G.tube([V3(4.45, Y + 0.885, inner - 0.5), V3(4.75, Y + 0.885, inner - 0.42)], 0.011, 6, { mat: MAT.IRON, room });
    caskGeo(G, V3(2.82, Y, 1.62), 0.82, 0.31, 0.26, { room, seed: 5 });
    bucketGeo(G, V3(5.85, Y, -1.55), [0.18, 0.11, 0.05], { room });
    for (let i = 0; i < 22; i++) { const a = V3(6.5 + ihash(i) * 0.5, Y + 0.06 + (i % 4) * 0.075, -1.62 + ihash(i + 3) * 0.1 + (i % 4) * 0.03); G.cyl(a, a.clone().add(V3(0.05 * (ihash(i + 7) - 0.5), 0, 0.36)), 0.037, 0.034, 8, { mat: MAT.SPAR, room }); }
  }

  focsle() {
    const room = ROOM.FOCSLE, G = this.geo(room);
    const x0 = FOCS_X + 0.14, x1 = 28.75;
    // floor with the scuttle down to the hold
    G.grid(60, 30, (i, j) => { const x = lerp(x0, x1, i / 60), t = j / 30 * 2 - 1, y = focsFloor(x), z = t * innerHalf(x, y + 0.2, 0.2); return { p: V3(x, y, z), u: x, v: z, a: [0, 1] }; }, { mat: MAT.HOLDWOOD, room, flip: true });
    {
      const [hx0, hx1, hz0, hz1] = OPENINGS.focsFloor;
      coaming(G, OPENINGS.focsFloor, (x) => focsFloor(x), 0.1, 0.07, MAT.CRATE);
      for (let i = G.count - 1; i >= 0 && G.a[i * 4 + 1] === 0; i--) G.a[i * 4 + 1] = room;
      for (const z of [hz0 + 0.1, hz1 - 0.1]) G.tube([V3(hx1 - 0.05, focsFloor(hx1) + 0.05, z), V3(hx0 - 0.55, HOLD_FLOOR + 1.0, z)], 0.035, 8, { mat: MAT.VARNISH, room });
      for (let k = 1; k < 14; k++) { const t = k / 15; const x = lerp(hx1 - 0.05, hx0 - 0.55, t), y = lerp(focsFloor(hx1) + 0.05, HOLD_FLOOR + 1.0, t); G.box(0.14, 0.03, hz1 - hz0 - 0.2, mT(x, y, (hz0 + hz1) / 2), { mat: MAT.CRATE, room }); }
    }
    this.deckhead(G, x0, x1, focsCeil, (x, y) => innerHalf(x, y, 0.2), room, 0.85, MAT.BEAM);
    this.sides(G, x0, x1, focsFloor, focsCeil, MAT.HOLDWOOD, room, 0.26);
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.85) for (const s of [-1, 1]) {
      const rib = []; for (let i = 0; i <= 8; i++) { const y = lerp(focsFloor(x), focsCeil(x), i / 8); rib.push(V3(x, y, s * (innerHalf(x, y, 0.26) - 0.05))); }
      sweepRect(G, rib, 0.13, 0.11, { mat: MAT.BLACKWOOD, room });
    }
    this.bulkhead(G, x0, focsFloor(x0), focsCeil(x0) + 0.1, MAT.HOLDWOOD, room, null);
    this.bulkhead(G, x1, focsFloor(x1), focsCeil(x1) + 0.1, MAT.HOLDWOOD, room, null);
    // sea chests along the sides and boots beside them
    for (let i = 0; i < 6; i++) {
      const x = 22.9 + i * 0.9, s = i % 2 ? 1 : -1;
      const y = focsFloor(x), z = s * (innerHalf(x, y + 0.3, 0.26) - 0.34);
      G.box(0.74, 0.36, 0.42, mAt(V3(x, y + 0.19, z), 0, (ihash(i) - 0.5) * 0.2), { mat: MAT.CRATE, room, tint: [0.55 + ihash(i + 4) * 0.5, 0.55, 0.5] });
      for (const dx of [-0.28, 0.28]) G.box(0.045, 0.39, 0.44, mAt(V3(x + dx, y + 0.19, z), 0, (ihash(i) - 0.5) * 0.2), { mat: MAT.IRON, room });
      G.tube([V3(x - 0.14, y + 0.31, z - s * 0.23), V3(x, y + 0.24, z - s * 0.25), V3(x + 0.14, y + 0.31, z - s * 0.23)], 0.016, 6, { mat: MAT.HEMP, room });
      for (const dz of [0, 0.16]) { G.tube(spline([V3(x + 0.5, y + 0.34, z + dz - 0.08), V3(x + 0.5, y + 0.09, z + dz - 0.08), V3(x + 0.62, y + 0.05, z + dz - 0.08)], 10), 0.058, 10, { mat: MAT.LEATHER, room, tint: [0.03, 0.019, 0.01] }); }
    }
    // the mess table and a tin kid
    G.box(1.15, 0.055, 0.5, mT(27.4, focsFloor(27.4) + 0.72, 0.15), { mat: MAT.CRATE, room });
    turnedPost(G, V3(27.4, focsFloor(27.4), 0.15), 0.7, 0.07, MAT.VARNISH, { room });
    G.lathe([[0, 0], [0.17, 0], [0.2, 0.15], [0.19, 0.15], [0.16, 0.015], [0, 0.015]], 20, mT(27.3, focsFloor(27.4) + 0.75, 0.15), { mat: MAT.PLAIN, tint: [0.34, 0.34, 0.33], p1: 0.38, p2: 0.85, room });
    for (let i = 0; i < 4; i++) G.lathe([[0, 0], [0.04, 0], [0.043, 0.09], [0.037, 0.09], [0.034, 0.01], [0, 0.01]], 14, mT(27.65 + (i % 2) * 0.1, focsFloor(27.4) + 0.75, -0.02 + i * 0.1), { mat: MAT.PLAIN, tint: [0.3, 0.3, 0.29], p1: 0.4, p2: 0.8, room });
    // hammocks slung in rows
    this.hammockSlots = [];
    let n = 0;
    for (const [hx, hzc] of [[23.85, 0.5], [23.95, 1.32], [24.15, 2.14], [23.75, -2.22], [26.0, 0.45], [26.1, 1.28], [25.95, -2.0]]) {
      const hookY = focsCeil(hx) - 0.12;
      const H = this.hammockGeo(n);
      const half = innerHalf(hx, hookY - 0.4, 0.3);
      const z = clamp(hzc, -(half - 0.32), half - 0.32);
      this.hanging(H, V3(hx, hookY, z), 3, { room, pitchK: 0.15, rollK: 1.15, limit: 0.5 });
      for (const e of [-1.18, 1.18]) G.add(new THREE.TorusGeometry(0.04, 0.01, 6, 14), mAt(V3(hx + e, hookY + 0.03, z), 0, Math.PI / 2), { mat: MAT.IRON, room });
      this.hammockSlots.push({ x: hx, y: hookY, z });
      n++;
    }
    for (const [x, z, tint, face] of [[x1 - 0.16, -0.75, [0.14, 0.082, 0.018], -Math.PI / 2], [x1 - 0.16, 0.05, [0.022, 0.024, 0.02], -Math.PI / 2], [x1 - 0.16, 0.85, [0.1, 0.06, 0.016], -Math.PI / 2], [x0 + 0.14, -2.35, [0.14, 0.082, 0.018], Math.PI / 2], [x0 + 0.14, 2.3, [0.022, 0.024, 0.02], Math.PI / 2]]) this.oilskin(V3(x, focsFloor(x) + 1.68, z), room, tint, face);
  }

  // canvas hammock with its clews, left unmade: rumpled blanket, dented pillow
  hammockGeo(seed) {
    const G = new Geo(), room = ROOM.FOCSLE;
    const L = 1.78, drop = 0.72;
    const rnd = mulberry32(seed * 91 + 5);
    const bulk = 0.03 + rnd() * 0.05;
    const sag = u => drop + (0.17 + bulk * 0.6) * Math.sin(Math.PI * u);
    const wAt = u => 0.07 + 0.23 * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03, 0, 1)), 0.5);
    const lie = (u, v) => V3((u - 0.5) * L, -sag(u) + 0.125 * v * v * (0.4 + 0.6 * Math.sin(Math.PI * u)) + 0.008 * Math.sin(u * 37 + v * 9) + 0.012 * vnoise2(u * 9, v * 3 + seed, 3), v * wAt(u) * (1 - 0.18 * v * v));
    G.grid(34, 16, (i, j) => { const u = i / 34, v = j / 16 * 2 - 1; return { p: lie(u, v), u: u * L, v: v * 0.45 }; }, { mat: MAT.CANVAS, room, tint: [0.62, 0.6, 0.55] });
    for (const e of [-1, 1]) for (let k = -3; k <= 3; k++) G.tube([V3(e * L / 2, -sag(e > 0 ? 1 : 0) + 0.02, k * 0.03), V3(e * 1.18, -0.02, 0)], 0.0065, 5, { mat: MAT.HEMP, room });
    // a blanket thrown back, heaped at one end and trailing over the side
    const style = seed % 3;
    const tint = [[0.092, 0.08, 0.064], [0.17, 0.045, 0.03], [0.06, 0.07, 0.085]][(seed * 7) % 3];
    const side = rnd() > 0.5 ? 1 : -1;
    const u0 = style === 0 ? 0.42 : 0.24, u1 = style === 2 ? 0.7 : 0.86;
    G.grid(34, 22, (i, j) => {
      const u = lerp(u0, u1, i / 34), v = j / 22 * 2 - 1;
      const heap = Math.exp(-(((u - lerp(u0, u1, 0.72)) / 0.12) ** 2)) * (1 - v * v * 0.5);
      const p = lie(u, clamp(v * 1.12, -1, 1));
      p.y += 0.03 + heap * (0.07 + bulk) + 0.035 * vnoise2(u * 17 + seed, v * 5, 7) + 0.018 * vnoise2(u * 43, v * 11 + seed, 9);
      const over = Math.max(0, v * side - 0.55) / 0.45;
      if (over > 0 && style !== 0) {
        const drip = over * (0.28 + 0.2 * Math.sin(u * 9 + seed)) * Math.sin(Math.PI * i / 34);
        p.y -= drip * drip * 1.5; p.z += side * (over * 0.09 + 0.02 * Math.sin(u * 31 + v * 7));
      }
      return { p, u: u * 1.8, v: v * 0.6 };
    }, { mat: MAT.FABRIC, room, tint });
    // pillow with the dent of a head still in it
    const pu = 0.15;
    G.grid(14, 12, (i, j) => {
      const a = i / 14 * 2 - 1, b = j / 12 * 2 - 1;
      const r = Math.max(0, 1 - Math.pow(Math.abs(a), 3)) * Math.max(0, 1 - Math.pow(Math.abs(b), 3));
      const dent = Math.exp(-(a * a * 5 + b * b * 7)) * 0.04;
      const base = lie(pu + a * 0.085, b * 0.6);
      return { p: V3(base.x, base.y + 0.025 + Math.sqrt(r) * 0.075 - dent, base.z), u: a * 0.2, v: b * 0.2 };
    }, { mat: MAT.FABRIC, room, tint: [0.46, 0.43, 0.35] });
    // clothes slung over the lashings
    if (style === 1) G.grid(10, 12, (i, j) => { const a = i / 10 * 2 - 1, t = j / 12; const hang = Math.abs(t - 0.5) * 2; return { p: V3(0.93 + a * 0.13 + 0.012 * Math.sin(t * 19), -0.36 - hang * (0.24 + 0.05 * Math.sin(a * 5)) , (t - 0.5) * 0.2 + 0.02 * Math.sin(a * 9 + t * 7)), u: a * 0.2, v: t * 0.5 }; }, { mat: MAT.CLOTH, room, tint: [0.02, 0.035, 0.065] });
    return G.build();
  }

  hold() {
    const room = ROOM.HOLD, G = this.geo(room);
    const x0 = -15.75, x1 = 23.4;
    for (const m of ['fore', 'main']) { const M = MASTS[m]; G.cyl(V3(mastXAt(m, HOLD_FLOOR), HOLD_FLOOR - 0.1, 0), V3(mastXAt(m, holdCeil(M.x0)), holdCeil(M.x0) + 0.14, 0), M.r * 1.02, M.r * 1.01, 24, { mat: MAT.HOLDWOOD, room }); for (const y of [HOLD_FLOOR + 0.35, holdCeil(M.x0) - 0.25]) G.add(new THREE.TorusGeometry(M.r * 1.04, 0.03, 8, 28), mAt(V3(mastXAt(m, y), y, 0), Math.PI / 2), { mat: MAT.IRON, room }); }
    {
      const a = V3(-8.55, HOLD_FLOOR + 0.02, 0), b = V3(-5.62, mainDeckY(-5.62, 0.55) + 0.3, 0);
      for (const z of [0.28, 0.86]) G.tube([V3(a.x, a.y, z), V3(b.x, b.y, z)], 0.045, 8, { mat: MAT.VARNISH, room });
      for (let k = 1; k < 22; k++) { const u = k / 22; G.box(0.16, 0.032, 0.58, mT(lerp(a.x, b.x, u), lerp(a.y, b.y, u), 0.57), { mat: MAT.CRATE, room }); }
    }
    // planked floor with an open well over the bilge
    const floorHalf = x => innerHalf(x, HOLD_FLOOR + 0.1, 0.18);
    for (const [a, b] of [[x0, -5.6], [-1.9, 20.9]]) this.floorPlanks(G, a, b, () => HOLD_FLOOR, floorHalf, MAT.HOLDWOOD, { room });
    for (const s of [-1, 1]) G.grid(8, 8, (i, j) => { const x = lerp(-5.6, -1.9, i / 8), hw = floorHalf(x), z = s * lerp(1.1, hw, j / 8); return { p: V3(x, HOLD_FLOOR, z), u: x, v: z }; }, { mat: MAT.HOLDWOOD, room, flip: s > 0 });
    for (let x = -5.45; x < -1.9; x += 0.42) G.box(0.09, 0.07, 2.2, mT(x, HOLD_FLOOR - 0.02, 0), { mat: MAT.HOLDWOOD, room });
    G.grid(10, 8, (i, j) => { const x = lerp(-5.7, -1.8, i / 10), z = lerp(-1.15, 1.15, j / 8); return { p: V3(x, HOLD_FLOOR - 0.52, z), u: x, v: z }; }, { mat: MAT.HOLDWOOD, room, flip: true });
    this.bilge = { x: -3.75, y: HOLD_FLOOR - 0.24, z: 0, w: 3.8, d: 2.2 };
    this.sides(G, x0, x1, x => HOLD_FLOOR, holdCeil, MAT.HOLDWOOD, room, 0.3);
    // frames standing inside the ceiling planking, and stringers
    for (let x = x0 + 0.6; x < x1 - 0.2; x += 0.98) for (const s of [-1, 1]) {
      const rib = []; for (let i = 0; i <= 16; i++) { const y = lerp(HOLD_FLOOR, holdCeil(x), i / 16); rib.push(V3(x, y, s * (innerHalf(x, y, 0.3) - 0.07))); }
      sweepRect(G, rib, 0.2, 0.15, { mat: MAT.HOLDWOOD, room });
    }
    for (const yy of [-2.7, -0.9, 0.55]) for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 50; i++) { const x = lerp(x0, 19.8, i / 50); pts.push(V3(x, yy, s * (innerHalf(x, yy, 0.3) - 0.17))); } sweepRect(G, pts, 0.11, 0.19, { mat: MAT.HOLDWOOD, room }); }
    this.deckhead(G, x0, FOCS_X - 0.25, holdCeil, (x, y) => innerHalf(x, y, 0.22), room, 1.38, MAT.HOLDWOOD);
    for (let x = x0 + 0.35; x < FOCS_X - 0.4; x += 2.76) {
      if (Math.abs(x - MASTS.main.x0) < 1.0 || Math.abs(x - MASTS.fore.x0) < 1.0 || Math.abs(x + 7.1) < 1.8) continue;
      G.box(0.2, holdCeil(x) - HOLD_FLOOR - 0.12, 0.2, mT(x, (holdCeil(x) + HOLD_FLOOR) / 2 - 0.06, 0), { mat: MAT.HOLDWOOD, room, bevel: 0.04 });
    }
    // deck prisms seen from below: thick glass pyramids hanging in the planking
    for (const [x, z] of DECK_PRISMS) if (x < 18) {
      G.lathe([[0.001, -0.2], [0.07, -0.06], [0.092, -0.02], [0.092, 0.03]], 6, mT(x, holdCeil(x) + 0.1, z), { mat: MAT.LAMPGLASS, p1: EMIT.PRISM, room });
      G.add(new THREE.TorusGeometry(0.11, 0.022, 6, 6), mAt(V3(x, holdCeil(x) + 0.09, z), Math.PI / 2), { mat: MAT.IRON, room });
    }
    this.bulkhead(G, x0, HOLD_FLOOR, holdCeil(x0) + 0.12, MAT.HOLDWOOD, room, null);
    this.bulkhead(G, x1, HOLD_FLOOR, 1.9, MAT.HOLDWOOD, room, null);
    // ---- cargo: casks bung-up in chocked tiers, crates, bales and sacks ----
    const rnd = mulberry32(4411);
    const caskRow = (xa, xb, z, y, r, tier) => {
      for (let x = xa; x <= xb; x += 1.28) {
        const hw = innerHalf(x, y + 0.2, 0.55);
        if (Math.abs(z) > hw - r) continue;
        const m = new THREE.Matrix4().compose(V3(x - 0.58, y + r, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * TAU, 0, -Math.PI / 2)), V3(1, 1, 1));
        caskGeo(G, null, 1.16, r, r * 0.82, { m, room, seed: x * 7 + z, tint: [0.8 + rnd() * 0.5, 0.8 + rnd() * 0.4, 0.8] });
        for (const dx of [-0.32, 0.32]) for (const dz of [-1, 1]) G.prism([V3(x + dx - 0.09, y + 0.01, z + dz * r * 0.99), V3(x + dx - 0.09, y + 0.01, z + dz * r * 0.55), V3(x + dx - 0.09, y + 0.17, z + dz * r * 0.7)], V3(0.18, 0, 0), { mat: MAT.CRATE, room });
      }
    };
    for (const z of [-2.55, -1.65, -0.75, 0.75, 1.65, 2.55]) caskRow(0.9, 13.4, z, HOLD_FLOOR + 0.07, 0.43, 0);
    for (const z of [-2.1, -1.2, 1.2, 2.1]) caskRow(1.5, 12.4, z, HOLD_FLOOR + 0.78, 0.40, 1);
    for (const z of [1.7, 2.6, 3.5]) caskRow(-14.9, -9.6, z, HOLD_FLOOR + 0.07, 0.43, 0);
    for (const z of [2.15, 3.05]) caskRow(-14.3, -10.2, z, HOLD_FLOOR + 0.78, 0.40, 1);
    caskRow(-14.9, -9.6, 3.3, -2.55, 0.4, 2);
    // lashings over the casks
    for (let x = 1.4; x < 13; x += 2.56) lashing(G, [V3(x, HOLD_FLOOR + 0.4, -innerHalf(x, -3.6, 0.4)), V3(x, -2.55, -2.1), V3(x, -2.5, -1.2), V3(x, -3.0, -0.4), V3(x, -3.05, 0.4), V3(x, -2.5, 1.2), V3(x, -2.55, 2.1), V3(x, HOLD_FLOOR + 0.4, innerHalf(x, -3.6, 0.4))], 0.028);
    // crates stacked to port and forward
    const crate = (x, y, z, sx, sy, sz, ry) => {
      const m = mAt(V3(x, y + sy / 2, z), 0, ry);
      G.box(sx, sy, sz, m, { mat: MAT.CRATE, room, seed: x + z, tint: [0.8 + rnd() * 0.45, 0.85, 0.82], p2: 0 });
      for (const dy of [-sy / 2 + 0.05, sy / 2 - 0.05]) for (const s of [-1, 1]) { G.box(sx + 0.02, 0.07, 0.025, m.clone().multiply(mT(0, dy, s * (sz / 2 + 0.008))), { mat: MAT.CRATE, room, tint: [0.6, 0.6, 0.6] }); G.box(0.025, 0.07, sz + 0.02, m.clone().multiply(mT(s * (sx / 2 + 0.008), dy, 0)), { mat: MAT.CRATE, room, tint: [0.6, 0.6, 0.6] }); }
      for (const dx of [-sx / 2 + 0.05, sx / 2 - 0.05]) for (const s of [-1, 1]) G.box(0.07, sy, 0.025, m.clone().multiply(mT(dx, 0, s * (sz / 2 + 0.009))), { mat: MAT.CRATE, room, tint: [0.6, 0.6, 0.6] });
    };
    for (let i = 0; i < 7; i++) { const x = -14.6 + i * 1.12; crate(x, HOLD_FLOOR, -2.55 + rnd() * 0.15, 1.0, 0.82, 0.95, (rnd() - 0.5) * 0.1); if (i % 3 !== 1) crate(x + 0.1, HOLD_FLOOR + 0.83, -2.65, 0.9, 0.7, 0.85, (rnd() - 0.5) * 0.18); if (i % 2 === 0) crate(x, HOLD_FLOOR + 0.0, -3.65, 0.95, 0.95, 0.8, 0); }
    for (let i = 0; i < 5; i++) crate(14.8 + i * 0.95, HOLD_FLOOR + 0.02, 1.35 - i * 0.12, 0.85, 0.75, 0.85, (rnd() - 0.5) * 0.25);
    for (let i = 0; i < 3; i++) crate(15.1 + i * 1.05, HOLD_FLOOR + 0.79, 1.3 - i * 0.15, 0.8, 0.62, 0.78, (rnd() - 0.5) * 0.35);
    // pressed bales, cross-corded
    const bale = (x, y, z, ry) => {
      const sx = 1.15, sy = 0.62, sz = 0.78;
      const m = mAt(V3(x, y + sy / 2, z), (rnd() - 0.5) * 0.08, ry, (rnd() - 0.5) * 0.08);
      G.add(new THREE.BoxGeometry(sx, sy, sz, 10, 6, 8).translate(0, 0, 0), m, { mat: MAT.BURLAP, room, uvScale: [1.1, 0.8], tint: [0.9 + rnd() * 0.35, 0.95, 0.9] });
      for (const dx of [-0.36, 0, 0.36]) { const loop = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => V3(dx, a * (sy / 2 + 0.012), b * (sz / 2 + 0.012)).applyMatrix4(m)); G.tube(loop, 0.014, 5, { mat: MAT.HEMP, room }); }
    };
    for (let i = 0; i < 8; i++) { const x = -0.2 + i * 1.35; bale(x + 1.0, HOLD_FLOOR + 0.02, 3.55 - Math.max(0, i - 5) * 0.2, (rnd() - 0.5) * 0.2); if (i % 2) bale(x + 1.0, HOLD_FLOOR + 0.66, 3.45, (rnd() - 0.5) * 0.3); bale(x + 1.1, HOLD_FLOOR + 0.02, -3.55 + Math.max(0, i - 5) * 0.2, (rnd() - 0.5) * 0.2); }
    for (let i = 0; i < 4; i++) bale(-8.9 + (i % 2) * 0.9, HOLD_FLOOR + 0.02 + Math.floor(i / 2) * 0.62, -2.6, (rnd() - 0.5) * 0.4);
    // sacks slumped against the bulkhead and dunnage strewn between the tiers
    for (let i = 0; i < 12; i++) G.add(new THREE.SphereGeometry(0.34, 18, 12), new THREE.Matrix4().compose(V3(-15.2 + rnd() * 0.5, HOLD_FLOOR + 0.2 + Math.floor(i / 4) * 0.3, -1.4 + (i % 4) * 0.72), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.4, rnd() * 3, rnd() * 0.4)), V3(0.85, 0.62, 1.1)), { mat: MAT.BURLAP, room, tint: [1.05, 1, 0.9] });
    for (let i = 0; i < 60; i++) { const x = -8 + rnd() * 27, z = (rnd() - 0.5) * 5.2; if (x > -5.8 && x < -1.7 && Math.abs(z) < 1.3) continue; G.box(0.5 + rnd() * 0.7, 0.035, 0.09, mAt(V3(x, HOLD_FLOOR + 0.025 + rnd() * 0.02, z), 0, rnd() * 3.1), { mat: MAT.HOLDWOOD, room }); }
    // the pump well: two bored trunks from the bilge to the pumps on deck
    for (const z of [-0.95, 0.95]) {
      G.cyl(V3(-2.45, HOLD_FLOOR - 0.45, z), V3(-2.45, holdCeil(-2.45) + 0.1, z), 0.16, 0.15, 20, { mat: MAT.SPAR, room });
      for (let y = HOLD_FLOOR + 0.3; y < 1.5; y += 1.05) G.add(new THREE.TorusGeometry(0.168, 0.018, 6, 24), mAt(V3(-2.45, y, z), Math.PI / 2), { mat: MAT.IRON, room });
    }
    for (const x of [-2.95, -1.95]) for (const z of [-1.35, 1.35]) G.box(0.1, 1.7, 0.1, mT(x, HOLD_FLOOR + 0.85, z), { mat: MAT.CRATE, room });
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) G.box(1.1, 0.14, 0.045, mT(-2.45, HOLD_FLOOR + 0.2 + k * 0.23, s * 1.35), { mat: MAT.CRATE, room });
    // loose rope ends hanging from the beams
    for (const [x, z, len] of [[-9.4, -1.9, 1.6], [3.1, 2.0, 1.25], [10.9, -2.25, 1.9], [16.6, -1.2, 1.1], [-12.6, 1.0, 1.4]]) {
      const L = new Geo();
      const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(V3(0.05 * Math.sin(t * 5), -t * len, 0.05 * Math.sin(t * 7 + 1) * t)); }
      L.tube(pts, 0.022, 7, { mat: MAT.HEMP, room });
      L.add(new THREE.TorusGeometry(0.055, 0.018, 6, 14), mT(0, -len, 0), { mat: MAT.HEMP, room });
      this.hanging(L.build(), V3(x, holdCeil(x) - 0.08, z), 1, { room });
    }
  }

  // swing everything with the ship's motion; liquids stay level in the world
  update(S, m, t, W) {
    const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), one = V3(1, 1, 1);
    for (const h of this.swing) {
      const down = pendDir(m, h.cls, h.phase, t);
      let roll = Math.atan2(down.z, -down.y) * h.rollK, pitch = Math.atan2(down.x, -down.y) * h.pitchK;
      roll = clamp(roll, -h.limit, h.limit); pitch = clamp(pitch, -h.limit, h.limit);
      q.setFromEuler(new THREE.Euler(-roll, 0, pitch, 'XZY'));
      if (h.yaw !== undefined) { qy.setFromAxisAngle(V3(0, 1, 0), h.yaw); q.multiply(qy); }
      h.mesh.matrix.compose(h.pivot, q, one);
    }
    for (const l of this.liquids) {
      const down = pendDir(m, l.cls, l.phase, t);
      const up = down.clone().negate();
      q.setFromUnitVectors(V3(0, 1, 0), up);
      l.mesh.matrix.compose(l.center, q, one);
    }
  }
}
