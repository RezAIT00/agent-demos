import * as THREE from 'three';
import { Zip } from '../zip/zip.js';
import { gridSurface, rng, smooth, clamp, merge, Inst, instanced } from '../engine/util.js';
import { LIP, VW, ZL, U0, ZMAX, ZLOW, XLOW, SUN, sliderS, cliff, bed, riverX, CAM } from './jungle/layout.js';
import { FALL_GL, WALL, SHEET, LIFT, bakeWater, bakePlumes, ledgeMap } from './jungle/water.js';
import { rainbowTexture } from './jungle/rainbow.js';
import { LEAF_COMMON, LEAF_SURF } from './jungle/leaves.js';
import { plant, fringe, lowland } from './jungle/scatter.js';
import { JADE_GL, TOOTH, SLIDER, PULL } from './jungle/jade.js';
import { macaws } from './jungle/haul.js';
import { morphos, neonRain } from './jungle/extras.js';
import { liteZip } from './ocean/kit.js';
import { throughOpening, gapUniforms, GAP_GLSL, GAP_BOUNDS } from './ocean/gap.js';
import { fineFibres } from './ice/hair.js';
import { veil } from './jungle/veil.js';
import { boulders } from './jungle/boulders.js';
import { canopy, wakeMap, RIVER, RIVER_SURF } from './jungle/canopy.js';

const SKY = /* glsl */`
vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=mix(vec3(1.05,1.22,1.28),vec3(.20,.46,1.05),1.-exp(-y*2.6)); 
  if(d.y>.02){ vec2 p=d.xz/(d.y+.12)*1.35+vec2(uTime*.004,3.); float n=tfbm(vec3(p,1.7)),m=tfbm(vec3(p*2.7,5.2)); float k=n+.35*m; float cov=smoothstep(.02,.42,k); float lit=sat(.62+1.1*(tfbm(vec3(p+uSunDir.xz*.35,1.7))-n)*-1.); vec3 cl=mix(vec3(.62,.72,.86),vec3(1.9,1.86,1.76),lit); c=mix(c,cl,cov*smoothstep(.02,.16,d.y)*.92); }
  float s=max(dot(d,uSunDir),0.); c+=uSunCol*(.55*pow(s,900.)+.022*pow(s,24.)); 
  vec3 g=mix(vec3(.09,.17,.06),vec3(.16,.24,.18),sat(-d.z*.5+.5)); return mix(g,c,smoothstep(-.05,.06,d.y)); }`;
