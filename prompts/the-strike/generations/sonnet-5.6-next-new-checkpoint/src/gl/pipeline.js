// Builds the world on the GPU and renders one instant of it.
import * as THREE from 'three';
import { createRenderer, Pass, target, ViewCam, toGeometry, dummyCamera } from './context.js';
import { makeNoise2D, makeNoise3D, makeCobbles } from './textures.js';
import { makeGBufferMaterial } from './gbuffer.js';
import { buildBVH } from './bvh.js';
import { buildLights, renderShadows, bakeProbes } from './lights.js';
import { makeLighting } from './lighting.js';
import { makeBolt } from './bolt.js';
import { makeGlass } from './glass.js';
import { makeWater, makeSplashes } from './water.js';
import { makePost } from './post.js';
import { HEAD } from './glsl.js';
import { buildTown, PUDDLES } from '../geo/town.js';
import { COL } from '../director.js';
import { v3, smoothstep, clamp, Rand } from '../util.js';

const SKY = [0.0046, 0.0054, 0.0098];
const ENV_SIZE = 512;
// light thrown by the channel onto the town, relative to the eye's calibration
const FLASH_GAIN = 2.4;
// (far off over the hills, where the closing wide shot can see them)
const AFTERGLOWS = [
  { t: 53.4, p: [-1500, 1750, -5200], k: 11000 },
  { t: 55.7, p: [900, 1800, -6200], k: 15000 },
  { t: 57.6, p: [-2300, 1800, -6600], k: 12000 },
];
// the cloud the leader has just broken out of is still glowing as the film opens
const OPENING_GLOW = { p: [-430, 1840, -2300], k: 26000 };
const RAIN_BOX = [-48, -48, 96, 152];

// GL cube-map face orientations: forward, right (+s), up (+t)
const CUBE_FACES = [
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
];

const HEIGHT_VERT = /* glsl */ `precision highp float;
in vec3 position;
uniform vec4 uBox;
out float vY;
void main() {
  vY = position.y;
  vec2 u = (position.xz - uBox.xy) / uBox.zw;
  gl_Position = vec4(u * 2.0 - 1.0, clamp((position.y + 2.0) / 200.0, 0.0, 1.0), 1.0);
}
`;
const HEIGHT_FRAG = /* glsl */ `precision highp float;
in float vY;
out vec4 o;
void main() { o = vec4(vY, 0.0, 0.0, 1.0); }
`;

const ADD = HEAD + /* glsl */ `
uniform sampler2D uTex;
in vec2 vUv;
out vec4 o;
void main() { o = vec4(texture(uTex, vUv).rgb, 0.0); }
`;

// inspection views of the G-buffer
const DEBUG = HEAD + /* glsl */ `
uniform sampler2D uTex;
uniform int uMode;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 v = texture(uTex, vUv);
  if (uMode == 0) o = vec4(v.rgb, 1.0);
  else if (uMode == 1) o = vec4(v.rgb * 0.5 + 0.5, 1.0);
  else if (uMode == 2) { float d = v.r > 0.0 ? 0.03 / v.r : 5000.0; o = vec4(vec3(fract(log2(d) * 0.5), log2(d) / 13.0, d < 4999.0 ? 0.3 : 1.0), 1.0); }
  else o = vec4(pow(v.rgb / (1.0 + v.rgb), vec3(0.4545)), 1.0);
}
`;

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}

