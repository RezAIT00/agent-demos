import * as THREE from 'three';
import { GL_HEAD, GL_NOISE, GL_WORLD, GL_SHADOW, GL_BRDF } from './glsl.js';

// Default atmosphere helpers a world may use inside its own `air` GLSL.
export const GL_AIRLIB = /* glsl */`
// optical depth of exponential-height fog (density 1 at y=y0, scale height H) along ro + rd*[0,d]
float airOD(vec3 ro,vec3 rd,float d,float y0,float H){ float a=exp(-max((ro.y-y0)/H,-12.)); float k=rd.y/H; return abs(k*d)<1e-3? a*d : a*(1.-exp(-clamp(k*d,-40.,40.)))/k; }
`;

function commonGL(W, extra) {
  return GL_HEAD + GL_NOISE + GL_WORLD + GL_SHADOW + GL_AIRLIB + (W.glCommon || '') + '\n' + W.glSky + '\n' + W.glAir + '\n' +
  (W.glPortalPattern ? '#define PORTAL_PATTERN\n' + W.glPortalPattern : '') + '\n' + GL_BRDF + /* glsl */`
void airApply(vec3 p,out vec3 T,out vec3 I){ vec3 ro=uCam; vec3 rd=p-ro; float d=length(rd); rd/=max(d,1e-6);
  if(uEntry.w<1e8){ float den=dot(uEntry.xyz,rd); float t0=-(dot(uEntry.xyz,ro)+uEntry.w)/(abs(den)<1e-5?1e-5:den); if(t0>0.&&t0<d){ ro+=rd*t0; d-=t0; } }
  air(ro,rd,d,T,I); }
` + (W.glLight ? W.glLight : 'void extraLight(Surf s,inout vec3 dif,inout vec3 spc){}') + '\n' + (extra || '');
}

// colour and ambient as shared-exponent 9:9:9:5 with a rounding threshold that changes per pixel, distance as a float, normal octahedral 12+12, roughness 8
const PACK = /* glsl */`
uint e9(vec3 c,float q){ c=clamp(c,vec3(0.),vec3(32000.)); float m=max(c.r,max(c.g,c.b)); float e=max(-16.,floor(log2(max(m,1e-9))))+16.; float d=exp2(e-24.); if(floor(m/d+q)>511.) { d*=2.; e+=1.; } uvec3 v=uvec3(min(floor(c/d+q),vec3(511.))); return v.r|(v.g<<9)|(v.b<<18)|(uint(e)<<27); }
uvec4 packG(vec3 c,vec4 a,vec4 n){ float q=ign(gl_FragCoord.xy+uJit.zz*5.588238); vec3 m=n.xyz/max(abs(n.x)+abs(n.y)+abs(n.z),1e-6); vec2 p=m.z>=0.?m.xy:(1.-abs(m.yx))*vec2(m.x>=0.?1.:-1.,m.y>=0.?1.:-1.); uvec2 u=uvec2(clamp(p*.5+.5,0.,1.)*4095.+.5); return uvec4(e9(c,q),e9(a.rgb,fract(q+.5)),floatBitsToUint(a.a),u.x|(u.y<<12)|(uint(clamp(n.w,0.,1.)*255.+.5)<<24)); }
`;
export const UNPACK = /* glsl */`uniform highp usampler2D a; layout(location=0) out vec4 oC; layout(location=1) out vec4 oA; layout(location=2) out vec4 oN;
vec3 d9(uint v){ return vec3(uvec3(v,v>>9,v>>18)&511u)*exp2(float(v>>27)-24.); }
void main(){ uvec4 g=texelFetch(a,ivec2(gl_FragCoord.xy),0); oC=vec4(d9(g.x),1.); oA=vec4(d9(g.y),uintBitsToFloat(g.z)); vec2 p=vec2(uvec2(g.w,g.w>>12)&4095u)/4095.*2.-1.; vec3 n=vec3(p,1.-abs(p.x)-abs(p.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); oN=vec4(normalize(n),float(g.w>>24)/255.); if(g.z==0u){ oC=oA=oN=vec4(0.); } }`;

const INST = /* glsl */`
#ifdef INST
in vec4 iM0; in vec4 iM1; in vec4 iM2;   // rows of a 3x4 matrix
vec3 instP(vec3 p){ vec4 q=vec4(p,1.); return vec3(dot(iM0,q),dot(iM1,q),dot(iM2,q)); }
vec3 instN(vec3 n){ vec3 c0=vec3(iM0.x,iM1.x,iM2.x),c1=vec3(iM0.y,iM1.y,iM2.y),c2=vec3(iM0.z,iM1.z,iM2.z); return normalize(cross(c1,c2)*n.x+cross(c2,c0)*n.y+cross(c0,c1)*n.z); }
vec3 instO(){ return vec3(iM0.w,iM1.w,iM2.w); }
#else
vec3 instP(vec3 p){ return p; } vec3 instN(vec3 n){ return n; } vec3 instO(){ return vec3(0.); }
#endif
`;

