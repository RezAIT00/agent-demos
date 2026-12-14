// ================================================================ RIGS (tiny voxel people, horses, carts, boat, birds, cranes)
const SKIN = [0xe8b894, 0xd9a37c, 0xf0c8a4, 0xc68e68, 0xe2b08a];
const COAT_M = [0x2b2b33, 0x3a3a44, 0x4a3a2e, 0x2f3b4a, 0x50443a, 0x1f2328, 0x5a4b3a];
const PANTS_M = [0x2a2a30, 0x3c3a36, 0x4a4238, 0x33363e];
const DRESS = [0x8c3a4a, 0x3a5f8c, 0xd6c07a, 0x4f7a4a, 0xb35a3c, 0xe0b0b8, 0x7a5a8c, 0xcfd6d8, 0xa04a6a, 0x5a8a8a];
const WORK = [0x5b6f8a, 0x7a6a52, 0x8a8a7a, 0x6a5a4a, 0x4b5d6e, 0x8a5a3a];
const PARASOL = [0xe8d4d8, 0xcfe0e6, 0xf0e2b0, 0xd8b0b8, 0xb8d0b4, 0xf4f0e8, 0xc8b8d8];
const PEOPLE = [];
let _pid = 0;
function mkPerson(kind, o = {}) {
  const r = rnd;
  const P = Object.assign({ id: _pid++, kind, mode: 'stand', x: 0, y: GY, z: 0, yaw: 0, s: 1, ph: r() * 20, gp: 0, gs: 0, T: 0.6, ph0: r() * 2, look: false, point: false, hat: 'none' }, o);
  P.skin = pick(SKIN);
  if (kind === 'man') { P.coat = pick(COAT_M); P.pants = pick(PANTS_M); P.hat = r() > 0.28 ? 'top' : (r() > 0.4 ? 'bowler' : 'cap'); P.hatCol = pick([0x16161a, 0x1f1f24, 0x2c2622, 0x3a322c]); P.s = o.s || (0.97 + r() * 0.12); }
  else if (kind === 'woman') { P.coat = pick(DRESS); P.pants = P.coat; P.hat = 'bonnet'; P.hatCol = pick(DRESS); P.parasol = o.parasol !== undefined ? o.parasol : r() > 0.35; P.pCol = pick(PARASOL); P.s = o.s || (0.93 + r() * 0.08); }
  else if (kind === 'child') { P.coat = pick([0x6a8cb0, 0xb06a6a, 0xc0b070, 0x70a070]); P.pants = pick(PANTS_M); P.hat = r() > 0.5 ? 'cap' : 'none'; P.hatCol = 0x3a3a44; P.s = o.s || 0.68; }
  else { P.coat = pick(WORK); P.pants = pick([0x4a4036, 0x3d3a40, 0x56483a]); P.hat = r() > 0.35 ? 'cap' : 'none'; P.hatCol = pick([0x3a332c, 0x2e2e34, 0x5a4a3a]); P.s = o.s || (0.98 + r() * 0.1); }
  P.hair = pick([0x2a1f18, 0x4a3524, 0x7a5a38, 0x9a9a9a, 0x1a1a1a]);
  PEOPLE.push(P);
  return P;
}
const MA = new THREE.Matrix4(), MB = new THREE.Matrix4(), MT = new THREE.Matrix4(), MH = new THREE.Matrix4(), MF = new THREE.Matrix4();
function drawPerson(P, t) {
  const k = P.s;
  let legSw = 0, armLp = 0, armRp = 0, armLr = 0, armRr = 0, lean = 0, bob = 0, headP = 0, headY = 0, sway = 0, tool = 0, sit = false;
  const ph = P.ph;
  switch (P.mode) {
    case 'stand':
      sway = Math.sin(t * 1.2 + ph) * 0.025; headY = Math.sin(t * 0.6 + ph * 3) * 0.45; headP = P.look ? -0.5 + Math.sin(t * 0.5 + ph) * 0.12 : 0;
      if (P.point) { armRp = -2.45 + 0.12 * Math.sin(t * 0.9 + ph); armRr = -0.2; headP = -0.55; } else { armLp = Math.sin(t * 1.1 + ph) * 0.06; armRp = -Math.sin(t * 1.1 + ph) * 0.06; }
      if (P.wave) { armRp = -2.9 + Math.sin(t * 6 + ph) * 0.35; }
      break;
    case 'walk':
      legSw = Math.sin(P.gp) * 0.75 * P.gs; armLp = -legSw * 0.9; armRp = legSw * 0.9; bob = Math.abs(Math.sin(P.gp)) * 0.06 * k * P.gs; headY = Math.sin(t * 0.7 + ph) * 0.25; sway = Math.sin(P.gp) * 0.04 * P.gs;
      if (P.look) headP = -0.35;
      break;
    case 'carry':
      legSw = Math.sin(P.gp) * 0.55 * P.gs; armLp = -1.05; armRp = -1.05; bob = Math.abs(Math.sin(P.gp)) * 0.05 * k * P.gs; lean = -0.05;
      break;
    case 'hammer': {
      const p = frac((t - P.ph0) / P.T); let a;
      if (p < 0.55) a = lerp(-1.25, -2.8, easeInOut(p / 0.55)); else if (p < 0.72) a = lerp(-2.8, -1.38, Math.pow((p - 0.55) / 0.17, 1.4)); else a = lerp(-1.38, -1.25, (p - 0.72) / 0.28);
      armRp = a; armLp = -0.55; lean = 0.1 + (p > 0.55 && p < 0.74 ? 0.12 * Math.min(1, (p - 0.55) / 0.17) : 0); headP = 0.25; tool = 1; legSw = 0.12;
      break;
    }
    case 'hold': armRp = -1.3 + Math.sin(t * 38 + ph) * 0.03; armLp = -1.2; lean = 0.28; headP = 0.35; legSw = -0.1; break;
    case 'heat':
      lean = 0.5 + 0.1 * Math.sin(t * 2.2 + ph); armRp = -1.0 + Math.sin(t * 2.9 + ph) * 0.3; armLp = -0.75; tool = 2; headP = 0.3; legSw = 0.2;
      break;
    case 'shovel': {
      const p = frac(t / 1.7 + ph);
      lean = 0.15 + 0.45 * Math.sin(p * TAU) * 0.5 + 0.2; armRp = -0.9 + 0.5 * Math.sin(p * TAU); armLp = -0.8 + 0.5 * Math.sin(p * TAU); tool = 4; legSw = 0.15; headP = 0.3;
      break;
    }
    case 'sit': sit = true; legSw = -1.45; armLp = -0.9; armRp = -0.9; headY = Math.sin(t * 0.5 + ph) * 0.3; bob = -0.62 * k; break;
    case 'push': legSw = Math.sin(P.gp) * 0.55 * P.gs; armLp = -0.9; armRp = -0.9; lean = 0.22; bob = Math.abs(Math.sin(P.gp)) * 0.04 * k * P.gs; break;
  }
  rootMat(MA, P.x, P.y + bob, P.z, P.yaw);
  const hipY = 0.78 * k;
  if (P.kind === 'woman') {
    partMat(MB, MA, 0, 0, 0, 0, 0, sway * 0.5, 0, 0.42 * k, 0, 0.74 * k, 0.84 * k, 0.6 * k); POOL.push(MB, P.coat, 0.92);
    partMat(MB, MA, 0, 0, 0, 0, 0, 0, 0, 0.04 * k, 0, 0.8 * k, 0.1 * k, 0.66 * k); POOL.push(MB, mulHex(P.coat, 0.8));
  } else {
    for (const sg of [-1, 1]) { partMat(MB, MA, sg * 0.15 * k, hipY, 0, sg * legSw, 0, 0, 0, -0.39 * k, 0, 0.26 * k, 0.78 * k, 0.3 * k); POOL.push(MB, P.pants); }
  }
  partMat(MT, MA, 0, hipY, 0, lean, 0, sway, 0, 0, 0, 1, 1, 1);
  partMat(MB, MT, 0, 0, 0, 0, 0, 0, 0, 0.36 * k, 0, 0.62 * k, 0.72 * k, 0.36 * k); POOL.push(MB, P.coat);
  if (P.kind === 'worker' && P.apron) { partMat(MB, MT, 0, 0, 0.19 * k, 0, 0, 0, 0, 0.28 * k, 0, 0.5 * k, 0.5 * k, 0.04 * k); POOL.push(MB, 0x4a3a2c); }
  if (P.kind === 'man') { partMat(MB, MT, 0, 0, 0.19 * k, 0, 0, 0, 0, 0.5 * k, 0, 0.14 * k, 0.5 * k, 0.03 * k); POOL.push(MB, 0xe8e2d4); }
  // head + hat
  partMat(MH, MT, 0, 0.72 * k, 0, headP, headY, 0, 0, 0, 0, 1, 1, 1);
  partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.2 * k, 0, 0.4 * k, 0.4 * k, 0.4 * k); POOL.push(MB, P.skin);
  switch (P.hat) {
    case 'top':
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.4 * k, 0, 0.62 * k, 0.07 * k, 0.62 * k); POOL.push(MB, P.hatCol);
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.66 * k, 0, 0.4 * k, 0.5 * k, 0.4 * k); POOL.push(MB, P.hatCol);
      break;
    case 'bowler':
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.4 * k, 0, 0.54 * k, 0.06 * k, 0.54 * k); POOL.push(MB, P.hatCol);
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.52 * k, 0, 0.42 * k, 0.24 * k, 0.42 * k); POOL.push(MB, P.hatCol);
      break;
    case 'cap':
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.44 * k, 0.03 * k, 0.44 * k, 0.14 * k, 0.5 * k); POOL.push(MB, P.hatCol);
      break;
    case 'bonnet':
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.44 * k, -0.02 * k, 0.52 * k, 0.14 * k, 0.5 * k); POOL.push(MB, P.hatCol);
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.4 * k, -0.2 * k, 0.44 * k, 0.4 * k, 0.12 * k); POOL.push(MB, P.hair);
      break;
    default:
      partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.4 * k, -0.02 * k, 0.42 * k, 0.1 * k, 0.44 * k); POOL.push(MB, P.hair);
  }
  // arms
  const sleeve = P.coat;
  partMat(MF, MT, -0.39 * k, 0.64 * k, 0, armLp, 0, armLr, 0, 0, 0, 1, 1, 1);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.3 * k, 0, 0.18 * k, 0.62 * k, 0.2 * k); POOL.push(MB, sleeve);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.64 * k, 0, 0.17 * k, 0.14 * k, 0.17 * k); POOL.push(MB, P.skin);
  if (tool === 2) { partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -1.05 * k, 0, 0.05 * k, 0.8 * k, 0.05 * k); POOL.push(MB, 0x3a3a3c); }
  partMat(MF, MT, 0.39 * k, 0.64 * k, 0, armRp, 0, armRr, 0, 0, 0, 1, 1, 1);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.3 * k, 0, 0.18 * k, 0.62 * k, 0.2 * k); POOL.push(MB, sleeve);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.64 * k, 0, 0.17 * k, 0.14 * k, 0.17 * k); POOL.push(MB, P.skin);
  if (tool === 1) {
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.98 * k, 0, 0.08 * k, 0.6 * k, 0.08 * k); POOL.push(MB, 0x7a5a38);
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -1.32 * k, 0, 0.34 * k, 0.2 * k, 0.2 * k); POOL.push(MB, 0x4e4e54, 1.1);
  } else if (tool === 4) {
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.98 * k, 0, 0.07 * k, 0.8 * k, 0.07 * k); POOL.push(MB, 0x7a5a38);
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -1.45 * k, 0.04 * k, 0.28 * k, 0.3 * k, 0.05 * k); POOL.push(MB, 0x6e6e74);
  }
  if (P.parasol) {
    const tilt = 0.18;
    partMat(MF, MT, 0.42 * k, 0.45 * k, 0.12 * k, 0, 0, -tilt, 0, 0, 0, 1, 1, 1);
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, 0.55 * k, 0, 0.045 * k, 1.5 * k, 0.045 * k); POOL.push(MB, 0x4a3a2c);
    partMat(MB, MF, 0, 1.28 * k, 0, 0, 0, 0, 0, 0.0, 0, 1.9 * k, 0.15 * k, 1.9 * k); POOL.push(MB, P.pCol, 1.1);
    partMat(MB, MF, 0, 1.4 * k, 0, 0, 0, 0, 0, 0.0, 0, 1.15 * k, 0.14 * k, 1.15 * k); POOL.push(MB, mulHex(P.pCol, 1.05), 1.1);
  }
}

