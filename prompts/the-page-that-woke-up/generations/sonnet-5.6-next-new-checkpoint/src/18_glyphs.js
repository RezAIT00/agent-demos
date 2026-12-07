/* every letter of the page as a polished solid: it leaves its line, flocks, settles as a leaf,
   whorls into the flower and returns to its exact place */
const Letters = (() => {
  const HZ = 30, LAGS = 16;

  const VERT = `
    in vec3 position, normal;
    in vec4 iPos, iQuat, iColor, iFx;
    out vec3 vW, vN; out vec4 vColor, vFx; out float vSide;
    ${GL.QUAT}
    void main(){
      vec3 p = vec3(position.xy, position.z * iFx.y) * iPos.w;
      vW = iPos.xyz + qrot(iQuat, p);
      vN = qrot(iQuat, normal);
      vSide = 1.0 - abs(normal.z);
      vColor = iColor; vFx = iFx;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      if (iFx.x <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const FRAG = `
    in vec3 vW, vN; in vec4 vColor, vFx; in float vSide;
    ${Shade.COMMON}
    void main(){
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      if (!gl_FrontFacing) N = -N;
      vec3 base = vColor.rgb;
      vec3 col = shade(vW, N, V, base * 0.92 + 0.008, 0.2, 0.0, 0.07);
      float nv = max(dot(N, V), 0.0);
      // lacquer: a second clear coat and a pearly rim
      vec3 R = reflect(-V, N);
      col += envColor(R, 0.02) * fresnel(nv, 0.04) * 0.55;
      vec3 pearl = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + nv * 0.9 + vFx.w));
      col += pearl * pow(1.0 - nv, 3.0) * 0.07;
      // the cut sides carry light, so a letter reads from any angle
      col += vec3(0.42, 0.38, 1.0) * vSide * vSide * 0.42;
      col += uSunColor * pow(1.0 - nv, 3.0) * 0.35 * max(dot(-V, uSunDir) + 0.4, 0.0);
      // its own light
      vec3 inner = 0.5 + 0.5 * cos(6.2831 * (vec3(0.02, 0.36, 0.66) + vFx.w * 0.55 + 0.45));
      col += mix(inner, base, 0.7) * vColor.a * (0.9 + 0.9 * vSide);
      col = mix(base, col, uLit * vFx.z);
      col = applyFog(col, vW);
      float a = vFx.x;
      outColor = vec4(col * a, a);
    }`;

  function create(core, dir, shared, tree) {
    const { THREE, model, shapes } = core;
    const K = dir.K, glyphs = model.glyphs, N = glyphs.length;
    const rnd = U.rng(41);
    const pageHome = [], recs = [];
    const lin = v => U.lin(v);

    // one geometry per distinct shape, centred on its ink
    const byShape = shapes.list.map(() => []);
    glyphs.forEach((g, i) => byShape[g.shape].push(i));
    const meshes = [];
    const material = GL.mat(THREE, VERT, FRAG, { ...shared }, { ...Shade.premultiplied(THREE), side: THREE.DoubleSide });
    shapes.list.forEach((s, k) => {
      const list = byShape[k];
      if (!list.length || !s.geo.idx.length) return;
      const geo = new THREE.InstancedBufferGeometry();
      const pos = Float32Array.from(s.geo.pos);
      for (let i = 0; i < pos.length; i += 3) { pos[i] -= s.cx; pos[i + 1] -= s.cy; }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(s.geo.nor, 3));
      geo.setIndex(new THREE.BufferAttribute(s.geo.idx, 1));
      const a = { pos: GL.inst(THREE, geo, 'iPos', 4, list.length), quat: GL.inst(THREE, geo, 'iQuat', 4, list.length), color: GL.inst(THREE, geo, 'iColor', 4, list.length), fx: GL.inst(THREE, geo, 'iFx', 4, list.length) };
      geo.instanceCount = list.length;
      meshes.push({ mesh: GL.mesh(THREE, geo, material, 3), a, list });
    });

    // bloom slots: big letters near the heart, three curves to each of twelve arms
    const order = glyphs.map((_, i) => i).sort((a, b) => glyphs[b].size - glyphs[a].size || a - b);
    const slot = new Int32Array(N);
    order.forEach((i, k) => slot[i] = k);
    const perArm = Math.ceil(N / 12);
    const grad = ['#ffd27a', '#ffb938', '#ff7a59', '#f45ba0', '#8b5cf6', '#6d70f2', '#38bdf8'].map(U.hexLin);
    const gradAt = u => { const x = U.clamp(u) * (grad.length - 1), i = Math.min(grad.length - 2, Math.floor(x)), f = x - i; return [U.lerp(grad[i][0], grad[i + 1][0], f), U.lerp(grad[i][1], grad[i + 1][1], f), U.lerp(grad[i][2], grad[i + 1][2], f)]; };

    const FLIGHT = ['#ffb938', '#ff7a59', '#f45ba0', '#8b5cf6', '#ffd27a', '#5aa8ff'].map(U.hexLin);   // the page's own accents
    const LEAF = ['#ffb938', '#ff7a59', '#f45ba0', '#8b5cf6', '#ffd27a', '#10b9a6', '#ff9a6b'].map(U.hexLin);
    // each letter's ink area in page px^2; its mass in flight is proportional to it
    const areas = glyphs.map(g => Math.max(4, shapes.list[g.shape].ink * g.size * g.size));
    const areaRef = areas.slice().sort((a, b) => a - b)[areas.length >> 1] * 1.5;
    glyphs.forEach((g, i) => {
      const s = shapes.list[g.shape];
      const cx = g.x + s.cx * g.size, cy = g.baseline - s.cy * g.size;      // centre of the ink in page pixels
      const lx = dir.localX(cx) + (g.layer === 2 ? dir.cookie[0] : 0);
      const ly = dir.localY(cy, g.layer) - (g.layer === 2 ? dir.cookie[1] : 0);
      const lz = Sheets.tierZ(3.6, g.layer);
      const dist = Math.hypot(cx - V.w / 2, (g.layer === 0 ? cy - dir.scroll0 : cy) - V.h / 2);
      // headlines go first, so no sentence is ever seen turned about on the road
      const release = g.size >= 24 ? K.release0 + 0.25 * U.clamp(dist / 3600) + rnd() * 0.45 : K.release0 + 0.15 + (K.release1 - K.release0 - 0.8) * U.clamp(dist / 3600) + rnd() * 0.55;
      const mass = areas[i] / areaRef;
      const settle = K.settle0 + rnd() * (K.settle1 - K.settle0 - 2.6);
      // leaf: golden-angle cluster at the end of its text node's own branch
      const node = model.nodes[g.node];
      const k = g.id - node.glyphs[0];
      const a = k * 2.39996, r = 46 * Math.sqrt(k + 0.4);
      const leaf = [Math.cos(a) * r, Math.sin(a) * r * 0.8, (rnd() - 0.5) * 70];
      const bi = slot[i], arm = bi % 12, j = Math.floor(bi / 12);
      const u = j / perArm;
      const curve = j % 3 - 1;
      const ang = arm / 12 * U.TAU + curve * (0.012 + 0.215 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.04)), 1.3)) + (curve === 0 ? 0.035 * Math.sin(u * 26) : 0);
      const br = 455 + u * 1330 + (curve === 0 ? 26 : 0);
      pageHome.push([dir.localX(cx), dir.homeY(g.layer === 2 ? cy + 124 : cy)]);
      recs.push({
        g, s, lx, ly, lz, cy, release, mass, settle, leaf, ang, br, u, curve, lag: Math.floor(rnd() * LAGS),
        gd: u * 0.9 + rnd() * 0.25, hd: (1 - u) * 0.75 + rnd() * 0.2, phase: rnd() * U.TAU, hue: rnd(), tiltX: (rnd() - 0.5) * 1.1, tiltY: (rnd() - 0.5) * 1.1, roll: (rnd() - 0.5) * 2.4,
        color: [lin(g.color[0]), lin(g.color[1]), lin(g.color[2])], flock: U.clamp(g.size * 3.3, 56, 210), flightColor: FLIGHT[Math.floor(rnd() * FLIGHT.length)], leafSize: U.clamp(g.size * 4.6, 92, 250),
        leafColor: LEAF[(g.node * 7 + (k % 5 === 0 ? 2 : 0)) % LEAF.length],
      });
    });

    /* ---------- the murmuration, simulated once ---------- */
    const T0 = K.release0, T1 = K.settle1 + 1.0;
    const frames = Math.ceil((T1 - T0) * HZ) + 2;
    const track = new Float32Array(frames * N * 3);

    // where the flock is drawn: a looping figure in the sky that follows the visitor
    function lure(t, cursorAt, out) {
      const c = cursorAt(t);
      const s = t - T0;
      out[0] = Math.sin(s * 0.74) * 1000 + (c.x - V.w / 2) * 1.4;
      out[1] = 800 + Math.sin(s * 1.21 + 0.6) * 380 - (c.y - V.h / 2) * 0.8;
      out[2] = -2500 + Math.cos(s * 0.47) * 900 - U.smooth(K.settle0 - 2, K.settle0 + 3, t) * 3600;
      return out;
    }

    async function simulate(cursorAt, pageAt) {
      const p = new Float32Array(N * 3), v = new Float32Array(N * 3), free = new Uint8Array(N);
      const CELL = 190, GX = 64, GY = 32, GZ = 80, OX = -6000, OY = -900, OZ = -11000;
      const head = new Int32Array(GX * GY * GZ), next = new Int32Array(N), cellOf = new Int32Array(N);
      const used = [];
      head.fill(-1);
      const nb = new Int32Array(7), nd = new Float32Array(7);
      const lures = Array.from({ length: LAGS }, () => [0, 0, 0]);
      const L = [0, 0, 0], tmp = [0, 0, 0];
      const dt = 1 / 60;
      const steps = (frames - 1) * 2 + 1;
      const seed = U.rng(99);
      for (let step = 0; step < steps; step++) {
        const t = T0 + step * dt;
        lure(t, cursorAt, L);
        for (let q = 0; q < LAGS; q++) lure(Math.max(T0, t - q * 0.16), cursorAt, lures[q]);
        // release
        for (let i = 0; i < N; i++) {
          if (free[i]) continue;
          const r = recs[i];
          pageAt(i, t, tmp);
          p[i * 3] = tmp[0]; p[i * 3 + 1] = tmp[1]; p[i * 3 + 2] = tmp[2];
          if (t >= r.release) {
            free[i] = 1;
            v[i * 3] = (seed() - 0.5) * 420 + (L[0] - tmp[0]) * 0.1; v[i * 3 + 1] = 330 + seed() * 320; v[i * 3 + 2] = (seed() - 0.5) * 420;
          }
        }
        for (const c of used) head[c] = -1;
        used.length = 0;
        for (let i = 0; i < N; i++) {
          if (!free[i]) continue;
          const cx = Math.min(GX - 1, Math.max(0, ((p[i * 3] - OX) / CELL) | 0)), cy = Math.min(GY - 1, Math.max(0, ((p[i * 3 + 1] - OY) / CELL) | 0)), cz = Math.min(GZ - 1, Math.max(0, ((p[i * 3 + 2] - OZ) / CELL) | 0));
          const c = (cz * GY + cy) * GX + cx;
          cellOf[i] = c;
          if (head[c] < 0) used.push(c);
          next[i] = head[c]; head[c] = i;
        }
        for (let i = 0; i < N; i++) {
          if (!free[i]) continue;
          // each steers by its seven nearest neighbours, however far they are
          let n = 0;
          if (((step + i) & 1) === 0) {
            const c = cellOf[i];
            const cx = c % GX, cy = ((c / GX) | 0) % GY, cz = (c / (GX * GY)) | 0;
            const px = p[i * 3], py = p[i * 3 + 1], pz = p[i * 3 + 2];
            let scanned = 0;
            for (let ring = 0; ring <= 2 && (ring < 2 || n < 7); ring++) {
              for (let dz = -ring; dz <= ring; dz++) for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== ring) continue;
                const x = cx + dx, y = cy + dy, z = cz + dz;
                if (x < 0 || y < 0 || z < 0 || x >= GX || y >= GY || z >= GZ) continue;
                for (let j = head[(z * GY + y) * GX + x]; j >= 0 && scanned < 90; j = next[j]) {
                  if (j === i) continue;
                  scanned++;
                  const ex = p[j * 3] - px, ey = p[j * 3 + 1] - py, ez = p[j * 3 + 2] - pz;
                  const d = ex * ex + ey * ey + ez * ez;
                  if (n < 7) { let k = n++; while (k > 0 && nd[k - 1] > d) { nd[k] = nd[k - 1]; nb[k] = nb[k - 1]; k--; } nd[k] = d; nb[k] = j; }
                  else if (d < nd[6]) { let k = 6; while (k > 0 && nd[k - 1] > d) { nd[k] = nd[k - 1]; nb[k] = nb[k - 1]; k--; } nd[k] = d; nb[k] = j; }
                }
              }
            }
          }
          const r = recs[i];
          let ax = 0, ay = 0, az = 0;
          const px = p[i * 3], py = p[i * 3 + 1], pz = p[i * 3 + 2];
          const vx = v[i * 3], vy = v[i * 3 + 1], vz = v[i * 3 + 2];
          if (n) {
            let mx = 0, my = 0, mz = 0, ux = 0, uy = 0, uz = 0, sx = 0, sy = 0, sz = 0;
            for (let k = 0; k < n; k++) {
              const j = nb[k];
              const ex = p[j * 3] - px, ey = p[j * 3 + 1] - py, ez = p[j * 3 + 2] - pz;
              mx += ex; my += ey; mz += ez;
              ux += v[j * 3]; uy += v[j * 3 + 1]; uz += v[j * 3 + 2];
              const d2 = ex * ex + ey * ey + ez * ez;
              if (d2 < 105 * 105) { const w = 1 / (d2 + 140); sx -= ex * w; sy -= ey * w; sz -= ez * w; }
            }
            ax = (ux / n - vx) * 4.6 + (mx / n) * 2.4 + sx * 52000;
            ay = (uy / n - vy) * 4.6 + (my / n) * 2.4 + sy * 52000;
            az = (uz / n - vz) * 4.6 + (mz / n) * 2.4 + sz * 52000;
          }
          // toward the lure, with a roll that folds the flock over on itself
          const G = lures[r.lag];
          const ex = G[0] - px, ey = G[1] - py, ez = G[2] - pz;
          const d = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1;
          const pull = 260 + Math.max(0, d - 380) * 1.35;
          ax += ex / d * pull; ay += ey / d * pull; az += ez / d * pull;
          const swirl = 420 * Math.sin(t * 0.8 + 0.0016 * px);
          ax += -ez / d * swirl; az += ex / d * swirl;
          ay += Math.sin(px * 0.0031 + t * 2.1) * 260 + Math.sin(pz * 0.0027 - t * 1.7) * 180;
          if (py < dir.GROUND + 330) ay += (dir.GROUND + 330 - py) * 6;
          // muscle force grows as mass^(2/3), so a = F / m falls as mass^(-1/3): capitals wheel wide, commas dart
          const k = dt / Math.cbrt(r.mass);
          let nx = vx + ax * k, ny = vy + ay * k, nz = vz + az * k;
          const sp = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6;
          const want = sp < 520 ? 520 : sp > 1350 ? 1350 : sp;
          const f = want / sp;
          v[i * 3] = nx * f; v[i * 3 + 1] = ny * f; v[i * 3 + 2] = nz * f;
        }
        for (let i = 0; i < N; i++) {
          if (!free[i]) continue;
          p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
        }
        if ((step & 1) === 0) track.set(p, (step / 2) * N * 3);
        if (step % 90 === 89) await U.yieldFrame();
      }
    }

    /* ---------- posing ---------- */
    const v = new THREE.Vector3(), pos = new THREE.Vector3(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const sm = U.smoother;

    // the place of a letter on the page, including the unrolling
    let state = null;
    function pageLocal(i, st, out) {
      const r = recs[i];
      let x = r.lx, y = r.ly, z = r.lz * st.spread + dir.peel.height(r.lx, r.ly, st.t);
      if (r.g.layer === 0 && st.roll > 0 && r.cy > st.rollFront) {
        const d = r.cy - st.rollFront, R = 230 * Math.max(0.45, 1 - d * 0.00016), a = d / R;
        y += (d - R * Math.sin(a)) * st.roll; z += R * (1 - Math.cos(a)) * st.roll;
      }
      return out.set(x, y, z).applyMatrix4(st.matrix);
    }

    function sampleTrack(i, t, out, vel) {
      const x = U.clamp((t - T0) * HZ, 0, frames - 2.001), k = Math.floor(x), f = x - k;
      const a = (k * N + i) * 3, b = a + N * 3, z = Math.max(0, k - 1), c = (z * N + i) * 3, d = ((Math.min(frames - 1, k + 2)) * N + i) * 3;
      out.set(track[a] + (track[b] - track[a]) * f, track[a + 1] + (track[b + 1] - track[a + 1]) * f, track[a + 2] + (track[b + 2] - track[a + 2]) * f);
      // a smoothed heading
      vel.set((track[b] - track[c]) * (1 - f) + (track[d] - track[a]) * f, (track[b + 1] - track[c + 1]) * (1 - f) + (track[d + 1] - track[a + 1]) * f, (track[b + 2] - track[c + 2]) * (1 - f) + (track[d + 2] - track[a + 2]) * f);
      return out;
    }

    function update(t, st) {
      const nodePos = tree.nodePos;
      const appear = U.smooth(K.tIn + 2.0, K.tIn + 3.0, t);
      const solid = sm(K.tIn + 2.2, K.tIn + 4.0, t);
      for (const group of meshes) {
        const { a, list } = group;
        for (let n = 0; n < list.length; n++) {
          const i = list[n], r = recs[i], g = r.g;
          let alpha = appear * g.alpha, depth = 0.08 + (0.42 + 0.5 * U.clamp((g.size - 16) / 40)) * solid, lit = solid, scale = g.size, glow = 0;
          pageLocal(i, st, pos);
          q.copy(st.quat);
          if (st.t > dir.peel.from && st.t < dir.peel.to) q.multiply(q3.setFromUnitVectors(Z, dir.peel.normal(r.lx, r.ly, st.t, side)));
          let cr = r.color[0], cg = r.color[1], cb = r.color[2];
          // flight
          if (t > r.release) {
            const u = sm(r.release, r.release + 1.1, t);
            sampleTrack(i, t, v, fwd);
            pos.copy(v);
            if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0);
            fwd.normalize();
            // the letter flies along its own baseline, beating like a wing
            side.crossVectors(fwd, Y);
            if (side.lengthSq() < 0.02) side.set(0, 0, 1);
            side.normalize();
            if (side.z < 0) { side.negate(); fwd.negate(); }
            up.crossVectors(side, fwd).normalize();
            m.makeBasis(fwd, up, side);
            q2.setFromRotationMatrix(m);
            q3.setFromAxisAngle(X, Math.sin(t * (11 + 3 * r.hue) + r.phase) * 0.75);
            q2.multiply(q3);
            q.slerp(q2, u);
            scale = U.lerp(g.size, r.flock, u);
            depth = U.lerp(depth, 1.5, u);
            const pearl = U.smooth(r.release + 0.2, r.release + 1.8, t);
            cr = U.lerp(cr, r.flightColor[0], pearl * 0.9); cg = U.lerp(cg, r.flightColor[1], pearl * 0.9); cb = U.lerp(cb, r.flightColor[2], pearl * 0.9);
            // a wave of brightness runs through the flock as it turns
            glow = u * (0.1 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(pos.x * 0.0035 + pos.y * 0.002 - t * 3.4), 4));
            alpha = U.lerp(alpha, 1, u);
          }
          // settling as a leaf
          const w = sm(r.settle, r.settle + 2.6, t);
          if (w > 0) {
            const ni = g.node * 3;
            const sway = Math.sin(t * 1.4 + r.phase) * 9;
            v.set(nodePos[ni] + r.leaf[0] + sway, nodePos[ni + 1] + r.leaf[1] + sway * 0.5, nodePos[ni + 2] + r.leaf[2]);
            pos.lerp(v, w);
            pos.y += Math.sin(Math.PI * w) * 190;
            e.set(r.tiltX * 0.7 + Math.sin(t * 2.1 + r.phase) * 0.18, r.tiltY, r.roll * 0.6 + Math.sin(t * 1.3 + r.phase * 2) * 0.16);
            q2.setFromEuler(e);
            q.slerp(q2, w);
            scale = U.lerp(scale, r.leafSize, w);
            depth = U.lerp(depth, 1.2, w);
            const lw = sm(0.3, 1, w);
            cr = U.lerp(cr, r.leafColor[0], lw); cg = U.lerp(cg, r.leafColor[1], lw); cb = U.lerp(cb, r.leafColor[2], lw);
            glow = U.lerp(glow, 0.26 + 0.1 * Math.sin(t * 0.9 + r.phase) + 0.5 * st.cursorGlow * r.hue, w);
          }
          // into the whorl
          const gk = sm(K.gather0 + r.gd, K.gather0 + r.gd + 2.2, t);
          if (gk > 0) {
            dir.bloomPoint(r.br, r.ang, 130 - r.u * r.u * 520 + r.curve * 10, t, v);
            pos.lerp(v, gk);
            const swing = Math.sin(Math.PI * gk) * 420;
            pos.x += Math.cos(r.phase) * swing; pos.y += Math.sin(r.phase) * swing;
            dir.bloomQuat(r.ang, -0.25 - r.u * 0.5, t, q2, r.br, r.curve * 0.42);
            q.slerp(q2, gk);
            const beat = Math.pow(0.5 + 0.5 * Math.sin(r.u * 15 - t * 3.1), 6);
            scale = U.lerp(scale, 66 - 30 * r.u + beat * 8, gk);
            depth = U.lerp(depth, 1.6, gk);
            const c = gradAt(r.u + (r.curve === 0 ? 0.08 : 0));
            cr = U.lerp(cr, c[0], gk); cg = U.lerp(cg, c[1], gk); cb = U.lerp(cb, c[2], gk);
            glow = U.lerp(glow, 0.18 + beat * 0.55 + (r.curve === 0 ? 0.2 : 0), gk);
          }
          // home, to the exact pixel
          const h = sm(K.home0 + r.hd * 0.55, K.home0 + r.hd * 0.55 + 1.95, t);
          if (h > 0) {
            v.set(pageHome[i][0], pageHome[i][1], 0);
            pos.lerp(v, h);
            const swing = Math.sin(Math.PI * h) * 260;
            pos.x += Math.cos(r.phase * 3) * swing * 0.7; pos.y += Math.sin(r.phase * 3) * swing * 0.7;
            q2.identity();
            q.slerp(q2, h);
            scale = U.lerp(scale, g.size, h);
            depth = U.lerp(depth, 0.06, sm(0.6, 1, h));
            // ink again as the paper whitens behind it
            const back = Math.max(sm(0.55, 0.95, h), sm(0, 0.75, 1 - st.space) * sm(0, 0.4, h));
            cr = U.lerp(cr, r.color[0], back); cg = U.lerp(cg, r.color[1], back); cb = U.lerp(cb, r.color[2], back);
            glow *= 1 - back;
            lit *= 1 - sm(0.55, 1, h);
            alpha = U.lerp(alpha, g.alpha, h);
          }
          a.pos.array[n * 4] = pos.x; a.pos.array[n * 4 + 1] = pos.y; a.pos.array[n * 4 + 2] = pos.z; a.pos.array[n * 4 + 3] = scale;
          a.quat.array[n * 4] = q.x; a.quat.array[n * 4 + 1] = q.y; a.quat.array[n * 4 + 2] = q.z; a.quat.array[n * 4 + 3] = q.w;
          a.color.array[n * 4] = cr; a.color.array[n * 4 + 1] = cg; a.color.array[n * 4 + 2] = cb; a.color.array[n * 4 + 3] = glow;
          a.fx.array[n * 4] = alpha; a.fx.array[n * 4 + 1] = depth; a.fx.array[n * 4 + 2] = lit; a.fx.array[n * 4 + 3] = r.hue;
        }
        a.pos.needsUpdate = a.quat.needsUpdate = a.color.needsUpdate = a.fx.needsUpdate = true;
      }
    }

    return {
      meshes: meshes.map(m => m.mesh), update, simulate, recs, pageLocal, pageHome,
      visible: t => meshes.forEach(m => m.mesh.visible = t > K.tIn + 1.9),
    };
  }
  return { create };
})();
