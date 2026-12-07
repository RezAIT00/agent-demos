// ---------------------------------------------------------------------------
// World 3: the blue world. Units: planet radius (3000 km). The coastline site is
// at the top (0,1,0). One set of continents, baked once, used everywhere
// (orbit, descent, coast, the mobile and the globe on the child's shelf).
// ---------------------------------------------------------------------------
const PLANET = {};
const POLE = V3(0.56, 0.40, -0.73).normalize();
const HURRICANE = V3(-0.46, 0.64, 0.62).normalize();

function bakeCube(size, frag, uniforms = {}) {
  const rt = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
  });
  rt.texture.anisotropy = 8;
  const mat = fsMaterial(GLSL_NOISE + /* glsl */`
    uniform int uFace; varying vec2 vUv;
    vec3 faceDir(vec2 uv){ float u=uv.x*2.0-1.0, v=uv.y*2.0-1.0;
      if(uFace==0) return vec3(1.0,-v,-u); if(uFace==1) return vec3(-1.0,-v,u);
      if(uFace==2) return vec3(u,1.0,v);   if(uFace==3) return vec3(u,-1.0,-v);
      if(uFace==4) return vec3(u,-v,1.0);  return vec3(-u,-v,-1.0); }
  ` + frag, { uFace: { value: 0 }, ...uniforms });
  for (let f = 0; f < 6; f++) {
    mat.uniforms.uFace.value = f;
    rt.texture.generateMipmaps = f === 5;
    fsMesh.material = mat;
    renderer.setRenderTarget(rt, f);
    renderer.render(fsScene, FS_CAM);
  }
  renderer.setRenderTarget(null);
  mat.dispose();
  return rt.texture;
}

const GLSL_CONTINENTS = /* glsl */`
const float PKM=${PLANET_KM.toFixed(1)};
// signed "inlandness": > 0 on land
float continent(vec3 p){
  vec3 w=p+0.32*vec3(fbm5(p*1.9+1.3),fbm5(p*1.9+7.7),fbm5(p*1.9+13.1));
  float c=fbm7(w*1.55+vec3(2.2,5.1,0.7))*1.25+fbm5(w*4.3)*0.28-0.02;
  // the coastline where the city lives: land to the north (-z), sea to the south
  vec2 q=p.xz*PKM; float dist=p.y>0.0?length(q):1e5;
  float wig=fbm5(vec3(q*0.0125,3.1))*70.0*smoothstep(6.0,90.0,dist)+fbm5(vec3(q*0.05,8.2))*16.0*smoothstep(5.0,40.0,dist);
  float wig2=fbm3(vec3(q*0.0032,1.0))*260.0*smoothstep(60.0,420.0,dist);
  float region=(-q.y-3.6+wig+wig2)/260.0;
  region=min(region,(900.0+q.y+fbm5(p*6.0)*420.0)/260.0);
  region=min(region,(760.0-abs(q.x+fbm5(p*5.0+4.0)*380.0))/200.0);
  float k=smoothstep(520.0,1050.0,dist+fbm3(p*7.0)*260.0);
  return mix(clamp(region*0.55,-0.5,0.5),c,k);
}
float mountains(vec3 p){
  float m=ridged(p*6.5+fbm3(p*5.0)*0.7);
  return m*smoothstep(0.0,0.35,fbm5(p*2.7+9.0)+0.12);
}
`;

