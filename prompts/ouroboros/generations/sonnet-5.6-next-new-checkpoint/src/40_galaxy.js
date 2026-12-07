// ---------------------------------------------------------------------------
// World 1: barred spiral galaxy (also the sky seen from every world inside it,
// and the coloured swirl in the marble).
// ---------------------------------------------------------------------------
const GAL = {};
const GAL_EXT = 100;           // map covers [-100,100] disk units
const wrapPi = a => mod(a + Math.PI, TAU) - Math.PI;

function galaxyFields(x, z) {
  const r = Math.hypot(x, z);
  const wx = x + 7.5 * fbm2(x * 0.045, z * 0.045, 4), wz = z + 7.5 * fbm2(x * 0.045 + 31, z * 0.045 - 17, 4);
  const wr = Math.hypot(wx, wz), th = Math.atan2(wz, wx), sp = Math.sin(GAL_PITCH);
  let arm = 0, dust = 0;
  for (let i = 0; i < 4; i++) {
    const main = i < 2 ? 1 : 0.34, ph = i < 2 ? i : i - 2 + 0.52;
    const d = wr * wrapPi(th - galArmTheta(wr, ph)) * sp;
    const w = 2.6 + 0.065 * wr;
    arm += main * Math.exp(-(d / w) * (d / w)) * smooth(GAL_RB * 0.72, GAL_RB * 1.1, wr);
    const dd = wr * wrapPi(th - galArmTheta(wr, ph) + 0.24) * sp;
    dust += main * Math.exp(-(dd / (w * 0.4)) * (dd / (w * 0.4))) * smooth(GAL_RB * 0.55, GAL_RB, wr);
  }
  const c = Math.cos(GAL_BAR), s = Math.sin(GAL_BAR);
  const bx = wx * c + wz * s, bz = -wx * s + wz * c;
  const bar = Math.exp(-Math.pow((bx / 18) ** 2, 1.6) - (bz / 5.0) ** 2);
  const lane = Math.exp(-(((bz - Math.sign(bx) * 1.9) / 0.95) ** 2)) * smooth(3, 7, Math.abs(bx)) * (1 - smooth(16, 21, Math.abs(bx)));
  dust = dust + lane * 1.5;
  const ridge = 1 - Math.abs(fbm2(wx * 0.13 + 5, wz * 0.13, 4)) * 2.4;
  dust *= 0.18 + 1.55 * Math.max(0, ridge) ** 2.2;
  dust += 0.55 * Math.max(0, 1 - Math.abs(fbm2(wx * 0.2 - 40, wz * 0.2 + 8, 4)) * 5) * smooth(10, 24, r) * (1 - smooth(55, 80, r)) * 0.6;
  const clump = fbm2(x * 0.21, z * 0.21, 4);
  arm *= 0.5 + 1.05 * smooth(-0.2, 0.3, clump);
  const young = arm * smooth(0.02, 0.3, fbm2(x * 0.31 + 9, z * 0.31, 3));
  const hii = arm * smooth(0.14, 0.34, fbm2(x * 0.47 - 4, z * 0.47 + 2, 3));
  const edge = 1 - smooth(66, 94, r);
  return { arm: clamp01(arm * 0.8) * edge, dust: clamp01(dust) * (1 - smooth(60, 86, r)), young: clamp01(young) * edge, hii: clamp01(hii) * edge, bar };
}

function buildGalaxyMap() {
  const N = 768;
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    const z = ((j + 0.5) / N - 0.5) * 2 * GAL_EXT;
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * 2 * GAL_EXT;
      const f = galaxyFields(x, z);
      const k = (j * N + i) * 4;
      data[k] = f.arm * 255; data[k + 1] = f.dust * 255; data[k + 2] = f.young * 255; data[k + 3] = f.hii * 255;
    }
  }
  GAL.mapData = data; GAL.mapN = N;
  GAL.map = dataTexture(data, N, N, { mips: true });
}
function galSample(x, z) {
  const N = GAL.mapN;
  const i = clamp(Math.floor((x / (2 * GAL_EXT) + 0.5) * N), 0, N - 1), j = clamp(Math.floor((z / (2 * GAL_EXT) + 0.5) * N), 0, N - 1);
  const k = (j * N + i) * 4, d = GAL.mapData;
  return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, d[k + 3] / 255];
}

