// ───────────────────────── buildings and built things ─────────────────────────
const D_PLASTER = [M_PLASTER, 0.9, 0, 0], D_WOOD = [M_WOOD, 0.7, 0, 0], D_ROOF = [M_ROOF, 0.6, 0, 0],
  D_STONE = [M_STONE, 0.9, 0, 0], D_STONE_MOSS = [M_STONE, 0.9, 1.0, 0];
const D_WIN = (glow) => [M_WINDOW, 0.15, glow, 0];

// gabled roof over a w (x) by d (z) body whose walls top out at y
function gableRoof(G, w, d, y, rise, over, col, thick = 0.16, dat = D_ROOF) {
  const hw = w / 2 + over, hd = d / 2 + over;
  const slope = Math.atan2(rise, w / 2);
  const len = hw / Math.cos(slope);
  for (const s of [-1, 1]) {
    G.bbox([len, thick, hd * 2], [s * hw / 2, y + rise - (hw / 2) * Math.tan(slope) + 0.02, 0], col, dat, [0, 0, -s * slope], 0.04);
  }
  G.bbox([0.22, 0.16, hd * 2 + 0.05], [0, y + rise + 0.09, 0], scale3(col, 0.7), dat);
}
function gableWalls(G, w, d, y, rise, col, dat) {
  for (const z of [-d / 2, d / 2]) {
    const n = [0, 0, Math.sign(z)];
    const a = G.vert(-w / 2, y, z, ...n, 0, 0, col, dat), b = G.vert(w / 2, y, z, ...n, 1, 0, col, dat), c = G.vert(0, y + rise, z, ...n, 0.5, 1, col, dat);
    if (z > 0) G.tri(a, b, c); else G.tri(b, a, c);
  }
}
function windowAt(G, p, w, h, ry, glow, frameCol) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const off = (dx, dy, dz) => [p[0] + dx * c + dz * s, p[1] + dy, p[2] - dx * s + dz * c];
  G.quad(off(-w / 2, -h / 2, 0.05), off(w / 2, -h / 2, 0.05), off(w / 2, h / 2, 0.05), off(-w / 2, h / 2, 0.05), [0, 0, 1, 1], [1, 1, 1], D_WIN(glow), [s, 0, c]);
  G.box([w + 0.14, 0.09, 0.14], off(0, h / 2 + 0.03, 0.05), frameCol, D_WOOD, [0, ry, 0]);
  G.box([w + 0.24, 0.1, 0.22], off(0, -h / 2 - 0.04, 0.08), frameCol, D_WOOD, [0, ry, 0]);
  for (const sx of [-1, 1]) G.box([0.08, h, 0.12], off(sx * (w / 2 + 0.03), 0, 0.05), frameCol, D_WOOD, [0, ry, 0]);
  G.box([0.05, h, 0.07], off(0, 0, 0.07), frameCol, D_WOOD, [0, ry, 0]);
}
const ROOFS = [0x8a3626, 0x4a5a6e, 0x70402c, 0x9a4a1e, 0x4f6a52, 0x7a2e2e].map(lin);
const WALLS = [0xe8dcc0, 0xd8c09a, 0xf0e6d4, 0xc9855a, 0xe2cfa8].map(lin);
function timberHouse(seed, lod) {
  const r = rng(seed), G = new Geo();
  const w = r.range(5.0, 6.6), d = r.range(6.5, 9.0), h = r.range(3.4, 5.4), rise = w * r.range(0.45, 0.62);
  const wall = r.pick(WALLS), roof = r.pick(ROOFS), beam = lin(r.pick([0x4a2c1a, 0x5a3820, 0x3a2418]));
  if (lod > 0) {
    G.box([w, h + 0.6, d], [0, h / 2 - 0.3, 0], wall, D_PLASTER);
    gableWalls(G, w, d, h, rise, wall, D_PLASTER);
    gableRoof(G, w, d, h, rise, 0.45, roof);
    G.box([0.5, 1.4, 0.5], [w * 0.22, h + rise * 0.75, d * 0.2], lin(0x7a4a38), D_STONE);
    for (const s of [-1, 1]) G.quad([s * (w / 2 + 0.03), 1.2, s * 1.6], [s * (w / 2 + 0.03), 1.2, -s * 1.6], [s * (w / 2 + 0.03), 2.2, -s * 1.6], [s * (w / 2 + 0.03), 2.2, s * 1.6], [0, 0, 1, 1], [1, 1, 1], D_WIN(0.5), [s, 0, 0]);
    return G;
  }
  G.bbox([w + 0.25, 1.1, d + 0.25], [0, 0.15, 0], lin(0x8a8074), D_STONE);
  G.bbox([w, h - 0.7, d], [0, 0.7 + (h - 0.7) / 2, 0], wall, D_PLASTER);
  gableWalls(G, w, d, h, rise, wall, D_PLASTER);
  gableRoof(G, w, d, h, rise, 0.5, roof);
  // half timbering
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.box([0.2, h - 0.7, 0.2], [sx * w / 2, 0.7 + (h - 0.7) / 2, sz * d / 2], beam, D_WOOD);
  const floors = h > 4.4 ? 2 : 1;
  for (let f = 0; f <= floors; f++) {
    const y = 0.72 + (h - 0.8) * f / floors;
    G.box([w + 0.1, 0.17, d + 0.1], [0, y, 0], beam, D_WOOD);
  }
  for (const sz of [-1, 1]) {
    const z = sz * (d / 2 + 0.04);
    for (let k = -1; k <= 1; k++) G.box([0.14, h - 0.8, 0.07], [k * w * 0.25, 0.7 + (h - 0.8) / 2, z], beam, D_WOOD);
    G.rod([-w / 2, 0.8, z], [-w * 0.25, h - 0.15, z], 0.07, 0.07, 4, beam, D_WOOD);
    G.rod([w / 2, 0.8, z], [w * 0.25, h - 0.15, z], 0.07, 0.07, 4, beam, D_WOOD);
    G.rod([-w / 2, h, z], [0, h + rise - 0.1, z], 0.09, 0.09, 4, beam, D_WOOD);
    G.rod([w / 2, h, z], [0, h + rise - 0.1, z], 0.09, 0.09, 4, beam, D_WOOD);
    windowAt(G, [0, h + rise * 0.34, sz * d / 2], 0.7, 0.75, sz > 0 ? 0 : Math.PI, r() < 0.6 ? 1.6 : 0.1, beam);
    for (let f = 0; f < floors; f++) for (const sx of [-1, 1]) {
      windowAt(G, [sx * w * 0.25 + 0.0, 0.7 + (h - 0.8) * (f + 0.52) / floors, sz * (d / 2 + 0.02)], 0.8, 1.0, sz > 0 ? 0 : Math.PI, r() < 0.65 ? r.range(1.2, 2.4) : 0.08, beam);
    }
  }
  for (const sx of [-1, 1]) for (let f = 0; f < floors; f++) for (let k = -1; k <= 1; k++) {
    if (f === 0 && k === 0 && sx > 0) continue;
    windowAt(G, [sx * (w / 2 + 0.02), 0.7 + (h - 0.8) * (f + 0.52) / floors, k * d * 0.3], 0.75, 0.95, sx * Math.PI / 2, r() < 0.55 ? r.range(1.0, 2.2) : 0.08, beam);
  }
  G.bbox([0.14, 2.1, 1.1], [w / 2 + 0.03, 1.2, 0], lin(r.pick([0x7a3018, 0x2c5a4a, 0x8a5a1a])), D_WOOD);
  G.bbox([0.9, 0.18, 1.7], [w / 2 + 0.5, 0.25, 0], lin(0x8a8074), D_STONE);
  const cx = w * 0.22 * r.sign(), cz = d * r.range(0.12, 0.32) * r.sign();
  G.bbox([0.62, rise + 0.9, 0.62], [cx, h + rise * 0.5 + 0.35, cz], lin(0x8c5240), D_STONE);
  G.bbox([0.78, 0.16, 0.78], [cx, h + rise + 0.85, cz], lin(0x55413a), D_STONE);
  for (const sx of [-1, 1]) G.cyl(0.11, 0.13, 0.32, 8, [cx + sx * 0.14, h + rise + 1.07, cz], lin(0xa8553a), [M_PLAIN, 0.8, 0, 0]);
  G.anchor = [cx, h + rise + 1.35, cz];
  // wood pile and flower boxes
  for (let i = 0; i < 12; i++) G.cyl(0.16, 0.16, 0.9, 7, [-w / 2 - 0.6, 0.25 + 0.3 * Math.floor(i / 4), -1.5 + (i % 4) * 0.34], lin(0x9a7448), D_WOOD, [0, 0, Math.PI / 2]);
  return G;
}
function chapel() {
  const G = new Geo();
  const wall = lin(0xe9e0cc), roof = lin(0x56606e), stone = lin(0x9a9284);
  G.bbox([7.2, 1.0, 12.2], [0, 0.2, 0], stone, D_STONE);
  G.bbox([7, 5.2, 12], [0, 3.2, 0], wall, D_PLASTER);
  gableWalls(G, 7, 12, 5.8, 3.8, wall, D_PLASTER);
  gableRoof(G, 7, 12, 5.8, 3.8, 0.4, roof);
  for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) windowAt(G, [sx * 3.52, 3.4, k * 3.4], 0.8, 2.0, sx * Math.PI / 2, 1.8, stone);
  G.bbox([3.4, 11.5, 3.4], [0, 5.75, -7.2], wall, D_PLASTER);
  for (let a = 0; a < 4; a++) windowAt(G, [Math.sin(a * Math.PI / 2) * 1.72, 9.9, -7.2 + Math.cos(a * Math.PI / 2) * 1.72], 0.8, 1.4, a * Math.PI / 2, 0.8, stone);
  G.bbox([3.8, 0.3, 3.8], [0, 11.6, -7.2], stone, D_STONE);
  G.cyl(0.02, 2.5, 6.4, 8, [0, 14.9, -7.2], roof, D_ROOF);
  G.cyl(0.05, 0.05, 1.1, 5, [0, 18.6, -7.2], lin(0xd8a828), [M_METAL, 0.3, 1, 0]);
  G.ball(0.18, [0, 18.2, -7.2], lin(0xe0b030), [M_METAL, 0.25, 1, 0]);
  return G;
}
function barn(seed) {
  const r = rng(seed), G = new Geo();
  const red = lin(0xa8301c), trim = lin(0xe8e0cc), roof = lin(0x5a4a44);
  G.bbox([8, 4.4, 11], [0, 2.0, 0], red, D_WOOD);
  gableWalls(G, 8, 11, 4.2, 3.0, red, D_WOOD);
  gableRoof(G, 8, 11, 4.2, 3.0, 0.5, roof);
  for (const sz of [-1, 1]) {
    G.box([3.2, 3.2, 0.12], [0, 1.6, sz * 5.55], scale3(red, 0.7), D_WOOD);
    G.box([3.4, 0.18, 0.18], [0, 3.25, sz * 5.58], trim, D_WOOD);
    for (const sx of [-1, 1]) G.box([0.18, 3.3, 0.18], [sx * 1.62, 1.6, sz * 5.58], trim, D_WOOD);
    G.rod([-1.55, 0.1, sz * 5.62], [1.55, 3.1, sz * 5.62], 0.08, 0.08, 4, trim, D_WOOD);
    G.rod([1.55, 0.1, sz * 5.62], [-1.55, 3.1, sz * 5.62], 0.08, 0.08, 4, trim, D_WOOD);
    windowAt(G, [0, 5.3, sz * 5.5], 0.9, 0.9, sz > 0 ? 0 : Math.PI, 0.9, trim);
  }
  for (let i = 0; i < 7; i++) {
    const p = [5.2 + r.range(-0.3, 0.3), 0.65 + (i > 3 ? 1.05 : 0), -3.2 + (i % 4) * 1.6 + (i > 3 ? 0.8 : 0)];
    G.cyl(0.65, 0.65, 1.3, 16, p, lin(0xe8b64a), [M_STRAW, 0.8, 0, 0], [0, 0, Math.PI / 2]);
  }
  return G;
}
function farmhouse() {
  const G = new Geo();
  const wall = lin(0xf2e8d2), roof = lin(0xb4401e), stone = lin(0xa89a84), blue = lin(0x2a6a9a);
  const wing = (w, d, h, x, z, ry) => {
    const S = new Geo();
    S.bbox([w + 0.2, 0.8, d + 0.2], [0, 0.1, 0], stone, D_STONE);
    S.bbox([w, h, d], [0, h / 2, 0], wall, D_PLASTER);
    gableWalls(S, w, d, h, w * 0.4, wall, D_PLASTER);
    gableRoof(S, w, d, h, w * 0.4, 0.4, roof);
    for (const sx of [-1, 1]) for (let f = 0; f < (h > 4 ? 2 : 1); f++) for (let k = -1; k <= 1; k++) {
      windowAt(S, [sx * (w / 2 + 0.02), 1.5 + f * 2.2, k * d * 0.3], 0.8, 1.05, sx * Math.PI / 2, (k + f) % 2 ? 1.4 : 0.1, blue);
      S.box([0.1, 1.1, 0.4], [sx * (w / 2 + 0.07), 1.5 + f * 2.2, k * d * 0.3 + 0.66], blue, D_WOOD);
      S.box([0.1, 1.1, 0.4], [sx * (w / 2 + 0.07), 1.5 + f * 2.2, k * d * 0.3 - 0.66], blue, D_WOOD);
    }
    S.bbox([0.6, 1.8, 0.6], [w * 0.2, h + w * 0.34, -d * 0.3], lin(0x9c5a40), D_STONE);
    G.merge(S, mat4([x, 0, z], [0, ry, 0]));
  };
  wing(5.8, 10, 5.2, 0, 0, 0);
  wing(4.6, 6.5, 3.2, 5.0, 2.5, Math.PI / 2);
  return G;
}
// post mill: stone tower, wooden cap; the rotor is a separate mesh that turns
function windmillTower() {
  const G = new Geo();
  G.cyl(2.6, 3.9, 12.5, 24, [0, 6.0, 0], lin(0xf4ead6), D_PLASTER);
  G.cyl(4.05, 4.2, 1.1, 24, [0, 0.35, 0], lin(0x9a8a72), D_STONE);
  G.cyl(2.85, 2.85, 0.35, 24, [0, 12.35, 0], lin(0x6a4028), D_WOOD);
  G.cyl(0.9, 2.8, 2.9, 24, [0, 13.9, 0], lin(0xa63a1e), D_ROOF);
  G.ball(0.95, [0, 15.2, 0], lin(0xa63a1e), D_ROOF, [1, 0.6, 1], 16);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4, y = 3 + i * 2.2, rr = lerp(3.9, 2.6, y / 12.5) + 0.02;
    windowAt(G, [Math.sin(a) * rr, y, Math.cos(a) * rr], 0.7, 0.95, a, 1.2, lin(0x6a4028));
  }
  G.bbox([1.3, 2.3, 0.5], [0, 1.9, 3.65], lin(0x6a3a1e), D_WOOD);
  G.cyl(0.45, 0.45, 2.4, 12, [0, 12.9, 3.2], lin(0x5a3a22), D_WOOD, [Math.PI / 2, 0, 0]);
  return G;
}
function windmillRotor() {
  const G = new Geo();
  const wood = lin(0x7a5230), cloth = lin(0xf6efdc);
  G.ball(0.62, [0, 0, 0.2], wood, D_WOOD, [1, 1, 1.1], 14);
  for (let k = 0; k < 4; k++) {
    const S = new Geo();
    S.bbox([0.28, 8.6, 0.26], [0, 4.3, 0], wood, D_WOOD);
    for (let i = 0; i < 15; i++) S.box([1.9, 0.07, 0.07], [1.05, 1.7 + i * 0.48, 0.05], wood, D_WOOD);
    for (const x of [0.75, 1.4, 1.98]) S.box([0.07, 6.9, 0.07], [x, 5.05, 0.09], wood, D_WOOD);
    S.quad([0.22, 2.0, -0.02], [1.96, 2.0, -0.02], [1.96, 8.2, 0.12], [0.22, 8.2, 0.12], [0, 0, 1, 1], cloth, [M_SAIL, 0.7, 0.55, 0], vnorm([0, 0, 1]));
    G.merge(S, mat4([0, 0, 0.35], [0, 0, 0]).multiply(new THREE.Matrix4().makeRotationZ(k * Math.PI / 2)));
  }
  return G;
}

