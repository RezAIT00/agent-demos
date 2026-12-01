/* =====================================================================
   Frame pipeline.  Each world is rendered in its own frame into its own
   HDR target, lit/hazed/graded, and the next world is composited through
   its glass globe analytically (ray/sphere per pixel), so there is no
   mesh for the near plane to clip while the camera passes the surface.
   ===================================================================== */
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
function fsMat(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
}

const AO_FRAG = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uProj, uProjInv; uniform vec2 uRes; uniform float uRadius; varying vec2 vUv; ${GLSL_NOISE}
vec3 vpos(vec2 uv){ float d=textureLod(tDepth,uv,0.).x; vec4 p=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
void main(){
  float d=textureLod(tDepth,vUv,0.).x; if(d>=.999999){ gl_FragColor=vec4(1.,1e5,0.,1.); return; }
  vec3 P=vpos(vUv); vec2 px=1./uRes;
  vec3 r=vpos(vUv+vec2(px.x,0.))-P, l=P-vpos(vUv-vec2(px.x,0.)), u=vpos(vUv+vec2(0.,px.y))-P, dn=P-vpos(vUv-vec2(0.,px.y));
  vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(u.z)<abs(dn.z)?u:dn; vec3 N=normalize(cross(dx,dy));
  float rad=uRadius; float spx=rad*uProj[1][1]*.5*uRes.y/(-P.z);
  if(spx<1.6){ gl_FragColor=vec4(1.,-P.z,0.,1.); return; }
  if(spx>90.){ rad*=90./spx; spx=90.; }
  float rot=h21(gl_FragCoord.xy)*6.2831, occ=0.;
  const int NS=14;
  for(int i=0;i<NS;i++){
    float k=(float(i)+.5)/float(NS); float a=rot+float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*spx*k*px;
    vec3 S=vpos(vUv+o); vec3 v=S-P; float vv=dot(v,v); float nv=dot(v,N)*inversesqrt(vv+1e-6);
    occ+=max(nv-.12,0.)*(1.-smoothstep(rad*rad*.6,rad*rad*2.4,vv));
  }
  float ao=clamp(1.-occ/float(NS)*2.4,0.,1.);
  gl_FragColor=vec4(ao,-P.z,0.,1.);
}`;

const RESOLVE_FRAG = /* glsl */`
uniform sampler2D tColor, tDepth, tAO, tOuter; uniform mat4 uProjInv, uViewInv; uniform vec3 uCamPos;
uniform vec3 uHazeCol, uHazeSun, uSunDir, uTint, uLift; uniform float uHazeDensity, uHazeFalloff, uHazeStart;
uniform float uExposure, uSat, uContrast, uSee, uAOAmt, uTime; uniform vec2 uAOTexel;
varying vec2 vUv; ${GLSL_NOISE}
void main(){
  float d=texture2D(tDepth,vUv).x; vec3 col=texture2D(tColor,vUv).rgb; bool sky=d>=.999999;
  if(!sky){
    vec4 p=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 vp=p.xyz/p.w; float z=-vp.z;
    float ao=0., wsum=0.;
    for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){
      vec2 s=texture2D(tAO, vUv+(vec2(i,j)-.5)*uAOTexel).xy; float w=1./(1.+abs(s.y-z)*40./z) ; w*=w; ao+=s.x*w; wsum+=w; }
    ao=ao/max(wsum,1e-4);
    float lumc=dot(col,vec3(.3,.6,.1));
    col*=mix(1., ao, uAOAmt*(1.-smoothstep(1.2,3.5,lumc)));
    vec3 wp=(uViewInv*vec4(vp,1.)).xyz; vec3 rd=wp-uCamPos; float dist=length(rd); rd/=dist;
    float b=dot(uCamPos,rd), c=dot(uCamPos,uCamPos)-1.e4, h=b*b-c; float te=(c>0.&&h>0.)?max(-b-sqrt(h),0.):0.;
    float len=max(dist-te-uHazeStart,0.); float y0=uCamPos.y+rd.y*(te+uHazeStart)-(${GY.toFixed(1)});
    float k=uHazeFalloff, ky=k*rd.y;
    float integ=exp(-k*max(y0,0.))*(abs(ky)<1e-4?len:(1.-exp(-clamp(ky*len,-6.,60.)))/ky);
    float fog=1.-exp(-uHazeDensity*max(integ,0.));
    vec3 hc=mix(uHazeCol,uHazeSun,pow(max(dot(rd,uSunDir),0.),5.));
    col=mix(col,hc,clamp(fog,0.,.94));
  }
  col*=uExposure*uTint;
  float l=dot(col,vec3(.2126,.7152,.0722));
  col=max(mix(vec3(l),col,uSat),0.);
  col=.18*pow(col/.18,vec3(uContrast));
  col+=uLift*(1.-smoothstep(0.,.5,l));
  if(uSee>.003){
    /* the world outside, seen back through the glass shell around us */
    vec2 q=vUv-.5; float rr=length(q*vec2(1.15,.9));
    vec2 wob=vec2(vn(q*7.+uTime*.6),vn(q*7.+31.-uTime*.5))-.5;
    vec2 ouv=.5+q*(1.-.075*uSee-.05*rr*rr)+wob*.012*uSee;
    vec3 oc=vec3(0.);
    for(int i=0;i<7;i++){ float a=float(i)*2.39996; float rd=sqrt(float(i)/7.)*.0035*(.5+rr); oc+=texture2D(tOuter, clamp(ouv+vec2(cos(a),sin(a)*1.7)*rd,.001,.999)).rgb; }
    oc/=7.;
    if(sky){ float s=uSee*mix(.62,1.05,smoothstep(.05,.62,rr)); col=mix(col, oc*vec3(.93,1.,1.07)+col*.22, clamp(s,0.,1.)); }
    float edge=smoothstep(.34,.78,rr)*uSee; col+=oc*edge*.28+vec3(.35,.55,.75)*edge*edge*.05;
    float streak=pow(max(1.-abs(rr-.62-.05*vn(q*3.))*9.,0.),3.)*smoothstep(.0,.5,vn(vec2(atan(q.y,q.x)*2.6,uTime*.35)));
    col+=vec3(.55,.75,1.)*streak*uSee*.12;
  }
  gl_FragColor=vec4(col,1.); gl_FragDepth=d;
}`;

const PORTAL_FRAG = /* glsl */`
uniform sampler2D tBase, tDepth, tChild; uniform samplerCube tRefl;
uniform mat4 uProjInv, uProj; uniform mat3 uViewToWorld; uniform vec3 uCenter, uGlow, uGlintCol, uFallA, uFallB, uL0, uL1, uL2;
uniform float uRadius, uHalo, uUseChild, uTime, uReflGain, uGloss;
varying vec2 vUv; ${GLSL_NOISE}
float lobe(vec3 R, vec3 L, float sharp){ return pow(max(dot(R,L),0.),sharp); }
float softbox(vec3 R, vec3 L, vec2 size){ vec3 t=normalize(cross(vec3(0.,1.,0.),L)); vec3 bt=cross(L,t);
  float f=dot(R,L); if(f<.2) return 0.; vec2 p=vec2(dot(R,t),dot(R,bt))/f; vec2 q=smoothstep(size, size*.45, abs(p)); return q.x*q.y; }
