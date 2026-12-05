/* =====================================================================
   Flames, dust, the first book, loose pages and the last page
   ===================================================================== */
function quadGeometry() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
let flameGroup;
function buildFlames() {
  flameGroup = new THREE.Group();
  const n = candles.length, rnd = rand(61);
  const aPos = new Float32Array(n * 3), aP = new Float32Array(n * 3);
  candles.forEach((c, i) => { aPos.set([c.p.x, c.p.y, c.p.z], i * 3); aP.set([c.h, rnd(), c.I], i * 3); });
  const mk = () => {
    const g = quadGeometry();
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 3));
    g.instanceCount = n;
    return g;
  };
  const COMMON = /* glsl */`
    attribute vec3 aPos; attribute vec3 aP;
    uniform float uTime, uWind;
    float gustAt(vec3 b, float s){ return uWind*(0.62 + 0.30*sin(uTime*4.7 + b.z*0.85 + s*6.28) + 0.22*sin(uTime*12.1 + s*21.0 + b.x)); }
    float flick(float s){ return 1.0 + 0.13*sin(uTime*13.7 + s*40.0)*sin(uTime*8.3 + s*17.0) + 0.05*sin(uTime*23.0 + s*71.0); }`;
  const flame = new THREE.Mesh(mk(), mat({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`${COMMON}
      varying vec2 vQ; varying float vF;
      void main(){
        float gust = gustAt(aPos, aP.y);
        vec3 toC = cameraPosition - aPos;
        vec3 right = normalize(cross(vec3(0.0,1.0,0.0), toC) + vec3(1e-5,0.0,0.0));
        float fl = flick(aP.y) + gust*0.28*sin(uTime*29.0 + aP.y*90.0);
        float h = aP.x*1.18*fl*(1.0 - gust*0.28);
        float w = aP.x*0.50*(1.0 + gust*0.2);
        vec3 lean = vec3(0.55*sin(aPos.z*0.41 + uTime*2.3 + aP.y*3.0) - 0.30*sign(aPos.x), 0.0, -0.95 + 0.35*sin(uTime*3.7 + aPos.x))*gust;
        float y = position.y;
        vec3 p = aPos + right*position.x*w*(1.0 + 0.0*y) + vec3(0.0,1.0,0.0)*(y*h - h*0.07) + lean*y*y*h*1.15;
        p.x += sin(uTime*9.0 + aP.y*31.0 + y*3.0)*0.006*y*(1.0 + gust*4.0);
        vQ = vec2(position.x*2.0, y); vF = fl*(0.7 + 0.3*aP.z);
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      layout(location=0) out highp vec4 outColor; varying vec2 vQ; varying float vF;
      void main(){
        float y = vQ.y;
        float wd = max(sqrt(max(y,0.0))*(1.0 - y)*2.35, 0.001);
        float dx = abs(vQ.x)/wd;
        float body = smoothstep(1.15, 0.45, dx)*smoothstep(0.0, 0.08, y)*smoothstep(1.0, 0.72, y);
        float core = smoothstep(0.85, 0.0, dx)*smoothstep(0.10, 0.28, y)*smoothstep(0.80, 0.35, y);
        vec3 col = vec3(1.0,0.38,0.055)*5.0*body + vec3(1.0,0.80,0.46)*11.0*core;
        col += vec3(0.12,0.24,1.0)*1.4*smoothstep(0.2,0.02,y)*smoothstep(1.0,0.4,dx)*smoothstep(0.0,0.05,y);
        outColor = vec4(col*vF, 1.0);
      }`,
  }));
  flame.frustumCulled = false; flame.renderOrder = 20;
  const halo = new THREE.Mesh(mk(), mat({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`${COMMON}
      varying vec2 vQ; varying float vF;
      void main(){
        vec4 mv = viewMatrix*vec4(aPos + vec3(0.0, aP.x*0.45, 0.0), 1.0);
        float s = 0.30 + aP.x*1.5;
        mv.xy += vec2(position.x, position.y - 0.5)*s;
        mv.z += 0.12;
        vQ = vec2(position.x*2.0, position.y*2.0 - 1.0); vF = flick(aP.y)*aP.z;
        vF *= smoothstep(0.5, 2.5, -mv.z);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `layout(location=0) out highp vec4 outColor; varying vec2 vQ; varying float vF; void main(){ float r2 = dot(vQ,vQ); if (r2 > 1.0) discard; float a = exp(-r2*7.0) - exp(-7.0); outColor = vec4(vec3(1.0,0.46,0.12)*a*0.24*vF, 1.0); }`,
  }));
  halo.frustumCulled = false; halo.renderOrder = 19;
  flameGroup.add(halo, flame);
  scene.add(flameGroup);
}

/* ---------- dust turning in the moonlight ---------- */
let motes;
function buildMotes() {
  const rnd = rand(8181);
  const pos = [], seed = [];
  while (pos.length < 14000 * 3) {
    const zc = 28 - 8 * Math.floor(rnd() * 15), u = (rnd() - 0.5) * 3.2, y = 16.2 + rnd() * 5.5;
    const s = rnd() * 22;
    const p = V3(-9.2, y, zc + u).addScaledVector(MOON, -s);
    if (p.y < 0.2 || p.x > 8.6) continue;
    pos.push(p.x + (rnd() - 0.5) * 0.3, p.y + (rnd() - 0.5) * 0.3, p.z + (rnd() - 0.5) * 0.3); seed.push(rnd());
  }
  while (pos.length < 21000 * 3) {
    const az = rnd() * TAU, lat = 0.2 + rnd() * 1.3;
    const p = domeP(lat, az).addScaledVector(MOON, -rnd() * 42);
    if (p.y < 0.2 || Math.hypot(p.x, p.z - ROT.z) > 22) continue;
    pos.push(p.x, p.y, p.z); seed.push(rnd());
  }
  while (pos.length < 30000 * 3) {
    pos.push((rnd() - 0.5) * 15, 0.3 + rnd() * rnd() * 11, 30 - rnd() * 128); seed.push(rnd());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  motes = new THREE.Points(g, mat({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uFov: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uPx, uFov, uWind;
      varying vec3 vC;
      ${GLSL_MOON}
      ${GLSL_LIGHT}
      void main(){
        float s = aSeed*61.0;
        vec3 p = position + vec3(sin(uTime*0.21 + s) + 0.4*sin(uTime*0.53 + s*2.3), 0.7*sin(uTime*0.17 + s*1.7) + 0.3*sin(uTime*0.41 + s*3.1), cos(uTime*0.19 + s*1.3) + 0.4*cos(uTime*0.47 + s*0.7))*0.17;
        p += vec3(sin(uTime*2.1 + p.z*0.6 + s), cos(uTime*1.7 + p.x*0.8 + s), sin(uTime*1.4 + p.y*0.9))*uWind*0.55;
        float d = distance(p, uCam);
        float m = moonMask(p);
        vec3 Ld; float dn; vec3 irr = candleField(p, Ld, dn);
        float tw = 0.55 + 0.75*pow(0.5 + 0.5*sin(uTime*(0.9 + aSeed*1.7) + s), 3.0);
        vC = (MOONCOL*m*1.15 + irr*0.075*step(0.6, aSeed))*tw;
        vC *= smoothstep(0.35, 1.4, d)*exp(-d*0.022);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
        float px = (0.0055 + 0.012*pow(aSeed, 5.0))*uPx*uFov/d;
        vC *= min(px/1.6, 1.0);
        gl_PointSize = clamp(px, 1.6, 9.0*uPx/1080.0);
        if (dot(vC, vec3(1.0)) < 0.004) { gl_PointSize = 0.0; gl_Position = vec4(2.0,2.0,2.0,1.0); }
      }`,
    fragmentShader: `layout(location=0) out highp vec4 outColor; varying vec3 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.02, dot(c,c)); outColor = vec4(vC*a, 1.0); }`,
  }));
  motes.frustumCulled = false; motes.renderOrder = 15;
  scene.add(motes);
}

