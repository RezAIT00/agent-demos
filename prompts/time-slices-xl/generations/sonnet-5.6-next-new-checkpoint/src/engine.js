// ───────────────────────────────────────────────────────────────────────────
// The engine: ten slice containers, visibility / LOD culling per pass, near
// shadow cascades over baked per-slice shadows, environment and planar
// reflections, and the order in which a frame is put together.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { SLICES, SLICE_M, SLICE_INV, SLICE_CENTER, R_SLICE, THICK, STEP, SUN_DIR, toWorld, CLOUD_TOP } from './config.js';
import { G, SU, ctx, depthVariant, makeShadowTarget, setOrtho, setPerspective, shadowMatrixFor, initUniforms } from './gfx.js';
import { makeNoiseTextures, makeCloudVolume, makeLeafAtlas } from './textures.js';
import { Ground, GM } from './ground.js';
import { Terrain } from './terrain.js';
import { CutFace } from './cutface.js';
import { MB } from './mesh.js';
import { archMaterials, SHARED_MAT_UNIFORMS } from './mats.js';
import { Particles } from './particles.js';
import { WaterBodies, buildWaterfall, fallPath } from './water.js';
import { PathSet } from './paths.js';
import { makeSky, updateSky } from './sky.js';
import { Pipeline } from './post.js';
import { InstanceSet } from './instances.js';
import { rng, clamp, smoothstep, lerp } from './util.js';
import { buildAtlas } from './atlas.js';
import { buildMarker } from './markers.js';
import { buildCreatures } from './rigs.js';
import { Flora } from './flora.js';
import { dressBluff } from './eras/common.js';

export const PASS = { MAIN: 1, SHADOW: 2, REFL: 4, BAKE: 8 };

const _box = new THREE.Box3();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();

