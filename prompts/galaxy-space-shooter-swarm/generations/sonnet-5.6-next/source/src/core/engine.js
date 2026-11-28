// ASCENDANT core engine - KERNEL v0 (written by the orchestrator). Owner: agent A (may extend; MUST keep this public API stable).
// WP-A additions (all additive): engine.factories, engine.sunLight/hemiLight, engine.post (+ .fx hooks), engine.setQuality(), engine.input, engine.perf (F3),
// engine.pipeline (HDR post stack, render/hdr.js). Full API summary: see the header of src/core/index.js. Manual exposure: engine.post.auto = false.
import * as THREE from 'three';
import { HDRPipeline, DEFAULTS as POST_DEFAULTS, BLOOM_DEFAULTS, QUALITY, applyLook } from '../render/hdr.js';
import { Input } from './input.js';
import { PerfOverlay } from './perf.js';
import { FrameGovernor } from './governor.js';
import { prewarm } from './prewarm.js';

/** HDR post stack on by default (validated). Set engine.post.enabled = false at runtime to fall back to the original ACES final pass below. */
const HDR_ENABLED = true;

/** Depth passes, rendered far -> near with the depth buffer cleared between. Each pass camera frustum-culls by its own near/far,
 *  so ordinary objects need NO configuration - just keep geometry bounding spheres correct and never set frustumCulled=false
 *  (except for sky-like objects, see LAYER_FAR_ONLY). */
export const PASSES = [
  { name: 'far', near: 3e5, far: 3e14 },
  { name: 'mid', near: 4e2, far: 4e5 },
  { name: 'near', near: 0.1, far: 6e2 },
];
/** Objects on this layer (obj.layers.set(LAYER_FAR_ONLY)) render ONLY in the far pass and may use frustumCulled=false (sky dome, stars, nebula). */
export const LAYER_FAR_ONLY = 1;

/** GLSL declarations for the shared uniforms. Prepend to any custom shader that wants them, and pass `...engine.shared` in `uniforms`. */
export const SHARED_GLSL = /* glsl */ `
uniform float uTime;        // simulation seconds
uniform vec3  uSunDirView;  // unit vector from the camera TOWARD the star, in VIEW space
uniform vec3  uSunColor;    // linear HDR irradiance of the star at the camera (a white Lambert surface facing the sun reads ~uSunColor)
`;

