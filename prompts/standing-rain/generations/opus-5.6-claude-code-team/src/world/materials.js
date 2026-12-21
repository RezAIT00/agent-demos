import * as THREE from 'three';
const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)*1.7+vec2(.13,.71)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float vn(vec2 p,vec2 per,float sd){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); float a=h21(mod(i,per)+sd),b=h21(mod(i+vec2(1,0),per)+sd),c=h21(mod(i+vec2(0,1),per)+sd),d=h21(mod(i+vec2(1,1),per)+sd); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 u,vec2 f,int o,float g,float sd){ float s=0.,a=1.,w=0.; for(int i=0;i<8;i++){ if(i>=o)break; s+=a*vn(u*f,f,sd+float(i)*7.7); w+=a; a*=g; f*=2.; } return s/w; }
float worley(vec2 u,float f,float sd){ vec2 p=u*f,i=floor(p); float m=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y),q=mod(c,f); vec2 o=vec2(h21(q+sd),h21(q+sd+19.)); m=min(m,length(c+o-p)); } return m; }
float ct(float x,float a,float b){ return clamp((x-a)/(b-a),0.,1.); }`;
function bake(r, size, body, aniso = 8) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: aniso });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; varying vec2 vUv;' + NOISE + body });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q); const o = r.getRenderTarget(); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(o); m.dispose(); return rt.texture;
}
export function makeTextures(ctx) {
  const r = ctx.renderer, T = {};
  T.noise = bake(r, 1024, `void main(){ vec2 u=vUv; vec2 w=vec2(fbm(u,vec2(6.),4,.5,3.),fbm(u,vec2(6.),4,.5,9.))-.5;
    float R=ct(fbm(u+w*.05,vec2(4.),7,.52,1.),.24,.76), G=ct(fbm(u+w*.09,vec2(9.),7,.66,31.)*.8+.2*(1.-worley(u+w*.03,22.,5.)),.3,.72);
    float B=ct(fbm(u,vec2(48.),4,.62,51.),.25,.75); float A=ct(vn(u*vec2(24.,2.),vec2(24.,2.),4.)*.42+vn(u*vec2(61.,4.),vec2(61.,4.),14.)*.33+vn(u*vec2(151.,9.),vec2(151.,9.),24.)*.25,.2,.8);
    gl_FragColor=vec4(R,G,B,A); }`);
  T.nrm = bake(r, 1024, `float H(vec2 u){ return fbm(u,vec2(14.),7,.62,61.)*1.+.35*smoothstep(.1,.42,worley(u,34.,7.))+.18*fbm(u,vec2(120.),3,.6,71.); }
    void main(){ float e=1./1024.; float h=H(vUv); vec2 d=vec2(H(vUv+vec2(e,0.))-h,H(vUv+vec2(0.,e))-h)*26.; gl_FragColor=vec4(clamp(-d*.5+.5,0.,1.),ct(h,.4,1.2),1.); }`);
  T.chq = bake(r, 512, `float loz(vec2 p,float a){ float c=cos(a),s=sin(a); p=mat2(c,-s,s,c)*p; float d=length(vec2(p.x*.32,p.y))-.0; float w=.105*(1.-pow(abs(p.x)/.46,2.)); return smoothstep(w,w-.055,abs(p.y))*step(abs(p.x),.46); }
    float H(vec2 u){ vec2 g=u*4.; float m=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 i=floor(g)+vec2(x,y); vec2 f=g-i-.5; float o=mod(i.x+i.y,2.)<.5?.7854:-.7854; m=max(m,loz(f,o)); } return m; }
    void main(){ float e=1./512.; float h=H(vUv); vec2 d=vec2(H(vUv+vec2(e,0.))-H(vUv-vec2(e,0.)),H(vUv+vec2(0.,e))-H(vUv-vec2(0.,e))); gl_FragColor=vec4(clamp(-d*.9+.5,0.,1.),h,1.); }`, 16);
  // tileable 3D noise for clouds, flame and foam: R billowy fbm, G finer
  const n = 64, D = new Uint8Array(n * n * n * 2), rnd = []; for (let i = 0; i < 4096; i++) rnd.push(ctx.rand()); const hs = (x, y, z, s) => rnd[(x * 73 + y * 179 + z * 283 + s * 997 + ((x * y + z * 31) ^ (y * z * 7)) ) & 4095];
  const lat = f => { const a = new Float32Array(n * n * n); const k = n / f, sm = t => t * t * (3 - 2 * t); let q = 0; for (let z = 0; z < n; z++) { const zi = Math.floor(z / k), zf = sm(z / k - zi), z1 = (zi + 1) % f; for (let y = 0; y < n; y++) { const yi = Math.floor(y / k), yf = sm(y / k - yi), y1 = (yi + 1) % f; for (let x = 0; x < n; x++) { const xi = Math.floor(x / k), xf = sm(x / k - xi), x1 = (xi + 1) % f; const L = (a, b, t) => a + (b - a) * t; a[q++] = L(L(L(hs(xi, yi, zi, f), hs(x1, yi, zi, f), xf), L(hs(xi, y1, zi, f), hs(x1, y1, zi, f), xf), yf), L(L(hs(xi, yi, z1, f), hs(x1, yi, z1, f), xf), L(hs(xi, y1, z1, f), hs(x1, y1, z1, f), xf), yf), zf); } } } return a; };
  const a4 = lat(4), a8 = lat(8), a16 = lat(16), a32 = lat(32); for (let i = 0; i < n ** 3; i++) { const b = x => 1 - Math.abs(x * 2 - 1); D[i * 2] = Math.min(255, Math.max(0, (a4[i] * .5 + b(a8[i]) * .3 + b(a16[i]) * .14 + a32[i] * .06) * 255)); D[i * 2 + 1] = Math.min(255, (a8[i] * .5 + a16[i] * .3 + a32[i] * .2) * 255); }
  T.n3 = new THREE.Data3DTexture(D, n, n, n); T.n3.format = THREE.RGFormat; T.n3.type = THREE.UnsignedByteType; T.n3.minFilter = T.n3.magFilter = THREE.LinearFilter; T.n3.wrapS = T.n3.wrapT = T.n3.wrapR = THREE.RepeatWrapping; T.n3.unpackAlignment = 1; T.n3.needsUpdate = true;
  return T;
}
const RIPPLE = /* glsl */`
vec2 hh2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 ripples(vec2 p,float t){ vec2 g=vec2(0.); for(int k=0;k<3;k++){ float fk=float(k); vec2 q=p*(3.1+fk*2.3)+fk*17.31; vec2 i=floor(q),f=fract(q); vec2 h=hh2(i+fk*7.); float tt=t*(1.1+h.x*.5)+h.y*9.; float ph=fract(tt); vec2 c=.3+.4*hh2(i+floor(tt)*3.1+5.); vec2 d=f-c; float r=length(d)+1e-4; float R=ph*.42; float w=sin((r-R)*70.)*smoothstep(.075,0.,abs(r-R))*(1.-ph)*(1.-ph); g+=d/r*w*smoothstep(.5,.3,r); } return g; }`;
// The one surface shader: chipped paint over primer over steel, rust that runs down, wet film, rivulets and rippled puddles.
export function surface(ctx, T, o = {}) {
  const plain = !!o.plain, m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, vertexColors: !plain, roughness: 1, metalness: 1, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, envMapIntensity: o.env ?? 1 });
  m.defines = { STANDARD: '' }; if (plain) m.defines.PLAIN = 1; if (o.film) m.defines.FILM = 1; if (o.grate) m.defines.GRATE = 1;
  if (o.film) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
  const def = { value: new THREE.Vector4(o.paint ?? 1, o.rust ?? .35, o.type ?? 0, .37) }, U = ctx.uniforms, gloss = { value: o.gloss ?? 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tNoise: { value: T.noise }, tNrm: { value: T.nrm }, tChq: { value: T.chq }, uMatDef: def, uGloss: gloss, uTime: U.uTime, uWet: U.uWet, uCamPos: U.uCamPos });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
#ifndef PLAIN
attribute vec4 aFace; attribute vec4 aMat; varying vec4 vFace; varying vec4 vMat;
#endif
varying vec3 vOP; varying vec3 vON; varying vec3 vWN; varying mat3 vO2V;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vOP=position; vON=normal; vO2V=normalMatrix;
#ifdef USE_INSTANCING
#ifndef PLAIN
vOP=(instanceMatrix*vec4(position,1.)).xyz; vON=normalize(mat3(instanceMatrix)*normal);
#else
vO2V=normalMatrix*mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
#endif
#endif
vWN=mat3(modelMatrix)*vON;
#ifndef PLAIN
vFace=aFace; vMat=aMat;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tNoise,tNrm,tChq; uniform vec4 uMatDef; uniform float uTime,uWet,uGloss; uniform vec3 uCamPos;
#ifndef PLAIN
varying vec4 vFace; varying vec4 vMat;
#endif
varying vec3 vOP; varying vec3 vON; varying vec3 vWN; varying mat3 vO2V;
float sR,sM; vec3 sN;
#define TX(s,q,k) textureGrad(s,(q)*(k),gx*(k),gy*(k))
float pulse(float x,float s,float W,float w){ W=min(W,s); float a=x-w*.5,b=x+w*.5; return clamp((floor(b/s)*W+min(mod(b,s),W)-floor(a/s)*W-min(mod(a,s),W))/w,0.,1.); }
${RIPPLE}`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 dX=dFdx(vOP),dY=dFdy(vOP); vec3 n0=normalize(vON),an=abs(n0); vec2 uv,gx,gy; vec3 Tt,Bt;
if(an.y>an.x&&an.y>an.z){uv=vOP.xz;gx=dX.xz;gy=dY.xz;Tt=vec3(1,0,0);Bt=vec3(0,0,1);}else if(an.x>an.z){uv=vOP.zy;gx=dX.zy;gy=dY.zy;Tt=vec3(0,0,1);Bt=vec3(0,1,0);}else{uv=vOP.xy;gx=dX.xy;gy=dY.xy;Tt=vec3(1,0,0);Bt=vec3(0,1,0);}
float cd=length(vViewPosition); vec3 wn=normalize(vWN);
#ifdef PLAIN
vec4 mt=uMatDef; vec4 fc=vec4(0.,0.,1e3,1e3);
#else
vec4 mt=vMat; vec4 fc=vFace;
#endif
float paint=mt.x,rust=mt.y,type=mt.z; vec2 so=vec2(mt.w*17.3,mt.w*9.1);
vec4 nA=TX(tNoise,uv+so,.123),nB=TX(tNoise,uv+so.yx,.53),nC=TX(tNoise,uv,2.1),nr=TX(tNrm,uv+so,1.35);
float e=max(0.,min(fc.z-abs(fc.x),fc.w-abs(fc.y))),bev=smoothstep(.1,.25,1.-length(vON)),edge=max(bev,exp(-e*32.)*.85);
float topD=max(0.,fc.w-fc.y),botD=max(0.,fc.w+fc.y),isV=1.-smoothstep(.3,.8,an.y),up=smoothstep(.72,.97,wn.y);
float stk=TX(tNoise,uv+so,vec2(.23,.06)).a;
vec3 base=max(diffuseColor.rgb,vec3(0.)); vec2 nd=nr.xy*2.-1.;
vec3 rc=mix(vec3(.028,.012,.007),vec3(.15,.052,.018),clamp(nC.r*.5+nB.b*.5,0.,1.)); rc=mix(rc,vec3(.30,.125,.042),smoothstep(.62,.9,nC.b)*.5);
float c=nA.g*.3+nB.g*.42+nC.g*.28+edge*.17+isV*exp(-botD*7.)*.06; float th=mix(.9,.5,rust);
float isDeck=step(.5,type)*step(type,2.5); vec4 cq=vec4(.5,.5,0.,1.);
if(type>.5&&type<1.5){ cq=TX(tChq,uv,4.2); float fl=smoothstep(26.,4.,cd); nd+=(cq.xy*2.-1.)*3.4*up*mix(.3,1.,fl); c+=cq.z*.13*(.3+nB.r)*fl; }
float loss=smoothstep(th,th+.022,c),prim=smoothstep(th-.05,th-.035,c); 
float br=smoothstep(.12,.45,nB.r*.7+rust*.6-edge*.15-cq.z*.3*isDeck);
vec3 steel=vec3(.36,.37,.38)*(.65+.6*nC.b); vec3 und=mix(steel,rc,br); float uM=mix(.95,.12,br),uR=mix(.34,.82,br);
if(type>1.5&&type<2.5){ vec2 q=vOP.xz-vec2(0.,-54.); float r=length(q),w=fwidth(r)+.012; float ring=smoothstep(w,0.,abs(r-10.6)-.42); vec2 a=abs(q); float H=max(smoothstep(w,0.,abs(a.x-1.75)-.42)*smoothstep(w,0.,a.y-3.1),smoothstep(w,0.,a.y-.42)*smoothstep(w,0.,a.x-1.75)); float ed=smoothstep(w,0.,abs(max(max(a.x,a.y),(a.x+a.y)*.70711)-16.2)-.16);
 float wear=smoothstep(.72,.6,nB.g*.5+nC.g*.5+nA.g*.1); base=mix(base,vec3(.72,.40,.03),ring*wear); base=mix(base,vec3(.66,.68,.66),max(H,ed)*wear); nd+=(TX(tNrm,uv,5.1).xy*2.-1.)*1.1; }
