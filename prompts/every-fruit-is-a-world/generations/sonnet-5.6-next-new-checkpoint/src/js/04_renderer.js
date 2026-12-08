// ---------------------------------------------------------------- film renderer: accumulation lens, shutter, sun, sky
const FS_VERT = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
function fsMat(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }, extra));
}
function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

class FilmRenderer {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, alpha: false, depth: false, stencil: false });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    r.info.autoReset = false;
    this.r = r;
    this.gl = r.getContext();
    this.gl.getExtension('EXT_float_blend');
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qscene = new THREE.Scene(); this.qscene.add(this.quad);
    this.qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.camera = new THREE.PerspectiveCamera(20.4, 0.8, 3, 9000);
    this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
    this.casters = [];
    this._initShadows();
    this._initPost();
    this.outW = 0;
  }

  _initShadows() {
    const make = (s) => {
      const dt = new THREE.DepthTexture(s, s, THREE.FloatType);
      dt.compareFunction = THREE.LessEqualCompare;
      dt.minFilter = dt.magFilter = THREE.LinearFilter;
      const rt = new THREE.WebGLRenderTarget(s, s, { depthTexture: dt, depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: false });
      return rt;
    };
    this.sh0 = make(4096); this.sh1 = make(4096); this.shSky = make(2048);
    for (const [rt] of [[this.sh0], [this.sh1], [this.shSky]]) { this.r.setRenderTarget(rt); this.r.clear(true, true, false); }
    GU.uShadow0.value = this.sh0.depthTexture;
    GU.uShadow1.value = this.sh1.depthTexture;
    GU.uSkyShadow.value = this.shSky.depthTexture;
  }

  setSize(outW, outH, ss) {
    const w = Math.round(outW * ss), h = Math.round(outH * ss);
    if (this.outW === outW && this.w === w) return;
    this.outW = outW; this.outH = outH; this.w = w; this.h = h;
    this.r.setSize(outW, outH, false);
    const dispose = (x) => x && x.dispose();
    [this.sceneRT, this.copyRT, this.accRT, this.blurRT, this.ldrRT].forEach(dispose);
    (this.bloom || []).forEach(dispose);
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, Object.assign({}, half, { depthBuffer: true }));
    this.copyRT = new THREE.WebGLRenderTarget(w, h, half);
    this.accRT = new THREE.WebGLRenderTarget(w, h, Object.assign({}, half, { type: THREE.FloatType }));
    this.blurRT = new THREE.WebGLRenderTarget(w, h, half);
    this.ldrRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.bloom = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6; i++) { this.bloom.push(new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), half)); bw >>= 1; bh >>= 1; }
    GU.uRes.value.set(w, h);
    GU.uRefract.value = this.copyRT.texture;
  }

  pass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.qscene, this.qcam);
  }

  _initPost() {
    this.mCopy = fsMat('uniform sampler2D tSrc; in vec2 vUv; out vec4 o; void main(){ o = texture(tSrc, vUv); }', { tSrc: { value: null } });
    this.mAcc = fsMat('uniform sampler2D tSrc; uniform float uW; in vec2 vUv; out vec4 o; void main(){ o = texture(tSrc, vUv)*uW; }', { tSrc: { value: null }, uW: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    // lens pass: in film mode closes the gaps between aperture samples, in live mode is a full gather depth of field
    this.mLens = fsMat(`
      uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFocus, uCocK, uScale, uMax; uniform int uTaps;
      in vec2 vUv; out vec4 o;
      float coc(float z){ return min(uMax, uCocK * abs(z - uFocus) / max(z, 1.0)); }
      void main(){
        vec4 c = texture(tSrc, vUv);
        float rc = coc(c.a) * uScale;
        float R = rc;
        // let strongly defocused neighbours in front bleed over
        for(int i=0;i<8;i++){
          float a = float(i)*0.785398 + 0.3;
          float d = uMax*uScale*0.55;
          vec4 s = texture(tSrc, vUv + vec2(cos(a),sin(a))*d*uPx);
          if (s.a < c.a - 2.0) R = max(R, min(coc(s.a)*uScale, d*1.3)*0.85);
        }
        if (R < 0.7) { o = c; return; }
        vec3 sum = c.rgb; float w = 1.0;
        float ang = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))))*6.2831853;
        for(int i=0;i<uTaps;i++){
          float r = sqrt((float(i)+0.5)/float(uTaps)) * R;
          float a = float(i)*2.39996323 + ang;
          vec2 off = vec2(cos(a),sin(a))*r;
          vec4 s = texture(tSrc, vUv + off*uPx);
          float sr = coc(s.a) * uScale;
          if (s.a > c.a + 1.0) sr = min(sr, rc);
          float k = smoothstep(r - 1.0, r + 1.0, sr + 0.5);
          float lum = dot(s.rgb, vec3(0.2126,0.7152,0.0722));
          float bw = uScale > 0.6 ? k*clamp(lum - 1.2, 0.0, 6.0)*0.35 : 0.0;
          sum += mix(sum/w, s.rgb, k)*(1.0 + bw); w += 1.0 + bw;
        }
        o = vec4(sum/w, c.a);
      }`, { tSrc: { value: null }, uPx: { value: V2() }, uFocus: { value: 100 }, uCocK: { value: 0 }, uScale: { value: 1 }, uMax: { value: 64 }, uTaps: { value: 48 } });
    this.mDown = fsMat(`
      uniform sampler2D tSrc; uniform vec2 uPx; uniform float uKaris; in vec2 vUv; out vec4 o;
      vec3 s(vec2 d){ return max(vec3(0), texture(tSrc, vUv + d*uPx).rgb); }
      float kw(vec3 c){ return mix(1.0, 1.0/(1.0+dot(c,vec3(0.2126,0.7152,0.0722))), uKaris); }
      void main(){
        vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2)), d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0)), g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2));
        vec3 j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
        vec3 g0=(j+k+l+m)*0.25, g1=(a+b+d+e)*0.25, g2=(b+c+e+f)*0.25, g3=(d+e+g+h)*0.25, g4=(e+f+h+i)*0.25;
        float w0=0.5*kw(g0), w1=0.125*kw(g1), w2=0.125*kw(g2), w3=0.125*kw(g3), w4=0.125*kw(g4);
        o = vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4), 1.0);
      }`, { tSrc: { value: null }, uPx: { value: V2() }, uKaris: { value: 0 } });
    this.mUp = fsMat(`
      uniform sampler2D tSrc; uniform vec2 uPx; in vec2 vUv; out vec4 o;
      void main(){
        vec3 c = texture(tSrc,vUv).rgb*4.0;
        c += (texture(tSrc,vUv+vec2(uPx.x,0)).rgb + texture(tSrc,vUv-vec2(uPx.x,0)).rgb + texture(tSrc,vUv+vec2(0,uPx.y)).rgb + texture(tSrc,vUv-vec2(0,uPx.y)).rgb)*2.0;
        c += texture(tSrc,vUv+uPx).rgb + texture(tSrc,vUv-uPx).rgb + texture(tSrc,vUv+vec2(uPx.x,-uPx.y)).rgb + texture(tSrc,vUv+vec2(-uPx.x,uPx.y)).rgb;
        o = vec4(c/16.0, 1.0);
      }`, { tSrc: { value: null }, uPx: { value: V2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mComp = fsMat(`
      uniform sampler2D tSrc; uniform sampler2D tBloom; uniform float uExposure, uBloom, uCA, uVig, uSat, uPow, uWarm;
      in vec2 vUv; out vec4 o;
      vec3 hdr(vec2 uv){ return texture(tSrc, uv).rgb + (texture(tBloom, uv).rgb/6.0 - texture(tSrc, uv).rgb) * uBloom; }
      // AgX (Troy Sobotka), polynomial fit by B. Wrensch, with a punchy look
      vec3 agxContrast(vec3 x){ vec3 x2=x*x, x4=x2*x2;
        return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
      vec3 agx(vec3 c){
        const mat3 inM = mat3(0.842479062253094,0.0423282422610123,0.0423756549057051, 0.0784335999999992,0.878468636469772,0.0784336, 0.0792237451477643,0.0791661274605434,0.879142973793104);
        const mat3 outM = mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438, -0.0980208811401368,1.15190312639708,-0.0980434501171241, -0.0990297440797205,-0.0989611768448433,1.15107367264116);
        c = inM * max(c, vec3(0));
        c = clamp(log2(max(c, vec3(1e-10))), -12.47393, 4.026069);
        c = (c + 12.47393)/16.5;
        c = agxContrast(c);
        float l = dot(c, vec3(0.2126,0.7152,0.0722));
        c = pow(max(c,0.0), vec3(uPow));
        c = l*0.0 + dot(c, vec3(0.2126,0.7152,0.0722)) + uSat*(c - dot(c, vec3(0.2126,0.7152,0.0722)));
        c = outM * c;
        return clamp(c, 0.0, 1.0);
      }
      void main(){
        vec2 d = vUv - 0.5;
        float r2 = dot(d,d);
        vec2 off = d * r2 * uCA;
        vec3 c = vec3(hdr(vUv - off).r, hdr(vUv).g, hdr(vUv + off).b);
        float vig = 1.0 / sq(1.0 + r2*uVig);
        c *= uExposure * vig;
        c *= vec3(1.0 + uWarm*0.04, 1.0, 1.0 - uWarm*0.05);
        o = vec4(agx(c), 1.0);
      }`.replace('uniform sampler2D tSrc; uniform sampler2D tBloom;', 'float sq(float x){return x*x;}\n uniform sampler2D tSrc; uniform sampler2D tBloom;'),
      { tSrc: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.045 }, uCA: { value: 0.004 }, uVig: { value: 0.45 }, uSat: { value: 1.32 }, uPow: { value: 1.18 }, uWarm: { value: 0.3 } });
    this.mOut = fsMat(`
      uniform sampler2D tSrc; uniform vec2 uSrcSize, uDstSize; uniform float uGrain, uSeed, uSharp;
      in vec2 vUv; out vec4 o;
      float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      // Catmull-Rom style downsample over the supersampled image
      float cr(float x){ x=abs(x); if(x<1.0) return (7.0*x*x*x - 12.0*x*x + 5.333333)/6.0; if(x<2.0) return (-2.333333*x*x*x + 12.0*x*x - 20.0*x + 10.666667)/6.0; return 0.0; }
      void main(){
        vec2 scale = uSrcSize/uDstSize;
        vec3 c;
        if (scale.x > 1.01) {
          vec2 sp = vUv*uSrcSize;
          vec3 sum = vec3(0); float w = 0.0;
          vec2 base = floor(sp - 0.5);
          for(int j=-2;j<=3;j++) for(int i=-2;i<=3;i++){
            vec2 pc = base + vec2(i,j) + 0.5;
            vec2 d = (pc - sp)/scale.x;
            float k = cr(d.x)*cr(d.y);
            if (k != 0.0) { sum += texelFetch(tSrc, ivec2(clamp(pc, vec2(0.5), uSrcSize-0.5)), 0).rgb * k; w += k; }
          }
          c = clamp(sum/w, 0.0, 1.0);
        } else c = texture(tSrc, vUv).rgb;
        vec2 px = floor(vUv*uDstSize);
        float n1 = h(px + vec2(uSeed*17.13, uSeed*3.71)) - 0.5;
        float n2 = h(px*0.5 + vec2(uSeed*7.77, 91.0)) - 0.5;
        float n3 = h(px + vec2(uSeed*29.0 + 113.0, 7.0)) - 0.5;
        float l = dot(c, vec3(0.299,0.587,0.114));
        float amp = uGrain * (0.35 + 0.65*(1.0 - abs(2.0*l - 1.0)));
        c += (n1 + n2*0.5) * amp;
        c += n3 / 255.0;
        o = vec4(clamp(c,0.0,1.0), 1.0);
      }`, { tSrc: { value: null }, uSrcSize: { value: V2() }, uDstSize: { value: V2() }, uGrain: { value: 0.024 }, uSeed: { value: 0 }, uSharp: { value: 0 } });
  }

  // lighting mood and sky of the world the camera is visiting
  applyMood(m) {
    GU.uSunColor.value.copy(m.sun);
    GU.uAmbTint.value.copy(m.amb);
    GU.uSkyTop.value.copy(m.top); GU.uSkyHor.value.copy(m.hor); GU.uSkyW.value = m.w;
    GU.uSkyGlow.value.copy(m.glow); GU.uSunAz.value.copy(m.sunDir); GU.uSkyCentre.value.copy(m.centre); GU.uSkyRad.value.copy(m.rad);
    GU.uStars.value = m.stars; GU.uCloud.value = m.cloud;
  }

  collectCasters(scene) {
    this.casters = []; this.noCast = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (o.userData.cast === false || !m.userData || !m.userData.depth || m.transparent) this.noCast.push(o);
      else this.casters.push(o);
    });
  }

  _shadowPass(scene, rt, cam, matUniform) {
    const r = this.r;
    r.setRenderTarget(rt);
    r.clear(true, true, false);
    r.render(scene, cam);
    const m = matUniform.value;
    m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    m.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }

  _fitOrtho(cam, center, dir, radius, depth, mapSize) {
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near = 1; cam.far = depth * 2;
    // snap to texel grid to stop shimmer
    const up = Math.abs(dir.y) > 0.95 ? V3(0, 0, -1) : V3(0, 1, 0);
    const xa = V3().crossVectors(up, dir).normalize(), ya = V3().crossVectors(dir, xa);
    const texel = (2 * radius) / mapSize;
    const cx = Math.round(center.dot(xa) / texel) * texel, cy = Math.round(center.dot(ya) / texel) * texel, cz = center.dot(dir);
    const c = xa.clone().multiplyScalar(cx).addScaledVector(ya, cy).addScaledVector(dir, cz);
    cam.up.copy(up);
    cam.position.copy(c).addScaledVector(dir, depth);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    return texel;
  }

  renderShadows(scene, view, jit) {
    const r = this.r;
    const sunBase = view.sunDir;
    // jitter the sun inside a small cone: soft, contact-hardening shadows
    const t = V3().crossVectors(sunBase, V3(0, 1, 0)).normalize(), b = V3().crossVectors(sunBase, t);
    const sunDir = sunBase.clone().addScaledVector(t, jit.sun.x * view.sunSoft).addScaledVector(b, jit.sun.y * view.sunSoft).normalize();
    GU.uSunDir.value.copy(sunDir);
    const swap = [];
    for (const m of this.casters) { swap.push([m, m.material]); m.material = m.material.userData.depth; }
    const hidden = [];
    for (const m of this.noCast) if (m.visible) { hidden.push(m); m.visible = false; }
    const cam = this.sunCam;
    cam.layers.set(0); cam.layers.enable(1); cam.layers.enable(2);
    const t0 = this._fitOrtho(cam, view.shadowCenter, sunDir, view.shadowRadius, 1400, 4096);
    this._shadowPass(scene, this.sh0, cam, GU.uShadowM0);
    let t1 = GU.uShadowP.value.y;
    t1 = this._fitOrtho(cam, V3(0, 0, -60), sunDir, 720, 1800, 4096);
    if (jit.doWide) this._shadowPass(scene, this.sh1, cam, GU.uShadowM1);
    // sky visibility: one direction on the upper hemisphere per sample
    const ts = this._fitOrtho(cam, view.shadowCenter, jit.sky, view.shadowRadius * 1.25, 900, 2048);
    this._shadowPass(scene, this.shSky, cam, GU.uSkyM);
    GU.uShadowP.value.set(t0, t1, ts, view.skyStrength);
    for (const [m, mat] of swap) m.material = mat;
    for (const m of hidden) m.visible = true;
  }

  setCamera(view, jit, ss) {
    const c = this.camera;
    c.fov = view.fov; c.aspect = this.w / this.h;
    c.position.copy(view.pos); c.up.copy(view.up); c.lookAt(view.target);
    c.updateMatrixWorld(true);
    // thin lens: move the eye over the aperture, keep the focal plane fixed
    const right = V3(1, 0, 0).applyQuaternion(c.quaternion), up = V3(0, 1, 0).applyQuaternion(c.quaternion);
    const dx = jit.lens.x * view.aperture * 0.5, dy = jit.lens.y * view.aperture * 0.5;
    c.position.addScaledVector(right, dx).addScaledVector(up, dy);
    c.updateMatrixWorld(true);
    c.near = view.near; c.far = 9000;
    c.updateProjectionMatrix();
    {
      const b = this._base || (this._base = new THREE.PerspectiveCamera());
      b.fov = c.fov; b.aspect = c.aspect; b.near = c.near; b.far = c.far; b.position.copy(view.pos); b.up.copy(view.up); b.lookAt(view.target); b.updateMatrixWorld(true); b.updateProjectionMatrix();
      GU.uSkyRayM.value.multiplyMatrices(b.matrixWorld, b.projectionMatrixInverse);
      GU.uSkyEye.value.copy(b.position); GU.uSkyRes.value.set(this.w, this.h);
    }
    const e = c.projectionMatrix.elements;
    e[8] += -e[0] * dx / view.focus + (2 * jit.px.x) / this.w;
    e[9] += -e[5] * dy / view.focus + (2 * jit.px.y) / this.h;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  renderScene(scene) {
    const r = this.r;
    r.setRenderTarget(this.sceneRT);
    r.setClearColor(0x6f94b8, 1);
    r.clear(true, true, false);
    this.camera.layers.set(0);
    r.render(scene, this.camera);
    this.mCopy.uniforms.tSrc.value = this.sceneRT.texture;
    this.pass(this.mCopy, this.copyRT);
    r.setRenderTarget(this.sceneRT);
    this.camera.layers.set(1);
    r.render(scene, this.camera);
  }

  // hand every shader to the driver at once, so that it can compile several in parallel
  async precompile(scene) {
    const r = this.r, jobs = [];
    r.setRenderTarget(this.sceneRT);
    jobs.push(r.compileAsync(scene, this.camera));
    const swap = [];
    for (const m of this.casters) { swap.push([m, m.material]); m.material = m.material.userData.depth; }
    r.setRenderTarget(this.sh0);
    jobs.push(r.compileAsync(scene, this.sunCam));
    for (const [m, mat] of swap) m.material = mat;
    const post = new THREE.Scene();
    for (const m of [this.mCopy, this.mAcc, this.mLens, this.mDown, this.mUp, this.mComp, this.mOut]) post.add(new THREE.Mesh(this.quad.geometry, m));
    r.setRenderTarget(this.blurRT);
    jobs.push(r.compileAsync(post, this.qcam));
    r.setRenderTarget(null);
    await Promise.all(jobs);
  }

  // jitter set for sample i of n
  jitter(i, n) {
    if (n === 1) return { px: V2(0, 0), lens: V2(0, 0), sun: V2(0, 0), sky: V3(0.12, 1, 0.1).normalize(), time: 0, doWide: true };
    const px = V2(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5);
    const rr = Math.sqrt((i + 0.5) / n), th = i * 2.399963229728653;
    const lens = V2(rr * Math.cos(th), rr * Math.sin(th));
    const sr = Math.sqrt(halton(i + 1, 5)), sa = halton(i + 1, 7) * TAU;
    const u1 = (i + 0.5) / n, u2 = halton(i + 1, 3);
    const cr = Math.sqrt(u1) * 0.92, ca = u2 * TAU + 1.3;
    const sky = V3(cr * Math.cos(ca), Math.sqrt(Math.max(0.05, 1 - cr * cr)), cr * Math.sin(ca)).normalize();
    // time strata in an order decorrelated from the lens spiral
    const perm = (i * 7 + 3) % n;
    return { px, lens, sun: V2(sr * Math.cos(sa), sr * Math.sin(sa)), sky, time: (perm + 0.5) / n - 0.5, doWide: i % 4 === 0 };
  }

  // film frame: spp sub-samples over shutter, aperture, pixel, sun and sky
  renderFilmFrame(world, t, { spp = 48, shutter = 1 / 120, frame = 0 } = {}) {
    const r = this.r;
    r.setRenderTarget(this.accRT);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    let view = null;
    for (let i = 0; i < spp; i++) {
      const jit = this.jitter(i, spp);
      const ts = t + jit.time * shutter;
      view = world.pose(ts, this.camera);
      this.applyMood(view.mood);
      this.renderShadows(world.scene, view, jit);
      this.setCamera(view, jit);
      this.renderScene(world.scene);
      this.mAcc.uniforms.tSrc.value = this.sceneRT.texture;
      this.mAcc.uniforms.uW.value = 1 / spp;
      this.pass(this.mAcc, this.accRT);
      this.gl.finish();
    }
    view = world.pose(t, this.camera);
    const cocK = this._cocK(view);
    const l = this.mLens.uniforms;
    l.tSrc.value = this.accRT.texture; l.uPx.value.set(1 / this.w, 1 / this.h); l.uFocus.value = view.focus; l.uCocK.value = cocK;
    l.uScale.value = Math.min(1, 1.5 / Math.sqrt(spp)); l.uMax.value = this.h * 0.07; l.uTaps.value = 24;
    this.pass(this.mLens, this.blurRT);
    this._post(this.blurRT, view, frame);
  }

  // live frame: one sample, screen-space gather for the lens
  renderLiveFrame(world, t, frame) {
    const jit = this.jitter(0, 1);
    jit.doWide = frame % 8 === 0 || this._forceWide;
    this._forceWide = false;
    const view = world.pose(t, this.camera);
    this.applyMood(view.mood);
    this.renderShadows(world.scene, view, jit);
    this.setCamera(view, jit);
    this.renderScene(world.scene);
    const l = this.mLens.uniforms;
    l.tSrc.value = this.sceneRT.texture; l.uPx.value.set(1 / this.w, 1 / this.h); l.uFocus.value = view.focus; l.uCocK.value = this._cocK(view);
    l.uScale.value = 1; l.uMax.value = this.h * 0.035; l.uTaps.value = 28;
    this.pass(this.mLens, this.blurRT);
    this._post(this.blurRT, view, frame);
  }

  // circle of confusion radius in pixels per |z-F|/z
  _cocK(view) {
    const frameH = 2 * view.focus * Math.tan((view.fov * DEG) / 2);
    return (view.aperture * 0.5) / frameH * this.h;
  }

  _post(srcRT, view, frame) {
    const r = this.r;
    let src = srcRT;
    for (let i = 0; i < this.bloom.length; i++) {
      const dst = this.bloom[i];
      this.mDown.uniforms.tSrc.value = src.texture;
      this.mDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height);
      this.mDown.uniforms.uKaris.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, dst);
      src = dst;
    }
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const from = this.bloom[i], to = this.bloom[i - 1];
      this.mUp.uniforms.tSrc.value = from.texture;
      this.mUp.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
      this.pass(this.mUp, to);
    }
    const c = this.mComp.uniforms;
    c.tSrc.value = srcRT.texture; c.tBloom.value = this.bloom[0].texture;
    c.uExposure.value = view.exposure; c.uWarm.value = view.warm ?? 0.3;
    this.pass(this.mComp, this.ldrRT);
    const o = this.mOut.uniforms;
    o.tSrc.value = this.ldrRT.texture; o.uSrcSize.value.set(this.w, this.h); o.uDstSize.value.set(this.outW, this.outH);
    o.uSeed.value = (frame % 997) + 1;
    this.pass(this.mOut, null);
  }
}
