/* =====================================================================
   FX: glows, light pools, smoke, flames, particles, energy ribbons.
   All motion is a pure function of uTime (no simulation state).
   ===================================================================== */
const QUAD_POS = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
const QUAD_IDX = [0, 1, 2, 0, 2, 3];
function instQuad(n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(QUAD_POS, 3));
  g.setIndex(QUAD_IDX);
  for (const [name, size] of Object.entries(attrs)) {
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  }
  g.instanceCount = n;
  return g;
}
function fxMesh(g, mat, order = 10) {
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; return m;
}

/* soft light sprites. flat=true lays them on the ground as light pools.
   kind: 0 steady, 1 flicker, 2 camera flash, 3 beacon blink, 4 hard point */
class Glows {
  constructor(world, cap, { flat = false, order = 20, depthTest = true } = {}) {
    this.cap = cap; this.n = 0;
    this.g = instQuad(cap, { iPos: 3, iSize: 1, iCol: 3, iPar: 4 });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: world.U.uTime, uPix: { value: 0.001 } }, transparent: true, depthWrite: false, depthTest,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: /* glsl */`
        attribute vec3 iPos; attribute float iSize; attribute vec3 iCol; attribute vec4 iPar;
        uniform float uTime, uPix; varying vec2 vQ; varying vec3 vC; varying float vK; ${GLSL_NOISE}
        void main(){
          vQ=position.xy; float kind=iPar.w; float amp=1.; float sz=iSize;
          if(kind==1.){ amp=1.+iPar.y*(vn(vec2(uTime*iPar.x, iPar.z*17.))-.5)*2.; }
          else if(kind==2.){ float T=iPar.x; float c=floor(uTime/T+iPar.z); float a=fract(uTime/T+iPar.z)*T;
              float go=step(h21(vec2(c,iPar.z*91.)), iPar.y); amp=go*exp(-a*16.)*step(0.,a); }
          else if(kind==3.){ amp=smoothstep(.75,1.,sin(uTime*iPar.x+iPar.z*6.28)); }
          vC=iCol*amp; vK=kind;
          ${flat ? `vec4 wp=modelMatrix*vec4(iPos+vec3(position.x*sz,0.,position.y*sz),1.);
          gl_Position=projectionMatrix*viewMatrix*wp;` : `
          vec4 mv=modelViewMatrix*vec4(iPos,1.);
          float d=length(mv.xyz); float mins=d*uPix*1.3;
          if(sz<mins){ vC*=pow(sz/max(mins,1e-5),1.4); sz=mins; }
          mv.xyz += -normalize(mv.xyz)*min(sz*.55, d*.5);
          float pull=1.-min(sz*.55,d*.5)/max(d,1e-4);
          mv.xy += position.xy*sz*max(pull,.35)*1.0;
          gl_Position=projectionMatrix*mv;`}
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying float vK;
        void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard;
          float a;
          ${flat ? 'a=pow(1.-r2,2.2);' : `a=exp(-r2*7.)*.55 + exp(-r2*48.)*1.0; a*=1.-r2;
          if(vK==4.) a=exp(-r2*9.)*1.2*(1.-r2);`}
          gl_FragColor=vec4(vC*a,1.); }`
    });
    this.mesh = fxMesh(this.g, this.mat, order);
    this.g.instanceCount = 0;
    world.fx.add(this.mesh);
    world.glowSets.push(this);
  }
  add(x, y, z, size, color, mult = 1, kind = 0, p0 = 0, p1 = 0, phase = 0) {
    const i = this.n++; if (i >= this.cap) { this.n = this.cap; return -1; }
    const A = this.g.attributes; const c = (color && color.isColor) ? color : new THREE.Color(color);
    A.iPos.setXYZ(i, x, y, z); A.iSize.setX(i, size); A.iCol.setXYZ(i, c.r * mult, c.g * mult, c.b * mult);
    A.iPar.setXYZW(i, p0, p1, phase, kind);
    this.g.instanceCount = this.n; return i;
  }
  pos(i, x, y, z) { this.g.attributes.iPos.setXYZ(i, x, y, z); }
  size(i, s) { this.g.attributes.iSize.setX(i, s); }
  color(i, r, g, b) { this.g.attributes.iCol.setXYZ(i, r, g, b); }
  touch(col = false, sz = false) { this.g.attributes.iPos.needsUpdate = true; if (col) this.g.attributes.iCol.needsUpdate = true; if (sz) this.g.attributes.iSize.needsUpdate = true; }
}

