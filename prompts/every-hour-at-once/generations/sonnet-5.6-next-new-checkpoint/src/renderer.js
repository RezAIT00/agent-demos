// Deferred renderer: per-wedge sun and moon, per-wedge shadows, thousands of lamps that never
// cross a gap, sky that follows the camera, cloud sea, reflections and the final grade.
import * as THREE from 'three';
import { makeNoise2D, makeNoise3D } from './noisetex.js';
import { SKY_W, SKY_H } from './atmosphere.js';
import { thetaOf, breathe, officeFraction } from './hours.js';
import { FSQ_VS, SSAO_FS, SSAO_BLUR_FS, LIGHT_FS, LAMP_VS, LAMP_FS, GLOW_VS, GLOW_FS } from './glsl/deferred.js';
import { CLOUDS_FS, SKY_FS } from './glsl/sky.js';
import { SSR_FS, ATMOS_FS, BLOOM_DOWN_FS, BLOOM_UP_FS, TONEMAP_FS, FXAA_FS, PRESENT_FS } from './glsl/post.js';
import { clamp, lerp, smooth, D2R } from './math.js';
import { wedgeAt, worldToLocal, groundHeight, localToWorld, bottomY } from './layout.js';

let NEAR_RES = 4096;
const FAR_TILE = 2048;
const WD_COLS = 16;

