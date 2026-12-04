// ------------------------------------------------ the 60 m breaking wave (grown out of the same surface)
// where the falling lip meets the sea (metres along the crest from CURL.z, toward the camera's start): the mouth of the
// barrel. It peels away from the camera at 10 m/s, and after the ride out it runs on and closes the tube
const waveEyeV = t => 12 - 10 * (t - 6.75) - 55 * smoother(9.8, 10.65, t);
// the collapse that follows the peel down the tube and fills it with white water from behind
const waveFoamV = t => 215 - 24 * Math.max(0, t - 6.0) - 86 * smoother(8.55, 9.5, t); // it rushes in once we are out
const CURL = {
  // The camera (02_timeline.js RIDE_POS) flies toward -z. It enters the tube from behind near 6.3 s, rides it near
  // x 5, y 17 and leaves through the mouth at 8.7 s. One cross-section, swept along the crest:
  //   trough, up the face (left, x near -23), over the crest, out along the lip, which comes down on the right
  //   (x near 31) and goes INTO the sea there, and back along the floor: the tube is closed in the geometry itself.
  //   peel(t) is where the lip starts to throw; it is in the water 40 m behind that (waveEyeV), and from there back
  //   the section is complete. Ahead of the peel the wave is an unbroken shoulder that tapers into the swell.
  x: 0 - 19,           // crest line
  z: -2260,            // centre of the breaking section
  height: 60,
  amp: t => smoother(5.3, 6.9, t) * (1 - smoother(10.35, 10.97, t)), // it closes over us as the lip slam sounds
  peel: t => -2260 + waveEyeV(t) - 40,
};

