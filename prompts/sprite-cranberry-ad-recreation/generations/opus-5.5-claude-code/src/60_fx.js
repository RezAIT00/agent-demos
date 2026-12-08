// ============================================================================
//  FX: flames, embers, sparkles, magic ribbons, snow, smoke  +  ANIMALS
// ============================================================================
const GLSL_NOISE = /* glsl */`
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
  float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
`;
function flameMaterial(seed, intensity = 7) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uSeed: { value: seed }, uInt: { value: intensity }, uRate: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      varying vec2 vUv; uniform float uTime, uSeed, uInt, uRate;
      void main(){
        vec2 uv = vUv;
        float t = floor(uTime*12.0)/12.0 * uRate + uSeed*7.0;
        float n = fbm(vec2(uv.x*2.2 + uSeed*3.1, uv.y*2.0 - t*2.6));
        float x = (uv.x-0.5)*2.0;
        x += (n-0.5)*1.1*uv.y;
        float width = pow(max(1.0-uv.y,0.0), 0.75) * (0.9 + 0.5*(n-0.5)) * smoothstep(-0.05, 0.15, uv.y);
        float shape = 1.0 - smoothstep(width-0.06, width+0.01, abs(x));
        float cut = smoothstep(0.42, 0.5, fbm(vec2(uv.x*3.0+uSeed, uv.y*2.2 - t*3.2)) + (1.0-uv.y)*0.5);
        float a = shape*cut;
        float core = (1.0 - smoothstep(width*0.15, width*0.75, abs(x))) * pow(1.0-uv.y, 0.6);
        vec3 col = mix(vec3(1.0,0.28,0.03), vec3(1.0,0.62,0.08), smoothstep(0.0,0.5,core+0.25*(1.0-uv.y)));
        col = mix(col, vec3(1.0,0.92,0.55), smoothstep(0.35,0.8,core));
        gl_FragColor = vec4(col*uInt*a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
function makeFire({ w = 0.7, h = 0.55, n = 6, seed = 1, intensity = 7 } = {}) {
  const g = new THREE.Group();
  const r = RNG(seed);
  for (let i = 0; i < n; i++) {
    const fw = w * r.range(0.35, 0.6), fh = h * r.range(0.65, 1.1);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), flameMaterial(r() * 10, intensity * r.range(0.8, 1.2)));
    p.position.set(lerp(-w / 2 + fw / 3, w / 2 - fw / 3, i / (n - 1)) + r.range(-0.04, 0.04), fh / 2, r.range(-0.08, 0.08));
    p.rotation.y = r.range(-0.35, 0.35);
    p.renderOrder = 5;
    g.add(p);
  }
  // embers bed
  const em = new THREE.InstancedMesh(SPH(6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 160);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 160; i++) {
    const s = r.range(0.008, 0.02);
    m4.compose(V3(r.range(-w / 2, w / 2), r.range(-0.12, -0.06), r.range(-0.15, 0.15)), new THREE.Quaternion(), V3(s * 1.6, s * 0.6, s));
    em.setMatrixAt(i, m4);
    const k = r(); col.setRGB(6 * k + 1, 1.2 * k + 0.15, 0.1); em.setColorAt(i, col);
  }
  g.add(em);
  // fire light
  const light = new THREE.PointLight('#ff8a30', 1.5, 5, 2);
  light.position.set(0, h * 0.4, 0.25); light.castShadow = false;
  g.add(light); g.userData.light = light; g.userData.baseInt = 6;
  return g;
}
function flicker(t, seed = 0) { return 0.85 + 0.15 * Math.sin(t * 17 + seed) * Math.sin(t * 7.3 + seed * 2) + 0.1 * noise1(t * 6, seed); }