function bakePlanet() {
  const size = 1536;
  PLANET.albedo = bakeCube(size, GLSL_CONTINENTS + /* glsl */`
    uniform vec3 uPole;
    void main(){
      vec3 p=normalize(faceDir(vUv));
      float c=continent(p);
      float land=smoothstep(-0.004,0.004,c);
      float mt=mountains(p)*smoothstep(0.02,0.16,c);
      float lat=abs(dot(p,uPole));
      float moist=fbm5(p*3.4+21.0)+fbm3(p*11.0)*0.35;
      float tex=fbm5(p*38.0), tex2=fbm3(p*150.0);
      vec3 forest=vec3(0.018,0.050,0.020), grass=vec3(0.080,0.100,0.030), dry=vec3(0.250,0.165,0.070), sand=vec3(0.42,0.29,0.14), rock=vec3(0.13,0.095,0.07), snow=vec3(0.66,0.70,0.76);
      vec3 col=mix(grass,forest,smoothstep(-0.02,0.22,moist));
      float arid=smoothstep(0.02,-0.24,moist)*smoothstep(0.75,0.45,lat);
      col=mix(col,dry,arid); col=mix(col,sand,smoothstep(-0.12,-0.32,moist)*arid);
      col=mix(col,rock,smoothstep(0.34,0.62,mt));
      col*=1.0+tex*0.55+tex2*0.28;
      col=mix(col,snow,smoothstep(0.64,0.80,mt+tex*0.2)*0.85);
      col=mix(col,snow,smoothstep(0.80,0.87,lat+fbm5(p*9.0)*0.09));
      vec3 deep=vec3(0.004,0.017,0.048), shelf=vec3(0.010,0.062,0.090);
      vec3 sea=mix(deep,shelf,exp(min(c,0.0)*22.0));
      sea*=1.0+fbm5(p*9.0)*0.25;
      sea=mix(sea,snow*0.9,smoothstep(0.885,0.93,lat+fbm5(p*13.0)*0.07));
      vec3 o=mix(sea,col,land);
      gl_FragColor=vec4(sqrt(clamp(o,0.0,1.0)),land);
    }`, { uPole: { value: POLE } });

  PLANET.aux = bakeCube(size, GLSL_CONTINENTS + /* glsl */`
    uniform vec3 uPole;
    void main(){
      vec3 p=normalize(faceDir(vUv));
      float c=continent(p);
      float land=step(0.0,c);
      float mt=mountains(p)*smoothstep(0.02,0.16,c);
      float h=land*(clamp(c,0.0,0.3)*0.7+mt*0.8+fbm5(p*26.0)*0.06);
      // night lights: clustered towns, thickest along the coasts
      vec3 v=voronoi3(p*62.0+fbm3(p*30.0)*0.6);
      vec3 v2=voronoi3(p*190.0);
      float region=smoothstep(-0.05,0.35,fbm5(p*5.5+31.0));
      float coastal=exp(-max(c,0.0)*13.0)*0.75+0.25;
      float town=exp(-v.x*v.x*34.0)*step(0.45,v.z);
      float village=exp(-v2.x*v2.x*30.0)*step(0.62,v2.z);
      float web=pow(max(0.0,1.0-abs(snoise(p*95.0))*5.0),3.0)*0.18;
      float lights=land*region*coastal*(town*1.1+village*0.55+web)*(1.0-smoothstep(0.7,0.85,abs(dot(p,uPole))))*(1.0-smoothstep(0.3,0.55,mt));
      vec2 q=p.xz*PKM;
      if(p.y>0.0){
        float city=exp(-dot(q-vec2(0.0,-3.9),q-vec2(0.0,-3.9))/2.2);
        float around=exp(-dot(q,q)/2600.0)*(village*0.9+town*0.4+web*1.4)*land;
        lights=max(lights*smoothstep(8.0,40.0,length(q)),city*0.9+around);
      }
      gl_FragColor=vec4(clamp(h,0.0,1.0),clamp(lights,0.0,1.0),clamp(c*2.0+0.5,0.0,1.0),1.0);
    }`, { uPole: { value: POLE } });

  PLANET.cloud = bakeCube(size, /* glsl */`
    uniform vec3 uPole, uHur;
    vec3 twist(vec3 p, vec3 c, float amt, float rad){
      float d=acos(clamp(dot(p,c),-1.0,1.0)); float a=amt*exp(-d/rad);
      float s=sin(a), co=cos(a); return p*co+cross(c,p)*s+c*dot(c,p)*(1.0-co); }
    void main(){
      vec3 p=normalize(faceDir(vUv));
      vec3 s=p;
      s=twist(s,normalize(vec3(0.7,0.5,0.45)),3.4,0.17);
      s=twist(s,normalize(vec3(-0.2,0.25,-0.9)),-3.8,0.22);
      s=twist(s,normalize(vec3(-0.85,-0.2,0.2)),3.0,0.20);
      s=twist(s,normalize(vec3(0.1,0.35,0.93)),-2.6,0.14);
      float lat=dot(s,uPole);
      vec3 st=s+uPole*lat*0.9;               // stretched along latitude
      vec3 w=st+0.30*vec3(fbm5(st*2.4),fbm5(st*2.4+5.0),fbm5(st*2.4+9.0));
      float big=fbm5(w*1.9+3.0);
      float mid=fbm7(w*5.2);
      float fine=fbm5(w*19.0+mid*1.5);
      float bands=0.5+0.5*cos(asin(clamp(lat,-1.0,1.0))*8.0);
      float cov=smoothstep(0.02,0.50,big*0.75+mid*0.55+fine*0.22+bands*0.20-0.14);
      // wisps
      cov=max(cov, smoothstep(0.15,0.65,fbm5(w*vec3(3.0,11.0,3.0)+7.0))*0.38*smoothstep(-0.1,0.3,big));
      // the hurricane
      vec3 e1=normalize(cross(uHur,uPole)), e2=cross(uHur,e1);
      float d=acos(clamp(dot(p,uHur),-1.0,1.0));
      if(d<0.5){
        float th=atan(dot(p,e2),dot(p,e1));
        float tw=th*1.0+log(d+0.004)*3.3;
        float arms=0.5+0.5*cos(tw*3.0+fbm5(p*14.0)*2.5);
        float fil=fbm5(vec3(cos(tw)*5.0,sin(tw)*5.0,d*38.0));
        float body=exp(-pow(d/0.105,2.0));
        float h=clamp(body*1.35+smoothstep(0.35,0.95,arms)*exp(-d/0.13)*0.95+fil*0.55*exp(-d/0.18),0.0,1.0);
        h*=smoothstep(0.006,0.017,d+fine*0.004);
        h=max(h, smoothstep(0.016,0.022,d)*(1.0-smoothstep(0.022,0.04,d))*0.97);
        float k=exp(-pow(d/0.23,3.0));
        cov=mix(cov,h*(0.92+0.12*fil),k);
      }
      // broken deck over the dusk coastline
      vec2 q=p.xz*${PLANET_KM.toFixed(1)};
      if(p.y>0.0){
        float k=exp(-dot(q,q)/(240.0*240.0));
        float broken=smoothstep(-0.05,0.42,fbm5(vec3(q*0.016,1.7))+fbm5(vec3(q*0.07,4.0))*0.5)*0.85;
        cov=mix(cov,broken,k);
      }
      gl_FragColor=vec4(clamp(cov,0.0,1.0),clamp(fine*0.5+0.5,0.0,1.0),0.0,1.0);
    }`, { uPole: { value: POLE }, uHur: { value: HURRICANE } });
}

