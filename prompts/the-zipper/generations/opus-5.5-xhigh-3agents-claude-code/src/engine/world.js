import * as THREE from 'three';
import { splitCells, lodChain, instanceSize, radiusOf, sizeOf, LiveSet } from './lod.js';
import { makeMaterial, makePass, commonGL } from './material.js';
import { clamp } from './util.js';

const HALF = THREE.HalfFloatType, FLT = THREE.FloatType;
const VS = 'precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const RAYGL = /* glsl */`
in vec2 vUv; uniform vec3 uR,uUp,uF; uniform vec4 uT; uniform vec2 uJ;
vec3 rayDir(vec2 uv){ vec2 n=uv*2.-1.; return normalize(uF+uR*((n.x+uJ.x)*uT.x+uT.z)+uUp*((n.y+uJ.y)*uT.y+uT.w)); }
`;
const FDIR = `uniform int uFace; vec3 fdir(vec2 uv){ vec2 c=uv*2.-1.; vec3 d; if(uFace==0)d=vec3(1.,-c.y,-c.x); else if(uFace==1)d=vec3(-1.,-c.y,c.x); else if(uFace==2)d=vec3(c.x,1.,c.y); else if(uFace==3)d=vec3(c.x,-1.,-c.y); else if(uFace==4)d=vec3(c.x,-c.y,1.); else d=vec3(-c.x,-c.y,-1.); return normalize(d); }\n`;
const HAM = `uniform samplerCube s; uniform float uR; out vec4 o; vec2 ham(int i,int n){ uint b=uint(i); b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return vec2(float(i)/float(n),float(b)*2.3283064365386963e-10); }\n`;
const scene = () => { const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; s.matrixAutoUpdate = false; return s; };
const rayU = () => ({ uR: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector4() }, uJ: { value: new THREE.Vector2() } });
const raw = (name, uniforms, fs, extra) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, name, uniforms, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: fs, ...extra });

export class World {
  constructor(E, o) {
    this.E = E; Object.assign(this, { near: .05, far: 2000, shadowDepth: 200, vis: true, ao: { radius: .5, strength: 1 } }, o);
    this.sunDir = new THREE.Vector3(...o.sun.dir).normalize(); this.opaque = scene(); this.casters = scene(); this.transparent = scene(); this.items = [];
    const V4 = n => Array.from({ length: n }, () => new THREE.Vector4()), sh = () => ({ value: E.dummySh.depthTexture }), m4 = () => new THREE.Matrix4(), cube = () => ({ value: E.dummyCube });
    this.U = {
      uN3: { value: E.noise3 }, uTime: { value: 0 }, uFilm: { value: 0 }, uJit: { value: new THREE.Vector4() }, uCam: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4(1, 1, .001, 1) },
      uSunDir: { value: this.sunDir.clone() }, uSunCol: { value: new THREE.Vector3(...o.sun.color) }, uShM: { value: [m4(), m4(), m4()] }, uSh0: sh(), uSh1: sh(), uSh2: sh(), uShP: { value: new THREE.Vector4() },
      uVsM: { value: m4() }, uVs: sh(), uVsDir: { value: new THREE.Vector4() }, uVsCol: { value: new THREE.Vector4() }, uEnv: cube(), uIrr: cube(), uIrrLo: cube(),
      uSheet: { value: new THREE.Vector4(0, 1, 0, 1e9) }, uEntry: { value: new THREE.Vector4(0, 1, 0, 1e9) }, uPortA: { value: V4(10) }, uPortB: { value: V4(10) }, uPortCol: { value: new THREE.Vector3() }, uPsM: { value: m4() }, uPs: sh(), uPsP: { value: new THREE.Vector4() },
      uMir: { value: E.black }, uMirP: { value: new THREE.Vector4() }, uDist: { value: E.black }, ...(o.uniforms || {}),
    };
    this.glSky = o.sky; this.glAir = o.air; this.glCommon = (o.uniformDecl || '') + '\n' + (o.common || ''); this.glPortalPattern = o.portalPattern || ''; this.glLight = o.light || '';
    if (!E.film) for (const m of this._envMats()) E.start(m);
  }
  material(o) { return makeMaterial(this, o); }
  /** Add a mesh. bounds:[x,y,z,r] enables culling; shadow:false casts none; mirror:false hides it from planar reflections; order = draw order. */
  add(o) {
    const { geometry, material, bounds, shadow = true, mirror = true, order = 0, visible } = o, rigid = material.userData.rigid && geometry.isInstancedBufferGeometry && !!geometry.attributes.iM0;
    if (rigid && !bounds && !this.E.film && geometry.instanceCount >= 12) { // live: levels of detail per instance
      const mk = (mat, sc) => new LiveSet(geometry, material.userData.lodId, h => { const m = new THREE.Mesh(h, mat); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.renderOrder = order; m.userData.noMirror = !mirror; sc.add(m); return m; }); const sets = [mk(material, this.opaque)]; if (shadow && material.userData.depth) sets.push(mk(material.userData.depth, this.casters));
      return { sets, geometry, set visible(v) { for (const s of sets) s.on = v; }, get visible() { return sets[0].on !== false; } }; }
    if (rigid && !bounds) { const L = splitCells(geometry, o.cell || 160).map(c => this.add({ ...o, geometry: c.g, bounds: c.bounds, sz: c.sz })); return { cells: L, geometry, set visible(v) { for (const i of L) i.visible = v; }, get visible() { return L[0].visible; } }; }
    if (bounds) geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(bounds[0], bounds[1], bounds[2]), bounds[3]);
    const lod = rigid && !this.E.film ? { sz: o.sz || instanceSize(geometry), D: (o.sz || instanceSize(geometry)) / Math.max(radiusOf(geometry), 1e-9) * sizeOf(geometry, material.userData.lodId), lods: lodChain(geometry, material.userData.lodId), g0: geometry } : null;
    const mk = (mat, sc) => { const m = new THREE.Mesh(geometry, mat); m.frustumCulled = !!bounds; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.renderOrder = order; if (lod) Object.assign(m.userData, lod); sc.add(m); return m; };
    const main = mk(material, material.transparent ? this.transparent : this.opaque); main.userData.noMirror = !mirror;
    const cast = shadow && material.userData.depth ? mk(material.userData.depth, this.casters) : null;
    const it = { main, cast, geometry, set visible(v) { main.visible = v; if (cast) cast.visible = v; }, get visible() { return main.visible; }, set count(n) { geometry.instanceCount = n; } };
    if (visible === false) it.visible = false; this.items.push(it); return it;
  }
  defaultFocus(cam) { const R = this.shadowR || [this.far * .01, this.far * .05, this.far * .3]; return R.map(r => { const c = cam.pos.clone().addScaledVector(cam.fwd, r * .8); return { c: [c.x, c.y, c.z], r }; }); }
  defaultVis(cam) { const r = this.visR || this.far * .15, c = cam.pos.clone().addScaledVector(cam.fwd, r * .7); return { c: [c.x, c.y, c.z], r }; }

  _envMats() {
    return [
      raw(this.name + ':env', { ...this.U, uFace: { value: 0 } }, commonGL(this) + FDIR + `in vec2 vUv; out vec4 o; ${this.envSky || 'vec3 envSky(vec3 d){ return sky(d); }'}\n void main(){ o=vec4(min(envSky(fdir(vUv)),vec3(60.)),1.); }`),
      makePass(FDIR + HAM + `void main(){ vec3 N=fdir(vUv); if(uR<.02){ o=vec4(textureLod(s,N,1.).rgb,1.); return; } mat3 B=basis(N); vec3 c=vec3(0.); float w=0.; float a=uR*uR; for(int i=0;i<96;i++){ vec2 x=ham(i,96); float ct=sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)),st=sqrt(1.-ct*ct),p=TAU*x.x; vec3 H=B*vec3(st*cos(p),st*sin(p),ct); vec3 L=2.*dot(N,H)*H-N; float nl=dot(N,L); if(nl>0.){ float d=ct*ct*(a*a-1.)+1.; float pdf=a*a/(PI*d*d)*.25+1e-4; float l=.5*log2(6.*256.*256./(96.*pdf*4.*PI))+.5; c+=textureLod(s,L,max(l,0.)).rgb*nl; w+=nl; } } o=vec4(c/w,1.); }`, { uFace: { value: 0 }, uR: { value: 0 }, s: { value: null } }, { name: 'ggx' }),
      makePass(FDIR + HAM + `uniform float uLo; void main(){ vec3 N=fdir(vUv); mat3 B=basis(N); vec3 c=vec3(0.); for(int i=0;i<512;i++){ vec2 x=ham(i,512); float ct=sqrt(1.-x.y),st=sqrt(x.y),p=TAU*x.x; vec3 L=B*vec3(st*cos(p),st*sin(p),ct); vec3 q=textureLod(s,L,4.).rgb; if(uLo>.5) q*=smoothstep(.04,-.04,L.y); c+=q; } o=vec4(c/512.,1.); }`, { uFace: { value: 0 }, uR: { value: 0 }, uLo: { value: 0 }, s: { value: null } }, { name: 'irr' })];
  }
  /** (Re)build image based light from sky(d) (or envSky(d) if given). Call again whenever the sky uniforms change a lot. */
  buildEnv() {
    const E = this.E, r = E.r, S = 128;
    if (!this.envRT) {
      this.env0 = new THREE.WebGLCubeRenderTarget(256, { depthBuffer: false, type: HALF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.envRT = new THREE.WebGLCubeRenderTarget(S, { depthBuffer: false, type: HALF, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter }); this.envRT.texture.mipmaps = Array.from({ length: Math.log2(S) + 1 }, () => ({}));
      this.irrRT = new THREE.WebGLCubeRenderTarget(16, { depthBuffer: false, type: HALF }); this.irrLoRT = new THREE.WebGLCubeRenderTarget(16, { depthBuffer: false, type: HALF }); this.env8 = new THREE.WebGLCubeRenderTarget(16, { depthBuffer: false, type: FLT });
      [this.mSky, this.mGGX, this.mIrr] = this._envMats();
    }
    for (let f = 0; f < 6; f++) { this.mSky.uniforms.uFace.value = f; E.pass(this.mSky, this.env0, { layer: f }); }
    r.textures?.updateRenderTargetMipmap?.(this.env0); r.setRenderTarget(null);
    this.mGGX.uniforms.s.value = this.env0.texture; this.mIrr.uniforms.s.value = this.env0.texture;
    for (let m = 0; m <= Math.log2(S); m++) for (let f = 0; f < 6; f++) { this.mGGX.uniforms.uFace.value = f; this.mGGX.uniforms.uR.value = Math.min(m / 6, 1); E.envPass(this.mGGX, this.envRT, f, m, S >> m); }
    for (const lo of [0, 1]) for (let f = 0; f < 6; f++) { this.mIrr.uniforms.uFace.value = f; this.mIrr.uniforms.uLo.value = lo; E.pass(this.mIrr, lo ? this.irrLoRT : this.irrRT, { layer: f }); }
    this.U.uEnv.value = this.envRT.texture; this.U.uIrr.value = this.irrRT.texture; this.U.uIrrLo.value = this.irrLoRT.texture;
    if (E.film || !this.cube) { this.cube = []; for (let f = 0; f < 6; f++) { this.mGGX.uniforms.uFace.value = f; this.mGGX.uniforms.uR.value = .35; E.pass(this.mGGX, this.env8, { layer: f }); const b = new Float32Array(16 * 16 * 4); r.setRenderTarget(null); r.readRenderTargetPixels(this.env8, 0, 0, 16, 16, b, f); this.cube.push(b); } }
  }
  /** Coarse sky radiance in a direction, on the CPU (used to importance-sample sky light). */
  skyRad(d) {
    const a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)]; let f, u, v, m;
    if (a[0] >= a[1] && a[0] >= a[2]) { m = a[0]; f = d.x > 0 ? 0 : 1; u = d.x > 0 ? -d.z : d.z; v = -d.y; } else if (a[1] >= a[2]) { m = a[1]; f = d.y > 0 ? 2 : 3; u = d.x; v = d.y > 0 ? d.z : -d.z; } else { m = a[2]; f = d.z > 0 ? 4 : 5; u = d.z > 0 ? d.x : -d.x; v = -d.y; }
    const x = clamp(Math.floor((u / m * .5 + .5) * 16), 0, 15), y = clamp(Math.floor((v / m * .5 + .5) * 16), 0, 15), b = this.cube[f], o = (y * 16 + x) * 4; return [b[o], b[o + 1], b[o + 2]];
  }
  resolveMat() {
    if (this._res) return this._res;
    const U = { ...this.U, gC: { value: null }, gA: { value: null }, gN: { value: null }, ...rayU(), uAO: { value: new THREE.Vector4() }, uMode: { value: new THREE.Vector2() }, uGlow: { value: new THREE.Vector3(...(this.holeGlow || [0.02, 0.02, 0.02])) } };
    return this._res = raw(this.name + ':resolve', U, commonGL(this) + RAYGL + /* glsl */`