// ---------- sparkles (4-point stars) ----------
function makeSparkles(n, { size = 30, color = [4, 4, 4.5], seed = 2 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const ph = new Float32Array(n), sz = new Float32Array(n); const r = RNG(seed);
  for (let i = 0; i < n; i++) { ph[i] = r() * 10; sz[i] = r.range(0.4, 1.2); }
  geo.setAttribute('phase', new THREE.BufferAttribute(ph, 1)); geo.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uSize: { value: size }, uCol: { value: V3(...color) }, uAlpha: { value: 1 } },
    vertexShader: `attribute float phase; attribute float sz; uniform float uTime, uSize; varying float vTw;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
        vTw = 0.35 + 0.65*pow(abs(sin(uTime*4.0 + phase*6.28)), 3.0);
        gl_PointSize = uSize * sz * (0.6+0.6*vTw) * (2.0 / max(0.2, -mv.z)); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying float vTw;
      void main(){ vec2 p = gl_PointCoord*2.0-1.0; float a = abs(p.x), b = abs(p.y);
        float star = max(exp(-a*14.0)*exp(-b*2.2), exp(-b*14.0)*exp(-a*2.2));
        float core = exp(-dot(p,p)*10.0);
        float v = (star + core) * vTw * uAlpha; if (v < 0.01) discard;
        gl_FragColor = vec4(uCol*v, v); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 10;
  pts.userData.set = (fn) => { const a = geo.attributes.position.array; for (let i = 0; i < n; i++) { const p = fn(i); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } geo.attributes.position.needsUpdate = true; };
  return pts;
}

// ---------- magic ribbon (camera-facing swept strip) ----------
function makeRibbon(nSeg = 140, { color = [3.2, 3.2, 3.6], width = 0.05 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nSeg * 2 * 3), 3));
  const uv = new Float32Array(nSeg * 2 * 2);
  for (let i = 0; i < nSeg; i++) { uv[i * 4] = i / (nSeg - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (nSeg - 1); uv[i * 4 + 3] = 1; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const idx = []; for (let i = 0; i < nSeg - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: V3(...color) }, uAlpha: { value: 1 }, uTime: U.time, uHead: { value: 1 }, uTail: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform vec3 uCol; uniform float uAlpha, uTime, uHead, uTail;
      void main(){
        float s = vUv.x; if (s > uHead || s < uTail) discard;
        float along = smoothstep(uTail, uTail + 0.35*(uHead-uTail) + 0.001, s) * smoothstep(uHead, uHead - 0.04, s);
        float across = 1.0 - abs(vUv.y*2.0-1.0);
        float streak = 0.55 + 0.45*fbm(vec2(s*40.0 - uTime*6.0, vUv.y*3.0));
        float a = along * pow(across, 1.2) * streak * uAlpha;
        float glitter = step(0.93, h21(floor(vec2(s*400.0, vUv.y*6.0)) + floor(uTime*12.0))) * along;
        gl_FragColor = vec4(uCol*(a + glitter*2.0), clamp(a+glitter,0.0,1.0));
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 9;
  const tmp = V3(), tan = V3(), side = V3(), view = V3();
  mesh.userData.update = (pathFn, cam, w = width) => {
    const a = geo.attributes.position.array;
    let prev = pathFn(0);
    for (let i = 0; i < nSeg; i++) {
      const s = i / (nSeg - 1);
      const p = pathFn(s), pn = pathFn(Math.min(1, s + 1 / nSeg));
      tan.subVectors(pn, p); if (tan.lengthSq() < 1e-10) tan.subVectors(p, prev);
      tan.normalize();
      view.subVectors(cam.position, p).normalize();
      side.crossVectors(tan, view).normalize();
      const ww = (typeof w === 'function' ? w(s) : w) * (0.4 + 0.6 * Math.sin(s * PI));
      a[i * 6] = p.x - side.x * ww; a[i * 6 + 1] = p.y - side.y * ww; a[i * 6 + 2] = p.z - side.z * ww;
      a[i * 6 + 3] = p.x + side.x * ww; a[i * 6 + 4] = p.y + side.y * ww; a[i * 6 + 5] = p.z + side.z * ww;
      prev = p;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return mesh;
}

// ---------- snow ----------
function makeSnow(n, box, { size = 14, seed = 4, color = [1.6, 1.7, 1.9] } = {}) {
  const geo = new THREE.BufferGeometry();
  const base = new Float32Array(n * 4), r = RNG(seed);
  for (let i = 0; i < n; i++) { base[i * 4] = r(); base[i * 4 + 1] = r(); base[i * 4 + 2] = r(); base[i * 4 + 3] = r.range(0.5, 1.4); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('sz', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => base[i * 4 + 3]), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: size }, uCol: { value: V3(...color) }, uAlpha: { value: 1 } },
    vertexShader: `attribute float sz; uniform float uSize; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = uSize*sz*(1.5/max(0.1,-mv.z)); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; void main(){ vec2 p = gl_PointCoord*2.0-1.0; float a = exp(-dot(p,p)*3.5)*uAlpha; if(a<0.02) discard; gl_FragColor = vec4(uCol*a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  pts.userData.update = (t, wind = 0) => {
    const a = geo.attributes.position.array; const [x0, y0, z0, x1, y1, z1] = box;
    for (let i = 0; i < n; i++) {
      const sp = 0.25 + base[i * 4 + 3] * 0.2;
      let y = ((base[i * 4 + 1] - t * sp / (y1 - y0)) % 1 + 1) % 1;
      a[i * 3] = x0 + (((base[i * 4] + Math.sin(t * 0.8 + i) * 0.01 + wind * t * 0.1) % 1 + 1) % 1) * (x1 - x0);
      a[i * 3 + 1] = y0 + y * (y1 - y0);
      a[i * 3 + 2] = z0 + base[i * 4 + 2] * (z1 - z0);
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

// ---------- smoke / steam puffs (billboards) ----------
function makeSmoke(n, { color = '#9a948e', seed = 6, opacity = 0.6 } = {}) {
  const g = new THREE.Group(); const r = RNG(seed);
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.MeshBasicMaterial({ map: tSmoke(), color: C(color), transparent: true, opacity, depthWrite: false });
    const p = new THREE.Mesh(cg('puffPlane', () => new THREE.PlaneGeometry(1, 1)), m);
    p.renderOrder = 8; p.userData.seed = r() * 100; p.userData.rot = r.range(-1, 1);
    g.add(p); puffs.push(p);
  }
  g.userData.puffs = puffs;
  return g;
}

// ---------- snowflake sprites (shot 9) ----------
function makeFlakeSprites(n, seed = 3) {
  const g = new THREE.Group(); const r = RNG(seed);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tSnowflake(), color: C('#ffffff').multiplyScalar(2.5), transparent: true, depthWrite: false }));
    s.userData.ph = r() * 10; g.add(s);
  }
  return g;
}

