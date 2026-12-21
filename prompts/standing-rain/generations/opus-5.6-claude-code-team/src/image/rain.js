import * as THREE from 'three';
import { NOISE, DEPTH, LIGHTS, COVER, STILL, MAXT, MAXW } from './glsl.js';
// Rain and Standing Rain. The same particles are streaks while time runs and lenses while it stands still.
export const PREMUL = { transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export function quadGeo(n, attrs) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; for (const k in attrs) g.setAttribute(k, attrs[k]); return g; }
export function createRain(ctx, S, fxScene) {
  const rand = ctx.rand, L = ctx.L, still = { uTA: { value: [] }, uTB: { value: [] }, uTN: { value: 0 }, uWalk: { value: [] }, uWN: { value: 0 } };
  for (let i = 0; i < MAXT; i++) { still.uTA.value.push(new THREE.Vector4()); still.uTB.value.push(new THREE.Vector4()); } for (let i = 0; i < MAXW; i++) still.uWalk.value.push(new THREE.Vector4());
  const own = { uRT: { value: 0 }, uScale: { value: 1 }, uCamVel: { value: new THREE.Vector3() }, uRel: { value: 99 }, uBurst: { value: 0 }, uFlareP: { value: new THREE.Vector3(...L.flare.tip) }, uRainAmt: { value: 1 } };
  Object.assign(S, still, own);
  const VS = /* glsl */`
attribute vec4 seed;
#ifdef BEADS
attribute vec4 vel;attribute vec4 org;
#endif
uniform vec3 uBox;uniform vec2 uRad;uniform float uLen,uFar;uniform float uRT,uScale,uRel,uBurst,uTime,uFlare,uRainAmt;uniform vec3 uCam,uCamVel,uWind,uFlareP;uniform vec2 uRes;
varying vec2 q;varying float vz,vStreak,vPx,vA,vRing,vSeed;varying vec3 vCol;varying vec2 vC;varying vec4 vL1,vL2;varying vec3 vC1,vC2;varying vec2 vAx;
${NOISE}${LIGHTS}${COVER}${STILL}
void main(){
  q=position.xy;vec3 V=vec3(uWind.x*.33,-9.2,uWind.z*.33)*mix(.86,1.14,seed.w);vec3 p;float kill=0.,r,axK=1.;float crush=0.,ring=0.;vec3 sv=V*uScale;
#if defined(BEADS)
  float age=uReal-org.w;p=org.xyz+vel.xyz*(1.-exp(-age*1.5))/1.5;p.y-=4.9*uRel*uRel*step(uRel,50.);r=seed.x;sv=vec3(0.,-9.8*min(uRel,3.)*step(uRel,50.),0.);if(age<0.||age>90.||p.y<coverY(p.xz)||uRel>1.5&&uRel<50.)kill=1.;ring=.35*exp(-age*1.2);
#elif defined(WALL)
  int ti=int(seed.x);vec4 TA=uTA[ti],TB=uTB[ti];float sp=.45+pow(fract(seed.y),1.35)*13.;float axv=length(cross(normalize(TA.xyz+TB.xyz*sp-uCam),TB.xyz));axK=smoothstep(.014,.18,axv);float fr0=TA.w*150.;float bt=max(0.,(fr0-sp)/150.);vec3 ta=normalize(cross(TB.xyz,abs(TB.y)<.9?vec3(0,1,0):vec3(1,0,0))),tb=cross(TB.xyz,ta);float tn=seed.z*6.2832+sp*1.1;
  float R=mix(.05,.17,smoothstep(.25,2.2,sp));float rp=sin(sp*11.+seed.x*2.)*.09+sin(sp*11.-bt*26.)*.30*exp(-bt*1.9);float rad=R*(1.+rp)*(1.-exp(-bt*20.))+.06*pow(seed.w,5.)*(1.-exp(-bt*.8))+R*.10*(fract(seed.w*7.7)-.5);
  p=TA.xyz+TB.xyz*(sp+.10*seed.w*(1.-exp(-bt*1.2)))+(ta*cos(tn)+tb*sin(tn))*rad;r=mix(.0028,.0105,pow(fract(seed.w*13.1),2.4))*(1.-.45*exp(-bt*3.));sv=vec3(0.);ring=.45+.9*exp(-bt*1.6);r*=mix(.55,1.,axK);if(axK<.5&&seed.w>.52)kill=1.;if(ti>=uTN||sp>fr0||sp>TB.w||uStill<.25||p.y<coverY(p.xz))kill=1.;
#elif defined(CROWN)
  float rate=mix(1.6,3.2,seed.w);float tt=uTime*rate+seed.w*17.;float id=floor(tt),f=fract(tt);float k=seed.y;vec2 b=(h22(vec2(seed.x*7.13,id))-.5)*uBox.xz;p.xz=uCam.xz+mod(b-uCam.xz+uBox.xz*.5,uBox.xz)-uBox.xz*.5;float cy=coverY(p.xz);p.y=cy;
  float pw=mix(.55,1.35,h12(vec2(seed.x,id+3.)))*(1.+uBurst*.9);float an=k*6.2832+seed.x;float tm=f/rate*1.15;vec3 v=vec3(cos(an)*(.32+.3*seed.z),1.05+.75*seed.z,sin(an)*(.32+.3*seed.z))*pw;p+=v*tm+vec3(0.,-4.9*tm*tm+.004,0.);r=mix(.0011,.0034,seed.z*seed.z)*pw;sv=(v+vec3(0.,-9.8*tm,0.))*uScale;
  if(cy<-20.||p.y<cy||h12(vec2(seed.x*3.,id))>uRainAmt)kill=1.;p=pushDrops(p,seed.z,crush,ring);
#else
  p=seed.xyz*uBox+V*uRT;vec3 cc=uCam+vec3(0.,uBox.y*.12,0.);p=cc+mod(p-cc+uBox*.5,uBox)-uBox*.5;r=mix(uRad.x,uRad.y,pow(fract(seed.w*17.31),3.));
  float cy=coverY(p.xz);if(p.y<cy+.015)kill=1.;
  p+=vec3(sin(uReal*1.3+seed.x*90.),sin(uReal*1.1+seed.y*90.),cos(uReal*1.2+seed.z*90.))*.0035*uStill;
  p=pushDrops(p,fract(seed.w*31.7),crush,ring);r*=mix(1.,.42+.3*seed.x,crush);
#endif
  vec4 mv=viewMatrix*vec4(p,1.);vz=-mv.z;vec3 rel=sv-uCamVel;vec3 ax=(viewMatrix*vec4(rel,0.)).xyz;vec3 a=vec3(ax.xy-mv.xy/mv.z*ax.z,0.);float al=length(a);a=al>1e-4?a/al:vec3(0,1,0);float hl=uLen*min(al,24.);vec3 sd=vec3(a.y,-a.x,0.);
  float px=vz*projectionMatrix[1][1]*0.+ 2.*vz/(projectionMatrix[1][1]*uRes.y);  // metres per pixel at this depth
  vStreak=smoothstep(.6,3.,hl/r);float w=mix(r*(1.+.10*sin(uReal*3.+seed.x*60.)*uStill),r*.17,vStreak);float hw=max(w,px*mix(1.05,1.0,vStreak));vPx=w/px;vA=min(1.,w/hw*mix(w/hw,1.,vStreak));
  hl=max(hl,mix(hw/max(1.+.10*sin(uReal*3.+seed.x*60.)*uStill*.8,.5),0.,vStreak));
  vec3 c=mv.xyz+sd*q.x*hw+a*q.y*hl;vAx=a.xy;vSeed=seed.w;
  float nearF=smoothstep(.10,.24,vz)*(1.-smoothstep(uFar*.72,uFar,length(mv.xyz)));vA*=nearF*mix(.13,1.,axK);
#if !defined(BEADS)&&!defined(CROWN)&&!defined(WALL)
  if(fract(seed.x*77.7)>.55)vA*=1.-vStreak;
#endif
if(vz<.08)kill=1.;
  vec3 wv=normalize(p-uCam);vCol=scatterAt(p,wv,.62);vRing=ring;
  // two strongest lights for the glints
  vL1=vL2=vec4(0.);vC1=vC2=vec3(0.);for(int i=0;i<uLN;i++){vec3 l;vec3 co=lightAt(i,p,l);float m=max(co.r,max(co.g,co.b));if(m>vL1.w){vL2=vL1;vC2=vC1;vL1=vec4(l,m);vC1=co;}else if(m>vL2.w){vL2=vec4(l,m);vC2=co;}}
  vec3 fl=normalize(uFlareP-p);vL2=vec4(fl,1.);vC2=vec3(1.,.36,.08)*2.6*uFlare;vC1/=1.+vL1.w*.30;
  vL1.xyz=(viewMatrix*vec4(vL1.xyz,0.)).xyz;vL2.xyz=(viewMatrix*vec4(vL2.xyz,0.)).xyz;
  gl_Position=projectionMatrix*vec4(c,1.);vec4 pc=projectionMatrix*mv;vC=pc.xy/pc.w*.5+.5;
  if(kill>.5||vA<.004)gl_Position=vec4(2.,2.,2.,1.);
}`;
  const FS = /* glsl */`
varying vec2 q;varying float vz,vStreak,vPx,vA,vRing,vSeed;varying vec3 vCol;varying vec2 vC;varying vec4 vL1,vL2;varying vec3 vC1,vC2;varying vec2 vAx;
uniform sampler2D tDepth,tMip;uniform vec2 uRes;uniform float uStill,uLightning,uStreakA;
${NOISE}${DEPTH}
float spot(vec2 p,vec2 c,float s){vec2 d=p-c;return exp(-dot(d,d)/(s*s));}
vec3 glint(vec2 n,vec4 L,vec3 C){vec3 l=L.xyz;vec3 h=normalize(l+vec3(0,0,1));float s=max(.085,1.15/max(vPx,1.));C*=min(1.,.40+vPx*.10);float a=spot(n,h.xy*.93,s)*.75*smoothstep(-.6,.3,l.z+.4);float b=spot(n,-l.xy*.62,s*1.25)*1.5*smoothstep(.35,-.5,l.z);float rim=pow(clamp(length(n),0.,1.),6.)*pow(max(dot(n,-l.xy),0.),2.)*.12;return C*(a+b+rim);}
void main(){
  vec2 suv=gl_FragCoord.xy/uRes;float sz=linZ(textureLod(tDepth,suv,0.).x);if(sz<vz)discard;
  vec2 n=vAx*q.y+vec2(vAx.y,-vAx.x)*q.x;float r2=dot(q,q);
  // streak: thin, brighter in the core, lit from behind
  float cs=1.-q.x*q.x;float sa=cs*smoothstep(1.,.35,abs(q.y));vec3 bgS=textureLod(tMip,suv+vec2(q.x*.006,0.),2.).rgb;float ns=.35+.65*smoothstep(.5,3.,vz);vec3 sc=(vCol*.38+bgS*.18)*sa*uStreakA*vA*ns;float sal=sa*.20*uStreakA*vA*ns;
  vec4 streak=vec4(sc,sal);
  vec4 drop=vec4(0.);
  if(vStreak<.999&&r2<1.){float r=sqrt(r2),nz=sqrt(1.-r2);float as=uRes.x/uRes.y;
    float k=.055+.40*r2*r+.10*r;vec2 u=vC-n*k*vec2(1./as,1.)*1.5;u=abs(u);u=1.-abs(1.-u);float lod=clamp(4.6-log2(max(vPx,1.))*.62,1.,4.6);vec3 bg=textureLod(tMip,clamp(u,.004,.996),lod).rgb;
    float fr=.03+.97*pow(1.-nz,4.);vec3 up=textureLod(tMip,vec2(clamp(vC.x+n.x*.3,.02,.98),clamp(.75+n.y*.22,.02,.98)),5.).rgb;
    vec3 c=bg*(1.12-.62*smoothstep(.72,1.,r))+up*fr*.55+vCol*.05;c*=.88+.34*smoothstep(.8,-.8,n.y);
    float lw=smoothstep(.93,.99,r);c*=1.-.35*lw;
    float gk=9.*min(1.,.10+vPx*.17);c+=(glint(n,vL1,vC1)+glint(n,vL2,vC2))*gk*.30;c+=vRing*(vCol*.35+bg*.25+vec3(.01,.02,.024));c+=vec3(.7,.85,1.)*uLightning*spot(n,vec2(-.3,.6),.25)*2.;
    float al=(1.-smoothstep(1.-min(.9,1.2/max(vPx,1.)),1.,r))*vA;if(vPx<1.4)al*=.85;drop=vec4(c*al,al);}
  gl_FragColor=mix(drop,streak,vStreak);
}`;
  const seeds = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rand(); return new THREE.InstancedBufferAttribute(a, 4); };
  const mk = (n, u, defines = {}, attrs = {}) => { const m = new THREE.ShaderMaterial({ ...PREMUL, vertexShader: VS, fragmentShader: FS, defines, uniforms: { ...S, uStreakA: { value: 1 }, uLen: { value: .014 }, ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) } }); const me = new THREE.Mesh(quadGeo(n, { seed: attrs.seed || seeds(n), ...attrs }), m); me.frustumCulled = false; fxScene.add(me); return me; };
  const hq = ctx.quality === 'low' ? .4 : ctx.quality === 'medium' ? .7 : 1, V3 = (x, y, z) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y);
  const far = mk(42000 * hq | 0, { uBox: V3(84, 36, 84), uRad: V2(.006, .011), uFar: 42, uLen: .055, uStreakA: .55 }); far.renderOrder = 10;
  const mid = mk(110000 * hq | 0, { uBox: V3(30, 15, 30), uRad: V2(.0045, .0105), uFar: 15, uLen: .024, uStreakA: .8 }); mid.renderOrder = 20;
  const near = mk(80000 * hq | 0, { uBox: V3(9, 7, 9), uRad: V2(.0032, .0125), uFar: 4.5, uLen: .015, uStreakA: .75 }); near.renderOrder = 60;
  const hero = mk(8000 * hq | 0, { uBox: V3(6.4, 4.6, 6.4), uRad: V2(.0055, .0155), uFar: 3.2, uLen: .011, uStreakA: .35 }); hero.renderOrder = 62;
  // the wall of each tunnel: hundreds of fine beads swept into a corrugated tube
  { const PW = ctx.quality === 'low' ? 500 : 2600, ws = new Float32Array(MAXT * PW * 4); for (let i = 0; i < MAXT * PW; i++) ws.set([Math.floor(i / PW) + .01, rand(), rand(), rand()], i * 4); const wall = mk(MAXT * PW, { uBox: V3(1, 1, 1), uRad: V2(.001, .004), uFar: 40, uLen: .01 }, { WALL: 1 }, { seed: new THREE.InstancedBufferAttribute(ws, 4) }); wall.renderOrder = 58; }
  // splash crowns
  const NS = 3600 * hq | 0, K = 8, cs = new Float32Array(NS * K * 4); for (let i = 0; i < NS; i++) { const sx = rand() * 100, sw = rand(); for (let k = 0; k < K; k++) { const o = (i * K + k) * 4; cs[o] = sx; cs[o + 1] = (k + rand() * .6) / K; cs[o + 2] = rand(); cs[o + 3] = sw; } }
  const crown = mk(NS * K, { uBox: V3(17, 1, 17), uRad: V2(.002, .003), uFar: 11, uLen: .008, uStreakA: 1. }, { CROWN: 1 }, { seed: new THREE.InstancedBufferAttribute(cs, 4) }); crown.renderOrder = 40;
  // broken beads from bullets
  const NB = 4200, bA = { seed: new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4), org: new THREE.InstancedBufferAttribute(new Float32Array(NB * 4).fill(1e6), 4), vel: new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4) }; for (const k in bA) bA[k].setUsage(THREE.DynamicDrawUsage);
  const beads = mk(NB, { uBox: V3(1, 1, 1), uRad: V2(.002, .004), uFar: 40, uLen: .02 }, { BEADS: 1 }, bA); beads.renderOrder = 61; let bi = 0;
  // ripple rings on the decks
  const ringM = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { ...S, uBox: { value: V3(26, 1, 26) } }, vertexShader: /* glsl */`attribute vec4 seed;uniform vec3 uCam,uBox;uniform float uTime,uBurst,uRainAmt;varying vec2 q;varying float vz,f,vA;varying vec3 vCol;${NOISE}${LIGHTS}${COVER}
void main(){q=position.xy;float rate=mix(1.4,3.,seed.w);float tt=uTime*rate+seed.z*17.;float id=floor(tt);f=fract(tt);vec2 b=(h22(vec2(seed.x*97.13,id))-.5)*uBox.xz;vec3 p;p.xz=uCam.xz+mod(b-uCam.xz+uBox.xz*.5,uBox.xz)-uBox.xz*.5;float cy=coverY(p.xz);p.y=cy+.012;float R=mix(.02,.085,seed.y*seed.y)*(1.+uBurst)*(.25+f);
float e=abs(coverY(p.xz+vec2(.09,0.))-cy)+abs(coverY(p.xz+vec2(0.,.09))-cy);vCol=scatterAt(p,normalize(p-uCam),.5);p.xz+=q*R;vec4 mv=viewMatrix*vec4(p,1.);vz=-mv.z;vA=1.-smoothstep(8.,13.,vz);gl_Position=projectionMatrix*mv;if(cy<-20.||e>.05||vA<=0.||h12(vec2(seed.x*3.,id))>uRainAmt)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: /* glsl */`varying vec2 q;varying float vz,f,vA;varying vec3 vCol;uniform sampler2D tDepth;uniform vec2 uRes;${DEPTH}void main(){float sz=linZ(textureLod(tDepth,gl_FragCoord.xy/uRes,0.).x);if(sz<vz-.05-vz*.02)discard;float r=length(q);float w=.10+.12*f;float a=exp(-pow((r-.82)/w,2.))+.45*exp(-pow((r-.42)/w,2.))*(1.-f);float s=.5+.5*dot(normalize(q+1e-4),vec2(.4,.9));a*=(1.-f)*(1.-f)*vA;gl_FragColor=vec4(vCol*a*.85*s,a*.10);}` });
  const rings = new THREE.Mesh(quadGeo(5200 * hq | 0, { seed: seeds(5200 * hq | 0) }), ringM); rings.frustumCulled = false; rings.renderOrder = 5; fxScene.add(rings);
  // the visible wall of each tunnel: a thin refracting tube with ripples running along it, and the pressure cone at its head
  const tubeG = quadGeo(MAXT, { ia: new THREE.InstancedBufferAttribute(new Float32Array(MAXT).map((_, i) => i), 1) }), tubeM = new THREE.ShaderMaterial({ ...PREMUL, uniforms: S, vertexShader: /* glsl */`attribute float ia;uniform vec4 uTA[${MAXT}];uniform vec4 uTB[${MAXT}];uniform int uTN;uniform vec3 uCam;varying float s,x,vz,age,len;varying vec3 vCol;varying vec2 sd2;${NOISE}${LIGHTS}
