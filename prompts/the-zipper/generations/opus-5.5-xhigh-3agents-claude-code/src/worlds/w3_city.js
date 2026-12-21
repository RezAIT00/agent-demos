import * as THREE from 'three';
import { Zip } from '../zip/zip.js';
import { CROSS } from '../film/ifaces.js';
import { curve, clamp } from '../engine/util.js';
import { LightField, CU0, CL, CV, KERB, ZX } from './city/lights.js';
import { facadeMat } from './city/facade.js';
import { RoofField, GL_ROOFMAP, GL_ROOFLIGHT } from './city/roofs.js'; // after facade.js, which it needs
import { GL_STREET, buildGround, buildBlocks, buildViaduct } from './city/street.js';
import { buildPeople } from './city/people.js';
import { buildTrain, TL } from './city/train.js';
import { buildCars } from './city/cars.js';
import { buildWeather } from './city/weather.js';
import { keyPath, liteZip, nearFirst } from './ocean/kit.js';
import { throughOpening, gapUniforms, GAP_GLSL, GAP_BOUNDS } from './ocean/gap.js';

// the train takes up the slack while the camera is still over the dunes and runs at about 47 m/s down the avenue
const base = curve([[15.5, 0], [16.2, 6], [17.0, 26], [18.0, 62], [19.0, 106], [20.0, 152], [21.0, 200], [22.0, 250], [22.7, 286], [23.8, 338]]);
const GL_REFL = `
// what polished metal sees: the ray is followed to the building fronts (signs and lit windows as sharp shapes), to the lit end of the train, or to the night sky; downwards it bounces off the wet street, unless it meets the house front before that
vec3 streetRefl(vec3 p,vec3 R,float ro){ vec3 o=p,q=R; float k=1.,sx=q.x<0.?-1.:1., t=max(14.-sx*o.x,.3)/max(abs(q.x),.025);
  if(q.y<0.){ float g=max(p.y,0.)/max(-q.y,.03); if(g<t){ o=p+q*g; q.y=-q.y; k=.26; t-=g; } } t=max(t,.02); vec3 H=o+q*t; float bl=(.012+ro*.55)*min(t,60.);
  vec3 c=mix(vec3(.16,.050,.15),vec3(.026,.022,.070),smoothstep(0.,.65,q.y));
  float wall=smoothstep(44.,28.,H.y)*smoothstep(300.,90.,t); if(wall>.001){ vec3 A=neonAt(vec3(sx*11.5,min(H.y,30.),H.z)); A/=1.+.10*dot(A,vec3(.3,.55,.15));
    vec2 g=vec2(H.z/3.7,0.); float cx=floor(g.x); vec3 h0=h33(vec3(cx,sx,11.)); g.y=H.y/(3.4+3.*h0.x)+h0.y; vec2 id=floor(g),f=(fract(g)-.5)*vec2(3.7,3.4+3.*h0.x); vec3 h=h33(vec3(id,sx+20.)); vec2 b=vec2(.45+1.0*h.y,.5+1.2*h.z); vec2 e=abs(f)-b; float d=length(max(e,0.))+min(max(e.x,e.y),0.);
    float on=step(.48,h.x), box=smoothstep(bl+.03,-bl-.03,d), tube=smoothstep(.10+bl,0.,abs(d+.12))*.16/(.10+bl);
    vec2 w=vec2(H.z/1.7,H.y/3.2); vec3 hw=h33(vec3(floor(w),sx+40.)); vec2 fw=abs(fract(w)-.5)*vec2(1.7,3.2); float win=step(.62,hw.x)*smoothstep(bl,-bl,fw.x-.48)*smoothstep(bl,-bl,fw.y-.85);
    c=mix(c,A*(.05+on*(box*.55+min(tube,1.6)*1.5))+win*(1.-on*box)*mix(vec3(1.5,.85,.38),vec3(.55,.80,1.2),step(.8,hw.y))*.55,wall); }
  if(q.z<-.02){ float tz=(uTr.x-o.z)/q.z; if(tz>0.&&tz<t){ vec3 T=o+q*tz; float bt=(.012+ro*.55)*min(tz,60.)+.03; float face=smoothstep(bt,-bt,abs(T.x)-1.45)*smoothstep(bt,-bt,abs(T.y-9.3)-1.75); vec2 u=vec2(abs(T.x),T.y-9.75); float gl=smoothstep(bt,-bt,max(abs(abs(u.x-.48)-.48)-.34,abs(u.y)-.62)); c=mix(c,vec3(.42,.36,.30)+gl*vec3(3.4,2.5,1.45),face); } }
  return c*k; }
`;
// neon flex along both tapes: a = metres from the teeth, u = metres along the zipper
const GL_FLEX = `
const vec3 FLEX=vec3(1.,.025,.30);
vec3 flexGlow(float a,float u){ float d=abs(a-1.12); return FLEX*(.50/(1.+pow(d/.30,2.)))*smoothstep(2.6,.6,d)*(.82+.18*sin(u*.9-uTime*7.)); }
vec3 flexTape(float a,float u,float h){ float d=abs(a-1.12)/.055; vec3 c=flexGlow(a,u)*(.45+.75*h); if(d<1.){ float k=sqrt(1.-d*d); c=mix(FLEX,vec3(1.,.72,.80),.55*k*k)*(3.+5.*k)*(.82+.18*sin(u*.9-uTime*7.)); } return c; }
`;
const ARM = 8.6; // horizontal length of the tow arm
export async function create(E) { const HQ = E.film;
  const tm = [], T0 = performance.now(), mark = n => tm.push(n + ' ' + Math.round(performance.now() - T0));
  // dive between the roofs, run beside the lit train low over the wet lanes, fall back behind the slider, look down into the opening
  const cam = [
    { t: 17.75, p: [7.5, 70, -192], look: [1, 8, -246], fov: 62, focus: 60 }, { t: 18.5, p: [9.2, 29, -236], look: [1.5, 8, -282], fov: 61, focus: 40 }, { t: 19.15, p: [7.9, 11.4, -276], look: [2.8, 9.2, -316], fov: 60, focus: 14 }, { t: 19.85, p: [7.1, 7.7, -302], look: [3.0, 7.5, -334], fov: 61, focus: 12 },
    { t: 20.6, p: [5.2, 12.4, -323], look: [.6, 6.6, -349], fov: 60, focus: 20 }, { t: 21.7, p: [-1.8, 16.8, -366], look: [0, -.6, -394], fov: 60, focus: 28 }, { t: CROSS[3], p: [0, 0, ZX], dir: [0, -1, -.45], up: [0, .4, -1], fov: 62, focus: 30 }];
  const U = { uTr: { value: new THREE.Vector4(0, -50, 1, 0) }, uTs: { value: new THREE.Vector4(0, 0, 0, 1) }, uSpk: { value: new THREE.Vector4() }, uTa: { value: new THREE.Vector3() }, uTb: { value: new THREE.Vector3(0, 1, 0) } };
  const LF = new LightField(), RF = new RoofField(), hold = { A: { value: null }, B: { value: null }, R: { value: null } };
  // the field is filled while the street is being built; its GLSL only needs the constant layout, so a first empty bake is avoided by asking for the source
  const src = new LightField().source();
  const W = E.world({ id: 3, name: 'city', near: .12, far: 2600, shadowDepth: 120, ao: { radius: .9, strength: 1.15, max: .1 }, sun: { dir: [.2, .9, .2], color: [0, 0, 0], off: true },
    uniforms: { tLA: hold.A, tLB: hold.B, tRf: hold.R, uTr: U.uTr, uTs: U.uTs, uTf: { value: 0 } }, uniformDecl: 'uniform float uTf;\n' + src + GL_ROOFMAP, common: GL_REFL + 'float gNe=1.; // how much of the street light reaches this surface (0 inside the train)\nfloat gWet=0.; // 1 on the wet street: its highlights come from the planar mirror, not from the blurred light field\n',
    sky: `vec3 sky(vec3 d){ float h=d.y; if(h<-.02) return vec3(.030,.016,.045); vec2 p=d.xz/(max(h,0.)+.16); float n=tfbm(vec3(p*.9+vec2(uTime*.03,0.),1.))+.5*tfbm(vec3(p*2.6+vec2(uTime*.05,3.),5.)); float az=atan(d.x,-d.z); vec3 lo=mix(vec3(.62,.16,.46),vec3(.16,.26,.62),.5+.5*sin(az*2.+.6)); lo=mix(lo,vec3(.62,.28,.12),.35+.35*sin(az*3.+2.)); vec3 hi=vec3(.075,.060,.20); vec3 c=mix(lo*.40,hi,smoothstep(-.05,.55,h)); return c*(.36+.72*smoothstep(-.5,.7,n)); }`,
    envSky: `vec3 envSky(vec3 d){ float h=d.y; vec3 c=mix(vec3(.055,.028,.085),vec3(.018,.016,.050),smoothstep(0.,.7,h)); float sd=abs(d.x)/max(length(d.xz),1e-3); float wall=smoothstep(.12,.30,sd)*smoothstep(.86,.55,h); float az=atan(d.x,-d.z); vec2 g=vec2(az*9.,h*6.5+h11(floor(az*9.))*3.); vec2 id=floor(g),f=fract(g); vec3 k=h33(vec3(id,5.)); float on=step(.46,k.x)*smoothstep(.06,.12,f.x)*smoothstep(.06,.12,.80-f.x)*smoothstep(.05,.10,f.y)*smoothstep(.05,.10,.94-f.y); vec3 nc=k.y<.24?vec3(1.,.04,.32):k.y<.46?vec3(.03,.62,1.):k.y<.64?vec3(1.,.36,.05):k.y<.80?vec3(.45,.10,1.):k.y<.90?vec3(.06,1.,.40):vec3(1.,.82,.55); c+=nc*on*wall*step(0.,h)*(1.2+5.*k.z*k.z); if(h<0.) c=mix(c,vec3(.050,.026,.065),smoothstep(0.,-.25,h)); return c; }`,
    air: 'void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){ float od=airOD(ro,rd,d,0.,55.)*.0014+d*.00032; T=vec3(exp(-od)); I=(1.-T)*mix(vec3(.17,.06,.19),vec3(.055,.050,.17),smoothstep(-.05,.5,rd.y)); }',
    light: GL_ROOFLIGHT + `void extraLight(Surf s,inout vec3 dif,inout vec3 spc){ vec3 p=s.pos+s.N*.45; vec3 A=neonAt(p)*gNe; A*=mix(.38,1.,smoothstep(.05,1.1,dot(A,vec3(.3,.55,.15)))); vec4 D=neonDir(p); float f=D.w; vec3 da=s.albedo*(1.-s.metal); roofLight(s,da,dif,spc); Surf q=s; q.rough=max(s.rough,.42); q.coatRough=max(s.coatRough,.42); q.spec=s.spec; vec3 sp=vec3(0.); float ch=s.metal*smoothstep(.34,.16,s.rough); if(f>.01) litDir(q,D.xyz,A*f*1.5,1.,dif,sp); spc+=sp*.55*(1.-.94*gWet)*(1.-.88*ch); if(ch>.01){ vec3 R=reflect(-s.V,s.N); spc+=s.albedo*ch*streetRefl(s.pos,R,s.rough)*s.ao; } float cc=s.coat*smoothstep(.12,.05,s.coatRough)*gNe; if(cc>.01){ float nv=max(dot(s.N,s.V),0.),cf=(.04+.96*pow(sat(1.-nv),5.))*cc; spc+=streetRefl(s.pos,reflect(-s.V,s.N),s.coatRough+.02)*cf*1.5*s.ao; } vec3 am=A*(1.-.8*f)*.19*s.ao; sp=vec3(0.); dif+=da*am; if(gWet>.01){ float hi=smoothstep(.30,.85,s.V.y)*gWet; dif+=A*(.014+.052*smoothstep(-.30,.40,tfbm(vec3(s.pos.xz*.55,3.))))*hi*(.30+.70*smoothstep(.02,.18,s.rough)); } spc+=mix(vec3(s.spec),s.albedo,s.metal)*A*.07*s.ao*(1.-.8*gWet)*(1.-.85*ch); if(dot(s.trans,s.trans)>0.) dif+=s.trans*A*.20;
 vec3 L; vec3 T=trainAt(s.pos,L)*gNe; sp=vec3(0.); litDir(q,L,T,1.,dif,sp); spc+=sp*.6*(1.-.95*ch); vec3 d=uTs.xyz-s.pos; float r2=dot(d,d)+.3; float bl=.5+.5*sin(uTime*43.+sin(uTime*71.)*2.); litDir(q,d/sqrt(r2),vec3(.65,.80,1.)*uTs.w*30.*bl/(r2*(1.+r2*.012)),1.,dif,spc); }` });
  W.glow = [.85, .28, 1.0]; W.holeGlow = [.24, .30, .22]; // misty forest far below, until the jungle itself is drawn
  // the avenue rolls open: each half of the road curls up and over, the houses lean back a few degrees
  const rest = (u, v) => [v, 0, CU0 - u]; let lift = .72; const z = new Zip(E, W, { name: 'city', L: CL, V: CV, flip: true, NU: 240, NV: 56, RU: 1200, RV: 176, rest, s: t => base(t), t0: 15.3, t1: 23.7, pull: () => z.pullHang(lift, 0), tooth: { reach: .84, engage: .36, h: .62, pitch: .72, gap: 0, res: HQ ? .72 : .42 }, slider: { len: 5.2, wedge: 1.35, pull: 4.6 },
    sim: { g: [0, 0, 0], K: .16, Kb: .03, damp: .10, drag: .012, force: `float rel=freed(uv.x),V=uD.y,s=uv.y<0.?-1.:1.,v0=abs(uv.y); float w=smoothstep(-1.,19.,rel); vec3 tg=r; if(w>0.){ float X=0.,Y=0.; const int n=12; for(int i=0;i<n;i++){ float q=v0+(V-v0)*(float(i)+.5)/float(n); float a=(.17*(1.-q/V)+2.70*pow(sat(1.-q/12.5),1.9)*(1.+.10*sin(uv.x*.21+s)))*w; X+=cos(a); Y+=sin(a); } float h=(V-v0)/float(n); tg=r+vec3(s*(V-X*h-v0),Y*h,0.); } float fl=sin(t*3.1+uv.x*.17+s*1.3)*.35*w*sat(1.-v0/12.); return (tg+vec3(0.,fl,0.)-x)*mix(140.,30.,w)-v*mix(14.,5.,w);` } });
  z.build({ common: GL_STREET + GL_FLEX, stitch: .34, tapeW: 1.35, hemW: 1.0, thick: .34, mirrorSheet: false, cols: HQ ? 170 : 90, rows: HQ ? 1200 : 560, fibres: HQ ? 9000 : 2200, topOpts: { defines: { MIRROR: 1 } }, lift: `return .14*smoothstep(${KERB.toFixed(2)},${(KERB + .16).toFixed(2)},abs(uv.y))*smoothstep(0.,.3,sideSt(r.z))-zTh(abs(uv.y))*.5*smoothstep(2.6,3.5,abs(uv.y));`,
    sheet: 'float fl=smoothstep(.10,.015,vLoose)*smoothstep(.0012,.0001,1.-vZn.y); streetSurf(s,rest.xz,fl); s.emit+=flexGlow(abs(uv.y)-uZd.w,uv.x)*(.35+.65*(1.-s.rough));',
    lining: `vec2 p=vec2(uv.x,abs(uv.y)); float q=tfbm(vec3(uv*.35,1.)); vec2 g=vec2(p.x*1.15,p.y*.36); g.y+=.5*mod(floor(g.x),2.)+h11(floor(g.x))*.6; vec2 c=floor(g),f=fract(g); vec3 h=h33(vec3(c,3.)); float dr=smoothstep(.045,.02,abs(f.x-.5))*smoothstep(.12+.3*h.x,.2+.3*h.x,f.y)*smoothstep(.92,.86,f.y); float w1=sin(p.x*31.)*sin(p.y*31.); vec3 a=mix(vec3(.020,.026,.115),vec3(.055,.030,.16),.5+.5*q); vec3 col=mix(a,vec3(.62,.66,.74),dr*.85); s.albedo=col; s.rough=mix(.30,.18,dr); s.metal=dr*.7; s.sheen=a*1.2; s.coat=.6; s.coatRough=.12; s.N=bumpN(s.N,s.pos,w1*.0012+dr*.008+q*.01,1.);`,
    tooth: `float n=tfbm(o*4.+id*40.); s.metal=1.; s.albedo=vec3(.84,.86,.90)*(.94+.08*n); s.rough=.06+.06*smoothstep(0.,.6,n); vec2 d=vec2(o.x+.02,o.z); float r0=length(d),top=step(.20,o.y); float ring=smoothstep(.012,.0,abs(r0-.085))*top; vec3 lc=id<.34?vec3(1.,.05,.32):id<.67?vec3(.04,.75,1.):vec3(1.,.45,.06); if(top>.5&&r0<.07){ s.metal=0.; s.albedo=vec3(.05); s.rough=.05; s.emit=lc*(5.+9.*exp(-r0*r0*900.)); } s.albedo*=1.-.6*ring; s.N=bumpN(s.N,s.pos,-ring*.01,1.);`,
    slider: `float n=tfbm(o*1.6); s.metal=1.; s.albedo=vec3(.84,.86,.90); s.rough=.05+.05*smoothstep(0.,.6,n); float st=tfbm(o*3.+4.); s.rough=mix(s.rough,.17,smoothstep(.40,.65,st)); s.N=normalize(s.N+.035*vec3(tfbm(o*.55+3.),0.,tfbm(o*.55+19.))); float e=abs(abs(o.x)-(.62+.22*smoothstep(1.,-1.6,o.z)))-.022; if(o.y>.3&&abs(o.z)<2.0&&e<0.){ s.metal=0.; s.albedo=vec3(.02); s.emit=mix(vec3(1.,.05,.35),vec3(.05,.7,1.),smoothstep(-1.6,1.6,o.z))*7.; }`,
    pullSurf: `float n=tfbm(o*2.); s.metal=1.; s.albedo=vec3(.84,.86,.90); s.rough=.05+.07*smoothstep(0.,.6,n); s.N=normalize(s.N+.03*vec3(tfbm(o*.6+7.),0.,tfbm(o*.6+29.)));`, tapeCol: '(s.emit=flexTape(a,uv.x,h),vec3(.055,.058,.075))', threadCol: 'vec3(.70,.72,.78)', fibreCol: 'vec3(.35,.36,.42)' });
  liteZip(W, z); mark('zip'); const path = keyPath(cam), dist = (x, y, zz) => { let m = 1e9; for (const p of path) m = Math.min(m, (x - p[0]) ** 2 + (y - p[1]) ** 2 + (zz - p[2]) ** 2); return Math.sqrt(m); };
  const fm = (set, name) => facadeMat(W, set, name), info = {}; info.blocks = buildBlocks(W, fm, LF, dist, RF); hold.R.value = RF.bake(); info.roofLights = RF.L.length; mark('blocks'); info.viaduct = buildViaduct(W, fm, LF, dist); mark('viaduct'); const b = LF.bake(); hold.A.value = b.A; hold.B.value = b.B; info.lights = LF.L.length; mark('lights');
  info.people = buildPeople(W, dist); mark('people'); info.cars = buildCars(W, dist); mark('cars'); const train = buildTrain(W, U); mark('train'); buildGround(W); const gu = gapUniforms(); buildWeather(W, U, gu); mark('weather');
  let ls = 0, lc = 0, lv = 0; const pose = (t, ck) => { const s = z.s = z.live ? z.sLive : z.o.s(t), P = z.slider(s, t); const zr = P.p.z - ARM; if (ck > lc) lv += (clamp(Math.abs(s - ls) / (ck - lc), 0, 60) - lv) * .2; ls = s; lc = ck; const v = z.live ? lv : ck ? 0 : (base(t + .05) - base(t - .05)) / .1; U.uTr.value.set(zr, zr - TL, 3.3, 0); U.uTs.value.set(1.44, 8.03, zr - 2.7, clamp(v / 22, .15, 1)); U.uSpk.value.set(v, P.p.z, 0, 0);
    U.uTb.value.set(0, 8.86, zr + .40); const pivot = new THREE.Vector3(0, z.o.slider.height * .5 + z.o.slider.len * .105, z.o.slider.len * .12).applyMatrix4(P.m); lift = Math.atan2(U.uTb.value.y - pivot.y, pivot.z - U.uTb.value.z); const P2 = z.slider(s, t); U.uTa.value.set(0, 0, z.o.slider.pull * .67).applyMatrix4(P2.pull); train.set(zr); };
  W.cam = cam; W.portal = () => { const st = z.strips(9, (u, s) => Math.min(6.2, (s - u) * .42)); return st.length ? { strips: st, color: [1.0, 3.6, 1.25], near: .6, far: 160, offset: .8, tan: 2.6 } : null; };
  W.mirror = () => ({ n: [0, 1, 0], d: 0, res: HQ ? .5 : .4 }); W.visFocus = (t, c) => { const q = c.pos.clone().addScaledVector(c.fwd, 34); return { c: [q.x, clamp(q.y, 0, 60), q.z], r: 52, near: 120, far: 80 }; };
  const movers = [...info.people.movers, ...info.cars.movers]; let moved = false; W.update = (t, ctx) => { const ck = ctx && ctx.clock || 0; W.U.uTf.value = t; pose(t, ck); if (!HQ) nearFirst(W); if (ck || moved) { for (const m of movers) { const a = m.zc + m.v * (t - 20 + ck * m.k); m.it.geometry.boundingSphere.center.z = ck ? a + Math.floor((m.top - a) / m.len) * m.len : m.zc; } moved = ck > 0; } }; W.bake = () => z.bake(); W.buildEnv(); mark('env'); W.parts = { z, info, tm, LF }; throughOpening(W, [3, .7, 56], gu); return W;
}