// ── red land: cliff dwellings of sun-dried brick, with ladders and roof beams ──
function adobeBlock(seed) {
  const r = rng(seed), G = new Geo();
  const cols = [0xd8905a, 0xc9784a, 0xe4a870, 0xb86a42, 0xe8b884].map(lin);
  const w = r.range(3, 4.6), h = r.range(2.4, 3.1), d = r.range(3, 4);
  const room = (x, y, z, w2, h2, d2, col) => {
    G.bbox([w2, h2, d2], [x, y + h2 / 2, z], col, D_PLASTER, [0, 0, 0], 0.28);
    G.bbox([w2 + 0.18, 0.3, d2 + 0.18], [x, y + h2 + 0.06, z], scale3(col, 1.1), D_PLASTER, [0, 0, 0], 0.12);
    for (let i = 0; i < 4; i++) G.cyl(0.09, 0.09, 0.7, 7, [x - w2 * 0.36 + i * w2 * 0.24, y + h2 - 0.28, z + d2 / 2 + 0.22], lin(0x6a4326), D_WOOD, [Math.PI / 2, 0, 0]);
    const n = r.int(1, 2);
    for (let i = 0; i < n; i++) windowAt(G, [x + (n === 1 ? r.range(-0.6, 0.6) : (i - 0.5) * w2 * 0.46), y + h2 * 0.55, z + d2 / 2 + 0.01], 0.55, 0.7, 0, r() < 0.5 ? 1.3 : 0.05, lin(r.pick([0x2a7a8a, 0x6a4326, 0x2a5aa0])));
  };
  const c = r.pick(cols);
  room(0, 0, 0, w, h, d, c);
  G.bbox([0.95, 1.8, 0.1], [w * 0.3 * r.sign(), 0.9, d / 2 + 0.02], lin(0x2c1a10), D_WOOD);
  if (r() < 0.75) room(r.range(-0.8, 0.8), h + 0.15, -0.5, w * 0.62, h * 0.8, d * 0.65, r.pick(cols));
  const lx = r.range(-w * 0.4, w * 0.4);
  for (const s of [-0.28, 0.28]) G.rod([lx + s, 0, d / 2 + 1.1], [lx + s, h + 0.9, d / 2 + 0.1], 0.05, 0.05, 5, lin(0x8a6438), D_WOOD);
  for (let i = 1; i < 9; i++) G.rod([lx - 0.28, i * 0.36, d / 2 + 1.1 - i * 0.111], [lx + 0.28, i * 0.36, d / 2 + 1.1 - i * 0.111], 0.035, 0.035, 4, lin(0x8a6438), D_WOOD);
  for (let i = 0; i < 4; i++) G.ball(0.2, [r.range(-w / 2, w / 2), h + 0.35, d / 2 - 0.2], lin(r.pick([0xb8481c, 0x2a8a8a, 0xe8a020])), [M_METAL, 0.35, 0, 0], [1, 1.2, 1], 8);
  return G;
}
function gardenTerrace(seed, len) {
  const r = rng(seed), G = new Geo();
  G.bbox([len, 1.2, 0.55], [0, 0.1, 1.5], lin(0xb4744a), D_STONE);
  G.box([len - 0.2, 0.25, 2.9], [0, 0.55, 0], lin(0x4a2a18), [M_PLAIN, 0.95, 0, 0]);
  const pal = [0x3f9a2a, 0x62b832, 0x2e7a30, 0x8cc034];
  for (let i = 0; i < len * 3.4; i++) {
    const x = r.range(-len / 2 + 0.3, len / 2 - 0.3), z = r.range(-1.1, 1.1);
    const S = new Geo();
    crossCards(S, r, 2, 0.75, r.range(0.4, 0.8), T_SHRUB, lin(r.pick(pal)), 0.6, 0.15);
    G.merge(S, mat4([x, 0.62, z]));
    if (r() < 0.16) G.ball(0.12, [x, 0.85, z + 0.2], lin(r.pick([0xe83a14, 0xf8b018, 0x9a2ab8])), [M_METAL, 0.4, 0, 0], [1, 1, 1], 6);
  }
  return G;
}

