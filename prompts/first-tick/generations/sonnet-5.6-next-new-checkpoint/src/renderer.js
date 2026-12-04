// ---- renderer.js : accumulation renderer (motion blur, true depth of field,
// soft shadows, ambient occlusion, anti-aliasing all from sub-frame samples) ---
import * as THREE from 'three';
import * as G from './glsl.js';
import { makeEnvironment, KEY_ENV_DIR } from './env.js';
import { MATERIALS } from './materials.js';
import * as K from './kinematics.js';
import * as L from './layout.js';
import { mainspringGeometry, CLICK_PIV, CLICK_BACK, CLICK_SPRING_SCREW } from './parts_plate.js';
import { HS } from './parts_tourbillon.js';
import { PI, TAU2, DEG, clamp, prog, smooth, mulberry32 } from './math.js';

const GOLDEN = PI * (3 - Math.sqrt(5));

// An arriving part dissolves in over its first moments instead of popping into
// the frame: it is drawn in a growing share of the sub-frames, so its shadow and
// occlusion fade in with it.  `thr` is the sub-frame's fixed threshold in (0,1).
const FADE_IN = 0.24;
function arrived(part, t, thr) {
  const a = part.asm;
  if (!a || thr === undefined) return true;
  const span = a.keys ? FADE_IN : Math.min(FADE_IN, 0.45 * (a.t1 - a.t0));
  return thr < smooth(prog(t, a.t0, a.t0 + span));
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// per-sample tables: independent, deterministic permutations of each dimension
function sampleTables(N) {
  const perm = (seed) => {
    const rnd = mulberry32(seed), a = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const pt = perm(11), pk = perm(23), pa = perm(37), pf = perm(53);
  const out = [];
  for (let i = 0; i < N; i++) {
    const lr = Math.sqrt((i + 0.5) / N), la = i * GOLDEN;
    const kr = Math.sqrt((pk[i] + 0.5) / N), ka = pk[i] * GOLDEN + 1.3;
    const au = (pa[i] + 0.5) / N, ap = pa[i] * GOLDEN + 0.4;
    out.push({
      time: (pt[i] + 0.5) / N - 0.5,
      fade: (pf[i] + 0.5) / N,
      lens: [lr * Math.cos(la), lr * Math.sin(la)],
      pixel: [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5],
      key: [kr * Math.cos(ka), kr * Math.sin(ka)],
      ao: new THREE.Vector3(Math.sqrt(au * 0.94) * Math.cos(ap), Math.sqrt(au * 0.94) * Math.sin(ap), Math.sqrt(1 - au * 0.94)),
    });
  }
  return out;
}

export class FilmRenderer {
  constructor(canvas, reg, { width = 3840, height = 2160, samples = 32, shadowSize = 4096, aoSize = 2048 } = {}) {
    this.reg = reg;
    this.width = width; this.height = height;
    this.samples = samples; this.table = sampleTables(samples);
    this.shutter = 1 / 60;
    const r = this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    r.info.autoReset = false;
    const ctx = r.getContext();
    this.floatBlend = !!ctx.getExtension('EXT_float_blend');
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
    this.rendererName = dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER);

    this.env = makeEnvironment(r);
    this.buildTargets(shadowSize, aoSize);
    this.U = {
      uSample: { value: 0 }, uFrame: { value: 0 },
      uEnv: { value: this.env.texture }, uEnvRot: { value: new THREE.Matrix3() }, uEnvInt: { value: 1 },
      uKeyDir: { value: new THREE.Vector3(0, 0, 1) }, uKeyColor: { value: new THREE.Vector3(2, 1.9, 1.8) },
      uShadowMap: { value: this.shadowRT.depthTexture }, uShadowMatrix: { value: new THREE.Matrix4() },
      uAOMap: { value: this.aoRT.depthTexture }, uAOMatrix: { value: new THREE.Matrix4() },
      uAODir: { value: new THREE.Vector3(0, 0, 1) }, uShadowTexel: { value: 1 / shadowSize }, uFill: { value: 0.0 },
      uTheta: { value: 0 }, uTurns: { value: HS.turns }, uFlex: { value: new THREE.Vector2() },
    };
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.glassScene = new THREE.Scene();
    this.glassScene.matrixWorldAutoUpdate = false;
    this.camera = new THREE.PerspectiveCamera(20, width / height, 1, 2000);
    this.lightCam = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 200);
    this.matCache = new Map();
    this.meshes = [];
    this.buildDepthMaterials();
    this.buildParts();
    this.buildOil();
    this.buildPost();
    this.springKey = '';
  }

  buildColorTargets() {
    const W = this.width, H = this.height;
    const mk = (w, h, type, depth = false) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
    this.sampleRT = mk(W, H, THREE.HalfFloatType, true);
    this.accumRT = mk(W, H, this.floatBlend ? THREE.FloatType : THREE.HalfFloatType);
    this.bloom = [];
    let w = Math.max(1, W >> 1), h = Math.max(1, H >> 1);
    for (let i = 0; i < 5; i++) { this.bloom.push(mk(w, h, THREE.HalfFloatType)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
  }

  buildTargets(shadowSize, aoSize) {
    this.buildColorTargets();
    const depthRT = (n) => {
      const rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, format: THREE.RedFormat, generateMipmaps: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
      rt.depthTexture = new THREE.DepthTexture(n, n, THREE.FloatType);
      rt.depthTexture.magFilter = rt.depthTexture.minFilter = THREE.NearestFilter;
      return rt;
    };
    this.shadowRT = depthRT(shadowSize);
    this.aoRT = depthRT(aoSize);
  }

  // change resolution and / or samples per frame (used by live playback)
  setQuality(width, height, samples) {
    if (samples !== this.samples) { this.samples = samples; this.table = sampleTables(samples); }
    if (width === this.width && height === this.height) return;
    for (const rt of [this.sampleRT, this.accumRT, ...this.bloom]) rt.dispose();
    this.width = width; this.height = height;
    this.gl.setSize(width, height, false);
    this.buildColorTargets();
    this.accumMat.uniforms.uTex.value = this.sampleRT.texture;
    const u = this.compMat.uniforms;
    u.uTex.value = this.accumRT.texture; u.uB1.value = this.bloom[1].texture; u.uB2.value = this.bloom[2].texture; u.uB3.value = this.bloom[3].texture; u.uB4.value = this.bloom[4].texture;
    u.uRes.value.set(width, height);
  }

  material(key, fin, fp, flags = {}) {
    const dir = fp && fp.dir !== undefined ? fp.dir : 0.5;
    const id = [key, fin, dir, flags.hairspring ? 'h' : '', flags.clickflex ? 'c' : ''].join('|');
    if (this.matCache.has(id)) return this.matCache.get(id);
    const m = MATERIALS[key];
    if (!m) throw new Error('unknown material ' + key);
    const U = this.U;
    const defines = { ...this.env.defines };
    if (flags.hairspring) defines.HAIRSPRING = '';
    if (flags.clickflex) defines.CLICKFLEX = '';
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: G.VERT, fragmentShader: G.FRAG,
      side: THREE.DoubleSide,
      defines,
      uniforms: {
        ...U,
        uColor: { value: new THREE.Vector3(...m.color) },
        uKind: { value: m.kind }, uFin: { value: fin }, uRough: { value: m.rough ?? 0.15 }, uGrainDir: { value: dir },
      },
    });
    mat.userData.depth = flags.hairspring ? this.depthHair : flags.clickflex ? this.depthFlex : this.depthMat;
    this.matCache.set(id, mat);
    return mat;
  }

  buildDepthMaterials() {
    const mk = (def) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: G.DEPTH_VERT, fragmentShader: G.DEPTH_FRAG, side: THREE.DoubleSide,
      colorWrite: false, defines: def, uniforms: { uTheta: this.U.uTheta, uTurns: this.U.uTurns, uFlex: this.U.uFlex },
    });
    this.depthMat = mk({});
    this.depthHair = mk({ HAIRSPRING: '' });
    this.depthFlex = mk({ CLICKFLEX: '' });
  }

  addMesh(geo, mat, scene = this.scene) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorldAutoUpdate = false;
    mesh.userData.mat = mat;
    scene.add(mesh);
    return mesh;
  }

  buildParts() {
    this.partMeshes = [];
    for (const part of this.reg.parts) {
      const list = [];
      for (const d of part.meshes) {
        let mat, mesh;
        if (part.glass) {
          mat = this.glassMaterial({ f0: 0.016, absorb: 0.006, tint: [1, 1, 1], rim: 0.16 });
          mesh = this.addMesh(d.geo, mat, this.glassScene);
          mesh.renderOrder = 10;
        } else {
          const flags = { hairspring: part.dynamic === 'hairspring', clickflex: part.dynamicFlex === 'clickSpring' };
          if (flags.clickflex) this.addFlexWeights(d.geo, part);
          mat = this.material(d.mat, d.fin, d.fp, flags);
          mesh = this.addMesh(d.geo, mat);
          if (flags.hairspring || flags.clickflex) mesh.frustumCulled = false;
        }
        mesh.visible = false;
        list.push(mesh);
      }
      this.partMeshes.push({ part, list, m: new THREE.Matrix4() });
      if (part.dynamic === 'mainspring') this.springMesh = list[0];
    }
  }

  addFlexWeights(geo) {
    const p = geo.attributes.position;
    const S = CLICK_SPRING_SCREW, C = CLICK_BACK;
    const span = Math.hypot(C[0] - S[0], C[1] - S[1]);
    const w = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i) - S[0], p.getY(i) - S[1]);
      const u = clamp((d - 0.55) / (span - 0.55), 0, 1);
      w[i] = u * u;
    }
    geo.setAttribute('flexw', new THREE.BufferAttribute(w, 1));
  }

  glassMaterial({ f0, absorb, tint, rim, body = 0 }) {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: G.VERT, fragmentShader: G.GLASS_FRAG,
      defines: { ...this.env.defines },
      uniforms: {
        uEnv: this.U.uEnv, uEnvRot: this.U.uEnvRot, uEnvInt: this.U.uEnvInt, uKeyDir: this.U.uKeyDir, uKeyColor: this.U.uKeyColor,
        uF0: { value: f0 }, uAbsorb: { value: absorb }, uTint: { value: new THREE.Vector3(...tint) }, uRim: { value: rim }, uBody: { value: body },
      },
      transparent: true, depthWrite: false, side: THREE.FrontSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
  }

  buildOil() {
    const mat = this.glassMaterial({ f0: 0.085, absorb: 0.16, tint: [1.0, 0.86, 0.52], rim: 0.62, body: 0.42 });
    mat.side = THREE.DoubleSide;
    this.oil = this.reg.extras.filter((e) => e.kind === 'oil').map((e) => {
      const mesh = this.addMesh(e.geo, mat, this.glassScene);
      mesh.visible = false;
      return { e, mesh };
    });
  }

  // extra objects (tools, table, motes) are posed by a callback each sample
  addProp(geo, matKey, fin, pose) {
    const mesh = this.addMesh(geo, this.material(matKey, fin, null));
    mesh.frustumCulled = false;
    (this.props || (this.props = [])).push({ mesh, pose, m: new THREE.Matrix4() });
    return mesh;
  }

  setMotes(count = 520) {
    const rnd = mulberry32(0xd057);
    const base = [], size = [], br = [];
    for (let i = 0; i < count; i++) {
      base.push([(rnd() - 0.5) * 56, (rnd() - 0.5) * 56, 0.6 + Math.pow(rnd(), 1.4) * 17, rnd() * TAU2, rnd() * TAU2, 0.4 + rnd()]);
      size.push(0.014 + Math.pow(rnd(), 3) * 0.055);
      br.push(0.04 + Math.pow(rnd(), 2) * 0.30);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('msize', new THREE.Float32BufferAttribute(size, 1));
    g.setAttribute('mbright', new THREE.Float32BufferAttribute(br, 1));
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: G.MOTE_VERT, fragmentShader: G.MOTE_FRAG,
      uniforms: { uPixScale: { value: 1000 }, uKeyColor: this.U.uKeyColor },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.matrixAutoUpdate = false; pts.matrixWorldAutoUpdate = false; pts.renderOrder = 20;
    this.glassScene.add(pts);
    this.motes = { base, g, mat, pts };
  }

  poseMotes(t) {
    if (!this.motes) return;
    const { base, g } = this.motes;
    const a = g.attributes.position.array;
    for (let i = 0; i < base.length; i++) {
      const [x, y, z, p, q, s] = base[i];
      a[3 * i] = x + 0.8 * Math.sin(0.11 * s * t + p) + 0.045 * t * Math.cos(q);
      a[3 * i + 1] = y + 0.8 * Math.cos(0.09 * s * t + q) + 0.045 * t * Math.sin(q);
      a[3 * i + 2] = z + 0.35 * Math.sin(0.13 * s * t + p + q);
    }
    g.attributes.position.needsUpdate = true;
  }

  buildPost() {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.accumMat = mk(G.ACCUM_FRAG, { uTex: { value: this.sampleRT.texture }, uWeight: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.brightMat = mk(G.BRIGHT_FRAG, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 1.25 } });
    this.downMat = mk(G.DOWN_FRAG, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.compMat = mk(G.COMPOSITE_FRAG, {
      uTex: { value: this.accumRT.texture }, uB1: { value: this.bloom[1].texture }, uB2: { value: this.bloom[2].texture }, uB3: { value: this.bloom[3].texture }, uB4: { value: this.bloom[4].texture },
      uExposure: { value: 1 }, uBloom: { value: 0.16 }, uFade: { value: 1 }, uFrame: { value: 0 }, uVignette: { value: 0.16 }, uGrain: { value: 0.016 },
      uRes: { value: new THREE.Vector2(this.width, this.height) },
    });
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.quadScene, this.quadCam);
  }

  // ---- pose every part at film time t -------------------------------------
  pose(t, thr) {
    const st = K.state(t);
    const groups = K.groupMatrices(st);
    for (const pm of this.partMeshes) {
      const part = pm.part;
      // the hairspring is pinned to the cage at its stud: draw in cage frame
      const g = part.dynamic === 'hairspring' ? { ...groups, balance: groups.cage } : groups;
      let m = K.partMatrix(part, t, g, this.reg, pm.m);
      if (m && !arrived(part, t, thr)) m = null;
      for (const mesh of pm.list) {
        mesh.visible = !!m;
        if (m) { mesh.matrix.copy(m); mesh.matrixWorld.copy(m); }
      }
    }
    const tmp = new THREE.Matrix4();
    for (const o of this.oil) {
      const e = o.e;
      const ride = e.ride ? this.reg.get(e.ride) : null;
      let vis = e.t0 < 0 || t >= e.t0;
      let off = null;
      if (ride) { const a = K.assemblyAt(ride, t); vis = vis && a.vis && arrived(ride, t, thr); off = a.off; }
      o.mesh.visible = vis;
      if (!vis) continue;
      const m = o.mesh.matrix.copy(groups[e.group]);
      if (off) m.multiply(tmp.makeTranslation(...off));
      m.multiply(tmp.makeTranslation(e.x, e.y, e.z));
      if (e.t0 >= 0) { const k = clamp((t - e.t0) / 0.28, 0.02, 1); const s = Math.cbrt(k * k * (3 - 2 * k)); m.multiply(tmp.makeScale(s, s, s)); }
      o.mesh.matrixWorld.copy(m);
    }
    for (const p of this.props || []) {
      const m = p.pose(t, p.m, st, groups);
      p.mesh.visible = !!m;
      if (m) { p.mesh.matrix.copy(m); p.mesh.matrixWorld.copy(m); }
    }
    this.U.uTheta.value = st.theta;
    const d = K.clickDisplacement(st.click);
    this.U.uFlex.value.set(d[0], d[1]);
    return st;
  }

  updateSpring(st) {
    const key = st.springW.toFixed(4) + ',' + st.springFrac.toFixed(4);
    if (key === this.springKey || !this.springMesh) return;
    this.springKey = key;
    const old = this.springMesh.geometry;
    // built from the rounded values, so the mesh never depends on render order
    const g = mainspringGeometry(+st.springW.toFixed(4), +st.springFrac.toFixed(4), 2.4);
    this.springMesh.geometry = g;
    const part = this.reg.get('barrel.spring');
    if (old !== part.meshes[0].geo) old.dispose();
  }

  setDepthMaterials(on) {
    for (const c of this.scene.children) c.material = on ? c.userData.mat.userData.depth : c.userData.mat;
  }

  renderDepth(target, dir, centre, ext) {
    const c = this.lightCam;
    c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext;
    const dist = ext + 40;
    c.near = 0.5; c.far = dist + ext + 40;
    c.position.copy(centre).addScaledVector(dir, dist);
    c.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.97) c.up.set(1, 0, 0);
    c.lookAt(centre);
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    this.gl.setRenderTarget(target);
    this.gl.clear(true, true, false);
    this.gl.render(this.scene, c);
    return c.far - c.near;
  }

  // shot: {pos, target, up, fov, focus, aperture, envEuler, envInt, key, exposure, shadowExt, shadowCentre, ...}
  render(t, cameraFn, frame = Math.round(t * 30)) {
    const r = this.gl, U = this.U, N = this.samples;
    r.info.reset();
    const base = cameraFn(t, t);
    const stC = K.state(t);
    this.updateSpring(stC);
    U.uFrame.value = 0;           // sampling pattern fixed: stable from frame to frame
    this.poseMotes(t);

    const envM = new THREE.Matrix4().makeRotationFromEuler(base.envEuler);
    U.uEnvRot.value.setFromMatrix4(envM);
    U.uEnvInt.value = base.envInt;
    // key light: a shot direction, else the main softbox as seen in the world
    const keyW = base.keyDir ? base.keyDir.clone() : KEY_ENV_DIR.clone().applyMatrix4(envM.clone().transpose()).normalize();
    U.uKeyColor.value.set(...base.key);
    const kx = new THREE.Vector3(0, 0, 1).cross(keyW).normalize(), ky = new THREE.Vector3().crossVectors(keyW, kx);

    r.setRenderTarget(this.accumRT);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    this.accumMat.uniforms.uWeight.value = 1 / N;

    const cam = this.camera;
    const background = new THREE.Color().setRGB(...(base.background || [0.0042, 0.0042, 0.0048]), THREE.LinearSRGBColorSpace);
    const keyDir = new THREE.Vector3();
    for (let s = 0; s < N; s++) {
      const S = this.table[s];
      const ts = clamp(t + S.time * this.shutter, 0, 59.9999);
      this.pose(ts, S.fade);
      const sh = cameraFn(ts, t);
      U.uSample.value = s;

      // shadow map for a jittered point of the key softbox
      keyDir.copy(keyW).addScaledVector(kx, S.key[0] * (base.keySize ?? 0.16)).addScaledVector(ky, S.key[1] * (base.keySize ?? 0.16)).normalize();
      this.setDepthMaterials(true);
      U.uShadowTexel.value = 1 / this.shadowRT.width;
      const rangeK = this.renderDepth(this.shadowRT, keyDir, sh.shadowCentre, sh.shadowExt);
      U.uShadowMatrix.value.multiplyMatrices(this.lightCam.projectionMatrix, this.lightCam.matrixWorldInverse);
      this.renderDepth(this.aoRT, S.ao, sh.shadowCentre, sh.shadowExt);
      U.uAOMatrix.value.multiplyMatrices(this.lightCam.projectionMatrix, this.lightCam.matrixWorldInverse);
      U.uAODir.value.copy(S.ao);
      U.uKeyDir.value.copy(keyDir);
      this.setDepthMaterials(false);

      // thin-lens camera: shift the eye over the aperture, keep the focal plane
      const dist = sh.pos.distanceTo(sh.target);
      cam.fov = sh.fov;
      cam.near = Math.max(0.5, dist * 0.08);
      cam.far = dist * 6 + 200;
      cam.position.copy(sh.pos);
      cam.up.copy(sh.up);
      cam.lookAt(sh.target);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      const F = sh.focus;
      const dx = S.lens[0] * sh.aperture, dy = S.lens[1] * sh.aperture;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(right, dx).addScaledVector(up, dy);
      cam.updateMatrixWorld(true);
      const pe = cam.projectionMatrix.elements;
      pe[8] -= pe[0] * dx / F;
      pe[9] -= pe[5] * dy / F;
      pe[8] += 2 * S.pixel[0] / this.width;
      pe[9] += 2 * S.pixel[1] / this.height;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

      r.setRenderTarget(this.sampleRT);
      r.setClearColor(background, 1);
      r.clear(true, true, false);
      r.render(this.scene, cam);
      if (this.motes) this.motes.mat.uniforms.uPixScale.value = this.height / (2 * Math.tan(sh.fov * DEG / 2));
      r.render(this.glassScene, cam);

      this.pass(this.accumMat, this.accumRT);
    }

    // bloom on glints only
    const B = this.bloom;
    this.brightMat.uniforms.uTex.value = this.accumRT.texture;
    this.brightMat.uniforms.uTexel.value.set(1 / this.width, 1 / this.height);
    this.brightMat.uniforms.uThresh.value = 1.5 / base.exposure;
    this.pass(this.brightMat, B[0]);
    for (let i = 1; i < B.length; i++) {
      this.downMat.uniforms.uTex.value = B[i - 1].texture;
      this.downMat.uniforms.uTexel.value.set(1 / B[i - 1].width, 1 / B[i - 1].height);
      this.pass(this.downMat, B[i]);
    }
    const u = this.compMat.uniforms;
    u.uExposure.value = base.exposure;
    u.uBloom.value = base.bloom ?? 0.14;
    u.uFade.value = base.fade ?? 1;
    u.uFrame.value = frame;
    this.pass(this.compMat, null);
    return stC;
  }

  // block until the GPU has finished (used by capture and live pacing)
  finish() {
    const ctx = this.gl.getContext();
    const px = new Uint8Array(4);
    ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
  }
}