function farthest(box, p) {
  const dx = Math.max(Math.abs(p.x - box.min.x), Math.abs(p.x - box.max.x));
  const dy = Math.max(Math.abs(p.y - box.min.y), Math.abs(p.y - box.max.y));
  const dz = Math.max(Math.abs(p.z - box.min.z), Math.abs(p.z - box.max.z));
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export class Slice {
  constructor(i) {
    this.i = i;
    this.rand = rng(7000 + i * 131);
    this.group = new THREE.Group();
    this.trans = new THREE.Group();
    for (const g of [this.group, this.trans]) {
      g.matrixAutoUpdate = false;
      g.matrix.copy(SLICE_M[i]);
      g.matrixWorldNeedsUpdate = true;
    }
    this.camLocal = { value: new THREE.Vector3() };
    this.items = [];
    this.sets = [];
    this.animators = [];
    this.lights = [];      // static pools painted into the light map
    this.points = [];      // candidates for the dynamic point lights
    this.boats = [];       // fn(t) → {x, z, heading, strength}
    this.box = new THREE.Box3(new THREE.Vector3(-1120, -950, -1120), new THREE.Vector3(1120, 700, 1120));
    this.mb = new MB(192);
    this.mb.under = (x, z) => (this.ground ? this.ground.height(x, z) : 1e9);
    this.particles = new Particles(i, 5);
    this.glints = new Particles(i, 11);
    this.paths = new PathSet();
    this.frustum = new THREE.Frustum();
  }
  get mats() {
    return archMaterials(this.i, 'static', { camLocal: this.camLocal });
  }
  // register a mesh for per-pass culling
  add(mesh, { box = null, min = 0, max = Infinity, cast = true, refl = true, bake = true, trans = false } = {}) {
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    if (!box) {
      mesh.geometry.computeBoundingBox();
      box = mesh.geometry.boundingBox;
    }
    let passes = PASS.MAIN;
    if (cast && !trans) passes |= PASS.SHADOW;
    if (refl) passes |= PASS.REFL;
    if (bake && !trans) passes |= PASS.BAKE;
    const item = { mesh, box, min, max, passes, mat: mesh.material, depth: null };
    this.items.push(item);
    if (!mesh.parent) (trans ? this.trans : this.group).add(mesh);
    return item;
  }
  addBuilt(meshes, opts = {}) {
    for (const m of meshes) {
      const u = m.userData;
      const small = u.layer >= 2;
      this.add(m, {
        box: u.box,
        max: u.range > 0 ? u.range : Infinity,
        cast: opts.cast ?? u.layer < 3,
        refl: opts.refl ?? u.layer < 3,
        bake: opts.bake ?? !small,
        trans: opts.trans,
      });
    }
    return meshes;
  }
  // flush a builder into meshes
  flush(mb = this.mb, materials = this.mats, opts = {}) {
    const target = opts.trans ? this.trans : this.group;
    return this.addBuilt(mb.build(materials, target), opts);
  }
  instances(def) {
    const set = new InstanceSet(this, def);
    this.sets.push(set);
    return set;
  }
  animate(fn) {
    this.animators.push(fn);
  }
  // a pool of lamp / fire light painted on the ground and walls (slice local)
  light(x, z, r, color, intensity = 1, flicker = 0) {
    this.lights.push({ x, z, r, color: new THREE.Color(color), intensity, flicker });
  }
  // a true point light, chosen when the camera is near
  point(x, y, z, r, color, intensity = 1, flicker = 0) {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    this.points.push({ p: new THREE.Vector3(x, y, z), r, c, flicker, world: toWorld(this.i, x, y, z) });
  }

  cull(pass, frustumWorld, viewLocal) {
    const f = this.frustum;
    for (let k = 0; k < 6; k++) f.planes[k].copy(frustumWorld.planes[k]).applyMatrix4(SLICE_INV[this.i]);
    for (const it of this.items) {
      let vis = (it.passes & pass) !== 0 && f.intersectsBox(it.box);
      if (vis && it.instanced && it.instanced.instanceCount === 0) vis = false;
      if (vis && pass !== PASS.BAKE) {
        if (it.max !== Infinity && it.box.distanceToPoint(viewLocal) > it.max) vis = false;
        else if (it.min > 0 && farthest(it.box, viewLocal) < it.min) vis = false;
      } else if (vis && pass === PASS.BAKE) {
        vis = it.bakeOnly !== false;
      }
      it.mesh.visible = vis;
    }
    return f;
  }
  useDepth(on) {
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      if (on) {
        if (!it.depth) it.depth = depthVariant(it.mat);
        it.mesh.material = it.depth;
      } else it.mesh.material = it.mat;
    }
  }
}

function makeLightMap(lights) {
  const N = 1024;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'lighter';
    g.setTransform(N / 2048, 0, 0, N / 2048, N / 2, N / 2);
    return g;
  };
  const g = mk();
  const f = mk();
  const enc = (v) => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255);
  for (const l of lights) {
    const c = l.color;
    const k = l.intensity;
    const gr = g.createRadialGradient(l.x, l.z, 0, l.x, l.z, l.r);
    const col = `rgb(${enc(c.r * k)},${enc(c.g * k)},${enc(c.b * k)})`;
    gr.addColorStop(0, col);
    gr.addColorStop(0.35, `rgb(${enc(c.r * k * 0.45)},${enc(c.g * k * 0.45)},${enc(c.b * k * 0.45)})`);
    gr.addColorStop(1, '#000');
    g.fillStyle = gr;
    g.fillRect(l.x - l.r, l.z - l.r, l.r * 2, l.r * 2);
    if (l.flicker > 0) {
      const fr = f.createRadialGradient(l.x, l.z, 0, l.x, l.z, l.r);
      const v = Math.round(l.flicker * 255);
      fr.addColorStop(0, `rgb(${v},${v},${v})`);
      fr.addColorStop(1, '#000');
      f.fillStyle = fr;
      f.fillRect(l.x - l.r, l.z - l.r, l.r * 2, l.r * 2);
    }
  }
  const a = g.getImageData(0, 0, N, N).data;
  const b = f.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N * 4);
  for (let p = 0; p < N * N; p++) {
    out[p * 4] = a[p * 4];
    out[p * 4 + 1] = a[p * 4 + 1];
    out[p * 4 + 2] = a[p * 4 + 2];
    out[p * 4 + 3] = b[p * 4];
  }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// ──────────────────────────────────────────────────────────────────────────
