import * as THREE from 'three';
import { rng } from '../../engine/util.js';
import { SWELL } from './terrain.js';
// Water: radiance and absorption of clear tropical water, real refracted caustics, the surface seen from below.
export const SURF = 26, TILE = 11;

// Periodic wave field: directional sea, integer wave vectors on a TILE x TILE patch, deep-water dispersion w = sqrt(g k).
export function waves() {
  const r = rng(1001), W = []; const add = (n, kmin, kmax, amp, spread) => { for (let i = 0; i < n; i++) { for (let tries = 0; tries < 60; tries++) { const a = .9 + r.gauss() * spread, k = r.range(kmin, kmax); const x = Math.round(k * Math.cos(a)), y = Math.round(k * Math.sin(a)); const m = Math.hypot(x, y); if (m < kmin * .9 || W.some(w => w[0] === x && w[1] === y)) continue; const K = m * 2 * Math.PI / TILE; W.push([x, y, Math.sqrt(9.81 * K), amp / Math.pow(K, 1.35) * (.6 + r() * .8), r() * 6.28]); break; } } };
  add(5, 2, 4, .030, .9); add(7, 4, 8, .030, 1.2); add(7, 8, 15, .030, 1.6); add(5, 15, 24, .026, 2.4); return W;
}
const W = waves(), N = W.length;
const f = x => Number(x).toFixed(5);
// height gradient of the surface (shared by the caustics and by the surface itself)
export const GL_WAVES = `
const vec2 WK[${N}]=vec2[${N}](${W.map(w => `vec2(${w[0]}.,${w[1]}.)`).join(',')});
const vec3 WP[${N}]=vec3[${N}](${W.map(w => `vec3(${f(w[2])},${f(w[3])},${f(w[4])})`).join(',')}); // omega, amplitude, phase
vec3 waveG(vec2 x,float t,int n){ vec3 g=vec3(0.); for(int i=0;i<n;i++){ vec2 k=WK[i]*${f(2 * Math.PI / TILE)}; float a=dot(k,x)-WP[i].x*t+WP[i].z; g+=WP[i].y*vec3(-k*sin(a),cos(a)); } return g; } // dh/dx, dh/dz, h
`;

