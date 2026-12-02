// ── turned walnut base, brass collar, engraved plaque, winding key ───────────
const BASE_BOTTOM = -1.294;

function plaqueTextures() {
  const draw = (bump) => (g, W, H) => {
    const rnd = mulberry32(808);
    if (bump) { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, W, H); }
    else {
      const gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#b98a3a'); gr.addColorStop(0.3, '#f2cd7e'); gr.addColorStop(0.55, '#c79848'); gr.addColorStop(0.8, '#eec672'); gr.addColorStop(1, '#a87c32');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,238,190' : '90,60,18'},${0.05 + rnd() * 0.1})`; g.fillRect(rnd() * W, rnd() * H, 20 + rnd() * 90, 1); }
    }
    const engrave = (path, lw) => {
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (!bump) { g.strokeStyle = 'rgba(255,240,196,0.85)'; g.lineWidth = lw; g.save(); g.translate(1.6, 2.2); path(); g.stroke(); g.restore(); }
      g.strokeStyle = bump ? '#202020' : 'rgba(62,38,8,0.95)'; g.lineWidth = lw; path(); g.stroke();
    };
    const rrect = (m, r) => () => { g.beginPath(); g.roundRect(m, m, W - 2 * m, H - 2 * m, r); };
    engrave(rrect(14, 26), 6); engrave(rrect(27, 17), 2.5);
    // central snowflake
    engrave(() => {
      g.beginPath();
      for (let a = 0; a < 6; a++) {
        const c = Math.cos((a / 6) * TAU - PI / 2), s = Math.sin((a / 6) * TAU - PI / 2);
        const P = (r, o) => [W / 2 + c * r - s * o, H / 2 + s * r + c * o];
        g.moveTo(W / 2, H / 2); g.lineTo(...P(64, 0));
        for (const [r, len] of [[26, 15], [44, 12]]) for (const side of [-1, 1]) { g.moveTo(...P(r, 0)); g.lineTo(...P(r + len, side * len)); }
      }
    }, 4.5);
    engrave(() => { g.beginPath(); g.arc(W / 2, H / 2, 13, 0, TAU); }, 3);
    // scrollwork either side, with holly leaves
    for (const m of [-1, 1]) {
      const X = (v) => W / 2 + m * v;
      engrave(() => {
        g.beginPath();
        g.moveTo(X(92), H / 2); g.bezierCurveTo(X(150), H / 2 - 52, X(236), H / 2 - 50, X(246), H / 2 - 6);
        g.bezierCurveTo(X(252), H / 2 + 24, X(214), H / 2 + 28, X(208), H / 2 + 6); g.bezierCurveTo(X(204), H / 2 - 12, X(228), H / 2 - 14, X(228), H / 2);
        g.moveTo(X(92), H / 2); g.bezierCurveTo(X(160), H / 2 + 56, X(280), H / 2 + 40, X(330), H / 2 - 4);
        g.bezierCurveTo(X(362), H / 2 - 34, X(400), H / 2 - 30, X(402), H / 2 - 4); g.bezierCurveTo(X(402), H / 2 + 16, X(374), H / 2 + 18, X(372), H / 2);
        g.moveTo(X(302), H / 2 + 20); g.bezierCurveTo(X(350), H / 2 + 44, X(420), H / 2 + 36, X(460), H / 2);
      }, 5);
      for (const [lx, ly, a] of [[138, -24, -0.6], [176, 34, 0.35], [280, -18, -0.4], [330, 30, 0.2], [430, 8, -0.2]]) {
        engrave(() => {
          g.beginPath(); g.save(); g.translate(X(lx), H / 2 + ly); g.rotate(m * a);
          g.moveTo(-20, 0); g.quadraticCurveTo(-8, -13, 0, -5); g.quadraticCurveTo(10, -14, 20, 0); g.quadraticCurveTo(10, 14, 0, 5); g.quadraticCurveTo(-8, 13, -20, 0); g.moveTo(-17, 0); g.lineTo(16, 0);
          g.restore();
        }, 2.6);
      }
      for (const [dx, dy] of [[112, 0], [262, 2], [470, -2], [190, -40], [236, 34]]) engrave(() => { g.beginPath(); g.arc(X(dx), H / 2 + dy, 4.5, 0, TAU); }, 3);
    }
  };
  return { map: canvasTex(1024, 192, draw(false)), bump: canvasTex(1024, 192, draw(true), { srgb: false }) };
}

function lathePiece(profile, seg, deform) {
  const g = Glathe(profile, seg);
  if (deform) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z), a = Math.atan2(x, z);
      const k = deform(a, y, r) / (r || 1);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
  }
  return g;
}
// split a lathe profile at every point so turned edges stay crisp
function turned(profile, seg, deform, crease = 0.7) {
  const parts = [];
  let run = [profile[0]];
  for (let i = 1; i < profile.length; i++) {
    run.push(profile[i]);
    if (i < profile.length - 1) {
      const a = profile[i - 1], b = profile[i], c = profile[i + 1];
      const d1 = Math.atan2(b[1] - a[1], b[0] - a[0]), d2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let d = Math.abs(d2 - d1); if (d > PI) d = TAU - d;
      if (d > crease) { parts.push(run); run = [profile[i]]; }
    }
  }
  parts.push(run);
  return parts.map((pr) => {
    // densify with a smooth spline for round mouldings
    let pts = pr;
    if (pr.length > 2) {
      const curve = new THREE.SplineCurve(pr.map((p) => new THREE.Vector2(p[0], p[1])));
      pts = curve.getPoints(pr.length * 6).map((v) => [v.x, v.y]);
    }
    return lathePiece(pts, seg, deform);
  });
}