// ── green land: a stepped temple the forest is taking back ──
function temple(seed) {
  const r = rng(seed), G = new Geo(), leaves = new Geo();
  const stone = lin(0xa89a76), dark = lin(0x6a5e46), pale = lin(0xc2b28a);
  let y = 0, w = 31;
  const tiers = [];
  for (let t = 0; t < 5; t++) {
    const h = 3.6 - t * 0.2;
    // each tier is built of individual weathered blocks
    for (let side = 0; side < 4; side++) {
      const n = Math.round(w / 2.2);
      for (let i = 0; i < n; i++) {
        const along = -w / 2 + (i + 0.5) * w / n;
        for (let c = 0; c < 3; c++) {
          const bh = h / 3, off = r.range(-0.09, 0.07);
          const a = side * Math.PI / 2;
          const dz = w / 2 - 0.55 + off;
          const p = [Math.cos(a) * along + Math.sin(a) * dz, y + bh * (c + 0.5), -Math.sin(a) * along + Math.cos(a) * dz];
          G.bbox([w / n - 0.04, bh - 0.04, 1.1], p, scale3(r() < 0.18 ? dark : stone, r.range(0.85, 1.15)), D_STONE_MOSS, [0, a, 0], 0.09);
        }
      }
    }
    G.box([w - 1.4, h, w - 1.4], [0, y + h / 2, 0], dark, D_STONE_MOSS);
    G.bbox([w + 0.7, 0.42, w + 0.7], [0, y + h + 0.05, 0], pale, D_STONE_MOSS);
    tiers.push([y, h, w]);
    y += h + 0.25; w -= 4.7;
  }
  // great stair on the front
  const steps = Math.round(y / 0.42);
  for (let i = 0; i < steps; i++) {
    const f = i / steps;
    G.bbox([5.2, 0.44, 0.75], [0, i * 0.42 + 0.2, lerp(31 / 2 + 3.6, w / 2 + 3.0, f)], scale3(pale, r.range(0.85, 1.1)), D_STONE_MOSS);
  }
  for (const s of [-1, 1]) {
    G.rod([s * 3.1, 0.4, 31 / 2 + 4.0], [s * 3.1, y + 0.2, w / 2 + 3.2], 0.55, 0.42, 6, stone, D_STONE_MOSS);
    G.bbox([1.4, 1.4, 1.4], [s * 3.1, 0.7, 31 / 2 + 4.4], stone, D_STONE_MOSS, [0, 0, 0], 0.4);
  }
  // shrine
  G.bbox([8.2, 4.2, 6.2], [0, y + 2.1, -0.6], stone, D_STONE_MOSS, [0, 0, 0], 0.2);
  G.box([2.0, 2.8, 0.3], [0, y + 1.4, 2.58], lin(0x14100a), [M_PLAIN, 1, 0, 0]);
  for (const x of [-2.9, -1.45, 1.45, 2.9]) G.cyl(0.34, 0.42, 3.6, 12, [x, y + 1.8, 3.1], pale, D_STONE_MOSS);
  G.bbox([9.4, 0.65, 7.6], [0, y + 4.45, -0.4], pale, D_STONE_MOSS);
  G.bbox([7.4, 0.9, 5.6], [0, y + 5.2, -0.6], stone, D_STONE_MOSS);
  for (let i = -3; i <= 3; i++) G.bbox([0.7, 2.1 - Math.abs(i) * 0.22, 1.1], [i * 0.98, y + 6.5 - Math.abs(i) * 0.1, -0.6], pale, D_STONE_MOSS, [0, 0, 0], 0.2);
  // fallen blocks
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = r.range(17, 23);
    G.bbox([r.range(0.8, 2.2), r.range(0.5, 1.1), r.range(0.8, 1.5)], [Math.cos(a) * d, r.range(0.1, 0.5), Math.sin(a) * d], scale3(stone, r.range(0.7, 1.1)), D_STONE_MOSS, [r.range(-0.3, 0.3), r() * 3, r.range(-0.3, 0.3)], 0.14);
  }
  // vines pouring over the ledges, shrubs sprouting from the joints
  const vcols = [0x4c9a24, 0x6ab42c, 0x2f7a22].map(lin);
  for (const [ty, th, tw] of tiers) {
    for (let i = 0; i < 52; i++) {
      const side = r.int(0, 3), a = side * Math.PI / 2, along = r.range(-tw / 2, tw / 2);
      if (side === 0 && Math.abs(along) < 3.6) continue;
      const dz = tw / 2 + 0.14, len = r.range(0.8, th * 0.62);
      const p = [Math.cos(a) * along + Math.sin(a) * dz, ty + th - len + 0.35, -Math.sin(a) * along + Math.cos(a) * dz];
      G.card(p, [Math.cos(a) * r.range(0.6, 1.2), 0, -Math.sin(a) * r.range(0.6, 1.2)], [0, len, 0], T_VINE, r.pick(vcols), [M_FOLIAGE, 0.7, 0.5, 0.15], vnorm([Math.sin(a), 0.7, Math.cos(a)]));
    }
    for (let i = 0; i < 14; i++) {
      const side = r.int(0, 3), a = side * Math.PI / 2, along = r.range(-tw / 2, tw / 2);
      if (side === 0 && Math.abs(along) < 3.6) continue;
      const dz = tw / 2 - 0.2;
      crownCards(G, r, [Math.cos(a) * along + Math.sin(a) * dz, ty + th + 0.5, -Math.sin(a) * along + Math.cos(a) * dz], r.range(0.6, 1.3), 0.7, 9, 0.5, T_SHRUB, vcols, 0.5, 0.2);
    }
  }
  // a fig tree rooted in the top
  trunkAndLimbs(G, r, 4, 0.28, 3.4, 2, lin(0x8a7a5a), 4);
  crownCards(G, r, [3.5, y + 7.2, -1], 3.4, 2.2, 60, 0.75, T_BROAD, vcols, 0.55, 0.5);
  G.tube([[3.4, y + 5, -1], [3.8, y + 2, 0.6], [4.2, y - 2.5, 2.4], [4.4, y - 7, 5.4]], (t) => 0.3 * (1 - 0.6 * t), 6, lin(0x9a8a66), [M_BARK, 0.9, 0, 0]);
  return G;
}

