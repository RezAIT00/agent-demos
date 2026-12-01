/* =====================================================================
   World 1 — the far future, blue hour under an aurora.  The showpiece.
   ===================================================================== */
const FUT = {
  star: [-8, GY + 17, -18], gate: [19, -31], fab: [25, -9], lift: [-47, -40], museum: [32, 22], whale: [-3, GY + 33.5, -28], swarm: [-27, GY + 31.5, -9]
};
const CYAN = 0x4fe3ff, GOLD = 0xffb446, MAGENTA = 0xff5fd0, VIOLET = 0x9d7bff, MINT = 0x5dffc0, ICE = 0xdff6ff;

/* ---------- crystalline tower designs: y=0 is the floating root tip ---------- */
function crystalTower(b, r, rng, h, kind, tint) {
  const crystal = (c = tint) => b.set(c, M.CRYSTAL, 1);
  const glow = (c, e = 2.2) => b.set(c, M.GLOW, e);
  const accent = rng.pick([CYAN, CYAN, VIOLET, MINT, GOLD, ICE]);
  if (kind === 0) { /* twisted spire with spiral sails */
    const lobes = rng.int(3, 6), tw = rng.range(0.9, 2.4) * rng.sign();
    const prof = (u) => r * Math.max(0.03, (u < 0.14 ? Math.pow(u / 0.14, 0.7) : 1) * (1 - Math.pow(Math.max(u - 0.14, 0) / 0.86, 1.6) * 0.93) * (1 + 0.13 * Math.sin(u * 19)));
    const rows = []; for (let j = 0; j <= 44; j++) { const u = j / 44; rows.push([prof(u), u * h]); }
    crystal(); b.lathe(rows, 30, { shape: (a) => 1 + 0.2 * Math.cos(a * lobes) - 0.05 * Math.cos(a * lobes * 2), twist: (y) => (y / h) * tw });
    for (let f = 0; f < lobes; f += (lobes > 4 ? 2 : 1)) {
      const a0 = (f / lobes) * TAU; const A = [], B = [];
      for (let j = 0; j <= 30; j++) { const u = 0.08 + (j / 30) * 0.72; const a = a0 + u * tw + 0.1; const R0 = prof(u) * 1.12, R1 = R0 + r * 0.75 * Math.sin((j / 30) * Math.PI) ** 0.8; const yo = r * 0.9 * Math.sin((j / 30) * Math.PI);
        A.push([Math.sin(a) * R0, u * h, Math.cos(a) * R0]); B.push([Math.sin(a + 0.22) * R1, u * h + yo, Math.cos(a + 0.22) * R1]); }
      crystal(0xbfe2ff); b.grid([A, B]); b.grid([B, A]);
      glow(accent, 2.4); b.tube(B.map((p) => V3(...p)), 0.055, 4);
    }
    glow(accent, 1.8); for (const u of [0.38, 0.6]) b.torus(prof(u) * 1.55, 0.07, 40, 5, 0, u * h, 0);
    glow(ICE, 4); b.cyl(0.05, 0.012, h * 0.16, 5, 0, h * 0.99, 0); b.sphere(0.16, 8, 6, 0, h * 1.16, 0);
  } else if (kind === 1) { /* lotus: stem wrapped in unfurling petals */
    crystal(0xd8ecff); b.lathe([[0.05, 0], [r * 0.34, h * 0.06], [r * 0.2, h * 0.3], [r * 0.27, h * 0.62], [r * 0.13, h * 0.9], [0.03, h]], 18, { shape: (a) => 1 + 0.08 * Math.cos(a * 8) });
    for (const [layer, n, y0, y1, spread] of [[0, 6, 0.06, 0.56, 1.0], [1, 5, 0.34, 0.8, 0.8], [2, 4, 0.58, 0.95, 0.55]]) {
      for (let p = 0; p < n; p++) {
        const a0 = (p / n) * TAU + layer * 0.5; const rows = [];
        for (let j = 0; j <= 14; j++) { const u = j / 14; const row = []; const wid = (TAU / n) * 0.43 * Math.pow(Math.sin(Math.min(u * 0.93 + 0.05, 1) * Math.PI), 0.65);
          for (let i = 0; i <= 8; i++) { const v = i / 8 * 2 - 1; const a = a0 + v * wid; const R = r * (0.24 + spread * (0.9 * Math.sin(u * Math.PI * 0.62) + 0.18 * u * u)) * (1 - 0.09 * v * v);
            row.push([Math.sin(a) * R, h * lerp(y0, y1, u) + 0.4 * v * v * u, Math.cos(a) * R]); }
          rows.push(row); }
        crystal(layer % 2 ? 0xc7d6ff : tint); b.grid(rows); b.grid(rows.map((q) => q.slice().reverse()).map((q) => q.map(([x, y, z]) => [x * 0.965, y, z * 0.965])));
        glow(accent, 1.9); b.tube(rows.map((q) => V3(...q[0])), 0.05, 4); b.tube(rows.map((q) => V3(...q[8])), 0.05, 4);
      }
    }
    glow(accent, 3.2); b.sphere(r * 0.2, 12, 9, 0, h * 1.01, 0); glow(ICE, 2); b.torus(r * 0.55, 0.06, 36, 4, 0, h * 1.01, 0);
  } else if (kind === 2) { /* vertebral stack of lenses around a luminous core */
    glow(accent, 1.4); b.cyl(r * 0.16, r * 0.1, h * 0.94, 10, 0, h * 0.02, 0);
    const n = rng.int(7, 11);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n; const R = r * (0.45 + 0.75 * Math.sin(Math.min(u * 0.85 + 0.12, 1) * Math.PI)); const th = (h / n) * 0.34;
      const off = Math.sin(u * 5 + r) * r * 0.16;
      crystal(i % 2 ? 0xcfe4ff : tint); b.lathe([[R * 0.22, -th], [R * 0.78, -th * 0.72], [R, 0], [R * 0.84, th * 0.55], [R * 0.4, th * 0.92], [0.04, th]], 26, { y: u * h, x: off, shape: (a) => 1 + 0.07 * Math.cos(a * 3 + i) });
      glow(i % 3 ? accent : ICE, 2.1); b.torus(R * 0.99, 0.055, 38, 4, off, u * h - 0.02, 0);
    }
    glow(ICE, 3); b.cyl(0.07, 0.01, h * 0.18, 5, 0, h * 0.97, 0);
  } else if (kind === 3) { /* braided double helix with sky bridges */
    const turns = rng.range(0.9, 1.6);
    for (const ph of [0, Math.PI]) {
      const pts = []; for (let j = 0; j <= 50; j++) { const u = j / 50; const a = u * turns * TAU + ph; const R = r * 0.68 * Math.sin(Math.min(u * 0.9 + 0.06, 1) * Math.PI) ** 0.5; pts.push(V3(Math.sin(a) * R, u * h, Math.cos(a) * R)); }
      crystal(); b.tube(pts, (u) => r * 0.34 * Math.pow(Math.sin(u * 2.75 + 0.2), 0.6) + 0.05, 12, true);
      glow(accent, 2); b.tube(pts.map((p) => p.clone().multiply(V3(1.38, 1, 1.38))), 0.06, 4);
    }
    for (let i = 2; i < 12; i++) { const u = i / 13; const a = u * turns * TAU; const R = r * 0.68 * Math.sin(Math.min(u * 0.9 + 0.06, 1) * Math.PI) ** 0.5; glow(i % 2 ? accent : ICE, 1.5); b.rod([Math.sin(a) * R, u * h, Math.cos(a) * R], [-Math.sin(a) * R, u * h, -Math.cos(a) * R], 0.09, 0.09, 5); }
    crystal(0xe6f4ff); b.sphere(r * 0.42, 16, 12, 0, h * 1.02, 0, 1, 1.35, 1); glow(accent, 2.4); b.torus(r * 0.62, 0.07, 36, 4, 0, h * 1.02, 0);
  } else { /* bud: ribbed onion crown on a slender neck */
    const rows = [[0.04, 0], [r * 0.36, h * 0.07], [r * 0.2, h * 0.2], [r * 0.15, h * 0.46], [r * 0.3, h * 0.54], [r * 0.95, h * 0.64], [r * 1.05, h * 0.73], [r * 0.82, h * 0.82], [r * 0.42, h * 0.9], [r * 0.13, h * 0.96], [0.02, h * 1.1]];
    const curve = new THREE.SplineCurve(rows.map((p) => new THREE.Vector2(p[0], p[1])));
    crystal(); b.lathe(curve.getPoints(60).map((p) => [Math.max(p.x, 0.02), p.y]), 36, { shape: (a, y) => 1 + (y > h * 0.5 ? 0.11 * Math.abs(Math.sin(a * 6)) : 0.04 * Math.cos(a * 5)) });
    glow(accent, 2.2); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.tube(curve.getPoints(40).slice(17, 38).map((p) => V3(Math.sin(a) * p.x * 1.012, p.y, Math.cos(a) * p.x * 1.012)), 0.05, 4); }
    b.torus(r * 0.62, 0.08, 36, 4, 0, h * 0.43, 0); glow(ICE, 1.7); b.torus(r * 1.38, 0.06, 48, 4, 0, h * 0.69, 0); glow(ICE, 4); b.sphere(0.18, 8, 6, 0, h * 1.12, 0);
  }
  /* landing balconies with gardens */
  const nb = rng.int(1, 3);
  for (let i = 0; i < nb; i++) { const y = h * rng.range(0.2, 0.55), a = rng.r() * TAU, R = r * rng.range(0.9, 1.25); b.set(0xdfe9f5, M.PANEL, 0.6); b.cyl(R * 0.52, R * 0.6, 0.2, 18, Math.sin(a) * R * 0.75, y, Math.cos(a) * R * 0.75); glow(accent, 1.6); b.torus(R * 0.6, 0.035, 26, 3, Math.sin(a) * R * 0.75, y + 0.2, Math.cos(a) * R * 0.75); b.set(0x2f9d76, M.FOLIAGE); for (let k = 0; k < 4; k++) b.blob(rng.range(0.14, 0.3), 6, 5, Math.sin(a) * R * 0.75 + rng.range(-0.4, 0.4), y + 0.38, Math.cos(a) * R * 0.75 + rng.range(-0.4, 0.4), 1, 0.85, 1, 0.3, i * 7 + k); }
}

/* ---------- low organic buildings ---------- */
function podGeo(v) {
  const b = new MB(); const r = new RNG(900 + v);
  const white = () => b.set(0xcfdcef, M.PANEL, 0.5); const glass = () => b.set(0x16324c, M.CRYSTAL, 0.55);
  const glow = (c, e = 2) => b.set(c, M.GLOW, e);
  if (v === 0) { white(); b.cyl(1.5, 1.38, 0.35, 28, 0, 0, 0); glass(); b.dome(1.3, 28, 10, 0, 0.35, 0, 0.82); white(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.tube(Array.from({ length: 14 }, (_, j) => { const q = (j / 13) * Math.PI * 0.5; return V3(Math.sin(a) * Math.cos(q) * 1.32, 0.35 + Math.sin(q) * 1.09, Math.cos(a) * Math.cos(q) * 1.32); }), 0.05, 5); } glow(0xffd9a0, 1.7); b.torus(1.41, 0.045, 36, 4, 0, 0.36, 0); b.torus(0.62, 0.035, 24, 4, 0, 1.31, 0); glow(CYAN, 3); b.sphere(0.1, 8, 6, 0, 1.5, 0); }
  else if (v === 1) { white(); b.lathe([[0.55, 0], [0.3, 0.5], [0.26, 1.6], [0.45, 2.1]], 20); white(); b.lathe([[0.45, 2.05], [1.4, 2.25], [1.55, 2.5], [1.2, 2.8], [0.55, 3.02], [0.05, 3.08]], 32, { shape: (a) => 1 + 0.035 * Math.cos(a * 9) }); glow(0xffcf8e, 1.9); b.torus(1.52, 0.07, 40, 5, 0, 2.46, 0); glow(CYAN, 1.4); b.annulus(0.5, 1.32, 36, 2.19); b.torus(0.58, 0.04, 24, 4, 0, 0.04, 0); glow(ICE, 2.2); b.cyl(0.025, 0.008, 0.9, 5, 0, 3.05, 0); }
  else if (v === 2) { glass(); b.lathe([[0.7, 0], [0.98, 0.5], [0.95, 1.2], [0.66, 2.1], [0.3, 2.8], [0.02, 3.25]], 28, { shape: (a) => 1 + 0.1 * Math.cos(a * 3), twist: (y) => y * 0.35 }); white(); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; b.tube(Array.from({ length: 18 }, (_, j) => { const u = j / 17; const R = 1.06 * Math.sin(u * 2.6 + 0.4) + 0.08; return V3(Math.sin(a + u * 1.1) * R, u * 3.4, Math.cos(a + u * 1.1) * R); }), (u) => 0.12 * (1 - u * 0.8), 6, true); } glow(VIOLET, 2); b.torus(1.0, 0.04, 30, 4, 0, 0.75, 0); b.torus(0.74, 0.035, 26, 4, 0, 1.9, 0); }
  else if (v === 3) { for (const [x, y, z, R] of [[0, 0, 0, 1.5], [0.45, 0.62, -0.2, 1.1], [-0.25, 1.2, 0.2, 0.78]]) { white(); b.cyl(R * 0.97, R, 0.14, 30, x, y + 0.42, z); glass(); b.cyl(R * 0.82, R * 0.84, 0.44, 28, x, y, z); glow(0xffe2b8, 1.3); b.torus(R * 0.845, 0.028, 32, 3, x, y + 0.3, z); b.set(0x2c8f6e, M.FOLIAGE); for (let k = 0; k < 7; k++) { const a = r.r() * TAU; b.blob(r.range(0.12, 0.24), 6, 5, x + Math.sin(a) * R * 0.72, y + 0.68, z + Math.cos(a) * R * 0.72, 1, 0.9, 1, 0.35, k + y * 9); } } glow(MINT, 2); b.sphere(0.11, 8, 6, -0.25, 1.9, 0.2); }
  else { white(); for (let k = -1; k <= 1; k++) b.tube(Array.from({ length: 24 }, (_, j) => { const q = (j / 23) * Math.PI; return V3(Math.cos(q) * (1.7 - Math.abs(k) * 0.35), Math.sin(q) * (1.9 - Math.abs(k) * 0.4), k * 0.55); }), 0.13, 7); glass(); b.sphere(0.72, 20, 14, 0, 0.9, 0, 1.2, 0.9, 1.05); glow(GOLD, 2); b.torus(0.9, 0.045, 30, 4, 0, 0.9, 0); glow(CYAN, 1.5); b.cyl(0.06, 0.06, 0.55, 6, 0, 0, 0); b.torus(1.35, 0.035, 40, 3, 0, 0.05, 0); }
  return b.geo();
}

