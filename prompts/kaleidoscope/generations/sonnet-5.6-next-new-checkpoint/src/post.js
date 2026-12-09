// ---------- accumulation, depth of field, bloom, grade, downsample, grain ----------
const FS_COMMON = `varying vec2 vNdc; ${GLSL_COMMON}`;
const mkPass = (frag, uniforms, extra = {}) => {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VERT, fragmentShader: FS_COMMON + frag, depthTest: false, depthWrite: false, ...extra });
  return { m, u: uniforms, s: fsqScene(m) };
};
const rtF = (w, h, type = THREE.HalfFloatType, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...extra });

class Post {
  constructor(renderer) {
    this.r = renderer;
    const U = (v) => ({ value: v });
    this.accum = mkPass(`uniform sampler2D uT; uniform float uW; void main(){ gl_FragColor=vec4(texture2D(uT,vNdc*0.5+0.5).rgb*uW, uW); }`,
      { uT: U(null), uW: U(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.coc = mkPass(`uniform sampler2D uT, uD; uniform vec2 uPx; uniform float uFocus, uK, uMax;
      void main(){ vec2 uv=vNdc*0.5+0.5; vec3 c=vec3(0.0); float cmin=1e9; float dm=1e9;
        for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 o=(vec2(i,j)-0.5)*uPx; c+=min(texture2D(uT,uv+o).rgb, vec3(24.0)); dm=min(dm, texture2D(uD,uv+o).a); }
        float d=max(dm,1e-3);
        float coc=clamp(uK*(d-uFocus)/d, -uMax, uMax);
        gl_FragColor=vec4(c*0.25, coc); }`, { uT: U(null), uD: U(null), uPx: U(new THREE.Vector2()), uFocus: U(1), uK: U(0), uMax: U(30) });
    this.gather = mkPass(`uniform sampler2D uT; uniform vec2 uPx; uniform float uMax; uniform int uIter;
      void main(){ vec2 uv=vNdc*0.5+0.5; vec4 c0=texture2D(uT,uv); float size0=abs(c0.a);
        vec3 col=c0.rgb; float tot=1.0; float rad=1.0; float ang=hash12(gl_FragCoord.xy)*6.2831;
        float nearMax=size0;
        for(int i=0;i<uIter;i++){
          if(rad>=uMax) break;
          vec4 s=textureLod(uT, uv+vec2(cos(ang),sin(ang))*uPx*rad, 0.0);
          float ss=abs(s.a);
          if(s.a>c0.a) ss=min(ss, size0*2.0+0.5);
          float m=smoothstep(rad-0.6, rad+0.6, ss);
          col+=mix(col/tot, s.rgb, m); tot+=1.0;
          if(s.a<-1.0 && ss>rad) nearMax=max(nearMax, ss*m);
          ang+=2.39996323; rad+=0.9/rad + 0.02;
        }
        gl_FragColor=vec4(col/tot, max(size0,nearMax)); }`, { uT: U(null), uPx: U(new THREE.Vector2()), uMax: U(30), uIter: U(340) });
    this.dofMix = mkPass(`uniform sampler2D uS, uB;
      void main(){ vec2 uv=vNdc*0.5+0.5; vec3 s=texture2D(uS,uv).rgb; vec4 b=texture2D(uB,uv);
        float k=smoothstep(0.6,2.0,b.a);
        gl_FragColor=vec4(mix(s,b.rgb,k),1.0); }`, { uS: U(null), uB: U(null) });
    this.down = mkPass(`uniform sampler2D uT; uniform vec2 uPx; uniform float uKaris;
      vec3 S(vec2 o){ return texture2D(uT, vNdc*0.5+0.5+o*uPx).rgb; }
      void main(){ vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0,0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
        vec3 col=e*0.125+(a+c+g+i)*0.03125+(b+d+f+h)*0.0625+(j+k+l+m)*0.125;
        if(uKaris>0.5) col=min(col, vec3(30.0));
        gl_FragColor=vec4(max(col,0.0),1.0); }`, { uT: U(null), uPx: U(new THREE.Vector2()), uKaris: U(0) });
    this.up = mkPass(`uniform sampler2D uT; uniform vec2 uPx;
      vec3 S(vec2 o){ return texture2D(uT, vNdc*0.5+0.5+o*uPx).rgb; }
      void main(){ vec3 c=S(vec2(0))*4.0+(S(vec2(1,0))+S(vec2(-1,0))+S(vec2(0,1))+S(vec2(0,-1)))*2.0+S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1))+S(vec2(-1,-1));
        gl_FragColor=vec4(c/16.0,1.0); }`, { uT: U(null), uPx: U(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.grade = mkPass(`uniform sampler2D uT, uBloom, uGlare; uniform float uExp, uBloomK, uSat, uVig, uCA, uContrast, uVib; uniform vec3 uLift, uGain; uniform float uAspect;
      vec3 RRT(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 I=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
        const mat3 O=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
        return clamp(O*RRT(I*c),0.0,1.0); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,0.0),vec3(1.0/2.4))-0.055, step(0.0031308,c)); }
      void main(){
        vec2 uv=vNdc*0.5+0.5;
        vec2 cc=uv-0.5; float r2=dot(cc*vec2(uAspect,1.0), cc*vec2(uAspect,1.0));
        vec2 off=cc*r2*uCA;
        vec3 col;
        col.r=texture2D(uT, uv+off).r; col.g=texture2D(uT,uv).g; col.b=texture2D(uT, uv-off).b;
        vec3 bl=texture2D(uBloom,uv).rgb;
        col=mix(col, bl, uBloomK);
        col*=uExp;
        col*=1.0-uVig*smoothstep(0.08,0.62,r2);
        float lum=dot(col,vec3(0.2126,0.7152,0.0722));
        col=max(mix(vec3(lum), col, uSat), 0.0);
        col=aces(col*1.35);
        // gentle vibrance after the curve
        float mx=max(col.r,max(col.g,col.b)), mn=min(col.r,min(col.g,col.b));
        float l2=dot(col,vec3(0.2126,0.7152,0.0722));
        col=clamp(mix(vec3(l2), col, 1.0+uVib*(1.0-(mx-mn))),0.0,1.0);
        col=toSRGB(col);
        col=clamp((col-0.5)*uContrast+0.5, 0.0, 1.0);
        col=col*uGain+uLift*(1.0-col);
        gl_FragColor=vec4(col,1.0);
      }`, { uT: U(null), uBloom: U(null), uGlare: U(null), uExp: U(1), uBloomK: U(0.05), uSat: U(1.05), uVig: U(0.18), uCA: U(0.004), uContrast: U(1.03), uVib: U(0.12), uLift: U(new THREE.Vector3()), uGain: U(new THREE.Vector3(1, 1, 1)), uAspect: U(0.8) });
    // area-weighted resample to output size, plus fine film grain
    this.out = mkPass(`uniform sampler2D uT; uniform vec2 uSrc, uDst; uniform float uFrame, uGrain, uSharp;
      float w1(float x){ x=abs(x); const float B=0.18, C=0.41;
        if(x<1.0) return ((12.0-9.0*B-6.0*C)*x*x*x+(-18.0+12.0*B+6.0*C)*x*x+(6.0-2.0*B))/6.0;
        if(x<2.0) return ((-B-6.0*C)*x*x*x+(6.0*B+30.0*C)*x*x+(-12.0*B-48.0*C)*x+(8.0*B+24.0*C))/6.0;
        return 0.0; }
      void main(){
        vec2 uv=vNdc*0.5+0.5;
        float scale=max(uSrc.x/uDst.x,1.0);
        vec2 p=uv*uSrc-0.5; vec2 base=floor(p);
        vec3 acc=vec3(0.0); float tw=0.0;
        for(int j=-2;j<=3;j++) for(int i=-2;i<=3;i++){
          vec2 q=base+vec2(i,j);
          float w=w1((q.x-p.x)/scale)*w1((q.y-p.y)/scale);
          if(w==0.0) continue;
          acc+=texelFetch(uT, ivec2(clamp(q, vec2(0.0), uSrc-1.0)), 0).rgb*w; tw+=w;
        }
        vec3 col=clamp(acc/tw,0.0,1.0);
        vec2 gp=floor(uv*uDst);
        float n=(hash12(gp+vec2(uFrame*37.17, uFrame*11.93))+hash12(gp*1.37+vec2(uFrame*5.71,uFrame*29.3)+19.1)-1.0);
        float l=dot(col,vec3(0.299,0.587,0.114));
        col+=n*uGrain*(0.35+0.65*(1.0-abs(l*2.0-1.0)));
        col+=(hash12(gp+uFrame*3.1+7.0)-0.5)/255.0;
        gl_FragColor=vec4(col,1.0);
      }`, { uT: U(null), uSrc: U(new THREE.Vector2()), uDst: U(new THREE.Vector2()), uFrame: U(0), uGrain: U(0.022), uSharp: U(0) });
    this.blit = mkPass(`uniform sampler2D uT; void main(){ gl_FragColor=texture2D(uT, vNdc*0.5+0.5); }`, { uT: U(null) });
    // two layers: cross dissolve, or a circular opening in layer A showing layer B
    this.comp = mkPass(`uniform sampler2D uA, uB; uniform float uMix, uMode, uScaleB, uAspect, uRim; uniform vec4 uCircle; uniform vec2 uScaleC;
      void main(){
        vec2 uv=vNdc*0.5+0.5;
        vec3 a=texture2D(uA,uv).rgb;
        // mirrored wrap: a shrunk layer carries on as reflections, never as smeared edge pixels
        vec2 qb=uScaleC+(uv-uCircle.xy)/uScaleB;
        vec3 b=texture2D(uB, 1.0-abs(1.0-mod(qb, 2.0))).rgb;
        vec3 col;
        if(uMode>0.5){
          vec2 d=(uv-uCircle.xy)*vec2(uAspect,1.0)*2.0; float r=length(d);
          float m = uCircle.z<=0.0 ? 0.0 : smoothstep(uCircle.z+uCircle.w, uCircle.z-uCircle.w, r);
          col=mix(a,b,m);
          float x=(r-uCircle.z)/(uCircle.w*0.9+0.004);
          col+=vec3(1.5,1.12,0.62)*uRim*exp(-x*x)*0.55;
        } else col=mix(texture2D(uA,uv).rgb, texture2D(uB,uv).rgb, uMix);
        gl_FragColor=vec4(col,1.0);
      }`, { uA: U(null), uB: U(null), uMix: U(0), uMode: U(0), uScaleB: U(1), uAspect: U(0.8), uRim: U(0), uCircle: U(new THREE.Vector4()), uScaleC: U(new THREE.Vector2(0.5, 0.5)) });
    this.W = 0; this.H = 0;
  }

  resize(W, H) {
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H;
    this.dispose();
    this.sample = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, samples: this.msaa || 0 });
    this.acc = rtF(W, H, THREE.HalfFloatType);
    this.sharp = rtF(W, H);
    this.hw = Math.round(W / 2); this.hh = Math.round(H / 2);
    this.halfA = rtF(this.hw, this.hh); this.halfB = rtF(this.hw, this.hh);
    this.dofOut = rtF(W, H);
    this.mips = [];
    let w = this.hw, h = this.hh;
    for (let i = 0; i < 6; i++) { this.mips.push(rtF(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    this.graded = rtF(W, H, THREE.UnsignedByteType);
    this.layerA = rtF(W, H); this.layerB = rtF(W, H); this.merged = rtF(W, H);
  }
  dispose() {
    for (const t of [this.sample, this.acc, this.sharp, this.halfA, this.halfB, this.dofOut, this.graded, this.layerA, this.layerB, this.merged, ...(this.mips || [])]) t?.dispose();
  }

  clearAccum() { this.r.setRenderTarget(this.acc); this.r.setClearColor(0x000000, 0); this.r.clear(); }
  add(tex, w) { this.accum.u.uT.value = tex; this.accum.u.uW.value = w; this.r.autoClear = false; runPass(this.r, this.accum.s, this.acc); this.r.autoClear = true; }

  // resolve the accumulated samples of one layer (lens blur, then overlay) into an HDR target
  layer(o, target) {
    const r = this.r;
    let hdr = this.acc.texture;
    if (o.dof && o.dof.k > 0.3) {
      const maxR = o.dof.max ?? 28;
      this.coc.u.uT.value = hdr; this.coc.u.uD.value = this.sample.texture; this.coc.u.uPx.value.set(1 / this.W, 1 / this.H);
      this.coc.u.uFocus.value = o.dof.focus; this.coc.u.uK.value = o.dof.k * 0.5 * (this.H / 2025); this.coc.u.uMax.value = maxR * (this.H / 2025);
      runPass(r, this.coc.s, this.halfA);
      this.gather.u.uT.value = this.halfA.texture; this.gather.u.uPx.value.set(1 / this.hw, 1 / this.hh); this.gather.u.uMax.value = maxR * (this.H / 2025);
      runPass(r, this.gather.s, this.halfB);
      this.dofMix.u.uS.value = hdr; this.dofMix.u.uB.value = this.halfB.texture;
      runPass(r, this.dofMix.s, target);
    } else {
      this.blit.u.uT.value = hdr; runPass(r, this.blit.s, target);
    }
    // overlay drawn after depth of field (bokeh discs)
    if (o.overlay) o.overlay(target);
    return target;
  }

  // c: {mix} or {circle:{x,y,r,soft,scaleB,scaleC,rim}}
  composite(c) {
    const u = this.comp.u;
    u.uA.value = this.layerA.texture; u.uB.value = this.layerB.texture; u.uAspect.value = this.W / this.H;
    if (c.circle) {
      const k = c.circle;
      u.uMode.value = 1; u.uCircle.value.set(k.x, k.y, k.r, k.soft); u.uScaleB.value = k.scaleB ?? 1; u.uRim.value = k.rim ?? 0;
      u.uScaleC.value.set(k.scaleC ? k.scaleC[0] : k.x, k.scaleC ? k.scaleC[1] : k.y);
    } else {
      u.uMode.value = 0; u.uMix.value = c.mix; u.uScaleB.value = 1; u.uCircle.value.set(0.5, 0.5, 0, 0.01); u.uScaleC.value.set(0.5, 0.5);
    }
    runPass(this.r, this.comp.s, this.merged);
    return this.merged;
  }

  // o: {exposure, bloom, sat, vig, ca, contrast, lift, gain, grain, frame}
  present(hdr, o, outTarget, outW, outH) {
    const r = this.r;
    // bloom pyramid
    let src = hdr, sw = this.W, sh = this.H;
    for (let i = 0; i < this.mips.length; i++) {
      this.down.u.uT.value = src; this.down.u.uPx.value.set(1 / sw, 1 / sh); this.down.u.uKaris.value = i === 0 ? 1 : 0;
      runPass(r, this.down.s, this.mips[i]);
      src = this.mips[i].texture; sw = this.mips[i].width; sh = this.mips[i].height;
    }
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.u.uT.value = this.mips[i].texture; this.up.u.uPx.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      runPass(r, this.up.s, this.mips[i - 1]);
    }
    r.autoClear = true;
    const g = this.grade.u;
    // each upsample adds a level, so normalise the pyramid
    g.uT.value = hdr; g.uBloom.value = this.mips[0].texture;
    g.uExp.value = o.exposure ?? 1; g.uBloomK.value = (o.bloom ?? 0.06) / 6; g.uSat.value = o.sat ?? 1.06; g.uVig.value = o.vig ?? 0.16; g.uCA.value = o.ca ?? 0.0035;
    g.uContrast.value = o.contrast ?? 1.03; g.uVib.value = o.vib ?? 0.12; g.uAspect.value = this.W / this.H;
    g.uLift.value.set(...(o.lift || [0, 0, 0])); g.uGain.value.set(...(o.gain || [1, 1, 1]));
    runPass(r, this.grade.s, this.graded);
    const u = this.out.u;
    u.uT.value = this.graded.texture; u.uSrc.value.set(this.W, this.H); u.uDst.value.set(outW, outH);
    u.uFrame.value = o.frame ?? 0; u.uGrain.value = o.grain ?? 0.022;
    runPass(r, this.out.s, outTarget);
  }

  finish(o, outTarget, outW, outH) { this.layer(o, this.layerA); this.present(this.layerA.texture, o, outTarget, outW, outH); }
}
