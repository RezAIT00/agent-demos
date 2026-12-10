// ---------- render pipeline ----------
const AO_FRAG = /* glsl */`
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uDepth, uNormal; uniform mat4 uProj, uInvProj; uniform mat3 uViewRot; uniform float uRot, uRadK, uRadMin, uRadMax; uniform int uN;
${GLSL_COMMON}
vec3 viewPos(vec2 uv){ float d = textureLod(uDepth, uv, 0.0).x; vec4 p = uInvProj*vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec4 nn = texture(uNormal, vUv);
  if(nn.w < 0.5){ o = vec4(1.0); return; }
  vec3 P = viewPos(vUv);
  vec3 N = normalize(uViewRot*nn.xyz);
  float R = clamp(-P.z*uRadK, uRadMin, uRadMax);
  float ang = ign(gl_FragCoord.xy)*6.2831 + uRot;
  vec3 up = abs(N.z) < 0.9 ? vec3(0,0,1) : vec3(1,0,0);
  vec3 T = normalize(cross(up,N)), B = cross(N,T);
  float occ = 0.0;
  for(int i=0;i<uN;i++){
    float f = (float(i)+0.5)/float(uN);
    float a = ang + float(i)*2.39996;
    float r = sqrt(f);
    vec3 s = T*cos(a)*r + B*sin(a)*r + N*sqrt(max(0.0,1.0-f))*0.9;
    float sc = mix(0.08, 1.0, fract(f*7.31+0.13)*fract(f*7.31+0.13));
    vec3 Q = P + N*R*0.03 + s*R*sc;
    vec4 c = uProj*vec4(Q,1.0);
    vec2 uv = c.xy/c.w*0.5+0.5;
    if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) continue;
    float z = viewPos(uv).z;
    float diff = z - Q.z;
    if(diff > R*0.02) occ += smoothstep(R*2.2, R*0.7, diff);
  }
  float ao = 1.0 - occ/float(uN);
  o = vec4(vec3(pow(sat(ao), 1.5)), 1.0);
}`;

const COMP_FRAG = /* glsl */`
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uDirect, uAmbient, uAO, uNormal, uDepth; uniform float uAOStrength;
void main(){
  vec3 d = texture(uDirect, vUv).rgb, a = texture(uAmbient, vUv).rgb;
  float ao = 1.0;
  if(texture(uNormal, vUv).w > 0.5){
    vec2 ts = 1.0/vec2(textureSize(uAO,0));
    float z0 = texture(uDepth, vUv).x; float sum = 0.0, w = 0.0;
    for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){
      vec2 uv = vUv + (vec2(x,y)-0.5)*ts;
      float z = texture(uDepth, uv).x;
      float k = exp(-abs(z-z0)/(max(1e-7,(1.0-z0)*0.02)));
      sum += texture(uAO, uv).x*k; w += k;
    }
    ao = w > 0.0 ? sum/w : 1.0;
  }
  ao = mix(1.0, ao, uAOStrength);
  o = vec4(d*(1.0 - (1.0-ao)*0.28) + a*ao, 1.0);
}`;

const COPY_FRAG = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uWeight;
void main(){ o = vec4(clamp(texture(uTex, vUv).rgb, 0.0, 4000.0)*uWeight, uWeight); }`;

const ZOOM_FRAG = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uZoom; uniform vec2 uCentre;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec2 d = vUv - uCentre; vec3 s = vec3(0.0); float j = ign(gl_FragCoord.xy);
  for(int i=0;i<32;i++){ float f = (float(i)+j)/32.0; s += texture(uTex, uCentre + d*exp(-uZoom*(f-0.5))).rgb; }
  o = vec4(s/32.0, 1.0);
}`;