function buildGalaxyStars() {
  const R = mulberry32(4242);
  const pos = [], col = [], lum = [];
  const bright = [];     // remembered for the child's ceiling stickers
  const push = (x, y, z, c, l) => { pos.push(x, y, z); col.push(c[0] * 255, c[1] * 255, c[2] * 255); lum.push(l); };
  const L = (k = 1) => (0.05 + Math.pow(R(), 5) * 0.34 + Math.pow(R(), 40) * 2.6) * k;
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const gold = [1.0, 0.72, 0.42], cream = [1.0, 0.88, 0.70], white = [0.92, 0.94, 1.0], blue = [0.55, 0.70, 1.0], red = [1.0, 0.52, 0.34], pink = [1.0, 0.45, 0.62];
  const cb = Math.cos(GAL_BAR), sb = Math.sin(GAL_BAR);
  for (let i = 0; i < 70000; i++) push(gauss(R) * 4.6, gauss(R) * 2.3, gauss(R) * 4.6, mix3(gold, cream, R()), L(0.5));
  for (let i = 0; i < 80000; i++) {
    const bx = gauss(R) * 8.5, bz = gauss(R) * 2.4 * (1 + 0.25 * R());
    push(bx * cb - bz * sb, gauss(R) * 1.3, bx * sb + bz * cb, mix3(gold, cream, R() * 0.9), L(0.55));
  }
  const sp = Math.sin(GAL_PITCH);
  const radArm = () => { let r; do { r = -26 * Math.log(R() * R() + 1e-9); } while (r < GAL_RB * 0.8 || r > 90); return r; };
  const armPoint = (spread) => {
    const pick = R(), i = pick < 0.41 ? 0 : pick < 0.82 ? 1 : pick < 0.91 ? 2 : 3;
    const ph = i < 2 ? i : i - 2 + 0.52;
    const r = radArm();
    const th = galArmTheta(r, ph) + gauss(R) * spread * (2.6 + 0.065 * r) / (r * sp) * 0.62;
    const x = r * Math.cos(th), z = r * Math.sin(th);
    return [x - 7.5 * fbm2(x * 0.045, z * 0.045, 4), z - 7.5 * fbm2(x * 0.045 + 31, z * 0.045 - 17, 4)];
  };
  for (let i = 0; i < 330000; i++) {
    const [x, z] = armPoint(1.0);
    const t = R();
    const c = t < 0.42 ? mix3(white, blue, R()) : t < 0.80 ? mix3(cream, white, R()) : t < 0.97 ? mix3(gold, red, R() * 0.7) : pink;
    const l = L();
    push(x, gauss(R) * 0.65, z, c, l);
    if (l > 1.5 && bright.length < 400) bright.push([x, z, l]);
  }
  for (let i = 0; i < 230000; i++) {
    let r; do { r = -24 * Math.log(R() * R() + 1e-9); } while (r > 92);
    const th = R() * TAU;
    push(r * Math.cos(th), gauss(R) * 1.15, r * Math.sin(th), mix3(R() < 0.5 ? gold : cream, white, R() * 0.8), L(0.55));
  }
  // young blue clusters
  let made = 0, guard = 0;
  while (made < 700 && guard++ < 20000) {
    const [x, z] = armPoint(0.6);
    if (galSample(x, z)[2] < 0.18) continue;
    made++;
    const y = gauss(R) * 0.35, rad = 0.12 + R() * 0.45;
    const n = 20 + (R() * 55) | 0;
    for (let k = 0; k < n; k++) push(x + gauss(R) * rad, y + gauss(R) * rad * 0.6, z + gauss(R) * rad, mix3(blue, white, R() * 0.55), L(1.5));
  }
  // globular clusters in the halo
  for (let g = 0; g < 52; g++) {
    const r = 14 + R() * 70, th = R() * TAU, y = (R() < 0.5 ? -1 : 1) * (5 + R() * R() * 34);
    const x = r * Math.cos(th), z = r * Math.sin(th), rad = 0.35 + R() * 0.55;
    for (let k = 0; k < 340; k++) {
      const s = rad * Math.pow(R(), 1.6) * 1.9;
      const u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u);
      push(x + s * q * Math.cos(a), y + s * u, z + s * q * Math.sin(a), mix3(cream, gold, R()), L(0.8));
    }
  }
  for (let i = 0; i < 9000; i++) {
    const r = 10 + Math.pow(R(), 2) * 110, u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u);
    push(r * q * Math.cos(a), r * u * 0.5, r * q * Math.sin(a), mix3(cream, white, R()), L(0.6));
  }
  // dense neighbourhood of the target star: parallax during the dive
  const S = GAL_STAR_LOCAL;
  for (let i = 0; i < 130000; i++) {
    const scale = i < 70000 ? 11 : i < 110000 ? 3.6 : 1.3;
    const x = S.x + gauss(R) * scale, y = S.y + gauss(R) * scale * 0.28, z = S.z + gauss(R) * scale;
    if (Math.hypot(x - S.x, y - S.y, z - S.z) < 0.55) continue;
    const t = R();
    push(x, y, z, t < 0.3 ? mix3(white, blue, R()) : t < 0.75 ? mix3(cream, white, R()) : mix3(gold, red, R()), L(0.3));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(col), 3, true));
  g.setAttribute('lum', new THREE.Float32BufferAttribute(lum, 1));
  GAL.starCount = lum.length;
  GAL.bright = bright;
  return g;
}