void main(){int i=int(ia);vec4 A=uTA[i],B=uTB[i];age=A.w;len=min(B.w,age*150.);float s0=.5;s=mix(s0,len,position.y*.5+.5);vec3 c=A.xyz+B.xyz*s;vec3 e=normalize(c-uCam);vec3 sd=normalize(cross(B.xyz,e)+vec3(1e-4));x=position.x*.55;vec3 p=c+sd*x;vCol=scatterAt(A.xyz+B.xyz*min(s,8.),e,.6);vec4 mv=viewMatrix*vec4(p,1.);vz=-mv.z;sd2=normalize((viewMatrix*vec4(sd,0.)).xy+1e-5);gl_Position=projectionMatrix*mv;if(i>=uTN||len<s0)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: /* glsl */`varying float s,x,vz,age,len;varying vec3 vCol;varying vec2 sd2;uniform sampler2D tDepth,tMip;uniform vec2 uRes;uniform float uStill;${NOISE}${DEPTH}
void main(){vec2 u=gl_FragCoord.xy/uRes;float sz=linZ(textureLod(tDepth,u,0.).x);if(sz<vz||vz<.3)discard;float R=mix(.05,.17,smoothstep(.25,2.2,s))*(1.+.05*sin(s*7.));float ax=abs(x);float b=len-s;float t=b/150.+max(0.,age-len/150.);
float bn=vn2(vec2(s*34.,x>0.?3.:9.))*vn2(vec2(s*5.,x>0.?7.:1.));float wall=exp(-pow((ax-R-.012*(bn-.3))/(.007+.012*bn),2.))*(.15+1.9*bn);float rip=sin(s*26.-t*30.)*exp(-t*1.8);float inside=smoothstep(R,R*.9,ax);float cone=.03+b*.30;float cw=exp(-pow((ax-cone)/(.012+b*.012),2.))*exp(-b*1.6)*exp(-max(0.,age-len/150.)*2.5);float w2=R+t*2.2;float wave=exp(-pow((ax-w2)/.03,2.))*exp(-t*3.);
float ofs=(wall*(.6+.8*rip)+inside*rip*.35+cw*2.+wave*1.2)*(.4+.6*exp(-t*.8));vec3 bg=textureLod(tMip,u+sd2*sign(x)*ofs*.012/max(vz*.5,.4),1.).rgb;float a=clamp(wall*.34+inside*(.30*abs(rip)+.16)+cw+wave*.8,0.,1.)*smoothstep(.3,1.,vz)*uStill;vec3 c=bg*(1.-.10*inside)+vCol*.6*(wall*(.22+.25*rip)*(.25+.75*exp(-t*1.2))+cw*.9+wave*.3);gl_FragColor=vec4(max(c,0.)*a,a);}` });
  const tube = new THREE.Mesh(tubeG, tubeM); tube.frustumCulled = false; tube.renderOrder = 30; fxScene.add(tube);
  // --- state ---
  const tunnels = [], walk = []; const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), prev = new THREE.Vector3(); let hasPrev = false, burst = 0;
  function bead(p, vv, r) { const o = bi * 4; bA.seed.array[o] = r; bA.seed.array[o + 1] = rand(); bA.seed.array[o + 2] = rand(); bA.seed.array[o + 3] = rand(); bA.org.array.set([p.x, p.y, p.z, ctx.time.real], o); bA.vel.array.set([vv.x, vv.y, vv.z, 0], o); bi = (bi + 1) % NB; for (const k in bA) bA[k].needsUpdate = true; }
  function addTunnel(from, dir, len) {
    const T = { o: from.clone(), d: dir.clone().normalize(), len: Math.min(len, 90), t0: ctx.time.real, still: ctx.time.still > .3 }; tunnels.push(T); if (tunnels.length > MAXT) tunnels.shift();
    if (T.still) { a.set(T.d.y, T.d.z, -T.d.x).cross(T.d).normalize(); b.crossVectors(T.d, a); const n = Math.min(90, 24 + T.len * 5 | 0); for (let i = 0; i < n; i++) { const s = .7 + Math.pow(rand(), 1.5) * Math.min(T.len - .7, 16), an = rand() * 6.283, sp = .03 + rand() * rand() * .32, c = Math.cos(an), sn = Math.sin(an), R = .10 + rand() * .06; if (s > T.len) continue; v.copy(T.o).addScaledVector(T.d, s).addScaledVector(a, c * R).addScaledVector(b, sn * R); const vv = a.clone().multiplyScalar(c * sp).addScaledVector(b, sn * sp).addScaledVector(T.d, rand() * .25); bead(v, vv, .0018 + rand() * rand() * .0075); } }
  }
  ctx.events.on('shot', e => { const m = e.muzzle || e.origin, d = v.copy(e.end || m).sub(m); const len = e.end ? d.length() : 60; addTunnel(m, e.end ? d.clone().normalize() : e.dir.clone(), len); });
  ctx.events.on('enemyShot', e => { const d = e.to.clone().sub(e.from); addTunnel(e.from, d.clone().normalize(), d.length()); });
  ctx.events.on('stillOff', () => { S.uRel.value = 0; burst = 1; }); ctx.events.on('stillOn', () => { S.uRel.value = 99; for (let i = 0; i < NB; i++) bA.org.array[i * 4 + 3] = 1e6; bA.org.needsUpdate = true; walk.length = 0; });
  return {
    tunnels, walk, addTunnel, bead, NB,
    update(dt, realDt) {
      const st = ctx.time.still, cam = ctx.uniforms.uCamPos.value; burst = Math.max(0, burst - realDt * 1.1); S.uBurst.value = burst; if (S.uRel.value < 50) S.uRel.value += dt; S.uRT.value += dt * (1 + burst * .55); S.uScale.value = realDt > 0 ? ctx.time.scale * (1 + burst * .8) : S.uScale.value;
      if (realDt > 1e-4) { if (hasPrev) S.uCamVel.value.lerp(v.copy(cam).sub(prev).divideScalar(realDt).clampLength(0, 12), .4); prev.copy(cam); hasPrev = true; }
      for (let i = tunnels.length - 1; i >= 0; i--) { const T = tunnels[i], age = ctx.time.real - T.t0; if (T.still ? st < .25 : age > .22) tunnels.splice(i, 1); }
      const n = S.uTN.value = tunnels.length; for (let i = 0; i < n; i++) { const T = tunnels[i]; S.uTA.value[i].set(T.o.x, T.o.y, T.o.z, ctx.time.real - T.t0); S.uTB.value[i].set(T.d.x, T.d.y, T.d.z, T.len); }
      // the walked path: a chain of body-sized holes
      const pp = ctx.player?.pos; if (pp && st > .02) { const l = walk[walk.length - 1]; if (!l || Math.hypot(l.x - pp.x, l.z - pp.z) > .24) { walk.push(pp.clone()); if (walk.length > MAXW - 1) walk.shift(); } }
      if (st < .1) walk.length = 0; let k = 0; for (const w of walk) { const fade = k < 4 && walk.length > MAXW - 3 ? (k + 1) / 5 : 1; S.uWalk.value[k++].set(w.x, w.y, w.z, fade); } if (pp && st > .02) S.uWalk.value[k++].set(pp.x, pp.y, pp.z, Math.min(1, st * 1.4)); S.uWN.value = k;
    }
  };
}
