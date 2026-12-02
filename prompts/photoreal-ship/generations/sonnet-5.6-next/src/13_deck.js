// ---------------------------------------------------------------------------
// Decks and deck structures: planking with real openings, inner bulwarks,
// the breaks of the poop and fo'c'sle, rails, skylights, hatches, deckhouse
// and boats.
// ---------------------------------------------------------------------------
const OPENINGS = {
  mainHatch: [-8.7, -5.5, -1.45, 1.45],
  foreHatch: [8.6, 10.0, -0.75, 0.75],
  companion: [-19.55, -18.15, -2.35, -1.25],
  cabinSky: [-27.35, -25.45, -0.85, 0.85],
  saloonSky: [-22.35, -20.95, -0.62, 0.62],
  focsComp: [21.35, 22.45, 0.35, 1.35],
  focsFloor: [21.15, 22.35, -1.35, -0.35],
};
const DECK_PRISMS = [[-12.4, 2.0], [-12.0, -2.1], [-3.6, 2.7], [0.6, -2.75], [11.8, 2.2], [13.3, -2.0], [18.3, 0.9]];
const PRISM_HALF = 0.085;
const ROOF_PRISMS = [];

function setDeckHoles() {
  const list = [OPENINGS.mainHatch, OPENINGS.foreHatch, OPENINGS.companion, OPENINGS.cabinSky, OPENINGS.saloonSky, OPENINGS.focsComp, OPENINGS.focsFloor];
  for (const [x, z] of DECK_PRISMS) list.push([x - PRISM_HALF, x + PRISM_HALF, z - PRISM_HALF, z + PRISM_HALF]);
  list.forEach((h, i) => U.uDeckHoles.value[i].set(h[0], h[1], h[2], h[3]));
}

const deckHalfW = x => Math.max(hullHalf(x, deckAt(x)) - 0.14, 0.02);
const camber = (z, w) => 0.13 * (1 - Math.pow(clamp(z / Math.max(w, 0.5), -1, 1), 2));
function mainDeckY(x, z) { const w = Math.max(hullHalf(x, sheerY(x)) - 0.14, 0.5); return sheerY(x) + camber(z, w); }
function poopDeckY(x, z) { const w = Math.max(hullHalf(x, poopY(x)) - 0.14, 0.5); return poopY(x) + camber(z, w); }
function focsDeckY(x, z) { const w = Math.max(hullHalf(x, focsY(x)) - 0.14, 0.5); return focsY(x) + camber(z, w); }
const walkDeckY = (x, z) => (x < POOP_X ? poopDeckY(x, z) : x > FOCS_X ? focsDeckY(x, z) : mainDeckY(x, z));

function deckSurface(G, x0fn, x1, yfn, nx, nz) {
  G.grid(nx, nz, (i, j) => {
    const t = (j / nz) * 2 - 1;
    const x0 = typeof x0fn === 'function' ? x0fn(t) : x0fn;
    const x1v = typeof x1 === 'function' ? x1(t) : x1;
    const x = lerp(x0, x1v, i / nx);
    const w = Math.max(hullHalf(x, yfn(x, 0)) - 0.12, 0.02);
    const z = t * w;
    return { p: V3(x, yfn(x, z), z), u: x, v: z, a: [w - Math.abs(z), 1] };
  }, { mat: MAT.DECK, flip: true });
}

function turnedPost(G, base, h, r, mat, o = {}) {
  const prof = [[0, 0], [r * 1.25, 0], [r * 1.25, h * 0.06], [r * 0.8, h * 0.1], [r * 1.12, h * 0.22], [r * 0.72, h * 0.55], [r * 0.6, h * 0.78], [r * 0.92, h * 0.86], [r * 0.92, h * 0.93], [r * 0.5, h], [0, h]];
  G.lathe(prof, 8, mT(base.x, base.y, base.z), Object.assign({ mat }, o));
}

// open rail: turned stanchions and a moulded handrail along a path
function openRail(G, path, height, spacing = 0.85) {
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  const len = curve.getLength(), n = Math.max(1, Math.round(len / spacing));
  for (let i = 0; i <= n; i++) turnedPost(G, curve.getPointAt(i / n), height - 0.05, 0.055, MAT.WHITE);
  const top = curve.getSpacedPoints(Math.max(8, Math.round(len * 3))).map(p => V3(p.x, p.y + height, p.z));
  sweepRect(G, top, 0.17, 0.085, { mat: MAT.VARNISH, chamfer: 0.3 });
}