export class World {
  constructor(renderer, eras, { width = 1920, height = 1080 } = {}) {
    this.renderer = renderer;
    this.eras = eras;
    this.size = { width, height };
    this.opaque = new THREE.Scene();
    this.transScene = new THREE.Scene();
    // matrices are computed once after building; only moving groups are redone per frame
    for (const s of [this.opaque, this.transScene]) s.matrixAutoUpdate = s.matrixWorldAutoUpdate = false;
    this.dynamic = [];
    this.slices = [];
    this.falls = [];
    this.worldItems = [];
    this.stats = {};
  }

  async build(progress = () => {}) {
    const renderer = this.renderer;
    const tick = async (f, label) => {
      progress(f, label);
      await new Promise((r) => setTimeout(r, 0));
    };
    const t0 = performance.now();
    await tick(0.02, 'weaving noise');
    const noise = makeNoiseTextures();
    const volume = makeCloudVolume();
    initUniforms(noise);
    this.leafAtlas = makeLeafAtlas(renderer);
    SHARED_MAT_UNIFORMS.uAtlas.value = buildAtlas(renderer);
    this.sky = makeSky();
    this.opaque.add(this.sky);
    this.pipeline = new Pipeline(this.size.width, this.size.height, volume, { samples: 4 });
    this.stats.shared = performance.now() - t0;

    this.near = [makeShadowTarget(2048), makeShadowTarget(2048)];
    // allocate them before anything samples them
    for (const t of this.near) {
      renderer.setRenderTarget(t);
      renderer.clear(true, true, false);
    }
    renderer.setRenderTarget(null);
    G.uShadowNear0.value = this.near[0].depthTexture;
    G.uShadowNear1.value = this.near[1].depthTexture;

    const n = this.eras.length;
    for (let i = 0; i < SLICES; i++) {
      const era = this.eras[i];
      await tick(0.05 + (i / SLICES) * 0.7, era.label || `slice ${i}`);
      const t1 = performance.now();
      this.buildSlice(i, era);
      this.stats[`slice${i}`] = performance.now() - t1;
      // hand this slice's shaders to the driver now, so they compile while the next one is built
      this.precompile(this.slices[i]);
    }

    await tick(0.78, 'falling water');
    for (let i = 0; i < SLICES; i++) {
      const w = buildWaterfall(i, this.eras[i].fallTint);
      for (const mesh of [w.mesh, w.particles]) {
        mesh.frustumCulled = false;
        this.transScene.add(mesh);
      }
      const box = new THREE.Box3().setFromPoints([w.path.lip, w.path.land]).expandByScalar(140);
      this.falls.push({ meshes: [w.mesh, w.particles], box });
    }
    this.pipeline.cloudMat.uniforms.uFallLand.value.copy(fallPath(0).land);

    // reflection target
    this.reflect = new THREE.WebGLRenderTarget(this.size.width >> 1, this.size.height >> 1, { type: THREE.HalfFloatType, depthBuffer: true });
    this.reflectCam = new THREE.PerspectiveCamera();
    this.shadowCam = new THREE.OrthographicCamera();
    this.opaque.updateMatrixWorld(true);
    this.transScene.updateMatrixWorld(true);
    const findMoving = (o) => {
      for (const c of o.children) {
        if (c.matrixAutoUpdate) this.dynamic.push(c);
        else findMoving(c);
      }
    };
    findMoving(this.opaque);
    findMoving(this.transScene);

    await tick(0.82, 'compiling shaders');
    let tq = performance.now();
    await this.compile();
    this.prof.compile = performance.now() - tq;
    await tick(0.9, 'casting long shadows');
    tq = performance.now();
    this.bakeShadows();
    this.prof.shadows = performance.now() - tq;
    await tick(0.95, 'catching reflections');
    tq = performance.now();
    this.bakeEnv();
    this.prof.env = performance.now() - tq;
    this.stats.total = performance.now() - t0;
    await tick(1, 'ready');
  }

