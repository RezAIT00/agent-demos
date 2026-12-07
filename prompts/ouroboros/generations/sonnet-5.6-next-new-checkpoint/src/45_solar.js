// ---------------------------------------------------------------------------
// World 2: the solar system. Units: one solar radius. Sun at the origin.
// ---------------------------------------------------------------------------
const SOLAR = {};
const PLANETS_AT_8 = {
  inner: { p: [-2.3, 0.0, 2.9], r: 0.15 },
  gas: { p: [11.2, 1.2, 6.2], r: 0.98 },
  ringed: { p: [-11.4, 1.4, -2.2], r: 0.92 },
  comet: { p: [-13.0, 1.5, 6.0] },
};
function orbitPos(def, t) {
  const [x, y, z] = def.p;
  const r = Math.hypot(x, z);
  const w = 0.022 * Math.pow(8 / r, 1.5);
  const a = Math.atan2(z, x) - w * (mod(t, 30) - 8);
  return V3(r * Math.cos(a), y, r * Math.sin(a));
}

const GLSL_LIT_BODY = /* glsl */`
float termLight(vec3 n, vec3 l){ float d=dot(n,l); return max(d,0.0)*0.94+smoothstep(-0.18,0.28,d)*0.06; }
`;
const BODY_VERT = /* glsl */`
varying vec3 vObj, vN, vW;
void main(){ vObj=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }
`;

function bodyMaterial(frag, uniforms = {}, vert = BODY_VERT) {
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: GLSL_NOISE + GLSL_LIT_BODY + frag, uniforms: { uTime: { value: 0 }, ...uniforms } });
}

function quadInstanced() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
const BILLBOARD_VERT = /* glsl */`
uniform float uSize; varying vec2 vP;
void main(){ vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); mv.xy+=position.xy*uSize; gl_Position=projectionMatrix*mv; vP=position.xy; }
`;
function billboard(size, frag, uniforms = {}, extra = {}) {
  const m = new THREE.ShaderMaterial({
    vertexShader: BILLBOARD_VERT, fragmentShader: GLSL_NOISE + frag, uniforms: { uSize: { value: size }, uTime: { value: 0 }, uGain: { value: 1 }, ...uniforms },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  return mesh;
}

function makeRockGeometry(seed, detail = 4) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const R = mulberry32(seed);
  const ox = R() * 50, oy = R() * 50;
  const p = g.attributes.position;
  const v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = fbm2(v.x * 1.7 + ox + v.z * 0.9, v.y * 1.7 + oy - v.z * 1.1, 5);
    const c = Math.max(0, 1 - Math.abs(fbm2(v.x * 3.1 - oy + v.z, v.y * 3.1 + ox + v.z * 2.0, 3)) * 3.5);
    const k = 1 + n * 0.75 - c * 0.14;
    p.setXYZ(i, v.x * k, v.y * k * 0.78, v.z * k * 0.9);
  }
  g.computeVertexNormals();
  return g;
}