/** Build a lit material. See TEAM.md for the interface. */
export function makeMaterial(W, o) {
  const defs = Object.entries({ ...(o.instanced ? { INST: 1 } : {}), ...(W.E.film ? {} : { LIVE: 1 }), ...(o.defines || {}) }).map(([k, v]) => `#define ${k} ${v}`).join('\n') + '\n';
  const vary = (o.varyings || []);
  const vout = vary.map(v => (v.startsWith('flat ') ? 'flat out ' + v.slice(5) : 'out ' + v) + ';').join('\n');
  const vin = vary.map(v => (v.startsWith('flat ') ? 'flat in ' + v.slice(5) : 'in ' + v) + ';').join('\n');
  const uniDecl = (o.uniformDecl || '');
  const zipGL = o.zip ? o.zip.glsl : (W.zip && o.zip !== false ? W.zip.glsl : '');
  const common = commonGL(W, zipGL + '\n' + uniDecl + '\n' + (o.common || ''));
  const vs = '#define VERT\n' + defs + common + INST + /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv;
uniform mat4 projectionMatrix; uniform mat4 viewMatrix;
out vec3 vP; out vec3 vN; out vec2 vUv;
${o.attribs || ''}
${vout}
${o.vert || 'void vert(inout vec3 p,inout vec3 n){ p=instP(p); n=instN(n); }'}
void main(){ vec3 p=position,n=normal; vUv=uv; vert(p,n); vP=p; vN=n; gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)); }
`;
  const cut = o.cut || 'bool cut(vec2 uv){ return false; }';
  const body = /* glsl */`
in vec3 vP; in vec3 vN; in vec2 vUv;
${vin}
float gFace; // +1 when the authored normal faces the viewer, -1 for the back side
${cut}
`;
  const transparent = !!o.transparent, pack = !W.E.film && !transparent; // live: one 128-bit target. Browsers on Direct3D only prepare shaders with a single output in advance.
  const fs = defs + common + body + (transparent ? 'layout(location=0) out vec4 oC;' : pack ? 'layout(location=0) out highp uvec4 oP; vec4 oC,oA,oN;' + PACK : 'layout(location=0) out vec4 oC; layout(location=1) out vec4 oA; layout(location=2) out vec4 oN;') + /* glsl */`
uniform samplerCube uIrrLo;
${o.surf || 'void surf(inout Surf s,vec2 uv){}'}
${transparent ? (o.alpha || 'float alphaOut(Surf s,vec2 uv){ return 1.; }') : ''}
void main(){
  if(cut(vUv)) discard;
#ifdef HOLE
  oC=vec4(0.); oA=vec4(0.,0.,0.,-length(vP-uCam)); oN=vec4(0.); ${pack ? 'oP=packG(oC.rgb,oA,oN);' : ''} return;
#endif
  Surf s; s.pos=vP; s.V=normalize(uCam-vP); s.Ng=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(s.Ng,s.V)<0.) s.Ng=-s.Ng;
  s.N=normalize(vN); gFace=dot(s.N,s.Ng)>=0.?1.:-1.; s.N*=gFace;
  s.albedo=vec3(.5); s.rough=.6; s.metal=0.; s.spec=.04; s.emit=vec3(0.); s.ao=1.; s.sheen=vec3(0.); s.sheenRough=.4; s.trans=vec3(0.); s.sss=vec3(0.); s.coat=0.; s.coatRough=.1; s.shadow=1.; s.noPortal=0.;
  surf(s,vUv);
  float nv=dot(s.N,s.V); if(nv<.02) s.N=normalize(s.N+s.V*(.02-nv));   // keep bumped normals on the visible side
  vec3 dif=vec3(0.),spc=vec3(0.),amb=vec3(0.);
  vec3 T,I; airApply(vP,T,I);
#ifndef UNLIT
  ${o.shSoft ? `float sa=TAU*fract(ign(gl_FragCoord.yx+3.)+uJit.x),sr=sqrt(fract(ign(gl_FragCoord.xy+17.)+uJit.y))*${o.shSoft.toFixed(5)}; vec3 sx=normalize(cross(uSunDir,vec3(.3,1.,.2)));` : ''} float sh=sunShadow(vP${o.shSoft ? '+(sx*cos(sa)+cross(uSunDir,sx)*sin(sa))*sr' : ''},s.Ng,gl_FragCoord.xy); s.shadow=sh;
#ifdef SUN_MOD
  vec3 sunE=uSunCol*sunMod(vP,s.N);
#else
  vec3 sunE=uSunCol;