void main(){
  vec3 base=texture2D(tBase,vUv).rgb; float d=texture2D(tDepth,vUv).x;
  vec4 fp=uProjInv*vec4(vUv*2.-1.,1.,1.); vec3 v=normalize(fp.xyz/fp.w);
  float pdist=1e9; if(d<.999999){ vec4 p=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.); pdist=length(p.xyz/p.w); }
  vec3 C=uCenter; float b=dot(v,C), cc=dot(C,C)-uRadius*uRadius, disc=b*b-cc; float rel=length(C)/uRadius-1.;
  float nw=smoothstep(.015,.5,rel);
  vec3 col=base; float od=d;
  if(cc>0. && b>0.){
    float closest=sqrt(max(dot(C,C)-b*b,0.));
    if(b<pdist+uRadius*.15 && closest>uRadius){ float k=(closest-uRadius)/uRadius; col+=uGlow*(exp(-k*26.)*.55+exp(-k*5.5)*.14)*uHalo*nw; }
  }
  if(cc<=0.){ col=texture2D(tChild,vUv).rgb; }
  else if(disc>0. && b>0.){
    float tH=b-sqrt(disc);
    if(tH<pdist){
      vec3 H=v*tH; vec3 N=normalize(H-C); float ci=clamp(-dot(v,N),0.,1.);
      float rim=1.-ci;
      vec2 ns=N.xy*vec2(.6,1.);
      float bend=pow(rim,2.4)*nw;
      vec2 cuv=vUv-ns*bend*.045;
      vec3 child;
      if(uUseChild>.5){
        child.r=texture2D(tChild,cuv-ns*bend*.006).r; child.g=texture2D(tChild,cuv).g; child.b=texture2D(tChild,cuv+ns*bend*.006).b;
      } else {
        float n=fbm2l(N.xy*3.+uTime*.05);
        child=mix(uFallB,uFallA,smoothstep(-.4,.6,N.y+n*.4-.2)) + uFallA*pow(max(n-.45,0.),2.)*5.;
      }
      /* thick glass near the limb shows the outside world, flipped and bent */
      vec3 through; { vec2 tuv=clamp(vUv - ns*(.07+.16*pow(rim,2.))*nw, .001,.999); through=texture2D(tBase,tuv).rgb; }
      float tm=smoothstep(.42,.97,rim)*.6*nw;
      col=mix(child, through*vec3(.9,1.,1.06)+child*.3, tm);
      float F=.035+.965*pow(rim,5.);
      vec3 R=reflect(v,N); vec3 Rw=uViewToWorld*R;
      vec3 env=textureCube(tRefl,Rw).rgb;
      col=col*(1.-F*.5*nw) + env*(F*.95+.028)*uReflGain*nw;
      /* studio-like highlights painted on the shell */
      float h0=softbox(Rw,uL0,vec2(.34,.13)), h1=softbox(Rw,uL1,vec2(.07,.4)), h2=lobe(Rw,uL2,900.)*3.+lobe(Rw,uL2,60.)*.12;
      float h3=softbox(Rw,normalize(uL0*vec3(1.,-.35,1.)+uL1*.55),vec2(.26,.035));
      col+=uGlintCol*((h0*.16*(.35+.65*vn(Rw.xz*7.))+h1*.085)*uGloss+h2*.75+h3*.07*(uGloss-1.))*nw;
      col+=uGlow*(pow(rim,4.5)*.75+pow(rim,18.)*1.2)*nw;
      col+=uGlow*.5*smoothstep(.985,1.,rim)*nw;
      vec4 cp=uProj*vec4(H,1.); od=clamp(cp.z/cp.w*.5+.5,0.,.999998);
    }
  }
  gl_FragColor=vec4(col,1.); gl_FragDepth=od;
}`;

const BLOOM_PRE = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
vec3 s(vec2 o){ return min(texture2D(tSrc,vUv+o*uTexel).rgb, vec3(40.)); }
void main(){
  vec3 a=s(vec2(-1,-1)), b=s(vec2(1,-1)), c=s(vec2(-1,1)), d=s(vec2(1,1));
  float wa=1./(1.+max(a.r,max(a.g,a.b))), wb=1./(1.+max(b.r,max(b.g,b.b))), wc=1./(1.+max(c.r,max(c.g,c.b))), wd=1./(1.+max(d.r,max(d.g,d.b)));
  vec3 m=(a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd);
  float br=max(m.r,max(m.g,m.b)); float knee=.5; float soft=clamp(br-uThresh+knee,0.,2.*knee); soft=soft*soft/(4.*knee);
  gl_FragColor=vec4(m*max(soft,br-uThresh)/max(br,1e-4),1.);
}`;
const BLOOM_DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
vec3 s(float x,float y){ return texture2D(tSrc,vUv+vec2(x,y)*uTexel).rgb; }
void main(){
  vec3 r=s(0.,0.)*.125;
  r+=(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;
  r+=(s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.))*.0625;
  r+=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125;
  gl_FragColor=vec4(r,1.);
}`;
const BLOOM_UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uW; varying vec2 vUv;
vec3 s(float x,float y){ return texture2D(tSrc,vUv+vec2(x,y)*uTexel).rgb; }
void main(){
  vec3 r=s(0.,0.)*4.; r+=(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.; r+=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
  gl_FragColor=vec4(r/16.*uW,1.);
}`;