function buildGalaxy() {
  buildGalaxyMap();
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  GAL.scene = scene; GAL.group = group;

  GAL.starMat = pointMaterial({
    uniforms: { uMap: { value: GAL.map }, uCamLocal: { value: V3() }, uStar: { value: GAL_STAR_LOCAL }, uGain: { value: 1 }, uSizeK: { value: 1 } },
    vertex: /* glsl */`
      attribute vec3 color; attribute float lum;
      uniform sampler2D uMap; uniform vec3 uCamLocal, uStar; uniform float uPx, uGain, uSizeK;
      varying vec3 vCol;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*mv;
        float dist=length(mv.xyz);
        float ext=0.0;
        float side=position.y*sign(uCamLocal.y);
        if(side<0.5){ float dd=texture2D(uMap,position.xz/200.0+0.5).g; ext=dd*2.4*smoothstep(0.5,-0.6,side); }
        float flux=lum*clamp(pow(110.0/max(dist,0.01),0.55),0.35,3.2);
        flux*=smoothstep(0.12,1.0,dist)*smoothstep(0.5,2.2,distance(position,uStar)+step(dist,0.0));
        float size=(1.25+min(lum,2.5)*0.9+clamp(1.6/dist,0.0,2.2))*uSizeK;
        gl_PointSize=size*uPx*1.15;
        vCol=color*flux*exp(-ext)*uGain;
      }`,
    fragment: /* glsl */`varying vec3 vCol; void main(){ vec2 d=gl_PointCoord-0.5; float a=exp(-dot(d,d)*15.0); gl_FragColor=vec4(vCol*a,1.0); }`,
  });
  const stars = new THREE.Points(buildGalaxyStars(), GAL.starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // pink star-forming nebulae as soft ragged billboards
  {
    const R = mulberry32(99);
    const offs = [], sizes = [], cols = [], seeds = [];
    let n = 0, guard = 0;
    while (n < 420 && guard++ < 60000) {
      const r = GAL_RB + Math.pow(R(), 1.2) * 62, th = R() * TAU;
      const x = r * Math.cos(th), z = r * Math.sin(th);
      const f = galSample(x, z);
      if (R() > f[3] * 1.6) continue;
      n++;
      offs.push(x, (R() - 0.5) * 0.7, z);
      sizes.push(0.18 + Math.pow(R(), 3) * 1.05);
      const k = R();
      cols.push(1.0, 0.24 + k * 0.16, 0.45 + k * 0.2);
      seeds.push(R() * 100);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(offs), 3));
    g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 1));
    g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(cols), 3));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1));
    g.instanceCount = n;
    GAL.hiiMat = new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 1 } },
      vertexShader: /* glsl */`
        attribute vec3 off, tint; attribute float size, seed; uniform float uGain;
        varying vec2 vP; varying vec3 vTint; varying float vSeed, vK;
        void main(){
          vec4 mv=modelViewMatrix*vec4(off,1.0);
          float d=-mv.z;
          mv.xy+=position.xy*size*1.5;
          gl_Position=projectionMatrix*mv;
          vP=position.xy; vTint=tint; vSeed=seed; vK=smoothstep(size*1.5,size*7.0,d)*uGain;
        }`,
      fragmentShader: GLSL_NOISE + /* glsl */`
        varying vec2 vP; varying vec3 vTint; varying float vSeed, vK;
        void main(){
          float r=length(vP); if(r>1.0||vK<0.002) discard;
          float n=fbm5(vec3(vP*2.3,vSeed));
          float m=fbm3(vec3(vP*5.0+n*1.5,vSeed+4.0));
          float a=smoothstep(1.0,0.05,r+n*0.75)*clamp(0.55+m*1.3,0.0,1.6);
          float core=exp(-r*r*14.0);
          gl_FragColor=vec4((vTint*a*0.34+vec3(1.0,0.75,0.8)*core*0.22)*vK,1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    });
    const hii = new THREE.Mesh(g, GAL.hiiMat);
    hii.frustumCulled = false;
    group.add(hii);
  }

  // unresolved light of billions of stars and the dust that cuts through it
  GAL.glowMat = new THREE.ShaderMaterial({
    uniforms: { ...RAY_UNIFORMS(), uMap: { value: GAL.map }, uNoise: { value: ASSETS.noise3 }, uRot: { value: new THREE.Matrix3() }, uGain: { value: 1 } },
    vertexShader: FS_VERT,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      ${GLSL_HASH}
      ${GLSL_RAY}
      uniform sampler2D uMap; uniform sampler3D uNoise; uniform mat3 uRot; uniform float uGain;
      varying vec2 vUv;
      void main(){
        vec3 ro=uRot*uCamPos, rd=uRot*viewRay(vUv);
        float b=dot(ro,rd), c=dot(ro,ro)-104.0*104.0; float h=b*b-c;
        if(h<0.0){ gl_FragColor=vec4(0.0); return; }
        h=sqrt(h); float t0=max(-b-h,0.0), t1=-b+h;
        float iy=1.0/(rd.y+1e-6);
        float a0=(-9.0-ro.y)*iy, a1=(9.0-ro.y)*iy;
        t0=max(t0,min(a0,a1)); t1=min(t1,max(a0,a1));
        if(t1<=t0){ gl_FragColor=vec4(0.0); return; }
        const int N=56;
        float jit=hash12(gl_FragCoord.xy);
        vec3 col=vec3(0.0); float T=1.0; float prev=t0;
        float inside=step(t0,0.001);
        float tc=-ro.y/(rd.y+1e-6);
        for(int i=0;i<N;i++){
          float s=(float(i)+jit)/float(N);
          float s2=mix(s,s*s,inside*0.85);
          float t=mix(t0,t1,s2);
          float dt=max(t-prev,0.0); float tPrev=prev; prev=t;
          t=tPrev;
          vec3 p=ro+rd*t;
          float r=length(p.xz);
          vec4 m=textureLod(uMap,p.xz/200.0+0.5,0.0);
          float n1=texture(uNoise,p*0.037).r;
          float n2=texture(uNoise,p*0.145+0.37).r;
          float nf=texture(uNoise,p*0.71+0.11).r;
          float near=smoothstep(30.0,2.0,t);
          float grain=clamp((n1*1.1+n2*0.9-0.55)*1.15,0.0,2.0);
          grain*=mix(1.0,clamp(nf*3.2-0.9,0.0,2.4),near);
          float edge=1.0-smoothstep(62.0,96.0,r);
          float hgt=0.85+2.3*exp(-r/13.0);
          float vert=exp(-abs(p.y)/hgt);
          float disk=exp(-r/27.0)*edge;
          vec3 e=vec3(1.0,0.76,0.52)*disk*0.034;
          e+=vec3(0.34,0.50,1.0)*m.r*(0.070+0.085*disk)*edge;
          e+=vec3(0.28,0.55,1.0)*m.b*0.20*edge;
          e+=vec3(1.0,0.22,0.42)*m.a*m.a*0.20;
          e*=vert*(0.22+grain*1.3);
          float q=length(p*vec3(1.0,1.75,1.0));
          e+=vec3(1.0,0.64,0.28)*exp(-pow(q/5.6,1.25))*0.080*(0.35+1.3*n2);
          e+=vec3(1.0,0.72,0.45)*exp(-q/10.0)*0.016*(0.3+1.4*n1);
          e+=vec3(1.0,0.86,0.60)*exp(-q*q/6.0)*0.30;
          float cb=cos(${GAL_BAR.toFixed(4)}), sb=sin(${GAL_BAR.toFixed(4)});
          vec2 bp=vec2(p.x*cb+p.z*sb,-p.x*sb+p.z*cb);
          e+=vec3(1.0,0.66,0.34)*exp(-pow(bp.x*bp.x/260.0,1.4)-bp.y*bp.y/20.0-p.y*p.y/5.0)*0.085*(0.5+n2);
          col+=T*e*dt;
          // the thin dust sheet: applied exactly where the ray crosses the midplane
          float t1c=t+dt;
          if(tc>t&&tc<=t1c){
            vec3 pc=ro+rd*tc;
            float rc=length(pc.xz);
            float dm=textureLod(uMap,pc.xz/200.0+0.5,0.0).g;
            float f1=texture(uNoise,pc*0.115+0.6).a, f2=texture(uNoise,pc*0.41+0.2).r, f3=texture(uNoise,pc*1.7).a;
            float dust=dm*smoothstep(0.24,0.74,f1*0.55+f2*0.45)*2.2;
            dust+=dm*smoothstep(0.52,0.70,f2*0.6+f3*0.4)*1.4*smoothstep(40.0,6.0,tc);
            float tau=dust*2.7/max(abs(rd.y),0.28);
            tau*=smoothstep(0.1,1.2,tc);
            T*=exp(-tau);
          }
        }
        gl_FragColor=vec4(col*uGain,1.0-T);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  GAL.glowHalf = makeRT(RW >> 1, RH >> 1);

  buildGalaxyNebula();
  buildDeepSky();
}

function buildGalaxyNebula() {
  // the glowing cloud we fly through on the way to the star
  const c5 = cameraAt(5.0);
  const inv = galQuat(5.0).invert();
  const dirL = c5.dir.clone().applyQuaternion(inv);
  const side = new THREE.Vector3().crossVectors(dirL, V3(0, 1, 0)).normalize();
  GAL.nebC = GAL_STAR_LOCAL.clone().addScaledVector(dirL, 3.0).addScaledVector(side, 0.45);
  GAL.nebR = 2.25;
  GAL.nebAxis = dirL.clone();
  GAL.nebMat = new THREE.ShaderMaterial({
    uniforms: {
      ...RAY_UNIFORMS(), uNoise: { value: ASSETS.noise3 }, uRot: { value: new THREE.Matrix3() }, uC: { value: GAL.nebC }, uR: { value: GAL.nebR },
      uAxis: { value: GAL.nebAxis }, uStar: { value: GAL_STAR_LOCAL }, uTime: { value: 0 }, uGain: { value: 1 },
    },
    vertexShader: FS_VERT,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      ${GLSL_HASH}
      ${GLSL_RAY}
      uniform sampler3D uNoise; uniform mat3 uRot; uniform vec3 uC, uAxis, uStar; uniform float uR, uTime, uGain;
      varying vec2 vUv;
      void main(){
        vec3 ro=uRot*uCamPos, rd=uRot*viewRay(vUv);
        vec3 oc=ro-uC; float b=dot(oc,rd), c=dot(oc,oc)-uR*uR*2.1; float h=b*b-c;
        if(h<0.0){ gl_FragColor=vec4(0.0); return; }
        h=sqrt(h); float t0=max(-b-h,0.012), t1=-b+h;
        if(t1<=t0){ gl_FragColor=vec4(0.0); return; }
        const int N=110;
        float dt=(t1-t0)/float(N);
        float t=t0+dt*hash12(gl_FragCoord.xy+17.0);
        vec3 col=vec3(0.0); float T=1.0;
        vec3 drift=vec3(uTime*0.006,0.0,uTime*0.004);
        for(int i=0;i<N;i++){
          vec3 p=ro+rd*t; t+=dt;
          vec3 q=(p-uC)/uR;
          float rr=length(q);
          if(rr>1.45) continue;
          vec3 warp=texture(uNoise,q*0.29+drift).rgb-0.5;
          vec3 wq=q+warp*vec3(0.9,0.9,0.9);
          float base=texture(uNoise,wq*0.55+0.13+drift).r;
          float det=texture(uNoise,wq*1.61+0.71).r;
          float fine=texture(uNoise,wq*4.7+warp*0.6+drift*2.0).r;
          float micro=texture(uNoise,wq*12.3+0.31).r;
          float wor=texture(uNoise,wq*1.13+0.4).g;
          // a torn, flattened cloud with trailing arms rather than a ball
          vec3 qa=vec3(dot(q,vec3(0.80,0.52,0.30))*0.74, dot(q,vec3(-0.55,0.83,0.0))*1.42, dot(q,vec3(-0.25,-0.16,0.955))*1.02);
          float lobes=texture(uNoise,q*0.47+0.61).a-0.5;
          float shape=smoothstep(1.16,0.28,length(qa)+(base-0.5)*2.1+lobes*2.2+(det-0.5)*0.55);
          shape*=1.0-smoothstep(1.15,1.45,rr);
          // keep a ragged tunnel along our line of approach so the star shines through
          float along=dot(p-uC,uAxis);
          float off=length((p-uC)-uAxis*along);
          float tunnel=smoothstep(0.10,0.95,off+(det-0.5)*1.3);
          float n=base*0.42+det*0.34+fine*0.18+micro*0.09;
          // thin glowing sheets and filaments rather than uniform fog
          float sheet=pow(max(0.0,1.0-abs(n-0.535)*17.0),3.0);
          float body=smoothstep(0.55,0.74,n+(wor-0.5)*0.34);
          float d=shape*(sheet*2.3+body*0.55)*mix(0.03,1.0,tunnel);
          d*=smoothstep(0.02,0.45,t);
          float darkN=texture(uNoise,wq*1.07+0.21).a*0.52+fine*0.30+micro*0.18;
          float dark=smoothstep(0.545,0.62,darkN)*smoothstep(1.0,0.45,rr)*shape*mix(0.04,1.0,tunnel)*smoothstep(0.05,0.55,t);
          if(d<0.002&&dark<0.002) continue;
          float hue=texture(uNoise,wq*0.33+0.55).a;
          vec3 em=mix(vec3(1.0,0.12,0.27),vec3(0.06,0.52,0.74),smoothstep(0.47,0.61,hue));
          em=mix(em,vec3(1.0,0.52,0.18),smoothstep(0.56,0.74,det)*0.7);
          em=mix(em,vec3(1.0,0.78,0.72),sheet*sheet*0.35);
          float lit=0.55+3.6/(1.0+dot(p-uStar,p-uStar)*0.65);
          vec3 e=em*d*lit*(1.0-dark*0.92);
          float ext=(d*0.7+dark*11.0)*dt;
          col+=T*e*dt*1.15;
          T*=exp(-ext);
          if(T<0.03) break;
        }
        gl_FragColor=vec4(col*uGain,(1.0-T));
      }`,
    depthTest: false, depthWrite: false,
  });
  GAL.nebRT = makeRT(RW >> 1, RH >> 1);
  GAL.nebComp = fsMaterial(`uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor=texture2D(tex,vUv); }`,
    { tex: { value: GAL.nebRT.texture } },
    { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}

// Things at infinity: foreground stars with diffraction spikes and far galaxies.
function buildDeepSky() {
  const R = mulberry32(7);
  const scene = new THREE.Scene();
  const pos = [], col = [], mag = [];
  const dirR = () => { const u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), u, q * Math.sin(a)]; };
  for (let i = 0; i < 16000; i++) {
    const d = dirR();
    pos.push(d[0] * 100, d[1] * 100, d[2] * 100);
    const t = R();
    const c = t < 0.3 ? [0.7, 0.8, 1] : t < 0.75 ? [1, 0.96, 0.92] : [1, 0.78, 0.55];
    col.push(...c);
    mag.push(Math.pow(R(), 7) * 1.1 + 0.025);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('mag', new THREE.Float32BufferAttribute(mag, 1));
  const m = pointMaterial({
    depthTest: false,
    uniforms: { uGain: { value: 1 } },
    vertex: `attribute vec3 color; attribute float mag; uniform float uPx, uGain; varying vec3 vC;
      void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=(1.5+mag*1.4)*uPx; vC=color*mag*uGain; }`,
    fragment: `varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; gl_FragColor=vec4(vC*exp(-dot(d,d)*14.0),1.0); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p);

  // bright foreground stars with four-point spikes, and a few distant galaxies
  const spr = new THREE.ShaderMaterial({
    uniforms: { uGain: { value: 1 } },
    vertexShader: `attribute vec3 dir, tint; attribute vec4 par; uniform float uGain; varying vec2 vP; varying vec3 vT; varying float vKind;
      void main(){
        vec4 mv=modelViewMatrix*vec4(dir*100.0,1.0);
        float c=cos(par.y), s=sin(par.y);
        vec2 q=position.xy; if(par.w>0.5){ q=mat2(c,s,-s,c)*vec2(q.x,q.y*par.z); }
        mv.xy+=q*par.x;
        gl_Position=projectionMatrix*mv; vP=position.xy; vT=tint*uGain; vKind=par.w; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vT; varying float vKind;
      void main(){ float r=length(vP); if(r>1.0) discard; float a;
        if(vKind<0.5){
          a=exp(-r*r*900.0)*3.0+exp(-r*26.0)*0.45;
          a+=(exp(-abs(vP.x)*170.0)*exp(-abs(vP.y)*5.0)+exp(-abs(vP.y)*170.0)*exp(-abs(vP.x)*5.0))*0.55;
        } else {
          float arms=0.65+0.35*sin(atan(vP.y,vP.x)*2.0+log(r+0.02)*7.0);
          a=exp(-r*r*90.0)*0.9+exp(-r*5.0)*0.28*arms;
        }
        gl_FragColor=vec4(vT*a*(1.0-smoothstep(0.7,1.0,r)),1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
  });
  const dirs = [], tints = [], pars = [];
  for (let i = 0; i < 70; i++) {
    dirs.push(...dirR());
    const t = R(); tints.push(...(t < 0.35 ? [0.65, 0.78, 1] : t < 0.7 ? [1, 0.95, 0.88] : [1, 0.72, 0.45]).map(v => v * (0.3 + Math.pow(R(), 3) * 1.4)));
    pars.push(1.2 + R() * 2.6, 0, 1, 0);
  }
  for (let i = 0; i < 60; i++) {
    dirs.push(...dirR());
    const t = R(); tints.push(...(t < 0.5 ? [1, 0.8, 0.6] : [0.7, 0.8, 1]).map(v => v * (0.10 + R() * 0.22)));
    pars.push(0.5 + R() * R() * 1.8, R() * TAU, 0.2 + R() * 0.6, 1);
  }
  const ig = new THREE.InstancedBufferGeometry();
  ig.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  ig.setIndex([0, 1, 2, 0, 2, 3]);
  ig.setAttribute('dir', new THREE.InstancedBufferAttribute(new Float32Array(dirs), 3));
  ig.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tints), 3));
  ig.setAttribute('par', new THREE.InstancedBufferAttribute(new Float32Array(pars), 4));
  ig.instanceCount = dirs.length / 3;
  const sm = new THREE.Mesh(ig, spr); sm.frustumCulled = false; scene.add(sm);
  GAL.deepScene = scene; GAL.deepMat = m; GAL.deepSprMat = spr;
  GAL.deepCam = new THREE.PerspectiveCamera(40, ASPECT, 1, 300);
}