function doorPanel(G, M, w, h, o = {}) {
  // panelled door in the local x(width)/y(height) plane, facing +z
  const frame = (sx, sy, sz, x, y, z, mat) => G.box(sx, sy, sz, M.clone().multiply(mT(x, y, z)), Object.assign({ mat }, o.room !== undefined ? { room: o.room } : {}));
  frame(w + 0.12, 0.08, 0.07, 0, h + 0.04, 0.01, MAT.WHITE);
  frame(0.07, h, 0.07, -w / 2 - 0.035, h / 2, 0.01, MAT.WHITE);
  frame(0.07, h, 0.07, w / 2 + 0.035, h / 2, 0.01, MAT.WHITE);
  // o.swing: angle the leaf stands open about its hinges, away from the face
  if (o.swing) M = M.clone().multiply(mT(-w / 2, 0, 0)).multiply(new THREE.Matrix4().makeRotationY(o.swing)).multiply(mT(w / 2, 0, 0));
  const put = (sx, sy, sz, x, y, z, mat, extra = {}) => G.box(sx, sy, sz, M.clone().multiply(mT(x, y, z)), Object.assign({ mat }, o.room !== undefined ? { room: o.room } : {}, extra));
  if (o.louvres) for (let k = 0; k < 7; k++) G.box(0.4, 0.018, 0.035, M.clone().multiply(mAt(V3(0, 1.3 + k * 0.055, 0.045), 0.5)), { mat: MAT.VARNISH, room: o.room });
  put(w, h, 0.045, 0, h / 2, -0.005, MAT.VARNISH);
  for (const [cy, ph] of [[h * 0.24, h * 0.34], [h * 0.58, h * 0.22]]) {
    put(w * 0.68, ph, 0.018, 0, cy, 0.022, MAT.VARNISH, { bevel: 0.008 });
    for (const dy of [-ph / 2 - 0.016, ph / 2 + 0.016]) put(w * 0.74, 0.028, 0.034, 0, cy + dy, 0.024, MAT.VARNISH);
    for (const dx of [-w * 0.37, w * 0.37]) put(0.028, ph, 0.034, dx, cy, 0.024, MAT.VARNISH);
  }
  if (o.window) {
    G.add(new THREE.PlaneGeometry(w * 0.5, h * 0.17), M.clone().multiply(mT(0, h * 0.82, 0.026)), { mat: MAT.WINDOWGLOW, p1: EMIT.WINDOW, uvScale: [w * 0.5, h * 0.17] });
    put(0.022, h * 0.19, 0.024, 0, h * 0.82, 0.032, MAT.VARNISH);
  }
  G.add(new THREE.SphereGeometry(0.032, 10, 8), M.clone().multiply(mT(w * 0.34, h * 0.46, 0.065)), { mat: MAT.BRASS, p1: 0.95 });
  for (const y of [h * 0.16, h * 0.82]) put(0.2, 0.035, 0.014, -w * 0.36, y, 0.04, MAT.IRON);
}

function framedWindow(G, M, w, h, emit) {
  G.add(new THREE.PlaneGeometry(w, h), M.clone().multiply(mT(0, 0, 0.012)), { mat: MAT.WINDOWGLOW, p1: emit, uvScale: [w, h] });
  for (const [sx, sy, x, y] of [[w + 0.1, 0.05, 0, h / 2 + 0.025], [w + 0.14, 0.065, 0, -h / 2 - 0.032], [0.05, h, -w / 2 - 0.025, 0], [0.05, h, w / 2 + 0.025, 0]]) G.box(sx, sy, 0.065, M.clone().multiply(mT(x, y, 0.02)), { mat: MAT.WHITE });
  G.box(0.022, h, 0.03, M.clone().multiply(mT(0, 0, 0.022)), { mat: MAT.WHITE });
}

function buildBreak(G, x, face, yLow, yHighFn, doors, mat, lit) {
  // transverse bulkhead at a break of the deck; face = +1 looks forward, -1 aft
  const w = hullHalf(x, yHighFn(x, 0)) - 0.18;
  const nz = 28;
  G.grid(nz, 4, (i, j) => {
    const t = i / nz * 2 - 1;
    const y = lerp(mainDeckY(x, t * w) - 0.04, yHighFn(x, t * w) - 0.015, j / 4);
    const z = t * Math.min(w, hullHalf(x, y) - 0.18);
    return { p: V3(x, y, z), u: z, v: y, a: [1, 0] };
  }, { mat, flip: face > 0 });
  const M = (z) => new THREE.Matrix4().compose(V3(x + face * 0.02, mainDeckY(x, z) - 0.02, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), face * Math.PI / 2), V3(1, 1, 1));
  for (const z of doors) doorPanel(G, M(z), 0.74, yHighFn(x, z) - mainDeckY(x, z) - 0.2, { window: true });
  for (const z of [-3.35 * Math.sign(face || 1), 3.35]) if (Math.abs(z) < w - 0.5) framedWindow(G, M(z).multiply(mT(0, 0.98, 0)), 0.5, 0.42, EMIT.WINDOW);
  // trim along the deck edge above
  const edge = []; for (let i = 0; i <= 20; i++) { const z = lerp(-w, w, i / 20); edge.push(V3(x + face * 0.04, yHighFn(x, z) - 0.04, z)); }
  sweepRect(G, edge, 0.12, 0.13, { mat: MAT.VARNISH });
}

