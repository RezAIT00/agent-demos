// Frame engine: multi-sample accumulation renderer (AA, depth of field, soft area-light shadows,
// sky occlusion and motion blur all come from the same jittered samples), HDR post, 2D compositing.
import * as THREE from 'three';
import { LU, depthMaterial } from './material.js';
import { CURVE } from './glsl.js';
import { curveFor } from './data.js';
import { halton, W, H } from './util.js';

const QUAD_VERT = /* glsl */`out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const quadGeo = new THREE.PlaneGeometry(2, 2);

function shaderPass(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT,
    fragmentShader: 'precision highp float; layout(location=0) out highp vec4 outColor; in vec2 vUv;\n' + frag,
    uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  }, extra));
}

export class Engine {
  constructor() {
    this.stage = document.getElementById('stage');
    this.g = this.stage.getContext('2d', { alpha: false });
    this.gl = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.gl, alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    THREE.ColorManagement.enabled = false;
    this.samplesOverride = 0;
    this.layers = new Map();
    this.quadScene = new THREE.Scene();
    this.quad = new THREE.Mesh(quadGeo);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const rt = (w, h, type, depth) => new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: !!depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.sampleRT = rt(W, H, THREE.HalfFloatType, true);
    this.accumRT = rt(W, H, THREE.FloatType, false);
    this.depthRT = rt(W, H, THREE.UnsignedByteType, true);
    this.depthRT.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType);
    const shadowRT = (n) => {
      const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, depthBuffer: true });
      t.depthTexture = new THREE.DepthTexture(n, n, THREE.FloatType);
      t.depthTexture.minFilter = THREE.NearestFilter; t.depthTexture.magFilter = THREE.NearestFilter;
      return t;
    };
    this.keyRT = shadowRT(2048);
    this.skyRT = shadowRT(1536);
    this.keyCam = new THREE.OrthographicCamera();
    this.skyCam = new THREE.OrthographicCamera();

    this.addMat = shaderPass('uniform sampler2D t; uniform float w; void main(){ outColor = texture(t, vUv) * w; }',
      { t: { value: null }, w: { value: 1 } },
      { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });

    // bloom chain
    this.bloomRTs = [];
    for (let i = 1; i <= 6; i++) this.bloomRTs.push(rt(W >> i, H >> i, THREE.HalfFloatType));
    this.bloomDown = shaderPass(/* glsl */`uniform sampler2D t; uniform vec2 px; uniform float thr;
      void main(){ vec4 s = vec4(0.0);
        s += texture(t, vUv + px*vec2(-1.0,-1.0)); s += texture(t, vUv + px*vec2(1.0,-1.0));
        s += texture(t, vUv + px*vec2(-1.0,1.0)); s += texture(t, vUv + px*vec2(1.0,1.0)); s *= 0.25;
        if(thr >= 0.0){ float l = max(s.r, max(s.g, s.b)); float k = max(l - thr, 0.0)/max(l,1e-4); s.rgb = min(s.rgb*k, vec3(30.0)); }
        outColor = s; }`, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: -1 } });
    this.bloomUp = shaderPass(/* glsl */`uniform sampler2D t; uniform vec2 px; uniform float w;
      void main(){ vec4 s = texture(t,vUv)*4.0;
        s += texture(t,vUv+px*vec2(-1,0))*2.0 + texture(t,vUv+px*vec2(1,0))*2.0 + texture(t,vUv+px*vec2(0,-1))*2.0 + texture(t,vUv+px*vec2(0,1))*2.0;
        s += texture(t,vUv+px*vec2(-1,-1)) + texture(t,vUv+px*vec2(1,-1)) + texture(t,vUv+px*vec2(-1,1)) + texture(t,vUv+px*vec2(1,1));
        outColor = s/16.0*w; }`, { t: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

    this.postMat = shaderPass(/* glsl */`
      uniform sampler2D tAcc, tBloom; uniform float uExposure, uBloom, uContrast, uSat, uGrain, uFrame, uBloomAlpha, uShoulder;
      uniform vec3 uWB, uLift, uGamma, uGain; uniform vec4 uVig; uniform vec2 uVigC;
      ${CURVE}
      float h12(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 shoulder(vec3 x){ float k = uShoulder; vec3 o = max(x-k, 0.0); return min(x, vec3(k)) + (1.0-k)*(1.0-exp(-o/(1.0-k))); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,0.0), vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      void main(){
        vec4 acc = texture(tAcc, vUv); float a = clamp(acc.a, 0.0, 1.0);
        vec3 c = a > 1e-4 ? acc.rgb / a : acc.rgb;
        vec3 bl = texture(tBloom, vUv).rgb * uBloom;
        c += bl / max(a, 0.35);
        a = max(a, clamp(dot(bl, vec3(0.3,0.6,0.1))*uBloomAlpha, 0.0, 1.0));
        c *= uExposure * uWB;
        float lum = dot(c, vec3(0.2126,0.7152,0.0722));
        c = mix(c, vec3(lum), clamp((lum-1.2)*0.25, 0.0, 0.5));
        c = toSRGB(shoulder(c));
        c = uLift + c*(uGain - uLift);
        c = pow(max(c, 0.0), 1.0/uGamma);
        c = (c - 0.5)*uContrast + 0.5;
        float l2 = dot(c, vec3(0.2126,0.7152,0.0722));
        c = mix(vec3(l2), c, uSat);
        vec2 q = (vUv - uVigC) * vec2(1.7778, 1.0);
        c *= 1.0 - uVig.x*smoothstep(uVig.y, uVig.z, length(q));
        c += (h12(gl_FragCoord.xy + uFrame*vec2(13.17, 7.31)) - 0.5) * uGrain * (1.0 - 0.5*l2);
        c = shotCurve(clamp(c, 0.0, 1.0));
        outColor = vec4(c*a, a);
      }`, {
      tAcc: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.05 }, uContrast: { value: 1 }, uSat: { value: 1 },
      uGrain: { value: 0.012 }, uFrame: { value: 0 }, uBloomAlpha: { value: 0.0 }, uShoulder: { value: 0.72 },
      uWB: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uVig: { value: new THREE.Vector4(0, 0.5, 1.2, 0) }, uVigC: { value: new THREE.Vector2(0.5, 0.5) },
      uLut: { value: Array.from({ length: 27 }, (_, i) => (i % 9) / 8) },
    });

    const dbg = this.renderer.getContext().getExtension('WEBGL_debug_renderer_info');
    this.gpuName = dbg ? this.renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
    this.renderer.getContext().getExtension('EXT_float_blend');
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  fitShadowCam(cam, dir, center, radius) {
    const d = dir.clone().normalize();
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near = 1; cam.far = radius * 6;
    cam.position.copy(center).addScaledVector(d, radius * 3);
    cam.up.set(0, 1, 0);
    if (Math.abs(d.y) > 0.98) cam.up.set(0, 0, -1);
    cam.lookAt(center);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  setEnv(env) {
    const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    LU.uEnvTop.value.copy(V(env.top || [0.5, 0.5, 0.5]));
    LU.uEnvHor.value.copy(V(env.hor || [0.35, 0.35, 0.35]));
    LU.uEnvBot.value.copy(V(env.bot || [0.15, 0.12, 0.1]));
    const boxes = env.boxes || [];
    LU.uNBox.value = Math.min(6, boxes.length);
    boxes.slice(0, 6).forEach((b, i) => {
      const d = V(b.dir).normalize();
      let t = new THREE.Vector3(0, 1, 0).cross(d);
      if (t.lengthSq() < 1e-4) t.set(1, 0, 0);
      t.normalize();
      if (b.roll) t.applyAxisAngle(d, b.roll);
      LU.uBoxD.value[i].set(d.x, d.y, d.z, b.w);
      LU.uBoxT.value[i].set(t.x, t.y, t.z, b.h);
      LU.uBoxC.value[i].copy(V(b.color));
    });
  }

  // spec: {scene, camera, samples, dof:{aperture, focus}, motion(dt), lights:{key:{dir,color,soft}, sky:{color,horizon,axis}, amb:{top,bot}, points:[{pos,color,radius}]},
  //        env, shadow:{center, radius}, grade:{...}, clear:[r,g,b]|null, fx: THREE.Scene, frame}
  render3D(spec) {
    const r = this.renderer;
    const { scene, camera } = spec;
    const N = this.samplesOverride || spec.samples || 32;
    const L = spec.lights;
    const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    this.setEnv(spec.env || {});
    LU.uKeyColor.value.copy(V(L.key.color));
    const keyDir = V(L.key.dir).normalize();
    const keySoft = L.key.soft ?? 0.12;
    const skyAxis = V((L.sky && L.sky.axis) || [0, 1, 0.25]).normalize();
    LU.uSkyAxis.value.copy(skyAxis);
    LU.uAmbTop.value.copy(V((L.amb && L.amb.top) || [0.05, 0.05, 0.05]));
    LU.uAmbBot.value.copy(V((L.amb && L.amb.bot) || [0.03, 0.025, 0.02]));
    LU.uFillDir.value.copy(V((L.fill && L.fill.dir) || [0, 0.25, 1])).normalize();
    LU.uFillColor.value.copy(V((L.fill && L.fill.color) || [0, 0, 0]));
    const pts = L.points || [];
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      if (p) { LU.uPtPos.value[i].set(p.pos[0], p.pos[1], p.pos[2], p.radius); LU.uPtCol.value[i].copy(V(p.color)); }
      else LU.uPtCol.value[i].set(0, 0, 0);
    }
    LU.uTime.value = spec.frame || 0;
    const sh = spec.shadow || { center: [0, 0, 0], radius: 1500 };
    const center = V(sh.center);
    LU.uShadow.value.set(sh.pcf ?? 1.4, sh.bias ?? 0.0012, sh.normalOffset ?? sh.radius * 0.0022, sh.skyPcf ?? 2.5);

    // side vectors for the sky hemisphere
    const sa = new THREE.Vector3(1, 0, 0);
    if (Math.abs(skyAxis.x) > 0.9) sa.set(0, 0, 1);
    sa.addScaledVector(skyAxis, -sa.dot(skyAxis)).normalize();
    const sb = new THREE.Vector3().crossVectors(skyAxis, sa);
    const ka = new THREE.Vector3(1, 0, 0);
    if (Math.abs(keyDir.x) > 0.9) ka.set(0, 0, 1);
    ka.addScaledVector(keyDir, -ka.dot(keyDir)).normalize();
    const kb = new THREE.Vector3().crossVectors(keyDir, ka);

    camera.clearViewOffset();
    camera.updateMatrixWorld(true);
    // measured 2D camera drift (screen' = s*screen + t), applied as a lens window so detail stays sharp
    let vw = spec.view || { s: 1, tx: 0, ty: 0 };
    const baseQuat = camera.quaternion.clone();
    if (vw.rot) {
      // roll the camera about the lens axis, then fix the offset so the pivot is screen (0,0)
      const c = Math.cos(vw.rot), s = Math.sin(vw.rot), cx = W / 2, cy = H / 2;
      vw = { s: vw.s, tx: vw.tx + vw.s * (c * cx - s * cy) - vw.s * cx, ty: vw.ty + vw.s * (s * cx + c * cy) - vw.s * cy, rot: vw.rot };
      camera.rotateZ(vw.rot);
      camera.updateMatrixWorld(true);
    }
    const basePos = camera.position.clone();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const fpx = (H / 2) / Math.tan((camera.fov * Math.PI) / 360) * (camera.zoom || 1);
    const ap = (spec.dof && spec.dof.aperture) || 0;
    const focus = (spec.dof && spec.dof.focus) || basePos.length();

    r.setRenderTarget(this.accumRT);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);

    const noShadow = [];
    scene.traverse((o) => { if (o.isMesh && o.userData.noShadow) noShadow.push(o); });
    const sky = L.sky || { color: [0.3, 0.3, 0.3] };
    const skyHor = sky.horizon || sky.color;
    const order = [];
    for (let i = 0; i < N; i++) order.push(i);

    for (const i of order) {
      if (spec.motion) spec.motion(((i + 0.5) / N - 0.5));
      scene.updateMatrixWorld(true);
      const jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5;
      let u = 0, v = 0;
      if (ap > 0) {
        const rr = Math.sqrt((i + 0.5) / N), th = (i * 2.399963) % (Math.PI * 2);
        u = rr * Math.cos(th) * ap; v = rr * Math.sin(th) * ap;
      }
      camera.position.copy(basePos).addScaledVector(right, u).addScaledVector(up, v);
      camera.setViewOffset(W, H, (jx - vw.tx) / vw.s - (u * fpx) / focus, (jy - vw.ty) / vw.s + (v * fpx) / focus, W / vw.s, H / vw.s);
      camera.updateMatrixWorld(true);
      LU.uSeed.value = i + 1;

      // key: disk around the key direction
      const kr = Math.sqrt(halton(i + 1, 5)) * keySoft, kt = halton(i + 1, 7) * Math.PI * 2;
      const kd = keyDir.clone().addScaledVector(ka, Math.cos(kt) * kr).addScaledVector(kb, Math.sin(kt) * kr).normalize();
      LU.uKeyDir.value.copy(kd);
      // sky: uniform hemisphere (low discrepancy)
      const z = 1 - ((((i * 7) % N) + 0.5) / N) * 0.94;
      const phi = i * 2.399963 + 1.1;
      const s = Math.sqrt(Math.max(0, 1 - z * z));
      const sd = skyAxis.clone().multiplyScalar(z).addScaledVector(sa, Math.cos(phi) * s).addScaledVector(sb, Math.sin(phi) * s).normalize();
      LU.uSkyDir.value.copy(sd);
      const mixT = Math.pow(z, 0.6);
      LU.uSkyColor.value.set(
        skyHor[0] + (sky.color[0] - skyHor[0]) * mixT,
        skyHor[1] + (sky.color[1] - skyHor[1]) * mixT,
        skyHor[2] + (sky.color[2] - skyHor[2]) * mixT);

      // shadow maps
      this.fitShadowCam(this.keyCam, kd, center, sh.radius);
      this.fitShadowCam(this.skyCam, sd, center, sh.radius);
      LU.uKeyMat.value.multiplyMatrices(this.keyCam.projectionMatrix, this.keyCam.matrixWorldInverse);
      LU.uSkyMat.value.multiplyMatrices(this.skyCam.projectionMatrix, this.skyCam.matrixWorldInverse);
      for (const o of noShadow) o.visible = false;
      LU.uKeyMap.value = null; LU.uSkyMap.value = null;
      scene.overrideMaterial = depthMaterial;
      r.setRenderTarget(this.keyRT); r.clear(true, true, false); r.render(scene, this.keyCam);
      r.setRenderTarget(this.skyRT); r.clear(true, true, false); r.render(scene, this.skyCam);
      scene.overrideMaterial = null;
      for (const o of noShadow) o.visible = true;
      LU.uKeyMap.value = this.keyRT.depthTexture;
      LU.uSkyMap.value = this.skyRT.depthTexture;

      r.setRenderTarget(this.sampleRT);
      if (spec.clear) r.setClearColor(new THREE.Color(spec.clear[0], spec.clear[1], spec.clear[2]), 1);
      else r.setClearColor(0x000000, 0);
      r.clear(true, true, false);
      r.render(scene, camera);

      this.addMat.uniforms.t.value = this.sampleRT.texture;
      this.addMat.uniforms.w.value = 1 / N;
      this.pass(this.addMat, this.accumRT);
    }
    camera.position.copy(basePos);
    camera.clearViewOffset();
    if (spec.view) camera.setViewOffset(W, H, -vw.tx / vw.s, -vw.ty / vw.s, W / vw.s, H / vw.s);
    spec._restoreQuat = baseQuat;
    camera.updateMatrixWorld(true);
    if (spec.motion) { spec.motion(0); scene.updateMatrixWorld(true); }

    // single-pass volumetric layers (flames, smoke) composited over the accumulated image,
    // depth tested against one unjittered depth pass.
    if (spec.fx) {
      const hidden = [];
      scene.traverse((o) => { if (o.isMesh && (o.userData.noShadow || o.material.transparent) && o.visible) { o.visible = false; hidden.push(o); } });
      r.setRenderTarget(this.depthRT);
      r.setClearColor(0x000000, 0);
      r.clear(true, true, false);
      scene.overrideMaterial = depthMaterial;
      r.render(scene, camera);
      scene.overrideMaterial = null;
      hidden.forEach((o) => (o.visible = true));
      spec.fx.traverse((o) => {
        if (o.isMesh && o.material.uniforms) {
          if (o.material.uniforms.tDepth) o.material.uniforms.tDepth.value = this.depthRT.depthTexture;
          if (o.material.uniforms.uCamNF) o.material.uniforms.uCamNF.value.set(camera.near, camera.far);
        }
      });
      r.setRenderTarget(this.accumRT);
      r.render(spec.fx, spec.fxCamera || camera);
    }
    camera.quaternion.copy(spec._restoreQuat);
    camera.updateMatrixWorld(true);
    this.post(spec.grade || {}, spec.frame || 0);
    return this.gl;
  }

  post(gr, frame) {
    const r = this.renderer;
    const bloom = gr.bloom ?? 0.06;
    let src = this.accumRT.texture;
    for (let i = 0; i < this.bloomRTs.length; i++) {
      const t = this.bloomRTs[i];
      this.bloomDown.uniforms.t.value = src;
      const sw = i === 0 ? W : this.bloomRTs[i - 1].width, sh = i === 0 ? H : this.bloomRTs[i - 1].height;
      this.bloomDown.uniforms.px.value.set(0.5 / sw * (i === 0 ? 1 : 1.5), 0.5 / sh * (i === 0 ? 1 : 1.5));
      this.bloomDown.uniforms.thr.value = i === 0 ? (gr.bloomThreshold ?? 1.0) : -1;
      this.pass(this.bloomDown, t);
      src = t.texture;
    }
    for (let i = this.bloomRTs.length - 1; i > 0; i--) {
      const s = this.bloomRTs[i], d = this.bloomRTs[i - 1];
      this.bloomUp.uniforms.t.value = s.texture;
      this.bloomUp.uniforms.px.value.set(1 / s.width, 1 / s.height);
      this.bloomUp.uniforms.w.value = gr.bloomSpread ?? 0.75;
      this.pass(this.bloomUp, d);
    }
    const u = this.postMat.uniforms;
    u.tAcc.value = this.accumRT.texture;
    u.tBloom.value = this.bloomRTs[0].texture;
    u.uBloom.value = bloom;
    u.uBloomAlpha.value = gr.bloomAlpha ?? 0;
    u.uExposure.value = gr.exposure ?? 1;
    u.uShoulder.value = gr.shoulder ?? 0.72;
    u.uContrast.value = gr.contrast ?? 1;
    u.uSat.value = gr.sat ?? 1;
    u.uGrain.value = gr.grain ?? 0.012;
    u.uFrame.value = frame;
    u.uLut.value = curveFor(frame);
    const set = (k, v, d) => u[k].value.set(...(v || d));
    set('uWB', gr.wb, [1, 1, 1]); set('uLift', gr.lift, [0, 0, 0]); set('uGamma', gr.gamma, [1, 1, 1]); set('uGain', gr.gain, [1, 1, 1]);
    u.uVig.value.set(...(gr.vig || [0, 0.6, 1.3]), 0);
    u.uVigC.value.set(...(gr.vigC || [0.5, 0.5]));
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    this.pass(this.postMat, null);
  }

  // reusable 2D scratch canvases
  layer(name, w = W, h = H) {
    let c = this.layers.get(name);
    if (!c) {
      c = document.createElement('canvas'); c.width = w; c.height = h;
      this.layers.set(name, c);
    }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.clearRect(0, 0, c.width, c.height);
    return { c, g };
  }

  // full-screen GLSL pass over a 2D canvas (used for blurs, VHS, warps); result drawn back onto ctx.
  fxPass(ctx, src, frag, uniforms = {}, key = frag) {
    this.fxCache = this.fxCache || new Map();
    let m = this.fxCache.get(key);
    if (!m) {
      const u = { t: { value: null }, uRes: { value: new THREE.Vector2(W, H) } };
      for (const k in uniforms) u[k] = { value: uniforms[k] };
      m = shaderPass('uniform sampler2D t; uniform vec2 uRes;\n' + frag, u);
      this.fxCache.set(key, m);
    }
    for (const k in uniforms) m.uniforms[k].value = uniforms[k];
    if (!this.fxTex || this.fxTexSrc !== src) {
      if (this.fxTex) this.fxTex.dispose();
      this.fxTex = new THREE.CanvasTexture(src);
      this.fxTex.generateMipmaps = false; this.fxTex.minFilter = THREE.LinearFilter; this.fxTex.premultiplyAlpha = true;
      this.fxTexSrc = src;
    }
    this.fxTex.needsUpdate = true;
    m.uniforms.t.value = this.fxTex;
    const r = this.renderer;
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    this.pass(m, null);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(this.gl, 0, 0);
    ctx.restore();
  }
}