// ---------------------------------------------------------------- horse
function drawHorse(x, y, z, yaw, phase, col, idle = false, hd = 0) {
  const amp = idle ? 0.0 : 0.55;
  const bob = idle ? 0 : Math.abs(Math.sin(phase)) * 0.05;
  rootMat(MA, x, y + bob, z, yaw);
  const body = col, dark = mulHex(col, 0.55), light = mulHex(col, 1.12);
  partMat(MB, MA, 0, 1.45, 0, 0, 0, 0, 0, 0, 0, 0.84, 0.88, 2.35); POOL.push(MB, body);
  partMat(MB, MA, 0, 1.5, 0.95, 0, 0, 0, 0, 0, 0, 0.86, 0.95, 0.62); POOL.push(MB, light);
  partMat(MB, MA, 0, 1.46, -0.9, 0, 0, 0, 0, 0, 0, 0.88, 0.94, 0.62); POOL.push(MB, body);
  const headBob = idle ? Math.sin(phase * 0.5 + hd) * 0.25 : Math.sin(phase * 2) * 0.05;
  partMat(MF, MA, 0, 1.78, 1.2, 0.62 + headBob * 0.3, 0, 0, 0, 0, 0, 1, 1, 1);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, 0.47, 0, 0.38, 1.0, 0.44); POOL.push(MB, light);
  partMat(MB, MF, 0, 0.5, -0.24, 0, 0, 0, 0, 0, 0, 0.12, 0.95, 0.12); POOL.push(MB, dark);
  partMat(MH, MF, 0, 0.98, 0.05, 0.85 + headBob * 0.5, 0, 0, 0, 0, 0, 1, 1, 1);
  partMat(MB, MH, 0, 0, 0, 0, 0, 0, 0, 0.3, 0, 0.34, 0.7, 0.38); POOL.push(MB, body);
  partMat(MB, MH, 0, 0.62, 0.05, 0, 0, 0, 0, 0, 0.06, 0.3, 0.2, 0.32); POOL.push(MB, dark);
  for (const [sx, sz, off] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
    const sw = Math.sin(phase + off) * amp;
    partMat(MF, MA, sx * 0.27, 1.05, sz * 0.88, sw, 0, 0, 0, 0, 0, 1, 1, 1);
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.5, 0, 0.23, 1.02, 0.25); POOL.push(MB, body);
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -1.02, 0.02, 0.26, 0.12, 0.3); POOL.push(MB, 0x2a2420);
  }
  partMat(MF, MA, 0, 1.75, -1.16, 0.25 + Math.sin(phase * 0.8 + hd) * 0.25, 0, 0, 0, 0, 0, 1, 1, 1);
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, -0.45, 0, 0.15, 0.95, 0.15); POOL.push(MB, dark);
}
function drawWheel(parent, lx, ly, lz, ang, R, col = 0x6a4a2e) {
  partMat(MF, parent, lx, ly, lz, ang, 0, 0, 0, 0, 0, 1, 1, 1);
  for (let i = 0; i < 3; i++) { partMat(MB, MF, 0, 0, 0, i * PI / 3, 0, 0, 0, 0, 0, 0.11, R * 2, 0.15); POOL.push(MB, col); }
  partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.2, 0.28, 0.28); POOL.push(MB, 0x2c2a2a);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; partMat(MB, MF, 0, Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, -a + PI / 2, 0, 0, 0, 0, 0, 0.13, 0.12, R * 0.82); POOL.push(MB, 0x2e2a28); }
}
function drawCart(x, y, z, yaw, wheelAng, loaded = true) {
  rootMat(MA, x, y, z, yaw);
  partMat(MB, MA, 0, 1.0, 0, 0, 0, 0, 0, 0, 0, 1.9, 0.16, 3.6); POOL.push(MB, 0x8a6a42);
  for (const sx of [-1, 1]) { partMat(MB, MA, sx * 0.93, 1.25, 0, 0, 0, 0, 0, 0, 0, 0.12, 0.4, 3.6); POOL.push(MB, 0x7a5a38); }
  partMat(MB, MA, 0, 1.25, -1.74, 0, 0, 0, 0, 0, 0, 1.9, 0.4, 0.12); POOL.push(MB, 0x7a5a38);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) drawWheel(MA, sx * 1.04, 0.66, sz * 1.15, wheelAng, 0.66);
  for (const sx of [-1, 1]) { partMat(MB, MA, sx * 0.55, 0.95, 3.0, 0.04, 0, 0, 0, 0, 0, 0.1, 0.1, 3.3); POOL.push(MB, 0x5a4028); }
  if (loaded) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      partMat(MB, MA, -0.55 + i * 0.37, 1.32 + j * 0.34, -0.1, 0, 0, 0, 0, 0, 0, 0.3, 0.3, 3.5); POOL.push(MB, (i + j) & 1 ? 0xb04a26 : 0x8a3b24);
    }
  }
}
function drawCarriage(x, y, z, yaw, wheelAng, phase) {
  rootMat(MA, x, y, z, yaw);
  partMat(MB, MA, 0, 1.45, -0.2, 0, 0, 0, 0, 0, 0, 1.9, 1.0, 2.6); POOL.push(MB, 0x1f2b26);
  partMat(MB, MA, 0, 2.2, -0.2, 0, 0, 0, 0, 0, 0, 1.8, 0.55, 2.4); POOL.push(MB, 0xc9b27a);
  for (const sx of [-1, 1]) { partMat(MB, MA, sx * 0.93, 2.22, -0.2, 0, 0, 0, 0, 0, 0, 0.06, 0.34, 1.2); POOL.push(MB, 0x3a4a5a); }
  partMat(MB, MA, 0, 2.62, -0.2, 0, 0, 0, 0, 0, 0, 2.1, 0.14, 2.7); POOL.push(MB, 0x1a1c1e);
  partMat(MB, MA, 0, 1.9, 1.5, 0, 0, 0, 0, 0, 0, 1.3, 0.3, 0.9); POOL.push(MB, 0x6a2a24);
  partMat(MB, MA, 0, 1.05, -0.3, 0, 0, 0, 0, 0, 0, 1.4, 0.2, 3.0); POOL.push(MB, 0x2a2a2c);
  for (const sx of [-1, 1]) for (const [sz, R] of [[1.2, 0.7], [-1.35, 0.8]]) drawWheel(MA, sx * 1.1, R, sz, wheelAng * (0.66 / R), R, 0x7a2a22);
  for (const sx of [-1, 1]) { partMat(MB, MA, sx * 0.62, 1.0, 3.7, 0.0, 0, 0, 0, 0, 0, 0.1, 0.1, 4.5); POOL.push(MB, 0x2a2a2c); }
}
// ---------------------------------------------------------------- pigeons
const BIRDS = [];
{
  const r = mulberry32(555);
  for (let i = 0; i < 20; i++) BIRDS.push({ r: 15 + r() * 30, h: 10 + r() * 86, w: (0.22 + r() * 0.3) * (r() > 0.3 ? 1 : -1), a0: r() * TAU, hv: r() * 6, hamp: 1 + r() * 3, col: [0x9aa0aa, 0xb8bcc4, 0xe8e8e8, 0x6e727a, 0xa89a92][Math.floor(r() * 5)], fq: 3 + r() * 1.2, ph: r() * 6 });
}
function drawBirds(t) {
  for (const b of BIRDS) {
    const a = b.a0 + b.w * t;
    const x = TOWER.x + Math.cos(a) * b.r, z = TOWER.z + Math.sin(a) * b.r;
    const y = GY + b.h + b.hamp * Math.sin(a * 1.7 + b.hv) + 1.2 * Math.sin(t * 0.8 + b.ph);
    const sgn = Math.sign(b.w);
    const vx = -Math.sin(a) * sgn, vz = Math.cos(a) * sgn;
    const yaw = Math.atan2(vx, vz);
    rootMat(MA, x, y, z, yaw, 0.04 * Math.sin(t * 1.3 + b.ph), 0.32 * sgn * -1);
    partMat(MB, MA, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.46, 0.3, 0.95); POOL.push(MB, b.col);
    partMat(MB, MA, 0, 0.1, 0.55, 0, 0, 0, 0, 0, 0, 0.26, 0.26, 0.28); POOL.push(MB, mulHex(b.col, 0.85));
    partMat(MB, MA, 0, 0.02, -0.62, 0.05, 0, 0, 0, 0, 0, 0.3, 0.06, 0.5); POOL.push(MB, mulHex(b.col, 0.75));
    const fl = Math.sin(TAU * b.fq * t + b.ph) * 0.85;
    for (const sg of [-1, 1]) {
      partMat(MF, MA, sg * 0.2, 0.06, 0.05, 0, 0, sg * fl, 0, 0, 0, 1, 1, 1);
      partMat(MB, MF, 0, 0, 0, 0, 0, 0, sg * 0.5, 0, 0, 1.0, 0.07, 0.5); POOL.push(MB, mulHex(b.col, 0.88));
    }
  }
}
UPDATERS.push(drawBirds);