vec3 pc=base*(.72+.5*nA.r)*(.86+.28*nC.b); pc=mix(pc,mix(base*.55,vec3(.10,.048,.034),.7)*(.7+.6*nC.r),prim);
vec3 alb; float rg,mtl;
if(type>2.5){ alb=base*(.7+.6*nC.b); rg=mix(.62,.4,nB.r); mtl=0.; nd*=.4; }
else { float rm=smoothstep(th-.12,th+.1,c+rust*.12); vec3 bare=mix(base*(.6+.7*nC.b),rc,rm); alb=mix(bare,mix(pc,und,loss),paint); mtl=mix(mix(.95,.12,rm),mix(0.,uM,loss),paint); rg=mix(mix(.36+.2*nB.r,.8,rm),mix(.36+.2*nB.r,uR,loss),paint); nd*=mix(mix(.09,.55,rm),mix(.045+.2*prim,.72,loss*br+.03),paint); 
 float run=isV*rust*smoothstep(.36,.8,stk+.12*nB.r)*(exp(-topD*.7)*1.3+.62*nA.g); run=clamp(run*1.5+isV*loss*0.,0.,.88)*(1.-loss*.6); alb=mix(alb,rc*1.15,run); rg=mix(rg,.7,run*.7); mtl*=1.-run; }