const FINAL_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FINAL_FS = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform float uExposure;
varying vec2 vUv;
vec3 aces(vec3 x) { const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec3 col = texture2D(tScene, vUv).rgb * uExposure;
  col = toSRGB(aces(col));
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

export class Engine {
  constructor({ canvas, width = 1280, height = 720, pixelRatio = 1 } = {}) {
    this.canvas = canvas || document.createElement('canvas');
    const renderer = (this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance',
    }));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    renderer.autoClear = false;
    renderer.info.autoReset = false;
    this.width = width; this.height = height; this.pixelRatio = pixelRatio;

    this.scene = new THREE.Scene(); // CAMERA-RELATIVE scene: local = universe - engine.origin
    this.fov = 60;
    this.passes = PASSES.map((p) => new THREE.PerspectiveCamera(this.fov, width / height, p.near, p.far));
    this.passes[0].layers.enable(LAYER_FAR_ONLY);
    this.camera = this.passes[2]; // near-pass camera; read aspect/fov/projectionMatrix from it. Never move it - set camPos/camQuat instead.

    // Authoritative camera pose in UNIVERSE space (doubles). Camera rig (agent F) writes these during update().
    this.camPos = new THREE.Vector3();
    this.camQuat = new THREE.Quaternion();
    this.origin = new THREE.Vector3(); // == camPos after update(); local scene coords are (universe - origin)
    this._invQ = new THREE.Quaternion();

    this.time = 0; this.dt = 0; this.frame = 0;
    // Star light at the camera. The star system (agent D2) sets these in sync().
    this.sunDirUniv = new THREE.Vector3(0, 0, -1);
    this.sunColor = new THREE.Vector3(3.0, 2.9, 2.7);
    this.shared = {
      uTime: { value: 0 },
      uSunDirView: { value: new THREE.Vector3(0, 0, -1) },
      uSunColor: { value: this.sunColor },
    };
    // Post settings (see render/hdr.js header for every field). exposure = manual value used when auto=false; auto = eye adaptation.
    this.post = { ...POST_DEFAULTS, bloom: { ...BLOOM_DEFAULTS, threshold: 0 } };
    this.look = 'game';                              // post look preset: 'game' | 'film' (setLook)
    this.quality = 'high'; this.qualityLevel = 1;   // 'ultra'|'high'|'medium' -> setQuality(); other WPs may scale density by qualityLevel (0..2)
    this.pipeline = null;                           // HDRPipeline (render/hdr.js), created below when enabled

    // ---- WP-A additions (additive; the public API above/below is unchanged) -------------------------------------------
    /** 0..1 hooks that other WPs write every frame and the HDR final pass consumes:
     *  warp = radial streak + chromatic, hit = red damage vignette, heat = re-entry haze, fade = fade to black. */
    this.post.fx = { warp: 0, hit: 0, heat: 0, fade: 0 };
    /** Body-part creators registered by the install* functions and called (with optional chaining) by World:
     *  planet, atmosphere, ocean, clouds, surface, farbody, gasgiant, rings, star, belt, sky  ->  (engine, desc) => { order?, update?, sync?, pending?, dispose } */
    this.factories = {};
    this._initLights();

    this.systems = [];
    this._listeners = new Map();
    this._raf = 0;
    this._sysSnap = []; this._sysDirty = true;      // cached snapshot of systems (rebuilt only when the list changes -> no per-frame allocation)
    this.input = new Input(this); this.addSystem(this.input, 0);   // engine.input: keyboard/mouse/gamepad action map (core/input.js)
    this.perf = new PerfOverlay(this);                              // F3 overlay (core/perf.js)
    this.captureMode = false;                                       // set true by deterministic capture: disables the frame-time governor
    this.governor = new FrameGovernor(this);                        // dynamic render scale for the rAF loop only (core/governor.js)
    this._makeTargets(width, height);
    this._makeFinalPass();
    if (HDR_ENABLED) this.pipeline = new HDRPipeline(this);
  }

  /** 'game' (default) | 'film': post look presets (LOOKS in render/hdr.js). 'film' = richer cinematic grade for the showcase video (more bloom/contrast/grain, teal-orange split, halation). Emits 'look'. */
  setLook(name) {
    if (!applyLook(this.post, name)) return this.look;
    this.look = name; this.emit('look', name);
    return name;
  }

  /** 'ultra' | 'high' | 'medium' - post stack detail (bloom levels, flares, god rays, FXAA steps, grain). Emits 'quality'. */
  setQuality(name) {
    if (!QUALITY[name]) return this.quality;
    this.quality = name; this.qualityLevel = QUALITY[name].level;
    if (this.pipeline) this.pipeline.setQuality(name);
    this.emit('quality', name);
    return name;
  }

  // ---- systems & events -------------------------------------------------------------------------------------------
  /** system: { order?:number, update?(dt,engine), sync?(engine), pending?():number, dispose?() }. Lower order runs first. */
  addSystem(sys, order) {
    if (order !== undefined) sys.order = order;
    if (sys.order === undefined) sys.order = 0;
    this.systems.push(sys);
    this.systems.sort((a, b) => a.order - b.order);
    this._sysDirty = true;
    return sys;
  }
  removeSystem(sys) { const i = this.systems.indexOf(sys); if (i >= 0) { this.systems.splice(i, 1); this._sysDirty = true; } }
  on(name, fn) { let a = this._listeners.get(name); if (!a) this._listeners.set(name, (a = [])); a.push(fn); return () => this.off(name, fn); }
  off(name, fn) { const a = this._listeners.get(name); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
  emit(name, payload) { const a = this._listeners.get(name); if (a) for (const f of a.slice()) f(payload); }
  /** Total outstanding async jobs (chunk generation, texture bakes...). Capture waits for this to reach 0. */
  pending() { let n = 0; for (const s of this.systems) if (s.pending) n += s.pending(); return n; }

  // ---- coordinates ------------------------------------------------------------------------------------------------
  /** universe position -> camera-relative local position (what you assign to mesh.position). */
  rel(univ, out = new THREE.Vector3()) { return out.copy(univ).sub(this.origin); }

  // ---- frame ------------------------------------------------------------------------------------------------------
  /** One deterministic frame. update(dt) -> pose final -> sync() -> render. dt may be 0 (systems must tolerate it). */
  step(dt = 1 / 60, render = true) {
    this.dt = dt; this.time += dt; this.frame++;
    if (dt > 0) this._lastPosDt = dt; // eye adaptation uses the last advancing dt (render() may follow dt=0 re-steps in stepAsync)
    this.shared.uTime.value = this.time;
    if (this._sysDirty) { this._sysSnap = this.systems.slice(); this._sysDirty = false; }
    const sys = this._sysSnap, perf = this.perf.visible ? this.perf : null;
    if (perf) perf.begin();
    for (let i = 0; i < sys.length; i++) {
      const s = sys[i];
      if (s.update) { if (perf) { const t = performance.now(); s.update(dt, this); perf.system(s, 'u', performance.now() - t); } else s.update(dt, this); }
    }
    this.origin.copy(this.camPos);
    this._applyPose();
    for (let i = 0; i < sys.length; i++) {
      const s = sys[i];
      if (s.sync) { if (perf) { const t = performance.now(); s.sync(this); perf.system(s, 's', performance.now() - t); } else s.sync(this); }
    }
    this._invQ.copy(this.camQuat).invert();
    this.shared.uSunDirView.value.copy(this.sunDirUniv).applyQuaternion(this._invQ);
    this._updateLights();
    if (render) this.render();
    if (perf) perf.end();
  }
  /** step() then wait until pending() == 0 (re-stepping with dt=0). Use for screenshots / capture. */
  async stepAsync(dt = 1 / 60) {
    this.step(dt, false);
    let guard = 0;
    while (this.pending() > 0 && guard++ < 1500) {
      await new Promise((r) => setTimeout(r, 2));
      this.step(0, false);
    }
    this.render();
  }
  start() {
    if (this._raf) return;
    let last = performance.now();
    const tick = (t) => {
      const raw = t - last, dt = Math.min(0.1, Math.max(0, raw / 1000)); last = t;
      const gov = this.governor;
      if (gov.active) gov.tick(raw);   // real-time only: never reached by engine.step()/stepAsync() (tests, capture)
      this.step(dt); this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }
  stop() { if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; }
  /** await engine.prewarm(scene?) after loading: async-compiles every material + the post stack and uploads textures (see core/prewarm.js). */
  prewarm(scene = this.scene) { return prewarm(this, scene); }

  resize(width, height, pixelRatio = this.pixelRatio) {
    this.width = width; this.height = height; this.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.hdr.setSize(Math.floor(width * pixelRatio), Math.floor(height * pixelRatio));
    for (const c of this.passes) { c.aspect = width / height; c.updateProjectionMatrix(); }
    if (this.pipeline) this.pipeline.setSize(this.hdr.width, this.hdr.height);
  }

  render() {
    const r = this.renderer, perf = this.perf.visible ? this.perf : null;
    if (perf) perf.gpuBegin();
    r.info.reset();
    this.scene.updateMatrixWorld(true);
    this.scene.matrixWorldAutoUpdate = false;
    if (this._shadowNow) r.shadowMap.needsUpdate = true;   // the 3 depth passes share ONE shadow map, rendered during the first r.render()
    r.setRenderTarget(this.hdr);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    for (let i = 0; i < this.passes.length; i++) {
      if (i > 0) r.clearDepth();
      if (perf) perf.gpuSeg(PASSES[i].name);
      r.render(this.scene, this.passes[i]);
    }
    this.scene.matrixWorldAutoUpdate = true;
    const ri = r.info.render;
    this._sceneInfo = { calls: ri.calls, triangles: ri.triangles, points: ri.points }; // scene only (post draws are reported as postCalls)
    if (perf) perf.gpuSeg('post');
    if (this.pipeline && this.post.enabled !== false) {
      this.pipeline.render();
    } else {
      this._final.uniforms.uExposure.value = this.post.exposure;
      r.setRenderTarget(null);
      r.render(this._finalScene, this._finalCam);
    }
    if (perf) perf.gpuEnd();
  }

  stats() {
    const i = this.renderer.info, s = this._sceneInfo || i.render;
    return { frame: this.frame, time: +this.time.toFixed(3), drawCalls: s.calls, triangles: s.triangles, points: s.points,
      postCalls: this.pipeline ? this.pipeline.postCalls : 0, geometries: i.memory.geometries, textures: i.memory.textures, systems: this.systems.length };
  }

  // ---- internals --------------------------------------------------------------------------------------------------
  // Lights for ordinary three.js materials (ship, props). three r170 lights are NOT pre-multiplied by PI, so intensity = PI makes a
  // white Lambert surface facing the star read ~ sunColor and light colours below are plain linear HDR radiance.
  //   engine.sunLight  : DirectionalLight, direction = engine.sunDirUniv (toward the star), colour = engine.sunColor. Written every frame by A.
  //   engine.hemiLight : HemisphereLight sky/ground ambient (colour = radiance a white Lambert surface receives; sky direction = hemiLight.position).
  //                      Starts in "auto" mode (cool deep-space fill scaled by the star's brightness). The moment any other module writes
  //                      hemiLight.color/groundColor (e.g. the atmosphere) A stops touching it - so just write it every frame, no flag needed.
  _initLights() {
    const sun = (this.sunLight = new THREE.DirectionalLight(0xffffff, Math.PI));
    sun.name = 'engine.sunLight';
    const sm = this.renderer.shadowMap; sm.enabled = true; sm.autoUpdate = false; sm.type = THREE.PCFSoftShadowMap;   // shadows exist only while sunLight.castShadow (a ship is present)
    sun.position.set(0, 0, -1);
    const hemi = (this.hemiLight = new THREE.HemisphereLight(0x000000, 0x000000, Math.PI));
    hemi.name = 'engine.hemiLight';
    hemi.position.set(0, 1, 0);
    this._hemi = { auto: true, r: 0, g: 0, b: 0, gr: 0, gg: 0, gb: 0 };
    this._hemiWrite(1);
    this.scene.add(sun, sun.target, hemi);
  }
  _hemiWrite(k) {
    const h = this.hemiLight, s = this._hemi;
    h.color.setRGB(0.05 * k, 0.07 * k, 0.12 * k);
    h.groundColor.setRGB(0.032 * k, 0.026 * k, 0.022 * k);
    s.r = h.color.r; s.g = h.color.g; s.b = h.color.b; s.gr = h.groundColor.r; s.gg = h.groundColor.g; s.gb = h.groundColor.b;
  }
  _updateLights() {
    const sun = this.sunLight, c = this.sunColor;
    // Sun SHADOWS follow the player ship (three.js standard materials only - terrain/props are custom shaders and never receive): an orthographic shadow frustum of +-1.15 x ship
    // radius around the ship's LOCAL (camera-relative) position, 2048 map, rendered once per frame. Only active while a ship model exists (engine.shadowFocus or engine.player.model).
    const sf = this.shadowFocus || (this.player && this.player.model), sg = sf && sf.group;
    if (sg && sf.radius > 0) {
      const R = sf.radius, sh = sun.shadow, sc = sh.camera;
      if (!sun.castShadow) { sun.castShadow = true; sh.mapSize.set(2048, 2048); sh.bias = -0.0004; sh.normalBias = 0.03; }
      if (this._shR !== R) { const hs = 1.15 * R; sc.left = -hs; sc.right = hs; sc.top = hs; sc.bottom = -hs; sc.near = 0.1; sc.far = R * 8; sc.updateProjectionMatrix(); this._shR = R; }
      sun.target.position.copy(sg.position);                                   // the light still points along -sunDirUniv: position - target = sunDir * 4R
      sun.position.copy(sg.position).addScaledVector(this.sunDirUniv, R * 4);
      this._shadowNow = true;
    } else {
      sun.position.copy(this.sunDirUniv); // scene origin == camera: the light sits toward the star, its target stays at the origin
      if (sun.castShadow) { sun.castShadow = false; sun.target.position.set(0, 0, 0); }
      this._shadowNow = false;
    }
    sun.color.setRGB(c.x, c.y, c.z);
    const tint = this._atmo && this._atmo.sunTint;           // WP-C: starlight lost to the atmosphere at the camera (red/orange sunsets on three.js-lit ships)
    if (tint) sun.color.setRGB(c.x * tint.x, c.y * tint.y, c.z * tint.z);
    sun.intensity = Math.PI;
    const h = this.hemiLight, s = this._hemi;
    if (s.auto) {
      const g = h.groundColor, k = h.color;
      if (k.r !== s.r || k.g !== s.g || k.b !== s.b || g.r !== s.gr || g.g !== s.gg || g.b !== s.gb) s.auto = false; // someone else drives it now
      else this._hemiWrite(Math.min(2, Math.max(0.02, (0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z) / 3)));
    }
  }
  _applyPose() {
    for (const c of this.passes) {
      c.position.set(0, 0, 0);
      c.quaternion.copy(this.camQuat);
      if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); }
      c.updateMatrixWorld(true);
    }
  }
  _makeTargets(w, h) {
    this.hdr = new THREE.WebGLRenderTarget(Math.floor(w * this.pixelRatio), Math.floor(h * this.pixelRatio), {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.LinearSRGBColorSpace,
      depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 0,
    });
  }
  _makeFinalPass() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this._final = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: this.hdr.texture }, uExposure: { value: 1 } },
      vertexShader: FINAL_VS, fragmentShader: FINAL_FS, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const quad = new THREE.Mesh(g, this._final);
    quad.frustumCulled = false;
    this._finalScene = new THREE.Scene();
    this._finalScene.add(quad);
    this._finalCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
}