/* chimney smoke, steam, dust and mist puffs */
class Smoke {
  constructor(world, cap, { lit = 0xffffff, shade = 0x444444, order = 12, additive = false } = {}) {
    this.cap = cap; this.n = 0;
    this.g = instQuad(cap, { iPos: 3, iVel: 3, iLife: 4, iCol: 4 });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: world.U.uTime, uLit: { value: new THREE.Color(lit) }, uShade: { value: new THREE.Color(shade) }, uWind: { value: new THREE.Vector3(0.5, 0, 0.12) }, uSunV: { value: new THREE.Vector3(0.5, 0.6, 0.4) } },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */`
        attribute vec3 iPos, iVel; attribute vec4 iLife, iCol; uniform float uTime; uniform vec3 uWind;
        varying vec2 vQ; varying float vA, vSeed, vAge; varying vec3 vC;
        void main(){
          float life=iLife.x; float k=fract(uTime/life+iLife.y); float age=k*life;
          float cyc=floor(uTime/life+iLife.y); vSeed=fract(cyc*.137+iLife.y*7.31);
          vec3 p=iPos+iVel*age + uWind*age*age*.22 + vec3(sin(age*1.3+vSeed*9.),sin(age*.9+vSeed*5.)*.35,cos(age*1.1+vSeed*7.))*(.12+age*.09)*iLife.w*.4;
          float sz=mix(iLife.z,iLife.w,pow(k,.65));
          vA=iCol.a*smoothstep(0.,.1,k)*(1.-smoothstep(.45,1.,k)); vC=iCol.rgb; vQ=position.xy; vAge=k;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float rot=vSeed*6.28+age*.25*(vSeed-.5); float c=cos(rot), s=sin(rot);
          mv.xy+=mat2(c,s,-s,c)*position.xy*sz;
          vA*=smoothstep(.3, 2.5+sz, -mv.z);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uLit, uShade, uSunV; varying vec2 vQ; varying float vA, vSeed, vAge; varying vec3 vC; ${GLSL_NOISE}
        void main(){
          float r=length(vQ); if(r>1.) discard;
          float n=fbm2l(vQ*2.4+vSeed*31.+vec2(0.,vAge*1.6));
          float a=smoothstep(1.,.25,r+(.5-n)*.85)*vA;
          if(a<.003) discard;
          float lt=clamp(.5+dot(vQ, normalize(uSunV.xy+1e-4))*.5 + (n-.45)*.9,0.,1.);
          gl_FragColor=vec4(mix(uShade,uLit,lt)*vC, a);
        }`
    });
    this.mesh = fxMesh(this.g, this.mat, order); this.g.instanceCount = 0; world.fx.add(this.mesh);
  }
  puff(x, y, z, vx, vy, vz, life, phase, s0, s1, color = 0xffffff, alpha = 0.5) {
    const i = this.n++; if (i >= this.cap) { this.n = this.cap; return; }
    const A = this.g.attributes, c = new THREE.Color(color);
    A.iPos.setXYZ(i, x, y, z); A.iVel.setXYZ(i, vx, vy, vz); A.iLife.setXYZW(i, life, phase, s0, s1); A.iCol.setXYZW(i, c.r, c.g, c.b, alpha);
    this.g.instanceCount = this.n;
  }
  /* a continuous plume from one point */
  plume(rng, x, y, z, { count = 18, vel = [0, 2, 0], life = 6, s0 = 0.3, s1 = 2.2, color = 0xffffff, alpha = 0.45, jit = 0.15 } = {}) {
    const ph = rng.r();
    for (let i = 0; i < count; i++) {
      this.puff(x + rng.range(-jit, jit) * s0, y, z + rng.range(-jit, jit) * s0, vel[0] + rng.range(-jit, jit), vel[1] * rng.range(0.85, 1.15), vel[2] + rng.range(-jit, jit), life, ph + i / count, s0, s1 * rng.range(0.75, 1.25), color, alpha);
    }
  }
}