// Lighting shared by the globe and the coast patch so the two are indistinguishable from orbit.
const GLSL_PLANET_SHADE = /* glsl */`
vec3 sunThroughAir(float mu){
  float am=1.0/(max(mu,0.0)+0.055*exp(-max(mu,0.0)*9.0)+0.018);
  vec3 t=exp(-vec3(0.030,0.075,0.175)*am);
  return t*smoothstep(-0.075,0.035,mu);
}
vec3 planetShade(vec3 alb, float water, vec3 geoN, vec3 bumpN, vec3 V, vec3 L, float lights, float shadow, float sparkle){
  float mu=dot(geoN,L);
  vec3 sunC=sunThroughAir(mu)*3.6*shadow;
  vec3 col=alb*sunC*max(dot(bumpN,L),0.0)*1.35;
  col+=alb*vec3(0.12,0.20,0.40)*smoothstep(-0.18,0.35,mu)*0.55;
  if(water>0.01){
    vec3 H=normalize(L+V);
    float nh=max(dot(bumpN,H),0.0);
    float spec=pow(nh,420.0)*5.5+pow(nh,55.0)*0.34;
    float fres=0.02+0.98*pow(1.0-max(dot(V,H),0.0),5.0);
    col+=sunC*spec*(fres*5.0+0.12)*water*max(mu,0.0);
    float fv=pow(1.0-max(dot(V,geoN),0.0),4.0);
    col+=vec3(0.10,0.18,0.34)*fv*water*smoothstep(-0.1,0.4,mu)*0.7;
  }
  col+=vec3(1.0,0.58,0.22)*lights*smoothstep(0.11,-0.07,mu)*sparkle*1.7;
  col+=alb*vec3(0.004,0.007,0.016);
  return col;
}
`;