function buildSolar() {
  const scene = new THREE.Scene();
  SOLAR.scene = scene;
  const R = mulberry32(555);

  // ---- the sun ----
  SOLAR.sunMat = bodyMaterial(/* glsl */`
    uniform float uTime; varying vec3 vObj, vN, vW;
    void main(){
      vec3 p=normalize(vObj);
      vec3 V=normalize(cameraPosition-vW);
      float mu=max(dot(normalize(vN),V),0.0);
      vec3 warp=vec3(snoise(p*5.0+uTime*0.06),snoise(p*5.0+11.0-uTime*0.05),snoise(p*5.0+23.0+uTime*0.04));
      float dist=length(cameraPosition-vW);
      float px=dist*0.0007;
      vec3 v1=voronoi3(p*34.0+warp*0.9+vec3(0.0,uTime*0.18,0.0));
      float gran=smoothstep(0.0,0.42,v1.y-v1.x)*(0.75+0.5*v1.z);
      gran=mix(gran,0.62,clamp(px*34.0*1.5-0.4,0.0,1.0));
      vec3 v2=voronoi3(p*120.0+warp*2.0+vec3(uTime*0.3,0.0,0.0));
      float fine=smoothstep(0.0,0.5,v2.y-v2.x);
      fine=mix(fine,0.55,clamp(px*120.0*1.5-0.4,0.0,1.0));
      float big=fbm5(p*3.2+warp*0.35+uTime*0.015);
      float spotN=snoise(p*2.1+7.3)+0.45*snoise(p*7.0);
      float spot=smoothstep(0.74,0.86,spotN);
      float pen=smoothstep(0.62,0.80,spotN);
      float fac=smoothstep(0.42,0.62,spotN)*(1.0-pen)*smoothstep(0.75,0.2,mu);
      float h=0.38+gran*0.52+fine*0.20+big*0.28;
      vec3 col=mix(vec3(1.05,0.23,0.015),vec3(2.5,1.05,0.19),smoothstep(0.30,0.92,h));
      col+=vec3(2.6,1.7,0.6)*smoothstep(0.92,1.28,h);
      col=mix(col,vec3(0.50,0.09,0.01),pen*0.72);
      col=mix(col,vec3(0.07,0.012,0.0),spot);
      col+=vec3(1.5,0.9,0.4)*fac*gran;
      float ld=0.30+0.70*pow(mu,0.55);
      col*=ld; col*=vec3(1.0,0.86+0.14*mu,0.72+0.28*mu);
      col+=vec3(1.3,0.28,0.03)*pow(1.0-mu,3.0)*0.8;
      gl_FragColor=vec4(col*1.55,1.0);
    }`);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), SOLAR.sunMat);
  scene.add(sun);

  SOLAR.corona = billboard(4.2, /* glsl */`
    uniform float uTime, uSize, uGain; varying vec2 vP;
    void main(){
      float r=length(vP)*uSize; if(length(vP)>1.0) discard;
      float a=atan(vP.y,vP.x);
      vec2 d=vec2(cos(a),sin(a));
      float streak=fbm5(vec3(d*3.3,r*0.55-uTime*0.12))*0.9+fbm3(vec3(d*11.0,r*1.7-uTime*0.35))*0.55;
      float x=max(r-0.985,0.0);
      float glow=exp(-x*11.0)*0.95+exp(-x*2.6)*0.24+0.045/(1.0+x*x*2.2);
      glow*=1.0+streak*smoothstep(0.0,0.5,x)*1.5+streak*0.35;
      vec3 col=mix(vec3(1.0,0.34,0.05),vec3(1.0,0.78,0.45),exp(-x*5.0));
      gl_FragColor=vec4(col*glow*1.25*uGain*(1.0-smoothstep(0.62,1.0,length(vP))),1.0);
    }`);
  scene.add(SOLAR.corona);

  // what the sun looks like from far away: one yellow star
  SOLAR.farStar = billboard(1, /* glsl */`
    uniform float uGain; varying vec2 vP;
    void main(){ float r=length(vP); if(r>1.0) discard;
      float a=exp(-r*r*700.0)*5.0+exp(-r*17.0)*0.9+exp(-r*5.0)*0.09;
      a+=(exp(-abs(vP.x)*190.0)*exp(-abs(vP.y)*5.5)+exp(-abs(vP.y)*190.0)*exp(-abs(vP.x)*5.5))*0.8;
      gl_FragColor=vec4(vec3(1.0,0.76,0.36)*a*uGain*(1.0-smoothstep(0.7,1.0,r)),1.0); }`, {}, { depthTest: false });
  scene.add(SOLAR.farStar);

  // prominences: plasma threads arcing along magnetic loops
  {
    const a1 = [], a2 = [], pr = [];
    const loops = [];
    const camDirs = [cameraAt(7.0).dir, cameraAt(8.0).dir];
    const side = new THREE.Vector3().crossVectors(camDirs[0], V3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, camDirs[0]).normalize();
    const limbDir = a => side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).addScaledVector(camDirs[0], 0.12).normalize();
    for (const [a, size, h] of [[0.55, 0.34, 0.46], [2.55, 0.24, 0.30], [3.9, 0.42, 0.36], [5.3, 0.18, 0.22], [1.6, 0.14, 0.16]]) loops.push([limbDir(a), size, h]);
    for (let i = 0; i < 6; i++) { const u = R() * 2 - 1, ang = R() * TAU, q = Math.sqrt(1 - u * u); loops.push([V3(q * Math.cos(ang), u, q * Math.sin(ang)), 0.12 + R() * 0.16, 0.08 + R() * 0.14]); }
    for (const [n, size, h] of loops) {
      const t1 = new THREE.Vector3().crossVectors(n, V3(0.31, 0.9, 0.1)).normalize();
      const foot1 = n.clone().addScaledVector(t1, size * 0.55).normalize();
      const foot2 = n.clone().addScaledVector(t1, -size * 0.55).normalize();
      for (let s = 0; s < 46; s++) {
        const jitter = V3(gauss(R), gauss(R), gauss(R)).multiplyScalar(size * 0.11);
        const hh = h * (0.7 + R() * 0.55);
        const phase = R();
        for (let k = 0; k < 190; k++) {
          const u = (k + R()) / 190;
          const p = foot1.clone().lerp(foot2, u).normalize();
          const lift = 1 + hh * Math.sin(Math.PI * u);
          p.multiplyScalar(lift).addScaledVector(jitter, Math.sin(Math.PI * u));
          a1.push(p.x, p.y, p.z); a2.push(n.x, n.y, n.z); pr.push(u, phase);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a1, 3));
    g.setAttribute('par', new THREE.Float32BufferAttribute(pr, 2));
    SOLAR.promMat = pointMaterial({
      uniforms: { uTime: { value: 0 }, uFocal: { value: 1000 }, uGain: { value: 1 } },
      vertex: GLSL_NOISE + /* glsl */`
        attribute vec2 par; uniform float uTime, uFocal, uPx, uGain; varying vec3 vC;
        void main(){
          vec3 p=position;
          p+=vec3(snoise(p*7.0+uTime*0.22),snoise(p*7.0+5.0-uTime*0.19),snoise(p*7.0+9.0+uTime*0.17))*0.028*sin(3.14159*par.x);
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          gl_Position=projectionMatrix*mv;
          float s=0.016*uFocal/(-mv.z);
          gl_PointSize=clamp(s,1.0,26.0*uPx);
          float flow=0.35+0.65*smoothstep(0.1,0.9,0.5+0.5*sin(par.x*23.0-uTime*2.1+par.y*30.0));
          float k=clamp(s/clamp(s,1.0,26.0*uPx),0.0,1.0);
          vC=vec3(1.0,0.27,0.045)*flow*0.10*k*k*uGain*(0.5+par.y);
        }`,
      fragment: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; gl_FragColor=vec4(vC*exp(-dot(d,d)*13.0),1.0); }`,
    });
    const pts = new THREE.Points(g, SOLAR.promMat);
    pts.frustumCulled = false;
    scene.add(pts);
  }

  // ---- scorched inner planet ----
  SOLAR.innerMat = bodyMaterial(/* glsl */`
    varying vec3 vObj, vN, vW;
    float height(vec3 p){ vec3 v=voronoi3(p*5.0); vec3 w=voronoi3(p*14.0+3.0);
      return fbm5(p*3.0)*0.5 - (1.0-smoothstep(0.0,0.42,v.x))*0.30*step(0.45,v.z) + smoothstep(0.34,0.46,v.x)*(1.0-smoothstep(0.46,0.58,v.x))*0.16*step(0.45,v.z)
             - (1.0-smoothstep(0.0,0.36,w.x))*0.10 + fbm3(p*28.0)*0.05; }
    void main(){
      vec3 p=normalize(vObj); vec3 n=normalize(vN);
      float e=0.004; float h=height(p);
      vec3 t=normalize(cross(p,vec3(0.2,1.0,0.1))), b=cross(p,t);
      vec3 bn=normalize(n - (t*(height(p+t*e)-h) + b*(height(p+b*e)-h))/e*0.075);
      vec3 L=normalize(-vW);
      vec3 alb=mix(vec3(0.075,0.055,0.045),vec3(0.28,0.19,0.13),smoothstep(-0.25,0.35,h+fbm3(p*7.0)*0.2));
      vec3 col=alb*vec3(1.0,0.9,0.75)*termLight(bn,L)*3.6;
      float crack=1.0-smoothstep(0.0,0.05,abs(voronoi3(p*7.0+fbm3(p*5.0)*0.8).y-voronoi3(p*7.0+fbm3(p*5.0)*0.8).x));
      float hot=smoothstep(0.35,0.95,dot(n,L))*smoothstep(0.05,0.35,fbm3(p*2.4));
      col+=vec3(2.2,0.42,0.05)*crack*(hot*1.6+0.04);
      gl_FragColor=vec4(col,1.0);
    }`);
  SOLAR.inner = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), SOLAR.innerMat);
  SOLAR.inner.scale.setScalar(PLANETS_AT_8.inner.r);
  scene.add(SOLAR.inner);

  // ---- banded gas giant with storms ----
  SOLAR.gasFrag = /* glsl */`
    uniform float uTime; varying vec3 vObj, vN, vW;
    vec3 ramp(float x){
      vec3 a=vec3(0.78,0.70,0.58), b=vec3(0.52,0.30,0.17), c=vec3(0.86,0.80,0.70), d=vec3(0.36,0.19,0.11), e=vec3(0.62,0.48,0.34);
      float k=fract(x)*5.0; float f=smoothstep(0.15,0.85,fract(k));
      if(k<1.0) return mix(a,b,f); if(k<2.0) return mix(b,c,f); if(k<3.0) return mix(c,d,f); if(k<4.0) return mix(d,e,f); return mix(e,a,f); }
    vec3 gasAlbedo(vec3 p){
      float lat=asin(clamp(p.y,-1.0,1.0));
      vec3 sp=vec3(cos(-1.05)*cos(-0.36),sin(-0.36),sin(-1.05)*cos(-0.36));
      sp=normalize(vec3(0.55,-0.34,0.76));
      vec3 east=normalize(cross(vec3(0,1,0),sp)), north=cross(sp,east);
      vec2 q=vec2(dot(p-sp,east)/0.26, dot(p-sp,north)/0.135);
      float rq=length(q);
      vec3 pp=p;
      if(dot(p,sp)>0.5){ float ang=2.9*exp(-rq*rq*0.9)*(1.0+0.2*sin(uTime*0.2)); float c=cos(ang),s=sin(ang);
        vec2 qq=mat2(c,s,-s,c)*q; pp=normalize(p+east*(qq.x-q.x)*0.26+north*(qq.y-q.y)*0.135); }
      float zonal=sin(lat*13.0)*0.03*uTime;
      float ca=cos(zonal), sa=sin(zonal);
      pp.xz=mat2(ca,sa,-sa,ca)*pp.xz;
      float t1=fbm5(vec3(pp.x*2.5,pp.y*11.0,pp.z*2.5));
      float t2=fbm5(vec3(pp.x*8.0,pp.y*26.0,pp.z*8.0)+t1*1.7);
      float l=pp.y+t1*0.055+t2*0.022;
      vec3 col=ramp(l*2.35+0.15+snoise(vec3(l*9.0,0.0,0.0))*0.12);
      col*=0.88+0.25*fbm3(vec3(l*40.0,t2*2.0,1.0));
      col=mix(col,col*vec3(1.15,1.05,0.92),smoothstep(0.0,0.5,t2));
      col=mix(col,vec3(0.62,0.20,0.09)*(0.85+0.5*fbm3(vec3(q*3.0+t2*2.0,2.0))), (1.0-smoothstep(0.72,1.05,rq+t2*0.18))*step(0.5,dot(p,sp)));
      col=mix(col,vec3(0.90,0.86,0.78),(1.0-smoothstep(0.1,0.4,abs(rq-1.25)+t2*0.3))*0.55*step(0.5,dot(p,sp)));
      for(int i=0;i<4;i++){ float fi=float(i); vec3 o=normalize(vec3(sin(fi*2.4+0.7),-0.55+0.05*fi,cos(fi*2.4+0.7)));
        col=mix(col,vec3(0.92,0.9,0.86),1.0-smoothstep(0.02,0.062,distance(p,o)+t2*0.012)); }
      col=mix(col,vec3(0.34,0.32,0.34),smoothstep(0.72,0.96,abs(p.y))*0.8);
      return col;
    }
    void main(){
      vec3 p=normalize(vObj); vec3 n=normalize(vN); vec3 L=normalize(-vW); vec3 V=normalize(cameraPosition-vW);
      float mu=max(dot(n,V),0.0);
      vec3 col=gasAlbedo(p)*termLight(n,L)*vec3(1.0,0.95,0.86)*1.9*(0.45+0.55*pow(mu,0.35));
      col+=vec3(0.35,0.45,0.65)*pow(1.0-mu,3.5)*smoothstep(-0.1,0.5,dot(n,L))*0.7;
      gl_FragColor=vec4(col,1.0);
    }`;
  SOLAR.gasMat = bodyMaterial(SOLAR.gasFrag);
  SOLAR.gas = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), SOLAR.gasMat);
  SOLAR.gas.scale.set(PLANETS_AT_8.gas.r, PLANETS_AT_8.gas.r * 0.94, PLANETS_AT_8.gas.r);
  SOLAR.gas.rotation.set(0.1, 0.4, 0.06);
  scene.add(SOLAR.gas);

  // ---- ringed giant ----
  const ringProfile = new Uint8Array(1024 * 4);
  {
    for (let i = 0; i < 1024; i++) {
      const x = i / 1023;
      let d = 0.55 + 0.45 * fbm2(x * 38, 0.3, 4) * 2 + 0.35 * noise2(x * 190, 3.1) + 0.2 * noise2(x * 600, 7.7);
      d *= smooth(0.0, 0.06, x) * (1 - smooth(0.93, 1.0, x));
      d *= lerp(0.35, 1.0, smooth(0.18, 0.30, x));
      d *= 1 - 0.92 * (smooth(0.60, 0.615, x) - smooth(0.655, 0.67, x));
      d *= 1 - 0.8 * (smooth(0.862, 0.868, x) - smooth(0.874, 0.88, x));
      d = clamp01(d);
      const k = clamp01(0.5 + fbm2(x * 12, 9, 3));
      ringProfile[i * 4] = lerp(150, 235, k); ringProfile[i * 4 + 1] = lerp(125, 215, k); ringProfile[i * 4 + 2] = lerp(105, 185, k); ringProfile[i * 4 + 3] = d * 255;
    }
  }
  SOLAR.ringTex = dataTexture(ringProfile, 1024, 1, { mips: true });
  SOLAR.ringTex.colorSpace = THREE.NoColorSpace;
  const ringedGroup = new THREE.Group();
  SOLAR.ringedGroup = ringedGroup;
  const rr = PLANETS_AT_8.ringed.r;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.36, 0.0, -0.30));
  SOLAR.ringN = V3(0, 1, 0).applyQuaternion(tilt);
  SOLAR.ringedMat = bodyMaterial(/* glsl */`
    uniform sampler2D uRing; uniform vec3 uN, uC; uniform float uR; varying vec3 vObj, vN, vW;
    void main(){
      vec3 p=normalize(vObj); vec3 n=normalize(vN); vec3 L=normalize(-vW); vec3 V=normalize(cameraPosition-vW);
      float t1=fbm5(vec3(p.x*3.0,p.y*14.0,p.z*3.0));
      float l=p.y+t1*0.03;
      vec3 col=mix(vec3(0.76,0.65,0.45),vec3(0.55,0.42,0.28),smoothstep(-0.3,0.3,snoise(vec3(l*13.0,0.5,0.2))));
      col=mix(col,vec3(0.86,0.80,0.66),smoothstep(0.0,0.5,snoise(vec3(l*29.0,3.5,1.2))));
      col*=0.9+0.2*fbm3(vec3(p.x*9.0,p.y*40.0,p.z*9.0));
      col=mix(col,vec3(0.40,0.45,0.50),smoothstep(0.70,0.95,abs(p.y)));
      float mu=max(dot(n,V),0.0);
      float lit=termLight(n,L);
      float denom=dot(L,uN);
      float s=dot(uC-vW,uN)/(abs(denom)<1e-4?1e-4:denom);
      if(s>0.0){ vec3 hit=vW+L*s-uC; float r=length(hit)/uR; float x=(r-1.25)/(2.35-1.25);
        if(x>0.0&&x<1.0) lit*=1.0-texture2D(uRing,vec2(x,0.5)).a*0.82; }
      vec3 c=col*lit*vec3(1.0,0.95,0.86)*1.9*(0.5+0.5*pow(mu,0.35));
      c+=col*vec3(1.0,0.8,0.5)*0.03*max(0.0,1.0-abs(dot(n,uN))*2.0);
      gl_FragColor=vec4(c,1.0);
    }`, { uRing: { value: SOLAR.ringTex }, uN: { value: SOLAR.ringN }, uC: { value: V3() }, uR: { value: rr } });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), SOLAR.ringedMat);
  body.scale.set(rr, rr * 0.91, rr);
  body.quaternion.copy(tilt);
  ringedGroup.add(body);

  SOLAR.ringMat = new THREE.ShaderMaterial({
    uniforms: { uRing: { value: SOLAR.ringTex }, uC: { value: V3() }, uR: { value: rr }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; varying vec3 vObj; void main(){ vObj=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_HASH + /* glsl */`
      uniform sampler2D uRing; uniform vec3 uC; uniform float uR, uTime; varying vec3 vW, vObj;
      void main(){
        float r=length(vObj.xz); float x=(r-1.25)/(2.35-1.25); if(x<0.0||x>1.0) discard;
        vec4 s=texture2D(uRing,vec2(x,0.5));
        vec3 L=normalize(-vW);
        vec3 oc=vW-uC; float b=dot(oc,L), c=dot(oc,oc)-uR*uR*0.93; float h=b*b-c;
        float sh=(h>0.0 && -b>0.0)?0.08:1.0;
        vec3 V=normalize(cameraPosition-vW);
        float fwd=pow(max(dot(-V,L),0.0),6.0);
        float dist=length(cameraPosition-vW);
        float ang=atan(vObj.z,vObj.x)-uTime*0.35/pow(r,1.5);
        float grain=hash12(floor(vec2(r*420.0,ang*300.0)));
        float g=mix(0.45+1.1*grain,1.0,smoothstep(1.0,6.0,dist));
        vec3 col=s.rgb*s.rgb*(0.9+fwd*1.6)*sh*1.35*g;
        gl_FragColor=vec4(col,clamp(s.a*0.93*mix(0.6+0.8*grain,1.0,smoothstep(1.0,6.0,dist)),0.0,1.0));
      }`,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  });
  const ringGeo = new THREE.RingGeometry(1.25, 2.35, 256, 8);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, SOLAR.ringMat);
  ring.scale.setScalar(rr);
  ring.quaternion.copy(tilt);
  ring.renderOrder = 2;
  ringedGroup.add(ring);
  // countless particles in the ring plane
  {
    const n = 260000, a = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let x, d;
      do { x = R(); d = ringProfile[Math.floor(x * 1023) * 4 + 3] / 255; } while (R() > d);
      const radius = 1.25 + x * 1.1;
      a[i * 3] = radius; a[i * 3 + 1] = R() * TAU; a[i * 3 + 2] = gauss(R) * 0.006;
      s[i] = Math.pow(R(), 8);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('sz', new THREE.BufferAttribute(s, 1));
    SOLAR.ringPtMat = pointMaterial({
      uniforms: { uTime: { value: 0 }, uFocal: { value: 1000 }, uC: { value: V3() }, uR: { value: rr } },
      vertex: /* glsl */`
        attribute float sz; uniform float uTime, uFocal, uPx, uR; uniform vec3 uC; varying vec3 vC;
        void main(){
          float r=position.x; float a=position.y+uTime*0.35/pow(r,1.5);
          vec3 p=vec3(cos(a)*r,position.z,sin(a)*r);
          vec4 w=modelMatrix*vec4(p,1.0);
          vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv;
          vec3 L=normalize(-w.xyz); vec3 oc=w.xyz-uC; float b=dot(oc,L), c=dot(oc,oc)-uR*uR*0.93;
          float sh=(b*b-c>0.0&&-b>0.0)?0.07:1.0;
          float s=(0.0022+sz*0.012)*uFocal/(-mv.z);
          gl_PointSize=clamp(s,1.0,9.0*uPx);
          vC=vec3(0.85,0.74,0.58)*sh*clamp(s,0.0,1.0)*(0.35+0.9*fract(sz*91.0+position.y*13.0));
        }`,
      fragment: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.25,0.08,dot(d,d)); if(a<0.01) discard; gl_FragColor=vec4(vC*a*0.55,1.0); }`,
    });
    const pts = new THREE.Points(g, SOLAR.ringPtMat);
    pts.scale.setScalar(rr);
    pts.quaternion.copy(tilt);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    ringedGroup.add(pts);
  }
  scene.add(ringedGroup);

  // ---- asteroid belt ----
  SOLAR.beltMats = [];
  SOLAR.beltMeshes = [];
  for (let v = 0; v < 3; v++) {
    const base = makeRockGeometry(70 + v * 13, 4);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('normal', base.attributes.normal);
    const n = 1300;
    const orb = new Float32Array(n * 4), spin = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const r = 10.15 + gauss(R) * 0.55;
      orb.set([r, R() * TAU, gauss(R) * 0.22, 0.006 + Math.pow(R(), 6) * 0.075], i * 4);
      spin.set([R() - 0.5, R() - 0.5, R() - 0.5, (R() - 0.5) * 1.6], i * 4);
    }
    g.setAttribute('orb', new THREE.InstancedBufferAttribute(orb, 4));
    g.setAttribute('spin', new THREE.InstancedBufferAttribute(spin, 4));
    g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec4 orb, spin; uniform float uTime; varying vec3 vN, vW, vObj;
        mat3 rot(vec3 a,float t){ float c=cos(t),s=sin(t),k=1.0-c;
          return mat3(a.x*a.x*k+c,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s,a.y*a.y*k+c,a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,a.z*a.z*k+c); }
        void main(){
          float a=orb.y - uTime*0.022*pow(8.0/orb.x,1.5);
          vec3 c=vec3(cos(a)*orb.x,orb.z,sin(a)*orb.x);
          mat3 m=rot(normalize(spin.xyz),spin.w*uTime+orb.y*3.0);
          vec3 p=c+m*position*orb.w;
          vN=m*normal; vW=p; vObj=position+orb.y;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: GLSL_NOISE + /* glsl */`
        varying vec3 vN, vW, vObj;
        void main(){
          float h=fbm5(vObj*4.0);
          vec3 n=normalize(vN + (vec3(snoise(vObj*9.0),snoise(vObj*9.0+4.0),snoise(vObj*9.0+8.0)))*0.35);
          vec3 L=normalize(-vW);
          vec3 alb=mix(vec3(0.07,0.058,0.05),vec3(0.26,0.22,0.18),smoothstep(-0.3,0.4,h));
          vec3 col=alb*vec3(1.0,0.93,0.82)*max(dot(n,L),0.0)*3.4+alb*0.025;
          gl_FragColor=vec4(col,1.0);
        }`,
    });
    SOLAR.beltMats.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    SOLAR.beltMeshes.push(mesh);
    scene.add(mesh);
  }
  {
    const n = 90000, a = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i * 3] = 10.15 + gauss(R) * 0.65; a[i * 3 + 1] = R() * TAU; a[i * 3 + 2] = gauss(R) * 0.25; s[i] = R(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('sz', new THREE.BufferAttribute(s, 1));
    SOLAR.dustMat = pointMaterial({
      uniforms: { uTime: { value: 0 }, uFocal: { value: 1000 }, uGain: { value: 1 } },
      vertex: `attribute float sz; uniform float uTime, uFocal, uPx; varying vec3 vC;
        void main(){ float r=position.x; float a=position.y-uTime*0.022*pow(8.0/r,1.5);
          vec4 mv=modelViewMatrix*vec4(cos(a)*r,position.z,sin(a)*r,1.0); gl_Position=projectionMatrix*mv;
          float s=(0.004+sz*sz*0.007)*uFocal/(-mv.z); gl_PointSize=clamp(s,1.0,3.0*uPx);
          vC=vec3(0.42,0.34,0.26)*clamp(s*s,0.05,1.0)*(0.3+sz)*smoothstep(0.25,1.2,-mv.z); }`,
      fragment: `uniform float uGain; varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; gl_FragColor=vec4(vC*smoothstep(0.25,0.05,dot(d,d))*0.55*uGain,1.0); }`,
    });
    const pts = new THREE.Points(g, SOLAR.dustMat);
    pts.frustumCulled = false;
    scene.add(pts);
  }

  // ---- comet: tails always point away from the star ----
  const comet = new THREE.Group();
  SOLAR.comet = comet;
  {
    const nuc = new THREE.Mesh(makeRockGeometry(311, 4), bodyMaterial(/* glsl */`
      varying vec3 vObj, vN, vW;
      void main(){ vec3 n=normalize(vN); vec3 L=normalize(-vW); vec3 c=vec3(0.12,0.11,0.10)*(0.7+fbm5(vObj*5.0))*max(dot(n,L),0.0)*3.0+vec3(0.03,0.05,0.07); gl_FragColor=vec4(c,1.0); }`));
    nuc.scale.setScalar(0.045);
    comet.add(nuc);
    const coma = billboard(0.55, `uniform float uGain; varying vec2 vP; void main(){ float r=length(vP); if(r>1.0) discard;
      gl_FragColor=vec4(vec3(0.55,0.82,0.95)*(exp(-r*r*90.0)*0.9+exp(-r*7.0)*0.5)*(1.0-r)*uGain,1.0); }`);
    comet.add(coma);
    const n = 52000, a = new Float32Array(n * 3), p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const ion = i < 17000;
      const s = Math.pow(R(), ion ? 1.2 : 1.7);
      p.set([s, gauss(R), gauss(R), ion ? 1 : 0], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('par', new THREE.BufferAttribute(p, 4));
    SOLAR.tailMat = pointMaterial({
      uniforms: { uAway: { value: V3(1, 0, 0) }, uTrail: { value: V3(0, 0, 1) }, uFocal: { value: 1000 }, uTime: { value: 0 }, uGain: { value: 1 } },
      vertex: /* glsl */`
        attribute vec4 par; uniform vec3 uAway, uTrail; uniform float uFocal, uPx, uTime; varying vec3 vC;
        void main(){
          float s=fract(par.x+uTime*(par.w>0.5?0.11:0.035));
          vec3 side=normalize(cross(uAway,vec3(0,1,0))), up=cross(side,uAway);
          vec3 p;
          if(par.w>0.5){ p=uAway*s*5.2+(side*par.y+up*par.z)*(0.012+s*0.09); }
          else { p=uAway*s*3.4+uTrail*s*s*1.5+(side*par.y+up*par.z*0.5)*(0.03+s*0.42); }
          vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
          float sz=(par.w>0.5?0.035:0.075)*uFocal/(-mv.z);
          gl_PointSize=clamp(sz,1.0,20.0*uPx);
          float fade=(1.0-s)*(1.0-s)*smoothstep(0.0,0.03,s)*clamp(sz,0.0,1.0)/max(1.0,sz*sz*0.02);
          vC=(par.w>0.5?vec3(0.25,0.52,1.0)*0.17:vec3(1.0,0.84,0.62)*0.075)*fade;
        }`,
      fragment: `uniform float uGain; varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; gl_FragColor=vec4(vC*exp(-dot(d,d)*11.0)*uGain,1.0); }`,
    });
    const tail = new THREE.Points(g, SOLAR.tailMat);
    tail.frustumCulled = false;
    comet.add(tail);
  }
  scene.add(comet);
}