/* sleek hover craft, nose toward +Z */
function hoverGeo(v) {
  const b = new MB(true);
  const paint = () => b.slot(1).set(WHITE, M.GLOSS, 0);
  const prof = v === 2 ? [[0.01, -0.95], [0.24, -0.8], [0.3, 0], [0.26, 0.6], [0.12, 0.9], [0.01, 0.98]] : [[0.01, -0.62], [0.15, -0.5], [0.24, -0.15], [0.21, 0.22], [0.1, 0.55], [0.01, 0.7]];
  paint(); b.push(); b.sc(v === 1 ? 1.35 : 1, v === 2 ? 0.7 : 0.48, 1); b.rx(Math.PI / 2); b.lathe(prof, 14); b.pop();
  b.slot(0).set(0x0b1a2a, M.DARKGLASS, 0); b.sphere(0.13, 12, 8, 0, 0.085, 0.14, v === 1 ? 1.3 : 0.95, 0.66, 1.9);
  if (v === 1) { paint(); for (const s of [1, -1]) { b.tri([s * 0.2, 0, 0.15], [s * 0.62, 0.05, -0.42], [s * 0.22, 0, -0.42]); b.tri([s * 0.2, 0, 0.15], [s * 0.22, 0, -0.42], [s * 0.62, 0.05, -0.42]); } }
  if (v === 2) { b.slot(0).set(0xffe4b0, M.GLOW, 2.2); for (const s of [1, -1]) for (let i = -4; i <= 4; i++) b.box(0.012, 0.05, 0.09, s * 0.292, 0.04, i * 0.14); }
  b.slot(3).set(WHITE, M.GLOW, 3.2);
  for (const s of [1, -1]) b.box(0.02, 0.022, v === 2 ? 1.4 : 0.8, s * (v === 1 ? 0.28 : v === 2 ? 0.28 : 0.205), -0.02, -0.05);
  b.sphere(0.075, 8, 6, 0, 0, v === 2 ? -0.93 : -0.6, 1.4, 0.7, 0.5);
  b.slot(0).set(0xffffff, M.GLOW, 4.5); b.box(0.09, 0.02, 0.02, 0, 0.0, v === 2 ? 0.96 : 0.68);
  const out = b.geo(); out.userData.kind = 'vehicle'; return out;
}