function stairs(G, x0, y0, x1, y1, z, width) {
  const n = Math.max(4, Math.round(Math.abs(y1 - y0) / 0.22));
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t - 0.5 / n), y = lerp(y0, y1, t);
    G.box(Math.abs(x1 - x0) / n + 0.07, 0.045, width, mT(x, y - 0.02, z), { mat: MAT.VARNISH });
    G.box(Math.abs(x1 - x0) / n + 0.02, 0.012, width * 0.96, mT(x, y + 0.008, z), { mat: MAT.BRASS, p1: 0.35 });
  }
  const dir = V3(x1 - x0, y1 - y0, 0);
  for (const e of [-1, 1]) {
    const zz = z + e * (width / 2 + 0.03);
    sweepRect(G, [V3(x0, y0 - 0.02, zz), V3((x0 + x1) / 2, (y0 + y1) / 2 - 0.02, zz), V3(x1, y1 - 0.02, zz)], 0.06, 0.24, { mat: MAT.VARNISH });
    const a = V3(x0, y0 + 0.82, zz + e * 0.05), b = V3(x1, y1 + 0.82, zz + e * 0.05);
    G.tube([V3(x0 - 0.12 * Math.sign(dir.x), y0 + 0.72, zz + e * 0.05), a, b, V3(x1 + 0.2 * Math.sign(dir.x), y1 + 0.86, zz + e * 0.05)], 0.024, 8, { mat: MAT.BRASS, p1: 0.88 });
    G.cyl(V3(x0, y0, zz + e * 0.05), a, 0.02, 0.02, 8, { mat: MAT.BRASS, p1: 0.4 });
    G.cyl(V3(x1, y1, zz + e * 0.05), b, 0.02, 0.02, 8, { mat: MAT.BRASS, p1: 0.4 });
  }
}

function coaming(G, rect, yfn, h, th, mat) {
  const [x0, x1, z0, z1] = rect;
  const seg = (a, b) => {
    const pts = []; for (let i = 0; i <= 6; i++) { const x = lerp(a[0], b[0], i / 6), z = lerp(a[1], b[1], i / 6); pts.push(V3(x, yfn(x, z) + h / 2 - 0.03, z)); }
    sweepRect(G, pts, th, h + 0.06, { mat, chamfer: 0.16 });
  };
  seg([x0 - th / 2, z0 - th], [x0 - th / 2, z1 + th]); seg([x1 + th / 2, z0 - th], [x1 + th / 2, z1 + th]);
  seg([x0 - th, z0 - th / 2], [x1 + th, z0 - th / 2]); seg([x0 - th, z1 + th / 2], [x1 + th, z1 + th / 2]);
}

function grating(G, rect, y, pitch = 0.13) {
  const [x0, x1, z0, z1] = rect;
  for (let z = z0 + pitch / 2; z < z1; z += pitch) G.box(x1 - x0, 0.035, 0.045, mT((x0 + x1) / 2, y, z), { mat: MAT.SPAR });
  for (let x = x0 + pitch / 2; x < x1; x += pitch) G.box(0.045, 0.03, z1 - z0, mT(x, y - 0.028, (z0 + z1) / 2), { mat: MAT.SPAR });
}

function skylight(G, GLASS, rect, yfn, h) {
  const [x0, x1, z0, z1] = rect;
  const base = yfn((x0 + x1) / 2, 0) - 0.02;
  coaming(G, rect, yfn, h, 0.11, MAT.VARNISH);
  const eave = base + h + 0.02, ridge = eave + (z1 - z0) * 0.24, zm = (z0 + z1) / 2;
  // gable ends
  for (const [x, dir] of [[x0 - 0.1, -1], [x1 + 0.03, 1]]) G.prism([V3(x, eave, z0 - 0.08), V3(x, ridge, zm), V3(x, eave, z1 + 0.08)], V3(0.07, 0, 0), { mat: MAT.VARNISH });
  sweepRect(G, [V3(x0 - 0.12, ridge + 0.02, zm), V3(x1 + 0.12, ridge + 0.02, zm)], 0.12, 0.07, { mat: MAT.VARNISH });
  const panes = Math.max(3, Math.round((x1 - x0) / 0.48));
  for (const side of [-1, 1]) {
    const ze = zm + side * ((z1 - z0) / 2 + 0.07);
    sweepRect(G, [V3(x0 - 0.1, eave + 0.015, ze), V3(x1 + 0.1, eave + 0.015, ze)], 0.09, 0.07, { mat: MAT.VARNISH });
    for (let i = 0; i <= panes; i++) {
      const x = lerp(x0 - 0.05, x1 + 0.05, i / panes);
      sweepRect(G, [V3(x, eave + 0.02, ze), V3(x, ridge + 0.02, zm)], 0.055, 0.045, { mat: MAT.VARNISH });
    }
    // brass guard rods over the glass
    for (let i = 0; i < panes * 4; i++) {
      const x = lerp(x0 - 0.02, x1 + 0.02, (i + 0.5) / (panes * 4));
      G.cyl(V3(x, eave + 0.085, ze), V3(x, ridge + 0.09, zm + side * 0.03), 0.0085, 0.0085, 5, { mat: MAT.BRASS, p1: 0.75 });
    }
    GLASS.quad(V3(x0 - 0.05, eave + 0.035, ze - side * 0.01), V3(x1 + 0.05, eave + 0.035, ze - side * 0.01), V3(x1 + 0.05, ridge + 0.025, zm), V3(x0 - 0.05, ridge + 0.025, zm));
  }
}

