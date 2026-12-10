// ---------- the 40 km dreadnought ----------
// Local frame (metres): bow toward -Z, drive toward +Z, hangar keel underneath.
const DREAD = {
  gallery: v3(0, -2520, -9000),   // where the hero comes to rest
  yard: v3(0, -3150, -6200),
  nozzles: [v3(0, -300, 20350), v3(-1560, 950, 20350), v3(1560, 950, 20350), v3(-1560, -1550, 20350), v3(1560, -1550, 20350)],
  rings: [], trains: null, pods: null, swarm: null, sparkSpots: [], rcs: [], lights: [],
};

const CELL_W = 340, CELL_L = 640;

// one hangar mouth: surround plate, lip, lit recess.  Face at y=0 looking -Y, recess toward +Y.
function hangarCellGeometry() {
  const g = new GB(400);
  const W = CELL_W / 2, L = CELL_L / 2, ow = 138, ol = 280, d = 300;
  const P = (x, y, z) => v3(x, y, z);
  const q = (a, b, c, e, mat, seed) => g.quad(a, b, c, e, mat, seed);
  // surround (normals -Y)
  q(P(-W, 0, -L), P(W, 0, -L), P(W, 0, -ol), P(-W, 0, -ol), MAT.DREAD, 3);
  q(P(-W, 0, ol), P(W, 0, ol), P(W, 0, L), P(-W, 0, L), MAT.DREAD, 4);
  q(P(-W, 0, -ol), P(-ow, 0, -ol), P(-ow, 0, ol), P(-W, 0, ol), MAT.DREAD, 5);
  q(P(ow, 0, -ol), P(W, 0, -ol), P(W, 0, ol), P(ow, 0, ol), MAT.DREAD, 6);
  // recess walls (facing into the bay)
  q(P(-ow, 0, -ol), P(-ow, d, -ol), P(-ow, d, ol), P(-ow, 0, ol), MAT.DREADDARK, 7);
  q(P(ow, 0, ol), P(ow, d, ol), P(ow, d, -ol), P(ow, 0, -ol), MAT.DREADDARK, 8);
  q(P(ow, 0, -ol), P(ow, d, -ol), P(-ow, d, -ol), P(-ow, 0, -ol), MAT.DREADDARK, 9);
  q(P(-ow, 0, ol), P(-ow, d, ol), P(ow, d, ol), P(ow, 0, ol), MAT.DREADDARK, 10);
  // lit back wall
  q(P(-ow, d, -ol), P(ow, d, -ol), P(ow, d, ol), P(-ow, d, ol), MAT.DECKLIT, 11);
  // work lights along the walls
  for (const sx of [-1, 1]) {
    g.box(TRS(sx * (ow - 3), 60, 0), 4, 7, ol * 1.8, MAT.DWINDOW, 12 + sx);
    g.box(TRS(sx * (ow - 3), 210, 0), 4, 5, ol * 1.8, MAT.DWINDOW, 14 + sx);
  }
  // lip and guide lamps
  for (const sx of [-1, 1]) g.box(TRS(sx * (ow + 7), -5, 0), 14, 12, ol * 2 + 28, MAT.DREADDARK, 15);
  for (const sz of [-1, 1]) g.box(TRS(0, -5, sz * (ol + 7)), ow * 2, 12, 14, MAT.DORANGE, 16);
  for (let i = -2; i <= 2; i++) for (const sx of [-1, 1]) g.box(TRS(sx * (ow + 7), -13, i * 110), 6, 4, 10, i % 2 ? MAT.L_AMBER : MAT.L_CYAN, i);
  return g.build();
}

// plate with random raised armour panels over [x0,x1]x[z0,z1] facing along local +n of basis M
function armourPlate(g, R, M, w, l, pw, pl, lift = 18) {
  const nx = Math.max(1, Math.round(w / pw)), nz = Math.max(1, Math.round(l / pl));
  const sw = w / nx, sl = l / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x0 = -w / 2 + i * sw, z0 = -l / 2 + j * sl;
    const h = R.r(0, lift), gap = 5;
    const t = R.n();
    const mat = t < 0.74 ? MAT.DREAD : t < 0.86 ? MAT.DREADDARK : t < 0.92 ? MAT.DORANGE : t < 0.97 ? MAT.DTEAL : MAT.DGOLD;
    g.box(mm(M, TRS(x0 + sw / 2, h / 2, z0 + sl / 2)), sw - gap, h + 2, sl - gap, mat, i * 17 + j, Math.min(6, h * 0.4));
    if (R.n() < 0.16) g.box(mm(M, TRS(x0 + sw / 2 + R.r(-0.2, 0.2) * sw, h + 14, z0 + sl / 2 + R.r(-0.2, 0.2) * sl)), sw * R.r(0.2, 0.55), R.r(16, 60), sl * R.r(0.2, 0.55), R.pick([MAT.DREAD, MAT.DREADDARK, MAT.METAL]), j);
  }
}

const OCT = (hw, hh, c, cy = 0) => [[hw, -hh + c + cy], [hw, hh - c + cy], [hw - c, hh + cy], [-hw + c, hh + cy], [-hw, hh - c + cy], [-hw, -hh + c + cy], [-hw + c, -hh + cy], [hw - c, -hh + cy]];

