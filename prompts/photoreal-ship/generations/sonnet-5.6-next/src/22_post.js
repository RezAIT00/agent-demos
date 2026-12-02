// ---------------------------------------------------------------------------
// Lens and film: sample accumulation, temporal AA (live), bloom, subtle flare,
// water drops on the lens, exposure, AgX tone map, grade, vignette, grain.
// ---------------------------------------------------------------------------
const FS_ACCUM = `out vec4 o; uniform sampler2D uPrev, uCur; uniform float uWeight;
void main(){ vec3 c = textureLod(uCur, vUv, 0.0).rgb; c = clamp(c, vec3(0.0), vec3(4000.0));
  if(uWeight >= 0.999){ o = vec4(c,1.0); return; }
  o = vec4(mix(textureLod(uPrev, vUv, 0.0).rgb, c, uWeight), 1.0); }`;

const FS_TAA = `out vec4 o; uniform sampler2D uHist, uCur, uDepthT; uniform mat4 uInvViewProj, uPrevViewProj; uniform vec2 uTexel; uniform float uBlend;
vec3 tm(vec3 c){ return c/(1.0+max(c.r,max(c.g,c.b))); }
vec3 itm(vec3 c){ return c/max(1.0-max(c.r,max(c.g,c.b)), 1e-4); }
void main(){
  vec3 cur = tm(textureLod(uCur, vUv, 0.0).rgb);
  float d = textureLod(uDepthT, vUv, 0.0).r;
  vec4 w = uInvViewProj*vec4(vUv*2.0-1.0, min(d,0.99999)*2.0-1.0, 1.0); w /= w.w;
  vec4 pc = uPrevViewProj*vec4(w.xyz,1.0); vec2 puv = pc.xy/pc.w*0.5+0.5;
  vec3 mn = cur, mx = cur, avg = cur;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 s = tm(textureLod(uCur, vUv+vec2(x,y)*uTexel, 0.0).rgb); mn=min(mn,s); mx=max(mx,s); avg+=s; }
  avg /= 9.0;
  float b = uBlend;
  if(puv.x<0.0||puv.x>1.0||puv.y<0.0||puv.y>1.0||pc.w<0.0) b = 1.0;
  vec3 h = tm(textureLod(uHist, puv, 0.0).rgb);
  h = clamp(h, mix(mn, avg, 0.15), mix(mx, avg, 0.15));
  o = vec4(itm(mix(h, cur, b)), 1.0);
}`;

const FS_BLOOMDOWN = `out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst, uExposure;
vec3 S(vec2 d){ return textureLod(uTex, vUv + d*uTexel, 0.0).rgb; }
void main(){
  vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0,0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
  vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  if(uFirst > 0.5){ float lm = max(col.r,max(col.g,col.b))*uExposure; col *= min(1.0, 40.0/max(lm,1e-4)); }
  o = vec4(max(col, vec3(0.0)), 1.0);
}`;
const FS_BLOOMUP = `out vec4 o; uniform sampler2D uTex, uAdd; uniform vec2 uTexel; uniform float uRadius;
vec3 S(vec2 d){ return textureLod(uTex, vUv + d*uTexel, 0.0).rgb; }
void main(){
  vec3 c = S(vec2(0))*4.0 + (S(vec2(1,0))+S(vec2(-1,0))+S(vec2(0,1))+S(vec2(0,-1)))*2.0 + S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1))+S(vec2(-1,-1));
  o = vec4(textureLod(uAdd, vUv, 0.0).rgb + c/16.0*uRadius, 1.0);
}`;