const DOF_FRAG = /* glsl */`
uniform sampler2D tColor, tDepth; uniform mat4 uProjInv; uniform vec2 uTexel; uniform float uFocus, uAper, uMaxR; varying vec2 vUv; ${GLSL_NOISE}
vec2 cocAt(vec2 uv){ float d=textureLod(tDepth,uv,0.).x; vec4 p=uProjInv*vec4(uv*2.-1.,min(d,.999999)*2.-1.,1.); float z=d>=.999999?400.:-p.z/p.w;
  float c=(1.-uFocus/max(z,.01)); c=c<0.?-c*.85:c; return vec2(clamp(c*uAper,0.,1.)*uMaxR, z); }
void main(){
  vec2 c0=cocAt(vUv); vec3 base=textureLod(tColor,vUv,0.).rgb;
  vec3 acc=base; float w=1.; float rot=h21(gl_FragCoord.xy)*6.28; float spread=c0.x;
  const int NS=44;
  for(int i=0;i<NS;i++){
    float r=sqrt((float(i)+.5)/float(NS))*uMaxR; float a=rot+float(i)*2.39996; vec2 uv=vUv+vec2(cos(a),sin(a))*r*uTexel;
    vec2 cs=cocAt(uv); float cr=cs.x; if(cs.y>c0.y) cr=min(cr,c0.x*1.15);
    float k=smoothstep(r-1.2,r+1.2,cr);
    vec3 s=textureLod(tColor,uv,0.).rgb; s=min(s,vec3(14.));
    acc+=s*k; w+=k; if(cs.y<c0.y) spread=max(spread,cr*k);
  }
  gl_FragColor=vec4(acc/w, spread);
}`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D tColor, tBloom, tDof; uniform vec2 uTexel; uniform float uBloom, uK, uTau, uVig, uFrame, uAspect, uDofOn, uSS, uDofScale, uFade;
uniform vec3 uGlintTint;
varying vec2 vUv; ${GLSL_NOISE}
const mat3 AIn=mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777);
const mat3 AOut=mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602);
vec3 aces(vec3 c){ c=AIn*(c/0.72); vec3 a=c*(c+.0245786)-.000090537; vec3 b=c*(.983729*c+.4329510)+.238081; return clamp(AOut*(a/b),0.,1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c)); }
vec2 warp(vec2 uv){
  if(uK<.002) return uv;
  vec2 c=uv-.5; vec2 ca=c*vec2(uAspect,1.); float r=length(ca);
  float rc=length(vec2(.5*uAspect,.5));
  c*=1.-uK*.085*max(1.-(r*r)/(rc*rc),0.);
  vec2 eg=min(uv,1.-uv); float inside=smoothstep(0.,.07,min(eg.x,eg.y));
  vec2 dir=c/max(length(c),1e-4);
  float rip=sin(r*34.-uTau*21.)*smoothstep(.12,.75,r);
  c+=dir*rip*.0048*uK*inside;
  c+=(vec2(vn(ca*4.3+uTau*2.1),vn(ca*4.3+19.-uTau*1.7))-.5)*.022*uK*smoothstep(.05,.6,r)*inside;
  return clamp(c+.5,.0005,.9995);
}
vec3 hdr(vec2 uv){
  vec2 c=uv-.5; vec3 col;
  if(uK>.002){ vec2 eg=min(uv,1.-uv); vec2 o=c*uK*.0075*length(c*vec2(uAspect,1.))*smoothstep(0.,.03,min(eg.x,eg.y)); col=vec3(texture2D(tColor,uv+o).r, texture2D(tColor,uv).g, texture2D(tColor,uv-o).b); }
  else col=texture2D(tColor,uv).rgb;
  if(uDofOn>.5){ vec4 df=texture2D(tDof,uv); col=mix(col, df.rgb, smoothstep(.7,2.4,df.a*uDofScale)); }
  return col;
}
void main(){
  vec2 uv=warp(vUv); vec3 bloom=texture2D(tBloom,uv).rgb*uBloom;
  vec2 q=vUv-.5;
  /* a reflection glint sweeping across the pane as we cross it */
  vec3 glint=vec3(0.);
  if(uK>.002){
    float s=dot(q*vec2(uAspect,1.), normalize(vec2(.88,.47))) - uTau*2.35 + (vn(q*2.2)-.5)*.014 + .05*dot(q,q);
    float g=exp(-s*s*9000.)*.2+smoothstep(-.2,-.005,s)*(1.-smoothstep(-.005,.012,s))*.085+exp(-pow(s-.12,2.)*26000.)*.12+exp(-pow(s+.38,2.)*380.)*.024;
    g*=smoothstep(.02,.42,length(q*vec2(1.,1.5))+.12*vn(q*3.+7.));
    glint=uGlintTint*g*uK*(.55+.45*vn(vec2(dot(q,vec2(-.47,.88))*7.,uTau*3.)));
  }
  vec3 acc=vec3(0.);
  if(uSS>1.2){
    for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 o=(vec2(i,j)-.5)*uTexel*.5; acc+=aces(hdr(uv+o)+bloom+glint); }
    acc*=.25;
  } else acc=aces(hdr(uv)+bloom+glint);
  float r2=dot(q*vec2(1.,.82),q*vec2(1.,.82));
  acc*=1.-uVig*smoothstep(.08,.5,r2);
  acc*=1.+uK*.05;
  vec3 s=toSRGB(acc);
  float g1=h21(gl_FragCoord.xy+vec2(uFrame*37.17,uFrame*11.93)), g2=h21(gl_FragCoord.yx*1.37+vec2(uFrame*5.31,uFrame*29.7));
  float lum=dot(s,vec3(.3,.6,.1));
  s+=(g1+g2-1.)*(.018*(1.-lum*.65));
  s*=uFade;
  gl_FragColor=vec4(s,1.);
}`;

class Pipeline {
  constructor(renderer, worlds) {
    this.R = renderer; this.worlds = worlds;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.cams = [0, 1, 2, 3].map(() => new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 400));
    const v3 = () => ({ value: new THREE.Vector3() }), f = (x = 0) => ({ value: x }), tx = () => ({ value: null }), m4 = () => ({ value: new THREE.Matrix4() });
    this.mAO = fsMat(AO_FRAG, { tDepth: tx(), uProj: m4(), uProjInv: m4(), uRes: { value: new THREE.Vector2() }, uRadius: f(1) });
    this.mResolve = fsMat(RESOLVE_FRAG, {
      tColor: tx(), tDepth: tx(), tAO: tx(), tOuter: tx(), uProjInv: m4(), uViewInv: m4(), uCamPos: v3(), uHazeCol: v3(), uHazeSun: v3(), uSunDir: v3(), uTint: v3(), uLift: v3(),
      uHazeDensity: f(), uHazeFalloff: f(), uHazeStart: f(), uExposure: f(1), uSat: f(1), uContrast: f(1), uSee: f(), uAOAmt: f(1), uTime: f(), uAOTexel: { value: new THREE.Vector2() }
    }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mPortal = fsMat(PORTAL_FRAG, {
      tBase: tx(), tDepth: tx(), tChild: tx(), tRefl: tx(), uProjInv: m4(), uProj: m4(), uViewToWorld: { value: new THREE.Matrix3() }, uCenter: v3(), uGlow: v3(), uGlintCol: v3(), uFallA: v3(), uFallB: v3(),
      uL0: v3(), uL1: v3(), uL2: v3(), uRadius: f(1), uHalo: f(1), uUseChild: f(1), uTime: f(), uReflGain: f(1), uGloss: f(1)
    }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mPre = fsMat(BLOOM_PRE, { tSrc: tx(), uTexel: { value: new THREE.Vector2() }, uThresh: f(1) });
    this.mDown = fsMat(BLOOM_DOWN, { tSrc: tx(), uTexel: { value: new THREE.Vector2() } });
    this.mUp = fsMat(BLOOM_UP, { tSrc: tx(), uTexel: { value: new THREE.Vector2() }, uW: f(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mDof = fsMat(DOF_FRAG, { tColor: tx(), tDepth: tx(), uProjInv: m4(), uTexel: { value: new THREE.Vector2() }, uFocus: f(20), uAper: f(0), uMaxR: f(9) });
    this.mFinal = fsMat(FINAL_FRAG, { tColor: tx(), tBloom: tx(), tDof: tx(), uTexel: { value: new THREE.Vector2() }, uBloom: f(0.8), uK: f(), uTau: f(), uVig: f(0.3), uFrame: f(), uAspect: f(16 / 9), uDofOn: f(1), uSS: f(2), uDofScale: f(1), uFade: f(1), uGlintTint: v3() });
    this.slots = [null, null, null, null];
    this.stats = {};
    this._fr = new THREE.Frustum(); this._pm = new THREE.Matrix4(); this._sph = new THREE.Sphere();
  }
  setSize(outW, outH, ss) {
    this.outW = outW; this.outH = outH; this.ss = ss;
    const W = Math.round(outW * ss), H = Math.round(outH * ss); this.W = W; this.H = H;
    this.slots.forEach((s) => s && Object.values(s).forEach((r) => r.dispose && r.dispose()));
    this.slots = [null, null, null, null];
    const rt = (w, h, opt = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...opt });
    this._rt = rt;
    this.bloom = []; let bw = W >> 1, bh = H >> 1;
    for (let i = 0; i < 7; i++) { this.bloom.push(rt(Math.max(bw, 2), Math.max(bh, 2))); bw >>= 1; bh >>= 1; }
    this.dofRT = rt(W >> 1, H >> 1);
    this.renderer_size();
  }
  renderer_size() { this.R.setSize(this.outW, this.outH, false); }
  slot(i) {
    if (this.slots[i]) return this.slots[i];
    const { W, H } = this, rt = this._rt;
    const depth = new THREE.DepthTexture(W, H, THREE.FloatType);
    const scene = rt(W, H, { depthBuffer: true, depthTexture: depth });
    const out = rt(W, H, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.FloatType) });
    const base = rt(W, H, { depthBuffer: true });
    const ao = rt(W >> 1, H >> 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    return (this.slots[i] = { scene, out, base, ao });
  }
  pass(mat, target, rect = null, clear = false) {
    const R = this.R; this.quad.material = mat;
    if (target) { target.scissorTest = !!rect; if (rect) { const k = target.width / this.W; target.scissor.set(Math.floor(rect.x * k), Math.floor(rect.y * k), Math.ceil(rect.z * k) + 1, Math.ceil(rect.w * k) + 1); } }
    R.setRenderTarget(target);
    if (clear) R.clear();
    R.render(this.qScene, this.qCam);
  }
  /* camera for one world from a pose expressed in that world's frame */
  setCam(cam, world, pose) {
    const p = pose.pos;
    const D = p.length();
    const cp = Math.cos(pose.pitch);
    /* depth of the world's centre along the view axis: clip planes are planar, not radial */
    const vz = -(p.x * Math.sin(pose.yaw) * cp + p.y * Math.sin(pose.pitch) + p.z * Math.cos(pose.yaw) * cp);
    let near = 0.3, far = Math.max(D + 104, 240);
    if (D > 101) { near = Math.max(0.12, vz - 101.5); far = Math.max(vz + 104, near + 220); }
    else if (world.child) {
      const dc = p.distanceTo(world.child.pos), r = world.child.r;
      if (dc >= r) near = clamp((dc - r) * 0.2, Math.min(0.03 + r * 0.004, 0.2), 0.35);
      else near = clamp((r * 1.12 - dc) * 0.35, 0.025, 0.35);
    }
    if (world.maxNear !== undefined && D <= 101) near = Math.min(near, world.maxNear);
    if (world.farOverride) far = Math.max(far, world.farOverride);
    cam.fov = pose.fov; cam.aspect = this.outW / this.outH; cam.near = near; cam.far = far;
    cam.position.copy(p);
    cam.up.set(0, 1, 0);
    cam.lookAt(p.x + Math.sin(pose.yaw) * cp, p.y + Math.sin(pose.pitch), p.z + Math.cos(pose.yaw) * cp);
    cam.rotateZ(pose.roll);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  childView(cam, world) {
    const ch = world.child; if (!ch) return null;
    this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._fr.setFromProjectionMatrix(this._pm);
    const vc = ch.pos.clone().applyMatrix4(cam.matrixWorldInverse);
    const d = vc.length();
    this._sph.set(ch.pos, ch.r * 1.15);
    if (d > ch.r * 1.2 && !this._fr.intersectsSphere(this._sph)) return null;
    const f = (this.H / 2) / Math.tan((cam.fov * DEG) / 2);
    const px = d > ch.r * 1.001 ? (ch.r / Math.sqrt(d * d - ch.r * ch.r)) * f : 1e5;
    if (px < 2.5 * this.ss) return null;
    let rect = null;
    if (d > ch.r * 1.9 && -vc.z > ch.r * 1.2) {
      const sx = this.W / 2 + (vc.x / -vc.z) * f, sy = this.H / 2 + (vc.y / -vc.z) * f;
      /* conservative bounds: a sphere's silhouette stretches off-axis */
      const off = 1 + ((vc.x * vc.x + vc.y * vc.y) / (vc.z * vc.z));
      const R = px * Math.sqrt(off) * 1.25 + 48 * this.ss;
      const x0 = clamp(sx - R, 0, this.W), x1 = clamp(sx + R, 0, this.W), y0 = clamp(sy - R, 0, this.H), y1 = clamp(sy + R, 0, this.H);
      if (x1 - x0 < 2 || y1 - y0 < 2) return null;
      rect = new THREE.Vector4(x0, y0, x1 - x0, y1 - y0);
    }
    return { px, rect };
  }
  sceneAndAO(world, cam, S, rect) {
    const R = this.R;
    S.scene.scissorTest = !!rect; if (rect) S.scene.scissor.set(rect.x | 0, rect.y | 0, Math.ceil(rect.z) + 1, Math.ceil(rect.w) + 1);
    R.setRenderTarget(S.scene); R.setClearColor(0x000000, 1); R.clear();
    R.render(world.scene, cam);
    const u = this.mAO.uniforms; u.tDepth.value = S.scene.depthTexture; u.uProj.value.copy(cam.projectionMatrix); u.uProjInv.value.copy(cam.projectionMatrixInverse);
    u.uRes.value.set(this.W >> 1, this.H >> 1); u.uRadius.value = world.look.aoRadius;
    this.pass(this.mAO, S.ao, rect);
  }
  resolve(world, cam, S, target, outer, see, rect) {
    const u = this.mResolve.uniforms, L = world.look;
    u.tColor.value = S.scene.texture; u.tDepth.value = S.scene.depthTexture; u.tAO.value = S.ao.texture; u.tOuter.value = outer || S.ao.texture;
    u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uViewInv.value.copy(cam.matrixWorld); u.uCamPos.value.copy(cam.position);
    u.uHazeCol.value.fromArray(L.hazeCol); u.uHazeSun.value.fromArray(L.hazeSun); u.uSunDir.value.copy(L.sunDir);
    u.uTint.value.fromArray(L.tint); u.uLift.value.fromArray(L.lift); u.uHazeDensity.value = L.hazeDensity; u.uHazeFalloff.value = L.hazeFalloff; u.uHazeStart.value = L.hazeStart;
    u.uExposure.value = L.exposure; u.uSat.value = L.sat; u.uContrast.value = L.contrast; u.uSee.value = outer ? see : 0; u.uAOAmt.value = L.ao; u.uTime.value = world.U.uTime.value;
    u.uAOTexel.value.set(2 / this.W, 2 / this.H);
    this.pass(this.mResolve, target, rect);
  }
  portal(world, cam, S, childTex, rect) {
    const ch = world.child, u = this.mPortal.uniforms, L = world.look;
    u.tBase.value = S.base.texture; u.tDepth.value = S.scene.depthTexture; u.tChild.value = childTex || S.base.texture; u.uUseChild.value = childTex ? 1 : 0;
    u.tRefl.value = ch.refl; u.uReflGain.value = ch.reflGain ?? 1; u.uGloss.value = ch.gloss ?? 1;
    u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uProj.value.copy(cam.projectionMatrix); u.uViewToWorld.value.setFromMatrix4(cam.matrixWorld);
    u.uCenter.value.copy(ch.pos).applyMatrix4(cam.matrixWorldInverse); u.uRadius.value = ch.r;
    u.uGlow.value.fromArray(ch.glow); u.uHalo.value = ch.halo ?? 1; u.uGlintCol.value.fromArray(L.glintCol);
    u.uFallA.value.fromArray(ch.fallA || ch.glow); u.uFallB.value.fromArray(ch.fallB || [0.02, 0.02, 0.05]);
    /* highlight directions fixed relative to the approach axis */
    const a = ch.approach, up = V3(0, 1, 0), side = up.clone().cross(a).normalize();
    u.uL0.value.copy(a).multiplyScalar(0.45).addScaledVector(up, 0.72).addScaledVector(side, -0.55).normalize();
    u.uL1.value.copy(a).multiplyScalar(0.55).addScaledVector(side, 0.82).addScaledVector(up, 0.1).normalize();
    u.uL2.value.copy(a).multiplyScalar(0.72).addScaledVector(up, 0.52).addScaledVector(side, 0.44).normalize();
    u.uTime.value = world.U.uTime.value;
    this.pass(this.mPortal, S.out, rect);
  }
  /* render world k as seen by pose; returns the slot's output target */
  renderWorld(k, pose, si, t, { outer = null, see = 0, depth = 0, rect = null, noPortal = false, noFx = false } = {}) {
    const world = this.worlds[k], S = this.slot(si), cam = this.cams[si], R = this.R;
    this.setCam(cam, world, pose);
    if (world._stamp !== this.stamp) { world._stamp = this.stamp; world.update(t); }
    if (world.camUpdate) world.camUpdate(cam, t);
    const cv = noPortal ? null : this.childView(cam, world);
    R.setClearColor(0x000000, 1);
    for (const t0 of [S.scene, S.ao, S.base, S.out]) { t0.scissorTest = false; R.setRenderTarget(t0); R.clear(); }
    this.sceneAndAO(world, cam, S, rect);
    if (cv) {
      this.resolve(world, cam, S, S.base, outer, see, rect);
      let childOut = null;
      if (depth < 2 && si < 3 && cv.px > 5 * this.ss) {
        const cp = this.path.toChild(pose, k);
        let r = cv.rect;
        if (rect && r) r = intersectRect(rect, r); else if (rect) r = rect;
        childOut = this.renderWorld(k + 1, cp, si + 1, t, { outer: S.base.texture, see: this.path.seeAmount(k + 1, t), depth: depth + 1, rect: r, noPortal: false });
      }
      /* restore this world's camera (children use their own) */
      this.setCam(cam, world, pose);
      this.portal(world, cam, S, childOut ? childOut.texture : null, rect);
    } else {
      this.resolve(world, cam, S, S.out, outer, see, rect);
    }
    if (!noFx) {
      const pix = (2 * Math.tan((cam.fov * DEG) / 2)) / this.H;
      for (const g of world.glowSets) g.mat.uniforms.uPix.value = pix;
      for (const u of world.pixUniforms) u.value = pix;
      S.out.scissorTest = !!rect;
      R.setRenderTarget(S.out); R.render(world.fx, cam);
    }
    return S.out;
  }
  post(hostRT, hostCam, P) {
    const { W, H } = this;
    /* depth of field at half resolution */
    const dofOn = P.aper > 0.01;
    if (dofOn) {
      const u = this.mDof.uniforms; u.tColor.value = hostRT.texture; u.tDepth.value = hostRT.depthTexture; u.uProjInv.value.copy(hostCam.projectionMatrixInverse);
      u.uTexel.value.set(2 / W, 2 / H); u.uFocus.value = P.focus; u.uAper.value = P.aper; u.uMaxR.value = 8.5 * (H / 2) / 1080;
      this.pass(this.mDof, this.dofRT);
    }
    const pre = this.mPre.uniforms; pre.tSrc.value = hostRT.texture; pre.uTexel.value.set(1 / W, 1 / H); pre.uThresh.value = P.thresh;
    this.pass(this.mPre, this.bloom[0]);
    for (let i = 1; i < this.bloom.length; i++) { const s = this.bloom[i - 1]; this.mDown.uniforms.tSrc.value = s.texture; this.mDown.uniforms.uTexel.value.set(1 / s.width, 1 / s.height); this.pass(this.mDown, this.bloom[i]); }
    for (let i = this.bloom.length - 2; i >= 0; i--) { const s = this.bloom[i + 1]; this.mUp.uniforms.tSrc.value = s.texture; this.mUp.uniforms.uTexel.value.set(1 / s.width, 1 / s.height); this.mUp.uniforms.uW.value = 0.82; this.pass(this.mUp, this.bloom[i]); }
    const f = this.mFinal.uniforms;
    f.tColor.value = hostRT.texture; f.tBloom.value = this.bloom[0].texture; f.tDof.value = this.dofRT.texture; f.uDofOn.value = dofOn ? 1 : 0;
    f.uTexel.value.set(1 / this.outW, 1 / this.outH); f.uBloom.value = P.bloom * 0.17; f.uK.value = P.K; f.uTau.value = P.tau; f.uVig.value = P.vig;
    f.uFrame.value = P.frame; f.uAspect.value = this.outW / this.outH; f.uSS.value = this.ss; f.uDofScale.value = 1080 / (H / 2); f.uGlintTint.value.fromArray(P.glint); f.uFade.value = P.fade;
    this.pass(this.mFinal, null);
  }
}
function intersectRect(a, b) {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.z, b.x + b.z), y1 = Math.min(a.y + a.w, b.y + b.w);
  return new THREE.Vector4(x0, y0, Math.max(x1 - x0, 1), Math.max(y1 - y0, 1));
}