function buildGlobeBase(env) {
  const root = new THREE.Group();
  const std = (opts, o, envI) => sgMaterial(Object.assign({ envMap: env, envMapIntensity: envI }, opts), Object.assign({ warp: false }, o));
  const mats = {
    walnut: std({ color: 0xffffff, roughness: 0.4, metalness: 0.0, clearcoat: 0.85, clearcoatRoughness: 0.16 }, { detail: 'walnut', key: 'base' }, 0.9),
    brass: std({ roughness: 0.25, metalness: 1.0 }, { detail: 'none', key: 'brass' }, 1.35),
    brassDull: std({ roughness: 0.42, metalness: 0.95 }, { detail: 'grain', key: 'brassd' }, 1.1),
    felt: std({ roughness: 1.0, metalness: 0 }, { detail: 'fabric', key: 'felt' }, 0.2),
  };
  const B = new Builder();
  const walnut = 0x432010;
  const profile = [
    [0.0001, -1.292], [0.9, -1.292], [0.952, -1.289], [0.975, -1.274], [0.975, -1.26], [0.955, -1.247], [0.93, -1.243], [0.94, -1.232], [0.944, -1.22], [0.915, -1.214],
    [0.902, -1.2], [0.902, -1.176], [0.918, -1.168], [0.941, -1.162], [0.942, -1.151], [0.914, -1.145],
    [0.901, -1.136], [0.914, -1.127], [0.899, -1.118], [0.889, -1.11], [0.904, -1.1], [0.886, -1.089],
    [0.8815, -1.076], [0.897, -1.02], [0.8815, -0.964],
    [0.869, -0.953], [0.887, -0.943], [0.868, -0.931], [0.86, -0.922],
    [0.884, -0.911], [0.9, -0.892], [0.891, -0.868], [0.862, -0.848], [0.829, -0.836], [0.806, -0.826], [0.799, -0.815], [0.812, -0.806], [0.803, -0.797], [0.778, -0.7925], [0.7, -0.792],
  ];
  // carved gadroons on the upper ogee and fine reeding on the foot
  const carve = (a, y, r) => {
    let k = r;
    if (y > -0.906 && y < -0.846) { const w = Math.sin(PI * (y + 0.906) / 0.06); const s = Math.abs(Math.sin(a * 34 + (y + 0.876) * 26)); k += (Math.pow(s, 0.45) - 0.72) * 0.0165 * w; }
    if (y > -1.272 && y < -1.247) k += (Math.pow(Math.abs(Math.sin(a * 90)), 0.6) - 0.6) * 0.0052;
    return k;
  };
  for (const g of turned(profile, 600, carve)) B.add('walnut', g, walnut, null);
  // beaded edge
  const NB = 118;
  for (let i = 0; i < NB; i++) {
    const a = (i / NB) * TAU;
    B.add('walnut', Gsph(0.0238, 20, 14), 0x5e2e14, M4([Math.sin(a) * 0.924, -1.188, Math.cos(a) * 0.924], [0, a, 0], [1, 1.0, 0.98]), 0.05);
  }
  // brass collar gripping the glass
  const collar = [
    [0.7, -0.796], [0.80, -0.795], [0.818, -0.787], [0.826, -0.773], [0.817, -0.761], [0.803, -0.757], [0.801, -0.748], [0.799, -0.722], [0.807, -0.704], [0.8035, -0.692], [0.792, -0.685], [0.795, -0.668], [0.8005, -0.654], [0.794, -0.643], [0.7815, -0.638], [0.7705, -0.642], [0.763, -0.655], [0.759, -0.668],
  ];
  for (const g of turned(collar, 600, null)) B.add('brass', g, 0xdcae58, null);
  for (let i = 0; i < 200; i++) { const a = (i / 200) * TAU; B.add('brass', Gsph(0.0082, 10, 8), 0xe5bb66, M4([Math.sin(a) * 0.822, -0.7735, Math.cos(a) * 0.822])); }
  for (const [r, y, t] of [[0.874, -0.952, 0.0042], [0.944, -1.1565, 0.0042]]) B.add('brass', Gtorus(r, t, 8, 400), 0xd8a950, M4([0, y, 0], [PI / 2, 0, 0]));
  // felt underside with a brass maker's ring
  B.add('felt', new THREE.CircleGeometry(0.9, 96), 0x14452c, M4([0, -1.2928, 0], [PI / 2, 0, 0]));
  B.add('brassDull', Gtorus(0.74, 0.012, 8, 160), 0xc29544, M4([0, -1.2938, 0], [PI / 2, 0, 0]));
  B.add('brassDull', Gcyl(0.11, 0.11, 0.012, 48), 0xc29544, M4([0, -1.296, 0]));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; B.add('brass', Gcyl(0.035, 0.035, 0.008, 24), 0xcfa04a, M4([Math.sin(a) * 0.5, -1.2945, Math.cos(a) * 0.5])); }
  // key escutcheon
  const KA = 1.93;
  const kd = V3(Math.sin(KA), 0, Math.cos(KA));
  const kq = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), kd);
  const KM = new THREE.Matrix4().compose(V3(kd.x * 0.892, -1.022, kd.z * 0.892), kq, V3(1, 1, 1));
  B.add('brass', Gcyl(0.062, 0.067, 0.016, 40), 0xdcae58, mm(KM, M4([0.004, 0, 0], [0, 0, -PI / 2])));
  B.add('brass', Gtorus(0.047, 0.0058, 8, 48), 0xe5bb66, mm(KM, M4([0.013, 0, 0], [0, PI / 2, 0])));
  for (const s of [-1, 1]) B.add('brassDull', Gsph(0.0085, 10, 8), 0xb98a3c, mm(KM, M4([0.013, s * 0.052, 0])));
  const g = B.build(mats);
  root.add(g);

  // winding key (turns slowly)
  const keyPivot = new THREE.Group();
  KM.decompose(keyPivot.position, keyPivot.quaternion, keyPivot.scale);
  root.add(keyPivot);
  const spin = new THREE.Group(); keyPivot.add(spin);
  const KB = new Builder();
  KB.add('brass', Gcyl(0.019, 0.019, 0.125, 20), 0xd8a950, M4([0.065, 0, 0], [0, 0, -PI / 2]));
  KB.add('brass', Gcyl(0.03, 0.03, 0.016, 24), 0xe5bb66, M4([0.098, 0, 0], [0, 0, -PI / 2]));
  KB.add('brass', Gsph(0.028, 20, 14), 0xe5bb66, M4([0.133, 0, 0]));
  for (const s of [-1, 1]) {
    KB.add('brass', Gtorus(0.047, 0.0165, 14, 40), 0xe2b45c, M4([0.152, s * 0.062, 0], [0, 0, s * 0.32], [0.86, 1.06, 0.82]));
    KB.add('brass', new THREE.CircleGeometry(0.037, 28), 0xc99a45, M4([0.152, s * 0.062, 0.0005], [0, 0, 0]));
    KB.add('brass', new THREE.CircleGeometry(0.037, 28), 0xc99a45, M4([0.152, s * 0.062, -0.0005], [0, PI, 0]));
    KB.add('brass', Gtorus(0.018, 0.0045, 8, 24), 0xecc472, M4([0.152, s * 0.062, 0], [0, 0, 0], [1, 1, 1.6]));
  }
  spin.add(KB.build(mats));
  root.userData.keySpin = spin;

  // engraved plaque on the front band
  const tx = plaqueTextures();
  const span = 0.6;
  const plaqueMat = new THREE.MeshPhysicalMaterial({ map: tx.map, bumpMap: tx.bump, bumpScale: 1.4, metalness: 0.82, roughness: 0.3, envMap: env, envMapIntensity: 1.25, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.9035, 0.9035, 0.096, 96, 1, true, -span / 2, span), plaqueMat);
  const pp = plaque.geometry.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i);
    pp.setY(i, y - 1.02);
  }
  plaque.geometry.computeVertexNormals();
  root.add(plaque);
  const FB = new Builder();
  const edge = (y) => Array.from({ length: 33 }, (_, i) => { const a = -span / 2 + (i / 32) * span; return V3(Math.sin(a) * 0.9045, y, Math.cos(a) * 0.9045); });
  FB.add('brass', Gtube(edge(-0.971), 0.0055, 64, 8), 0xe5bb66, null);
  FB.add('brass', Gtube(edge(-1.069), 0.0055, 64, 8), 0xe5bb66, null);
  for (const s of [-1, 1]) {
    const a = s * span / 2;
    FB.add('brass', Gcyl(0.0055, 0.0055, 0.098, 10), 0xe5bb66, M4([Math.sin(a) * 0.9045, -1.02, Math.cos(a) * 0.9045]));
    for (const y of [-0.986, -1.054]) {
      const a2 = s * (span / 2 - 0.022);
      FB.add('brass', Gsph(0.0092, 14, 10), 0xf0cb7c, M4([Math.sin(a2) * 0.9035, y, Math.cos(a2) * 0.9035], [0, a2, 0], [1, 1, 0.55]));
      FB.add('brassDull', Gbox(0.012, 0.0022, 0.002), 0x4a3412, M4([Math.sin(a2) * 0.9087, y, Math.cos(a2) * 0.9087], [0, a2, 0.5 * s]));
    }
  }
  root.add(FB.build(mats));
  ensureAO(root);
  root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
  return root;
}