const DOWN_FRAG = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uFirst, uThresh;
void main(){
  vec2 ts = 1.0/vec2(textureSize(uTex,0));
  vec3 s = vec3(0.0);
  vec3 A = texture(uTex, vUv + ts*vec2(-1,-1)).rgb, B = texture(uTex, vUv + ts*vec2(1,-1)).rgb,
       C = texture(uTex, vUv + ts*vec2(-1,1)).rgb, D = texture(uTex, vUv + ts*vec2(1,1)).rgb, E = texture(uTex, vUv).rgb;
  vec3 F = texture(uTex, vUv + ts*vec2(-2,0)).rgb, G = texture(uTex, vUv + ts*vec2(2,0)).rgb,
       H = texture(uTex, vUv + ts*vec2(0,-2)).rgb, I = texture(uTex, vUv + ts*vec2(0,2)).rgb;
  s = (A+B+C+D)*0.125 + E*0.25 + (F+G+H+I)*0.0625;
  if(uFirst > 0.5){
    s = max(vec3(0.0), min(s, vec3(60.0)));
    float l = max(max(s.r,s.g),s.b);
    float k = clamp((l - uThresh*0.5)/(uThresh), 0.0, 1.0);
    float w = max(l - uThresh, 0.0) + k*k*uThresh*0.25;
    s *= w/max(l,1e-4);
  }
  o = vec4(s, 1.0);
}`;

const UP_FRAG = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex, uBase; uniform float uMix;
void main(){
  vec2 ts = 1.0/vec2(textureSize(uTex,0));
  vec3 s = texture(uTex, vUv).rgb*4.0;
  s += (texture(uTex, vUv+ts*vec2(-1,0)).rgb + texture(uTex, vUv+ts*vec2(1,0)).rgb + texture(uTex, vUv+ts*vec2(0,-1)).rgb + texture(uTex, vUv+ts*vec2(0,1)).rgb)*2.0;
  s += texture(uTex, vUv+ts*vec2(-1,-1)).rgb + texture(uTex, vUv+ts*vec2(1,-1)).rgb + texture(uTex, vUv+ts*vec2(-1,1)).rgb + texture(uTex, vUv+ts*vec2(1,1)).rgb;
  o = vec4(texture(uBase, vUv).rgb + s/16.0*uMix, 1.0);
}`;