// The surface of the blue world as seen from above: used by the globe and by the
// outer part of the coast patch, so the hand-off between them cannot show.
const GLSL_GLOBE = /* glsl */`
uniform samplerCube uAlb, uAux, uCloud; uniform vec3 uSun; uniform mat3 uCloudRot; uniform float uPx;
vec3 globeColor(vec3 p, vec3 V, float dist){
  float foot=dist*uPx;
  vec4 a=textureCube(uAlb,p);
  vec3 alb=a.rgb*a.rgb;
  float land=a.a;
  vec4 x=textureCube(uAux,p);
  float det=0.0, det2=0.0;
  float w1=smoothstep(0.004,0.0008,foot), w2=smoothstep(0.0007,0.00015,foot);
  if(w1>0.0) det=fbm3(p*260.0);
  if(w2>0.0) det2=fbm3(p*1300.0);
  alb*=1.0+det*0.38*w1*land+det2*0.3*w2*land;
  vec3 t=normalize(cross(p,vec3(0.13,0.2,0.97))), b=cross(p,t);
  float e=0.0022;
  float hx=textureCube(uAux,normalize(p+t*e)).r-x.r;
  float hy=textureCube(uAux,normalize(p+b*e)).r-x.r;
  vec3 bn=p-(t*hx+b*hy)*3.4;
  vec3 wave=vec3(snoise(p*210.0),snoise(p*210.0+9.0),snoise(p*210.0+17.0))*0.10+vec3(snoise(p*31.0),snoise(p*31.0+3.0),snoise(p*31.0+6.0))*0.07;
  bn=normalize(mix(p+wave*w1+vec3(snoise(p*31.0),snoise(p*31.0+3.0),snoise(p*31.0+6.0))*0.055, bn, land));
  vec3 L=uSun;
  vec3 cdir=uCloudRot*normalize(p+(L-p*dot(L,p))*0.0045);
  float shadow=1.0-textureCube(uCloud,cdir).r*0.62;
  float spk=0.7+0.9*smoothstep(0.15,0.65,snoise(p*820.0))*w1+0.3*(1.0-w1);
  return planetShade(alb,1.0-land,p,bn,V,L,x.g,shadow,spk);
}
`;

