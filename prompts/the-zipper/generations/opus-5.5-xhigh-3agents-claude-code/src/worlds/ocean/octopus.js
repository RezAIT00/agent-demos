import * as THREE from 'three';
import { Mesher, isoMesh, blend, cone, ell, smax, rng, noise3, clamp, smooth, v3, hyp } from './kit.js';
// Octopus cyanea, the day octopus, hauling the pull of the sea-floor zipper. Sizes in metres (a giant: 2.3 m from mantle tip to the arm tips).
// Body frame: +z = direction of travel (mantle end), +y up. The eight arms leave the crown at -z and are solved on the CPU every frame.
const N = 96, TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
const ROOT = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [Math.sin(a) * .066, -.012 + Math.cos(a) * .054, -.135]; });
const EYE = [.0865, .101, .050];

/** One eyelid as a shell round the eyeball (u: slit -> head, v: round the eye). Every point is found along a ray from the centre of the eye, so the skin closes over the top of the ball too and ends inside the head. */
export const eyelid = (f, s) => { const C = [EYE[0] - .006, EYE[1], EYE[2]], R = .0325; const hit = d => { const at = r => f(C[0] + d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r); let r = .075; while (r > .004 && at(r) > 0) r -= .0015; let q = r + .0015; for (let k = 0; k < 7; k++) { const m = (r + q) / 2; if (at(m) > 0) q = m; else r = m; } return r; };
  return (u, v) => { const a = v * TAU, t = Math.pow(u, 1.4), c = Math.cos(a), n = Math.sin(a), w = .5 + .5 * c; const y0 = c * lerp(.0150, .0112, w) * (1 - .22 * Math.pow(Math.abs(n), 5)), z0 = n * .0288, q0 = hyp(y0, z0, 0), th0 = Math.atan2(q0, .92 * Math.sqrt(R * R - q0 * q0)), k = smooth(0, .45, t); let e = [lerp(y0 / q0, c, k), lerp(z0 / q0, n, k)]; const l = hyp(e[0], e[1], 0); e = [e[0] / l, e[1] / l];
    const th = lerp(th0, lerp(1.34, 2.08, smooth(.20, .92, w)), t), sn = Math.sin(th), d = [Math.cos(th), sn * e[0], sn * e[1]], ball = R / Math.sqrt(d[0] * d[0] / .8464 + sn * sn); const T = lerp(.0042, .0056, w), h = T * smooth(0, .10, t) * (1 - smooth(.22, .86, t)) + .0008 * Math.sin(t * 30 + 1.3 * Math.sin(a * 3)) * smooth(.14, .3, t) * smooth(.85, .5, t) - .0056 * smooth(.76, 1, t) - .0016 * (1 - smooth(0, .05, t));
    const r = smax(hit(d), ball, .007 * smooth(0, .2, t) + .0004) + h; return [s * (C[0] + d[0] * r), C[1] + d[1] * r, C[2] + d[2] * r]; }; };