export class Pipeline {
  constructor(canvas, hours, globals, quality) {
    NEAR_RES = quality.nearRes || 4096;
    this.hours = hours;
    this.g = globals;
    this.q = quality;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true, stencil: false, depth: false, preserveDrawingBuffer: !!quality.preserve });
    r.setPixelRatio(1);
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    this.r = r;
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.fsMesh = new THREE.Mesh(tri);
    this.fsMesh.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.fsMesh);

    this.noise2 = makeNoise2D(512);
    this.noise3 = makeNoise3D(48);
    globals.uNoise.value = this.noise2;

    this.wdData = new Float32Array(WD_COLS * 24 * 4);
    this.wd = new THREE.DataTexture(this.wdData, WD_COLS, 24, THREE.RGBAFormat, THREE.FloatType);
    this.wd.needsUpdate = true;
    globals.uWD.value = this.wd;

    const sky = new Float32Array(SKY_W * SKY_H * 24 * 4);
    for (let k = 0; k < 24; k++) {
      const t = hours[k].table;
      for (let i = 0; i < SKY_W * SKY_H; i++) {
        const o = (k * SKY_W * SKY_H + i) * 4;
        sky[o] = t[i * 3]; sky[o + 1] = t[i * 3 + 1]; sky[o + 2] = t[i * 3 + 2]; sky[o + 3] = 1;
      }
    }
    const half = new Uint16Array(sky.length);
    for (let i = 0; i < sky.length; i++) half[i] = THREE.DataUtils.toHalfFloat(sky[i]);
    this.skyTab = new THREE.DataTexture(half, SKY_W, SKY_H * 24, THREE.RGBAFormat, THREE.HalfFloatType);
    this.skyTab.magFilter = this.skyTab.minFilter = THREE.LinearFilter;
    this.skyTab.needsUpdate = true;
    globals.uSkyTab.value = this.skyTab;

    this.wedgeOff = Array.from({ length: 24 }, () => new THREE.Vector4());
    this._initShadows();
    this._initPasses();
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 1, 60000);
    this.camera._reversedDepth = true;
    this.lampScene = new THREE.Scene();
    this.glowScene = new THREE.Scene();
    this.size = [0, 0];
    this.frustum = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
  }

  _initShadows() {
    const depthTarget = (w, h, type) => {
      const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat });
      const dt = new THREE.DepthTexture(w, h, type);
      dt.compareFunction = THREE.GreaterEqualCompare;
      dt.magFilter = THREE.LinearFilter;
      dt.minFilter = THREE.LinearFilter;
      rt.depthTexture = dt;
      return rt;
    };
    this.nearShadow = depthTarget(NEAR_RES * 2, NEAR_RES * 2, THREE.FloatType);
    this.farShadow = depthTarget(FAR_TILE * 6, FAR_TILE * 4, THREE.UnsignedShortType);
    this.nearMat = Array.from({ length: 4 }, () => new THREE.Matrix4());
    this.nearInfo = Array.from({ length: 4 }, () => new THREE.Vector4(-1, 1, 1, 0));
    this.farMat = Array.from({ length: 24 }, () => new THREE.Matrix4());
    this.farInfo = Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 1, 1));
    this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.shadowCam._reversedDepth = true;
  }

  shadowDir(k) {
    const h = this.hours[k];
    const d = new THREE.Vector3(...h.keyDir);
    const minY = Math.sin(11 * D2R);
    if (d.y < minY) {
      const hl = Math.hypot(d.x, d.z) || 1;
      const c = Math.sqrt(1 - minY * minY);
      d.set((d.x / hl) * c, minY, (d.z / hl) * c);
    }
    return d.normalize();
  }

  _shadowCamera(dir, center, half, depth) {
    const cam = this.shadowCam;
    cam.left = -half[0]; cam.right = half[0]; cam.top = half[1]; cam.bottom = -half[1];
    cam.near = 1; cam.far = depth;
    cam.position.copy(center).addScaledVector(dir, depth * 0.5);
    cam.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.99) cam.up.set(0, 0, 1);
    cam.lookAt(center);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    return cam;
  }

  _shadowMatrix(cam, out) {
    // xy from [-1,1] to [0,1]; depth is already [0,1] with reversed depth
    out.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1);
    return out.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }

  _useDepthMaterials(world, k, on) {
    for (const m of world.wedges[k].meshes) {
      if (on) {
        m.userData.savedVis = m.visible;
        if (!m.userData.cast || !m.userData.depth) { m.visible = false; continue; }
        m.material = m.userData.depth;
      } else {
        m.material = m.userData.main;
        m.visible = m.userData.savedVis;
      }
    }
  }

  _onlyWedge(world, k) { for (const w of world.wedges) w.group.visible = w.k === k; }

  // one static shadow map for each hour, rendered once
  bakeFarShadows(world, scene) {
    const r = this.r;
    const t = 0;
    world.update(t);
    r.setRenderTarget(this.farShadow);
    r.setClearColor(0, 0);
    r.clear(true, true, false);
    for (let k = 0; k < 24; k++) {
      const h = this.hours[k];
      if (h.keyI[0] + h.keyI[1] + h.keyI[2] <= 0) continue;
      const dir = this.shadowDir(k);
      // bounds of the slice in world space
      const pts = [];
      for (const rr of [90, 520, 1100, 1800, 2500]) for (const ph of [-7.4, 0, 7.4]) for (const y of [-5, rr < 600 ? 330 : 260]) {
        pts.push(new THREE.Vector3(...localToWorld(k, rr * Math.sin(ph * D2R), y, -rr * Math.cos(ph * D2R), t)));
      }
      if (k === 13 || k === 17) pts.push(new THREE.Vector3(...localToWorld(k, 0, 500, -1500, t)));
      const center = new THREE.Vector3();
      pts.forEach((p) => center.add(p));
      center.multiplyScalar(1 / pts.length);
      const cam = this._shadowCamera(dir, center, [10, 10], 8000);
      let mx = 0, my = 0, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      const v = new THREE.Vector3();
      for (const p of pts) {
        v.copy(p).applyMatrix4(cam.matrixWorldInverse);
        minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      }
      mx = (minX + maxX) / 2; my = (minY + maxY) / 2;
      cam.left = mx - (maxX - minX) / 2 - 20; cam.right = mx + (maxX - minX) / 2 + 20;
      cam.bottom = my - (maxY - minY) / 2 - 20; cam.top = my + (maxY - minY) / 2 + 20;
      cam.updateProjectionMatrix();
      const tile = [k % 6, Math.floor(k / 6)];
      r.setRenderTarget(this.farShadow);
      this.farShadow.viewport.set(tile[0] * FAR_TILE, tile[1] * FAR_TILE, FAR_TILE, FAR_TILE);
      this.farShadow.scissor.copy(this.farShadow.viewport);
      this.farShadow.scissorTest = true;
      r.setRenderTarget(this.farShadow);
      this._onlyWedge(world, k);
      for (const m of world.wedges[k].meshes) { m.userData.preVis = m.visible; m.visible = !m.userData.dynamic && m.userData.radius > 0; }
      this._useDepthMaterials(world, k, true);
      this.g.uCamPos.value.set(...localToWorld(k, 0, 40, -1000, t));
      // draw every static caster regardless of distance fades
      const savedFade = [];
      for (const m of world.wedges[k].meshes) {
        const u = m.material.uniforms;
        if (u && u.uFade && (u.uFade.value.y > 0 || u.uNear.value.y !== 0)) { savedFade.push([m, u]); m.visible = false; }
      }
      r.render(scene, cam);
      this._useDepthMaterials(world, k, false);
      for (const m of world.wedges[k].meshes) m.visible = true;
      this._shadowMatrix(cam, this.farMat[k]);
      const off = world.wedges[k].group.position;
      const texel = Math.max((cam.right - cam.left), (cam.top - cam.bottom)) / FAR_TILE;
      this.farInfo[k].set(off.x, off.z, texel, cam.far - cam.near);
    }
    this.farShadow.scissorTest = false;
    this.farShadow.viewport.set(0, 0, FAR_TILE * 6, FAR_TILE * 4);
    for (const w of world.wedges) w.group.visible = true;
  }

  _nearShadows(world, scene, t) {
    const r = this.r;
    const cam = this.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    // distance to what we are looking at
    const k0 = wedgeAt(cam.position.x, cam.position.z);
    const loc = worldToLocal(k0, cam.position.x, cam.position.y, cam.position.z, t);
    const rr = Math.hypot(loc[0], loc[2]);
    const gh = groundHeight(k0, rr, Math.atan2(loc[0], -loc[2]));
    const height = Math.max(2, cam.position.y - Math.max(gh, 0));
    let dist = fwd.y < -0.02 ? height / -fwd.y : 600;
    if (this.focusDist) dist = Math.min(dist, this.focusDist);
    dist = clamp(dist, 8, 600);
    const phi = Math.atan2(loc[0], -loc[2]);
    const k1 = (k0 + (phi >= 0 ? 1 : 23)) % 24;
    // if we look across a gap, the wedge being looked at matters more than the neighbour
    const tgt = cam.position.clone().addScaledVector(fwd, Math.max(dist, 60) * 1.6);
    let kB = wedgeAt(tgt.x, tgt.z);
    if (kB === k0) kB = k1;
    const near = clamp(Math.max(dist, height) * 0.75, 34, 160);
    const mid = clamp(Math.max(dist, height) * 3.2, 230, 720);
    r.setRenderTarget(this.nearShadow);
    r.setClearColor(0, 0);
    this.nearShadow.scissorTest = false;
    this.nearShadow.viewport.set(0, 0, NEAR_RES * 2, NEAR_RES * 2);
    r.setRenderTarget(this.nearShadow);
    r.clear(true, true, false);
    const flat = new THREE.Vector3(fwd.x, 0, fwd.z);
    if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
    flat.normalize();
    const wedges = [k0, kB];
    for (let s = 0; s < 2; s++) {
      const k = wedges[s];
      const h = this.hours[k];
      const lit = h.keyI[0] + h.keyI[1] + h.keyI[2] > 0;
      for (let c = 0; c < 2; c++) {
        const i = s * 2 + c;
        if (!lit) { this.nearInfo[i].set(-1, 1, 1, 0); continue; }
        const half = c === 0 ? near : mid;
        const dir = this.shadowDir(k);
        const center = cam.position.clone().addScaledVector(flat, Math.min(dist, half * 0.75));
        center.y = Math.max(gh, 0) + (fwd.y < -0.5 ? 0 : 8);
        if (rr < 560) center.y = gh;
        // snap to texels in light space so shadows do not crawl
        const texel = (half * 2) / NEAR_RES;
        const sc = this._shadowCamera(dir, center, [half, half], half * 2 + 900);
        const right = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 1);
        // snap relative to the wedge, which moves as the disc breathes
        const rel = center.clone().sub(world.wedges[k].group.position);
        const a = rel.dot(right), b = rel.dot(up);
        center.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
        const cam2 = this._shadowCamera(dir, center, [half, half], half * 2 + 900);
        const vx = (i % 2) * NEAR_RES, vy = Math.floor(i / 2) * NEAR_RES;
        this.nearShadow.viewport.set(vx, vy, NEAR_RES, NEAR_RES);
        this.nearShadow.scissor.copy(this.nearShadow.viewport);
        this.nearShadow.scissorTest = true;
        r.setRenderTarget(this.nearShadow);
        this._onlyWedge(world, k);
        this._cullByDistance(world, k, cam.position, c === 0 ? 1 : 0.8);
        this._useDepthMaterials(world, k, true);
        r.render(scene, cam2);
        this._useDepthMaterials(world, k, false);
        this._shadowMatrix(cam2, this.nearMat[i]);
        this.nearInfo[i].set(k, texel, cam2.far - cam2.near, 0);
      }
    }
    this.nearShadow.scissorTest = false;
    for (const w of world.wedges) w.group.visible = true;
  }

  _cullByDistance(world, k, camPos, scale = 1) {
    const w = world.wedges[k];
    const v = this._v || (this._v = new THREE.Vector3());
    for (const m of w.meshes) {
      const md = m.userData.maxDist;
      if (!md) { m.visible = true; continue; }
      v.copy(m.userData.center).applyMatrix4(w.group.matrixWorld);
      m.visible = v.distanceTo(camPos) - m.userData.radius < md * this.q.detailScale * scale;
    }
  }

  _mat(fs, uniforms, opts = {}) {
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...opts });
  }

  _initPasses() {
    const g = this.g;
    const cam = () => ({ uCamWorld: { value: new THREE.Matrix4() }, uCamPos: g.uCamPos, uProj: { value: new THREE.Vector4() } });
    const shadow = () => ({
      tNearShadow: { value: this.nearShadow.depthTexture }, tFarShadow: { value: this.farShadow.depthTexture },
      uNearMat: { value: this.nearMat }, uNearInfo: { value: this.nearInfo }, uFarMat: { value: this.farMat }, uFarInfo: { value: this.farInfo }, uWedgeOff: { value: this.wedgeOff },
    });
    const wd = { uWD: g.uWD, uSkyTab: g.uSkyTab, uNoise: g.uNoise, uTime: g.uTime };
    const tex = () => ({ value: null });
    this.pSSAO = this._mat(SSAO_FS, { tNormal: tex(), tDepth: tex(), uView: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uFocal: { value: 1 }, ...cam() });
    this.pSSAOBlur = this._mat(SSAO_BLUR_FS, { tAO: tex(), tDepth: tex(), uDir: { value: new THREE.Vector2() } });
    this.pLight = this._mat(LIGHT_FS, { tAlbedo: tex(), tNormal: tex(), tEmissive: tex(), tDepth: tex(), tAO: tex(), uRes: { value: new THREE.Vector2() }, ...wd, ...cam(), ...shadow() });
    this.pClouds = this._mat(CLOUDS_FS, { uNoise3: { value: this.noise3 }, uSkyK: { value: new THREE.Vector2() }, uSkyMix: { value: 0 }, uSteps: { value: 48 }, uCloudOn: { value: 1 }, ...wd, ...cam() });
    this.pSky = this._mat(SKY_FS, {
      tDepth: tex(), tClouds: tex(), uSkyK: this.pClouds.uniforms.uSkyK, uSkyMix: this.pClouds.uniforms.uSkyMix,
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonAmt: { value: 0 }, uMoonIllum: { value: 0.8 }, uMoonSunAxis: { value: new THREE.Vector3(1, 0, 0) }, uStars: { value: 0 }, uCirrus: { value: 0 },
      uCirrusLit: { value: new THREE.Vector3() }, uCirrusShade: { value: new THREE.Vector3() }, ...wd, ...cam(),
    });
    const lampUniforms = { tAlbedo: tex(), tNormal: tex(), tEmissive: tex(), tDepth: tex(), uRes: { value: new THREE.Vector2() }, uWD: g.uWD, uSkyTab: g.uSkyTab, ...cam() };
    this.lampUniforms = lampUniforms;
    this.lampMats = [];
    this.glowMats = [];
    const glowShared = { uCamPos: g.uCamPos, uFocal: { value: 1 }, uRes: { value: new THREE.Vector2() }, uWD: g.uWD, uSkyTab: g.uSkyTab };
    this.glowShared = glowShared;
    for (let k = 0; k < 24; k++) {
      this.lampMats.push(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: LAMP_VS, fragmentShader: LAMP_FS, uniforms: { ...lampUniforms, uWedge: { value: k } }, depthTest: false, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }));
      this.glowMats.push(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { ...glowShared, uWedge: { value: k }, tDepthG: tex() }, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }));
    }
    this.pSSR = this._mat(SSR_FS, { tColor: tex(), tNormal: tex(), tDepth: tex(), tAlbedo: tex(), tEmissive: tex(), uView: { value: new THREE.Matrix4() }, uProjM: { value: new THREE.Matrix4() }, uSteps: { value: 48 }, ...wd, ...cam() });
    this.pAtmos = this._mat(ATMOS_FS, { tColor: tex(), tDepth: tex(), uAntiSun: { value: new THREE.Vector3() }, uBow: { value: 0 }, uBowCenter: { value: new THREE.Vector3() }, uBowRadius: { value: 500 }, uBowApex: { value: new THREE.Vector2() }, uBowPlaneA: { value: new THREE.Vector2() }, uBowPlaneB: { value: new THREE.Vector2() }, uSunUV: { value: new THREE.Vector2() }, uShaftCol: { value: new THREE.Vector3() }, uShaft: { value: 0 }, uAspect: { value: 16 / 9 }, ...cam() });
    this.pDown = this._mat(BLOOM_DOWN_FS, { tSrc: tex(), uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.pUp = this._mat(BLOOM_UP_FS, { tSrc: tex(), tBase: tex(), uTexel: { value: new THREE.Vector2() }, uMix: { value: 1 } });
    this.pTone = this._mat(TONEMAP_FS, { tColor: tex(), tBloom: tex(), uBloom: { value: 0.07 }, uPop: { value: 0 }, uFrame: { value: 0 } });
    this.pFXAA = this._mat(FXAA_FS, { tColor: tex(), uTexel: { value: new THREE.Vector2() } });
    this.pPresent = this._mat(PRESENT_FS, { tColor: tex(), uTexel: { value: new THREE.Vector2() }, uScale: { value: 1 }, uFrame: { value: 0 }, uGrain: { value: 0.028 } });
    this.pCopy = this._mat(`precision highp float; uniform sampler2D tColor; uniform float uW; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(tColor, vUv).rgb * uW, 1.0); }`, { tColor: tex(), uW: { value: 1 } });
  }

  setSize(width, height, scale) {
    const w = Math.round(width * scale), h = Math.round(height * scale);
    this.r.setSize(width, height, false);
    this.outSize = [width, height];
    if (this.size[0] === w && this.size[1] === h) return;
    this.size = [w, h];
    const rt = (ww, hh, type = THREE.HalfFloatType, opts = {}) => new THREE.WebGLRenderTarget(ww, hh, { type, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, ...opts });
    for (const t of ['gbuf', 'ssaoA', 'ssaoB', 'hdr', 'hdr2', 'clouds', 'ldr', 'ldr2', 'accum']) this[t]?.dispose();
    this.bloomD?.forEach((t) => t.dispose());
    this.bloomU?.forEach((t) => t.dispose());
    const gb = new THREE.WebGLRenderTarget(w, h, { count: 4, depthBuffer: true, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    gb.textures[0].type = THREE.UnsignedByteType;
    gb.textures[1].type = THREE.HalfFloatType;
    gb.textures[2].type = THREE.HalfFloatType;
    gb.textures[3].type = THREE.FloatType;
    gb.textures[3].format = THREE.RedFormat;
    gb.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.gbuf = gb;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.ssaoA = rt(hw, hh);
    this.ssaoB = rt(hw, hh);
    this.hdr = rt(w, h);
    this.hdr2 = rt(w, h);
    const cs = this.q.cloudScale;
    this.clouds = rt(Math.ceil(w * cs), Math.ceil(h * cs));
    this.bloomD = []; this.bloomU = [];
    let bw = hw, bh = hh;
    for (let i = 0; i < 6; i++) {
      this.bloomD.push(rt(bw, bh));
      this.bloomU.push(rt(bw, bh));
      bw = Math.max(2, Math.ceil(bw / 2)); bh = Math.max(2, Math.ceil(bh / 2));
    }
    this.ldr = rt(w, h, THREE.UnsignedByteType);
    this.ldr2 = rt(w, h, THREE.UnsignedByteType);
    this.accum = rt(w, h);
  }

  _pass(mat, target, clear = false) {
    this.fsMesh.material = mat;
    this.r.setRenderTarget(target);
    if (clear) { this.r.setClearColor(0, 0); this.r.clear(true, false, false); }
    this.r.render(this.fsScene, this.fsCam);
  }

  // per-frame table of every hour's light
  updateWedgeData(t) {
    const d = this.wdData;
    const set = (c, k, x, y, z, w) => { const o = (k * WD_COLS + c) * 4; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; };
    const dist = breathe(t);
    for (let k = 0; k < 24; k++) {
      const h = this.hours[k];
      const [sx, sy, sz] = h.sunDir, [mx, my, mz] = h.moonDir, [kx, ky, kz] = h.keyDir;
      set(0, k, sx, sy, sz, h.sunAlt * D2R);
      set(1, k, h.sunI[0], h.sunI[1], h.sunI[2], h.useSun ? 1 : 0);
      set(2, k, mx, my, mz, h.moonAlt > 0 ? 1 : 0);
      set(3, k, kx, ky, kz, 0);
      set(4, k, h.keyI[0], h.keyI[1], h.keyI[2], h.exposure);
      set(5, k, h.ambUp[0], h.ambUp[1], h.ambUp[2], h.emis);
      set(6, k, h.ambSide[0], h.ambSide[1], h.ambSide[2], h.lamps);
      set(7, k, h.ambDown[0], h.ambDown[1], h.ambDown[2], h.neon);
      set(8, k, h.fog[0], h.fog[1], h.fog[2], h.fogDensity);
      set(9, k, h.haze, h.wet, h.rain, officeFraction(k, t, h.office));
      set(10, k, h.resi, h.shop, h.starAmt, h.cirrus);
      set(11, k, h.cloudLit[0], h.cloudLit[1], h.cloudLit[2], h.moonIllum);
      set(12, k, h.cloudDark[0], h.cloudDark[1], h.cloudDark[2], h.night);
      set(13, k, h.sunColor[0], h.sunColor[1], h.sunColor[2], 0);
      set(14, k, h.office, 0, h.dayness, h.twilight);
      const th = thetaOf(k);
      set(15, k, dist * Math.sin(th), -dist * Math.cos(th), 0, 0);
      this.wedgeOff[k].set(dist * Math.sin(th), -dist * Math.cos(th), 0, 0);
    }
    this.wd.needsUpdate = true;
  }

  // which hours the camera is between, for the sky
  cameraHours(t) {
    const c = this.camera.position;
    let a = Math.atan2(c.x, -c.z) / (15 * D2R);
    a = ((a % 24) + 24) % 24;
    const k0 = Math.floor(a), f = a - k0;
    return { k0: k0 % 24, k1: (k0 + 1) % 24, f: smooth(0.34, 0.66, f) };
  }

  _skyUniforms() {
    const { k0, k1, f } = this.cameraHours();
    const A = this.hours[k0], B = this.hours[k1];
    const u = this.pSky.uniforms;
    this.pClouds.uniforms.uSkyK.value.set(k0, k1);
    this.pClouds.uniforms.uSkyMix.value = f;
    const mixV = (v, a, b) => v.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
    mixV(u.uSunDir.value, A.sunDir, B.sunDir).normalize();
    const sunCol = (h) => {
      const up = smooth(-0.8, 0.3, h.sunAlt) * (h.rain ? 0.02 : 1);
      return [h.sunColor[0] * h.exposure * up * 0.2, h.sunColor[1] * h.exposure * up * 0.2, h.sunColor[2] * h.exposure * up * 0.2];
    };
    const sa = sunCol(A), sb = sunCol(B);
    mixV(u.uSunCol.value, sa, sb);
    mixV(u.uMoonDir.value, A.moonDir, B.moonDir).normalize();
    const moonAmt = (h) => smooth(-1, 3, h.moonAlt) * lerp(0.16, 1.0, h.night);
    u.uMoonAmt.value = lerp(moonAmt(A), moonAmt(B), f);
    u.uMoonIllum.value = lerp(A.moonIllum, B.moonIllum, f);
    // direction from the moon toward the sun, for the terminator
    const s = u.uSunDir.value, m = u.uMoonDir.value;
    u.uMoonSunAxis.value.copy(s).addScaledVector(m, -s.dot(m)).normalize();
    u.uStars.value = lerp(A.starAmt, B.starAmt, f);
    u.uCirrus.value = lerp(A.cirrus, B.cirrus, f);
    const cirrusLit = (h) => {
      const warm = smooth(-6, 0, h.sunAlt) * (1 - smooth(4, 16, h.sunAlt));
      return [
        lerp(h.fog[0] * 1.5 + h.sunI[0] * 0.12, 1.5, warm * 0.7),
        lerp(h.fog[1] * 1.5 + h.sunI[1] * 0.12, 0.55, warm * 0.7),
        lerp(h.fog[2] * 1.5 + h.sunI[2] * 0.12, 0.42, warm * 0.7),
      ];
    };
    mixV(u.uCirrusLit.value, cirrusLit(A), cirrusLit(B));
    mixV(u.uCirrusShade.value, [A.ambSide[0] * 1.6, A.ambSide[1] * 1.6, A.ambSide[2] * 1.6], [B.ambSide[0] * 1.6, B.ambSide[1] * 1.6, B.ambSide[2] * 1.6]);
    return { k0, k1, f };
  }

  setCamera(pos, target, fov, roll, aspect, t) {
    const cam = this.camera;
    cam.position.set(...pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(target[0], target[1], target[2]);
    if (roll) cam.rotateZ(-roll);
    cam.fov = fov;
    cam.aspect = aspect;
    // One small near plane everywhere. Depth is reversed floating point, so precision does not depend on it,
    // and nothing close to the lens (a parapet, a lamp, a roof high above the street) is ever cut away.
    cam.near = 0.35;
    cam.far = 120000;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  _camUniforms(mat) {
    const u = mat.uniforms;
    const p = this.camera.projectionMatrix.elements;
    u.uCamWorld.value.copy(this.camera.matrixWorld);
    u.uProj.value.set(1 / p[0], 1 / p[5], p[8], p[9]);
  }

  _updateLampMeshes(world) {
    if (!this.lampMeshes) {
      this.lampMeshes = [];
      const vol = new THREE.IcosahedronGeometry(1.14, 0);
      const quad = new THREE.BufferGeometry();
      quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      const make = (base, iPos, iCol, iDir, n, mat, sphere, dynamic) => {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', base.attributes.position);
        if (base.index) g.setIndex(base.index);
        const a = [iPos, iCol, iDir].map((arr) => new THREE.InstancedBufferAttribute(arr, 4));
        if (dynamic) a.forEach((x) => x.setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('iPos', a[0]); g.setAttribute('iCol', a[1]); g.setAttribute('iDir', a[2]);
        g.instanceCount = n;
        g.boundingSphere = sphere;
        const m = new THREE.Mesh(g, mat);
        m.matrixAutoUpdate = false;
        return m;
      };
      for (const w of world.wedges) {
        const lg = new THREE.Group(), gg = new THREE.Group();
        lg.matrixAutoUpdate = gg.matrixAutoUpdate = false;
        for (const l of w.lamps) {
          const m = make(vol, l.iPos, l.iCol, l.iDir, l.count, this.lampMats[w.k], l.sphere, false);
          // does this cluster contain lights that burn at any hour?
          m.userData.always = false;
          for (let i = 0; i < l.count; i++) { const grp = l.iCol[i * 4 + 3]; if (grp === 0 || grp === 7) { m.userData.always = true; break; } }
          lg.add(m);
          if (l.glowCount) gg.add(make(quad, l.gPos, l.gCol, l.gDir, l.glowCount, this.glowMats[w.k], l.sphere, false));
        }
        const cap = 1400;
        const dp = new Float32Array(cap * 4), dc = new Float32Array(cap * 4), dd = new Float32Array(cap * 4);
        const big = new THREE.Sphere(new THREE.Vector3(0, 60, -1300), 1500);
        const dm = make(vol, dp, dc, dd, 0, this.lampMats[w.k], big, true);
        const dgg = make(quad, dp, dc, dd, 0, this.glowMats[w.k], big, true);
        // share the buffers between volume and glow
        dgg.geometry.setAttribute('iPos', dm.geometry.attributes.iPos);
        dgg.geometry.setAttribute('iCol', dm.geometry.attributes.iCol);
        dgg.geometry.setAttribute('iDir', dm.geometry.attributes.iDir);
        lg.add(dm); gg.add(dgg);
        this.lampScene.add(lg);
        this.glowScene.add(gg);
        this.lampMeshes.push({ lg, gg, dm, dgg, cap });
      }
    }
    for (const w of world.wedges) {
      const e = this.lampMeshes[w.k];
      e.lg.matrix.copy(w.group.matrix); e.gg.matrix.copy(w.group.matrix);
      e.lg.matrixWorldNeedsUpdate = e.gg.matrixWorldNeedsUpdate = true;
      const h = this.hours[w.k];
      const nightish = h.dayness < 0.97 || h.rain > 0;
      for (const m of e.lg.children) m.visible = nightish || m.userData.always;
      e.gg.visible = h.dayness < 0.9;
      const list = w.dynLights;
      const n = Math.min(list.length, e.cap);
      if (n > 0) {
        const P = e.dm.geometry.attributes.iPos.array, C = e.dm.geometry.attributes.iCol.array, D = e.dm.geometry.attributes.iDir.array;
        for (let i = 0; i < n; i++) {
          const l = list[i];
          P.set([l[0], l[1], l[2], l[3]], i * 4);
          C.set([l[4], l[5], l[6], l[7]], i * 4);
          D.set([l[8], l[9], l[10], l[11]], i * 4);
        }
        for (const a of ['iPos', 'iCol', 'iDir']) e.dm.geometry.attributes[a].needsUpdate = true;
      }
      e.dm.geometry.instanceCount = n;
      e.dgg.geometry.instanceCount = n;
      e.dm.visible = e.dgg.visible = n > 0 && nightish;
    }
  }

  // render one picture of the world at time t from the current camera
  render(world, scene, t, effects, frame, target = null) {
    const r = this.r;
    const [w, h] = this.size;
    r.info.reset();
    world.update(t);
    this.updateWedgeData(t);
    this.g.uTime.value = t;
    this.g.uCamPos.value.copy(this.camera.position);
    this._nearShadows(world, scene, t);

    // ---- G-buffer ----
    for (const wd of world.wedges) this._cullByDistance(world, wd.k, this.camera.position);
    r.setRenderTarget(this.gbuf);
    r.setClearColor(0, 0);
    r.clear(true, true, false);
    r.render(scene, this.camera);

    const gb = this.gbuf.textures;
    const focal = (h * 0.5) / Math.tan((this.camera.fov * D2R) / 2);
    // ---- ambient occlusion ----
    const so = this.pSSAO.uniforms;
    so.tNormal.value = gb[1]; so.tDepth.value = gb[3]; so.uView.value.copy(this.camera.matrixWorldInverse);
    so.uRes.value.set(w, h); so.uFocal.value = focal;
    this._camUniforms(this.pSSAO);
    this._pass(this.pSSAO, this.ssaoA);
    const sb = this.pSSAOBlur.uniforms;
    sb.tDepth.value = gb[3];
    sb.tAO.value = this.ssaoA.texture; sb.uDir.value.set(2 / w, 0);
    this._pass(this.pSSAOBlur, this.ssaoB);
    sb.tAO.value = this.ssaoB.texture; sb.uDir.value.set(0, 2 / h);
    this._pass(this.pSSAOBlur, this.ssaoA);

    // ---- sun, moon and sky light ----
    const lu = this.pLight.uniforms;
    lu.tAlbedo.value = gb[0]; lu.tNormal.value = gb[1]; lu.tEmissive.value = gb[2]; lu.tDepth.value = gb[3]; lu.tAO.value = this.ssaoA.texture;
    lu.uRes.value.set(w, h);
    this._camUniforms(this.pLight);
    this._pass(this.pLight, this.hdr, true);

    // ---- sky and cloud sea ----
    const skyInfo = this._skyUniforms();
    this._camUniforms(this.pClouds);
    this.pClouds.uniforms.uSteps.value = this.q.cloudSteps;
    this._pass(this.pClouds, this.clouds);
    const su = this.pSky.uniforms;
    su.tDepth.value = gb[3]; su.tClouds.value = this.clouds.texture;
    this._camUniforms(this.pSky);
    this._pass(this.pSky, this.hdr);

    // ---- local lights ----
    this._updateLampMeshes(world);
    const lm = this.lampUniforms;
    lm.tAlbedo.value = gb[0]; lm.tNormal.value = gb[1]; lm.tEmissive.value = gb[2]; lm.tDepth.value = gb[3];
    lm.uRes.value.set(w, h);
    this._camUniforms(this.lampMats[0]);
    r.setRenderTarget(this.hdr);
    r.render(this.lampScene, this.camera);
    this.glowShared.uFocal.value = focal;
    this.glowShared.uRes.value.set(w, h);
    for (const m of this.glowMats) m.uniforms.tDepthG.value = gb[3];
    r.render(this.glowScene, this.camera);

    // ---- reflections ----
    const sr = this.pSSR.uniforms;
    sr.tColor.value = this.hdr.texture; sr.tNormal.value = gb[1]; sr.tDepth.value = gb[3]; sr.tAlbedo.value = gb[0]; sr.tEmissive.value = gb[2];
    sr.uView.value.copy(this.camera.matrixWorldInverse); sr.uProjM.value.copy(this.camera.projectionMatrix); sr.uSteps.value = this.q.ssrSteps;
    this._camUniforms(this.pSSR);
    this._pass(this.pSSR, this.hdr2);

    // ---- rainbow and shafts ----
    this._atmosUniforms(t, skyInfo);
    const au = this.pAtmos.uniforms;
    au.tColor.value = this.hdr2.texture; au.tDepth.value = gb[3];
    this._camUniforms(this.pAtmos);
    this._pass(this.pAtmos, this.hdr);

    // ---- steam, smoke, rain, beams ----
    if (effects) effects.render(this, this.hdr, gb[3], t, skyInfo);

    if (target) {
      const c = this.pCopy.uniforms;
      c.tColor.value = this.hdr.texture; c.uW.value = target.weight;
      this.pCopy.blending = target.first ? THREE.NoBlending : THREE.AdditiveBlending;
      this.pCopy.transparent = !target.first;
      this._pass(this.pCopy, this.accum);
    }
  }

  _atmosUniforms(t, sky) {
    const au = this.pAtmos.uniforms;
    au.uAspect.value = this.camera.aspect;
    // rainbow in the 3 p.m. wedge
    const k = 10, h = this.hours[k];
    au.uAntiSun.value.set(-h.sunDir[0], -h.sunDir[1], -h.sunDir[2]);
    {
      const th = (k * Math.PI) / 12, nx = Math.sin(th), nz = -Math.cos(th), ex = Math.cos(th), ez = Math.sin(th), tn = Math.tan((7.5 * Math.PI) / 180);
      const apex = localToWorld(k, 0, 0, 0, t);
      au.uBowApex.value.set(apex[0], apex[2]);
      au.uBowPlaneA.value.set(nx * tn - ex, nz * tn - ez);
      au.uBowPlaneB.value.set(nx * tn + ex, nz * tn + ez);
    }
    const c = localToWorld(k, 60, 0, -1230, t);
    au.uBowCenter.value.set(...c);
    au.uBowRadius.value = 560;
    const camK = this.camera.position;
    const d = Math.hypot(camK.x - c[0], camK.z - c[2]);
    // the bow belongs to the 3 p.m. shower: from low down it shows in that slice and its neighbours only,
    // not in the clear sky of noon (the view from high above keeps its trace of it)
    const away = Math.abs(((Math.atan2(camK.x, -camK.z) / (Math.PI / 12) - k) % 24 + 36) % 24 - 12);
    const bow = 1 - smooth(900, 2600, d) + 0.18;
    au.uBow.value = lerp(bow * (1 - smooth(1.2, 2.5, away)), bow, smooth(700, 1600, camK.y));
    // shafts of low sun when the camera is in a wedge with the sun near the horizon
    const A = this.hours[sky.k0], B = this.hours[sky.k1];
    const low = (hh) => smooth(-1.5, 0, hh.sunAlt) * (1 - smooth(5, 16, hh.sunAlt));
    const amt = lerp(low(A), low(B), sky.f);
    au.uShaft.value = 0;
    if (amt > 0.01) {
      const dir = this.pSky.uniforms.uSunDir.value;
      const p = this._v3 || (this._v3 = new THREE.Vector3());
      p.copy(this.camera.position).addScaledVector(dir, 5000).applyMatrix4(this.camera.matrixWorldInverse);
      if (p.z < 0) {
        p.applyMatrix4(this.camera.projectionMatrix);
        au.uSunUV.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
        const off = Math.max(Math.abs(p.x), Math.abs(p.y));
        au.uShaft.value = amt * (1 - smooth(1.1, 1.7, off));
        const col = this.pSky.uniforms.uSunCol.value;
        au.uShaftCol.value.copy(col).multiplyScalar(0.55);
      }
    }
  }

  // bloom, grade, anti-alias and present
  finish(frame, source = null) {
    const src = source || this.hdr;
    let prev = src;
    const dn = this.pDown.uniforms;
    for (let i = 0; i < this.bloomD.length; i++) {
      dn.tSrc.value = prev.texture;
      dn.uTexel.value.set(1 / prev.width, 1 / prev.height);
      dn.uFirst.value = i === 0 ? 1 : 0;
      this._pass(this.pDown, this.bloomD[i]);
      prev = this.bloomD[i];
    }
    const up = this.pUp.uniforms;
    let acc = this.bloomD[this.bloomD.length - 1];
    for (let i = this.bloomD.length - 2; i >= 0; i--) {
      up.tSrc.value = acc.texture;
      up.tBase.value = this.bloomD[i].texture;
      up.uTexel.value.set(1 / acc.width, 1 / acc.height);
      up.uMix.value = 0.85;
      this._pass(this.pUp, this.bloomU[i]);
      acc = this.bloomU[i];
    }
    const tn = this.pTone.uniforms;
    tn.tColor.value = src.texture; tn.tBloom.value = acc.texture; tn.uFrame.value = frame;
    // from far above, the whole disc wants a little more light, colour and glow
    const pop = smooth(450, 1700, this.camera.position.y);
    tn.uPop.value = pop; tn.uBloom.value = 0.07 + 0.09 * pop;
    this._pass(this.pTone, this.ldr);
    const fx = this.pFXAA.uniforms;
    fx.tColor.value = this.ldr.texture; fx.uTexel.value.set(1 / this.size[0], 1 / this.size[1]);
    this._pass(this.pFXAA, this.ldr2);
    const pr = this.pPresent.uniforms;
    pr.tColor.value = this.ldr2.texture; pr.uTexel.value.set(1 / this.size[0], 1 / this.size[1]);
    pr.uScale.value = this.size[0] / this.outSize[0]; pr.uFrame.value = frame % 997;
    this._pass(this.pPresent, null);
  }
}