function drawDeepSky(target, camera, gain) {
  const c = GAL.deepCam;
  c.position.set(0, 0, 0); c.quaternion.copy(camera.quaternion); c.fov = camera.fov; c.near = 1; c.far = 300; c.aspect = ASPECT;
  c.setViewOffset(JITTER.w, JITTER.h, JITTER.x, JITTER.y, JITTER.w, JITTER.h);
  c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  GAL.deepMat.uniforms.uGain.value = gain; GAL.deepSprMat.uniforms.uGain.value = gain;
  renderer.setRenderTarget(target);
  renderer.render(GAL.deepScene, c);
}

// Draw the galaxy as seen by `camera` (galaxy coordinates).
function drawGalaxy(target, camera, t, opts = {}) {
  const q = galQuat(t);
  GAL.group.quaternion.copy(q);
  const inv = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q.clone().invert()));
  const starW = GAL_STAR_LOCAL.clone().applyQuaternion(q);
  const dStar = camera.position.distanceTo(starW);
  // the camera's exposure closes down as we leave the open galaxy
  const dim = lerp(0.34, 1.0, smooth(Math.log(0.05), Math.log(14), Math.log(Math.max(dStar, 1e-4))));
  const gain = (opts.gain ?? 1) * dim;
  const camLocal = camera.position.clone().applyQuaternion(q.clone().invert());

  if (!opts.noSky) drawDeepSky(target, camera, (opts.skyGain ?? 1) * lerp(0.75, 1, dim));

  const u = GAL.glowMat.uniforms;
  setRayUniforms(u, camera); u.uRot.value.copy(inv); u.uGain.value = gain * 1.0;
  fsMesh.material = GAL.glowMat;
  renderer.setRenderTarget(target); renderer.render(fsScene, FS_CAM);

  GAL.starMat.uniforms.uCamLocal.value.copy(camLocal);
  GAL.starMat.uniforms.uGain.value = gain * 0.92 * (opts.starGain ?? 1);
  GAL.hiiMat.uniforms.uGain.value = gain * 0.8 * Math.min(1, (opts.starGain ?? 1) * 4);
  renderer.setRenderTarget(target);
  renderer.render(GAL.scene, camera);

  const n = GAL.nebMat.uniforms;
  const nebW = GAL.nebC.clone().applyQuaternion(q);
  if (camera.position.distanceTo(nebW) < 130) {
    setRayUniforms(n, camera); n.uRot.value.copy(inv); n.uTime.value = galSpin(t) * -36; n.uGain.value = (opts.gain ?? 1) * lerp(0.16, 1.0, smooth(Math.log(0.05), Math.log(2.5), Math.log(Math.max(dStar, 1e-4))));
    fsPass(GAL.nebMat, GAL.nebRT, false);
    fsMesh.material = GAL.nebComp;
    renderer.setRenderTarget(target); renderer.render(fsScene, FS_CAM);
  }
}

W.galaxy = { build: () => buildGalaxy() };