const AIR = /* glsl */`
void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){ float od=airOD(ro,rd,d,0.,60.)*.00030+d*.00012; T=exp(-od*vec3(.85,1.,1.25)); float cs=dot(rd,uSunDir); vec3 L=vec3(.62,.92,1.16)*(.75+.25*rd.y)+uSunCol*.016*(1.+2.*pow(max(cs,0.),6.)); I=L*(1.-T); }`;
const MIST = /* glsl */`
uniform sampler2D uBow;
vec3 bow(float a){ return texture(uBow,vec2((a-30.)/32.,.5)).rgb*step(30.5,a)*mix(.22,1.,smoothstep(38.6,40.4,a))*mix(1.,.16,smoothstep(47.,51.,a))+vec3(.006)*(1.-smoothstep(30.,31.,a)); }
// spray: it boils up where the curtain strikes and the wind of the falls carries it down the gorge; it spreads, tears into long shreds and thins out, and the river shows through. Shreds also leave the hems of the curtain
float spray(vec3 p){ float z=max(p.z,0.),y=max(p.y,0.); float hem=exp(-pow((abs(p.x-.5)-17.)/5.5,2.))*exp(-z/4.5)*smoothstep(150.,90.,p.y)*.55; float hg0=7.+10.*exp(-z/13.)+.09*z; if(y>6.*hg0&&hem<.004) return 0.;
  vec3 m=tn(vec3(p.x*.017+2.,p.y*.019,p.z*.013-uTime*.05)).rgb-.5; float x=p.x-.5+m.x*30.-(m.y*14.+3.)*smoothstep(8.,70.,z),wd=12.+.24*z; float env=(1.55*exp(-z/10.)+.50*exp(-z/46.)*(1.-exp(-z/8.)))*exp(-x*x/(2.*wd*wd))*exp(-y/(hg0*(.45+1.3*sat(m.z+.5)))); if(env+hem<.004) return 0.;
  vec3 q=vec3(p.x*.046,p.y*.044,p.z*.022)-vec3(.008,.07,.13)*uTime; float n=tn(q).r*.48+tn(q*2.3+1.7).r*.28+tn(q*5.1+.4).r*.16+tn(q*11.+.9).r*.08; float far=smoothstep(3.,50.,z),th=.39+.13*far+.10*sat(y/30.); return env*(.06+6.2*smoothstep(th,th+.25,n))+hem*1.6*smoothstep(.48,.72,n); }
vec4 medium(vec3 p,vec3 rd,float t){ float ins=smoothstep(-5.,1.,p.z); float wn=smoothstep(11.,5.,abs(p.x-.5))*smoothstep(25.6,26.9,uFt); float r=spray(p)*ins*(1.-.88*wn); /* dry cold air falls out of the opening */ float sd=smoothstep(16.,34.,abs(p.x))*exp(-max(p.z,0.)/120.); float haze=.00006*exp(-max(p.y,0.)/90.)+.0011*(p.x>0.?.45:1.)*sd*smoothstep(.50,.70,tn(p*vec3(.021,.034,.021)-vec3(.012,.006,.03)*uTime).r*.65+tn(p*.083+2.).b*.35)*smoothstep(165.,110.,p.y);
  float gy=(p.y-27.)/8.; haze+=.016*exp(-gy*gy)*smoothstep(34.,90.,p.z)*smoothstep(16.,26.,abs(p.x))*smoothstep(.54,.74,tn(p*vec3(.016,.030,.023)-vec3(.010,.002,.016)*uTime+3.).r*.55+tn(p*vec3(.057,.08,.061)+1.).g*.30+tn(p*.17+5.).b*.15); /* shreds of morning mist that hang over the crowns */
  float nf=1.-smoothstep(22.75,23.3,uFt); float nm=0.; vec3 nc=vec3(0.); if(nf>0.){ vec3 q=p*vec3(.31,.020,.31)+vec3(0.,uTime*.42,0.); nm=nf*.17*smoothstep(.99,.74,-rd.y)*exp(-max(140.-p.y,0.)/24.)*smoothstep(143.,136.,p.y)*exp(-(p.x*p.x+(p.z-135.)*(p.z-135.)*.6)/900.)*smoothstep(.36,.80,tn(q).r*.45+tn(q*vec3(2.3,1.7,2.3)+4.).r*.35+tn(q*vec3(5.1,4.,5.1)).r*.20); /* curtains of falling rain, 3 m wide and 50 m long, each lit by its own sign */ nc=mix(vec3(1.,.20,.58),vec3(.14,.72,1.),smoothstep(.40,.60,tn(q*.55+3.).b)); nc=mix(nc,vec3(1.,.58,.20),smoothstep(.56,.70,tn(q*.63+9.).r)); }
  float up=r>.15?spray(p+uSunDir*5.)+.6*spray(p+uSunDir*12.):0.; float s=(r*.075+haze)*ins; float sh=sunShadow(p,vec3(0.,1.,0.),gl_FragCoord.xy); float c=dot(rd,uSunDir); float ph=.115+.10*pow(max(c,0.),4.)+.03*pow(max(-c,0.),8.);
  vec3 E=uSunCol*sh; vec3 a=vec3(.56,.78,.88); vec3 I=E*ph*(.30+.95*exp(-up*.75))+a*(.34+.22*exp(-up)); vec3 Lm; I+=portalE(p,vec3(0.,0.,1.),Lm)*.16;
  /* the rainbow lives in the drops: many where the curtain falls and in every shred of spray, few over the dry rock, none before the tape, the stones and the hand, which hang nearer than the wet air */
  float ang=degrees(acos(clamp(dot(rd,-uSunDir),-1.,1.))),drops=0.,band=0.; vec3 bw=vec3(0.); if(ang<61.5&&uFt<27.9){ vec2 q=p.xy-rd.xy*((p.z-1.2)/min(rd.z,-.05)); float sy=uZs.x+3.,hw=mix(3.9,5.3,smoothstep(sy+6.,sy+3.,q.y))+min(max(sy-6.-q.y,0.)*.35,9.),zm=smoothstep(hw-.3,hw+.6,abs(q.x));
    if(zm>0.){ float kn=smoothstep(36.,39.,ang)*smoothstep(56.,52.,ang),nb=1.; if(kn>0.){ nb=tn(p*vec3(.034,.022,.034)+vec3(-.006,.045,-.03)*uTime+6.).r*.62+tn(p*vec3(.090,.055,.090)+vec3(-.01,.10,-.05)*uTime+1.).g*.38; nb=mix(1.,.35+1.3*smoothstep(.36,.64,nb),kn); }
      drops=zm*ins*(1.-.5*wn)*(.0112*mix(.62,1.,smoothstep(36.,15.,abs(p.x-.5)))*nb*exp(-max(p.y-6.,0.)/58.)*exp(-max(p.z,0.)/24.)+.0022*min(r,2.5)); bw=bow(ang); band=smoothstep(42.7,44.4,ang)*smoothstep(51.,47.5,ang); } }
  return vec4(s*I*(1.-.16*band)+drops*E*bw*.42*smoothstep(27.9,27.0,uFt)+nm*.006*(nc*nc*8.+I*.08),s+drops*(.06+1.5*band)+nm*.0010); }
`;
const ROCK = WALL + /* glsl */`
#ifndef VERT
void rockSurf(inout Surf s,float mossK){ vec3 p=s.pos; float wet=smoothstep(75.,8.,p.z)*smoothstep(170.,60.,p.y)*.8+.2; float n1=tfbm(p*.18),n2=tfbm(p*vec3(.9,.55,.9)+3.),n3=tn(p*3.7).r-.5;
  vec4 wl=wall(vec2(p.z+p.x*.4+31.,p.y)); float stp=smoothstep(.75,.35,abs(s.N.y)); float st=tn(vec3(p.x*.9,p.y*.05,p.z*.9)).r; float streak=smoothstep(.42,.66,st+.25*n2);
  vec3 sand=mix(vec3(.21,.125,.070),vec3(.40,.27,.165),sat(.5+n1)); sand=mix(sand,vec3(.36,.19,.12),smoothstep(.2,.7,n2)*.6); vec3 blk=mix(vec3(.018,.020,.018),vec3(.055,.055,.045),sat(.5+n2));
  s.albedo=mix(sand,blk,sat(streak*.75+wet*.8)); s.albedo*=(1.-.72*wl.y*stp)*(.80+.34*wl.z); float H=wl.x*.55*stp+n2*.35+n3*.16+tn(p*9.1).a*.05; s.N=bumpN(s.N,p,H*.55*(1.-.55*smoothstep(40.,160.,length(p-uCam))),1.);
  float far=smoothstep(25.,120.,length(p-uCam)); s.rough=mix(.82,.36,wet*(.6+.4*streak)); s.coat=wet*.45*(1.-.7*far); s.coatRough=mix(.20,.45,far); s.ao=sat(.55+.7*smoothstep(-.3,.3,n2));
  float mo=smoothstep(.02,.40,s.N.y*.55+tfbm(p*.42+9.)*.75+n3*.25+mossK-.10); vec3 mc=mix(vec3(.030,.075,.010),vec3(.11,.165,.020),sat(.5+n3*1.6+n2*.4)); float fz=tn(p*23.).a; mc*=.55+.9*fz; s.albedo=mix(s.albedo,mc,mo); s.rough=mix(s.rough,.9,mo); s.coat*=1.-mo; s.sheen=mc*.8*mo; s.N=normalize(mix(s.N,bumpN(s.N,p,fz*.03,1.),mo)); s.trans=vec3(0.); }
#endif
`;

