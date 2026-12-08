(async () => {
  // Measure the fall speed of the kiwi waterfalls from rendered pixels.
  //   node tools/dbg.mjs tools/froude.js work/dbg 1080x1350 1
  // A streak that leaves the lip is carried down the water. If it obeys free fall, the brightness pattern
  // indexed by "time since the lip" (tau) shifts by exactly the time that passed between two frames.
  const { film, world, THREE } = window.filmInternals;
  const fruit = world.fruits.kiwi;
  const M = fruit.restMatrix(0);
  const gl = film.gl;
  const out = { results: null };
  const results = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const W = film.outW, H = film.outH, buf = new Uint8Array(W * H * 4);
  // Show only the water sheets: anything else (rock seen through the water, mist, spray, birds)
  // would add patterns that move at other speeds, or not at all.
  const hidden = [];
  world.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && o.material && o.material.name !== 'fall') { o.visible = false; hidden.push(o); } });
  film.collectCasters(world.scene);
  // falls 6-8 pass behind the rope bridge, so their pixels are not water
  for (const f of fruit.fx.falls.slice(0, 6)) {
    const { dir, T, drop, geom, nu, nv } = f;
    const pa = geom.attributes.position;
    // the point of the sheet at (u across, tau seconds below the lip)
    const at = (u, tau) => {
      const x = u * nu, y = tau / T * nv, i = Math.min(nu - 1, Math.floor(x)), j = Math.min(nv - 1, Math.floor(y)), fx = x - i, fy = y - j;
      const P = (a, b) => V(0, 0, 0).fromBufferAttribute(pa, b * (nu + 1) + a);
      return P(i, j).lerp(P(i + 1, j), fx).lerp(P(i, j + 1).lerp(P(i + 1, j + 1), fx), fy).applyMatrix4(M);
    };
    const target = at(0.5, T * 0.42);
    const front = dir.clone().transformDirection(M);
    const pos = target.clone().addScaledVector(front, 6.5).add(V(0, 2.6, 0));
    window.__cam = () => ({ pos, target, dist: pos.distanceTo(target), aperture: 0.02, exposure: 1.0, fov: 36 });
    const cam = new THREE.PerspectiveCamera(36, W / H, 0.5, 9000);
    cam.position.copy(pos); cam.lookAt(target); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    const NU = 17, NT = 260, tau0 = T * 0.1, tau1 = T * 0.72;
    const taus = Array.from({ length: NT }, (_, i) => tau0 + (tau1 - tau0) * i / (NT - 1));
    const pix = [];
    for (let k = 0; k < NU; k++) {
      const u = 0.2 + 0.6 * k / (NU - 1);
      pix.push(taus.map((tau) => { const p = at(u, tau).project(cam); return [(p.x + 1) / 2 * W, (p.y + 1) / 2 * H]; }));
    }
    const sample = (x, y) => {
      const i = Math.max(0, Math.min(W - 2, Math.floor(x))), j = Math.max(0, Math.min(H - 2, Math.floor(y))), fx = x - i, fy = y - j;
      const L = (a, b) => { const o = (b * W + a) * 4; return 0.21 * buf[o] + 0.72 * buf[o + 1] + 0.07 * buf[o + 2]; };
      return (L(i, j) * (1 - fx) + L(i + 1, j) * fx) * (1 - fy) + (L(i, j + 1) * (1 - fx) + L(i + 1, j + 1) * fx) * fy;
    };
    const FR = 2, DT = FR / 60, times = Array.from({ length: 24 }, (_, i) => 6.0 + i * DT);
    const frames = [];
    for (const t of times) {
      film.renderFilmFrame(world, t, { spp: 1 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      frames.push(pix.map((col) => col.map(([x, y]) => sample(x, y))));
      if (t === times[0]) {
        // picture of what was sampled
        const c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2;
        const g = c.getContext('2d'); g.drawImage(document.getElementById('film'), 0, 0, c.width, c.height);
        g.fillStyle = '#ff00ff';
        for (const col of pix) for (let i = 0; i < NT; i += 20) g.fillRect(col[i][0] / 2 - 1, (H - col[i][1]) / 2 - 1, 2, 2);
        out['fall' + f.k] = c.toDataURL('image/png');
      }
    }
    // two estimators: the raw pattern with each column's own linear trend removed, and frame-to-frame differences
    const detrend = (col) => {
      const n = col.length, mx = (n - 1) / 2, my = col.reduce((p, v) => p + v, 0) / n;
      let sxy = 0, sxx = 0;
      col.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; });
      return col.map((v, i) => v - my - (sxy / sxx) * (i - mx));
    };
    const raw = frames.map((fr) => fr.map(detrend));
    const diffs = [];
    for (let n = 0; n + 1 < frames.length; n++) diffs.push(frames[n + 1].map((col, k) => col.map((v, i) => v - frames[n][k][i])));
    const step = taus[1] - taus[0], maxLag = Math.ceil((2.0 * DT) / step);
    const track = (seq) => {
      const corr = [];
      for (let lag = -maxLag; lag <= maxLag; lag++) {
        let s = 0, a2 = 0, b2 = 0;
        for (let n = 0; n + 1 < seq.length; n++) for (let k = 0; k < NU; k++) for (let i = maxLag; i < NT - maxLag; i++) {
          const a = seq[n + 1][k][i], b = seq[n][k][i - lag];
          s += a * b; a2 += a * a; b2 += b * b;
        }
        corr.push(s / Math.sqrt(a2 * b2));
      }
      let best = 0; corr.forEach((c, i) => { if (c > corr[best]) best = i; });
      const y0 = corr[best - 1] ?? corr[best], y1 = corr[best], y2 = corr[best + 1] ?? corr[best];
      const sub = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1);
      return { shift: (best - maxLag + sub) * step, correlation: y1 };
    };
    const A = track(raw), B = track(diffs);
    // height actually fallen by the sheet at the end of its flight time, from the geometry
    const fallen = pa.getY(nu / 2) - pa.getY(nv * (nu + 1) + nu / 2);
    const r3 = (v) => +v.toFixed(3);
    results.push({ fall: f.k, drop_mm: r3(drop), geometry_fall_mm: r3(fallen), flight_time_s: r3(T), frame_gap_s: r3(DT),
      geometry_g_mm_s2: r3(2 * fallen / (T * T)), ratio_raw: r3(A.shift / DT), corr_raw: r3(A.correlation), ratio_diff: r3(B.shift / DT), corr_diff: r3(B.correlation),
      speed_at_mid_mm_s: r3(9810 / 1024 * 0.41 * T) });
  }
  window.__cam = null;
  for (const o of hidden) o.visible = true;
  film.collectCasters(world.scene);
  out.results = JSON.stringify(results);
  return out;
})()