// ============================================================================
//  ANIMALS
// ============================================================================
function furTex(key, base, stripe, white = null) {
  return ctex('fur' + key, () => {
    const w = 512, h = 256, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const r = RNG(key.length * 13);
    if (stripe) { x.strokeStyle = stripe; x.lineCap = 'round'; for (let i = 0; i < 26; i++) { x.lineWidth = 6 + r() * 8; const xx = (i / 26) * w + r() * 10; x.beginPath(); x.moveTo(xx, 0); x.bezierCurveTo(xx + r.range(-30, 30), h * 0.3, xx + r.range(-30, 30), h * 0.6, xx + r.range(-20, 20), h * 0.75); x.stroke(); } }
    x.globalAlpha = 0.25;
    for (let i = 0; i < 9000; i++) { x.strokeStyle = r() < 0.5 ? '#000' : '#fff'; x.lineWidth = 1; const px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-2, 2), py + 5); x.stroke(); }
    x.globalAlpha = 1;
    return toTex(c);
  });
}
function furMat(key, base, stripe) {
  return cm('furM' + key, () => withRim(new THREE.MeshPhysicalMaterial({ map: furTex(key, base, stripe), roughness: 0.8, sheen: 1, sheenColor: C('#fff0d8'), sheenRoughness: 0.5, normalMap: tClayNormal(), normalScale: new THREE.Vector2(0.3, 0.3) }), 0.35, 2.8));
}

