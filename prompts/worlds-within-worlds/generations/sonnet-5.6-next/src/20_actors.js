/* =====================================================================
   Actors: people (era-specific costumes), animals, vehicles, trees.
   Humanoids are 1.0 units tall, face +Z, left side is +X.
   Colour slots: 1 = iC1, 2 = iC2, 3 = iC3 (per instance).
   ===================================================================== */
const WHITE = 0xffffff;

function personGeo(style, skin = 0xd9a47f) {
  const b = new MB(true);
  const sk = (m = M.PLAIN) => b.slot(0).set(skin, m, 0);
  const s1 = (shade = WHITE, m = M.PLAIN, e = 0) => b.slot(1).set(shade, m, e);
  const s2 = (shade = WHITE, m = M.PLAIN, e = 0) => b.slot(2).set(shade, m, e);
  const s3 = (shade = WHITE, m = M.PLAIN, e = 0) => b.slot(3).set(shade, m, e);
  const fix = (c, m = M.PLAIN, e = 0) => b.slot(0).set(c, m, e);
  const robot = style === 'robot', tribal = style === 'tribal' || style === 'hunter' || style === 'dancer' || style === 'artist';
  const longSkirt = style === 'vwoman' || style === 'mwoman' || style === 'noble' || style === 'monk' || style === 'astronomer';
  /* legs */
  for (const side of [1, -1]) {
    b.part(side > 0 ? 2 : 3, side * 0.055, 0.45, 0);
    if (!longSkirt) {
      if (tribal) { sk(); b.rod([side * 0.058, 0.45, 0], [side * 0.062, 0.24, 0.008], 0.05, 0.036, 5); b.rod([side * 0.062, 0.24, 0.008], [side * 0.063, 0.02, 0], 0.036, 0.027, 5); sk(); b.box(0.065, 0.035, 0.12, side * 0.063, 0.018, 0.025); }
      else {
        if (robot) { s1(0xbbbbbb, M.METAL); b.rod([side * 0.058, 0.45, 0], [side * 0.062, 0.25, 0.01], 0.044, 0.03, 6); fix(0x20252c, M.METAL); b.sphere(0.033, 6, 4, side * 0.062, 0.245, 0.01); s1(0xeeeeee, M.GLOSS); b.rod([side * 0.062, 0.24, 0.01], [side * 0.064, 0.02, 0], 0.037, 0.03, 6); }
        else { s2(); b.rod([side * 0.056, 0.46, 0], [side * 0.062, 0.025, 0], 0.052, 0.034, 5); }
        if (robot) fix(0x2a3038, M.GLOSS); else fix(style === 'knight' ? 0x6a6f78 : 0x1e1712, style === 'knight' ? M.METAL : M.PLAIN);
        b.box(0.07, 0.04, 0.125, side * 0.062, 0.02, 0.025);
        if (style === 'future') { s3(WHITE, M.GLOW, 2.2); b.rod([side * 0.106, 0.43, 0], [side * 0.1, 0.06, 0], 0.008, 0.008, 3); }
        if (style === 'knight') { fix(0x9aa2ad, M.METAL); b.sphere(0.04, 6, 4, side * 0.062, 0.25, 0.015); }
      }
    }
  }
  b.part(0, 0, 0.45, 0);
  /* lower garment */
  if (longSkirt) {
    const col = () => (style === 'monk' ? fix(0x4a3524, M.CLOTH) : s1(WHITE, M.CLOTH));
    col();
    if (style === 'vwoman') {
      b.lathe([[0.235, 0.0], [0.2, 0.08], [0.14, 0.22], [0.1, 0.34], [0.082, 0.47], [0.072, 0.52]], 12);
      s1(0xdddddd, M.CLOTH); b.sphere(0.115, 8, 6, 0, 0.4, -0.075, 1.0, 0.85, 1.1);
      s2(WHITE, M.CLOTH); b.torus(0.19, 0.012, 14, 4, 0, 0.09, 0); b.torus(0.23, 0.012, 14, 4, 0, 0.012, 0);
    } else if (style === 'mwoman') {
      b.lathe([[0.19, 0.0], [0.13, 0.18], [0.085, 0.4], [0.078, 0.5]], 10);
      fix(0xd9d0bd, M.CLOTH); b.quad([-0.055, 0.06, 0.165], [0.055, 0.06, 0.165], [0.045, 0.45, 0.092], [-0.045, 0.45, 0.092]);
    } else {
      b.lathe([[0.17, 0.0], [0.13, 0.2], [0.105, 0.45], [0.095, 0.52]], 10);
      if (style === 'noble') { s3(); b.torus(0.17, 0.016, 12, 4, 0, 0.018, 0); }
      if (style === 'monk') { fix(0xc9b58a); b.torus(0.108, 0.011, 12, 4, 0, 0.5, 0); }
    }
    fix(0x1e1712); b.box(0.05, 0.03, 0.07, 0.05, 0.015, 0.14); b.box(0.05, 0.03, 0.07, -0.05, 0.015, 0.14);
  }
  /* torso */
  b.push(); b.sc(1, 1, 0.68);
  if (tribal) { sk(); b.lathe([[0.085, 0.43], [0.08, 0.55], [0.115, 0.7], [0.12, 0.77], [0.06, 0.815]], 8); }
  else if (robot) { fix(0x262c35, M.METAL); b.cyl(0.062, 0.07, 0.13, 8, 0, 0.45, 0); s1(WHITE, M.GLOSS); b.lathe([[0.07, 0.55], [0.12, 0.66], [0.13, 0.76], [0.07, 0.815]], 10); }
  else { if (style === 'monk') fix(0x4a3524, M.CLOTH); else if (style === 'vwoman') s2(WHITE, M.CLOTH); else if (style === 'knight') fix(0x9aa2ad, M.METAL); else s1(WHITE, M.CLOTH);
    b.lathe([[0.088, 0.43], [0.087, 0.56], [0.112, 0.69], [0.12, 0.765], [0.055, 0.815]], 8); }
  b.pop();
  if (style === 'vman') { s1(0xcccccc, M.CLOTH); b.push(); b.sc(1, 1, 0.74); b.cyl(0.135, 0.09, 0.22, 8, 0, 0.27, 0, false); b.pop(); fix(0xe8e2d4); b.box(0.045, 0.1, 0.012, 0, 0.73, 0.076); }
  if (style === 'peasant') { s1(0xcccccc, M.CLOTH); b.push(); b.sc(1, 1, 0.75); b.cyl(0.128, 0.09, 0.14, 8, 0, 0.34, 0, false); b.pop(); fix(0x3b2a1a); b.torus(0.087, 0.014, 10, 4, 0, 0.47, 0); }
  if (style === 'knight') { s1(WHITE, M.CLOTH); b.box(0.13, 0.36, 0.012, 0, 0.55, 0.088); b.box(0.13, 0.36, 0.012, 0, 0.55, -0.088); s3(); b.box(0.026, 0.2, 0.006, 0, 0.62, 0.098); b.box(0.09, 0.026, 0.006, 0, 0.65, 0.098); }
  if (tribal) {
    s1(WHITE, M.FUR); b.push(); b.sc(1, 1, 0.76); b.cyl(0.118, 0.092, 0.17, 9, 0, 0.35, 0, false); b.pop();
    b.beam([0.1, 0.78, 0.062], [-0.08, 0.5, 0.075], 0.055, 0.02); b.beam([0.1, 0.78, -0.062], [-0.08, 0.5, -0.075], 0.055, 0.02);
    fix(0xe7dcc0); for (let i = -3; i <= 3; i++) b.sphere(0.011, 4, 3, i * 0.02, 0.785 - Math.cos(i * 0.4) * 0.03, 0.082);
  }
  if (style === 'future') { s3(WHITE, M.GLOW, 2.6); b.box(0.012, 0.3, 0.008, 0, 0.61, 0.082); b.torus(0.09, 0.008, 12, 3, 0, 0.47, 0); b.box(0.13, 0.012, 0.008, 0, 0.72, 0.082); b.box(0.012, 0.28, 0.008, 0, 0.62, -0.082); }
  if (robot) { s3(WHITE, M.GLOW, 3.0); b.sphere(0.022, 6, 4, 0, 0.7, 0.085); }
  /* arms */
  for (const side of [1, -1]) {
    b.part(side > 0 ? 4 : 5, side * 0.135, 0.76, 0);
    if (robot) { fix(0x262c35, M.METAL); b.sphere(0.036, 6, 4, side * 0.138, 0.76, 0); s1(WHITE, M.GLOSS); b.rod([side * 0.14, 0.75, 0], [side * 0.165, 0.45, 0], 0.03, 0.022, 5); s3(WHITE, M.GLOW, 2); b.sphere(0.021, 5, 4, side * 0.167, 0.43, 0); }
    else {
      if (tribal) sk(); else if (style === 'monk') fix(0x4a3524, M.CLOTH); else if (style === 'vwoman') s2(WHITE, M.CLOTH); else if (style === 'knight') fix(0x9aa2ad, M.METAL); else s1(0xdddddd, M.CLOTH);
      b.sphere(0.037, 6, 4, side * 0.128, 0.757, 0);
      b.rod([side * 0.135, 0.76, 0], [side * 0.168, 0.46, 0.004], 0.033, 0.022, 5);
      sk(); b.sphere(0.024, 5, 4, side * 0.17, 0.44, 0.005);
      if (style === 'future') { s3(WHITE, M.GLOW, 2.2); b.torus(0.03, 0.006, 8, 3, side * 0.162, 0.52, 0.003); }
    }
  }
  /* head */
  b.part(1, 0, 0.82, 0);
  if (robot) {
    fix(0x262c35, M.METAL); b.cyl(0.03, 0.03, 0.04, 6, 0, 0.805, 0);
    s1(WHITE, M.GLOSS); b.sphere(0.085, 10, 8, 0, 0.91, 0, 1, 0.95, 1);
    s3(WHITE, M.GLOW, 3.4); b.box(0.11, 0.025, 0.02, 0, 0.915, 0.077);
    fix(0x8a939e, M.METAL); b.rod([0.06, 0.96, 0], [0.075, 1.05, -0.01], 0.006, 0.003, 4); s3(WHITE, M.GLOW, 3); b.sphere(0.012, 4, 3, 0.076, 1.055, -0.01);
  } else {
    sk(); b.cyl(0.032, 0.03, 0.05, 6, 0, 0.8, 0); b.sphere(0.08, 9, 7, 0, 0.9, 0, 0.94, 1.06, 0.98);
    sk(); b.sphere(0.016, 4, 3, 0, 0.892, 0.078);
    fix(0x1a120c); b.sphere(0.0095, 4, 3, 0.028, 0.915, 0.072); b.sphere(0.0095, 4, 3, -0.028, 0.915, 0.072);
    if (style === 'vman') { fix(0x0e0d10, M.CLOTH); b.cyl(0.11, 0.11, 0.012, 12, 0, 0.955, 0); b.cyl(0.07, 0.074, 0.14, 12, 0, 0.962, 0); s3(); b.cyl(0.076, 0.076, 0.026, 12, 0, 0.967, 0, false); s2(0x777777); b.sphere(0.04, 6, 4, 0, 0.855, 0.045, 1.2, 0.6, 0.9); }
    else if (style === 'vwoman') { s3(); b.sphere(0.086, 9, 6, 0, 0.925, -0.016, 1.04, 1, 1.02, 0, 1.7); b.sphere(0.045, 7, 5, 0, 0.9, -0.085); s2(WHITE, M.CLOTH); b.cyl(0.13, 0.12, 0.016, 12, 0, 0.965, 0.0); b.cyl(0.06, 0.045, 0.05, 10, 0, 0.978, 0); fix(0xf3eee4); b.sphere(0.04, 6, 4, -0.055, 1.02, -0.03, 0.55, 1.25, 1.1); }
    else if (style === 'worker') { s3(); b.sphere(0.09, 9, 5, 0, 0.935, -0.005, 1, 0.6, 1.05, 0, 1.6); b.box(0.09, 0.01, 0.06, 0, 0.945, 0.088); }
    else if (style === 'peasant' || style === 'monk') { if (style === 'monk') fix(0x4a3524, M.CLOTH); else s3(WHITE, M.CLOTH); b.sphere(0.094, 9, 6, 0, 0.915, -0.018, 1.02, 1.05, 1.05, 0, 1.75); b.cone(0.05, 0.09, 6, 0, 0.93, -0.07); s3(WHITE, M.CLOTH); if (style === 'peasant') b.cyl(0.12, 0.075, 0.06, 10, 0, 0.77, 0, false); }
    else if (style === 'mwoman') { s3(WHITE, M.CLOTH); b.sphere(0.094, 9, 6, 0, 0.915, -0.015, 1.03, 1.05, 1.06, 0, 1.75); b.lathe([[0.13, 0.7], [0.088, 0.86], [0.085, 0.93]], 8, { z: -0.04 }); }
    else if (style === 'noble') { s3(); b.cone(0.075, 0.24, 10, 0, 0.955, -0.01); s2(WHITE, M.CLOTH); b.rod([0, 1.19, -0.01], [0, 0.95, -0.18], 0.006, 0.03, 4); }
    else if (style === 'astronomer') { s1(0x999999, M.CLOTH); b.cyl(0.12, 0.12, 0.012, 12, 0, 0.95, 0); b.cone(0.085, 0.3, 10, 0, 0.955, -0.01); fix(0xffd76a, M.GLOW, 1.2); for (let i = 0; i < 7; i++) b.sphere(0.011, 4, 3, Math.sin(i * 2.4) * (0.07 - i * 0.008), 0.975 + i * 0.03, Math.cos(i * 2.4) * (0.07 - i * 0.008) - 0.01); fix(0xe8e6e0, M.FUR); b.lathe([[0.004, 0.62], [0.045, 0.74], [0.065, 0.85], [0.03, 0.875]], 7, { z: 0.062 }); }
    else if (style === 'knight') { fix(0xaab2bd, M.METAL); b.sphere(0.093, 10, 8, 0, 0.915, 0, 1, 1.08, 1); fix(0x111418); b.box(0.12, 0.018, 0.03, 0, 0.918, 0.082); s3(); b.sphere(0.04, 6, 5, 0, 1.04, -0.02, 0.5, 1.4, 1.4); b.sphere(0.032, 6, 5, 0, 1.03, -0.085, 0.45, 1.0, 1.4); }
    else if (tribal) { s3(WHITE, M.FUR); b.sphere(0.094, 9, 7, 0, 0.922, -0.018, 1.05, 1.02, 1.05, 0, 1.75); b.lathe([[0.03, 0.72], [0.08, 0.82], [0.088, 0.92]], 7, { z: -0.04 });
      if (style === 'dancer') { for (let i = -3; i <= 3; i++) { fix(i % 2 ? 0xe9e0cc : 0x9a3220); b.beam([i * 0.018, 0.97, 0], [i * 0.062, 1.12 - Math.abs(i) * 0.012, -0.03], 0.018, 0.006); } fix(0xc4582a); b.box(0.15, 0.022, 0.02, 0, 0.945, 0.07); }
      if (style === 'hunter') { fix(0x6a4a30, M.FUR); b.cyl(0.16, 0.085, 0.09, 9, 0, 0.74, 0, false); } }
    else { s3(WHITE, M.PLAIN); b.sphere(0.088, 9, 6, 0, 0.918, -0.012, 1.0, 1.04, 1.03, 0, 1.62); if (style === 'modernW') { b.lathe([[0.04, 0.74], [0.085, 0.84], [0.088, 0.92]], 8, { z: -0.035 }); } }
  }
  /* hand props */
  if (style === 'hunter') { b.part(5, -0.135, 0.76, 0); fix(0x7a5a38, M.WOOD); b.rod([-0.17, -0.02, 0.03], [-0.17, 1.38, 0.03], 0.012, 0.01, 4); fix(0x575d62, M.ROCK); b.cone(0.035, 0.13, 4, -0.17, 1.37, 0.03); }
  if (style === 'artist') { b.part(5, -0.135, 0.76, 0); fix(0x8a2a12); b.sphere(0.03, 5, 4, -0.172, 0.43, 0.02); }
  if (style === 'phone') { b.part(5, -0.135, 0.76, 0); fix(0x0c0d10, M.DARKGLASS); b.box(0.05, 0.09, 0.012, -0.17, 0.41, 0.035); fix(0xaaccff, M.GLOW, 1.1); b.box(0.04, 0.076, 0.004, -0.17, 0.41, 0.043); }
  const out = b.geo(); out.userData.kind = 'person'; return out;
}

