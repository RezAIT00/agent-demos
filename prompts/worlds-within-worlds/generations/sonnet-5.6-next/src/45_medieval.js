/* =====================================================================
   World 4 — the middle ages on a crisp bright morning.
   ===================================================================== */
const MED = { castle: [-3, -33], market: [17, 17], cathedral: [-30, 5], windmill: [39, -3], watermill: [28.3, 5], tilt: [-4, 15] };

/* ---------- thatched, timber-framed cottage ---------- */
function cottageGeo(v) {
  const b = new MB(); const rng = new RNG(500 + v);
  const wash = [0xe9ddbf, 0xdccaa2, 0xefe6d2, 0xd3ae86, 0xe4d3b0, 0xcdbb98][v];
  const thatch = [0xbd9446, 0x9f7c3a, 0xc9a455, 0x8c7040, 0xb08a42, 0xa9883f][v];
  const W = v % 2 ? 1.8 : 1.55, L = [2.3, 2.9, 2.0, 2.6, 3.2, 2.2][v], H = v === 4 ? 1.35 : 1.0, RH = 1.25 + (v % 3) * 0.14;
  b.set(0x8e8472, M.STONE); b.boxB(W + 0.12, 0.2, L + 0.12);
  b.set(wash, M.PLAIN); b.boxB(W, H, L, 0, 0.2, 0);
  const beam = 0x4a321e; b.set(beam, M.WOOD);
  for (const s of [1, -1]) {
    for (let z = -L / 2; z <= L / 2 + 0.01; z += L / 3) b.boxB(0.05, H, 0.085, s * (W / 2 + 0.012), 0.2, z);
    b.boxB(0.05, 0.075, L + 0.04, s * (W / 2 + 0.014), 0.2 + H - 0.075, 0); b.boxB(0.05, 0.06, L + 0.04, s * (W / 2 + 0.013), 0.2, 0);
    b.beam([s * (W / 2 + 0.02), 0.22, -L / 2], [s * (W / 2 + 0.02), 0.16 + H, -L / 6], 0.055, 0.04); b.beam([s * (W / 2 + 0.02), 0.22, L / 2], [s * (W / 2 + 0.02), 0.16 + H, L / 6], 0.055, 0.04);
    for (const x of [-W / 2, 0, W / 2]) b.boxB(0.085, H, 0.05, x, 0.2, s * (L / 2 + 0.012));
    b.boxB(W + 0.04, 0.075, 0.05, 0, 0.2 + H - 0.075, s * (L / 2 + 0.014));
  }
  /* rounded thatch */
  const y0 = 0.2 + H; const rows = [];
  const prof = []; for (let k = 0; k <= 16; k++) { const u = k / 16 * 2 - 1; const x = u * (W / 2 + 0.3); const y = y0 - 0.16 + (RH + 0.16) * Math.pow(1 - Math.pow(Math.abs(u), 1.28), 0.9); prof.push([x, y]); }
  for (let j = 0; j <= 8; j++) { const q = j / 8; const z = (q - 0.5) * (L + 0.42); const sag = -0.05 * Math.sin(q * Math.PI); rows.push(prof.map(([x, y]) => [x * (1 + 0.015 * Math.sin(j * 7 + x * 9)), y + sag + (j === 0 || j === 8 ? -0.06 : 0), z])); }
  b.set(thatch, M.THATCH); b.grid(rows, false, false);
  for (const j of [0, 8]) { const z = (j / 8 - 0.5) * (L + 0.42); for (let k = 0; k < 16; k++) { const A = rows[j][k], B = rows[j][k + 1]; const A2 = [A[0] * 0.9, A[1] - 0.2, z], B2 = [B[0] * 0.9, B[1] - 0.2, z]; if (j === 8) b.quad(A2, B2, B, A); else b.quad(B2, A2, A, B); } }
  for (const s of [1, -1]) { const z = s * L / 2; b.set(wash, M.PLAIN); const pts = prof.map(([x, y]) => [clamp(x * 0.86, -W / 2, W / 2), Math.max(y - 0.2, y0), z]); for (let k = 0; k < 16; k++) { if (s > 0) b.tri([0, y0, z], pts[k + 1], pts[k]); else b.tri([0, y0, z], pts[k], pts[k + 1]); } b.set(beam, M.WOOD); b.boxB(0.07, RH * 0.76, 0.05, 0, y0, z + s * 0.02); b.beam([-W * 0.28, y0, z + s * 0.025], [0, y0 + RH * 0.5, z + s * 0.025], 0.05, 0.035); b.beam([W * 0.28, y0, z + s * 0.025], [0, y0 + RH * 0.5, z + s * 0.025], 0.05, 0.035); }
  b.set(new THREE.Color(thatch).multiplyScalar(0.72), M.THATCH); b.tube(rows.map((r) => V3(r[8][0], r[8][1] + 0.015, r[8][2])), 0.09, 6, true);
  /* doors, shuttered windows, stone chimney, wood pile */
  b.set(0x5a3a20, M.WOOD); b.boxB(0.05, 0.68, 0.34, W / 2 + 0.03, 0.2, -L * 0.17); b.set(0x3a2616, M.WOOD); b.boxB(0.06, 0.07, 0.46, W / 2 + 0.035, 0.9, -L * 0.17);
  for (const [s, z] of [[1, L * 0.24], [-1, -L * 0.2], [-1, L * 0.2]]) { b.set(0xffc070, M.WINDOW, rng.chance(0.4) ? 0.35 : 0.04); b.box(0.04, 0.3, 0.28, s * (W / 2 + 0.025), 0.2 + H * 0.55, z); b.set(rng.pick([0x6a4426, 0x3a5a48, 0x7a2c1c]), M.WOOD); for (const q of [-0.21, 0.21]) b.box(0.035, 0.32, 0.11, s * (W / 2 + 0.035), 0.2 + H * 0.55, z + q); }
  b.set(0x9c9078, M.STONE); b.boxB(0.34, RH + H + 0.15, 0.34, -W * 0.3, 0.2, -L * 0.26); b.set(0x6e6454, M.STONE); b.boxB(0.42, 0.1, 0.42, -W * 0.3, RH + H + 0.35, -L * 0.26); b.set(0x181310, M.PLAIN); b.boxB(0.2, 0.03, 0.2, -W * 0.3, RH + H + 0.45, -L * 0.26);
  b.set(0x7a5534, M.WOOD); for (let k = 0; k < 9; k++) { b.push(); b.at(-W / 2 - 0.16, 0.08 + Math.floor(k / 4) * 0.13, L * 0.08 + (k % 4) * 0.15 + Math.floor(k / 4) * 0.07); b.rz(Math.PI / 2); b.cyl(0.065, 0.065, 0.32, 7, 0, -0.16, 0); b.pop(); }
  return b.geo();
}

/* a stretch of crenellated stone wall between two ground points */
function crenelWall(b, a, c, y, h, th, col = 0xbfb39a) {
  const dx = c[0] - a[0], dz = c[1] - a[1]; const L = Math.hypot(dx, dz); const yaw = Math.atan2(dx, dz);
  b.push(); b.at((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2); b.ry(yaw);
  b.set(col, M.STONE); b.boxB(th, h, L);
  b.set(new THREE.Color(col).multiplyScalar(0.9), M.STONE); b.boxB(th + 0.5, 1.1, L, 0, -0.1, 0); b.boxB(th + 0.34, 0.22, L, 0, h - 0.45, 0);
  b.set(col, M.STONE); b.boxB(th + 0.3, 0.22, L, 0, h, 0);
  for (const s of [-1, 1]) for (let z = -L / 2 + 0.45; z < L / 2 - 0.3; z += 0.94) { b.boxB(0.28, 0.62, 0.55, s * (th / 2 + 0.0), h + 0.2, z); }
  b.set(0x1a140e, M.PLAIN); for (let z = -L / 2 + 1.6; z < L / 2 - 1; z += 2.6) for (const s of [-1, 1]) b.box(0.04, 0.72, 0.13, s * (th / 2 + 0.01), h * 0.55, z);
  b.pop();
}
/* round tower with corbelled crown and conical roof */
function roundTower(b, x, y, z, r, h, roofCol, roofH, col = 0xc4b79d, flagCol = null, flags = null, windows = null) {
  b.set(col, M.STONE); b.cyl(r * 1.2, r, 1.9, 20, x, y - 0.5, z, false); b.cyl(r, r * 0.96, h - 1.4, 22, x, y + 1.4, z, false);
  b.cyl(r * 0.96, r * 1.2, 0.8, 22, x, y + h, z, false); b.cyl(r * 1.2, r * 1.2, 0.75, 22, x, y + h + 0.8, z, false);
  b.set(0xa4987e, M.STONE); b.torus(r * 0.99, 0.12, 24, 4, x, y + h * 0.36, z); b.torus(r * 0.975, 0.12, 24, 4, x, y + h * 0.7, z); b.torus(r * 1.21, 0.14, 24, 4, x, y + h + 0.82, z);
  for (let k = 0; k < Math.round(r * 5); k++) { const a = (k / Math.round(r * 5)) * TAU; b.set(0x8c8068, M.STONE); b.push(); b.at(x + Math.sin(a) * r * 1.1, y + h + 0.35, z + Math.cos(a) * r * 1.1); b.ry(a); b.box(0.22, 0.5, 0.34); b.pop(); b.set(col, M.STONE); b.push(); b.at(x + Math.sin(a) * r * 1.15, y + h + 1.88, z + Math.cos(a) * r * 1.15); b.ry(a); b.box(TAU * r * 1.15 / Math.round(r * 5) * 0.56, 0.66, 0.26); b.pop(); }
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + x; const yy = y + h * (0.22 + 0.11 * k); b.push(); b.at(x + Math.sin(a) * r * 0.99, yy, z + Math.cos(a) * r * 0.99); b.ry(a); b.set(0x16100a, M.PLAIN); b.box(0.18, 0.72, 0.08); b.set(0xd4c8ac, M.STONE); b.box(0.34, 0.1, 0.14, 0, 0.42, 0); b.box(0.3, 0.09, 0.14, 0, -0.42, 0); b.pop(); }
  if (roofH > 0) {
    b.set(roofCol, M.TILES); b.lathe([[r * 1.1, y + h + 1.55], [r * 0.72, y + h + 1.55 + roofH * 0.34], [r * 0.36, y + h + 1.55 + roofH * 0.68], [0.03, y + h + 1.55 + roofH]], 22);
    b.set(0xd6ac4e, M.BRASS); b.cyl(0.07, 0.03, 1.6, 6, x * 0 , y + h + 1.45 + roofH, 0);
  }
}
function turret(b, flags, x, y, z, r, h, roofCol, roofH, flagCol, col) {
  b.push(); b.at(x, 0, z); roundTower(b, 0, y, 0, r, h, roofCol, roofH, col); b.pop();
  if (flags && flagCol) flag(flags, x, y + h + 3.05 + roofH, z, 2.0, 0.85, flagCol, -0.4);
}