uniform sampler2D gC,gA,gN; uniform vec4 uAO; uniform vec2 uMode; out vec4 o;
uniform vec3 uGlow; // what shows through the closed teeth when the next world is not being rendered
float aoAt(vec2 uv,float d,vec3 P,vec3 N){ float R=uAO.x; float px=min(R/(d*uView.z),uAO.z*uView.y); if(px<1.5) return 1.; float a=TAU*fract(ign(gl_FragCoord.xy)+uJit.x); float oc=0.; int n=int(uAO.w);
  for(int i=0;i<n;i++){ float k=(float(i)+fract(ign(gl_FragCoord.yx)+uJit.y))/float(n); float th=a+float(i)*2.399963; vec2 q=uv+vec2(cos(th),sin(th))*k*px/uView.xy; float dd=texture(gA,q).a; if(dd<=0.) continue; vec3 v=uCam+dd*rayDir(q)-P; float vv=dot(v,v),vn=dot(v,N)-.015*R-.0008*d; float f=max(1.-vv/(R*R),0.); oc+=max(vn/sqrt(vv+1e-6),0.)*f; }
  return sat(1.-oc/float(n)*2.2*uAO.y); }
void main(){ vec4 C=texture(gC,vUv),A=texture(gA,vUv),Nn=texture(gN,vUv); vec3 rd=rayDir(vUv);
  if(A.a>0.){ float ao=aoAt(vUv,A.a,uCam+A.a*rd,normalize(Nn.xyz)); vec3 mb=mix(vec3(ao),vec3(1.)-(1.-ao)*vec3(.85,.95,1.),.5); o=vec4(C.rgb+A.rgb*mb,0.); return; }
  if(A.a<0.){ vec3 T,I; air(uCam,rd,-A.a,T,I); if(uMode.x>.5) o=vec4(I,dot(T,vec3(1./3.))); else o=vec4(uGlow*T+I,0.); return; } // through the opening
  if(uMode.y>.5){ o=vec4(0.,0.,0.,1.); return; }                                                                                    // camera already inside the next world
  o=vec4(sky(rd),0.); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
  }
  mirrorMat() {
    return this._mir || (this._mir = raw(this.name + ':mirror', { ...this.U, gC: { value: null }, gA: { value: null }, ...rayU() }, commonGL(this) + RAYGL + `uniform sampler2D gC,gA; out vec4 o; void main(){ vec4 A=texture(gA,vUv); o=A.a>0.?vec4(min(texture(gC,vUv).rgb+A.rgb,vec3(60.)),A.a):vec4(min(sky(rayDir(vUv)),vec3(60.)),1e4); }`));
  }
  /** volume:{ glsl:'vec4 medium(vec3 p,vec3 rd,float t)' (rgb in-scatter per metre, a extinction per metre), steps, maxDist, dist:'a*a', bounds:'t0=..;t1=..;', common, uniforms, when(t) } */
  volumeMat() {
    if (this._vol) return this._vol; const v = this.volume, f = v.dist || 'a*a', at = n => f.replace(/\ba\b/g, n);
    return this._vol = raw(this.name + ':volume', { ...this.U, ...(this.zip ? this.zip.uniforms : {}), ...(v.uniforms || {}), ...rayU(), uMode: { value: new THREE.Vector2() } }, commonGL(this, (this.zip ? this.zip.glsl : '') + (v.common || '')) + RAYGL + /* glsl */`
uniform vec2 uMode; out vec4 o;
${v.glsl}
void main(){ vec3 rd=rayDir(vUv); float d=texture(uDist,vUv).a; if(d==0.) d=1e6; d=abs(d); float t0=0.,t1=min(d,float(${(v.maxDist || 100).toFixed(2)})); ${v.bounds || ''}
  vec3 c=vec3(0.); float T=1.; const int N=${v.steps || 24}; int n=uFilm>.5?max(N/3,6):N; float j=fract(ign(gl_FragCoord.xy)+uJit.x);
  if(t1>t0) for(int i=0;i<n;i++){ float a=(float(i)+j)/float(n); float t=t0+(t1-t0)*(${f}); float a0=float(i)/float(n),a1=float(i+1)/float(n); float dt=(t1-t0)*((${at('a1')})-(${at('a0')})); vec4 m=medium(uCam+rd*t,rd,t); float e=exp(-m.a*dt); c+=T*m.rgb*(m.a>1e-6?(1.-e)/m.a:dt); T*=e; if(T<.005) break; }
  o=vec4(min(c,vec3(1000.)),T); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }
}