/* camera-facing (around Y) flames */
class Flames {
  constructor(world, cap) {
    this.n = 0; this.cap = cap;
    this.g = instQuad(cap, { iPos: 3, iDim: 4 });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: world.U.uTime, uGain: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec3 iPos; attribute vec4 iDim; varying vec2 vQ; varying float vSeed, vI;
        void main(){ vQ=vec2(position.x, position.y*.5+.5); vSeed=iDim.z; vI=iDim.w;
          vec3 wp=(modelMatrix*vec4(iPos,1.)).xyz; vec3 toCam=cameraPosition-wp; vec3 right=normalize(cross(vec3(0,1,0), toCam));
          vec3 p=wp+right*position.x*iDim.x*.5+vec3(0.,vQ.y*iDim.y,0.)+normalize(toCam)*iDim.x*.2;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`
        uniform float uTime, uGain; varying vec2 vQ; varying float vSeed, vI; ${GLSL_NOISE}
        void main(){
          float y=vQ.y; float t=uTime*2.4+vSeed*20.;
          float n=fbm2l(vec2(vQ.x*2.4+vSeed*9., y*2.7-t*1.15)); float n2=vn(vec2(vQ.x*5.+vSeed, y*6.-t*2.6));
          float wob=(n-.45)*.95*y + (n2-.5)*.3*y;
          float w=(1.-y)*(.35+.9*smoothstep(0.,.22,y));
          float d=abs(vQ.x+wob)/max(w,.001);
          float f=smoothstep(1.,.15,d+(n2-.5)*.75*y)*smoothstep(0.,.05,y)*(1.-smoothstep(.68,1.,y+(.5-n)*.45));
          if(f<.004) discard;
          float core=smoothstep(.62,0.,d)*smoothstep(.62,.05,y);
          vec3 c=mix(vec3(1.0,.13,.01), vec3(1.,.47,.04), smoothstep(.15,.85,f*(1.-y*.55)));
          c=mix(c, vec3(1.,.83,.42), core*.85);
          gl_FragColor=vec4(c*f*vI*uGain*(1.1+core*1.4),1.); }`
    });
    this.mesh = fxMesh(this.g, this.mat, 18); this.g.instanceCount = 0; world.fx.add(this.mesh);
  }
  add(x, y, z, w, h, seed, inten = 1.6) {
    const i = this.n++; if (i >= this.cap) { this.n = this.cap; return -1; }
    this.g.attributes.iPos.setXYZ(i, x, y, z); this.g.attributes.iDim.setXYZW(i, w, h, seed, inten); this.g.instanceCount = this.n; return i;
  }
  pos(i, x, y, z) { this.g.attributes.iPos.setXYZ(i, x, y, z); this.g.attributes.iPos.needsUpdate = true; }
}