function buildMedieval(i) {
  const w = new World(i, 'medieval', 1250); const rng = w.rng;
  w.entryEl = 8 * DEG;
  w.child = { pos: V3(8, GY + 37.8, -24), r: 1.5, az: -9, el: 7, glow: [0.46, 0.66, 1.0], halo: 1.25, reflGain: 1.15 };
  w.path = [
    { t: 25.65, p: [-14, GY + 22.5, 68], look: [-23, GY + 3, 27], fov: 59, focus: 42, ap: 0.4 },
    { t: 26.85, p: [-11, GY + 11.5, 36], look: [8, GY + 2.5, 8], fov: 57, focus: 25, ap: 0.5 },
    { t: 28.2, p: [7.5, GY + 15, 25], look: [-21, GY + 13, -6], fov: 58, focus: 34, ap: 0.4 },
    { t: 29.35, p: [3, GY + 29.5, 7], look: [1, GY + 28, -28], fov: 58, focus: 30, ap: 0.35 },
    { t: 30.4, p: [5.6, GY + 39.4, -11.4], look: 'child', fov: 52, focus: 12, ap: 0.8 }
  ];
  w.maxNear = 0.3;
  w.pathPts = samplePath(w, i);
  const std = new MB(); const U = w.U;
  U.uWinCol.value.set(0xffb050); U.uWinCol2.value.set(0xffd890); U.uAccent.value.set(0x9fc4ff); U.uWave.value = 0.3;
  const SUN = V3(0.68, 0.5, 0.5).normalize();

  makeSky(w, /* glsl */`
    float el=d.y; float az=atan(d.x,d.z); vec2 hd=normalize(d.xz+1e-6); vec3 sd=uSun; float sunAmt=max(dot(d,sd),0.);
    col=mix(vec3(.62,.76,.90), vec3(.235,.49,.86), smoothstep(.0,.24,el));
    col=mix(col, vec3(.055,.20,.62), smoothstep(.2,.82,el));
    col+=vec3(.75,.55,.30)*pow(sunAmt,8.)*.4+vec3(1.6,1.3,.8)*pow(sunAmt,150.)*.8;
    col=mix(col, vec3(13.,11.,7.4), smoothstep(.99938,.9996,dot(d,sd)));
    /* fair-weather cumulus with lit tops and grey bellies */
    vec2 cp=d.xz/(max(el,0.)+.17)*vec2(1.35,1.35)+vec2(uTime*.012,uTime*.003);
    float warp=fbm2l(cp*1.7);
    float dens=fbm2(cp*.92+warp*.85);
    float cov=smoothstep(.505,.64,dens)*smoothstep(.015,.14,el);
    float lit=fbm2((cp+normalize(sd.xz)*.085)*.92+warp*.85);
    float shade=clamp((dens-lit)*5.5+.55,0.,1.);
    vec3 cc=mix(vec3(.50,.58,.74), vec3(1.18,1.12,1.02), shade);
    cc=mix(cc, vec3(.62,.68,.82), smoothstep(.66,.82,dens)*.55);
    col=mix(col, cc, cov*.97);
    float wisp=smoothstep(.55,.88,fbm3(vec3(hd*5.5, el*24.)))*smoothstep(.2,.4,el)*(1.-smoothstep(.55,.8,el));
    col=mix(col, vec3(.95,.97,1.02), wisp*.28);
    /* blue mountains, then wooded hills */
    float m1=.030+.20*pow(fbm3(vec3(hd*2.1,5.)),2.)+.012*fbm3(vec3(hd*11.,1.));
    vec3 mc=mix(vec3(.30,.44,.68), vec3(.55,.68,.84), smoothstep(m1-.05,.0,el));
    float snow=smoothstep(m1-.022,m1-.002,el+.016*(fbm3(vec3(hd*34.,el*40.))-.5))*smoothstep(.07,.11,m1);
    col=mix(col, mix(mc, vec3(.88,.92,1.0), snow), 1.-smoothstep(m1-.0025,m1+.0025,el));
    float m2=.006+.082*fbm3(vec3(hd*4.6,9.))+.004*fbm3(vec3(hd*60.,2.));
    col=mix(col, vec3(.20,.34,.40)+vec3(.04)*fbm3(vec3(hd*22.,el*55.)), 1.-smoothstep(m2-.002,m2+.002,el));
    float m3=-.032+.058*fbm3(vec3(hd*6.5,2.))+.006*fbm3(vec3(hd*90.,4.));
    float fw=fbm3(vec3(hd*44.,el*85.));
    col=mix(col, mix(vec3(.075,.17,.08), vec3(.19,.30,.11), smoothstep(.4,.62,fw)), 1.-smoothstep(m3-.002,m3+.002,el));
    col=mix(col, vec3(.07,.12,.05), smoothstep(-.07,-.2,el));
  `, { uSun: { value: SUN } });

  /* ---------------- terrain: castle hill, stream, fields ---------------- */
  const [KX, KZ] = MED.castle;
  const streamPts = [[-3, -12.5], [6, -9], [18, -6], [26, 3], [30.5, 14], [30, 26], [29.3, 37], [33, 50], [40, 62], [44, 80], [50, 93]];
  const stream = new Lane(streamPts.map(([x, z]) => V3(x, GY - 0.55, z)));
  const moatR = 22.6;
  const hillH = 12.5;
  const hf = (x, z) => {
    const rr = Math.hypot(x, z); const dk = Math.hypot((x - KX) * 0.95, z - KZ);
    let y = GY + hillH * (1 - smooth(25.4, 40, dk + (fbm(x * 0.12, z * 0.12, 3) - 0.5) * 6 * smooth(25.5, 29, dk)));
    y += (fbm(x * 0.05 + 11, z * 0.05, 3) - 0.45) * 2.2 * smooth(28, 48, dk) * smooth(8, 20, Math.hypot(x - MED.market[0], z - MED.market[1]));
    y += smooth(66, 90, rr) * (2 + 10 * fbm(x * 0.045, z * 0.045 + 3, 3));
    const kn = Math.hypot(x - MED.windmill[0], z - MED.windmill[1]); y += 5.2 * (1 - smooth(3.5, 13, kn));
    if (dk > moatR - 1.7 && dk < moatR + 1.7) y -= 1.25 * (1 - smooth(1.0, 1.7, Math.abs(dk - moatR)));
    const ds = laneDist(stream, x, z); if (ds < 3 && dk > 23) y = Math.min(y, lerp(GY - 1.25, y, smooth(1.25, 2.6, ds)));
    return y;
  };
  /* strip fields in the open south-west and south-east */
  const FIELDS = [];
  { const cols = [0xc9a13a, 0xd8b24a, 0x6a8a28, 0x8a6a30, 0x7a9a30, 0x6a4a28, 0xb89a30, 0x4f7a2a];
    for (const [cx, cz, ang, n, len] of [[-35, 34, 0.35, 9, 19], [-31, 57, -0.12, 10, 16], [-58, 24, 1.15, 7, 17], [5, 55, 0.05, 6, 17], [54, 22, -0.7, 6, 15], [-8, 73, 0.4, 6, 12], [52, -38, 0.5, 5, 15]]) {
      for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 2.55; FIELDS.push({ cx: cx + Math.cos(ang) * off, cz: cz - Math.sin(ang) * off, ang, hw: 1.16, hl: len / 2 * rng.range(0.86, 1.05), col: cols[(k * 3 + Math.round(cx)) & 7] }); }
    } }
  const fieldAt = (x, z) => { for (const f of FIELDS) { const dx = x - f.cx, dz = z - f.cz; const u = dx * Math.cos(f.ang) - dz * Math.sin(f.ang), v = dx * Math.sin(f.ang) + dz * Math.cos(f.ang); if (Math.abs(u) < f.hw && Math.abs(v) < f.hl) return f; } return null; };
  terrain(w, hf, (x, z, y, c) => {
    const dk = Math.hypot((x - KX) * 0.95, z - KZ); const dm = Math.hypot(x - MED.market[0], z - MED.market[1]);
    if (dk < 21.2) c.set(0x8a7a58).lerp(COL(0x6a7a34), smooth(0.45, 0.7, fbm(x * 0.2, z * 0.2, 3)));
    else if (dm < 8.6) c.set(0x9a8464);
    else {
      c.set(0x46761f).lerp(COL(0x728a2c), smooth(0.34, 0.72, fbm(x * 0.065, z * 0.065, 3))); c.lerp(COL(0x2f5a1c), smooth(0.52, 0.78, fbm(x * 0.15 + 31, z * 0.15, 3)) * 0.6);
      const slope = Math.abs(hf(x + 0.8, z) - y) + Math.abs(hf(x, z + 0.8) - y);
      if (dk < 42 && slope > 0.75) { c.set(0x6e6252).lerp(COL(0x8c7e66), smooth(0.35, 0.65, fbm(x * 0.55, z * 0.55 + y * 0.9, 3))); c.multiplyScalar(0.72 + 0.5 * vnoise(y * 1.35 + fbm(x * 0.2, z * 0.2, 2) * 3, 4)); c.lerp(COL(0x47701f), smooth(0.54, 0.66, fbm(x * 0.3 + 7, z * 0.3 + y * 0.45, 3))); }
      if (Math.abs(dk - moatR) < 1.5 || laneDist(stream, x, z) < 1.9) c.set(0x4a4430);
    }
  }, { matFn: (x, z) => { const dk = Math.hypot((x - KX) * 0.95, z - KZ); if (Math.hypot(x - MED.market[0], z - MED.market[1]) < 8.6) return M.COBBLE; if (dk > 25 && dk < 41) { const y = hf(x, z); if (Math.abs(hf(x + 0.8, z) - y) + Math.abs(hf(x, z + 0.8) - y) > 0.75 && fbm(x * 0.3 + 7, z * 0.3 + y * 0.45, 3) < 0.6) return M.ROCK; } return M.GRASS; }, rings: 200, segs: 440 });
  underside(w, hf, { c1: 0x7a5a3c, c2: 0x45301e });
  for (const f of FIELDS) {
    const rows = []; const nx = 5, nz = Math.ceil(f.hl * 1.4);
    for (let j = 0; j <= nz; j++) { const v = -f.hl + (2 * f.hl) * (j / nz); const row = []; for (let q = 0; q <= nx; q++) { const u = -f.hw + 2 * f.hw * (q / nx); const x = f.cx + u * Math.cos(f.ang) + v * Math.sin(f.ang), z = f.cz - u * Math.sin(f.ang) + v * Math.cos(f.ang); row.push([x, hf(x, z) + 0.09, z, u]); } rows.push(row); }
    if (Math.hypot(rows[0][0][0], rows[0][0][2]) > 90 || Math.hypot(rows[nz][0][0], rows[nz][0][2]) > 90) { f.skip = true; continue; }
    std.set(f.col, M.FIELD);
    const base = std.n; for (const row of rows) row.forEach((p) => std.v(p[0], p[1], p[2], 0, 1, 0, p[3] + f.hw, p[2]));
    for (let j = 0; j < nz; j++) for (let q = 0; q < nx; q++) { const a = base + j * (nx + 1) + q, c = a + nx + 1; std.I.push(a, c, c + 1, a, c + 1, a + 1); }
    if (f.col === 0xc9a13a || f.col === 0xd8b24a) f.wheat = true;
  }
  /* water: moat and mill stream */
  { const wb = new MB(); wb.set(0x2a5256, M.WATER); const A = [], B = []; for (let k = 0; k <= 140; k++) { const a = (k / 140) * TAU; for (const [arr, R] of [[A, moatR - 1.35], [B, moatR + 1.35]]) arr.push([KX + Math.sin(a) * R / 0.95, GY + hillH - 0.5, KZ + Math.cos(a) * R]); } wb.grid([A, B], false, false);
    const L = [], R = []; const p = V3(); for (let s = 11; s < stream.len - 1; s += 1.1) { const yaw = stream.frame(s, p); const y = Math.min(hf(p.x, p.z) + 0.52, p.y + hillH); L.push([p.x + Math.cos(yaw) * 1.55, hf(p.x, p.z) + 0.5, p.z - Math.sin(yaw) * 1.55]); R.push([p.x - Math.cos(yaw) * 1.55, hf(p.x, p.z) + 0.5, p.z + Math.sin(yaw) * 1.55]); } wb.grid([R, L], false, false); w.mesh(wb, 'double', { cast: false }); }

  const blocks = [];
  const free = (x, z, rad) => blocks.every((q) => Math.hypot(x - q[0], z - q[1]) > q[2] + rad);
  const smoke = new Smoke(w, 1500, { lit: 0xf4ece0, shade: 0x8a8a96 });
  const flags = new MB();
  const flames = new Flames(w, 80);
  const lamps = new Glows(w, 220);

  /* ---------------- roads and paths ---------------- */
  const paths = [];
  const lanePath = (pts, wdt = 2.0, col = 0xb09468) => { const l = new Lane(pts.map(([x, z]) => V3(x, hf(x, z) + 0.11, z))); const fine = []; for (let s = 0; s <= l.len; s += 1.0) { const q = l.at(s, V3()); q.y = hf(q.x, q.z) + 0.11; fine.push(q); } const lf = new Lane(fine); road(std, lf, wdt, { color: col, mat: M.DIRT, lines: false, centerCol: null, step: 0.9 }); paths.push({ lane: lf, width: wdt }); return lf; };
  const toGate = lanePath([[MED.market[0], MED.market[1]], [10, 10], [3, 6.5], [-2.4, 2.4], [-3.2, -4], [KX, -9.5]], 2.5);
  const westRoad = lanePath([[MED.market[0] - 4, MED.market[1] + 3], [6, 27], [-6, 29], [-17, 22], [-24, 15], [-34, 12], [-48, 6], [-66, 2], [-86, -4]], 2.1);
  const eastRoad = lanePath([[MED.market[0] + 5, MED.market[1] - 1], [27, 18], [30.4, 19.5], [37, 20], [45, 11], [56, 6], [70, -6], [84, -12]], 2.1);
  const southRoad = lanePath([[MED.market[0], MED.market[1] + 5], [16, 31], [17, 43], [13, 55], [16, 70], [12, 88]], 2.0);
  const cathRoad = lanePath([[-3.2, 1.5], [-10, 7], [-18, 9], [-24, 14]], 1.7);
  const pathDist = (x, z) => { let m = 99; for (const s of paths) m = Math.min(m, laneDist(s.lane, x, z) - s.width / 2); return m; };
  /* wooden bridges over the stream */
  for (const [bx, bz, yaw] of [[30.4, 19.5, 1.45]]) { const y = hf(bx + 3, bz) + 0.16; std.push(); std.at(bx, y, bz); std.ry(yaw); for (let k = -9; k <= 9; k++) { std.set(0x7a5834, M.WOOD); std.boxB(1.9, 0.1, 0.27, 0, 0.35 * Math.cos(k / 9 * 1.4) - 0.14, k * 0.29); } for (const s of [-1, 1]) { std.set(0x5a3e22, M.WOOD); for (let k = -3; k <= 3; k++) std.boxB(0.1, 0.75, 0.1, s * 0.9, 0.0, k * 0.84); std.tube(Array.from({ length: 9 }, (_, k) => V3(s * 0.9, 0.7 + 0.28 * Math.cos((k - 4) / 4 * 1.4), (k - 4) * 0.65)), 0.05, 4); } std.pop(); }

  /* ---------------- the castle ---------------- */
  const CY = GY + hillH - 0.1;
  const Q = w.child.pos, qr = w.child.r;
  {
    const verts = [[KX - 6, KZ + 17.5], [KX + 6, KZ + 17.5], [KX + 16, KZ + 9], [KX + 17.5, KZ - 6], [KX + 9, KZ - 16], [KX - 7, KZ - 17], [KX - 17, KZ - 7], [KX - 16.5, KZ + 9]];
    for (let k = 1; k < verts.length; k++) { const a = verts[k], c = verts[(k + 1) % verts.length]; crenelWall(std, a, c, CY, 5.6, 1.5); }
    verts.forEach(([x, z], k) => { if (k < 2) return; turret(std, flags, x, CY, z, 2.35, 8.2 + (k % 3) * 0.9, [0x324a6e, 0x8a3a28, 0x324a6e][k % 3], 4.6 + (k % 2) * 0.8, [0xc22a22, 0x1f4aa0, 0xd8a41c][k % 3], 0xc8bba0); });
    /* gatehouse */
    const [g0, g1] = [verts[0], verts[1]];
    turret(std, flags, g0[0], CY, g0[1], 2.5, 10.4, 0x324a6e, 5.4, 0xc22a22, 0xccbfa4); turret(std, flags, g1[0], CY, g1[1], 2.5, 10.4, 0x324a6e, 5.4, 0xc22a22, 0xccbfa4);
    std.push(); std.at(KX, CY, KZ + 17.5);
    std.set(0xc4b79d, M.STONE); std.extrude([[-4.2, 0], [4.2, 0], [4.2, 8.2], [-4.2, 8.2]], 2.4, 0, [archPts(3.1, 2.9, 1.9, 12, 0, 0.02, true).reverse()]);
    for (const s of [-1, 1]) for (let x = -3.6; x <= 3.7; x += 1.2) std.boxB(0.65, 0.72, 0.3, x, 8.2, s * 1.1);
    std.set(0x2a2c30, M.METAL); for (let x = -1.35; x <= 1.4; x += 0.45) std.boxB(0.09, 1.8, 0.09, x, 3.5, 0.4); for (const y of [3.7, 4.35, 5.0]) std.box(2.9, 0.09, 0.1, 0, y, 0.4);
    std.set(0xd8cca8, M.STONE); std.tube(Array.from({ length: 17 }, (_, k) => { const u = k / 16; const sx = u < 0.5 ? u * 2 : (1 - u) * 2; return V3(-1.72 + 3.44 * u, 2.9 + 2.12 * Math.pow(Math.sin(sx * Math.PI / 2), 0.8), 1.26); }), 0.13, 5);
    std.set(0x6a4426, M.WOOD); for (let k = 0; k < 16; k++) std.boxB(3.1, 0.14, 0.34, 0, -0.1, 1.5 + k * 0.36);
    std.set(0x2a2826, M.METAL); std.rod([-1.5, 0.05, 6.9], [-1.5, 6.0, 1.25], 0.045, 0.045, 4); std.rod([1.5, 0.05, 6.9], [1.5, 6.0, 1.25], 0.045, 0.045, 4);
    std.pop();
    /* banners hanging on the gatehouse and walls */
    const hang = (x, y, z, yaw, c1, c2) => { std.push(); std.at(x, y, z); std.ry(yaw); std.set(c1, M.CLOTH); std.extrude([[-0.65, 0], [0.65, 0], [0.65, -2.5], [0, -3.1], [-0.65, -2.5]], 0.06); std.set(c2, M.CLOTH); std.box(0.17, 1.8, 0.09, 0, -1.25, 0); std.box(0.92, 0.17, 0.09, 0, -0.95, 0); std.set(0x4a3018, M.WOOD); std.box(1.6, 0.1, 0.14, 0, 0.05, 0); std.pop(); };
    for (const s of [-1, 1]) hang(KX + s * 2.75, CY + 7.6, KZ + 18.8, 0, 0xb0241c, 0xe8c24a);
    for (let k = 1; k < 7; k++) { const a = verts[k], c = verts[k + 1]; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; const yaw = Math.atan2(mx - KX, mz - KZ); hang(mx + Math.sin(yaw) * 0.86, CY + 5.0, mz + Math.cos(yaw) * 0.86, yaw, k % 2 ? 0x1c3f8a : 0xb0241c, 0xe8c24a); }
    /* the keep */
    const kx = KX - 5.5, kz = KZ - 4;
    std.set(0xc9bb9e, M.STONE); std.boxB(11, 15, 9, kx, CY, kz); std.set(0xa99c82, M.STONE); std.boxB(11.5, 1.2, 9.5, kx, CY - 0.2, kz); std.boxB(11.4, 0.4, 9.4, kx, CY + 5.2, kz); std.boxB(11.4, 0.4, 9.4, kx, CY + 10.2, kz); std.boxB(11.8, 0.6, 9.8, kx, CY + 15, kz);
    std.set(0xc9bb9e, M.STONE); for (let x = -5.4; x <= 5.5; x += 1.35) for (const s of [-1, 1]) std.boxB(0.75, 0.85, 0.35, kx + x, CY + 15.6, kz + s * 4.72);
    for (let z = -3.8; z <= 4; z += 1.35) for (const s of [-1, 1]) std.boxB(0.35, 0.85, 0.75, kx + s * 5.72, CY + 15.6, kz + z);
    std.set(0x8a3a28, M.TILES); std.pyramid(10.4, 4.6, 8.4, kx, CY + 15.6, kz, 3.4);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) turret(std, flags, kx + sx * 5.5, CY + 1, kz + sz * 4.5, 1.35, 17.2, 0x324a6e, 4.4, 0xd8a41c, 0xd0c2a6);
    for (let f = 0; f < 3; f++) for (let x = -3.4; x <= 3.5; x += 2.25) for (const s of [-1, 1]) { std.set(0xd8cca8, M.STONE); std.push(); std.at(kx + x, CY + 2.0 + f * 4.7, kz + s * 4.52); std.extrude(archPts(0.95, 1.25, 0.6, 8, 0, -0.1, true), 0.12); std.set(0xffc070, M.WINDOW, (f + Math.round(x)) % 3 === 0 ? 0.7 : 0.08); std.extrude(archPts(0.66, 1.1, 0.42, 8, 0, 0.02, true), 0.18); std.pop(); }
    hang(kx - 2.3, CY + 14.6, kz + 4.6, 0, 0xb0241c, 0xe8c24a); hang(kx + 2.3, CY + 14.6, kz + 4.6, 0, 0x1c3f8a, 0xe8c24a);
    flag(flags, kx, CY + 23.2, kz, 4.2, 1.9, 0xc22a22, -0.4); std.set(0x6a5030, M.WOOD); std.cyl(0.09, 0.06, 3.6, 6, kx, CY + 19.8, kz);
    /* great hall, stables and well in the bailey */
    std.push(); std.at(KX - 9.5, CY, KZ + 8.4); std.ry(0.45); std.set(0xcbbd9e, M.STONE); std.boxB(8.4, 3.6, 4.4); std.set(0x8a4a2c, M.TILES); std.push(); std.ry(Math.PI / 2); std.gable(4.4, 2.8, 8.4, 0, 3.6, 0, 0.25, 0xcbbd9e, M.STONE); std.pop(); std.set(0xffc070, M.WINDOW, 0.35); for (let x = -3; x <= 3.1; x += 1.5) { std.push(); std.at(x, 1.1, 2.22); std.extrude(archPts(0.55, 1.0, 0.45, 8, 0, 0, true), 0.08); std.pop(); } std.pop();
    std.push(); std.at(KX + 9.5, CY, KZ - 7.5); std.ry(-0.7); std.set(0x7a5834, M.WOOD); std.boxB(6.4, 2.1, 3.2); std.set(0xb8944a, M.THATCH); std.push(); std.ry(Math.PI / 2); std.gable(3.2, 1.8, 6.4, 0, 2.1, 0, 0.35, 0x7a5834, M.WOOD); std.pop(); std.pop();
    std.set(0xa89c82, M.STONE); std.cyl(1.0, 1.0, 0.85, 14, KX + 3, CY, KZ + 8, false); std.torus(1.0, 0.13, 20, 5, KX + 3, CY + 0.86, KZ + 8); std.set(0x14242c, M.WATER); std.disc(0.9, 16, KX + 3, CY + 0.55, KZ + 8); std.set(0x6a4a2a, M.WOOD); std.boxB(0.14, 2.1, 0.14, KX + 2, CY, KZ + 8); std.boxB(0.14, 2.1, 0.14, KX + 4, CY, KZ + 8); std.box(2.3, 0.14, 0.14, KX + 3, CY + 2.05, KZ + 8); std.set(0x8a3a28, M.TILES); std.pyramid(2.5, 0.9, 1.6, KX + 3, CY + 2.1, KZ + 8, 1.2);
    blocks.push([KX, KZ, 27]);
  }

  /* ---------------- the astronomer's tower and the orb chamber ---------------- */
  const roomFloor = Q.y - 3.15;
  {
    const tx = Q.x, tz = Q.z;
    std.set(0xd2c4a6, M.STONE); std.cyl(5.6, 4.5, 3.4, 30, tx, CY - 0.4, tz, false); std.cyl(4.5, 4.15, roomFloor - CY - 3.6, 30, tx, CY + 3.0, tz, false);
    std.set(0xb0a288, M.STONE); for (const y of [CY + 3.0, CY + 8.6, CY + 14.2]) std.torus(4.46 - (y - CY) * 0.016, 0.19, 40, 5, tx, y, tz);
    for (let k = 0; k < 16; k++) { const a = k * 2.4 + 0.5; const y = CY + 3.8 + k * 0.86; if (y > roomFloor - 2) break; const R = 4.46 - (y - CY) * 0.0165; std.push(); std.at(tx + Math.sin(a) * R, y, tz + Math.cos(a) * R); std.ry(a); std.set(0xded0b0, M.STONE); std.extrude(archPts(0.62, 0.72, 0.38, 8, 0, -0.1, true), 0.14); std.set(0xffc070, M.WINDOW, k % 3 === 0 ? 0.9 : 0.06); std.extrude(archPts(0.36, 0.62, 0.24, 8, 0, 0, true), 0.2); std.pop(); }
    /* corbelled gallery floor */
    std.set(0xc4b496, M.STONE); std.cyl(4.2, 6.1, 1.5, 32, tx, roomFloor - 1.75, tz, false); std.cyl(6.1, 6.1, 0.28, 40, tx, roomFloor - 0.27, tz);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; std.set(0xa6987c, M.STONE); std.push(); std.at(tx + Math.sin(a) * 5.15, roomFloor - 0.9, tz + Math.cos(a) * 5.15); std.ry(a); std.rx(-0.6); std.box(0.4, 0.36, 1.7); std.pop(); }
    std.set(0x8a5a34, M.WOOD); std.annulus(1.9, 5.0, 40, roomFloor + 0.025, tx, tz);
    std.set(0x5a2a22, M.CLOTH); std.annulus(2.0, 3.3, 40, roomFloor + 0.045, tx, tz); std.set(0xd0a850, M.BRASS); std.torus(2.0, 0.035, 48, 3, tx, roomFloor + 0.05, tz); std.torus(3.3, 0.035, 56, 3, tx, roomFloor + 0.05, tz); std.torus(5.02, 0.05, 56, 3, tx, roomFloor + 0.05, tz);
    /* eight columns with pointed arches; a bay is centred on the approach */
    const gap = w.child.az * DEG; const colR = 5.35;
    for (let k = 0; k < 8; k++) {
      const a = gap + Math.PI / 8 + k * Math.PI / 4;
      const x = tx + Math.sin(a) * colR, z = tz + Math.cos(a) * colR;
      std.set(0xd8caac, M.STONE); std.boxB(0.66, 0.3, 0.66, x, roomFloor, z); std.cyl(0.25, 0.21, 4.2, 12, x, roomFloor + 0.28, z, false); std.cyl(0.21, 0.4, 0.35, 12, x, roomFloor + 4.4, z); std.boxB(0.72, 0.14, 0.72, x, roomFloor + 4.74, z);
      const a2 = a + Math.PI / 4; const am = a + Math.PI / 8;
      /* pointed arch spanning to the next column */
      const chord = 2 * colR * Math.sin(Math.PI / 8); const mr = colR * Math.cos(Math.PI / 8);
      std.push(); std.at(tx + Math.sin(am) * mr, roomFloor + 4.85, tz + Math.cos(am) * mr); std.ry(am);
      std.set(0xd2c4a6, M.STONE); const outline = [[-chord / 2, 0]]; for (let j = 0; j <= 16; j++) { const u = j / 16; const sx = u < 0.5 ? u * 2 : (1 - u) * 2; outline.push([-chord / 2 + 0.2 + (chord - 0.4) * u, 1.28 * Math.pow(Math.sin(sx * Math.PI / 2), 0.78)]); } outline.push([chord / 2, 0], [chord / 2, 1.95], [-chord / 2, 1.95]); std.extrude(outline, 0.42); std.pop();
      /* low parapet in the side bays, leaving the approach bay open */
      if (k !== 7) { std.push(); std.at(tx + Math.sin(am) * (mr + 0.12), roomFloor, tz + Math.cos(am) * (mr + 0.12)); std.ry(am); std.set(0xc8ba9c, M.STONE); std.boxB(chord - 0.5, 0.18, 0.28, 0, 0.78, 0); for (let q = -3; q <= 3; q++) std.cyl(0.07, 0.07, 0.78, 8, q * (chord - 0.8) / 7, 0, 0); std.pop(); }
    }
    std.set(0xb0a288, M.STONE); std.cyl(5.75, 5.75, 0.34, 40, tx, roomFloor + 6.75, tz, false); std.torus(5.75, 0.2, 48, 5, tx, roomFloor + 7.1, tz); std.set(0x6a4a2c, M.WOOD); std.disc(5.7, 40, tx, roomFloor + 6.76, tz, -1); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; std.set(0x4a3018, M.WOOD); std.beam([tx, roomFloor + 6.66, tz], [tx + Math.sin(a) * 5.5, roomFloor + 6.66, tz + Math.cos(a) * 5.5], 0.26, 0.18); }
    std.set(0x2c4470, M.TILES); std.lathe([[6.5, roomFloor + 7.0], [4.6, roomFloor + 8.9], [2.7, roomFloor + 11.4], [1.1, roomFloor + 13.8], [0.05, roomFloor + 15.6]], 32, { x: tx, z: tz });
    std.set(0xd6ac4e, M.BRASS); std.cyl(0.09, 0.04, 2.2, 6, tx, roomFloor + 15.4, tz); std.sphere(0.3, 10, 8, tx, roomFloor + 16.2, tz); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; std.rod([tx, roomFloor + 17.5, tz], [tx + Math.sin(a) * 0.55, roomFloor + 17.5 + Math.cos(a) * 0.55, tz], 0.05, 0.005, 4); }
    flag(flags, tx, roomFloor + 17.2, tz, 2.6, 1.1, 0x1f4aa0, -0.4);

    /* the orb's carved stand: bronze talons on a stone pedestal */
    std.set(0xa89878, M.MARBLE); std.lathe([[1.5, 0], [1.45, 0.16], [0.85, 0.3], [0.55, 0.65], [0.72, 0.95], [1.0, 1.1]], 12, { x: tx, y: roomFloor + 0.03, z: tz, flat: true }); std.disc(1.0, 12, tx, roomFloor + 1.13, tz);
    std.set(0xc89a48, M.BRASS); std.torus(1.5, 0.08, 40, 6, tx, roomFloor + 0.18, tz); std.torus(1.02, 0.07, 32, 6, tx, roomFloor + 1.13, tz);
    for (let k = 0; k < 5; k++) { const a = gap + Math.PI / 5 + (k / 5) * TAU; std.set(0xb88a3c, M.BRASS); std.tube([V3(tx + Math.sin(a) * 0.75, roomFloor + 1.1, tz + Math.cos(a) * 0.75), V3(tx + Math.sin(a) * 1.42, roomFloor + 1.38, tz + Math.cos(a) * 1.42), V3(tx + Math.sin(a) * qr * 1.075, Q.y - qr * 0.55, tz + Math.cos(a) * qr * 1.075), V3(tx + Math.sin(a) * qr * 1.03, Q.y - qr * 0.28, tz + Math.cos(a) * qr * 1.03)], (u) => 0.14 - u * 0.105, 7, true); }
    std.cyl(0.55, 0.9, Q.y - qr - (roomFloor + 1.13) + 0.06, 20, tx, roomFloor + 1.13, tz, false);

    /* candles, books, scrolls, astrolabes: placed around, clear of the approach bay */
    const gapDir = gap;
    const polar = (a, R, y = 0) => [tx + Math.sin(gapDir + a) * R, roomFloor + y, tz + Math.cos(gapDir + a) * R];
    const candle = (p, h, r = 0.055) => { std.set(0xe9dfc0, M.MARBLE); std.cyl(r, r * 0.92, h, 8, p[0], p[1], p[2]); std.set(0xf4ecd4, M.PLAIN); std.sphere(r * 1.12, 7, 5, p[0], p[1] + h, p[2], 1, 0.4, 1); std.rod([p[0] + r * 0.9, p[1] + h, p[2]], [p[0] + r * 1.1, p[1] + h - 0.16, p[2]], 0.018, 0.01, 4); flames.add(p[0], p[1] + h + 0.02, p[2], 0.13, 0.3, rng.r() * 9, 1.5); lamps.add(p[0], p[1] + h + 0.14, p[2], 0.34, 0xffa43c, 0.62, 1, 7, 0.22, rng.r()); };
    for (const a of [0.52, -0.55, 1.5, -1.45, 2.5, -2.4]) { const p = polar(a, 4.3); std.set(0xb88a3c, M.BRASS); std.cyl(0.34, 0.1, 0.1, 10, p[0], p[1], p[2]); std.cyl(0.05, 0.05, 1.55, 6, p[0], p[1], p[2]); std.torus(0.3, 0.03, 18, 4, p[0], p[1] + 1.5, p[2]); candle([p[0], p[1] + 1.55, p[2]], 0.34, 0.07); for (let k = 0; k < 4; k++) { const q = (k / 4) * TAU; candle([p[0] + Math.sin(q) * 0.3, p[1] + 1.52, p[2] + Math.cos(q) * 0.3], rng.range(0.16, 0.3), 0.04); } }
    for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU; if (Math.abs(mod(a + Math.PI, TAU) - Math.PI) < 0.42) continue; if (k % 2) continue; candle(polar(a, 1.95 + (k % 3) * 0.12, 0.03), rng.range(0.12, 0.42), rng.range(0.045, 0.075)); }
    const desk = (a, R) => {
      const p = polar(a, R); const yaw = gapDir + a;
      std.push(); std.at(p[0], p[1], p[2]); std.ry(yaw);
      std.set(0x6a4222, M.WOOD); std.boxB(1.7, 0.1, 0.95, 0, 0.72, 0); for (const [x, z] of [[0.75, 0.38], [-0.75, 0.38], [0.75, -0.38], [-0.75, -0.38]]) std.boxB(0.1, 0.72, 0.1, x, 0, z);
      std.set(0xe9dcb4, M.CLOTH); std.boxB(0.72, 0.012, 0.52, -0.3, 0.825, 0.02); std.boxB(0.34, 0.07, 0.44, 0.32, 0.82, -0.06); std.set(0x6a1c18, M.HIDE); std.boxB(0.38, 0.03, 0.48, 0.32, 0.815, -0.06);
      std.set(0x23304a, M.PLAIN); for (let k = 0; k < 14; k++) { const x = -0.58 + rng.r() * 0.56, z = -0.2 + rng.r() * 0.4; std.sphere(0.014, 4, 3, x, 0.84, z); if (k % 2) std.beam([x, 0.838, z], [x + rng.range(-0.16, 0.16), 0.838, z + rng.range(-0.14, 0.14)], 0.006, 0.004); }
      for (let k = 0; k < 4; k++) { std.set(0xe4d4a4, M.CLOTH); std.push(); std.at(rng.range(-0.7, 0.7), 0.88, rng.range(-0.4, -0.2)); std.ry(rng.r() * 3); std.rz(Math.PI / 2); std.cyl(0.055, 0.055, rng.range(0.4, 0.7), 10, 0, -0.28, 0); std.set(0x8a2418, M.CLOTH); std.cyl(0.058, 0.058, 0.05, 10, 0, -0.1, 0); std.pop(); }
      for (let k = 0; k < 4; k++) { std.set(rng.pick([0x5a1c18, 0x1c3a2c, 0x24284a, 0x6a4a1c]), M.HIDE); std.boxB(0.34 - k * 0.025, 0.1, 0.26 - k * 0.015, 0.68, 0.82 + k * 0.1, 0.22); std.set(0xe8dcc0, M.PLAIN); std.boxB(0.33 - k * 0.025, 0.07, 0.01, 0.68, 0.835 + k * 0.1, 0.355 - k * 0.0075); }
      std.pop();
      candle([p[0] + Math.cos(yaw) * 0.55, p[1] + 0.82, p[2] - Math.sin(yaw) * 0.55], 0.32);
    };
    desk(1.08, 3.9); desk(-1.05, 3.9); desk(2.95, 3.7);
    /* brass astrolabes and an armillary sphere */
    const astro = (a, R, y, S) => { const p = polar(a, R, y); const b = new MB(); b.set(0xd8aa50, M.BRASS); for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [Math.PI / 2, Math.PI / 2], [0.41, 0.3]]) { b.push(); b.rz(rz); b.rx(rx); b.torus(S, S * 0.045, 40, 5); b.pop(); } b.sphere(S * 0.2, 12, 9, 0, 0, 0); b.rod([0, -S * 1.25, 0], [0, S * 1.25, 0], S * 0.025, S * 0.025, 5); const m = w.mesh(b, 'local', { cast: false }); m.position.set(...p); std.set(0x5a3a1c, M.WOOD); std.cyl(S * 0.6, S * 0.14, S * 0.2, 12, p[0], roomFloor + 0.02, p[2]); std.cyl(S * 0.09, S * 0.09, y - S * 1.2, 8, p[0], roomFloor + 0.1, p[2]); w.onUpdate((t) => { m.rotation.set(0.35, t * 0.5 + a, 0.2); }); };
    astro(0.66, 3.05, 1.85, 0.55); astro(-1.95, 3.7, 1.7, 0.45);
    { const p = polar(-0.62, 3.1, 1.75); std.push(); std.at(...p); std.ry(gapDir - 0.62 + Math.PI * 0.85); std.set(0xd8aa50, M.BRASS); std.push(); std.rx(Math.PI / 2); std.torus(0.6, 0.06, 40, 5); std.torus(0.42, 0.028, 36, 4); std.cyl(0.58, 0.58, 0.04, 36, 0, -0.04, 0); std.set(0xf0cc7a, M.BRASS); for (let k = 0; k < 24; k++) { const q = (k / 24) * TAU; std.beam([Math.sin(q) * 0.45, 0.02, Math.cos(q) * 0.45], [Math.sin(q) * 0.55, 0.02, Math.cos(q) * 0.55], 0.018, 0.012); } std.beam([-0.55, 0.05, -0.2], [0.55, 0.05, 0.2], 0.05, 0.02); std.torus(0.24, 0.018, 24, 4, 0.1, 0.04, 0.06); std.pop(); std.torus(0.1, 0.022, 16, 4, 0, 0.68, 0); std.pop(); std.set(0x5a3a1c, M.WOOD); std.cyl(0.05, 0.05, 1.2, 6, p[0], roomFloor, p[2]); std.rod([p[0] - 0.4, roomFloor, p[2]], [p[0], roomFloor + 0.7, p[2]], 0.04, 0.04, 5); std.rod([p[0] + 0.4, roomFloor, p[2]], [p[0], roomFloor + 0.7, p[2]], 0.04, 0.04, 5); }
    /* bookshelf with phials, hourglass, owl on its perch */
    { const p = polar(Math.PI * 0.82, 4.55); std.push(); std.at(...p); std.ry(gapDir + Math.PI * 0.82 + Math.PI); std.set(0x5a3a1e, M.WOOD); std.boxB(0.12, 2.9, 0.5, -1.1, 0, 0); std.boxB(0.12, 2.9, 0.5, 1.1, 0, 0); for (let f = 0; f < 5; f++) { std.set(0x5a3a1e, M.WOOD); std.boxB(2.3, 0.08, 0.5, 0, f * 0.68, 0); if (f < 4) for (let x = -0.98; x < 0.95;) { const bw = rng.range(0.07, 0.15), bh = rng.range(0.34, 0.54); if (rng.chance(0.16)) { std.set(rng.pick([0x4ac8a0, 0xc86a4a, 0x7a8ae8]), M.GLOW, 0.7); std.sphere(0.1, 8, 6, x + 0.1, f * 0.68 + 0.18, 0); std.cyl(0.03, 0.03, 0.16, 6, x + 0.1, f * 0.68 + 0.26, 0); x += 0.26; } else { std.set(rng.pick([0x6a1c18, 0x1c3a2c, 0x24284a, 0x6a4a1c, 0x3a1c2c, 0x7a5a2a]), M.HIDE); std.boxB(bw * 0.9, bh, 0.34, x + bw / 2, f * 0.68 + 0.08, 0); x += bw; } } } std.pop(); }
    { const p = polar(-2.75, 3.9); std.set(0x5a3a1c, M.WOOD); std.cyl(0.07, 0.05, 1.5, 7, ...p); std.box(0.6, 0.07, 0.09, p[0], p[1] + 1.52, p[2]); std.set(0x8a6a48, M.FUR); std.sphere(0.2, 10, 8, p[0], p[1] + 1.82, p[2], 0.9, 1.3, 0.85); std.sphere(0.16, 10, 8, p[0], p[1] + 2.12, p[2]); std.set(0xe8d8b8, M.FUR); std.sphere(0.075, 8, 6, p[0] + Math.sin(gapDir + 0.3) * 0.12 + 0.055, p[1] + 2.14, p[2] + Math.cos(gapDir + 0.3) * 0.12); std.set(0xffc020, M.GLOW, 1.8); for (const s of [-1, 1]) std.sphere(0.035, 6, 5, p[0] + s * 0.065, p[1] + 2.15, p[2] + 0.155); std.set(0x4a3420, M.FUR); for (const s of [-1, 1]) std.cone(0.04, 0.12, 5, p[0] + s * 0.1, p[1] + 2.22, p[2]); }
    { const p = polar(1.86, 3.35); std.set(0x6a4a2a, M.WOOD); std.cyl(0.42, 0.36, 0.7, 12, ...p); std.set(0x24406a, M.GLOSS); std.sphere(0.42, 18, 14, p[0], p[1] + 1.18, p[2]); std.set(0xf0d070, M.GLOW, 0.8); for (let k = 0; k < 60; k++) { const u = rng.range(-1, 1), a = rng.r() * TAU, s = Math.sqrt(1 - u * u); std.sphere(rng.range(0.008, 0.019), 4, 3, p[0] + Math.sin(a) * s * 0.425, p[1] + 1.18 + u * 0.425, p[2] + Math.cos(a) * s * 0.425); } std.set(0xd8aa50, M.BRASS); std.torus(0.47, 0.022, 36, 4, p[0], p[1] + 1.18, p[2]); }
    /* a great star chart on the floor inlay */
    for (let k = 0; k < 70; k++) { const a = rng.r() * TAU, R = rng.range(3.4, 4.9); std.set(0xe8c868, M.GLOW, 0.4); std.sphere(0.025, 4, 3, tx + Math.sin(a) * R, roomFloor + 0.05, tz + Math.cos(a) * R); }
    /* the astronomer and apprentice gazing into the orb */
    const sage = new Troupe(w, personGeo('astronomer', 0xd8a884), 1), boy = new Troupe(w, personGeo('peasant', 0xd8a884), 2);
    const sp = polar(1.02, 2.55, 0.05); sage.add({ x: sp[0], y: sp[1], z: sp[2], yaw: Math.atan2(tx - sp[0], tz - sp[2]), mode: 9, phase: 2, speed: 1.1, s: 2.05, c1: 0x1c2c6a, c2: 0x2a3a7a, c3: 0xd8aa40 });
    const bp = polar(-1.55, 2.7, 0.05); boy.add({ x: bp[0], y: bp[1], z: bp[2], yaw: Math.atan2(tx - bp[0], tz - bp[2]), mode: 1, phase: 0, speed: 1.5, s: 1.45, c1: 0x8a3a1c, c2: 0x3a2c1c, c3: 0x5a4428 });
    lamps.add(Q.x, Q.y, Q.z, 3.4, 0x6a98ff, 0.22);
    particles(w, rng, 260, (k, r) => [[r.r() * TAU, r.range(-1, 1), r.range(1.1, 2.1), r.r()], [r.range(0.012, 0.03), r.range(0.1, 0.45) * r.sign(), 0, 0], [Q.x, Q.y, Q.z, qr]], `
      float a=a0.x+uTime*a1.y; float y=a0.y+sin(uTime*.7+a0.w*30.)*.18; float R=a2.w*a0.z*sqrt(max(1.-y*y*.55,0.));
      pos=a2.xyz+vec3(sin(a)*R, y*a2.w*1.25, cos(a)*R); size=a1.x;
      float tw=.5+.5*sin(uTime*(2.+a0.w*3.)+a0.w*50.); col=vec4(mix(vec3(.5,.7,1.6),vec3(1.5,1.2,.7),step(.8,a0.w))*1.6, tw*smoothstep(1.2,2.6,distance(cameraPosition,pos)));`);
    const ol = w.point(0x86aaff, 26, Q.x, Q.y + 0.2, Q.z, 14, 2);
    const cl = w.point(0xffa850, 20, ...polar(0.9, 3.4, 3.2), 13, 2), cl2 = w.point(0xffa850, 16, ...polar(-1.7, 3.2, 3.0), 12, 2);
    w.onUpdate((t) => { ol.intensity = 24 + 5 * Math.sin(t * 2.2); cl.intensity = 18 + 5 * vnoise(t * 9, 2); cl2.intensity = 14 + 4 * vnoise(t * 10, 7); });
  }

  /* ---------------- village ---------------- */
  {
    const lists = [[], [], [], [], [], []]; let count = 0; const homes = [];
    const place = (x, z, ry, v, margin = 1.7) => {
      if (Math.hypot(x, z) > 84 || !free(x, z, 1.55) || fieldAt(x, z) && !fieldAt(x, z).skip) return false;
      if (Math.hypot(x - MED.market[0], z - MED.market[1]) < 9.6 || laneDist(stream, x, z) < 3.2 || pathDist(x, z) < 1.0) return false;
      if (Math.hypot(x - MED.cathedral[0], z - MED.cathedral[1]) < 15.5 || Math.hypot(x - MED.tilt[0], z - MED.tilt[1]) < 10.5) return false;
      if (Math.abs(hf(x + 1.2, z) - hf(x - 1.2, z)) + Math.abs(hf(x, z + 1.2) - hf(x, z - 1.2)) > 0.95) return false;
      if (Math.hypot(x - MED.windmill[0], z - MED.windmill[1]) < 8 || Math.hypot(x - MED.watermill[0], z - MED.watermill[1]) < 5.5) return false;
      if (!pathClear(w, x, z, 1.5, hf(x, z) + 3.2, 1.6)) return false;
      lists[v].push({ x, y: hf(x, z) - 0.12, z, ry, s: rng.range(0.9, 1.1) }); blocks.push([x, z, 1.55]); homes.push([x, z]); count++; return true;
    };
    for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU + rng.range(-0.08, 0.08); const R = k % 2 ? rng.range(11, 12.5) : rng.range(14.6, 17); place(MED.market[0] + Math.sin(a) * R, MED.market[1] + Math.cos(a) * R, a + Math.PI / 2 + rng.range(-0.24, 0.24), rng.int(0, 5)); }
    for (const s of paths.slice(0, 4)) for (let d = 3; d < s.lane.len; d += 3.6) for (const side of [-1, 1]) { if (count > 120 || !rng.chance(0.6)) continue; const p = V3(); const yaw = s.lane.frame(d, p); const o = (s.width / 2 + rng.range(2.0, 3.4)) * side; place(p.x + Math.cos(yaw) * o, p.z - Math.sin(yaw) * o, yaw + rng.range(-0.2, 0.2) + (side > 0 ? Math.PI : 0), rng.int(0, 5)); }
    for (const [cx, cz, n, R] of [[-44, -2, 12, 9], [46, 42, 14, 9], [-14, 46, 9, 8], [40, -22, 8, 8], [-52, 46, 8, 8], [28, 66, 8, 8]]) for (let k = 0, m = 0; k < 80 && m < n; k++) { if (place(cx + rng.range(-R, R), cz + rng.range(-R, R), rng.r() * TAU, rng.int(0, 5))) m++; }
    lists.forEach((l, v) => scatter(w, cottageGeo(v), l, { mat: 'local' }));
    homes.forEach(([x, z], k) => { if (k % 3 === 0) smoke.plume(rng, x, hf(x, z) + 3.3, z, { count: 12, vel: [0.22, 0.82, 0.06], life: 7, s0: 0.13, s1: 1.15, color: 0xffffff, alpha: 0.42 }); });
    w.homes = homes;
  }

  /* ---------------- market square ---------------- */
  {
    const [mx, mz] = MED.market;
    /* market cross */
    std.set(0xb8ac92, M.STONE); std.cyl(1.7, 1.7, 0.25, 8, mx, hf(mx, mz) - 0.05, mz); std.cyl(1.2, 1.2, 0.25, 8, mx, hf(mx, mz) + 0.2, mz); std.cyl(0.7, 0.7, 0.25, 8, mx, hf(mx, mz) + 0.45, mz); std.cyl(0.2, 0.14, 2.6, 8, mx, hf(mx, mz) + 0.7, mz); std.set(0xcdbf9e, M.STONE); std.box(0.9, 0.18, 0.18, mx, hf(mx, mz) + 3.35, mz); std.boxB(0.18, 0.75, 0.18, mx, hf(mx, mz) + 3.1, mz);
    const awn = [[0xc22a22, 0xf0e4c8], [0x1f4aa0, 0xf0e4c8], [0x2a7a3a, 0xe8d058], [0xd8941c, 0xf4ecd8], [0x7a2a6a, 0xe8dcc0]];
    for (let k = 0; k < 20; k++) {
      const ringR = k % 2 ? 4.2 : 6.7; const a = (k / 20) * TAU + 0.12; const x = mx + Math.sin(a) * ringR, z = mz + Math.cos(a) * ringR;
      if (!pathClear(w, x, z, 1, hf(x, z) + 2.2, 1.2)) continue;
      const [c1, c2] = awn[k % 5]; std.push(); std.at(x, hf(x, z), z); std.ry(a + Math.PI);
      std.set(0x6a4a2a, M.WOOD); for (const [px, pz, h] of [[0.75, 0.5, 1.35], [-0.75, 0.5, 1.35], [0.75, -0.5, 1.75], [-0.75, -0.5, 1.75]]) std.boxB(0.08, h, 0.08, px, 0, pz); std.boxB(1.5, 0.08, 0.75, 0, 0.55, 0.12);
      for (let q = 0; q < 6; q++) { const x0 = -0.9 + q * 0.3; std.set(q % 2 ? c1 : c2, M.CLOTH); std.quad([x0, 1.32, 0.78], [x0 + 0.3, 1.32, 0.78], [x0 + 0.3, 1.82, -0.55], [x0, 1.82, -0.55]); std.quad([x0 + 0.3, 1.31, 0.78], [x0, 1.31, 0.78], [x0, 1.81, -0.55], [x0 + 0.3, 1.81, -0.55]); std.tri([x0, 1.32, 0.78], [x0 + 0.15, 1.12, 0.79], [x0 + 0.3, 1.32, 0.78]); std.tri([x0 + 0.3, 1.32, 0.781], [x0 + 0.15, 1.12, 0.791], [x0, 1.32, 0.781]); }
      const goods = [0xd83a1c, 0x8ab828, 0xe8a41c, 0xc8904a, 0x7a2a6a, 0xe8dcb0];
      for (let q = 0; q < 3; q++) { const gc = goods[(k + q) % 6]; std.set(0x8a6a3a, M.WOOD); std.boxB(0.4, 0.09, 0.4, -0.5 + q * 0.5, 0.63, 0.16); std.set(gc, M.PLAIN); for (let j = 0; j < 9; j++) std.sphere(0.068, 5, 4, -0.63 + q * 0.5 + (j % 3) * 0.13, 0.77 + (j === 4 ? 0.07 : 0), 0.03 + Math.floor(j / 3) * 0.13, 1, (k + q) % 6 === 3 ? 0.7 : 1, 1); }
      std.set(0x8a5c30, M.WOOD); std.lathe([[0.2, 0], [0.26, 0.28], [0.2, 0.56]], 9, { x: 1.1, y: 0, z: -0.1 }); std.disc(0.2, 9, 1.1, 0.56, -0.1); std.set(0xc2a470, M.CLOTH); std.blob(0.24, 8, 6, -1.1, 0.2, 0.3, 1, 0.85, 1, 0.2, k);
      std.pop();
    }
  }

  /* ---------------- cathedral under construction ---------------- */
  {
    const [cx, cz] = MED.cathedral; const gy = hf(cx, cz) - 0.15; const yaw = 0.16;
    const b = new MB(); const stone = 0xd8cbae, dark = 0xb4a68a;
    const L = 20, hw = 4.4, wallH = 10.5;
    b.set(dark, M.STONE); b.boxB(hw * 2 + 5.4, 0.45, L + 1.6, 0, 0, 0);
    const gothic = (x, y, z, ry, wdt, hh, lit = 0.06) => { b.push(); b.at(x, y, z); b.ry(ry); b.set(0xece0c2, M.STONE); b.extrude(archPts(wdt + 0.34, hh, wdt * 0.95 + 0.2, 10, 0, -0.14, true), 0.16); b.set(lit > 0.5 ? 0x6a4ad8 : 0x1c2430, M.DARKGLASS); b.extrude(archPts(wdt, hh - 0.04, wdt * 0.9, 10, 0, 0, true), 0.24); b.set(0xece0c2, M.STONE); b.boxB(0.08, hh + wdt * 0.5, 0.28, 0, 0, 0); b.box(wdt, 0.08, 0.28, 0, hh * 0.62, 0); b.pop(); };
    for (const s of [-1, 1]) {
      /* nave: finished at the west end, rising unevenly to the east */
      for (let k = 0; k < 6; k++) {
        const z = L / 2 - 1.7 - k * 3.3; const done = k < 4 ? 1 : k === 4 ? 0.68 : 0.4; const H = wallH * done;
        b.set(stone, M.STONE); b.boxB(0.8, H, 3.34, s * hw, 0.45, z);
        if (done > 0.65) gothic(s * (hw + 0.43), 0.45 + 3.9, z, s * Math.PI / 2, 1.25, Math.min(3.2, H - 5.6), k % 2);
        gothic(s * (hw + 2.43), 1.15, z, s * Math.PI / 2, 0.9, 1.35);
        b.set(stone, M.STONE); b.boxB(0.5, 3.2, 3.34, s * (hw + 2.15), 0.45, z);
        if (done > 0.65) { b.set(0x5a6676, M.TILES); const A = [s * (hw + 2.55), 3.65, z + 1.68], B2 = [s * (hw + 2.55), 3.65, z - 1.68], C = [s * hw, 5.1, z - 1.68], D = [s * hw, 5.1, z + 1.68]; if (s > 0) b.quad(A, B2, C, D); else b.quad(B2, A, D, C); }
        /* buttress, pinnacle and flyer */
        const bz = z + 1.66; b.set(dark, M.STONE); b.boxB(1.15, 5.2 * Math.max(done, 0.75), 0.62, s * (hw + 2.55), 0.45, bz); b.boxB(0.75, 1.6, 0.55, s * (hw + 2.65), 0.45 + 5.2 * Math.max(done, 0.75), bz);
        if (done === 1) { b.set(0xe6d8b8, M.STONE); b.pyramid(0.6, 1.9, 0.6, s * (hw + 2.65), 7.25, bz); b.set(stone, M.STONE); b.tube(Array.from({ length: 11 }, (_, j) => { const u = j / 10; return V3(s * lerp(hw + 2.45, hw + 0.35, u), lerp(6.0, 9.2, u) + Math.sin(u * Math.PI) * 0.75, bz); }), 0.17, 5); }
        b.set(stone, M.STONE); b.boxB(1.0, H + 0.2, 0.5, s * (hw + 0.1), 0.45, bz);
      }
    }
    /* the finished roof over the western bays, bare timber trusses beyond */
    b.set(0x485568, M.TILES); b.gable(hw * 2 + 0.9, 4.3, 9.9, 0, wallH + 0.45, L / 2 - 4.95, 0.15, stone, M.STONE);
    for (let k = 0; k < 6; k++) { const z = L / 2 - 10.4 - k * 0.9; if (z < -L / 2 + 6.6) break; b.set(0x9a7444, M.WOOD); b.beam([-hw, wallH + 0.5, z], [0, wallH + 4.6, z], 0.16); b.beam([hw, wallH + 0.5, z], [0, wallH + 4.6, z], 0.16); b.beam([-hw, wallH + 0.5, z], [hw, wallH + 0.5, z], 0.16); b.beam([0, wallH + 0.5, z], [0, wallH + 4.6, z], 0.12); }
    b.beam([0, wallH + 4.55, L / 2 - 10], [0, wallH + 4.55, L / 2 - 14.2], 0.18);
    /* west front with rose window, one tower finished and one still climbing */
    b.set(stone, M.STONE); b.boxB(hw * 2 - 1.0, wallH, 1.0, 0, 0.45, L / 2); b.tri([-hw + 0.5, wallH + 0.45, L / 2 + 0.5], [hw - 0.5, wallH + 0.45, L / 2 + 0.5], [0, wallH + 4.9, L / 2 + 0.5]);
    b.push(); b.at(0, 8.0, L / 2 + 0.53); b.rx(Math.PI / 2); b.set(0xece0c2, M.STONE); b.torus(1.85, 0.19, 40, 6); b.torus(0.65, 0.09, 24, 5); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.beam([Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65], [Math.sin(a) * 1.8, 0, Math.cos(a) * 1.8], 0.09); b.set([0x9a2a4a, 0x2a4ac0, 0xc89a2a, 0x2a8a5a][k % 4], M.GLOSS); b.sphere(0.34, 8, 5, Math.sin(a + 0.26) * 1.25, -0.04, Math.cos(a + 0.26) * 1.25, 1, 0.12, 1); b.set(0xece0c2, M.STONE); } b.pop();
    for (const [dx, h2] of [[0, 4.6], [-1.95, 3.0], [1.95, 3.0]]) { b.push(); b.at(dx, 0.45, L / 2 + 0.55); for (let q = 0; q < 3; q++) { b.set(q % 2 ? 0xc8b896 : 0xeadcbc, M.STONE); b.extrude(archPts((dx ? 1.25 : 2.1) - q * 0.28, h2 * 0.55 - q * 0.1, (dx ? 0.75 : 1.25) - q * 0.15, 10, 0, 0, true), 0.2 + q * 0.12); } b.set(0x4a2c18, M.WOOD); b.extrude(archPts((dx ? 0.65 : 1.2), h2 * 0.5, dx ? 0.42 : 0.7, 10, 0, 0, true), 0.66); b.pop(); }
    for (const [sx, H] of [[-1, 21.5], [1, 13.4]]) {
      const x = sx * (hw + 0.9), z = L / 2 - 0.2;
      b.set(stone, M.STONE); b.boxB(3.9, H, 3.9, x, 0.45, z);
      b.set(dark, M.STONE); for (const a of [-1, 1]) for (const c of [-1, 1]) { b.boxB(0.75, H * 0.82, 0.75, x + a * 1.95, 0.45, z + c * 1.95); b.boxB(0.52, H * 0.18, 0.52, x + a * 1.95, 0.45 + H * 0.82, z + c * 1.95); }
      for (let y = 4.6; y < H; y += 4.5) b.boxB(4.25, 0.24, 4.25, x, y, z);
      for (let y = 5.6; y < H - 3.5; y += 4.6) for (const [ox, oz, ry] of [[0, 1.98, 0], [sx * 1.98, 0, sx * Math.PI / 2]]) gothic(x + ox, y, z + oz, ry, 1.0, 2.1);
      if (sx < 0) { b.set(0x485568, M.TILES); b.lathe([[2.3, H + 0.45], [0.05, H + 8.4]], 8, { x, z, flat: true }); b.set(stone, M.STONE); for (const a of [-1, 1]) for (const c of [-1, 1]) b.pyramid(0.8, 2.6, 0.8, x + a * 1.95, H + 0.45, z + c * 1.95); b.set(0xd8ac4a, M.BRASS); b.cyl(0.07, 0.03, 1.5, 5, x, H + 8.2, z); b.box(0.75, 0.09, 0.09, x, H + 9.2, z); }
      else { b.set(stone, M.STONE); for (let k = 0; k < 9; k++) b.boxB(0.75, 0.35 + (k * 7 % 5) * 0.2, 0.6, x - 1.6 + (k % 3) * 1.6, H + 0.45, z - 1.65 + Math.floor(k / 3) * 1.65); }
    }
    /* apse under construction */
    for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 + (k / 6) * Math.PI; b.set(stone, M.STONE); const H = 2.2 + ((k * 5) % 4) * 0.75; b.boxB(0.9, H, 0.9, Math.sin(a) * hw, 0.45, -L / 2 + Math.cos(a) * hw); if (k < 6) { const a2 = Math.PI / 2 + ((k + 1) / 6) * Math.PI; b.beam([Math.sin(a) * hw, 1.2, -L / 2 + Math.cos(a) * hw], [Math.sin(a2) * hw, 1.2, -L / 2 + Math.cos(a2) * hw], 0.6, 1.5); } }
    /* timber scaffolding with plank decks and ladders */
    const scaffold = (x0, z0, x1, z1, H, depth) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.8)); const dx = (x1 - x0) / n, dz = (z1 - z0) / n; const l = Math.hypot(dx, dz); const ox = (dz / l) * depth, oz = (-dx / l) * depth; b.set(0xa87c46, M.WOOD); for (let k = 0; k <= n; k++) { b.rod([x0 + dx * k, 0.4, z0 + dz * k], [x0 + dx * k, H + 0.9, z0 + dz * k], 0.08, 0.06, 5); b.rod([x0 + dx * k + ox, 0.4, z0 + dz * k + oz], [x0 + dx * k + ox, H + 0.9, z0 + dz * k + oz], 0.08, 0.06, 5); for (let y = 2.4; y <= H; y += 2.3) b.beam([x0 + dx * k, y, z0 + dz * k], [x0 + dx * k + ox, y, z0 + dz * k + oz], 0.07); } for (let y = 2.4; y <= H; y += 2.3) { b.set(0xc4985c, M.WOOD); b.beam([x0 + ox * 0.5, y + 0.07, z0 + oz * 0.5], [x1 + ox * 0.5, y + 0.07, z1 + oz * 0.5], depth * 0.9, 0.09); b.set(0xa87c46, M.WOOD); b.beam([x0 + ox, y + 0.75, z0 + oz], [x1 + ox, y + 0.75, z1 + oz], 0.06); for (let k = 0; k < n; k += 2) b.beam([x0 + dx * k + ox, y - 2.2, z0 + dz * k + oz], [x0 + dx * (k + 1) + ox, y, z0 + dz * (k + 1) + oz], 0.05); } for (let y = 0.4, k = 0; y < H - 1; y += 2.3, k++) { const u = (k % 2) * 0.6 + 0.2; const lx = x0 + (x1 - x0) * u + ox * 1.15, lz = z0 + (z1 - z0) * u + oz * 1.15; b.rod([lx - 0.2, y, lz], [lx - 0.2, y + 2.4, lz], 0.035, 0.035, 4); b.rod([lx + 0.2, y, lz], [lx + 0.2, y + 2.4, lz], 0.035, 0.035, 4); for (let q = 0; q < 7; q++) b.rod([lx - 0.2, y + 0.2 + q * 0.31, lz], [lx + 0.2, y + 0.2 + q * 0.31, lz], 0.022, 0.022, 3); } };
    scaffold(hw + 3.2, -1.5, hw + 3.2, -L / 2 + 0.5, 7.2, 1.2);
    scaffold(-hw - 3.2, -L / 2 + 0.5, -hw - 3.2, -1.5, 7.2, 1.2);
    scaffold(hw + 3.3, L / 2 + 2.05, hw - 1.4, L / 2 + 2.05, 13.2, -1.0);
    const m = w.mesh(b, 'local'); m.position.set(cx, gy, cz); m.rotation.y = yaw; m.updateMatrixWorld();
    const toWorld = (x, y, z) => V3(x, y, z).applyMatrix4(m.matrixWorld);
    /* treadwheel cranes with walking labourers and swinging ashlar blocks */
    const walkers = new Troupe(w, personGeo('peasant', 0xcc9870), 8);
    const crane = (base, heading, reach, jibH, ph, S) => {
      const g = w.group(); g.position.copy(base); g.rotation.y = heading; g.scale.setScalar(S);
      const f = new MB(); f.set(0x8a6236, M.WOOD);
      for (const s of [-1, 1]) { f.beam([s * 1.05, 0, -1.4], [s * 1.05, 0, 1.4], 0.22); f.beam([s * 1.05, 0, -1.2], [s * 0.95, 2.1, 0], 0.16); f.beam([s * 1.05, 0, 1.2], [s * 0.95, 2.1, 0], 0.16); }
      f.beam([-1.05, 0.05, 1.3], [1.05, 0.05, 1.3], 0.18); f.beam([-1.05, 0.05, -1.3], [1.05, 0.05, -1.3], 0.18);
      f.beam([0, 0.1, 1.3], [0, jibH, 2.0], 0.26); f.beam([0, jibH - 0.1, 2.0], [0, jibH + 0.8, reach], 0.2); f.beam([0, 2.6, 1.55], [0, jibH + 0.55, reach * 0.78], 0.12); f.beam([0, jibH + 1.4, 1.9], [0, jibH, 2.0], 0.14); f.set(0xc8ac78, M.CLOTH); f.rod([0, 2.1, 0.2], [0, jibH + 1.4, 1.9], 0.03, 0.03, 4); f.rod([0, jibH + 1.4, 1.9], [0, jibH + 0.82, reach], 0.03, 0.03, 4);
      g.add(Object.assign(new THREE.Mesh(f.geo(), w.mats.local), { castShadow: true, receiveShadow: true }));
      const wb2 = new MB(); wb2.set(0xa4763e, M.WOOD); for (const s of [-0.52, 0.52]) { wb2.push(); wb2.at(s, 0, 0); wb2.rz(Math.PI / 2); wb2.torus(1.9, 0.11, 40, 6); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; wb2.beam([Math.sin(a) * 1.85, 0, Math.cos(a) * 1.85], [-Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85], 0.1, 0.1); } wb2.pop(); } wb2.set(0x8a6236, M.WOOD); for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU; wb2.beam([-0.52, Math.sin(a) * 1.98, Math.cos(a) * 1.98], [0.52, Math.sin(a) * 1.98, Math.cos(a) * 1.98], 0.12, 0.06); } wb2.push(); wb2.rz(Math.PI / 2); wb2.cyl(0.18, 0.18, 2.3, 10, 0, -1.15, 0); wb2.pop();
      const wheel = new THREE.Mesh(wb2.geo(), w.mats.local); wheel.castShadow = true; wheel.position.set(0, 2.1, 0); g.add(wheel);
      const rb = new MB(); rb.set(0xc8ac78, M.CLOTH); rb.rod([0, 0, 0], [0, -1, 0], 0.028, 0.028, 4); const rope = new THREE.Mesh(rb.geo(), w.mats.local); g.add(rope);
      const kb = new MB(); kb.set(0xe0d2b0, M.STONE); kb.boxB(1.0, 0.62, 0.72, 0, -0.75, 0); kb.set(0x3a342c, M.METAL); kb.rod([0, 0, 0], [0.42, -0.14, 0], 0.022, 0.022, 3); kb.rod([0, 0, 0], [-0.42, -0.14, 0], 0.022, 0.022, 3); const block = new THREE.Mesh(kb.geo(), w.mats.local); block.castShadow = true; g.add(block);
      const lift = (t) => 0.5 + 0.5 * Math.sin(t * 0.42 + ph);
      g.updateMatrixWorld();
      for (const s of [-0.22, 0.24]) { const wp = V3(s, 0.22, s * 0.9).applyMatrix4(g.matrixWorld); walkers.add({ x: wp.x, y: wp.y, z: wp.z, yaw: heading, mode: 0, phase: s * 9, speed: 5, s: 1.25 * S, c1: 0x8a5a2a, c2: 0x4a3420, c3: 0xb8a070 }); }
      w.onUpdate((t) => { const L2 = lerp(jibH - 0.6, 2.2, lift(t)); wheel.rotation.x = -lift(t) * 9; rope.position.set(0, jibH + 0.78, reach - 0.08); rope.scale.y = L2; block.position.set(Math.sin(t * 1.1 + ph) * 0.12, jibH + 0.78 - L2, reach - 0.08); block.rotation.y = Math.sin(t * 0.5 + ph) * 0.4; });
    };
    const wy = (x, z) => toWorld(x, 0, z);
    crane(toWorld(hw + 0.9, 13.9, L / 2 - 0.4), yaw + Math.PI * 0.5, 3.6, 5.6, 0.4, 0.82);
    crane(toWorld(hw + 6.6, 0.1, -3.4), yaw - Math.PI * 0.5, 4.2, 9.2, 2.6, 1.0);
    crane(toWorld(-1.0, 0.45, -L / 2 + 0.8), yaw + Math.PI, 5.0, 8.0, 4.4, 0.92);
    /* masons' yard */
    const masons = new Troupe(w, personGeo('peasant', 0xd4a078), 60);
    for (let k = 0; k < 40; k++) { const x = hw + rng.range(4.6, 8.6) * (k % 3 ? 1 : -1) + (k % 3 ? 0 : -2 * hw), z = rng.range(-9, 9); const p = wy(x, z); const y = hf(p.x, p.z); if (k % 2 === 0) { std.set(rng.pick([0xe4d6b4, 0xd2c4a0]), M.STONE); std.push(); std.at(p.x + 0.65, y - 0.04, p.z); std.ry(rng.r() * 3); std.boxB(rng.range(0.5, 1.0), rng.range(0.28, 0.5), rng.range(0.34, 0.6)); std.pop(); } masons.add({ x: p.x, y: y + 0.02, z: p.z, yaw: Math.PI / 2 + (k % 2 ? 0 : rng.range(-0.3, 0.3)), mode: k % 4 === 1 ? 1 : 5, phase: rng.r() * 9, speed: rng.range(4, 8), s: 0.98, c1: rng.pick([0x8a5a2a, 0x6a4a34, 0x9a7a4a, 0x5a6a4a]), c2: 0x4a3828, c3: rng.pick([0xc8a868, 0x8a3a22]) }); }
    for (let k = 0; k < 10; k++) { const [x, y, z] = [k % 2 ? hw + 3.75 : -hw - 3.75, 2.5 + 2.3 * (k % 3), -rng.range(2.4, 8.6)]; const p = toWorld(x, y, z); masons.add({ x: p.x, y: p.y, z: p.z, yaw: yaw + (x > 0 ? -Math.PI / 2 : Math.PI / 2), mode: 5, phase: k, speed: 6, s: 0.9, c1: 0x7a5430, c2: 0x4a3420, c3: 0xc8a868 }); }
    blocks.push([cx, cz, 13.5]);
  }

  /* ---------------- windmill ---------------- */
  {
    const [x, z] = MED.windmill; const gy = hf(x, z); const face = Math.atan2(-22, 26);
    const b = new MB();
    b.set(0xd6c8a8, M.STONE); b.cyl(2.35, 1.75, 6.4, 18, 0, -0.2, 0, false); b.set(0x8a7a5c, M.STONE); b.torus(2.34, 0.14, 24, 4, 0, 0.35, 0);
    b.set(0x7a5430, M.WOOD); b.cyl(1.95, 1.95, 0.3, 18, 0, 6.15, 0); b.set(0x8a4a2a, M.TILES); b.lathe([[2.05, 6.4], [1.6, 7.5], [0.9, 8.4], [0.04, 8.9]], 18);
    b.set(0x4a2c16, M.WOOD); b.push(); b.at(0, 0, 2.18); b.extrude(archPts(0.9, 1.15, 0.45, 8), 0.2); b.pop(); b.set(0xffc070, M.WINDOW, 0.06); for (const [a, y] of [[0.9, 2.8], [-0.9, 4.2], [2.4, 3.4]]) { b.push(); b.ry(a); b.box(0.36, 0.52, 0.14, 0, y, 2.18 - y * 0.092); b.pop(); }
    b.set(0x5a3c20, M.WOOD); b.push(); b.at(0, 6.9, 1.55); b.rx(Math.PI / 2); b.cyl(0.22, 0.2, 1.1, 10, 0, 0, 0); b.pop();
    const m = w.mesh(b, 'local'); m.position.set(x, gy, z); m.rotation.y = face;
    const s = new MB();
    for (let k = 0; k < 4; k++) { s.push(); s.rz((k / 4) * TAU); s.set(0x6a4628, M.WOOD); s.beam([0, 0.1, 0], [0, 6.6, 0], 0.19, 0.15); for (let j = 0; j <= 10; j++) s.beam([0, 1.35 + j * 0.5, 0.02], [1.3, 1.35 + j * 0.5, 0.02], 0.055); for (const q of [0.45, 0.9, 1.3]) s.beam([q, 1.35, 0.02], [q, 6.35, 0.02], 0.05); s.set(0xefe4c8, M.CLOTH); s.quad([0.1, 1.45, -0.02], [1.25, 1.45, -0.02], [1.25, 5.3, -0.02], [0.1, 5.3, -0.02]); s.quad([1.25, 1.45, -0.025], [0.1, 1.45, -0.025], [0.1, 5.3, -0.025], [1.25, 5.3, -0.025]); s.pop(); }
    s.set(0x4a3018, M.WOOD); s.sphere(0.34, 10, 8);
    const sails = w.mesh(s, 'local'); sails.position.set(x + Math.sin(face) * 2.75, gy + 6.9, z + Math.cos(face) * 2.75); sails.rotation.order = 'YXZ';
    w.onUpdate((t) => { sails.rotation.set(0, face, t * 0.85); });
    blocks.push([x, z, 4.5]);
  }
  /* ---------------- watermill ---------------- */
  {
    const [x, z] = MED.watermill; const gy = hf(x + 2, z);
    std.push(); std.at(x + 0.9, gy - 0.1, z); std.set(0xc8b898, M.STONE); std.boxB(3.9, 2.2, 4.6); std.set(0xe6d8b8, M.PLAIN); std.boxB(3.95, 1.5, 4.65, 0, 2.2, 0); std.set(0x4a321e, M.WOOD); for (let k = -2; k <= 2; k++) { std.boxB(0.07, 1.5, 0.14, 2.0, 2.2, k * 1.14); std.boxB(0.07, 1.5, 0.14, -2.0, 2.2, k * 1.14); } std.boxB(4.05, 0.14, 4.75, 0, 2.2, 0); for (let k = -2; k < 2; k++) { std.beam([-2.01, 2.25, k * 1.14], [-2.01, 3.65, (k + 1) * 1.14], 0.1, 0.05); }
    std.set(0xb8944a, M.THATCH); std.gable(3.95, 2.3, 4.65, 0, 3.7, 0, 0.4, 0xe6d8b8, M.PLAIN); std.set(0x9c9078, M.STONE); std.boxB(0.5, 3.0, 0.5, -1.3, 3.8, -1.2); std.pop();
    smoke.plume(rng, x + 2.2, gy + 6.8, z - 1.2, { count: 14, vel: [0.25, 0.85, 0], life: 7, s0: 0.16, s1: 1.3, color: 0xffffff, alpha: 0.45 });
    const b = new MB(); b.set(0x7a5430, M.WOOD); for (const sx of [-0.45, 0.45]) { b.push(); b.at(sx, 0, 0); b.rz(Math.PI / 2); b.torus(2.05, 0.11, 36, 5); b.torus(1.5, 0.07, 30, 4); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; b.beam([Math.sin(a) * 2.05, 0, Math.cos(a) * 2.05], [-Math.sin(a) * 2.05, 0, -Math.cos(a) * 2.05], 0.12, 0.1); } b.pop(); } b.set(0x93683a, M.WOOD); for (let k = 0; k < 20; k++) { b.push(); b.rx((k / 20) * TAU); b.box(1.05, 0.5, 0.08, 0, 2.15, 0); b.pop(); } b.push(); b.rz(Math.PI / 2); b.cyl(0.16, 0.16, 2.0, 9, 0, -1.0, 0); b.pop();
    const wheel = w.mesh(b, 'local'); wheel.position.set(x - 1.75, gy + 1.65, z); wheel.scale.setScalar(1.18);
    w.onUpdate((t) => { wheel.rotation.x = t * 0.9; });
    particles(w, rng, 240, (k, r) => [[x - 1.75 + r.range(-0.55, 0.55), gy - 0.35, z + 2.0 * r.sign(), r.r()], [r.range(-0.4, 0.4), r.range(0.5, 1.5), r.range(0.04, 0.1), r.range(0.9, 1.6)], [0, 0, 0, 0]], `
      float k=fract(a0.w+uTime*a1.w); pos=a0.xyz+vec3(a1.x*k, a1.y*k*(1.-k)*3., a1.x*k*1.4); size=a1.z*(1.+k); col=vec4(vec3(.9,1.,1.1),(1.-k)*.7);`);
    blocks.push([x + 0.9, z, 3.8]);
  }

  /* ---------------- tiltyard: two knights charging ---------------- */
  {
    const [x, z] = MED.tilt; const gy = hf(x, z);
    const ang = 1.15; const dx = Math.sin(ang), dz = Math.cos(ang), sx = dz, sz = -dx;
    std.set(0xbc9a68, M.DIRT); std.push(); std.at(x, gy + 0.07, z); std.ry(ang); std.box(5.6, 0.08, 17); std.pop();
    std.set(0xefe4c8, M.CLOTH); for (let k = -10; k <= 10; k++) { const px = x + dx * k * 0.65, pz = z + dz * k * 0.65; std.set(k % 2 ? 0xc22a22 : 0xefe4c8, M.CLOTH); std.push(); std.at(px, hf(px, pz) + 0.05, pz); std.ry(ang); std.boxB(0.07, 0.62, 0.62); std.pop(); std.set(0x6a4a2a, M.WOOD); std.cyl(0.05, 0.05, 0.85, 5, px + dx * 0.32, hf(px, pz), pz + dz * 0.32); }
    const horses = new Troupe(w, quadGeo('horse'), 2), knights = new Troupe(w, personGeo('knight'), 2);
    const lanceGeo = (c) => { const b = new MB(); b.set(c, M.GLOSS); b.push(); b.rx(Math.PI / 2); b.cyl(0.04, 0.012, 2.3, 7, 0, -0.45, 0); b.set(0xefe4c8, M.PLAIN); for (let k = 0; k < 5; k++) b.cyl(0.038 - k * 0.005, 0.034 - k * 0.005, 0.15, 7, 0, 0.0 + k * 0.34, 0, false); b.set(0x9aa2ad, M.METAL); b.cyl(0.17, 0.04, 0.13, 10, 0, -0.04, 0); b.pop(); return b.geo(); };
    const lances = [w.mesh(lanceGeo(0xc22a22), 'local'), w.mesh(lanceGeo(0x1f4aa0), 'local')];
    const colors = [[0xc22a22, 0xe8c24a], [0x1f4aa0, 0xf0e8d8]];
    const phase = (t, k) => { const T = 4.2; const u = fract((t - 27.4) / T + 0.62); const s = u < 0.72 ? smooth(0, 0.72, u) : 1; return -8 + 16 * s; };
    for (let k = 0; k < 2; k++) {
      const dir = k ? -1 : 1;
      const pos = (t) => { const s = phase(t, k) * dir; return [x + dx * s + sx * 0.82 * dir, z + dz * s + sz * 0.82 * dir]; };
      const moving = (t) => fract((t - 27.4) / 4.2 + 0.62) < 0.72;
      horses.add({ mode: 23, phase: k, speed: 12, s: 1.12, c1: k ? 0xe8e0d0 : 0x3a2414, c3: colors[k][0], move: (t, o) => { const [px, pz] = pos(t); o.x = px; o.z = pz; o.y = hf(px, pz) + 0.1; o.yaw = ang + (k ? Math.PI : 0); o.mode = moving(t) ? 23 : 22; } });
      knights.add({ mode: 7, phase: k, speed: 12, s: 1.05, c1: colors[k][0], c2: 0x3a3a42, c3: colors[k][1], move: (t, o) => { const [px, pz] = pos(t); o.x = px; o.z = pz; o.y = hf(px, pz) + 0.52 + (moving(t) ? Math.abs(Math.sin(t * 12 + k)) * 0.1 : 0); o.yaw = ang + (k ? Math.PI : 0); } });
      /* caparison */
      const cb = new MB(); cb.set(colors[k][0], M.CLOTH); for (const s of [-1, 1]) { const A = [s * 0.235, 0.82, 0.42], B = [s * 0.25, 0.82, -0.44], C = [s * 0.29, 0.34, -0.46], D = [s * 0.27, 0.34, 0.46]; cb.quad(s > 0 ? D : A, s > 0 ? C : B, s > 0 ? B : C, s > 0 ? A : D); cb.set(colors[k][1], M.CLOTH); for (let q = 0; q < 5; q++) cb.tri([s * 0.29, 0.34, 0.44 - q * 0.21], [s * 0.29, 0.22, 0.34 - q * 0.21], [s * 0.29, 0.34, 0.24 - q * 0.21]); for (let q = 0; q < 5; q++) cb.tri([s * 0.29, 0.34, 0.24 - q * 0.21], [s * 0.29, 0.22, 0.34 - q * 0.21], [s * 0.29, 0.34, 0.44 - q * 0.21]); cb.set(colors[k][0], M.CLOTH); }
      const cm = w.mesh(cb, 'double'); const lm = lances[k];
      w.onUpdate((t) => { const [px, pz] = pos(t); const yw = ang + (k ? Math.PI : 0); cm.position.set(px, hf(px, pz) + 0.1, pz); cm.rotation.y = yw; cm.scale.setScalar(1.12); lm.position.set(px - Math.cos(yw) * 0.2, hf(px, pz) + 1.16 + (moving(t) ? Math.abs(Math.sin(t * 12 + k)) * 0.1 : 0), pz + Math.sin(yw) * 0.2); lm.rotation.set(moving(t) ? 0.0 : -0.9, yw + 0.06, 0, 'YXZ'); });
    }
    /* royal stand and tents with pennants */
    const st = [x - sx * 5.0, z - sz * 5.0];
    std.push(); std.at(st[0], hf(st[0], st[1]), st[1]); std.ry(Math.atan2(sx, sz)); std.set(0x7a5430, M.WOOD); for (let k = 0; k < 3; k++) std.boxB(8.4 - k * 0.2, 0.45 * (k + 1), 0.8, 0, 0, -k * 0.75); for (const px of [-4.2, -1.4, 1.4, 4.2]) { std.boxB(0.14, 3.2, 0.14, px, 0, 0.4); std.boxB(0.14, 3.6, 0.14, px, 0, -2.0); } for (let q = 0; q < 12; q++) { std.set(q % 2 ? 0xc22a22 : 0xe8c24a, M.CLOTH); const x0 = -4.4 + q * 0.733; std.quad([x0, 3.1, 0.7], [x0 + 0.733, 3.1, 0.7], [x0 + 0.733, 3.65, -2.2], [x0, 3.65, -2.2]); std.quad([x0 + 0.733, 3.09, 0.7], [x0, 3.09, 0.7], [x0, 3.64, -2.2], [x0 + 0.733, 3.64, -2.2]); std.tri([x0, 3.1, 0.7], [x0 + 0.366, 2.72, 0.72], [x0 + 0.733, 3.1, 0.7]); std.tri([x0 + 0.733, 3.1, 0.701], [x0 + 0.366, 2.72, 0.721], [x0, 3.1, 0.701]); } std.pop();
    const court = new Troupe(w, personGeo('noble', 0xe0b090), 40);
    for (let k = 0; k < 30; k++) { const row = k % 3; const u = -3.8 + (k % 10) * 0.84; const px = st[0] + dx * u * 0 + Math.cos(Math.atan2(sx, sz)) * u - sx * row * 0.75, pz = st[1] - Math.sin(Math.atan2(sx, sz)) * u - sz * row * 0.75; court.add({ x: px, y: hf(st[0], st[1]) + 0.45 * (row + 1), z: pz, yaw: Math.atan2(sx, sz), mode: rng.pick([1, 1, 11, 9]), phase: rng.r() * 9, speed: rng.range(2, 5), s: 0.82, c1: rng.pick([0x8a1c2a, 0x1c3a7a, 0x2a6a3a, 0x6a2a6a, 0xb8801c]), c2: 0xd8aa40, c3: rng.pick([0xe8c24a, 0xf0e8d8, 0x8a1c2a]) }); }
    for (const [ox, oz, c] of [[dx * 11, dz * 11, 0xc22a22], [-dx * 11, -dz * 11, 0x1f4aa0], [dx * 8 + sx * 5, dz * 8 + sz * 5, 0x2a7a3a]]) { const px = x + ox, pz = z + oz; if (!pathClear(w, px, pz, 1.6, hf(px, pz) + 3.4, 1.3)) continue; const y = hf(px, pz); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, a2 = ((k + 1) / 12) * TAU; std.set(k % 2 ? c : 0xf0e4c8, M.CLOTH); std.quad([px + Math.sin(a) * 1.4, y, pz + Math.cos(a) * 1.4], [px + Math.sin(a2) * 1.4, y, pz + Math.cos(a2) * 1.4], [px + Math.sin(a2) * 1.25, y + 1.5, pz + Math.cos(a2) * 1.25], [px + Math.sin(a) * 1.25, y + 1.5, pz + Math.cos(a) * 1.25]); std.tri([px + Math.sin(a) * 1.6, y + 1.45, pz + Math.cos(a) * 1.6], [px + Math.sin(a2) * 1.6, y + 1.45, pz + Math.cos(a2) * 1.6], [px, y + 3.0, pz]); } flag(flags, px, y + 3.9, pz, 1.3, 0.6, c, -0.4); std.set(0x6a4a2a, M.WOOD); std.cyl(0.04, 0.04, 1.1, 5, px, y + 2.9, pz); blocks.push([px, pz, 1.5]); }
    blocks.push([x, z, 9]);
  }

  /* ---------------- mounted knights on the castle road ---------------- */
  {
    const horses = new Troupe(w, quadGeo('horse'), 30), riders = new Troupe(w, personGeo('knight'), 30);
    const bannerList = [];
    const cols = [0xc22a22, 0x1f4aa0, 0x2a7a3a, 0xe8c24a, 0x7a2a6a];
    const column = (lane, s0, n, sp, off) => { for (let k = 0; k < n; k++) { const c = cols[k % 5]; const mv = (yo) => (t, o) => { const u = mod(s0 + sp * t - Math.floor(k / 2) * 1.7, lane.len); const yaw = lane.frame(u, _tp); const q = off + (k % 2 ? 0.42 : -0.42); o.x = _tp.x + Math.cos(yaw) * q; o.z = _tp.z - Math.sin(yaw) * q; o.y = hf(o.x, o.z) + 0.12 + yo; o.yaw = yaw + (sp < 0 ? Math.PI : 0); const e = smooth(0, 1.5, u) * smooth(lane.len, lane.len - 1.5, u); o.s = 0.95 * Math.max(e, 0.001); }; horses.add({ mode: 20, phase: k * 1.3, speed: Math.abs(sp) * 6, s: 0.95, c1: rng.pick([0x4a2a14, 0x1c1612, 0xd8d0c0, 0x8a5a34]), c3: 0x1c120a, move: mv(0) }); const ri = riders.add({ mode: 7, phase: k, speed: 6, s: 0.92, c1: c, c2: 0x3a3a42, c3: cols[(k + 2) % 5], move: mv(0.45) }); if (k % 2 === 0) bannerList.push([mv(1.0), c]); } };
    column(toGate, 6, 12, 1.5, 0); column(eastRoad, 20, 6, -1.4, 0); column(westRoad, 30, 8, 1.3, 0);
    for (const [mv, c] of bannerList) { const b = new MB(); b.set(0x7a5c34, M.WOOD); b.cyl(0.022, 0.018, 1.9, 5, 0, 0, 0); b.set(0xd8aa40, M.BRASS); b.cone(0.045, 0.14, 5, 0, 1.9, 0); const pole = w.mesh(b, 'local'); const fb = new MB(); flag(fb, 0, 1.86, 0, 0.9, 0.42, c, Math.PI / 2); const fm = new THREE.Mesh(fb.geo(), w.mats.cloth); fm.customDepthMaterial = w.shadow.cloth.depth; pole.add(fm); const o = {}; w.onUpdate((t) => { mv(t, o); pole.position.set(o.x - Math.cos(o.yaw) * 0.3, o.y - 0.1, o.z + Math.sin(o.yaw) * 0.3); pole.rotation.y = o.yaw; pole.scale.setScalar(o.s); }); }
  }

  /* ---------------- carts and wagons on every road ---------------- */
  {
    const carts = new Troupe(w, carriageGeo('dray'), 90); const teams = new Troupe(w, quadGeo('horse'), 60); const oxTeams = new Troupe(w, quadGeo('ox'), 60);
    const wr = new RNG(7311); let n = 0;
    for (const road0 of paths) {
      const count = Math.max(2, Math.round(road0.lane.len / 8.5));
      for (let k = 0; k < count && n < 52; k++, n++) {
        const dir = k % 2 ? 1 : -1; const sp = wr.range(0.7, 1.15) * dir; const s0 = (k / count) * road0.lane.len + wr.range(-2, 2); const lat = road0.width * 0.24 * dir;
        const drive = (lead) => (t, o) => { const u = mod(s0 + sp * t + lead * dir, road0.lane.len); const yaw = road0.lane.frame(u, _tp); o.x = _tp.x + Math.cos(yaw) * lat; o.z = _tp.z - Math.sin(yaw) * lat; o.y = hf(o.x, o.z) + 0.12; o.yaw = yaw + (dir < 0 ? Math.PI : 0); o.pitch = -Lane.pitch * dir; o.s = 0.8 * smooth(0, 1.5, u) * smooth(road0.lane.len, road0.lane.len - 1.5, u) + 0.001; };
        carts.add({ mode: 0, speed: Math.abs(sp) * 3.4, s: 0.8, move: drive(0) });
        if (k % 3 === 0) oxTeams.add({ mode: 20, phase: wr.r() * 6, speed: Math.abs(sp) * 5, s: 0.78, c1: wr.pick([0x8a5a34, 0x3a2c20, 0xc89868]), c3: 0x2a1a10, move: drive(1.3) });
        else teams.add({ mode: 20, phase: wr.r() * 6, speed: Math.abs(sp) * 6, s: 0.78, c1: wr.pick([0x4a2a14, 0x1c1612, 0xb8a890, 0x8a5a34]), c3: 0x1c120a, move: drive(1.25) });
      }
    }
    /* parked carts around the market */
    for (let k = 0; k < 40 && carts.n < 68; k++) {
      const a = (k / 40) * TAU + 0.07; const R = 9.5 + (k % 3) * 0.8; const x = MED.market[0] + Math.sin(a) * R, z = MED.market[1] + Math.cos(a) * R;
      if (pathDist(x, z) < 0.7 || !free(x, z, 0.7) || laneDist(stream, x, z) < 2.4 || !pathClear(w, x, z, 0.8, hf(x, z) + 1.4, 1)) continue;
      carts.add({ x, y: hf(x, z) + 0.06, z, yaw: a + wr.range(-0.5, 0.5) + Math.PI / 2, mode: 0, speed: 0, s: 0.78 });
    }
  }

  /* ---------------- farmers, oxen, sheep, cattle ---------------- */
  {
    const folk = [new Troupe(w, personGeo('peasant', 0xdca880), 300), new Troupe(w, personGeo('peasant', 0xc08860), 100), new Troupe(w, personGeo('mwoman', 0xe6b894), 180), new Troupe(w, personGeo('monk', 0xdcac88), 30), new Troupe(w, personGeo('noble', 0xe4b898), 50)];
    const earth = [0x8a5a2a, 0x6a7a3a, 0x9a3a22, 0x3a5a7a, 0xb89050, 0x6a4a34, 0x4a6a3a, 0xa86a30, 0x7a3a4a, 0xc8a870];
    const dress = () => ({ c1: rng.pick(earth), c2: rng.pick(earth), c3: rng.pick(earth) });
    const pick = () => { const r = rng.r(); return r < 0.42 ? folk[0] : r < 0.56 ? folk[1] : r < 0.91 ? folk[2] : r < 0.94 ? folk[3] : folk[4]; };
    const [mx, mz] = MED.market;
    for (let k = 0; k < 190; k++) { const a = rng.r() * TAU, R = rng.range(1.9, 8.6); const x = mx + Math.sin(a) * R, z = mz + Math.cos(a) * R; if (!pathClear(w, x, z, 0.3, hf(x, z) + 1.4, 0.8)) continue; if (rng.chance(0.55)) pick().add({ x, y: hf(x, z) + 0.06, z, yaw: rng.r() * TAU, mode: rng.pick([1, 1, 1, 11, 5, 9]), phase: rng.r() * 9, speed: rng.range(1.4, 3), s: rng.chance(0.12) ? 0.6 : rng.range(0.86, 1.04), ...dress() }); else pick().add({ mode: 0, phase: rng.r() * 9, speed: 5, s: rng.range(0.84, 1.02), ...dress(), move: Move.loop(x, z, rng.range(0.4, 1.8), rng.range(0.4, 1.8), rng.range(0.3, 0.7) * rng.sign(), a, hf, 0.06) }); }
    for (const s of paths) { const m = Math.round(s.lane.len / 4.2); for (let k = 0; k < m; k++) { const sp = rng.range(0.45, 0.85) * rng.sign(); pick().add({ mode: 0, phase: rng.r() * 9, speed: Math.abs(sp) * 8, s: rng.range(0.84, 1.04), ...dress(), move: Move.along(s.lane, rng.r() * s.lane.len, sp, rng.range(-s.width / 2, s.width / 2), 0.02, { ground: hf }) }); } }
    for (let k = 0; k < 60; k++) { const [x, z] = rng.pick(w.homes); const a = rng.r() * TAU; const px = x + Math.sin(a) * 2.1, pz = z + Math.cos(a) * 2.1; if (!pathClear(w, px, pz, 0.3, hf(px, pz) + 1.4, 0.8)) continue; pick().add({ x: px, y: hf(px, pz) + 0.02, z: pz, yaw: rng.r() * TAU, mode: rng.pick([1, 5, 10, 11]), phase: rng.r() * 9, speed: rng.range(2, 6), s: rng.range(0.84, 1.02), ...dress() }); }
    /* children chasing around the market */
    for (let k = 0; k < 14; k++) pick().add({ mode: 8, phase: rng.r() * 9, speed: 12, s: 0.58, ...dress(), move: Move.loop(mx + rng.range(-5, 5), mz + rng.range(-5, 5), rng.range(0.6, 2.2), rng.range(0.6, 2.2), rng.range(1.2, 2.2) * rng.sign(), rng.r() * TAU, hf, 0.08) });
    /* reapers and sowers */
    const sheaf = (() => { const b = new MB(); b.set(0xffffff, M.THATCH); b.cyl(0.19, 0.07, 0.34, 8, 0, 0, 0, false); b.cyl(0.07, 0.17, 0.26, 8, 0, 0.34, 0); return b.geo(); })();
    const sheaves = [], stalks = [];
    for (const f of FIELDS) {
      if (f.skip) continue;
      const at = (u, v) => [f.cx + u * Math.cos(f.ang) + v * Math.sin(f.ang), f.cz - u * Math.sin(f.ang) + v * Math.cos(f.ang)];
      const nf = rng.int(0, 3); for (let k = 0; k < nf; k++) { const [x, z] = at(rng.range(-0.8, 0.8), rng.range(-f.hl, f.hl)); pick().add({ x, y: hf(x, z) + 0.08, z, yaw: f.ang + (rng.chance(0.5) ? 0 : Math.PI) + rng.range(-0.4, 0.4), mode: rng.pick([5, 10, 5]), phase: rng.r() * 9, speed: rng.range(3, 5.5), s: rng.range(0.9, 1.05), ...dress() }); }
      if (f.wheat) { for (let k = 0; k < 170; k++) { const v = rng.range(-f.hl, f.hl * 0.5), u = rng.range(-f.hw * 0.9, f.hw * 0.9); const [x, z] = at(u, v); stalks.push({ x, y: hf(x, z) + 0.05, z, s: rng.range(0.9, 1.5), ry: rng.r() * 6, c: rng.pick([0xe8c050, 0xd8aa38, 0xf0cc68]) }); } for (let k = 0; k < 8; k++) { const [x, z] = at(rng.range(-0.8, 0.8), rng.range(f.hl * 0.55, f.hl * 0.96)); sheaves.push({ x, y: hf(x, z) + 0.06, z, s: rng.range(0.85, 1.15), ry: rng.r() * 6, c: 0xdcb458 }); } }
    }
    scatter(w, sheaf, sheaves, { mat: 'std' }); scatter(w, treeGeo('grass', 4), stalks, { cast: false });
    /* ox teams ploughing */
    const oxen = new Troupe(w, quadGeo('ox'), 10);
    [FIELDS[3], FIELDS[5], FIELDS[12], FIELDS[21]].forEach((f, k) => { if (!f || f.skip) return; const plough = (lead, lat, yo) => (t, o) => { const q = fract((t * 0.55 + k * 7) / (f.hl * 3.6)); const tri = q < 0.5 ? q * 2 : 2 - q * 2; const dir = q < 0.5 ? 1 : -1; const v = lerp(-f.hl * 0.82, f.hl * 0.82, tri) + lead * dir; const u = lat; o.x = f.cx + u * Math.cos(f.ang) + v * Math.sin(f.ang); o.z = f.cz - u * Math.sin(f.ang) + v * Math.cos(f.ang); o.y = hf(o.x, o.z) + 0.08 + yo; o.yaw = f.ang + (dir > 0 ? 0 : Math.PI); }; for (const lat of [-0.36, 0.36]) oxen.add({ mode: 20, phase: lat * 7, speed: 3.5, s: 0.92, c1: k % 2 ? 0x8a5a34 : 0x3a2c20, c3: 0x2a1c10, move: plough(1.35, lat, 0) }); folk[0].add({ mode: 0, phase: k, speed: 4, s: 1.0, ...dress(), move: plough(-0.35, 0, 0) });
      const pb = new MB(); pb.set(0x6a4a28, M.WOOD); pb.beam([0, 0.35, 0.1], [0, 0.55, 1.4], 0.08); pb.beam([0.14, 0.62, -0.42], [0.06, 0.1, 0.18], 0.06); pb.beam([-0.14, 0.62, -0.42], [-0.06, 0.1, 0.18], 0.06); pb.set(0x44444a, M.METAL); pb.beam([0, 0.36, 0.2], [0, 0.0, 0.4], 0.09, 0.2); const pm = w.mesh(pb, 'local'); const o = {}; const mv = plough(0.18, 0, 0); w.onUpdate((t) => { mv(t, o); pm.position.set(o.x, o.y, o.z); pm.rotation.y = o.yaw; }); });
    /* flocks of sheep with shepherds and dogs, cattle at pasture */
    const sheep = new Troupe(w, quadGeo('sheep'), 200), dogs = new Troupe(w, quadGeo('dog'), 6), cattle = new Troupe(w, quadGeo('ox'), 24);
    const pasture = [[-21, 39, 6.5, 34], [-19, 68, 5.5, 22], [47, 52, 7, 26], [-52, -16, 7, 24], [46, 3, 4.5, 14], [-13, 54, 4.5, 18], [-44, 14, 5, 16]];
    for (const [cx, cz, R, n] of pasture) {
      for (let k = 0; k < n; k++) { const a = rng.r() * TAU, q = Math.sqrt(rng.r()) * R; const x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q; if (Math.hypot(x, z) > 90 || !free(x, z, 0.4) || (fieldAt(x, z) && !fieldAt(x, z).skip) || laneDist(stream, x, z) < 2 || !pathClear(w, x, z, 0.4, hf(x, z) + 0.8, 0.8)) continue; const grazing = rng.chance(0.65); const col = rng.chance(0.08) ? 0x2c2622 : rng.pick([0xf2ecde, 0xe8e0cc, 0xfaf6ea]); if (grazing) sheep.add({ x, y: hf(x, z), z, yaw: rng.r() * TAU, mode: 21, phase: rng.r() * 9, speed: rng.range(1, 2.4), s: rng.range(0.85, 1.15), c1: col }); else sheep.add({ mode: 20, phase: rng.r() * 9, speed: 5, s: rng.range(0.8, 1.1), c1: col, move: Move.loop(x, z, rng.range(0.6, 1.8), rng.range(0.6, 1.8), rng.range(0.22, 0.42) * rng.sign(), a, hf) }); }
      dogs.add({ mode: 23, phase: cx, speed: 11, s: 1.0, c1: 0x2a2018, c3: 0xe8e0d0, move: Move.loop(cx, cz, R * 0.9, R * 0.7, 0.55, cz, hf) });
      const sx = cx + R * 0.8, sz = cz - R * 0.3; folk[0].add({ x: sx, y: hf(sx, sz), z: sz, yaw: Math.atan2(cx - sx, cz - sz), mode: 1, phase: cx, speed: 1.5, s: 1.0, ...dress() });
      std.set(0x7a5a34, M.WOOD); std.rod([sx + 0.2, hf(sx, sz), sz], [sx + 0.2, hf(sx, sz) + 1.25, sz], 0.022, 0.022, 4);
    }
    for (let k = 0; k < 18; k++) { const x = -10 + rng.range(-5, 8) + (k > 8 ? 55 : 0), z = 44 + rng.range(-3, 3) + (k > 8 ? 18 : 0); if (!free(x, z, 0.8) || (fieldAt(x, z) && !fieldAt(x, z).skip) || !pathClear(w, x, z, 0.8, hf(x, z) + 1.2, 1)) continue; cattle.add({ x, y: hf(x, z), z, yaw: rng.r() * TAU, mode: rng.chance(0.7) ? 21 : 22, phase: rng.r() * 9, speed: 1.4, s: 0.9, c1: rng.pick([0x8a4a24, 0x3a2418, 0xc89868, 0xe8dccc]), c3: 0x2a1a10 }); }
    /* castle garrison on the walls and in the bailey */
    for (let k = 0; k < 44; k++) { const a = (k / 44) * TAU; const R = 15.2; const x = KX + Math.sin(a) * R, z = KZ + Math.cos(a) * R; if (k % 2 || !pathClear(w, x, z, 0.3, CY + 7.4, 1)) continue; folk[4].add({ mode: 0, phase: k, speed: 4, s: 0.9, c1: k % 4 ? 0xb0241c : 0x1c3f8a, c2: 0xd8aa40, c3: 0x8a8a92, move: Move.loop(KX, KZ, 5 + (k % 7), 5 + (k % 5), 0.1 + (k % 3) * 0.03, a, CY + 0.02) }); }
    for (let k = 0; k < 40; k++) { const x = KX + rng.range(-11, 13), z = KZ + rng.range(2, 13); pick().add({ x, y: CY + 0.02, z, yaw: rng.r() * TAU, mode: rng.pick([1, 11, 5, 1]), phase: rng.r() * 9, speed: 2.5, s: 0.95, ...dress() }); }
    /* haystacks, fences, carts */
    for (let k = 0; k < 40; k++) { const x = rng.range(-60, 60), z = rng.range(8, 74); if (!free(x, z, 1.2) || (fieldAt(x, z) && !fieldAt(x, z).skip) || pathDist(x, z) < 1.4 || laneDist(stream, x, z) < 3 || !pathClear(w, x, z, 1, hf(x, z) + 1.8, 1)) continue; std.set(0xc9a24a, M.THATCH); std.lathe([[0.82, 0], [0.9, 0.5], [0.68, 1.0], [0.34, 1.4], [0.03, 1.68]], 12, { x, y: hf(x, z) - 0.08, z }); std.set(0x6a4a2a, M.WOOD); std.cyl(0.03, 0.03, 0.4, 4, x, hf(x, z) + 1.5, z); blocks.push([x, z, 1.0]); }
    for (const f of FIELDS.filter((q, k) => !q.skip && k % 3 === 0)) { for (const side of [-1, 1]) { let prev = null; for (let v = -f.hl; v <= f.hl; v += 1.5) { const x = f.cx + side * 1.22 * Math.cos(f.ang) + v * Math.sin(f.ang), z = f.cz - side * 1.22 * Math.sin(f.ang) + v * Math.cos(f.ang); const y = hf(x, z); std.set(0x7a5c38, M.WOOD); std.boxB(0.08, 0.55, 0.08, x, y, z); if (prev) { std.beam([prev[0], prev[1] + 0.42, prev[2]], [x, y + 0.42, z], 0.05); std.beam([prev[0], prev[1] + 0.2, prev[2]], [x, y + 0.2, z], 0.05); } prev = [x, y, z]; } } }
  }

  /* ---------------- woods, orchard, meadow flowers ---------------- */
  {
    const kinds = [['oak', 21], ['oak', 33], ['pine', 8], ['birch', 12], ['poplar', 17]]; const lists = kinds.map(() => []);
    let n = 0;
    for (let k = 0; k < 26000 && n < 2100; k++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 92.5, x = Math.sin(a) * R, z = Math.cos(a) * R;
      const dk = Math.hypot((x - KX) * 0.95, z - KZ);
      if (dk < 26.6 || Math.hypot(x - MED.market[0], z - MED.market[1]) < 11 || (fieldAt(x, z) && !fieldAt(x, z).skip) || laneDist(stream, x, z) < 2.4 || pathDist(x, z) < 1.1 || !free(x, z, 0.8)) continue;
      const wood = R > 68 || fbm(x * 0.06 + 20, z * 0.06, 3) > 0.55 || (dk < 37 && rng.chance(0.5));
      if (!wood && !rng.chance(0.05)) continue;
      if (!pathClear(w, x, z, 0.9, hf(x, z) + 3.1, 1.5)) continue;
      const kk = (R > 74 && rng.chance(0.6)) ? 2 : rng.pick([0, 0, 1, 1, 3, 2, 4]);
      lists[kk].push({ x, y: hf(x, z) - 0.15, z, s: rng.range(0.6, 1.2), ry: rng.r() * TAU, c: kk === 2 ? rng.pick([0x2a5230, 0x365c2c, 0x244a34]) : rng.pick([0x4a8024, 0x5c9028, 0x6e9a2c, 0x3e7226, 0x86a028]) }); n++;
    }
    lists.forEach((l, k) => scatter(w, treeGeo(kinds[k][0], kinds[k][1]), l));
    const orchard = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const x = 37 + c * 2.7 + rng.range(-0.2, 0.2), z = 24 + r * 2.8 + rng.range(-0.2, 0.2); if (free(x, z, 0.8) && pathDist(x, z) > 0.8 && !(fieldAt(x, z) && !fieldAt(x, z).skip) && pathClear(w, x, z, 0.8, hf(x, z) + 2, 1)) orchard.push({ x, y: hf(x, z) - 0.1, z, s: 0.72, ry: rng.r() * 6, c: 0x62982c }); }
    scatter(w, treeGeo('apple', 5), orchard);
    const bushes = [], grass = [], flowers = [];
    for (let k = 0; k < 9000; k++) { const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 80, x = Math.sin(a) * R, z = Math.cos(a) * R; if (Math.hypot((x - KX) * 0.95, z - KZ) < 26.6 || Math.hypot(x - MED.market[0], z - MED.market[1]) < 9 || (fieldAt(x, z) && !fieldAt(x, z).skip) || laneDist(stream, x, z) < 1.8 || pathDist(x, z) < 0.2) continue; if (k % 22 === 0 && free(x, z, 0.5)) bushes.push({ x, y: hf(x, z) - 0.05, z, s: rng.range(0.6, 1.2), ry: rng.r() * 6, c: rng.pick([0x3e6a24, 0x558230]) }); else if (k % 3 === 0 && flowers.length < 600) flowers.push({ x, y: hf(x, z), z, s: rng.range(0.6, 1.2), c: rng.pick([0xf4f0e0, 0xf0d028, 0xd83a4a, 0x7a6ae0, 0xf4a0c0]) }); else if (grass.length < 3600) grass.push({ x, y: hf(x, z) - 0.03, z, s: rng.range(0.5, 1.0), ry: rng.r() * 6, c: rng.pick([0x6aa82a, 0x82b832, 0x5a9626]) }); }
    scatter(w, treeGeo('bush', 6), bushes); scatter(w, treeGeo('grass', 2), grass, { cast: false });
    const fb = new MB(); fb.set(0xffffff, M.PLAIN); for (let k = 0; k < 7; k++) fb.sphere(0.05, 5, 4, Math.sin(k * 2.4) * 0.09 * Math.sqrt(k), 0.13 + (k % 3) * 0.04, Math.cos(k * 2.4) * 0.09 * Math.sqrt(k));
    scatter(w, fb.geo(), flowers, { mat: 'std', cast: false });
    /* rocks on the castle crag */
    const rb = new MB(); rb.set(0xffffff, M.ROCK); rb.blob(1, 10, 8, 0, 0, 0, 1, 0.7, 0.9, 0.35, 9, true);
    const rocks = []; for (let k = 0; k < 260 && rocks.length < 110; k++) { const a = rng.r() * TAU, R = rng.range(27, 39); const x = KX + Math.sin(a) * R / 0.95, z = KZ + Math.cos(a) * R; if (pathDist(x, z) < 1.4 || !free(x, z, 0.3) && Math.hypot(x - KX, z - KZ) > 26 || !pathClear(w, x, z, 1.5, hf(x, z) + 1.5, 1) || laneDist(stream, x, z) < 2.4) continue; rocks.push({ x, y: hf(x, z) - 0.2, z, s: rng.range(0.45, 1.9), ry: rng.r() * 6, rx: rng.range(-0.3, 0.3), c: rng.pick([0x9a9080, 0x8a8274, 0xa89c88]) }); }
    scatter(w, rb.geo(), rocks, { mat: 'std' });
    flocks(w, [{ n: 22, c: [-6, GY + 31, -26], r: 15, w: 0.4, a: 0, s: 0.8 }, { n: 26, c: [-30, GY + 25, 12], r: 9, w: -0.55, a: 2, s: 0.7 }, { n: 18, c: [12, GY + 17, 46], r: 12, w: 0.42, a: 4, s: 0.7 }], 0x26221c);
    /* morning mist lying along the stream and in the hollows */
    const mist = new Smoke(w, 170, { lit: 0xf4f8ff, shade: 0xc4d4ec, order: 11 });
    for (let k = 0; k < 160; k++) { let x, z; if (k % 2) { const p = stream.at(rng.range(12, stream.len), V3()); x = p.x + rng.range(-4, 4); z = p.z + rng.range(-3, 3); } else { const a = rng.r() * TAU, R = rng.range(55, 86); x = Math.sin(a) * R; z = Math.cos(a) * R; } mist.puff(x, hf(x, z) + rng.range(0.1, 0.9), z, rng.range(0.1, 0.3), 0.02, rng.range(-0.08, 0.08), rng.range(11, 18), rng.r(), 1.4, rng.range(2.8, 5), 0xffffff, 0.13); }
    particles(w, rng, 320, (k, r) => [[r.range(-45, 45), r.range(GY + 0.8, GY + 8), r.range(-5, 70), r.r()], [r.range(0.03, 0.065), 0, 0, 0], [0, 0, 0, 0]], `
      pos=a0.xyz+vec3(sin(uTime*.7+a0.w*30.)*1.3,sin(uTime*1.1+a0.w*17.)*.5,cos(uTime*.6+a0.w*11.)*1.3);
      size=a1.x*(.6+.4*sin(uTime*14.+a0.w*70.)); stretch=vec2(1.2,.8); col=vec4(mix(vec3(1.3,1.25,.9),vec3(1.3,.8,.3),step(.6,a0.w)),.75);`);
  }

  w.mesh(flags, 'cloth');
  w.mesh(std, 'std');
  w.sun(0xfff0d2, 3.9, SUN.toArray(), { ext: 100, radius: 1.8 });
  w.hemi(0xa8c8ff, 0x6a7a3c, 1.05);
  const bounce = new THREE.DirectionalLight(0xbcd4ff, 0.35); bounce.position.set(-50, 30, -20); w.scene.add(bounce);
  w.look = { ...w.look, exposure: 0.94, tint: [1.0, 1.01, 1.02], sat: 1.16, contrast: 1.07, lift: [0.0012, 0.0022, 0.0045], hazeCol: [0.46, 0.62, 0.86], hazeSun: [1.0, 0.86, 0.62], hazeDensity: 0.0036, hazeFalloff: 0.1, hazeStart: 26, sunDir: SUN, ao: 0.95, aoRadius: 0.9, bloom: 0.7, bloomThresh: 1.35, vignette: 0.26, envInt: 0.8, glintCol: [1.0, 0.96, 0.86] };
  return w;
}
