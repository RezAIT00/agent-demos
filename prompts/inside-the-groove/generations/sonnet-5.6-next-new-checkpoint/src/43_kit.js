// ============================================================================
// The citizens' building kit. 1 unit = 1 m (a citizen is 1.75 m, a door 2.2 m,
// a railing 1.1 m). Fronts face +z.
// ============================================================================
const Kit = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const yawQ = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);

  const M = {
    vinyl: { c: [0.011, 0.0098, 0.0100], r: 0.22, t: 1 },
    vinylDull: { c: [0.016, 0.014, 0.0135], r: 0.42, t: 1 },
    trim: { c: [0.060, 0.046, 0.034], r: 0.45, t: 4 },
    stone: { c: [0.13, 0.105, 0.080], r: 0.78, t: 2 },
    stoneDark: { c: [0.048, 0.040, 0.034], r: 0.7, t: 2 },
    wood: { c: [0.16, 0.085, 0.040], r: 0.55, t: 4 },
    woodDark: { c: [0.065, 0.034, 0.018], r: 0.6, t: 4 },
    brass: { c: [0.70, 0.47, 0.18], r: 0.28, m: 1 },
    cloth: { c: [0.40, 0.40, 0.40], r: 0.85, t: 3, id: 1 },      // tinted per instance
    cloth2: { c: [0.40, 0.40, 0.40], r: 0.85, t: 3, id: 2 },
    linen: { c: [0.42, 0.37, 0.28], r: 0.9, t: 3 },
    leaf: { c: [0.075, 0.17, 0.115], r: 0.7, t: 8 },
    leaf2: { c: [0.22, 0.24, 0.11], r: 0.7, t: 8 },
    flower: { c: [0.26, 0.075, 0.062], r: 0.7, t: 8 },
    soil: { c: [0.030, 0.020, 0.012], r: 0.95, t: 2 },
    lantern: { c: [1.0, 0.47, 0.13], r: 0.8, e: 7.5, t: 7 },
    lanternRed: { c: [1.0, 0.20, 0.07], r: 0.8, e: 6.5, t: 7 },
    lampRed: { c: [1.0, 0.05, 0.02], r: 0.5, e: 5.0 },
    white: { c: [0.45, 0.43, 0.38], r: 0.55 },
    red: { c: [0.38, 0.030, 0.018], r: 0.4 },
    rope: { c: [0.20, 0.15, 0.085], r: 0.9, t: 4 },
    pane: { c: [1, 0.7, 0.4], r: 0.08, e: 2.6, t: 6 },
  };
  const mat = (m, o) => ({ ...m, ...o });

  // a lit window: pane, frame, sill
  function window_(g, x, y, z, w, h, ry, id, lod) {
    const q = yawQ(ry), n = V(0, 0, 1).applyQuaternion(q), r = V(1, 0, 0).applyQuaternion(q);
    const c = V(x, y, z);
    const p = (dx, dy, dz) => c.clone().addScaledVector(r, dx).addScaledVector(n, dz).add(V(0, dy, 0));
    const pane = mat(M.pane, { id });
    g.quad(p(-w / 2, -h / 2, 0.025), p(w / 2, -h / 2, 0.025), p(w / 2, h / 2, 0.025), p(-w / 2, h / 2, 0.025), pane);
    if (lod > 0) return;
    const f = (dx, dy, sx, sy, sz) => { const o = p(dx, dy, 0.05); g.box(o.x, o.y, o.z, sx, sy, sz, M.trim, { bevel: 0.02, q }); };
    f(0, h / 2 + 0.06, w + 0.24, 0.12, 0.16);
    f(0, -h / 2 - 0.05, w + 0.3, 0.1, 0.22);
    f(-w / 2 - 0.045, 0, 0.09, h, 0.12);
    f(w / 2 + 0.045, 0, 0.09, h, 0.12);
    const o = p(0, 0, 0.045);
    g.box(o.x, o.y, o.z, 0.045, h, 0.04, M.woodDark, { bevel: 0, q });
  }

  function railing(g, a, b, mat_ = M.woodDark, step = 0.8) {
    const d = b.clone().sub(a), len = d.length(), n = Math.max(1, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const p = a.clone().addScaledVector(d, i / n);
      g.box(p.x, p.y + 0.55, p.z, 0.075, 1.1, 0.075, mat_, { bevel: 0 });
    }
    g.beam(a.clone().add(V(0, 1.09, 0)), b.clone().add(V(0, 1.09, 0)), 0.055, mat_, 6);
    g.beam(a.clone().add(V(0, 0.58, 0)), b.clone().add(V(0, 0.58, 0)), 0.032, mat_, 5);
  }

  function paperLantern(g, x, y, z, r, mat_ = M.lantern, lod = 0) {
    g.sphere(x, y, z, r, mat_, lod ? 6 : 12, lod ? 4 : 9, V(1, 1.22, 1));
    if (lod) return;
    g.cyl(x, y + r * 1.25, z, r * 0.5, r * 0.42, r * 0.22, 10, M.woodDark);
    g.cyl(x, y - r * 1.25, z, r * 0.42, r * 0.5, r * 0.22, 10, M.woodDark);
    g.cyl(x, y - r * 1.75, z, r * 0.05, r * 0.18, r * 0.75, 6, M.red);
  }

  function lintTuft(g, x, y, z, r, rnd, mat_ = M.leaf, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, h = r * (0.7 + 1.3 * rnd()), lean = rnd() * 0.75;
      const tip = V(x + Math.cos(a) * h * lean, y + h * (1 - 0.35 * lean), z + Math.sin(a) * h * lean);
      const mid = V((x + tip.x) / 2, y + h * 0.65, (z + tip.z) / 2);
      g.tri(V(x - 0.04, y, z), mid, V(x + 0.04, y, z), mat_);
      g.tri(mid, tip, V(mid.x + 0.05, mid.y, mid.z + 0.03), mat_);
    }
    g.sphere(x, y + r * 0.35, z, r * 0.55, mat_, 7, 5, V(1, 0.75, 1));
  }

  // ------------------------------------------------------------------ houses ---
  // a terraced house carved from the record, with its life on show
  function house(seed, floors, lod) {
    const r = U.rng(seed * 7919 + 13);
    const g = new GB();
    const W = 5.6 + r() * 3.6, D = 6.0 + r() * 2.6, H = 3.0;
    const style = Math.floor(r() * 6);
    const vm = M.vinyl;
    let w = W, d = D, zc = 0, y = 0;
    if (lod === 2) {
      for (let f = 0; f < floors; f++) {
        if (f > 0 && r() < 0.55) { d -= 0.9; zc -= 0.45; }
        g.box(0, y + H / 2, zc, w, H, d, vm, { bevel: 0 });
        const z = zc + d / 2 + 0.03;
        const x = (r() - 0.5) * (w - 2.4);
        g.quad(V(x - 0.8, y + 0.9, z), V(x + 0.8, y + 0.9, z), V(x + 0.8, y + 2.2, z), V(x - 0.8, y + 2.2, z), mat(M.pane, { id: f * 5 + 1 }));
        y += H;
      }
      return { geo: g.build(), w: W, d: D, h: y };
    }
    if (lod === 0) g.box(0, 0.18, 0, W + 0.5, 0.36, D + 0.5, M.stoneDark, { bevel: 0.1 });
    const doorX = (r() - 0.5) * (W - 3.0);
    for (let f = 0; f < floors; f++) {
      if (f > 0) {
        if (r() < 0.6) { const s = 1.0 + r() * 0.7; d -= s; zc -= s / 2; }
        if (r() < 0.3) { w -= 0.8 + r(); }
      }
      g.box(0, y + H / 2, zc, w, H - 0.02, d, f === 0 && style === 4 ? M.stone : vm, { bevel: lod ? 0 : 0.22 });
      // string course between floors, catching the light
      if (lod === 0) g.box(0, y + H - 0.05, zc, w + 0.22, 0.14, d + 0.22, style % 2 ? M.trim : M.vinylDull, { bevel: 0.05 });
      const front = zc + d / 2;
      const nW = Math.max(1, Math.floor((w - 0.8) / 1.9));
      for (let i = 0; i < nW; i++) {
        const x = ((i + 0.5) / nW - 0.5) * (w - 0.7);
        if (f === 0 && Math.abs(x - doorX) < 1.3) continue;
        window_(g, x, y + 1.62, front, 0.95, 1.18, 0, f * 8 + i, lod);
      }
      const nS = Math.max(1, Math.floor((d - 1.5) / 2.6));
      for (const s of [-1, 1]) for (let i = 0; i < nS; i++) {
        if (r() < 0.3) continue;
        window_(g, (s * w) / 2, y + 1.62, zc + ((i + 0.5) / nS - 0.5) * (d - 1), 0.8, 1.05, (s * Math.PI) / 2, f * 8 + 20 + i + s, lod);
      }
      if (r() < 0.8) window_(g, (r() - 0.5) * (w - 2), y + 1.62, zc - d / 2, 0.8, 1.0, Math.PI, f * 8 + 40, lod);
      if (lod === 0 && f > 0) {
        // balcony with a rail and a pot or two
        if (r() < 0.55) {
          const bw = Math.min(w - 0.4, 2.2 + r() * 2.6), bx = (r() - 0.5) * (w - bw);
          g.box(bx, y + 0.06, front + 0.5, bw, 0.12, 1.1, M.stoneDark, { bevel: 0.04 });
          railing(g, V(bx - bw / 2 + 0.05, y + 0.1, front + 1.0), V(bx + bw / 2 - 0.05, y + 0.1, front + 1.0), M.woodDark, 0.45);
          if (r() < 0.7) { g.cyl(bx + bw * 0.3, y + 0.32, front + 0.6, 0.18, 0.24, 0.4, 8, M.stone); lintTuft(g, bx + bw * 0.3, y + 0.5, front + 0.6, 0.3, r, r() < 0.5 ? M.leaf : M.leaf2, 8); }
          for (const s of [-1, 1]) g.beam(V(bx + (s * bw) / 2.2, y - 0.55, front + 0.02), V(bx + (s * bw) / 2.2, y + 0.02, front + 0.8), 0.06, M.woodDark, 5);
        }
        // lantern hanging under the eave
        if (r() < 0.5) { const x = (r() - 0.5) * (w - 0.6); g.beam(V(x, y + H - 0.1, front), V(x, y + H - 0.25, front + 0.42), 0.03, M.woodDark, 4); paperLantern(g, x, y + H - 0.6, front + 0.42, 0.2, r() < 0.4 ? M.lanternRed : M.lantern); }
      }
      y += H;
    }
    const front0 = D / 2;
    if (lod === 0) {
      // door 2.2 m high, its frame, step, awning and lantern
      g.box(doorX, 1.1 + 0.3, front0 + 0.03, 1.1, 2.2, 0.1, M.wood, { bevel: 0.03 });
      for (const s of [-1, 1]) g.box(doorX + s * 0.64, 1.45, front0 + 0.08, 0.14, 2.35, 0.18, M.trim, { bevel: 0.03 });
      g.box(doorX, 2.62, front0 + 0.09, 1.5, 0.18, 0.2, M.trim, { bevel: 0.04 });
      g.sphere(doorX + 0.32, 1.35, front0 + 0.12, 0.06, M.brass, 8, 6);
      g.box(doorX, 0.28, front0 + 0.55, 1.7, 0.16, 0.7, M.stone, { bevel: 0.05 });
      if (r() < 0.75) {
        const n = 7, aw = 2.2 + r() * 1.4;
        for (let i = 0; i < n; i++) {
          const x0 = doorX - aw / 2 + (aw * i) / n, x1 = x0 + aw / n;
          const m = i % 2 ? M.cloth : M.cloth2;
          g.quad(V(x0, 3.05, front0 + 0.02), V(x0, 2.62, front0 + 1.05), V(x1, 2.62, front0 + 1.05), V(x1, 3.05, front0 + 0.02), m);
          g.tri(V(x0, 2.62, front0 + 1.05), V((x0 + x1) / 2, 2.38, front0 + 1.06), V(x1, 2.62, front0 + 1.05), m);
        }
      }
      paperLantern(g, doorX - 0.98, 2.25, front0 + 0.3, 0.19, M.lantern);
      g.beam(V(doorX - 0.98, 2.65, front0), V(doorX - 0.98, 2.55, front0 + 0.32), 0.03, M.woodDark, 4);
      // outside stair to the terrace
      if (floors > 1 && r() < 0.45) {
        const s = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < 13; i++) g.box(s * (W / 2 + 0.5), 0.12 + i * 0.235, front0 - 0.4 - i * 0.34, 0.95, 0.24, 0.36, M.stoneDark, { bevel: 0.04 });
        g.beam(V(s * (W / 2 + 0.98), 1.2, front0 - 0.4), V(s * (W / 2 + 0.98), 4.2, front0 - 4.6), 0.04, M.woodDark, 5);
      }
      // wall pipe, vent, crates by the door
      g.beam(V(W / 2 - 0.3, 0, front0 + 0.08), V(W / 2 - 0.3, y - 0.2, zc + d / 2 + 0.08), 0.07, M.vinylDull, 6);
      if (r() < 0.6) for (let i = 0; i < 3; i++) g.box(doorX + 1.35 + (i % 2) * 0.55, 0.6 + (i === 2 ? 0.55 : 0), front0 + 0.42, 0.52, 0.52, 0.52, i === 2 ? M.woodDark : M.wood, { bevel: 0.05, q: yawQ(r() * 0.5) });
    }
    // ---- the roof
    const top = y, hw = w / 2, hd = d / 2;
    const parapet = () => {
      g.box(0, top + 0.22, zc + hd - 0.1, w, 0.44, 0.2, vm, { bevel: lod ? 0 : 0.06 });
      g.box(0, top + 0.22, zc - hd + 0.1, w, 0.44, 0.2, vm, { bevel: lod ? 0 : 0.06 });
      g.box(-hw + 0.1, top + 0.22, zc, 0.2, 0.44, d - 0.4, vm, { bevel: lod ? 0 : 0.06 });
      g.box(hw - 0.1, top + 0.22, zc, 0.2, 0.44, d - 0.4, vm, { bevel: lod ? 0 : 0.06 });
    };
    if (style === 0) {                      // carved dome
      const geo = new THREE.SphereGeometry(Math.min(hw, hd) * 0.82, lod ? 8 : 20, lod ? 4 : 10, 0, Math.PI * 2, 0, Math.PI / 2);
      g.add(geo, new THREE.Matrix4().compose(V(0, top, zc), new THREE.Quaternion(), V(1, 0.82, 1)), M.vinyl);
      geo.dispose();
      if (!lod) { g.cyl(0, top + Math.min(hw, hd) * 0.72, zc, 0.12, 0.05, 0.8, 8, M.brass); g.sphere(0, top + Math.min(hw, hd) * 0.72 + 0.55, zc, 0.16, M.brass, 8, 6); }
      parapet();
    } else if (style === 1) {               // upswept tiled roof
      const rise = 1.5, over = 0.55;
      const A = V(-hw - over, top, zc + hd + over), B = V(hw + over, top, zc + hd + over), C = V(hw + over, top, zc - hd - over), D_ = V(-hw - over, top, zc - hd - over);
      const E = V(-hw * 0.45, top + rise, zc), F = V(hw * 0.45, top + rise, zc);
      const tile = { c: [0.030, 0.022, 0.020], r: 0.32, t: 4 };
      g.quad(A, B, F, E, tile); g.quad(C, D_, E, F, tile); g.tri(B, C, F, tile); g.tri(D_, A, E, tile);
      g.beam(E, F, 0.14, M.trim, 6);
      if (!lod) {
        for (const [p, q] of [[A, E], [B, F], [C, F], [D_, E]]) { g.beam(p.clone().add(V(0, 0.04, 0)), q.clone().add(V(0, 0.05, 0)), 0.08, M.trim, 5); g.beam(p, p.clone().add(V(Math.sign(p.x) * 0.25, 0.32, Math.sign(p.z - zc) * 0.25)), 0.07, M.trim, 5); }
        for (let i = 1; i < 12; i++) { const f = i / 12; g.beam(A.clone().lerp(B, f), E.clone().lerp(F, f), 0.045, M.vinylDull, 4); g.beam(D_.clone().lerp(C, f), E.clone().lerp(F, f), 0.045, M.vinylDull, 4); }
      }
    } else {
      parapet();
      if (!lod) {
        if (style === 2 || style === 5) {   // roof garden
          for (let i = 0; i < 5 + r() * 5; i++) {
            const x = (r() - 0.5) * (w - 1.4), z = zc + (r() - 0.5) * (d - 1.4);
            g.box(x, top + 0.2, z, 0.8, 0.4, 0.55, M.wood, { bevel: 0.06 });
            lintTuft(g, x, top + 0.4, z, 0.34 + r() * 0.4, r, [M.leaf, M.leaf, M.leaf2, M.flower][Math.floor(r() * 4)], 12);
          }
        }
        if (style === 3 || style === 5) {   // laundry on the roof
          const x0 = -hw + 0.5, x1 = hw - 0.5, z = zc + (r() - 0.5) * (d * 0.4);
          g.beam(V(x0, top, z), V(x0, top + 2.1, z), 0.06, M.woodDark, 5); g.beam(V(x1, top, z), V(x1, top + 2.1, z), 0.06, M.woodDark, 5);
          g.beam(V(x0, top + 2.0, z), V(x1, top + 2.0, z), 0.018, M.rope, 4);
          let x = x0 + 0.2;
          while (x < x1 - 0.8) {
            const cw = 0.45 + r() * 0.6, ch = 0.5 + r() * 0.7;
            const m = [M.cloth, M.cloth2, M.linen][Math.floor(r() * 3)];
            g.quad(V(x, top + 2.0 - ch, z + 0.08), V(x + cw, top + 2.0 - ch, z - 0.06), V(x + cw, top + 2.0, z), V(x, top + 2.0, z), m);
            x += cw + 0.18;
          }
        }
        if (style === 4) {                  // little pavilion with a lantern
          for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.cyl(sx * 1.2, top + 1.25, zc + sz * 1.1, 0.09, 0.09, 2.5, 8, M.woodDark);
          g.cyl(0, top + 2.95, zc, 2.35, 0.08, 1.1, 4, M.red, { q: yawQ(Math.PI / 4) });
          paperLantern(g, 0, top + 1.95, zc, 0.26, M.lanternRed);
          g.box(0, top + 0.55, zc, 1.3, 0.1, 0.9, M.wood, { bevel: 0.03 });
        }
        if (r() < 0.6) { g.cyl(hw - 0.8, top + 0.55, zc - hd + 0.8, 0.28, 0.24, 1.1, 10, M.stoneDark); g.cyl(hw - 0.8, top + 1.2, zc - hd + 0.8, 0.36, 0.36, 0.14, 10, M.vinylDull); }
        if (r() < 0.4) { g.sphere(-hw + 0.8, top + 0.45, zc + hd - 0.8, 0.45, M.stone, 10, 8, V(1, 1.15, 1)); }
      }
    }
    return { geo: g.build(), w: W, d: D, h: top };
  }

  function houseSet() {
    const out = [];
    const floorsOf = [1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5, 1, 2, 3, 2, 4];
    floorsOf.forEach((f, i) => {
      const l0 = house(i + 3, f, 0), l1 = house(i + 3, f, 1), l2 = house(i + 3, f, 2);
      out.push({ geos: [l0.geo, l1.geo, l2.geo], w: l0.w, d: l0.d, h: l0.h, floors: f });
    });
    return out;
  }

  // ------------------------------------------------------------ street things ---
  function lanternPost(lod, red = false) {
    const g = new GB();
    const m = red ? M.lanternRed : M.lantern;
    if (lod === 0) {
      g.cyl(0, 0.12, 0, 0.17, 0.13, 0.24, 8, M.stoneDark);
      g.cyl(0, 1.6, 0, 0.065, 0.05, 3.0, 8, M.woodDark);
      g.beam(V(0, 3.05, 0), V(0.55, 3.2, 0), 0.04, M.woodDark, 5);
      g.beam(V(0, 2.65, 0), V(0.35, 3.1, 0), 0.025, M.woodDark, 4);
      g.sphere(0, 3.16, 0, 0.08, M.brass, 8, 6);
      paperLantern(g, 0.55, 2.82, 0, 0.24, m);
    } else {
      g.box(0, 1.55, 0, 0.12, 3.1, 0.12, M.woodDark, { bevel: 0 });
      paperLantern(g, 0.55, 2.82, 0, 0.27, m, 1);
    }
    return g.build();
  }

  function railSegment(lod) {
    const g = new GB();
    if (lod === 0) {
      railing(g, V(-2, 0, 0), V(2, 0, 0), M.woodDark, 0.5);
      for (const x of [-2, 0, 2]) { g.box(x, 0.58, 0, 0.14, 1.18, 0.14, M.wood, { bevel: 0.03 }); g.sphere(x, 1.22, 0, 0.085, M.brass, 8, 6); }
      // a rope of tiny lamps strung along the rail
      for (let i = 0; i < 8; i++) g.sphere(-1.75 + i * 0.5, 1.15, 0.07, 0.045, { c: [1.0, 0.52, 0.17], r: 0.5, e: 5.0 }, 6, 4);
      g.box(0, 0.04, 0, 4.0, 0.08, 0.4, M.stoneDark, { bevel: 0.02 });
    } else {
      g.box(0, 1.06, 0, 4.0, 0.09, 0.09, M.woodDark, { bevel: 0 });
      g.box(0, 1.15, 0.05, 4.0, 0.05, 0.05, { c: [1.0, 0.52, 0.17], r: 0.5, e: 1.1 }, { bevel: 0 });
      for (const x of [-2, 0, 2]) g.box(x, 0.55, 0, 0.12, 1.1, 0.12, M.woodDark, { bevel: 0 });
    }
    return g.build();
  }

  function stall(seed, lod) {
    const r = U.rng(seed);
    const g = new GB();
    for (const [x, z] of [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]]) g.cyl(x, 1.3 + (z < 0 ? 0.2 : 0), z, 0.07, 0.06, 2.6 + (z < 0 ? 0.4 : 0), 6, M.woodDark);
    const n = lod ? 3 : 9;
    for (let i = 0; i < n; i++) {
      const x0 = -1.8 + (3.6 * i) / n, x1 = x0 + 3.6 / n;
      const m = i % 2 ? M.cloth : M.linen;
      g.quad(V(x0, 3.05, -1.0), V(x0, 2.55, 1.35), V(x1, 2.55, 1.35), V(x1, 3.05, -1.0), m);
      g.tri(V(x0, 2.55, 1.35), V((x0 + x1) / 2, 2.28, 1.37), V(x1, 2.55, 1.35), m);
    }
    g.box(0, 0.5, 0.75, 3.1, 1.0, 0.55, M.wood, { bevel: lod ? 0 : 0.07 });
    g.box(0, 1.03, 0.78, 3.3, 0.08, 0.72, M.woodDark, { bevel: lod ? 0 : 0.02 });
    if (!lod) {
      const goods = [M.stone, M.flower, M.leaf2, M.brass, M.linen, M.red];
      for (let i = 0; i < 26; i++) {
        const x = -1.4 + r() * 2.8, z = 0.55 + r() * 0.45, s = 0.07 + r() * 0.1;
        if (r() < 0.5) g.sphere(x, 1.07 + s, z, s, goods[Math.floor(r() * 6)], 7, 5);
        else g.box(x, 1.07 + s * 0.8, z, s * 1.8, s * 1.6, s * 1.5, goods[Math.floor(r() * 6)], { bevel: 0.02, q: yawQ(r()) });
      }
      for (let i = 0; i < 3; i++) g.cyl(-1.7 + i * 0.35, 0.28, -0.4 + r() * 0.5, 0.2, 0.23, 0.56, 10, i === 1 ? M.stone : M.wood);
      paperLantern(g, -1.5, 2.1, 1.28, 0.17, M.lantern);
      paperLantern(g, 1.5, 2.1, 1.28, 0.17, M.lanternRed);
    } else paperLantern(g, 0, 2.15, 1.25, 0.24, M.lantern, 1);
    return g.build();
  }

  // festival banner on a tall pole (cloth sways in the vertex shader)
  function banner(lod) {
    const g = new GB();
    g.cyl(0, 3.6, 0, 0.09, 0.055, 7.2, 8, M.woodDark);
    g.sphere(0, 7.3, 0, 0.13, M.brass, 8, 6);
    g.beam(V(0, 6.9, 0), V(1.35, 6.9, 0), 0.035, M.woodDark, 4);
    const n = lod ? 3 : 14;
    for (let i = 0; i < n; i++) {
      const y0 = 6.85 - (4.6 * i) / n, y1 = 6.85 - (4.6 * (i + 1)) / n;
      const m = i === 1 || i === n - 2 ? M.linen : M.cloth;
      g.quad(V(0.14, y1, 0), V(1.28, y1, 0), V(1.28, y0, 0), V(0.14, y0, 0), mat(m, { id: 100 + i / n }));
    }
    return g.build();
  }

  function laundryLine(seed) {
    const r = U.rng(seed);
    const g = new GB();
    const L = 3.6;
    for (const x of [-L, L]) g.cyl(x, 1.45, 0, 0.07, 0.055, 2.9, 6, M.woodDark);
    const sag = (x) => 2.8 - 0.25 * (1 - (x / L) * (x / L));
    for (let i = 0; i < 8; i++) { const a = -L + (2 * L * i) / 8, b = -L + (2 * L * (i + 1)) / 8; g.beam(V(a, sag(a), 0), V(b, sag(b), 0), 0.016, M.rope, 4); }
    let x = -L + 0.35;
    while (x < L - 0.9) {
      const w = 0.4 + r() * 0.75, h = 0.5 + r() * 0.9, m = [M.cloth, M.cloth2, M.linen, M.linen][Math.floor(r() * 4)];
      g.quad(V(x, sag(x) - h, 0.1), V(x + w, sag(x + w) - h, -0.08), V(x + w, sag(x + w), 0), V(x, sag(x), 0), mat(m, { id: 102 }));
      x += w + 0.12 + r() * 0.2;
    }
    return g.build();
  }

  function stringLanterns(lod) {                // a rope of small lanterns across a street
    const g = new GB();
    const L = 7;
    const sag = (x) => 4.6 - 0.9 * (1 - (x / L) * (x / L));
    for (let i = 0; i < 10; i++) { const a = -L + (2 * L * i) / 10, b = -L + (2 * L * (i + 1)) / 10; g.beam(V(a, sag(a), 0), V(b, sag(b), 0), 0.018, M.rope, 4); }
    for (let i = 1; i < 11; i++) { const x = -L + (2 * L * i) / 11; paperLantern(g, x, sag(x) - 0.28, 0, 0.14, i % 3 === 0 ? M.lanternRed : M.lantern, lod ? 1 : 0); }
    return g.build();
  }

  function garden(seed, lod) {
    const r = U.rng(seed);
    const g = new GB();
    g.box(0, 0.16, 0, 6, 0.32, 4, M.stoneDark, { bevel: lod ? 0 : 0.08 });
    g.box(0, 0.33, 0, 5.6, 0.04, 3.6, M.soil, { bevel: 0 });
    const n = lod ? 8 : 34;
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 5.2, z = (r() - 0.5) * 3.2;
      if (lod) g.sphere(x, 0.7, z, 0.45, r() < 0.7 ? M.leaf : M.leaf2, 6, 4);
      else lintTuft(g, x, 0.34, z, 0.25 + r() * 0.5, r, [M.leaf, M.leaf, M.leaf2, M.linen, M.flower][Math.floor(r() * 5)], 16);
    }
    return g.build();
  }

  function kite(lod) {
    const g = new GB();
    const a = V(0, 1.1, 0), b = V(0.75, 0.25, 0.08), c = V(0, -1.0, 0), d = V(-0.75, 0.25, 0.08);
    g.tri(a, d, c, mat(M.cloth, { id: 101 })); g.tri(a, c, b, mat(M.cloth2, { id: 101 }));
    g.beam(a, c, 0.025, M.wood, 4); g.beam(d, b, 0.025, M.wood, 4);
    let p = c.clone();
    for (let i = 1; i < (lod ? 3 : 9); i++) { const q = V(Math.sin(i * 1.3) * 0.28, -1.0 - i * 0.42, i * 0.1); g.beam(p, q, 0.012, M.rope, 3); g.tri(q.clone().add(V(-0.18, 0.07, 0)), q.clone().add(V(0.18, -0.07, 0)), q.clone().add(V(0, 0.16, 0.05)), mat(i % 2 ? M.cloth : M.linen, { id: 101 })); p = q; }
    return g.build();
  }

  // stairs cut down the canyon wall: wall plane rises toward +z at 45 degrees,
  // y = 0 at the rim (z = 0); +x runs along the canyon
  function wallStairs(lod) {
    const g = new GB();
    const n = 22;
    for (let i = 0; i < n; i++) {
      const y = -0.5 * (i + 1);
      g.box(-6 + i * 0.55, y + 0.12, y - 0.45, 0.66, 0.5, 1.5, M.vinylDull, { bevel: lod ? 0 : 0.06 });
      if (!lod && i % 3 === 0) g.box(-6 + i * 0.55, y + 0.9, y - 1.15, 0.07, 1.1, 0.07, M.woodDark, { bevel: 0 });
    }
    if (!lod) g.beam(V(-6, 0.95, -1.65), V(-6 + 21 * 0.55, -9.55, -12.15), 0.04, M.rope, 5);
    // landing at the stylus's high-water mark, with a warning post and lamp
    g.box(6.7, -11.15, -11.75, 2.6, 0.3, 1.8, M.stone, { bevel: lod ? 0 : 0.08 });
    for (let k = 0; k < 6; k++) g.box(7.8, -10.9 + k * 0.28, -12.5, 0.18, 0.28, 0.18, k % 2 ? M.white : M.red, { bevel: 0 });
    g.sphere(7.8, -9.05, -12.5, 0.17, M.lampRed, 8, 6);
    return g.build();
  }

  function marker() {                             // a warning stone at the high-water mark
    const g = new GB();
    g.box(0, 0, 0, 0.9, 0.5, 0.5, M.stone, { bevel: 0.1 });
    g.box(0, 0.02, -0.27, 0.62, 0.14, 0.05, M.red, { bevel: 0.01 });
    g.sphere(0, 0.4, -0.05, 0.13, M.lampRed, 8, 6);
    return g.build();
  }

  // a home dug into the upper wall (front faces +z, away from the wall)
  function cliffHome(seed, lod) {
    const r = U.rng(seed * 131 + 7);
    const g = new GB();
    const w = 2.8 + r() * 2.4, h = 2.5 + (r() < 0.35 ? 2.3 : 0);
    g.box(0, h / 2, -2.5, w, h, 5.0, M.vinylDull, { bevel: lod ? 0 : 0.3 });
    for (let f = 0; f * 2.4 < h - 0.5; f++) {
      const n = Math.max(1, Math.floor(w / 1.6));
      for (let i = 0; i < n; i++) window_(g, ((i + 0.5) / n - 0.5) * (w - 0.5), f * 2.4 + 1.35, 0.0, 0.7, 0.95, 0, f * 4 + i, lod);
    }
    if (!lod) {
      g.box(0, -0.08, 0.1, w + 0.5, 0.16, 1.3, M.wood, { bevel: 0.04 });
      railing(g, V(-w / 2 - 0.2, 0, 0.72), V(w / 2 + 0.2, 0, 0.72), M.woodDark, 0.5);
      for (const s of [-1, 1]) g.beam(V(s * w * 0.4, -1.1, -0.35), V(s * w * 0.4, -0.12, 0.6), 0.07, M.woodDark, 5);
      g.beam(V(w / 2 - 0.3, h, -0.1), V(w / 2 - 0.3, h - 0.2, 0.5), 0.03, M.woodDark, 4);
      paperLantern(g, w / 2 - 0.3, h - 0.55, 0.5, 0.18, r() < 0.5 ? M.lantern : M.lanternRed);
      // a ladder up to the rim
      for (const s of [-0.28, 0.28]) g.beam(V(-w / 2 - 0.45 + s, 0, 0.35), V(-w / 2 - 0.45 + s, h + 1.6, -1.5), 0.035, M.wood, 4);
      for (let k = 1; k < 10; k++) g.beam(V(-w / 2 - 0.73, k * (h + 1.6) / 10, 0.35 - k * 0.185), V(-w / 2 - 0.17, k * (h + 1.6) / 10, 0.35 - k * 0.185), 0.025, M.wood, 4);
      if (r() < 0.6) { g.box(-w * 0.2, 0.2, 0.4, 0.7, 0.3, 0.35, M.wood, { bevel: 0.05 }); lintTuft(g, -w * 0.2, 0.35, 0.4, 0.26, r, M.leaf, 8); }
    }
    return g.build();
  }

  // arched foot bridge spanning `span` metres, running along z
  function bridge(span, lod) {
    const g = new GB();
    const n = lod ? 10 : 44;
    const arch = (u) => 3.2 * (1 - (2 * u - 1) ** 2);
    const z = (u) => (u - 0.5) * span;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, um = (u0 + u1) / 2;
      const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.atan2(arch(u1) - arch(u0), z(u1) - z(u0)));
      g.box(0, arch(um), z(um), 3.0, 0.16, span / n + 0.03, i % 2 ? M.wood : M.woodDark, { bevel: lod ? 0 : 0.03, q });
      for (const s of [-1.45, 1.45]) {
        g.beam(V(s, arch(u0) + 1.1, z(u0)), V(s, arch(u1) + 1.1, z(u1)), 0.05, M.rope, 4);
        if (!lod || i % 2 === 0) g.beam(V(s, arch(um), z(um)), V(s, arch(um) + 1.1, z(um)), 0.035, M.woodDark, 4);
      }
    }
    // under-arch struts and end gates with lanterns
    for (const s of [-1.2, 1.2]) for (let i = 0; i < 10; i++) {
      const u0 = 0.08 + 0.084 * i, u1 = u0 + 0.084;
      const und = (u) => -8.5 * (2 * u - 1) ** 2 + 2.4 * (1 - (2 * u - 1) ** 2);
      g.beam(V(s, und(u0), z(u0)), V(s, und(u1), z(u1)), 0.12, M.woodDark, 5);
      g.beam(V(s, und(u0), z(u0)), V(s, arch(u0), z(u0)), 0.07, M.woodDark, 4);
    }
    for (const e of [-span / 2, span / 2]) {
      for (const s of [-1.6, 1.6]) { g.box(s, 1.7, e, 0.34, 3.4, 0.34, M.red, { bevel: 0.06 }); paperLantern(g, s, 3.7, e, 0.3, M.lantern, lod); }
      g.box(0, 3.35, e, 3.8, 0.28, 0.3, M.red, { bevel: 0.06 });
    }
    return g.build();
  }

  // a drawbridge raised on its rim for the Passing (deck stands upright)
  function drawbridge(lod) {
    const g = new GB();
    g.box(0, 0.7, -1.5, 4.2, 1.4, 2.0, M.stone, { bevel: lod ? 0 : 0.2 });
    const tilt = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.26);
    for (let i = 0; i < 18; i++) g.box(0, 1.5 + i * 0.9, -0.6 - i * 0.24, 3.0, 0.92, 0.22, i % 2 ? M.wood : M.woodDark, { bevel: lod ? 0 : 0.04, q: tilt });
    for (const s of [-1.8, 1.8]) {
      g.box(s, 7, -5.0, 0.4, 14, 0.4, M.woodDark, { bevel: lod ? 0 : 0.07 });
      g.beam(V(s, 14, -5.0), V(s * 0.85, 16.4, -4.6), 0.05, M.rope, 4);
      g.beam(V(s, 14, -5.0), V(s, 0.6, -9.5), 0.08, M.woodDark, 5);
      paperLantern(g, s, 14.6, -5.0, 0.36, M.lanternRed, lod);
    }
    g.box(0, 13.4, -5.0, 4.2, 0.34, 0.34, M.woodDark, { bevel: lod ? 0 : 0.06 });
    return g.build();
  }

  return { M, house, houseSet, lanternPost, railSegment, stall, banner, laundryLine, stringLanterns, garden, kite, wallStairs, marker, cliffHome, bridge, drawbridge, paperLantern, railing, lintTuft, window: window_, yawQ };
})();