function buildPlanet() {
  bakePlanet();
  const scene = new THREE.Scene();
  PLANET.scene = scene;
  PLANET.over = new THREE.Scene();

  PLANET.globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uAlb: { value: PLANET.albedo }, uAux: { value: PLANET.aux }, uCloud: { value: PLANET.cloud }, uSun: { value: V3().copy(SUN_DIR) },
      uCloudRot: { value: new THREE.Matrix3() }, uPatch: { value: 2.0 }, uPx: { value: 0.001 },
      uSunDir: { value: SUN_DIR }, uLow: { value: 0 }, uAltKm: { value: 1000 },
    },
    vertexShader: `varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + GLSL_GLOBE + /* glsl */`
      uniform float uPatch, uLow, uAltKm;
      varying vec3 vP, vW;
      void main(){
        vec3 p=normalize(vP);
        if(p.y>uPatch) discard;
        float dist=length(cameraPosition-vW);
        vec3 V=normalize(cameraPosition-vW);
        vec3 col=globeColor(p,V,dist);
        if(uLow>0.0) col=mix(col,aerialFog(col,-V,dist*${PLANET_KM.toFixed(1)},uAltKm,0.0),uLow);
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 384, 256), PLANET.globeMat);
  scene.add(globe);

  PLANET.cloudMat = new THREE.ShaderMaterial({
    uniforms: { uCloud: { value: PLANET.cloud }, uSun: PLANET.globeMat.uniforms.uSun, uCloudRot: PLANET.globeMat.uniforms.uCloudRot, uFadeSite: { value: 0 }, uPx: PLANET.globeMat.uniforms.uPx,
      uSunDir: PLANET.globeMat.uniforms.uSunDir, uLow: PLANET.globeMat.uniforms.uLow, uAltKm: PLANET.globeMat.uniforms.uAltKm },
    vertexShader: `varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + GLSL_SKY + GLSL_PLANET_SHADE + /* glsl */`
      uniform samplerCube uCloud; uniform vec3 uSun; uniform mat3 uCloudRot; uniform float uFadeSite, uPx, uLow, uAltKm;
      varying vec3 vP, vW;
      void main(){
        vec3 p=normalize(vP);
        vec3 q=uCloudRot*p;
        float c=textureCube(uCloud,q).r;
        float dist=length(cameraPosition-vW);
        float foot=dist*uPx;
        float w1=smoothstep(0.0045,0.0008,foot), w2=smoothstep(0.0009,0.0002,foot);
        float d=0.0;
        if(w1>0.0) d+=fbm5(q*170.0)*0.55*w1;
        if(w2>0.0) d+=fbm3(q*900.0)*0.35*w2;
        float cov=clamp(c+d*smoothstep(0.02,0.35,c)*(1.0-c*0.55),0.0,1.0);
        float alpha=smoothstep(0.03,0.85,cov)*0.97;
        float siteD=length(p.xz)*${PLANET_KM.toFixed(1)};
        if(p.y>0.0) alpha*=1.0-uFadeSite*(1.0-smoothstep(55.0,130.0,siteD));
        if(alpha<0.003) discard;
        vec3 L=uSun;
        float mu=dot(p,L);
        vec3 tl=L-p*mu;
        float c2=textureCube(uCloud,uCloudRot*normalize(p+tl*0.006)).r;
        float self=1.0-clamp(c2-c*0.5,0.0,1.0)*0.55;
        vec3 sunC=sunThroughAir(mu+0.035)*3.6;
        vec3 col=sunC*(max(mu,0.0)*0.62+0.16)*self*(0.55+0.45*cov);
        col+=vec3(0.10,0.15,0.30)*smoothstep(-0.2,0.3,mu)*0.5+vec3(0.003,0.005,0.011);
        if(uLow>0.0){ vec3 Vv=cameraPosition-vW; col=mix(col,aerialFog(col,-normalize(Vv),length(Vv)*${PLANET_KM.toFixed(1)},uAltKm,7.5),uLow); }
        gl_FragColor=vec4(col*vec3(0.98,0.99,1.0),alpha);
      }`,
    transparent: true, depthWrite: false,
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1 + 7.5 / PLANET_KM, 384, 256), PLANET.cloudMat);
  clouds.renderOrder = 1;
  PLANET.over.add(clouds);
  PLANET.clouds = clouds;

  // atmosphere: single scattering through a thin shell
  PLANET.atmoMat = new THREE.ShaderMaterial({
    uniforms: { ...RAY_UNIFORMS(), uSun: PLANET.globeMat.uniforms.uSun, uGain: { value: 1 } },
    vertexShader: FS_VERT,
    fragmentShader: GLSL_HASH + GLSL_RAY + /* glsl */`
      uniform vec3 uSun; uniform float uGain; varying vec2 vUv;
      const float RA=1.036, H=0.0052, HM=0.0020;
      const vec3 BR=vec3(7.5,17.0,40.0);
      vec2 sph(vec3 o,vec3 d,float r){ float b=dot(o,d); float c=dot(o,o)-r*r; float h=b*b-c; if(h<0.0) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
      float chap(float mu,float r){ // optical air column towards the sun, in units of H
        float x=r/H; float c=sqrt(1.5707963*x);
        if(mu>=0.0) return c/((c-1.0)*mu+1.0);
        float s=sqrt(max(1.0-mu*mu,0.0));
        return 2.0*sqrt(1.5707963*x*s)*exp(min(x*(1.0-s),40.0)) - c/((c-1.0)*(-mu)+1.0); }
      void main(){
        vec3 ro=uCamPos, rd=viewRay(vUv);
        vec2 a=sph(ro,rd,RA);
        if(a.y<0.0||a.x>a.y){ gl_FragColor=vec4(0.0,0.0,0.0,1.0); return; }
        float t0=max(a.x,0.0), t1=a.y;
        vec2 g=sph(ro,rd,1.0);
        bool hit=g.x>0.0&&g.x<1e8;
        if(hit) t1=min(t1,g.x);
        const int N=28;
        float dt=(t1-t0)/float(N);
        float jit=0.5;
        vec3 sumR=vec3(0.0); float sumM=0.0, sumO=0.0; float od=0.0;
        vec3 transV=vec3(1.0);
        for(int i=0;i<N;i++){
          vec3 p=ro+rd*(t0+(float(i)+jit)*dt);
          float r=length(p); float h=max(r-1.0,0.0);
          float rho=exp(-h/H), rhoM=exp(-h/HM);
          od+=rho*dt;
          float mu=dot(p,uSun)/r;
          float column=min(chap(mu,r)*rho*H,0.6);
          vec3 T=exp(-BR*(column+od)*0.9);
          float perp=mu<0.0?sqrt(max(r*r*(1.0-mu*mu),0.0)):r;
          float sh=smoothstep(-0.014,0.022, perp-1.0+max(mu,0.0)*0.45);
          sumR+=T*rho*dt*sh;
          sumM+=rhoM*dt*sh*T.r;
        }
        float cs=dot(rd,uSun);
        float pr=0.75*(1.0+cs*cs);
        float pm=0.04/pow(1.56-1.5*cs,1.5);
        vec3 col=(sumR*BR*pr*0.34+vec3(sumM*pm*26.0)*vec3(1.0,0.85,0.7))*2.6;
        // faint airglow on the night limb
        if(!hit){ vec2 gg=sph(ro,rd,1.012); float len=max(gg.y-max(gg.x,0.0),0.0); col+=vec3(0.02,0.09,0.05)*len*0.55; }
        float trans=exp(-od*17.0*0.9);
        gl_FragColor=vec4(col*uGain, mix(1.0,trans,uGain));
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });

  // aurora curtains around the pole
  {
    const pos = [], par = [], idx = [];
    const e1 = new THREE.Vector3().crossVectors(POLE, V3(0, 1, 0)).normalize();
    const e2 = new THREE.Vector3().crossVectors(POLE, e1);
    const ovals = [[0.33, 0.0, 1.0], [0.365, 2.4, 0.6], [0.29, 4.4, 0.5]];
    const SEG = 900;
    let base = 0;
    for (const [rad, ph, str] of ovals) {
      for (let i = 0; i <= SEG; i++) {
        const a = i / SEG * TAU;
        const rr = rad + 0.030 * Math.sin(a * 5 + ph) + 0.017 * Math.sin(a * 13 + ph * 2) + 0.006 * Math.sin(a * 41);
        const dir = POLE.clone().multiplyScalar(Math.cos(rr)).addScaledVector(e1, Math.sin(rr) * Math.cos(a)).addScaledVector(e2, Math.sin(rr) * Math.sin(a));
        for (let j = 0; j <= 1; j++) {
          const h = j === 0 ? 1.010 : 1.010 + 0.058;
          pos.push(dir.x * h, dir.y * h, dir.z * h);
          par.push(a, j, str);
        }
        if (i < SEG) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      base += (SEG + 1) * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('par', new THREE.Float32BufferAttribute(par, 3));
    g.setIndex(idx);
    PLANET.auroraMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSun: PLANET.globeMat.uniforms.uSun },
      vertexShader: `attribute vec3 par; varying vec3 vPar, vDir; void main(){ vPar=par; vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + /* glsl */`
        uniform float uTime; uniform vec3 uSun; varying vec3 vPar, vDir;
        void main(){
          float a=vPar.x, h=vPar.y;
          vec2 c=vec2(cos(a),sin(a));
          // rays of uneven height, fading out softly, so the curtain never reads as bars
          float folds=snoise(vec3(c*19.0,uTime*0.30));
          float rays=0.5+0.5*snoise(vec3(c*47.0,uTime*0.35));
          float patchy=smoothstep(-0.55,0.75,snoise(vec3(c*4.0,uTime*0.12+3.0)));
          float reach=0.46+0.24*folds+0.16*rays;
          float hh=h/max(reach,0.16);
          float base=smoothstep(0.0,0.20,h)*exp(-hh*hh*2.2)*(1.0-smoothstep(0.70,1.0,h));
          float tall=base*(0.70+0.65*rays*rays)*(0.78+0.35*folds);
          vec3 col=mix(vec3(0.12,1.0,0.45),vec3(0.50,0.16,0.80),smoothstep(0.30,1.15,hh));
          float night=smoothstep(0.16,-0.18,dot(vDir,uSun));
          gl_FragColor=vec4(col*tall*patchy*night*vPar.z*0.62,1.0);
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const aur = new THREE.Mesh(g, PLANET.auroraMat);
    aur.renderOrder = 3;
    aur.frustumCulled = false;
    PLANET.over.add(aur);
    PLANET.aurora = aur;
  }

  // the moon
  PLANET.moonMat = new THREE.ShaderMaterial({
    uniforms: { uSun: PLANET.globeMat.uniforms.uSun },
    vertexShader: BODY_VERT,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform vec3 uSun; varying vec3 vObj, vN, vW;
      float crater(vec3 p,float f){ vec3 v=voronoi3(p*f); float r=0.18+0.3*v.z; float x=v.x/r;
        return step(0.5,fract(v.z*7.0))*(smoothstep(0.75,1.0,x)*(1.0-smoothstep(1.0,1.35,x))*0.5 - (1.0-smoothstep(0.0,0.95,x))*0.6); }
      float hgt(vec3 p){ return crater(p,3.4)*0.5+crater(p+3.0,8.0)*0.24+crater(p+7.0,19.0)*0.10+fbm5(p*5.0)*0.16; }
      void main(){
        vec3 p=normalize(vObj), n=normalize(vN);
        vec3 t=normalize(cross(p,vec3(0.2,1.0,0.1))), b=cross(p,t); float e=0.006; float h=hgt(p);
        vec3 bn=normalize(n-(t*(hgt(p+t*e)-h)+b*(hgt(p+b*e)-h))/e*0.11);
        float maria=smoothstep(-0.02,0.2,fbm5(p*1.9+4.0));
        vec3 alb=mix(vec3(0.20,0.19,0.18),vec3(0.075,0.073,0.075),maria)*(1.0+fbm3(p*22.0)*0.4+h*0.3);
        vec3 col=alb*max(dot(bn,uSun),0.0)*smoothstep(-0.05,0.15,dot(n,uSun))*3.4+alb*vec3(0.01,0.018,0.035);
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.27, 128, 96), PLANET.moonMat);
  scene.add(moon);
  PLANET.moon = moon;
}

function planetSunDir(t) { return blueWorldPos(t).multiplyScalar(-1).normalize(); }

function drawAtmosphere(target, camera, gain) {
  const u = PLANET.atmoMat.uniforms;
  setRayUniforms(u, camera);
  u.uGain.value = gain;
  fsMesh.material = PLANET.atmoMat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, FS_CAM);
}

// how much the "inside the atmosphere" look has taken over, by camera altitude
const lowSky = altKm => smooth(Math.log(95), Math.log(14), Math.log(Math.max(altKm, 1)));

function drawPlanet(target, camera, t, anim, cam, between) {
  PLANET.globeMat.uniforms.uSun.value.copy(planetSunDir(t));
  const altKm = (camera.position.length() - 1) * PLANET_KM;
  const k = camera.fov * Math.PI / 180 / OUT_H;
  PLANET.globeMat.uniforms.uPx.value = k;
  PLANET.globeMat.uniforms.uLow.value = lowSky(altKm);
  PLANET.globeMat.uniforms.uAltKm.value = altKm;
  const patchOn = altKm < 900 && t > 10 && has('coast');
  PLANET.globeMat.uniforms.uPatch.value = patchOn ? Math.cos(COAST_RADIUS_KM * 0.985 / PLANET_KM) : 2.0;
  // clouds drift over the surface and come to rest as we arrive
  const dr = t < 13 ? -0.0032 * (13 - t) * (13 - t) * 0.5 : 0;
  PLANET.globeMat.uniforms.uCloudRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationAxis(V3(0.1, 1, 0.05).normalize(), dr));
  PLANET.cloudMat.uniforms.uFadeSite.value = smooth(Math.log(260), Math.log(45), Math.log(Math.max(altKm, 1)));
  PLANET.clouds.visible = altKm > 12;
  PLANET.auroraMat.uniforms.uTime.value = t;
  PLANET.aurora.visible = altKm > 300;
  const ma = 2.45 + (t - 10) * 0.028;
  PLANET.moon.position.set(Math.cos(ma) * 3.9, 1.25 + 0.4 * Math.sin(ma), -Math.sin(ma) * 1.2 - 2.2);
  PLANET.moon.visible = altKm > 100;
  renderer.setRenderTarget(target);
  renderer.render(PLANET.scene, camera);
  if (between) between();
  renderer.setRenderTarget(target);
  renderer.render(PLANET.over, camera);
}

W.planet = { build: () => buildPlanet(), draw: (target, camera, t, a, cam, between) => drawPlanet(target, camera, t, a, cam, between) };