// ------------------------------------------------ cross-section of a plunging breaker
// u = downwind distance from the crest line, y = height, for a 60 m wave. Key shapes at lip progress
// p = 0 (steep, unbroken), .25, .5, .75 and 1 (open barrel, curtain on the water). Parts are walked from far upwind,
// over the crest, out along the top of the lip, round its tip, back along the ceiling, down the face and out forward.
const PROFILE = (() => {
  const KEYP = [0, 0.25, 0.5, 0.75, 1];
  const back0 = [[-170, 0], [-125, 3.0], [-88, 10.5], [-60, 22], [-40, 36], [-24, 48], [-13, 54.5]];
  const back1 = [[-170, 0], [-125, 3.5], [-86, 12], [-56, 25], [-36, 40], [-21, 51], [-8, 57.5]];
  const outer = [
    [[-4, 57.5], [-1, 57.9], [1.5, 57.6], [3.5, 56.8], [4.8, 55.6], [5.6, 54.4], [6, 53.2]],
    [[0, 59], [5, 60.2], [10, 60.4], [14.5, 59.6], [18.5, 58], [21.5, 56], [23.5, 53.5]],
    [[2.5, 60], [11, 61.5], [20, 61], [28, 58.5], [35, 54], [40, 48.5], [42.8, 42.5]],
    [[4, 60.3], [16, 62], [28, 61], [38, 56], [45.5, 47], [50, 36], [51.4, 24]],
    [[5, 60.5], [19, 62.4], [33, 60.8], [43.5, 54.2], [50.4, 42], [53.4, 23], [53.8, -3.0]],
  ];
  const tip = [
    [[6, 53.2], [5.7, 52.2], [5.0, 51.8]],
    [[23.5, 53.5], [23.5, 52.2], [22.2, 52.2]],
    [[42.8, 42.5], [42.2, 41.0], [40.8, 41.8]],
    [[51.4, 24], [50.0, 22.8], [48.8, 24.2]],
    [[53.8, -3.0], [52.2, -8.5], [50.2, -3.5]],
  ];
  const inner = [
    [[5.0, 51.8], [5.0, 50.6], [5.1, 49.4], [5.2, 48.2], [5.3, 47], [5.4, 45.8], [5.5, 44.4], [5.6, 43]],
    [[22.2, 52.2], [19.5, 53.6], [16, 54], [12.5, 53], [9.5, 51], [7, 48.4], [5, 45.4], [3.8, 41.5]],
    [[40.8, 41.8], [37, 48], [31, 52.6], [23, 54.4], [15.5, 53.4], [9, 50], [4.5, 45], [1.5, 37.5]],
    [[48.8, 24.2], [46.8, 37], [41.2, 47], [32, 53.2], [21.5, 54.4], [11.5, 51.8], [3.5, 45], [-1.5, 35]],
    [[50.2, -3.5], [48.8, 13], [45.6, 31], [37.4, 45.8], [25.4, 52.6], [13.5, 52.2], [3.5, 46], [-2.2, 34]],
  ];
  const face = [
    [[5.6, 43], [7, 33], [9, 23], [13, 14], [19.5, 7], [29, 2.6], [42, 0.4]],
    [[3.8, 41.5], [4.5, 32], [6.5, 22.5], [10.5, 13.5], [17, 6.8], [27, 2.4], [41, 0.2]],
    [[1.5, 37.5], [1.5, 29], [3.2, 20], [7.5, 12], [14.5, 5.8], [26, 1.8], [41, 0.0]],
    [[-1.5, 35], [-3.0, 27], [-2.2, 18.5], [2.2, 10.5], [10.5, 4.6], [23, 1.2], [41, -0.5]],
    [[-2.2, 34], [-3.9, 25], [-3.2, 16.5], [0.8, 9], [8.5, 3.6], [21, 0.5], [41, -1.0]],
  ];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t * t * t);
  // a key shape at progress p (smooth through the key progresses)
  const keyAt = (set, p) => {
    const x = clamp(p) * (KEYP.length - 1), i = Math.min(Math.floor(x), KEYP.length - 2), t = x - i;
    const i0 = Math.max(i - 1, 0), i3 = Math.min(i + 2, KEYP.length - 1);
    return set[i].map((_, k) => [0, 1].map(c => cr(set[i0][k][c], set[i][k][c], set[i + 1][k][c], set[i3][k][c], t)));
  };
  // centripetal Catmull-Rom through the points, resampled to `count` intervals of equal arc length
  function resample(pts, count) {
    const ext = [pts[0].map((v, c) => 2 * v - pts[1][c]), ...pts, pts[pts.length - 1].map((v, c) => 2 * v - pts[pts.length - 2][c])];
    const dense = [];
    for (let i = 1; i < ext.length - 2; i++) {
      const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
      const d = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
      const mix = (a, b, ta, tb, t) => [0, 1].map(c => a[c] + (b[c] - a[c]) * (t - ta) / (tb - ta));
      for (let k = 0; k < 40; k++) {
        const t = t1 + (t2 - t1) * k / 40;
        const a1 = mix(p0, p1, 0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t);
        const b1 = mix(a1, a2, 0, t2, t), b2 = mix(a2, a3, t1, t3, t);
        dense.push(mix(b1, b2, t1, t2, t));
      }
    }
    dense.push(pts[pts.length - 1]);
    const len = [0];
    for (let i = 1; i < dense.length; i++) len.push(len[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const L = len[len.length - 1], out = [];
    let j = 0;
    for (let k = 0; k <= count; k++) {
      const s = L * k / count;
      while (j < len.length - 2 && len[j + 1] < s) j++;
      const f = clamp((s - len[j]) / Math.max(1e-6, len[j + 1] - len[j]));
      out.push([lerp(dense[j][0], dense[j + 1][0], f), lerp(dense[j][1], dense[j + 1][1], f)]);
    }
    return out;
  }
  // samples per part: back, outer, tip, inner, face, flat
  const COUNT = [58, 104, 26, 128, 96, 47];
  const NS = COUNT.reduce((a, b) => a + b, 0) + 1;
  const START = COUNT.reduce((a, c) => (a.push(a[a.length - 1] + c), a), [0]);
  function shape(p) {
    const b = back0.map((q, i) => [lerp(q[0], back1[i][0], p), lerp(q[1], back1[i][1], p)]);
    const o = keyAt(outer, p), t = keyAt(tip, p), n = keyAt(inner, p), f = keyAt(face, p);
    // where the curtain goes in, the sea is dished under it and heaped up outside it
    const sp = smooth(0.85, 1.0, p);
    const fl = [f[f.length - 1], [47, -1.0 * p + 0.5 * sp], [54, -1.6 * p - 0.4 * sp], [61, -1.4 * p + 3.4 * sp], [72, -1.1 * p], [88, -0.4 * p], [110, 0]];
    const parts = [[...b, o[0]], o, t, n, f, fl];
    const out = [];
    parts.forEach((pts, k) => { const r = resample(pts, COUNT[k]); for (let i = k ? 1 : 0; i < r.length; i++) out.push(r[i]); });
    return out; // NS points
  }
  const partOf = j => { let k = 0; while (k < COUNT.length - 1 && j > START[k + 1]) k++; return k; };

  // first crossing of the ray (o, d) with the outline of the water body (flat arrays x0 y0 x1 y1 per edge)
  function hit(edges, n, ox, oy, dx, dy, skipA, skipB, tMin) {
    let best = 1e9;
    for (let i = 0; i < n; i++) {
      if (i >= skipA && i <= skipB) continue;
      const k = i * 4, ax = edges[k], ay = edges[k + 1], ex = edges[k + 2] - ax, ey = edges[k + 3] - ay;
      const den = dx * ey - dy * ex;
      if (den > -1e-9 && den < 1e-9) continue;
      const t = ((ax - ox) * ey - (ay - oy) * ex) / den;
      if (t <= tMin || t >= best) continue;
      const q = ((ax - ox) * dy - (ay - oy) * dx) / den;
      if (q >= 0 && q <= 1) best = t;
    }
    return best;
  }
  // 3 vec4 per sample: (u, y, nu, ny) | (flow arc, light path through water, sheet thickness, sky seen) |
  // (metres to the tip, crest, part, 0)
  function build(NP, lightDir) {
    const data = new Float32Array(NP * NS * 12);
    const ll = Math.hypot(lightDir[0], lightDir[1]);
    const lx = lightDir[0] / ll, ly = lightDir[1] / ll;
    const STEP = 3, every = 2;
    for (let r = 0; r < NP; r++) {
      const p = r / (NP - 1);
      const pts = shape(p);
      // a coarser outline is enough for the ray tests
      const ids = [];
      for (let j = 0; j < NS - 1; j += STEP) ids.push(j);
      ids.push(NS - 1);
      const poly = [...ids.map(j => pts[j]), [110, -60], [-170, -60], pts[0]];
      const nE = poly.length - 1;
      const edges = new Float64Array(nE * 4);
      for (let i = 0; i < nE; i++) edges.set([poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]], i * 4);
      const arc = [0];
      for (let j = 1; j < NS; j++) arc.push(arc[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const trough = START[5], tipMid = START[2] + (COUNT[2] >> 1);
      const T = new Float64Array(NS), sheet = new Float64Array(NS), seenA = new Float64Array(NS);
      const nrm = [];
      for (let j = 0; j < NS; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(NS - 1, j + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1];
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        nrm.push([-ty, tx]);                           // into the air
      }
      const done = [];
      for (let j = 0; j < NS; j += every) done.push(j);
      if (done[done.length - 1] !== NS - 1) done.push(NS - 1);
      for (const j of done) {
        const [nx, ny] = nrm[j], [px, py] = pts[j];
        const e = Math.min(Math.floor(j / STEP), ids.length - 2);
        const ox = px - nx * 0.5, oy = py - ny * 0.5;  // just inside the water
        T[j] = Math.min(90, hit(edges, nE, ox, oy, lx, ly, e - 1, e + 1, 0.05) / ll);
        sheet[j] = Math.min(60, hit(edges, nE, ox, oy, -nx, -ny, e - 1, e + 1, 0.05) + 0.5);
        let seen = 0, total = 0;
        for (let k = 0; k < 9; k++) {
          const ang = -1.3 + 2.6 * k / 8, c = Math.cos(ang), s = Math.sin(ang);
          const dx = nx * c - ny * s, dy = nx * s + ny * c;
          const w = c * (dy > -0.05 ? 1 : 0.15);
          total += w;
          if (hit(edges, nE, px + nx * 0.6, py + ny * 0.6, dx, dy, e - 1, e + 1, 0.05) > 1e8) seen += w;
        }
        seenA[j] = seen / Math.max(total, 1e-6);
      }
      for (let i = 0; i < done.length - 1; i++) for (let j = done[i] + 1; j < done[i + 1]; j++) {
        const f = (j - done[i]) / (done[i + 1] - done[i]);
        for (const A of [T, sheet, seenA]) A[j] = lerp(A[done[i]], A[done[i + 1]], f);
      }
      // metres along the flow, nearly the same at every progress of the lip (an arc length measured to the tip would
      // change by 100 m across the throw and squeeze every texture there into stripes). Inside: the angle round the
      // tube's axis, which runs up the face, over the roof and down the curtain. Outside: arc length from the crest.
      const AX = 23, AY = 24, AR = 27;
      const around = (j, lo) => { let f = Math.atan2(AX - pts[j][0], AY - pts[j][1]); while (f < lo) f += 2 * Math.PI; while (f >= lo + 2 * Math.PI) f -= 2 * Math.PI; return AR * f; };
      const aTrough = around(trough, -Math.PI / 2);
      for (let j = 0; j < NS; j++) {
        // water runs toward the tip on both sides of the lip
        const flow = j < tipMid ? 60 + arc[j] - arc[START[1]]
          : j >= trough ? aTrough - (arc[j] - arc[trough])
          : around(j, j >= START[4] ? -Math.PI / 2 : 0.2);
        const toTip = Math.abs(arc[j] - arc[tipMid]);
        const crest = Math.exp(-Math.pow((arc[j] - arc[START[1]] - 9) / 14, 2));
        data.set([pts[j][0], pts[j][1], nrm[j][0], nrm[j][1], flow, T[j], sheet[j], seenA[j], toTip, crest, partOf(j), 0], (r * NS + j) * 12);
      }
    }
    return data;
  }
  return { NS, COUNT, START, shape, build, partOf };
})();

// per-frame hooks of the wave (see RENDER_EXTRAS in 21_renderer.js). Anything done here must leave every frame
// outside 5.0-11.2 s exactly as it was.
const WAVE_NVW = 760;                      // cross-sections along the crest (NVW in sea.wgsl)
const WAVE_NPR = 33;                       // table rows over the lip's progress (NPR in sea.wgsl)
const waveOn = t => t >= 4.99 && t < 11.2; // one gate for every uniform, pass and read
const waveK = {
  swell: t => smoother(5.0, 5.38, t) * (1 - smoother(9.2, 10.6, t)),
  look: t => smoother(4.995, 5.35, t) * (1 - smoother(10.95, 11.19, t)),
  sun: t => smoother(5.0, 5.75, t) * (1 - smoother(8.85, 9.75, t)),
  // seen from altitude the sea under the storm is opened up, so the climb-out does not fall into black
  lift: t => smoother(9.05, 9.55, t) * (1 - smoother(10.15, 10.9, t)),
};
// the break in the storm also lifts the exposure while the sea is still in its shadow (exactly 0 outside 5.02-6.3 s)
EXPOSURE_STOPS.push(t => 0.55 * smoother(5.02, 5.3, t) * (1 - smoother(5.55, 6.3, t)));
EXPOSURE_STOPS.push(t => 0.75 * smoother(9.15, 9.6, t) * (1 - smoother(9.95, 10.85, t)));
// the light that shines through the water: a break in the storm up and behind the wave
const WAVE_GLOW_DIR = dirAzEl(-62, 20);
const WAVE_SUN_AZ = -8, WAVE_SUN_EL = 3;

const WAVE = {
  name: 'breaking wave',
  async init(r) {
    const g = r.gpu, d = g.device;
    const TB = GPUTextureUsage.TEXTURE_BINDING, ST = GPUTextureUsage.STORAGE_BINDING;
    const CS = GPUShaderStage.COMPUTE, VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const NSP = PROFILE.NS;
    this.n = NSP * WAVE_NVW;
    const L2 = Math.hypot(WAVE_GLOW_DIR[0], WAVE_GLOW_DIR[1]);
    this.prof = g.storage(PROFILE.build(WAVE_NPR, [WAVE_GLOW_DIR[0] / L2, WAVE_GLOW_DIR[1] / L2]));
    this.geo = [0, 1, 2, 3].map(() => g.storage(this.n * 16));
    const mod = g.module(worldShader('surface', 'sea'), 'wave');

    // tileable foam and ripple textures, baked once with their mip chains
    const make = (size, format) => d.createTexture({ size: [size, size], format, usage: TB | ST, mipLevelCount: Math.log2(size) + 1 });
    this.lace = make(1024, 'rgba8unorm');
    this.rip = make(512, 'rgba16float');
    const auto = entryPoint => d.createComputePipeline({ layout: 'auto', compute: { module: mod, entryPoint } });
    const run = (pipe, entries, size) => g.run(enc => {
      const p = enc.beginComputePass();
      p.setPipeline(pipe);
      p.setBindGroup(0, d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: Object.entries(entries).map(([b, v]) => ({ binding: +b, resource: v })) }));
      p.dispatchWorkgroups(Math.ceil(size / 8), Math.ceil(size / 8));
      p.end();
    });
    const mip = (tex, level) => tex.createView({ baseMipLevel: level, mipLevelCount: 1 });
    run(auto('bakeFoam'), { 20: mip(this.lace, 0) }, 1024);
    const down = auto('bakeDown');
    for (let l = 1; l <= 10; l++) run(down, { 20: mip(this.lace, l), 21: mip(this.lace, l - 1) }, 1024 >> l);
    run(auto('bakeRipple'), { 22: mip(this.rip, 0) }, 512);
    const downF = auto('bakeDownF');
    for (let l = 1; l <= 9; l++) run(downF, { 22: mip(this.rip, l), 23: mip(this.rip, l - 1) }, 512 >> l);
    await d.queue.onSubmittedWorkDone();

    const l1c = g.layout([[0, 'texarr']], CS);
    const l2c = g.layout([[0, 'sro'], [1, 'srw'], [2, 'srw'], [3, 'srw'], [4, 'srw']], CS);
    this.pGeom = g.computePipeline(mod, 'waveGeom', [r.layout0, l1c, l2c]);
    this.pNrm = g.computePipeline(mod, 'waveNormals', [r.layout0, l1c, l2c]);
    this.g1c = g.group(l1c, { 0: r.view.disp });
    this.g2c = g.group(l2c, { 0: this.prof, 1: this.geo[0], 2: this.geo[1], 3: this.geo[2], 4: this.geo[3] });

    const l1r = g.layout([[0, 'texarr'], [1, 'texarr'], [2, 'tex'], [3, 'tex']], VF);
    const l2r = g.layout([[5, 'sro'], [6, 'sro'], [7, 'sro'], [8, 'sro'], [9, 'tex'], [10, 'tex'], [11, 'samp']], VF);
    const targets = [{ format: 'rgba16float' }, { format: 'r32float' }];
    this.pWave = g.renderPipeline(mod, 'vsWave', 'fsWater', [r.layout0, l1r, l2r], targets, { depth: true });
    this.pSeaW = g.renderPipeline(mod, 'vsSeaW', 'fsWater', [r.layout0, l1r, l2r], targets, { depth: true });
    const ani = d.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 12 });
    this.g1r = g.group(l1r, { 0: r.view.disp, 1: r.view.deriv, 2: r.view.env, 3: r.view.shadow });
    this.g2r = g.group(l2r, { 5: this.geo[0], 6: this.geo[1], 7: this.geo[2], 8: this.geo[3], 9: this.lace.createView(), 10: this.rip.createView(), 11: ani });
    this.idx = g.gridIndices(NSP, WAVE_NVW);

    // clouds of spray (drawn with the water) and droplets (splatted after the composite)
    this.pPuff = g.renderPipeline(mod, 'vsPuff', 'fsPuff', [r.layout0, l1r, l2r], targets, { depth: true });
    const dm = g.module(worldShader('splat', 'particles', 'spray'), 'wave drops');
    const ld1 = g.layout([[0, 'srw'], [1, 'sro'], [4, 'texarr'], [5, 'texarr']], CS);
    const ld2 = g.layout([[0, 'sro'], [1, 'sro']], CS);
    this.pDrops = g.computePipeline(dm, 'waveDrops', [r.layout0, ld1, ld2]);
    this.gd1 = g.group(ld1, { 0: r.splat, 1: r.pix, 4: r.view.disp, 5: r.view.deriv });
    this.gd2 = g.group(ld2, { 0: this.geo[0], 1: this.geo[3] });
  },

  state(r, S) {
    const t = S.t;
    if (!waveOn(t)) return;
    const set = S.set;
    // the hole in the sea and the mesh that fills it follow the frame's layer decision
    if (!S.L.curl) set.curl[2] = 0;
    else if (set.curl[2] <= 0.001) set.curl[2] = 0.0011;
    set.wvA = [1, waveK.swell(t), waveK.look(t), waveK.lift(t)];
    set.wvB = [...WAVE_GLOW_DIR, 1.0 * waveK.look(t) * smoother(5.0, 5.4, t)];
    set.wvC = [32, CURL.z + waveFoamV(t), 0, 0];
    // a break in the storm opens low on the horizon, straight down the barrel
    const k = waveK.sun(t);
    if (k > 0) {
      const wave = dirAzEl(WAVE_SUN_AZ, WAVE_SUN_EL);
      // while the sun swings, cloud shadows cast along the swinging direction jump kilometres from frame to frame and
      // flicker on rock and spout. They are blended from the two directions at rest instead (see cloudShadow)
      if (k < 1) { set.shA = [set.sun[0], set.sun[1], set.sun[2], k]; set.shB = [...wave, 0]; }
      const dir = V.slerp([set.sun[0], set.sun[1], set.sun[2]], wave, k);
      set.sun = [...dir, set.sun[3]];
      const c = set.sunCol;
      set.sunCol = [c[0] * lerp(1, 2.2, k), c[1] * lerp(1, 1.9 * 22 / 21.2, k), c[2] * lerp(1, 1.5 * 22 / 20.2, k), c[3]];
    }
  },

  before(r, enc, S) {
    if (!waveOn(S.t) || !(S.L.curl || S.L.ocean)) return;
    if (S.L.curl) {
      const p = enc.beginComputePass();
      p.setBindGroup(0, r.group0); p.setBindGroup(1, this.g1c); p.setBindGroup(2, this.g2c);
      p.setPipeline(this.pGeom); p.dispatchWorkgroups(Math.ceil(this.n / 64));
      p.setPipeline(this.pNrm); p.dispatchWorkgroups(Math.ceil(this.n / 64));
      p.end();
    }
    const pass = enc.beginRenderPass({
      colorAttachments: [
        { view: r.view.surf, loadOp: 'load', storeOp: 'store' },
        { view: r.view.surfD, loadOp: 'load', storeOp: 'store' },
      ],
      depthStencilAttachment: { view: r.view.depth, depthLoadOp: 'load', depthStoreOp: 'store' },
    });
    pass.setBindGroup(0, r.group0); pass.setBindGroup(1, this.g1r); pass.setBindGroup(2, this.g2r);
    if (S.L.curl) { pass.setPipeline(this.pWave); pass.setIndexBuffer(this.idx.buffer, 'uint32'); pass.drawIndexed(this.idx.count); }
    if (S.L.ocean) { pass.setPipeline(this.pSeaW); pass.setIndexBuffer(r.idxSea.buffer, 'uint32'); pass.drawIndexed(r.idxSea.count); }
    if (S.L.curl) { pass.setPipeline(this.pPuff); pass.draw(6, 11000); }
    pass.end();
  },

  splat(r, p, S) {
    if (!waveOn(S.t) || !S.L.curl) return;
    p.setPipeline(this.pDrops);
    p.setBindGroup(0, r.group0); p.setBindGroup(1, this.gd1); p.setBindGroup(2, this.gd2);
    p.dispatchWorkgroups(16384);
  },

  // development only: draws nothing but the water (the breaker and the sea, no spray, sky, rock or spouts) at time t
  // and returns the distance buffer. Where it is 0 the ray leaves the scene: that is sky. solid = no holes torn in the
  // lip or curtain (pure geometry); otherwise the film's own holes, one sub-frame's worth. view overrides the camera.
  async waterOnly(r, t, { solid = true, view = null, width = r.W, height = r.H, sub = 0 } = {}) {
    const g = r.gpu, d = g.device, RA = GPUTextureUsage.RENDER_ATTACHMENT;
    const S = r.state(t);
    if (view) {
      S.set.camRight = [...view.r, view.tanX]; S.set.camUp = [...view.u, view.tanY]; S.set.camFwd = [...view.f, t];
      S.set.res = [width, height, 1 / width, 1 / height];
      if (view.pos) { // look at the water from somewhere else
        S.set.camSite = [...view.pos, S.set.camSite[3]];
        S.set.camPlanet = [...V.sub(view.pos, CENTER), S.set.camPlanet[3]];
      }
    }
    S.set.wvC = [S.set.wvC[0], S.set.wvC[1], 0, solid ? 1 : 0];
    r.writeUniforms(S, 0, 0, sub, 1 / 32);
    const tex = (format, usage) => d.createTexture({ size: [width, height], format, usage });
    const col = tex('rgba16float', RA), dist = tex('r32float', RA | GPUTextureUsage.COPY_SRC), depth = tex('depth32float', RA);
    const row = Math.ceil(width * 4 / 256) * 256;
    const buf = d.createBuffer({ size: row * height, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    g.run(enc => {
      r.encodeOcean(enc);
      const p = enc.beginComputePass();
      p.setBindGroup(0, r.group0); p.setBindGroup(1, this.g1c); p.setBindGroup(2, this.g2c);
      p.setPipeline(this.pGeom); p.dispatchWorkgroups(Math.ceil(this.n / 64));
      p.setPipeline(this.pNrm); p.dispatchWorkgroups(Math.ceil(this.n / 64));
      p.end();
      const pass = enc.beginRenderPass({
        colorAttachments: [
          { view: col.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
          { view: dist.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
        ],
        depthStencilAttachment: { view: depth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      pass.setBindGroup(0, r.group0); pass.setBindGroup(1, this.g1r); pass.setBindGroup(2, this.g2r);
      pass.setPipeline(this.pWave); pass.setIndexBuffer(this.idx.buffer, 'uint32'); pass.drawIndexed(this.idx.count);
      pass.setPipeline(this.pSeaW); pass.setIndexBuffer(r.idxSea.buffer, 'uint32'); pass.drawIndexed(r.idxSea.count);
      pass.end();
      enc.copyTextureToBuffer({ texture: dist }, { buffer: buf, bytesPerRow: row }, [width, height]);
    });
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Float32Array(buf.getMappedRange()), out = new Float32Array(width * height);
    for (let y = 0; y < height; y++) out.set(src.subarray(y * row / 4, y * row / 4 + width), y * width);
    buf.unmap(); buf.destroy(); col.destroy(); dist.destroy(); depth.destroy();
    return { dist: out, cam: S.cam, eye: [CURL.x + 24, 23, CURL.peel(t) + 36], time: t };
  },

  // development only: how close the camera comes to the water at time t, and whether it is under it
  async probe(r, t) {
    const d = r.gpu.device, cam = cameraAt(t).pos;
    const S = r.state(t);
    r.writeUniforms(S, 0, 0, 0, 1);
    if (!S.L.curl) return { t, near: null, inside: false, cam };
    const size = this.n * 16;
    const buf = d.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    r.gpu.run(enc => {
      r.encodeOcean(enc);
      const p = enc.beginComputePass();
      p.setBindGroup(0, r.group0); p.setBindGroup(1, this.g1c); p.setBindGroup(2, this.g2c);
      p.setPipeline(this.pGeom); p.dispatchWorkgroups(Math.ceil(this.n / 64));
      p.end();
      enc.copyBufferToBuffer(this.geo[0], 0, buf, 0, size);
    });
    await buf.mapAsync(GPUMapMode.READ);
    const P = new Float32Array(buf.getMappedRange()), NS = PROFILE.NS;
    let near = 1e9, at = null, best = 1e9, row = 0;
    for (let i = 0; i < WAVE_NVW; i++) {
      const z = CURL.z + (i / (WAVE_NVW - 1) * 2 - 1) * 320;
      if (Math.abs(z - cam[2]) < best) { best = Math.abs(z - cam[2]); row = i; }
      if (Math.abs(z - cam[2]) > 40) continue;
      for (let j = 0; j < NS; j++) {
        const k = (i * NS + j) * 4, dist = Math.hypot(P[k] - cam[0], P[k + 1] - cam[1], P[k + 2] - cam[2]);
        if (dist < near) { near = dist; at = [j, i, P[k] - cam[0], P[k + 1] - cam[1], P[k + 2] - cam[2]]; }
      }
    }
    // crossing count of a ray going straight up from the camera through its cross-section: odd = in the water
    let n = 0;
    for (let j = 1; j < NS; j++) {
      const a = (row * NS + j - 1) * 4, b = (row * NS + j) * 4;
      if ((P[a] - cam[0]) * (P[b] - cam[0]) <= 0 && P[a] !== P[b]) {
        const y = P[a + 1] + (P[b + 1] - P[a + 1]) * (cam[0] - P[a]) / (P[b] - P[a]);
        if (y > cam[1]) n++;
      }
    }
    buf.unmap(); buf.destroy();
    return { t, near, inside: n % 2 === 1, at, cam };
  },
};
RENDER_EXTRAS.push(WAVE);
