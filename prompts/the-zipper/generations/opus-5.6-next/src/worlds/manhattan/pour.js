import * as THREE from 'three';
import { rng, smooth, clamp } from '../../engine/util.js';
/* What comes through the open sky: the sea itself, falling over the lips of the opening under real gravity, breaking into
 * comets of spray and then mist, and the ocean's light, rippling over the towers and hanging in the city's haze. */
export const PORTAL_PATTERN = /* glsl */`
float causN(vec2 p,float t){ vec2 q=p; float a=0.,w=1.; for(int i=0;i<4;i++){ float f=float(i); q+=vec2(sin(q.y*1.7+t*(.9+.2*f)+f*2.1),cos(q.x*1.5-t*(.8+.15*f)+f*1.3))*.45; vec2 c=abs(fract(q*.5+f*.37)-.5); a+=w*pow(1.-min(1.,2.6*abs(length(c)-.28)),5.); w*=.7; q=mat2(.8,.6,-.6,.8)*q*1.35; } return a; }
vec3 portalPattern(vec3 p,vec3 n){ vec3 d=normalize(p-vec3(0.,900.,-2600.)); vec2 q=d.xy/(abs(d.z)+.35)*46.; float c=causN(q,uTime*1.6),r=causN(q*1.03+.02,uTime*1.6); return vec3(.42,.46,.50)+vec3(.8*r,1.5*c,1.6*c); }`;

