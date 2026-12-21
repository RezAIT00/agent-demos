import * as THREE from 'three';
import { makePass } from '../engine/material.js';
import { instanced, Inst, rng } from '../engine/util.js';
import { toothGeometry, sliderGeometry, pullGeometry, threadGeometry, fibreGeometry } from './parts.js';

const FLT = THREE.FloatType, NEAR = THREE.NearestFilter;

/* A working zipper in a sheet of heavy cloth.
 *
 * Sheet coordinates: u = metres along the zipper (0 = where it starts to open, L = the far end); v = metres across,
 * negative on the left tape, positive on the right. |v| runs from wc (the tape edge, where the teeth are clamped) to V
 * (the outer border of the simulated cloth, which stays on the rest surface).
 * The slider sits at u = s(t); everything with u < s is open. The tapes are guided by the slider's Y channel around its
 * dividing wedge and are released to the cloth solver behind it.
 */
const ZGL = /* glsl */`
uniform sampler2D uZpos; uniform sampler2D uZnrm; uniform sampler2D uZrest; uniform sampler2D uZrestN;
uniform vec4 uZd;   // L, V, gamma, wc
uniform vec4 uZs;   // slider position s, slider length, wedge half width, lining flag
uniform vec4 uZr;   // resolved texture: columns per side, rows, 0, 0
vec2 zTex(vec2 uv){ float q=pow(sat((abs(uv.y)-uZd.w)/(uZd.y-uZd.w)),1./uZd.z); float x=uv.y<0.?(1.-q)*(uZr.x-1.):uZr.x+q*(uZr.x-1.); return (vec2(x,sat(uv.x/uZd.x)*(uZr.y-1.))+.5)/vec2(2.*uZr.x,uZr.y); }
vec3 zipPos(vec2 uv){ return textureLod(uZpos,zTex(uv),0.).xyz; }          // deformed cloth position
vec3 zipNrm(vec2 uv){ return normalize(textureLod(uZnrm,zTex(uv),0.).xyz); } // deformed cloth normal (camera side of the sheet)
vec3 zipRest(vec2 uv){ return textureLod(uZrest,zTex(uv),0.).xyz; }
vec3 zipRestN(vec2 uv){ return normalize(textureLod(uZrestN,zTex(uv),0.).xyz); }
float zipLoose(vec2 uv){ return textureLod(uZpos,zTex(uv),0.).w; }          // 0 = at rest, grows with displacement (metres)
mat3 zipFrameD(vec2 uv){ vec3 n=zipNrm(uv); float e=uZd.x/uZr.y*1.5; vec3 t=zipPos(uv+vec2(e,0.))-zipPos(uv-vec2(e,0.)); t=normalize(t-n*dot(n,t)); return mat3(t,cross(n,t),n); }
mat3 zipFrameR(vec2 uv){ vec3 n=zipRestN(uv); float e=uZd.x/uZr.y*1.5; vec3 t=zipRest(uv+vec2(e,0.))-zipRest(uv-vec2(e,0.)); t=normalize(t-n*dot(n,t)); return mat3(t,cross(n,t),n); }
// carry something that stands on the sheet at (u,v) with the cloth, rigidly. p,n are in rest (undeformed) world space.
void zipWarp(inout vec3 p,inout vec3 n,vec2 uv){ if(abs(uv.y)>=uZd.y||uv.x<=0.||uv.x>=uZd.x) return; if(zipLoose(uv)<1e-5*uZd.y) return; mat3 D=zipFrameD(uv),R=zipFrameR(uv); p=zipPos(uv)+D*(transpose(R)*(p-zipRest(uv))); n=D*(transpose(R)*n); }
`;

