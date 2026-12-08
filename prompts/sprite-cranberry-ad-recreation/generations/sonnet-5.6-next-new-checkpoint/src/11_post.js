// ===================== post: depth of field, motion blur, bloom, grade =====================
const QUAD_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

class Post {
  constructor(renderer, W = 1920, H = 1080) {
    this.r = renderer;
    this.W = W;
    this.H = H;
    const rt = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...extra });
    const depth = new THREE.DepthTexture(W, H);
    depth.type = THREE.FloatType;
    this.scene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth, depthBuffer: true });
    this.half = rt(W / 2, H / 2);
    // optional pin-sharp foreground layer (camera layer 1), composited over the depth-of-field result
    this.over = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
    this.blur = rt(W / 2, H / 2);
    this.accum = rt(W, H);
    this.down = [];
    this.up = [];
    let w = W / 2, h = H / 2;
    for (let i = 0; i < 7; i++) {
      this.down.push(rt(Math.round(w), Math.round(h)));
      this.up.push(rt(Math.round(w), Math.round(h)));
      w /= 2; h /= 2;
    }
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);

    const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    const COC = `
      uniform float uNear, uFar, uFocus, uAperture, uNearK, uMax;
      float cocAt(vec2 uv, sampler2D dt){
        float d = texture2D(dt, uv).x;
        float z = (uNear*uFar)/((uFar-uNear)*d - uFar);
        float dist = -z;
        float c = uAperture*(1.0 - uFocus/dist);
        if (c < 0.0) c *= uNearK;
        return clamp(c*0.5, -uMax, uMax);
      }`;
    const cocU = () => ({ uNear: { value: 0.1 }, uFar: { value: 400 }, uFocus: { value: 12 }, uAperture: { value: 8 }, uNearK: { value: 1 }, uMax: { value: 24 } });

    this.mDown2 = mk(`varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uTexel; ${COC}
      void main(){
        vec3 c = vec3(0.0); float coc = 1e5;
        for (int i=0;i<4;i++){
          vec2 o = vec2(i==0||i==2 ? -0.5 : 0.5, i<2 ? -0.5 : 0.5)*uTexel;
          vec3 s = texture2D(tColor, vUv+o).rgb;
          c += min(s, vec3(40.0));
          float cc = cocAt(vUv+o, tDepth);
          if (cc < coc) coc = cc;
        }
        gl_FragColor = vec4(c*0.25, coc);
      }`, { tColor: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, ...cocU() });

    this.mGather = mk(`varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uTexel; uniform float uMax, uJitter;
      void main(){
        vec4 ctr = texture2D(tHalf, vUv);
        float cSize = abs(ctr.a);
        vec3 color = ctr.rgb; float acc = cSize; float tot = 1.0;
        float radius = 0.7;
        float ang = uJitter + fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)*0.6;
        for (int i=0;i<520;i++){
          if (radius >= uMax) break;
          vec4 s = texture2D(tHalf, vUv + vec2(cos(ang), sin(ang))*uTexel*radius);
          float sSize = abs(s.a);
          if (s.a > ctr.a) sSize = clamp(sSize, 0.0, cSize*2.0);
          float m = smoothstep(radius-0.5, radius+0.5, sSize);
          color += mix(color/tot, s.rgb, m);
          acc += mix(acc/tot, sSize, m);
          tot += 1.0;
          radius += 0.62/radius;
          ang += 2.39996323;
        }
        gl_FragColor = vec4(color/tot, acc/tot);
      }`, { tHalf: { value: null }, uTexel: { value: new THREE.Vector2(2 / W, 2 / H) }, uMax: { value: 24 }, uJitter: { value: 0 } });

    this.mComposite = mk(`varying vec2 vUv; uniform sampler2D tColor, tDepth, tBlur, tOver; uniform float uWeight, uOver; ${COC}
      void main(){
        vec3 sharp = texture2D(tColor, vUv).rgb;
        vec4 b = texture2D(tBlur, vUv);
        float c = abs(cocAt(vUv, tDepth));
        float m = smoothstep(0.35, 1.5, max(c, b.a*0.9));
        vec3 col = mix(sharp, b.rgb, m);
        if (uOver > 0.5) { vec4 o = texture2D(tOver, vUv); col = col*(1.0 - clamp(o.a, 0.0, 1.0)) + o.rgb; }
        gl_FragColor = vec4(col*uWeight, uWeight);
      }`, { tColor: { value: null }, tDepth: { value: null }, tBlur: { value: null }, tOver: { value: null }, uOver: { value: 0 }, uWeight: { value: 1 }, ...cocU() },
    { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });

    this.mBloomDown = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uKaris;
      vec3 s(float x, float y){ return texture2D(tSrc, vUv + vec2(x,y)*uTexel).rgb; }
      void main(){
        vec3 a=s(-2.,2.), b=s(0.,2.), c=s(2.,2.), d=s(-2.,0.), e=s(0.,0.), f=s(2.,0.), g=s(-2.,-2.), h=s(0.,-2.), i=s(2.,-2.);
        vec3 j=s(-1.,1.), k=s(1.,1.), l=s(-1.,-1.), m=s(1.,-1.);
        vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
        if (uKaris > 0.5) col = min(col, vec3(24.0));
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } });

    this.mBloomUp = mk(`varying vec2 vUv; uniform sampler2D tSmall, tBig; uniform vec2 uTexel; uniform float uK;
      vec3 s(float x, float y){ return texture2D(tSmall, vUv + vec2(x,y)*uTexel).rgb; }
      void main(){
        vec3 up = s(0.,0.)*4.0 + (s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.0 + s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
        gl_FragColor = vec4(mix(texture2D(tBig, vUv).rgb, up/16.0, uK), 1.0);
      }`, { tSmall: { value: null }, tBig: { value: null }, uTexel: { value: new THREE.Vector2() }, uK: { value: 0.62 } });

    this.mFinal = mk(`varying vec2 vUv;
      uniform sampler2D tHDR, tBloom, tLogo;
      uniform float uExposure, uBloom, uGlow, uSat, uContrast, uVignette, uGrain, uFrame, uFade, uLogo, uFlash, uCA;
      uniform vec3 uTint, uLift, uGamma;
      vec3 RRTAndODTFit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      vec3 aces(vec3 c){
        const mat3 I = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 O = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        c = I*(c/0.6); c = RRTAndODTFit(c); c = O*c; return clamp(c,0.0,1.0);
      }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      float hash(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      void main(){
        vec2 d = vUv-0.5;
        vec3 hdr;
        hdr.r = texture2D(tHDR, vUv + d*uCA).r;
        hdr.g = texture2D(tHDR, vUv).g;
        hdr.b = texture2D(tHDR, vUv - d*uCA).b;
        vec3 bl = texture2D(tBloom, vUv).rgb;
        hdr = mix(hdr, bl, uBloom) + max(bl-vec3(1.0), 0.0)*uGlow;
        hdr *= uExposure*uTint;
        vec3 col = toSRGB(aces(hdr));
        float l = dot(col, vec3(0.2126,0.7152,0.0722));
        col = mix(vec3(l), col, uSat);
        col = clamp((col-0.5)*uContrast+0.5, 0.0, 1.0);
        col = pow(col, 1.0/uGamma);
        col = col + uLift*(1.0-col);
        float v = smoothstep(0.92, 0.28, length(d*vec2(1.0,0.82)));
        col *= mix(1.0, v, uVignette);
        col = mix(col, vec3(1.0, 0.96, 0.9), uFlash);
        vec4 lg = texture2D(tLogo, vUv);
        col = mix(col, lg.rgb, lg.a*uLogo);
        col *= 1.0 - uFade;
        float n = hash(vec3(gl_FragCoord.xy*0.73, uFrame)) + hash(vec3(gl_FragCoord.yx*0.37, uFrame+11.0)) - 1.0;
        col += n*uGrain*(0.35 + 0.65*(1.0-l));
        gl_FragColor = vec4(col, 1.0);
      }`, {
      tHDR: { value: null }, tBloom: { value: null }, tLogo: { value: null },
      uExposure: { value: 1 }, uBloom: { value: 0.1 }, uGlow: { value: 0.08 }, uSat: { value: 1 }, uContrast: { value: 1 }, uVignette: { value: 0.5 },
      uGrain: { value: 0.022 }, uFrame: { value: 0 }, uFade: { value: 0 }, uLogo: { value: 0 }, uFlash: { value: 0 }, uCA: { value: 0.0012 },
      uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uGamma: { value: new THREE.Vector3(1, 1, 1) },
    });
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
    this.blank = blank;
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.qs, this.cam);
  }
  begin() {
    this.r.setRenderTarget(this.accum);
    this.r.setClearColor(0x000000, 0);
    this.r.clear();
  }
  // render one temporal sample of (scene, camera) with its depth of field into the accumulator
  sample(scene, camera, dof, weight, index, over = false) {
    const r = this.r;
    r.setRenderTarget(this.scene);
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(scene, camera);
    const set = (m) => {
      const u = m.uniforms;
      u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = dof.focus; u.uAperture.value = dof.aperture;
      u.uNearK.value = dof.nearK ?? 1; u.uMax.value = 24;
    };
    set(this.mDown2);
    set(this.mComposite);
    this.mDown2.uniforms.tColor.value = this.scene.texture;
    this.mDown2.uniforms.tDepth.value = this.scene.depthTexture;
    this.pass(this.mDown2, this.half);
    this.mGather.uniforms.tHalf.value = this.half.texture;
    this.mGather.uniforms.uJitter.value = index * 1.7;
    this.pass(this.mGather, this.blur);
    const c = this.mComposite.uniforms;
    c.tColor.value = this.scene.texture;
    c.tDepth.value = this.scene.depthTexture;
    c.tBlur.value = this.blur.texture;
    c.uWeight.value = weight;
    c.uOver.value = over ? 1 : 0;
    if (over) {
      const bg = scene.background;
      scene.background = null;
      camera.layers.set(1);
      r.setRenderTarget(this.over);
      r.setClearColor(0x000000, 0);
      r.clear();
      r.render(scene, camera);
      camera.layers.set(0);
      scene.background = bg;
      c.tOver.value = this.over.texture;
    }
    const auto = r.autoClear;
    r.autoClear = false;
    this.pass(this.mComposite, this.accum);
    r.autoClear = auto;
  }
  finish(grade, frame, logoTex) {
    let src = this.accum;
    for (let i = 0; i < this.down.length; i++) {
      const u = this.mBloomDown.uniforms;
      u.tSrc.value = src.texture;
      u.uTexel.value.set(1 / src.width, 1 / src.height);
      u.uKaris.value = i === 0 ? 1 : 0;
      this.pass(this.mBloomDown, this.down[i]);
      src = this.down[i];
    }
    let small = this.down[this.down.length - 1];
    for (let i = this.down.length - 2; i >= 0; i--) {
      const u = this.mBloomUp.uniforms;
      u.tSmall.value = small.texture;
      u.tBig.value = this.down[i].texture;
      u.uTexel.value.set(1 / small.width, 1 / small.height);
      this.pass(this.mBloomUp, this.up[i]);
      small = this.up[i];
    }
    const f = this.mFinal.uniforms;
    f.tHDR.value = this.accum.texture;
    f.tBloom.value = this.up[0].texture;
    f.tLogo.value = logoTex || this.blank;
    f.uLogo.value = logoTex ? grade.logo ?? 1 : 0;
    f.uFrame.value = frame % 997;
    f.uExposure.value = grade.exposure ?? 1;
    f.uBloom.value = grade.bloom ?? 0.1;
    f.uGlow.value = grade.glow ?? 0.06;
    f.uSat.value = grade.sat ?? 1;
    f.uContrast.value = grade.contrast ?? 1;
    f.uVignette.value = grade.vignette ?? 0.5;
    f.uGrain.value = grade.grain ?? 0.022;
    f.uFade.value = grade.fade ?? 0;
    f.uFlash.value = grade.flash ?? 0;
    f.uTint.value.set(...(grade.tint ?? [1, 1, 1]));
    f.uLift.value.set(...(grade.lift ?? [0, 0, 0]));
    f.uGamma.value.set(...(grade.gamma ?? [1, 1, 1]));
    this.pass(this.mFinal, null);
  }
}