function buildDreadnought(shipMat, smat) {
  const root = new THREE.Group();
  const R = new Rand(4242);
  const add = (g, name) => { const m = new THREE.Mesh(g.build(), shipMat); m.name = name; root.add(m); return m; };
  const fmat = makeShipMaterial({ flood: 2.6 });

  // ---- spine: octagonal armoured hull with frames ----
  {
    const g = new GB(200000);
    const secs = [[-14500, 1500, 1350, 600], [-12000, 1750, 1550, 700], [4000, 1750, 1550, 700], [10000, 1600, 1500, 640], [16000, 1250, 1200, 500], [18300, 1000, 950, 400]];
    for (let s = 0; s < secs.length - 1; s++) {
      const [z0, w0, h0, c0] = secs[s], [z1, w1, h1, c1] = secs[s + 1];
      const A = OCT(w0, h0, c0, -300), B = OCT(w1, h1, c1, -300);
      const nz = Math.max(1, Math.round((z1 - z0) / 520));
      for (let e = 0; e < 8; e++) {
        const e2 = (e + 1) % 8;
        const len = Math.hypot(A[e2][0] - A[e][0], A[e2][1] - A[e][1]);
        const na = Math.max(1, Math.round(len / 330));
        for (let i = 0; i < na; i++) for (let j = 0; j < nz; j++) {
          const P = (fa, fz, lift) => {
            const ax = lerp(A[e][0], A[e2][0], fa), ay = lerp(A[e][1], A[e2][1], fa);
            const bx = lerp(B[e][0], B[e2][0], fa), by = lerp(B[e][1], B[e2][1], fa);
            const x = lerp(ax, bx, fz), y = lerp(ay, by, fz);
            const ex = A[e2][0] - A[e][0], ey = A[e2][1] - A[e][1], el = Math.hypot(ex, ey);
            return v3(x + ey / el * lift, y - ex / el * lift, lerp(z0, z1, fz));
          };
          const t = R.n();
          let mat = t < 0.76 ? MAT.DREAD : t < 0.86 ? MAT.DREADDARK : t < 0.9 ? MAT.DORANGE : t < 0.94 ? MAT.DTEAL : t < 0.97 ? MAT.DGOLD : MAT.METAL;
          const zc = lerp(z0, z1, (j + 0.5) / nz);
          if (Math.abs(zc + 11000) < 260 || Math.abs(zc - 2000) < 260) mat = MAT.DORANGE;
          if (Math.abs(zc + 10300) < 260 || Math.abs(zc - 2900) < 160 || Math.abs(zc - 11500) < 260) mat = MAT.DTEAL;
          const lift = R.r(0, 26);
          const ga = 0.012, gz = 0.012;
          const f0 = i / na + ga / na, f1 = (i + 1) / na - ga / na, k0 = j / nz + gz / nz, k1 = (j + 1) / nz - gz / nz;
          g.quad(P(f0, k0, lift), P(f1, k0, lift), P(f1, k1, lift), P(f0, k1, lift), mat, e * 31 + i * 7 + j);
          // panel side walls so the relief catches light
          g.quad(P(f0, k0, -14), P(f1, k0, -14), P(f1, k0, lift), P(f0, k0, lift), MAT.DREADDARK, 2);
          g.quad(P(f0, k1, lift), P(f1, k1, lift), P(f1, k1, -14), P(f0, k1, -14), MAT.DREADDARK, 2);
        }
        // backing skin
        const P2 = (c, z, cc) => v3(c[0], c[1], z);
        g.quad(P2(A[e], z0), P2(A[e2], z0), P2(B[e2], z1), P2(B[e], z1), MAT.DREADDARK, 90 + e);
      }
      // frames
      for (let z = z0; z < z1; z += 1040) {
        const k = (z - z0) / (z1 - z0);
        const C = OCT(lerp(w0, w1, k) + 50, lerp(h0, h1, k) + 50, lerp(c0, c1, k) + 20, -300);
        for (let e = 0; e < 8; e++) g.rod(v3(C[e][0], C[e][1], z), v3(C[(e + 1) % 8][0], C[(e + 1) % 8][1], z), 34, 6, MAT.DREADDARK, e);
      }
    }
    // keel longerons
    for (const [x, y] of [[1780, 300], [-1780, 300], [1780, -900], [-1780, -900], [900, 1290], [-900, 1290]]) g.rod(v3(x, y, -12000), v3(x, y, 9000), 46, 8, MAT.METAL, 5);
    add(g, 'spine');
  }

  // ---- ventral hangar keel ----
  const cells = [], cellShips = [];
  const place = (pos, nOut, along, scale = 1, filled = 0.72) => {
    // nOut: outward normal of the mouth; along: long axis of the opening
    const y = nOut.clone().negate(), z = along.clone(), x = new V3().crossVectors(y, z);
    const M = basisMat(pos, x, y, z).scale(v3(scale, scale, scale));
    cells.push(M);
    if (R.n() < filled) {
      const flip = R.n() < 0.5 ? -1 : 1;
      cellShips.push(basisMat(v3(0, R.r(125, 165), R.r(-25, 25)).applyMatrix4(M), x.clone().multiplyScalar(flip), y, z.clone().multiplyScalar(flip)).scale(v3(scale, scale, scale)));
    }
  };
  {
    const g = new GB(60000);
    const plate = (x0, x1, z0, z1, y) => armourPlate(g, R, basisMat(v3((x0 + x1) / 2, y, (z0 + z1) / 2), v3(1, 0, 0), v3(0, -1, 0), v3(0, 0, -1)), x1 - x0, z1 - z0, 330, 420, 12);
    const NX = 15;
    const rows = (z0, z1) => {
      const n = Math.floor((z1 - z0) / CELL_L);
      for (let j = 0; j < n; j++) for (let i = 0; i < NX; i++) {
        const x = (i - (NX - 1) / 2) * CELL_W;
        place(v3(x, -2800, z0 + (j + 0.5) * CELL_L), v3(0, -1, 0), v3(0, 0, 1));
      }
      if (z1 - (z0 + n * CELL_L) > 1) plate(-NX * CELL_W / 2, NX * CELL_W / 2, z0 + n * CELL_L, z1, -2800);
    };
    rows(-14000, -9800);
    rows(-8200, -7640);
    rows(-4760, 12000);
    // gallery surround
    plate(-2550, -520, -9800, -8200, -2800);
    plate(520, 2550, -9800, -8200, -2800);
    // shipyard deck
    plate(-2550, 2550, -7640, -4760, -2800);
    // edge strakes
    for (const sx of [-1, 1]) {
      g.box(TRS(sx * 2575, -2800, -1000), 60, 90, 26000, MAT.DORANGE, 3, 20);
      g.box(TRS(sx * 2600, -1900, -1000), 70, 90, 26000, MAT.DREADDARK, 4, 20);
      // flank mouths: two decks along the keel
      for (let j = 0; j < 40; j++) {
        const z = -14000 + (j + 0.5) * CELL_L;
        for (const y of [-2520, -2180]) place(v3(sx * 2590, y, z), v3(sx, 0, 0), v3(0, 0, 1), 1, 0.6);
      }
      armourPlate(g, R, basisMat(v3(sx * 2590, -1955, -1200), v3(0, sx, 0), v3(sx, 0, 0), v3(0, 0, -1)), 110, 25600, 110, 400, 10);
      armourPlate(g, R, basisMat(v3(sx * 2590, -2745, -1200), v3(0, sx, 0), v3(sx, 0, 0), v3(0, 0, -1)), 110, 25600, 110, 400, 10);
      // spine flanks: five decks of mouths
      for (let j = 0; j < 36; j++) {
        const z = -11800 + (j + 0.5) * CELL_L;
        if (z > 9600) continue;
        for (let k = 0; k < 4; k++) if (Math.abs(z - 2000) > 500 && Math.abs(z + 11000) > 500) place(v3(sx * 1792, -985 + k * CELL_W * 0.99, z), v3(sx, 0, 0), v3(0, 0, 1), 0.97, 0.55);
      }
    }
    // keel ends and top of the keel slab
    for (const z of [-14000, 12000]) g.box(TRS(0, -2350, z), 5150, 900, 120, MAT.DREAD, 8, 30);
    for (const sx of [-1, 1]) armourPlate(g, R, basisMat(v3(sx * 2180, -1900, -1000), v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)), 840, 26000, 280, 520, 24);
    add(g, 'keel');
  }

  // ---- the great gallery the hero rises into ----
  const galleryShips = [];
  {
    const g = new GB(60000);
    const z0 = -9800, z1 = -8200, x0 = -520, x1 = 520, yb = -2800, yt = -2180;
    const P = v3;
    const wall = (a, b, c, d, mat, s) => g.quad(a, b, c, d, mat, s);
    wall(P(x0, yb, z0), P(x0, yt, z0), P(x0, yt, z1), P(x0, yb, z1), MAT.DREADDARK, 21);
    wall(P(x1, yb, z1), P(x1, yt, z1), P(x1, yt, z0), P(x1, yb, z0), MAT.DREADDARK, 22);
    wall(P(x1, yb, z0), P(x1, yt, z0), P(x0, yt, z0), P(x0, yb, z0), MAT.DREAD, 23);
    wall(P(x0, yb, z1), P(x0, yt, z1), P(x1, yt, z1), P(x1, yb, z1), MAT.DREAD, 24);
    wall(P(x0, yt, z0), P(x1, yt, z0), P(x1, yt, z1), P(x0, yt, z1), MAT.DECKLIT, 25);
    // lip
    for (const sx of [-1, 1]) g.box(TRS(sx * 530, yb - 10, -9000), 36, 30, 1650, MAT.DORANGE, 3, 8);
    for (const sz of [-1, 1]) g.box(TRS(0, yb - 10, -9000 + sz * 815), 1060, 30, 36, MAT.DORANGE, 4, 8);
    for (let i = 0; i < 40; i++) for (const sx of [-1, 1]) g.box(TRS(sx * 530, yb - 28, -9780 + i * 40), 8, 6, 10, i % 5 === 0 ? MAT.L_WHITE : MAT.L_AMBER, i);
    // ribs, catwalks and lamp strips on the long walls
    for (const sx of [-1, 1]) {
      for (let z = z0; z <= z1; z += 200) {
        g.box(TRS(sx * 505, (yb + yt) / 2, z), 30, yt - yb, 22, MAT.METAL, z, 4);
        g.box(TRS(sx * 486, -2395, z), 6, 8, 60, MAT.L_WARM, z);
        g.box(TRS(sx * 486, -2665, z), 6, 6, 40, z % 400 === 0 ? MAT.L_CYAN : MAT.L_WARM, z + 1);
      }
      for (const y of [-2785, -2522, -2262]) {
        g.box(TRS(sx * 492, y, -9000), 52, 5, 1590, MAT.METAL, 5);
        g.rod(v3(sx * 467, y + 14, z0 + 8), v3(sx * 467, y + 14, z1 - 8), 1.4, 5, MAT.YELLOW, 6);
        for (let z = z0 + 10; z < z1; z += 24) g.rod(v3(sx * 467, y, z), v3(sx * 467, y + 14, z), 0.8, 4, MAT.YELLOW, 6);
        for (let z = z0 + 30; z < z1; z += 90) g.box(TRS(sx * 505, y - 22, z), 3, 7, 34, MAT.DWINDOW, z);
      }
      // greebles over the walls
      for (let i = 0; i < 900; i++) greeble(g, basisMat(v3(sx * 519, R.r(yb + 10, yt - 10), R.r(z0 + 10, z1 - 10)), v3(0, sx, 0), v3(-sx, 0, 0), v3(0, 0, 1)), R.r(3, 17), R);
      // docked ships in two tiers, held by clamp arms
      for (let k = 0; k < 4; k++) for (const [tier, y] of [[0, -2655], [1, -2390]]) {
        const z = z0 + 205 + k * 397;
        const flip = (k + tier) % 2 ? -1 : 1;
        galleryShips.push(basisMat(v3(sx * 372, y, z), v3(flip, 0, 0), v3(0, 1, 0), v3(0, 0, flip)).scale(v3(0.93, 0.93, 0.93)));
        for (const dz of [-55 * flip, 35 * flip]) {
          g.rod(v3(sx * 515, y - 40, z + dz), v3(sx * 432, y - 24, z + dz), 5, 8, MAT.YELLOW, 7, true);
          g.rod(v3(sx * 432, y - 24, z + dz), v3(sx * 386, y - 4, z + dz), 3.4, 8, MAT.METAL, 8, true);
          g.box(TRS(sx * 388, y - 4, z + dz), 12, 18, 12, MAT.DORANGE, 9, 2);
        }
      }
    }
    // ceiling tier
    for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) {
      const z = z0 + 205 + k * 397;
      galleryShips.push(TRS(sx * 175, -2290, z, 0, k % 2 ? PI : 0, 0, 0.82, 0.82, 0.82));
      g.rod(v3(sx * 175, yt, z - 40), v3(sx * 175, -2278, z - 40), 7, 8, MAT.METAL, 3, true);
    }
    // end wall control decks
    for (const [z, d] of [[z0 + 2, 1], [z1 - 2, -1]]) {
      for (let j = 0; j < 7; j++) g.box(TRS(0, -2760 + j * 82, z + d * 4), 980, 9, 9, MAT.METAL, j);
      for (let j = 0; j < 90; j++) g.box(TRS(R.r(-480, 480), -2765 + R.i(0, 6) * 82 + 24, z + d * 3), R.r(14, 60), 15, 5, MAT.DWINDOW, j);
      for (let i = 0; i < 160; i++) greeble(g, basisMat(v3(R.r(-500, 500), R.r(yb + 20, yt - 20), z), v3(1, 0, 0), v3(0, 0, d), v3(0, d, 0)), R.r(5, 22), R);
    }
    // gantry cranes across the ceiling
    for (let z = z0 + 120; z < z1; z += 340) {
      g.box(TRS(0, -2196, z), 1030, 14, 26, MAT.YELLOW, 2, 3);
      const x = R.r(-380, 380);
      g.box(TRS(x, -2212, z), 40, 18, 34, MAT.DORANGE, 3, 4);
      g.rod(v3(x, -2212, z), v3(x, -2212 - R.r(30, 90), z), 1.4, 5, MAT.METAL, 4);
    }
    add(g, 'gallery');
  }

  // ---- shipyard: slips, scaffolds and hulls half built ----
  {
    const g = new GB(80000);
    const yTop = -2800, yBot = -3560;
    const xs = [-1850, -620, 620, 1850], zs = [-7600, -6650, -5700, -4750];
    for (const x of xs) for (const z of zs) {
      g.rod(v3(x, yTop, z), v3(x, yBot, z), 9, 8, MAT.METAL, 2, true);
      g.sphere(TRS(x, yBot - 9, z), 6, 10, 8, MAT.L_STROBE, x + z);
    }
    for (const y of [yTop - 260, yBot]) {
      for (const x of xs) g.rod(v3(x, y, zs[0]), v3(x, y, zs[zs.length - 1]), 6, 6, MAT.METAL, 3);
      for (const z of zs) g.rod(v3(xs[0], y, z), v3(xs[xs.length - 1], y, z), 6, 6, MAT.METAL, 4);
    }
    for (let i = 0; i < xs.length - 1; i++) for (const z of zs) { g.rod(v3(xs[i], yTop, z), v3(xs[i + 1], yTop - 260, z), 3, 5, MAT.METAL, 5); g.rod(v3(xs[i], yBot, z), v3(xs[i + 1], yTop - 260, z), 3, 5, MAT.METAL, 5); }
    let k = 0, n3 = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x = (i - 1) * 1235, z = -7125 + j * 950;
      const stage = [0.15, 0.55, 0.85, 0.35, 0.7, 0.2, 0.95, 0.45, 0.6][k];
      const mesh = new THREE.Mesh(buildHalfHero(k + 1, stage), fmat);
      mesh.position.set(x, -3190 + (k % 3) * 30, z); mesh.rotation.y = k % 2 ? PI : 0; root.add(mesh);
      // scaffold cage around the hull
      for (let dz = -190; dz <= 190; dz += 95) {
        for (const sx of [-1, 1]) g.rod(v3(x + sx * 118, yTop - 260, z + dz), v3(x + sx * 118, -3300, z + dz), 1.8, 5, MAT.YELLOW, 6);
        g.rod(v3(x - 118, -3300, z + dz), v3(x + 118, -3300, z + dz), 1.4, 5, MAT.METAL, 7);
        for (let n = 0; n < 4; n++) g.box(TRS(x + R.r(-110, 110), -3300 + 3, z + dz), 14, 6, 9, R.pick([MAT.L_WHITE, MAT.DORANGE, MAT.L_AMBER]), n);
      }
      // welding where the plating front and the ring arc currently end
      {
        const flip = k % 2 ? -1 : 1, my = mesh.position.y;
        const put = (p) => DREAD.sparkSpots.push(v3(x + flip * p.x, my + p.y, z + flip * p.z));
        const edge = Math.min(lerp(-80, 150, stage), 28);
        for (let n = 0; n < 6; n++) put(cp(R.r(0, TAU), edge - R.r(0, 30), 15.6));
        put(cp(TAU * clamp(stage * 1.2 - 0.1, 0.08, 0.85), 112, 101));
        put(cp(R.r(0, TAU), R.r(-150, -100), 13));
        // the floodlamps themselves
        for (const sx of [-1, 1]) for (const ly of [-92, 74]) for (const lz of [-150, 0, 150]) {
          g.sphere(TRS(x + sx * 118, my + ly, z + lz), 2.2, 10, 8, sx * flip < 0 ? MAT.L_AMBER : MAT.L_CYAN, n3++);
          g.rod(v3(x + sx * 119, my + ly, z + lz), v3(x + sx * 118, -3300, z + lz), 0.5, 4, MAT.METAL, 8);
        }
      }
      // crane arm
      const bx = x + (k % 2 ? 190 : -190), bz = z + R.r(-150, 150);
      g.rod(v3(bx, yTop, bz), v3(bx, -3020, bz), 12, 8, MAT.DORANGE, 8, true);
      g.rod(v3(bx, -3020, bz), v3(x + (k % 2 ? 55 : -55), -3110, bz + R.r(-60, 60)), 7, 8, MAT.YELLOW, 9, true);
      k++;
    }
    for (let i = 0; i < 700; i++) g.box(TRS(R.r(-1850, 1850), R.pick([yTop - 262, yBot + 8, yTop - 20]), R.r(-7600, -4750)), R.r(6, 40), R.r(5, 18), R.r(6, 50), R.pick([MAT.CARGO, MAT.CARGO, MAT.METAL, MAT.DREAD, MAT.DREADDARK, MAT.DWINDOW]), i);
    add(g, 'yard');
  }

  // ---- upper works ----
  {
    const g = new GB(150000);
    armourPlate(g, R, basisMat(v3(0, 1275, -3500), v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)), 1900, 15500, 300, 460, 40);
    for (let i = 0; i < 520; i++) {
      const z = R.r(-11800, 11000), x = R.r(-800, 800);
      if (Math.abs(x) < 150) continue;
      const tall = R.n() < 0.07;
      const h = tall ? R.r(500, 1100) : R.r(40, 280) * (Math.abs(z + 2500) < 3500 ? 1.7 : 1);
      const w = R.r(70, 330), l = R.r(90, 620);
      g.box(TRS(x, 1290 + h / 2, z), w, h, l, R.pick([MAT.DREAD, MAT.DREAD, MAT.DREAD, MAT.DREADDARK, MAT.DORANGE, MAT.DTEAL]), i, 9);
      if (R.n() < 0.5) g.box(TRS(x + R.r(-0.2, 0.2) * w, 1290 + h + 34, z), w * 0.5, 68, l * 0.4, MAT.DREAD, i + 3, 6);
      if (R.n() < 0.14) { g.rod(v3(x, 1290 + h, z), v3(x + R.r(-60, 60), 1290 + h + R.r(160, 520), z + R.r(-60, 60)), 7, 5, MAT.METAL, 2); }
      if (R.n() < 0.07) g.sphere(TRS(x, 1290 + h, z), R.r(45, 110), 18, 10, MAT.DREAD, i, { t0: 0.5, t1: 1 });
    }
    // command tower
    g.box(TRS(0, 1750, -3800), 560, 960, 1500, MAT.DREAD, 11, 90);
    g.box(TRS(0, 2330, -3950), 900, 220, 760, MAT.DREADDARK, 12, 60);
    g.box(TRS(0, 2490, -3950), 640, 100, 520, MAT.DREAD, 13, 30);
    for (let i = 0; i < 7; i++) g.rod(v3(-300 + i * 100, 2540, -3950), v3(-340 + i * 115, 2800 + (i % 3) * 190, -3900), 8, 5, MAT.METAL, i);
    // mass-driver rails on the shoulders
    for (const sx of [-1, 1]) {
      const x = sx * 2150, y = 1050;
      for (const [dx, dy] of [[-60, -60], [60, -60], [60, 60], [-60, 60]]) g.rod(v3(x + dx, y + dy, -13500), v3(x + dx, y + dy, 6000), 11, 6, MAT.METAL, 3);
      for (let z = -13500; z <= 6000; z += 260) {
        g.torus(TRS(x, y, z, PI / 2), 96, 15, 20, 6, MAT.DREADDARK, z);
        g.box(TRS(x, y + 108, z), 14, 10, 14, MAT.L_CYAN, z);
      }
      for (let z = -12800; z <= 5200; z += 1500) g.rod(v3(sx * 1560, 700, z), v3(x - sx * 80, y, z), 34, 8, MAT.DREADDARK, 4);
    }
    // train guideways on the spine crest
    for (const sx of [-1, 1]) {
      g.box(TRS(sx * 90, 1330, -1200), 44, 16, 22000, MAT.DREADDARK, 5);
      for (let z = -12000; z < 10000; z += 90) g.box(TRS(sx * 90, 1342, z), 52, 5, 6, MAT.METAL, z);
    }
    add(g, 'upper');
  }

  // ---- radiators, tanks, drive ----
  {
    const g = new GB(60000);
    for (const deg of [10, 55, 125, 170]) {
      const a = deg * DEG, c = Math.cos(a), s = Math.sin(a);
      const P = (r, z) => v3(c * r, -300 + s * r, z);
      for (let k = 0; k < 3; k++) {
        const z0 = 12400 + k * 1950, z1 = z0 + 1830;
        const r0 = 1750, r1 = 4950 - k * 120;
        g.quad(P(r0, z0), P(r0, z1), P(r1, z1), P(r1, z0), MAT.DRAD, deg + k);
        g.quad(P(r0, z0), P(r1, z0), P(r1, z1), P(r0, z1), MAT.DRAD, deg + k + 7);
        for (const z of [z0 - 20, z1 + 20]) g.rod(P(r0 - 300, z), P(r1 + 60, z), 34, 8, MAT.METAL, 5, true);
        g.rod(P(r1 + 70, z0), P(r1 + 70, z1), 40, 8, MAT.METAL, 6, true);
        g.sphere(TRS(...P(r1 + 140, z1).toArray()), 44, 8, 6, MAT.L_STROBE, deg + k);
      }
    }
    // argon tankage
    for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + (k % 2) * 0.31;
      const p = v3(Math.cos(a) * 1500, -300 + Math.sin(a) * 1420, 10700 + k * 900);
      g.sphere(TRS(p.x, p.y, p.z), 420, 28, 20, (i + k) % 3 === 0 ? MAT.DGOLD : MAT.DREAD, i + k * 10);
      g.torus(TRS(p.x, p.y, p.z, PI / 2), 426, 16, 32, 5, MAT.DREADDARK, 3);
    }
    // thrust structure and bells
    g.box(TRS(0, -300, 18350), 3600, 3300, 300, MAT.DREADDARK, 31, 90);
    for (const n of DREAD.nozzles) {
      const M = TRS(n.x, n.y, 0, PI / 2);
      const prof = []; for (let i = 0; i <= 14; i++) { const f = i / 14; prof.push([lerp(230, 1000, Math.pow(f, 0.62)), 18500 + 1850 * f]); }
      g.lathe(M, prof.map(([r, z]) => [r + 36, z]), 64, MAT.DREADDARK, 32, { smooth: true });
      g.lathe(M, prof.slice().reverse(), 64, MAT.FURNACE, 33, { smooth: true });
      for (const [z, r] of [[18900, 560], [19500, 820], [20330, 1020]]) g.torus(TRS(n.x, n.y, z, PI / 2), r, 55, 64, 8, MAT.DREAD, z);
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU;
        g.rod(v3(n.x + Math.cos(a) * 330, n.y + Math.sin(a) * 330, 18420), v3(n.x + Math.cos(a) * 1030, n.y + Math.sin(a) * 1030, 20300), 22, 5, MAT.METAL, i);
      }
    }
    // bow: tapering prow behind spaced shields
    const A = OCT(1500, 1350, 600, -300), B = OCT(620, 560, 240, -300);
    for (let e = 0; e < 8; e++) {
      const e2 = (e + 1) % 8;
      for (let j = 0; j < 8; j++) {
        const P = (c0, c1, k) => v3(lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(-14500, -18400, k));
        g.quad(P(A[e2], B[e2], j / 8), P(A[e], B[e], j / 8), P(A[e], B[e], (j + 0.96) / 8), P(A[e2], B[e2], (j + 0.96) / 8), R.pick([MAT.DREAD, MAT.DREAD, MAT.DREAD, MAT.DREADDARK, j % 3 === 0 ? MAT.DORANGE : MAT.DTEAL]), e + j * 9);
      }
    }
    for (const [z, hw, hh] of [[-18900, 1500, 1350], [-19450, 1250, 1100], [-20000, 900, 800]]) {
      const C = OCT(hw, hh, hw * 0.42, -300);
      for (let e = 0; e < 8; e++) {
        const e2 = (e + 1) % 8;
        const m = z === -20000 ? MAT.DREADDARK : (e % 2 ? MAT.DREAD : MAT.DREADDARK);
        g.quad(v3(0, -300, z - 130), v3(C[e][0], C[e][1], z), v3(C[e2][0], C[e2][1], z), v3(0, -300, z - 130), m, e);
        g.quad(v3(0, -300, z + 40), v3(C[e2][0], C[e2][1], z), v3(C[e][0], C[e][1], z), v3(0, -300, z + 40), MAT.DREADDARK, e);
        g.rod(v3(C[e][0], C[e][1], z), v3(C[e2][0], C[e2][1], z), 40, 6, e % 2 ? MAT.DORANGE : MAT.METAL, e);
        g.sphere(TRS(C[e][0] * 1.03, (C[e][1] + 300) * 1.03 - 300, z), 26, 8, 6, MAT.L_STROBE, e);
      }
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.7; g.rod(v3(Math.cos(a) * 300, -300 + Math.sin(a) * 300, z), v3(Math.cos(a) * 380, -300 + Math.sin(a) * 380, z + 800), 40, 8, MAT.METAL, i); }
    }
    // smaller shuttle mouths crowd the prow flanks
    for (let j = 0; j < 9; j++) for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
      const z = -14400 - j * 335, f = (z + 14500) / -3900;
      const hw = lerp(1500, 620, f) + 6;
      place(v3(sx * hw, -300 + (k - 2) * 175 * (1 - f * 0.5), z), v3(sx, 0.0, -0.22).normalize(), v3(-sx * 0.0, 0, 1).addScaledVector(v3(sx, 0, -0.22).normalize(), -v3(0, 0, 1).dot(v3(sx, 0, -0.22).normalize())).normalize(), 0.46, 0.4);
    }
    add(g, 'aft');
  }

  // ---- spinning habitat rings ----
  const RR = 4650;
  [-2600, 5200, 8900].forEach((z, idx) => {
    const g = new GB(30000);
    const segs = 72;
    for (let i = 0; i < segs; i++) {
      const a = i / segs * TAU, chord = TAU * RR / segs;
      const M = basisMat(v3(Math.cos(a) * RR, Math.sin(a) * RR, 0), tang(a), radial(a), ZAX);
      const mat = i % 12 === 0 ? MAT.DORANGE : i % 12 === 6 ? MAT.DTEAL : MAT.DREAD;
      g.box(M, chord * 0.96, 260, 420, mat, i, 30);
      for (const dz of [-212, 212]) for (let r = 0; r < 3; r++) g.box(mm(M, TRS(0, -70 + r * 70, dz)), chord * 0.84, 18, 8, MAT.DWINDOW, i + r * 5);
      g.box(mm(M, TRS(0, -133, 0)), chord * 0.7, 8, 160, MAT.DWINDOW, i);
      for (let n = 0; n < 4; n++) g.box(mm(M, TRS(R.r(-0.4, 0.4) * chord, 145 + R.r(0, 25), R.r(-170, 170))), R.r(40, 130), R.r(20, 70), R.r(30, 120), R.pick([MAT.DREAD, MAT.DREADDARK, MAT.METAL]), n);
      if (i % 6 === 0) g.sphere(mm(M, TRS(0, 165, 215)), 30, 8, 6, MAT.L_BEACON, i);
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.26;
      for (const dz of [-100, 100]) g.rod(v3(Math.cos(a) * 1900, Math.sin(a) * 1900, dz), v3(Math.cos(a) * (RR - 120), Math.sin(a) * (RR - 120), dz), 55, 8, MAT.DREAD, i);
      for (let k = 0; k < 8; k++) g.box(basisMat(v3(Math.cos(a) * (2200 + k * 300), Math.sin(a) * (2200 + k * 300), 0), tang(a), radial(a), ZAX), 70, 60, 230, k % 3 ? MAT.METAL : MAT.DWINDOW, k);
    }
    g.torus(TRS(0, 0, 0, PI / 2), 1900, 90, 96, 8, MAT.DREADDARK, 2);
    const m = new THREE.Mesh(g.build(), shipMat);
    m.position.set(0, -300, z);
    root.add(m);
    DREAD.rings.push({ mesh: m, dir: idx % 2 ? -1 : 1 });
  });

  // ---- instanced mouths and the ships inside them ----
  const cellGeo = hangarCellGeometry();
  const cm = instanced(cellGeo, shipMat, cells); cm.name = 'cells'; root.add(cm);
  const lod2 = buildHeroLOD(2, 3);
  const cs = instanced(lod2, smat, cellShips); cs.name = 'cellShips'; root.add(cs);
  const lod1 = buildHeroLOD(1, 7);
  const gs = instanced(lod1, smat, galleryShips); gs.name = 'galleryShips'; root.add(gs);
  DREAD.counts = { mouths: cells.length, docked: cellShips.length + galleryShips.length };

  // ---- traffic: trains, mass-driver pods, swarming craft ----
  {
    const car = new GB(200);
    car.box(TRS(0, 0, 0), 30, 18, 70, MAT.DREAD, 1, 5);
    car.box(TRS(0, 4, 0), 31, 5, 60, MAT.DWINDOW, 2);
    car.box(TRS(0, 8, 36), 8, 5, 3, MAT.L_WHITE, 3);
    DREAD.trains = new THREE.InstancedMesh(car.build(), shipMat, 96); root.add(DREAD.trains);
    const pod = new GB(100);
    pod.box(TRS(0, 0, 0), 40, 40, 90, MAT.DREAD, 1, 8);
    pod.sphere(TRS(0, 0, 50), 22, 8, 6, MAT.L_CYAN, 2);
    DREAD.pods = new THREE.InstancedMesh(pod.build(), shipMat, 24); root.add(DREAD.pods);
    const sh = new GB(200);
    sh.box(TRS(0, 0, 0), 14, 9, 34, MAT.DREAD, 1, 3);
    sh.box(TRS(0, 0, -19), 8, 5, 4, MAT.L_CYAN, 2);
    sh.sphere(TRS(9, 0, 6), 3.2, 6, 4, MAT.L_RED, 3); sh.sphere(TRS(-9, 0, 6), 3.2, 6, 4, MAT.L_GREEN, 4);
    sh.sphere(TRS(0, 7, 12), 3.0, 6, 4, MAT.L_BEACON, 5);
    DREAD.swarm = new THREE.InstancedMesh(sh.build(), shipMat, 700); root.add(DREAD.swarm);
    for (const m of [DREAD.trains, DREAD.pods, DREAD.swarm]) m.frustumCulled = false;
    DREAD.swarmP = [];
    for (let i = 0; i < 700; i++) {
      const yard = i < 220;
      DREAD.swarmP.push({
        yard, r: yard ? R.r(120, 1500) : R.r(3200, 6200), z: yard ? R.r(-8600, -3900) : R.r(-17000, 17000), a: R.r(0, TAU),
        w: (R.n() < 0.5 ? -1 : 1) * R.r(0.01, 0.05), vz: R.r(-90, 90), y: R.r(-4100, -3050), s: yard ? R.r(0.5, 1.2) : R.r(0.9, 2.4),
      });
    }
  }
  // attitude thrusters for the great turn: [position, jet direction]
  for (const z of [-17800, 16200]) for (const [x, y, dx, dy] of [[1500, -300, 1, 0], [-1500, -300, -1, 0], [0, 1200, 0, 1], [0, -1900, 0, -1]]) DREAD.rcs.push({ pos: v3(x, y, z), dir: v3(dx, dy, 0) });
  DREAD.group = root;
  return DREAD;
}