export class Zip {
  constructor(E, W, o) {
    this.E = E; this.W = W; this.o = o = { NU: 160, NV: 48, RU: 1024, RV: 160, gamma: 1.4, rate: 20, sub: 16, hz: 60, ...o };
    o.sim = { g: [0, -9.8, 0], K: .12, Ksh: .05, Kb: .02, damp: .06, drag: .02, pinStart: true, pinEnd: true, force: '', collide: '', noise: 0, ...(o.sim || {}) };
    const tp = o.tooth, sl = o.slider; this.wc = tp.reach * .5 + tp.gap * 0; // half chain width: teeth reach across the centre line by half their head
    this.wc = tp.reach - tp.engage * .5; o.slider = { ...sl };
    this.L = o.L; this.V = o.V; this.glsl = ZGL + (o.uvOf ? `\nvec2 zipUV(vec3 p){ ${o.uvOf} }\n` : '');
    const tx = (w, h, x = {}) => E.rt(w, h, { type: FLT, ...x });
    const { NU, NV, RU, RV } = o; this.simA = tx(2 * NV, NU, { count: 2, min: NEAR, mag: NEAR }); this.simB = tx(2 * NV, NU, { count: 2, min: NEAR, mag: NEAR });
    this.rPos = tx(2 * RV, RU); this.rPre = tx(2 * RV, RU); this.rNrm = E.rt(2 * RV, RU);
    this.restSim = this._restTex(2 * NV, NU); const rr = this._restTex(2 * RV, RU, true); this.restR = rr.p; this.restRN = rr.n;
    this.uniforms = { uZpos: { value: this.rPos.texture }, uZnrm: { value: this.rNrm.texture }, uZrest: { value: this.restR }, uZrestN: { value: this.restRN }, uZd: { value: new THREE.Vector4(o.L, o.V, o.gamma, this.wc) }, uZs: { value: new THREE.Vector4(0, sl.len, sl.wedge, 0) }, uZr: { value: new THREE.Vector4(RV, RU, 0, 0) } };
    W.zip = this; this._passes(); this.s = 0;
  }
  vOf(x, n) { const left = x < n, j = left ? n - 1 - x : x - n, q = j / (n - 1); return (left ? -1 : 1) * (this.wc + Math.pow(q, this.o.gamma) * (this.V - this.wc)); }
  _restTex(w, h, nrm) {
    const a = new Float32Array(w * h * 4), b = nrm ? new Float32Array(w * h * 4) : null, f = this.o.rest, L = this.L; const n = w / 2, e = L / h * .5;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = j / (h - 1) * L, v = this.vOf(i, n), p = f(u, v), k = (j * w + i) * 4; a[k] = p[0]; a[k + 1] = p[1]; a[k + 2] = p[2]; a[k + 3] = 0;
      if (nrm) { const p0 = f(u - e, v), p1 = f(u + e, v), q0 = f(u, v - e), q1 = f(u, v + e); const x = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], y = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]; const s = this.o.flip ? -1 : 1; let c = [(x[1] * y[2] - x[2] * y[1]) * s, (x[2] * y[0] - x[0] * y[2]) * s, (x[0] * y[1] - x[1] * y[0]) * s]; const l = Math.hypot(...c) || 1; b[k] = c[0] / l; b[k + 1] = c[1] / l; b[k + 2] = c[2] / l; b[k + 3] = 0; } }
    const t = d => { const x = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, FLT); x.minFilter = x.magFilter = nrm ? THREE.LinearFilter : NEAR; x.needsUpdate = true; return x; };
    return nrm ? { p: t(a), n: t(b) } : t(a);
  }
  _passes() {
    const o = this.o, S = o.sim, v = x => ({ value: x }); const { NU, NV } = o;
    const common = /* glsl */`
uniform vec4 uD; uniform vec4 uSl; uniform sampler2D tRest; // uD: L,V,gamma,wc   uSl: s, slider length, wedge half width, dt
const int NV=${NV}, NU=${NU};
float vAt(int x){ int j=x<NV?NV-1-x:x-NV; float q=float(j)/float(NV-1); return (x<NV?-1.:1.)*(uD.w+pow(q,uD.z)*(uD.y-uD.w)); }
// half opening of the tapes inside the slider's Y channel
const float U0=${(o.u0 || 0).toFixed(4)}, UK=${(o.slitK || .12).toFixed(4)};
float freed(float u){ float r=uSl.x-uSl.y*.5-u; return u<U0?min(r,(uSl.x-U0)-(U0-u)*UK):r; } // >0 once the sheet is free at u
float yGap(float u){ float a=uSl.x+uSl.y*.18, b=uSl.x-uSl.y*.5; return uSl.z*smoothstep(0.,1.,(a-u)/(a-b)); }
`;
    this.uSim = { tPos: v(null), tVel: v(null), tRest: v(this.restSim), uD: v(new THREE.Vector4(o.L, o.V, o.gamma, this.wc)), uSl: v(new THREE.Vector4()), uT: v(0), uG: v(new THREE.Vector3(...S.g)), uOpen: v(0), uN3: v(this.E.noise3), ...(S.uniforms || {}) };
    this.mSim = makePass(common + /* glsl */`
uniform sampler2D tPos,tVel; uniform float uT; uniform float uOpen; uniform vec3 uG; layout(location=0) out vec4 oP; layout(location=1) out vec4 oV;
${S.uniformDecl || ''}
vec3 force(vec3 x,vec3 v,vec3 r,vec2 uv,float t){ ${S.force || 'return vec3(0.);'} }
void collide(inout vec3 x,inout vec3 v,vec3 r,vec2 uv){ ${S.collide || ''} }
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float dt=uSl.w; vec3 r=texelFetch(tRest,c,0).xyz, x=texelFetch(tPos,c,0).xyz, w=texelFetch(tVel,c,0).xyz; int j=c.x<NV?NV-1-c.x:c.x-NV; float side=c.x<NV?-1.:1.; float u=float(c.y)/float(NU-1)*uD.x; vec2 uv=vec2(u,vAt(c.x));
  oV=vec4(0.); bool pin=j==NV-1${S.pinStart ? '||c.y==0' : ''}${S.pinEnd ? '||c.y==NU-1' : ''}; if(pin){ oP=vec4(r,0.); return; }
  float rel=freed(u);                        // >0 once the slider's mouth has passed
  if(j==0&&rel<=0.){ vec3 b=normalize(texelFetch(tRest,ivec2(c.x+int(side)*2,c.y),0).xyz-r); oP=vec4(r+b*(u<U0?0.:yGap(u)),0.); return; }
  vec3 a=vec3(0.),d=vec3(0.);
  for(int i=0;i<12;i++){ ivec2 q=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):i==3?ivec2(0,-1):i==4?ivec2(1,1):i==5?ivec2(-1,1):i==6?ivec2(1,-1):i==7?ivec2(-1,-1):i==8?ivec2(2,0):i==9?ivec2(-2,0):i==10?ivec2(0,2):ivec2(0,-2);
    ivec2 n=c+q; if(n.y<0||n.y>=NU||n.x<0||n.x>=2*NV||(n.x<NV)!=(c.x<NV)) continue; vec3 rn=texelFetch(tRest,n,0).xyz; float L0=length(rn-r); vec3 e=texelFetch(tPos,n,0).xyz-x; float l=max(length(e),1e-6); float k=i<4?${S.K.toFixed(4)}:(i<8?${S.Ksh.toFixed(4)}:${S.Kb.toFixed(4)}); if(j<=1&&(i==10||i==11)) k*=2.5; a+=k*(l-L0)/l*e; if(i<8) d+=texelFetch(tVel,n,0).xyz-w; }
  ${S.Kt ? `if(j<=${S.tapeN || 1}) for(int i=0;i<6;i++){ ivec2 n=c+ivec2(0,i==0?3:i==1?-3:i==2?6:i==3?-6:i==4?1:-1); if(n.y<0||n.y>=NU) continue; float L0=length(texelFetch(tRest,n,0).xyz-r); vec3 e=texelFetch(tPos,n,0).xyz-x; float l=max(length(e),1e-6); a+=${S.Kt.toFixed(4)}*(l-L0)/l*e; } // the toothed tape cannot kink` : ''}
  ${S.Kq ? `if(j<=${S.tapeN || 1}) for(int m=0;m<2;m++){ int h=m==0?3:1; if(c.y-2*h<0||c.y+2*h>=NU) continue; vec3 q=6.*(x-r); for(int i=0;i<4;i++){ int k=i==0?h:i==1?-h:i==2?2*h:-2*h; ivec2 n=c+ivec2(0,k); q+=(i<2?-4.:1.)*(texelFetch(tPos,n,0).xyz-texelFetch(tRest,n,0).xyz); } a-=(m==0?${S.Kq.toFixed(4)}:${(S.Kq * .3).toFixed(4)})*q; } // bending stiffness of the woven tape with its row of teeth` : ''}
  vec3 f=a/(dt*dt)+d*${(S.damp * .125).toFixed(5)}/dt+uG+force(x,w,r,uv,uT);
  w+=f*dt; w*=exp(-${S.drag.toFixed(4)}*dt*60.); x+=w*dt; collide(x,w,r,uv); oP=vec4(x,length(x-r)); oV=vec4(w,0.); }`, this.uSim, { name: o.name + ':sim' });
    this.mInit = makePass(`uniform sampler2D tRest; uniform float uAmp; layout(location=0) out vec4 oP; layout(location=1) out vec4 oV; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 r=texelFetch(tRest,c,0).xyz; oP=vec4(r+(h33(vec3(c,3.))-.5)*uAmp,0.); oV=vec4(0.); }`, { tRest: v(this.restSim), uAmp: v(S.noise || this.V * 1e-4) }, { name: 'zinit' });
    this.mCopy = makePass('uniform sampler2D a; out vec4 o; void main(){ o=texelFetch(a,ivec2(gl_FragCoord.xy),0); }', { a: v(null) }, { name: 'zcopy' });
    // resolve: bicubic B-spline in space, Catmull-Rom in time, exact Y-curve of the tapes at the slider
    this.uRes = { uZm: this.M = v(new THREE.Matrix4()), tA: v(null), tL: v(null), uLay: v(0), uMax: v(0), uLive: v(0), uD: this.uSim.uD, uSl: v(new THREE.Vector4()), tRest: v(this.restSim), tRR: v(this.restR), uN3: v(this.E.noise3), uTime: this.W.U.uTime, ...(o.foldUniforms || {}) };
    this.mRes = makePass(common.replace('uniform sampler2D tRest;', 'uniform sampler2D tRest; uniform sampler2D tRR;') + /* glsl */`