function makeBulldog(s = 1) {
  const D = {};
  const tan = furMat('dogSlate', '#6e6e76', null), white = furMat('dogWhite', '#f2ece2', null);
  const root = new THREE.Group(); D.root = root;
  const body = G(root, [0, 0.28, 0]); D.body = body;
  M(SPH(32), tan, body, [0, 0, -0.08], null, [0.26, 0.24, 0.42]);
  M(SPH(24), white, body, [0, -0.02, 0.22], null, [0.2, 0.2, 0.14]);
  // legs
  D.legs = [];
  for (const [x, z, front] of [[-0.16, 0.2, 1], [0.16, 0.2, 1], [-0.17, -0.34, 0], [0.17, -0.34, 0]]) {
    const hip = G(body, [x, -0.08, z]);
    M(CAPS(0.07, 0.14, 10), front ? tan : tan, hip, [0, -0.1, 0]);
    const knee = G(hip, [0, -0.2, 0]);
    M(CAPS(0.055, 0.06, 10), front ? white : tan, knee, [0, -0.02, 0]);
    M(SPH(14), white, knee, [0, -0.07, 0.04], null, [0.07, 0.04, 0.09]);
    D.legs.push({ hip, knee, front });
  }
  M(CAPS(0.03, 0.04, 8), tan, body, [0, 0.08, -0.5], [-0.8, 0, 0]);
  // neck + head
  const neck = G(body, [0, 0.1, 0.3]); D.neck = neck;
  const collarM = matPhys('collarG', { color: '#2e8a4a', roughness: 0.4, clearcoat: 0.5 });
  M(new THREE.TorusGeometry(0.15, 0.025, 8, 28), collarM, neck, [0, 0, 0.02], [PI / 2 - 0.4, 0, 0], [1.15, 1, 1]);
  const head = G(neck, [0, 0.12, 0.12]); D.head = head;
  M(SPH(32), tan, head, [0, 0.05, -0.02], null, [0.21, 0.18, 0.2]);
  M(SPH(20), white, head, [0, 0.09, 0.12], null, [0.05, 0.12, 0.08]); // blaze
  // muzzle with jowls
  const muzzle = G(head, [0, -0.04, 0.14]); D.muzzle = muzzle;
  M(SPH(24), white, muzzle, [0, 0.0, 0.02], null, [0.2, 0.11, 0.12]);
  M(SPH(20), matPhys('dogNose', { color: '#2a2a2e', roughness: 0.2, clearcoat: 1 }), muzzle, [0, 0.05, 0.12], null, [0.07, 0.045, 0.05]);
  // upper jowls (lips) left/right
  D.jowls = [];
  for (const sd of [-1, 1]) D.jowls.push(M(SPH(20), white, muzzle, [sd * 0.1, -0.05, 0.05], null, [0.1, 0.1, 0.1]));
  // lower jaw
  const jaw = G(head, [0, -0.08, 0.06]); D.jaw = jaw;
  M(SPH(20), white, jaw, [0, -0.04, 0.08], null, [0.17, 0.07, 0.12]);
  M(SPH(16), MAT.mouth, jaw, [0, -0.0, 0.09], null, [0.15, 0.03, 0.1]);
  M(SPH(16), matStd('#8a4aa8', 0.35), jaw, [0, 0.005, 0.1], null, [0.1, 0.02, 0.07]); // purple tongue
  for (const sd of [-1, 1]) M(new THREE.ConeGeometry(0.012, 0.04, 6), MAT.teeth, jaw, [sd * 0.1, 0.03, 0.14]);
  for (let i = 0; i < 5; i++) M(RBOX(0.018, 0.016, 0.01, 0.004), MAT.teeth, jaw, [(-0.04 + i * 0.02), 0.02, 0.18]);
  D.upperTeeth = G(muzzle, [0, -0.07, 0.08]);
  for (let i = 0; i < 6; i++) M(RBOX(0.018, 0.016, 0.01, 0.004), MAT.teeth, D.upperTeeth, [(-0.05 + i * 0.02), 0, 0.04]);
  for (const sd of [-1, 1]) M(new THREE.ConeGeometry(0.012, 0.035, 6), MAT.teeth, D.upperTeeth, [sd * 0.08, -0.005, 0.03], [PI, 0, 0]);
  // eyes
  D.eyes = [];
  for (const sd of [-1, 1]) {
    const pv = G(head, [sd * 0.085, 0.11, 0.15]);
    const ball = M(eyeGeo(), new THREE.MeshPhysicalMaterial({ map: irisTex('#3a6a8a'), roughness: 0.1, clearcoat: 1 }), pv, null, null, 0.038);
    const lid = M(lidGeo(false), tan, pv, null, null, 0.041);
    const lidL = M(lidGeo(true), tan, pv, null, null, 0.04);
    D.eyes.push({ pv, ball, lid, lidL, side: sd });
  }
  // ears
  for (const sd of [-1, 1]) M(SPH(12), furMat('dogEarS', '#45454c', null), head, [sd * 0.16, 0.18, -0.02], [0, 0, sd * -0.6], [0.07, 0.04, 0.06]);
  // drool
  D.drool = M(CAPS(0.006, 0.08, 6), matPhys('drool', { color: '#ffffff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55 }), jaw, [0.1, -0.08, 0.12]);
  D.pose = (q) => {
    if (q.root) root.position.set(...q.root);
    if (q.rootRot) root.rotation.set(...q.rootRot);
    if (q.body) body.rotation.set(...q.body);
    if (q.bodyY != null) body.position.y = q.bodyY;
    if (q.neck) neck.rotation.set(...q.neck);
    if (q.head) head.rotation.set(...q.head);
    jaw.rotation.x = q.jaw || 0;
    const sn = q.snarl || 0;
    D.jowls.forEach((j) => { j.scale.set(0.1, 0.1 - sn * 0.03, 0.1); j.position.y = -0.05 + sn * 0.03; });
    D.upperTeeth.visible = sn > 0.1;
    D.eyes.forEach((e) => {
      e.lid.rotation.x = lerp(-0.9, 1.62, q.lid ?? 0.2); e.lidL.rotation.x = lerp(1.35, -1.2, q.lidL ?? 0.1);
      e.ball.rotation.set(-(q.look ? q.look[1] : 0), q.look ? q.look[0] : 0, 0);
    });
    if (q.legs) D.legs.forEach((l, i) => { const v = q.legs[i]; if (v) { l.hip.rotation.set(v[0], 0, v[1] || 0); l.knee.rotation.x = v[2] || 0; } });
    D.drool.visible = q.drool !== false;
  };
  root.scale.setScalar(s);
  return D;
}

function makeCat(s = 1) {
  const K = {};
  const fur = furMat('catTabby', '#7a5636', '#2e1e12'), light = furMat('catLight', '#c8a27a', null);
  const root = new THREE.Group(); K.root = root;
  const body = G(root, [0, 0, 0]); K.body = body;
  M(SPH(24), fur, body, [0, 0, 0], null, [0.09, 0.09, 0.18]);
  M(SPH(16), light, body, [0, -0.02, 0.12], null, [0.07, 0.07, 0.06]);
  const head = G(body, [0, 0.07, 0.19]); K.head = head;
  M(SPH(24), fur, head, [0, 0, 0], null, [0.085, 0.075, 0.075]);
  M(SPH(16), light, head, [0, -0.03, 0.05], null, [0.05, 0.035, 0.04]);
  M(SPH(10), matStd('#e87890', 0.4), head, [0, -0.008, 0.075], null, [0.014, 0.01, 0.01]);
  for (const sd of [-1, 1]) M(new THREE.ConeGeometry(0.03, 0.06, 4), fur, head, [sd * 0.05, 0.07, -0.005], [0, 0, sd * -0.35]);
  K.eyes = [];
  for (const sd of [-1, 1]) {
    const pv = G(head, [sd * 0.035, 0.018, 0.055]);
    const ball = M(eyeGeo(), new THREE.MeshPhysicalMaterial({ map: irisTex('#7a9a3a'), roughness: 0.08, clearcoat: 1 }), pv, null, null, 0.032);
    K.eyes.push({ pv, ball });
  }
  K.legs = [];
  for (const [x, z] of [[-0.055, 0.12], [0.055, 0.12], [-0.055, -0.12], [0.055, -0.12]]) {
    const hip = G(body, [x, -0.04, z]);
    M(CAPS(0.022, 0.12, 8), fur, hip, [0, -0.07, 0]);
    M(SPH(10), light, hip, [0, -0.14, 0.01], null, [0.025, 0.018, 0.03]);
    K.legs.push(hip);
  }
  K.tail = G(body, [0, 0.03, -0.17]);
  M(tube([[0, 0, 0], [0, 0.03, -0.08], [0, 0.1, -0.14], [0, 0.18, -0.15]], 0.016, 16, 6), fur, K.tail);
  K.pose = (q) => {
    if (q.root) root.position.set(...q.root);
    if (q.rootRot) root.rotation.set(...q.rootRot);
    if (q.head) head.rotation.set(...q.head);
    if (q.legs) K.legs.forEach((l, i) => l.rotation.set(q.legs[i][0], 0, q.legs[i][1] || 0));
    if (q.tail) K.tail.rotation.set(...q.tail);
    K.eyes.forEach((e) => e.ball.rotation.set(-(q.look ? q.look[1] : 0), q.look ? q.look[0] : 0, 0));
  };
  root.scale.setScalar(s);
  return K;
}