const _dm = new M4(), _dq = new Quat(), _dv = new V3(), _ds = new V3(), _fw = new V3(0, 0, 1);
function poseDreadDetails(u) {
  const t = u + 40;
  for (const r of DREAD.rings) r.mesh.rotation.z = r.dir * t * Math.sqrt(9.81 / 4650);
  for (let i = 0; i < 96; i++) {
    const line = i % 2, dir = line ? -1 : 1, train = Math.floor(i / 12), car = i % 12 >> 1;
    let z = ((train * 2750 + dir * t * 130 + line * 900) % 22000 + 22000) % 22000 - 12000;
    z -= dir * car * 78;
    _dm.makeTranslation(line ? 90 : -90, 1352, z);
    DREAD.trains.setMatrixAt(i, _dm);
  }
  DREAD.trains.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < 24; i++) {
    const f = ((t * 0.23 + i / 12) % 1 + 1) % 1;
    const z = 6000 - 19500 * f * f - (f > 0.999 ? 0 : 0);
    _dm.makeTranslation(i % 2 ? 2150 : -2150, 1050, z);
    DREAD.pods.setMatrixAt(i, _dm);
  }
  DREAD.pods.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < DREAD.swarmP.length; i++) {
    const p = DREAD.swarmP[i];
    const a = p.a + p.w * t * (p.yard ? 2 : 1);
    if (p.yard) {
      _dv.set(Math.cos(a) * p.r, p.y + Math.sin(a * 3 + i) * 60, p.z + Math.sin(a) * p.r * 0.6);
      _ds.set(-Math.sin(a), 0, Math.cos(a) * 0.6).multiplyScalar(p.w);
    } else {
      const z = ((p.z + p.vz * u + 17000) % 34000 + 34000) % 34000 - 17000;
      _dv.set(Math.cos(a) * p.r, -300 + Math.sin(a) * p.r, z);
      _ds.set(-Math.sin(a) * p.r * p.w, Math.cos(a) * p.r * p.w, p.vz);
    }
    _dq.setFromUnitVectors(_fw, _ds.normalize().negate());
    _dm.compose(_dv, _dq, _ds.set(p.s, p.s, p.s));
    DREAD.swarm.setMatrixAt(i, _dm);
  }
  DREAD.swarm.instanceMatrix.needsUpdate = true;
}