uniform sampler2DArray tA; uniform sampler2D tL; uniform float uLay,uMax,uLive,uTime; uniform mat4 uZm; out vec4 o; const int RV=${o.RV},RU=${o.RU};
vec3 st(ivec2 c,int l){ return uLive>.5?texelFetch(tL,c,0).xyz-texelFetch(tRest,c,0).xyz:texelFetch(tA,ivec3(c,l),0).xyz; }
vec4 bw(float t){ float t2=t*t,t3=t2*t; return vec4(1.-3.*t+3.*t2-t3,4.-6.*t2+3.*t3,1.+3.*t+3.*t2-3.*t3,t3)/6.; }
vec4 cr(float t){ float t2=t*t,t3=t2*t; return vec4(-t+2.*t2-t3,2.-5.*t2+3.*t3,t+4.*t2-3.*t3,t3-t2)*.5; }
vec3 layer(vec2 g,bool L,int l){ ivec2 b=ivec2(floor(g)); vec2 f=g-vec2(b); vec4 wx=bw(f.x),wy=bw(f.y); vec3 s=vec3(0.); int lo=L?0:NV,hi=L?NV-1:2*NV-1; for(int y=0;y<4;y++)for(int x=0;x<4;x++){ ivec2 c=b+ivec2(x-1,y-1); ivec2 k=ivec2(clamp(c.x,lo,hi),clamp(c.y,0,NU-1)); vec3 q=st(k,l); if(c.x<lo) q=2.*q-st(ivec2(lo+(lo-c.x),k.y),l); if(c.x>hi) q=2.*q-st(ivec2(hi-(c.x-hi),k.y),l); s+=q*wx[x]*wy[y]; } return s; }
${o.foldDecl || ''}
vec3 folds(vec2 uv,vec3 p,vec3 d){ ${o.folds || 'return vec3(0.);'} } // optional fine displacement on top of the solver (metres)
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); bool L=c.x<RV; int j=L?RV-1-c.x:c.x-RV; float q=float(j)/float(RV-1); float gx=q*float(NV-1); vec2 g=vec2(L?float(NV-1)-gx:float(NV)+gx,float(c.y)/float(RU-1)*float(NU-1));
  float v=(L?-1.:1.)*(uD.w+pow(q,uD.z)*(uD.y-uD.w)),u=float(c.y)/float(RU-1)*uD.x; vec3 r=texelFetch(tRR,c,0).xyz; vec3 d;
  if(uLive>.5) d=layer(g,L,0); else { float l=clamp(uLay,0.,uMax); float b=floor(l); vec4 w=cr(l-b); int B=int(b),M=int(uMax); d=vec3(0.); for(int i=0;i<4;i++) if(abs(w[i])>1e-6) d+=w[i]*layer(g,L,clamp(B+i-1,0,M)); }
  // tape inside and just behind the slider follows the channel exactly
  ivec2 ec=ivec2(L?RV-1:RV,c.y); vec3 re=texelFetch(tRR,ec,0).xyz; vec3 bd=normalize(texelFetch(tRR,ec+ivec2(L?-3:3,0),0).xyz-re);
  float rel=uSl.x-uSl.y*.5-u; float near=1.-smoothstep(0.,uSl.y*${(o.rel || 1.2).toFixed(2)},rel); float av=abs(v)-uD.w; float fall=exp(-av/(uSl.y*mix(1.5,.55,smoothstep(0.,uSl.y*1.1,rel)))); if(uSl.x>0.&&u<uSl.x+uSl.y*3.){ vec3 want=bd*yGap(u); d=mix(d,want*exp(-av/(uSl.y*1.2)),near*fall); }
  if(uSl.x<=U0+1e-6&&U0>0.||uSl.x<=0.) d=vec3(0.);
  d+=folds(vec2(u,v),r+d,d);
  o=vec4((uZm*vec4(r+d,1.)).xyz,length(d)); }`, this.uRes, { name: o.name + ':res' });
    this.mNrm = makePass(/* glsl */`uniform sampler2D a; out vec4 o; const int RV=${o.RV},RU=${o.RU}; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); bool L=c.x<RV; int lo=L?0:RV,hi=L?RV-1:2*RV-1; vec3 x=texelFetch(a,ivec2(min(c.x+1,hi),c.y),0).xyz-texelFetch(a,ivec2(max(c.x-1,lo),c.y),0).xyz; vec3 y=texelFetch(a,ivec2(c.x,min(c.y+1,RU-1)),0).xyz-texelFetch(a,ivec2(c.x,max(c.y-1,0)),0).xyz; o=vec4(normalize(cross(y,x))*${o.flip ? '-1.' : '1.'},0.); }`, { a: v(this.rPos.texture) }, { name: 'znrm' });
    this.startShaders();
  }
  startShaders() { for (const m of [this.mSim, this.mInit, this.mCopy, this.mRes, this.mNrm]) this.E.start(m); }
  _step(s, t, dt, n) { const E = this.E, u = this.uSim; u.uSl.value.set(s, this.o.slider.len, this.o.slider.wedge, dt); for (let i = 0; i < n; i++) { u.uT.value = t + i * dt; u.tPos.value = this.simA.textures[0]; u.tVel.value = this.simA.textures[1]; E.pass(this.mSim, this.simB); [this.simA, this.simB] = [this.simB, this.simA]; } }
  reset() { this.E.pass(this.mInit, this.simA); }
  /** Pose of every tooth as drawn right now: rows of origin, axis to the tip, normal, direction along the zipper (used by tools/teeth.mjs). */
  toothFrames() { const E = this.E, a = this.teeth.geometry.attributes.iT, n = this.nTeeth; const tex = new THREE.DataTexture(new Float32Array(a.array), n, 1, THREE.RGBAFormat, FLT); tex.needsUpdate = true; const t = E.rt(n, 4, { type: FLT, min: NEAR, mag: NEAR });
    const m = makePass(ZGL + `uniform sampler2D tI; out vec4 o; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 iT=texelFetch(tI,ivec2(c.x,0),0); vec2 e=vec2(iT.x,iT.y*(uZd.w+1e-5*uZd.y)); mat3 F=zipFrameD(e); o=vec4(c.y==0?zipPos(e):c.y==1?-iT.y*${this.o.flip ? '(-F[1])' : 'F[1]'}:c.y==2?F[2]:F[0],iT.x*iT.y); }`, { ...this.uniforms, tI: { value: tex } }, { name: 'zteeth' });
    E.pass(m, t); const out = new Float32Array(n * 16); E.r.readRenderTargetPixels(t, 0, 0, n, 4, out); t.dispose(); tex.dispose(); m.dispose(); return out; }
  /** Start the live solver from the baked cloth of film time t, at rest. */
  resetFrom(t) { const E = this.E, o = this.o; if (!this.mFrom) this.mFrom = makePass('precision highp sampler2DArray; uniform sampler2DArray a; uniform sampler2D r; uniform float l,m; layout(location=0) out vec4 p; layout(location=1) out vec4 q; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float x=clamp(l,0.,m),i=floor(x); vec4 d=mix(texelFetch(a,ivec3(c,int(i)),0),texelFetch(a,ivec3(c,int(min(i+1.,m))),0),x-i); p=vec4(texelFetch(r,c,0).xyz+d.xyz,d.w); q=vec4(0.); }', { a: { value: null }, r: { value: this.restSim }, l: { value: 0 }, m: { value: 0 } }, { name: 'zfrom' }); const u = this.mFrom.uniforms; u.a.value = this.arr.texture; u.l.value = (t - o.t0) * o.rate; u.m.value = this.layers - 1; E.pass(this.mFrom, this.simA); this.live = true; this.sLive = Math.max(0, o.s(t)); }
  /** Bake the film performance into a texture array of displacements. */
  bake() {
    const o = this.o, E = this.E, rate = o.rate, n = this.layers = Math.ceil((o.t1 - o.t0) * rate) + 1;
    if (!this.arr) { this.arr = new THREE.WebGLArrayRenderTarget(2 * o.NV, o.NU, n, { type: FLT, format: THREE.RGBAFormat, minFilter: NEAR, magFilter: NEAR, depthBuffer: false }); }
    this.mDelta = makePass('uniform sampler2D a,r; out vec4 o; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 p=texelFetch(a,c,0); o=vec4(p.xyz-texelFetch(r,c,0).xyz,p.w); }', { a: { value: null }, r: { value: this.restSim } }, { name: 'zdelta' });
    this.reset(); const per = o.hz / rate, dt = 1 / o.hz / o.sub; let t = o.t0;
    const hold = Math.ceil((o.hold || 0) * rate); // the tape settles in the first moments: the film begins with the settled cloth
    for (let l = 0; l < n; l++) { this.mDelta.uniforms.a.value = this.simA.textures[0]; if (l >= hold) for (let k = l === hold ? 0 : l; k <= l; k++) E.pass(this.mDelta, this.arr, { layer: k }); for (let f = 0; f < per; f++) { this._step(o.s(t), t, dt, o.sub); t += 1 / o.hz; } }
    this.uRes.tA.value = this.arr.texture; this.uRes.uMax.value = n - 1;
  }
  /** Pose the sheet for film time t (stateless) or from the live solver. */
  update(t) {
    const o = this.o, E = this.E; const s = this.s = this.live ? this.sLive : o.s(t); this.uniforms.uZs.value.x = s; this.uRes.uSl.value.set(s, o.slider.len, o.slider.wedge, 0); this.uRes.uLive.value = this.live ? 1 : 0; this.uRes.tL.value = this.simA.textures[0]; this.uRes.uLay.value = (t - o.t0) * o.rate; this.uRes.uTime.value = t;
    E.pass(this.mRes, this.rPos); this.mNrm.uniforms.a.value = this.rPos.texture; E.pass(this.mNrm, this.rNrm);
    const P = this.slider(s, t); this.sliderM.value.copy(P.m); if (this.pullM) this.pullM.value.copy(P.pull); this.sliderPose = P;
  }
  /** Explore mode: advance the real solver toward slider position s. */
  stepLive(s, dt) { const o = this.o; if (!this.live) { this.live = true; this.reset(); this.sLive = 0; } dt = Math.min(dt, 1 / 30); const n = Math.max(1, Math.round(dt * o.hz * o.sub)); const s0 = this.sLive; const k = 4, m = Math.ceil(n / k); for (let i = 0; i < k; i++) this._step(s0 + (s - s0) * (i + 1) / k, this.W.U.uTime.value, 1 / o.hz / o.sub, m); this.sLive = s; }
  /** Slider pose at position s: local axes X = across (right), Y = out of the sheet, Z = +u (closing side is +Z). */
  slider(s, t) {
    const f = this.o.rest, e = this.o.slider.len * .25, p = f(s, 0), a = f(s - e, 0), b = f(s + e, 0), l = f(s, -e), r = f(s, e); const z = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); let x = new THREE.Vector3(r[0] - l[0], r[1] - l[1], r[2] - l[2]).normalize(); let y = z.clone().cross(x).normalize(); if (this.o.flip) y.negate(); x = y.clone().cross(z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(p[0], p[1], p[2]).premultiply(this.M.value); const q = this.o.pull ? this.o.pull(t, m) : null; // pull(t, sliderMatrix) -> Matrix4 in slider space, or default hanging
    const pull = m.clone().multiply(q || this.pullHang(0, 0)); return { m, pull, p: new THREE.Vector3(...p).applyMatrix4(this.M.value), x, y, z };
  }
  /** Pull tab pose in slider space: `lift` radians away from the slider face, `swing` radians sideways. The tab points toward +Z (hangs toward the closed side) at lift 0. */
  pullHang(lift, swing) { const S = this.o.slider; return new THREE.Matrix4().makeTranslation(0, S.height * .5 + S.len * .105, S.len * .12).multiply(new THREE.Matrix4().makeRotationX(-lift)).multiply(new THREE.Matrix4().makeRotationY(swing)); }

  /** Build all meshes. Surfaces are GLSL bodies acting on `s` (Surf); see TEAM.md. */
  build(m) {
    const W = this.W, o = this.o, tp = o.tooth, sl = o.slider, uz = this; const sw = (m.sheetV || o.V), tw = m.tapeW || tp.reach * 1.6, th = m.thick || tp.reach * .25, hem = m.hemW || tp.reach * 1.1; this.tapeW = tw;
    const prof = /* glsl */`
