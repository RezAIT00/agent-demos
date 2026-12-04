// ---------------------------------------------------------------- renderer
const F = {
  CLOUD: 1, MOON: 2, RING: 4, AURORA: 8, STAR: 16, PLANET: 32, SPOUT: 64, RAIN: 128, BOLT: 256, BG: 512,
  ATMO: 1024, BREAK: 2048, STRIP: 4096, NEB: 8192,
};
const SHUTTER = 0.5; // fraction of a frame the shutter is open
// inside the breaker the camera races past water a few tens of metres away: a shorter shutter there keeps the face from
// smearing into stripes (exactly 0.5 outside 5.6-9.9 s)
const shutterAt = t => SHUTTER * (1 - 0.56 * smoother(5.6, 6.2, t) * (1 - smoother(9.2, 9.9, t)));

// One function decides which passes run and which buffers may be read. Passes and reads share it.
const TERRAIN_FILL = 5.0; // see set.trA
function layersFor(t) {
  const cam = cameraAt(t);
  const alt = V.len(V.sub(cam.pos, CENTER)) - PHYS.R;
  const lit = useValue(t, 'light');
  // from 47.00 the only thing in the film is the single point and then the cursor, both drawn as lettering
  const world = lit !== null && t >= lit && t < 47.0;
  const near = world && t < 33.0 && alt < 5e9;
  const L = {
    cam, alt, world,
    ocean: near && t < 27 && alt < 120e3,
    terrain: near && t < 27 && alt < 90e3,
    curl: near && alt < 20e3 && CURL.amp(t) > 0.001,
    rocks: near && t >= 15.9 && t < 33,
    dust: near && t >= 15.15 && t < 32.4,
    big: near && t >= 21.0 && t < 25.6,
    sparks: world && t < 2.7,
    rain: world && t >= 3.9 && t < 10.0,
    spray: world && t >= 4.6 && t < 11.0,
    spout: world && t >= 4.6 && t < 10.5,
    bolts: world && STRIKES.some(s => t >= s.t - 0.02 && t <= s.t + 0.34),
    clouds: near,
    atmo: near && t < 31.9,
    planet: near,
    moon: world && t >= 1.0 && t < 17.25,
    ring: near && t >= 15.6 && t < 32.4,
    aurora: near && t >= 19.6 && t < 27.0,
    star: world && t >= 27.0 && t < 31.0,
    strip: near && t >= 30.95,
    blast: world && t >= SN_T && shockRadius(t) > V.len(V.sub(cam.pos, DEEP.get().S)) * 0.004 && t < 33.0,
    nebBg: world && t >= 33.0 && t < 40.5,
    galVol: world && t >= 19.0 && t < 43.6,
    stars: world && t >= 19.0,
    web: world && t >= 41.0,
  };
  L.bg = L.galVol || L.web || L.nebBg;
  L.fft = L.ocean || L.curl || L.spray;
  L.env = L.ocean || L.curl || L.terrain;
  L.shadow = L.atmo || L.env || L.spray || L.spout || L.rain;
  return L;
}

class Renderer {
  constructor(gpu, canvas, opts = {}) {
    this.gpu = gpu; this.canvas = canvas;
    this.W = opts.width || 1920; this.H = opts.height || 1080;
    this.U = new Float32Array(U_FLOATS);
    this.flags = 0;
    this.extras = [];
  }