// ── violet land: a hilltop monastery of honey stone ──
function monastery(seed) {
  const r = rng(seed), G = new Geo();
  const stone = lin(0xd8c49c), stone2 = lin(0xc4ac84), roof = lin(0xb4502a), shade = lin(0x2a1c14);
  const hall = (w, d, h, x, z, ry, rise = w * 0.34) => {
    const S = new Geo();
    S.bbox([w, h + 1.2, d], [0, h / 2 - 0.6, 0], stone, D_STONE, [0, 0, 0], 0.12);
    gableWalls(S, w, d, h, rise, stone, D_STONE);
    gableRoof(S, w, d, h, rise, 0.42, roof);
    const nw = Math.floor(d / 2.8);
    for (const sx of [-1, 1]) for (let i = 0; i < nw; i++) {
      const zz = -d / 2 + (i + 0.5) * d / nw;
      windowAt(S, [sx * (w / 2 + 0.02), h * 0.58, zz], 0.65, 1.5, sx * Math.PI / 2, i % 2 ? 1.2 : 0.15, stone2);
      S.cyl(0.33, 0.33, 0.2, 12, [sx * (w / 2 + 0.02), h * 0.58 + 0.75, zz], stone2, D_STONE, [0, 0, Math.PI / 2]);
      S.bbox([0.55, h * 0.8, 0.5], [sx * (w / 2 + 0.2), h * 0.36, zz + d / nw / 2], stone2, D_STONE);
    }
    G.merge(S, mat4([x, 0, z], [0, ry, 0]));
  };
  hall(9, 24, 9.5, 0, 0, 0);
  // apse
  G.cyl(3.6, 3.6, 8.4, 24, [0, 3.7, -12], stone, D_STONE);
  G.cyl(0.05, 4.0, 3.0, 24, [0, 9.4, -12], roof, D_ROOF);
  // bell tower with open arches
  const tx = 7.2, tz = -6;
  G.bbox([5, 19, 5], [tx, 8.5, tz], stone, D_STONE, [0, 0, 0], 0.15);
  for (let a = 0; a < 4; a++) {
    const an = a * Math.PI / 2, ox = Math.sin(an) * 2.52, oz = Math.cos(an) * 2.52;
    for (const s of [-0.85, 0.85]) {
      const px = tx + ox + Math.cos(an) * s, pz = tz + oz - Math.sin(an) * s;
      G.bbox([0.9, 2.2, 0.14], [px, 15.6, pz], shade, [M_PLAIN, 1, 0, 0], [0, an, 0]);
      G.cyl(0.45, 0.45, 0.14, 12, [px, 16.7, pz], shade, [M_PLAIN, 1, 0, 0], [Math.PI / 2 * Math.cos(an), 0, Math.PI / 2 * -Math.sin(an)]);
    }
    windowAt(G, [tx + ox, 9.5, tz + oz], 0.6, 1.2, an, 0.6, stone2);
  }
  G.bbox([5.7, 0.45, 5.7], [tx, 18.2, tz], stone2, D_STONE);
  G.bbox([5.5, 0.35, 5.5], [tx, 13.6, tz], stone2, D_STONE);
  G.cyl(0.02, 4.1, 5.4, 4, [tx, 21.1, tz], roof, D_ROOF, [0, Math.PI / 4, 0]);
  G.ball(0.28, [tx, 24.1, tz], lin(0xe8b838), [M_METAL, 0.25, 1, 0]);
  G.ball(0.7, [tx, 15.3, tz], lin(0x8a6a30), [M_METAL, 0.3, 1, 0], [1, 1.1, 1], 14);
  // cloister: arcades around a garden
  const cx = -14, cz = 3, half = 8.5;
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2;
    const S = new Geo();
    for (let i = 0; i <= 7; i++) {
      const x = -half + i * (2 * half / 7);
      S.cyl(0.2, 0.22, 2.7, 10, [x, 1.35, half], stone, D_STONE);
      S.bbox([0.6, 0.28, 0.6], [x, 2.8, half], stone2, D_STONE);
      if (i < 7) {
        const xm = x + half / 7;
        for (let k = 0; k <= 8; k++) {
          const an = Math.PI * k / 8;
          S.bbox([0.42, 0.34, 0.5], [xm - Math.cos(an) * (half / 7 - 0.1), 2.9 + Math.sin(an) * 0.85, half], stone, D_STONE, [0, 0, an - Math.PI / 2], 0.06);
        }
      }
    }
    S.bbox([2 * half + 0.6, 0.6, 0.7], [0, 4.1, half], stone, D_STONE);
    S.bbox([2 * half + 3.4, 0.16, 2.7], [0, 4.75, half + 1.0], roof, D_ROOF, [0.3, 0, 0]);
    S.bbox([2 * half + 3.4, 4.6, 0.6], [0, 2.0, half + 2.2], stone, D_STONE);
    G.merge(S, mat4([cx, 0, cz], [0, a, 0]));
  }
  G.cyl(1.6, 1.7, 0.7, 20, [cx, 0.3, cz], stone2, D_STONE);
  G.cyl(1.35, 1.35, 0.1, 20, [cx, 0.62, cz], lin(0x2a7a9a), [M_GLASSDARK, 0.05, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    for (let k = 0; k < 26; k++) {
      const S = new Geo();
      crossCards(S, r, 2, 0.9, 0.7, T_LAVENDER, [1, 1, 1], 0.5, 0.2);
      G.merge(S, mat4([cx + Math.cos(a) * 4.4 + r.range(-1.8, 1.8), 0, cz + Math.sin(a) * 4.4 + r.range(-1.8, 1.8)]));
    }
  }
  hall(7, 15, 6.4, -14, 19, Math.PI / 2);
  hall(6, 11, 5.0, 12, 11, Math.PI / 2);
  // precinct wall
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * TAU;
    if (Math.abs(a - Math.PI / 2) < 0.12) continue;
    const rx = 31, rz = 27;
    const p = [Math.cos(a) * rx - 4, 0.6, Math.sin(a) * rz + 3];
    const tang = Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx);
    G.bbox([3.2, 2.6, 0.8], p, scale3(stone2, r.range(0.92, 1.06)), D_STONE, [0, tang, 0], 0.12);
  }
  return G;
}