function buildDecks(G, GLASS, rustList) {
  setDeckHoles();
  deckSurface(G, POOP_X - 0.02, FOCS_X + 0.1, mainDeckY, 150, 56);
  deckSurface(G, t => transomX(poopY(-31.8), t * halfAt(0, poopY(-31.8))) + 0.12, POOP_X, poopDeckY, 80, 48);
  deckSurface(G, FOCS_X, t => 31.75 - 0.35 * t * t, focsDeckY, 60, 36);
  // deck prisms: thick glass set flush, in brass rings
  for (const [x, z] of DECK_PRISMS) {
    const y = mainDeckY(x, z);
    G.add(new THREE.TorusGeometry(0.125, 0.02, 8, 24), mAt(V3(x, y + 0.012, z), Math.PI / 2), { mat: MAT.BRASS, p1: 0.45 });
    GLASS.disc(V3(x, y + 0.012, z), 0.118);
  }
  // ---- inner bulwarks, timberheads and waterways ----
  for (const side of [1, -1]) {
    for (const [xa, xb, dk] of [[-31.9, POOP_X, poopY], [POOP_X, FOCS_X, sheerY], [FOCS_X, 31.7, focsY]]) {
      G.grid(90, 5, (i, j) => {
        const x = lerp(xa, xb, i / 90);
        const y = lerp(dk(x) - 0.06, Math.max(hullTopY(x), dk(x) + 0.1), j / 5);
        const z = side * Math.max(hullHalf(clamp(x, xAftC(y) + 0.05, xStemC(y) - 0.05), y) - 0.12, 0.04);
        return { p: V3(x, y, z), u: x, v: y, a: [1, 0] };
      }, { mat: MAT.BULWARK, flip: side > 0 });
    }
    for (let x = -30.9; x < 30.4; x += 0.98) {
      if (Math.abs(x - POOP_X) < 0.6 || Math.abs(x - FOCS_X) < 0.5) continue;
      const y0 = deckAt(x) - 0.05, y1 = hullTopY(x) - 0.04;
      if (y1 - y0 < 0.4) continue;
      const w0 = hullHalf(x, y0) - 0.19, w1 = hullHalf(x, y1) - 0.19;
      sweepRect(G, [V3(x, y0, side * w0), V3(x, (y0 + y1) / 2, side * (w0 + w1) / 2), V3(x, y1, side * w1)], 0.11, 0.12, { mat: MAT.BULWARK });
    }
    for (const [a, b, yf] of [[-31.0, POOP_X - 0.1, poopDeckY], [POOP_X + 0.1, FOCS_X - 0.1, mainDeckY], [FOCS_X + 0.1, 30.6, focsDeckY]]) {
      const pts = []; for (let i = 0; i <= 90; i++) { const x = lerp(a, b, i / 90); const w = Math.max(hullHalf(x, deckAt(x)) - 0.25, 0.06); pts.push(V3(x, yf(x, w * side) + 0.035, side * w)); }
      sweepRect(G, pts, 0.23, 0.085, { mat: MAT.BLACKWOOD });
    }
  }
  // ---- breaks of the poop and fo'c'sle, with ladders ----
  buildBreak(G, POOP_X, 1, 0, poopDeckY, [-1.15, 1.15], MAT.WHITE, true);
  buildBreak(G, FOCS_X, -1, 0, focsDeckY, [-2.1, 2.1], MAT.WHITE, true);
  for (const z of [-3.35, 3.35]) {
    stairs(G, POOP_X + 1.35, mainDeckY(POOP_X + 1.35, z), POOP_X + 0.02, poopDeckY(POOP_X, z) + 0.01, z * 1.06, 0.82);
  }
  for (const z of [-3.1, 3.1]) stairs(G, FOCS_X - 1.2, mainDeckY(FOCS_X - 1.2, z), FOCS_X - 0.02, focsDeckY(FOCS_X, z) + 0.01, z, 0.72);
  // ---- poop and fo'c'sle rails ----
  const railLine = (x0, x1, side, yOff, inset) => { const p = []; for (let i = 0; i <= 24; i++) { const x = lerp(x0, x1, i / 24); p.push(V3(x, hullTopY(x) + yOff, side * Math.max(hullHalf(x, hullTopY(x)) - inset, 0.06))); } return p; };
  for (const side of [1, -1]) {
    openRail(G, railLine(-30.9, POOP_X - 0.3, side, 0.06, 0.12), 0.74, 0.92);
    openRail(G, railLine(FOCS_X + 0.4, 29.4, side, 0.06, 0.12), 0.70, 0.92);
    const w = hullHalf(POOP_X, poopY(POOP_X)) - 0.3;
    openRail(G, [V3(POOP_X - 0.1, poopDeckY(POOP_X, side * w) + 0.01, side * w), V3(POOP_X - 0.1, poopDeckY(POOP_X, side * 4.2) + 0.01, side * 4.2), V3(POOP_X - 0.1, poopDeckY(POOP_X, side * 3.98) + 0.01, side * 3.98)], 0.98, 0.5);
    openRail(G, [V3(POOP_X - 0.1, poopDeckY(POOP_X, side * 2.72) + 0.01, side * 2.72), V3(POOP_X - 0.1, poopDeckY(POOP_X, side * 1.2) + 0.01, side * 1.2), V3(POOP_X - 0.1, poopDeckY(POOP_X, 0) + 0.01, side * 0.05)], 0.98, 0.7);
    const wf = hullHalf(FOCS_X, focsY(FOCS_X)) - 0.3;
    openRail(G, [V3(FOCS_X + 0.12, focsDeckY(FOCS_X, side * 2.4) + 0.01, side * 2.4), V3(FOCS_X + 0.12, focsDeckY(FOCS_X, side * 1.1) + 0.01, side * 1.1), V3(FOCS_X + 0.12, focsDeckY(FOCS_X, side * 0.55) + 0.01, side * 0.55)], 0.9, 0.6);
    openRail(G, [V3(FOCS_X + 0.12, focsDeckY(FOCS_X, side * wf) + 0.01, side * wf), V3(FOCS_X + 0.12, focsDeckY(FOCS_X, side * 3.75) + 0.01, side * 3.75)], 0.9, 0.5);
  }
  // taffrail around the counter
  const ta = []; for (let i = 0; i <= 30; i++) { const t = i / 15 - 1; const y = topYAtS(0) + 0.05; const z = t * (halfAt(0, y) - 0.14); ta.push(V3(transomX(y, z) + 0.2, y - 0.02, z)); }
  openRail(G, ta, 0.68, 0.62);
  // ---- skylights and companionways ----
  skylight(G, GLASS, OPENINGS.cabinSky, poopDeckY, 0.34);
  skylight(G, GLASS, OPENINGS.saloonSky, poopDeckY, 0.30);
  {
    const [x0, x1, z0, z1] = OPENINGS.companion;
    const y = poopDeckY((x0 + x1) / 2, (z0 + z1) / 2) - 0.03;
    coaming(G, OPENINGS.companion, poopDeckY, 0.1, 0.1, MAT.VARNISH);
    for (const z of [z0 - 0.07, z1 + 0.07]) G.prism([V3(x0 - 0.08, y, z), V3(x1 + 0.05, y, z), V3(x1 + 0.05, y + 0.62, z), V3(x0 + 0.2, y + 0.92, z), V3(x0 - 0.08, y + 0.92, z)], V3(0, 0, 0.07 * Math.sign(z - (z0 + z1) / 2)), { mat: MAT.VARNISH });
    G.box(0.07, 0.92, z1 - z0 + 0.2, mT(x0 - 0.1, y + 0.46, (z0 + z1) / 2), { mat: MAT.VARNISH });
    G.box(0.72, 0.055, z1 - z0 + 0.26, mT(x0 + 0.2, y + 0.955, (z0 + z1) / 2), { mat: MAT.VARNISH });
    for (const z of [z0 - 0.1, z1 + 0.1]) G.box(1.35, 0.03, 0.03, mT(x0 + 0.6, y + 0.945, z), { mat: MAT.BRASS, p1: 0.75 });
    doorPanel(G, mAt(V3(x1 + 0.1, y, z0 - 0.13), 0, 2.45), 0.42, 0.62);
    doorPanel(G, mAt(V3(x1 + 0.1, y, z1 + 0.13), 0, 0.7), 0.42, 0.62);
  }
  {
    const [x0, x1, z0, z1] = OPENINGS.focsComp;
    const y = focsDeckY((x0 + x1) / 2, (z0 + z1) / 2) - 0.03;
    coaming(G, OPENINGS.focsComp, focsDeckY, 0.2, 0.1, MAT.WHITE);
    G.prism([V3(x1 + 0.06, y, z0 - 0.1), V3(x1 + 0.06, y + 0.66, z0 - 0.1), V3(x1 + 0.06, y + 0.66, z1 + 0.1), V3(x1 + 0.06, y, z1 + 0.1)], V3(0.07, 0, 0), { mat: MAT.WHITE });
    G.box(0.55, 0.05, z1 - z0 + 0.3, mAt(V3(x1 - 0.16, y + 0.68, (z0 + z1) / 2), 0, 0, 0.16), { mat: MAT.WHITE });
  }
  // ---- hatches ----
  {
    const [x0, x1, z0, z1] = OPENINGS.mainHatch;
    coaming(G, OPENINGS.mainHatch, mainDeckY, 0.34, 0.16, MAT.BLACKWOOD);
    const y = mainDeckY((x0 + x1) / 2, 0) + 0.30;
    grating(G, [x0, x0 + 1.5, z0, z1], y);
    G.box(0.09, 0.09, z1 - z0, mT(x0 + 1.55, y - 0.03, 0), { mat: MAT.BLACKWOOD });
    // the other gratings lifted off and stacked beside the coaming
    for (let k = 0; k < 2; k++) grating(G, [x0 - 0.1 + k * 0.05, x0 + 1.4 + k * 0.05, 2.0, 3.35], mainDeckY(x0, 2.6) + 0.07 + k * 0.085);
    for (const [ax, az] of [[x0 - 0.2, z0 - 0.2], [x1 + 0.2, z0 - 0.2], [x0 - 0.2, z1 + 0.2], [x1 + 0.2, z1 + 0.2]]) G.add(new THREE.TorusGeometry(0.06, 0.012, 6, 14), mAt(V3(ax, mainDeckY(ax, az) + 0.03, az), Math.PI / 2 - 0.2, 0.6), { mat: MAT.IRON });
  }
  {
    const [x0, x1, z0, z1] = OPENINGS.foreHatch;
    coaming(G, OPENINGS.foreHatch, mainDeckY, 0.28, 0.13, MAT.BLACKWOOD);
    const y = mainDeckY((x0 + x1) / 2, 0) + 0.25;
    grating(G, OPENINGS.foreHatch, y);
    const roll = []; for (let i = 0; i <= 12; i++) { const z = lerp(z0 - 0.15, z1 + 0.15, i / 12); roll.push(V3(x1 + 0.3, mainDeckY(x1 + 0.3, z) + 0.12 + 0.012 * Math.sin(i * 2.1), z)); }
    G.tube(roll, (s, i) => 0.115 + 0.014 * Math.sin(i * 3.7), 12, { mat: MAT.TARP });
    for (const z of [-0.5, 0.4]) G.add(new THREE.TorusGeometry(0.125, 0.014, 6, 16), mAt(V3(x1 + 0.3, mainDeckY(x1, z) + 0.12, z), 0, 0), { mat: MAT.HEMP });
  }
  buildDeckhouse(G, GLASS, rustList);
  // boats, keel up on skids over the deckhouse
  for (const z of [-1.22, 1.22]) buildBoat(G, V3(5.0, sheerY(5) + 2.52, z), 6.9, 1.95, 0.78);
  for (const x of [2.55, 7.45]) {
    G.box(0.18, 0.16, 5.1, mT(x, sheerY(x) + 2.43, 0), { mat: MAT.BLACKWOOD });
    for (const z of [-1.85, -0.6, 0.6, 1.85]) G.prism([V3(x - 0.09, sheerY(x) + 2.5, z - 0.22), V3(x - 0.09, sheerY(x) + 2.66, z), V3(x - 0.09, sheerY(x) + 2.5, z + 0.22)], V3(0.18, 0, 0), { mat: MAT.VARNISH });
    for (const z of [-2.45, 2.45]) G.cyl(V3(x, mainDeckY(x, z), z), V3(x, sheerY(x) + 2.38, z), 0.07, 0.065, 10, { mat: MAT.WHITE });
  }
}