  async init(progress = () => {}) {
    const g = this.gpu, d = g.device, W = this.W, H = this.H;
    const TB = GPUTextureUsage.TEXTURE_BINDING, ST = GPUTextureUsage.STORAGE_BINDING, RA_ = GPUTextureUsage.RENDER_ATTACHMENT, CD = GPUTextureUsage.COPY_DST;
    this.sRep = d.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' });
    this.sClamp = d.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.ubo = g.uniform(U_FLOATS * 4);

    progress('baking noise and atmosphere');
    this.tex = {
      noise: g.texture(128, 128, 'rgba8unorm', TB | ST, { depth: 128 }),
      detail: g.texture(32, 32, 'rgba8unorm', TB | ST, { depth: 32 }),
      trans: g.texture(256, 64, 'rgba16float', TB | ST),
      ms: g.texture(32, 32, 'rgba16float', TB | ST),
      weather: g.texture(512, 512, 'rgba8unorm', TB | ST, { layers: 6 }),
      terrain: g.texture(2048, 2048, 'r32float', TB | ST),
      moon: g.texture(1024, 1024, 'rgba16float', TB | ST, { layers: 6 }),
      neb: g.texture(128, 128, 'rgba8unorm', TB | ST, { depth: 128 }),
    };
    await this.bake(progress);

    this.layout0 = g.layout([[0, 'uniform'], [1, 'samp'], [2, 'samp'], [3, 'tex'], [4, 'tex'], [5, 'tex3d'], [6, 'tex3d'], [7, 'cube'], [8, 'tex'], [9, 'cube']],
      GPUShaderStage.COMPUTE | GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.group0 = g.group(this.layout0, {
      0: this.ubo, 1: this.sRep, 2: this.sClamp, 3: this.tex.trans.createView(), 4: this.tex.ms.createView(),
      5: this.tex.noise.createView(), 6: this.tex.detail.createView(), 7: this.tex.weather.createView({ dimension: 'cube' }),
      8: this.tex.terrain.createView(), 9: this.tex.moon.createView({ dimension: 'cube' }),
    });

    progress('frame buffers');
    Object.assign(this.tex, {
      disp: g.texture(256, 256, 'rgba16float', TB | ST, { layers: 3 }),
      deriv: g.texture(256, 256, 'rgba16float', TB | ST, { layers: 3 }),
      env: g.texture(256, 128, 'rgba16float', TB | ST),
      envRaw: g.texture(256, 128, 'rgba16float', TB | ST),
      shadow: g.texture(512, 512, 'rgba16float', TB | ST),
      surf: g.texture(W, H, 'rgba16float', TB | RA_),
      surfD: g.texture(W, H, 'r32float', TB | RA_),
      depth: g.texture(W, H, 'depth32float', RA_),
      bolt: g.texture(W, H, 'rgba16float', TB | RA_),
      boltD: g.texture(W, H, 'r16float', TB | RA_),
      bg: g.texture(W, H, 'rgba16float', TB | ST),
      hdr: g.texture(W, H, 'rgba16float', TB | ST),
      ldr: g.texture(W, H, 'rgba8unorm', TB | ST | RA_ | GPUTextureUsage.COPY_SRC),
    });
    const V_ = {};
    for (const k of ['disp', 'deriv']) V_[k] = this.tex[k].createView({ dimension: '2d-array' });
    for (const k of ['env', 'envRaw', 'shadow', 'surf', 'surfD', 'depth', 'bolt', 'boltD', 'bg', 'hdr', 'ldr']) V_[k] = this.tex[k].createView();
    this.view = V_;
    this.accum = g.storage(W * H * 16);
    this.splat = g.storage(W * H * 12);
    this.pix = g.storage(W * H * 8);
    this.yuv = g.storage(W * H * 3 / 2);
    this.readback = d.createBuffer({ size: W * H * 3 / 2, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });

    progress('sea spectrum');
    this.initOcean();
    buildCameraHeight();

    progress('moon rubble');
    this.initRubble();
    this.initSurfacePipelines();
    this.initPlanetPipelines();
    this.initParticlePipelines();
    this.initPost();
    this.initText();
    for (const ex of RENDER_EXTRAS) { progress(ex.name); await ex.init(this); this.extras.push(ex); }
    await g.checkModules();
    await d.queue.onSubmittedWorkDone();
    if (g.error) throw new Error(g.error);
    progress('ready');
  }

  async bake(progress) {
    const g = this.gpu, d = g.device;
    const mod = g.module(SHADERS.common + SHADERS.bake, 'bake');
    const auto = entry => d.createComputePipeline({ layout: 'auto', compute: { module: mod, entryPoint: entry } });
    const dispatch = async (pipe, entries, x, y, z) => {
      const bg = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: Object.entries(entries).map(([b, r]) => ({ binding: +b, resource: r instanceof GPUBuffer ? { buffer: r } : r })) });
      g.run(enc => { const p = enc.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bg); p.dispatchWorkgroups(x, y, z); p.end(); });
      await d.queue.onSubmittedWorkDone();
    };
    await dispatch(auto('noiseBase'), { 0: this.tex.noise.createView() }, 32, 32, 32);
    await dispatch(auto('noiseDetail'), { 0: this.tex.detail.createView() }, 8, 8, 8);
    await dispatch(auto('noiseNeb'), { 0: this.tex.neb.createView() }, 32, 32, 32);
    await dispatch(auto('bakeTrans'), { 1: this.tex.trans.createView() }, 32, 8, 1);
    const linear = d.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    await dispatch(auto('bakeMS'), { 2: this.tex.trans.createView(), 3: this.tex.ms.createView(), 4: linear }, 4, 4, 1);
    progress('baking weather, mountains and moon');
    const faceU = g.uniform(64);
    {
      // storms and glint are placed where the look-back at 25.5 s will see them
      const out = V.norm(V.sub(ASCENT.stateAt(25.5).pos, CENTER)), sun = VANTAGE.sun;
      const side = V.norm(V.cross(out, sun));
      const s1 = V.norm(V.add(V.add(V.mul(out, 0.75), V.mul(sun, 0.55)), V.mul(side, 0.46)));
      const s2 = V.norm(V.add(V.add(V.mul(out, 0.62), V.mul(sun, 0.30)), V.mul(side, -0.72)));
      const gl = V.norm(V.add(out, sun));
      d.queue.writeBuffer(faceU, 16, new Float32Array([...s1, 0.23, ...s2, 0.16, ...gl, 0.20]));
    }
    const weather = auto('bakeWeather'), moon = auto('bakeMoon');
    for (let face = 0; face < 6; face++) {
      d.queue.writeBuffer(faceU, 0, new Uint32Array([face, 0, 0, 0]));
      await dispatch(weather, { 5: faceU, 6: this.tex.weather.createView({ dimension: '2d-array' }) }, 64, 64, 1);
      await dispatch(moon, { 5: faceU, 9: this.tex.moon.createView({ dimension: '2d-array' }) }, 128, 128, 1);
    }
    const peaks = [
      [-4200, -9200, 5100, 3200], [3600, -7200, 4600, 2600], [-9500, -19000, 5500, 4200], [7600, -22500, 4900, 3600], [1200, -34000, 4500, 4000],
      [-950, -250, 4420, 1700], [1250, -1150, 4050, 1300], [-2600, -9800, 1500, 1500], [900, -12500, 1900, 1800], [-5200, -15000, 2300, 2500],
      [4200, -13000, 1300, 1400], [-1200, -21000, 2100, 2300], [6000, -9500, 900, 900], [-3000, -26000, 2600, 3000], [9000, 2000, 3600, 3000],
      [-8000, 3000, 3300, 2800], [-14000, -6000, 4200, 3800], [15000, -12000, 4400, 4000], [-1500, -7800, 1250, 800], [1900, -15800, 2400, 1900],
    ];
    const peakBuf = g.storage(new Float32Array(peaks.flat()));
    await dispatch(auto('bakeTerrain'), { 7: this.tex.terrain.createView(), 8: peakBuf }, 256, 256, 1);
  }

  initOcean() {
    const g = this.gpu, d = g.device;
    const { calm, storm } = OCEAN.spectra();
    this.seaHs = storm.Hs;
    const n = 256 * 256;
    const h0c = g.storage(calm.data), h0s = g.storage(storm.data);
    const bufA = g.storage(6 * n * 16), bufB = g.storage(6 * n * 16);
    this.ou = g.uniform(32);
    const mod = g.module(SHADERS.ocean_fft, 'ocean_fft');
    const lSpec = g.layout([[0, 'uniform'], [1, 'sro'], [2, 'sro'], [3, 'srw']]);
    const lFft = g.layout([[4, 'uniform'], [5, 'sro'], [3, 'srw']]);
    const lRes = g.layout([[0, 'uniform'], [5, 'sro'], [6, 'starr:rgba16float'], [7, 'starr:rgba16float']]);
    this.pSpec = g.computePipeline(mod, 'spectrum', [lSpec]);
    this.pFft = g.computePipeline(mod, 'fft', [lFft]);
    this.pRes = g.computePipeline(mod, 'resolve', [lRes]);
    this.gSpec = g.group(lSpec, { 0: this.ou, 1: h0c, 2: h0s, 3: bufA });
    this.gFft = [];
    let src = bufA, dst = bufB;
    for (let dir = 0; dir < 2; dir++) for (let s = 0; s < 8; s++) {
      const su = g.uniform(16);
      d.queue.writeBuffer(su, 0, new Uint32Array([1 << s, dir, 0, 0]));
      this.gFft.push(g.group(lFft, { 4: su, 5: src, 3: dst }));
      [src, dst] = [dst, src];
    }
    // 16 stages: the result ends in the buffer the loop started from
    this.gRes = g.group(lRes, { 0: this.ou, 5: src, 6: this.tex.disp.createView({ dimension: '2d-array' }), 7: this.tex.deriv.createView({ dimension: '2d-array' }) });
  }

  encodeOcean(enc) {
    const p = enc.beginComputePass();
    p.setPipeline(this.pSpec); p.setBindGroup(0, this.gSpec); p.dispatchWorkgroups(3 * 1024);
    p.setPipeline(this.pFft);
    for (const bg of this.gFft) { p.setBindGroup(0, bg); p.dispatchWorkgroups(3072); }
    p.setPipeline(this.pRes); p.setBindGroup(0, this.gRes); p.dispatchWorkgroups(32, 32, 3);
    p.end();
  }

  initRubble() {
    const g = this.gpu;
    const blocks = SCENE.moonBlocks();
    this.blocksBuf = g.storage(blocks.data);
    this.rockBuf = g.storage(SCENE.fragments(blocks, SCENE.NROCK, 911, 'rock'));
    this.dustBuf = g.storage(SCENE.fragments(blocks, SCENE.NDUST, 913, 'dust'));
    const ico = SCENE.icosphere(3);
    this.icoPos = g.storage(ico.pos);
    this.icoIndex = g.buffer(ico.index.byteLength, GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, ico.index);
    this.icoCount = ico.count;
    const big = SCENE.crossingRocks();
    this.bigCount = big.count;
    this.bigData = big.data;
    this.bigBuf = g.storage(new Float32Array(big.count * 12));
    this.bigScratch = new Float32Array(big.count * 12);
  }

  initSurfacePipelines() {
    const g = this.gpu;
    const mod = g.module(worldShader('surface', 'sea'), 'surface');
    const vis = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const l1 = g.layout([[0, 'texarr'], [1, 'texarr'], [2, 'tex'], [3, 'tex'], [4, 'sro'], [5, 'sro'], [6, 'sro'], [7, 'sro']], vis);
    const targets = [{ format: 'rgba16float' }, { format: 'r32float' }];
    const mk = (vs, fs) => g.renderPipeline(mod, vs, fs, [this.layout0, l1], targets, { depth: true });
    this.pSea = mk('vsSea', 'fsSea');
    this.pCurl = mk('vsCurl', 'fsCurl');
    this.pTer = mk('vsTerrain', 'fsTerrain');
    this.pTerFine = mk('vsTerrainFine', 'fsTerrain');
    this.pRock = mk('vsRock', 'fsRock');
    this.pBig = mk('vsBig', 'fsBig');
    this.gSurf = g.group(l1, { 0: this.view.disp, 1: this.view.deriv, 2: this.view.env, 3: this.view.shadow, 4: this.rockBuf, 5: this.blocksBuf, 6: this.icoPos, 7: this.bigBuf });
    this.idxSea = g.gridIndices(720, 760);
    this.idxCurl = g.gridIndices(260, 700);
    this.idxTer = g.gridIndices(900, 900);
    this.idxFine = g.gridIndices(460, 460);
    // lightning
    const lb = g.layout([[8, 'sro']], vis);
    this.boltBuf = g.storage(2000 * 48);
    const add = { color: { operation: 'add', srcFactor: 'one', dstFactor: 'one' }, alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one' } };
    const mn = { color: { operation: 'min', srcFactor: 'one', dstFactor: 'one' }, alpha: { operation: 'min', srcFactor: 'one', dstFactor: 'one' } };
    this.pBolt = g.renderPipeline(mod, 'vsBolt', 'fsBolt', [this.layout0, lb], [{ format: 'rgba16float', blend: add }, { format: 'r16float', blend: mn }], { depth: true, depthWrite: false });
    this.gBolt = g.group(lb, { 8: this.boltBuf });
  }

  initPlanetPipelines() {
    const g = this.gpu;
    const mod = g.module(worldShader('nebula', 'blast', 'star', 'planet'), 'planet');
    const lc = g.layout([[0, 'tex'], [1, 'unfilt'], [2, 'tex'], [3, 'tex'], [4, 'tex'], [5, 'tex'], [6, 'srw'], [7, 'srw'], [8, 'sro'], [12, 'tex3d']]);
    this.pComp = g.computePipeline(mod, 'composite', [this.layout0, lc]);
    this.gComp = g.group(lc, { 0: this.view.surf, 1: this.view.surfD, 2: this.view.bg, 3: this.view.shadow, 4: this.view.bolt, 5: this.view.boltD, 6: this.accum, 7: this.pix, 8: this.blocksBuf, 12: this.tex.neb.createView() });
    const le = g.layout([[10, 'st:rgba16float']]);
    this.pEnv = g.computePipeline(mod, 'envmap', [this.layout0, g.layout([[3, 'tex'], [10, 'st:rgba16float'], [8, 'sro']])]);
    this.gEnv = g.group(this.pEnv.getBindGroupLayout(1), { 3: this.view.shadow, 10: this.view.envRaw, 8: this.blocksBuf });
    this.pEnvBlur = g.computePipeline(mod, 'envBlur', [this.layout0, g.layout([[13, 'tex'], [10, 'st:rgba16float']])]);
    this.gEnvBlur = g.group(this.pEnvBlur.getBindGroupLayout(1), { 13: this.view.envRaw, 10: this.view.env });
    this.pShadow = g.computePipeline(mod, 'cloudShadow', [this.layout0, g.layout([[11, 'st:rgba16float']])]);
    this.gShadow = g.group(this.pShadow.getBindGroupLayout(1), { 11: this.view.shadow });
  }

  initParticlePipelines() {
    const g = this.gpu;
    const mod = g.module(worldShader('splat', 'particles', 'spray'), 'particles');
    const l1 = g.layout([[0, 'srw'], [1, 'sro'], [2, 'sro'], [3, 'sro'], [4, 'texarr'], [5, 'texarr']]);
    const mk = e => g.computePipeline(mod, e, [this.layout0, l1]);
    this.pRain = mk('rain'); this.pSpray = mk('spray'); this.pDust = mk('moonDust'); this.pSparks = mk('sparks'); this.pStrip = mk('stripTail');
    this.gPart = g.group(l1, { 0: this.splat, 1: this.pix, 2: this.dustBuf, 3: this.blocksBuf, 4: this.view.disp, 5: this.view.deriv });
  }

  initPost() {
    const g = this.gpu, d = g.device, W = this.W, H = this.H;
    const TB = GPUTextureUsage.TEXTURE_BINDING, ST = GPUTextureUsage.STORAGE_BINDING;
    this.pu = g.uniform(36 * 4);
    const mod = g.module(SHADERS.post, 'post');
    const make = (entry, entries) => {
      const l = g.layout(entries);
      return { pipe: g.computePipeline(mod, entry, [l]), layout: l };
    };
    const rs = make('resolve', [[0, 'uniform'], [1, 'sro'], [2, 'sro'], [3, 'st:rgba16float']]);
    this.pResolve = rs.pipe;
    this.gResolve = g.group(rs.layout, { 0: this.pu, 1: this.accum, 2: this.splat, 3: this.view.hdr });
    const LEVELS = 7;
    const down = [], up = [];
    for (let i = 0; i < LEVELS; i++) {
      const w = Math.max(1, W >> (i + 1)), h = Math.max(1, H >> (i + 1));
      down.push(g.texture(w, h, 'rgba16float', TB | ST));
      up.push(g.texture(w, h, 'rgba16float', TB | ST));
    }
    const dn = make('down', [[4, 'tex'], [5, 'st:rgba16float'], [6, 'samp']]);
    const un = make('up', [[4, 'tex'], [5, 'st:rgba16float'], [6, 'samp'], [7, 'tex']]);
    this.pDown = dn.pipe; this.pUp = un.pipe;
    this.downSteps = down.map((t, i) => ({ bg: g.group(dn.layout, { 4: i === 0 ? this.view.hdr : down[i - 1].createView(), 5: t.createView(), 6: this.sClamp }), w: t.width, h: t.height }));
    this.upSteps = [];
    let src = down[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) {
      this.upSteps.push({ bg: g.group(un.layout, { 4: src.createView(), 5: up[i].createView(), 6: this.sClamp, 7: down[i].createView() }), w: up[i].width, h: up[i].height });
      src = up[i];
    }
    this.bloomView = down[1].createView();
    const tm = make('tonemap', [[0, 'uniform'], [6, 'samp'], [8, 'tex'], [9, 'tex'], [10, 'tex'], [11, 'st:rgba8unorm']]);
    this.pTone = tm.pipe;
    this.gTone = g.group(tm.layout, { 0: this.pu, 6: this.sClamp, 8: this.view.hdr, 9: up[0].createView(), 10: down[4].createView(), 11: this.view.ldr });
    const y = make('toY', [[0, 'uniform'], [12, 'tex'], [13, 'srw']]);
    const uv = make('toUV', [[0, 'uniform'], [12, 'tex'], [13, 'srw']]);
    this.pY = y.pipe; this.pUV = uv.pipe;
    this.gY = g.group(y.layout, { 0: this.pu, 12: this.view.ldr, 13: this.yuv });
    this.gUV = g.group(uv.layout, { 0: this.pu, 12: this.view.ldr, 13: this.yuv });
  }

  initText() {
    const g = this.gpu, d = g.device;
    const atlas = FONT.atlas();
    this.atlasTex = g.texture(atlas.width, atlas.height, 'r8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST);
    d.queue.writeTexture({ texture: this.atlasTex }, atlas.data, { bytesPerRow: atlas.width }, [atlas.width, atlas.height]);
    this.textBuf = g.storage(256 * 64);
    const mod = g.module(SHADERS.text, 'text');
    const vis = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const l = g.layout([[0, 'sro'], [1, 'tex'], [2, 'samp']], vis);
    const premul = { color: { operation: 'add', srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
    this.pText = g.renderPipeline(mod, 'vs', 'fs', [l], [{ format: 'rgba8unorm', blend: premul }]);
    this.gText = g.group(l, { 0: this.textBuf, 1: this.atlasTex.createView(), 2: this.sClamp });
    if (this.canvas) {
      this.ctx = this.canvas.getContext('webgpu');
      const format = navigator.gpu.getPreferredCanvasFormat();
      this.ctx.configure({ device: d, format, alphaMode: 'opaque' });
      const lb = g.layout([[3, 'tex']], GPUShaderStage.FRAGMENT);
      this.pBlit = g.renderPipeline(mod, 'vsBlit', 'fsBlit', [lb], [{ format }]);
      this.gBlit = g.group(lb, { 3: this.view.ldr });
    }
  }

  textItems(t) {
    const { glyphs, rects } = layoutText(t);
    const data = new Float32Array(256 * 16);
    let n = 0;
    const atlas = FONT.atlas();
    const sx = this.W / 1920;
    for (const r of rects) {
      if (n >= 250 || r.a <= 0) continue;
      data.set([r.x * sx, r.y * sx, r.w * sx, r.h * sx, 0, 0, 1, 1, r.col[0], r.col[1], r.col[2], r.a, r.round || 0, r.glow ?? 1, 0, 1], n * 16);
      n++;
    }
    for (const q of glyphs) {
      if (n >= 256 || q.a <= 0) continue;
      const s = q.s;
      const col = q.g % FONT.COLS, row = Math.floor(q.g / FONT.COLS);
      const u0 = col * FONT.cellW / atlas.width, v0 = row * FONT.cellH / atlas.height;
      const u1 = (col + 1) * FONT.cellW / atlas.width, v1 = (row + 1) * FONT.cellH / atlas.height;
      data.set([(q.x + FONT.X0 * s) * sx, (q.y - (FONT.Y0 + FONT.CH) * s) * sx, FONT.CW * s * sx, FONT.CH * s * sx, u0, v0, u1, v1,
        q.col[0], q.col[1], q.col[2], q.a, q.weight, q.glow, q.rot || 0, 0], n * 16);
      n++;
    }
    return { data, n };
  }

  // ------------------------------------------------ per time: uniforms
  // frameL: the layer set of the output frame. Every sub-frame is built against it, so that a pass and
  // every read of its result are gated by the same decision
  state(t, frameL) {
    const W = this.W, H = this.H;
    const own = layersFor(t);
    const L = frameL ? Object.assign({}, frameL, { cam: own.cam, alt: own.alt }) : own;
    const cam = L.cam;
    const { f, r, u } = cam.basis;
    const tanY = Math.tan(cam.fov * DEG / 2), tanX = tanY * W / H;
    const camPlanet = V.sub(cam.pos, CENTER);
    const S = { t, L, cam, tanX, tanY, camPlanet };
    const set = {};
    set.camRight = [...r, tanX];
    set.camUp = [...u, tanY];
    set.camFwd = [...f, t];
    set.camPlanet = [...camPlanet, L.alt];
    set.camSite = [cam.pos[0], cam.pos[1], cam.pos[2], Math.round(t * FPS) % 3600];
    const sun = sunDirAt(t);
    let sunCol = [22, 21.2, 20.2];
    let sunAng = 0.0047;
    let flags = 0, nLights = 0;
    const lights = new Float32Array(MAX_LIGHTS * 8);
    let star = [0, 0, 0, 0], starCol = [1, 1, 1, 0], shock = [0, 0, 0, 0], neb = [0, 0, 0, 0];
    let sunDir = sun;
    const ex = exposureAt(t);
    if (t >= 27) {
      // the sun is now a real body: light arrives from where it is, with its colour and strength
      const st = starAt(t);
      const rel = V.sub(st.pos, cam.pos);
      sunDir = V.norm(V.sub(st.pos, CENTER));
      const col = blackbodyJS(st.T);
      // as the star collapses its light on the world sinks by about a stop and a third, never to nothing
      const gain = (1 + 5.5 * smoother(27.0, 28.9, t)) * (t < SN_T ? 1 - 0.6 * smoother(29.0, 29.45, t) : 1);
      const on = t < SN_T ? st.visible : 0;
      const flash = t >= SN_T ? 16 * Math.exp(-(t - SN_T) * 0.9) + 2 : 0;
      const k = 22 * (gain * on + flash);
      sunCol = [col[0] * k, col[1] * k, col[2] * k];
      if (t >= SN_T) sunCol = [k * 0.85, k * 0.9, k];
      star = [rel[0], rel[1], rel[2], st.radius];
      starCol = [col[0], col[1], col[2], st.visible];
      // the disc is exposed so that its granulation survives the tone curve
      // the Enter finds a blinding point (the sun it was a frame ago); as it swells its surface can be seen; falling
      // in, it brightens again to a pinpoint far past white
      const surf = t < SN_T ? Math.exp(Math.log(900) * (1 - smoother(27.0, 27.75, t))) * (1 + 9 * Math.pow(st.infall, 2)) : 1;
      shock = [shockRadius(t), Math.min(PHYS.R * 40, Math.max(0, t - 30.95) * PHYS.R * 34), 0.9 * smooth(30.95, 31.2, t) / ex, (1.15 + 0.9 * smoother(27.4, 28.9, t)) * surf / ex];
    }
    const R_neb = shockRadius(t);
    if (R_neb > 0) {
      neb = [...V.mul(V.sub(cam.pos, DEEP.get().S), 1 / R_neb), R_neb];
      set.extra = [nebCurve(t) / ex, nebHeat(t), 1 / ex, 0];
    } else set.extra = [0, 0, 0, 0];
    set.extra[3] = smooth(10.1, 11.9, t);
    set.sun = [...sunDir, 22];
    set.sunCol = [...sunCol, sunAng];
    // light front
    const ignite = useValue(t, 'light');
    const R = FRONT.radius(t);
    // before ignition (the half of a shutter that opens early) the front is on with radius zero: nothing exists yet
    const frontOn = ignite === null || t < 3.4;
    set.front = [...V.sub(FRONT.p0, cam.pos), R];
    set.frontT = [t - 1, frontOn ? 1 : 0, ignite !== null && t < 3.4 ? 3.2 * smooth(1.0, 1.015, t) * Math.exp(-Math.max(0, t - 1.5) * 1.35) * (1 - smooth(3.1, 3.38, t)) : 0, R > 0 ? Math.min(0.05, FRONT.radius(t + SHUTTER / FPS / 32) / R - 1) : 0];
    const storm = windRamp(t);
    const wind = useValue(t, 'seaWind');
    set.wind = [wind, storm, 22 * (t - 1) + 140 * Math.max(0, t - 5) * (1 - smooth(9, 12, t)), 5 * t];
    const sc = stormCenter(t);
    set.storm = [sc[0], sc[1], stormAmount(t), nearCover(t)];
    set.launch = [ASCENT.deck[0], ASCENT.deck[1], 0.024, 5200];
    // tide
    const tide = tideAt(t);
    const atBreak = tideAt(BREAK_T);
    set.tide = [tide.dir[0], tide.dir[1], tide.centre, tide.h0];
    set.tide2 = [tide.along, tide.across, t > BREAK_T ? atBreak.h0 : 0, atBreak.centre];
    // moon and rubble
    const md = moonDistance(t);
    const mp = moonPosAt(t);
    const breaks = moonBreaks(Math.max(t, BREAK_T));
    set.moon = [...V.sub(mp, cam.pos), PHYS.Rm];
    const stretch = breaks ? smooth(14.0, 15.1, t) * (1 - smooth(15.5, 16.4, t) * 0.6) : 0;
    const crack = breaks ? smooth(14.85, 15.5, t) : 0;
    set.moonB = [stretch, crack, 0, breaks && t >= 15.9 ? 1 : 0];
    set.moonAxis = [...ORBIT.er, t < BREAK_T ? md : ORBIT.a];
    set.orbit = [...ORBIT.et, debrisTau(t)];
    set.orbitN = [...ORBIT.n, breaks ? smooth(15.4, 16.8, t) : 0];
    const curlAmp = CURL.amp(t);
    set.curl = [CURL.x, CURL.z, curlAmp, CURL.peel(t)];
    // lightning
    const boltData = [];
    if (L.bolts) {
      for (const s of STRIKES) {
        const I = strikeIntensity(s, t);
        if (I <= 0.001) continue;
        const segs = s.segs || (s.segs = boltSegments(s));
        for (const q of segs) boltData.push(q[0] - cam.pos[0], q[1] - cam.pos[1], q[2] - cam.pos[2], q[6], q[3] - cam.pos[0], q[4] - cam.pos[1], q[5] - cam.pos[2], I, 0, 0, 0, 0);
        const picks = [0, 13, 25];
        for (const k of picks) {
          if (nLights >= MAX_LIGHTS) break;
          const q = segs[Math.min(k, segs.length - 1)];
          const radius = k === 0 ? 360 : 190;
          lights.set([q[3] - cam.pos[0], q[4] - cam.pos[1], q[5] - cam.pos[2], radius, 9 * I, 9.8 * I, 15 * I, 0], nLights * 8);
          nLights++;
        }
      }
    }
    // sheet lightning smouldering deep in the cloud: slow pulses, never a flash
    if (t > 2.15 && t < 4.7) {
      const env = smooth(2.15, 2.45, t) * (1 - smooth(4.3, 4.7, t));
      const GLOW = [[-380, 2900, -900, 1.7, 0.0], [640, 2050, -1500, 2.3, 2.1], [-260, 1250, -2050, 2.9, 4.2], [420, 1500, -1750, 1.9, 1.1], [-720, 1900, -1600, 2.6, 3.3]];
      for (const [gx, gy, gz, rate, ph] of GLOW) {
        if (nLights >= MAX_LIGHTS) break;
        const I = env * (0.55 + 0.45 * Math.sin(t * rate * 2.2 + ph));
        lights.set([gx - cam.pos[0], gy - cam.pos[1], gz - cam.pos[2], 300, 2.5 * I, 2.5 * I, 4.6 * I, 0], nLights * 8);
        nLights++;
      }
    }
    // layers -> flags
    if (L.clouds) flags |= F.CLOUD;
    if (L.moon) flags |= F.MOON;
    if (L.ring) flags |= F.RING;
    if (L.aurora) flags |= F.AURORA;
    if (L.star) flags |= F.STAR;
    if (L.planet) flags |= F.PLANET;
    if (L.spout) flags |= F.SPOUT;
    if (L.rain) flags |= F.RAIN;
    if (L.bolts && boltData.length) flags |= F.BOLT;
    if (L.bg) flags |= F.BG;
    if (L.atmo) flags |= F.ATMO;
    if (L.strip) flags |= F.STRIP;
    if (L.blast) flags |= F.NEB;
    set.flags = [flags, nLights, 0, 0];
    const snap = v => Math.round(v / 160) * 160;
    set.shadowMap = [snap(cam.pos[0]), snap(cam.pos[2]), 90000, 0];
    set.misc = [Math.atan2(f[0], -f[2]), 1 - smooth(31.0, 31.8, t), t < 27 && L.world ? 1 : 0, 0];
    set.star = star; set.starCol = starCol; set.shock = shock; set.neb = neb;
    const aur = ASCENT.stateAt(21.15);
    const e1 = V.norm(V.cross(ASCENT.heading, aur.up));
    set.aur = [...aur.up, smooth(19.6, 20.3, t) * (1 - smooth(25.6, 27, t) * 0.7) * (1 - smooth(26.2, 26.98, t))];
    set.aur2 = [...e1, 0];
    set.rain = [smooth(3.95, 4.6, t) * (1 - smooth(8.8, 9.7, t)), 0, 0, 0];
    const spoutAmt = smooth(4.7, 5.9, t) * (1 - smooth(9.4, 10.4, t));
    set.spout1 = [-235 + 9 * (t - 6), -2560, 8.5, spoutAmt];
    set.spout2 = [330 - 6 * (t - 6), -2880, 12, spoutAmt * smooth(5.0, 6.4, t)];
    set.res = [W, H, 1 / W, 1 / H];
    // how fast the camera and the orbital clock are moving, for the motion blur of the rubble
    const before = cameraAt(t - 1e-3);
    set.motion = [...V.mul(V.sub(cam.pos, before.pos), 1000), (debrisTau(t) - debrisTau(t - 1e-3)) * 1000];
    set.wvA = [0, 0, 0, 0]; set.wvB = [0, 0, 0, 0]; set.wvC = [0, 0, 0, 0];
    set.bnA = [0, 0, 0, 0]; set.bnB = [0, 0, 0, 0]; set.bnC = [0, 0, 0, 0]; set.stA = [0, 0, 0, 0]; set.shA = [0, 0, 0, 0]; set.shB = [0, 0, 0, 0];
    // climbing out of the wave the camera skims a sea stack that the overcast shades: sky light from its own side keeps the rock readable
    set.trA = [TERRAIN_FILL * smoother(8.2, 8.9, t) * (1 - smoother(10.3, 11.0, t)), 0, 0, 0];
    S.set = set; S.lights = lights; S.boltData = boltData; S.flags = flags; S.storm = storm; S.wind = wind;
    for (const ex of this.extras) if (ex.state) ex.state(this, S);
    return S;
  }

  writeUniforms(S, jx, jy, sub, weight) {
    const U = this.U;
    UNIFORM_FIELDS.forEach((name, i) => {
      const v = name === 'jitter' ? [jx, jy, sub, weight] : S.set[name];
      U[i * 4] = v[0]; U[i * 4 + 1] = v[1]; U[i * 4 + 2] = v[2]; U[i * 4 + 3] = v[3];
    });
    U.set(S.lights, UNIFORM_FIELDS.length * 4);
    this.gpu.device.queue.writeBuffer(this.ubo, 0, U);
    const q = this.gpu.device.queue;
    if (S.L.fft) q.writeBuffer(this.ou, 0, new Float32Array([S.t, S.storm, OCEAN.CHOPPY, 0, ...OCEAN.L, 0]));
    if (S.flags & F.BOLT) q.writeBuffer(this.boltBuf, 0, new Float32Array(S.boltData));
    if (S.L.big) {
      // crossing debris lives in the camera's co-moving frame: keep its offsets relative to the camera
      const src = this.bigData, dst = this.bigScratch;
      dst.set(src);
      q.writeBuffer(this.bigBuf, 0, dst);
    }
    for (const ex of this.extras) if (ex.write) ex.write(this, S);
  }

  prepare(enc, S) { // once per output frame
    const L = S.L;
    if (L.shadow) {
      const p = enc.beginComputePass();
      p.setPipeline(this.pShadow); p.setBindGroup(0, this.group0); p.setBindGroup(1, this.gShadow); p.dispatchWorkgroups(64, 64);
      p.end();
    }
    if (L.env) {
      const p = enc.beginComputePass();
      p.setPipeline(this.pEnv); p.setBindGroup(0, this.group0); p.setBindGroup(1, this.gEnv); p.dispatchWorkgroups(32, 16);
      p.setPipeline(this.pEnvBlur); p.setBindGroup(1, this.gEnvBlur); p.dispatchWorkgroups(32, 16);
      p.end();
    }
    for (const ex of this.extras) if (ex.prepare) ex.prepare(this, enc, S);
  }

  encodeSub(enc, S) {
    const L = S.L, W = this.W, H = this.H;
    if (L.fft) this.encodeOcean(enc);
    {
      const pass = enc.beginRenderPass({
        colorAttachments: [
          { view: this.view.surf, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
          { view: this.view.surfD, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
        ],
        depthStencilAttachment: { view: this.view.depth, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      pass.setBindGroup(0, this.group0);
      pass.setBindGroup(1, this.gSurf);
      const grid = (pipe, idx, instances = 1, first = 0) => { pass.setPipeline(pipe); pass.setIndexBuffer(idx.buffer, 'uint32'); pass.drawIndexed(idx.count, instances, 0, 0, first); };
      if (L.terrain) { grid(this.pTer, this.idxTer); grid(this.pTerFine, this.idxFine, 4, 1); }
      if (L.curl) grid(this.pCurl, this.idxCurl);
      if (L.ocean) grid(this.pSea, this.idxSea);
      if (L.rocks) { pass.setPipeline(this.pRock); pass.draw(6, SCENE.NROCK); }
      if (L.big) { pass.setPipeline(this.pBig); pass.setIndexBuffer(this.icoIndex, 'uint32'); pass.drawIndexed(this.icoCount, this.bigCount); }
      pass.end();
    }
    if (S.flags & F.BOLT) {
      const pass = enc.beginRenderPass({
        colorAttachments: [
          { view: this.view.bolt, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
          { view: this.view.boltD, loadOp: 'clear', storeOp: 'store', clearValue: [65000, 0, 0, 0] },
        ],
        depthStencilAttachment: { view: this.view.depth, depthLoadOp: 'load', depthStoreOp: 'store' },
      });
      pass.setPipeline(this.pBolt); pass.setBindGroup(0, this.group0); pass.setBindGroup(1, this.gBolt);
      pass.draw(6, Math.min(2000, S.boltData.length / 12));
      pass.end();
    }
    for (const ex of this.extras) if (ex.before) ex.before(this, enc, S);
    {
      const p = enc.beginComputePass();
      p.setPipeline(this.pComp); p.setBindGroup(0, this.group0); p.setBindGroup(1, this.gComp);
      p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8));
      p.setBindGroup(1, this.gPart);
      if (L.sparks) { p.setPipeline(this.pSparks); p.dispatchWorkgroups(3125); }
      if (L.rain) { p.setPipeline(this.pRain); p.dispatchWorkgroups(1094); }
      if (L.spray) { p.setPipeline(this.pSpray); p.dispatchWorkgroups(4096); }
      if (L.dust) { p.setPipeline(this.pDust); p.dispatchWorkgroups(Math.ceil(SCENE.NDUST / 64)); }
      if (L.strip) { p.setPipeline(this.pStrip); p.dispatchWorkgroups(4688); }
      for (const ex of this.extras) if (ex.splat) ex.splat(this, p, S);
      p.end();
    }
  }

  postParams(S, sub) {
    const t = S.t;
    const exposure = exposureAt(t);
    const proj = dir => { // screen position of a direction
      const b = S.cam.basis;
      const z = V.dot(dir, b.f);
      if (z <= 0.05) return null;
      return [(V.dot(dir, b.r) / (z * S.tanX) * 0.5 + 0.5) * this.W, (0.5 - V.dot(dir, b.u) / (z * S.tanY) * 0.5) * this.H];
    };
    let g0 = [0, 0, 0, 0], c0 = [1, 1, 1, 0], g1 = [0, 0, 0, 0], c1 = [1, 1, 1, 0];
    const W = runProgram(t);
    if (W.light !== null && t < 4.0) {
      // the cursor ignites where it stands, then recedes to become the dawn sun
      const dirP = V.norm(V.sub(FRONT.p0, S.cam.pos));
      const dirS = sunDirAt(t);
      const dir = V.slerp(dirP, dirS, smooth(1.52, 2.15, t));
      const p = proj(dir);
      if (p) {
        const I = (t < 1.4 ? lerp(5.0, 1.3, smooth(1.0, 1.4, t)) : lerp(1.3, 0.12, smooth(1.4, 2.4, t))) * (1 - smooth(2.4, 2.9, t)) * smooth(1.0, 1.012, t);
        g0 = [p[0], p[1], I, 130 + 520 * Math.exp(-(t - 1) * 2.6)];
        c0 = [1.0, 0.86, 0.66, 0];
      }
    }
    for (const ex of this.extras) if (ex.glare) { const r = ex.glare(this, S, proj); if (r) { g1 = r.g; c1 = r.c; } }
    const post = { exposure, bloom: 0.075, veil: 0.012, grain: t < 1 || t >= 47 ? 0 : 0.022, vignette: 0.32, g0, c0, g1, c1, grade: [1.08, 1.05, 1, 1] };
    for (const ex of this.extras) if (ex.post) ex.post(this, S, post);
    const data = new Float32Array(36);
    data.set([this.W, this.H, post.exposure, Math.round(t * FPS) % 3600], 0);
    data.set([post.bloom, post.veil, post.grain, post.vignette], 4);
    data.set(post.g0, 8); data.set(post.g1, 12); data.set(post.c0, 16); data.set(post.c1, 20);
    data.set(post.grade, 24);
    this.gpu.device.queue.writeBuffer(this.pu, 0, data);
  }

  encodePost(enc, S, capture) {
    const W = this.W, H = this.H;
    const p = enc.beginComputePass();
    if (S.L.world) {
      p.setPipeline(this.pResolve); p.setBindGroup(0, this.gResolve); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8));
      p.setPipeline(this.pDown);
      for (const s of this.downSteps) { p.setBindGroup(0, s.bg); p.dispatchWorkgroups(Math.ceil(s.w / 8), Math.ceil(s.h / 8)); }
      p.setPipeline(this.pUp);
      for (const s of this.upSteps) { p.setBindGroup(0, s.bg); p.dispatchWorkgroups(Math.ceil(s.w / 8), Math.ceil(s.h / 8)); }
      p.setPipeline(this.pTone); p.setBindGroup(0, this.gTone); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8));
    }
    p.end();
    const items = this.textItems(S.t);
    if (items.n) this.gpu.device.queue.writeBuffer(this.textBuf, 0, items.data, 0, items.n * 16);
    {
      // before the ignition the frame is absolute black: cleared here, never read from an earlier frame
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: this.view.ldr, loadOp: S.L.world ? 'load' : 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      if (items.n) { pass.setPipeline(this.pText); pass.setBindGroup(0, this.gText); pass.draw(6, items.n); }
      pass.end();
    }
    if (capture) {
      const q = enc.beginComputePass();
      q.setPipeline(this.pY); q.setBindGroup(0, this.gY); q.dispatchWorkgroups(Math.ceil(W / 32), Math.ceil(H / 8));
      q.setPipeline(this.pUV); q.setBindGroup(0, this.gUV); q.dispatchWorkgroups(Math.ceil(W / 64), Math.ceil(H / 16));
      q.end();
      enc.copyBufferToBuffer(this.yuv, 0, this.readback, 0, W * H * 3 / 2);
    }
    if (this.ctx) {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: this.ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      pass.setPipeline(this.pBlit); pass.setBindGroup(0, this.gBlit); pass.draw(3);
      pass.end();
    }
  }

  async render(time, opts = {}) {
    const d = this.gpu.device;
    const t = ((time % DURATION) + DURATION) % DURATION;
    const subs = opts.subframes || 32;
    const S0 = this.state(t);
    S0.isFrame = true;
    if (S0.L.world) {
      this.writeUniforms(S0, 0, 0, 0, 1 / subs);
      this.gpu.run(enc => {
        enc.clearBuffer(this.accum); enc.clearBuffer(this.splat);
        this.prepare(enc, S0);
      });
      // the pixel jitter is taken in a shuffled order: in sequence it would swing left and right in step with
      // time and comb the motion blur
      const order = [...Array(subs).keys()], shuffle = mulberry32(90210);
      for (let i = subs - 1; i > 0; i--) { const j = Math.floor(shuffle() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (let s = 0; s < subs; s++) {
        const ts = subs > 1 ? t + ((s + 0.5) / subs - 0.5) * shutterAt(t) / FPS : t;
        const S = this.state(ts, S0.L);
        S.flags = S0.flags; S.set.flags = S0.set.flags;
        if (S.boltData.length) {
          const half = Math.max(0.6, subs / 12);
          const open = k => Math.abs(k + 0.5 - subs / 2) < half;
          let n = 0; for (let k = 0; k < subs; k++) if (open(k)) n++;
          const w = open(s) ? subs / Math.max(1, n) : 0;
          for (let i = 7; i < S.boltData.length; i += 12) S.boltData[i] *= w;
        }
        const k = order[s] + 1;
        const jx = subs > 1 ? halton(k, 2) - 0.5 : 0, jy = subs > 1 ? halton(k, 3) - 0.5 : 0;
        this.writeUniforms(S, jx * 1.15, jy * 1.15, s, 1 / subs);
        this.gpu.run(enc => this.encodeSub(enc, S));
        if (s % 8 === 7) await d.queue.onSubmittedWorkDone();
      }
    }
    this.postParams(S0, subs);
    this.gpu.run(enc => this.encodePost(enc, S0, !!opts.capture));
    await d.queue.onSubmittedWorkDone();
    assertProgram(t);
    if (this.gpu.error) throw new Error(this.gpu.error);
  }

  async readYUV() {
    await this.readback.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(this.readback.getMappedRange()).slice();
    this.readback.unmap();
    return bytes;
  }
  async readRGBA() {
    const d = this.gpu.device, W = this.W, H = this.H;
    const row = Math.ceil(W * 4 / 256) * 256;
    const buf = d.createBuffer({ size: row * H, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.gpu.run(enc => enc.copyTextureToBuffer({ texture: this.tex.ldr }, { buffer: buf, bytesPerRow: row }, [W, H]));
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange());
    const out = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) out.set(src.subarray(y * row, y * row + W * 4), y * W * 4);
    buf.unmap(); buf.destroy();
    return out;
  }
}
const RENDER_EXTRAS = [];

function blackbodyJS(T) {
  const t = clamp(T, 1500, 60000) / 100;
  let r = 1, g = 1, b = 1;
  if (t <= 66) g = clamp(0.3900816 * Math.log(t) - 0.6318414);
  else { r = clamp(1.2929362 * Math.pow(t - 60, -0.1332047592)); g = clamp(1.1298909 * Math.pow(t - 60, -0.0755148492)); }
  if (t < 66) b = t <= 19 ? 0 : clamp(0.5432068 * Math.log(t - 10) - 1.1962541);
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}
