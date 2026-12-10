// ---------- the armada: hundreds of world-ships streaming away from their star ----------
// Metre units, same scene as the world-ship. Each is the world-ship seen from far off: the docked
// fleet as plating rows, the canyon, radiator wings, night-side districts, and a drive plume in the
// emission colour of its own fleet's propellant.

const ARM_VERT = /* glsl */`
in float aWing;
out vec3 vW; out vec3 vN; out vec3 vObj; out float vWing; flat out float vSeed;
void main(){
  mat4 M = modelMatrix*instanceMatrix;
  vec4 w = M*vec4(position,1.0);
  vW = w.xyz; vN = normalize(mat3(M)*normal); vObj = position; vWing = aWing;
  vSeed = float(gl_InstanceID);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const ARM_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec3 vW; in vec3 vN; in vec3 vObj; in float vWing; flat in float vSeed;
uniform vec3 uSunDir, uSunCol, uFillCol; uniform float uTime;
${GLSL_COMMON}
${GLSL_NOISE}
${GLSL_OUT}
void main(){
  vec3 N = normalize(vN), V = normalize(-vW);
  float NoL = dot(N, uSunDir);
  vec3 emis = vec3(0.0), alb;
  if(vWing > 0.5){
    // radiator wings at about 1200 K: orange, with dark spars
    vec2 q = vObj.xz*14.0;
    float spar = step(0.86, fract(length(vObj)*11.0));
    emis = vec3(1.0, 0.1, 0.004)*2.4*(1.0-0.75*spar)*(0.8+0.3*noise3(vObj*23.0+vSeed));
    alb = vec3(0.06);
  } else {
    vec3 o = normalize(vObj);
    float lat = asin(clamp(o.y,-1.0,1.0)), lon = atan(o.z, o.x);
    float fw = max(length(fwidth(o)), 1e-5);
    // rows of docked dreadnoughts: fade the pattern out before it can alias
    float rows = lat*150.0 + noise3(o*11.0 + vSeed)*1.4;
    float k = sat(1.0 - fw*150.0*1.3);
    vec2 cell = vec2(floor(lon*55.0*max(0.25,cos(lat)) + h11(floor(rows))*9.0), floor(rows));
    float hv = h21(cell + vSeed*13.0);
    float gap = smoothstep(0.55, 0.95, abs(fract(rows)-0.5)*2.0);
    float district = fbm3(o*5.5 + vSeed*7.3, 5);
    alb = vec3(0.30, 0.29, 0.29)*(0.8 + 0.8*fbm3(o*13.0 + 3.0, 4));
    // squadrons: livery shows only on some of the hulls inside a district
    float liv = step(0.45, hv)*k + (1.0-k)*0.35;
    alb = mix(alb, vec3(0.55, 0.22, 0.04), smoothstep(0.08, 0.22, district)*liv);
    alb = mix(alb, vec3(0.03, 0.25, 0.28), smoothstep(0.08, 0.24, -district)*liv);
    alb *= 1.0 + k*(h21(cell*1.7)-0.5)*1.1;
    alb *= 1.0 - k*gap*0.6 - (1.0-k)*0.10;
    alb *= 0.8 + 0.4*noise3(o*41.0 + vSeed);
    float canyon = smoothstep(0.045, 0.030, abs(lat));
    alb *= 1.0 - 0.85*canyon;
    float cl = h21(vec2(floor(lon*300.0), floor(lat*300.0)));
    emis += canyon*mix(vec3(1.0,0.55,0.18), vec3(0.2,0.8,1.0), step(0.7, cl))*(0.22 + 1.6*step(0.86, cl)*sat(1.0-fw*300.0));
    // night-side districts of light
    float night = smoothstep(0.12, -0.18, NoL);
    float city = smoothstep(0.02, 0.30, fbm3(o*9.0 + 31.0 + vSeed, 4));
    float spark = h31(floor(o*190.0));
    emis += night*city*vec3(1.0,0.62,0.24)*(0.10 + 0.9*step(0.80, spark)*sat(1.0-fw*190.0*0.7));
    emis += night*smoothstep(0.1,0.35,fbm3(o*13.0 + 71.0, 3))*vec3(0.12,0.55,0.95)*0.16;
    // vented gas catching light at the limb
    float rim = pow(1.0 - sat(dot(N,V)), 3.0);
    emis += rim*mix(vec3(0.10,0.50,0.75), vec3(0.45,0.18,0.85), sat(o.y*0.5+0.5))*(0.10 + 0.55*sat(NoL+0.3));
  }
  float spec = pow(sat(dot(N, normalize(uSunDir+V))), 40.0)*0.35;
  float back = pow(1.0 - sat(dot(N,V)), 2.2)*sat(dot(-V, uSunDir)*0.8+0.4)*sat(NoL*2.0+0.5);
  emis += back*vec3(1.0,0.78,0.55)*1.5;
  vec3 direct = (alb/PI + spec*0.2)*uSunCol*sat(NoL);
  vec3 amb = alb*(vec3(0.020,0.016,0.040) + uFillCol*0.18);
  gDirect = vec4(direct + emis, 1.0);
  gAmbient = vec4(amb, 1.0);
  gNormal = vec4(0.0);
}`;