/* ---------- the first book, close enough to read its gilding ---------- */
const hero = { group: new THREE.Group(), pivots: [], pagePivots: [], leaves: [] };
function heroMaterial(kind, texs) {
  return mat({
    side: THREE.DoubleSide,
    uniforms: { uKind: { value: kind }, uCover: { value: texs.cover }, uSpineT: { value: texs.spine }, uKey: { value: V3(0, 2, 0) } },
    vertexShader: `varying vec3 vP, vN, vO, vON; varying vec2 vUv; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; vN = normalize(transpose(inverse(mat3(modelMatrix)))*normal); vO = position; vON = normal; vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
    layout(location=0) out highp vec4 outColor;
    varying vec3 vP, vN, vO, vON; varying vec2 vUv;
    uniform int uKind; uniform sampler2D uCover, uSpineT; uniform vec3 uKey;
    ${GLSL_NOISE}
    ${GLSL_MOON}
    ${GLSL_LIGHT}
    const vec3 GOLD = vec3(1.0,0.66,0.23);
    const float HW = ${f(HERO_SIZE.w)}, HH = ${f(HERO_SIZE.h)};
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 N = normalize(vN); if (dot(N,V) < 0.0) N = -N;
      vec3 alb = vec3(0.15,0.016,0.010); float rough = 0.36, metal = 0.0; float gilt = 0.0; float trans = 0.0;
      float gr = texture(uNoise, vO.xz*6.5 + vO.y*3.0).b, gr2 = texture(uNoise, vO.xz*1.6).r, gr3 = texture(uNoise, vO.xz*14.0).g;
      if (uKind == 0 || uKind == 1) {
        alb *= 0.62 + 0.55*gr + 0.55*(gr2 - 0.5);
        vec3 bump = vec3(texture(uNoise, vO.xz*9.0).g - 0.5, 0.0, texture(uNoise, vO.xz*9.0 + 0.4).g - 0.5);
        N = normalize(N + bump*0.30);
      }
      if (uKind == 0) {
        bool outer = vON.y < -0.5;
        if (outer) {
          vec2 uv = vec2(vO.x/HW, vO.z/HH + 0.5);
          gilt = texture(uCover, uv).r;
        } else if (vON.y > 0.5) {
          float m = texture(uNoise, vO.xz*3.1 + texture(uNoise, vO.xz*1.3).r*0.8).a;
          float turn = step(vO.x, HW - 0.022)*step(abs(vO.z), HH*0.5 - 0.022);
          alb = mix(alb, mix(vec3(0.19,0.05,0.025), vec3(0.34,0.23,0.09), smoothstep(0.35,0.75,m)), turn);
          gilt = smoothstep(0.0022, 0.0008, abs(max(vO.x - (HW - 0.016), abs(vO.z) - (HH*0.5 - 0.016))));
        }
        float wear = smoothstep(0.016, 0.0, min(HW - vO.x, HH*0.5 - abs(vO.z)))*smoothstep(0.35, 0.75, gr3);
        alb = mix(alb, vec3(0.34,0.17,0.07), wear*0.8);
      } else if (uKind == 1) {
        gilt = texture(uSpineT, vec2(clamp(vUv.x, 0.0, 1.0), vUv.y)).r;
      } else if (uKind == 2) {
        alb = vec3(0.66,0.54,0.33)*(0.85 + 0.3*gr);
        if (abs(vON.y) < 0.5) {
          float s = vO.y*1500.0;
          alb *= 0.72 + 0.28*mix(0.5, 0.5 + 0.5*sin(s), clamp(1.0 - fwidth(s)*0.5, 0.0, 1.0));
          gilt = 0.62*smoothstep(0.25, 0.8, gr2 + 0.25);
        } else alb *= 0.55 + 0.45*smoothstep(0.0, 0.1, abs(vO.x));
        rough = 0.75;
      } else if (uKind == 3) {
        alb = vec3(0.70,0.58,0.37)*(0.86 + 0.28*texture(uNoise, vUv*2.3).g)*(0.62 + 0.38*smoothstep(0.0, 0.35, vUv.x));
        float edge = min(1.0 - vUv.x, min(vUv.y, 1.0 - vUv.y));
        alb *= 0.8 + 0.2*smoothstep(0.0, 0.05, edge);
        rough = 0.82; trans = 1.0;
      } else if (uKind == 4) {
        gilt = 1.0; rough = 0.3;
      }
      gilt = clamp(gilt, 0.0, 1.0);
      alb = mix(alb, GOLD*(0.80 + 0.3*gr3), gilt); metal = gilt; rough = mix(rough, 0.19 + 0.18*gr3, gilt);
      vec3 col = shadeInterior(vP, N, V, alb, rough, metal, 1.0);
      /* a candle that only this book sees */
      vec3 L = uKey - vP; float d2 = dot(L,L); L = normalize(L);
      vec3 H = normalize(L+V);
      vec3 F0 = mix(vec3(0.04), alb, metal);
      float key = 0.85/(0.45 + d2);
      col += CANDLE*key*(alb*(1.0-metal)*max(dot(N,L),0.0)*1.15 + fresnel(F0,V,H)*ggxSpec(N,V,L,rough)*0.9);
      col += alb*vec3(0.020,0.016,0.018);
      /* gold leaf catches the whole room */
      vec3 Rf = reflect(-V, N);
      float env = pow(max(0.0, sin(Rf.x*5.0 + Rf.y*3.0)*sin(Rf.z*4.0 - Rf.y*6.0)), 4.0);
      col += F0*metal*(vec3(1.0,0.55,0.2)*env*1.1 + vec3(0.10,0.06,0.03));
      col += MOONCOL*pow(1.0 - max(dot(N,V),0.0), 3.0)*0.016;
      col += CANDLE*(alb*(1.0-metal)*0.55 + F0*metal*0.30)*max(-N.y, 0.0);
      if (trans > 0.0) col += alb*CANDLE*max(dot(-N,L),0.0)*key*0.6;
      outColor = vec4(col, 1.0);
    }`,
  });
}
function buildHeroBook(texs) {
  const { h: H, w: W, t: TT } = HERO_SIZE;
  const h = TT / 2, cth = 0.0125;
  const mCover = heroMaterial(0, texs), mSpine = heroMaterial(1, texs), mBlock = heroMaterial(2, texs), mLeaf = heroMaterial(3, texs), mBrass = heroMaterial(4, texs);
  hero.mats = [mCover, mSpine, mBlock, mLeaf, mBrass];
  const coverGeo = new THREE.BoxGeometry(W, cth, H, 1, 1, 1); coverGeo.translate(W / 2, -cth / 2, 0);
  const block = new THREE.BoxGeometry(W * 0.935, h * 0.86, H * 0.945, 24, 3, 1); block.translate(W * 0.935 / 2, h * 0.43, 0);
  {
    const a = block.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), u = sat(x / (W * 0.935));
      const dome = 0.42 + 0.58 * Math.pow(sat(u * 4.0), 0.5) - 0.12 * Math.pow(u, 3);
      a.setY(i, y * dome);
      if (u > 0.99) a.setX(i, x - 0.012 * (y / (h * 0.86)) + 0.002 * Math.sin(y * 900));
    }
    block.computeVertexNormals();
  }
  const corner = new THREE.BufferGeometry();
  { const s = 0.052; corner.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -s, 0, 0, 0, 0, s], 3)); corner.setAttribute('normal', new THREE.Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0], 3)); corner.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); }
  for (const side of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(side * h, 0, 0);
    const mirror = new THREE.Group(); mirror.scale.x = side; pv.add(mirror);
    mirror.add(new THREE.Mesh(coverGeo, mCover));
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(corner, mBrass); c.position.set(W + 0.0015, -cth - 0.0012, sz * (H / 2 + 0.0015)); c.scale.z = -sz; mirror.add(c);
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), mBrass); stud.position.set(W - 0.025, -cth - 0.002, sz * (H / 2 - 0.025)); mirror.add(stud);
    }
    hero.group.add(pv); hero.pivots.push(pv);
    const pp = new THREE.Group(); pp.position.set(side * h, 0, 0);
    const pm = new THREE.Group(); pm.scale.x = side; pp.add(pm);
    pm.add(new THREE.Mesh(block, mBlock));
    hero.group.add(pp); hero.pagePivots.push(pp);
  }
  /* spine with raised bands */
  {
    const SA = 24, SZ = 160;
    const P = [], UV = [], I = [];
    const bands = [70, 250, 430, 658, 838, 1018].map((y) => (y / 1088 - 0.5) * H);
    for (let j = 0; j <= SZ; j++) {
      const z = (j / SZ - 0.5) * H;
      let rib = 0; for (const b of bands) rib = Math.max(rib, Math.exp(-Math.pow((z - b) / 0.0075, 2)));
      for (let i = 0; i <= SA; i++) {
        const phi = i / SA * PI;
        const r = h + cth + rib * 0.0085 * Math.sin(phi);
        P.push(Math.cos(phi) * r, -Math.sin(phi) * r * 0.46, z);
        UV.push(1 - i / SA, 1 - j / SZ);
      }
    }
    for (let j = 0; j < SZ; j++) for (let i = 0; i < SA; i++) { const a = j * (SA + 1) + i, b = a + 1, c = a + SA + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    hero.group.add(new THREE.Mesh(g, mSpine));
    for (const z of [-H / 2 + 0.006, H / 2 - 0.006]) {
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, TT * 0.92, 8), mBrass); hb.rotation.z = PI / 2; hb.position.set(0, 0.002, z); hero.group.add(hb);
    }
  }
  /* a fan of individual leaves */
  for (let i = 0; i < 22; i++) {
    const g = new THREE.PlaneGeometry(1, 1, 12, 1);
    const m = new THREE.Mesh(g, mLeaf); m.frustumCulled = false;
    m.userData = { fr: (i + 0.5) / 22, seed: (i * 0.618) % 1 };
    hero.group.add(m); hero.leaves.push(m);
  }
  hero.group.traverse((o) => { o.frustumCulled = false; });
  scene.add(hero.group);
}
function updateHero(t, camPos) {
  const S = heroState(t);
  hero.group.visible = S.visible;
  if (!S.visible) return;
  hero.group.position.copy(S.pos);
  hero.group.quaternion.copy(S.quat);
  const grow = 1.0 + 0.35 * smooth(16, 20, t);
  hero.group.scale.setScalar(grow);
  const { h: H, w: W, t: TT } = HERO_SIZE;
  const h = TT / 2;
  [-1, 1].forEach((side, i) => {
    hero.pivots[i].rotation.z = side * S.theta;
    hero.pagePivots[i].rotation.z = side * Math.max(S.thetaPage, S.theta + 0.03);
  });
  const a0 = Math.max(S.thetaPage, S.theta + 0.03) + 0.10, a1 = PI - a0;
  const openness = sat((a1 - a0) * 0.9);
  const flutter = (t > T.heroThump ? 1 : 0) * openness;
  for (const lf of hero.leaves) {
    const { fr, seed } = lf.userData;
    const g = lf.geometry.attributes.position;
    const rest = fr < 0.5 ? a0 + fr * 0.34 : a1 - (1 - fr) * 0.34;
    const flop = lf.userData.fr > 0.42 && lf.userData.fr < 0.56 ? 1 : 0;
    const spread = Math.max(smooth(T.heroAir, T.heroAir + 0.35, t), flop * (1 - smooth(12.2, 12.5, t)));
    const base = lerp(rest, lerp(a0, a1, fr), spread) + flutter * (0.35 + 0.65 * spread) * (0.22 * Math.sin(t * 23 + fr * 15 + seed * 9) + 0.10 * Math.sin(t * 37 + seed * 31));
    const curl = (fr - 0.5) * 1.5 * openness * (0.25 + 0.75 * spread) + flutter * 0.35 * spread * Math.sin(t * 19 + fr * 21);
    const x0 = h * (0.5 - fr) * 1.5, y0 = h * 0.42;
    let px = x0, py = y0; const SEG = 12, len = W * (0.90 + 0.02 * seed);
    for (let s = 0; s <= SEG; s++) {
      const u = s / SEG;
      const ang = base + curl * u * u;
      if (s > 0) { px += Math.cos(ang) * len / SEG; py += Math.sin(ang) * len / SEG; }
      const wav = flutter * 0.004 * Math.sin(u * 7 + t * 31 + seed * 20) * u;
      g.setXYZ(s, px, py + wav, -H * 0.462);
      g.setXYZ(s + SEG + 1, px, py - wav, H * 0.462);
    }
    g.needsUpdate = true;
    lf.geometry.computeVertexNormals();
  }
  const toCam = camPos.clone().sub(S.pos).normalize();
  const key = S.pos.clone().addScaledVector(toCam, 0.62).add(V3(-0.2, 0.30, 0.35));
  for (const m of hero.mats) m.uniforms.uKey.value.copy(key);
}