#ifdef FILM
if(loss>.45||cq.z*nB.g>.52) discard;
#endif
float gr=smoothstep(.3,.8,nA.r*.55+nB.r*.45); alb*=mix(1.,.5,gr*.7); alb*=1.-.5*exp(-botD*2.6)*isV; alb*=1.-.3*smoothstep(.55,.9,TX(tNoise,uv+so.yx,vec2(.4,.09)).a)*isV;
float wet=uWet; alb*=mix(1.,.62,wet*(1.-mtl)*(.5+.5*rg));
float pud=0.;
if(up>.01){ float lo=nA.r*.62+nB.r*.3+nA.g*.12-cq.z*.09*smoothstep(20.,3.,cd); pud=smoothstep(.5,.6,lo)*up*(type>.5&&type<2.5?1.:.55); float damp=smoothstep(.3,.52,lo);
 rg=mix(rg,mix(.5,.24,damp),up*.85); rg=mix(rg,.035,pud); alb*=mix(1.,.45,pud*.85+damp*.15); mtl*=1.-pud*.7; nd*=mix(1.,.05,pud); 
 if(cd<22.){ vec2 rp=ripples(uv,uTime*1.0); nd+=rp*mix(.12,.42,pud)*smoothstep(22.,6.,cd)*up; } }
