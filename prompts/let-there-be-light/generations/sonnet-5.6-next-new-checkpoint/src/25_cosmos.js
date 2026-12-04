// ---------------------------------------------------------------- deep space: galaxy encounter, nebula, cosmic web, written program
// Everything here is baked from seeded code at page load; any frame is rebuilt from a checkpoint.

// nebula appearance over time
const nebHeat = spline([[29.5, 1], [30.4, 0.9], [31.4, 0.75], [32.4, 0.55], [33.4, 0.25], [34.6, 0.0], [60, 0.0]], { mono: true });
const nebCurve = spline([[29.5, 1.5], [30.4, 1.15], [31.0, 0.75], [31.4, 0.40], [32.4, 0.50], [33.6, 0.95], [35.0, 1.1], [37.0, 0.9], [60, 0.9]], { mono: true });

function collapseAt(t) {
  const u = clamp((t - useValueCollapse(t)) / 1.85);
  const e = u * u * (3 - 2 * u);
  return { u, s: Math.pow(1 - e, 2.0), a: 5.5 * Math.pow(u, 2.2) };
}
// the collapse begins when the program's collapse() runs, and only then
function useValueCollapse(t) {
  const c = useValue(t, 'collapse');
  return c === null ? 1e9 : c;
}

const COSMOS = (() => {
  const N = 1 << 20;
  const DT = 0.8, Q = 30, STEPS = 540;               // Myr per step, steps per checkpoint
  const NCHECK = STEPS / Q + 1;
  const GRID = [192, 96, 192];
  const NTEXT = 150000;
  const MPC = PHYS.kpc * 1000;

  // ------------------------------------------------ initial conditions of the two galaxies
  function initialStars() {
    const data = new Float32Array(N * 8);
    const rng = mulberry32(20261203);
    const gauss = () => gaussianPair(rng)[0];
    const c0 = GAL.cores(0);
    const nOrbit = V.norm(V.cross(V.sub(c0.p2, c0.p1), V.sub(c0.v2, c0.v1)));
    const side = V.norm(V.cross(nOrbit, [1, 0, 0]));
    const galaxies = [
      { c: c0.p1, v: c0.v1, M: GAL.M1, s: GAL.SOFT1, spin: [0, -1, 0], Rd: 3.1, Rmax: 14.5, phase: 0.4, id: 0 },
      { c: c0.p2, v: c0.v2, M: GAL.M2, s: GAL.SOFT2, spin: V.norm(V.add(V.mul(nOrbit, 0.7), V.mul(side, 0.71))), Rd: 2.3, Rmax: 10.5, phase: 2.0, id: 1 },
    ];
    const T_PATTERN = 78; // Myr: the disks are wound so that the spiral is at its best when the galaxy first comes into view
    const TAN_PITCH = Math.tan(25 * DEG);
    let n = 0;
    const push = (g, kind, p, v, lum) => {
      if (n >= N) return;
      data.set([p[0], p[1], p[2], kind + 8 * g.id, v[0], v[1], v[2], lum], n * 8);
      n++;
    };
    const frame = g => {
      const a = V.norm(Math.abs(g.spin[1]) > 0.9 ? V.cross(g.spin, [0, 0, 1]) : V.cross(g.spin, [0, 1, 0]));
      return { a, b: V.cross(g.spin, a), n: g.spin };
    };
    const vc = (g, r) => Math.sqrt(GAL.G * g.M * r * r / Math.pow(r * r + g.s * g.s, 1.5));
    // a particle on a circular orbit at radius r, at angle theta (design angle at T_PATTERN), height z
    const disc = (g, F, r, thetaDesign, z, kind, lum, disp) => {
      const th = thetaDesign - vc(g, r) / r * T_PATTERN;
      const rh = V.add(V.mul(F.a, Math.cos(th)), V.mul(F.b, Math.sin(th)));
      const th_ = V.add(V.mul(F.a, -Math.sin(th)), V.mul(F.b, Math.cos(th)));
      const p = V.add(g.c, V.add(V.mul(rh, r), V.mul(F.n, z)));
      const sp = vc(g, r);
      const v = V.add(g.v, V.add(V.mul(th_, sp), [gauss() * disp, gauss() * disp, gauss() * disp]));
      push(g, kind, p, v, lum);
    };
    const radius = (g, scale = 1) => { let r = 99; while (r > g.Rmax || r < 0.35) r = -g.Rd * scale * Math.log(Math.max(rng() * rng(), 1e-9)); return r; };
    const armAngle = (g, r, arm) => g.phase + arm * Math.PI - Math.log(r / 3) / TAN_PITCH;
    const diskStars = (g, F, count) => {
      for (let i = 0; i < count; i++) {
        const r = radius(g);
        const arm = rng() < 0.5 ? 0 : 1;
        const th = rng() < 0.68 ? armAngle(g, r, arm) + gauss() * (0.20 + 0.5 / (1 + r)) : rng() * TAU;
        const lum = 0.30 + Math.min(30, 0.12 * Math.pow(Math.max(rng(), 1e-6), -0.75));
        disc(g, F, r, th, gauss() * 0.13, 0, lum, 0.006);
      }
    };
    const bulge = (g, F, count) => {
      for (let i = 0; i < count; i++) {
        let r = 99;
        while (r > 3.2) r = 0.6 / Math.sqrt(Math.max(Math.pow(Math.max(rng(), 1e-6), -2 / 3) - 1, 1e-6));
        const cz = 1 - 2 * rng(), sz = Math.sqrt(1 - cz * cz), ph = rng() * TAU;
        const dir = [sz * Math.cos(ph), cz * 0.7, sz * Math.sin(ph)];
        const sigma = vc(g, Math.max(r, 0.3)) * 0.55;
        push(g, 1, V.add(g.c, V.mul(dir, r)), V.add(g.v, [gauss() * sigma, gauss() * sigma, gauss() * sigma]), 0.45 + 0.5 * rng());
      }
    };
    // clumps strung along the arms: gas (dust lanes) on the inner edge, young clusters just ahead of it
    const clumps = (g, F, count, per, kind, offset, spread, lum) => {
      for (let i = 0; i < count; i += per) {
        const r = radius(g, 1.25);
        const arm = rng() < 0.5 ? 0 : 1;
        const th = armAngle(g, r, arm) + offset + gauss() * 0.09;
        const stretch = 1 + 3 * rng();
        for (let k = 0; k < per && i + k < count; k++) {
          const rr = Math.max(0.3, r + gauss() * spread * 0.6);
          disc(g, F, rr, th + gauss() * spread * stretch / r, gauss() * 0.05, kind, lum(), 0.002);
        }
      }
    };
    const F1 = frame(galaxies[0]), F2 = frame(galaxies[1]);
    diskStars(galaxies[0], F1, 420000);
    bulge(galaxies[0], F1, 70000);
    clumps(galaxies[0], F1, 90000, 60, 2, 0.24, 0.16, () => 1);
    clumps(galaxies[0], F1, 20000, 28, 3, 0.02, 0.07, () => 1.2 + 7 * Math.pow(rng(), 4));
    // the neighbourhood of the planet's own star: the stars of its night sky
    const sun0 = GAL.sunAtT(0);
    const g1 = galaxies[0];
    for (let i = 0; i < 60000; i++) {
      const rr = 0.004 + 0.6 * Math.pow(rng(), 0.6);
      const cz = 1 - 2 * rng(), sz = Math.sqrt(1 - cz * cz), ph = rng() * TAU;
      const p = V.add(sun0, [sz * Math.cos(ph) * rr, cz * rr * 0.6, sz * Math.sin(ph) * rr]);
      const rel = V.sub(p, g1.c);
      const rc = Math.hypot(rel[0], rel[2]);
      const tang = V.norm(V.cross(g1.spin, [rel[0], 0, rel[2]]));
      const v = V.add(g1.v, V.mul(tang, vc(g1, rc)));
      push(g1, 4, p, v, Math.min(60, 0.02 * Math.pow(Math.max(rng(), 1e-6), -1.15)));
    }
    diskStars(galaxies[1], F2, 260000);
    bulge(galaxies[1], F2, 40000);
    clumps(galaxies[1], F2, 75000, 60, 2, 0.24, 0.15, () => 1);
    clumps(galaxies[1], F2, 13000, 28, 3, 0.02, 0.07, () => 1.2 + 7 * Math.pow(rng(), 4));
    diskStars(galaxies[1], F2, N - n);
    return data;
  }

  // ------------------------------------------------ the cosmic web: Zel'dovich displacement of a seeded Gaussian field
  function fft1(re, im, off, stride, n, inv) {
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const a = off + i * stride, b = off + j * stride;
        let t = re[a]; re[a] = re[b]; re[b] = t;
        t = im[a]; im[a] = im[b]; im[b] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = off + (i + k) * stride, b = off + (i + k + len / 2) * stride;
          const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  function fft3(re, im, n, inv) {
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) fft1(re, im, (z * n + y) * n, 1, n, inv);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) fft1(re, im, z * n * n + x, n, n, inv);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fft1(re, im, y * n + x, n * n, n, inv);
  }
  function cosmicWeb() {
    const G = 64, G3 = G * G * G;
    const rng = mulberry32(137);
    const dr = new Float64Array(G3), di = new Float64Array(G3);
    for (let i = 0; i < G3; i += 2) { const p = gaussianPair(rng); dr[i] = p[0]; dr[i + 1] = p[1]; }
    fft3(dr, di, G, false);
    const freq = i => (i < G / 2 ? i : i - G);
    const psi = [0, 1, 2].map(() => ({ re: new Float64Array(G3), im: new Float64Array(G3) }));
    const kc = 13.5;
    for (let z = 0; z < G; z++) for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const i = (z * G + y) * G + x;
      const k = [freq(x), freq(y), freq(z)];
      const k2 = k[0] * k[0] + k[1] * k[1] + k[2] * k[2];
      if (k2 === 0) continue;
      const amp = Math.pow(k2, -0.28) * Math.exp(-k2 / (2 * kc * kc));
      const ar = dr[i] * amp / k2, ai = di[i] * amp / k2;
      for (let d = 0; d < 3; d++) { psi[d].re[i] = -ai * k[d]; psi[d].im[i] = ar * k[d]; } // i k delta / k^2
    }
    for (let d = 0; d < 3; d++) fft3(psi[d].re, psi[d].im, G, true);
    let rms = 0;
    for (let i = 0; i < G3; i++) rms += psi[0].re[i] ** 2 + psi[1].re[i] ** 2 + psi[2].re[i] ** 2;
    rms = Math.sqrt(rms / G3);
    const growth = 1.85 / rms; // rms displacement in grid cells
    const sample = (f, px, py, pz) => {
      const x0 = Math.floor(px), y0 = Math.floor(py), z0 = Math.floor(pz), fx = px - x0, fy = py - y0, fz = pz - z0;
      let s = 0;
      for (let c = 0; c < 8; c++) {
        const ox = c & 1, oy = (c >> 1) & 1, oz = c >> 2;
        const w = (ox ? fx : 1 - fx) * (oy ? fy : 1 - fy) * (oz ? fz : 1 - fz);
        s += w * f[(((z0 + oz) & 63) * G + ((y0 + oy) & 63)) * G + ((x0 + ox) & 63)];
      }
      return s;
    };
    // jittered lattice, shuffled so that any prefix is a fair sample
    const side = 102, total = side * side * side;
    const order = new Uint32Array(total);
    for (let i = 0; i < total; i++) order[i] = i;
    for (let i = total - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    const pos = new Float32Array(N * 3);
    for (let n = 0; n < N; n++) {
      const id = order[n];
      const q = [(id % side + rng()) / side * G, (Math.floor(id / side) % side + rng()) / side * G, (Math.floor(id / (side * side)) + rng()) / side * G];
      for (let d = 0; d < 3; d++) pos[n * 3 + d] = ((q[d] + growth * sample(psi[d].re, q[0], q[1], q[2])) / G + 4) % 1;
    }
    // two adhesion steps: each galaxy slides up the density gradient, which sharpens sheets into filaments
    const M = 128, M3 = M * M * M;
    const den = new Float32Array(M3), tmp = new Float32Array(M3);
    const deposit = () => {
      den.fill(0);
      for (let n = 0; n < N; n++) {
        const x = (pos[n * 3] * M) | 0, y = (pos[n * 3 + 1] * M) | 0, z = (pos[n * 3 + 2] * M) | 0;
        den[((z & 127) * M + (y & 127)) * M + (x & 127)]++;
      }
      for (const stride of [1, M, M * M]) {
        for (let i = 0; i < M3; i++) {
          const a = (i - stride + M3) % M3, b = (i + stride) % M3;
          tmp[i] = 0.25 * den[a] + 0.5 * den[i] + 0.25 * den[b];
        }
        den.set(tmp);
      }
    };
    const at = (x, y, z) => den[((z & 127) * M + (y & 127)) * M + (x & 127)];
    for (let pass = 0; pass < 3; pass++) {
      deposit();
      for (let n = 0; n < N; n++) {
        const x = (pos[n * 3] * M) | 0, y = (pos[n * 3 + 1] * M) | 0, z = (pos[n * 3 + 2] * M) | 0;
        const gx = at(x + 1, y, z) - at(x - 1, y, z), gy = at(x, y + 1, z) - at(x, y - 1, z), gz = at(x, y, z + 1) - at(x, y, z - 1);
        const len = Math.hypot(gx, gy, gz);
        if (len < 1e-6) continue;
        const step = 0.85 / M * Math.min(1, len / (at(x, y, z) + 0.5));
        pos[n * 3] = (pos[n * 3] + gx / len * step + 1) % 1;
        pos[n * 3 + 1] = (pos[n * 3 + 1] + gy / len * step + 1) % 1;
        pos[n * 3 + 2] = (pos[n * 3 + 2] + gz / len * step + 1) % 1;
      }
    }
    deposit();
    // our galaxy lives in a rich node: move the densest cell near the middle of the box to the origin
    let best = 0, bi = [64, 64, 64];
    for (let z = 44; z < 84; z++) for (let y = 44; y < 84; y++) for (let x = 44; x < 84; x++) if (at(x, y, z) > best) { best = at(x, y, z); bi = [x, y, z]; }
    const off = bi.map(v => (v + 0.5) / M);
    const webData = new Float32Array(N * 4);
    const vol = new Uint8Array(M3);
    const norm = Math.log(1 + 14);
    const mean = N / M3;
    const densityOf = v => clamp(Math.log(1 + v / mean) / norm / 1.35);
    for (let n = 0; n < N; n++) {
      const x = pos[n * 3], y = pos[n * 3 + 1], z = pos[n * 3 + 2];
      webData[n * 4] = ((x - off[0] + 1.5) % 1) - 0.5;
      webData[n * 4 + 1] = ((y - off[1] + 1.5) % 1) - 0.5;
      webData[n * 4 + 2] = ((z - off[2] + 1.5) % 1) - 0.5;
      webData[n * 4 + 3] = densityOf(at((x * M) | 0, (y * M) | 0, (z * M) | 0));
    }
    // the same density as a volume, centred like the points (texture coordinate = box position + 0.5)
    const shift = bi.map(v => v - 63);
    for (let z = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) vol[(z * M + y) * M + x] = Math.round(255 * densityOf(at(x + shift[0], y + shift[1], z + shift[2])));
    return { webData, vol, M };
  }

  // ------------------------------------------------ the program, written in galaxies
  // Layout in film pixels relative to the frame centre, y up.
  const TEXT_S = 5.5, TEXT_TOP = 150, TEXT_STEP = 98;
  function textTargets() {
    const rng = mulberry32(4242);
    const data = new Float32Array(NTEXT * 4);
    const lines = PROGRAM.map(p => p.code);
    const lengths = lines.map(s => FONT.strokePoints(s, 1, 0, mulberry32(1)).length);
    const total = lengths.reduce((a, b) => a + b, 0);
    let n = 0;
    lines.forEach((str, k) => {
      const count = k === lines.length - 1 ? NTEXT - n : Math.floor(NTEXT * lengths[k] / total);
      const { points } = FONT.strokePoints(str, count, 0.80, rng);
      const width = FONT.widthUnits(str) * TEXT_S;
      const left = 960 - width / 2, base = TEXT_TOP + k * TEXT_STEP;
      for (const [ux, uy, ci] of points) {
        const x = left + ux * TEXT_S, y = base - uy * TEXT_S;
        const last = k === lines.length - 1;
        const start = last ? TYPING.lines[k].times[ci] - 0.10 + rng() * 0.07 : LINE_TIMES[k] - 0.16 + (x - left) / 1600 * 0.2 + rng() * 0.12;
        data.set([x - 960, 540 - y, start, rng()], n * 4);
        n++;
      }
    });
    // shuffle so that the field particles that become letters come from everywhere
    return data;
  }

  // ------------------------------------------------ GPU resources
  const S = {};
  async function init(r) {
    const g = r.gpu, d = g.device;
    const TB = GPUTextureUsage.TEXTURE_BINDING, ST = GPUTextureUsage.STORAGE_BINDING;
    // galaxy particles and their checkpoints
    const stars = initialStars();
    S.parts = g.storage(stars);
    const cores = new Float32Array((STEPS + 2) * 8);
    for (let i = 0; i < STEPS + 2; i++) {
      const c = GAL.cores(i * DT);
      cores.set([...c.p1, 0, ...c.p2, 0], i * 8);
    }
    S.cores = g.storage(cores);
    S.gs = g.uniform(32);
    const mod = g.module(SHADERS.galaxy, 'galaxy');
    const auto = e => d.createComputePipeline({ layout: 'auto', compute: { module: mod, entryPoint: e } });
    S.pInt = auto('integrate'); S.pScatter = auto('scatter'); S.pResolve = auto('resolveGrid');
    const bg = (pipe, entries) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: Object.entries(entries).map(([b, res]) => ({ binding: +b, resource: res instanceof GPUBuffer ? { buffer: res } : res })) });
    S.gInt = bg(S.pInt, { 0: S.gs, 1: S.cores, 2: S.parts });
    S.grid = g.storage(GRID[0] * GRID[1] * GRID[2] * 16);
    S.gridTex = d.createTexture({ size: GRID, format: 'rgba16float', usage: TB | ST, dimension: '3d' });
    const gridView = S.gridTex.createView();
    S.gScatter = bg(S.pScatter, { 2: S.parts, 3: S.grid });
    S.gResolve = bg(S.pResolve, { 4: S.grid, 5: gridView });
    S.check = [];
    for (let c = 0; c < NCHECK; c++) {
      const buf = g.storage(N * 32);
      if (c === 0) d.queue.writeBuffer(buf, 0, stars);
      else {
        d.queue.writeBuffer(S.gs, 0, new Uint32Array([(c - 1) * Q, Q]));
        d.queue.writeBuffer(S.gs, 8, new Float32Array([0, DT, GAL.G * GAL.M1, GAL.G * GAL.M2, GAL.SOFT1, GAL.SOFT2]));
        g.run(enc => {
          const p = enc.beginComputePass(); p.setPipeline(S.pInt); p.setBindGroup(0, S.gInt); p.dispatchWorkgroups(N / 64); p.end();
          enc.copyBufferToBuffer(S.parts, 0, buf, 0, N * 32);
        });
        await d.queue.onSubmittedWorkDone();
      }
      S.check.push(buf);
    }

    // cosmic web and written program
    const web = cosmicWeb();
    S.web = g.storage(web.webData);
    S.webTex = d.createTexture({ size: [web.M, web.M, web.M], format: 'r8unorm', usage: TB | GPUTextureUsage.COPY_DST, dimension: '3d' });
    d.queue.writeTexture({ texture: S.webTex }, web.vol, { bytesPerRow: web.M, rowsPerImage: web.M }, [web.M, web.M, web.M]);
    S.text = g.storage(textTargets());

    S.cu = g.uniform(13 * 16);
    const modStars = g.module(worldShader('splat', 'cosmosU', 'stars'), 'stars');
    const lPix = g.layout([[0, 'srw'], [1, 'sro']]);
    const lCos = g.layout([[0, 'uniform'], [1, 'sro'], [2, 'tex3d'], [3, 'sro'], [4, 'sro']]);
    S.pStars = g.computePipeline(modStars, 'stars', [r.layout0, lPix, lCos]);
    S.pWeb = g.computePipeline(modStars, 'webPoints', [r.layout0, lPix, lCos]);
    S.gPix = g.group(lPix, { 0: r.splat, 1: r.pix });
    S.gCos = g.group(lCos, { 0: S.cu, 1: S.parts, 2: gridView, 3: S.web, 4: S.text });
    const modSpace = g.module(worldShader('cosmosU', 'nebula', 'space'), 'space');
    const lSpace = g.layout([[0, 'st:rgba16float'], [1, 'tex3d'], [2, 'tex3d'], [3, 'tex3d'], [4, 'uniform']]);
    S.pSpace = g.computePipeline(modSpace, 'space', [r.layout0, lSpace]);
    S.gSpace = g.group(lSpace, { 0: r.view.bg, 1: gridView, 2: r.tex.neb.createView(), 3: S.webTex.createView(), 4: S.cu });
    S.preparedT = -1;
  }

  // ------------------------------------------------ per time
  function state(r, st) {
    const t = st.t, L = st.L;
    if (!L.world || !(L.stars || L.galVol || L.web || L.nebBg)) { st.cos = null; return; }
    const cam = st.cam;
    const T = galaxyTime(t);
    const D_S = DEEP.get().S;
    const sunG = GAL.sunAtT(T);
    const camRelStar = V.sub(cam.pos, D_S);
    const camGal = V.add(sunG, V.mul(GAL.toGal(camRelStar), 1 / PHYS.kpc));
    const distStar = V.len(camRelStar) / PHYS.kpc;
    const [ax, ay, az] = GAL.axes;
    const c = GAL.cores(T);
    const focus = t >= 31 ? cam.focus : D_S;
    const focusRel = V.sub(focus, cam.pos);
    const ex = exposureAt(t);
    const col = collapseAt(t);
    // star points keep a night-sky look from inside the disk and a surface brightness from outside
    const k = smooth(-1.3, 0.9, Math.log10(distStar + 1e-7));
    const kg = smooth(-0.1, 1.05, Math.log10(distStar + 1e-7));
    // as the camera first lifts away, expose for the arm the nebula sits in, as an astronomer would
    const arm = smooth(35.15, 35.75, t) * (1 - smooth(36.15, 36.75, t));
    // the collision is exposed a stop brighter, so that the faint tails read on a phone
    const tails = smooth(37.9, 39.2, t) * (1 - smooth(40.8, 41.4, t));
    // beside the remnant the exposure also holds the sky behind it: the star fields of the disk
    const sky = smooth(32.9, 33.8, t) * (1 - smooth(35.0, 35.5, t));
    const starK = Math.exp(lerp(Math.log(0.0075), Math.log(78), k)) / ex * (1 + 12 * arm) * (1 + 0.9 * tails) * (1 + 9 * sky);
    const d0 = Math.exp(lerp(Math.log(0.016), Math.log(2.2), k));
    const glow = Math.exp(lerp(Math.log(0.00019), Math.log(0.00115), kg)) / ex * (1 + 4.0 * arm) * (1 + 0.7 * tails) * (1 + 1.4 * sky);
    const burst = smooth(38.0, 38.7, t) * (1 - 0.4 * smooth(41.0, 42.0, t));
    const flux = Math.pow(Math.max(col.s, 0.002), 0.55);
    // cosmic web
    const toFocus = V.mul(focusRel, -1 / MPC);
    const D = Math.max(1e-9, V.len(toFocus));
    const lg = Math.log10(D);
    const webOn = L.web;
    // level l is at its best when the camera is about a tenth of its size away; neighbours overlap widely
    const wl = [0, 1, 2, 3, 4].map(l => {
      if (!webOn) return 0;
      const x = (lg - (Math.log10(4500 / Math.pow(4, 4 - l)) - 1.0)) / 0.602;
      const up = l === 0 ? smooth(-1.15, -0.25, lg) : smooth(-1.25, -0.15, x);
      const down = l === 4 ? 1 : 1 - smooth(0.15, 1.25, x);
      return up * down;
    });
    const w0 = wl[0], w1 = wl[1], w2 = wl[2];
    const pxMpc = 2 * D * st.tanY / 1080;
    const writing = smooth(42.9, 44.2, t);
    const textBright = 1.5 * smooth(42.85, 43.1, t);
    const cu = new Float32Array(52);
    cu.set([wl[3], wl[4], 0, 0], 48);
    cu.set([...camGal, T - (S.preparedT < 0 ? T : S.preparedT)], 0);
    cu.set([...ax, starK], 4);
    cu.set([...ay, d0], 8);
    cu.set([...az, glow], 12);
    cu.set([...c.p1, burst], 16);
    cu.set([...c.p2, T], 20);
    // stars and the band of the galaxy come out as the sky darkens on the way up
    const dusk = smooth(19.0, 21.2, t);
    const starWeight = (1 - smooth(1.7e3, 6e3, distStar)) * (L.stars ? 1 : 0) * dusk;
    cu.set([...V.mul(focusRel, 1 / PHYS.kpc), starWeight], 24);
    cu.set([...toFocus, D], 28);
    // the levels are discrete, so the light of the web would still beat once per step of four: even it out
    const beat = Math.pow(2, -0.66 * Math.cos(2 * Math.PI * (lg - 0.68) / 0.602) * smooth(0.15, 0.6, lg) * (1 - smooth(2.76, 3.0, lg)));
    cu.set([w0, w1, w2, 3.7 * beat * (1 + 5.0 * smooth(41.0, 41.45, t) * (1 - smooth(41.95, 42.9, t))) * (1 + 2.6 * smooth(-1.0, -0.35, lg) * (1 - smooth(0.05, 0.55, lg)))], 32);
    cu.set([col.s, col.a, textBright, t], 36);
    cu.set([pxMpc, 8.0 * (1 - 0.65 * writing), flux, 1 - 0.58 * writing], 40);
    const volW = L.galVol ? (1 - smooth(1.2e3, 4e3, distStar)) * dusk : 0;
    cu.set([volW > 0 ? 1 : 0, starWeight > 0 ? 1 : 0, w0 + w1 + w2 + wl[3] + wl[4] > 0 ? 1 : 0, L.nebBg ? 1 : 0], 44);
    cu[15] *= volW;
    st.cos = { cu, T };
  }
  function write(r, st) {
    if (!st.cos) return;
    const q = r.gpu.device.queue;
    q.writeBuffer(S.cu, 0, st.cos.cu);
    if (st.isFrame) {
      const T = clamp(st.cos.T, 0, STEPS * DT - 1.7);
      const steps = Math.floor(T / DT);
      const c = Math.min(NCHECK - 1, Math.floor(steps / Q));
      S.plan = { c, count: steps - c * Q, frac: T / DT - steps };
      S.preparedT = st.cos.T;
      q.writeBuffer(S.gs, 0, new Uint32Array([c * Q, S.plan.count]));
      q.writeBuffer(S.gs, 8, new Float32Array([S.plan.frac, DT, GAL.G * GAL.M1, GAL.G * GAL.M2, GAL.SOFT1, GAL.SOFT2]));
    }
  }
  function prepare(r, enc, st) {
    if (!st.cos) return;
    const plan = S.plan;
    enc.copyBufferToBuffer(S.check[plan.c], 0, S.parts, 0, N * 32);
    enc.clearBuffer(S.grid);
    const p = enc.beginComputePass();
    if (plan.count > 0 || plan.frac > 0) { p.setPipeline(S.pInt); p.setBindGroup(0, S.gInt); p.dispatchWorkgroups(N / 64); }
    p.setPipeline(S.pScatter); p.setBindGroup(0, S.gScatter); p.dispatchWorkgroups(N / 64);
    p.setPipeline(S.pResolve); p.setBindGroup(0, S.gResolve); p.dispatchWorkgroups(GRID[0] / 4, GRID[1] / 4, GRID[2] / 4);
    p.end();
  }
  function before(r, enc, st) {
    if (!(st.L.galVol || st.L.web || st.L.nebBg) || !st.cos) return;
    const p = enc.beginComputePass();
    p.setPipeline(S.pSpace); p.setBindGroup(0, r.group0); p.setBindGroup(1, S.gSpace);
    p.dispatchWorkgroups(Math.ceil(r.W / 8), Math.ceil(r.H / 8));
    p.end();
  }
  function splat(r, pass, st) {
    if (!st.cos) return;
    pass.setBindGroup(0, r.group0); pass.setBindGroup(1, S.gPix); pass.setBindGroup(2, S.gCos);
    if (st.L.stars) { pass.setPipeline(S.pStars); pass.dispatchWorkgroups(N / 64); }
    if (st.L.web) { pass.setPipeline(S.pWeb); pass.dispatchWorkgroups(N / 64, 12); }
  }
  // the glare of the star, the explosion and what is left of it
  function glare(r, st, proj) {
    const t = st.t;
    if (t < SN_T) return t < 25.5 ? null : STARFX.glareAt(st, proj);
    if (t < 35) return BLAST.glareAt(st, proj);
    if (t > 36.5) return null;
    const S_ = DEEP.get().S;
    const p = proj(V.norm(V.sub(S_, st.cam.pos)));
    if (!p) return null;
    const flash = 5.0 * smooth(SN_T, SN_T + 0.035, t) * Math.exp(-(t - SN_T) * 2.1);
    const remnant = 0.30 * smooth(30.2, 31.0, t) * (1 - smooth(34.4, 35.6, t));
    // pulled back far enough, the remnant is one pink knot in a spiral arm
    const knot = 0.34 * smooth(35.4, 36.2, t) * (1 - smooth(37.2, 38.4, t));
    if (knot > remnant) return { g: [p[0], p[1], knot, 1], c: [1.0, 0.42, 0.60, 0] };
    return { g: [p[0], p[1], flash + remnant, 40 + 150 * Math.exp(-(t - SN_T) * 1.5)], c: [0.78, 0.86, 1.0, 0] };
  }
  return { name: 'galaxies, web and written program', init, state, write, prepare, before, splat, glare, N, NTEXT };
})();
RENDER_EXTRAS.push(COSMOS);