  buildSlice(i, era) {
    const prof = (this.prof ||= {});
    let tp = performance.now();
    const mark = (k) => { const n = performance.now(); prof[k] = (prof[k] || 0) + n - tp; tp = n; };
    const S = new Slice(i);
    this.slices[i] = S;
    this.opaque.add(S.group);
    this.transScene.add(S.trans);
    const ground = new Ground(i, { baseMat: era.baseMat ?? GM.GRASS });
    S.ground = ground;
    S.leafAtlas = this.leafAtlas;
    S.world = this;
    S.flora = new Flora(S);
    mark('groundBase');
    if (era.shape) era.shape(S);
    mark('shape');
    ground.buildTextures();
    mark('groundTex');
    SU[i].uHeightMap.value = ground.tex.height;
    if (era.haze) SU[i].uHaze.value.set(...era.haze);

    S.terrain = new Terrain(i, ground, S.group, era.terrain || {});
    mark('terrain');
    S.cut = new CutFace(i, ground, S.group);
    mark('cutface');
    S.addBuilt(S.cut.meshes, { cast: false });
    S.addBuilt(S.cut.rocks, { cast: false, refl: false });
    S.addBuilt(S.cut.hang, { cast: false, refl: false });
    S.add(S.cut.under, { cast: false, refl: false });

    S.water = new WaterBodies(i, era.water || 'clear', era.waterOpts || {});
    S.water.river().plunge();
    mark('water');
    buildMarker(S, i);
    mark('marker');
    if (era.build) era.build(S);
    mark('era');
    dressBluff(S, era.terrain?.rockTint, era.cliffVeg);
    mark('bluff');
    S.water.build(S.trans);
    S.add(S.water.mesh, { trans: true, refl: false });

    S.flush();
    buildCreatures(S);
    for (const set of S.sets) set.build();
    if (S.paths.paths.length) S.paths.build();
    for (const p of [S.particles, S.glints]) {
      const m = p.build('era-particles', S.paths.tex);
      if (m) S.add(m, { trans: true, refl: false, box: S.box });
    }
    mark('flush');
    SU[i].uLightMap.value = makeLightMap(S.lights);
    mark('lightmap');
  }

  precompile(S) {
    const r = this.renderer;
    const cam = new THREE.PerspectiveCamera();
    setPerspective(cam, 50, 16 / 9, 0.5);
    r.setRenderTarget(this.pipeline.scene);
    r.compile(S.group, cam, this.opaque);
    r.compile(S.trans, cam, this.transScene);
    for (const it of S.items) if (it.passes & PASS.SHADOW) it.mesh.material = it.depth ||= depthVariant(it.mat);
    for (const lv of S.terrain.levels) lv.mesh.material = depthVariant(lv.mat);
    r.setRenderTarget(this.near[0]);
    r.compile(S.group, cam, this.opaque);
    for (const it of S.items) it.mesh.material = it.mat;
    for (const lv of S.terrain.levels) lv.mesh.material = lv.mat;
    r.setRenderTarget(null);
  }

  async compile() {
    const r = this.renderer;
    const cam = new THREE.PerspectiveCamera();
    setPerspective(cam, 50, 16 / 9, 0.5);
    r.setRenderTarget(this.pipeline.scene);
    await Promise.all([r.compileAsync(this.opaque, cam), r.compileAsync(this.transScene, cam)]);
    // depth twins used by shadow passes
    for (const S of this.slices) {
      for (const it of S.items) if (it.passes & PASS.SHADOW) it.mesh.material = it.depth = depthVariant(it.mat);
      for (const lv of S.terrain.levels) lv.mesh.material = depthVariant(lv.mat);
    }
    r.setRenderTarget(this.near[0]);
    await r.compileAsync(this.opaque, cam);
    for (const S of this.slices) {
      for (const it of S.items) it.mesh.material = it.mat;
      for (const lv of S.terrain.levels) lv.mesh.material = lv.mat;
    }
    r.setRenderTarget(null);
  }