/* generic GPU particles: sparks, fireflies, motes, data streams */
function particles(world, rng, count, init, vert, { frag = null, order = 22, blending = THREE.AdditiveBlending, uniforms = {} } = {}) {
  const g = instQuad(count, { a0: 4, a1: 4, a2: 4 });
  const A = g.attributes;
  for (let i = 0; i < count; i++) {
    const r = init(i, rng);
    A.a0.setXYZW(i, ...r[0]); A.a1.setXYZW(i, ...r[1]); A.a2.setXYZW(i, ...r[2]);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: world.U.uTime, uPix: { value: 0.001 }, ...uniforms }, transparent: true, depthWrite: false, blending,
    vertexShader: /* glsl */`
      attribute vec4 a0, a1, a2; uniform float uTime, uPix; varying vec2 vQ; varying vec4 vC; ${GLSL_NOISE}
      void main(){
        vec3 pos=vec3(0.); float size=.1; vec4 col=vec4(1.); vec2 stretch=vec2(1.);
        ${vert}
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        float mins=length(mv.xyz)*uPix*1.1; if(size<mins){ col.rgb*=pow(size/max(mins,1e-5),1.3); size=mins; }
        mv.xy+=position.xy*size*stretch; vQ=position.xy; vC=col; gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: frag || /* glsl */`
      varying vec2 vQ; varying vec4 vC;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float a=(exp(-r2*4.5)-.011)*vC.a; gl_FragColor=vec4(vC.rgb*a, ${blending === THREE.AdditiveBlending ? '1.' : 'a'}); }`
  });
  if (!world.pixUniforms) world.pixUniforms = [];
  world.pixUniforms.push(mat.uniforms.uPix);
  const mesh = fxMesh(g, mat, order); world.fx.add(mesh); return mesh;
}

/* additive tube/ribbon with travelling energy pulses.
   style: 0 conduit pulses, 1 hard-light bridge, 2 data stream dashes, 3 soft beam */
function energyMat(world, color, { style = 0, speed = 6, gain = 1, freq = 0.22, opacity = 1, side = THREE.DoubleSide } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: world.U.uTime, uCol: { value: new THREE.Color(color) }, uSpeed: { value: speed }, uGain: { value: gain }, uFreq: { value: freq }, uOp: { value: opacity } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side,
    vertexShader: /* glsl */`
      attribute vec4 aData; varying vec2 vU; varying vec3 vN, vV; varying vec3 vP;
      void main(){ vU=aData.xy; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=-mv.xyz; vP=position; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uSpeed, uGain, uFreq, uOp; uniform vec3 uCol; varying vec2 vU; varying vec3 vN, vV, vP; ${GLSL_NOISE}
      void main(){
        float ndv=abs(dot(normalize(vN), normalize(vV)));
        float along=vU.y; float a=0.; vec3 c=uCol;
        ${[
    `float p=pow(fract(along*uFreq-uTime*uSpeed*uFreq),5.); float core=pow(ndv,1.6); a=(.16+1.7*p)*core + .12*(1.-ndv); c=mix(uCol, vec3(1.), p*core*.65);`,
    `float rim=pow(1.-ndv,1.6); vec2 h=vec2(vU.x*2.6, along*1.5-uTime*1.3); vec2 r=vec2(1.,1.732); vec2 g1=mod(h,r)-r*.5, g2=mod(h-r*.5,r)-r*.5; vec2 g=dot(g1,g1)<dot(g2,g2)?g1:g2; g=abs(g); float hx=smoothstep(.40,.5,max(dot(g,normalize(r)),g.x)); float sw=pow(fract(along*.07-uTime*.55),10.); a=.07+rim*.55+hx*.28+sw*.9; c=mix(uCol,vec3(1.),sw*.5+rim*.15);`,
    `float d=floor(along*uFreq*14.); float seg=fract(along*uFreq*14.-uTime*uSpeed); float on=step(.5,h11(d-floor(uTime*uSpeed)*0.+floor(vU.x*3.)*17.)); float p=pow(fract(along*uFreq-uTime*uSpeed*uFreq*1.3),3.); a=(on*step(seg,.6)*.55+p*.9)*(.35+.65*pow(ndv,1.2));`,
    `float p=.75+.25*vn(vec2(along*uFreq*5.-uTime*uSpeed, vU.x*3.)); a=pow(ndv,2.4)*p*.8; `
  ][style]}
        gl_FragColor=vec4(c*a*uGain*uOp,1.);
      }`
  });
}
function energyTube(world, points, radius, color, opt = {}) {
  const b = new MB(); b.tube(points, radius, opt.seg ?? 8);
  const mesh = new THREE.Mesh(b.geo(), energyMat(world, color, opt));
  mesh.renderOrder = opt.order ?? 15; mesh.frustumCulled = false; world.fx.add(mesh); return mesh;
}

/* flat/curved holographic panel with abstract glyph-like geometry (no real text) */
function holoMat(world, color, { kind = 0, gain = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: world.U.uTime, uCol: { value: new THREE.Color(color) }, uGain: { value: gain } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vU; varying vec3 vN, vV, vP; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=-mv.xyz; vP=position; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uGain; uniform vec3 uCol; varying vec2 vU; varying vec3 vN, vV, vP; ${GLSL_NOISE}
      void main(){
        float ndv=abs(dot(normalize(vN),normalize(vV))); float scan=.72+.28*sin(vP.y*38.-uTime*9.);
        float flick=.9+.1*vn(vec2(uTime*13.,vP.x));
        float a=0.;
        ${[
    `a=.05+pow(1.-ndv,2.)*.55; vec2 g=vU*vec2(24.,12.); vec2 f=abs(fract(g)-.5); a+=smoothstep(.43,.5,max(f.x,f.y))*.22;`,
    `vec2 p=vU-.5; float r=length(p)*2.; float an=atan(p.y,p.x); float rg=smoothstep(.02,.0,abs(fract(r*4.-uTime*.25)-.5)-.44); float sp=step(.55,h11(floor(an*9.+uTime*(floor(r*4.)-1.5))+floor(r*4.)*13.)); a=rg*sp*step(r,1.)*.9 + smoothstep(.012,0.,abs(r-.98))*.9 + smoothstep(.008,0.,abs(fract(an*18./6.2832+uTime*.15)-.5)-.47)*step(.7,r)*step(r,.9)*.5;`,
    `vec2 g=vU*vec2(10.,16.); vec2 c=floor(g); vec2 f=fract(g); float row=h11(c.y*3.1+floor(uTime*.7)); float bar=step(f.y,.55)*step(.18,f.y)*step(c.x, floor(row*10.))*step(.22,h21(c+floor(uTime*1.7)))*step(.12,f.x); float frame=max(step(abs(vU.x-.5),.5)*step(.488,abs(vU.y-.5)), step(.492,abs(vU.x-.5))); a=bar*.55+frame*.6+.045;`
  ][kind]}
        gl_FragColor=vec4(uCol*a*scan*flick*uGain,1.);
      }`
  });
}