const GRADE = { lo: [0.80, 0.95, 1.28], hi: [1.14, 1.02, 0.80], mid: 0.45, vib: 0.5 };
const TONE_FRAG = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uBloom, uDepth;
uniform float uExposure, uBloomAmt, uCA, uVig, uSat, uContrast, uAspect, uFlare, uStreak;
uniform vec2 uSun;
uniform vec3 uLift, uTintLo, uTintHi;
uniform float uTintMid, uVib, uHueDrift, uDriftT;
${GLSL_COMMON}
const mat3 agxIn = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 agxOut = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
vec3 agxCurve(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 v){
  v = agxIn*max(v, 0.0);
  v = clamp(log2(max(v, 1e-10)), -12.47393, 4.026069);
  v = (v + 12.47393)/16.5;
  v = agxCurve(v);
  float l = dot(v, vec3(0.2126,0.7152,0.0722));
  v = pow(max(v,0.0), vec3(uContrast));
  float l2 = dot(v, vec3(0.2126,0.7152,0.0722));
  v = l2 + uSat*(v - l2);
  return sat(agxOut*v);
}
float flareDisc(vec2 p, float r, float soft){ // hexagonal aperture ghost
  float a = atan(p.y,p.x); float k = cos(mod(a, 1.0472)-0.5236)/0.866;
  float d = length(p)*k;
  return smoothstep(r, r*(1.0-soft), d)*(0.55+0.45*smoothstep(r*0.5, r, d));
}
void main(){
  vec2 c = vUv - 0.5;
  vec2 ca = c*dot(c,c)*uCA;
  vec3 col;
  col.r = texture(uTex, vUv - ca).r;
  col.g = texture(uTex, vUv).g;
  col.b = texture(uTex, vUv + ca).b;
  vec3 bl = texture(uBloom, vUv).rgb;
  col += bl*uBloomAmt;
  // lens flare from the sun, occlusion tested against the depth buffer
  if(uFlare > 0.0){
    float vis = 0.0;
    for(int i=0;i<8;i++){ float a=float(i)*0.785; vec2 q = uSun + vec2(cos(a), sin(a)/uAspect)*0.004; vis += (q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0) ? 0.45 : step(0.999999, texture(uDepth,q).x); }
    vis /= 8.0;
    float edge = 1.0 - smoothstep(0.5, 1.1, length(uSun-0.5));
    float k = vis*uFlare*edge;
    if(k > 0.001){
      vec2 asp = vec2(1.0, 1.0/0.8);
      vec2 p = (vUv - uSun)*asp;
      float r = length(p); float a = atan(p.y,p.x);
      float burst = pow(abs(cos(a*3.0+0.4)), 90.0)*exp(-r*6.0) + pow(abs(cos(a*3.0+1.45)), 300.0)*exp(-r*3.5)*0.5;
      col += vec3(1.0,0.85,0.65)*(burst*0.9 + 0.012/(r*r+0.006)*0.18)*k;
      vec2 axis = (vec2(0.5)-uSun);
      for(int i=0;i<6;i++){
        float f = float(i);
        float pos = 0.45 + f*0.33 + 0.1*sin(f*7.0);
        vec2 gp = (vUv - (uSun + axis*pos*1.6))*asp;
        float rad = 0.018 + 0.045*fract(f*0.618+0.2);
        vec3 gc = i%3==0 ? vec3(0.2,0.7,1.0) : i%3==1 ? vec3(0.9,0.4,1.0) : vec3(0.3,1.0,0.6);
        col += gc*flareDisc(gp, rad, 0.12)*0.022*k;
      }
      col += vec3(0.4,0.6,1.0)*exp(-abs(p.y)*180.0)*exp(-abs(p.x)*2.2)*0.07*k*uStreak;
    }
  }
  col *= uExposure;
  float r2 = dot(c*vec2(1.0,1.0), c);
  col *= 1.0 - uVig*r2*1.6;
  vec3 m = agx(col);
  m = m + uLift*(1.0-m)*(1.0-m);
  // colour grade: the star's warm light on the highlights, the cool light of planets and nebulae in the shade,
  // then a vibrance lift that favours the least saturated colours
  const vec3 LW = vec3(0.2126,0.7152,0.0722);
  float Y0 = dot(m, LW);
  vec3 tinted = m*mix(uTintLo, uTintHi, smoothstep(uTintMid-0.25, uTintMid+0.25, Y0));
  m = tinted*(Y0/max(dot(tinted, LW), 1e-4));
  float mxc = max(m.r, max(m.g, m.b)), mnc = min(m.r, min(m.g, m.b));
  float sc = (mxc-mnc)/max(mxc, 1e-4), Y1 = dot(m, LW);
  m = sat(Y1 + (m - Y1)*(1.0 + uVib*(1.0 - sc)));
  if(uHueDrift != 0.0){
    // false colour for the single-hue moments: the hue drifts slowly across the frame and through time
    vec2 q = vUv - 0.5;
    float ph = sin(q.x*5.2 + q.y*2.3 + uDriftT*0.9) + sin(q.y*6.1 - q.x*1.7 + 1.7 + uDriftT*0.6) + 0.6*sin((q.x+q.y)*11.0 + uDriftT*1.3);
    float a = clamp(ph*0.45, -1.1, 1.1)*abs(uHueDrift);
    if(uHueDrift < 0.0) a = -abs(a);          // one-sided: warm scenes drift toward rose, never toward green
    float ca = cos(a), sa = sin(a);
    const vec3 kk = vec3(0.57735027);
    m = sat(m*ca + cross(kk, m)*sa + kk*dot(kk, m)*(1.0 - ca));
  }
  o = vec4(m, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
precision highp float; precision highp int; in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform float uFrame, uGrain; uniform vec2 uOutRes;
${GLSL_NOISE}
float mitchell(float x){ x = abs(x); const float B=0.15, C=0.45;
  if(x<1.0) return ((12.0-9.0*B-6.0*C)*x*x*x + (-18.0+12.0*B+6.0*C)*x*x + (6.0-2.0*B))/6.0;
  if(x<2.0) return ((-B-6.0*C)*x*x*x + (6.0*B+30.0*C)*x*x + (-12.0*B-48.0*C)*x + (8.0*B+24.0*C))/6.0;
  return 0.0; }
void main(){
  vec2 src = vec2(textureSize(uTex,0));
  vec2 ratio = src/uOutRes;
  vec3 col;
  if(ratio.x > 1.05){
    vec2 centre = vUv*src - 0.5;
    ivec2 base = ivec2(floor(centre - ratio*2.0)) + 1;
    int n = int(ceil(ratio.x*4.0));
    vec3 s = vec3(0.0); float w = 0.0;
    for(int y=0;y<n;y++) for(int x=0;x<n;x++){
      ivec2 p = base + ivec2(x,y);
      vec2 d = (vec2(p) - centre)/ratio;
      float k = mitchell(d.x)*mitchell(d.y);
      if(k == 0.0) continue;
      s += texelFetch(uTex, clamp(p, ivec2(0), ivec2(src)-1), 0).rgb*k; w += k;
    }
    col = max(s/w, 0.0);
  } else col = texture(uTex, vUv).rgb;
  // film grain, strongest in the mid-tones
  vec2 px = vUv*uOutRes;
  vec2 gp = floor(px) + vec2(uFrame*17.0, uFrame*31.0);
  float g1 = h21(gp) + h21(gp + vec2(913.0, 271.0)) - 1.0;
  float g2 = noise2(px*0.62 + vec2(uFrame*37.7, uFrame*11.3));
  float l = dot(col, vec3(0.299,0.587,0.114));
  float amp = uGrain*(0.35 + 2.2*l*(1.0-l));
  col += (g1*0.62 + g2*0.55)*amp;
  col += (h21(gp+vec2(5.0,9.0))-0.5)/255.0;
  o = vec4(clamp(col,0.0,1.0), 1.0);
}`;

function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

class Pipeline {
  constructor(renderer, w, h, outW, outH) {
    this.r = renderer;
    this.ao = fsMaterial(AO_FRAG, { uDepth: { value: null }, uNormal: { value: null }, uProj: { value: new M4() }, uInvProj: { value: new M4() }, uViewRot: { value: new M3() }, uRot: { value: 0 }, uRadK: { value: 0.02 }, uRadMin: { value: 0.12 }, uRadMax: { value: 600 }, uN: { value: 14 } });
    this.comp = fsMaterial(COMP_FRAG, { uDirect: { value: null }, uAmbient: { value: null }, uAO: { value: null }, uNormal: { value: null }, uDepth: { value: null }, uAOStrength: { value: 1 } });
    this.copy = fsMaterial(COPY_FRAG, { uTex: { value: null }, uWeight: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    this.zoom = fsMaterial(ZOOM_FRAG, { uTex: { value: null }, uZoom: { value: 0 }, uCentre: { value: new V2(0.5, 0.5) } });
    this.down = fsMaterial(DOWN_FRAG, { uTex: { value: null }, uFirst: { value: 0 }, uThresh: { value: 1.1 } });
    this.up = fsMaterial(UP_FRAG, { uTex: { value: null }, uBase: { value: null }, uMix: { value: 1 } });
    this.tone = fsMaterial(TONE_FRAG, {
      uTex: { value: null }, uBloom: { value: null }, uDepth: { value: null }, uExposure: { value: 1 }, uBloomAmt: { value: 0.07 }, uCA: { value: 0.006 },
      uVig: { value: 0.3 }, uSat: { value: 1.38 }, uContrast: { value: 1.22 }, uAspect: { value: w / h }, uFlare: { value: 1 }, uStreak: { value: 1 }, uSun: { value: new V2(-9, -9) }, uLift: { value: v3() },
      uTintLo: { value: v3(1, 1, 1) }, uTintHi: { value: v3(1, 1, 1) }, uTintMid: { value: 0.45 }, uVib: { value: 0 }, uHueDrift: { value: 0 }, uDriftT: { value: 0 },
    });
    this.final = fsMaterial(FINAL_FRAG, { uTex: { value: null }, uFrame: { value: 0 }, uGrain: { value: 0.022 }, uOutRes: { value: new V2(outW, outH) } });
    this.setSize(w, h, outW, outH);
  }
  setSize(w, h, outW, outH) {
    this.w = w; this.h = h; this.outW = outW; this.outH = outH;
    this.dispose();
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.gbuf = new THREE.WebGLRenderTarget(w, h, { count: 3, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    this.gbuf.depthTexture = depth;
    this.gbuf.textures[2].minFilter = this.gbuf.textures[2].magFilter = THREE.NearestFilter;
    this.aoRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.compRT = new THREE.WebGLRenderTarget(w, h, hf);
    this.accum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.zoomRT = new THREE.WebGLRenderTarget(w, h, hf);
    this.ldr = new THREE.WebGLRenderTarget(w, h, hf);
    this.mips = []; this.ups = [];
    let mw = w, mh = h;
    for (let i = 0; i < 7; i++) {
      mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1);
      this.mips.push(new THREE.WebGLRenderTarget(mw, mh, hf));
      this.ups.push(new THREE.WebGLRenderTarget(mw, mh, hf));
    }
    this.final.uniforms.uOutRes.value.set(outW, outH);
    this.tone.uniforms.uAspect.value = w / h;
  }
  dispose() {
    for (const k of ['gbuf', 'aoRT', 'compRT', 'accum', 'zoomRT', 'ldr']) if (this[k]) this[k].dispose();
    for (const t of (this.mips || []).concat(this.ups || [])) t.dispose();
  }
  clearAccum() {
    this.r.setRenderTarget(this.accum); this.r.setClearColor(0x000000, 0); this.r.clear(true, false, false);
  }
  // layers: {sky: Scene, opaque: Scene, trans: Scene|null}
  sample(layers, camera, k, n) {
    const r = this.r;
    r.setRenderTarget(this.gbuf);
    r.setClearColor(0x000000, 0); r.clear(true, true, false);
    if (layers.sky) r.render(layers.sky, camera);
    if (layers.opaque) r.render(layers.opaque, camera);
    // ambient occlusion
    let comp = this.gbuf.textures[0];
    if (layers.ao !== false) {
      const a = this.ao.uniforms;
      a.uDepth.value = this.gbuf.depthTexture; a.uNormal.value = this.gbuf.textures[2];
      a.uProj.value.copy(camera.projectionMatrix); a.uInvProj.value.copy(camera.projectionMatrixInverse);
      a.uViewRot.value.setFromMatrix4(camera.matrixWorldInverse);
      a.uRot.value = k * 2.399;
      a.uRadK.value = layers.aoK ?? 0.02; a.uRadMin.value = layers.aoMin ?? 0.15; a.uRadMax.value = layers.aoMax ?? 900;
      fsPass(r, this.ao, this.aoRT);
    }
    const c = this.comp.uniforms;
    c.uDirect.value = this.gbuf.textures[0]; c.uAmbient.value = this.gbuf.textures[1]; c.uNormal.value = this.gbuf.textures[2];
    c.uAO.value = this.aoRT.texture; c.uDepth.value = this.gbuf.depthTexture; c.uAOStrength.value = layers.ao === false ? 0 : 1;
    fsPass(r, this.comp, this.compRT);
    TRANS.uDepth.value = this.gbuf.depthTexture;
    TRANS.uRes.value.set(this.w, this.h);
    TRANS.uNear.value = camera.near; TRANS.uFar.value = camera.far;
    TRANS.uInvProj.value.copy(camera.projectionMatrixInverse);
    TRANS.uCamRot.value.setFromMatrix4(camera.matrixWorld);
    r.setRenderTarget(this.compRT);
    if (layers.extra) for (const [scene, cam] of layers.extra) r.render(scene, cam);
    if (layers.trans) r.render(layers.trans, camera);
    this.copy.uniforms.uTex.value = this.compRT.texture;
    this.copy.uniforms.uWeight.value = 1 / n;
    fsPass(r, this.copy, this.accum);
  }
  finish(post, frameIndex, target = null) {
    const r = this.r;
    let src = this.accum.texture;
    if (post.zoom > 0.001) {
      this.zoom.uniforms.uTex.value = src; this.zoom.uniforms.uZoom.value = post.zoom; this.zoom.uniforms.uCentre.value.set(post.zoomX ?? 0.5, post.zoomY ?? 0.5);
      fsPass(r, this.zoom, this.zoomRT); src = this.zoomRT.texture;
    }
    // bloom pyramid
    let cur = src;
    for (let i = 0; i < this.mips.length; i++) {
      this.down.uniforms.uTex.value = cur; this.down.uniforms.uFirst.value = i === 0 ? 1 : 0; this.down.uniforms.uThresh.value = post.bloomThresh ?? 1.15;
      fsPass(r, this.down, this.mips[i]); cur = this.mips[i].texture;
    }
    for (let i = this.mips.length - 2; i >= 0; i--) {
      this.up.uniforms.uTex.value = cur; this.up.uniforms.uBase.value = this.mips[i].texture; this.up.uniforms.uMix.value = 0.82;
      fsPass(r, this.up, this.ups[i]); cur = this.ups[i].texture;
    }
    const t = this.tone.uniforms;
    t.uTex.value = src; t.uBloom.value = cur; t.uDepth.value = this.gbuf.depthTexture;
    t.uExposure.value = post.exposure ?? 1; t.uBloomAmt.value = post.bloom ?? 0.085;
    t.uSat.value = post.sat ?? 1.42; t.uContrast.value = post.contrast ?? 1.2;
    t.uVig.value = post.vignette ?? 0.28; t.uFlare.value = post.flare ?? 0; t.uStreak.value = post.streak ?? 1;
    if (post.sun) t.uSun.value.copy(post.sun); else t.uSun.value.set(-9, -9);
    t.uLift.value.set(...(post.lift ?? [0, 0, 0]));
    t.uTintLo.value.set(...(post.tintLo ?? GRADE.lo)); t.uTintHi.value.set(...(post.tintHi ?? GRADE.hi)); t.uTintMid.value = post.tintMid ?? GRADE.mid; t.uVib.value = post.vib ?? GRADE.vib; t.uHueDrift.value = post.drift ?? 0; t.uDriftT.value = post.driftT ?? 0;
    fsPass(r, this.tone, this.ldr);
    this.final.uniforms.uTex.value = this.ldr.texture;
    this.final.uniforms.uFrame.value = frameIndex;
    this.final.uniforms.uGrain.value = post.grain ?? 0.02;
    fsPass(r, this.final, target);
  }
}