function buildFuture(i) {
  const w = new World(i, 'future', 4242); const rng = w.rng;
  w.entryEl = 13 * DEG;
  w.child = { pos: V3(32, GY + 9.6, 22), r: 4.6, az: -162, el: 10, glow: [0.42, 0.8, 1.0], halo: 0.8, reflGain: 1.15 };
  w.path = [
    { t: 4.72, p: [-12, GY + 29.5, 61], look: [-8, GY + 15, -14], fov: 60, focus: 55, ap: 0.35 },
    { t: 6.2, p: [-27, GY + 20, 18], look: [-5, GY + 17, -19], fov: 56, focus: 30, ap: 0.55 },
    { t: 7.45, p: [-9, GY + 15.5, 3], look: [17, GY + 8, -22], fov: 57, focus: 26, ap: 0.6 },
    { t: 8.55, p: [11, GY + 17.5, -2.5], look: [30, GY + 9, 15], fov: 55, focus: 24, ap: 0.55 },
    { t: 9.5, p: [26.2, GY + 13.2, 5.5], look: 'child', fov: 52, focus: 12.5, ap: 0.8 }
  ];
  w.pathPts = samplePath(w, i);
  const S = FUT.star; const std = new MB(); const U = w.U;
  U.uAccent.value.set(CYAN); U.uWinCol.value.set(0xffd6a0); U.uWinCol2.value.set(0x9fe8ff);

  /* ---------------- sky: blue hour with aurora curtains ---------------- */
  makeSky(w, /* glsl */`
    float el=d.y; float az=atan(d.x,d.z); vec2 hd=normalize(d.xz+1e-6);
    col=mix(vec3(.030,.085,.175), vec3(.0045,.010,.042), smoothstep(-.02,.62,el));
    col+=vec3(.135,.075,.135)*exp(-pow((el-.015)*9.,2.))*(.35+.65*pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(-.75,0.,-.65))),0.),2.));
    col+=vec3(.01,.095,.12)*exp(-pow((el+.01)*13.,2.));
    /* stars */
    for(int L=0;L<2;L++){ float sc=L==0?120.:260.; vec3 q=d*sc; vec3 c=floor(q); float h=h31(c+float(L)*11.);
      if(h>.962){ vec3 o=vec3(h31(c+1.3),h31(c+2.7),h31(c+4.1))*.6+.2; float br=pow((h-.962)/.038,3.)*(L==0?2.6:1.)+.04;
        col+=vec3(.75,.85,1.)*br*smoothstep(.25,.03,length(fract(q)-o))*smoothstep(.03,.3,el)*(.75+.25*sin(uTime*2.+h*70.)); } }
    /* aurora: three folded curtains with vertical rays */
    for(int k=0;k<3;k++){
      float fk=float(k);
      float fold=sin(az*(2.+fk)+uTime*(.16+.05*fk)+fk*2.1)*.07 + (fbm3(vec3(hd*2.6+fk*9., uTime*.08+fk))-.5)*.28;
      float base=.17+fk*.135+fold;
      float h=el-base;
      float curtain=smoothstep(-.022,.012,h)*exp(-max(h,0.)*(7.5-fk));
      float warpA=fbm3(vec3(hd*7., uTime*.22))*.11;
      vec2 hw=vec2(hd.x*cos(warpA)-hd.y*sin(warpA), hd.x*sin(warpA)+hd.y*cos(warpA));
      float rays=.28+1.25*pow(vn3(vec3(hw*(52.+fk*17.), uTime*.55+fk*3.)),2.2);
      float sheet=smoothstep(.28,.75,fbm3(vec3(hd*1.9+fk*4., uTime*.09+fk)));
      vec3 c0= k==1? vec3(.06,.80,.78) : vec3(.07,.92,.46);
      vec3 ac=mix(c0, vec3(.34,.14,.78), smoothstep(.015,.17,h)); ac=mix(ac, vec3(.75,.12,.50), smoothstep(.11,.30,h)*.7);
      col+=ac*curtain*rays*sheet*(.62-fk*.11);
    }
    /* a pale moon with a halo */
    vec3 md=normalize(vec3(.62,.50,-.6)); float mm=dot(d,md);
    float disc=smoothstep(.99905,.99918,mm);
    col=mix(col, vec3(.52,.60,.74)*(.7+.45*fbm3(d*95.)), disc*smoothstep(.99908,.9996,mm*.5+.5*dot(d,normalize(md+vec3(.028,.012,.0)))));
    col+=vec3(.10,.14,.26)*pow(max(mm,0.),220.);
    if(el<.012){ vec3 low=mix(vec3(.016,.052,.095), vec3(.004,.009,.022), smoothstep(.0,-.25,el));
      float lt=step(.985,h21(floor(vec2(az*190.9859,el*220.))))*smoothstep(-.12,-.01,el); low+=vec3(.25,.7,.9)*lt*.35;
      col=mix(col,low,smoothstep(.012,-.012,el)); }
  `);

  /* ---------------- ground: terraced circuit city ---------------- */
  const padList = [];
  const canalR = [13.5, 17.2];
  const hf = (x, z) => {
    const rr = Math.hypot(x, z);
    let y = GY;
    y += smooth(62, 90, rr) * (fbm(x * 0.06, z * 0.06, 3) * 9 - 1.5);
    const ds = Math.hypot(x - S[0], z - S[2]); if (ds > canalR[0] && ds < canalR[1]) y -= 0.55;
    return y;
  };
  terrain(w, hf, (x, z, y, c) => { c.set(0x1a2644).lerp(COL(0x24345a), fbm(x * 0.08, z * 0.08, 3)); if (Math.hypot(x, z) > 78) c.lerp(COL(0x16303c), 0.6); }, { mat: M.CITYFLOOR });
  underside(w, hf, { c1: 0x2b3b5c, c2: 0x121a2e, veins: 0.55, veinCol: 0x55e6ff });
  /* energy canal around the star */
  { const wb = new MB(); wb.set(0x0a3552, M.WATER); wb.annulus(canalR[0] - 0.15, canalR[1] + 0.15, 96, GY - 0.2, S[0], S[2]);
    const m = w.mesh(wb, 'std', { cast: false }); m.name = 'canal';
    for (const R of [canalR[0], canalR[1]]) { std.set(0xcfdcef, M.PANEL, 0.4); std.torus(R, 0.22, 120, 6, S[0], GY + 0.02, S[2]); std.set(CYAN, M.GLOW, 2.0); std.torus(R + (R < 15 ? -0.3 : 0.3), 0.05, 120, 4, S[0], GY + 0.12, S[2]); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; const A = [S[0] + Math.sin(a) * 13.2, GY + 0.15, S[2] + Math.cos(a) * 13.2], B = [S[0] + Math.sin(a) * 17.5, GY + 0.15, S[2] + Math.cos(a) * 17.5];
      std.set(0xbfd0ea, M.PANEL, 0.5); std.tube([V3(...A), V3((A[0] + B[0]) / 2, GY + 0.85, (A[2] + B[2]) / 2), V3(...B)], 0.42, 8); }
  }

  /* ---------------- the miniature star at the city's heart ---------------- */
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime },
    vertexShader: `varying vec3 vP, vN, vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vP, vN, vV; ${GLSL_NOISE}
      void main(){ vec3 n=normalize(vP); float t=uTime;
        float f=fbm3(n*2.6+vec3(0.,t*.34,t*.21)); float g=fbm3(n*6.4-vec3(t*.46,0.,t*.18)+f*2.6);
        float cells=1.-abs(vn3(n*11.+g*3.+t*.5)*2.-1.);
        float mu=clamp(dot(normalize(vN),normalize(vV)),0.,1.);
        vec3 c=mix(vec3(1.3,.22,.015), vec3(2.6,1.0,.18), smoothstep(.34,.62,g));
        c=mix(c, vec3(5.2,3.7,1.8), smoothstep(.56,.8,g)*.9);
        c+=vec3(3.5,2.6,1.3)*pow(cells,6.)*.75;
        c*=.62+.55*mu; c+=vec3(2.6,.62,.1)*pow(1.-mu,2.2);
        gl_FragColor=vec4(c*1.12,1.); }`
  });
  const star = new THREE.Mesh(new THREE.SphereGeometry(3.7, 64, 48), starMat); star.position.set(...S); w.scene.add(star);
  /* corona and prominences */
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vQ; void main(){ vQ=position.xy; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*13.; mv.z+=1.5; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; varying vec2 vQ; ${GLSL_NOISE}
      void main(){ float r=length(vQ)*13.; float a=atan(vQ.y,vQ.x); if(r>13.) discard;
        float x=max(r-3.3,0.);
        float ray=fbm2l(vec2(a*5.5+sin(uTime*.2), x*.55-uTime*.9)); float ray2=pow(vn(vec2(a*17.,x*.3-uTime*1.4)),3.);
        float gl=exp(-x*1.05)*.95+exp(-x*.34)*.2*(.35+1.4*ray)+exp(-x*.5)*ray2*.35;
        gl*=smoothstep(13.,6.,r)*smoothstep(2.4,3.6,r);
        vec3 c=mix(vec3(1.,.72,.36), vec3(1.,.30,.28), smoothstep(0.,5.,x));
        gl_FragColor=vec4(c*gl*1.35,1.); }`
  });
  { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), coronaMat); q.position.set(...S); q.frustumCulled = false; q.renderOrder = 16; w.fx.add(q); }
  /* magnetic containment rings studded with coils */
  const rings = [];
  for (const [R, tube, spd, axis, col] of [[6.1, 0.2, 0.9, [1, 0.35, 0], GOLD], [7.35, 0.24, -0.62, [0.2, 1, 0.4], CYAN], [8.7, 0.27, 0.43, [0.1, 0.3, 1], GOLD], [10.0, 0.13, -0.28, [1, -0.2, 0.7], CYAN]]) {
    const b = new MB();
    b.set(0xb9c6da, M.METAL); b.torus(R, tube, 120, 10);
    b.set(col, M.GLOW, 2.5); b.torus(R - tube - 0.03, 0.05, 120, 4); b.torus(R + tube + 0.03, 0.035, 120, 4);
    const nc = Math.round(R * 3.2);
    for (let k = 0; k < nc; k++) {
      const a = (k / nc) * TAU; b.push(); b.at(Math.sin(a) * R, 0, Math.cos(a) * R); b.ry(a);
      if (k % 4 === 0) { b.set(0x303c56, M.METAL); b.box(tube * 3.2, tube * 3.4, 0.85); b.set(col, M.GLOW, 3.2); b.box(tube * 3.3, tube * 0.7, 0.55); b.set(0xdfe8f5, M.PANEL, 0.4); b.box(tube * 3.6, tube * 3.8, 0.12, 0, 0, 0.46); b.box(tube * 3.6, tube * 3.8, 0.12, 0, 0, -0.46); }
      else { b.set(0xc88a46, M.BRASS); b.torus(tube * 1.28, tube * 0.34, 4, 4); b.push(); b.rx(Math.PI / 2); b.torus(tube * 1.45, 0.06, 14, 5); b.pop(); }
      b.pop();
    }
    const m = w.mesh(b, 'local'); m.position.set(...S); rings.push([m, V3(...axis).normalize(), spd, R]);
  }
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
  w.onUpdate((t) => {
    rings.forEach(([m, ax, spd], k) => { _qa.setFromAxisAngle(ax, t * spd + k * 1.7); _qb.setFromAxisAngle(V3(0, 1, 0), t * 0.11 * (k % 2 ? 1 : -1) + k); m.quaternion.copy(_qb).multiply(_qa); });
    star.rotation.y = t * 0.15;
  });
  /* magnetic field lines */
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU; const pts = [];
    const L = 5.2 + (k % 3) * 1.3;
    for (let j = 0; j <= 40; j++) { const th = 0.28 + (j / 40) * (Math.PI - 0.56); const R = L * Math.sin(th) ** 2 + 0.4; pts.push(V3(S[0] + Math.sin(a) * R * Math.sin(th) * 1.15, S[1] + R * Math.cos(th) * 1.35, S[2] + Math.cos(a) * R * Math.sin(th) * 1.15)); }
    energyTube(w, pts, 0.035, k % 2 ? 0xffc477 : 0x8ee8ff, { style: 0, speed: 7, freq: 0.16, gain: 0.9, seg: 5 });
  }
  /* crucible: claw pylons reaching up under the star */
  std.set(0x9fb2cf, M.PANEL, 0.8); std.cyl(10.8, 9.6, 0.9, 48, S[0], GY, S[2]); std.set(0x26314a, M.METAL); std.cyl(7.4, 6.6, 1.1, 40, S[0], GY + 0.9, S[2]);
  std.set(GOLD, M.GLOW, 2.6); std.torus(9.7, 0.12, 80, 5, S[0], GY + 0.95, S[2]); std.torus(6.7, 0.14, 72, 5, S[0], GY + 2.02, S[2]);
  std.set(0xffd27a, M.GLOW, 3.4); std.cyl(2.2, 3.4, 0.5, 32, S[0], GY + 2.0, S[2]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.26;
    const P = [[9.4, 0.8], [10.6, 3.5], [10.2, 6.6], [7.8, 8.4]].map(([R, y]) => V3(S[0] + Math.sin(a) * R, GY + y, S[2] + Math.cos(a) * R));
    std.set(0xd6e2f4, M.PANEL, 0.8); std.tube(P, (u) => 0.95 - u * 0.72, 8, true);
    std.set(CYAN, M.GLOW, 2.3); std.tube(P.map((p) => p.clone().add(V3(0, 0.32, 0))), (u) => 0.16 - u * 0.1, 5);
    std.sphere(0.34, 10, 8, P[3].x, P[3].y, P[3].z);
    energyTube(w, [P[3], V3(S[0] + Math.sin(a) * 3.9, GY + 14.2, S[2] + Math.cos(a) * 3.9)], 0.07, 0xffd08a, { style: 3, speed: 4, freq: 0.6, gain: 1.1, seg: 6 });
  }
  energyTube(w, [V3(S[0], GY + 2.4, S[2]), V3(S[0], S[1] - 3.2, S[2])], 1.15, 0xffb060, { style: 3, speed: 9, freq: 0.35, gain: 0.9, seg: 20 });
  const starLight = w.point(0xffb468, 1500, S[0], S[1], S[2], 85, 2);
  const shock = energyTube(w, Array.from({ length: 129 }, (_, k) => V3(Math.sin((k / 128) * TAU), 0, Math.cos((k / 128) * TAU))), 0.012, 0xffcf8a, { style: 3, speed: 0, gain: 1.6, seg: 5 });
  w.onUpdate((t) => {
    const k = fract(t / 2.1); const R = 4 + k * 46; shock.scale.set(R, 22, R); shock.position.set(S[0], GY + 0.35, S[2]); shock.material.uniforms.uOp.value = (1 - k) ** 2 * smooth(0, 0.08, k);
    starLight.intensity = 1350 + 240 * Math.pow(0.5 + 0.5 * Math.sin(t * TAU / 2.1), 4) + 60 * Math.sin(t * 13.7);
  });

  /* ---------------- floating crystalline towers ---------------- */
  const keep = [[S[0], S[2], 17.5], [FUT.museum[0], FUT.museum[1], 19], [FUT.gate[0], FUT.gate[1], 8.5], [FUT.fab[0], FUT.fab[1], 6.5], [FUT.lift[0], FUT.lift[1], 9]];
  const placed = [];
  const free = (x, z, rad) => keep.every(([a, c, R]) => Math.hypot(x - a, z - c) > R + rad) && placed.every((p) => Math.hypot(x - p.x, z - p.z) > p.rad + rad + 0.6) && Math.hypot(x, z) < 84;
  const towers = [];
  /* hero towers frame the composition; the rest form layered districts */
  const heroes = [[-40, 40, 21, 3.3, 1], [17, 57, 16, 2.6, 2], [-50, 6, 30, 3.8, 0], [-27, -46, 36, 4.2, 4], [4, -52, 42, 4.4, 0], [42, -40, 31, 3.9, 3], [52, -4, 24, 3.4, 1], [-62, -18, 26, 3.5, 2], [26, -62, 28, 3.2, 2], [-8, -68, 30, 3.5, 3], [-52, 30, 19, 3.0, 4], [58, 24, 18, 2.8, 0], [6, 34, 11, 2.1, 4], [-2, 19, 8, 1.7, 2], [-34, -14, 15, 2.4, 3], [8, -30, 17, 2.4, 1]];
  for (const [x, z, h, r, kind] of heroes) { if (!pathClear(w, x, z, r * 1.6, GY + h + 6, 3.5)) continue; if (!free(x, z, r * 1.2)) continue; placed.push({ x, z, rad: r * 1.25 }); towers.push({ x, z, h, r, kind }); }
  for (let n = 0; n < 900 && towers.length < 62; n++) {
    const a = rng.r() * TAU, R = rng.range(22, 80), x = Math.sin(a) * R, z = Math.cos(a) * R;
    const far = smooth(25, 75, R);
    const h = rng.range(6, 13) + far * rng.range(0, 17), r = rng.range(1.15, 1.9) + far * 0.9;
    if (!free(x, z, r * 1.25) || !pathClear(w, x, z, r * 1.7, GY + h + 6, 3.2)) continue;
    if (!sightClear(w, x, z, r * 2, GY + h + 4, 0, 40, S)) continue;
    placed.push({ x, z, rad: r * 1.25 }); towers.push({ x, z, h, r, kind: rng.int(0, 4) });
  }
  const tints = [0x41689f, 0x5a4e99, 0x2b7480, 0x8c9fc2, 0x3b6cb4, 0x7c5686, 0xaab8d8];
  const bobbers = [];
  for (const tw of towers) {
    const b = new MB(); crystalTower(b, tw.r, rng, tw.h, tw.kind, rng.pick(tints));
    const m = w.mesh(b, 'local');
    const lift = rng.range(2.4, 4.6); tw.y = GY + lift; tw.lift = lift;
    m.position.set(tw.x, tw.y, tw.z); m.rotation.y = rng.r() * TAU;
    bobbers.push([m, tw, rng.r() * TAU, rng.range(0.5, 0.9)]);
    padList.push(tw);
    /* docking pad with concentric emitters on the ground */
    const R = tw.r * 1.45, gy = hf(tw.x, tw.z);
    std.set(0x8ea3c4, M.PANEL, 0.7); std.cyl(R + 0.45, R, 0.4, 30, tw.x, gy, tw.z); std.set(0x131c30, M.METAL); std.cyl(R * 0.74, R * 0.68, 0.28, 26, tw.x, gy + 0.4, tw.z);
    const col = rng.pick([CYAN, CYAN, VIOLET, MINT]);
    std.set(col, M.GLOW, 2.2); std.torus(R * 0.86, 0.07, 44, 4, tw.x, gy + 0.45, tw.z); std.torus(R * 0.5, 0.05, 34, 4, tw.x, gy + 0.7, tw.z); std.cyl(R * 0.2, R * 0.24, 0.25, 14, tw.x, gy + 0.66, tw.z);
    tw.col = col; tw.padY = gy + 0.9;
    energyTube(w, [V3(tw.x, gy + 0.8, tw.z), V3(tw.x, tw.y + 0.3, tw.z)], R * 0.26, col, { style: 3, speed: 5, freq: 0.55, gain: 0.55, seg: 14 });
  }
  w.onUpdate((t) => { for (const [m, tw, ph, sp] of bobbers) { const dy = Math.sin(t * sp + ph) * 0.32; m.position.y = tw.y + dy; } });
  /* antigravity rings pulsing down from each tower root */
  { const ringGeo = (() => { const b = new MB(); b.set(0xffffff, M.PLAIN); b.torus(1, 0.05, 40, 4); return b.geo(); })();
    const mat = energyMat(w, CYAN, { style: 3, speed: 0, gain: 1.25 });
    const im = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), towers.length * 3);
    const c = new THREE.Color(); let n = 0; for (const tw of towers) for (let k = 0; k < 3; k++) { im.setColorAt(n++, c.set(tw.col)); }
    im.frustumCulled = false; w.fx.add(im);
    w.onUpdate((t) => { let n = 0; for (const tw of towers) for (let k = 0; k < 3; k++) { const u = fract(t * 0.75 + k / 3 + tw.x * 0.037); const R = tw.r * (0.35 + u * 1.15); const y = lerp(tw.y + 0.2, tw.padY, u); const s = R * (1 - smooth(0.85, 1, u)) * smooth(0, 0.12, u); _m4.makeScale(Math.max(s, 0.001), Math.max(s, 0.001) * 0.9, Math.max(s, 0.001)); _m4.setPosition(tw.x, y, tw.z); _m4.toArray(im.instanceMatrix.array, n++ * 16); } im.instanceMatrix.needsUpdate = true; });
    mat.dispose(); }

  /* ---------------- glowing conduits from the star into every pad ---------------- */
  {
    const trunk = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + 0.13; const pts = [];
      for (let j = 0; j <= 8; j++) { const R = 10.6 + j * 2.2; pts.push(V3(S[0] + Math.sin(a + Math.sin(j * 0.7 + k) * 0.05) * R, (R > 13 && R < 17.8 ? GY + 0.9 : GY + 0.42), S[2] + Math.cos(a + Math.sin(j * 0.7 + k) * 0.05) * R)); }
      trunk.push(pts[pts.length - 1]);
      energyTube(w, pts, 0.3, k % 2 ? 0xffb050 : 0xffd27a, { style: 0, speed: 11, freq: 0.14, gain: 1.15 });
      std.set(0x1c2942, M.METAL); std.tube(pts.map((p) => p.clone().add(V3(0, -0.28, 0))), 0.42, 6);
    }
    for (const tw of towers) {
      let best = trunk[0], bd = 1e9; for (const p of trunk) { const d = Math.hypot(p.x - tw.x, p.z - tw.z); if (d < bd) { bd = d; best = p; } }
      const mid = V3((best.x + tw.x) / 2 + rng.range(-4, 4), GY + 0.3, (best.z + tw.z) / 2 + rng.range(-4, 4));
      energyTube(w, [best, mid, V3(tw.x, GY + 0.45, tw.z)], 0.13, rng.chance(0.65) ? 0xffbc5e : 0x59e0ff, { style: 0, speed: 10, freq: 0.16, gain: 0.95, seg: 6 });
    }
    for (const [dst, col] of [[[FUT.museum[0] - 11, FUT.museum[1] - 3], 0xffbc5e], [FUT.gate, 0xc18bff], [FUT.fab, 0x59e0ff], [FUT.lift, 0x59e0ff]]) {
      const a = Math.atan2(dst[0] - S[0], dst[1] - S[2]);
      const A = V3(S[0] + Math.sin(a) * 10.5, GY + 0.5, S[2] + Math.cos(a) * 10.5), B = V3(dst[0], GY + 0.5, dst[1]);
      energyTube(w, [A, A.clone().lerp(B, 0.5).add(V3(rng.range(-3, 3), 1.2, rng.range(-3, 3))), B], 0.34, col, { style: 0, speed: 13, freq: 0.12, gain: 1.2 });
    }
  }

  /* ---------------- bridges of hard light between towers ---------------- */
  const bridges = [];
  {
    const used = new Set(); let count = 0;
    const sorted = towers.map((t, k) => k).sort((a, b) => Math.hypot(towers[a].x - S[0], towers[a].z - S[2]) - Math.hypot(towers[b].x - S[0], towers[b].z - S[2]));
    for (const a of sorted) {
      if (count >= 26) break;
      const A = towers[a];
      let best = -1, bd = 1e9; for (let b = 0; b < towers.length; b++) { if (b === a || used.has(a + '_' + b) || used.has(b + '_' + a)) continue; const d = Math.hypot(towers[b].x - A.x, towers[b].z - A.z); if (d > 9 && d < bd) { bd = d; best = b; } }
      if (best < 0 || bd > 26) continue;
      const B = towers[best]; used.add(a + '_' + best);
      const ya = A.y + A.h * rng.range(0.26, 0.46), yb = B.y + B.h * rng.range(0.26, 0.46);
      const P0 = V3(A.x, ya, A.z), P1 = V3(B.x, yb, B.z), midP = P0.clone().lerp(P1, 0.5).add(V3(0, 3.2 + bd * 0.2, 0));
      const curve = new THREE.QuadraticBezierCurve3(P0, midP, P1); const pts = curve.getPoints(36);
      let ok = true; for (const p of pts) for (const q of w.pathPts) if (p.distanceTo(q) < 3) ok = false;
      for (const p of pts) if (Math.hypot(p.x - FUT.fab[0], p.z - FUT.fab[1]) < 9.5 || Math.hypot(p.x - FUT.gate[0], p.z - FUT.gate[1]) < 7) ok = false;
      if (!sightClear(w, midP.x, midP.z, 5, midP.y, 70, 112, [FUT.fab[0], GY + 10, FUT.fab[1]])) ok = false;
      if (!ok) continue;
      const rb = new MB(); const left = [], right = []; const side = P1.clone().sub(P0).cross(V3(0, 1, 0)).normalize().multiplyScalar(1.05);
      for (const p of pts) { left.push([p.x + side.x, p.y, p.z + side.z]); right.push([p.x - side.x, p.y, p.z - side.z]); }
      rb.grid([left, right]);
      const col = [0xffc25a, 0x53dcff, 0xb493ff, 0x62ffd0, 0xffc25a][count % 5];
      const mesh = new THREE.Mesh(rb.geo(), energyMat(w, col, { style: 1, gain: 1.15 })); mesh.renderOrder = 15; w.fx.add(mesh);
      for (const s of [left, right]) { energyTube(w, s.map((p) => V3(p[0], p[1] + 0.05, p[2])), 0.1, col, { style: 0, speed: 9, freq: 0.2, gain: 1.35, seg: 6 }); energyTube(w, s.map((p) => V3(p[0], p[1] + 0.72, p[2])), 0.04, col, { style: 3, speed: 5, freq: 0.5, gain: 1.5, seg: 4 }); }
      for (let q = 3; q < left.length - 2; q += 3) for (const s of [left, right]) energyTube(w, [V3(s[q][0], s[q][1], s[q][2]), V3(s[q][0], s[q][1] + 0.72, s[q][2])], 0.032, col, { style: 3, speed: 0, gain: 1.5, seg: 4 });
      bridges.push(new Lane(pts.map((p) => p.clone().add(V3(0, 0.06, 0)))));
      count++;
    }
  }

  /* ---------------- ring habitat arching across the sky ---------------- */
  {
    const b = new MB(); const R = 80, cz = -36, cy = GY - 6;
    const A = (th, rr, z) => [Math.cos(th) * rr, cy + Math.sin(th) * rr, cz + z + Math.sin(th) * 6];
    const a0 = 0.15, a1 = Math.PI - 0.15, N = 150;
    const section = [[R - 1.5, -2.8], [R - 0.2, -3.6], [R + 1.2, -2.6], [R + 1.5, 0], [R + 1.2, 2.6], [R - 0.2, 3.6], [R - 1.5, 2.8], [R - 1.5, -2.8]];
    const rows = section.map(([rr, z]) => Array.from({ length: N + 1 }, (_, k) => A(lerp(a0, a1, k / N), rr, z)));
    b.set(0x56688f, M.PANEL, 0.9); b.grid(rows.slice(0, 7), false, true); b.set(0x34456a, M.PANEL, 0.6); b.grid(rows.slice(6), false, true);
    for (let k = 0; k < N; k++) {
      const th = lerp(a0, a1, (k + 0.5) / N);
      b.set(k % 6 === 0 ? 0xffd8a0 : 0xa9ecff, M.GLOW, k % 6 === 0 ? 2.4 : 1.45);
      for (const z of [-2.1, -0.7, 0.7, 2.1]) if (hash2i(k, Math.round(z * 10)) > 0.22) b.beam(A(th - 0.004, R - 1.62, z), A(th + 0.004, R - 1.62, z), 0.5, 0.12);
      if (k % 10 === 0) { b.set(0x9fb0d4, M.PANEL, 0.7); for (let j = 0; j < 6; j++) b.beam(A(th, section[j][0] * 1.0 + 0.1, section[j][1] * 1.12), A(th, section[j + 1][0] + 0.1, section[j + 1][1] * 1.12), 0.55); b.beam(A(th, R - 1.65, -3.1), A(th, R - 1.65, 3.1), 0.45); }
      if (k % 25 === 12) { const p = A(th, R + 2.6, 0); b.set(0xcbd8ee, M.PANEL, 0.8); b.sphere(1.7, 14, 10, p[0], p[1], p[2], 1, 1, 1.5); b.set(CYAN, M.GLOW, 2.4); b.torus(2.2, 0.14, 30, 4, p[0], p[1], p[2]); b.set(0xffffff, M.GLOW, 3); b.rod(p, A(th, R + 7, 0), 0.09, 0.02, 4); }
    }
    w.mesh(b, 'std', { cast: false, receive: false });
    for (const [rr, z, col] of [[R - 1.6, -3.2, 0x66e6ff], [R - 1.6, 3.2, 0x66e6ff], [R + 1.75, 0, 0xffc476]]) energyTube(w, Array.from({ length: 120 }, (_, k) => V3(...A(lerp(a0, a1, k / 119), rr, z))), 0.16, col, { style: 0, speed: 16, freq: 0.07, gain: 1.15, seg: 5 });
  }

  /* ---------------- space elevator tether and climbers ---------------- */
  {
    const [lx, lz] = FUT.lift; const gy = hf(lx, lz); const top = 74;
    std.set(0xaebfda, M.PANEL, 0.8); std.cyl(7.5, 6.2, 1.6, 8, lx, gy, lz); std.cyl(4.8, 2.6, 4.2, 8, lx, gy + 1.6, lz); std.set(0x26334f, M.METAL); std.cyl(2.2, 1.1, 4.5, 12, lx, gy + 5.8, lz);
    std.set(CYAN, M.GLOW, 2.2); std.torus(6.9, 0.12, 56, 4, lx, gy + 1.65, lz); std.torus(3.0, 0.11, 40, 4, lx, gy + 5.85, lz); std.torus(1.5, 0.1, 30, 4, lx, gy + 10.3, lz);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; std.set(0xd9e6f8, M.PANEL, 0.8); std.tube([V3(lx + Math.sin(a) * 9, gy, lz + Math.cos(a) * 9), V3(lx + Math.sin(a) * 4, gy + 7, lz + Math.cos(a) * 4), V3(lx + Math.sin(a) * 0.8, gy + 13, lz + Math.cos(a) * 0.8)], (u) => 0.55 - u * 0.4, 7, true); }
    std.set(0xbcd8ff, M.METAL, 0); std.cyl(0.3, 0.14, top - (gy + 10), 8, lx, gy + 10, lz);
    for (const off of [-0.55, 0.55]) energyTube(w, [V3(lx + off, gy + 10, lz), V3(lx + off * 0.2, top + 3, lz)], 0.09, 0x86e9ff, { style: 0, speed: 20, freq: 0.05, gain: 1.3, seg: 6 });
    energyTube(w, [V3(lx, gy + 10, lz), V3(lx, top + 3, lz)], 1.0, 0x3b9dff, { style: 3, speed: 8, freq: 0.1, gain: 0.34, seg: 12 });
    const climbers = [];
    for (let k = 0; k < 4; k++) {
      const b = new MB(); b.set(0xdbe6f7, M.PANEL, 0.7); b.lathe([[0.5, -1.15], [1.25, -0.55], [1.35, 0.25], [0.8, 1.05], [0.35, 1.25]], 18, { shape: (a) => 1 + 0.07 * Math.cos(a * 6) }); b.set(0xffd9a4, M.GLOW, 2.6); b.torus(1.32, 0.09, 36, 5, 0, -0.2, 0); b.torus(1.05, 0.07, 30, 4, 0, 0.7, 0); b.set(CYAN, M.GLOW, 3.4); b.torus(1.95, 0.075, 44, 4, 0, 0.05, 0);
      for (let j = 0; j < 4; j++) { const a = (j / 4) * TAU; b.set(0x8294b3, M.METAL); b.beam([Math.sin(a) * 1.2, 0.05, Math.cos(a) * 1.2], [Math.sin(a) * 1.95, 0.05, Math.cos(a) * 1.95], 0.13); }
      const m = w.mesh(b, 'local', { cast: false }); climbers.push(m);
    }
    w.onUpdate((t) => climbers.forEach((m, k) => { const y = gy + 11 + mod(t * 4.6 + k * 15.5, top - gy - 13); m.position.set(lx, y, lz); m.rotation.y = t * (k % 2 ? 0.8 : -0.8); m.scale.setScalar(smooth(top - 1, top - 14, y) * 0.9 + 0.1); }));
  }

  /* ---------------- matter fabrication: a spire assembling itself ---------------- */
  {
    const [fx, fz] = FUT.fab; const gy = hf(fx, fz); const H = 15;
    std.set(0x93a8c8, M.PANEL, 0.8); std.cyl(5.2, 4.6, 0.55, 40, fx, gy, fz); std.set(CYAN, M.GLOW, 2.4); std.torus(4.3, 0.1, 60, 4, fx, gy + 0.6, fz); std.torus(2.9, 0.07, 48, 4, fx, gy + 0.6, fz);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; std.set(0xd9e4f6, M.PANEL, 0.8); std.tube([V3(fx + Math.sin(a) * 4.9, gy + 0.4, fz + Math.cos(a) * 4.9), V3(fx + Math.sin(a) * 5.4, gy + 2.2, fz + Math.cos(a) * 5.4), V3(fx + Math.sin(a) * 4.2, gy + 3.2, fz + Math.cos(a) * 4.2)], (u) => 0.34 - u * 0.2, 6, true); std.set(0xaef4ff, M.GLOW, 3.5); std.sphere(0.2, 8, 6, fx + Math.sin(a) * 4.2, gy + 3.25, fz + Math.cos(a) * 4.2); }
    const radius = (u) => 2.4 * (1 - u * 0.62) * (1 + 0.22 * Math.sin(u * 11)) + 0.12;
    const mk = () => { const b = new MB(); b.set(0xbfe6ff, M.CRYSTAL, 1); const rows = []; for (let j = 0; j <= 60; j++) { const u = j / 60; rows.push([radius(u), gy + 0.55 + u * H]); } b.lathe(rows, 36, { x: fx, z: fz, shape: (a) => 1 + 0.16 * Math.cos(a * 5), twist: (y) => (y - gy) * 0.1 }); b.set(ICE, M.GLOW, 2); for (let k = 1; k < 7; k++) b.torus(radius(k / 7) * 1.3, 0.05, 40, 4, fx, gy + 0.55 + (k / 7) * H, fz); return b.geo(); };
    const clipMat = uberMat(U, { clip: true, side: THREE.DoubleSide });
    const solid = new THREE.Mesh(mk(), clipMat); solid.receiveShadow = true; w.scene.add(solid);
    const ghost = new THREE.Mesh(mk(), new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uClipY: U.uClipY }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aData; varying vec2 vU; varying vec3 vP; void main(){ vU=aData.xy; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uTime, uClipY; varying vec2 vU; varying vec3 vP; ${GLSL_NOISE}
        void main(){ if(vP.y<=uClipY) discard; float h=vP.y-uClipY;
          vec2 g=vec2(vU.x*1.05, vP.y*1.15); vec2 f=abs(fract(g)-.5); float wire=smoothstep(.41,.5,max(f.x,f.y));
          float vox=step(.80-.28*exp(-h*1.4), h31(floor(vP*3.4)+floor(uTime*9.)))*exp(-h*.75);
          float a=wire*.95*(.5+.5*sin(vP.y*3.-uTime*7.)*.6+.4) + vox*1.8 + .05;
          gl_FragColor=vec4(vec3(.30,.88,1.)*a,1.); }`
    })); ghost.renderOrder = 17; w.fx.add(ghost);
    const buildY = (t) => gy + 0.55 + H * lerp(0.16, 0.9, smooth(5.0, 10.6, t));
    w.onUpdate((t) => { U.uClipY.value = buildY(t); });
    const scanRing = energyTube(w, Array.from({ length: 65 }, (_, k) => V3(Math.sin((k / 64) * TAU), 0, Math.cos((k / 64) * TAU))), 0.03, 0xbdf6ff, { style: 3, speed: 0, gain: 1.4, seg: 5 });
    const drones = [];
    for (let k = 0; k < 5; k++) {
      const b = new MB(); b.set(0xe4eefc, M.PANEL, 0.6); b.sphere(0.34, 12, 9, 0, 0, 0, 1, 0.6, 1); b.set(CYAN, M.GLOW, 3.2); b.torus(0.46, 0.04, 22, 4); b.set(0xffffff, M.GLOW, 4); b.sphere(0.09, 6, 5, 0, -0.2, 0);
      const m = w.mesh(b, 'local', { cast: false });
      const beam = energyTube(w, [V3(0, 0, 0), V3(0, 0, 1)], 0.045, 0x9df0ff, { style: 3, speed: 14, freq: 1.4, gain: 2.2, seg: 5 }); drones.push([m, beam]);
    }
    w.onUpdate((t) => {
      const y = buildY(t); const u = (y - gy - 0.55) / H; const R = radius(u) * 1.25;
      scanRing.position.set(fx, y, fz); scanRing.scale.set(R * 1.18, 1, R * 1.18);
      drones.forEach(([m, beam], k) => {
        const a = t * 1.5 + (k / 5) * TAU; const dr = R + 2.4; m.position.set(fx + Math.sin(a) * dr, y + 0.8 + Math.sin(t * 3 + k) * 0.35, fz + Math.cos(a) * dr);
        const ta = a + Math.sin(t * 7 + k * 2) * 0.5; const tgt = V3(fx + Math.sin(ta) * R * 0.85, y + 0.02, fz + Math.cos(ta) * R * 0.85);
        const d = tgt.clone().sub(m.position); beam.position.copy(m.position); beam.quaternion.setFromUnitVectors(V3(0, 0, 1), d.clone().normalize()); beam.scale.set(1, 1, d.length());
      });
    });
    /* streams of luminous matter converging on the build front */
    particles(w, rng, 1300, (n, r) => [[r.r(), r.r() * TAU, r.r() * TAU, r.range(0.45, 0.95)], [r.range(4.5, 9), r.range(-2.5, 3.5), r.range(0.026, 0.062), r.r()], [fx, gy, fz, H]], `
      float k=fract(uTime*a0.w+a0.x); float e=k*k*(3.-2.*k);
      float u=clamp((uClipY-a2.y-.55)/a2.w,0.,1.); float R=(2.4*(1.-u*.62)*(1.+.22*sin(u*11.))+.12)*1.05;
      float ta=a0.y+(uClipY-a2.y)*.1;
      vec3 tgt=vec3(a2.x+sin(ta)*R, uClipY+(a1.w-.5)*.35, a2.z+cos(ta)*R);
      float sa=a0.z+uTime*.9+k*2.4;
      vec3 src=vec3(a2.x+sin(sa)*a1.x, uClipY+a1.y, a2.z+cos(sa)*a1.x);
      pos=mix(src,tgt,e)+vec3(0.,sin(k*3.14159)*1.4,0.);
      size=a1.z*(1.+(1.-e)*.4);
      col=vec4(mix(vec3(.2,.7,1.),vec3(1.25,1.05,.75),e*e)*(.62+.9*e*e), smoothstep(0.,.12,k)*(1.-smoothstep(.94,1.,k)));
    `, { uniforms: { uClipY: U.uClipY } });
    const pm = w.fx.children[w.fx.children.length - 1].material; pm.vertexShader = pm.vertexShader.replace('uniform float uTime, uPix;', 'uniform float uTime, uPix, uClipY;');
    const fl = w.point(0x6fe4ff, 70, fx, gy + 10, fz, 22, 2); w.onUpdate((t) => { fl.position.y = buildY(t) + 1.4; fl.intensity = 62 + 30 * vnoise(t * 17, 1); });
  }

  /* ---------------- teleport gate ---------------- */
  const gateFacing = Math.atan2(-19, 34);
  const gateGlows = new Glows(w, 40);
  {
    const [gx, gz] = FUT.gate; const gy = hf(gx, gz); const R = 4.7; const cy = gy + 1.3 + R;
    const fwd = V3(Math.sin(gateFacing), 0, Math.cos(gateFacing)), side = V3(fwd.z, 0, -fwd.x);
    std.set(0x93a8c8, M.PANEL, 0.8); std.cyl(7.6, 6.8, 0.65, 44, gx, gy, gz); std.set(0x1a2438, M.METAL); std.cyl(5.6, 5.4, 0.55, 40, gx, gy + 0.65, gz); std.set(VIOLET, M.GLOW, 2.2); std.torus(6.6, 0.09, 72, 4, gx, gy + 0.7, gz); std.torus(5.3, 0.07, 64, 4, gx, gy + 1.22, gz);
    const gb = new MB(); gb.push(); gb.rx(Math.PI / 2); gb.set(0xdbe5f7, M.PANEL, 0.8); gb.torus(R + 0.55, 0.55, 96, 12); gb.set(0x252e47, M.METAL); gb.torus(R + 1.3, 0.22, 96, 8); gb.set(0xc89bff, M.GLOW, 3.4); gb.torus(R + 0.02, 0.12, 96, 6); gb.torus(R + 1.62, 0.055, 96, 4); gb.pop();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; gb.push(); gb.rz(a); gb.set(0x8798bb, M.METAL); gb.box(0.55, 0.95, 1.5, 0, R + 0.95, 0); gb.set(k % 2 ? 0x78e8ff : 0xd5a6ff, M.GLOW, 3.4); gb.box(0.18, 0.5, 1.56, 0, R + 0.95, 0); gb.pop(); }
    const gm = w.mesh(gb, 'local'); gm.position.set(gx, cy, gz); gm.rotation.y = gateFacing;
    for (const s of [1, -1]) { const base = V3(gx, gy + 0.6, gz).addScaledVector(side, s * (R + 1.9)); std.set(0xcfdcf2, M.PANEL, 0.8); std.tube([base, base.clone().add(V3(0, 4, 0)).addScaledVector(side, s * 0.4), V3(gx, cy + 1.4, gz).addScaledVector(side, s * (R + 1.3))], (u) => 0.75 - u * 0.45, 8, true); }
    const portal = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uFlash: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vQ; void main(){ vQ=position.xy/${R.toFixed(2)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uTime, uFlash; varying vec2 vQ; ${GLSL_NOISE}
        void main(){ float r=length(vQ); float a=atan(vQ.y,vQ.x);
          float sw=fbm2l(vec2(a*2.2+r*5.5-uTime*1.7, r*5.-uTime*.9)); float sw2=fbm2l(vec2(a*4.-r*7.+uTime*2.3, r*3.));
          float rings=pow(.5+.5*sin(r*26.-uTime*8.+sw*5.),5.);
          vec3 c=mix(vec3(.18,.05,.62), vec3(.12,.62,1.1), smoothstep(.34,.72,sw));
          c+=vec3(.8,.62,1.3)*rings*sw2*.9 + vec3(1.4,1.25,1.9)*pow(max(1.-r*1.55,0.),2.) + vec3(.7,.5,1.2)*smoothstep(.78,1.,r);
          c+=vec3(2.0,1.7,2.8)*uFlash*(1.-r*.75);
          gl_FragColor=vec4(c*(.75+.25*sw2)*(.27+.42*uFlash),1.); }`
    })); portal.position.set(gx, cy, gz); portal.rotation.y = gateFacing; portal.renderOrder = 14; w.fx.add(portal);
    const flashLight = w.point(0xb48cff, 220, gx + fwd.x * 3, gy + 4, gz + fwd.z * 3, 30, 2);
    /* travellers step out with a flash and walk away */
    const travellers = new Troupe(w, personGeo('future'), 14);
    const period = 1.35;
    const halo = gateGlows.add(gx, cy, gz, 7.0, 0x8c5cff, 0.13);
    const bursts = []; for (let k = 0; k < 14; k++) bursts.push(gateGlows.add(0, -90, 0, 1.4, 0xd8c8ff, 2.2));
    for (let k = 0; k < 14; k++) {
      travellers.add({ mode: 0, phase: k, speed: 7, c1: rng.pick([0xe8eefc, 0x2a3660, 0x6a2f86, 0x18607a]), c2: 0x28304a, c3: rng.pick([CYAN, MAGENTA, GOLD, MINT]), s: 1.12,
        move: (t, o) => {
          const life = period * 5; const tt = t + k * period * 5 / 14 * 1.0; const age = mod(tt, life);
          const lane = (k % 5) - 2; const d = 0.8 + age * 1.35; const sp = lane * 0.55 * (1 + age * 0.5);
          o.x = gx + fwd.x * d + side.x * sp; o.z = gz + fwd.z * d + side.z * sp; o.y = d < 5.6 ? gy + 1.2 : d < 7.4 ? gy + 0.65 : gy + 0.02;
          o.yaw = gateFacing + lane * 0.2; o.s = 1.12 * smooth(0, 0.35, age) * (1 - smooth(life - 0.4, life, age));
          const f = Math.exp(-age * 5.5);
          gateGlows.pos(bursts[k], gx + fwd.x * 0.9 + side.x * lane * 0.55, gy + 1.9, gz + fwd.z * 0.9 + side.z * lane * 0.55); gateGlows.size(bursts[k], 0.2 + 3.4 * f);
        } });
    }
    w.onUpdate((t) => {
      const age = mod(t, period * 5 / 14 * 2); const f = Math.exp(-mod(t + 0.1, 1.55) * 6);
      portal.material.uniforms.uFlash.value = f; flashLight.intensity = 110 + 330 * f; gateGlows.size(halo, 6.5 + 3.5 * f); gateGlows.touch(false, true);
    });
    particles(w, rng, 500, (n, r) => [[r.r() * TAU, r.range(0.1, 1), r.r(), r.range(0.5, 1.3)], [gx, cy, gz, R], [fwd.x, fwd.z, r.range(0.04, 0.1), 0]], `
      float k=fract(uTime*a0.w*.6+a0.z); float rr=a0.y*a1.w*(1.-k*.4); float an=a0.x+uTime*2.2*(1.4-a0.y)+k*4.;
      vec3 sd=vec3(a2.y,0.,-a2.x);
      pos=a1.xyz+sd*cos(an)*rr+vec3(0.,sin(an)*rr,0.)+vec3(a2.x,0.,a2.y)*(1.-k)*3.4;
      size=a2.z*k+.02; col=vec4(vec3(.65,.5,1.4)*2.2, smoothstep(0.,.2,k)*(1.-smoothstep(.85,1.,k)));`);
  }

  /* ---------------- museum plaza and the ancestor globe ---------------- */
  const Q = w.child.pos, qr = w.child.r;
  const appr = dirFromAzEl(w.child.az * DEG, w.child.el * DEG);
  const behind = Math.atan2(-appr.x, -appr.z);
  {
    const gy = hf(Q.x, Q.z);
    std.set(0xc9d6ec, M.MARBLE); std.cyl(16.4, 15.8, 0.34, 72, Q.x, gy, Q.z);
    for (const [R, c, e] of [[16.0, CYAN, 1.6], [12.2, GOLD, 1.4], [9.3, CYAN, 1.2]]) { std.set(c, M.GLOW, e); std.torus(R, 0.06, 140, 4, Q.x, gy + 0.37, Q.z); }
    std.set(0x243354, M.MARBLE); std.annulus(9.45, 12.05, 96, gy + 0.355, Q.x, Q.z); std.annulus(5.1, 6.8, 80, gy + 0.356, Q.x, Q.z);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; std.set(0x6fd8ff, M.GLOW, 0.9); std.beam([Q.x + Math.sin(a) * 6.9, gy + 0.37, Q.z + Math.cos(a) * 6.9], [Q.x + Math.sin(a) * 9.2, gy + 0.37, Q.z + Math.cos(a) * 9.2], 0.045, 0.03); }
    /* emitter dais beneath the floating globe */
    std.set(0xdce6f8, M.PANEL, 0.7); std.cyl(4.9, 4.4, 0.55, 48, Q.x, gy + 0.34, Q.z); std.set(0x18233d, M.METAL); std.cyl(3.6, 3.2, 0.6, 40, Q.x, gy + 0.89, Q.z); std.set(0x86e9ff, M.GLOW, 2.6); std.torus(3.3, 0.12, 64, 5, Q.x, gy + 1.5, Q.z); std.torus(2.0, 0.09, 48, 4, Q.x, gy + 1.52, Q.z); std.set(0xdff8ff, M.GLOW, 2.2); std.cyl(1.0, 1.1, 0.12, 24, Q.x, gy + 1.45, Q.z);
    energyTube(w, [V3(Q.x, gy + 1.5, Q.z), V3(Q.x, Q.y - qr * 1.02, Q.z)], 2.0, 0x4fc8ff, { style: 3, speed: 6, freq: 0.8, gain: 0.55, seg: 24 });
    /* museum: a crescent of swept crystal colonnade behind the globe */
    for (let k = -8; k <= 8; k++) {
      const a = behind + k * 0.145; const R = 14.6;
      const x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R; const inX = -Math.sin(a), inZ = -Math.cos(a);
      const H = 10.5 - Math.abs(k) * 0.42;
      std.set(0xdbe6fa, M.MARBLE); std.tube([V3(x - inX * 1.4, gy, z - inZ * 1.4), V3(x - inX * 1.9, gy + H * 0.55, z - inZ * 1.9), V3(x - inX * 0.5, gy + H * 0.92, z - inZ * 0.5), V3(x + inX * 2.4, gy + H, z + inZ * 2.4)], (u) => 0.48 - u * 0.3, 8, true);
      std.set(0x8fecff, M.GLOW, 1.8); std.tube([V3(x - inX * 0.98, gy + 0.4, z - inZ * 0.98), V3(x - inX * 1.48, gy + H * 0.55, z - inZ * 1.48), V3(x - inX * 0.2, gy + H * 0.88, z - inZ * 0.2), V3(x + inX * 2.3, gy + H - 0.2, z + inZ * 2.3)], 0.05, 4);
      if (k < 8) {
        const a2 = behind + (k + 1) * 0.145; const H2 = 10.5 - Math.abs(k + 1) * 0.42;
        std.set(0xbcd2f2, M.MARBLE); for (const yy of [0.34, 0.66]) std.beam([x - inX * 1.75, gy + H * yy, z - inZ * 1.75], [Q.x + Math.sin(a2) * (R + 1.75), gy + H2 * yy, Q.z + Math.cos(a2) * (R + 1.75)], 0.22, 0.9);
        std.set(0x2d5a86, M.CRYSTAL, 0.4);
        const p0 = [x - inX * 2.2, gy + 0.3, z - inZ * 2.2], p1 = [Q.x + Math.sin(a2) * (R + 2.2), gy + 0.3, Q.z + Math.cos(a2) * (R + 2.2)];
        std.quad(p1, p0, [p0[0], gy + H * 0.62, p0[2]], [p1[0], gy + H2 * 0.62, p1[2]]);
        std.set(0xffdcae, M.GLOW, 1.2); for (let j = 0; j < 3; j++) std.beam([p0[0] + inX * 0.04, gy + 1.0 + j * 1.5, p0[2] + inZ * 0.04], [p1[0] + inX * 0.04, gy + 1.0 + j * 1.5, p1[2] + inZ * 0.04], 0.07, 0.03);
      }
    }
    std.set(GOLD, M.GLOW, 1.8); std.torus(12.9, 0.1, 90, 4, Q.x, gy + 9.0, Q.z, behind - 0.95, behind + 0.95);
    /* exhibit plinths with holograms of ancestral artefacts */
    const exMat = holoMat(w, 0x62e0ff, { kind: 0, gain: 1.35 }), exMat2 = holoMat(w, 0xffc36e, { kind: 0, gain: 1.3 }), panMat = holoMat(w, 0x7fe6ff, { kind: 2, gain: 0.85 }), dialMat = holoMat(w, 0xffc878, { kind: 1, gain: 1.0 });
    const exGeos = [new THREE.IcosahedronGeometry(0.75, 1), new THREE.TorusKnotGeometry(0.46, 0.16, 90, 10), new THREE.ConeGeometry(0.62, 1.25, 4), new THREE.CylinderGeometry(0.18, 0.5, 1.4, 12, 6, true), new THREE.TorusGeometry(0.6, 0.18, 12, 32), new THREE.SphereGeometry(0.66, 20, 14)];
    const spins = [];
    for (let k = 0; k < 8; k++) {
      const a = behind + (k - 3.5) * 0.5 + (k >= 4 ? 0.2 : -0.2); const R = 10.9; const x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R;
      std.set(0xeaf2ff, M.MARBLE); std.cyl(0.7, 0.55, 0.85, 20, x, gy + 0.34, z); std.set(k % 2 ? GOLD : CYAN, M.GLOW, 2.2); std.torus(0.6, 0.05, 28, 4, x, gy + 1.22, z);
      const m = new THREE.Mesh(exGeos[k % exGeos.length], k % 2 ? exMat2 : exMat); m.position.set(x, gy + 2.35, z); m.renderOrder = 15; w.fx.add(m); spins.push([m, k]);
      const pan = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), panMat); pan.position.set(Q.x + Math.sin(a + 0.16) * (R - 0.5), gy + 2.0, Q.z + Math.cos(a + 0.16) * (R - 0.5)); pan.lookAt(Q.x, gy + 2.0, Q.z); pan.renderOrder = 15; w.fx.add(pan);
    }
    for (const [dx, dz, y, s] of [[-12.5, -1.5, 6.5, 4.2], [3.5, -12.8, 7.2, 3.2]]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(s, s), dialMat); d.position.set(Q.x + dx, gy + y, Q.z + dz); d.lookAt(Q.x, gy + y, Q.z); d.renderOrder = 15; w.fx.add(d); }
    w.onUpdate((t) => { for (const [m, k] of spins) { m.rotation.set(t * 0.4 + k, t * 0.7 + k * 2, 0); m.position.y = gy + 2.35 + Math.sin(t * 1.4 + k) * 0.14; } });
    /* containment field: three precessing light rings that never cross the approach axis */
    const uA = V3(0, 1, 0).cross(appr).normalize(), vA = appr.clone().cross(uA).normalize();
    const crings = [];
    for (const [R, beta, spd, ph, col] of [[qr * 1.27, 0.62, 1.15, 0, CYAN], [qr * 1.42, 0.78, -0.82, 2.1, VIOLET], [qr * 1.58, 0.5, 0.6, 4.2, CYAN]]) {
      const b = new MB(); b.set(0xcfe0f6, M.METAL); b.torus(R, 0.075, 128, 8); b.set(col, M.GLOW, 3.6); b.torus(R, 0.036, 128, 5, 0, 0.09, 0); b.torus(R, 0.036, 128, 5, 0, -0.09, 0);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.push(); b.at(Math.sin(a) * R, 0, Math.cos(a) * R); b.ry(a); b.set(0xeef5ff, M.PANEL, 0.4); b.box(0.28, 0.3, 0.55); b.set(0xffffff, M.GLOW, 3); b.box(0.3, 0.07, 0.3); b.pop(); }
      const m = w.mesh(b, 'local', { cast: false }); m.position.copy(Q); crings.push([m, beta, spd, ph]);
      const hz = energyTube(w, Array.from({ length: 129 }, (_, k) => V3(Math.sin((k / 128) * TAU) * R, 0, Math.cos((k / 128) * TAU) * R)), 0.2, col, { style: 0, speed: 9, freq: 0.14, gain: 0.7, seg: 6 }); hz.position.copy(Q); crings[crings.length - 1].push(hz);
    }
    const n = V3();
    w.onUpdate((t) => {
      for (const [m, beta, spd, ph, hz] of crings) {
        n.copy(appr).multiplyScalar(Math.cos(beta)).addScaledVector(uA, Math.sin(beta) * Math.cos(t * spd + ph)).addScaledVector(vA, Math.sin(beta) * Math.sin(t * spd + ph));
        m.quaternion.setFromUnitVectors(V3(0, 1, 0), n.normalize()); hz.quaternion.copy(m.quaternion);
      }
    });
    /* scanning beams from four pylons, plus a latitude scan sweeping over the globe */
    const scanners = [];
    for (let k = 0; k < 4; k++) {
      const a = behind + [0.75, -0.75, 2.2, -2.2][k]; const R = 8.1; const x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R;
      std.set(0xd3dff3, M.PANEL, 0.7); std.tube([V3(x, gy + 0.3, z), V3(x + (x - Q.x) * 0.06, gy + 2.4, z + (z - Q.z) * 0.06), V3(x, gy + 3.9, z)], (u) => 0.34 - u * 0.2, 8, true); std.set(0x9df2ff, M.GLOW, 3.4); std.sphere(0.24, 10, 8, x, gy + 4.05, z);
      const fan = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28, 1, true), new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uOp: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vU; varying vec3 vN, vV; void main(){ vU=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform float uTime, uOp; varying vec2 vU; varying vec3 vN,vV; void main(){ float nd=abs(dot(normalize(vN),normalize(vV))); float lines=.62+.38*sin(vU.x*75.+uTime*3.); float sweep=pow(.5+.5*sin(vU.y*11.+uTime*9.),9.); float ray=smoothstep(.07,0.,abs(fract(vU.x*9.+uTime*.11)-.5)); float a=(.2+pow(nd,1.2)*(.28+.4*vU.y))*lines + sweep*.55 + ray*.5 + smoothstep(.06,0.,vU.y)*1.9; gl_FragColor=vec4(vec3(.16,.92,1.)*a*uOp*.92,1.); }`
      }));
      fan.renderOrder = 15; w.fx.add(fan); scanners.push([fan, V3(x, gy + 4.05, z), k]);
    }
    const lat = energyTube(w, Array.from({ length: 97 }, (_, k) => V3(Math.sin((k / 96) * TAU), 0, Math.cos((k / 96) * TAU))), 0.011, 0xa8f6ff, { style: 3, speed: 0, gain: 2.0, seg: 5 });
    const down = V3(0, -1, 0);
    w.onUpdate((t) => {
      for (const [fan, src, k] of scanners) {
        const tgt = Q.clone().add(V3(Math.sin(t * 1.3 + k * 1.6) * qr * 0.55, Math.sin(t * 1.9 + k * 2.4) * qr * 0.7, Math.cos(t * 1.1 + k) * qr * 0.55));
        const d = tgt.sub(src); const len = d.length() - qr * 0.8; d.normalize();
        fan.quaternion.setFromUnitVectors(down, d); fan.position.copy(src).addScaledVector(d, len / 2); fan.scale.set(1.35, len, 1.35);
      }
      const y = Math.sin(t * 2.1) * qr * 0.86; const rr = Math.sqrt(qr * qr - y * y) * 1.025; lat.position.set(Q.x, Q.y + y, Q.z); lat.scale.set(rr, rr * 0.55, rr);
    });
    /* containment fx fade out as the observer closes in, so nothing pops at the pane */
    const baseOps = [...crings.map((c) => [c[4], 1]), [lat, 1]];
    w.camUpdate = (cam) => {
      const f = smooth(1.25, 2.6, cam.position.distanceTo(Q) / qr);
      for (const [m] of baseOps) m.material.uniforms.uOp.value = f;
      for (const [fan] of scanners) fan.material.uniforms.uOp.value = f;
    };
    const ml = w.point(0x6fd8ff, 130, Q.x - appr.x * -5.5, Q.y + 1, Q.z - appr.z * -5.5, 26, 2);
  }

  /* ---------------- low organic buildings and glowing gardens fill the floor ---------------- */
  {
    const pods = [[], [], [], [], []]; const trees = [], bush = [];
    const spots = [];
    const clearOf = (x, z, rad) => keep.every(([a, c, R]) => Math.hypot(x - a, z - c) > R + rad * 0.7) && towers.every((p) => Math.hypot(x - p.x, z - p.z) > p.r * 1.75 + rad) && spots.every((p) => Math.hypot(x - p.x, z - p.z) > p.rad + rad);
    for (let n = 0; n < 5200 && spots.length < 330; n++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 84, x = Math.sin(a) * R, z = Math.cos(a) * R;
      const s = rng.range(0.7, 1.45); const rad = 1.55 * s;
      const v = rng.int(0, 4); const top = hf(x, z) + 3.4 * s;
      if (!clearOf(x, z, rad) || !pathClear(w, x, z, rad, top, 2.2)) continue;
      spots.push({ x, z, rad });
      pods[v].push({ x, y: hf(x, z) - 0.05, z, s, ry: rng.r() * TAU, c: rng.pick([0xffffff, 0xd9e8ff, 0xf3e4ff, 0xdffcf4]) });
    }
    pods.forEach((list, v) => scatter(w, podGeo(v), list, { mat: 'local' }));
    const bio = treeGeo('biotree', 3);
    for (let n = 0; n < 3200 && trees.length < 520; n++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 86, x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (!clearOf(x, z, 0.5) || !pathClear(w, x, z, 0.6, hf(x, z) + 2.6, 1.5)) continue;
      trees.push({ x, y: hf(x, z), z, s: rng.range(0.65, 1.25), ry: rng.r() * TAU, c: rng.pick([0x56ffd8, 0x6ad0ff, 0xff7ee0, 0xb38bff, 0x8dffb0]) });
    }
    /* canopy colour comes from the instance tint */
    scatter(w, bio, trees, { mat: 'wind' });
    /* ring walk of trees around the plaza and the star */
    const ringTrees = [];
    for (let k = 0; k < 46; k++) { const a = (k / 46) * TAU; for (const [cx, cz, R] of [[S[0], S[2], 18.6], [Q.x, Q.z, 17.3]]) { const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; if (Math.abs(mod(a - behind + Math.PI, TAU) - Math.PI) < 1.2 && cx === Q.x) continue; if (pathClear(w, x, z, 0.6, hf(x, z) + 2.2, 1.8)) ringTrees.push({ x, y: hf(x, z), z, s: 0.8, ry: a, c: k % 2 ? 0x6ee8ff : 0x7dffc6 }); } }
    scatter(w, bio, ringTrees, { mat: 'wind' });
    const lamps = new Glows(w, 2600);
    for (let n = 0; n < 2300; n++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 87, x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (Math.hypot(x - S[0], z - S[2]) < 17.8) continue;
      lamps.add(x, hf(x, z) + 0.28, z, rng.range(0.09, 0.28), rng.pick([CYAN, CYAN, MINT, MAGENTA, VIOLET, GOLD]), rng.range(0.8, 1.9), rng.chance(0.3) ? 1 : 0, rng.range(0.6, 2), 0.5, rng.r());
    }
    const pools = new Glows(w, 320, { flat: true, order: 9 });
    for (const tw of towers) pools.add(tw.x, hf(tw.x, tw.z) + 0.12, tw.z, tw.r * 4.2, tw.col, 0.22);
    for (const p of spots.slice(0, 190)) pools.add(p.x, hf(p.x, p.z) + 0.1, p.z, p.rad * 2.4, rng.pick([0xffc58a, 0x6ee0ff, 0xb48cff]), 0.16);
    pools.add(Q.x, hf(Q.x, Q.z) + 0.4, Q.z, 10, 0x4fd0ff, 0.3); pools.add(S[0], GY + 0.3, S[2], 30, 0xff9c48, 0.3);
    w.podSpots = spots;
  }
  /* promenades */
  for (const R of [24, 33.5]) { std.set(0x3b5284, M.PANEL, 0.6); std.annulus(R - 0.75, R + 0.75, 150, GY + 0.07, S[0], S[2]); std.set(CYAN, M.GLOW, 0.9); std.torus(R - 0.8, 0.035, 180, 3, S[0], GY + 0.1, S[2]); std.torus(R + 0.8, 0.035, 180, 3, S[0], GY + 0.1, S[2]); }

  /* ---------------- people in luminous clothing, and robots ---------------- */
  {
    const suits = [0xf0f4ff, 0x30407a, 0x7a3596, 0x146d86, 0xd9dcee, 0x252b45, 0x8a2f5c], glows = [CYAN, MAGENTA, GOLD, MINT, VIOLET, 0xffffff];
    const folk = [new Troupe(w, personGeo('future', 0xe0b090), 260), new Troupe(w, personGeo('future', 0x9a6a4a), 200)];
    const bots = new Troupe(w, personGeo('robot'), 150);
    const colors = () => ({ c1: rng.pick(suits), c2: rng.pick(suits), c3: rng.pick(glows) });
    const Qg = hf(Q.x, Q.z) + 0.34;
    /* visitors studying their ancestors */
    let n = 0;
    for (let k = 0; k < 600 && n < 150; k++) {
      const a = rng.r() * TAU, R = rng.range(5.35, 13.2); const x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R;
      const facing = Math.abs(mod(a - Math.atan2(appr.x, appr.z) + Math.PI, TAU) - Math.PI);
      if (facing < 0.28 && R > 6) continue;
      if (!pathClear(w, x, z, 0.3, Qg + 1.4, 0.8)) continue;
      const face = Math.atan2(Q.x - x, Q.z - z) + rng.range(-0.3, 0.3);
      const isBot = rng.chance(0.18); const y = R < 4.95 ? Qg + 0.55 : Qg;
      const mode = rng.pick([1, 1, 1, 9, 9, 6, 11]);
      if (rng.chance(0.7)) (isBot ? bots : rng.pick(folk)).add({ x, y, z, yaw: face, mode, phase: rng.r() * 9, speed: rng.range(1.2, 2.4), s: rng.range(0.82, 1.08), ...(isBot ? { c1: 0xe8eef8, c3: rng.pick(glows) } : colors()) });
      else { const w0 = rng.range(0.06, 0.14) * rng.sign(); (isBot ? bots : rng.pick(folk)).add({ mode: 0, phase: rng.r() * 9, speed: Math.abs(w0) * R * 8, s: rng.range(0.85, 1.05), ...(isBot ? { c1: 0xdfe6f2, c3: CYAN } : colors()), move: Move.loop(Q.x, Q.z, R, R, w0, a, Qg) }); }
      n++;
    }
    /* strollers on the promenades and around the star */
    for (let k = 0; k < 190; k++) {
      const R = rng.pick([24, 33.5, 18.2, 12.2]) + rng.range(-0.6, 0.6); const w0 = (rng.range(0.65, 1.15) / R) * rng.sign(); const isBot = rng.chance(0.28);
      const y = R < 13 ? GY + 0.92 : GY + 0.1;
      (isBot ? bots : rng.pick(folk)).add({ mode: 0, phase: rng.r() * 9, speed: Math.abs(w0) * R * 8.5, s: rng.range(0.85, 1.1), ...(isBot ? { c1: 0xe8eef8, c3: rng.pick(glows) } : colors()), move: Move.loop(S[0], S[2], R, R, w0, rng.r() * TAU, y) });
    }
    /* neighbourhoods */
    for (let k = 0; k < 170; k++) {
      const p = rng.pick(w.podSpots); const a = rng.r() * TAU; const R = p.rad + rng.range(0.25, 1.2);
      const x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R; const isBot = rng.chance(0.25);
      (isBot ? bots : rng.pick(folk)).add({ mode: 0, phase: rng.r() * 9, speed: 5.5, s: rng.range(0.82, 1.05), ...(isBot ? { c1: 0xe8eef8, c3: CYAN } : colors()), move: Move.loop(x, z, rng.range(0.6, 2.2), rng.range(0.6, 2.2), rng.range(0.35, 0.8) * rng.sign(), a, hf) });
    }
    /* pedestrians crossing the hard-light bridges */
    for (const lane of bridges.slice(0, 20)) for (let k = 0; k < 4; k++) {
      const sp = rng.range(0.7, 1.2) * rng.sign();
      rng.pick(folk).add({ mode: 0, phase: rng.r() * 9, speed: Math.abs(sp) * 8, s: 0.85, ...colors(), move: Move.along(lane, rng.r() * lane.len, sp, rng.range(-0.3, 0.3)) });
    }
  }

  /* ---------------- layered sky-lanes of hover vehicles ---------------- */
  {
    const lanes = [];
    const ell = (cx, cz, rx, rz, y, wob, ph, dir = 1) => { const pts = []; for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU * dir; pts.push(V3(cx + Math.sin(a) * rx, y + Math.sin(a * 2 + ph) * wob + Math.sin(a * 3 + ph * 2) * wob * 0.4, cz + Math.cos(a) * rz)); } return new Lane(pts, true); };
    lanes.push([ell(S[0], S[2], 21, 21, GY + 7.2, 0.7, 0), 34, 9]);
    lanes.push([ell(S[0], S[2], 23.5, 22.5, GY + 8.8, 0.8, 1, -1), 34, 11]);
    lanes.push([ell(-2, -6, 46, 40, GY + 25, 4, 2), 52, 14]);
    lanes.push([ell(-2, -6, 50, 44, GY + 26.8, 4, 2.2, -1), 48, 16]);
    lanes.push([ell(4, -14, 66, 55, GY + 39, 5, 4), 54, 19]);
    lanes.push([ell(-14, 4, 62, 58, GY + 13, 2.5, 5, -1), 46, 12]);
    lanes.push([new Lane([V3(-82, GY + 31, 18), V3(-40, GY + 33, 33), V3(-4, GY + 36, 22), V3(30, GY + 34, -4), V3(54, GY + 30, -34), V3(30, GY + 36, -68), V3(-24, GY + 41, -70), V3(-70, GY + 35, -34)], true), 40, 22]);
    const types = [new Troupe(w, hoverGeo(0), 170, { receive: false }), new Troupe(w, hoverGeo(1), 120, { receive: false }), new Troupe(w, hoverGeo(2), 50, { receive: false })];
    const trailGlow = new Glows(w, 700);
    const trails = []; const trailGeo = (() => { const b = new MB(); const A = [], B = [], C = [], D = []; for (let j = 0; j <= 8; j++) { const u = j / 8; const wdt = 0.09 * (1 - u); A.push([-wdt, 0, -0.55 - u * 3.4]); B.push([wdt, 0, -0.55 - u * 3.4]); C.push([0, -wdt * 0.7, -0.55 - u * 3.4]); D.push([0, wdt * 0.7, -0.55 - u * 3.4]); } b.grid([A, B]); b.grid([C, D]); return b.geo(); })();
    const trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 iTC; varying vec3 vC; varying float vA; void main(){ vC=iTC; vA=clamp(1.-(-position.z-.55)/3.4,0.,1.); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC*pow(vA,2.2)*1.35,1.); }` });
    const trailCol = new THREE.InstancedBufferAttribute(new Float32Array(380 * 3), 3); trailGeo.setAttribute('iTC', trailCol);
    const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, 380); trailMesh.frustumCulled = false; trailMesh.count = 0; w.fx.add(trailMesh);
    let tn = 0; const tc = new THREE.Color(); const veh = [];
    lanes.forEach(([lane, count, speed], li) => {
      for (let k = 0; k < count && tn < 380; k++) {
        const type = li === 4 && k % 5 === 0 ? 2 : rng.chance(0.35) ? 1 : 0;
        const s0 = (k / count) * lane.len + rng.range(-1.4, 1.4); const off = rng.range(-0.75, 0.75), yo = rng.range(-0.45, 0.45); const sc = rng.range(0.75, 1.1);
        const col = li % 2 ? rng.pick([CYAN, ICE, MINT]) : rng.pick([GOLD, MAGENTA, 0xff8a5a]);
        const idx = tn++; tc.set(col); trailCol.setXYZ(idx, tc.r, tc.g, tc.b);
        const gi = trailGlow.add(0, 0, 0, 0.42, col, 2.0, 4);
        veh.push([types[type], types[type].add({ mode: 1, c1: rng.pick([0xe9f0fb, 0x9db4d8, 0x384468, 0xf2c670, 0xd7dde8]), c3: col, s: sc }), lane, s0, speed * rng.range(0.94, 1.06), off, yo, sc, idx, gi]);
      }
      const rp = []; for (let k = 0; k <= 200; k++) rp.push(lane.at((k / 200) * lane.len, V3()).clone().add(V3(0, -0.5, 0)));
      energyTube(w, rp, 0.06, li % 2 ? 0x3fb8ff : 0xff9c52, { style: 2, speed: speed * 0.35, freq: 0.09, gain: 0.42, seg: 4 });
    });
    trailMesh.count = tn;
    const p = V3();
    w.onUpdate((t) => {
      for (const [troupe, id, lane, s0, sp, off, yo, sc, idx, gi] of veh) {
        const s = s0 + sp * t * 0.55; const yaw = lane.frame(s, p, 1.5);
        const x = p.x + Math.cos(yaw) * off, y = p.y + yo, z = p.z - Math.sin(yaw) * off; const pitch = -Lane.pitch;
        troupe.put(id, x, y, z, yaw, sc, pitch, 0);
        _eu.set(pitch, yaw, 0); _q.setFromEuler(_eu); _m4.compose(_vp.set(x, y, z), _q, _vs.set(sc, sc, sc)); _m4.toArray(trailMesh.instanceMatrix.array, idx * 16);
        trailGlow.pos(gi, x - Math.sin(yaw) * 0.62 * sc, y - Math.sin(-pitch) * 0.6, z - Math.cos(yaw) * 0.62 * sc);
      }
      for (const tp of types) tp.mesh.instanceMatrix.needsUpdate = true;
      trailMesh.instanceMatrix.needsUpdate = true; trailGlow.touch();
    });
  }

  /* ---------------- drone swarm that morphs between formations ---------------- */
  {
    const N = 620; const g = new Glows(w, N);
    const [cx, cy, cz] = FUT.swarm;
    const face = Math.atan2(16, 66), cf = Math.cos(face), sf = Math.sin(face);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const shapes = [
      (k) => { /* ringed planet */ if (k < 390) { const y = 1 - (k / 389) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * golden; return [Math.cos(a) * r * 5, y * 5, Math.sin(a) * r * 5]; } const a = ((k - 390) / 230) * TAU * 2; const R = 7.4 + ((k % 2) ? 0.9 : 0); const x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, z * 0.28 + x * 0.18, z * 0.96]; },
      (k) => { /* double helix */ const u = (k % 520) / 520; if (k < 520) { const s = k % 2 ? Math.PI : 0; const a = u * TAU * 2.2 + s; return [Math.cos(a) * 3.6, (u - 0.5) * 17, Math.sin(a) * 3.6]; } const j = k - 520; const lv = Math.floor(j / 10) / 10; const f = ((j % 10) / 9) * 2 - 1; const a = lv * TAU * 2.2; return [Math.cos(a) * 3.6 * f, (lv - 0.5) * 17, Math.sin(a) * 3.6 * f]; },
      (k) => { /* great manta */ const u = hash2i(k, 5) * 2 - 1, v = hash2i(k, 9); const span = Math.pow(Math.abs(u), 0.9); const chord = (1 - span) * 6.5 + 0.5; if (k > 560) { const q = (k - 560) / 60; return [Math.sin(q * 6) * 0.25, -q * 1.2, -3.2 - q * 6]; } return [u * 10.5, 0, 3.2 - v * chord - span * 2.6]; },
      (k) => { /* torus knot */ const a = (k / N) * TAU; const jj = k % 3; const R = 4.6 + 1.7 * Math.cos(3 * a) + (jj - 1) * 0.28; return [R * Math.cos(2 * a), 2.4 * Math.sin(3 * a) + (jj - 1) * 0.2, R * Math.sin(2 * a)]; }
    ];
    const targets = shapes.map((f) => Array.from({ length: N }, (_, k) => f(k)));
    const seq = [[0, 0], [4.9, 0], [5.65, 1], [6.75, 1], [7.5, 2], [9.2, 2], [10.1, 3], [13, 3]];
    const col = new THREE.Color();
    for (let k = 0; k < N; k++) g.add(cx, cy, cz, 0.25, 0xffffff, 1, 4);
    w.onUpdate((t) => {
      let i0 = 0; while (i0 < seq.length - 2 && t > seq[i0 + 1][0]) i0++;
      const [ta, sa] = seq[i0], [tb, sb] = seq[i0 + 1];
      const base = clamp((t - ta) / Math.max(tb - ta, 0.01), 0, 1);
      for (let k = 0; k < N; k++) {
        const d = hash2i(k, 77) * 0.3; const m = sa === sb ? 0 : smooth(d, d + 0.7, base);
        let ax = targets[sa][k][0], ay = targets[sa][k][1], az = targets[sa][k][2], bx = targets[sb][k][0], by = targets[sb][k][1], bz = targets[sb][k][2];
        if (sa === 2) ay += Math.sin(t * 4.2 - Math.abs(ax) * 0.28) * Math.pow(Math.abs(ax) / 10.5, 1.4) * 3.4;
        if (sb === 2) by += Math.sin(t * 4.2 - Math.abs(bx) * 0.28) * Math.pow(Math.abs(bx) / 10.5, 1.4) * 3.4;
        const bulge = Math.sin(m * Math.PI) * 1.8;
        let x = lerp(ax, bx, m) + (hash2i(k, 1) - 0.5) * bulge, y = lerp(ay, by, m) + (hash2i(k, 2) - 0.5) * bulge, z = lerp(az, bz, m) + (hash2i(k, 3) - 0.5) * bulge;
        const isManta = lerp(sa === 2 ? 1 : 0, sb === 2 ? 1 : 0, m);
        const spin = t * 0.7 * (1 - isManta);
        const c = Math.cos(spin), s = Math.sin(spin); let rx = x * c + z * s, rz = -x * s + z * c;
        const ty = isManta * 0.75; const y2 = y * Math.cos(ty) - rz * Math.sin(ty), z2 = y * Math.sin(ty) + rz * Math.cos(ty);
        g.pos(k, cx + rx * cf + z2 * sf, cy + y2, cz - rx * sf + z2 * cf);
        const hue = fract(0.5 + (k % 9 === 0 ? 0.32 : 0) + y2 * 0.012);
        col.setHSL(k % 9 === 0 ? 0.11 : hue, 0.92, 0.64); const tw = 2.7 + 0.9 * Math.sin(t * 7 + k);
        g.color(k, col.r * tw, col.g * tw, col.b * tw);
      }
      g.touch(true);
    });
  }

  /* ---------------- holograms: a drifting sky whale, a ghost planet and billboards ---------------- */
  {
    const [wx, wy, wz] = FUT.whale;
    particles(w, rng, 4200, (n, r) => {
      const part = n < 3300 ? 0 : n < 3700 ? 1 : 2; const u = r.r();
      const edge = r.r();
      return [[part, u, r.r() * TAU, edge], [r.range(0.045, 0.095), r.r(), r.sign(), n % 23 === 0 ? 1 : 0], [wx, wy, wz, 0]];
    }, `
      float part=a0.x, u=a0.y, th=a0.z, e=a0.w;
      float R=3.0*pow(sin(clamp(u*.93+.05,0.,1.)*3.14159),.75)*(1.-smoothstep(.55,1.,u)*.72);
      vec3 lp=vec3(cos(th)*R*1.05, sin(th)*R*.82, 7.5-u*17.);
      if(part==1.){ float s=a1.z; float v=e; lp=vec3(s*(2.4+u*6.2), -1.3-u*1.4+sin(uTime*1.7-u*2.)*u*2.2, 3.2-u*4.6-v*(1.-u)*2.8); }
      if(part==2.){ float s=a1.z; lp=vec3(s*u*4.4, 0., -9.2-u*2.6-e*(1.-u*.75)*2.1); }
      float tail=clamp((7.5-lp.z)/19.,0.,1.);
      lp.y+=sin(uTime*1.7-tail*3.6)*tail*tail*2.3;
      float h=1.15+uTime*.045;
      vec3 fw=vec3(sin(h),0.,cos(h)), sd=vec3(cos(h),0.,-sin(h));
      vec3 centre=a2.xyz+fw*(uTime-6.)*1.35+vec3(0.,sin(uTime*.5)*.9,0.);
      pos=centre+sd*lp.x+vec3(0.,lp.y,0.)+fw*lp.z;
      size=a1.x*(1.+a1.w*1.3);
      float belly=smoothstep(.3,-.7,sin(th))*step(part,.5);
      float stripe=step(.72,fract(lp.x*1.5))*belly;
      float scan=.55+.45*sin(pos.y*5.-uTime*6.);
      col=vec4(mix(vec3(.12,.62,1.), vec3(.55,1.,.92), stripe+a1.w)*(1.25+a1.w*2.8+belly*.5)*scan, .9);
    `, { order: 21 });
    const planet = new THREE.Group(); planet.position.set(15, GY + 21.5, -50); w.fx.add(planet);
    const gm = holoMat(w, 0x54d8ff, { kind: 0, gain: 0.9 }), gm2 = holoMat(w, 0xffbe66, { kind: 1, gain: 0.95 });
    const sp = new THREE.Mesh(new THREE.SphereGeometry(5.4, 48, 32), gm); planet.add(sp);
    const lines = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(5.5, 3)), new THREE.LineBasicMaterial({ color: 0x2f8fd0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); planet.add(lines);
    const d1 = new THREE.Mesh(new THREE.PlaneGeometry(19, 19), gm2); d1.rotation.x = -Math.PI / 2 + 0.35; planet.add(d1);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 0.5, 11, 32, 1, true), holoMat(w, 0x2c8cff, { kind: 0, gain: 0.35 })); cone.position.y = -10; planet.add(cone);
    std.set(0xc9d7ee, M.PANEL, 0.7); std.cyl(2.6, 1.7, 2.0, 20, 15, hf(15, -50), -50); std.set(CYAN, M.GLOW, 3); std.torus(1.6, 0.12, 36, 5, 15, hf(15, -50) + 2.05, -50);
    w.onUpdate((t) => { sp.rotation.y = t * 0.35; lines.rotation.y = t * 0.35; d1.rotation.z = t * 0.22; });
    const panels = [holoMat(w, 0x54e6ff, { kind: 2, gain: 0.8 }), holoMat(w, 0xff6fd2, { kind: 2, gain: 0.75 }), holoMat(w, 0xffc466, { kind: 1, gain: 0.85 }), holoMat(w, 0x8cffc4, { kind: 1, gain: 0.8 })];
    let k = 0;
    for (const tw of towers) {
      if (k >= 24 || !rng.chance(0.55)) continue;
      const a = Math.atan2(-tw.x, 40 - tw.z) + rng.range(-0.8, 0.8); const R = tw.r + 1.3;
      const wdt = rng.range(2, 3.8), hgt = rng.range(1.4, 3.4); const x = tw.x + Math.sin(a) * R, z = tw.z + Math.cos(a) * R;
      if (!pathClear(w, x, z, 2, tw.y + tw.h * 0.6 + 2, 2)) continue;
      const m = k % 4 < 2 ? new THREE.Mesh(new THREE.CylinderGeometry(R, R, hgt, 40, 1, true, -0.65, 1.3), panels[k % 2]) : new THREE.Mesh(new THREE.PlaneGeometry(wdt, k % 4 === 2 ? wdt : hgt), panels[k % 4]);
      const y = tw.y + tw.h * rng.range(0.28, 0.66);
      if (k % 4 < 2) { m.position.set(tw.x, y, tw.z); m.rotation.y = a; } else { m.position.set(x, y, z); m.rotation.y = a; }
      m.renderOrder = 14; w.fx.add(m); k++;
    }
  }

  /* ---------------- flowing data streams ---------------- */
  {
    const ends = [[FUT.museum[0] - 4, GY + 15, FUT.museum[1] - 6], [-50, GY + 24, 8], [4, GY + 36, -52], [-27, GY + 30, -46], [42, GY + 26, -40], [-38, GY + 17, 40], [FUT.lift[0], GY + 22, FUT.lift[1]], [17, GY + 12, 54], [52, GY + 20, -4]];
    ends.forEach((e, j) => {
      const mid = [(S[0] + e[0]) / 2 + rng.range(-9, 9), Math.max(S[1], e[1]) + rng.range(7, 15), (S[2] + e[2]) / 2 + rng.range(-9, 9)];
      const col = [0.4, 1.0, 1.35];
      particles(w, rng, 230, (n, r) => [[S[0], S[1] + 3.5, S[2], r.r()], [mid[0], mid[1], mid[2], r.range(0.075, 0.115)], [e[0], e[1], e[2], r.range(0.04, 0.1)]], `
        float k=fract(a0.w+uTime*a1.w*1.25); vec3 A=mix(a0.xyz,a1.xyz,k), B=mix(a1.xyz,a2.xyz,k); pos=mix(A,B,k);
        float ph=a0.w*61.+uTime*3.; pos+=vec3(sin(ph),cos(ph*1.3),sin(ph*.7))*(.35+.25*sin(k*20.-uTime*4.))*sin(k*3.14159);
        size=a2.w*(1.+2.2*step(.965,fract(a0.w*17.)));
        col=vec4(${j % 3 === 2 ? 'vec3(1.35,.75,.25)' : j % 3 === 1 ? 'vec3(.9,.45,1.35)' : `vec3(${col.join(',')})`}*1.7, sin(k*3.14159));`);
    });
    /* luminous motes drifting in the evening air */
    particles(w, rng, 900, (n, r) => [[r.range(-70, 70), r.range(GY + 1, GY + 34), r.range(-70, 75), r.r()], [r.range(0.02, 0.055), r.r(), 0, 0], [0, 0, 0, 0]], `
      pos=a0.xyz+vec3(sin(uTime*.3+a0.w*30.),sin(uTime*.45+a0.w*17.),cos(uTime*.27+a0.w*11.))*1.2;
      size=a1.x; col=vec4(mix(vec3(.4,.9,1.2),vec3(1.2,.8,.45),a1.y)*(1.+sin(uTime*2.+a0.w*60.)),.6);`);
  }

  /* ---------------- floating garden isles with falling light-water ---------------- */
  {
    for (const [ix, iy, iz, R] of [[30, GY + 36, 48, 4.4], [-44, GY + 44, -6, 5.0], [46, GY + 34, -22, 3.6]]) {
      if (!pathClear(w, ix, iz, R, iy + 3, 3)) continue;
      const b = new MB(); b.set(0x8296c4, M.ROCK, 0.16); b.lathe([[0.05, -R * 1.25], [R * 0.35, -R * 0.8], [R * 0.78, -R * 0.35], [R, 0]], 30, { shape: (a, y) => 1 + 0.2 * Math.sin(a * 5 + y) + 0.07 * Math.sin(a * 13 - y * 2) }); b.set(CYAN, M.GLOW, 2.6); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + ix; b.tube([V3(Math.sin(a) * R * 0.96, -R * 0.1, Math.cos(a) * R * 0.96), V3(Math.sin(a + 0.2) * R * 0.62, -R * 0.55, Math.cos(a + 0.2) * R * 0.62), V3(Math.sin(a + 0.34) * R * 0.22, -R * 1.0, Math.cos(a + 0.34) * R * 0.22)], (u) => 0.075 * (1 - u * 0.7), 5); } b.set(0xbfeaff, M.GLOW, 3.4); b.sphere(R * 0.13, 12, 9, 0, -R * 1.24, 0, 1, 1.5, 1); b.torus(R * 0.4, 0.05, 36, 4, 0, -R * 1.08, 0);
      b.set(0x1f7a62, M.GRASS); b.disc(R * 1.02, 30, 0, 0.02, 0);
      b.set(0xd8e6fa, M.PANEL, 0.7); b.cyl(R * 0.3, R * 0.24, 1.1, 16, -R * 0.2, 0, 0); b.set(0x214a6e, M.CRYSTAL, 0.8); b.dome(R * 0.28, 18, 8, -R * 0.2, 1.1, 0, 1.2);
      b.set(CYAN, M.GLOW, 2.2); b.torus(R * 0.86, 0.06, 48, 4, 0, -R * 0.3, 0); b.torus(R * 1.03, 0.05, 56, 4, 0, 0.05, 0);
      for (let k = 0; k < 14; k++) { const a = rng.r() * TAU, q = rng.range(0.35, 0.86) * R; b.set(0x2b9c7c, M.FOLIAGE); b.blob(rng.range(0.35, 0.8), 7, 6, Math.sin(a) * q, rng.range(0.4, 0.9), Math.cos(a) * q, 1, 0.9, 1, 0.35, k); }
      const m = w.mesh(b, 'local'); m.position.set(ix, iy, iz);
      w.onUpdate((t) => { m.position.y = iy + Math.sin(t * 0.6 + ix) * 0.45; });
      particles(w, rng, 380, (n, r) => { const a = r.range(-0.18, 0.18) + 0.9; return [[ix + Math.sin(a) * R, iy, iz + Math.cos(a) * R, r.r()], [Math.sin(a) * 0.9, Math.cos(a) * 0.9, r.range(0.05, 0.13), r.range(0.38, 0.55)], [0, 0, 0, 0]]; }, `
        float k=fract(a0.w+uTime*a1.w); pos=a0.xyz+vec3(a1.x*k*1.6, -k*k*17., a1.y*k*1.6); size=a1.z*(1.+k); stretch=vec2(.6,1.9); col=vec4(vec3(.45,.9,1.2)*1.25,(1.-k)*.75);`);
    }
  }

  /* ---------------- outer rim: distant spires ---------------- */
  for (let k = 0; k < 90; k++) {
    const a = rng.r() * TAU, R = rng.range(80, 91), x = Math.sin(a) * R, z = Math.cos(a) * R; if (z > 55) continue;
    const h = rng.range(5, 15), rr = rng.range(0.8, 1.7), y = hf(x, z) - 0.4;
    std.set(rng.pick(tints), M.CRYSTAL, 0.8); std.lathe([[rr, 0], [rr * 0.8, h * 0.35], [rr * 0.95, h * 0.5], [rr * 0.35, h * 0.85], [0.03, h]], 9, { x, y, z, flat: true, twist: (yy) => yy * 0.12 });
    std.set(rng.pick([CYAN, GOLD, VIOLET]), M.GLOW, 2); std.torus(rr * 1.2, 0.05, 20, 3, x, y + h * 0.5, z);
  }
  w.mesh(std, 'std');

  /* ---------------- light ---------------- */
  w.sun(0x93b2ff, 1.55, [-0.55, 0.62, -0.28]);
  w.hemi(0x4c6cc4, 0x1d1432, 0.95);
  const fill = new THREE.DirectionalLight(0xff9ec4, 0.38); fill.position.set(60, 25, 70); w.scene.add(fill);
  w.U.uWinGain.value = 1.6;
  w.look = { ...w.look, exposure: 0.9, tint: [0.96, 1.0, 1.06], sat: 1.14, contrast: 1.1, lift: [0.0006, 0.0014, 0.0045], hazeCol: [0.011, 0.042, 0.09], hazeSun: [0.07, 0.05, 0.12], hazeDensity: 0.005, hazeFalloff: 0.075, hazeStart: 18, sunDir: V3(-0.75, 0.1, -0.65).normalize(), ao: 0.85, aoRadius: 1.1, bloom: 0.92, bloomThresh: 1.12, vignette: 0.32, envInt: 1.15, glintCol: [0.72, 0.9, 1.0] };
  return w;
}