const ARM_PLUME_VERT = /* glsl */`
in vec3 iStart; in vec3 iColor; in vec2 iData;  // length, seed
uniform vec3 uAxis; uniform float uPix, uR0, uI;
out vec2 vQ; out vec3 vCol; out float vK; out float vViewZ; out float vLen; flat out float vSeed;
void main(){
  float s = uv.y;
  vec3 start = (modelMatrix*vec4(iStart,1.0)).xyz;
  vec3 p = start + uAxis*s*iData.x;
  float dist = length(p);
  vec3 side = normalize(cross(uAxis, p));
  float wTrue = uR0*mix(1.0, 3.6, s);
  float w = max(wTrue, dist*uPix*1.5);
  p += side*position.x*w;
  vQ = vec2(position.x, s); vCol = iColor; vSeed = iData.y; vLen = iData.x;
  vK = uI*pow(wTrue/w, 0.6);
  vec4 mv = viewMatrix*vec4(p,1.0);
  vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}`;

const ARM_PLUME_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vQ; in vec3 vCol; in float vK; in float vViewZ; in float vLen; flat in float vSeed;
uniform float uTime;
${GLSL_TRANS}
${GLSL_NOISE}
out vec4 o;
void main(){
  if(vViewZ > sceneViewZ()) discard;
  float x = vQ.x, s = vQ.y;
  float tt = mod(uTime, 40.0);
  float fil = 0.75 + 0.5*noise2(vec2(x*3.5 + vSeed, s*26.0 - tt*10.0));
  float sheath = exp(-x*x*5.0)*exp(-s*3.0)*fil;
  float core = exp(-x*x*34.0)*exp(-s*7.0);
  float tail = (1.0-smoothstep(0.7,1.0,s))*smoothstep(0.0, 0.015, s);
  vec3 c = vCol*sheath*5.0 + mix(vCol, vec3(1.0), 0.45)*core*7.0;
  o = vec4(c*tail*vK, 0.0);
}`;

const ARM_GLINT_VERT = /* glsl */`
in vec3 aColor; uniform float uPix, uR, uI;
out vec3 vCol; out float vViewZ;
void main(){
  vec4 w = modelMatrix*vec4(position,1.0);
  vec4 mv = viewMatrix*w;
  float dist = length(w.xyz);
  float pxR = uR/(dist*uPix);                   // radius of the hull in pixels
  float k = clamp(1.6 - pxR*0.16, 0.12, 1.4);
  vViewZ = -mv.z - uR*1.3;
  vCol = aColor*k*uI;
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(5.0 + pxR*0.5, 5.0, 26.0);
}`;
const ARM_GLINT_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec3 vCol; in float vViewZ;
${GLSL_TRANS}
out vec4 o;
void main(){
  if(vViewZ > sceneViewZ()) discard;
  vec2 q = gl_PointCoord*2.0-1.0; float r2 = dot(q,q);
  if(r2 > 1.0) discard;
  o = vec4(vCol*(exp(-r2*9.0)*1.8 + exp(-r2*2.5)*0.18), 0.0);
}`;

const ARM = {};

// sphere with the polar axis on +Y plus eight continent-sized radiator wings
function armadaHull() {
  const sph = new THREE.SphereGeometry(1, 72, 48);
  const pos = [], nor = [], wing = [], idx = [];
  const P = sph.attributes.position, N = sph.attributes.normal;
  for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); wing.push(0); }
  for (let i = 0; i < sph.index.count; i++) idx.push(sph.index.getX(i));
  const R = new Rand(515);
  for (let k = 0; k < 9; k++) {
    const lat = (k % 2 ? 1 : -1) * R.r(0.22, 0.75), lon = k / 9 * TAU + R.r(-0.25, 0.25), span = R.r(0.2, 0.34), h = R.r(0.13, 0.24);
    const steps = 5;
    for (let s = 0; s < steps; s++) {
      const f0 = s / steps, f1 = (s + 0.86) / steps;
      const dir = (f) => { const lo = lon - span / 2 + span * f; return v3(Math.cos(lat) * Math.cos(lo), Math.sin(lat), Math.cos(lat) * Math.sin(lo)); };
      const a = dir(f0), b = dir(f1);
      const lean = v3(0, -Math.sign(lat) * 0.55, 0);
      const q = [a.clone().multiplyScalar(1.004), b.clone().multiplyScalar(1.004), b.clone().add(b.clone().add(lean).multiplyScalar(h)), a.clone().add(a.clone().add(lean).multiplyScalar(h))];
      const n = new V3().crossVectors(vsub(q[1], q[0]), vsub(q[3], q[0])).normalize();
      const base = pos.length / 3;
      for (const p of q) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); wing.push(1); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setIndex(idx);
  return g;
}