/* ---------- arc-length parametrised paths for traffic and crowds ---------- */
class Lane {
  constructor(points, closed = false, { tension = 'centripetal', n = null } = {}) {
    const P = points.map((p) => (p.isVector3 ? p : V3(...p)));
    const curve = new THREE.CatmullRomCurve3(P, closed, tension);
    const len = curve.getLength();
    const N = n || Math.max(64, Math.ceil(len * 3));
    this.pts = curve.getSpacedPoints(N); this.len = len; this.N = N; this.closed = closed; this.curve = curve;
  }
  at(s, out) {
    let u = this.closed ? mod(s, this.len) / this.len : clamp(s / this.len, 0, 1);
    const f = u * this.N; let i = Math.floor(f); if (i >= this.N) i = this.N - 1; const k = f - i;
    return out.copy(this.pts[i]).lerp(this.pts[i + 1], k);
  }
  /* position plus heading; returns yaw, sets out and pitch */
  frame(s, out, look = 0.8) {
    this.at(s, out);
    const a = this.at(s - look * 0.5, Lane._a), b = this.at(s + look * 0.5, Lane._b);
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    if (this.closed === false && Math.abs(dx) + Math.abs(dz) < 1e-5) { dx = 0; dz = 1; }
    Lane.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    return Math.atan2(dx, dz);
  }
}
Lane._a = new THREE.Vector3(); Lane._b = new THREE.Vector3(); Lane.pitch = 0;
