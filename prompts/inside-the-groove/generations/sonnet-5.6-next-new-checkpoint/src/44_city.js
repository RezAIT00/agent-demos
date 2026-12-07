// ============================================================================
// The ribbon city: terraces, streets and plazas on the lands between canyons,
// homes cut into the upper walls, stairs down to the stylus's high-water mark,
// bridges, and the monuments at the Edge of the Song.
// Land j lies outward of groove j; rim A (c = cA) overlooks groove j, rim B
// (c = cB) overlooks groove j-1. Stylus clearance: nothing protrudes more than
// the diamond's own side clearance on the grooves it travels.
// ============================================================================
const City = (() => {
  const S0 = -2200, S1 = 5200, J0 = -1, J1 = 15, DS = 2;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const P = new THREE.Vector3();
  const info = {
    S0, S1, J0, J1, plazas: [], stalls: [], scopes: [], cliffs: [], bridges: [], low: [], monuments: {},
    // great dust boulders on the outer plain, being quarried
    quarries: [{ s: 420, c: 560, r: 26 }, { s: -520, c: 330, r: 17 }, { s: 1750, c: 780, r: 24 }, { s: 2900, c: 330, r: 15 }],
  };
  let rims, eyes;

  // ------------------------------------------------------------- the lands ---
  function tabulate() {
    const n = Math.floor((S1 - S0) / DS) + 40;
    rims = {};
    for (let j = J0; j <= J1; j++) {
      const A = new Float32Array(n), B = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const [a, b] = World.land(j, (S0 + (i - 10) * DS) / World.r0);
        A[i] = a; B[i] = b;
      }
      rims[j] = { A, B };
    }
  }
  const at = (arr, s) => {
    const x = (s - S0) / DS + 10;
    const i = Math.max(0, Math.min(arr.length - 2, Math.floor(x)));
    return arr[i] + (arr[i + 1] - arr[i]) * U.sat(x - i);
  };
  const cA = (j, s) => at(rims[j].A, s);
  const cB = (j, s) => at(rims[j].B, s);
  // side +1 measures inward from rim A, -1 from rim B
  const inset = (j, side, s, d) => (side > 0 ? cA(j, s) + d : cB(j, s) - d);
  const yawRim = (j, side, s) => {
    const arr = side > 0 ? rims[j].A : rims[j].B;
    return s / World.r0 - Math.atan((at(arr, s + 3) - at(arr, s - 3)) / 6);
  };
  // yaw for something whose front (+z) looks across rim `side` into that canyon
  const faceOut = (j, side, s) => yawRim(j, side, s) + (side > 0 ? Math.PI : 0);

  // --------------------------------------------------- keeping the shots open
  function cameraSamples() {
    eyes = [];
    const add = (t) => {
      const p = Cam.survey(t), inv = World.recordMatrix(t).invert();
      const pos = p.pos.clone().applyMatrix4(inv), tg = p.target.clone().applyMatrix4(inv);
      const d = tg.sub(pos).normalize(), h = Math.hypot(d.x, d.z);
      const needle = new THREE.Vector3().applyMatrix4(inv);       // the needle is at the world origin
      const reach = Math.hypot(needle.x - pos.x, needle.z - pos.z) + 15;
      const nx = (needle.x - pos.x) / (reach - 15), nz = (needle.z - pos.z) / (reach - 15);
      eyes.push({ x: pos.x, y: pos.y, z: pos.z, nx, nz, cone: t < 10 ? 0.965 : 0.88, reach, slope: Math.max(-0.22, Math.tan(Math.asin(d.y) - (0.2 * p.fov * Math.PI) / 180)) });
    };
    for (let t = 0; t <= 3.6; t += 0.2) add(t);
    for (let t = 28.6; t <= 41.5; t += 0.2) add(t);
  }
  function headroom(x, z, radius) {
    let h = 1e9;
    for (const e of eyes) {
      const vx = x - e.x, vz = z - e.z, d = Math.hypot(vx, vz);
      if (d > Math.min(230, e.reach) + radius) continue;
      if (d < radius + 5) { h = Math.min(h, e.y - 2.0); continue; }
      const cos = (vx * e.nx + vz * e.nz) / d;          // only what stands between lens and stylus
      if (cos < e.cone && d > radius + 10) continue;
      h = Math.min(h, Math.max(0, e.y - 1.0) + Math.max(0, d - radius) * e.slope);
    }
    return h;
  }
  const roomAt = (s, c, radius) => { World.sc(s, c, 0, P); return headroom(P.x, P.z, radius); };

  // ---------------------------------------------------------------- extra kit
  const M = Kit.M;
  const tile = { c: [0.042, 0.020, 0.016], r: 0.3, t: 4 };

  function lanternTree(lod) {
    const g = new GB();
    g.cyl(0, 0.35, 0, 2.4, 2.1, 0.7, 20, M.stone);
    g.cyl(0, 0.85, 0, 1.4, 1.2, 0.35, 16, M.stoneDark);
    g.cyl(0, 7, 0, 0.42, 0.18, 13, 10, M.woodDark);
    for (let k = 0; k < 4; k++) {
      const y = 5.2 + k * 2.35, R = 4.8 - k * 0.85, n = 12 - k * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + k * 0.4;
        const p = V(Math.cos(a) * R, y - 0.75, Math.sin(a) * R);
        g.beam(V(0, y + 0.7, 0), V(p.x, y, p.z), 0.045, M.wood, 4);
        if (!lod) g.beam(V(p.x, y, p.z), V(p.x, p.y + 0.35, p.z), 0.012, M.rope, 3);
        Kit.paperLantern(g, p.x, p.y, p.z, 0.32, i % 3 ? M.lantern : M.lanternRed, lod);
      }
    }
    Kit.paperLantern(g, 0, 14.3, 0, 0.75, M.lantern, lod);
    return g.build();
  }

  function pagoda(seed, lod) {
    const r = U.rng(seed * 97 + 5);
    const g = new GB();
    const tiers = 4 + Math.floor(r() * 3), R0 = 5.2 + r() * 1.6, H = 4.0;
    g.cyl(0, 0.5, 0, R0 * 1.25, R0 * 1.1, 1.0, 8, M.stone);
    let y = 1.0;
    for (let t = 0; t < tiers; t++) {
      const R = R0 * (1 - t * 0.1), body = R * 0.72, inr = body * Math.cos(Math.PI / 8);
      g.cyl(0, y + H / 2 - 0.3, 0, body, body, H - 0.6, 8, M.vinyl);
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        Kit.window(g, Math.sin(a) * inr, y + 1.75, Math.cos(a) * inr, 0.8, 1.35, a, t * 11 + k, lod);
        if (!lod) g.cyl(Math.sin(a - Math.PI / 8) * body, y + H / 2 - 0.3, Math.cos(a - Math.PI / 8) * body, 0.13, 0.13, H - 0.6, 6, M.red);
      }
      g.cyl(0, y + H - 0.4, 0, R * 1.18, R * 0.66, 0.75, 8, tile);
      if (!lod) {
        g.cyl(0, y + H - 0.8, 0, R * 1.14, R * 1.14, 0.12, 8, M.trim, { open: true });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2, tip = V(Math.sin(a) * R * 1.18, y + H - 0.72, Math.cos(a) * R * 1.18);
          g.beam(tip, V(tip.x * 1.1, tip.y + 0.55, tip.z * 1.1), 0.09, M.trim, 5);
          g.beam(V(Math.sin(a) * R * 0.66, y + H - 0.02, Math.cos(a) * R * 0.66), tip, 0.1, M.trim, 5);
          Kit.paperLantern(g, tip.x * 0.98, tip.y - 0.55, tip.z * 0.98, 0.24, k % 2 ? M.lantern : M.lanternRed);
        }
      } else for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; Kit.paperLantern(g, Math.sin(a) * R * 1.16, y + H - 1.25, Math.cos(a) * R * 1.16, 0.3, M.lantern, 1); }
      y += H;
    }
    g.cyl(0, y + 1.6, 0, 0.45, 0.05, 3.2, 8, M.brass);
    for (let k = 0; k < 4; k++) g.sphere(0, y + 0.5 + k * 0.6, 0, 0.4 - k * 0.07, M.brass, 10, 6, V(1, 0.5, 1));
    return { geo: g.build(), h: y + 3.2, r: R0 * 1.2 };
  }

  // a low lantern with a bench and a crate beside it
  function groundLantern() {
    const g = new GB();
    g.cyl(0, 0.14, 0, 0.22, 0.17, 0.28, 8, M.stone);
    Kit.paperLantern(g, 0, 0.62, 0, 0.22);
    g.box(0.95, 0.45, 0.1, 1.4, 0.09, 0.45, M.wood, { bevel: 0.02 });
    for (const x of [0.4, 1.5]) g.box(x, 0.22, 0.1, 0.1, 0.4, 0.36, M.woodDark, { bevel: 0 });
    g.box(-0.75, 0.24, -0.3, 0.46, 0.46, 0.46, M.woodDark, { bevel: 0.05, q: Kit.yawQ(0.4) });
    g.cyl(-0.55, 0.26, 0.45, 0.2, 0.17, 0.52, 10, M.stoneDark);
    return g.build();
  }

  function telescope() {
    const g = new GB();
    for (let k = 0; k < 3; k++) { const a = k * 2.094; g.beam(V(0, 1.25, 0), V(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55), 0.035, M.woodDark, 5); }
    const dir = V(0, 0.34, 0.94).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    g.cyl(0, 1.45, 0.15, 0.085, 0.12, 1.55, 12, M.brass, { q });
    g.cyl(0, 1.19, -0.55, 0.05, 0.05, 0.28, 8, M.woodDark, { q });
    g.sphere(0, 1.3, 0, 0.1, M.brass, 8, 6);
    return g.build();
  }

  function observatory() {
    const g = new GB();
    g.cyl(0, 0.7, 0, 12.5, 12, 1.4, 24, M.stoneDark);
    g.cyl(0, 5.2, 0, 8.8, 8.4, 7.6, 24, M.vinyl);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      Kit.window(g, Math.sin(a) * 8.65, 3.4, Math.cos(a) * 8.65, 0.9, 1.7, a, k, 0);
      if (k % 2 === 0) Kit.window(g, Math.sin(a) * 8.55, 6.7, Math.cos(a) * 8.55, 0.8, 0.9, a, 40 + k, 0);
      g.box(Math.sin(a + 0.22) * 8.9, 5.2, Math.cos(a + 0.22) * 8.9, 0.5, 7.6, 0.5, M.stone, { bevel: 0.1, q: Kit.yawQ(a + 0.22) });
    }
    g.cyl(0, 9.1, 0, 10.4, 10.4, 0.35, 28, M.stone);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2, b = ((k + 1) / 28) * Math.PI * 2;
      Kit.railing(g, V(Math.sin(a) * 10.1, 9.25, Math.cos(a) * 10.1), V(Math.sin(b) * 10.1, 9.25, Math.cos(b) * 10.1), M.woodDark, 0.75);
      if (k % 4 === 0) { g.cyl(Math.sin(a) * 10.1, 10.7, Math.cos(a) * 10.1, 0.07, 0.07, 1.2, 6, M.woodDark); Kit.paperLantern(g, Math.sin(a) * 10.1, 11.5, Math.cos(a) * 10.1, 0.3); }
    }
    // dome with its slit toward the label (+z)
    const dome = new THREE.SphereGeometry(7.6, 40, 16, Math.PI / 2 + 0.22, Math.PI * 2 - 0.44, 0, Math.PI / 2);
    g.add(dome, new THREE.Matrix4().makeTranslation(0, 9.3, 0), { c: [0.020, 0.016, 0.014], r: 0.2, t: 1 });
    dome.dispose();
    for (const s of [-1.7, 1.7]) {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const e = (i / 14) * 1.5; pts.push(V(s, 9.3 + Math.sin(e) * 7.55, Math.cos(e) * 7.55)); }
      g.tube(pts, 0.16, M.brass, 28, 6);
    }
    const dir = V(0, 0.46, 0.89).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const base = V(0, 12.2, 0);
    for (const [a, len, rad] of [[2.5, 9, 1.15], [8.2, 4.2, 0.98], [11.6, 3.0, 0.85]]) {
      const c = base.clone().addScaledVector(dir, a);
      g.cyl(c.x, c.y, c.z, rad, rad, len, 20, M.brass, { q });
      const rim = base.clone().addScaledVector(dir, a + len / 2);
      g.cyl(rim.x, rim.y, rim.z, rad * 1.12, rad * 1.12, 0.22, 20, M.woodDark, { q });
    }
    g.box(0, 10.4, 0, 2.2, 2.4, 2.2, M.stoneDark, { bevel: 0.2 });
    // door and steps
    g.box(0, 2.5, 8.85, 2.0, 2.4, 0.3, M.wood, { bevel: 0.08 });
    for (let i = 0; i < 6; i++) g.box(0, 1.25 - i * 0.23, 12.4 + i * 0.4, 3.6, 0.24, 0.42, M.stone, { bevel: 0.04 });
    for (const s of [-2, 2]) Kit.paperLantern(g, s, 3.3, 9.3, 0.34);
    return g.build();
  }

  // "Chord Gate" stele: rings, glyph plaques and a lantern crown
  function stele() {
    const g = new GB();
    for (let i = 0; i < 3; i++) g.box(0, 0.4 + i * 0.75, 0, 9 - i * 1.6, 0.8, 9 - i * 1.6, i % 2 ? M.stone : M.stoneDark, { bevel: 0.18 });
    g.cyl(0, 17, 0, 3.0, 1.7, 29, 4, M.vinyl, { q: Kit.yawQ(Math.PI / 4) });
    for (let k = 0; k < 5; k++) {
      const y = 6 + k * 5.4, R = 2.55 - k * 0.2;
      const t = new THREE.TorusGeometry(R, 0.17, 8, 40);
      g.add(t, new THREE.Matrix4().compose(V(0, y, 0), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), V(1, 1, 1)), M.brass);
      t.dispose();
      for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785 + k; g.beam(V(Math.sin(a) * R, y, Math.cos(a) * R), V(Math.sin(a) * R, y - 0.85, Math.cos(a) * R), 0.02, M.rope, 3); Kit.paperLantern(g, Math.sin(a) * R, y - 1.2, Math.cos(a) * R, 0.3, i % 2 ? M.lantern : M.lanternRed); }
    }
    g.cyl(0, 31.9, 0, 2.5, 0.5, 1.4, 4, tile, { q: Kit.yawQ(Math.PI / 4) });
    Kit.paperLantern(g, 0, 34.3, 0, 1.35, M.lantern);
    g.cyl(0, 36.8, 0, 0.28, 0.04, 2.2, 8, M.brass);
    return g.build();
  }

  // the lantern bearer, forty metres of carved stone
  function bearer() {
    const g = new GB();
    const stone = { c: [0.15, 0.118, 0.088], r: 0.68, t: 2 };
    g.cyl(0, 1.5, 0, 9.5, 8.5, 3, 24, M.stoneDark);
    g.cyl(0, 3.4, 0, 7.6, 7.2, 0.9, 24, M.stone);
    g.lathe(0, 3.8, 0, [[6.2, 0], [5.4, 3], [4.2, 9], [3.5, 15], [3.2, 19], [3.7, 21.5], [3.2, 23.5], [1.5, 25], [1.15, 26.2]], 32, stone);
    for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283; g.beam(V(Math.sin(a) * 6.1, 4, Math.cos(a) * 6.1), V(Math.sin(a) * 3.4, 20, Math.cos(a) * 3.4), 0.35, stone, 5); }
    g.sphere(0, 32.4, 0.2, 2.35, stone, 24, 18, V(0.95, 1.12, 1));
    const hood = new THREE.SphereGeometry(3.0, 24, 14, Math.PI * 0.82, Math.PI * 1.36);
    g.add(hood, new THREE.Matrix4().compose(V(0, 32.6, -0.25), new THREE.Quaternion(), V(1, 1.15, 1.1)), stone);
    hood.dispose();
    // both arms hold the lantern out toward the canyon (+z)
    for (const s of [-1, 1]) g.tube([V(s * 3.1, 25.5, 0), V(s * 3.9, 21.5, 2.6), V(s * 2.2, 23.4, 6.2), V(s * 0.7, 25.2, 7.6)], 0.95, stone, 24, 8);
    g.beam(V(0, 33.5, 8.2), V(0, 26.2, 8.2), 0.18, M.brass, 8);
    g.sphere(0, 23.2, 8.2, 2.5, { c: [1.0, 0.5, 0.16], r: 0.7, e: 5.5, t: 7 }, 28, 20, V(1, 1.18, 1));
    g.cyl(0, 26.4, 8.2, 1.5, 0.9, 0.7, 16, M.woodDark);
    g.cyl(0, 20.0, 8.2, 0.9, 1.5, 0.7, 16, M.woodDark);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; const t = new THREE.TorusGeometry(2.52, 0.06, 5, 40); g.add(t, new THREE.Matrix4().compose(V(0, 23.2, 8.2), Kit.yawQ(a), V(1, 1.18, 1)), M.woodDark); t.dispose(); }
    for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283; g.cyl(Math.sin(a) * 8.8, 3.35, Math.cos(a) * 8.8, 0.28, 0.2, 0.7, 8, M.stoneDark); Kit.paperLantern(g, Math.sin(a) * 8.8, 4.1, Math.cos(a) * 8.8, 0.26, M.lantern); }
    return g.build();
  }

  // a giant tuning fork: the note the first citizens tuned their bells to
  function fork() {
    const g = new GB();
    const brass = { c: [0.62, 0.42, 0.17], r: 0.24, m: 1 };
    g.box(0, 1.6, 0, 10, 3.2, 10, M.stoneDark, { bevel: 0.5 });
    g.box(0, 4.0, 0, 6.5, 1.6, 6.5, M.stone, { bevel: 0.3 });
    g.cyl(0, 9, 0, 1.25, 1.1, 9, 20, brass);
    const pts = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; pts.push(V(Math.cos(a) * 3.2, 17 + Math.sin(a) * 3.8, 0)); }
    g.tube(pts, 1.15, brass, 40, 16);
    for (const s of [-3.2, 3.2]) { g.cyl(s, 28, 0, 1.15, 1.15, 22, 20, brass); g.sphere(s, 39, 0, 1.15, brass, 20, 10); Kit.paperLantern(g, s, 41.4, 0, 0.8, M.lanternRed); }
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; Kit.paperLantern(g, Math.sin(a) * 5.4, 3.9, Math.cos(a) * 5.4, 0.3); }
    return g.build();
  }

  // ------------------------------------------------------------- the citizens'
  // materials
  const CITY_SURF = /* glsl */`
    if(type == 1.0){
      alb *= 0.75 + 0.7*vTint.x;
      alb.r *= 1.0 + 0.55*step(0.7, vTint.z);
      rough = clamp(rough + (vTint.y-0.5)*0.1, 0.07, 0.9);
    }
    if(type == 3.0 && vId > 0.5){
      float h = fract(vTint.y + (vId > 1.5 && vId < 2.5 ? 0.43 : 0.0));
      vec3 dye = h < 0.22 ? vec3(0.30,0.028,0.018) : h < 0.40 ? vec3(0.45,0.20,0.026) : h < 0.52 ? vec3(0.022,0.050,0.15) :
                 h < 0.64 ? vec3(0.018,0.11,0.10) : h < 0.80 ? vec3(0.44,0.32,0.15) : h < 0.90 ? vec3(0.13,0.022,0.085) : vec3(0.50,0.44,0.33);
      alb = dye*(0.78 + 0.45*vnoise3(P*1.7));
    }
    if(type == 7.0) emis *= 0.90 + 0.10*sin(uTime*5.1 + vTint.w*43.0 + floor(vObj.x*0.9)*3.7);
  `;
  const SWAY = /* glsl */`
    #ifdef USE_INSTANCING
    if(aId >= 100.0){
      float ph = instanceMatrix[3].x*0.37 + instanceMatrix[3].z*0.23;
      if(aId < 101.0){ float h = fract(aId) + 0.1; p.z += sin(uTime*2.1 + p.y*1.1 + p.x*1.7 + ph)*0.2*h; p.x += sin(uTime*1.3 + p.y*0.7 + ph)*0.05*h; }
      else if(aId >= 101.5){ p.z += sin(uTime*1.8 + p.x*2.0 + ph)*0.09*max(0.0, 2.8 - p.y); }
    }
    #endif`;
  const FLY = /* glsl */`
    #ifdef USE_INSTANCING
    {
      float ph = instanceMatrix[3].x*0.37 + instanceMatrix[3].z*0.23;
      p.x += sin(uTime*1.3 + ph)*0.7 + sin(uTime*2.9 + ph*2.0)*0.2 + sin(uTime*6.0 + p.y*5.0)*0.04*step(p.y, -1.0);
      p.y += sin(uTime*1.9 + ph*1.7)*0.45;
      p.z += sin(uTime*1.1 + ph)*0.5;
    }
    #endif`;

  // ================================================================ building
  function build(stage) {
    const rnd = U.rng(90210);
    const R = (a, b) => a + (b - a) * rnd();
    const tint = () => [rnd(), rnd(), rnd(), rnd()];
    tabulate();
    cameraSamples();

    const mat = objectMaterial({ tint: true, surf: CITY_SURF, anim: SWAY, side: THREE.DoubleSide });
    const kiteMat = objectMaterial({ tint: true, surf: CITY_SURF, anim: FLY, side: THREE.DoubleSide });
    const signMat = texturedMaterial(Art.signAtlas(), { atlas: true, emissive: 0.55, rough: 0.7, side: THREE.DoubleSide });

    const all = [];
    const S = (geos, dist, opt = {}) => { const s = new Scatter({ geos, mat, dist, cast: [true, true, false], ...opt }); all.push(s); return s; };
    const houses = Kit.houseSet();
    const hs = houses.map((h) => S(h.geos, [210, 850, 5200]));
    const byFloors = (lo, hi) => houses.map((h, i) => i).filter((i) => houses[i].floors >= lo && houses[i].floors <= hi);
    const LOW = byFloors(1, 2), MID = byFloors(2, 3), TALL = byFloors(3, 5);
    const post = [false, true].map((red) => S([Kit.lanternPost(0, red), Kit.lanternPost(1, red)], [170, 1100]));
    const rail = S([Kit.railSegment(0), Kit.railSegment(1)], [190, 750], { cell: 200 });
    const stalls = [1, 2, 3, 4].map((k) => S([Kit.stall(k, 0), Kit.stall(k, 1)], [180, 800]));
    const banner = S([Kit.banner(0), Kit.banner(1)], [220, 1400]);
    const laundry = [1, 2, 3, 4].map((k) => S([Kit.laundryLine(k * 17)], [420], { cast: [true] }));
    const strings = S([Kit.stringLanterns(0), Kit.stringLanterns(1)], [190, 1300]);
    const gardens = [1, 2, 3].map((k) => S([Kit.garden(k * 31, 0), Kit.garden(k * 31, 1)], [190, 900]));
    const kites = new Scatter({ geos: [Kit.kite(0), Kit.kite(1)], mat: kiteMat, dist: [500, 2200], cast: [false, false], pad: 20 });
    all.push(kites);
    const stairs = S([Kit.wallStairs(0), Kit.wallStairs(1)], [280, 1600], { pad: 20 });
    const marker = S([Kit.marker()], [520], { cast: [false] });
    const cliffs = [1, 2, 3, 4, 5].map((k) => S([Kit.cliffHome(k, 0), Kit.cliffHome(k, 1)], [230, 2200]));
    const spans = [58, 66, 78];
    const bridges = spans.map((w) => S([Kit.bridge(w, 0), Kit.bridge(w, 1)], [420, 5200], { pad: 45 }));
    const draw = S([Kit.drawbridge(0), Kit.drawbridge(1)], [420, 3200], { pad: 22 });
    const trees = S([lanternTree(0), lanternTree(1)], [320, 3200]);
    const pagodas = [1, 2, 3].map((k) => {
      const a = pagoda(k, 0), b = pagoda(k, 1);
      return { s: S([a.geo, b.geo], [380, 7000], { pad: 30 }), h: a.h, r: a.r };
    });
    const scopes = S([telescope()], [260], { cast: [true] });
    const ground = S([groundLantern()], [320], { cast: [false] });
    const signs = new Scatter({ geos: [new THREE.PlaneGeometry(1.05, 1.05)], mat: signMat, dist: [260], cast: [false] });
    all.push(signs);

    const ico = new THREE.IcosahedronGeometry(1.27, 0);
    const lights = new Scatter({ geos: [ico], mat: lanternLightMaterial(), dist: [2400], raw: true, cell: 200 });
    const glows = new Glows();

    // one lantern flame: its halo and the light it throws
    const WARM = [1.0, 0.47, 0.14], RED = [1.0, 0.17, 0.06];
    const flame = (s, c, y, { col = WARM, size = 0.28, light = 12, power = 13, glow = 1.5, off = null } = {}) => {
      World.sc(s, c, y, P);
      if (off) P.add(off);
      if (size > 0) glows.add(P.x, P.y, P.z, col[0] * glow, col[1] * glow, col[2] * glow, size);
      if (light > 0) lights.add(P.x, P.y, P.z, 0, light, [col[0] * power, col[1] * power, col[2] * power, rnd()]);
    };
    const put = (scatter, s, c, y, yaw, scale = 1, t = null) => { World.sc(s, c, y, P); scatter.add(P.x, P.y, P.z, yaw, scale, t || tint()); };
    // a point in the local frame of something placed at (s, c) with yaw
    const local = (s, c, yaw, x, y, z) => {
      World.sc(s, c, y, P);
      return P.add(V(Math.cos(yaw) * x + Math.sin(yaw) * z, 0, -Math.sin(yaw) * x + Math.cos(yaw) * z));
    };
    const flameAt = (p, opt) => {
      const o = { col: WARM, size: 0.28, light: 12, power: 13, glow: 1.5, ...opt };
      if (o.size > 0) glows.add(p.x, p.y, p.z, o.col[0] * o.glow, o.col[1] * o.glow, o.col[2] * o.glow, o.size);
      if (o.light > 0) lights.add(p.x, p.y, p.z, 0, o.light, [o.col[0] * o.power, o.col[1] * o.power, o.col[2] * o.power, rnd()]);
    };

    const eS = World.edgeS;
    // -------------------------------------------------- reserved places
    const reserved = [];       // { j, s, half, lo, hi }: nothing ordinary is built here
    const reserve = (j, s, half) => reserved.push({ j, s, half });
    const isReserved = (j, s, half) => reserved.some((q) => q.j === j && Math.abs(s - q.s) < q.half + half);

    // the Edge of the Song, and the observatory
    const obs = { j: 1, s: 960 };
    obs.c = (cA(1, obs.s) + cB(1, obs.s)) / 2;
    reserve(1, obs.s, 24);
    reserve(1, eS - 8, 30);
    reserve(2, eS - 8, 30);

    // ---------------------------------------------------------- plazas
    for (let j = J0; j <= J1; j++) {
      let s = S0 + R(40, 260);
      while (s < S1 - 40) {
        const W = cB(j, s) - cA(j, s);
        const half = R(15, 23);
        if (W > 52 && !isReserved(j, s, half + 6)) {
          const mid = j === -1 ? cA(j, s) + 30 : (cA(j, s) + cB(j, s)) / 2;
          info.plazas.push({ j, s, c: mid, half, depth: Math.min(W / 2 - 9, 28) });
          reserve(j, s, half);
        }
        s += R(190, 330);
      }
    }

    // ---------------------------------------------------------- terraces
    // gardens, benches and ground lanterns: life that stays under the sightline
    const lowThings = (s, c, yaw, room) => {
      info.low.push({ s, c });
      if (room > 1.3) put(gardens[Math.floor(rnd() * 3)], s, c, 0, yaw + R(-0.2, 0.2));
      for (let i = 0; i < 3; i++) {
        const x = R(-4, 4), z = R(-4, 4);
        if (roomAt(s + x, c + z, 0.3) < 0.9) continue;
        put(ground, s + x, c + z, 0, R(0, 6.3));
        flame(s + x, c + z, 0.62, { size: 0.13, light: 7, power: 5 });
      }
    };
    const placeHouse = (j, s, c, yaw, pool, front) => {
      let i = pool[Math.floor(rnd() * pool.length)];
      let v = houses[i];
      const room = roomAt(s, c, Math.max(v.w, v.d) / 2);
      if (room < v.h + 1.2) {
        const lower = LOW.filter((k) => houses[k].h + 1.2 <= room);
        if (!lower.length) { lowThings(s, c, yaw, room); return false; }
        i = lower[Math.floor(rnd() * lower.length)];
        v = houses[i];
      }
      put(hs[i], s, c, 0, yaw);
      // windows seen from far away
      if (rnd() < 0.5) { const p = local(s, c, yaw, R(-2, 2), R(1.6, v.h - 0.8), v.d / 2 + 0.6); glows.add(p.x, p.y, p.z, 1.15, 0.58, 0.2, R(0.5, 1.1), 1); }
      if (front && rnd() < 0.42) {
        const p = local(s, c, yaw, (rnd() < 0.5 ? -1 : 1) * (v.w / 2 - 0.7), 3.05, v.d / 2 + 0.62);
        signs.add(p.x, p.y, p.z, yaw + Math.PI / 2, R(0.8, 1.15), [rnd(), rnd() * 0.8, 0, 0]);
      }
      return true;
    };
    const terrace = (j, side, offset, pool, minW, front) => {
      let s = S0 + R(0, 12);
      while (s < S1) {
        const w = 8.6;
        if (cB(j, s) - cA(j, s) < minW) { s += 18; continue; }
        const sc = s + w / 2;
        if (isReserved(j, sc, 5)) { s += 4; continue; }
        const d = R(0, 0.9);
        placeHouse(j, sc, inset(j, side, sc, offset + 3.8 + d), faceOut(j, side, sc), pool, front);
        s += w * R(0.9, 1.08) + (rnd() < 0.14 ? R(4, 9) : R(-0.6, 0.5));
      }
    };
    for (let j = J0; j <= J1; j++) {
      const far = j >= 10;
      for (const side of [1, -1]) {
        if (j === -1 && side < 0) continue;           // the outer plain stays open
        terrace(j, side, 7.2, LOW.concat(MID), 40, true);
        terrace(j, side, 21.5, MID.concat(TALL), 66, !far);
      }
      if (j === -1) continue;
      // the spine of the land: taller houses, gardens, pagodas
      let s = S0 + R(0, 30);
      while (s < S1) {
        const A = cA(j, s), B = cB(j, s), free = B - A - 62;
        if (free < 11 || isReserved(j, s, 9)) { s += 10; continue; }
        const c = (A + B) / 2 + (rnd() - 0.5) * Math.max(0, free - 12);
        const k = rnd();
        if (k < 0.60) { placeHouse(j, s, c, s / World.r0 + (rnd() < 0.5 ? 0 : Math.PI) + R(-0.12, 0.12), TALL, false); s += R(9.5, 12); }
        else if (k < 0.86) { put(gardens[Math.floor(rnd() * 3)], s, c, 0, s / World.r0 + R(-0.3, 0.3)); if (rnd() < 0.4) { put(post[0], s + 4, c + 2, 0, s / World.r0); flame(s + 4.55, c + 2, 2.82, { light: 11 }); } s += R(8, 12); }
        else if (k < 0.90 && free > 15) {
          const p = pagodas[Math.floor(rnd() * 3)];
          if (roomAt(s, c, p.r) > p.h) {
            put(p.s, s, c, 0, s / World.r0 + R(0, 1));
            for (let t = 1; t < 5; t++) flame(s, c, t * 4 + 0.3, { size: 0, light: 15, power: 10 });
            glows.add(...World.sc(s, c, p.h - 2, P).toArray(), 1.7, 0.8, 0.28, 1.6);
          }
          s += R(14, 20);
        } else { put(laundry[Math.floor(rnd() * 4)], s, c, 0, s / World.r0 + R(-0.2, 0.2)); s += R(8, 10); }
      }
    }

    // ---------------------------------------------------------- rims and streets
    for (let j = J0; j <= J1; j++) {
      for (const side of [1, -1]) {
        if (j === -1 && side < 0) {
          // only a rail at the far rim of the outer plain
          for (let s = S0; s < S1; s += 4) put(rail, s, inset(j, side, s, 0.5), 0, yawRim(j, side, s));
          continue;
        }
        for (let s = S0; s < S1; s += 4) put(rail, s, inset(j, side, s, 0.5), 0, yawRim(j, side, s));
        // lantern posts along the promenade; beside the travelled canyons they
        // stand every 11 m (the wall shader mirrors exactly these)
        const regular = j <= 2;
        let s = regular ? Math.ceil(S0 / 11) * 11 + 4.95 : S0 + R(0, 9);
        while (s < S1) {
          const c = inset(j, side, s, 1.9);
          if (roomAt(s, c, 0.4) > 3.6) {
            const red = rnd() < 0.16 || Math.abs(s - eS) < 60;
            const yaw = yawRim(j, side, s);
            put(post[red ? 1 : 0], s, c, 0, yaw);
            flameAt(local(s, c, yaw, 0.55, 2.82, 0), { col: red ? RED : WARM });
          }
          s += regular ? 11 : R(8.5, 13.5);
        }
        // stalls, banners and telescopes on the promenade
        s = S0 + R(0, 40);
        while (s < S1) {
          const k = rnd(), c = inset(j, side, s, 5.1);
          if (k < 0.55) {
            if (roomAt(s, c, 2) > 3.4) {
              const yaw = faceOut(j, side, s);
              put(stalls[Math.floor(rnd() * 4)], s, c, 0, yaw);
              info.stalls.push({ j, side, s, c, yaw });
              flameAt(local(s, c, yaw, 0, 2.2, 1.35), { light: 9, size: 0.2, power: 9 });
            }
          } else if (k < 0.82) { if (roomAt(s, c, 1) > 7.6) put(banner, s, c + side * 1.2, 0, yawRim(j, side, s) + R(-0.5, 0.5)); }
          else if (side > 0) {
            const cc = inset(j, side, s, 1.5);
            put(scopes, s, cc, 0, faceOut(j, side, s));
            info.scopes.push({ j, side, s, c: cc, yaw: faceOut(j, side, s) });
          }
          s += R(22, 52);
        }
        // the street behind the first terrace
        s = S0 + R(0, 12);
        while (s < S1) {
          if (cB(j, s) - cA(j, s) > 44 && !isReserved(j, s, 3)) {
            const c = inset(j, side, s, 18.7);
            if (roomAt(s, c, 1) > 5) {
              if (rnd() < 0.42) {
                const yaw = yawRim(j, side, s) + Math.PI / 2 + R(-0.25, 0.25);
                put(strings, s, c, 0, yaw);
                for (const x of [-3.8, 0, 3.8]) flameAt(local(s, c, yaw, x, 3.5, 0), { light: x === 0 ? 11 : 0, size: 0.18, power: 11 });
              } else {
                const yaw = yawRim(j, side, s) + (rnd() < 0.5 ? 0 : Math.PI);
                const red = rnd() < 0.12;
                put(post[red ? 1 : 0], s, c, 0, yaw);
                flameAt(local(s, c, yaw, 0.55, 2.82, 0), { col: red ? RED : WARM });
              }
            }
          }
          s += R(11, 19);
        }
      }
    }

    // ---------------------------------------------------------- plazas' life
    const kiteLines = new GB();
    for (const q of info.plazas) {
      const a = q.s / World.r0;
      if (roomAt(q.s, q.c, 6) > 16) {
        put(trees, q.s, q.c, 0, a);
        flame(q.s, q.c, 14.3, { size: 0.45, light: 0, glow: 1.6 });
        flame(q.s, q.c, 7.5, { size: 0, light: 24, power: 34 });
      }
      const n = 7 + Math.floor(rnd() * 5);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * 6.283 + rnd() * 0.3;
        const s = q.s + Math.cos(th) * (q.half - 4), c = q.c + Math.sin(th) * (q.depth - 4);
        if (roomAt(s, c, 2) < 3.6) continue;
        const yaw = Math.atan2(q.s - s, q.c - c) + a;         // front toward the middle
        put(stalls[Math.floor(rnd() * 4)], s, c, 0, yaw);
        info.stalls.push({ j: q.j, side: 0, s, c, yaw });
        flameAt(local(s, c, yaw, 0, 2.2, 1.35), { light: 9, size: 0.2, power: 9 });
      }
      for (const [sx, sc] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const s = q.s + sx * q.half * 0.92, c = q.c + sc * q.depth * 0.9;
        if (roomAt(s, c, 1) > 8) put(banner, s, c, 0, a + R(-3, 3));
        if (rnd() < 0.6) put(gardens[Math.floor(rnd() * 3)], q.s + sx * q.half * 0.5, q.c + sc * q.depth * 0.82, 0, a);
      }
      for (let i = 0; i < 4; i++) {
        const th = (i / 4) * 6.283 + 0.4, s = q.s + Math.cos(th) * 8, c = q.c + Math.sin(th) * 8;
        const yaw = a - th;
        if (roomAt(s, c, 7) > 5) { put(strings, s, c, 0.4, yaw); flameAt(local(s, c, yaw, 0, 3.9, 0), { light: 10, size: 0.18 }); }
      }
      if (rnd() < 0.75) {
        for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) {
          const s = q.s + R(-14, 14), c = q.c + R(-12, 12), y = R(17, 34);
          put(kites, s + 6, c, y, a + R(-0.6, 0.6), R(1.0, 1.7));
          const from = World.sc(s, c, 1.2, V(0, 0, 0)), to = World.sc(s + 6, c, y - 1.2, V(0, 0, 0));
          const mid = from.clone().lerp(to, 0.5).add(V(0, -2.2, 0));
          kiteLines.beam(from, mid, 0.025, M.rope, 3);
          kiteLines.beam(mid, to, 0.025, M.rope, 3);
        }
      }
    }
    if (kiteLines.count) stage.add(new THREE.Mesh(kiteLines.build(), mat), stage.record);

    // ---------------------------------------------------------- the canyon walls
    // homes dug into the upper walls, stairs to the high-water mark, warnings
    const wallC = (g, side, s, y) => (side > 0 ? cA(g, s) + y : cB(g + 1, s) - y);      // side +1: outer wall
    const wallYaw = (g, side, s) => (side > 0 ? faceOut(g, 1, s) : faceOut(g + 1, -1, s));
    const quietWall = (g, s) => g === 1 && s > eS - 90 && s < eS + 1750;
    for (let g = -1; g <= 6; g++) {
      for (const side of [1, -1]) {
        let s = S0 + R(0, 20);
        while (s < S1) {
          const cluster = vnoiseJS(s * 0.011 + g * 7 + side * 3);
          if (!quietWall(g, s) && cluster > 0.36) {
            const y = -R(3.2, 6.8), k = Math.floor(rnd() * 5);
            const c = wallC(g, side, s, y) - side * 1.0, yaw = wallYaw(g, side, s);
            put(cliffs[k], s, c, y, yaw);
            info.cliffs.push({ s, c, y, yaw });
            flameAt(local(s, c, yaw, 1.3, y + 1.9, 0.9), { light: 9, size: 0.2, power: 10 });
            s += R(5.5, 9);
          } else s += R(8, 22);
        }
        s = S0 + R(0, 80);
        while (s < S1) {
          if (!quietWall(g, s)) {
            // stairs: local +z climbs back toward the land
            const yaw = wallYaw(g, side, s) + Math.PI;
            const c = side > 0 ? cA(g, s) : cB(g + 1, s);
            put(stairs, s, c, 0.05, yaw);
            flameAt(local(s, c, yaw, 7.8, -9.0, -12.4), { col: RED, light: 8, size: 0.22, power: 8 });
          }
          s += R(70, 130);
        }
        if (g >= 0 && g <= 2) {
          for (let ss = S0 + 11; ss < S1; ss += 38) {
            if (quietWall(g, ss)) continue;                  // nobody builds on the song
            const y = -8.6, c = wallC(g, side, ss, y) - side * 0.2;
            const yaw = wallYaw(g, side, ss) + Math.PI;
            put(marker, ss, c, y, yaw);
            flameAt(local(ss, c, yaw, 0, y + 0.4, -0.1), { col: RED, light: 7, power: 6, size: 0.16, glow: 0.9 });
          }
        }
      }
    }
    // beyond the Edge nobody builds on the song; they only lower lanterns to read it
    {
      const rope = new GB();
      for (let s = eS + 6; s < eS + 1760; s += R(11, 17)) {
        for (const side of [1, -1]) {
          const ss = s + R(-5, 5);
          const rim = side > 0 ? cA(1, ss) : cB(2, ss), yaw = wallYaw(1, side, ss);
          const drop = R(2.0, 4.4);
          // the wall leans away at 45 degrees, so the boom must reach out as far as the lantern hangs
          const out = drop + 1.7;
          const head = local(ss, rim, yaw, 0, 2.2, out).clone(), foot = local(ss, rim, yaw, 0, 0, -0.9).clone();
          const tip = local(ss, rim, yaw, 0, -drop, out).clone();
          rope.beam(foot, head, 0.07, M.woodDark, 5);
          rope.beam(head, tip.clone().add(V(0, 0.4, 0)), 0.018, M.rope, 3);
          Kit.paperLantern(rope, tip.x, tip.y, tip.z, 0.42, rnd() < 0.2 ? M.lanternRed : M.lantern);
          flameAt(tip, { size: 0.34, light: 34, power: 62 });
        }
      }
      stage.add(new THREE.Mesh(rope.build(), mat), stage.record);
    }
    // drawbridges, raised for the Passing, on the grooves the stylus travels
    for (const g of [-1, 0, 1]) {
      for (let s = S0 + 90 + (g + 1) * 70; s < S1; s += 240) {
        if (quietWall(g, s) || Math.abs(s - eS) < 70) continue;
        for (const side of [1, -1]) {
          const c = side > 0 ? cA(g, s) : cB(g + 1, s), yaw = wallYaw(g, side, s);
          if (roomAt(s, c, 4) < 18) continue;
          put(draw, s, c, 0, yaw);
          for (const x of [-1.8, 1.8]) flameAt(local(s, c, yaw, x, 14.6, -5.0), { col: RED, size: 0.34, light: 14, power: 14 });
        }
      }
    }
    // bridges and cable lines over the grooves still to be played
    const cables = new Map();
    for (let g = 2; g < J1; g++) {
      let s = S0 + R(60, 300);
      while (s < S1) {
        const o = cA(g, s), i = cB(g + 1, s), span = o - i + 8;
        const k = span < 62 ? 0 : span < 72 ? 1 : 2;
        put(bridges[k], s, (o + i) / 2, 0.1, s / World.r0, [1, 1, span / spans[k]]);
        info.bridges.push({ s, c: (o + i) / 2, span });
        for (const e of [-1, 1]) for (const x of [-1.6, 1.6]) flame(s + x, (o + i) / 2 + (e * span) / 2, 3.8, { size: 0.3, light: x < 0 ? 14 : 0 });
        flame(s, (o + i) / 2, 4.6, { size: 0, light: 16, power: 9 });
        s += R(260, 430);
      }
      s = S0 + R(30, 200);
      while (s < S1) {
        const o = cA(g, s) + 3, i = cB(g + 1, s) - 3;
        const key = Math.floor((s - S0) / 1024) * 4 + Math.floor((g + 1) / 6);
        if (!cables.has(key)) cables.set(key, new GB());
        const gb = cables.get(key);
        const a = World.sc(s, i, 6.5, V(0, 0, 0)), b = World.sc(s + R(-6, 6), o, 6.5, V(0, 0, 0));
        const mid = (u) => a.clone().lerp(b, u).add(V(0, -3.5 * 4 * u * (1 - u), 0));
        for (let n = 0; n < 12; n++) gb.beam(mid(n / 12), mid((n + 1) / 12), 0.045, M.rope, 3);
        for (const e of [a, b]) gb.beam(V(e.x, 0, e.z), e, 0.14, M.woodDark, 5);
        for (let n = 1; n < 8; n++) { const p = mid(n / 8).add(V(0, -0.45, 0)); Kit.paperLantern(gb, p.x, p.y, p.z, 0.28, n % 3 ? M.lantern : M.lanternRed, 1); glows.add(p.x, p.y, p.z, 1.4, 0.66, 0.2, 0.28); }
        const u = R(0.2, 0.8), car = mid(u).add(V(0, -1.6, 0));
        gb.box(car.x, car.y, car.z, 1.8, 1.5, 2.2, M.wood, { bevel: 0.2 });
        gb.box(car.x, car.y + 1.0, car.z, 2.2, 0.2, 2.6, M.red, { bevel: 0.06 });
        gb.beam(V(car.x, car.y + 1.1, car.z), mid(u), 0.05, M.rope, 3);
        flameAt(car.clone().add(V(0, -1.1, 0)), { light: 12, size: 0.3 });
        s += R(210, 380);
      }
    }
    for (const gb of cables.values()) stage.add(new THREE.Mesh(gb.build(), mat), stage.record, { cast: true });

    // ---------------------------------------------------------- landmarks
    const mesh = (geo, s, c, y, yaw, cast = true) => {
      const m = new THREE.Mesh(geo, mat);
      World.sc(s, c, y, m.position);
      m.rotation.y = yaw;
      m.updateMatrix();
      stage.add(m, stage.record, { cast });
      return m;
    };
    {
      const yaw = obs.s / World.r0 + Math.PI;              // looks toward the label
      mesh(observatory(), obs.s, obs.c, 0, yaw);
      for (let i = 0; i < 6; i++) flame(obs.s + Math.cos(i) * 10, obs.c + Math.sin(i) * 10, 11.4, { size: 0.3, light: 14 });
      for (let i = -3; i <= 3; i++) {
        const s = obs.s + i * 3.4, c = cA(1, s) + 1.4, yy = faceOut(1, 1, s);
        put(scopes, s, c, 0, yy);
        info.scopes.push({ j: 1, side: 1, s, c, yaw: yy });
      }
      info.monuments.observatory = obs;
    }
    {
      // the Edge of the Song
      const sA = eS + 2;
      const cOut = cA(1, sA) + 12.5, cIn = cB(2, sA) - 12.5;
      const g1 = stele();
      mesh(g1, sA, cOut, 0, sA / World.r0);
      mesh(g1, sA, cIn, 0, sA / World.r0);
      for (const c of [cOut, cIn]) {
        flame(sA, c, 34.3, { size: 1.6, light: 46, power: 120, glow: 1.9 });
        for (let k = 0; k < 4; k++) flame(sA + Math.cos(k * 1.57) * 3.4, c + Math.sin(k * 1.57) * 3.4, 6 + k * 5.4, { size: 0.4, light: 17 });
      }
      const bs = eS - 22, bc = cA(1, bs) + 22;
      mesh(bearer(), bs, bc, 0, faceOut(1, 1, bs));
      flameAt(local(bs, bc, faceOut(1, 1, bs), 0, 23.2, 8.2), { size: 3.0, light: 60, power: 260, glow: 1.3 });
      const fs = eS - 16, fc = cB(2, fs) - 22;
      mesh(fork(), fs, fc, 0, fs / World.r0 + Math.PI / 2);
      for (const x of [-3.2, 3.2]) flame(fs + x, fc, 41.4, { col: RED, size: 0.9, light: 30, power: 50 });
      // banners and a line of red lanterns marking the place on both rims
      for (let i = -6; i <= 6; i++) {
        if (i === 0) continue;
        for (const [j, side] of [[1, 1], [2, -1]]) {
          const s = eS + i * 5.5, c = inset(j, side, s, 4.2);
          if (Math.abs(i) < 5 && i % 2) put(banner, s, c + side * 2, 0, s / World.r0 + R(-0.3, 0.3), 1.35);
          put(post[1], s, inset(j, side, s, 1.1), 0, yawRim(j, side, s));
          flameAt(local(s, inset(j, side, s, 1.1), yawRim(j, side, s), 0.55, 2.82, 0), { col: RED });
        }
      }
      info.monuments.edge = { s: eS, cOut, cIn };
    }

    // ---------------------------------------------------------- paving
    {
      const paveMat = objectMaterial({ side: THREE.DoubleSide });
      const stone = { c: [0.050, 0.040, 0.032], r: 0.4, t: 10 };
      const plazaStone = { c: [0.085, 0.062, 0.044], r: 0.34, t: 10 };
      const BLOCK = 384;
      for (let b0 = S0; b0 < S1; b0 += BLOCK) {
        for (const [ja, jb] of [[J0, 3], [4, 9], [10, J1]]) {
          const g = new GB();
          const strip = (s0, s1, fa, fb, m, y) => {
            const a = World.sc(s0, fa(s0), y, V(0, 0, 0)), b = World.sc(s0, fb(s0), y, V(0, 0, 0));
            const c = World.sc(s1, fb(s1), y, V(0, 0, 0)), d = World.sc(s1, fa(s1), y, V(0, 0, 0));
            g.quad(a, b, c, d, m);
          };
          for (let j = ja; j <= jb; j++) {
            for (let s = b0; s < Math.min(S1, b0 + BLOCK); s += 6) {
              for (const side of [1, -1]) {
                if (j === -1 && side < 0) continue;
                const lo = (d) => (x) => inset(j, side, x, d);
                const [p, q] = side > 0 ? [lo(0.15), lo(6.8)] : [lo(6.8), lo(0.15)];
                strip(s, s + 6, p, q, stone, 0.05);
                if (cB(j, s) - cA(j, s) > 44) {
                  const [u, v] = side > 0 ? [lo(16.2), lo(21.2)] : [lo(21.2), lo(16.2)];
                  strip(s, s + 6, u, v, stone, 0.06);
                }
              }
            }
          }
          for (const q of info.plazas) {
            if (q.j < ja || q.j > jb || q.s < b0 || q.s >= b0 + BLOCK) continue;
            // a round plaza with a raised ring around the tree
            const n = 48;
            for (let i = 0; i < n; i++) {
              const t0 = (i / n) * 6.283, t1 = ((i + 1) / n) * 6.283;
              const at_ = (t, k, y) => World.sc(q.s + Math.cos(t) * q.half * k, q.c + Math.sin(t) * q.depth * k, y, V(0, 0, 0));
              g.tri(at_(0, 0, 0.09), at_(t1, 0.42, 0.09), at_(t0, 0.42, 0.09), plazaStone);
              g.quad(at_(t0, 0.42, 0.09), at_(t1, 0.42, 0.09), at_(t1, 0.5, 0.09), at_(t0, 0.5, 0.09), M.stone);
              g.quad(at_(t0, 0.5, 0.09), at_(t1, 0.5, 0.09), at_(t1, 1.0, 0.09), at_(t0, 1.0, 0.09), plazaStone);
            }
          }
          if (g.count) stage.add(new THREE.Mesh(g.build(), paveMat), stage.record);
        }
      }
    }

    // ---------------------------------------------------------- the far city
    {
      const r2 = U.rng(1234);
      for (let j = -1; j <= 70; j++) {
        for (const lane of [0.12, 0.5, 0.86]) {
          let s = -26000 + r2() * 40;
          while (s < 34000) {
            const step = 17 + Math.abs(s - 1500) / 260 + Math.max(0, j - 16) * 0.7;
            s += step * (0.5 + r2());
            if (j <= J1 && s > S0 && s < S1) continue;
            if (j === -1 && lane > 0.3) continue;
            if (vnoiseJS(s * 0.004 + j * 13.1) < 0.3) continue;
            const [a, b] = World.land(j, s / World.r0);
            const c = a + (b - a) * (lane + (r2() - 0.5) * 0.18);
            World.sc(s, c, 2.5 + r2() * 5, P);
            const k = 0.7 + r2() * 0.9, red = r2() < 0.1;
            glows.add(P.x, P.y, P.z, 1.2 * k, (red ? 0.25 : 0.62) * k, (red ? 0.08 : 0.22) * k, 1.4 + r2() * 1.8, 1);
          }
        }
      }
    }

    // ---------------------------------------------------------- assemble
    for (const s of all) { s.finalize(stage, stage.record); stage.scatters.push(s); }
    stage.lights = lights;              // citizens add theirs; uploaded last
    stage.glows = glows;
    info.counts = { houses: hs.reduce((a, s) => a + s.total, 0), lights: lights.total, glows: glows.size.length };
    info.cA = cA; info.cB = cB; info.inset = inset; info.yawRim = yawRim; info.faceOut = faceOut;
    info.roomAt = roomAt; info.isReserved = isReserved;
  }

  const vnoiseJS = (x) => {
    const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f);
    const h = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    return h(i) * (1 - k) + h(i + 1) * k;
  };

  MODULES.push({ name: 'raising the city', build });
  return { info };
})();