import { bakeWater } from '../jungle/water.js';
export function addPour(E, W, z, { sSky, R, ROOF, E1, tOf }) {
  const d2r = Math.PI / 180, uT = { value: 0 }, U = { uFT: uT, uWat: { value: E.falls || (E.falls = bakeWater(E)) } };
  // ---- curtains: per side a grid (along the lip) x (time since the water left the lip) x layers
  const nu = E.film ? 260 : 150, na = 64, nl = E.film ? 9 : 5, p = [], uv = [], n = [], ix = []; const u0 = R * (E1 - 36 * d2r), u1 = R * (E1 - 4.45 * d2r) - 60; let q = 0;
  for (let l = 0; l < nl; l++) for (const s of [-1, 1]) { for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu, to = tOf(u); for (let j = 0; j <= na; j++) { p.push(u, j / na, l); uv.push(to, i / nu); n.push(s, 0, 0); } } for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const a = q + i * (na + 1) + j; ix.push(a, a + 1, a + na + 1, a + 1, a + na + 2, a + na + 1); } q += (nu + 1) * (na + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const item = W.add({ geometry: g, shadow: false, mirror: false, material: W.material({ name: 'sea', zip: z, shadow: false, transparent: true, side: 'double', uniforms: U, uniformDecl: 'uniform float uFT;', varyings: ['vec4 vW', 'vec3 vF', 'float vFl'],
    vert: /* glsl */`void vert(inout vec3 p,inout vec3 n){ float u=p.x,a=p.y,ly=p.z,sd=n.x; float age=uFT-uv.x; float tm=min(max(age,0.),6.); float ta=a*(.35+.65*a)*tm; vec3 e=zipPos(vec2(u,sd*(uZd.w+4.))); float el=degrees(atan(e.y-62.,length(e.xz))); float h1=h11(ly*3.7+1.),h2=h11(ly*7.1+4.); float nz=gn2(vec2(u*.0042,ly*5.+sd)); float fl=smoothstep(-.34,.40,gn2(vec2(u*.0042,sd*7.3))+.25*gn2(vec2(u*.008,sd*3.1+4.))); float head=(.45+.85*fl)*sqrt(sat((1500.-e.y)/1500.)); vec3 v0=vec3(-sd*(3.+9.*h1),-(26.+(52.+70.*h2)*head)*(1.+.25*nz),(12.+26.*h1)*(1.+.35*nz)); // Torricelli: the deeper below the sea's surface, the faster it leaves
      float vt=165.; float drop=vt*vt/9.81*log(cosh(9.81*ta/vt)); float dr=1.-exp(-ta*.35); p=e+v0*vec3(dr/.35,ta,dr/.35)-vec3(0.,drop,0.); float sp=3.+6.*pow(ta,1.15); // wide, gentle: a displacement shorter than its own height would fold the curtain into strands
      vec3 j=vec3(gn2(vec2(u*.0052+ly*9.,(uFT-ta)*.45+sd)),gn2(vec2(u*.0052-ly*5.,(uFT-ta)*.45+7.)),gn2(vec2(u*.0052+ly*3.,(uFT-ta)*.4+3.))); p+=j*sp*1.6+vec3(h2-.5,0.,h1-.5)*sp*2.4; p.x+=6.*ta*ta*.35; // the sea breeze
      vFl=fl; vW=vec4(u,ta,uTime-ta+e.y/82.,ly); vF=vec3(age>0.?a:2.,smoothstep(34.,15.,el)*smoothstep(uSlE(),uSlE()+60.,uZs.x-u),a*tm/max(age,.01)); n=normalize(vec3(sd*.3+j.x,.35,1.)); }`.replace(/uSlE\(\)/g, '58.'),
    common: /* glsl */`
#ifndef VERT
uniform sampler2D uWat; // broken water, baked once for the jungle's falls: x relief, y opacity, z grain, w soft relief (26 x 86 units)
// w = (u along the lip, time since the lip, time of leaving it, layer). Each parcel keeps its label, so the plumes stretch as they fall.
vec4 sea(vec4 w,vec2 off,float bias){ float k=4.6+3.8*fract(w.w*.618+.2),sg=mod(w.w,2.)<.5?1.:-1.; vec2 q=vec2(sg*(w.x*.42+off.x)/(26.*k)+w.w*.387,(w.z*112.+off.y)/(86.*k)+w.w*.213); return texture(uWat,q,bias); }
// spray: the falling sheet has come apart into clouds of drops. The noise lives in world metres and is carried down at the speed of the water,
// in two phases that fade into each other, so that neither the steep lip nor the acceleration can shear it into strands.
float puff(vec2 q,float l,float ta){ return tn(vec3(q*vec2(.0185,.0105),l*.7+ta*.2)).r*.34+tn(vec3(q*vec2(.040,.024),l*.9+ta*.25)).r*.36+tn(vec3(q*vec2(.098,.062),l*1.7+ta*.5)).r*.20+tn(vec3(q*vec2(.23,.15),l+ta)).r*.07+tn(vec3(q*vec2(.62,.52),l+ta*1.8)).r*.03; }
float spray(vec4 w,vec3 p,vec2 off){ float v=72.+9.8*w.y,n=0.,m=0.; for(int k=0;k<2;k++){ float ph=uFT/1.5+.5*float(k)+w.w*.37,f=fract(ph),id=floor(ph); float g=1.-abs(2.*f-1.); vec2 q=vec2(p.x+id*57.+w.w*61.,p.y+v*(f-.5)*1.5+id*133.)+off; n+=g*(puff(q,w.w,0.)-.5); m+=g*g; } return .42+n/sqrt(m)*1.75; }
#endif`,
    alpha: /* glsl */`float alphaOut(Surf s,vec2 uv){ if(vF.x>1.5||vF.y<=0.) return 0.; float ta=vW.y; bool veil=vW.w>${nl - 3.5}; float bi=veil?4.6:mix(1.9,3.,smoothstep(.3,1.6,ta)); vec4 wq=vec4(s.pos.x/.42,ta,(s.pos.y+90.*uFT)/84.,vW.w); vec4 f=sea(wq,vec2(0.),bi);
      float brk=smoothstep(.35,2.0,ta+(f.w-.35)*1.5), thin=.18+.05*mod(vW.w,3.)+.20*smoothstep(1.2,4.6,ta)+.30*(1.-vFl)*smoothstep(.2,1.4,ta)+.45*smoothstep(.74,1.,vF.z); // a closed sheet at the lip, then plumes, then threads and mist
      float d0=spray(vW,s.pos,vec2(0.)); float plume=smoothstep(thin*.55-.04,thin*.55+.46,d0); float a=mix(.90,plume*mix(.80,.34,smoothstep(1.2,4.6,ta)),brk); if(veil) a=.26*smoothstep(-.05,.65,spray(vW,s.pos*.45,vec2(300.))-thin*.4)*smoothstep(.5,1.8,ta);
      a*=vF.y*mix(.55,1.,smoothstep(.0,.30,ta)); a*=smoothstep(5.,70.,s.pos.y)*smoothstep(6.,4.4,ta)*smoothstep(0.,.02,vF.x); float d=texture(uDist,gl_FragCoord.xy/uView.xy).a; float me=length(s.pos-uCam); a*=d==0.?1.:smoothstep(-6.,14.,abs(d)-me); return a; }`,
    surf: /* glsl */`void surf(inout Surf s,vec2 uv){ float ta=vW.y; bool veil=vW.w>${nl - 3.5}; float bi=veil?4.6:mix(1.9,3.6,smoothstep(.3,1.5,ta)); vec4 wq=vec4(s.pos.x/.42,ta,(s.pos.y+90.*uFT)/84.,vW.w); vec4 f=sea(wq,vec2(0.),bi); float br=smoothstep(.5,1.7,ta); float sp=spray(vW,s.pos,vec2(0.)); f=mix(f,vec4(.10+sp*.9,f.y,.5,.06+sp*.9),br); float up=mix(sea(wq,vec2(16.,22.),bi+1.).x,.10+spray(vW,s.pos,vec2(13.,17.))*.9,br); float up2=mix(sea(wq,vec2(40.,62.),3.).w,.06+spray(vW,s.pos,vec2(38.,48.))*.9,br); // masses up-sun shade what lies behind them
      float sh=(1.-mix(.62,.40,br)*smoothstep(.0,.30,up-f.x))*(1.-mix(.48,.40,br)*smoothstep(.0,.34,up2-f.w)); float air=smoothstep(.30,2.1,ta+(f.x-.30)*2.4); float str=.5+.5*gn2(vec2(vW.x*.22,vW.z*1.6+vW.w));
      vec3 glass=mix(vec3(.010,.150,.235),vec3(.060,.46,.52),smoothstep(.15,.75,f.x*.6+str*.5)); vec3 white=mix(vec3(.045,.215,.300),vec3(.72,.92,1.0),smoothstep(.10,.62,f.x*.62+.42*f.w+.06*f.z)); s.albedo=mix(glass,white,air)*mix(vec3(1.),vec3(.62,.80,1.),1.-sh)*sh; s.rough=mix(.22,.75,air); s.spec=mix(.04,.01,air); s.coat=.5*(1.-air); s.coatRough=.12;
      s.trans=mix(vec3(.04,.36,.46),vec3(.06,.24,.32),air)*sh; s.sss=vec3(.06,.10,.12)*air; s.N=bumpN(normalize(s.N),s.pos,(f.x*17.+f.w*34.)*(veil?.3:1.)*mix(1.,.16,br),1.); s.ao=mix(.30,1.,smoothstep(.05,.60,f.x)); s.emit+=vec3(.004,.15,.22)*exp(-ta*1.3)*(.4+.8*f.x)+vec3(.004,.060,.090)*air*exp(-ta*.45); }` }) });
  // ---- haze with the ocean's light in it, and the mist where the sea lands
  W.volume = { steps: 42, maxDist: 3400, when: t => t > -1.2 && t < 5.95, dist: 'a*(.35+.65*a)', uniforms: U, glsl: /* glsl */`uniform float uFT;
vec4 medium(vec3 p,vec3 rd,float t){ if(p.y<0.) return vec4(0.); vec3 Lm; vec3 Ep=portalE(p,normalize(vec3(0.,.35,-1.)),Lm); float hz=.00007*exp(-max(p.y-120.,0.)/620.); float fw=.35+1.5*pow(sat(dot(rd,normalize(vec3(0.,950.,-2500.)-p))*.5+.5),6.); vec3 c=Ep*hz*mix(.62,.34,smoothstep(1.0,2.5,uFT))*fw;
  float g=smoothstep(2.4,5.4,uFT); float e=hz*.6; if(g>0.&&p.y<420.&&p.z<-1500.){ float bx=exp(-pow(p.x/330.,4.)),bz=exp(-pow((p.z+2560.)/(230.+170.*g),2.)); float b=bx*bz; if(b>.004){ vec3 w=p/150.+vec3(-uFT*.10,-uFT*.16,uFT*.22); float n=tn(w).r*.6+tn(w*2.3).r*.28+tn(w*5.1).r*.14; float dn=sat(n*1.9-.62-p.y/(90.+230.*g))*b*g; float m=dn*.011; float sh=sunShadow(p,vec3(0.,1.,0.),gl_FragCoord.xy); vec3 L=uSunCol*sh*.085+irr(vec3(0.,1.,0.))*.10+Ep*.09; c+=L*m*(.55+.45*n); e+=m; } }
  return vec4(c,e); }` };
  return { item, U, update(t) { uT.value = t; item.visible = t > -1.1 && t < 6.2; } };
}
/** half width of the opening at u, close to what the cloth solver gives; used only to place light */
export const openW = (u, s, t) => { const r = s - u; if (r <= 60) return 0; return Math.min(430, 20 + r * .55) * smooth(-1.0, 1.3, t - .15 * smooth(0, 1500, r)) * (1 - .3 * smooth(900, 1900, r)); };