// ── blue land: lighthouse (bands of paint, nothing written) ──
function lighthouse() {
  const G = new Geo();
  const white = lin(0xf6f2ea), red = lin(0xd8261a);
  G.cyl(3.4, 3.9, 1.6, 28, [0, 0.8, 0], lin(0x8a8072), D_STONE);
  let y = 1.6;
  for (let i = 0; i < 6; i++) {
    const r0 = lerp(2.7, 1.55, i / 6), r1 = lerp(2.7, 1.55, (i + 1) / 6);
    G.cyl(r1, r0, 3.0, 28, [0, y + 1.5, 0], i % 2 ? red : white, D_PLASTER);
    y += 3.0;
  }
  for (let i = 1; i < 5; i++) windowAt(G, [0, 1.6 + i * 3.6, lerp(2.7, 1.55, (i * 3.6) / 18) + 0.04], 0.5, 0.8, 0, 0.8, lin(0x4a4038));
  G.cyl(2.3, 2.1, 0.35, 28, [0, y + 0.15, 0], lin(0x33302c), [M_METAL, 0.4, 0, 0]);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; G.cyl(0.04, 0.04, 1.0, 5, [Math.cos(a) * 2.2, y + 0.8, Math.sin(a) * 2.2], lin(0x2a2824), [M_METAL, 0.4, 0, 0]); }
  G.add(new THREE.TorusGeometry(2.2, 0.06, 6, 48), mat4([0, y + 1.32, 0], [Math.PI / 2, 0, 0]), lin(0x2a2824), [M_METAL, 0.4, 0, 0]);
  G.cyl(1.25, 1.25, 2.0, 12, [0, y + 1.35, 0], lin(0xbfe8ff), [M_GLASSDARK, 0.05, 0, 0], [0, 0, 0], true);
  G.ball(0.55, [0, y + 1.3, 0], lin(0xffd070), [M_EMIT, 0.5, 9, 0], [1, 1.2, 1], 14);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; G.cyl(0.07, 0.07, 2.0, 6, [Math.cos(a) * 1.27, y + 1.35, Math.sin(a) * 1.27], lin(0x2a2824), [M_METAL, 0.4, 0, 0]); }
  G.ball(1.55, [0, y + 2.35, 0], red, [M_METAL, 0.35, 0.3, 0], [1, 0.72, 1], 20);
  G.cyl(0.06, 0.06, 1.3, 6, [0, y + 3.9, 0], lin(0xd8b040), [M_METAL, 0.3, 1, 0]);
  return G;
}