  // render depth of the given slices through the current shadow camera
  shadowPass(target, slices, pass, viewLocalFor, terrainMin = 0) {
    const r = this.renderer;
    const cam = this.shadowCam;
    const frustum = new THREE.Frustum().setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const S of this.slices) S.group.visible = false;
    this.sky.visible = false;
    for (const S of slices) {
      S.group.visible = true;
      const view = viewLocalFor(S);
      const f = S.cull(pass, frustum, view);
      S.useDepth(true);
      S.terrain.update(view, f, 1, terrainMin);
      for (const lv of S.terrain.levels) lv.mesh.material = depthVariant(lv.mat);
      S.cut.update(view, f, true);
      for (const s of S.cut.sectors) s.hi.visible = s.lo.visible = false;
    }
    r.setRenderTarget(target);
    r.clear(true, true, false);
    r.render(this.opaque, cam);
    for (const S of slices) {
      S.useDepth(false);
      for (const lv of S.terrain.levels) lv.mesh.material = lv.mat;
    }
    this.sky.visible = true;
  }

  aimShadow(center, halfW, halfH, depth) {
    const cam = this.shadowCam;
    cam.position.copy(center).addScaledVector(SUN_DIR, depth * 0.5);
    cam.up.set(0, 1, 0);
    cam.lookAt(center);
    cam.updateMatrixWorld(true);
    setOrtho(cam, halfW, halfH, 1, depth);
  }

  bakeShadows() {
    G.uBake.value = 1;
    G.uFocusSlice.value = -5;
    G.uClipY.value = -1e9;
    const view = new THREE.Matrix4();
    // light-space basis
    const fwd = SUN_DIR.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    for (let i = 0; i < this.slices.length; i++) {
      const S = this.slices[i];
      let hi = 260;
      for (const it of S.items) if (it.passes & PASS.SHADOW) hi = Math.max(hi, Math.min(it.box.max.y, 700));
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const c = SLICE_CENTER[i];
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        for (const h of [-14, a % 2 ? 230 : hi]) {
          const rad = h === hi ? 620 : R_SLICE + 10;
          _v.set(Math.cos(ang) * rad, h, Math.sin(ang) * rad).applyMatrix4(SLICE_M[i]).sub(c);
          const u = _v.dot(right);
          const w = _v.dot(up);
          x0 = Math.min(x0, u);
          x1 = Math.max(x1, u);
          y0 = Math.min(y0, w);
          y1 = Math.max(y1, w);
        }
      }
      const center = c.clone().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
      this.aimShadow(center, (x1 - x0) / 2, (y1 - y0) / 2, 9000);
      const target = makeShadowTarget(3072);
      const eye = new THREE.Vector3(0, 500, 0);
      this.shadowPass(target, [S], PASS.BAKE, () => {
        S.camLocal.value.copy(eye);
        return eye;
      }, 2);
      SU[i].uShadowSlice.value = target.depthTexture;
      shadowMatrixFor(this.shadowCam, SU[i].uShadowMatSlice.value);
    }
    G.uBake.value = 0;
    this.renderer.setRenderTarget(null);
  }

  bakeEnv() {
    const r = this.renderer;
    const size = 128;
    const dirs = [
      [[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]],
      [[0, 1, 0], [0, 0, -1]], [[0, -1, 0], [0, 0, 1]],
      [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]],
    ];
    const cam = new THREE.PerspectiveCamera();
    G.uBake.value = 1;
    G.uFocusSlice.value = -5;
    G.uTime.value = 0;
    const targets = [];
    for (let i = 0; i < this.slices.length; i++) {
      const S = this.slices[i];
      const eyeL = this.eras[i].envAt ? new THREE.Vector3(...this.eras[i].envAt) : new THREE.Vector3(0, 60, 250);
      const eye = eyeL.clone().applyMatrix4(SLICE_M[i]);
      const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      for (const T of this.slices) T.group.visible = T === S;
      S.camLocal.value.copy(eyeL);
      G.uViewPos.value.copy(eye);
      for (let face = 0; face < 6; face++) {
        const [d, u] = dirs[face];
        cam.position.copy(eye);
        cam.up.set(...u);
        cam.lookAt(eye.x + d[0], eye.y + d[1], eye.z + d[2]);
        cam.updateMatrixWorld(true);
        setPerspective(cam, -90, 1, 1);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        const f = S.cull(PASS.BAKE, frustum, eyeL);
        S.terrain.update(eyeL, f, 1, 2);
        S.cut.update(eyeL, f, true);
        updateSky(this.sky, cam);
        r.setRenderTarget(rt, face);
        r.clear(true, true, false);
        r.render(this.opaque, cam);
      }
      targets.push(rt);
    }
    // assign afterwards: a cube must not be sampled while it is being drawn
    for (let i = 0; i < targets.length; i++) SU[i].uEnvMap.value = targets[i].texture;
    G.uBake.value = 0;
    r.setRenderTarget(null);
  }

  focusSlice(camPos) {
    let best = -5;
    let bd = 1e9;
    for (let i = 0; i < SLICES; i++) {
      _v.copy(camPos).applyMatrix4(SLICE_INV[i]);
      const radial = Math.max(0, Math.hypot(_v.x, _v.z) - R_SLICE);
      const dy = _v.y > 0 ? Math.max(0, _v.y - 120) : -_v.y * 1.5;
      const d = Math.hypot(radial, dy);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return bd < 700 ? best : -5;
  }

  nearShadows(camera, camPos, focus) {
    if (focus < 0) {
      G.uShadowMat0.value.makeScale(0, 0, 0);
      G.uShadowMat1.value.makeScale(0, 0, 0);
      return;
    }
    const S = this.slices[focus];
    const fwd = _v2.set(0, 0, -1).transformDirection(camera.matrixWorld);
    const local = _v.copy(camPos).applyMatrix4(SLICE_INV[focus]);
    const gy = Math.max(S.ground.height(local.x, local.z), 0);
    const h = Math.max(local.y - gy, 1);
    // distance at which the view ray meets the ground
    let dist = fwd.y < -0.02 ? h / -fwd.y : 1e4;
    const flat = new THREE.Vector3(fwd.x, 0, fwd.z);
    if (flat.lengthSq() < 1e-6) flat.set(1, 0, 0);
    flat.normalize();
    const lsF = SUN_DIR.clone().negate();
    const lsR = new THREE.Vector3().crossVectors(lsF, new THREE.Vector3(0, 1, 0)).normalize();
    const lsU = new THREE.Vector3().crossVectors(lsR, lsF).normalize();
    const cascade = (radius, ahead, target, matrix) => {
      const d = Math.min(Math.max(dist * 0.9, radius * 0.55), ahead);
      const c = camPos.clone().addScaledVector(flat, d * Math.max(0.25, Math.hypot(fwd.x, fwd.z)));
      // put the centre at ground height
      const cl = c.clone().applyMatrix4(SLICE_INV[focus]);
      cl.y = Math.max(S.ground.height(cl.x, cl.z), 0) + Math.min(h * 0.3, radius * 0.4);
      c.copy(cl).applyMatrix4(SLICE_M[focus]);
      const texel = (radius * 2) / 2048;
      const pr = c.dot(lsR), pu = c.dot(lsU);
      c.addScaledVector(lsR, Math.floor(pr / texel) * texel - pr).addScaledVector(lsU, Math.floor(pu / texel) * texel - pu);
      this.aimShadow(c, radius, radius, 3000);
      this.shadowPass(target, [S], PASS.SHADOW, () => S.camLocal.value, 0);
      shadowMatrixFor(this.shadowCam, matrix);
    };
    cascade(42, 36, this.near[0], G.uShadowMat0.value);
    cascade(230, 190, this.near[1], G.uShadowMat1.value);
  }

  updatePointLights(camPos, focus, t) {
    const pos = G.uPointPos.value;
    const col = G.uPointCol.value;
    for (let k = 0; k < 8; k++) pos[k].set(0, 0, 0, 0);
    if (focus < 0) return;
    const S = this.slices[focus];
    const list = S.points.map((p) => ({ p, d: Math.max(0, p.world.distanceTo(camPos) - p.r) })).sort((a, b) => a.d - b.d);
    // fade out continuously toward the distance of the first light that does not fit
    const edge = list.length > 8 ? list[8].d : 1e9;
    for (let k = 0; k < Math.min(8, list.length); k++) {
      const { p, d } = list[k];
      let w = edge < 1e9 ? clamp((edge - d) / Math.max(edge * 0.25, 1), 0, 1) : 1;
      w *= 1 - smoothstep(500, 800, d);
      if (p.flicker) w *= 1 - p.flicker * 0.35 * (0.5 + 0.5 * Math.sin(t * 11.3 + p.p.x) * Math.sin(t * 17.9 + p.p.z));
      pos[k].set(p.world.x, p.world.y, p.world.z, p.r);
      col[k].set(p.c.r * w, p.c.g * w, p.c.b * w);
    }
  }

  reflection(camera, camPos, focus) {
    G.uReflectWeight.value = 0;
    if (focus < 0) return;
    const planeY = focus * STEP;
    const h = camPos.y - planeY;
    if (h <= 0.2 || h > 420) return;
    const S = this.slices[focus];
    const cam = this.reflectCam;
    const fwd = _v.set(0, 0, -1).transformDirection(camera.matrixWorld).clone();
    const up = _v2.set(0, 1, 0).transformDirection(camera.matrixWorld).clone();
    cam.position.set(camPos.x, planeY - h, camPos.z);
    fwd.y *= -1;
    up.y *= -1;
    cam.up.copy(up);
    cam.lookAt(cam.position.clone().add(fwd));
    cam.updateMatrixWorld(true);
    cam.projectionMatrix.copy(camera.projectionMatrix);
    cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const T of this.slices) T.group.visible = T === S;
    const view = S.camLocal.value;
    const f = S.cull(PASS.REFL, frustum, view);
    S.terrain.update(view, f, 1.6, 1);
    S.cut.update(view, f, true);
    updateSky(this.sky, cam);
    G.uClipY.value = planeY - 0.12;
    G.uResolution.value.set(this.reflect.width, this.reflect.height);
    const r = this.renderer;
    r.setRenderTarget(this.reflect);
    r.clear(true, true, false);
    r.render(this.opaque, cam);
    G.uClipY.value = -1e9;
    G.uResolution.value.set(this.pipeline.width, this.pipeline.height);
    G.uReflection.value = this.reflect.texture;
    G.uReflectionMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    G.uReflectY.value = planeY;
    G.uReflectWeight.value = 1 - smoothstep(260, 420, h);
  }

  setSize(w, h) {
    this.size.width = w;
    this.size.height = h;
    this.pipeline.setSize(w, h);
    this.reflect.setSize(w >> 1, h >> 1);
  }

  // pose everything that is animated on the CPU for time t
  animate(t, camPos) {
    G.uTime.value = t;
    for (const S of this.slices) {
      S.camLocal.value.copy(camPos).applyMatrix4(SLICE_INV[S.i]);
      for (const fn of S.animators) fn(t, S.camLocal.value);
      const b = S.water.material.uniforms.uBoats.value;
      for (let k = 0; k < 12; k++) {
        const boat = S.boats[k];
        if (boat) {
          const s = boat(t);
          b[k].set(s.x, s.z, s.heading, s.strength);
        } else b[k].w = 0;
      }
    }
    for (const o of this.dynamic) o.updateMatrixWorld(true);
  }

  // let every instanced set pick what it needs for this viewpoint
  packInstances(camera, camPos) {
    const e = camera.projectionMatrix.elements;
    const tx = 1 / e[0], ty = 1 / e[5];
    for (const S of this.slices) {
      if (!S.sets.length) continue;
      const inv = SLICE_INV[S.i];
      const f = _v.set(0, 0, -1).transformDirection(camera.matrixWorld).transformDirection(inv);
      let fx = f.x, fz = f.z;
      const l = Math.hypot(fx, fz);
      let half = 4;
      if (l > 0.12) {
        fx /= l;
        fz /= l;
        half = 0;
        for (let k = 0; k < 4; k++) {
          const c = _v2.set(k & 1 ? tx : -tx, k & 2 ? ty : -ty, -1).transformDirection(camera.matrixWorld).transformDirection(inv);
          const cl = Math.hypot(c.x, c.z);
          if (cl < 1e-3 || c.x * f.x + c.z * f.z < -0.2 * cl * l) {
            half = 4;
            break;
          }
          half = Math.max(half, Math.acos(clamp((c.x * fx + c.z * fz) / cl, -1, 1)));
        }
        half += 0.14;
      }
      for (const set of S.sets) set.update(S.camLocal.value, fx, fz, half);
    }
  }

  // camera must have its world matrix and projection set
  render(camera, { t = 0, output = null, motion = 0, reproj = null, exposure = 1, fade = 1 } = {}) {
    const r = this.renderer;
    r.info.reset();
    const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    this.animate(t, camPos);
    G.uViewPos.value.copy(camPos);
    G.uCamRight.value.set(1, 0, 0).transformDirection(camera.matrixWorld);
    G.uCamUp.value.set(0, 1, 0).transformDirection(camera.matrixWorld);
    G.uNear.value = camera.near;
    G.uPixelScale.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.pipeline.height;
    const focus = this.focusSlice(camPos);
    G.uFocusSlice.value = focus;
    this.updatePointLights(camPos, focus, t);

    this.packInstances(camera, camPos);
    this.nearShadows(camera, camPos, focus);
    this.stats.cShadow = r.info.render.calls;
    this.stats.tShadow = r.info.render.triangles;
    this.reflection(camera, camPos, focus);
    this.stats.cRefl = r.info.render.calls - this.stats.cShadow;
    this.stats.tRefl = r.info.render.triangles - this.stats.tShadow;

    // visibility for the main view
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.visibleSlices = 0;
    for (const S of this.slices) {
      _box.copy(S.box).applyMatrix4(SLICE_M[S.i]);
      const vis = frustum.intersectsBox(_box);
      S.group.visible = S.trans.visible = vis;
      if (!vis) continue;
      this.visibleSlices++;
      const view = S.camLocal.value;
      const f = S.cull(PASS.MAIN, frustum, view);
      S.terrain.update(view, f, 1, 0);
      S.cut.update(view, f, _v.copy(camPos).distanceTo(SLICE_CENTER[S.i]) > 3200);
    }
    for (const w of this.falls) {
      const vis = frustum.intersectsBox(w.box);
      for (const m of w.meshes) m.visible = vis;
    }
    updateSky(this.sky, camera);
    this.pipeline.setCamera(camera);

    r.setRenderTarget(this.pipeline.scene);
    r.clear(true, true, false);
    r.render(this.opaque, camera);
    this.stats.calls = r.info.render.calls;
    this.stats.tris = r.info.render.triangles;
    this.pipeline.resolveCopy();
    this.pipeline.applyAO();
    this.pipeline.clouds();
    this.pipeline.resolveCopy();
    r.setRenderTarget(this.pipeline.scene);
    r.render(this.transScene, camera);
    this.stats.allCalls = r.info.render.calls;

    const pm = reproj || _m.identity();
    this.pipeline.finish({ reproj: pm, motion: reproj ? motion : 0, frame: Math.round(t * 30), exposure, output, fade });
    r.setRenderTarget(null);
    this.focus = focus;
  }
}