/* four-legged creatures, head toward +Z */
function quadGeo(kind) {
  const b = new MB(true);
  const s1 = (c = WHITE, m = M.PLAIN) => b.slot(1).set(c, m, 0);
  const fix = (c, m = M.PLAIN, e = 0) => b.slot(0).set(c, m, e);
  const s3 = (c = WHITE, m = M.PLAIN) => b.slot(3).set(c, m, 0);
  const legs = (hipY, dx, zf, zb, r0, r1, matFn) => {
    for (const [id, x, z] of [[2, dx, zf], [3, -dx, zf], [4, dx, zb], [5, -dx, zb]]) {
      b.part(id, x, hipY, z); matFn(); b.rod([x, hipY + 0.04, z], [x, hipY * 0.48, z + (id > 3 ? -0.035 : 0.015)], r0, r1 * 1.15, 6);
      b.rod([x, hipY * 0.48, z + (id > 3 ? -0.035 : 0.015)], [x, 0.03, z + 0.01], r1, r1 * 0.82, 5);
      fix(0x17120e); b.cyl(r1 * 1.35, r1 * 1.05, 0.055, 6, x, 0, z + 0.012);
    }
  };
  if (kind === 'horse') {
    legs(0.56, 0.115, 0.3, -0.34, 0.075, 0.033, () => s1(0xdddddd));
    b.part(0, 0, 0.6, 0); s1(); b.sphere(0.23, 12, 9, 0, 0.68, 0.0, 0.82, 0.92, 1.85); b.sphere(0.2, 10, 8, 0, 0.7, -0.26, 0.92, 1, 1.05); b.sphere(0.19, 10, 8, 0, 0.68, 0.26, 0.9, 1.06, 1);
    b.part(1, 0, 0.78, 0.34); s1(); b.rod([0, 0.7, 0.3], [0, 1.08, 0.55], 0.135, 0.07, 8); b.push(); b.at(0, 1.08, 0.58); b.rx(0.85); b.sphere(0.085, 9, 7, 0, 0, 0.07, 0.82, 0.95, 1.95); b.pop();
    s1(0xbbbbbb); b.cone(0.028, 0.1, 5, 0.045, 1.13, 0.54); b.cone(0.028, 0.1, 5, -0.045, 1.13, 0.54);
    fix(0x0c0a08); b.sphere(0.016, 4, 3, 0.062, 1.07, 0.64); b.sphere(0.016, 4, 3, -0.062, 1.07, 0.64);
    s3(WHITE, M.FUR); b.beam([0, 0.8, 0.28], [0, 1.16, 0.5], 0.045, 0.12);
    b.part(6, 0, 0.78, -0.43); s3(WHITE, M.FUR); b.tube([[0, 0.8, -0.42], [0, 0.74, -0.55], [0, 0.55, -0.6], [0, 0.34, -0.58]], (u) => 0.03 + 0.055 * Math.sin(u * 2.6), 6, true);
  } else if (kind === 'sheep') {
    legs(0.26, 0.09, 0.17, -0.17, 0.032, 0.022, () => fix(0x221b16));
    b.part(0, 0, 0.3, 0); s1(WHITE, M.FUR); b.blob(0.22, 12, 9, 0, 0.38, 0, 0.92, 0.85, 1.35, 0.14, 3); b.blob(0.07, 6, 5, 0, 0.44, -0.31, 1, 1, 1, 0.2, 5);
    b.part(1, 0, 0.42, 0.22); fix(0x2a221c); b.sphere(0.075, 8, 6, 0, 0.47, 0.34, 0.9, 1, 1.35); b.sphere(0.024, 5, 4, 0.075, 0.5, 0.3, 1.8, 0.5, 0.8); b.sphere(0.024, 5, 4, -0.075, 0.5, 0.3, 1.8, 0.5, 0.8);
    s1(WHITE, M.FUR); b.blob(0.06, 7, 5, 0, 0.53, 0.3, 1.1, 0.7, 1, 0.2, 9);
  } else if (kind === 'ox') {
    legs(0.42, 0.15, 0.32, -0.34, 0.075, 0.042, () => s1(0xaaaaaa));
    b.part(0, 0, 0.5, 0); s1(WHITE, M.FUR); b.sphere(0.28, 12, 9, 0, 0.58, -0.02, 0.9, 0.98, 1.75); b.sphere(0.22, 10, 8, 0, 0.67, 0.28, 1, 1.05, 1);
    b.part(1, 0, 0.66, 0.38); s1(0xcccccc); b.rod([0, 0.66, 0.38], [0, 0.66, 0.62], 0.15, 0.1, 8); b.sphere(0.11, 9, 7, 0, 0.63, 0.66, 0.95, 1, 1.3);
    fix(0xd8cdb0, M.GLOSS); b.tube([[0.08, 0.73, 0.64], [0.2, 0.75, 0.66], [0.25, 0.85, 0.7]], (u) => 0.025 - u * 0.02, 5); b.tube([[-0.08, 0.73, 0.64], [-0.2, 0.75, 0.66], [-0.25, 0.85, 0.7]], (u) => 0.025 - u * 0.02, 5);
    fix(0x0c0a08); b.sphere(0.018, 4, 3, 0.085, 0.67, 0.74); b.sphere(0.018, 4, 3, -0.085, 0.67, 0.74);
    b.part(6, 0, 0.7, -0.5); s3(); b.tube([[0, 0.72, -0.48], [0, 0.56, -0.55], [0, 0.3, -0.54]], 0.018, 4); b.sphere(0.045, 6, 5, 0, 0.28, -0.54, 0.8, 1.4, 0.8);
  } else if (kind === 'deer') {
    legs(0.46, 0.08, 0.23, -0.25, 0.04, 0.019, () => s1(0xbbbbbb));
    b.part(0, 0, 0.5, 0); s1(); b.sphere(0.16, 11, 8, 0, 0.55, 0, 0.82, 0.9, 1.9); fix(0xe9e0cd); b.sphere(0.09, 7, 6, 0, 0.56, -0.27, 0.9, 1, 0.7);
    b.part(1, 0, 0.6, 0.24); s1(); b.rod([0, 0.58, 0.22], [0, 0.88, 0.38], 0.075, 0.042, 7); b.sphere(0.062, 8, 6, 0, 0.9, 0.42, 0.85, 0.9, 1.6);
    fix(0x14100c); b.sphere(0.017, 4, 3, 0, 0.89, 0.52);
    fix(0xb49a74); for (const s of [1, -1]) { b.tube([[s * 0.03, 0.95, 0.4], [s * 0.1, 1.08, 0.36], [s * 0.2, 1.2, 0.4]], (u) => 0.016 - u * 0.012, 4); b.rod([s * 0.09, 1.06, 0.37], [s * 0.07, 1.18, 0.46], 0.009, 0.003, 4); b.rod([s * 0.14, 1.13, 0.37], [s * 0.15, 1.24, 0.31], 0.008, 0.003, 4); }
    b.part(6, 0, 0.62, -0.3); s3(); b.sphere(0.04, 5, 4, 0, 0.62, -0.32, 0.7, 1.3, 0.7);
  } else if (kind === 'dog' || kind === 'wolf') {
    legs(0.25, 0.065, 0.16, -0.17, 0.033, 0.017, () => s1(0xaaaaaa));
    b.part(0, 0, 0.3, 0); s1(WHITE, M.FUR); b.sphere(0.12, 10, 8, 0, 0.32, 0, 0.82, 0.9, 1.9); b.sphere(0.11, 9, 7, 0, 0.35, 0.14);
    b.part(1, 0, 0.36, 0.2); s1(WHITE, M.FUR); b.rod([0, 0.34, 0.18], [0, 0.48, 0.3], 0.075, 0.05, 7); b.sphere(0.062, 8, 6, 0, 0.5, 0.33, 1, 0.9, 1.1); b.rod([0, 0.49, 0.36], [0, 0.47, 0.48], 0.036, 0.02, 6); b.cone(0.025, 0.08, 4, 0.038, 0.54, 0.31); b.cone(0.025, 0.08, 4, -0.038, 0.54, 0.31);
    fix(0x0b0907); b.sphere(0.014, 4, 3, 0, 0.475, 0.49);
    b.part(6, 0, 0.36, -0.22); s1(WHITE, M.FUR); b.tube([[0, 0.36, -0.21], [0, 0.36, -0.33], [0, 0.43, -0.42]], (u) => 0.032 - u * 0.02, 5, true);
  } else if (kind === 'mammoth') {
    for (const [id, x, z] of [[2, 0.56, 0.72], [3, -0.56, 0.72], [4, 0.54, -0.82], [5, -0.54, -0.82]]) {
      b.part(id, x, 1.35, z); fix(0x3a2517, M.FUR); b.rod([x * 0.9, 1.55, z], [x, 0.62, z + 0.04], 0.36, 0.23, 9); b.rod([x, 0.64, z + 0.04], [x, 0.06, z + 0.04], 0.23, 0.2, 9); fix(0x2a1c12, M.FUR); b.cyl(0.25, 0.2, 0.16, 9, x, 0, z + 0.04);
    }
    b.part(0, 0, 1.4, 0); fix(0x432b1b, M.FUR);
    b.blob(1, 18, 13, 0, 1.78, -0.12, 0.84, 0.86, 1.42, 0.07, 2); b.blob(0.82, 14, 11, 0, 2.15, 0.52, 0.88, 0.98, 1.0, 0.07, 6); b.blob(0.7, 12, 9, 0, 1.6, -0.95, 0.95, 1, 0.9, 0.06, 8);
    fix(0x35200f, M.FUR); for (let i = 0; i < 38; i++) { const a = (i / 38) * TAU, x = Math.sin(a) * 0.74, z = Math.cos(a) * 1.2 - 0.1; b.beam([x, 1.5, z], [x * 1.06, 0.92 + 0.14 * Math.sin(i * 7.3), z * 1.03], 0.13, 0.05); }
    b.part(1, 0, 2.2, 0.95); fix(0x4a301f, M.FUR); b.blob(0.58, 13, 10, 0, 2.35, 1.34, 0.86, 1.06, 0.92, 0.06, 4); b.blob(0.34, 9, 7, 0, 2.86, 1.2, 0.95, 0.85, 0.9, 0.1, 12);
    fix(0x2c1b0f, M.FUR); b.sphere(0.25, 8, 6, 0.52, 2.4, 1.14, 0.25, 1, 0.75); b.sphere(0.25, 8, 6, -0.52, 2.4, 1.14, 0.25, 1, 0.75);
    fix(0x050403, M.GLOSS); b.sphere(0.05, 5, 4, 0.36, 2.43, 1.75); b.sphere(0.05, 5, 4, -0.36, 2.43, 1.75);
    fix(0xe8dcc0, M.GLOSS); for (const s of [1, -1]) b.tube([[s * 0.24, 1.95, 1.7], [s * 0.42, 1.28, 2.06], [s * 0.66, 0.92, 2.52], [s * 0.62, 1.06, 3.0], [s * 0.34, 1.52, 3.18], [s * 0.2, 1.78, 3.04]], (u) => 0.125 * (1 - u * 0.86), 8, true);
    b.part(8, 0, 2.15, 1.75); fix(0x3d2718, M.FUR); b.tube([[0, 2.2, 1.72], [0, 1.86, 2.05], [0, 1.3, 2.16], [0, 0.78, 2.08], [0, 0.42, 2.16], [0, 0.34, 2.38]], (u) => 0.27 - u * 0.18, 9, true);
    b.part(6, 0, 1.95, -1.6); fix(0x2c1b0f, M.FUR); b.tube([[0, 2.0, -1.55], [0, 1.6, -1.78], [0, 1.15, -1.8]], (u) => 0.1 - u * 0.05, 6, true);
  }
  const out = b.geo(); out.userData.kind = 'animal'; return out;
}