function drawSolar(target, camera, t, anim) {
  const focal = RH / 2 / Math.tan(camera.fov * Math.PI / 360);
  const camDist = camera.position.length();
  const sunPx = focal / Math.max(camDist, 1.01) / SS;            // sun radius in 1080p pixels
  SOLAR.sunMat.uniforms.uTime.value = t;
  SOLAR.corona.material.uniforms.uTime.value = t;
  SOLAR.corona.material.uniforms.uGain.value = smooth(1.5, 14, sunPx) * lerp(1, 0.55, smooth(120, 500, sunPx));
  // star sprite keeps a fixed on-screen size while the sphere is tiny
  const star = SOLAR.farStar.material.uniforms;
  const starPx = lerp(70, 190, smooth(2000, 120, camDist));
  star.uSize.value = starPx * SS * camDist / focal;
  star.uGain.value = (1 - smooth(5, 26, sunPx)) * smooth(60000, 4000, camDist) * 1.5 + 0.0;
  SOLAR.farStar.visible = star.uGain.value > 0.001;
  SOLAR.promMat.uniforms.uTime.value = t; SOLAR.promMat.uniforms.uFocal.value = focal;
  SOLAR.promMat.uniforms.uGain.value = smooth(8, 40, sunPx);
  SOLAR.inner.position.copy(orbitPos(PLANETS_AT_8.inner, t));
  SOLAR.inner.rotation.y = t * 0.05;
  SOLAR.gas.position.copy(orbitPos(PLANETS_AT_8.gas, t));
  SOLAR.gas.rotation.y = 0.4 + t * 0.045;
  SOLAR.gasMat.uniforms.uTime.value = t;
  const rp = orbitPos(PLANETS_AT_8.ringed, t);
  SOLAR.ringedGroup.position.copy(rp);
  SOLAR.ringedMat.uniforms.uC.value.copy(rp);
  SOLAR.ringMat.uniforms.uC.value.copy(rp); SOLAR.ringMat.uniforms.uTime.value = t;
  SOLAR.ringPtMat.uniforms.uC.value.copy(rp); SOLAR.ringPtMat.uniforms.uTime.value = t; SOLAR.ringPtMat.uniforms.uFocal.value = focal;
  for (const m of SOLAR.beltMats) m.uniforms.uTime.value = t;
  SOLAR.dustMat.uniforms.uTime.value = t; SOLAR.dustMat.uniforms.uFocal.value = focal;
  const cp = orbitPos(PLANETS_AT_8.comet, t);
  SOLAR.comet.position.copy(cp);
  const away = cp.clone().normalize();
  SOLAR.tailMat.uniforms.uAway.value.copy(away);
  SOLAR.tailMat.uniforms.uTrail.value.set(away.z, 0.1, -away.x).normalize();
  SOLAR.tailMat.uniforms.uFocal.value = focal; SOLAR.tailMat.uniforms.uTime.value = t;
  // from far away only the star shows; belt and planets appear as the system grows
  const sysPx = 11 * focal / Math.max(camDist, 1) / SS;
  const detail = smooth(70, 330, sysPx);
  SOLAR.dustMat.uniforms.uGain.value = detail * detail;
  SOLAR.tailMat.uniforms.uGain.value = detail;
  SOLAR.comet.visible = sysPx > 70;
  SOLAR.ringedGroup.visible = sysPx > 12;
  SOLAR.gas.visible = SOLAR.inner.visible = sysPx > 12;
  for (const m of SOLAR.beltMeshes) m.visible = sysPx > 150;
  renderer.setRenderTarget(target);
  renderer.render(SOLAR.scene, camera);
}

W.solar = { build: () => buildSolar(), draw: (target, camera, t, a) => drawSolar(target, camera, t, a) };
