import * as THREE from 'three';
import { NOISE, OCT, DEPTH, LIGHTS, COVER, MAXL } from './glsl.js';
import { createRain } from './rain.js';
import { createFx } from './fx.js';
// The finished picture: G-buffer patch, AO, reflections, fog, light shafts, effects, motion blur, weapon, bloom, exposure, lens.
const V = 12; // most volumetric beams
const FSV = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const FOG = /* glsl */`
uniform vec3 uFogA;uniform vec3 uFogB;uniform vec3 uFlareDir;uniform vec4 uFogP;uniform float uTime;uniform vec3 uCam;
// uFogP: sea-level density, falloff, base density, unused
vec4 fogAt(vec3 ro,vec3 rd,float dist){
  float k=uFogP.y,h=max(ro.y+24.,0.);float dy=rd.y;float e=abs(dy*k)<1e-5?dist:(1.-exp(-clamp(dy*k*dist,-30.,30.)))/(dy*k);
  float od=uFogP.x*exp(-h*k)*e+uFogP.z*dist;float T=exp(-od);
  float s=max(dot(rd,uFlareDir),0.);vec3 c=mix(uFogA,uFogA*1.6,smoothstep(-.05,.35,rd.y)*.4)+uFogB*(pow(s,3.)*.32+pow(s,18.)*.5+.015);
  c+=vec3(.55,.75,1.)*uLightning*.22*(.35+pow(max(dot(rd,normalize(uLightningPos-ro)),0.),4.));
  return vec4(c*(1.-T),T);}
`;
export function create(ctx) {
  const { renderer: R, scene, camera, viewCamera, uniforms: U } = ctx, gl = R.getContext(), hi = ctx.quality !== 'low';
  // --- every fragment shader gets a second output: view normal (octahedral), F0, smoothness ---
  const src0 = gl.shaderSource.bind(gl), DECL = 'layout(location = 0) out highp vec4 pc_fragColor;';
  gl.shaderSource = (sh, s) => { if (s.includes(DECL)) { s = s.replace(DECL, DECL + '\nprecision highp float;\nprecision highp int;\n#define IMAGE_GBUFFER\nlayout(location = 1) out highp vec4 gNR;\n' + OCT); s = s.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, m => m + ' gNR = vec4(0.);'); } src0(sh, s); };
  THREE.ShaderChunk.opaque_fragment += `
#if defined( STANDARD ) && defined( IMAGE_GBUFFER )
gNR = vec4( gbufOct( normalize( normal ) ), mix( .04, dot( diffuseColor.rgb, vec3( .3, .6, .1 ) ), metalnessFactor ), clamp( 1. - roughnessFactor, 0., 1. ) );
#endif
`;
  R.setClearColor(0x000000, 0);
  const HF = THREE.HalfFloatType, LF = THREE.LinearFilter, opt = { type: HF, minFilter: LF, magFilter: LF, depthBuffer: false, generateMipmaps: false };
  const samples = ctx.quality === 'low' ? 0 : ctx.quality === 'medium' ? 2 : 4;
  const rtMain = new THREE.WebGLRenderTarget(4, 4, { type: HF, count: 2, samples, minFilter: LF, magFilter: LF, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  rtMain.textures[1].minFilter = rtMain.textures[1].magFilter = THREE.NearestFilter;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { ...opt, ...o });
  const rtMip = rt({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), rtHalf = rt({ count: 3 }), rtHalfB = rt({ count: 3 }), rtA = rt(), rtB = rt();
  const rtW = rt({ samples: samples || 2, depthBuffer: true }), rtLDR = rt({ type: THREE.UnsignedByteType });
  const rtLum = new THREE.WebGLRenderTarget(64, 64, { ...opt, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), rtE = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...opt, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  const BN = 6, down = [], up = []; for (let i = 0; i < BN; i++) { down.push(rt()); up.push(rt()); }
  // --- uniforms shared by passes and effects ---
  const S = {
    ...U, uCam: U.uCamPos, tDepth: { value: rtMain.depthTexture }, uNF: { value: new THREE.Vector2(.05, 4000) }, uTan: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(4, 4) }, uCamR: { value: new THREE.Matrix3() }, uViewM: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() },
    tMip: { value: rtMip.texture }, tExp: { value: rtE[0].texture }, uFrame: { value: 0 },
    uLP: { value: [] }, uLC: { value: [] }, uLD: { value: [] }, uLN: { value: 0 }, uAmb: { value: new THREE.Color(.02, .034, .042) },
    tCover: { value: null }, uCover: { value: new THREE.Vector4(0, -5, 150, 150) },
    uFogA: { value: new THREE.Color(.022, .058, .072) }, uFogB: { value: new THREE.Color(1, .42, .12) }, uFlareDir: { value: new THREE.Vector3(1, .3, 0) }, uFogP: { value: new THREE.Vector4(.0032, .05, .0007, 0) }
  };
  for (let i = 0; i < MAXL; i++) { S.uLP.value.push(new THREE.Vector4()); S.uLC.value.push(new THREE.Vector4()); S.uLD.value.push(new THREE.Vector4()); }
  const vols = { uVP: { value: [] }, uVC: { value: [] }, uVD: { value: [] }, uVN: { value: 0 }, uVS: { value: new Array(V).fill(0) }, tS0: { value: null }, tS1: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() } }; for (let i = 0; i < V; i++) for (const k of ['uVP', 'uVC', 'uVD']) vols[k].value.push(new THREE.Vector4());
  // --- full-screen passes ---
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const qs = new THREE.Scene(), qm = new THREE.Mesh(tri), qc = new THREE.Camera(); qm.frustumCulled = false; qs.add(qm);
  const mat = (fs, u = {}, glsl3) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, glslVersion: glsl3 ? THREE.GLSL3 : null, toneMapped: false });
  const pass = (m, target) => { qm.material = m; R.setRenderTarget(target); R.render(qs, qc); };
  const mCopy = mat('uniform sampler2D t;varying vec2 vUv;void main(){vec4 c=texture2D(t,vUv);gl_FragColor=vec4(min(max(c.rgb,0.),vec3(300.)),1.);}', { t: { value: null } });
  const mHalf = mat(/* glsl */`precision highp float;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;in vec2 vUv;
uniform sampler2D tDepth,tNR,tMip;uniform mat3 uCamR;uniform mat4 uProj;uniform vec3 uCam;uniform float uTime,uLightning,uStill;uniform vec3 uLightningPos,uWind;uniform vec2 uRes;
uniform vec4 uVP[${V}],uVC[${V}],uVD[${V}];uniform int uVN;uniform float uVS[${V}];uniform highp sampler2DShadow tS0,tS1;uniform mat4 uSM0,uSM1;
${NOISE}${OCT}${DEPTH}
float Z(vec2 uv){return linZ(textureLod(tDepth,uv,0.).x);}
void main(){
  float d=textureLod(tDepth,vUv,0.).x,z=linZ(d);vec3 P=viewPos(vUv,z);vec4 nr=textureLod(tNR,vUv,0.);bool has=nr.a>0.||abs(nr.x)+abs(nr.y)>0.;
  vec3 N=has?gbufDeoct(nr.xy):normalize(cross(dFdx(P),dFdy(P)));float j=ign(gl_FragCoord.xy);bool sky=d>=.999999;
  // ambient occlusion
  float ao=0.;if(!sky&&z<220.){float rad=clamp(1.1/z/uTan.y*.5,.004,.16);float asp=uRes.y/uRes.x;for(int i=0;i<20;i++){float f=(float(i)+j)/20.;float a=float(i)*2.39996+j*6.2832;vec2 u=vUv+vec2(cos(a)*asp,sin(a))*rad*f*f;vec3 v=viewPos(u,Z(u))-P;float l=dot(v,v);ao+=max(0.,dot(v,N)-.012*z*.12-.004)/(l+.02)*smoothstep(3.5,.2,l);}ao=clamp(1.-ao*.155,0.,1.);}else ao=1.;
  o0=vec4(ao,z,0.,1.);
  // screen-space reflections
  vec4 ssr=vec4(0.);float sm=nr.a;
  if(!sky&&has&&sm>.42&&z<160.){vec3 V0=normalize(P),Rr=reflect(V0,N);float rough=1.-sm;float ndv=clamp(dot(-V0,N),0.,1.);float F=nr.z+(max(sm,nr.z)-nr.z)*pow(1.-ndv,5.);
    if(dot(Rr,N)<.02)Rr=normalize(Rr+N*.05);float t=.06+z*.006,st=t*1.2,pt=0.;bool hit=false;vec2 huv=vec2(0.);float hz=0.;vec3 o=P+N*(.01+z*.0015);bool out_=false;float lastZ=0.;
    t*=.6+.8*j;for(int i=0;i<${hi ? 60 : 24};i++){vec3 q=o+Rr*t;if(q.z>-.06){out_=true;break;}vec4 c=uProj*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){out_=true;break;}
      float sz=Z(u);float df=-q.z-sz;lastZ=sz;huv=u;if(df>0.&&df<max(.35,(t-pt)*1.4)+t*.04){float a=pt,b=t;for(int k=0;k<6;k++){float m=(a+b)*.5;vec3 q2=o+Rr*m;vec4 c2=uProj*vec4(q2,1.);vec2 u2=c2.xy/c2.w*.5+.5;if(-q2.z-Z(u2)>0.){b=m;huv=u2;}else a=m;}t=b;hit=true;break;}
      pt=t;t+=st;st*=${hi ? '1.095' : '1.17'};}
    float conf=0.;if(hit)conf=1.;else if(!out_&&lastZ>800.)conf=.85;
    vec2 e=smoothstep(vec2(0.),vec2(.1,.14),huv)*smoothstep(vec2(0.),vec2(.1,.1),1.-huv);conf*=e.x*e.y*smoothstep(.42,.72,sm)*smoothstep(.85,.35,Rr.z);
    if(conf>0.){float lod=clamp(log2(1.+rough*min(t,30.)*uRes.y*.10/(z+t)*1.6),0.,6.)+.4;ssr=vec4(min(textureLod(tMip,huv,lod).rgb,vec3(60.)),1.)*conf*clamp(F*1.15,0.,1.);}}
  if(!(ssr.r+ssr.g+ssr.b<1e4))ssr=vec4(0.);o1=ssr;
  // light shafts and lit rain haze
  vec3 rd=uCamR*normalize(P),acc=vec3(0.);float mx=min(length(P),170.);
  if(uVN>0)for(int i=0;i<${hi ? 40 : 14};i++){float f=(float(i)+j)/${hi ? '40.' : '14.'};float t=mx*f*f+.05,dt=mx*2.*f/${hi ? '40.' : '14.'};vec3 p=uCam+rd*t;vec3 c=vec3(0.);
    for(int k=0;k<uVN;k++){vec3 L=uVP[k].xyz-p;float d2=dot(L,L),dl=sqrt(d2);if(dl>uVP[k].w)continue;vec3 l=L/dl;float a=1./(d2+7.)*pow(max(1.-dl/uVP[k].w,0.),1.5);if(uVC[k].w>-1.5){float cc=dot(-l,uVD[k].xyz);a*=smoothstep(uVC[k].w,mix(uVC[k].w,1.,.45),cc);if(a<=0.)continue;}
      if(uVS[k]>.5){vec4 sc=(uVS[k]<1.5?uSM0:uSM1)*vec4(p,1.);sc.xyz/=sc.w;sc.z-=.0008;if(sc.x>0.&&sc.x<1.&&sc.y>0.&&sc.y<1.)a*=uVS[k]<1.5?texture(tS0,sc.xyz):texture(tS1,sc.xyz);if(a<=0.)continue;}
      float ct=dot(rd,l);a*=(uVC[k].w>-1.5?.09:.035)+.55*pow(max(ct,0.),6.)+.10*ct*ct;c+=uVC[k].rgb*a;}
    if(c.r+c.g+c.b>0.){vec3 np=p*vec3(.5,.16,.5)-uWind*uTime*.35+vec3(0.,uTime*2.6,0.);c*=.35+1.1*vn3(np)*(.5+vn3(np*3.1));}
    acc+=c*dt;}
  if(!(acc.r+acc.g+acc.b<1e4))acc=vec3(0.);o2=vec4(min(acc,vec3(12.)),1.);
}`, { ...S, ...vols, tNR: { value: rtMain.textures[1] } }, true);
  const mBlur = mat(/* glsl */`precision highp float;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;in vec2 vUv;uniform sampler2D a,b,c;uniform vec2 px;
void main(){vec4 A=textureLod(a,vUv,0.);float z=A.g,w=0.;vec4 B=vec4(0.),C=vec4(0.);float ao=0.,wc=0.;
for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)*px;vec4 s=textureLod(a,u,0.);float g=exp(-float(x*x+y*y)*.18);float k=g*max(0.,1.-abs(s.g-z)/(z*.03+.02))+1e-5;ao+=s.r*k;vec4 r=textureLod(b,u,0.);float kr=k/(1.+max(r.r,max(r.g,r.b)));B+=r*k;w+=k;float kc=g*(.15+max(0.,1.-abs(s.g-z)/(z*.25+.5)));C+=textureLod(c,u,0.)*kc;wc+=kc;}
o0=vec4(ao/w,z,0.,1.);o1=B/w;o2=C/wc;}`, { a: { value: rtHalf.textures[0] }, b: { value: rtHalf.textures[1] }, c: { value: rtHalf.textures[2] }, px: { value: new THREE.Vector2() } }, true);
  const mLit = mat(/* glsl */`uniform sampler2D tC,tDepth,a,b,c;uniform vec2 hpx;uniform mat3 uCamR;uniform float uLightning;uniform vec3 uLightningPos;varying vec2 vUv;
${NOISE}${DEPTH}${FOG}
void main(){float d=textureLod(tDepth,vUv,0.).x,z=linZ(d);vec3 col=max(texture2D(tC,vUv).rgb,0.);
  vec2 g=vUv/hpx-.5,f=fract(g);g=(floor(g)+.5)*hpx;float w=0.,ao=0.;vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec2 u=g+o*hpx;vec4 A=textureLod(a,u,0.);vec2 m=mix(1.-f,f,o);float k=(m.x*m.y+.02)*max(1e-4,1.-abs(A.g-z)/(z*.04+.02));w+=k;ao+=A.r*k;s+=textureLod(b,u,0.)*k;}ao/=w;s/=w;
  float br=luma(col);col*=mix(vec3(1.),pow(vec3(ao),vec3(.92,1.,1.04)),.92*(1.-smoothstep(.6,3.,br)));
  col=col*(1.-s.a)+s.rgb;
  vec3 P=viewPos(vUv,z),rd=uCamR*normalize(P);float dist=length(P);bool sky=d>=.999999;vec4 fg=fogAt(uCam,rd,sky?900.:dist);
  float band=sky?0.:fbm2(vec2(atan(rd.x,rd.z)*9.+uTime*.05,rd.y*7.+uTime*.35));fg.rgb*=sky?1.:.75+.5*band;
  if(sky)fg=mix(vec4(0.,0.,0.,1.),fg,smoothstep(.30,-.04,rd.y)*.5);
  col=col*fg.a+fg.rgb;col+=textureLod(c,vUv,0.).rgb;gl_FragColor=vec4(min(col,vec3(300.)),1.);}`, { ...S, tC: { value: rtMain.textures[0] }, a: { value: rtHalfB.textures[0] }, b: { value: rtHalfB.textures[1] }, c: { value: rtHalfB.textures[2] }, hpx: { value: new THREE.Vector2() } });
  const mBlurM = mat(/* glsl */`uniform sampler2D t,tDepth,tW;uniform mat4 uRe;uniform float uMB;varying vec2 vUv;${NOISE}
void main(){float d=textureLod(tDepth,vUv,0.).x;vec4 p=uRe*vec4(vec3(vUv,d)*2.-1.,1.);vec2 v=(vUv-(p.xy/p.w*.5+.5))*uMB;float l=length(v);v*=min(1.,.045/max(l,1e-5));vec3 c=vec3(0.);
if(l>.0006){float j=ign(gl_FragCoord.xy);for(int i=0;i<10;i++)c+=textureLod(t,vUv+v*((float(i)+j)/10.-.5),0.).rgb;c/=10.;}else c=texture2D(t,vUv).rgb;
vec4 w=texture2D(tW,vUv);gl_FragColor=vec4(c*(1.-clamp(w.a,0.,1.))+max(w.rgb,0.),1.);}`, { t: { value: rtA.texture }, tDepth: S.tDepth, tW: { value: rtW.texture }, uRe: { value: new THREE.Matrix4() }, uMB: { value: 0 } });
  const mLum = mat(`uniform sampler2D t;varying vec2 vUv;${NOISE}void main(){float s=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++){s+=log2(clamp(luma(texture2D(t,vUv+(vec2(x,y)-1.5)/256.).rgb),.002,6.));}vec2 q=vUv-.5;float w=exp(-dot(q,q)*3.);gl_FragColor=vec4(s/16.*w,w,0.,1.);}`, { t: { value: rtB.texture } });
  const mExp = mat(`uniform sampler2D t,p;uniform float dt,first,uStill;void main(){vec2 l=textureLod(t,vec2(.5),8.).rg;float a=exp2(l.x/l.y);float e=clamp(.092/a,.3,4.);float o=texture2D(p,vec2(.5)).r;float r=e<o?5.:1.4;gl_FragColor=vec4(first>.5||!(o>0.)?e:o+(e-o)*(1.-exp(-dt*r)),0.,0.,1.);}`, { t: { value: rtLum.texture }, p: { value: null }, dt: { value: 0 }, first: { value: 1 }, uStill: U.uStill });
  const mDown = mat(`uniform sampler2D t,tExp;uniform vec2 px;uniform float k;varying vec2 vUv;${NOISE}vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(k>.5){c*=texture2D(tExp,vec2(.5)).r;c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.25,1.6,l);}return c;}vec3 kar(vec3 a,vec3 b,vec3 c,vec3 d){vec3 m=(a+b+c+d)*.25;return m/(1.+k*luma(m)*.25);}
void main(){vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(-2,-2)),f=s(vec2(0,-2)),g=s(vec2(2,-2)),h=s(vec2(-2,0)),i=s(vec2(0)),j=s(vec2(2,0)),l=s(vec2(-2,2)),m=s(vec2(0,2)),n=s(vec2(2,2));
gl_FragColor=vec4(kar(a,b,c,d)*.5+kar(e,f,h,i)*.125+kar(f,g,i,j)*.125+kar(h,i,l,m)*.125+kar(i,j,m,n)*.125,1.);}`, { t: { value: null }, tExp: S.tExp, px: { value: new THREE.Vector2() }, k: { value: 0 } });
  const mUp = mat(`uniform sampler2D t,b;uniform vec2 px;uniform float w;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*w,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } });
  const mFinal = mat(/* glsl */`uniform sampler2D t,tB,tExp;uniform float uTime,uReal,uStill,uGlass,uWipe,uHurt,uShock,uAsp,uLightning;uniform vec2 uRes;varying vec2 vUv;${NOISE}
// rain on the helmet glass: xy = refraction offset, z = mask
vec3 bead(vec2 uv,float sc,float t,float dens){vec2 g=uv*sc,id=floor(g),f=fract(g)-.5;vec2 h=h22(id+sc);float ph=h12(id*1.7+sc),life=fract(t*.06*(1.+ph)+ph);if(h12(id+floor(t*.06*(1.+ph)+ph)*7.3)>dens)return vec3(0.);vec2 c=(h-.5)*.55;float r=mix(.07,.27,h.x*h.y);vec2 q=f-c;q.y*=.86;q.x*=1.+.35*q.y;float d=length(q);float m=smoothstep(r,r*.45,d)*smoothstep(0.,.03,life)*smoothstep(1.,.75,life);return vec3(q/r*m*(d/r),m);}
vec3 runner(vec2 uv,float t){vec2 a=vec2(9.,1.6);vec2 q=uv;float col=floor(q.x*a.x);float sh=h11(col+3.);q.y+=t*(.10+.16*sh)+sh*9.;vec2 id=floor(q*a);vec2 h=h22(id+31.);if(h.x>.34)return vec3(0.);vec2 f=fract(q*a)-vec2(.5,0.);float y=uv.y*14.;float x=(h.y-.5)*.5+sin(y+sin(y*1.7+h.x*9.))*.10;float ti=fract(t*.35+h.y);float py=.12+.7*(ti<.8?1.-ti/.8:(ti-.8)*5.);vec2 p=vec2(x,py);vec2 e=(f-p)*vec2(1./a.x,1./a.y)*9.;float d=length(e*vec2(1.,.8));float m=smoothstep(.17,.11,d);float tr=smoothstep(.085,.03,abs(e.x))*step(p.y,f.y)*smoothstep(1.,p.y,f.y);float dots=smoothstep(.35,.75,sin(f.y*52.+h.x*20.)*.5+.5);tr*=mix(.35,1.,dots);return vec3(e*5.*m*d*5.+vec2(e.x*9.*tr,0.),max(m,tr*.7));}
vec3 tone(vec3 x){ // filmic shoulder per channel with hue kept: bright flame stays orange
  x*=1.05;float m=max(x.r,max(x.g,x.b));vec3 a=(x*(x*2.51+.03))/(x*(x*2.43+.59)+.14);float mt=(m*(m*2.51+.03))/(m*(m*2.43+.59)+.14);vec3 b=x/max(m,1e-4)*mt;return clamp(mix(a,b,.42),0.,1.);}
void main(){vec2 q=vUv-.5;float r2=dot(q*vec2(uAsp,1.),q*vec2(uAsp,1.));vec2 uv=.5+q*(1.-.035*(r2-.55)-.016);
  vec2 gu=vec2(q.x*uAsp,q.y)+vec2(0.,uWipe);float edge=smoothstep(.10,.75,length(q*vec2(1.25,1.)));vec3 dr=bead(gu+4.,6.,uTime,.34*uGlass*edge)+bead(gu+9.3,17.,uTime,.42*uGlass*(edge*.8+.06));dr+=runner(gu,uTime)*uGlass*edge;dr.xy=clamp(dr.xy,-1.2,1.2);
  uv-=dr.xy*vec2(1./uAsp,1.)*.040*smoothstep(0.,1.,dr.z);
  if(uShock>.001){float r=length(q*vec2(uAsp,1.)),w=(1.-uShock)*1.5;float k=exp(-pow((r-w)*7.,2.))*uShock;uv-=normalize(q+1e-5)*k*.035;}
  vec3 c;float ca=.0011*r2+.0022*uShock;vec2 cd=q*ca*2.;c.r=texture2D(t,uv+cd).r;c.g=texture2D(t,uv).g;c.b=texture2D(t,uv-cd).b;
  vec3 bl=texture2D(tB,uv).rgb;float ex=texture2D(tExp,vec2(.5)).r;c*=ex;float gm=clamp(dr.z,0.,1.);c=mix(c,c*(.80+.42*smoothstep(-.6,.8,-dr.y)),gm*.7);
  c=mix(c,bl*.5,.0)+bl*.085*(1.+gm*.6);
  c*=1.-.34*smoothstep(.22,1.05,r2);float l=luma(c);
  // grade: teal shadows, warm highlights, rich colour
  c=mix(vec3(l),c,1.16);c*=mix(vec3(.90,1.03,1.10),vec3(1.05,1.,.95),smoothstep(.02,.7,l));c=max(c,0.);
  c=mix(c,c*vec3(.93,1.02,1.08)+vec3(.0,.002,.004),uStill);
  c=tone(c);c=mix(c,c*vec3(1.1,.35,.28),uHurt*smoothstep(.12,.75,r2));
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,luma(c));}`, { t: { value: rtB.texture }, tB: { value: up[0].texture }, tExp: S.tExp, uTime: U.uTime, uReal: U.uReal, uStill: U.uStill, uLightning: U.uLightning, uGlass: { value: 1 }, uWipe: { value: 0 }, uHurt: { value: 0 }, uShock: { value: 0 }, uAsp: { value: 1.7 }, uRes: S.uRes });
  const mFxaa = mat(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float uFrame;varying vec2 vUv;${NOISE}
void main(){vec4 m=texture2D(t,vUv);float a=texture2D(t,vUv+vec2(-1,-1)*px).a,b=texture2D(t,vUv+vec2(1,-1)*px).a,c=texture2D(t,vUv+vec2(-1,1)*px).a,d=texture2D(t,vUv+vec2(1,1)*px).a;float mn=min(m.a,min(min(a,b),min(c,d))),mx=max(m.a,max(max(a,b),max(c,d)));vec3 o=m.rgb;
vec3 n=(texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb+texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb)*.25;float ct=smoothstep(.10,.30,mx-mn);o+=(n-o)*.26*ct+clamp((o-n)*.22,-.012,.012)*(1.-ct);
float l=luma(o);float g=h12(gl_FragCoord.xy+vec2(fract(uFrame*.6180339)*431.,fract(uFrame*.754877)*317.))+h12(gl_FragCoord.xy*1.3+vec2(fract(uFrame*.3819)*733.,91.))-1.;o+=g*.022*(1.-l*.7);gl_FragColor=vec4(o,1.);}`, { t: { value: rtLDR.texture }, px: { value: new THREE.Vector2() }, uFrame: S.uFrame });
  // --- effects ---
  const fxScene = new THREE.Scene(); ctx.fx = { scene: fxScene, S, FOG, vols };
  const rain = createRain(ctx, S, fxScene), fx = createFx(ctx, S, fxScene, rain); ctx.fx.rain = rain; Object.assign(ctx.fx, fx);
  const F = mFinal.uniforms, prevVP = new THREE.Matrix4(), curVP = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), prevF = new THREE.Vector3(0, 0, -1), f0 = new THREE.Vector3(); let lights = null, ei = 0, first = true, started = false, rdt = 1 / 60, prevPos = new THREE.Vector3();
  ctx.events.on('playerHurt', e => { F.uHurt.value = Math.min(1, F.uHurt.value + .35 + (e.amount || 10) * .012); }); ctx.events.on('stillOff', () => { F.uShock.value = 1; });
  function gatherLights() {
    if (!lights) { lights = []; scene.traverse(o => { if ((o.isSpotLight || o.isPointLight)) lights.push(o); }); }
    let n = 0; for (const l of lights) { if (l.intensity <= 0 || n >= MAXL) continue; const P = S.uLP.value[n], C = S.uLC.value[n], D = S.uLD.value[n]; l.getWorldPosition(v); P.set(v.x, v.y, v.z, l.distance || 0); C.set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, -2);
      if (l.isSpotLight) { C.w = Math.cos(l.angle); l.target.getWorldPosition(f0).sub(v).normalize(); D.set(f0.x, f0.y, f0.z, Math.cos(l.angle * (1 - l.penumbra)) + 1e-4); } n++; }
    S.uLN.value = n;
    n = 0; for (const b of ctx.volLights) { if (n >= V || !(b.intensity > 0)) continue; vols.uVP.value[n].set(b.pos.x, b.pos.y, b.pos.z, b.range || 60); const bk = VK * (b.type === 'point' && b.intensity > 1500 ? .45 : 1); vols.uVC.value[n].set(b.color.r * b.intensity * bk, b.color.g * b.intensity * bk, b.color.b * b.intensity * bk, b.type === 'point' ? -2 : Math.cos(b.angle || .4)); if (b.dir) vols.uVD.value[n].set(b.dir.x, b.dir.y, b.dir.z, 0); vols.uVS.value[n] = 0; const sl = lights.find(l => l.castShadow && l.position === b.pos); if (sl && sl.shadow.map?.depthTexture?.compareFunction) { const si = shIdx.indexOf(sl) < 0 ? shIdx.push(sl) - 1 : shIdx.indexOf(sl); if (si < 2) { vols.uVS.value[n] = si + 1; vols['tS' + si].value = sl.shadow.map.depthTexture; vols['uSM' + si].value.copy(sl.shadow.matrix); } } n++; }
    const key = lights.find(l => l.isSpotLight && l.castShadow && l.color.r > l.color.b * 1.6 && l.intensity > 4000);
    if (key && n < V && key.shadow.map?.depthTexture?.compareFunction) { let si = shIdx.indexOf(key); if (si < 0) si = shIdx.push(key) - 1; if (si < 2) { key.getWorldPosition(v); key.target.getWorldPosition(f0).sub(v).normalize(); vols.uVP.value[n].set(v.x, v.y, v.z, 150); const kk = key.intensity * VK * .13; vols.uVC.value[n].set(key.color.r * kk, key.color.g * kk, key.color.b * kk, Math.cos(key.angle)); vols.uVD.value[n].set(f0.x, f0.y, f0.z, 0); vols.uVS.value[n] = si + 1; vols['tS' + si].value = key.shadow.map.depthTexture; vols['uSM' + si].value.copy(key.shadow.matrix); n++; } }
    for (const p of lights) if (p.isPointLight && p.intensity > 5 && p.parent === scene && p.distance && p.userData.flash !== false && n < V && isFlash(p)) { vols.uVS.value[n] = 0; vols.uVP.value[n].set(p.position.x, p.position.y, p.position.z, Math.min(p.distance, 30)); vols.uVC.value[n].set(p.color.r * Math.min(p.intensity, 500) * VK * .22, p.color.g * Math.min(p.intensity, 500) * VK * .22, p.color.b * Math.min(p.intensity, 500) * VK * .22, -2); n++; }
    vols.uVN.value = n;
  }
  const shIdx = [], VK = .0135, flashes = new Set(); scene.traverse(o => { if (o.isPointLight) flashes.add(o); }); const isFlash = p => flashes.has(p);
  // highest solid surface above each point, so rain never falls through roofs and splashes land on real things
  function bakeCover() {
    const c = S.uCover.value, oc = new THREE.OrthographicCamera(-c.z / 2, c.z / 2, c.w / 2, -c.w / 2, 0, 63.5); oc.position.set(c.x, 40, c.y); oc.up.set(0, 0, 1); oc.lookAt(c.x, 0, c.y); oc.updateMatrixWorld(true);
    // three flips x for this view; the shader below writes world y, and the sampler maps through the same camera
    const geo = ctx.physics?.geo; if (!geo) return; const t = new THREE.WebGLRenderTarget(1500, 1500, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uCover: S.uCover }, vertexShader: 'uniform vec4 uCover;varying float y;void main(){y=position.y;vec2 u=(position.xz-uCover.xy)/uCover.zw*2.;gl_Position=vec4(u,1.-(position.y+30.)/75.*2.,1.);}', fragmentShader: 'varying float y;void main(){if(y>44.)discard;gl_FragColor=vec4(y,0.,0.,1.);}' });
    const s = new THREE.Scene(), me = new THREE.Mesh(geo, m); me.frustumCulled = false; s.add(me); const cc = new THREE.Color(), ca = R.getClearAlpha(); R.getClearColor(cc); R.setRenderTarget(t); R.setClearColor(new THREE.Color(-24, 0, 0), 1); gl.clearColor(-24, 0, 0, 1); R.clear(); R.render(s, qc); R.setClearColor(cc, ca); S.tCover.value = t.texture;
    const N = 1500, buf = new Float32Array(N * N * 4); R.readRenderTargetPixels(t, 0, 0, N, N, buf); ctx.fx.coverY = (x, z) => { const i = Math.floor(((x - c.x) / c.z + .5) * N), j = Math.floor(((z - c.y) / c.w + .5) * N); return i < 0 || j < 0 || i >= N || j >= N ? -24 : buf[(j * N + i) * 4]; };
    R.setRenderTarget(null); m.dispose();
  }
  function start() { started = true; scene.fog = null; try { bakeCover(); } catch (e) { console.error('cover', e); } const f = ctx.L.flare.tip; ctx.fx.flarePos = new THREE.Vector3(...f); }
  ctx.fx.coverY = () => -24; S.tCover.value = (() => { const t = new THREE.DataTexture(new Float32Array([-24, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; })();
  return {
    S, fxScene,
    resize(w, h) {
      rtMain.setSize(w, h); rtA.setSize(w, h); rtB.setSize(w, h); rtW.setSize(w, h); rtLDR.setSize(w, h); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); rtMip.setSize(hw, hh); rtHalf.setSize(hw, hh); rtHalfB.setSize(hw, hh);
      let a = w, b = h; for (let i = 0; i < BN; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); down[i].setSize(a, b); up[i].setSize(a, b); }
      S.uRes.value.set(w, h); mBlur.uniforms.px.value.set(1 / hw, 1 / hh); mLit.uniforms.hpx.value.set(1 / hw, 1 / hh); mFxaa.uniforms.px.value.set(1 / w, 1 / h); F.uAsp.value = w / h; first = true;
    },
    update(dt, realDt) {
      if (!started) start(); rdt = realDt; const p = U.uCamPos.value; S.uFrame.value = ctx.time.frame % 1024;
      F.uHurt.value = Math.max(0, F.uHurt.value - realDt * .9); F.uShock.value = Math.max(0, F.uShock.value - realDt * 1.5);
      camera.getWorldDirection(f0); const turn = Math.min(1, f0.distanceTo(prevF) / Math.max(realDt, 1e-4) * .12); prevF.copy(f0); const sp = Math.min(1, prevPos.distanceTo(p) / Math.max(realDt, 1e-4) / 8); prevPos.copy(p);
      const covered = ctx.fx.coverY(p.x, p.z) > p.y + .3 ? .25 : 1; F.uGlass.value += ((covered * (1 - .55 * turn) * (.62 + .38 * Math.max(0, f0.y))) - F.uGlass.value) * (1 - Math.exp(-realDt * 2.2)); F.uWipe.value += realDt * (turn * .12 + sp * .02) * (1 - ctx.time.still * .5);
      rain.update(dt, realDt); fx.update(dt, realDt);
    },
    render() {
      const w = ctx.width, h = ctx.height; if (rtMain.width !== w || rtMain.height !== h) this.resize(w, h);
      S.uNF.value.set(camera.near, camera.far); const ty = Math.tan(camera.fov * Math.PI / 360) / camera.zoom; S.uTan.value.set(ty * camera.aspect, ty); S.uCamR.value.setFromMatrix4(camera.matrixWorld); S.uProj.value.copy(camera.projectionMatrix); S.uViewM.value.copy(camera.matrixWorldInverse); S.uFlareDir.value.copy(ctx.fx.flarePos || f0).sub(U.uCamPos.value).normalize(); S.uFogB.value.setRGB(.16, .062, .017).multiplyScalar(U.uFlare.value);
      gatherLights();
      R.setRenderTarget(rtMain); R.setClearColor(0, 0); R.clear(); R.render(scene, camera);
      const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      mCopy.uniforms.t.value = rtMain.textures[0]; pass(mCopy, rtMip); pass(mHalf, rtHalf); pass(mBlur, rtHalfB); pass(mLit, rtA);
      mCopy.uniforms.t.value = rtA.texture; pass(mCopy, rtMip);
      R.setRenderTarget(rtA); R.render(fxScene, camera);
      const bg = scene.background, sa = scene.matrixWorldAutoUpdate; scene.background = null; scene.matrixWorldAutoUpdate = false; R.setRenderTarget(rtW); R.setClearColor(0, 0); R.clear(); R.render(scene, viewCamera); scene.background = bg; scene.matrixWorldAutoUpdate = sa; R.shadowMap.autoUpdate = au;
      curVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (rdt > 1e-4) { if (first) prevVP.copy(curVP); mBlurM.uniforms.uRe.value.copy(prevVP).multiply(inv.copy(curVP).invert()); mBlurM.uniforms.uMB.value = first ? 0 : Math.min(1.5, .5 * (1 / 60) / rdt * 1.1); prevVP.copy(curVP); } else mBlurM.uniforms.uMB.value = 0;
      pass(mBlurM, rtB); pass(mLum, rtLum); mExp.uniforms.p.value = rtE[ei].texture; mExp.uniforms.dt.value = rdt; mExp.uniforms.first.value = first ? 1 : 0; ei ^= 1; pass(mExp, rtE[ei]); S.tExp.value = rtE[ei].texture; first = false;
      let t = rtB; for (let i = 0; i < BN; i++) { mDown.uniforms.t.value = t.texture; mDown.uniforms.px.value.set(1 / t.width, 1 / t.height); mDown.uniforms.k.value = i ? 0 : 1; pass(mDown, down[i]); t = down[i]; }
      for (let i = BN - 2; i >= 0; i--) { const s = i === BN - 2 ? down[BN - 1] : up[i + 1]; mUp.uniforms.t.value = s.texture; mUp.uniforms.b.value = down[i].texture; mUp.uniforms.px.value.set(1 / s.width, 1 / s.height); mUp.uniforms.w.value = 1.05; pass(mUp, up[i]); }
      pass(mFinal, rtLDR); pass(mFxaa, null);
    }
  };
}