function bodyGeo(M, lo) {
  const parts = [cone([0, .012, .16], [0, .050, .40], .080, .138), { f: ell([0, .060, .50], [.118, .108, .150]), k: .10 }, { f: ell([0, .030, .05], [.082, .076, .105]), k: .07 }, { f: cone([0, .012, .03], [0, -.008, -.09], .076, .080), k: .05 }];
  for (const s of [1, -1]) { parts.push({ f: ell([s * .064, .084, .048], [.036, .036, .046]), k: .045 }); parts.push({ f: cone([s * .070, .118, .020], [s * .066, .120, .085], .011, .011), k: .022 }); } // eye mounds with a brow
  for (const r of ROOT) parts.push({ f: cone([r[0] * .55, r[1] * .55, -.05], [r[0] * 1.02, r[1] * 1.02, -.165], .036, .0355), k: .030 });
  parts.push({ f: cone([.066, -.035, .150], [.104, -.062, .040], .026, .0165), k: .022 });   // siphon
  const groove = cone([-.13, .040, .172], [.13, .040, .172], .012, .012); const base = blend(parts); const f = (x, y, z) => { let d = base(x, y, z); d = smax(d, -(hyp(x - .107, y + .063, z - .033) - .0115), .006); const col = Math.abs(z - .185 - .25 * Math.max(0, -y)) ; if (y < .06) d += .010 * Math.exp(-(col * col) / 2e-4) * smooth(.07, .0, y); return d + .0035 * noise3(x * 16, y * 16, z * 16) + .006 * noise3(x * 6 + 3, y * 6, z * 6); };
  if (!M) return f; const g = isoMesh(f, [-.19, -.13, -.20], [.19, .22, .68], lo ? .0115 : .0078, { aux: () => [0, 0, 0, 0] }); M.addGeo(g);
  for (const s of [1, -1]) { // eyeball: normal carries the gaze
    M.grid(16, 28, (u, v) => { const a = v * TAU, q = u * 1.75, R = .0325; const sn = Math.sin(q) * R; return [s * (EYE[0] - .006 + Math.cos(q) * R * .92), EYE[1] + Math.cos(a) * sn, EYE[2] + Math.sin(a) * sn]; }, { wrapV: true, flip: s < 0, pole: () => [s, 0, 0], aux: (u, v) => [4, Math.cos(v * TAU) * Math.sin(u * 1.75), Math.sin(v * TAU) * Math.sin(u * 1.75), s] });
    // lids: one fold of skin all round, from inside the slit over a thick rim down into the head
    M.grid(lo ? 11 : 30, lo ? 28 : 84, eyelid(f, s), { wrapV: true, flip: s < 0, aux: () => [0, 1, 0, 0] }); }
}
function armGeo(M, lo) {
  const R = lo ? 110 : 330, S = lo ? 13 : 34; for (let a = 0; a < 8; a++) { const b0 = M.v; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) M.vert(a, i / R, j / S, 0, 1, 0, i / R, j / S, 1, a, i / R, j / S); for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const p = b0 + i * (S + 1) + j, q = p + S + 1; M.tri(p, p + 1, q); M.tri(p + 1, q + 1, q); } }
  // suckers: stalk, flared rim, cup with a hole. local: y = away from the arm, unit radius
  const prof = [[.62, -.35], [.70, .05], [.98, .32], [1.06, .52], [.98, .66], [.80, .60], [.62, .34], [.42, .16], [.28, .12], [.20, -.12], [.02, -.16]].filter((_, i) => !lo || [0, 2, 4, 6, 9, 10].includes(i)); const cs = lo ? 8 : 12;
  const SK = []; for (let q = .040; q < .965;) { SK.push(q); q += .50 * (.0520 * (Math.pow(1 - q, .82) * .90 + .10 * (1 - q)) + .0026) / 1.52; } for (let a = 0; a < 8; a++) for (let k = 0; k < SK.length; k++) { const s = SK[k] + .0016 * Math.sin(k * 2.9 + a); const side = k & 1 ? 1 : -1, b0 = M.v; for (let i = 0; i < prof.length; i++) { const p = prof[i], d = prof[Math.min(i + 1, prof.length - 1)], c = prof[Math.max(i - 1, 0)]; let nx = d[1] - c[1], ny = -(d[0] - c[0]); const l = hyp(nx, ny, 0) || 1; nx /= l; ny /= l; for (let j = 0; j <= cs; j++) { const w = j / cs * TAU; M.vert(Math.cos(w) * p[0], p[1], Math.sin(w) * p[0], Math.cos(w) * nx, ny, Math.sin(w) * nx, i / 10, j / cs, 2, a, s, side); } } for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < cs; j++) { const p = b0 + i * (cs + 1) + j, q = p + cs + 1; M.tri(p, p + 1, q); M.tri(p + 1, q + 1, q); } }
  // web between neighbouring arms
  for (let a = 0; a < 8; a++) { const nu = lo ? 30 : 44, nv = lo ? 12 : 18, b0 = M.v; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) M.vert(a, i / nu, j / nv, 0, 1, 0, i / nu, j / nv, 3, a, i / nu, j / nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = b0 + i * (nv + 1) + j, q = p + nv + 1; M.tri(p, q, p + 1); M.tri(p + 1, q, q + 1); } }
}
const GL = /* glsl */`
uniform sampler2D tArm; uniform mat4 uOM; uniform vec4 uOs; // uOs: heave phase, strain, mantle pulse, colour clock
#define ON ${N}
vec4 onode(int r,int i){ return texelFetch(tArm,ivec2(clamp(i,0,ON-1),r),0); }
vec4 ocr(int r,float s){ float x=clamp(s,0.,1.)*float(ON-1); float b=min(floor(x),float(ON-2)); float f=x-b; int i=int(b); vec4 p0=onode(r,i-1),p1=onode(r,i),p2=onode(r,i+1),p3=onode(r,i+2); return p1+.5*f*(p2-p0+f*(2.*p0-5.*p1+4.*p2-p3+f*(3.*(p1-p2)+p3-p0))); }
float gPr; // how hard the arm is pressed against the tab here
void oframe(int a,float s,out vec3 P,out vec3 T,out vec3 O,out vec3 B,out float r){ vec4 q=ocr(a,s); P=q.xyz; r=q.w; T=normalize(ocr(a,s+.004).xyz-ocr(a,s-.004).xyz); vec4 o4=ocr(a+8,s); O=o4.xyz; gPr=sat(o4.w); O=normalize(O-T*dot(O,T)); B=cross(T,O); }
// skin colour clock: travelling waves from the mantle to the arm tips ("passing cloud" display)
vec3 opal(float x){ x=fract(x)*7.; vec3 c0=srgb(176.,30.,16.),c1=srgb(232.,74.,16.),c2=srgb(250.,122.,26.),c3=srgb(232.,180.,124.),c4=srgb(236.,72.,14.),c5=srgb(150.,20.,38.),c6=srgb(96.,18.,46.); float f=smoothstep(.15,.85,fract(x)); int i=int(x); return i==0?mix(c0,c1,f):i==1?mix(c1,c2,f):i==2?mix(c2,c3,smoothstep(.3,.8,f)):i==3?mix(c3,c4,smoothstep(.2,.7,f)):i==4?mix(c4,c5,f):i==5?mix(c5,c6,smoothstep(.45,.9,f)):mix(c6,c0,smoothstep(.1,.5,f)); }
// warts: small ones everywhere, larger pointed ones here and there
float opap(vec3 q){ vec3 a=wor3(q*30.),b=wor3(q*12.5+4.); float w=pow(sat(1.-a.x*1.15),2.5)*.42+pow(sat(1.-b.x*1.35),3.)*1.15*step(.42,b.z);
#ifndef LITE
 w+=pow(sat(1.-wor3(q*62.+9.).x*1.2),2.)*.14;
#endif
 return w; }
// folds across the inner side of a bend: l = metres along the arm
float ofold(float l,float w){ float x=l*58.+w; float f=abs(fract(x)-.5)*2.; return 1.-pow(f,3.)*1.; }
`;
export const bodyField = () => bodyGeo(null);
export function octoMat(W, U) {
  return W.material({ name: 'octopus', uniforms: U, defines: W.E.film ? {} : { LITE: 1 }, attribs: 'in vec4 aux;', varyings: ['vec3 vQ', 'vec4 vX', 'vec3 vC', 'vec3 vF'], common: GL, vert: /* glsl */`
void vert(inout vec3 p,inout vec3 n){ vX=aux; int id=int(aux.x+.5); vC=vec3(0.); vF=vec3(0.);
 if(id==0||id==4){ vec3 q=p; float m=smoothstep(.17,.38,q.z); float pu=uOs.z; vec3 c=vec3(0.,.04,.40); vec3 d=q-c; q=mix(q,c+d*vec3(1.+pu,1.+pu,1.-pu*.6),m); if(id==0){ float h=opap(p); float am=(.0085+.0105*uOs.y)*(.35+.65*smoothstep(.0,.12,p.y+.05)); float er=length(vec2(p.y-.101,p.z-.050))+.1*step(abs(p.x),.06); am*=mix(.15,1.,smoothstep(.040,.060,er)); float sq=max(-pu,0.)*m; float rg=sin(p.z*118.+2.5*sin(p.x*21.)+1.7*sin(p.y*17.)); float lg=tfbm(vec3(p.x*9.,p.y*9.,p.z*3.)); q+=n*(h*am+sq*.030*rg*(.5+lg)+(lg*.010)*m); vF=vec3(sq,rg,am); } vQ=p; vC=vec3(p.z,0.,0.); p=(uOM*vec4(q,1.)).xyz; n=normalize(mat3(uOM)*n); }
 else { vec3 P,T,O,B; float r; if(id==3){ int a=int(p.x+.5), b=(a+1)%8; float s=p.y*.31,k=p.z; float edge=1.-.42*sin(k*PI); s*=edge; vec3 P2,T2,O2,B2; float r2; oframe(a,s,P,T,O,B,r); oframe(b,s,P2,T2,O2,B2,r2); vec3 pa=P+B*r*.35*(dot(B,P2-P)>0.?1.:-1.),pb=P2+B2*r2*.35*(dot(B2,P-P2)>0.?1.:-1.); vec3 m=mix(pa,pb,k); float g=length(pb-pa); vec3 ax=normalize(T+T2); vec3 side=normalize(pb-pa+1e-5); vec3 nn=normalize(cross(ax,side)); if(dot(nn,O+O2)>0.) nn=-nn; float bow=sin(k*PI)*(.10*g+.016*p.y)*(1.+.5*sin(uTime*5.+p.x*2.)*p.y); p=m-nn*bow+nn*(.011*sin(p.y*26.+k*5.)+.007*sin(p.y*9.-k*17.+float(a)*2.))*p.y*sin(k*PI); n=normalize(nn+side*(k-.5)*1.1); vQ=vec3(p.x*0.+k*g+float(a)*1.7,aux.z*.35,.0); vC=vec3(-.16-s*1.3,s,0.); }
  else if(id==1){ oframe(int(p.x+.5),p.y,P,T,O,B,r); float pr=gPr; float th=p.z*TAU; float c=cos(th),s=sin(th); float fl=s<0.?mix(.70,.34,pr):mix(1.06,.90,pr),wd=mix(1.,1.24,pr); vec3 d=B*c*wd-O*s*fl; vec3 q=vec3(p.y*1.25+p.x*3.1,c*r,s*r);
   vec3 pa=ocr(int(p.x+.5),p.y+.016).xyz,pb=ocr(int(p.x+.5),p.y-.016).xyz; float hh=max(length(pa-pb)*.5,1e-4); vec3 K=(pa-2.*P+pb)/(hh*hh); float inn=sat(dot(normalize(d),K)*r*1.25),out_=sat(-dot(normalize(d),K)*r*1.25),al=p.y*1.52; float tp=smoothstep(.97,.45,p.y);
   float h=s>-.15?opap(q)*(.0055+.0085*uOs.y)*tp*smoothstep(-.15,.30,s)*(1.-.5*out_):0.; float fo=ofold(al,1.6*tn(vec3(q*9.)).r+c*.5); float lump=1.+.05*sin(p.y*150.+p.x)*tp*step(s,-.2)+.085*(tfbm(vec3(al*9.,p.x*3.,1.)))*tp; n=normalize(B*c*fl-O*s*wd); p=P+d*r*lump+n*(h-r*.17*inn*(1.-fo)*tp); vQ=q; vC=vec3(-.16-aux.z*1.3,aux.z,-s); vF=vec3(inn*tp,al,pr); }
  else { oframe(int(aux.y+.5),aux.z,P,T,O,B,r); float pr=gPr,sr=r*mix(.47,.50,aux.z)*(1.-.22*smoothstep(.08,.0,aux.z)); vec3 off=B*aux.w*r*mix(.50,.56,pr)+O*r*mix(.50,.20,pr); vec3 up=normalize(O+B*aux.w*.38); vec3 sx=T,sz=normalize(cross(T,up)); vec3 q=p; p=P+off+(sx*q.x*mix(1.,1.10,pr)+up*q.y*mix(1.,.55,pr)+sz*q.z*mix(1.,1.10,pr))*sr; vec3 m=n; n=normalize(sx*m.x+up*m.y+sz*m.z); vQ=q; vC=vec3(-.16-aux.z*1.3,uv.x,1.); } } }`,
    surf: /* glsl */`
void surf(inout Surf s,vec2 uv){ int id=int(vX.x+.5); s.spec=.026; s.rough=.40; float dist=length(uCam-s.pos);
 if(id==4){ vec2 e=vX.yz; float r=length(e),a=atan(e.x,e.y); // gold iris, a bar of a pupil that widens at both ends, dark rim
  float hb=.100+.040*smoothstep(.08,.48,abs(e.y))+.008*sin(e.y*9.); vec2 pq=vec2(abs(e.x+.02)-hb+.055,abs(e.y)-.50); float pd=length(max(pq,0.))+min(max(pq.x,pq.y),0.)-.075; float pup=smoothstep(.012,-.012,pd); vec3 ir=mix(srgb(246.,196.,84.),srgb(168.,84.,26.),smoothstep(.22,.74,r)); ir*=.62+.75*tn(vec3(a*4.5,r*3.,1.)).r; ir=mix(ir,srgb(96.,40.,14.),smoothstep(.45,.75,tn(vec3(a*11.,r*9.,5.)).r)*.5); ir=mix(ir,srgb(255.,240.,206.),smoothstep(.026,.0,abs(pd-.022))*.20);
  vec3 c=mix(ir,srgb(70.,26.,18.),smoothstep(.70,.84,r)); c=mix(c,vec3(.0025),pup); s.albedo=c; s.rough=.10; s.spec=.035; s.coat=1.; s.coatRough=.02; s.ao=mix(1.,.55,smoothstep(.1,.7,e.x)); return; }
 if(id==2){ float u=uv.x; vec3 tint=opal(uOs.w+vC.x*.30); vec3 c=mix(srgb(222.,160.,138.),srgb(250.,232.,214.),smoothstep(.18,.42,u)); float ri=smoothstep(.36,.46,u)*smoothstep(.66,.54,u); c=mix(c,srgb(255.,246.,232.),ri*.7); c=mix(c,srgb(150.,62.,56.),smoothstep(.60,.80,u)); c=mix(c,srgb(66.,20.,22.),smoothstep(.86,.97,u)); c=mix(c,tint,.16*smoothstep(.30,.05,u)+.06); s.albedo=c; s.ao=mix(1.,.30,smoothstep(.55,1.,u))*mix(.40,1.,smoothstep(.0,.25,u)); s.sss=vec3(.35,.18,.15); s.rough=.30; s.coat=.45; s.coatRough=.14; s.N=bumpN(s.N,s.pos,sin(atan(vQ.x,vQ.z)*18.)*.0006*smoothstep(.45,.75,u),1.); return; }
 vec3 q=vQ; float along=vC.x; // + mantle, - arms
 float near=smoothstep(6.5,1.4,dist),w1=tfbm(q*8.+1.)*.5+.5,w2=tfbm(q*21.+5.)*.5+.5,w3=tfbm(q*63.+2.)*.5+.5; float clock=uOs.w+along*.30+.16*(w1-.5);
 vec3 A=opal(clock),Bc=opal(clock+.13); vec3 c=mix(A,Bc,smoothstep(.36,.62,w1+.35*(w2-.5)));
 float band=.5+.5*sin(along*13.+uTime*7.5); c*=mix(1.,.40+.60*smoothstep(.25,.75,band+(w2-.5)*.9),.55*uOs.y+.2); // dark bands racing down the arms
 float h=opap(q);
 vec3 ce=wor3(q*24.+1.5*vec3(w2,w3,w1)+.5*w3); float net=smoothstep(.24,.02,ce.y-ce.x)*smoothstep(.30,.62,w2+.5*(w1-.5)); c=mix(c*(1.+.30*smoothstep(.5,.1,ce.x)),c*vec3(.34,.22,.26),net*(.34+.36*smoothstep(.35,.65,w1))); // dark net between pale fields
 float mot=smoothstep(.56,.74,w2+.35*(w1-.5)); c=mix(c,c*vec3(1.25,1.35,1.3)+srgb(150.,104.,72.)*.22,mot*.55);
 float tip=smoothstep(.34,.80,h); c=mix(c,srgb(250.,232.,204.),tip*(.30+.45*smoothstep(.45,.6,w1))); // pale tips of the warts
 // pale spots: in clusters, from a pin head to a thumb nail, with ragged and partly missing dark rims
 float jag=.15*(w3-.5)+.13*(w2-.5),cl=smoothstep(.44,.62,tfbm(q*5.1+13.)*.5+.5+.12*(w2-.5)); vec3 sa=wor3(q*vec3(10.,12.,12.)+7.),sb=wor3(q*vec3(25.,29.,29.)+2.); float ra=(.10+.34*fract(sa.z*7.31))*step(.56,sa.z)*(.55+.45*cl),rb=(.12+.32*fract(sb.z*5.17))*step(.45,sb.z)*cl; float da=sa.x+jag,db=sb.x+jag*1.3;
 float pale=max(smoothstep(ra,ra-.09,da)*(.55+.40*fract(sa.z*31.7)),smoothstep(rb,rb-.12,db)*(.40+.55*fract(sb.z*23.1))),rim=max(smoothstep(ra+.13,ra+.02,da)*smoothstep(ra-.06,ra+.02,da)*step(.05,ra),.8*smoothstep(rb+.16,rb+.03,db)*smoothstep(rb-.08,rb+.03,db)*step(.05,rb))*smoothstep(.36,.60,w2+.3*(w3-.5));
#ifndef LITE
 { vec3 sc=wor3(q*57.+5.); float rc=(.16+.26*fract(sc.z*9.7))*step(.50,sc.z)*smoothstep(.15,.8,cl); pale=max(pale,smoothstep(rc,rc-.16,sc.x+jag)*.62); }
#endif
 c=mix(c,srgb(248.,228.,198.)*(.72+.45*w3),pale*.80); c*=1.-.55*rim;
 
#ifdef LITE
 vec3 ch=vec3(1.),c2=vec3(1.);
#else
 vec3 ch=wor3(q*190.),c2=wor3(q*88.+3.);
#endif
 float rad=.16+.30*band; c=mix(c,c*mix(vec3(.26,.10,.08),vec3(.80,.30,.08),step(.6,ch.z)),smoothstep(rad+.12,rad-.05,ch.x)*.65*near); c=mix(c,c*mix(vec3(.30,.09,.08),vec3(1.1,.55,.2),step(.55,c2.z)),smoothstep(rad+.04,rad-.10,c2.x)*.50); // chromatophores open and close
 float nv=sat(dot(s.N,s.V)); vec3 ir=hsv(fract(.46+.14*nv+.1*w2),.75,1.); s.sheen=ir*.20*smoothstep(.48,.78,w2); s.sheenRough=.4;
 float bmp=h*(id==0?max(vF.z,.0085):.0075)+(w3-.5)*.0030+(ch.x*.0010+(.5-c2.x)*.0016)*near; float fold=0.;
 if(id==1){ bmp*=mix(.55,1.,near); float under=smoothstep(-.05,.45,vC.z); c=mix(c,mix(srgb(236.,188.,164.),srgb(206.,120.,104.),w2*.8)*(.8+.3*w3),under*.88); fold=vF.x*(1.-ofold(vF.y,1.6*tn(vec3(q*9.)).r+.5)); c*=1.-.62*sat(fold*1.5); bmp-=fold*.0070; bmp-=smoothstep(.25,.0,vF.x)*(1.-under)*pow(abs(sin(vF.y*210.+5.*w2)),6.)*.0012;
  // where an arm bends, the skin on the inside is pushed into fine broken wrinkles and its warts stand closer
  float bd=sat(vF.x*1.6)*(1.-under); float wr=pow(abs(sin(vF.y*470.+7.*w2+9.*w1+3.*w3)),3.); bmp-=bd*wr*.0021*(.35+.9*w3); c*=1.-.30*bd*wr; bmp+=bd*pow(sat(1.-sb.x*1.5),2.)*.0035; }
 if(id==1){ float thin=smoothstep(.25,.95,vC.y); s.trans=c*vec3(1.05,.36,.20)*(.10+.55*thin+.45*pow(1.-nv,3.)); }
 if(id==3){ c*=.86; s.trans=c*vec3(.85,.34,.24); bmp+=tfbm(q*vec3(30.,9.,1.))*.004; }
 if(id==0){ float oc=length(vec2((q.y+.012)*1.05,q.z+.066))*step(.03,abs(q.x)); if(abs(q.x)>.03){ c=mix(c,srgb(246.,214.,170.),smoothstep(.031,.027,oc)*smoothstep(.019,.023,oc)*.8); c=mix(c,srgb(26.,8.,14.),smoothstep(.021,.017,oc)*.92); } bmp+=vF.x*vF.y*.030; c*=1.-.35*smoothstep(.02,.12,vF.x)*smoothstep(.2,-.6,vF.y); } // the dark false eye below the true one
 s.albedo=max(c,vec3(0.)); s.sss=c*vec3(.42,.20,.16); bmp-=.00030*smoothstep(.24,.0,c2.y-c2.x)*smoothstep(.35,.70,w2+.4*(w3-.5))*near; s.N=bumpN(s.N,s.pos,bmp,1.); s.ao=(.60+.40*smoothstep(-.05,.30,h+.25*w3))*(1.-.55*sat(fold)); float wt=smoothstep(.34,.66,tfbm(q*11.+31.)*.5+.5+.22*(w2-.5)+.10*(w3-.5)); /* 1 = the slime film has broken, matt skin */ s.coat=mix(.62,.10,wt); s.coatRough=mix(.11,.30,wt)+.08*w3; s.rough=mix(.27,.58,wt)+.06*(w2-.5); if(id==1) s.coat*=mix(.22,1.,smoothstep(-.40,.20,s.N.y)); /* the undersides lie against each other: no glitter from the light below */
 if(id==0){ s.ao*=mix(.6,1.,smoothstep(-.11,.02,q.y)); float ring=length(vec2(q.y-${EYE[1]},q.z-${EYE[2]}))+.05*smoothstep(.066,.046,abs(q.x)); s.albedo=mix(s.albedo,srgb(64.,16.,16.),smoothstep(.047,.018,ring)*.66); } }` });
}
/** The performance. pose(zip, t) fills the arm texture from the slider's position. */
export class Octopus {
  constructor(W) {
    this.W = W; const M = new Mesher(), lo = !W.E.film; bodyGeo(M, lo); armGeo(M, lo); this.geo = M.geometry(); this.data = new Float32Array(N * 16 * 4); const t = this.tex = new THREE.DataTexture(this.data, N, 16, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    this.U = { tArm: { value: t }, uOM: { value: new THREE.Matrix4() }, uOs: { value: new THREE.Vector4() } }; this.mat = octoMat(W, this.U); this.item = W.add({ geometry: this.geo, material: this.mat, bounds: [0, 0, 0, 2.2] });
  }
  /** pull tab angle at time t: lifted, pulled taut, trembling a little with each heave */
  lift(t) { const p = this.phase(t); return .34 + .07 * Math.cos(p * TAU) + .02 * Math.sin(p * TAU * 3); }
  phase(t, zip) { return zip && zip.live ? zip.s / 4.6 : (t - 5.2) * 1.45; }
  pose(zip, t, ck = 0) {
    const tl = t + ck; const s = zip.s, S = zip.slider(s, t), p = this.phase(t, zip), c1 = Math.cos(p * TAU), s1 = Math.sin(p * TAU); const strain = smooth(-.2, .9, Math.sin((p - .12) * TAU)); // pulling hard while the slider catches up
    // haul frame: F travel, U up, X right of the traveller
    const o = S.p, F = S.z, Up = S.y, X = v3().crossVectors(Up, F); const W3 = (x, y, f) => [o.x + X.x * x + Up.x * y + F.x * f, o.y + X.y * x + Up.y * y + F.y * f, o.z + X.z * x + Up.z * y + F.z * f];
    const f0 = 1.43 + .125 * c1, y0 = .50 + .045 * Math.sin(p * TAU + .8), x0 = .05 * Math.sin(p * Math.PI + .4); const pitch = .20 + .10 * s1, yaw = .10 * Math.sin(p * Math.PI), roll = .10 * Math.sin(p * Math.PI + 1.2);
    const B = new THREE.Matrix4().makeBasis(X, Up, F).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(-pitch)).multiply(new THREE.Matrix4().makeRotationZ(roll)); const c = W3(x0, y0, f0); B.scale(v3(1.25, 1.25, 1.25)); B.setPosition(c[0], c[1], c[2]); this.U.uOM.value.copy(B);
    const br = ((p + .12) % 1 + 1) % 1, pulse = br < .30 ? .115 - .285 * smooth(0, .30, br) : -.17 + .285 * smooth(.34, 1, br); /* squeezed out in a third of a beat, filled in two */ this.U.uOs.value.set(p, strain, pulse, p * .17 + .02 + ck * .16);
    const bp = (x, y, z) => { const q = v3(x, y, z).applyMatrix4(B); return [q.x, q.y, q.z]; };
    // the pull tab in world space: axis T from the hinge outward, width X, face normal K
    const Pm = S.pull, h0 = v3(0, 0, 0).applyMatrix4(Pm), T = v3(0, 0, 1).transformDirection(Pm), K = v3(0, 1, 0).transformDirection(Pm), XX = v3(1, 0, 0).transformDirection(Pm), PL = zip.o.slider.pull; const tab = (x, n, l) => [h0.x + XX.x * x + K.x * n + T.x * l, h0.y + XX.y * x + K.y * n + T.y * l, h0.z + XX.z * x + K.z * n + T.z * l];
    // where each arm holds: centre of its coil along the tab (fraction), turns, sense, half width it wraps, what its tip does
    const G = [[.86, 1.7, 1, 1, 0], [.74, 1.6, -1, 1, 1], [.62, 1.55, 1, 1, 2], [.44, 1.4, -1, .72, 3], [.50, 1.45, 1, .72, 4], [.68, 1.6, -1, 1, 5], [.80, 1.65, 1, 1, 6], [.92, 1.75, -1, 1, 7]]; const D = this.data;
    for (let a = 0; a < 8; a++) {
      const R = ROOT[a], g = G[a], L = 1.38 + .10 * Math.sin(a * 2.1), rb = .0520; const pts = [], ora = []; const ax = bp(0, -.01, -.5); const add = (q, or) => { pts.push(q); ora.push(or); };
      const ang = Math.atan2(R[0], R[1] + .012), sx = Math.sin(ang), sy = Math.cos(ang); const wr = (k, f) => Math.sin(p * TAU * k + a * 1.7 + f) * .5 + Math.sin(tl * 2.3 + a * 2.9 + f * 2) * .5;
      add(bp(R[0] * .7, R[1] * .7, -.06), [-sx, -sy]); add(bp(R[0], R[1], -.135), [-sx, -sy]); const sp = .042 * (1.15 - .75 * strain) * [1.25, .70, 1.1, .55, 1.3, .80, 1.0, .62][a]; // arms bow outward when slack, straighten when they pull
      add(bp(R[0] * 1.45 + sx * sp * .6, R[1] * 1.40 + sy * sp * .6, -.25), [-sx, -sy]);
      const l0 = g[0] * PL, turns = g[1] * .70, sg = g[2], hw = PL * .19 * (g[3]) + .018, hn = PL * .045 * .5 + .020, st = Math.atan2(sy * .6, sx) ; // coil starts on the side the arm comes from
      const start = tab(Math.cos(st) * hw * 1.2, Math.sin(st) * hn * 1.9, l0 + .06), b2 = pts[2]; for (const k of [.33, .68]) { const w = .034 * wr(1, k * 5) * (1 - strain * .6); const bow = Math.sin(k * 3.14) * sp * 1.15; add([lerp(b2[0], start[0], k) + X.x * (sx * bow + w), lerp(b2[1], start[1], k) + sy * bow * .8 - .012 * (1 - strain) + w * .5, lerp(b2[2], start[2], k)], [-sx, -sy]); }
      const nc = 13; for (let i = 0; i <= nc; i++) { const q = i / nc, f = st + sg * q * turns * TAU, rr = 1 - .12 * q; const e = Math.cos(f), n = Math.sin(f); add(tab(Math.sign(e) * Math.pow(Math.abs(e), .8) * hw * rr, n * hn * (1.25 - .25 * q) * 1.5, l0 + .045 - q * .115 * (1 + .4 * (a & 1))), ['c', l0 + .045 - q * .115]); }
      // the free tip: leaves the tab and curls in a loose spiral, alive
      const e = pts[pts.length - 1], d = pts[pts.length - 2]; let dir = v3(e[0] - d[0], e[1] - d[1], e[2] - d[2]).normalize(); const side = Math.cos(st + sg * turns * TAU) >= 0 ? 1 : -1; const out = v3().addScaledVector(XX, side * (.75 + .3 * wr(1, 2))).addScaledVector(Up, .55 + .35 * wr(1, 4) + (a < 2 || a > 5 ? .35 : -.10)).addScaledVector(F, -.55 - .25 * Math.sin(a * 1.9)).normalize(); let cur = v3(...e), axis = v3().crossVectors(out, Up).normalize(); if (a % 3 === 0) axis.negate(); const curl0 = 5 + 3 * wr(1, 1); for (let i = 1; i <= 16; i++) { const q = i / 16; dir.lerp(out, .30 * (1 - q)).normalize(); dir.applyAxisAngle(axis, (curl0 * .02 + q * q * .62) * (1 + .25 * wr(1, 3))); cur = cur.clone().addScaledVector(dir, .036 * (1 - .35 * q)); const y = Math.max(cur.y, o.y + .03); cur.y = y; add([cur.x, cur.y, cur.z], 'k'); }
      this.fit(a, pts, ora, L, rb, { X, Up, B, tab, axis, sx, sy });
    }
    this.tex.needsUpdate = true; const q = this.item, sph = this.geo.boundingSphere; sph.center.set(...W3(0, .4, .8)); sph.radius = 2.7;
  }
  fit(a, pts, ora, L, rb, C) { // Catmull-Rom through the control points, then equal arc length nodes
    const P = [], O = []; const n = pts.length, M = 12; const { X, Up, tab, axis } = C; const cr = (p0, p1, p2, p3, t) => .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); const B = C.B.elements;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < M; k++) { const t = k / M, p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)]; P.push([0, 1, 2].map(d => cr(p0[d], p1[d], p2[d], p3[d], t))); const q = t < .5 ? i : i + 1; O.push(ora[q]); } P.push(pts[n - 1]); O.push(ora[n - 1]);
    const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const tot = len[len.length - 1], D = this.data; let j = 0; const Q = [], PR = [], at = []; let or = null; const raw = [];
    for (let i = 0; i < N; i++) { const s = i / (N - 1) * tot; while (j < len.length - 2 && len[j + 1] < s) j++; const f = clamp((s - len[j]) / Math.max(len[j + 1] - len[j], 1e-9)); const A = P[j], Bq = P[j + 1]; at.push(j); Q.push([lerp(A[0], Bq[0], f), lerp(A[1], Bq[1], f), lerp(A[2], Bq[2], f)]); const g = O[j]; let v; if (g[0] === 'c') { const c = tab(0, 0, g[1]); v = v3(c[0] - Q[i][0], c[1] - Q[i][1], c[2] - Q[i][2]).normalize(); } else if (g === 'k') v = null; else v = v3(B[0] * g[0] + B[4] * g[1], B[1] * g[0] + B[5] * g[1], B[2] * g[0] + B[6] * g[1]).normalize(); raw.push(v); }
    for (let i = 0; i < N; i++) { const T = v3(Q[Math.min(i + 1, N - 1)][0] - Q[Math.max(i - 1, 0)][0], Q[Math.min(i + 1, N - 1)][1] - Q[Math.max(i - 1, 0)][1], Q[Math.min(i + 1, N - 1)][2] - Q[Math.max(i - 1, 0)][2]).normalize(); let w = raw[i]; if (!w) { const T2 = v3(Q[Math.min(i + 3, N - 1)][0] - Q[i][0], Q[Math.min(i + 3, N - 1)][1] - Q[i][1], Q[Math.min(i + 3, N - 1)][2] - Q[i][2]).normalize(); w = T2.sub(T); if (w.length() < .02) w = or ? or.clone() : v3(0, -1, 0); else w.normalize(); } const pq = O[at[i]]; PR.push(pq[0] === 'c' ? 1 : 0); if (!or) or = w.clone(); or.lerp(w, .28); or.addScaledVector(T, -or.dot(T)).normalize(); const q = i / (N - 1); const r = (rb * (Math.pow(1 - q, .82) * .90 + .10 * (1 - q)) + .0026) * (.16 + .84 * smooth(0, .052, q)); const k = (a * N + i) * 4, m = ((a + 8) * N + i) * 4; D[k] = Q[i][0]; D[k + 1] = Q[i][1]; D[k + 2] = Q[i][2]; D[k + 3] = r; D[m] = or.x; D[m + 1] = or.y; D[m + 2] = or.z; D[m + 3] = 0; }
    for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += PR[clamp(i + k, 0, N - 1)]; D[((a + 8) * N + i) * 4 + 3] = s / 7; }
  }
}
