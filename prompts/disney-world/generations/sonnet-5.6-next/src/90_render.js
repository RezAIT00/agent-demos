// ───────────────────────────── camera + frame pipeline ─────────────────────────────
const VIEW = {
  fov: 25.5,
  pitch: THREE.MathUtils.degToRad(31),
  dist: 1030,
  target: new THREE.Vector3(0, -3.5, 0),
  swing: THREE.MathUtils.degToRad(25),
  zoom: 0.045,
};

function poseCamera(camera, t) {
  const ph = TAU * (t / T_LOOP);
  const az = VIEW.swing * Math.sin(ph);
  const dist = VIEW.dist * (1 - VIEW.zoom * 0.5 * (1 - Math.cos(ph)));
  const cp = Math.cos(VIEW.pitch), sp = Math.sin(VIEW.pitch);
  camera.fov = VIEW.fov;
  camera.position.set(VIEW.target.x + Math.sin(az) * cp * dist, VIEW.target.y + sp * dist, VIEW.target.z + Math.cos(az) * cp * dist);
  camera.lookAt(VIEW.target);
  const dbg = window.__debugCam;
  if (dbg) {
    camera.position.set(...dbg.pos);
    camera.lookAt(new THREE.Vector3(...dbg.target));
    camera.fov = dbg.fov || VIEW.fov;
  }
  const d = camera.position.distanceTo(dbg ? new THREE.Vector3(...dbg.target) : VIEW.target);
  camera.near = Math.max(1, d - 520);
  camera.far = d + 900;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

const FSQ_VERT = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

class Pipeline {
  constructor(renderer, scene, fxScene, camera, sky, sunLight) {
    Object.assign(this, { renderer, scene, fxScene, camera, sky, sunLight });
    this.quadGeo = new THREE.BufferGeometry();
    this.quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(this.quadGeo, null);
    this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene();
    this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.reflCam = new THREE.PerspectiveCamera();
    this.water = null;
    this.makeMaterials();
    this.w = 0;
  }
  mat(frag, uniforms, extra = {}) {
    return new THREE.ShaderMaterial({ vertexShader: FSQ_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
  }
  makeMaterials() {
    this.aoMat = this.mat(`
      precision highp float;
      uniform sampler2D tDepth; uniform mat4 uProj; uniform mat4 uInvProj; uniform vec2 uTexel; uniform float uSeed; uniform float uRadius; uniform float uStrength;
      varying vec2 vUv;
      vec3 viewPos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main() {
        float d0 = texture2D(tDepth, vUv).x;
        if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec3 P = viewPos(vUv);
        vec3 r = viewPos(vUv + vec2(uTexel.x, 0.0)) - P, l = P - viewPos(vUv - vec2(uTexel.x, 0.0));
        vec3 u = viewPos(vUv + vec2(0.0, uTexel.y)) - P, b = P - viewPos(vUv - vec2(0.0, uTexel.y));
        vec3 dx = abs(r.z) < abs(l.z) ? r : l;
        vec3 dy = abs(u.z) < abs(b.z) ? u : b;
        vec3 N = normalize(cross(dx, dy));
        float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float ang = (ign + uSeed) * 6.2831853;
        vec3 T = normalize(vec3(cos(ang), sin(ang), 0.0) - N * dot(vec3(cos(ang), sin(ang), 0.0), N));
        vec3 B = cross(N, T);
        float occ = 0.0;
        const int NS = 14;
        for (int i = 0; i < NS; i++) {
          float fi = (float(i) + fract(ign * 7.13 + uSeed * 3.7)) / float(NS);
          float phi = float(i) * 2.399963 + uSeed * 11.0;
          float rr = sqrt(fi);
          vec3 s = T * cos(phi) * rr + B * sin(phi) * rr + N * sqrt(max(0.0, 1.0 - fi));
          float len = uRadius * (0.18 + 0.82 * fract(fi * 3.77 + ign));
          vec3 Q = P + N * 0.12 + s * len;
          vec4 c = uProj * vec4(Q, 1.0);
          vec2 uv = c.xy / c.w * 0.5 + 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
          float sz = viewPos(uv).z;
          float diff = sz - Q.z;
          if (diff > 0.08) occ += 1.0 - smoothstep(uRadius * 0.9, uRadius * 2.6, diff);
        }
        float ao = clamp(1.0 - occ / float(NS) * uStrength, 0.0, 1.0);
        gl_FragColor = vec4(vec3(ao), 1.0);
      }`, {
      tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() },
      uTexel: { value: new THREE.Vector2() }, uSeed: { value: 0 }, uRadius: { value: 2.6 }, uStrength: { value: 1.05 },
    });
    this.aoApply = this.mat(`
      uniform sampler2D tAO; uniform vec2 uTexel; uniform float uBlur; varying vec2 vUv;
      void main() {
        float a = texture2D(tAO, vUv).r;
        if (uBlur > 0.5) {
          a = 0.0;
          for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) a += texture2D(tAO, vUv + (vec2(i, j) + 0.5) * uTexel).r;
          a /= 16.0;
        }
        // tint occlusion slightly violet so contact shadows stay colourful
        gl_FragColor = vec4(mix(vec3(0.20, 0.13, 0.24), vec3(1.0), a), 1.0);
      }`, { tAO: { value: null }, uTexel: { value: new THREE.Vector2() }, uBlur: { value: 0 } }, {
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true,
    });
    this.accMat = this.mat(`uniform sampler2D tSrc; uniform float uW; varying vec2 vUv; void main() { gl_FragColor = vec4(max(texture2D(tSrc, vUv).rgb, 0.0) * uW, uW); }`,
      { tSrc: { value: null }, uW: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.downMat = this.mat(`
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uPre; varying vec2 vUv;
      vec3 S(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
      vec3 pre(vec3 c) {
        if (uPre < 0.5) return c;
        float l = max(c.r, max(c.g, c.b));
        float knee = 0.35, thr = 1.18;
        float s = clamp(l - thr + knee, 0.0, 2.0 * knee); s = s * s / (4.0 * knee + 1e-4);
        float k = max(s, l - thr) / max(l, 1e-4);
        return min(c * k, vec3(14.0));
      }
      void main() {
        vec3 a = S(-2.,2.), b = S(0.,2.), c = S(2.,2.), d = S(-2.,0.), e = S(0.,0.), f = S(2.,0.), g = S(-2.,-2.), h = S(0.,-2.), i = S(2.,-2.);
        vec3 j = S(-1.,1.), k = S(1.,1.), l = S(-1.,-1.), m = S(1.,-1.);
        vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
        gl_FragColor = vec4(pre(o), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uPre: { value: 0 } });
    this.upMat = this.mat(`
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uW; varying vec2 vUv;
      vec3 S(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
      void main() {
        vec3 o = S(0.,0.) * 4.0 + (S(-1.,0.) + S(1.,0.) + S(0.,-1.) + S(0.,1.)) * 2.0 + S(-1.,-1.) + S(1.,-1.) + S(-1.,1.) + S(1.,1.);
        gl_FragColor = vec4(o / 16.0 * uW, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.compMat = this.mat(`
      uniform sampler2D tHdr; uniform sampler2D tBloom; uniform float uBloom; uniform float uExposure; varying vec2 vUv;
      vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c) {
        const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        c *= uExposure / 0.6;
        c = I * c; c = rrt(c); c = O * c;
        return clamp(c, 0.0, 1.0);
      }
      vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec3 hdr = texture2D(tHdr, vUv).rgb;
        vec3 bl = texture2D(tBloom, vUv).rgb;
        vec3 c = toSrgb(aces(hdr + bl * uBloom));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 1.17);                                    // saturation
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);                    // gentle contrast
        float shadowW = 1.0 - smoothstep(0.0, 0.55, l);
        c += vec3(0.006, -0.002, 0.022) * shadowW;                    // cool shadows
        c *= mix(vec3(1.0), vec3(1.025, 1.0, 0.965), smoothstep(0.45, 1.0, l)); // warm highlights
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q, q) * 0.22;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { tHdr: { value: null }, tBloom: { value: null }, uBloom: { value: 0.62 }, uExposure: { value: 0.93 } });
    this.outMat = this.mat(`
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uSS; varying vec2 vUv;
      void main() {
        vec3 c;
        if (uSS > 1.5) {
          // 4x4 separable filter with small negative lobes: crisp 2x downscale
          float w[4]; w[0] = -0.045; w[1] = 0.545; w[2] = 0.545; w[3] = -0.045;
          c = vec3(0.0);
          for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++)
            c += texture2D(tSrc, vUv + (vec2(i, j) - 1.5) * uTexel).rgb * w[i] * w[j];
        } else c = texture2D(tSrc, vUv).rgb;
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 24634.6345) - 1.0;
        gl_FragColor = vec4(clamp(c + n / 255.0, 0.0, 1.0), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSS: { value: 1 } });
  }

  setSize(w, h, ss, msaa) {
    this.outW = w; this.outH = h; this.ss = ss;
    this.w = Math.round(w * ss); this.h = Math.round(h * ss);
    const W = this.w, H = this.h;
    const hf = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: false };
    for (const k of ['rtMain', 'rtAO', 'rtAcc', 'rtLdr', 'rtRefl']) this[k]?.dispose();
    this.bloomRT?.forEach((r) => r.dispose());
    this.rtMain = new THREE.WebGLRenderTarget(W, H, { ...hf, depthBuffer: true, samples: msaa });
    this.rtMain.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.rtAO = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    this.rtAcc = new THREE.WebGLRenderTarget(W, H, hf);
    this.rtLdr = new THREE.WebGLRenderTarget(W, H, hf);
    this.rtRefl = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...hf, depthBuffer: true });
    waterU.uReflTex.value = this.rtRefl.texture;
    this.bloomRT = [];
    let bw = W >> 1, bh = H >> 1;
    const levels = ss > 1.5 ? 7 : 6;
    for (let i = 0; i < levels; i++) {
      this.bloomRT.push(new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), hf));
      bw >>= 1; bh >>= 1;
    }
  }

  pass(material, target, clear = false) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    if (clear) this.renderer.clear();
    this.renderer.render(this.qScene, this.qCam);
  }

  renderReflection() {
    const cam = this.camera, rc = this.reflCam, r = this.renderer;
    const h = WATER_Y;
    const camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const look = camPos.clone().add(fwd);
    rc.position.set(camPos.x, 2 * h - camPos.y, camPos.z);
    rc.up.set(up.x, -up.y, up.z);
    rc.lookAt(look.x, 2 * h - look.y, look.z);
    rc.near = cam.near; rc.far = cam.far;
    rc.updateMatrixWorld(true);
    rc.projectionMatrix.copy(cam.projectionMatrix);
    waterU.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    // oblique near plane so nothing below the water leaks into the mirror
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -h + 0.06).applyMatrix4(rc.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = rc.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w;
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    if (this.water) this.water.visible = false;
    this.setSkyCamera(rc);
    r.setRenderTarget(this.rtRefl);
    r.clear();
    r.render(this.scene, rc);
    r.render(this.fxScene, rc);
    if (this.water) this.water.visible = true;
  }

  setSkyCamera(cam) {
    const u = this.sky.material.uniforms;
    u.uInvProj.value.copy(this.camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(cam.matrixWorld);
    u.uPitch.value = VIEW.pitch;
    u.uTanHalf.value = Math.tan(THREE.MathUtils.degToRad(VIEW.fov / 2));
  }

  /** render one frame with `samples` accumulated sub-frames */
  render(samples) {
    const r = this.renderer, cam = this.camera;
    const W = this.w, H = this.h;
    const sunBase = SUN_DIR.clone();
    const t1 = new THREE.Vector3().crossVectors(sunBase, new THREE.Vector3(0, 1, 0)).normalize();
    const t2 = new THREE.Vector3().crossVectors(sunBase, t1).normalize();
    const halton = (i, b) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v; };
    r.autoClear = false;
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(this.rtAcc);
    r.clear();
    for (let s = 0; s < samples; s++) {
      if (samples > 1) {
        cam.setViewOffset(W, H, halton(s + 1, 2) - 0.5, halton(s + 1, 3) - 0.5, W, H);
        const a = s * 2.399963, rad = Math.sqrt((s + 0.5) / samples) * 0.02;
        const d = sunBase.clone().addScaledVector(t1, Math.cos(a) * rad).addScaledVector(t2, Math.sin(a) * rad).normalize();
        this.sunLight.position.copy(d).multiplyScalar(600);
      } else {
        cam.clearViewOffset();
        this.sunLight.position.copy(sunBase).multiplyScalar(600);
      }
      cam.updateProjectionMatrix();
      this.sunLight.updateMatrixWorld();
      r.shadowMap.needsUpdate = true;
      // the mirror image barely changes between sub-samples, so refresh it on a few only
      if (s === 0) this.renderReflection();
      this.setSkyCamera(cam);
      r.setRenderTarget(this.rtMain);
      r.clear();
      r.render(this.scene, cam);
      // ambient occlusion
      const am = this.aoMat.uniforms;
      am.tDepth.value = this.rtMain.depthTexture;
      am.uProj.value.copy(cam.projectionMatrix);
      am.uInvProj.value.copy(cam.projectionMatrixInverse);
      am.uTexel.value.set(1 / W, 1 / H);
      am.uSeed.value = fract(s * 0.618034 + 0.17);
      this.pass(this.aoMat, this.rtAO);
      this.aoApply.uniforms.tAO.value = this.rtAO.texture;
      this.aoApply.uniforms.uTexel.value.set(1 / W, 1 / H);
      this.aoApply.uniforms.uBlur.value = samples > 4 ? 0 : 1;
      this.pass(this.aoApply, this.rtMain);
      r.setRenderTarget(this.rtMain);
      r.render(this.fxScene, cam);
      this.accMat.uniforms.tSrc.value = this.rtMain.texture;
      this.accMat.uniforms.uW.value = 1 / samples;
      this.pass(this.accMat, this.rtAcc);
    }
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    // bloom pyramid
    let src = this.rtAcc;
    for (let i = 0; i < this.bloomRT.length; i++) {
      const dst = this.bloomRT[i];
      this.downMat.uniforms.tSrc.value = src.texture;
      this.downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.downMat.uniforms.uPre.value = i === 0 ? 1 : 0;
      this.pass(this.downMat, dst, true);
      src = dst;
    }
    for (let i = this.bloomRT.length - 1; i > 0; i--) {
      const a = this.bloomRT[i], b = this.bloomRT[i - 1];
      this.upMat.uniforms.tSrc.value = a.texture;
      this.upMat.uniforms.uTexel.value.set(1 / a.width, 1 / a.height);
      this.upMat.uniforms.uW.value = 0.82;
      this.pass(this.upMat, b);
    }
    this.compMat.uniforms.tHdr.value = this.rtAcc.texture;
    this.compMat.uniforms.tBloom.value = this.bloomRT[0].texture;
    this.pass(this.compMat, this.rtLdr);
    this.outMat.uniforms.tSrc.value = this.rtLdr.texture;
    this.outMat.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.outMat.uniforms.uSS.value = this.ss;
    this.pass(this.outMat, null);
  }
}