// thickness profile of tape, folded hem and sheet
float zTh(float av){ float a=av-${(this.wc).toFixed(6)}; float tape=${(th * .22).toFixed(6)}; float h=smoothstep(${(tw).toFixed(6)},${(tw * 1.04).toFixed(6)},a); float hemT=${(th).toFixed(6)}*(1.+.55*exp(-pow((a-${(tw + hem * .5).toFixed(6)})/${(hem * .42).toFixed(6)},4.))); float edge=sqrt(sat((a-${tw.toFixed(6)})/${(th * .6).toFixed(6)})); float bead=${(tp.h * .34).toFixed(6)}*exp(-pow(a/${(tp.reach * .16).toFixed(6)},2.)); return mix(tape+bead,hemT*edge+tape*.2,h); }
`;
    this.prof = prof;
    // column layout: dense on bead, tape, hem; then graded
    const cols = []; for (let i = 0; i <= 4; i++) cols.push(this.wc + tw * .12 * i / 4); for (let i = 1; i <= 8; i++) cols.push(this.wc + tw * (.12 + .88 * i / 8)); for (let i = 1; i <= 14; i++) cols.push(this.wc + tw + hem * 1.25 * Math.pow(i / 14, 1.2)); const c0 = cols[cols.length - 1], nOut = m.cols || 150; for (let i = 1; i <= nOut; i++) cols.push(c0 + (sw - c0) * Math.pow(i / nOut, o.gamma * .95));
    const rows = m.rows || o.RU; const nC = cols.length, pos = new Float32Array(2 * nC * (rows + 1) * 3), uvs = new Float32Array(2 * nC * (rows + 1) * 2), ix = []; let k = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i <= rows; i++) for (let j = 0; j < nC; j++, k++) { uvs[k * 2] = i / rows * o.L; uvs[k * 2 + 1] = (s ? 1 : -1) * cols[j]; if (i < rows && j < nC - 1) { const a = k, b = k + 1, c = k + nC, d = k + nC + 1; ix.push(a, b, c, b, d, c); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); this.gSheet = g;
    const sheetMat = (name, sgn, body, extra = {}) => W.material({ name: o.name + ':' + name, zip: this, varyings: ['vec3 vRest', 'float vLoose', 'vec3 vZn'], uniforms: m.uniforms, uniformDecl: (m.uniformDecl || ''), common: prof + (m.common || ''), vert: `${m.lift ? `float zLift(vec2 uv,vec3 r){ ${m.lift} }` : ''} void vert(inout vec3 p,inout vec3 n){ vec3 N=zipNrm(uv); vRest=zipRest(uv); vLoose=zipLoose(uv); vZn=N; p=zipPos(uv)+N*(${sgn > 0 ? '1.' : '-1.'})*zTh(abs(uv.y))*.5; ${m.lift && sgn > 0 ? 'p+=N*zLift(uv,vRest);' : ''} n=N*(${sgn > 0 ? '1.' : '-1.'}); }`,
      cut: `bool cut(vec2 uv){ ${m.cut || 'return false;'} }`, surf: `