/* road vehicles: length along Z. slot1 = paint */
function carGeo(kind = 'sedan') {
  const b = new MB(true);
  const paint = () => b.slot(1).set(WHITE, M.GLOSS, 0);
  const fix = (c, m = M.PLAIN, e = 0) => b.slot(0).set(c, m, e);
  const side = (outline, width) => { b.push(); b.ry(-Math.PI / 2); b.extrude(outline, width); b.pop(); };
  let wz = 0.42, wr = 0.14, w = 0.52, L = 1.24;
  if (kind === 'bus') {
    L = 2.9; w = 0.66; wz = 0.95; wr = 0.17;
    paint(); b.box(w, 0.28, L, 0, 0.33, 0); b.box(w, 0.09, L, 0, 0.97, 0); fix(0xdde3e8, M.GLOSS); b.box(w - 0.08, 0.05, L - 0.2, 0, 1.04, 0);
    fix(0xffd9a0, M.WINDOW, 0.9); b.box(w - 0.02, 0.43, L - 0.06, 0, 0.71, 0);
    paint(); for (let i = -4; i <= 4; i++) b.box(w + 0.004, 0.43, 0.035, 0, 0.71, i * 0.32);
    fix(0x0d1015, M.DARKGLASS); b.box(w - 0.04, 0.4, 0.02, 0, 0.71, L / 2 - 0.015);
  } else if (kind === 'truck') {
    L = 2.0; wz = 0.66; wr = 0.16; w = 0.58;
    paint(); b.box(w, 0.5, 0.5, 0, 0.5, 0.72); fix(0x10151c, M.DARKGLASS); b.box(w - 0.06, 0.2, 0.02, 0, 0.62, 0.975); fix(0xcfd4da, M.METAL); b.box(w + 0.02, 0.62, 1.35, 0, 0.62, -0.28); fix(0x22262c); b.box(w - 0.1, 0.1, L, 0, 0.24, 0);
  } else {
    const hi = kind === 'suv' ? 0.07 : 0;
    paint(); side([[-0.62, 0.13], [0.62, 0.13], [0.64, 0.27], [0.55, 0.33], [0.27, 0.36], [-0.44, 0.38 + hi], [-0.61, 0.34 + hi]], w);
    fix(0x131a24, M.DARKGLASS); side([[-0.43 - hi, 0.37 + hi], [0.28, 0.35], [0.1, 0.53 + hi], [-0.28 - hi, 0.545 + hi]], w - 0.07);
    paint(); side([[-0.3 - hi, 0.53 + hi], [0.1, 0.52 + hi], [0.07, 0.565 + hi], [-0.27 - hi, 0.575 + hi]], w - 0.06);
    b.box(w - 0.045, 0.2, 0.035, 0, 0.46, -0.1);
    if (kind === 'taxi') { fix(0xfff3c0, M.GLOW, 1.8); b.box(0.2, 0.07, 0.09, 0, 0.615, -0.09); }
  }
  for (const [x, z] of [[1, wz], [-1, wz], [1, -wz], [-1, -wz]]) {
    b.part(9, x * (w / 2 - 0.02), wr, z); fix(0x0c0c0e); b.push(); b.at(x * (w / 2 - 0.02), wr, z); b.rz(Math.PI / 2); b.cyl(wr, wr, 0.1, 12, 0, -0.05, 0); fix(0xaab0b8, M.METAL); b.cyl(wr * 0.52, wr * 0.52, 0.11, 8, 0, -0.055, 0); b.box(wr * 1.1, 0.115, 0.025, 0, 0, 0); b.pop();
  }
  b.part(0, 0, 0, 0);
  const hy = kind === 'truck' ? 0.34 : kind === 'bus' ? 0.3 : 0.26, fz = kind === 'truck' ? 0.975 : L / 2 + 0.008;
  for (const x of [w * 0.33, -w * 0.33]) { fix(0xfff4d8, M.GLOW, 5.5); b.box(0.11, 0.055, 0.02, x, hy, fz); fix(0xff1608, M.GLOW, 4.2); b.box(0.12, 0.048, 0.02, x, hy + 0.05, -L / 2 - 0.008); }
  const out = b.geo(); out.userData.kind = 'vehicle'; return out;
}