#endif
  litDir(s,uSunDir,sunE,sh,dif,spc);
  if(s.noPortal<.5){ vec3 Lm; vec3 E=portalE(vP,s.N,Lm); if(E.x+E.y+E.z>0.){ E*=portalPattern(vP,s.N)*s.ao; float nl=max(dot(s.N,Lm),.25); Surf sp_=s; sp_.rough=max(s.rough,.40); sp_.coatRough=max(s.coatRough,.40); litDir(sp_,Lm,E/nl,1.,dif,spc); // a wide source: broad highlights
    if(dot(s.trans,s.trans)>0.){ vec3 L2; dif+=portalE(vP,-s.N,L2)*s.trans/PI*.7; } } }
  extraLight(s,dif,spc);
  nv=abs(dot(s.N,s.V))+1e-4; vec3 f0=mix(vec3(s.spec),s.albedo,s.metal); vec3 da=s.albedo*(1.-s.metal);
  vec3 Ed;
  if(uVsDir.w>.5){ float v=skyVis(vP,s.Ng); Ed=uVsCol.rgb*max(dot(s.N,uVsDir.xyz),0.)*v+texture(uIrrLo,s.N).rgb; if(dot(s.trans,s.trans)>0.) amb+=s.trans*(uVsCol.rgb*max(-dot(s.N,uVsDir.xyz),0.)*v+texture(uIrrLo,-s.N).rgb)*s.ao; }
  else { Ed=irr(s.N); if(dot(s.trans,s.trans)>0.) amb+=s.trans*irr(-s.N)*s.ao; }
  amb+=Ed*(da+s.sss*.15*da)*s.ao;
  vec2 ab=dfg(s.rough,nv); vec3 R=reflect(-s.V,s.N); float so=sat(pow(nv+s.ao,exp2(-16.*s.rough-1.))-1.+s.ao); so*=sat(1.+dot(R,s.Ng)*4.);
  vec3 es=envSpec(R,s.rough)*(f0*ab.x+ab.y)*so;
#ifdef MIRROR
  es=mirrorSpec(s,es,f0*ab.x+ab.y);
#endif
  if(s.coat>0.){ float cf=(.04+.96*pow(1.-nv,5.))*s.coat; es=es*(1.-cf)+envSpec(R,s.coatRough)*cf*so; amb*=1.-cf; }
  if(dot(s.sheen,s.sheen)>0.) amb+=irr(s.N)*s.sheen*pow(1.-nv,3.)*s.ao*1.5;
  float k=smoothstep(.2,.6,s.rough); amb+=es*k; spc+=es*(1.-k);
#endif
  vec3 c=dif+spc+s.emit;
#ifdef NOAIR
  T=vec3(1.); I=vec3(0.);
#endif
#ifdef AIRK
  { vec3 T1=pow(T,vec3(AIRK)); I*=(1.-T1)/max(1.-T,vec3(1e-4)); T=T1; } // a lighter share of the haze, for things that have to be recognised from kilometres away
#endif
` + (transparent ? /* glsl */`
  float al=alphaOut(s,vUv); oC=vec4(((c+amb)*T+I)*al,al); 
${o.additive ? '  oC=vec4((c+amb)*T*al,0.);' : ''}
}` : /* glsl */`
  oC=vec4(min(c*T+I,vec3(4000.)),1.); oA=vec4(min(amb*T,vec3(4000.)),length(vP-uCam)); oN=vec4(s.N,s.rough); ${pack ? 'oP=packG(oC.rgb,oA,oN);' : ''}
}`);
  const uniforms = { ...W.U, ...(W.zip && o.zip !== false ? W.zip.uniforms : {}), ...(o.zip ? o.zip.uniforms : {}), ...(o.uniforms || {}) };
  const base = { glslVersion: THREE.GLSL3, uniforms, side: o.side === 'front' ? THREE.FrontSide : THREE.DoubleSide };
  const m = new THREE.RawShaderMaterial({ ...base, name: W.name + ':' + o.name, vertexShader: vs, fragmentShader: fs,
    transparent, depthWrite: transparent ? false : true, depthTest: o.depthTest !== false });
  m.userData.rigid = !!o.instanced && !!(o.rigid ?? !o.vert); m.userData.lodId = o.lodId; // rigid: vert() only uses the instance matrix (and small sway), so cells and simplified geometry are safe
  if (transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = o.polygonOffset; m.polygonOffsetUnits = o.polygonOffset; }
  if (!transparent && o.shadow !== false) {
    const dfs = defs + common + body + `void main(){ if(cut(vUv)) discard; }`;
    const d = new THREE.RawShaderMaterial({ ...base, name: W.name + ':' + o.name + ':d', vertexShader: '#define DEPTH_PASS\n' + vs, fragmentShader: dfs, colorWrite: false, side: THREE.DoubleSide });
    m.userData.depth = d; d.userData.rigid = m.userData.rigid;
  }
  return m;
}

/** Fullscreen GLSL pass material (bakes, composites). `frag` must define out vec4 and use vUv. */
export function makePass(frag, uniforms, opts = {}) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, name: opts.name || 'pass', uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: (opts.raw ? '' : GL_HEAD + GL_NOISE) + 'in vec2 vUv;\n' + frag, ...(opts.mat || {}) });
}
export { commonGL };