void tapeSurf(inout Surf s,vec2 uv){ // woven herringbone tape
  float a=abs(uv.y)-uZd.w; float p=${(tw / 26).toFixed(7)}; vec2 q=vec2(uv.x,a)/p; float row=floor(q.y); float dirn=mod(floor(q.y/6.),2.)*2.-1.; float ph=q.x+dirn*q.y; float w=abs(fract(ph)-.5)*2.; float fw=fwidth(ph); float vis=1.-smoothstep(.35,.9,fw); float h=sqrt(max(1.-w*w,0.)); s.albedo=${m.tapeCol || 'vec3(.35,.3,.22)'}*(mix(.75,.55+.5*h,vis))*(.9+.2*vn2(q*.13)); s.rough=.85; s.sheen=s.albedo*.5; s.N=bumpN(s.N,s.pos,h*p*.35,vis); s.trans=s.albedo*.25; }
${body}
void surf(inout Surf s,vec2 uv){ float a=abs(uv.y)-uZd.w; if(a<${(tw).toFixed(6)}) tapeSurf(s,uv); else { ${sgn > 0 ? 'sheetSurf' : 'liningSurf'}(s,uv,vRest); // hem shadow line and stitched dimples
   float hx=a-${tw.toFixed(6)}; s.ao*=mix(.55,1.,smoothstep(0.,${(hem * .12).toFixed(6)},hx)); for(int r=0;r<2;r++){ float y=(hx-${hem.toFixed(6)}*(.28+.5*float(r)))/${(hem * .1).toFixed(6)}; s.ao*=1.-.45*exp(-y*y); } } }`, ...extra });
    this.matTop = sheetMat('top', 1, `void sheetSurf(inout Surf s,vec2 uv,vec3 rest){ ${m.sheet} }`, m.topOpts); this.matBot = sheetMat('lining', -1, `void liningSurf(inout Surf s,vec2 uv,vec3 rest){ ${m.lining} }`, m.botOpts);
    this.top = W.add({ geometry: g, material: this.matTop, shadow: m.castTop !== false, mirror: m.mirrorSheet !== false }); this.bot = W.add({ geometry: g, material: this.matBot, shadow: false, mirror: m.mirrorSheet !== false });
    // teeth
    const nT = Math.floor(o.L / tp.pitch), I = []; for (let s = 0; s < 2; s++) for (let i = 0; i < nT; i++) if ((i + .25) * tp.pitch >= (o.u0 || 0)) I.push((i + (s ? .5 : 0) + .25) * tp.pitch, s ? 1 : -1, i, (i * 7919 % 1000) / 1000);
    const tg = toothGeometry(tp), tin = new THREE.InstancedBufferGeometry(); tin.setIndex(tg.index); for (const a of ['position', 'normal', 'uv']) tin.setAttribute(a, tg.attributes[a]); tin.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(I), 4)); tin.instanceCount = I.length / 4; this.nTeeth = I.length / 4;
    const toothVert = `void vert(inout vec3 p,inout vec3 n){ vec2 e=vec2(iT.x,iT.y*(uZd.w+1e-5*uZd.y)); mat3 F=zipFrameD(e); vec3 o=zipPos(e); vec3 ax=-iT.y*F[1]; vec3 q=p; vO=p; vId=iT.w; p=o+ax*q.x+F[2]*q.y+F[0]*q.z; n=normalize(ax*n.x+F[2]*n.y+F[0]*n.z); }`.replace(/F\[1\]/g, o.flip ? '(-F[1])' : 'F[1]');
    this.matTooth = W.material({ name: o.name + ':tooth', defines: m.metalDefines || {}, zip: this, attribs: 'in vec4 iT;', varyings: ['vec3 vO', 'flat float vId'], uniforms: m.uniforms, uniformDecl: m.uniformDecl, common: m.common, vert: toothVert, surf: `void surf(inout Surf s,vec2 uv){ vec3 o=vO; float id=vId; ${m.tooth} }` });
    this.teeth = W.add({ geometry: tin, material: this.matTooth });
    // stitches (two rows on each side) and hem fibres
    const pitch = m.stitch || tw * .22; const nS = Math.min(Math.floor(o.L / pitch), 12000), J = []; for (let s = 0; s < 2; s++) for (let r = 0; r < 2; r++) for (let i = 0; i < nS; i++) J.push((i + .5) * o.L / nS, (s ? 1 : -1) * (this.wc + tw + hem * (.28 + .5 * r)), o.L / nS, (i * 733 % 997) / 997);
    const ig = (geo, arr, n) => { const q = new THREE.InstancedBufferGeometry(); q.setIndex(geo.index); for (const a of ['position', 'normal', 'uv']) q.setAttribute(a, geo.attributes[a]); q.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(arr), 4)); q.instanceCount = n; return q; };
    const thr = pitch * (m.threadR || .13);
    for (const sg of [1, -1]) W.add({ geometry: ig(threadGeometry(), J, J.length / 4), material: W.material({ name: o.name + ':stitch' + sg, zip: this, attribs: 'in vec4 iT;', varyings: ['vec3 vO'], common: prof, vert: `void vert(inout vec3 p,inout vec3 n){ vO=p; vec2 e=iT.xy+vec2(p.x*iT.z*.82,p.z*${thr.toFixed(7)}); mat3 F=zipFrameD(e); float arch=cos(p.x*PI); p=zipPos(e)+F[2]*(${sg}.)*(zTh(abs(iT.y))*.5+${thr.toFixed(7)}*(p.y+arch*1.1-.55)); n=normalize(F[0]*n.x+F[2]*n.y*(${sg}.)+F[1]*n.z); }`, surf: `void surf(inout Surf s,vec2 uv){ float tw=sin((vO.x*9.+atan(vO.z,vO.y)*1.)*TAU*.5); s.albedo=${m.threadCol || 'vec3(.75,.62,.35)'}*(.8+.2*tw); s.rough=.6; s.sheen=s.albedo*.4; s.trans=s.albedo*.1; }`, shadow: sg > 0 }), shadow: sg > 0 });
    const R = rng(91), nF = m.fibres ?? 9000, FB = []; for (let i = 0; i < nF; i++) FB.push(R() * o.L, (R() < .5 ? -1 : 1) * (this.wc + tw * (R() < .5 ? 1.0 : R()) + hem * .02 * R()), R(), R());
    if (nF) W.add({ geometry: ig(fibreGeometry(), FB, nF), shadow: false, material: W.material({ name: o.name + ':fibre', zip: this, attribs: 'in vec4 iT;', common: prof, shadow: false, vert: `void vert(inout vec3 p,inout vec3 n){ mat3 F=zipFrameD(iT.xy); vec3 h=h31(iT.z*917.+iT.w*31.)*2.-1.; float l=${(tw * .34).toFixed(6)}*(.35+iT.w*1.1); vec3 d=normalize(F[2]*(.35+.6*abs(h.x))*(h.y>0.?1.:-.6)+F[0]*h.y+F[1]*h.z*.8); vec3 b=normalize(cross(d,F[0]+h*.5)); vec3 c=cross(d,b); float t=p.x; vec3 q=d*t*l+(b*sin(t*(3.+3.*h.z)+iT.z*6.)+c*(cos(t*(2.5+2.*h.x)+iT.w*6.)-cos(iT.w*6.)))*l*.3*t; float r=${(thr * .10).toFixed(7)}*(1.-.75*t); { float rm=.42*length(zipPos(iT.xy)-uCam)*uView.z,kp=.625*${(thr * .10).toFixed(7)}/max(rm,1e-9); if(fract(iT.z*61.7+iT.w*17.3)>kp){ p=vec3(0.,-1e4,0.); n=vec3(0.,1.,0.); return; } r=max(r,rm*min(1.,2.9-2.5*t)); } /* far thinner than a pixel from a few metres on: fewer of them, each just wide enough to stay a line */ p=zipPos(iT.xy)+F[2]*zTh(abs(iT.y))*.4+q+(b*p.y+c*p.z)*r; n=normalize(b*n.y+c*n.z); }`, surf: `void surf(inout Surf s,vec2 uv){ s.albedo=${m.fibreCol || 'vec3(.7,.66,.6)'}; s.rough=.7; s.trans=s.albedo*.6; s.sheen=s.albedo*.6; }` }) });
    // the opening itself: a ruled surface between the two tape edges that marks "look through here" in the G-buffer
    { const rw = Math.min(o.RU, 512), nx = 8, hp = new Float32Array((rw + 1) * (nx + 1) * 3), hu = new Float32Array((rw + 1) * (nx + 1) * 2), hi = []; let q = 0; for (let i = 0; i <= rw; i++) for (let j = 0; j <= nx; j++, q++) { hu[q * 2] = i / rw * o.L; hu[q * 2 + 1] = j / nx; if (i < rw && j < nx) hi.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); } const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('normal', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('uv', new THREE.BufferAttribute(hu, 2)); hg.setIndex(hi);
      this.hole = W.add({ geometry: hg, shadow: false, mirror: false, order: 5, material: W.material({ name: o.name + ':hole', zip: this, shadow: false, defines: { HOLE: 1 }, uniforms: m.uniforms, uniformDecl: m.uniformDecl || '', vert: m.hole || `void vert(inout vec3 p,inout vec3 n){ float e=uZd.w+${(tw * .3).toFixed(6)}; vec2 a=vec2(uv.x,-e),b=vec2(uv.x,e); p=mix(zipPos(a),zipPos(b),uv.y); vec3 d=p-uCam; float l=length(d); p=uCam+d*(1.+${(tp.reach * 2.2).toFixed(6)}/max(l,1e-4)); n=zipNrm(a); }` }) }); }
    // slider and pull
    this.sliderM = { value: new THREE.Matrix4() }; this.pullM = { value: new THREE.Matrix4() }; const rigid = (name, M, surf) => W.material({ name: o.name + ':' + name, defines: m.metalDefines || {}, zip: this, uniforms: { uM: M, ...(m.uniforms || {}) }, varyings: ['vec3 vO'], uniformDecl: 'uniform mat4 uM;' + (m.uniformDecl || ''), common: m.common, vert: 'void vert(inout vec3 p,inout vec3 n){ vO=p; p=(uM*vec4(p,1.)).xyz; n=normalize(mat3(uM)*n); }', surf: `void surf(inout Surf s,vec2 uv){ vec3 o=vO; float id=.5; ${surf} }` });
    this.matSlider = rigid('slider', this.sliderM, m.slider || m.tooth); this.sliderMesh = W.add({ geometry: m.sliderGeo || sliderGeometry(sl, tp), material: this.matSlider });
    if (m.pull !== false) { this.matPull = rigid('pull', this.pullM, m.pullSurf || m.slider || m.tooth); this.pullMesh = W.add({ geometry: m.pullGeo || pullGeometry(sl), material: this.matPull }); }
    return this;
  }
  /** Strips describing the opening, for World.portal(): returns up to 10 {c,n,area,w,len,ax} along the open part at time t. `into` = +1 light travels along the sheet normal (toward the camera side). */
  strips(n = 10, width) { const s = this.s, o = this.o, L = s - o.slider.len * .5; if (L <= 0) return []; const out = []; for (let i = 0; i < n; i++) { const u = L * (i + .5) / n, p = o.rest(u, 0), a = o.rest(u - 1e-2 * o.L, 0), b = o.rest(u + 1e-2 * o.L, 0), w = width(u, s); if (w <= 0) continue; const l = o.rest(u, -o.V * .1), r = o.rest(u, o.V * .1); const z = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), x = new THREE.Vector3(r[0] - l[0], r[1] - l[1], r[2] - l[2]).normalize(), y = z.clone().cross(x).normalize(); if (o.flip) y.negate(); out.push({ c: p, n: [y.x, y.y, y.z], area: L / n * w * 2, w, len: L / n, ax: [z.x, z.y, z.z] }); } return out; }
}