const GALLEY_BOX = { x0: 2.35, x1: 7.65, hz: 2.28, h: 2.12 };
function buildDeckhouse(G, GLASS, rustList) {
  const { x0, x1, hz, h } = GALLEY_BOX;
  const fy = x => sheerY(x) + 0.05;
  // wall made of strips leaving window and door openings
  const wall = (ax, bx, z, openings) => {
    const xs = [ax, ...openings.flatMap(o => [o.a, o.b]), bx];
    const seg = (u0, u1, v0, v1) => G.box(u1 - u0, v1 - v0, 0.09, mT((u0 + u1) / 2, fy((u0 + u1) / 2) + (v0 + v1) / 2, z), { mat: MAT.WHITE, p1: 1, bevel: 0.006 });
    for (let i = 0; i < xs.length - 1; i += 2) if (xs[i + 1] - xs[i] > 0.02) seg(xs[i], xs[i + 1], 0.0, h);
    for (const o of openings) { if (o.v0 > 0.02) seg(o.a, o.b, 0, o.v0); if (o.v1 < h - 0.02) seg(o.a, o.b, o.v1, h); }
  };
  for (const side of [1, -1]) {
    const ops = side > 0 ? [{ a: 3.0, b: 3.55, v0: 1.05, v1: 1.55 }, { a: 4.7, b: 5.25, v0: 1.05, v1: 1.55 }, { a: 6.35, b: 6.9, v0: 1.05, v1: 1.55 }]
      : [{ a: 2.75, b: 3.55, v0: 0.12, v1: 1.82 }, { a: 4.7, b: 5.25, v0: 1.05, v1: 1.55 }, { a: 6.35, b: 6.9, v0: 1.05, v1: 1.55 }];
    wall(x0, x1, side * hz, ops);
    for (const o of ops) {
      const cx = (o.a + o.b) / 2, cy = fy(cx) + (o.v0 + o.v1) / 2, w = o.b - o.a, hh = o.v1 - o.v0;
      for (const [sx, sy, dx, dy] of [[w + 0.12, 0.06, 0, hh / 2 + 0.02], [w + 0.14, 0.07, 0, -hh / 2 - 0.02], [0.06, hh, -w / 2 - 0.02, 0], [0.06, hh, w / 2 + 0.02, 0]]) G.box(sx, sy, 0.14, mT(cx + dx, cy + dy, side * hz), { mat: MAT.VARNISH });
      if (hh < 1) { GLASS.quad(V3(o.a, cy - hh / 2, side * hz), V3(o.b, cy - hh / 2, side * hz), V3(o.b, cy + hh / 2, side * hz), V3(o.a, cy + hh / 2, side * hz)); G.box(0.025, hh, 0.045, mT(cx, cy, side * hz), { mat: MAT.VARNISH }); }
      else doorPanel(G, mAt(V3(o.a - 0.03, fy(o.a) + o.v0, side * (hz + 0.1)), 0, Math.PI * 0.93), w - 0.04, hh);
    }
  }
  for (const [x, dir] of [[x0, -1], [x1, 1]]) {
    G.box(0.09, h, 2 * hz, mT(x, fy(x) + h / 2, 0), { mat: MAT.WHITE, p1: 1 });
    for (const z of [-1.15, 1.15]) framedWindow(G, mAt(V3(x + dir * 0.055, fy(x) + 1.32, z), 0, dir * Math.PI / 2), 0.46, 0.42, EMIT.WINDOW);
  }
  // corner posts, skirting and cambered roof with moulded edge
  for (const x of [x0, x1]) for (const z of [-hz, hz]) G.box(0.14, h + 0.02, 0.14, mT(x, fy(x) + h / 2, z), { mat: MAT.VARNISH });
  for (const side of [1, -1]) {
    sweepRect(G, [V3(x0, fy(x0) + 0.07, side * (hz + 0.05)), V3(5, fy(5) + 0.07, side * (hz + 0.05)), V3(x1, fy(x1) + 0.07, side * (hz + 0.05))], 0.05, 0.14, { mat: MAT.BLACKWOOD });
    G.tube([V3(x0 + 0.2, fy(x0) + h - 0.34, side * (hz + 0.1)), V3(x1 - 0.2, fy(x1) + h - 0.34, side * (hz + 0.1))], 0.022, 8, { mat: MAT.BRASS, p1: 0.9 });
    sweepRect(G, [V3(x0 - 0.14, fy(x0) + h + 0.06, side * (hz + 0.12)), V3(5, fy(5) + h + 0.06, side * (hz + 0.12)), V3(x1 + 0.14, fy(x1) + h + 0.06, side * (hz + 0.12))], 0.1, 0.13, { mat: MAT.VARNISH });
  }
  for (const top of [true, false]) {
    G.grid(20, 16, (i, j) => {
      const x = lerp(x0 - 0.14, x1 + 0.14, i / 20), t = j / 16 * 2 - 1, z = t * (hz + 0.14);
      return { p: V3(x, fy(x) + h + (top ? 0.12 : 0.005) + 0.12 * (1 - t * t) * (top ? 1 : 0.85), z), u: x, v: z, a: [1, 0] };
    }, { mat: top ? MAT.TARP : MAT.BEAM, flip: top, room: top ? 0 : ROOM.GALLEY });
  }
  // galley stovepipe with its cowl
  const px = 6.7, pz = 0.95, py = sheerY(px) + h + 0.2;
  G.cyl(V3(px, py - 0.1, pz), V3(px, py + 0.92, pz), 0.13, 0.12, 14, { mat: MAT.IRON });
  G.cyl(V3(px, py - 0.04, pz), V3(px, py + 0.08, pz), 0.22, 0.17, 14, { mat: MAT.IRON });
  G.tube(spline([V3(px, py + 0.9, pz), V3(px - 0.04, py + 1.06, pz), V3(px - 0.22, py + 1.13, pz)], 10), 0.13, 14, { mat: MAT.IRON, caps: false });
  G.add(new THREE.TorusGeometry(0.135, 0.016, 8, 18), mAt(V3(px - 0.22, py + 1.13, pz), 0, Math.PI / 2, 0.3), { mat: MAT.IRON });
  rustList.push([x0 + 0.5, fy(3) + 1.0, 0, 0.15]);
}