export class Pipeline {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = createRenderer(canvas);
    this.timings = {};
  }

  gpuName() {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }

  async init(progress) {
    const R = this.renderer;
    let last = performance.now();
    const mark = (name) => { const n = performance.now(); this.timings[name] = Math.round(n - last); last = n; };
    progress(0.02);
    await nextFrame();
    this.noise = makeNoise2D();
    this.noise3 = makeNoise3D();
    mark('noise');
    progress(0.07);
    await nextFrame();
    this.cobbles = makeCobbles();
    mark('cobbles');
    progress(0.14);
    await nextFrame();
    const town = buildTown(() => {});
    this.town = town;
    mark('town');
    progress(0.46);
    await nextFrame();

    // scene meshes
    this.gUniforms = {
      uViewProj: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uTimeS: { value: 0 }, uMirror: { value: 0 },
      uNoise: { value: this.noise }, uCobble: { value: this.cobbles }, uRainTop: { value: null },
      uRainBox: { value: new THREE.Vector4(RAIN_BOX[0], RAIN_BOX[1], 1 / RAIN_BOX[2], 1 / RAIN_BOX[3]) },
      uPuddles: { value: PUDDLES.map((p) => new THREE.Vector4(p[0], p[1], p[2], p[3])) }, uEyeShine: { value: new THREE.Vector3() },
    };
    this.gMaterial = makeGBufferMaterial(this.gUniforms);
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.chunks = [];
    const all = { ...town.chunks, farGround: town.distant.ground, hill: town.distant.hill, farTown: town.distant.town, fore: town.distant.fore };
    this.triangles = 0;
    for (const [name, m] of Object.entries(all)) {
      if (!m.ni) continue;
      const geo = toGeometry(m);
      this.triangles += m.ni / 3;
      const mesh = new THREE.Mesh(geo, this.gMaterial);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.userData.name = name;
      this.scene.add(mesh);
      this.chunks.push(mesh);
      m.pos = m.nor = m.uv = m.col = m.mat = m.idx = null;
    }
    mark('upload');

    // highest roof over each spot: keeps rain out from under eaves and awnings
    const proxyGeo = toGeometry(town.proxy);
    this.rainTop = target(768, 1216, { type: THREE.HalfFloatType, depth: true });
    {
      const mat = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: HEIGHT_VERT, fragmentShader: HEIGHT_FRAG, side: THREE.DoubleSide, depthFunc: THREE.GreaterEqualDepth,
        uniforms: { uBox: { value: new THREE.Vector4(...RAIN_BOX) } },
      });
      const mesh = new THREE.Mesh(proxyGeo, mat);
      mesh.frustumCulled = false;
      R.setRenderTarget(this.rainTop);
      R.setClearColor(0x000000, 1);
      R.clear(true, true, false);
      R.render(mesh, dummyCamera);
    }
    this.gUniforms.uRainTop.value = this.rainTop.texture;
    progress(0.5);
    await nextFrame();

    this.lights = buildLights(town);
    this.shadowRT = await renderShadows(R, this.scene, this.chunks, this.lights.shadowed, async (f) => { progress(0.5 + f * 0.14); await nextFrame(); });
    mark('shadows');
    progress(0.66);
    await nextFrame();
    this.bvh = buildBVH(town.proxy);
    mark('bvh');
    progress(0.74);
    await nextFrame();
    this.probes = await bakeProbes(R, this.bvh, this.lights, this.shadowRT.texture, SKY, async (f) => { progress(0.74 + f * 0.14); await nextFrame(); });
    mark('probes');
    progress(0.9);
    await nextFrame();

    const shared = { probes: this.probes, lights: this.lights, shadow: this.shadowRT.texture, bvh: this.bvh, noise3: this.noise3, sky: SKY };
    this.lighting = makeLighting(shared);
    this.addPass = new Pass(ADD, { uTex: { value: null } }, { blending: 'add' });
    this.post = makePost();
    const w = town.catWin;
    this.water = makeWater({ lamps: town.lamps, rainTop: this.rainTop.texture, rainBox: this.gUniforms.uRainBox.value, clear: [w.c[0] + w.n[0] * 0.7, w.c[1], w.c[2] + w.n[2] * 0.7, 1.6] });
    this.glass = makeGlass(town.glassPanes, this.noise);
    this.points = this.makeLampPoints(town);

    this.cube = new THREE.WebGLCubeRenderTarget(ENV_SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.envSet = this.makeSet(ENV_SIZE, ENV_SIZE, ENV_SIZE / 2);
    this.cubeFaceAge = 0;
    mark('passes');
  }

  makeGBuffer(w, h) {
    const rt = target(w, h, { filter: THREE.NearestFilter, count: 3, depthTexture: true });
    rt.textures[0].type = THREE.UnsignedByteType;
    return rt;
  }

  makeSet(w, h, cloudW) {
    return {
      w, h,
      g: this.makeGBuffer(w, h),
      lit: target(w, h),
      bolt: target(w, h),
      out: target(w, h),
      cloud: target(Math.max(64, cloudW), Math.max(64, Math.round((cloudW * h) / w))),
    };
  }

  resize(w, h) {
    if (this.main && this.main.w === w && this.main.h === h) return;
    if (this.main) {
      for (const k of ['g', 'lit', 'bolt', 'out', 'cloud']) this.main[k].dispose();
      for (const k of ['g', 'lit', 'bolt', 'out', 'cloud']) this.refl[k].dispose();
      this.accum.dispose();
      this.reflMip.dispose();
    }
    this.main = this.makeSet(w, h, Math.round(w / 3));
    this.refl = this.makeSet(w >> 1, h >> 1, Math.round(w / 5));
    this.reflMip = target(w >> 1, h >> 1, { mip: true });
    this.accum = target(w, h, { type: THREE.HalfFloatType });
  }

  // glints for lamps too small to survive rasterisation at a distance, plus the
  // scattered farm lights out in the fields
  makeLampPoints(town) {
    const R = new Rand(2024);
    const pts = [];
    const add = (p, c, r) => pts.push(p[0], p[1], p[2], r, p[0], p[1] + 0.001, p[2], r, c[0], c[1], c[2], 0);
    for (const p of town.distant.farLamps) {
      const k = R.range(5, 10);
      add(p, [1.0 * k, 0.55 * k, 0.2 * k], 0.2);
    }
    for (const l of town.lamps) {
      if (l.kind !== 'wall' && l.kind !== 'post') continue;
      add(l.p, [7, 4.0, 1.6], 0.09);
    }
    // a yard lamp at some of the farms out in the folds of the hills
    for (const p of town.distant.farms) {
      const k = R.range(0.7, 1.8);
      add(p, R.chance(0.85) ? [k, 0.58 * k, 0.24 * k] : [0.72 * k, 0.82 * k, k], 0.1);
    }
    const data = new Float32Array(pts);
    const r = makeBolt(data.length / 12);
    r.set(data, data.length / 12);
    return r;
  }

  // canvas size and GL viewport together
  setSize(w, h) {
    const c = this.renderer.domElement;
    if (c.width !== w || c.height !== h) this.renderer.setSize(w, h, false);
  }

  makeSplashSystem(filmCam, tauOf) {
    this.splash = makeSplashes(this.town, PUDDLES, filmCam, tauOf);
  }

  setDirector(director) {
    this.director = director;
    const need = director.inst.length / 12;
    if (!this.bolt || this.boltCapacity < need) {
      this.boltCapacity = Math.max(need, 20000);
      this.bolt = makeBolt(this.boltCapacity);
    }
  }

  // lighting state for film time t, pushed into the shaders
  applyState(state, t) {
    const L = this.lighting;
    const bu = L.bolt.uniforms;
    let n = 0;
    for (const l of state.lights) {
      if (n >= 10) break;
      bu.uBoltPos.value[n].set(l.p[0], l.p[1], l.p[2], l.soft);
      bu.uBoltCol.value[n].set(l.I[0] * FLASH_GAIN, l.I[1] * FLASH_GAIN, l.I[2] * FLASH_GAIN, 0);
      n++;
    }
    // corona glow on the nearby slates and stone
    const byKind = {};
    for (const s of state.siteLights) {
      const g = (byKind[s.kind] ||= { p: [0, 0, 0], k: 0 });
      g.p = v3.add(g.p, v3.mul(s.p, s.k));
      g.k += s.k;
    }
    for (const g of Object.values(byKind)) {
      if (n >= 16 || g.k <= 0) continue;
      const p = v3.mul(g.p, 1 / g.k);
      const I = Math.min(2.4, g.k * 0.55);
      bu.uBoltPos.value[n].set(p[0], p[1], p[2], 0.35);
      bu.uBoltCol.value[n].set(COL.corona[0] * I, COL.corona[1] * I, COL.corona[2] * I, 0);
      n++;
    }
    bu.uBoltN.value = n;
    const tot = state.total;
    const flash = [tot[0] / 810000, tot[1] / 810000, tot[2] / 810000];
    // as the leader comes down, its thread-fine light starts to model the roofs in violet
    const lead = smoothstep(17, 36.4, t) * (1 - smoothstep(39.6, 43.0, t));
    bu.uFlashSky.value.set(flash[0], flash[1], flash[2]);
    bu.uLead.value.set(0.08 * lead, 0.07 * lead, 0.1 * lead);
    const cu = L.cloud.uniforms;
    state.cloud.forEach((c, i) => {
      if (!c) { cu.uCloudPos.value[i].set(0, 1800, 0, 100); cu.uCloudCol.value[i].set(0, 0, 0, 0); return; }
      cu.uCloudPos.value[i].set(c.p[0], c.p[1], c.p[2], 170);
      cu.uCloudCol.value[i].set(c.I[0] * 1.3, c.I[1] * 1.3, c.I[2] * 1.3, 0);
    });
    // charge still rearranging inside the cloud: two slow, faint glows
    let slot = 7;
    for (const g of AFTERGLOWS) {
      const x = t - g.t;
      const k = smoothstep(-0.7, 0.15, x) * Math.exp(-Math.max(0, x - 0.15) / 0.9);
      if (k < 0.002) continue;
      const kk = k * g.k;
      cu.uCloudPos.value[slot].set(g.p[0], g.p[1], g.p[2], 260);
      cu.uCloudCol.value[slot].set(0.55 * kk, 0.5 * kk, 1.0 * kk, 0);
      slot--;
    }
    const open = 1 - smoothstep(2.0, 11.0, t);
    if (open > 0.002) {
      const kk = open * OPENING_GLOW.k;
      cu.uCloudPos.value[slot].set(...OPENING_GLOW.p, 240);
      cu.uCloudCol.value[slot].set(0.52 * kk, 0.42 * kk, 1.0 * kk, 0);
      slot--;
    }
    cu.uTimeS.value = state.us * 1e-6;
    L.atmos.uniforms.uHaze.value.set(0.0042 + flash[0] * 0.05, 0.0046 + flash[1] * 0.05, 0.0074 + flash[2] * 0.056);
    this.gUniforms.uTimeS.value = state.us * 1e-6;
    const E = this.director.rawLight(t);
    const shine = 0.1 * smoothstep(13, 19, t) * (1 - smoothstep(40, 50, t)) + Math.min(0.5, E * 0.03);
    this.gUniforms.uEyeShine.value.set(COL.leader[0] * shine, COL.leader[1] * shine, COL.leader[2] * shine);
  }

  drawGBuffer(cam, set, mirror) {
    const R = this.renderer;
    const gu = this.gUniforms;
    gu.uViewProj.value.copy(cam.viewProj);
    gu.uCamPos.value.set(...cam.eye());
    gu.uMirror.value = mirror ? 1 : 0;
    for (const c of this.chunks) {
      const { lo, hi } = c.geometry.userData;
      c.visible = !(mirror && c.userData.name === 'ground') && cam.sees(lo, hi);
    }
    R.setRenderTarget(set.g);
    R.setClearColor(0x000000, 0);
    R.clear(true, true, false);
    R.render(this.scene, dummyCamera);
  }

  // everything but drops and lens, into set.out
  drawScene(cam, set, { mirror = false, refl = null, ao = true, shadows = true, boltMinPx = 0.75, boltBoost = 1, hotWiden = 0, cloudSteps = 30, seed = 0, drawCloud = true } = {}) {
    const R = this.renderer;
    const L = this.lighting;
    this.drawGBuffer(cam, set, mirror);
    const g = set.g;
    const bind = (u) => {
      cam.apply(u);
      u.uG0.value = g.textures[0];
      u.uG1.value = g.textures[1];
      u.uG2.value = g.textures[2];
      u.uDepth.value = g.depthTexture;
    };
    bind(L.stat.uniforms);
    L.stat.uniforms.uRefl.value = refl;
    L.stat.uniforms.uHasRefl.value = refl ? 1 : 0;
    L.stat.uniforms.uAO.value = ao ? 1 : 0;
    L.stat.uniforms.uSeed.value = seed;
    L.stat.render(R, set.lit);
    if (L.bolt.uniforms.uBoltN.value > 0 || L.bolt.uniforms.uFlashSky.value.lengthSq() > 1e-8 || L.bolt.uniforms.uLead.value.lengthSq() > 1e-8) {
      bind(L.bolt.uniforms);
      L.bolt.uniforms.uShadows.value = shadows ? 1 : 0;
      L.bolt.render(R, set.lit);
    }
    // the channel itself
    R.setRenderTarget(set.bolt);
    R.setClearColor(0x000000, 1);
    R.clear(true, false, false);
    this.bolt.render(R, set.bolt, cam, g.depthTexture, set.w, set.h, { minPx: boltMinPx, boost: boltBoost, hotWiden });
    // only worth drawing once the camera has drawn away from the lanterns
    const away = smoothstep(55, 220, Math.hypot(cam.pos[0], cam.pos[2] - 10));
    if (away > 0) this.points.render(R, set.bolt, cam, g.depthTexture, set.w, set.h, { minPx: 0.75 * set.h / 1080, boost: away });
    if (drawCloud) {
      cam.apply(L.cloud.uniforms);
      L.cloud.uniforms.uSteps.value = cloudSteps;
      L.cloud.uniforms.uSeed.value = seed;
      L.cloud.render(R, set.cloud);
    }
    const a = L.atmos.uniforms;
    cam.apply(a);
    a.uColor.value = set.lit.texture;
    a.uDepth.value = g.depthTexture;
    a.uCloud.value = set.cloud.texture;
    L.atmos.render(R, set.out);
    this.addPass.uniforms.uTex.value = set.bolt.texture;
    this.addPass.render(R, set.out);
  }

  captureEnv(pos, faces) {
    const R = this.renderer;
    const cam = new ViewCam();
    cam.aspect = 1;
    cam.near = 0.03;
    cam.pos = pos;
    for (const f of faces) {
      cam.basis(...CUBE_FACES[f]).compose([1, 1]);
      // the channel is drawn broad here so it stays resolved inside a lens a few dozen pixels wide
      this.drawScene(cam, this.envSet, { ao: false, shadows: false, boltMinPx: 4.5, boltBoost: 3.0, hotWiden: 1.4, cloudSteps: 20 });
      this.post.blit.uniforms.uTex.value = this.envSet.out.texture;
      this.post.blit.render(R, this.cube, f);
    }
  }

  /**
   * view: {pos, look, vfov, focus, aperture}; opts: {t, width, height,
   * outWidth, outHeight, samples, viewAt(dt), envFaces, quality, output}
   */
  render(view, opts) {
    const R = this.renderer;
    const { t, width, height, outWidth = width, outHeight = height, samples = 1, viewAt = null, output = null } = opts;
    this.resize(width, height);
    if (!output) this.setSize(outWidth, outHeight);
    const director = this.director;
    const map = director.map;
    const frameIndex = Math.round(t * 60);
    const state = director.frame(t, 0, true);
    this.bolt.set(director.inst, director.count);
    this.applyState(state, t);

    const makeCam = (v, jitter) => {
      const c = new ViewCam();
      c.pos = v.pos.slice();
      c.look = v.look.slice();
      c.vfov = v.vfov;
      c.aspect = width / height;
      c.near = 0.03;
      c.jitter = jitter;
      return c.update();
    };
    const mid = makeCam(view, [0, 0]);

    // what the drops look into
    const envPos = v3.add(mid.pos, v3.mul(mid.fwd, 0.25));
    this.captureEnv(envPos, opts.envFaces || [0, 1, 2, 3, 4, 5]);

    // the mirrored town for puddles and wet stone
    let refl = null;
    // from high up a mirror-flat street would read as a painted stripe: ease it out
    this.lighting.stat.uniforms.uReflK.value = 1 - smoothstep(20, 55, mid.pos[1]);
    if (mid.pos[1] > 0.05 && mid.pos[1] < 55) {
      this.drawScene(mid.mirror(), this.refl, { mirror: true, ao: false, shadows: false, boltMinPx: 0.8, cloudSteps: 18 });
      this.post.blit.uniforms.uTex.value = this.refl.out.texture;
      this.post.blit.render(R, this.reflMip);
      refl = this.reflMip.texture;
    }

    // sub-frames across a 180 degree shutter, each with its own sub-pixel offset
    R.setRenderTarget(this.accum);
    R.setClearColor(0x000000, 1);
    R.clear(true, false, false);
    let cam = mid;
    for (let s = 0; s < samples; s++) {
      // visit the middle of the shutter last so its depth serves the lens
      const order = samples === 1 ? 0 : (s + Math.floor(samples / 2) + 1) % samples;
      const u = samples === 1 ? 0 : (order + 0.5) / samples - 0.5;
      const dt = u * (0.5 / 60);
      const v = viewAt && samples > 1 ? viewAt(dt) : view;
      const k = samples === 1 ? (opts.jitterIndex || 0) : order + 1;
      const jitter = k ? [((halton(k, 2) - 0.5) * 2) / width, ((halton(k, 3) - 0.5) * 2) / height] : [0, 0];
      cam = makeCam(v, jitter);
      if (samples > 1) {
        const st = director.frame(t + dt, u, false);
        this.applyState(st, t + dt);
      }
      this.drawScene(cam, this.main, { refl, seed: frameIndex * 7 + order, drawCloud: true, cloudSteps: opts.cloudSteps || 28 });
      if (!opts.noGlass) this.glass.render(R, this.main.out, cam, { env: this.cube.texture, depth: this.main.g.depthTexture, width, height });
      this.post.copy.uniforms.uTex.value = this.main.out.texture;
      this.post.copy.uniforms.uWeight.value = 1 / samples;
      this.post.copy.render(R, this.accum);
    }

    const focal = height / (2 * cam.tan[1]);
    const lit = this.post.dof(R, this.accum, this.main.g.depthTexture, {
      focus: view.focus, aperture: view.aperture, near: cam.near, focal, width, height, seed: frameIndex,
    });

    // rain and splashes in front of it all
    const shutterS = Math.max(0, (map.tau(t + 1 / 240) - map.tau(t - 1 / 240)) * 1e-6);
    if (this.splash) {
      const sp = this.splash(t, state.us, mid.pos);
      this.water.setList(sp.n, sp.list);
      this.water.setCrowns(sp.nc, sp.crowns);
    }
    mid.jitter = [0, 0];
    this.water.render(R, lit, mid, {
      depth: this.main.g.depthTexture, env: this.cube.texture, width, height, focus: view.focus, aperture: view.aperture,
      shutterS, timeS: state.us * 1e-6, seed: frameIndex % 97, quality: opts.quality || 1,
      rainGlow: 0.055 * smoothstep(50.5, 53.5, t),
    });

    // the eye
    const E = director.adaptedLight(t);
    // dark adaptation after the stroke, so the quiet end can be read
    const dusk = 1 + 1.15 * smoothstep(48.5, 56.5, t);
    const exposure = (1.75 * dusk) / (1 + Math.pow(Math.max(0, E) / 5.5, 0.82));
    this.lastExposure = exposure;
    this.post.finish(R, lit, output, { exposure: exposure * (opts.exposureScale || 1), width, height, outWidth, outHeight, seed: frameIndex % 1024, grain: 0.022 });
    if (opts.debug) {
      this.debugPass ||= new Pass(DEBUG, { uTex: { value: null }, uMode: { value: 0 } });
      const d = this.debugPass.uniforms;
      const g = this.main.g;
      const pick = { albedo: [g.textures[0], 0], normal: [g.textures[1], 1], depth: [g.depthTexture, 2], lit: [this.main.lit.texture, 3], env: [this.reflMip.texture, 3] }[opts.debug];
      d.uTex.value = pick[0];
      d.uMode.value = pick[1];
      this.debugPass.render(R, null);
    }
    R.setRenderTarget(null);
    return { exposure, state };
  }
}
export { SKY, clamp };