const FS_FINAL = GLSL_COMMON + `
out vec4 o;
uniform sampler2D uHDR, uBloom, uBloomWide, uNoiseTex;
uniform vec2 uSrcTexel, uOutRes; uniform float uExposure, uBloomAmt, uTime, uDrops, uDropSeed, uGrain, uFrameSeed, uVignette, uFlare, uScale;
uniform vec3 uLift, uGain, uGammaC; uniform float uSat, uContrast;
vec3 agxCurve(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  const mat3 toR2020 = mat3(vec3(0.6274,0.0691,0.0164), vec3(0.3293,0.9195,0.0880), vec3(0.0433,0.0113,0.8956));
  const mat3 fromR2020 = mat3(vec3(1.6605,-0.1246,-0.0182), vec3(-0.5876,1.1329,-0.1006), vec3(-0.0728,-0.0083,1.1187));
  const mat3 inset = mat3(vec3(0.856627153315983,0.137318972929847,0.11189821299995), vec3(0.0951212405381588,0.761241990602591,0.0767994186031903), vec3(0.0482516061458583,0.101439036467562,0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826), vec3(-0.11060664309660323,1.157823702216272,-0.11060664309660294), vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405));
  c = inset*(toR2020*c); c = clamp((log2(max(c,vec3(1e-10))) + 12.47393)/16.5, 0.0, 1.0); c = agxCurve(c);
  // look: a touch more contrast and colour than the neutral base
  float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = pow(max(c,0.0), vec3(1.12)); float l2 = dot(c, vec3(0.2126,0.7152,0.0722)); c = l2 + (c-l2)*1.16;
  c = outset*c; c = pow(max(c,0.0), vec3(2.2)); return clamp(fromR2020*c, 0.0, 1.0);
}
// water drops on the front element, far inside the focus distance so they read soft
vec3 lensDrops(vec2 uv, out float mask, out float shade){
  mask = 0.0; shade = 0.0; vec2 off = vec2(0.0);
  float asp = uOutRes.x/uOutRes.y;
  for(int L=0; L<3; L++){
    float cells = L==0 ? 3.6 : (L==1 ? 7.5 : 17.0);
    vec2 g = vec2(uv.x*asp, uv.y)*cells; vec2 id = floor(g);
    for(int j=0;j<=1;j++){
      vec2 cid = id + vec2(0.0, float(j));
      vec3 h = hash33(vec3(cid, float(L)*13.0 + uDropSeed));
      float per = 1.6 + 2.8*h.z; float ph = uTime/per + h.x; float cyc = floor(ph); float a = fract(ph);
      vec3 h2 = hash33(vec3(cid + cyc*7.31, float(L)*5.0 + 3.0));
      if(h2.x > uDrops*(L==0?0.10:(L==1?0.16:0.26))) continue;
      float run = (L<2) ? smoothstep(0.30, 1.0, a)*a*(0.3+h2.y*1.1) : 0.0;
      vec2 c = cid + vec2(0.2+0.6*h2.y, 0.25+0.5*h2.z - run);
      vec2 d = g - c; d.y *= 0.86 - 0.20*run;
      float R = (L==0 ? 0.15 : (L==1 ? 0.14 : 0.12))*(0.45 + 0.75*h.y);
      float wob = 1.0 + 0.07*sin(atan(d.y,d.x)*2.0 + h2.y*20.0) + 0.04*sin(atan(d.y,d.x)*3.0 + h.y*9.0);
      float r = length(d)/(R*wob);
      float fade = smoothstep(0.0,0.05,a)*(1.0-smoothstep(0.6,1.0,a));
      if(r < 1.15){
        float m = (1.0 - smoothstep(0.55, 1.15, r))*fade;
        off += -d/vec2(asp,1.0)/cells*(0.75 + 0.55*r*r)*m;
        shade += (smoothstep(0.5,0.85,r)*(1.0-smoothstep(0.85,1.1,r))*(-0.30) + smoothstep(0.42,0.05,length(d/R - vec2(-0.2,0.34)))*0.20)*fade;
        mask = max(mask, m);
      }
      if(run > 0.05 && d.y > 0.0 && d.y < run && abs(d.x) < R*0.38){
        float m = (1.0-abs(d.x)/(R*0.38))*(1.0-d.y/run)*fade*0.5;
        off += vec2(-d.x*0.6/cells, 0.0)*m; mask = max(mask, m*0.5);
      }
    }
  }
  return vec3(off, 0.0);
}
vec3 sampleHDR(vec2 uv){ return textureLod(uHDR, uv, 0.0).rgb; }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 gradeLin(vec3 hdr){
  vec3 c = agx(hdr);
  c = max(c*uGain + uLift*(1.0-c), 0.0);
  c = pow(c, 1.0/uGammaC);
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = max(l + (c-l)*uSat, 0.0);
  return c;
}
void main(){
  vec2 uv = vUv;
  float mask = 0.0, shade = 0.0; vec2 off = vec2(0.0);
  if(uDrops > 0.004){ off = lensDrops(uv, mask, shade).xy; }
  vec2 uvd = uv + off;
  vec2 cc = uvd - 0.5;
  vec2 ca = cc*dot(cc,cc)*0.0022;
  // resolve: tone map each tap before averaging (stable edges under supersampling)
  vec3 acc = vec3(0.0);
  float spread = max(uScale - 1.0, 0.0);
  vec3 blurDrop = mask > 0.0 ? textureLod(uBloom, uvd, 0.0).rgb : vec3(0.0);
  for(int i=0;i<4;i++){
    vec2 o2 = vec2(float(i&1)-0.5, float(i>>1)-0.5)*uSrcTexel*(0.35 + spread*0.9);
    vec3 s = sampleHDR(uvd + o2);
    s.r = sampleHDR(uvd + o2 - ca).r; s.b = sampleHDR(uvd + o2 + ca).b;
    s = mix(s, mix(s, blurDrop*0.27, 0.17), mask);
    vec3 bl = textureLod(uBloom, uvd + o2, 0.0).rgb;
    s = mix(s, bl, uBloomAmt);
    acc += gradeLin(s*uExposure);
  }
  vec3 col = acc*0.25;
  // restrained lens flare: faint ghosts mirrored through the optical centre
  if(uFlare > 0.001){
    vec3 gh = vec3(0.0);
    for(int i=1;i<=3;i++){
      float k = i==1 ? -0.62 : (i==2 ? -1.25 : 0.42);
      vec2 q = 0.5 + (uv-0.5)*k;
      if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0) continue;
      vec3 b = textureLod(uBloomWide, q, 0.0).rgb*uExposure;
      float m = max(max(b.r,b.g),b.b);
      float w = smoothstep(2.5, 14.0, m)*(1.0-smoothstep(0.35,0.72,length(q-0.5)));
      gh += b*w*(i==1?vec3(0.5,0.75,1.0):(i==2?vec3(1.0,0.72,0.5):vec3(0.65,1.0,0.8)))*0.0042;
    }
    col += gh*uFlare;
  }
  col *= 1.0 + clamp(shade, -0.35, 0.3)*0.4;
  float asp = uOutRes.x/uOutRes.y;
  vec2 v = (uv-0.5)*vec2(asp,1.0)/length(vec2(asp,1.0)*0.5);
  col *= 1.0 - uVignette*pow(clamp(dot(v,v),0.0,1.0), 1.6);
  vec3 s = toSRGB(clamp(col,0.0,1.0));
  s = clamp((s-0.5)*uContrast + 0.5, 0.0, 1.0);
  // grain + triangular dither
  vec2 px = gl_FragCoord.xy;
  float n1 = hash13(vec3(px, uFrameSeed)), n2 = hash13(vec3(px+17.0, uFrameSeed+3.0)), n3 = hash13(vec3(floor(px*0.62), uFrameSeed+9.0)), n4 = hash13(vec3(floor(px*0.62)+31.0, uFrameSeed+11.0));
  float lum = dot(s, vec3(0.299,0.587,0.114));
  s += (n3+n4-1.0)*uGrain*(0.35 + 0.65*(1.0-lum))*smoothstep(0.0,0.08,lum+0.02);
  s += (n1+n2-1.0)/255.0;
  o = vec4(clamp(s,0.0,1.0), 1.0);
}`;