if(isV>.01){ vec4 rv=TX(tNoise,uv+so+vec2(0.,uTime*.55+nA.r*2.),vec2(.61,.11)); float rr=smoothstep(.6,.8,rv.a)*isV*smoothstep(30.,8.,cd); rg=mix(rg,.09,rr*.85); rg*=mix(1.,.72,wet*isV); nd.x+=(rv.a-.7)*rr*1.3; alb*=1.-.22*rr; }
rg=mix(rg,max(rg,.16),smoothstep(12.,60.,cd)); rg*=uGloss;
{ vec3 vx=dFdx(n0),vy=dFdy(n0); float vr=.5*(dot(vx,vx)+dot(vy,vy)); rg=sqrt(rg*rg+min(vr*3.,.45)); rg=mix(rg,max(rg,.34),isV*smoothstep(6.,30.,cd)); if(type<.5) rg=max(rg,mix(.14,.46,smoothstep(2.5,15.,cd))); rg=max(rg,bev*mix(.3,.62,smoothstep(2.,14.,cd))); }
#ifdef GRATE
vec3 vd=normalize(vOP-uCamPos); float iy=1./max(abs(vd.y),.06); float fx=max(fwidth(vOP.x),1e-4)*1.2,fz=max(fwidth(vOP.z),1e-4)*1.2; float sx=.03*vd.x*iy,sz=.014*vd.z*iy;
float t1=pulse(vOP.x,.041,.0055,fx),c1=pulse(vOP.x+max(sx,0.),.041,.0055+abs(sx),fx),t2=pulse(vOP.z,.102,.007,fz),c2=pulse(vOP.z+max(sz,0.),.102,.007+abs(sz),fz);
float ca=1.-(1.-c1)*(1.-c2),ta=1.-(1.-t1)*(1.-t2); if(ca<.004) discard; float tp=clamp(ta/ca,0.,1.); diffuseColor.a=ca; alb=mix(alb*.35,alb,tp); rg=mix(.55,.22,tp); nd*=.4;
#endif
diffuseColor.rgb=alb; sR=clamp(rg,.03,1.); sM=clamp(mtl,0.,1.); sN=normalize(n0+Tt*nd.x*.55+Bt*nd.y*.55); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sM;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(vO2V*sN); if(dot(normal,normalize(vViewPosition))<0.&&!gl_FrontFacing) normal=-normal;');
  };
  return m;
}
export function sharedMats(ctx, T) {
  const s = (color, paint, rust, type = 0, x = {}) => surface(ctx, T, { plain: true, color, paint, rust, type, ...x });
  const M = ctx.mats; M.steel = s(0x8b9196, 0, .22); M.darkSteel = s(0x34383c, 0, .3); M.rust = s(0x5a3a28, 1, .92); M.paintYellow = s(0xd79a12, 1, .45); M.paintRed = s(0x9e2318, 1, .45); M.paintWhite = s(0xc3c7c4, 1, .4);
  M.grate = s(0x5b6166, 0, .4); M.rubber = s(0x17181a, 0, 0, 3); M.cable = s(0x101214, 0, 0, 3); M.brass = s(0xb58a3c, 0, .12, 0, { gloss: .8 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1416, roughness: .04, metalness: 0, transparent: true, opacity: .38, envMapIntensity: 1.6 });
  return M;
}