/* ---------- loose pages ---------- */
let loose;
function buildLoosePages() {
  const rnd = rand(24601);
  const A = [], B = [];
  const add = (type, x, y, z, t0) => { A.push(x, y, z, t0); B.push(type, rnd(), rnd(), rnd()); };
  /* shaken loose indoors as the books wake */
  const v = V3();
  for (let i = 0; i < 2600; i++) {
    const t0 = i < 40 ? 13.1 + rnd() * 1.8 : 15 + Math.pow(rnd(), 0.9) * 19.5;
    guideAt(t0 + 0.4 + rnd() * 3.5, v);
    const x = clamp(v.x + (rnd() - 0.5) * 11, -7.4, 7.4), y = clamp(v.y + (rnd() - 0.5) * 7, 1.2, 14), z = v.z + (rnd() - 0.5) * 12;
    add(0, x, y, z, t0);
  }
  for (let i = 0; i < 500; i++) add(4, rnd(), rnd(), rnd(), 35);      /* caught in the vortex */
  for (let i = 0; i < 7000; i++) add(1, rnd(), rnd(), rnd(), 42);     /* the whale's wake */
  for (let i = 0; i < 17000; i++) add(2, rnd(), rnd(), rnd(), 53.5);  /* the blizzard */
  for (let i = 0; i < 340; i++) {                                      /* drifting down into the silent library */
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 17;
    add(3, Math.cos(a) * r, 3 + rnd() * 46, ROT.z + Math.sin(a) * r, 54);
  }
  for (let i = 0; i < 260; i++) {                                      /* already fallen */
    const a = rnd() * TAU, r = 1.6 + Math.sqrt(rnd()) * 19;
    const x = Math.cos(a) * r, z = ROT.z + Math.sin(a) * r;
    if (Math.hypot(x - LAND.x, z - LAND.z) < 1.5) continue;
    add(5, x, 0.016 + rnd() * 0.01, z, 54);
  }
  const base = new THREE.PlaneGeometry(1, 1.34, 4, 5);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); g.setIndex(base.index);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  g.instanceCount = A.length / 4;
  loose = new THREE.Mesh(g, mat({
    side: THREE.DoubleSide,
    uniforms: { uWhale: uWhaleM, uImpact: { value: WH.hit.clone() }, uAhead: { value: WH.F.clone().negate() } },
    vertexShader: /* glsl */`
      attribute vec4 aA, aB;
      uniform float uTime; uniform vec3 uCam, uImpact, uAhead; uniform mat4 uWhale;
      varying vec3 vP, vN; varying vec2 vUv; flat varying vec2 vK;
      vec3 rot(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.0-cos(a)); }
      void main(){
        float type = aB.x, r1 = aB.y, r2 = aB.z, r3 = aB.w;
        float t = uTime;
        vec3 c = aA.xyz; float size = 0.0; float ang = 0.0; float flat_ = 0.0;
        vec3 axis = normalize(vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) + 1e-3);
        if (type == 0.0) {
          float tau = t - aA.w;
          if (tau > 0.0) {
            float tl = max((c.y - 0.02)/(0.65 + r1*0.6), 0.1);
            float d = min(tau, tl);
            c.x += sin(d*1.9 + r2*30.0)*0.55*smoothstep(0.0, 1.0, d);
            c.z += cos(d*1.5 + r3*30.0)*0.45 - (1.0 - exp(-d))*1.9;
            c.y -= d*(0.65 + r1*0.6) - 0.14*sin(d*3.8 + r2*20.0)*step(tau, tl);
            c.y = max(c.y, 0.015 + r3*0.012);
            c.x = clamp(c.x, -7.5, 7.5);
            size = (0.17 + 0.09*r2)*smoothstep(0.0, 0.3, tau);
            ang = d*(2.0 + r3*5.0) + r1*6.0;
            flat_ = smoothstep(tl - 0.5, tl, tau);
          }
        } else if (type == 4.0) {
          if (t > 34.8 && t < 41.5) {
            float ts = t - 35.0;
            float y = mod(r2*40.0 + ts*(5.0 + r3*4.0), 40.0) + 1.0;
            float rr = mix(17.0, 4.0, y/40.0)*(0.55 + 0.6*r1);
            float th = r3*6.2831853 + ts*(1.3 + r1) - y*0.14;
            c = vec3(cos(th)*rr, y, sin(th)*rr - 124.0);
            size = 0.3*smoothstep(34.8, 36.0, t)*smoothstep(1.0, 5.0, y)*smoothstep(41.0, 37.0, y);
            ang = t*(3.0 + r1*6.0);
          }
        } else if (type == 1.0) {
          float w = smoothstep(42.3, 43.8, t)*(1.0 - smoothstep(53.5, 54.1, t));
          if (w > 0.0) {
            float u = fract(c.x + t*0.052);
            float d = u*210.0;
            float ph = (-150.0 - d*0.55)*0.0215 + t*1.85;
            vec3 lp = vec3(-136.0 - d, (14.0 + d*0.05)*sin(ph) - 2.0*sin(t*1.85+1.0) + (c.y - 0.5)*(7.0 + d*0.36), (c.z - 0.5)*(26.0 + d*0.38)*(0.35 + r1));
            c = (uWhale*vec4(lp, 1.0)).xyz;
            size = mix(2.2, 0.7, u)*smoothstep(0.0, 0.05, u)*smoothstep(1.0, 0.7, u)*w*(0.5 + r2);
            ang = t*(1.5 + r3*3.5) + r1*20.0;
          }
        } else if (type == 2.0) {
          float tau = t - 53.5;
          if (tau > 0.0) {
            vec3 u = vec3(c.x - 0.5, c.y - 0.5, c.z - 0.5)*2.0;
            u = normalize(u + 1e-3);
            float R = 1.2 + 20.0*pow(r1, 1.5);
            vec3 P0 = uImpact + uAhead*(3.0 + 24.0*r2) + u*(2.0 + 7.0*r3);
            float a = atan(u.z, u.x) + 2.9*(1.0 - exp(-tau*0.85))*(0.7 + 0.6*r2) + tau*0.16;
            float rad = R*(0.5 + 0.5*(1.0 - exp(-tau*2.2)));
            vec3 T = uImpact + vec3(cos(a)*rad, u.y*R*0.75 - 0.4 - 0.55*tau - 0.30*tau*tau*(0.3 + r3), sin(a)*rad);
            c = mix(P0, T, 1.0 - exp(-tau*3.4));
            c.y -= smoothstep(0.35, 2.3, tau)*(4.0 + 40.0*r2*r2);
            c += vec3(sin(tau*3.0 + r1*40.0), sin(tau*2.3 + r2*40.0), cos(tau*2.7 + r3*40.0))*0.35*(1.0 - exp(-tau));
            size = (0.30 + 0.55*r3*r3)*smoothstep(0.0, 0.08, tau);
            ang = (1.0 - exp(-tau*0.8))*(7.0 + r2*13.0) + tau*1.2*r1 + r3*6.0;
          }
        } else if (type == 3.0) {
          if (t > 54.0) {
            float tau = t - 54.0;
            float speed = 0.35 + r1*0.55;
            c.x += sin(tau*1.4 + r2*30.0)*0.6; c.z += cos(tau*1.1 + r3*30.0)*0.6;
            c.y = max(c.y - speed*tau + 0.12*sin(tau*3.0 + r2*9.0), 0.018);
            float dl = length(c.xz - vec2(${f(LAND.x)}, ${f(LAND.z)}));
            size = (0.2 + 0.1*r2)*smoothstep(54.0, 54.4, t)*smoothstep(0.9, 2.2, dl);
            ang = min(tau, 4.0 - r1)*(1.0 + r3*2.5) + r1*6.0;
            flat_ = smoothstep(0.35, 0.03, c.y);
          }
        } else {
          if (t > 52.0 || t < 0.0) { size = 0.2 + 0.09*r2; ang = r1*6.28; flat_ = 1.0; }
        }
        if (type != 2.0 && type != 1.0 && c.y < 4.0 && length(c.xz - vec2(2.2, -117.8)) < 1.9) size = 0.0;
        float d = distance(c, uCam);
        size *= smoothstep(0.35, 1.0, d);
        if (type == 2.0) size *= smoothstep(0.6, 3.2, d);
        if (size <= 0.001) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        vec3 p = vec3(position.xy*size, 0.0);
        float bend = (1.0 - flat_)*0.28*size*sin(t*(6.0 + r2*5.0) + r1*20.0 + position.y*2.6);
        p.z += bend*(position.x*position.x*3.0 + 0.35*position.y);
        vec3 n = normalize(vec3(-bend/size*position.x*6.0, -bend/size*0.35, 1.0));
        vec3 pT = rot(p, axis, ang), nT = rot(n, axis, ang);
        float yaw = r1*6.2831853;
        vec3 pF = vec3(p.x*cos(yaw) - p.y*sin(yaw), p.z*0.15, p.x*sin(yaw) + p.y*cos(yaw));
        p = mix(pT, pF, flat_); n = normalize(mix(nT, vec3(0.0,1.0,0.0), flat_));
        vP = c + p; vN = n; vUv = uv; vK = vec2(type, r2);
        gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      layout(location=0) out highp vec4 outColor;
      varying vec3 vP, vN; varying vec2 vUv; flat varying vec2 vK;
      ${GLSL_NOISE}
      ${GLSL_MOON}
      ${GLSL_LIGHT}
      ${GLSL_EXT}
      void main(){
        vec3 V = normalize(cameraPosition - vP);
        vec3 N = normalize(vN); if (dot(N,V) < 0.0) N = -N;
        vec2 e = abs(vUv - 0.5)*2.0;
        float ragged = texture(uNoise, vUv*2.7 + vK.y*9.0).g;
        if (max(e.x, e.y) > 0.99 - ragged*0.07) discard;
        vec3 paper = vec3(0.66,0.54,0.33)*(0.80 + 0.40*texture(uNoise, vUv*1.9 + vK.y*3.0).r)*(0.9 + 0.2*ragged);
        paper *= 0.78 + 0.22*smoothstep(1.0, 0.55, max(e.x, e.y));
        float type = vK.x;
        vec3 col;
        if (type == 2.0 || (type == 1.0) || (type == 3.0 && vP.y > 40.0)) {
          vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 warmD = normalize(-camR*0.85 - camU*0.35 + V*0.4), coldD = normalize(camR*0.85 + camU*0.45 + V*0.15);
          float w = max(dot(N, warmD), 0.0), cl = max(dot(N, coldD), 0.0);
          float screenX = dot(normalize(vP - uCam), camR);
          float side = smoothstep(-0.45, 0.45, screenX);
          if (type == 1.0) col = vec3(0.34,0.50,0.82)*(0.22 + 0.55*max(dot(N, uMoon), 0.0) + 0.35*cl)*(0.8 + 0.4*ragged);
          else col = paper*(vec3(1.0,0.60,0.28)*w*1.15*(1.0 - 0.80*side) + vec3(0.26,0.46,1.0)*cl*1.35*(0.20 + 0.80*side) + vec3(0.016,0.024,0.048));
          col = exteriorFog(col, vP);
        } else {
          col = shadeInterior(vP, N, V, paper, 0.85, 0.0, 1.0);
          vec3 Ld; float dn; vec3 irr = candleField(vP, Ld, dn);
          col += paper*irr*0.30 + paper*vec3(0.016,0.020,0.030);
          float aloft = smoothstep(14.5, 20.0, uTime)*(1.0 - smoothstep(38.0, 40.0, uTime));
          col += paper*(vec3(1.0,0.56,0.26)*(0.10 + 0.22*abs(N.y)) + MOONCOL*0.20*abs(dot(N,uMoon)))*aloft;
          col = interiorFog(col, vP);
        }
        outColor = vec4(col, 1.0);
      }`,
  }));
  loose.frustumCulled = false;
  scene.add(loose);
}