// ── indigo land: towers with lit windows, domes, viaducts, bridges ──
const TOWER_BODY = [0x39345e, 0x2c3a68, 0x4a3260, 0x31506c, 0x55395a, 0x26284e].map(lin);
const NEON = [0xff2a9c, 0x22d8ff, 0xa24aff, 0xff7a2a, 0x2affc0, 0xff3a5a].map(lin);
function facadeBox(G, w, h, d, y, col, glow, cx = 0, cz = 0) {
  const hw = w / 2, hd = d / 2;
  let run = 0;
  const face = (x0, z0, x1, z1, n) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const D = [M_FACADE, 0.5, glow, 0];
    const a = G.vert(cx + x0, y, cz + z0, ...n, run, y, col, D), b = G.vert(cx + x1, y, cz + z1, ...n, run + len, y, col, D);
    const c = G.vert(cx + x1, y + h, cz + z1, ...n, run + len, y + h, col, D), e = G.vert(cx + x0, y + h, cz + z0, ...n, run, y + h, col, D);
    G.tri(a, b, c); G.tri(a, c, e);
    run += len + 0.7;
  };
  face(-hw, hd, hw, hd, [0, 0, 1]); face(hw, hd, hw, -hd, [1, 0, 0]);
  face(hw, -hd, -hw, -hd, [0, 0, -1]); face(-hw, -hd, -hw, hd, [-1, 0, 0]);
  G.quad([cx - hw, y + h, cz + hd], [cx + hw, y + h, cz + hd], [cx + hw, y + h, cz - hd], [cx - hw, y + h, cz - hd], [0, 0, 1, 1], scale3(col, 0.6), [M_PLAIN, 0.8, 0, 0], [0, 1, 0]);
}
function roofClutter(G, r, w, d, y) {
  for (let i = 0; i < 5; i++) G.bbox([r.range(0.8, 2.2), r.range(0.5, 1.4), r.range(0.8, 2.2)], [r.range(-w * 0.3, w * 0.3), y + 0.5, r.range(-d * 0.3, d * 0.3)], lin(0x4a4668), [M_METAL, 0.5, 0, 0]);
  for (const s of [-1, 1]) {
    G.box([w, 0.55, 0.22], [0, y + 0.27, s * (d / 2 - 0.1)], lin(0x5a5478), [M_PLAIN, 0.8, 0, 0]);
    G.box([0.22, 0.55, d], [s * (w / 2 - 0.1), y + 0.27, 0], lin(0x5a5478), [M_PLAIN, 0.8, 0, 0]);
  }
  if (r() < 0.5) { G.cyl(1.0, 1.0, 1.7, 14, [w * 0.2, y + 2.2, -d * 0.2], lin(0x8a5a3a), D_WOOD); G.cyl(0.05, 1.1, 0.7, 14, [w * 0.2, y + 3.4, -d * 0.2], lin(0x5a4a40), D_ROOF); for (const s of [-1, 1]) G.cyl(0.08, 0.08, 1.4, 5, [w * 0.2 + s * 0.6, y + 0.7, -d * 0.2], lin(0x33302c), [M_METAL, 0.5, 0, 0]); }
}
function tower(seed, lod) {
  const r = rng(seed), G = new Geo();
  const kind = r.int(0, 3);
  const h = r.range(16, 46) * (r() < 0.12 ? 1.35 : 1);
  const w = r.range(8.5, 13), d = r.range(9, 15);
  const col = r.pick(TOWER_BODY), neon = r.pick(NEON), glow = r.range(2.0, 3.4);
  const edge = (x, z, y0, y1) => G.box([0.2, y1 - y0, 0.2], [x, (y0 + y1) / 2, z], neon, [M_EMIT, 0.5, 4.2, 0]);
  const ring = (w2, d2, y) => {
    for (const s of [-1, 1]) { G.box([w2 + 0.3, 0.22, 0.22], [0, y, s * d2 / 2], neon, [M_EMIT, 0.5, 4.2, 0]); G.box([0.22, 0.22, d2 + 0.3], [s * w2 / 2, y, 0], neon, [M_EMIT, 0.5, 4.2, 0]); }
  };
  if (kind === 0) {                                      // stepped
    facadeBox(G, w, h * 0.55, d, -0.5, col, glow);
    facadeBox(G, w * 0.76, h * 0.28, d * 0.76, h * 0.55 - 0.5, col, glow);
    facadeBox(G, w * 0.5, h * 0.2, d * 0.5, h * 0.83 - 0.5, col, glow);
    if (r() < 0.7) ring(w * 0.76, d * 0.76, h * 0.83 - 0.5);
    G.cyl(0.02, w * 0.2, h * 0.14, 4, [0, h * 1.1 - 0.5, 0], neon, [M_EMIT, 0.5, 1.6, 0], [0, Math.PI / 4, 0]);
  } else if (kind === 1) {                               // slab with roof garden of machines
    facadeBox(G, w, h, d, -0.5, col, glow);
    if (lod === 0) roofClutter(G, r, w, d, h - 0.5);
    if (r() < 0.55) for (const sx of [-1, 1]) edge(sx * w / 2, d / 2, 2, h - 0.5);
  } else if (kind === 2) {                               // round tower with a glowing crown
    const R = Math.min(w, d) * 0.52, seg = lod === 0 ? 28 : 12;
    const g = new THREE.CylinderGeometry(R, R, h, seg, 1, true);
    const P = g.attributes.position, uvA = g.attributes.uv;
    for (let i = 0; i < P.count; i++) uvA.setXY(i, uvA.getX(i) * TAU * R, P.getY(i) + h / 2);
    G.add(g, mat4([0, h / 2 - 0.5, 0]), col, [M_FACADE, 0.5, glow, 0]); g.dispose();
    G.cyl(R + 0.25, R + 0.25, 0.6, seg, [0, h - 0.2, 0], neon, [M_EMIT, 0.5, 3.6, 0]);
    G.ball(R * 0.92, [0, h + 0.1, 0], scale3(col, 1.6), [M_METAL, 0.2, 1, 0], [1, 0.55, 1], seg);
    G.cyl(0.08, 0.16, 5, 6, [0, h + R * 0.5 + 2.4, 0], lin(0x9a96c0), [M_METAL, 0.3, 1, 0]);
    G.ball(0.35, [0, h + R * 0.5 + 5, 0], neon, [M_EMIT, 0.5, 7, 0]);
  } else {                                               // twin shafts joined by a bridge
    for (const s of [-1, 1]) {
      const hh = h * (s > 0 ? 1 : 0.82);
      facadeBox(G, w * 0.42, hh, d * 0.7, -0.5, col, glow, s * w * 0.3, 0);
      G.box([w * 0.44, 0.35, d * 0.72], [s * w * 0.3, hh - 0.35, 0], neon, [M_EMIT, 0.5, 3.4, 0]);
    }
    facadeBox(G, w * 0.2, 3.2, d * 0.35, h * 0.55, col, glow * 1.4);
  }
  // lit shopfronts at street level
  if (lod === 0) {
    for (const s of [-1, 1]) {
      G.box([w * 0.94, 0.18, 0.7], [0, 3.0, s * (d / 2 + 0.3)], r.pick(NEON), [M_EMIT, 0.5, 1.5, 0]);
      G.quad([-w * 0.45, 0.3, s * (d / 2 + 0.04)], [w * 0.45, 0.3, s * (d / 2 + 0.04)], [w * 0.45, 2.7, s * (d / 2 + 0.04)], [-w * 0.45, 2.7, s * (d / 2 + 0.04)], [0, 0, 5, 1], [1, 1, 1], D_WIN(2.2), [0, 0, s]);
    }
  }
  return G;
}
function rowHouses(seed) {
  const r = rng(seed), G = new Geo();
  for (let i = 0; i < 4; i++) {
    const S = new Geo();
    const w = r.range(3.4, 4.6), h = r.range(5, 8), d = r.range(6, 8);
    S.box([w, h, d], [0, h / 2 - 0.3, 0], r.pick([0x7a4a6a, 0x4a5a8a, 0x8a5a4a, 0x5a4a7a].map(lin)), D_PLASTER);
    gableWalls(S, w, d, h - 0.3, 1.9, lin(0x5a4a6a), D_PLASTER);
    gableRoof(S, w, d, h - 0.3, 1.9, 0.25, lin(r.pick([0x3a3a6a, 0x6a2a4a, 0x2a4a5a])));
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) for (const x of [-0.9, 0.9]) {
      const y = 1.2 + f * 1.9;
      if (y > h - 1) continue;
      const z = s * (d / 2 + 0.03);
      S.quad([x - 0.45, y, z], [x + 0.45, y, z], [x + 0.45, y + 1.1, z], [x - 0.45, y + 1.1, z], [0, 0, 1, 1], [1, 1, 1], D_WIN(r() < 0.7 ? r.range(1.4, 3.0) : 0.1), [0, 0, s]);
    }
    for (const s of [-1, 1]) {
      S.bbox([0.95, 1.9, 0.12], [0, 0.65, s * (d / 2 + 0.05)], lin(r.pick([0x2a6a6a, 0x8a2a3a, 0x3a3a8a, 0xa86a2a])), D_WOOD);
      S.box([1.35, 0.1, 0.5], [0, 1.74, s * (d / 2 + 0.22)], lin(0x4a3a5a), D_WOOD);
      S.box([w + 0.04, 0.16, 0.16], [0, h - 0.4, s * (d / 2 + 0.05)], lin(0x9a8aa8), D_STONE);
      S.box([w + 0.04, 0.4, 0.14], [0, 0.0, s * (d / 2 + 0.04)], lin(0x4a4458), D_STONE);
    }
    if (i === 0 || i === 3) {
      const sx = i === 0 ? -1 : 1;
      for (let f = 0; f < 3; f++) for (const z of [-d * 0.26, d * 0.26]) {
        const y = 1.75 + f * 1.9;
        if (y > h - 0.9) continue;
        windowAt(S, [sx * (w / 2 + 0.01), y, z], 0.8, 1.05, sx * Math.PI / 2, r() < 0.65 ? r.range(1.2, 2.6) : 0.1, lin(0x2e2844));
      }
      S.box([0.16, 0.16, d], [sx * (w / 2 + 0.04), h - 0.4, 0], lin(0x9a8aa8), D_STONE);
      S.box([0.12, 0.12, d], [sx * (w / 2 + 0.03), 2.9, 0], lin(0x9a8aa8), D_STONE);
    }
    S.cyl(0.07, 0.07, h, 6, [-w / 2 + 0.12, h / 2 - 0.3, d / 2 + 0.1], lin(0x2a2838), [M_METAL, 0.4, 0, 0]);
    G.merge(S, mat4([(i - 1.5) * 4.4, 0, r.range(-0.8, 0.8)]));
  }
  return G;
}
function domedHall(seed) {
  const r = rng(seed), G = new Geo();
  G.cyl(6.2, 6.6, 7, 32, [0, 3.2, 0], lin(0x8a7aa8), D_STONE);
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * TAU;
    G.cyl(0.28, 0.32, 6, 10, [Math.cos(a) * 7.1, 3, Math.sin(a) * 7.1], lin(0xd8cce8), D_STONE);
    windowAt(G, [Math.sin(a + 0.157) * 6.45, 3.4, Math.cos(a + 0.157) * 6.45], 0.9, 2.4, a + 0.157, 2.6, lin(0x6a5a80));
  }
  G.cyl(7.8, 7.8, 0.8, 32, [0, 6.5, 0], lin(0xc8bcd8), D_STONE);
  G.ball(5.6, [0, 6.8, 0], lin(0x2ad0c8), [M_METAL, 0.18, 1.2, 0], [1, 0.9, 1], 40);
  G.add(new THREE.TorusGeometry(5.7, 0.16, 8, 64), mat4([0, 7.1, 0], [Math.PI / 2, 0, 0]), lin(0xffb040), [M_EMIT, 0.5, 4, 0]);
  G.cyl(0.9, 1.1, 2.2, 12, [0, 12.4, 0], lin(0xd8cce8), D_STONE);
  G.ball(0.9, [0, 13.6, 0], lin(0xffc060), [M_EMIT, 0.5, 5, 0]);
  return G;
}
function lampPost() {
  const G = new Geo();
  G.cyl(0.07, 0.11, 4.6, 7, [0, 2.3, 0], lin(0x2a2838), [M_METAL, 0.4, 0, 0]);
  G.box([0.55, 0.07, 0.07], [0.25, 4.55, 0], lin(0x2a2838), [M_METAL, 0.4, 0, 0]);
  G.ball(0.2, [0.52, 4.38, 0], lin(0xffbe64), [M_EMIT, 0.5, 7, 0], [1, 0.8, 1], 8);
  return G;
}
// one 16 m span of viaduct, running along X, deck at height h
function viaductSpan(h) {
  const G = new Geo();
  const stone = lin(0x8a7aa0), dark = lin(0x5a4e74);
  G.bbox([2.6, h, 4.6], [-8, h / 2 - 1, 0], stone, D_STONE, [0, 0, 0], 0.2);
  G.bbox([3.2, 1.2, 5.2], [-8, 0.2, 0], dark, D_STONE);
  for (let k = 0; k <= 18; k++) {
    const a = Math.PI * k / 18;
    const x = -Math.cos(a) * 6.8, y = h - 6.2 + Math.sin(a) * 4.6;
    G.bbox([1.35, 0.8, 4.4], [x, y, 0], stone, D_STONE, [0, 0, Math.PI / 2 - a + Math.PI], 0.07);
  }
  G.box([16, 1.3, 4.5], [0, h - 0.8, 0], stone, D_STONE);
  G.bbox([16, 0.4, 5.4], [0, h + 0.05, 0], dark, D_STONE);
  for (const s of [-1, 1]) {
    G.box([16, 0.12, 0.12], [0, h + 1.2, s * 2.55], lin(0x3a3450), [M_METAL, 0.4, 0, 0]);
    for (let i = 0; i < 12; i++) G.box([0.09, 0.95, 0.09], [-8 + i * 1.36, h + 0.7, s * 2.55], lin(0x3a3450), [M_METAL, 0.4, 0, 0]);
    G.box([0.09, 0.16, 16], [0, h + 0.33, s * 0.75], lin(0xb8b0c8), [M_METAL, 0.25, 1, 0], [0, Math.PI / 2, 0]);
    G.ball(0.18, [-8, h + 1.6, s * 2.55], lin(0xffc070), [M_EMIT, 0.5, 6, 0]);
  }
  return G;
}
function trainCar(head) {
  const G = new Geo();
  const body = lin(0xe8e4f4), stripe = lin(0xff4a7a);
  G.bbox([9.6, 2.7, 2.9], [0, 1.9, 0], body, [M_METAL, 0.28, 0.6, 0], [0, 0, 0], 0.7);
  G.bbox([9.62, 0.34, 2.94], [0, 1.15, 0], stripe, [M_METAL, 0.3, 0.4, 0]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = -3.6 + i * 1.2, z = s * 1.46;
      G.quad([x - 0.42, 1.65, z], [x + 0.42, 1.65, z], [x + 0.42, 2.65, z], [x - 0.42, 2.65, z], [0, 0, 1, 1], [1, 1, 1], D_WIN(3.2), [0, 0, s]);
    }
    for (const bx of [-3.2, 3.2]) G.cyl(0.46, 0.46, 0.2, 14, [bx, 0.5, s * 1.1], lin(0x22202a), [M_METAL, 0.5, 0, 0], [Math.PI / 2, 0, 0]);
  }
  G.box([8.4, 0.4, 2.2], [0, 0.72, 0], lin(0x2a2834), [M_METAL, 0.5, 0, 0]);
  if (head) {
    G.ball(1.4, [4.8, 1.9, 0], body, [M_METAL, 0.25, 0.6, 0], [1.1, 0.96, 1.02], 20);
    G.ball(0.9, [5.6, 2.3, 0], lin(0x1a2a4a), [M_GLASSDARK, 0.05, 0, 0], [0.8, 0.6, 1.2], 14);
    for (const s of [-0.7, 0.7]) G.ball(0.2, [6.27, 1.45, s], lin(0xfff2d0), [M_EMIT, 0.5, 14, 0]);
  }
  return G;
}
// a small saloon, nose along +X, wheels on y = 0 (paint comes from the instance colour)
function cityCar() {
  const G = new Geo();
  const paint = [1, 1, 1], dark = lin(0x121016), glass = lin(0x182036), P = [M_METAL, 0.22, 0.8, 0], GL = [M_GLASSDARK, 0.04, 0, 0];
  // a side silhouette, extruded across the width with rounded shoulders
  const shell = (width, round, draw, col, dat) => {
    const sh = new THREE.Shape();
    draw(sh);
    const g = new THREE.ExtrudeGeometry(sh, { depth: width - 2 * round, bevelThickness: round, bevelSize: round * 0.6, bevelOffset: -round * 0.6, bevelSegments: 4, curveSegments: 12 });
    G.add(g, mat4([0, 0, -(width - 2 * round) / 2]), col, dat);
    g.dispose();
  };
  shell(1.76, 0.22, (h) => {
    h.moveTo(-2.06, 0.40); h.lineTo(2.02, 0.40); h.quadraticCurveTo(2.16, 0.46, 2.12, 0.68);
    h.quadraticCurveTo(2.06, 0.84, 1.55, 0.88); h.quadraticCurveTo(1.1, 0.96, 0.82, 1.0); h.lineTo(-1.45, 1.02);
    h.quadraticCurveTo(-2.08, 1.02, -2.12, 0.78); h.quadraticCurveTo(-2.15, 0.46, -2.06, 0.40);
  }, paint, P);
  shell(1.56, 0.2, (h) => {
    h.moveTo(0.95, 0.92); h.quadraticCurveTo(0.42, 1.40, 0.02, 1.47); h.quadraticCurveTo(-0.45, 1.53, -0.82, 1.46);
    h.quadraticCurveTo(-1.2, 1.34, -1.58, 0.92); h.lineTo(0.95, 0.92);
  }, glass, GL);
  shell(1.50, 0.18, (h) => {
    h.moveTo(0.22, 1.40); h.quadraticCurveTo(-0.3, 1.58, -0.98, 1.40); h.quadraticCurveTo(-0.35, 1.47, 0.22, 1.40);
  }, paint, P);
  G.box([0.09, 0.46, 1.57], [-0.38, 1.2, 0], paint, P);
  G.box([3.9, 0.2, 1.5], [0, 0.38, 0], dark, [M_PLAIN, 0.9, 0, 0]);
  for (const sx of [-1.35, 1.35]) for (const sz of [-1, 1]) {
    G.cyl(0.34, 0.34, 0.24, 16, [sx, 0.34, sz * 0.8], dark, [M_PLAIN, 0.85, 0, 0], [Math.PI / 2, 0, 0]);
    G.cyl(0.19, 0.19, 0.04, 12, [sx, 0.34, sz * 0.93], lin(0xb8b4c4), [M_METAL, 0.25, 1, 0], [Math.PI / 2, 0, 0]);
  }
  for (const sz of [-0.55, 0.55]) {
    G.box([0.08, 0.14, 0.34], [2.09, 0.66, sz], lin(0xfff0cc), [M_EMIT, 0.5, 5.0, 0]);
    G.box([0.08, 0.14, 0.34], [-2.09, 0.7, sz], lin(0xff2014), [M_EMIT, 0.5, 3.0, 0]);
    G.ball(0.12, [0.84, 1.04, sz * 1.74], paint, P, [0.8, 0.65, 1.0], 10);
  }
  return G;
}
function cityBridge(len) {
  const G = new Geo();
  const stone = lin(0xb0a0c4);
  G.box([7, 0.55, len], [0, 2.3, 0], stone, D_STONE);
  for (const s of [-1, 1]) {
    G.bbox([0.35, 0.8, len], [s * 3.4, 2.9, 0], stone, D_STONE);
    for (let k = 0; k <= 16; k++) {
      const f = k / 16, z = (f - 0.5) * len;
      const y = -1.3 + Math.sin(Math.PI * f) * 3.1;
      G.bbox([0.7, 0.55, len / 15], [s * 3.1, y, z], stone, D_STONE, [-Math.cos(Math.PI * f) * Math.PI * 3.1 / len, 0, 0], 0.06);
      if (k % 4 === 0) {
        G.cyl(0.06, 0.09, 1.9, 6, [s * 3.4, 4.2, z], lin(0x2a2838), [M_METAL, 0.4, 0, 0]);
        G.ball(0.26, [s * 3.4, 5.3, z], lin(0xffc878), [M_EMIT, 0.5, 8, 0]);
      }
    }
    G.box([0.12, 0.12, len], [s * 3.6, 2.45, 0], lin(0x44e0ff), [M_EMIT, 0.5, 3.5, 0]);
  }
  return G;
}