/** Caustics: a fine grid on the surface is refracted down to three depths; brightness is the ratio of areas. rgb = 4, 12, 24 m. */
export class Caustics {
  constructor(E, sunDir) {
    this.E = E; const G = E.film ? 200 : 104, p = [], ix = []; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { p.push(i / G, j / G, 0); if (i < G && j < G) { const q = j * (G + 1) + i; ix.push(q, q + 1, q + G + 1, q + 1, q + G + 2, q + G + 1); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = 27; this.U = { uT: { value: 0 } };
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, name: 'caustics', uniforms: this.U, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `precision highp float; in vec3 position; uniform float uT; out vec2 vA,vB; flat out int vD; ${GL_WAVES}
void main(){ int id=gl_InstanceID; int d=id/9, o=id%9; vec2 x=(position.xy+vec2(o%3-1,o/3-1))*${f(TILE)}; float D=d==0?2.2:d==1?4.6:8.5; vec3 g=waveG(x,uT,${N}); vec2 y=x-g.xy*D*.25; vA=x; vB=y; vD=d; gl_Position=vec4(y/${f(TILE)}*2.-1.,0.,1.); }`,
      fragmentShader: `precision highp float; in vec2 vA,vB; flat in int vD; out vec4 o; void main(){ vec2 a=dFdx(vA),b=dFdy(vA); vec2 c=dFdx(vB),d=dFdy(vB); float I=abs(a.x*b.y-a.y*b.x)/max(abs(c.x*d.y-c.y*d.x),1e-9); I=min(I,14.); o=vec4(vD==0?I:0.,vD==1?I:0.,vD==2?I:0.,1.); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.sc.matrixWorldAutoUpdate = false;
    this.rt = E.rt(E.film ? 1024 : 768, E.film ? 1024 : 768, { mips: true, wrap: THREE.RepeatWrapping, aniso: 4 });
  }
  update(t) { const r = this.E.r; if (this.t === t) return; this.t = t; this.U.uT.value = t; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, false, false); r.render(this.sc, this.E.qc); r.setRenderTarget(null); }
}

// Equilibrium water radiance, absorption, and the caustic factor on the sun. Part of `common` of world 1.
export const GL_WATER = `
uniform sampler2D uCaus; uniform float uTf;
#define SURF ${f(SURF)}
float surfH(float z){ float q=max(z,0.); return SURF+${f(SWELL)}*q*q; }
// 1 while the ocean is seen from Manhattan, 0 once the camera is well inside: less haze in front, stronger colour by height
float fromSky(){ return 1.-smoothstep(4.9,6.8,uTf); }
// radiance of endless water in direction d seen from height y (m above the sand): turquoise above, ultramarine below and far
vec3 waterCol(vec3 d,float y){ float l=sat(y/SURF); float u=d.y; float s=max(dot(d,uSunDir),0.);
  vec3 c=mix(vec3(.004,.135,.42),vec3(.010,.40,.80),smoothstep(-.55,.18,u)); c=mix(c,vec3(.055,.98,1.22),smoothstep(.05,.85,u)); c*=mix(.80,1.22,l); float g=fromSky(); if(g>0.){ vec3 q=mix(vec3(.004,.085,.46),vec3(.008,.36,.92),smoothstep(.08,.36,u)); q=mix(q,vec3(.01,.92,1.02),smoothstep(.34,.66,u)); c=mix(c,q,g); }
  c+=vec3(.16,.62,.60)*(pow(s,5.)*.45+pow(s,28.)*.8); return c; }
const vec3 KABS=vec3(.052,.0215,.0165);      // effective extinction per metre, see law/ocean.md
float causRaw(vec2 q,float dep,float lod){ vec3 a=textureLod(uCaus,q*(1./${f(TILE)}),lod).rgb; return dep<11.?mix(a.r,a.g,sat((dep-4.)/7.)):mix(a.g,a.b,sat((dep-11.)/11.)); }
vec3 caustic(vec3 p,float lod){ float dep=max(surfH(p.z)-p.y,.4); vec2 q=p.xz+uSunDir.xz/uSunDir.y*dep; // point where this sun ray came through the surface
  float a=causRaw(q,dep,lod), b=causRaw(mat2(.8,.6,-.6,.8)*q*.71+3.7,dep,lod); float m=smoothstep(.35,.65,tn(vec3(q*.21,1.)).r);
  float c=mix(a,b,m); vec2 ds=uSunDir.xz*.012; float r=causRaw((m>.5?mat2(.8,.6,-.6,.8)*q*.71+3.7:q)+ds,dep,lod); vec3 k=vec3(mix(c,r,.6),c,mix(c,2.*c-r,.35)); return max(k,vec3(0.)); }
#define SUN_MOD
vec3 sunMod(vec3 p,vec3 n){ float dep=max(surfH(p.z)-p.y,0.); float dq=smoothstep(15.,23.,dep)*(1.-fromSky()); vec3 c=caustic(p,dq*(.6+1.5*smoothstep(.35,.7,tn(vec3(p.xz*.16,4.)).r))); if(dq>0.){ vec2 q=p.xz+uSunDir.xz/uSunDir.y*dep; float k=causRaw(mat2(.6,.8,-.8,.6)*q*.83+1.9,dep,1.2); c=mix(c,.36+.30*c+.36*c*k,dq); } return (.22+.78*c)*exp(-dep*vec3(.017,.011,.010))*(1.35+1.75*fromSky())*(1.-.46*smoothstep(10.2,11.2,uTf))*mix(vec3(1.),vec3(.60,.96,1.10),smoothstep(10.2,11.2,uTf)); }
`;
// Desert gold from below: the water over the opening scatters the light of the dunes, and this glow lies on the sand, the corals and the fish around it. uOpen.x = travel of the slider
export const GL_GLOW = `
uniform vec3 uOpen;
vec4 gapGlow(vec3 p){ float u=-7.-p.z, b=uOpen.x-.5-u; float w=min(4.3,max(b,0.)*.17)*smoothstep(0.,1.2,u); vec2 d=vec2(max(abs(p.x)-w,0.),max(-b,0.)+max(-u,0.)); float q=length(d); float on=smoothstep(.6,3.5,uOpen.x); return vec4(normalize(vec3(-sign(p.x)*(d.x*.9+.12),.24,-d.y)+vec3(0.,.001,0.)),on*smoothstep(0.,.5,w+.2)*(.94*exp(-q*1.6)+.06*exp(-q*.6))*exp(-max(p.y,0.)*.5)); }
const vec3 GOLD=vec3(21.,7.4,.40);
// The film draws the sun's disc as one sharp shadow per sub-frame. Shadows thrown from higher up would show as a stack of hard copies, so their edges are blurred per pixel: by .30 m if the thing is more than 5 m up the ray (pinnacles), by .11 m from 1.4 m on (ledges, fans, fish). Shadows of things on the sand stay crisp.
#ifndef VERT
float gSr; // radius for this pixel
float softEdge(vec3 p,float up,float r){ vec3 q=p+uSunDir*up,x=normalize(cross(uSunDir,vec3(.3,1.,.2))),y=cross(uSunDir,x); float a=0.; for(int i=0;i<4;i++){ float k=float(i)*1.5708+.4; a+=sunShadow(q+(x*cos(k)+y*sin(k))*r,uSunDir,gl_FragCoord.xy)*.25; } return smoothstep(0.,.12,min(a,1.-a)); }
float softR(vec3 p){ float a=softEdge(p,5.,.42); gSr=mix(.010,.30,a); if(a<.99) gSr=max(gSr,mix(.010,.11,softEdge(p,1.4,.155))); return gSr; }
#endif
`;
/** Handed to material({ shSoft }): the engine writes the radius into its shader with toFixed(), so a name of a function works there as well as a number.
 *  The two statements after it draw angle and radius (sa, sr in material.js) again from noise that moves with every sub-frame; with the fixed noise the blur kept a fine dot pattern. */
export const SOFT = { toFixed: () => 'softR(vP); sa=TAU*ign(gl_FragCoord.yx+3.+uJit.z*vec2(5.588,3.141)); sr=sqrt(ign(gl_FragCoord.xy+17.+uJit.z*vec2(2.71,7.33)))*gSr' };
export const GLOW_LIGHT = `void extraLight(Surf s,inout vec3 dif,inout vec3 spc){ vec4 g=gapGlow(s.pos); if(g.w<.004) return; litDir(s,g.xyz,GOLD*g.w,1.,dif,spc); }`;
export const OCEAN_SKY = `vec3 sky(vec3 d){ return waterCol(d,6.); }`;
// image based light: bright Snell window above, glowing water at the sides, light bounced off white sand from below
export const OCEAN_ENV = `vec3 envSky(vec3 d){ vec3 c=waterCol(d,9.)*vec3(1.2,.70,.84); float w=smoothstep(.60,.72,d.y); c=mix(c,vec3(.92,1.44,1.66),w); c=mix(c,vec3(.80,.84,.68),smoothstep(-.05,-.7,d.y)); return c; }`;
export const OCEAN_AIR = `void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){ d*=mix(mix(.55,1.,smoothstep(8.,48.,d)),.09,fromSky()); T=exp(-KABS*d); float y=clamp(ro.y+rd.y*min(d,30.)*.5,0.,SURF); vec3 c=waterCol(rd,y); I=c*(1.-exp(-d*vec3(.024,.031,.034))); }`;
// shafts of light: scattering modulated by the caustic pattern carried along the sun's rays
export const OCEAN_VOL = `
vec4 medium(vec3 p,vec3 rd,float t){ float sh0=surfH(p.z); if(p.y>sh0) return vec4(0.); float dep=sh0-p.y; vec2 q=p.xz+uSunDir.xz/uSunDir.y*dep; float a=causRaw(q*.42,9.,3.2),b=causRaw(mat2(.6,.8,-.8,.6)*q*.17+1.3,9.,2.6); float s=max(a*b-.62,0.); s=s*s*.8;
  float mu=dot(rd,uSunDir); float ph=.35+1.6*pow(sat(mu*.5+.5),6.); float sh=sunShadow(p,uSunDir,gl_FragCoord.xy); vec3 T=exp(-KABS*t*.8); float d=smoothstep(1.,6.,t); return vec4(vec3(.10,.72,.78)*s*ph*sh*d*.050*exp(-dep*.030)*T,0.); }`;
// The surface climbs toward the opening (terrain.js, SWELL), so the waves are laid on that slope: x.y is the length along it, and their slopes turn the slope's own normal.
// With a level normal the line of sight sat right at the limit of total reflection there, and every small wave flipped between sky and water: diagonal strokes.
export const surfaceMat = (W) => W.material({ name: 'surface', shadow: false, common: GL_WAVES, defines: { UNLIT: 1 }, surf: `
vec3 airSky(vec3 d){ vec3 c=mix(vec3(1.5,1.85,2.1),vec3(.30,.75,1.75),pow(sat(d.y),.55)); float q=tfbm(vec3(d.xz/max(d.y,.15)*1.3+4.,2.))*.5+.5; c=mix(c,vec3(2.6,2.7,2.7),smoothstep(.50,.78,q)*.75); vec3 s=normalize(vec3(uSunDir.x*1.33,0.,uSunDir.z*1.33)+vec3(0.,sqrt(max(1.-dot(uSunDir.xz,uSunDir.xz)*1.7689,.02)),0.)); float m=max(dot(d,s),0.); return c+vec3(1.,.95,.85)*(pow(m,900.)*60.+pow(m,60.)*3.); }
void surf(inout Surf s,vec2 uv){ float dist=length(uCam-s.pos); int n=dist<24.?${N}:${Math.round(N * .75)}; vec2 x=s.pos.xz; float fs=fromSky(),mz=max(x.y,0.)*${f(2 * SWELL)},ml=sqrt(1.+mz*mz); x.y=x.y>0.?.5*x.y*ml+log(mz+ml)/${f(4 * SWELL)}:x.y; vec3 M0=vec3(0.,1.,-mz)/ml,M2=vec3(0.,mz,1.)/ml;
  vec3 g=waveG(x,uTime,n); if(fs>0.){ vec3 gb=waveG(mat2(-.34,.94,-.94,-.34)*x*.83+9.,uTime*.9,n); gb.xy=mat2(-.34,-.94,.94,-.34)*gb.xy; g=mix(g,(g+gb)*.62,fs); } g.xy+=waveG(mat2(.83,.56,-.56,.83)*x*.43+5.,uTime*.66,12).xy*.9; g.xy+=waveG(mat2(.6,.8,-.8,.6)*x*2.3+1.7,uTime*1.5,17).xy*.42*smoothstep(95.,30.,dist); float fl=1./(1.+dist*dist*2e-4); g.xy*=fl*mix(1.,.72,fs);
  vec3 I=-s.V,sum=vec3(0.); float ms=uFilm>.5?.020+.0009*min(dist,60.):.022+.0016*min(dist,60.); vec2 hj=vec2(ign(gl_FragCoord.xy+uJit.xy*37.),ign(gl_FragCoord.yx+11.+uJit.yx*53.))-.5; for(int k=0;k<4;k++){ vec2 ds=(vec2(k&1,k>>1)*1.0-.5+hj*.9)*ms*2.; vec3 N=normalize(M0-vec3(g.x+ds.x,0.,0.)-M2*(g.y+ds.y)); float c=dot(I,N); vec3 R=refract(I,-N,1.333); float F=1.; if(dot(R,R)>.1){ float ct=dot(R,N); float r0=(1.333*c-ct)/(1.333*c+ct), r1=(c-1.333*ct)/(c+1.333*ct); F=sat(.5*(r0*r0+r1*r1)); }
  vec3 rf=reflect(I,-N); vec3 cr=waterCol(rf,SURF*.75)*.95+vec3(.10,.30,.30)*sat(-rf.y); vec3 ct=F<1.?airSky(R):vec3(0.); sum+=mix(ct,cr,F); } sum*=.25; if(fs>0.){ float p1=waveG(x*.31+3.,uTime*.55,5).z,p2=waveG(mat2(.5,.866,-.866,.5)*x*.57+11.,uTime*.8,5).z; float p3=waveG(mat2(-.8,.6,-.6,-.8)*x*1.15+4.,uTime*1.1,8).z; float pn=smoothstep(-.045,.060,p1+.60*p2+.55*p3); vec2 xw=x*.34+g.xy*.9; float ne=.55*textureLod(uCaus,xw/${f(TILE)},1.6).r+.45*textureLod(uCaus,(mat2(.6,.8,-.8,.6)*xw*1.7+2.)/${f(TILE)},1.8).g; ne=ne/(.55+.45*ne); sum*=mix(1.,(.74+.44*pn)*(.70+.42*ne),fs); } float l=dot(sum,vec3(.3,.5,.2)); s.emit=sum*mix(vec3(1.),mix(vec3(.10,.74,.94),vec3(.34,.98,.95),smoothstep(1.1,3.2,l)),fromSky()); }` });