// keepClear: world points the camera passes through
function buildArmada(keepClear) {
  const N = WSG.N, A = new V3().crossVectors(N, WSG.n).normalize(), B = new V3().crossVectors(N, A).normalize();
  const R = new Rand(2027);
  const fleets = ['Na', 'H', 'Ar', 'Xe', 'Li', 'O'];
  const ships = [];
  const centre = (s) => vmul(N, s).addScaledVector(A, 3.0e7 * (Math.sin(s / 2.1e8 + 0.9) - Math.sin(0.9))).addScaledVector(B, 2.2e7 * (Math.cos(s / 3.3e8) - 1.0));
  let guard = 0;
  while (ships.length < 760 && guard++ < 30000) {
    const x = R.r(-1, 1);
    const s = x < 0 ? -Math.pow(-x, 1.7) * 2.4e9 : Math.pow(x, 1.9) * 9.0e8;
    const rad = 1.6e7 + 0.055 * Math.abs(s);
    const a = R.r(0, TAU), r = Math.pow(R.r(0, 1), 0.6) * rad;
    const p = WS.center.clone().add(centre(s)).addScaledVector(A, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r);
    if (p.distanceTo(WS.center) < 3.2e7) continue;
    if (p.distanceTo(PLANET.center) < 1.05e8) continue;
    if (keepClear.some((q) => q.distanceTo(p) < 3.6e7)) continue;
    if (ships.some((o) => o.p.distanceTo(p) < 9.0e6)) continue;
    // squadrons of one propellant travel together
    const sq = Math.floor((s + 3e9) / 5.5e7) * 7 + Math.floor((a / TAU) * 3);
    const fl = fleets[Math.floor(ihash(sq, 11, 5) * fleets.length) % fleets.length];
    ships.push({ p, col: LINES[fl], size: R.r(0.9, 1.08), spin: R.r(0, TAU), seed: R.r(0, 100) });
  }
  ARM.ships = ships;
  ARM.group = new THREE.Group(); ARM.trans = new THREE.Group();
  const Rw = WS.radius;
  // hulls
  const hullMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: ARM_VERT, fragmentShader: ARM_FRAG, uniforms: { uSunDir: U.uSunDir, uSunCol: U.uSunCol, uFillCol: U.uFillCol, uTime: U.uTime }, side: THREE.DoubleSide });
  const hulls = new THREE.InstancedMesh(armadaHull(), hullMat, ships.length);
  const qa = new Quat().setFromUnitVectors(v3(0, 1, 0), N);
  const M = new M4();
  ships.forEach((s, i) => {
    const q = qa.clone().multiply(new Quat().setFromAxisAngle(v3(0, 1, 0), s.spin));
    M.compose(s.p, q, v3(Rw * s.size, Rw * s.size, Rw * s.size));
    hulls.setMatrixAt(i, M);
  });
  hulls.frustumCulled = false;
  ARM.group.add(hulls);
  // plumes, for the armada and (as a far-field stand-in) the glint of our own world-ship
  const quad = new THREE.InstancedBufferGeometry();
  const qp = [], quv = [], qi = [];
  const SEG = 6;
  for (let j = 0; j <= SEG; j++) { qp.push(-1, j / SEG, 0, 1, j / SEG, 0); quv.push(0, j / SEG, 1, j / SEG); }
  for (let j = 0; j < SEG; j++) { const b = j * 2; qi.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  quad.setAttribute('position', new THREE.Float32BufferAttribute(qp, 3));
  quad.setAttribute('uv', new THREE.Float32BufferAttribute(quv, 2));
  quad.setIndex(qi);
  const iStart = [], iColor = [], iData = [];
  for (const s of ships) {
    const st = s.p.clone().addScaledVector(N, -Rw * s.size);
    iStart.push(st.x, st.y, st.z); iColor.push(...s.col); iData.push(Rw * s.size * R.r(5.5, 8.5), s.seed);
  }
  quad.setAttribute('iStart', new THREE.InstancedBufferAttribute(new Float32Array(iStart), 3));
  quad.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(iColor), 3));
  quad.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(iData), 2));
  quad.instanceCount = ships.length;
  ARM.plumeMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: ARM_PLUME_VERT, fragmentShader: ARM_PLUME_FRAG,
    uniforms: Object.assign({ uAxis: { value: N.clone().negate() }, uPix: { value: 0.0006 }, uR0: { value: 5.2e5 }, uI: { value: 1 } }, TRANS),
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const plumes = new THREE.Mesh(quad, ARM.plumeMat); plumes.frustumCulled = false;
  ARM.trans.add(plumes);
  // drive glare points
  const gp = [], gc = [];
  const all = ships.concat([{ p: WS.center, col: LINES.Na, size: 1 }]);
  for (const s of all) { const st = s.p.clone().addScaledVector(N, -Rw * s.size * 1.04); gp.push(st.x, st.y, st.z); gc.push(...s.col); }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  gg.setAttribute('aColor', new THREE.Float32BufferAttribute(gc, 3));
  ARM.glintMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: ARM_GLINT_VERT, fragmentShader: ARM_GLINT_FRAG,
    uniforms: Object.assign({ uPix: { value: 0.0006 }, uR: { value: Rw }, uI: { value: 1 } }, TRANS),
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false,
  });
  const glints = new THREE.Points(gg, ARM.glintMat); glints.frustumCulled = false;
  ARM.trans.add(glints);
}