// ── violet land: wisteria pergola, one 3 m bay running along Z ──
function wisteriaBay(seed) {
  const r = rng(seed), G = new Geo();
  const wood = lin(0x6a4a34), W = 4.2, H = 3.3;
  for (const s of [-1, 1]) {
    G.cyl(0.13, 0.17, H + 0.4, 8, [s * W, H / 2 - 0.2, 0], wood, [M_BARK, 0.9, 0, 0]);
    G.tube([[s * W + 0.1, 0, 0.2], [s * W - s * 0.2, 1.4, -0.15], [s * W + s * 0.15, 2.7, 0.2], [s * (W - 0.8), H + 0.6, 0.5], [s * 1.5, H + 1.5, 1.1]], (t) => 0.17 * (1 - 0.65 * t), 6, lin(0x8a7060), [M_BARK, 0.9, 0, 0]);
  }
  const arch = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arch.push([-Math.cos(a) * W, H + Math.sin(a) * 1.5, 0]); }
  G.tube(arch, 0.09, 6, wood, D_WOOD);
  for (let i = 1; i < 12; i += 2) G.rod(arch[i], [arch[i][0], arch[i][1], 3], 0.045, 0.045, 5, wood, D_WOOD);
  // curtains of bloom
  for (let i = 0; i < 64; i++) {
    const a = r.range(0.03, 0.97) * Math.PI, z = r.range(0, 3);
    const x = -Math.cos(a) * W, y = H + Math.sin(a) * 1.5;
    const side = Math.abs(x) > W * 0.6;
    const len = side ? r.range(0.75, 1.5) : r.range(0.35, 0.82);
    const inset = side ? r.range(-0.2, 0.5) : 0;
    const an = r() * Math.PI;
    G.card([x - Math.sign(x) * inset, y - len * 0.9, z], [Math.cos(an) * 0.4, 0, Math.sin(an) * 0.4], [0, len * 1.15, 0], T_WISTERIA, wisteriaTint(r, z), [M_FLOWER, 0.8, 0.8, 0.5], vnorm([-x * 0.2, 0.9, 0.4]));
  }
  for (let i = 0; i < 46; i++) {
    const a = r.range(0.05, 0.95) * Math.PI, z = r.range(0, 3);
    leafCard(G, r, [-Math.cos(a) * (W + 0.25), H + Math.sin(a) * 1.75, z], [0, H, z], 4, r.range(0.5, 0.8), T_SHRUB, lin(r.pick([0x6ea22e, 0x8aba38, 0x568a2a])), 0.7, 0.5);
  }
  // young leaves hanging through the bloom, on the inside where the walker sees them
  for (let i = 0; i < 30; i++) {
    const a = r.range(0.04, 0.96) * Math.PI, z = r.range(0, 3);
    const x = -Math.cos(a) * (W - 0.5), y = H + Math.sin(a) * 1.15 - r.range(0, 0.3);
    leafCard(G, r, [x, y, z], [0, H - 1, z], 4, r.range(0.26, 0.44), T_SHRUB, lin(r.pick([0x8cc832, 0xb4e044, 0x62a82a])), 0.8, 0.6);
  }
  // a pair of paper lanterns in every bay
  for (const s of [-1, 1]) {
    const lx = s * 2.75, ly = 2.55 + 0.25 * r(), lz = r.range(0.4, 2.6);
    G.rod([lx, ly + 0.2, lz], [lx, H + 0.7, lz], 0.012, 0.012, 3, lin(0x2a2018), [M_PLAIN, 0.6, 0, 0]);
    G.ball(0.17, [lx, ly, lz], lin(0xff8a1e), [M_EMIT, 0.5, 2.6, 0], [1, 1.25, 1], 10);
  }
  // the roof of the arbour as seen from above: leaves and bloom lying over the arch
  for (let i = 0; i < 70; i++) {
    const a = r.range(0.07, 0.93) * Math.PI, z = r.range(0, 3), an = r() * Math.PI * 2, h = r.range(0.34, 0.56);
    const slope = clamp((1.5 * Math.cos(a)) / (W * Math.sin(a)), -1.4, 1.4);
    const ax = [Math.cos(an) * h, Math.cos(an) * h * slope, Math.sin(an) * h];
    const ay = [-Math.sin(an) * h, -Math.sin(an) * h * slope, Math.cos(an) * h];
    const bloom = i % 3 !== 0;
    G.card([-Math.cos(a) * (W + 0.1), H + Math.sin(a) * 1.6 + r.range(0.05, 0.25), z], ax, ay, bloom ? T_WISTERIA : T_SHRUB,
      bloom ? wisteriaTint(r, z) : lin(r.pick([0x6ea22e, 0x8aba38])), bloom ? [M_FLOWER, 0.8, 0.8, 0.5] : [M_FOLIAGE, 0.85, 0.7, 0.5], [0, 1, 0]);
  }
  return G;
}
// drifts of rose, violet, plum and white along the arbour
function wisteriaTint(r, z) {
  const k = r() * 0.75 + 0.25 * ((z * 0.37) % 1);
  if (k < 0.18) return lin(0xfff2fa);
  if (k < 0.52) return mix3(lin(0xff5ab4), lin(0xff9ad4), r());
  if (k < 0.84) return mix3(lin(0xc45ae6), lin(0x9250f0), r());
  return lin(0xe83a96);
}
function stoneWall(seed, len) {
  const r = rng(seed), G = new Geo();
  for (let i = 0; i < len / 0.55; i++) {
    for (let c = 0; c < 2; c++) {
      G.bbox([r.range(0.45, 0.65), r.range(0.28, 0.4), r.range(0.3, 0.45)], [-len / 2 + i * 0.55 + c * 0.27, 0.15 + c * 0.34, r.range(-0.06, 0.06)], scale3(lin(0x9a8e7a), r.range(0.8, 1.2)), [M_ROCK, 0.9, 0, 0], [0, r.range(-0.2, 0.2), r.range(-0.1, 0.1)], 0.09);
    }
  }
  return G;
}
function railFence(len) {
  const G = new Geo();
  const wood = lin(0x7a5a38);
  for (let i = 0; i <= len / 2; i++) G.cyl(0.07, 0.09, 1.1, 6, [-len / 2 + i * 2, 0.45, 0], wood, D_WOOD);
  for (const y of [0.45, 0.85]) G.box([len, 0.09, 0.06], [0, y, 0], wood, D_WOOD);
  return G;
}