/* ---------- the last page ---------- */
let lastPage;
function buildLastPageMesh(tex) {
  const W = 0.42, H = W * 1.28;
  const g = new THREE.PlaneGeometry(W, H, 64, 80);
  const m = mat({
    side: THREE.DoubleSide, transparent: false,
    uniforms: { uPage: { value: tex }, uCurl: { value: 1 }, uPageQ: { value: new THREE.Vector4(0, 0, 0, 1) }, uPagePos: { value: V3() }, uLand: { value: 0 } },
    vertexShader: /* glsl */`
      uniform float uCurl, uTime, uLand; uniform vec4 uPageQ; uniform vec3 uPagePos;
      varying vec3 vP, vN; varying vec2 vUv;
      vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
      float lift(vec2 uv){
        vec2 c = uv - 0.5;
        float corner1 = pow(max(0.0, (uv.x - 0.55)*2.2), 2.0)*pow(max(0.0, (0.42 - uv.y)*2.4), 2.0);
        float corner2 = pow(max(0.0, (0.35 - uv.x)*2.8), 2.0)*pow(max(0.0, (uv.y - 0.72)*3.4), 2.0);
        float h = 0.044*min(corner1, 1.4) + 0.030*min(corner2, 1.4);
        h += 0.020*c.x*c.x*1.6 + 0.004*sin(uv.x*9.0 + uv.y*4.0)*0.35;
        float bend = c.x*1.15 + c.y*0.55*sin(uTime*1.3 + 0.7);
        float fl = (1.0 - uLand)*(0.040*sin(uv.y*5.0 + uTime*9.0)*c.x*2.0 + 0.022*sin(uv.x*6.0 + uTime*7.0)
                 + 0.36*bend*bend*(0.65 + 0.35*sin(uTime*2.6)) + 0.11*c.x*c.y*sin(uTime*2.1 + 1.0));
        return h*uCurl + fl;
      }
      void main(){
        vUv = uv;
        vec2 e = vec2(0.004, 0.0);
        float h = lift(uv);
        float hx = (lift(uv + e.xy) - lift(uv - e.xy))/(2.0*e.x*${f(W)});
        float hy = (lift(uv + e.yx) - lift(uv - e.yx))/(2.0*e.x*${f(H)});
        /* page lies in x-z with its head towards -z */
        vec3 p = vec3(position.x, h, -position.y);
        vec3 n = normalize(vec3(-hx, 1.0, hy));
        p = qrot(uPageQ, p) + uPagePos; n = qrot(uPageQ, n);
        vP = p; vN = n;
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      layout(location=0) out highp vec4 outColor;
      uniform sampler2D uPage; uniform float uLand; uniform vec3 uPagePos;
      varying vec3 vP, vN; varying vec2 vUv;
      ${GLSL_NOISE}
      ${GLSL_MOON}
      ${GLSL_LIGHT}
      void main(){
        vec4 tx = texture(uPage, vUv, -0.35);
        if (tx.a < 0.45) discard;
        vec3 alb = pow(tx.rgb, vec3(2.2));
        vec3 V = normalize(cameraPosition - vP);
        vec3 N = normalize(vN); bool back = dot(N,V) < 0.0; if (back) N = -N;
        if (!gl_FrontFacing) alb = vec3(0.58,0.49,0.32)*(0.80 + 0.40*texture(uNoise, vUv*2.3).g)*(0.92 + 0.16*texture(uNoise, vUv*vec2(9.0,11.0)).r);
        float fx = texture(uNoise, vUv*vec2(3.0,3.8)).g - 0.5, fy = texture(uNoise, vUv*vec2(3.0,3.8) + 0.43).g - 0.5;
        N = normalize(N + vec3(fx, 0.0, fy)*0.16);
        /* the pool of candlelight: a flame low and to the left */
        vec3 lp = vec3(${f(LAND.x - 0.43)}, 0.36, ${f(LAND.z - 0.17)});
        lp = mix(uPagePos + vec3(-0.7, 0.55, -0.2), lp, uLand);
        vec3 L = lp - vP; float d2 = dot(L,L); L = normalize(L);
        float key = 0.36/(0.20 + d2)*flickerAt(vec3(1.0,2.0,3.0));
        float nl = max(dot(N, L), 0.0);
        vec3 col = alb*vec3(1.0,0.66,0.36)*(nl*0.88 + 0.18)*key;
        col += alb*vec3(0.18,0.27,0.48)*(0.16 + 0.35*max(dot(N, uMoon), 0.0))*0.55;
        vec3 Ld; float dn; vec3 irr = candleField(vP + vec3(0.0,0.15,0.0), Ld, dn);
        col += alb*irr*0.10;
        /* aloft it is lit warm from one side and cold from the other, like the storm it left */
        vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float wl = pow(max(dot(N, normalize(-camR*0.9 - camU*0.35 + V*0.45)), 0.0), 2.0);
        float cl = pow(max(dot(N, normalize(camR*0.85 + camU*0.55 + V*0.25)), 0.0), 2.0);
        vec3 air = alb*(vec3(1.0,0.60,0.28)*wl*1.55 + vec3(0.30,0.50,1.0)*cl*1.15 + vec3(0.07,0.055,0.050));
        vec2 ed = abs(vUv - 0.5)*2.0;
        float rim = smoothstep(0.86, 0.99, max(ed.x, ed.y));
        air += alb*rim*mix(vec3(1.0,0.62,0.28), vec3(0.35,0.55,1.0), vUv.x)*0.55;
        col = mix(air, col, uLand);
        outColor = vec4(col, 1.0);
      }`,
  });
  lastPage = new THREE.Mesh(g, m);
  lastPage.frustumCulled = false;
  scene.add(lastPage);
  /* its soft shadow on the stones */
  const sg = new THREE.PlaneGeometry(W * 1.7, H * 1.6); sg.rotateX(-PI / 2);
  const sm = mat({
    transparent: true, depthWrite: false,
    uniforms: { uOp: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }`,
    fragmentShader: `layout(location=0) out highp vec4 outColor; uniform float uOp; varying vec2 vUv; void main(){ vec2 d = abs(vUv - 0.5)*vec2(${f(W * 1.7)}, ${f(H * 1.6)}) - vec2(${f(W * 0.47)}, ${f(H * 0.47)}); float s = length(max(d, 0.0)); outColor = vec4(0.0,0.0,0.0, uOp*exp(-s*s*420.0)*0.72); }`,
  });
  const shadow = new THREE.Mesh(sg, sm); shadow.position.set(LAND.x + 0.045, 0.006, LAND.z + 0.02); shadow.renderOrder = 2;
  scene.add(shadow);
  lastPage.userData.shadow = shadow;
}
function updateLastPage(t) {
  const S = pageState(t);
  lastPage.visible = S.visible;
  const sh = lastPage.userData.shadow;
  sh.visible = t > 56.3;
  sh.material.uniforms.uOp.value = smooth(56.4, 57.5, t);
  if (!S.visible) return;
  const u = lastPage.material.uniforms;
  u.uPagePos.value.copy(S.pos);
  u.uPageQ.value.set(S.quat.x, S.quat.y, S.quat.z, S.quat.w);
  u.uCurl.value = S.curl;
  u.uLand.value = smooth(56.7, 57.55, t);
}