function buildBoat(G, c, len, beam, depth) {
  const shape = u => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.1 : 2.7)), 0.62) * (u < -0.7 ? lerp(1, 0.96, (-u - 0.7) / 0.3) : 1);
  const half = u => Math.max(beam / 2 * Math.max(shape(u), u < 0 ? 0.42 * smooth(0.5, 1.0, -u) : 0), 0.015);
  const dep = u => depth * (0.9 + 0.16 * u * u);
  const pt = (u, th, off = 0) => {
    const b = half(u) + off, d = dep(u) + off;
    const cz = Math.cos(th), sy = Math.sin(th);
    return V3(c.x + u * len / 2, c.y + Math.pow(Math.max(sy, 0), 0.72) * d + 0.07 * u * u, c.z + Math.sign(cz) * Math.pow(Math.abs(cz), 0.78) * b);
  };
  G.grid(44, 22, (i, j) => { const u = i / 22 - 1, th = j / 22 * Math.PI; return { p: pt(u, th), u: u * len / 2, v: (j / 22) * 2.5, a: [0, 0] }; }, { mat: MAT.BOATPAINT, tint: [0.62, 0.61, 0.56] });
  // transom
  const tp = []; for (let j = 0; j <= 12; j++) tp.push(pt(-1, j / 12 * Math.PI));
  G.prism(tp, V3(-0.04, 0, 0), { mat: MAT.BOATPAINT, tint: [0.5, 0.49, 0.45] });
  for (const th of [0.015, Math.PI - 0.015]) { const p = []; for (let i = 0; i <= 40; i++) p.push(pt(i / 20 - 1, th, 0.025)); sweepRect(G, p, 0.075, 0.095, { mat: MAT.BLACKWOOD }); }
  const keel = []; for (let i = 0; i <= 40; i++) { const p = pt(i / 20 - 1, Math.PI / 2, 0.02); keel.push(p); }
  sweepRect(G, keel, 0.06, 0.1, { mat: MAT.VARNISH });
  // gripes lashing the boat down
  for (const u of [-0.5, 0.48]) { const p = []; for (let j = 0; j <= 16; j++) p.push(pt(u, j / 16 * Math.PI, 0.045)); p.unshift(V3(p[0].x, p[0].y - 0.22, p[0].z + 0.04)); p.push(V3(p[p.length - 1].x, p[p.length - 1].y - 0.22, p[p.length - 1].z - 0.04)); G.tube(p, 0.019, 6, { mat: MAT.HEMP }); }
}

// collects glass panes for the forward pass
class GlassBuilder {
  constructor() { this.g = new Geo(); }
  quad(a, b, c, d, o = {}) {
    const n = V3().subVectors(b, a).cross(V3().subVectors(d, a)).normalize();
    const w = a.distanceTo(b), h = a.distanceTo(d);
    const opt = [o.kind || 0, o.room || 0, o.p1 || 0, 0], t = o.tint || [0.8, 0.92, 0.88];
    const i0 = this.g.vert(a, n, 0, 0, opt, t), i1 = this.g.vert(b, n, w, 0, opt, t), i2 = this.g.vert(c, n, w, h, opt, t), i3 = this.g.vert(d, n, 0, h, opt, t);
    this.g.quad(i0, i1, i2, i3);
  }
  disc(c, r) {
    const n = V3(0, 1, 0), opt = [2, 0, 0, 0], t = [0.45, 0.78, 0.74];
    const ic = this.g.vert(c, n, 0, 0, opt, t);
    const ids = [];
    for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU; ids.push(this.g.vert(V3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r), n, Math.cos(a) * r, Math.sin(a) * r, opt, t)); }
    for (let i = 0; i < 20; i++) this.g.tri(ic, ids[i + 1], ids[i]);
  }
}