export async function create(E) {
  const bow = rainbowTexture(), U = { uWat: { value: E.falls || (E.falls = bakeWater(E)) }, uPlm: { value: bakePlumes(E) } };
  const W = E.world({ id: 4, name: 'jungle', near: .12, far: 1600, shadowDepth: 320, shadowR: [14, 60, 250], visR: 110, ao: { radius: 2.2, strength: 1.55 }, sun: { dir: SUN, color: [11.5, 10.6, 9.0], size: .012 }, uniforms: { uFt: { value: 0 }, uEx: { value: 0 } }, uniformDecl: 'uniform float uFt; uniform float uEx;', sky: SKY, air: AIR }); // uFt = film time at the hand's position, uEx = explore mode
  W.glow = [1.1, 1.7, 1.25];
  // ---- the waterfall is the sheet ------------------------------------------------------------------
  const z = new Zip(E, W, { name: 'falls', L: ZL, V: VW, rest: (u, v) => [v, U0 + u, 0], flip: true, s: sliderS, t0: 23.4, t1: 29.2, NU: 192, NV: 56, RV: 200, tooth: { reach: 1.5, engage: .62, h: 1.25, pitch: 1.3, gap: 0 }, slider: { len: 9.5, wedge: 2.6, pull: 7 },
    pull: (t, m) => z.pullHang(2.6 + .05 * Math.sin(t * 9), .05 * Math.sin(t * 5.3)),
    sim: { g: [0, -9.8, 0], K: .12, Kb: .045, damp: .09, drag: .035, force: `float op=smoothstep(0.,16.,uSl.x-uv.x-abs(uv.y)*.75); float e=1.-abs(uv.y)/uD.y; float sg=sign(uv.y); float w=abs(uv.y); vec3 a=vec3(sg*(17.*e+3.)*op,0.,(7.5*sin(w*.40+uv.x*.026+sg*.6)+2.*sin(w*.9-uv.x*.05+t*1.3)+8.+2.*sin(t*2.1+uv.x*.05))*op*e); return a;` } });
  { const a = 'near*(rel>0.?fall:1.)*(rel>0.?1.:exp(-av/(uSl.y*1.5)))'; if (z.mRes.fragmentShader.includes(a)) z.mRes.fragmentShader = z.mRes.fragmentShader.replace(a, 'near*mix(exp(-av/(uSl.y*1.5)),fall,smoothstep(0.,uSl.y*.9,rel))'); } // one smooth fall-off across the slider's mouth (no kink in the cloth)
  fineFibres(W, () => z.build({ uniforms: U, common: FALL_GL + WALL + JADE_GL, tapeCol: '(h=0.,vis=0.,plait(s,uv.x,a)/.75)', threadCol: 'vec3(.80,.62,.26)', sheetV: VW, sheet: SHEET, lift: LIFT,
    lining: /* glsl */`vec4 f=fall(rest.xy,uTime,.5); float k=smoothstep(.15,.85,f.y*.75+f.x*.45); vec3 aq=mix(vec3(.030,.105,.110),vec3(.50,.62,.61),k); s.albedo=aq; s.rough=mix(.25,.8,k); s.spec=.02; s.trans=aq*.6; s.sss=aq*.35; s.ao*=mix(.55,1.,k); s.emit=aq*vec3(.75,1.,.98)*.34; s.N=bumpN(s.N,s.pos,-f.x*.35,1.);`, // the back of the water, seen against the light: the same masses, dark where it is thin
    tooth: TOOTH, slider: SLIDER, pullSurf: PULL }));
  z.matTooth.vertexShader = z.matTooth.vertexShader.replace('vId=iT.w;', 'vId=fract(iT.w+(iT.y>0.?.3773:0.));'); // the two rows carry the same numbers; here no two stones are alike
  // the opening is the plane where the water used to hang, not a skin stretched between the two moving lips (that one folds, and the fold showed as a pale wedge over the lake)
  z.hole.visible = false; { const g = new THREE.PlaneGeometry(1, 1, 8, 64), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getY(i) + .5, p.getX(i) * 2); z.hole = W.add({ geometry: g, shadow: false, mirror: false, order: 5, material: W.material({ name: 'falls:hole', zip: z, shadow: false, defines: { HOLE: 1 }, vert: `void vert(inout vec3 p,inout vec3 n){ p=vec3(uv.y*${(VW - .1).toFixed(2)},${U0.toFixed(2)}+uv.x*(uZs.x+1.),-.35); n=vec3(0.,0.,1.); }` }) }); }
  // ---- rock ------------------------------------------------------------------------------------------
  const rock = W.material({ name: 'rock', uniforms: {}, varyings: ['float vM'], common: ROCK, vert: 'void vert(inout vec3 p,inout vec3 n){ vM=uv.x; }', surf: 'void surf(inout Surf s,vec2 uv){ rockSurf(s,0.); }' });
  for (const side of [-1, 1]) { const zz = v => -3 + (ZMAX + 3) * Math.pow(v, 1.7), hh = u => u < .82 ? (LIP + 4) * u / .82 - 3 : LIP + 1 + 130 * Math.pow((u - .82) / .18, 1.6); const cuts = [0, .28, .55, 1]; for (let k = 0; k < 3; k++) { const a = cuts[k], b = cuts[k + 1]; const g = gridSurface(230, 120, (u, v) => cliff(side, zz(a + (b - a) * v), hh(u)), 2e-3); if (side > 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } } g.computeBoundingSphere(); const c = g.boundingSphere; W.add({ geometry: g, material: rock, bounds: [c.center.x, c.center.y, c.center.z, c.radius] }); } }
  { const g = gridSurface(150, 360, (u, v) => { const zz = -2 + (ZMAX + 2) * Math.pow(v, 1.5), x = (u - .5) * 190; return [x, bed(x, zz) - (zz < 4 ? 1 : 0), zz]; }, 2e-3); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } const floor = W.material({ name: 'floor', common: ROCK, surf: 'void surf(inout Surf s,vec2 uv){ s.N=s.N.y<0.?-s.N:s.N; rockSurf(s,.22); float low=max(smoothstep(455.,525.,s.pos.z),smoothstep(44.,74.,s.pos.z)*smoothstep(.9,2.6,s.pos.y)*.85); s.albedo=mix(s.albedo,vec3(.016,.022,.008)*(.6+.8*tn(s.pos*.4).r),low*.92); s.rough=mix(s.rough,.95,low); float gn=smoothstep(.0,.05,s.albedo.g-max(s.albedo.r,s.albedo.b))*(1.-low); float h1=tn(s.pos*vec3(.55,.3,.55)).r,h2=tn(s.pos*vec3(1.9,1.,1.9)+3.).g,h3=tn(s.pos*vec3(6.1,3.,6.1)).r; float tuft=sat((h1*.4+h2*.35+h3*.25-.30)*2.6); s.albedo=mix(s.albedo,mix(vec3(.006,.014,.004),mix(vec3(.030,.085,.012),vec3(.085,.150,.022),h1),tuft),gn*.92); s.N=bumpN(s.N,s.pos,(h1*1.1+h2*.6+h3*.22)*gn,1.); }' });
    W.add({ geometry: g, material: floor }); const g2 = gridSurface(90, 180, (u, v) => { const zz = ZMAX - 3 + (ZLOW - ZMAX) * v, x = (u - .5) * 2 * XLOW; return [x, bed(x, zz) - .05, zz]; }, 2e-3); { const i2 = g2.index.array; for (let i = 0; i < i2.length; i += 3) { const q = i2[i]; i2[i] = i2[i + 1]; i2[i + 1] = q; } } W.add({ geometry: g2, material: floor, shadow: false }); }
  // ---- pool and river ---------------------------------------------------------------------------------
  { const g = new THREE.PlaneGeometry(1, 1, 130, 500); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = (.5 - p.getY(i)) * 500 / 420, zz = v < 1 ? -1 + (ZMAX + 1) * Math.pow(v, 1.6) : ZMAX + (ZLOW - ZMAX) * (v - 1) / (80 / 420); const xx = riverX(zz) + u * (54 + 44 * Math.exp(-(((zz - 16) / 30) ** 2))); p.setXYZ(i, xx, 0, zz); g.attributes.uv.setXY(i, .1 - bed(xx, zz), 0); } /* uv.x = depth of the water */ g.rotateX(0); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    W.add({ geometry: g, material: W.material({ name: 'river', uniforms: { uWake: { value: wakeMap(boulders(W, ROCK)) } }, common: RIVER, vert: 'void vert(inout vec3 p,inout vec3 n){ p.y=rH(p.xz)+.1; n=vec3(0.,1.,0.); }', surf: RIVER_SURF }), shadow: false }); }
  // ---- plants -----------------------------------------------------------------------------------------
  const leafMat = W.material({ name: 'leaf', instanced: true, rigid: true, lodId: 'aL.x', attribs: 'in vec4 aL; in vec4 iA;', varyings: ['flat float vTy', 'vec4 vL', 'flat vec4 vA', 'vec3 vO'], common: LEAF_COMMON,
    vert: /* glsl */`void vert(inout vec3 p,inout vec3 n){ vO=p; vL=aL; vTy=aL.x; vA=iA; vec3 o=instO(); p=instP(p); n=instN(n); float w=exp(-o.z/60.); float t=uTime; float a=aL.z*(.05+.20*w); p+=a*vec3(sin(t*2.1+o.x*.3+o.z*.2+aL.y*5.)+.4*sin(t*5.3+aL.y*21.),.5*sin(t*2.7+aL.y*17.+o.y),cos(t*1.9+o.y*.25+aL.y*9.)+w*.8); }`,
    cut: 'bool cut(vec2 uv){ return leafCut(uv,vTy,vL.y); }', surf: LEAF_SURF + 'void surf(inout Surf s,vec2 uv){ float wet=sat(exp(-s.pos.z/55.)*smoothstep(150.,50.,s.pos.y)); vec4 l=vL; l.x=vTy; leafSurf(s,uv,l,vA,vO,wet); }' });
  W.stats = plant(W, leafMat, 1); W.stats.low = lowland(W, leafMat); W.stats.canopy = canopy(W, leafMat);
  // what grows on the rock beside the curtain belongs to the sheet and is carried away with it
  const leafZip = W.material({ name: 'leafzip', zip: z, instanced: true, rigid: true, lodId: 'aL.x', attribs: 'in vec4 aL; in vec4 iA;', varyings: ['flat float vTy', 'vec4 vL', 'flat vec4 vA', 'vec3 vO'], common: LEAF_COMMON, vert: `void vert(inout vec3 p,inout vec3 n){ vO=p; vL=aL; vTy=aL.x; vA=iA; vec3 o=instO(); vec2 e=vec2(o.y-${U0.toFixed(1)},o.x); mat3 M=zipFrameD(e)*transpose(zipFrameR(e)); vec3 l=instP(p)-o; n=normalize(M*instN(n)); float a=aL.z*.16,t=uTime; l+=a*vec3(sin(t*3.1+o.x+aL.y*5.),.5*sin(t*4.7+aL.y*17.+o.y)-.25,cos(t*2.9+aL.y*9.)+.5); p=zipPos(e)+M*(l+vec3(0.,0.,o.z)); }`, cut: 'bool cut(vec2 uv){ return leafCut(uv,vTy,vL.y); }', surf: LEAF_SURF + 'void surf(inout Surf s,vec2 uv){ vec4 l=vL; l.x=vTy; leafSurf(s,uv,l,vA,vO,.85); }' });
  fringe(W, leafMat, leafZip, ledgeMap(E));
  veil(W, z, U, ZL); const rain = neonRain(W), fly = morphos(W), haul = macaws(W, z, leafMat);
  // ---- air --------------------------------------------------------------------------------------------
  const gu = gapUniforms(); W.volume = { glsl: MIST, uniforms: { uBow: { value: bow }, ...(E.film ? {} : gu) }, steps: E.film ? 75 : 22, maxDist: 260, dist: 'a*(.35+.65*a)', ...(E.film ? {} : { common: GAP_GLSL, bounds: GAP_BOUNDS }) };
  W.portal = t => { const st = z.strips(8, (u, s) => Math.min(13, (s - u) * .25)); return st.length ? { strips: st, color: [1.1, 3.6, 3.0], near: 2, far: 500, offset: 2 } : null; };
  const wallF = (t, cam) => { const r = [16, 62, 230]; return r.map((q, i) => { const c = cam.pos.clone().addScaledVector(cam.fwd, q * .82); return { c: [c.x, c.y, c.z], r: q, near: 320, far: 320 }; }); };
  W.shadowFocus = wallF; W.visFocus = (t, cam) => { const c = cam.pos.clone().addScaledVector(cam.fwd, 70); return { c: [c.x, c.y, c.z], r: 110 }; };
  liteZip(W, z);
  if (!E.film) { // live: in a far shadow map a texel covers 20 cm, so trees may cast their shadow from simpler shapes; the dive from the street is a blur
    let tm = 0; const S = new Set(); for (const m of W.casters.children) if (m.userData.set) S.add(m.userData.set);
    for (const c of S) { const fill = c.fill.bind(c); c.fill = (v, px) => { const far = !v.persp && v.r > 100, e = v.persp ? .30 : far ? .13 : v.r > 40 ? .34 : 1; return e < 1 ? fill({ ...v, k: v.k * e }, px * e * (far ? tm < 23.3 ? 2.4 : 1.7 : 1.15)) : fill(v, px); }; }
    W.live = t => { tm = t; }; W.lodEase = t => .40 + .46 * smooth(23.0, 23.5, t); }
  W.update = (t, ctx) => { W.live && W.live(t); const ck = (ctx && ctx.clock) || 0; W.U.uFt.value = t; W.U.uEx.value = ck > 0 ? 1 : 0; haul(t, ck); fly(t); rain.visible = t < 24.6; if (rain.visible) rain.pose(ck ? t + ck : t, ck || !ctx ? null : ctx.film); }; W.cam = CAM; W.bake = () => z.bake(); W.buildEnv(); throughOpening(W, [2, .65, 11], gu); return W;
}