// ---------------------------------------------------------------- cranes
const CRANES = [];
function mkCrane(o) { CRANES.push(Object.assign({ s: 1, mast: 6, jib: 9, T: 14, off: 0, gl: 5, phiP: 0, phiL: 2.2, hLow: 1, hHigh: 30, hPlace: 25, id: CRANES.length, tint: 0xc0502a }, o)); }
function craneTipHook(C, phi) { const px = C.x, pz = C.z, d = C.jib * C.s; return [px + Math.sin(phi) * d, pz + Math.cos(phi) * d]; }
function drawCrane(C, t) {
  const p = frac((t + C.off) / C.T), s = C.s;
  let phi, h, mode; // mode 0 carrying pickup, 1 placed, 2 none
  const e = easeInOut;
  let showAtPickup = false, showCarried = false, showPlaced = false, scale = 1;
  if (p < 0.38) { phi = C.phiP; h = lerp(C.hLow, C.hHigh, e(p / 0.38)); showCarried = true; }
  else if (p < 0.58) { phi = lerp(C.phiP, C.phiL, e((p - 0.38) / 0.2)); h = C.hHigh; showCarried = true; }
  else if (p < 0.76) { phi = C.phiL; h = lerp(C.hHigh, C.hPlace, e((p - 0.58) / 0.18)); showCarried = true; }
  else if (p < 0.8) { phi = C.phiL; h = C.hPlace; showPlaced = true; }
  else if (p < 0.9) { phi = lerp(C.phiL, C.phiP, e((p - 0.8) / 0.1)); h = lerp(C.hPlace, C.hHigh, e(Math.min(1, (p - 0.8) / 0.05))); showPlaced = true; }
  else { phi = C.phiP; h = lerp(C.hHigh, C.hLow, e((p - 0.9) / 0.1)); showPlaced = p < 0.97; showAtPickup = p > 0.88; scale = p > 0.97 ? 1 : 1; }
  const dirx = Math.sin(phi), dirz = Math.cos(phi);
  const pivotY = C.y + C.mast * s;
  const d = C.jib * s;
  const tipx = C.x + dirx * d, tipz = C.z + dirz * d, tipY = pivotY + 0.45 * s;
  const dark = 0x3e3733, mid = 0x5a4b42;
  // base + mast
  boxAt(POOL, C.x, C.y + 0.2 * s, C.z, 2.2 * s, 0.4 * s, 2.2 * s, dark);
  const nR = Math.max(2, Math.floor(C.mast / 1.3));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxAt(POOL, C.x + sx * 0.55 * s, C.y + C.mast * s * 0.5, C.z + sz * 0.55 * s, 0.2 * s, C.mast * s, 0.2 * s, mid);
  for (let i = 1; i <= nR; i++) {
    const yy = C.y + (i / (nR + 0.5)) * C.mast * s;
    for (const sg of [-1, 1]) { boxAt(POOL, C.x, yy, C.z + sg * 0.55 * s, 1.1 * s, 0.1 * s, 0.1 * s, mid); boxAt(POOL, C.x + sg * 0.55 * s, yy, C.z, 0.1 * s, 0.1 * s, 1.1 * s, mid); }
  }
  // cab + counterweight
  rootMat(MA, C.x, pivotY, C.z, phi);
  partMat(MB, MA, 0, 0.25 * s, -1.0 * s, 0, 0, 0, 0, 0, 0, 1.0 * s, 0.9 * s, 1.1 * s); POOL.push(MB, 0x6a2e26);
  partMat(MB, MA, 0, 0.1 * s, -2.1 * s, 0, 0, 0, 0, 0, 0, 1.1 * s, 0.9 * s, 1.0 * s); POOL.push(MB, 0x7a7872);
  partMat(MB, MA, 0, 0.3 * s, -0.5 * s, 0, 0, 0, 0, 0, 0, 0.25 * s, 0.25 * s, 3.0 * s); POOL.push(MB, mid);
  // jib: two chords + struts
  partMat(MB, MA, 0, 0.55 * s, d * 0.5, 0, 0, 0, 0, 0, 0, 0.16 * s, 0.14 * s, d); POOL.push(MB, mid);
  partMat(MB, MA, 0, 0.0, d * 0.5, 0, 0, 0, 0, 0, 0, 0.16 * s, 0.14 * s, d); POOL.push(MB, mid);
  const ns = Math.max(3, Math.floor(d / (1.5 * s)));
  for (let i = 0; i < ns; i++) {
    const z0 = (i / ns) * d, z1 = ((i + 1) / ns) * d, zc = (z0 + z1) / 2;
    partMat(MB, MA, 0, 0.275 * s, zc, (i & 1 ? 1 : -1) * Math.atan2(0.55 * s, z1 - z0), 0, 0, 0, 0, 0, 0.09 * s, 0.1 * s, Math.hypot(0.55 * s, z1 - z0)); POOL.push(MB, dark);
  }
  partMat(MB, MA, 0, 0.275 * s, d, 0, 0, 0, 0, 0, 0, 0.3 * s, 0.7 * s, 0.14 * s); POOL.push(MB, dark);
  // chain + hook + girder
  const sway = Math.sin(t * 1.9 + C.id) * 0.1 * s * (1 + (p > 0.38 && p < 0.58 ? 2 : 0));
  const hx = tipx + dirz * sway, hz = tipz - dirx * sway;
  const chainLen = Math.max(0.1, tipY - h);
  boxAt(POOL, tipx, tipY - chainLen / 2, tipz, 0.11 * s + 0.03, chainLen, 0.11 * s + 0.03, 0x2a2a2c);
  boxAt(POOL, tipx, h, tipz, 0.4 * s, 0.35 * s, 0.3 * s, 0x2a2a2c);
  const gl = C.gl;
  const girderAt = (gx, gy, gz, yaw, sc) => {
    const col = C.tint;
    boxAt(POOL, gx, gy + 0.22 * sc, gz, 0.8 * sc, 0.12 * sc, gl * sc, col, yaw);
    boxAt(POOL, gx, gy, gz, 0.14 * sc, 0.55 * sc, gl * sc, mulHex(col, 0.88), yaw);
    boxAt(POOL, gx, gy - 0.22 * sc, gz, 0.8 * sc, 0.12 * sc, gl * sc, col, yaw);
  };
  if (showCarried) {
    const gy = h - 1.1;
    for (const sg of [-0.28, 0.28]) { boxAt(POOL, tipx + dirx * sg * gl, h - 0.55, tipz + dirz * sg * gl, 0.06, 1.0, 0.06, 0x2a2a2c); }
    girderAt(tipx, gy, tipz, phi, 1);
  } else if (showPlaced) {
    const [px2, pz2] = craneTipHook(C, C.phiL);
    girderAt(px2, C.hPlace - 1.1, pz2, C.phiL, 1);
  }
  if (showAtPickup && !showCarried) {
    const [px1, pz1] = craneTipHook(C, C.phiP);
    const sc = sstep(0.88, 0.92, p);
    girderAt(px1, C.hLow - 1.1 + 0.0, pz1, C.phiP, sc);
  }
}
function drawCranes(t) { for (const C of CRANES) drawCrane(C, t); }
UPDATERS.push(drawCranes);