class Post {
  constructor() {
    this.mAccum = fsMat(FS_ACCUM, { uPrev: { value: null }, uCur: { value: null }, uWeight: { value: 1 } });
    this.mTAA = fsMat(FS_TAA, { uHist: { value: null }, uCur: { value: null }, uDepthT: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uPrevViewProj: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uBlend: { value: 0.12 } });
    this.mDown = fsMat(FS_BLOOMDOWN, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uExposure: { value: 1 } });
    this.mUp = fsMat(FS_BLOOMUP, { uTex: { value: null }, uAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } });
    const fu = {
      uHDR: { value: null }, uBloom: { value: null }, uBloomWide: { value: null }, uSrcTexel: { value: new THREE.Vector2() }, uOutRes: { value: new THREE.Vector2() },
      uExposure: { value: 1 }, uBloomAmt: { value: 0.04 }, uDrops: { value: 0 }, uDropSeed: { value: 0 }, uGrain: { value: 0.022 }, uFrameSeed: { value: 0 }, uVignette: { value: 0.22 }, uFlare: { value: 1 }, uScale: { value: 1 },
      uLift: { value: V3() }, uGain: { value: V3(1, 1, 1) }, uGammaC: { value: V3(1, 1, 1) }, uSat: { value: 1 }, uContrast: { value: 1 },
    };
    this.mFinal = fsPass(FS_FINAL, fu);
    this.w = 0;
  }
  resize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    const dispose = a => a && a.forEach(t => t.dispose());
    dispose(this.acc); dispose(this.down); dispose(this.up);
    this.acc = [makeRT(w, h), makeRT(w, h)];
    this.down = []; this.up = [];
    let bw = w, bh = h;
    for (let i = 0; i < 7; i++) {
      bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1);
      this.down.push(makeRT(bw, bh));
      if (i < 6) this.up.push(makeRT(bw, bh));
    }
    this.histValid = false;
    this.accIdx = 0;
  }
  accumulate(tex, k) {
    const dst = this.acc[1 - this.accIdx];
    this.mAccum.uniforms.uPrev.value = this.acc[this.accIdx].texture;
    this.mAccum.uniforms.uCur.value = tex;
    this.mAccum.uniforms.uWeight.value = 1 / (k + 1);
    runPass(this.mAccum, dst);
    this.accIdx = 1 - this.accIdx;
    return dst.texture;
  }
  taa(curTex, depthTex, invVP, prevVP) {
    const u = this.mTAA.uniforms;
    const dst = this.acc[1 - this.accIdx];
    u.uHist.value = this.acc[this.accIdx].texture; u.uCur.value = curTex; u.uDepthT.value = depthTex;
    u.uInvViewProj.value.copy(invVP); u.uPrevViewProj.value.copy(prevVP);
    u.uTexel.value.set(1 / this.w, 1 / this.h);
    u.uBlend.value = this.histValid ? 0.13 : 1.0;
    runPass(this.mTAA, dst);
    this.accIdx = 1 - this.accIdx;
    this.histValid = true;
    return dst.texture;
  }
  finish(hdrTex, look, outW, outH, target = null) {
    let src = hdrTex, sw = this.w, sh = this.h;
    for (let i = 0; i < this.down.length; i++) {
      const u = this.mDown.uniforms;
      u.uTex.value = src; u.uTexel.value.set(1 / sw, 1 / sh); u.uFirst.value = i === 0 ? 1 : 0; u.uExposure.value = look.exposure;
      runPass(this.mDown, this.down[i]);
      src = this.down[i].texture; sw = this.down[i].width; sh = this.down[i].height;
    }
    let low = this.down[this.down.length - 1];
    for (let i = this.up.length - 1; i >= 0; i--) {
      const u = this.mUp.uniforms;
      u.uTex.value = low.texture; u.uTexel.value.set(1 / low.width, 1 / low.height); u.uAdd.value = this.down[i].texture; u.uRadius.value = 0.82;
      runPass(this.mUp, this.up[i]);
      low = this.up[i];
    }
    // up[0] holds the sum of the chain; normalise through the bloom mix amount
    const f = this.mFinal.uniforms;
    f.uHDR.value = hdrTex; f.uBloom.value = this.up[0].texture; f.uBloomWide.value = this.up[3].texture;
    f.uSrcTexel.value.set(1 / this.w, 1 / this.h); f.uOutRes.value.set(outW, outH); f.uScale.value = this.w / outW;
    f.uExposure.value = look.exposure; f.uBloomAmt.value = look.bloom / 3.2; f.uDrops.value = look.drops; f.uDropSeed.value = look.dropSeed || 0;
    f.uGrain.value = look.grain; f.uFrameSeed.value = look.frameSeed; f.uVignette.value = look.vignette; f.uFlare.value = look.flare;
    f.uLift.value.fromArray(look.lift); f.uGain.value.fromArray(look.gain); f.uGammaC.value.fromArray(look.gamma); f.uSat.value = look.sat; f.uContrast.value = look.contrast;
    runPass(this.mFinal, target);
  }
}
