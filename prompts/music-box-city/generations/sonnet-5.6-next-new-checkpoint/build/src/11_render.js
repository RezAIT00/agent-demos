// ---------------------------------------------------------------------------
// Render pipeline.  One frame = f(t, view).  No temporal history anywhere, so
// the same t always produces the same image.
//   shadows -> room (far) -> box + city (near) -> sub-frame motion blur ->
//   SSAO -> combine -> bloom -> DOF (room scale) -> ACES -> downsample/FXAA ->
//   caption + grain
// ---------------------------------------------------------------------------
const CAPTION = 'Every tower in this city plays one note.';

const FS_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const fsGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  return g;
})();
function pass(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
}

class Pipeline {
  constructor(canvas, renderMode) {
    this.renderMode = renderMode;
    this.msaa = renderMode ? 4 : 2;
    this.tick = 0;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.autoClear = false;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(1);
    r.info.autoReset = false;
    this.r = r;
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsMesh = new THREE.Mesh(fsGeo, null);
    this.fsMesh.frustumCulled = false;
    this.fsScene.add(this.fsMesh);
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 1, 5000);
    this.roomCam = new THREE.PerspectiveCamera(50, 16 / 9, 40, 60000);
    this._initShadows();
    this._initMaterials();
    this.size = null;
  }

  _initShadows() {
    this.shadows = [0, 1, 2].map(i => {
      const dt = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
      dt.compareFunction = THREE.LessEqualCompare;
      dt.magFilter = dt.minFilter = THREE.LinearFilter;
      const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: dt, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType });
      G['uShadow' + i].value = dt;
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
      return { rt, cam };
    });
  }

  renderShadows(scene, focus, base) {
    const r = this.r;
    const radii = [base, base * 4.2, Math.max(base * 15, 950)];
    // swap every caster to its depth material, hide everything else
    const swapped = [], hidden = [];
    scene.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      if (o.userData.cast && o.userData.depth) { swapped.push([o, o.material]); o.material = o.userData.depth; }
      else { hidden.push(o); o.visible = false; }
    });
    const D = 2600;
    const lightRight = V3().crossVectors(V3(0, 1, 0), SUN).normalize();
    const lightUp = V3().crossVectors(SUN, lightRight).normalize();
    const p = V3(), m = new THREE.Matrix4();
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.tick++;
    for (let i = 0; i < 3; i++) {
      const { rt, cam } = this.shadows[i];
      // live page: the two wide cascades take turns (never in the film render)
      if (!this.renderMode && this.shadows[i].focus && (i === 1 ? this.tick % 2 !== 0 : i === 2 ? this.tick % 4 !== 1 : false)
        && this.shadows[i].focus.distanceTo(focus) < radii[i] * 0.08) continue;
      this.shadows[i].focus = (this.shadows[i].focus || V3()).copy(focus);
      const R = radii[i];
      // snap to whole texels so shadow edges do not crawl
      const texel = 2 * R / 2048;
      const f = i === 2 ? V3(0, 120, 60) : focus;
      const a = Math.round(f.dot(lightRight) / texel) * texel;
      const b = Math.round(f.dot(lightUp) / texel) * texel;
      const c = f.dot(SUN);
      p.set(0, 0, 0).addScaledVector(lightRight, a).addScaledVector(lightUp, b).addScaledVector(SUN, c);
      cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 10; cam.far = D * 2;
      cam.position.copy(p).addScaledVector(SUN, D);
      cam.up.set(0, 1, 0);
      cam.lookAt(p);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      m.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      G['uShadowMat' + i].value.copy(m);
      G.uShadowTexel.value.setComponent(i, texel);
      r.setRenderTarget(rt);
      r.clear(true, true, false);
      r.render(scene, cam);
    }
    for (const [o, mat] of swapped) o.material = mat;
    for (const o of hidden) o.visible = true;
  }

  _initMaterials() {
    this.depthFill = pass(`uniform sampler2D tDepth; varying vec2 vUv;
      void main(){ gl_FragDepth = texture2D(tDepth, vUv).r; gl_FragColor = vec4(0.); }`,
      { tDepth: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, colorWrite: false });
    this.accumMat = pass(`uniform sampler2D tSrc; uniform float uW; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tSrc, vUv); gl_FragColor = c*uW; }`,
      { tSrc: { value: null }, uW: { value: 1 } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });

    this.aoMat = pass(/* glsl */`
      uniform sampler2D tDepth; uniform mat4 uProj, uProjInv; uniform vec2 uRes; uniform float uRadK, uRadMin, uRadMax; varying vec2 vUv;
      vec3 vpos(vec2 uv, float d){ vec4 v = uProjInv*vec4(uv*2.-1., d*2.-1., 1.); return v.xyz/v.w; }
      float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      void main(){
        float d = texture2D(tDepth, vUv).r;
        if(d >= .999999){ gl_FragColor = vec4(1., 0., 0., 1.); return; }
        vec3 P = vpos(vUv, d);
        vec2 tx = 1./vec2(textureSize(tDepth,0));
        vec3 px1 = vpos(vUv+vec2(tx.x,0.), texture2D(tDepth, vUv+vec2(tx.x,0.)).r) - P;
        vec3 px0 = P - vpos(vUv-vec2(tx.x,0.), texture2D(tDepth, vUv-vec2(tx.x,0.)).r);
        vec3 py1 = vpos(vUv+vec2(0.,tx.y), texture2D(tDepth, vUv+vec2(0.,tx.y)).r) - P;
        vec3 py0 = P - vpos(vUv-vec2(0.,tx.y), texture2D(tDepth, vUv-vec2(0.,tx.y)).r);
        vec3 N = normalize(cross(abs(px1.z)<abs(px0.z)?px1:px0, abs(py1.z)<abs(py0.z)?py1:py0));
        float dist = -P.z;
        float R = clamp(dist*uRadK, uRadMin, uRadMax);
        float rpx = min(R/dist*uProj[1][1]*.5*uRes.y, uRes.y*.12);
        float a0 = h21(gl_FragCoord.xy)*6.2831, occ = 0.;
        for(int i=0;i<14;i++){
          float a = a0 + float(i)*2.39996;
          float rr = sqrt((float(i)+.5)/14.)*rpx + 1.;
          vec2 q = vUv + vec2(cos(a), sin(a))*rr/uRes;
          float dq = texture2D(tDepth, q).r;
          vec3 v = vpos(q, dq) - P;
          float vv = dot(v,v);
          occ += max(dot(v,N)/sqrt(vv+1e-5) - .12, 0.) * max(1. - vv/(R*R*1.6), 0.);
        }
        float ao = 1. - clamp(occ/14.*2.3, 0., .78);
        gl_FragColor = vec4(ao, dist, 0., 1.);
      }`, { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uRadK: { value: 0.03 }, uRadMin: { value: 0.35 }, uRadMax: { value: 12 } });
    this.aoBlur = pass(`uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main(){
        vec2 c = texture2D(tSrc, vUv).rg; float sum = c.r, w = 1.;
        for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 s = texture2D(tSrc, vUv + uDir*float(i)).rg;
          float k = exp(-float(i*i)*.12) * max(0., 1. - abs(s.g - c.g)/(c.g*.02+.2)); sum += s.r*k; w += k; }
        gl_FragColor = vec4(sum/w, c.g, 0., 1.);
      }`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });

    this.combine = pass(`uniform sampler2D tScene, tAO, tBlur; uniform float uAO, uHasBlur; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        float ao = texture2D(tAO, vUv).r;
        float lum = dot(c, vec3(.299,.587,.114));
        c *= mix(1., ao, uAO*(1. - smoothstep(1.2, 4., lum)*.85));
        if(uHasBlur > .5){ vec4 b = texture2D(tBlur, vUv); c = c*(1. - clamp(b.a,0.,1.)) + b.rgb; }
        gl_FragColor = vec4(max(c, 0.), 1.);
      }`, { tScene: { value: null }, tAO: { value: null }, tBlur: { value: null }, uAO: { value: 1 }, uHasBlur: { value: 0 } });

    this.bright = pass(`uniform sampler2D tSrc; uniform vec2 uTx; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c = min(texture2D(tSrc, vUv+o*uTx).rgb, vec3(40.)); float l = max(c.r, max(c.g,c.b)); return c*smoothstep(1.1, 3.2, l); }
      void main(){
        vec3 a=s(vec2(-1,-1)), b=s(vec2(1,-1)), c=s(vec2(-1,1)), d=s(vec2(1,1));
        // Karis weighting keeps lone sparks from flickering
        float wa=1./(1.+max(a.r,a.g)), wb=1./(1.+max(b.r,b.g)), wc=1./(1.+max(c.r,c.g)), wd=1./(1.+max(d.r,d.g));
        gl_FragColor = vec4((a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd), 1.);
      }`, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } });
    this.down = pass(`uniform sampler2D tSrc; uniform vec2 uTx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb*4.
        + texture2D(tSrc, vUv+vec2(-1,-1)*uTx).rgb + texture2D(tSrc, vUv+vec2(1,-1)*uTx).rgb
        + texture2D(tSrc, vUv+vec2(-1,1)*uTx).rgb + texture2D(tSrc, vUv+vec2(1,1)*uTx).rgb;
        gl_FragColor = vec4(c/8., 1.); }`, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } });
    this.up = pass(`uniform sampler2D tSrc; uniform vec2 uTx; uniform float uK; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.);
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w = (2.-abs(float(x)))*(2.-abs(float(y))); c += texture2D(tSrc, vUv+vec2(x,y)*uTx).rgb*w; }
        gl_FragColor = vec4(c/16.*uK, 1.); }`, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uK: { value: 1 } },
      { transparent: true, blending: THREE.AdditiveBlending });

    this.cocMat = pass(`uniform sampler2D tSrc, tDepth; uniform mat4 uProjInv; uniform float uFocus, uRange, uBg, uMax; varying vec2 vUv;
      void main(){
        float d = texture2D(tDepth, vUv).r;
        float dist = uBg;
        if(d < .999999){ vec4 v = uProjInv*vec4(vUv*2.-1., d*2.-1., 1.); dist = -v.z/v.w; }
        float off = dist - uFocus;
        float coc = clamp((abs(off) - uRange*(off<0. ? .8 : 1.))/dist*2.6, 0., 1.);
        gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, coc*sign(off));
      }`, { tSrc: { value: null }, tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uFocus: { value: 1000 }, uRange: { value: 500 }, uBg: { value: 8000 }, uMax: { value: 1 } });
    this.dofMat = pass(`uniform sampler2D tSrc; uniform vec2 uTx; uniform float uMax; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(tSrc, vUv);
        float cc = abs(c.a)*uMax;
        vec3 sum = c.rgb; float w = 1.;
        for(int i=1;i<48;i++){
          float r = sqrt(float(i)/48.)*uMax, a = float(i)*2.39996;
          vec4 s = texture2D(tSrc, vUv + vec2(cos(a), sin(a))*r*uTx);
          float sc = abs(s.a)*uMax;
          if(s.a > c.a) sc = min(sc, cc*2.);     // background must not bleed over sharp foreground
          float k = smoothstep(r - 1.2, r + 1.2, sc);
          sum += mix(sum/w, s.rgb, k); w += 1.;
        }
        gl_FragColor = vec4(sum/w, c.a);
      }`, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uMax: { value: 10 } });
    this.dofMix = pass(`uniform sampler2D tSharp, tBlur, tCoc; uniform float uMax; varying vec2 vUv;
      void main(){
        vec3 a = texture2D(tSharp, vUv).rgb; vec4 b = texture2D(tBlur, vUv);
        float coc = max(abs(texture2D(tCoc, vUv).a), abs(b.a))*uMax;
        gl_FragColor = vec4(mix(a, b.rgb, smoothstep(.4, 2.2, coc)), 1.);
      }`, { tSharp: { value: null }, tBlur: { value: null }, tCoc: { value: null }, uMax: { value: 10 } });

    this.tone = pass(/* glsl */`
      uniform sampler2D tSrc, tBloom; uniform float uExposure, uBloom, uVig; uniform vec3 uTint; varying vec2 vUv;
      const mat3 IN = mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777);
      const mat3 OUT = mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602);
      vec3 fit(vec3 v){ vec3 a = v*(v+.0245786)-.000090537; vec3 b = v*(.983729*v+.4329510)+.238081; return a/b; }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
      void main(){
        vec3 c = texture2D(tSrc, vUv).rgb + texture2D(tBloom, vUv).rgb*uBloom;
        c *= uExposure*uTint/.6;
        c = clamp(OUT*fit(IN*c), 0., 1.);
        vec2 q = vUv - .5;
        c *= 1. - uVig*smoothstep(.25, .85, length(q*vec2(1.,.8)));
        c = toSRGB(c);
        float l = dot(c, vec3(.299,.587,.114));
        c = mix(vec3(l), c, 1.04);
        gl_FragColor = vec4(c, l);
      }`, { tSrc: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.1 }, uVig: { value: 0.25 }, uTint: { value: new THREE.Vector3(1, 1, 1) } });

    // final: resample (1.5x supersample in render mode, FXAA live), caption, grain
    this.final = pass(/* glsl */`
      uniform sampler2D tSrc, tCap; uniform vec2 uSrcTx; uniform float uCap, uFrame, uMode; varying vec2 vUv;
      float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      vec3 fxaa(){
        vec3 m = texture2D(tSrc, vUv).rgb;
        float lM = dot(m, vec3(.299,.587,.114));
        float lNW = dot(texture2D(tSrc, vUv+vec2(-1,-1)*uSrcTx*.8).rgb, vec3(.299,.587,.114));
        float lNE = dot(texture2D(tSrc, vUv+vec2(1,-1)*uSrcTx*.8).rgb, vec3(.299,.587,.114));
        float lSW = dot(texture2D(tSrc, vUv+vec2(-1,1)*uSrcTx*.8).rgb, vec3(.299,.587,.114));
        float lSE = dot(texture2D(tSrc, vUv+vec2(1,1)*uSrcTx*.8).rgb, vec3(.299,.587,.114));
        float mn = min(lM, min(min(lNW,lNE), min(lSW,lSE))), mx = max(lM, max(max(lNW,lNE), max(lSW,lSE)));
        if(mx - mn < max(.045, mx*.12)) return m;
        vec2 dir = vec2(-((lNW+lNE)-(lSW+lSE)), (lNW+lSW)-(lNE+lSE));
        float rcp = 1./(min(abs(dir.x),abs(dir.y)) + max((lNW+lNE+lSW+lSE)*.03, 1./128.));
        dir = clamp(dir*rcp, -8., 8.)*uSrcTx;
        vec3 a = .5*(texture2D(tSrc, vUv+dir*(-1./6.)).rgb + texture2D(tSrc, vUv+dir*(1./6.)).rgb);
        vec3 b = a*.5 + .25*(texture2D(tSrc, vUv-dir*.5).rgb + texture2D(tSrc, vUv+dir*.5).rgb);
        float lb = dot(b, vec3(.299,.587,.114));
        return (lb < mn || lb > mx) ? a : b;
      }
      void main(){
        vec3 c;
        if(uMode > .5){
          vec2 o = uSrcTx*.375;
          c = .25*(texture2D(tSrc, vUv+vec2(-o.x,-o.y)).rgb + texture2D(tSrc, vUv+vec2(o.x,-o.y)).rgb
                 + texture2D(tSrc, vUv+vec2(-o.x,o.y)).rgb + texture2D(tSrc, vUv+vec2(o.x,o.y)).rgb);
        } else c = fxaa();
        float l = dot(c, vec3(.299,.587,.114));
        c += (h31(vec3(gl_FragCoord.xy, mod(uFrame, 977.))) + h31(vec3(gl_FragCoord.yx*1.7, mod(uFrame*3.+11., 983.))) - 1.) * .019*(1. - l*.6);
        if(uCap > 0.){ vec4 t = texture2D(tCap, vUv); c = c*(1. - t.a*uCap) + t.rgb*uCap; }
        gl_FragColor = vec4(c, 1.);
      }`, { tSrc: { value: null }, tCap: { value: null }, uSrcTx: { value: new THREE.Vector2() }, uCap: { value: 0 }, uFrame: { value: 0 }, uMode: { value: 0 } });
  }

  makeCaption(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    let px = Math.round(h * 0.075);
    const font = s => `${s}px Georgia, "Cambria", "Times New Roman", serif`;
    g.font = font(px);
    while (g.measureText(CAPTION).width > w * 0.86 && px > 10) { px--; g.font = font(px); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const x = w / 2, y = h * 0.135;
    // soft shadow, no box
    for (const [blur, alpha, off] of [[px * 0.85, 0.65, px * 0.04], [px * 0.32, 0.75, px * 0.045], [px * 0.08, 0.7, px * 0.03]]) {
      g.save();
      g.shadowColor = `rgba(12,6,4,${alpha})`; g.shadowBlur = blur; g.shadowOffsetY = off + h * 2;
      g.fillStyle = '#000'; g.fillText(CAPTION, x, y - h * 2);
      g.restore();
    }
    g.fillStyle = '#fffaf2'; g.fillText(CAPTION, x, y);
    const tex = new THREE.CanvasTexture(c);
    tex.premultiplyAlpha = true;
    tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }

  // outW/outH = canvas size; scale = internal supersample factor
  setSize(outW, outH, scale) {
    const w = Math.round(outW * scale), h = Math.round(outH * scale);
    if (this.size && this.size.w === w && this.size.h === h && this.size.outW === outW) return;
    this.size = { w, h, outW, outH };
    this.r.setSize(outW, outH, false);
    const dispose = list => list && list.forEach(t => t && t.dispose());
    dispose(this.targets);
    const mk = (W, H, opts = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, ...opts });
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.sceneRT = mk(w, h, { samples: this.msaa, depthBuffer: true, depthTexture: depth });
    this.tmpRT = mk(w, h, { samples: this.msaa, depthBuffer: true });
    this.accRT = mk(w, h);
    this.hdrRT = mk(w, h);
    const hw = w >> 1, hh = h >> 1;
    this.aoRT = mk(hw, hh); this.aoRT2 = mk(hw, hh);
    this.bloomRT = [];
    let bw = hw, bh = hh;
    for (let i = 0; i < 6; i++) { this.bloomRT.push(mk(Math.max(2, bw), Math.max(2, bh))); bw >>= 1; bh >>= 1; }
    this.cocRT = mk(hw, hh); this.dofRT = mk(hw, hh); this.dofFull = mk(w, h);
    this.ldrRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.targets = [this.sceneRT, this.tmpRT, this.accRT, this.hdrRT, this.aoRT, this.aoRT2, ...this.bloomRT, this.cocRT, this.dofRT, this.dofFull, this.ldrRT];
    if (this.capTex) this.capTex.dispose();
    this.capTex = this.makeCaption(outW, outH);
  }

  draw(material, target, clear = false) {
    this.fsMesh.material = material;
    this.r.setRenderTarget(target);
    if (clear) this.r.clear(true, false, false);
    this.r.render(this.fsScene, this.fsCam);
  }

  // view: {pos, target, up, fov, near, far, roomness, dof, focus, focusRange, exposure, shadowFocus, shadowSize}
  // movers: {meshes: [], apply(sampleIndex, count), restore(), samples}
  render(world, view, opts) {
    const r = this.r, S = this.size;
    const cam = this.camera;
    cam.fov = view.fov; cam.aspect = S.outW / S.outH; cam.near = view.near; cam.far = view.far;
    cam.position.copy(view.pos); cam.up.copy(view.up); cam.lookAt(view.target);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const rc = this.roomCam;
    rc.fov = cam.fov; rc.aspect = cam.aspect; rc.near = Math.max(25, view.near); rc.far = 80000;
    rc.position.copy(cam.position); rc.quaternion.copy(cam.quaternion);
    rc.updateProjectionMatrix(); rc.updateMatrixWorld();

    r.info.reset();
    GLINTS.material.uniforms.uH.value = S.h;
    this.renderShadows(world.scene, view.shadowFocus, view.shadowSize);

    const movers = opts.movers;
    const moving = movers ? movers.meshes : [];
    for (const m of moving) m.layers.set(1);

    r.setRenderTarget(this.sceneRT);
    r.setClearColor(0x05060a, 1);
    r.clear(true, true, false);
    cam.layers.set(0);
    r.render(world.room, rc);
    r.setRenderTarget(this.sceneRT);
    r.clear(false, true, false);
    r.render(world.scene, cam);

    // ---- sub-frame motion blur for vibrating teeth and the governor
    let hasBlur = 0;
    if (moving.length) {
      hasBlur = 1;
      r.setRenderTarget(this.accRT);
      r.setClearColor(0x000000, 0);
      r.clear(true, false, false);
      const K = movers.samples;
      this.depthFill.uniforms.tDepth.value = this.sceneRT.depthTexture;
      for (let k = 0; k < K; k++) {
        movers.apply(k, K);
        r.setRenderTarget(this.tmpRT);
        r.setClearColor(0x000000, 0);
        r.clear(true, true, false);
        this.fsMesh.material = this.depthFill;
        r.render(this.fsScene, this.fsCam);
        cam.layers.set(1);
        r.render(world.scene, cam);
        cam.layers.set(0);
        this.accumMat.uniforms.tSrc.value = this.tmpRT.texture;
        this.accumMat.uniforms.uW.value = 1 / K;
        this.draw(this.accumMat, this.accRT);
      }
      movers.restore();
      for (const m of moving) m.layers.set(0);
    }

    // ---- ambient occlusion
    const hw = this.aoRT.width, hh = this.aoRT.height;
    const au = this.aoMat.uniforms;
    au.tDepth.value = this.sceneRT.depthTexture;
    au.uProj.value.copy(cam.projectionMatrix); au.uProjInv.value.copy(cam.projectionMatrixInverse);
    au.uRes.value.set(hw, hh);
    au.uRadK.value = lerp(0.028, 0.012, view.roomness); au.uRadMax.value = lerp(11, 55, view.roomness);
    this.draw(this.aoMat, this.aoRT);
    this.aoBlur.uniforms.tSrc.value = this.aoRT.texture; this.aoBlur.uniforms.uDir.value.set(1 / hw, 0);
    this.draw(this.aoBlur, this.aoRT2);
    this.aoBlur.uniforms.tSrc.value = this.aoRT2.texture; this.aoBlur.uniforms.uDir.value.set(0, 1 / hh);
    this.draw(this.aoBlur, this.aoRT);

    const cu = this.combine.uniforms;
    cu.tScene.value = this.sceneRT.texture; cu.tAO.value = this.aoRT.texture; cu.tBlur.value = this.accRT.texture;
    cu.uHasBlur.value = hasBlur; cu.uAO.value = 0.9;
    this.draw(this.combine, this.hdrRT);

    // ---- bloom
    this.bright.uniforms.tSrc.value = this.hdrRT.texture; this.bright.uniforms.uTx.value.set(0.5 / hw, 0.5 / hh);
    this.draw(this.bright, this.bloomRT[0]);
    for (let i = 1; i < this.bloomRT.length; i++) {
      this.down.uniforms.tSrc.value = this.bloomRT[i - 1].texture;
      this.down.uniforms.uTx.value.set(1 / this.bloomRT[i - 1].width, 1 / this.bloomRT[i - 1].height);
      this.draw(this.down, this.bloomRT[i]);
    }
    for (let i = this.bloomRT.length - 2; i >= 0; i--) {
      this.up.uniforms.tSrc.value = this.bloomRT[i + 1].texture;
      this.up.uniforms.uTx.value.set(1 / this.bloomRT[i + 1].width, 1 / this.bloomRT[i + 1].height);
      this.up.uniforms.uK.value = 0.82;
      this.draw(this.up, this.bloomRT[i]);
    }

    // ---- depth of field (room scale only)
    let src = this.hdrRT;
    if (view.dof > 0.01) {
      const maxR = S.h * 0.0095 * view.dof;
      const cm = this.cocMat.uniforms;
      cm.tSrc.value = this.hdrRT.texture; cm.tDepth.value = this.sceneRT.depthTexture;
      cm.uProjInv.value.copy(cam.projectionMatrixInverse);
      cm.uFocus.value = view.focus; cm.uRange.value = view.focusRange; cm.uBg.value = view.focus * 1.75;
      this.draw(this.cocMat, this.cocRT);
      this.dofMat.uniforms.tSrc.value = this.cocRT.texture;
      this.dofMat.uniforms.uTx.value.set(1 / hw, 1 / hh);
      this.dofMat.uniforms.uMax.value = maxR;
      this.draw(this.dofMat, this.dofRT);
      const mu = this.dofMix.uniforms;
      mu.tSharp.value = this.hdrRT.texture; mu.tBlur.value = this.dofRT.texture; mu.tCoc.value = this.cocRT.texture; mu.uMax.value = maxR;
      this.draw(this.dofMix, this.dofFull);
      src = this.dofFull;
    }

    const tu = this.tone.uniforms;
    tu.tSrc.value = src.texture; tu.tBloom.value = this.bloomRT[0].texture;
    tu.uExposure.value = view.exposure; tu.uBloom.value = 0.085; tu.uVig.value = lerp(0.22, 0.34, view.roomness);
    this.draw(this.tone, this.ldrRT);

    const fu = this.final.uniforms;
    fu.tSrc.value = this.ldrRT.texture; fu.tCap.value = this.capTex;
    fu.uSrcTx.value.set(1 / S.w, 1 / S.h);
    fu.uCap.value = opts.caption; fu.uFrame.value = opts.frame;
    fu.uMode.value = S.w > S.outW * 1.2 ? 1 : 0;
    this.draw(this.final, null);
  }
}

// caption: full from the first frame, gone by 2.5 s
const captionAlpha = t => t < 0 ? 0 : 1 - smooth(2.05, 2.45, t);