/* ---------- instanced troupes ---------- */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _vp = new THREE.Vector3(), _vs = new THREE.Vector3(), _tp = new THREE.Vector3();
class Troupe {
  constructor(world, geo, cap, { cast = true, receive = true, mat = null, name = '' } = {}) {
    this.world = world; this.cap = cap; this.n = 0;
    const g = geo.clone();
    this.iAnim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.c1 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.c2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.c3 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    g.setAttribute('iAnim', this.iAnim); g.setAttribute('iC1', this.c1); g.setAttribute('iC2', this.c2); g.setAttribute('iC3', this.c3);
    const m = new THREE.InstancedMesh(g, mat || world.mats.anim, cap);
    m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = receive;
    m.customDepthMaterial = world.shadow.anim.depth; m.customDistanceMaterial = world.shadow.anim.dist;
    world.scene.add(m); this.mesh = m; this.movers = [];
    world.updaters.push((t) => this.update(t));
  }
  add({ x = 0, y = 0, z = 0, yaw = 0, s = 1, mode = 1, phase = 0, speed = 1, c1 = 0x808080, c2 = 0x404040, c3 = 0x202020, move = null } = {}) {
    const i = this.n++; if (i >= this.cap) { this.n = this.cap; return -1; }
    this.mesh.count = this.n;
    this.iAnim.setXYZW(i, phase, speed, mode, 0);
    const k = new THREE.Color();
    k.set(c1); this.c1.setXYZ(i, k.r, k.g, k.b); k.set(c2); this.c2.setXYZ(i, k.r, k.g, k.b); k.set(c3); this.c3.setXYZ(i, k.r, k.g, k.b);
    this.put(i, x, y, z, yaw, s);
    if (move) this.movers.push([i, move, s]);
    return i;
  }
  put(i, x, y, z, yaw, s, pitch = 0, roll = 0) {
    const a = this.mesh.instanceMatrix.array, o = i * 16;
    if (pitch === 0 && roll === 0) {
      const c = Math.cos(yaw) * s, n = Math.sin(yaw) * s;
      a[o] = c; a[o + 1] = 0; a[o + 2] = -n; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = n; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    } else {
      _eu.set(pitch, yaw, roll); _q.setFromEuler(_eu); _m4.compose(_vp.set(x, y, z), _q, _vs.set(s, s, s)); _m4.toArray(a, o);
    }
  }
  update(t) {
    if (!this.movers.length) return;
    const out = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 1, mode: null };
    for (const [i, f, s] of this.movers) {
      out.pitch = 0; out.roll = 0; out.s = s; out.mode = null;
      f(t, out);
      this.put(i, out.x, out.y, out.z, out.yaw, out.s, out.pitch, out.roll);
      if (out.mode !== null && this.iAnim.getZ(i) !== out.mode) { this.iAnim.setZ(i, out.mode); this.iAnim.needsUpdate = true; }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* movement behaviours */
const Move = {
  along(lane, s0, speed, off = 0, yo = 0, { pitch = false, ground = null, face = 0 } = {}) {
    return (t, o) => {
      const s = mod(s0 + speed * t, lane.len);
      const yaw = lane.frame(s, _tp);
      o.x = _tp.x + Math.cos(yaw) * off; o.z = _tp.z - Math.sin(yaw) * off;
      o.y = (ground ? ground(o.x, o.z) : _tp.y) + yo;
      o.yaw = yaw + (speed < 0 ? Math.PI : 0) + face;
      if (pitch) o.pitch = -Lane.pitch * (speed < 0 ? -1 : 1);
    };
  },
  loop(cx, cz, rx, rz, w, ph, ground, yo = 0, rot = 0) {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    return (t, o) => {
      const a = w * t + ph;
      const lx = Math.cos(a) * rx, lz = Math.sin(a) * rz, vx = -Math.sin(a) * rx * w, vz = Math.cos(a) * rz * w;
      o.x = cx + lx * cr + lz * sr; o.z = cz - lx * sr + lz * cr;
      o.y = (typeof ground === 'function' ? ground(o.x, o.z) : ground) + yo;
      o.yaw = Math.atan2(vx * cr + vz * sr, -vx * sr + vz * cr);
    };
  }
};

/* ---------- vegetation ---------- */
function treeGeo(kind, seed = 1) {
  const b = new MB(); const r = new RNG(seed);
  const trunk = (c, h, r0, r1) => { b.set(c, M.WOOD); b.cyl(r0, r1, h, 7, 0, 0, 0, false); };
  if (kind === 'pine') {
    trunk(0x4a3422, 0.8, 0.11, 0.07);
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const u = i / (tiers - 1), y = 0.5 + u * 1.9, R = 0.82 * (1 - u * 0.76), h = 0.74 - u * 0.2;
      b.set(0xffffff, M.FOLIAGE);
      const spin = r.r() * TAU;
      b.lathe([[R * 0.18, y - 0.05], [R, y - 0.1], [R * 0.62, y + h * 0.28], [R * 0.3, y + h * 0.62], [0.001, y + h]], 14, { shape: (a, py, j) => (j === 1 || j === 2 ? 1 + 0.26 * Math.sin(a * 7 + spin) + 0.08 * Math.sin(a * 13) : 1), flat: true });
    }
  } else if (kind === 'oak' || kind === 'apple') {
    trunk(0x5a4028, 0.9, 0.16, 0.1);
    b.set(0x5a4028, M.WOOD); for (let i = 0; i < 4; i++) { const a = i * 1.7 + r.r(); b.rod([0, 0.6, 0], [Math.sin(a) * 0.5, 1.3 + r.r() * 0.3, Math.cos(a) * 0.5], 0.07, 0.03, 5); }
    b.set(0xffffff, M.FOLIAGE);
    b.blob(0.68, 11, 8, 0, 1.72, 0, 1, 0.82, 1, 0.34, seed, true);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + r.r(), R = r.range(0.38, 0.62); b.blob(r.range(0.34, 0.5), 8, 6, Math.sin(a) * R, r.range(1.35, 2.05), Math.cos(a) * R, 1, 0.85, 1, 0.36, seed + i * 3, true); }
    if (kind === 'apple') { b.set(0xd8321e, M.GLOSS); for (let i = 0; i < 22; i++) { const a = r.r() * TAU, e = r.range(-0.4, 1.1); b.sphere(0.055, 5, 4, Math.sin(a) * Math.cos(e) * 0.88, 1.66 + Math.sin(e) * 0.62, Math.cos(a) * Math.cos(e) * 0.88); } }
  } else if (kind === 'poplar') {
    trunk(0x55412c, 0.7, 0.09, 0.06); b.set(0xffffff, M.FOLIAGE);
    for (let i = 0; i < 6; i++) b.blob(0.42 - i * 0.045, 9, 7, r.range(-0.06, 0.06), 0.8 + i * 0.36, r.range(-0.06, 0.06), 0.9, 1.25, 0.9, 0.32, seed + i, true);
  } else if (kind === 'birch') {
    trunk(0xd9d4c8, 1.5, 0.075, 0.04); b.set(0x33302a, M.WOOD); for (let i = 0; i < 6; i++) b.cyl(0.074 - i * 0.005, 0.073 - i * 0.005, 0.04, 6, 0, 0.18 + i * 0.22, 0, false);
    b.set(0xffffff, M.FOLIAGE); for (let i = 0; i < 7; i++) b.blob(r.range(0.2, 0.34), 7, 6, r.range(-0.3, 0.3), r.range(1.25, 2.1), r.range(-0.3, 0.3), 1, 0.9, 1, 0.4, seed + i * 5, true);
  } else if (kind === 'bush') {
    b.set(0xffffff, M.FOLIAGE); for (let i = 0; i < 5; i++) b.blob(r.range(0.2, 0.34), 8, 6, r.range(-0.3, 0.3), r.range(0.14, 0.3), r.range(-0.3, 0.3), 1, 0.8, 1, 0.34, seed + i * 7, true);
  } else if (kind === 'grass') {
    b.set(0xffffff, M.PLAIN);
    for (let i = 0; i < 11; i++) { const a = r.r() * TAU, R = r.r() * 0.2, x = Math.sin(a) * R, z = Math.cos(a) * R, h = r.range(0.2, 0.46), lx = r.range(-0.14, 0.14), lz = r.range(-0.14, 0.14), w = 0.022;
      b.tri([x - w, 0, z], [x + w, 0, z], [x + lx, h, z + lz]); b.tri([x + w, 0, z], [x - w, 0, z], [x + lx, h, z + lz]); }
  } else if (kind === 'biotree') {
    b.set(0x1b2740, M.PANEL); b.tube([[0, 0, 0], [0.06, 0.6, 0.02], [-0.04, 1.2, 0], [0.02, 1.7, 0]], (u) => 0.1 - u * 0.07, 6);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, R = r.range(0.4, 0.75), y = r.range(1.35, 1.95); b.set(0x1b2740, M.PANEL); b.tube([[0, 1.15 + i * 0.07, 0], [Math.sin(a) * R * 0.6, y + 0.2, Math.cos(a) * R * 0.6], [Math.sin(a) * R, y, Math.cos(a) * R]], (u) => 0.032 - u * 0.022, 5); b.set(0xffffff, M.GLOW, 1.35); b.sphere(r.range(0.08, 0.14), 7, 6, Math.sin(a) * R, y - 0.08, Math.cos(a) * R, 1, 1.25, 1); }
    b.set(0xffffff, M.GLOW, 1.8); b.sphere(0.19, 9, 7, 0.02, 1.85, 0);
  }
  return b.geo();
}

/* scatter many copies of one geometry with colour tint */
function scatter(world, geo, list, { mat = 'wind', cast = true, receive = true } = {}) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, world.mats[mat], list.length);
  const c = new THREE.Color();
  list.forEach((p, i) => {
    _eu.set(p.rx || 0, p.ry || 0, p.rz || 0); _q.setFromEuler(_eu);
    _m4.compose(_vp.set(p.x, p.y, p.z), _q, _vs.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1));
    m.setMatrixAt(i, _m4); m.setColorAt(i, c.set(p.c ?? 0xffffff));
  });
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false;
  if (mat === 'wind') { m.customDepthMaterial = world.shadow.wind.depth; m.customDistanceMaterial = world.shadow.wind.dist; }
  world.scene.add(m); return m;
}
