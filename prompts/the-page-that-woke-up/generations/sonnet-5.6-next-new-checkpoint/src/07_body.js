/* the page's body while it is still flat: banner, scroll, leaning buttons, letters like grass,
   a paragraph like water, and the warm light of attention */
const Body = (() => {
  const DT = 1 / 60;

  // stable fluids (Stam 1999) on a small grid
  function fluid(x0, y0, x1, y1, cell) {
    const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell);
    const W = nx + 2, size = W * (ny + 2);
    let u = new Float32Array(size), v = new Float32Array(size), u0 = new Float32Array(size), v0 = new Float32Array(size);
    const p = new Float32Array(size), div = new Float32Array(size);
    const I = (i, j) => i + W * j;
    function project() {
      for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { div[I(i, j)] = -0.5 * (u[I(i + 1, j)] - u[I(i - 1, j)] + v[I(i, j + 1)] - v[I(i, j - 1)]); p[I(i, j)] = 0; }
      for (let k = 0; k < 24; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) p[I(i, j)] = (div[I(i, j)] + p[I(i - 1, j)] + p[I(i + 1, j)] + p[I(i, j - 1)] + p[I(i, j + 1)]) / 4;
      for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { u[I(i, j)] -= 0.5 * (p[I(i + 1, j)] - p[I(i - 1, j)]); v[I(i, j)] -= 0.5 * (p[I(i, j + 1)] - p[I(i, j - 1)]); }
    }
    function sample(f, x, y) {
      x = U.clamp(x, 0.5, nx + 0.5); y = U.clamp(y, 0.5, ny + 0.5);
      const i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j;
      return (f[I(i, j)] * (1 - s) + f[I(i + 1, j)] * s) * (1 - t) + (f[I(i, j + 1)] * (1 - s) + f[I(i + 1, j + 1)] * s) * t;
    }
    return {
      splat(px, py, vx, vy, radius) {
        const ci = (px - x0) / cell, cj = (py - y0) / cell, r = radius / cell;
        for (let j = Math.max(1, Math.floor(cj - 2 * r)); j <= Math.min(ny, Math.ceil(cj + 2 * r)); j++)
          for (let i = Math.max(1, Math.floor(ci - 2 * r)); i <= Math.min(nx, Math.ceil(ci + 2 * r)); i++) {
            const w = Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (r * r)) * 0.22;
            u[I(i, j)] += (vx / cell - u[I(i, j)]) * w; v[I(i, j)] += (vy / cell - v[I(i, j)]) * w;
          }
      },
      step(dt) {
        project();
        u0.set(u); v0.set(v);
        for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
          const x = i - dt * u0[I(i, j)], y = j - dt * v0[I(i, j)];
          u[I(i, j)] = sample(u0, x, y) * 0.988; v[I(i, j)] = sample(v0, x, y) * 0.988;
        }
        project();
      },
      vel(px, py, out) {
        const x = (px - x0) / cell, y = (py - y0) / cell;
        if (x < 0 || y < 0 || x > nx || y > ny) { out[0] = out[1] = out[2] = 0; return out; }
        out[0] = sample(u, x, y) * cell; out[1] = sample(v, x, y) * cell;
        out[2] = sample(v, x + 1, y) - sample(v, x - 1, y) - sample(u, x, y + 1) + sample(u, x, y - 1);
        return out;
      },
    };
  }

  function create(model, flat) {
    const S = flat.S;
    const glyphs = model.glyphs;
    const NG = glyphs.length;
    const el = sel => document.querySelector(sel);
    // flowing elements in page coordinates, fixed ones in the window's
    const rectOf = sel => { const e = el(sel), r = e.getBoundingClientRect(), s = e.closest('#cookie,#nav') ? 0 : scrollY; return { x: r.left, y: r.top + s, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + s + r.height / 2 }; };
    const anchors = { accept: rectOf('#cookie-accept'), start: rectOf('#cta-start'), demo: rectOf('#cta-demo'), nav: rectOf('#nav-cta'), headline: rectOf('#headline'), sub: rectOf('#sub'), cookie: rectOf('#cookie') };
    for (const k in anchors) { const a = anchors[k]; a.x = a.cx; a.y = a.cy; }

    // glyph rest centres (flow glyphs in page coordinates, fixed ones in viewport coordinates)
    const home = new Float32Array(NG * 2);
    glyphs.forEach((g, i) => { home[i * 2] = g.x + g.w / 2; home[i * 2 + 1] = g.baseline - g.size * 0.3; });
    const water = [];
    glyphs.forEach((g, i) => { if (g.el.closest('#sub') || g.el.closest('.proof') || g.el.closest('.pill')) water.push(i); });
    const waterSet = new Uint8Array(NG); water.forEach(i => waterSet[i] = 1);

    const leaners = [];
    flat.groups.forEach((g, i) => { if (g && g.el.matches('.btn')) leaners.push({ i, g, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 }); });
    const leanNav = leaners.find(l => l.g.el.id === 'nav-cta'), leanStart = leaners.find(l => l.g.el.id === 'cta-start');
    const hovers = model.parts.filter(p => p.hoverable).map(p => ({ id: p.id, layer: p.layer, x: p.x, y: p.y, w: p.w, h: p.h, k: 0 }));

    const grass = new Float32Array(NG * 6);   // bx, by, lift, velocities
    const tracer = new Float32Array(water.length * 6);  // ox, oy, rot, velocities
    const stiff = Float32Array.from({ length: NG }, (_, i) => 0.75 + 0.5 * U.hash(i * 3.7));
    const fl = fluid(V.w / 2 - 700, 130, V.w / 2 + 700, 660, 14);
    const st = { banner: 0, bannerX: 0, bannerV: 0, bannerXV: 0, scroll: 0, scrollV: 0, scrollT: 0, spine: 0, att: [V.w / 2, V.h / 2], attV: [0, 0], attI: 0, clickAt: -1, headline: [0, 0], para: [0, 0] };
    const tmp = [0, 0, 0];
    const headlineIdx = []; glyphs.forEach((g, i) => { if (g.el.closest('#headline')) headlineIdx.push(i); });

    // cur: {x,y,vx,vy,present,click} in viewport px; awake: seconds since noticing began (<0 asleep)
    function step(t, cur, awake, opts = {}) {
      const gain = U.smooth(0, 0.9, awake);
      if (cur.click && st.clickAt < 0) st.clickAt = t;
      // the cookie banner: starts to leave, stops, comes back toward the cursor
      if (opts.banner !== false) {
        let target = 0, tx = 0;
        if (st.clickAt >= 0) {
          const s = t - st.clickAt;
          if (s < 0.5) target = 46 * U.easeInOut(U.clamp((s - 0.06) / 0.42));
          else if (s < 0.84) target = 46 + Math.sin((s - 0.5) * 30) * 0.8;
          else { target = -5; tx = U.clamp((cur.x - anchors.cookie.cx) * 0.045, -16, 16); }
        }
        if (st.clickAt >= 0 && t - st.clickAt < 0.84) { st.banner = target; st.bannerV = 0; }
        else {
          st.bannerV += (70 * (target - st.banner) - 9 * st.bannerV) * DT; st.banner += st.bannerV * DT;
          st.bannerXV += (30 * (tx - st.bannerX) - 8 * st.bannerXV) * DT; st.bannerX += st.bannerXV * DT;
        }
      }
      // the page scrolls itself to follow
      if (opts.autoScroll !== false) {
        if (awake > 5.2 && cur.present) st.scrollT = Math.min(860, st.scrollT + DT * Math.max(0, cur.y - 650) * 2.35);
        const prev = st.scroll;
        st.scrollV += (16 * (st.scrollT - st.scroll) - 7.6 * st.scrollV) * DT;
        st.scroll += st.scrollV * DT;
        const speed = Math.abs(st.scroll - prev) / DT;
        st.spine += (U.clamp(speed / 160) - st.spine) * (speed / 160 > st.spine ? 0.12 : 0.022);
      }
      const sy = opts.scroll !== undefined ? opts.scroll : st.scroll;
      // buttons lean
      for (const L of leaners) {
        const g = L.g;
        const cx = g.cx / S, cy = g.cy / S - (g.layer === 0 ? sy : 0) + (g.layer === 2 ? st.banner : 0);
        const dx = cur.x - cx, dy = cur.y - cy, d = Math.hypot(dx, dy) || 1;
        const k = cur.present ? gain * Math.min(1, d / 40) * Math.exp(-d / 520) : 0;
        const tx = dx / d * 17 * k, ty = dy / d * 10 * k, tr = U.clamp(dx / d * (dy < 0 ? 0.045 : -0.03), -0.05, 0.05) * k * 1.6;
        L.vx += (70 * (tx - L.x) - 8 * L.vx) * DT; L.x += L.vx * DT;
        L.vy += (70 * (ty - L.y) - 8 * L.vy) * DT; L.y += L.vy * DT;
        L.vr += (60 * (tr - L.r) - 7 * L.vr) * DT; L.r += L.vr * DT;
      }
      // hover states bloom and linger
      for (const h of hovers) {
        const px = cur.x, py = cur.y + (h.layer === 0 ? sy : -(h.layer === 2 ? st.banner : 0));
        const inside = cur.present && px >= h.x - 6 && px <= h.x + h.w + 6 && py >= h.y - 6 && py <= h.y + h.h + 6;
        if (inside) h.k += (1 - h.k) * Math.min(1, DT * 11);
        else h.k *= Math.exp(-DT / (awake > 0 ? 1.35 : 0.08));
      }
      // letters bend after the cursor like grass
      const speed = Math.hypot(cur.vx, cur.vy);
      let hbx = 0, hby = 0;
      for (let i = 0; i < NG; i++) {
        const g = glyphs[i];
        const o = i * 6;
        let tx = 0, ty = 0, tz = 0;
        if (gain > 0 && cur.present && !waterSet[i]) {
          const gx = home[i * 2], gy = home[i * 2 + 1] - (g.layer === 0 ? sy : 0);
          const dx = cur.x - gx, dy = cur.y - gy, d2 = dx * dx + dy * dy;
          if (d2 < 108900) {
            const sf = U.clamp(g.size / 62, 0.28, 1.35);
            const R = 105 + g.size * 0.8;
            const inf = Math.exp(-d2 / (R * R)) * gain;
            tx = inf * (U.clamp(dx * 0.42, -34, 34) + U.clamp(cur.vx * 0.03, -34, 34)) * sf;
            ty = inf * (U.clamp(dy * 0.16, -13, 13) + U.clamp(cur.vy * 0.012, -10, 10)) * sf;
            tz = inf * 24 * sf * (0.7 + 0.3 * Math.min(1, speed / 700));
          }
        }
        if (tx === 0 && ty === 0 && tz === 0 && Math.abs(grass[o]) + Math.abs(grass[o + 1]) + Math.abs(grass[o + 2]) + Math.abs(grass[o + 3]) + Math.abs(grass[o + 4]) + Math.abs(grass[o + 5]) < 0.01) continue;
        const k = 120 * stiff[i], c = 7.2;
        grass[o + 3] += (k * (tx - grass[o]) - c * grass[o + 3]) * DT; grass[o] += grass[o + 3] * DT;
        grass[o + 4] += (k * (ty - grass[o + 1]) - c * grass[o + 4]) * DT; grass[o + 1] += grass[o + 4] * DT;
        grass[o + 5] += (k * (tz - grass[o + 2]) - c * 1.3 * grass[o + 5]) * DT; grass[o + 2] += grass[o + 5] * DT;
      }
      for (const i of headlineIdx) { hbx += grass[i * 6]; hby += grass[i * 6 + 1]; }
      st.headline = [hbx / headlineIdx.length, hby / headlineIdx.length];

      // the paragraph flows like water
      const inWater = cur.present && cur.y > 300 && cur.y < 680 && cur.x > V.w / 2 - 560 && cur.x < V.w / 2 + 560;
      if (gain > 0 && inWater && awake > 2.0) {
        const pull = U.smooth(2.0, 3.6, awake);
        fl.splat(cur.x, cur.y + sy, cur.vx * 0.72 * pull, cur.vy * 0.72 * pull, 46);
      }
      fl.step(DT);
      let pmx = 0, pmy = 0;
      for (let k = 0; k < water.length; k++) {
        const i = water[k], o = k * 6;
        fl.vel(home[i * 2] + tracer[o], home[i * 2 + 1] + tracer[o + 1], tmp);
        // tracer velocity relaxes to the water's; a spring field draws it home
        tracer[o + 3] += ((tmp[0] - tracer[o + 3]) * 6.2 - tracer[o] * 19 - tracer[o + 3] * 2.1) * DT;
        tracer[o + 4] += ((tmp[1] - tracer[o + 4]) * 6.2 - tracer[o + 1] * 19 - tracer[o + 4] * 2.1) * DT;
        tracer[o] += tracer[o + 3] * DT; tracer[o + 1] += tracer[o + 4] * DT;
        tracer[o + 5] += (U.clamp(tmp[2] * 0.34, -3, 3) - tracer[o + 2] * 7 - tracer[o + 5] * 3.2) * DT;
        tracer[o + 2] += tracer[o + 5] * DT;
        pmx += tracer[o]; pmy += tracer[o + 1];
      }
      st.para = [pmx / Math.max(1, water.length), pmy / Math.max(1, water.length)];
    }

    // what the mind senses of its own body
    function features() {
      return [st.banner / 46, st.scroll / 860,
        leanNav ? leanNav.x / 17 : 0, leanNav ? leanNav.y / 10 : 0, leanStart ? leanStart.x / 17 : 0, leanStart ? leanStart.y / 10 : 0,
        st.headline[0] / 4, st.headline[1] / 2, st.para[0] / 14, st.para[1] / 9];
    }

    // attention rests where the prediction error is highest
    function attend(mind, cur, sy) {
      const e = mind.errPer;
      const places = [
        [e[0] + e[1], cur.x + mind.surprise[0] * 240, cur.y + mind.surprise[1] * 140],
        [(e[8] + e[9]) * 0.6, anchors.headline.x, anchors.headline.y - sy],
        [(e[10] + e[11]) * 0.6, anchors.sub.x, anchors.sub.y - sy],
        [(e[4] + e[5] + e[6] + e[7]) * 0.3, anchors.start.x, anchors.start.y - sy],
      ];
      let sw = 1e-9, x = 0, y = 0, peak = 0;
      for (const [w, px, py] of places) { const q = w * w * w; sw += q; x += q * px; y += q * py; peak = Math.max(peak, w); }
      x /= sw; y /= sw;
      if (!cur.present || !isFinite(x)) { x = st.att[0]; y = st.att[1]; }
      st.attV[0] += (38 * (x - st.att[0]) - 11 * st.attV[0]) * DT; st.att[0] += st.attV[0] * DT;
      st.attV[1] += (38 * (y - st.att[1]) - 11 * st.attV[1]) * DT; st.att[1] += st.attV[1] * DT;
      st.attI += (U.clamp(0.55 + peak * 0.9) - st.attI) * 0.05;
    }

    /* snapshots, so the film can be posed at any time */
    const NL = leaners.length, NH = hovers.length, NW = water.length;
    const stride = 10 + NL * 3 + NH + NG * 3 + NW * 3;
    function snapshot(out, o) {
      out[o++] = st.banner; out[o++] = st.bannerX; out[o++] = st.scroll; out[o++] = st.spine; out[o++] = st.att[0]; out[o++] = st.att[1]; out[o++] = st.attI; out[o++] = 0; out[o++] = 0; out[o++] = 0;
      for (const L of leaners) { out[o++] = L.x; out[o++] = L.y; out[o++] = L.r; }
      for (const h of hovers) out[o++] = h.k;
      for (let i = 0; i < NG; i++) { out[o++] = grass[i * 6]; out[o++] = grass[i * 6 + 1]; out[o++] = grass[i * 6 + 2]; }
      for (let k = 0; k < NW; k++) { out[o++] = tracer[k * 6]; out[o++] = tracer[k * 6 + 1]; out[o++] = tracer[k * 6 + 2]; }
    }
    function current() { const a = new Float32Array(stride); snapshot(a, 0); return a; }

    // pose the flat copy from a snapshot; fx: strength of the awakened effects
    function pose(s, opts = {}) {
      const scroll = opts.scroll !== undefined ? opts.scroll : Math.round(s[2] * S) / S;
      flat.uniforms.uScroll.value = scroll * S;
      flat.uniforms.uCookie.value.set(Math.round(s[1] * S), Math.round(s[0] * S));
      let o = 10;
      const leanByGroup = new Map();
      for (const L of leaners) {
        const dx = s[o], dy = s[o + 1], r = s[o + 2]; o += 3;
        flat.groupA[L.i].set(dx * S, dy * S, r, 1 + Math.hypot(dx, dy) * 0.0022);
        leanByGroup.set(L.i, [dx, dy]);
      }
      const hk = [];
      for (const h of hovers) { const k = s[o++]; hk.push(k); flat.hover(h.id, k); }
      const gb = o; const wb = gb + NG * 3;
      for (let i = 0; i < NG; i++) {
        const bx = s[gb + i * 3], by = s[gb + i * 3 + 1], z = s[gb + i * 3 + 2];
        if (Math.abs(bx) + Math.abs(by) + Math.abs(z) > 0.02) flat.glyph(i, 0, 0, bx, by, Math.max(0, z), 0, 1 + Math.max(0, z) * 0.002);
      }
      for (let k = 0; k < NW; k++) {
        // a wave through the lines: mostly up and down, gently sideways, so letters never pile onto each other
        const ox = 7 * Math.tanh(s[wb + k * 3] / 34), oy = 15 * Math.tanh(s[wb + k * 3 + 1] / 17), rot = 0.3 * Math.tanh(s[wb + k * 3 + 2] / 0.5);
        const lift = Math.min(7, Math.hypot(s[wb + k * 3], s[wb + k * 3 + 1]) * 0.14);
        if (Math.abs(ox) + Math.abs(oy) + Math.abs(rot) > 0.02) flat.glyph(water[k], ox, oy, 0, 0, lift, rot);
      }
      return { scroll, hk };
    }

    return { step, features, attend, snapshot, current, pose, stride, st, anchors, hovers, leaners, water, grass, tracer };
  }

  return { create, fluid, DT };
})();
