// ---------------------------------------------------------------------------
// Rope drawing: instanced ribbons widened to at least ~1.3 pixels, with the
// lost width returned as coverage, so fine lines neither shimmer nor break up.
// ---------------------------------------------------------------------------
const VS_ROPE = GLSL_PREC + `
in vec3 position; in vec4 iA; in vec4 iB; in vec4 iM;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform float uPixelAngle;
out vec3 vWorld; out vec3 vSide; out vec3 vAxis; out float vAcross; out float vCover; out float vU; out float vMat; out float vR; out vec3 vObj; out vec4 vAux;
void main(){
  vec3 A = (modelMatrix*vec4(iA.xyz,1.0)).xyz, B = (modelMatrix*vec4(iB.xyz,1.0)).xyz;
  vec3 axis = B - A; float len = length(axis); axis = len > 1e-5 ? axis/len : vec3(0.0,1.0,0.0);
  float t = position.y; vec3 P = mix(A,B,t);
  float r = iA.w;
#ifdef ROPE_SHADOW
  float rr = max(r, 0.0125);
#else
  float dist = length(cameraPosition - P);
  float rr = max(r, dist*uPixelAngle*0.66);
#endif
  vCover = clamp(r/rr, 0.0, 1.0);
  vec3 toCam = normalize(cameraPosition - P);
  vec3 side = cross(axis, toCam); float sl = length(side); side = sl > 1e-4 ? side/sl : normalize(cross(axis, vec3(1.0,0.0,0.0)));
  P += axis*(t*2.0-1.0)*min(rr*0.55, 0.035);
  P += side*position.x*rr;
  vWorld = P; vSide = side; vAxis = axis; vAcross = position.x; vU = iM.z + t*iM.w; vMat = iM.x; vR = r;
  vObj = vec3(0.0); vAux = vec4(0.0);
  gl_Position = projectionMatrix*viewMatrix*vec4(P,1.0);
}`;

const FS_ROPE_SHADOW = GLSL_PREC + GLSL_COMMON + `
in float vCover; in float vU; out vec4 o;
void main(){ if(ign(gl_FragCoord.xy) > vCover*1.15 + 0.12) discard; o = vec4(1.0); }`;

const FS_ROPE = GLSL_PREC + GLSL_COMMON + GLSL_ATM + GLSL_SKY + GLSL_SHADOW + GLSL_CLOUDSHADOW + GLSL_LIGHTS + GLSL_BRDF + GLSL_IBL + GLSL_FORWARDFOG + `
in vec3 vWorld; in vec3 vSide; in vec3 vAxis; in float vAcross; in float vCover; in float vU; in float vMat; in float vR;
out vec4 o;
uniform vec3 uCamPos, uKeyDir, uKeyColor, uBoltLight, uBoltDir; uniform float uWet, uPixelAngle; uniform vec4 uClipPlane;
void main(){
  if(uClipPlane.y > 0.5 && vWorld.y < uClipPlane.w) discard;
  vec3 V = normalize(uCamPos - vWorld);
  float aa = max(fwidth(vAcross), 1e-4);
  float edge = clamp((1.0 - abs(vAcross))/aa + 0.5, 0.0, 1.0);
  float alpha = edge*pow(vCover, 0.92);
  if(alpha < 0.004) discard;
  float ac = clamp(vAcross, -0.98, 0.98);
  vec3 front = normalize(V - vAxis*dot(V, vAxis));
  vec3 N = normalize(vSide*ac + front*sqrt(max(0.0, 1.0-ac*ac)));
  int m = int(vMat+0.5);
  vec3 alb = m==1 ? vec3(0.225,0.170,0.096) : vec3(0.019,0.0145,0.0105);
  float rough = m==1 ? 0.86 : 0.50;
  float theta = asin(ac);                       // angle round the rope as seen
  float px = fwidth(vU);
  if(m==2){
    // serving: spunyarn wound hard and close, tarred
    float pitch = max(vR*0.46, 0.012); float res = (1.0 - smoothstep(0.25, 0.75, px/pitch))*vCover;
    float w = fract(vU/pitch + theta/TAU);
    float ridge = sin(w*PI);
    alb *= mix(1.0, 0.45 + 0.95*ridge, res);
    N = normalize(N + vAxis*(cos(w*PI))*0.75*res);
    rough = 0.42;
  } else {
    // right-handed three-strand lay: each strand a rounded ridge with a dark cuntline between
    float pitch = max(vR*7.6, 0.03); float res = (1.0 - smoothstep(0.14, 0.52, px/pitch))*smoothstep(0.55, 1.0, vCover);
    float phase = (vU/pitch - theta/TAU)*3.0;
    float f = fract(phase);
    float ridge = sqrt(max(sin(f*PI), 0.0));
    float yarn = 0.5 + 0.5*sin((vU/pitch*3.0 + theta/TAU*7.0)*TAU*4.0);
    float yres = (1.0 - smoothstep(0.05, 0.2, px/pitch))*res;
    alb *= mix(1.0, 0.30 + 0.92*ridge, res);
    alb *= 1.0 + (yarn - 0.5)*0.34*yres;
    N = normalize(N + (vAxis*0.80 - vSide*0.45)*cos(f*PI)*res*0.85);
    // loose fibres catching the light at the edge of hemp
    if(m==1){ float fz = vnoise(vec2(vU*260.0, theta*9.0)); alb *= 1.0 + (fz-0.5)*0.5*yres; alpha *= 1.0 - smoothstep(0.82, 1.0, abs(ac))*step(0.62, fz)*yres*0.8; }
  }
  float grimeN = vnoise3(vWorld*2.3);
  alb *= 0.76 + 0.48*grimeN;
  // tar weathered brown where the sun gets at it
  if(m!=1) alb = mix(alb, vec3(0.058,0.037,0.019), smoothstep(0.55, 0.85, vnoise3(vWorld*0.8+5.0))*0.45);
  float wet = clamp(uWet*1.1, 0.0, 1.0); alb *= mix(1.0, 0.55, wet*(m==1?1.0:0.4)); rough = mix(rough, 0.22, wet*0.85);
  float rot = ign(gl_FragCoord.xy + uSubSample*vec2(31.0,17.0))*TAU;
  float sh = keyShadow(vWorld, N, rot, 6);
  float cs = cloudShadowAt(vWorld, uKeyDir);
  vec3 E = uKeyColor*sh*cs;
  vec3 col = brdfLight(N, V, uKeyDir, alb, rough, 0.0, E);
  col += alb*shIrradiance(N)/PI*0.95;
  col += alb*E*pow(max(dot(-V, uKeyDir),0.0), 6.0)*(m==1?0.35:0.07);
  // beads of water strung along wet lines catch the light
  if(uWet > 0.25){ float bead = step(0.965 - uWet*0.02, vnoise(vec2(vU*38.0, floor(theta*2.0))))*smoothstep(0.3,0.8,vCover); col += bead*uWet*(shIrradiance(V)*0.06 + E*0.02); }
  col += alb*uBoltLight*0.06;
  for(int i=0;i<uNumLights;i++){
    if(uLightMeta[i].x > 0.5) continue;
    vec3 d = uLightPos[i].xyz - vWorld; float d2 = dot(d,d); float rg = uLightPos[i].w; if(d2 > rg*rg) continue;
    float msk = lightMask(i, -d); if(msk <= 0.0) continue;
    vec3 L = d*inversesqrt(d2); vec3 Ei = uLightCol[i].rgb*lightAtten(d2, uLightMeta[i].z, rg)*msk;
    col += brdfLight(N, V, L, alb, rough, 0.0, Ei) + alb*Ei*0.03;
  }
  col = forwardFog(col, vWorld, uCamPos, 1.0);
  o = vec4(col*alpha, alpha);
}`;

function makeRopeGeometry(capacity, dynamic) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const data = new Float32Array(capacity * 12);
  const ib = new THREE.InstancedInterleavedBuffer(data, 12);
  if (dynamic) ib.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0));
  g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  g.setAttribute('iM', new THREE.InterleavedBufferAttribute(ib, 4, 8));
  g.instanceCount = capacity;
  return { g, data, ib };
}

function makeDeadeyeGeo() {
  const G = new Geo();
  G.lathe([[0, -0.042], [0.07, -0.044], [0.094, -0.02], [0.094, 0.02], [0.07, 0.044], [0, 0.042]], 20, new THREE.Matrix4().makeRotationX(Math.PI / 2), { mat: MAT.BLACKWOOD });
  G.add(new THREE.TorusGeometry(0.097, 0.014, 6, 24), new THREE.Matrix4(), { mat: MAT.IRON });
  for (const [x, y] of [[-0.036, -0.02], [0.036, -0.02], [0, 0.036]]) G.cyl(V3(x, y, -0.048), V3(x, y, 0.048), 0.015, 0.015, 8, { mat: MAT.PLAIN, tint: [0.003, 0.003, 0.002], p1: 0.9 });
  return G.build();
}

class RigSystem {
  constructor(world, rig, decor = []) {
    this.world = world; this.rig = rig; this.R = rig.R;
    const R = this.R;
    // work out how many ribbon segments each rope needs
    const segCount = r => (r.nodes.length - 1) * r.seg;
    const stat = R.ropes.filter(r => !r.dynamic), dyn = R.ropes.filter(r => r.dynamic);
    this.stat = stat; this.dyn = dyn;
    const mk = (list, dynamic) => {
      let n = 0; for (const r of list) { r.at = n; r.count = segCount(r); n += r.count; }
      const buf = makeRopeGeometry(Math.max(n, 1), dynamic);
      return buf;
    };
    this.sbuf = mk(stat, false);
    this.dbuf = mk(dyn, true);
    const vs = VS_ROPE;
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: FS_ROPE, uniforms: autoUniforms(vs + FS_ROPE),
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    });
    const smat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: FS_ROPE_SHADOW, defines: { ROPE_SHADOW: '' }, uniforms: autoUniforms(vs), side: THREE.DoubleSide });
    // served eyes and baggywrinkle: static dressing over the standing rigging
    this.xbuf = makeRopeGeometry(Math.max(decor.length, 1), false);
    {
      const d = this.xbuf.data; let u = 0;
      decor.forEach((s, i) => { const L = s.a.distanceTo(s.b); d.set([s.a.x, s.a.y, s.a.z, s.r, s.b.x, s.b.y, s.b.z, s.r, s.mat, 0, u, L], i * 12); u += L; });
    }
    this.decorCount = decor.length;
    for (const buf of [this.sbuf, this.dbuf, this.xbuf]) {
      const fm = new THREE.Mesh(buf.g, this.mat); fm.frustumCulled = false; fm.renderOrder = 2; world.shipFx.add(fm);
      const sm = new THREE.Mesh(buf.g, smat); world.add(sm, { gbuf: smat, shadow: smat, pshadow: null, main: false, refl: false, cull: false });
    }
    this.updateDynamicFits();
    this.writeRopes(stat, this.sbuf);
    this.writeRopes(dyn, this.dbuf);
    // blocks and deadeyes as instances
    const blocks = R.fitList.filter(f => f.type === 'block' && !(f.attach && f.attach.type === 'footrope'));
    const dead = R.fitList.filter(f => f.type === 'deadeye');
    this.blockFits = blocks; this.deadFits = dead;
    const nextOf = new Map();
    for (const r of R.ropes) {
      if (r.kind === 'strop') continue;
      for (let i = 0; i < r.nodes.length; i++) {
        const f = r.nodes[i];
        if (!nextOf.has(f)) nextOf.set(f, r.nodes[i + 1] || r.nodes[i - 1]);
      }
    }
    this.nextOf = nextOf;
    const ms = makeMaterialSet({ USE_INSTANCING: '' });
    const inst = (geo, fits) => {
      const g = geo.clone();
      const m = new THREE.InstancedMesh(g, ms.gbuf, Math.max(fits.length, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      // three renames nothing for raw shaders: expose the instance matrix attribute explicitly
      g.setAttribute('instanceMatrix', m.instanceMatrix);
      return m;
    };
    this.blockMesh = inst(makeBlockGeo(), blocks);
    {
      const hitches = R.fitList.filter(f => f.type === 'hitch' && f.used && /^hit:/.test(f.id));
      const hm = inst(makeHitchGeo(), hitches);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion();
      hitches.forEach((f, i) => {
        const dir = V3().subVectors(R.P(f.attach.b), R.P(f.attach.a)).normalize();
        q.setFromUnitVectors(V3(0, 1, 0), dir);
        hm.setMatrixAt(i, m.compose(f.p, q, V3(1, 1, 1)));
      });
      world.add(hm, { gbuf: ms.gbuf, shadow: null, pshadow: null, refl: false, cull: false, cast: false });
      this.hitchCount = hitches.length;
    }
    this.deadMesh = inst(makeDeadeyeGeo(), dead);
    for (const m of [this.blockMesh, this.deadMesh]) world.add(m, { gbuf: ms.gbuf, shadow: ms.shadow, pshadow: null, refl: false, cull: false });
    this.placeBlocks(true);
    this.placeDeadeyes();
    // counts for the notes
    this.counts = this.tally();
  }
  tally() {
    const c = {};
    for (const r of this.R.ropes) c[r.kind] = (c[r.kind] || 0) + 1;
    c.totalLines = this.R.ropes.filter(r => !['strop', 'boltrope', 'lanyard'].includes(r.kind)).length;
    c.blocks = this.R.fitList.filter(f => f.type === 'block' && !(f.attach && f.attach.type === 'footrope')).length;
    c.deadeyes = this.R.fitList.filter(f => f.type === 'deadeye').length;
    c.pinsUsed = this.R.fitList.filter(f => f.type === 'pin' && f.used).length;
    c.fittings = this.R.fitList.length;
    c.segments = this.stat.reduce((a, r) => a + r.count, 0) + this.dyn.reduce((a, r) => a + r.count, 0);
    return c;
  }
  updateDynamicFits() { for (let pass = 0; pass < 3; pass++) for (const f of this.R.fitList) if (f.fn) { const p = f.fn(); f.p.copy(p); } }
  writeRopes(list, buf) {
    const R = this.R, d = buf.data;
    const a = V3(), b = V3(), p = V3(), q = V3();
    for (const r of list) {
      let k = r.at * 12;
      let hidden = false;
      if (r.group) hidden = !this.groupVisible(r.group, r);
      const slack = r.slackFn ? r.slackFn() : r.sag;
      let u = 0;
      const rad = hidden ? 0 : r.r;
      for (let n = 0; n < r.nodes.length - 1; n++) {
        a.copy(R.fits.get(r.nodes[n]).p); b.copy(R.fits.get(r.nodes[n + 1]).p);
        if (r.offset) { a.add(r.offset); b.add(r.offset); }
        const span = a.distanceTo(b), sag = slack * span;
        p.copy(a);
        for (let s = 1; s <= r.seg; s++) {
          const t = s / r.seg;
          q.lerpVectors(a, b, t); q.y -= sag * 4 * t * (1 - t);
          const L = p.distanceTo(q);
          if (hidden) { d[k] = 0; d[k + 1] = -500; d[k + 2] = 0; d[k + 4] = 0; d[k + 5] = -500; d[k + 6] = 0; }
          else { d[k] = p.x; d[k + 1] = p.y; d[k + 2] = p.z; d[k + 4] = q.x; d[k + 5] = q.y; d[k + 6] = q.z; }
          d[k + 3] = rad; d[k + 7] = rad; d[k + 8] = r.mat; d[k + 9] = 0; d[k + 10] = u; d[k + 11] = L;
          u += L; k += 12; p.copy(q);
        }
      }
    }
    buf.ib.needsUpdate = true;
  }
  // gear belonging to a furled sail is stowed with it
  groupVisible(group, rope) {
    const S = this.rig.S; if (!S) return true;
    const set = S.sailSet[group];
    if (set === undefined) return true;
    if (set > 0.045) return true;
    if (rope.kind === 'boltrope') return false;
    if (/buntline|leechline|reef pendant|brail|downhaul|tack lashing/.test(rope.name)) return false;
    return !!YARD_BY_ID[group]; // clewlines and sheets of square sails stay rove, hauled up to the yard
  }
  placeBlocks(all) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V3(0, 1, 0), dir = V3(), s = V3(1, 1, 1);
    this.blockFits.forEach((f, i) => {
      const nx = this.nextOf.get(f.id);
      if (nx) dir.subVectors(this.R.P(nx), f.p); else dir.set(0, 1, 0);
      if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
      q.setFromUnitVectors(up, dir.normalize());
      m.compose(f.p, q, s);
      this.blockMesh.setMatrixAt(i, m);
    });
    this.blockMesh.instanceMatrix.needsUpdate = true;
  }
  placeDeadeyes() {
    const m = new THREE.Matrix4();
    this.deadFits.forEach((f, i) => {
      const y = f.dir.clone().normalize();
      const z = V3(0, 0, 1).addScaledVector(y, -y.z).normalize();
      const x = V3().crossVectors(y, z);
      m.makeBasis(x, y, z).setPosition(f.p);
      this.deadMesh.setMatrixAt(i, m);
    });
    this.deadMesh.instanceMatrix.needsUpdate = true;
  }
  update() {
    this.updateDynamicFits();
    this.writeRopes(this.dyn, this.dbuf);
    this.placeBlocks();
  }
  // Every rope must start and end on a registered fitting, and every fitting must be held by something real.
  check(sails) {
    const R = this.R;
    const report = { ropes: R.ropes.length, lines: this.counts.totalLines, byKind: this.counts, errors: [], checkedEnds: 0, checkedFits: 0, maxEndGap: 0, maxAttachGap: 0 };
    const allBufs = [[this.stat, this.sbuf], [this.dyn, this.dbuf]];
    const endTypes = {
      running: { first: ['spar', 'sailpt', 'eyebolt'], last: ['pin', 'cleat', 'spar'] },
      standing: { first: ['eyebolt', 'spar', 'deadeye'], last: ['eyebolt', 'deadeye', 'hitch'] },
      ratline: { first: ['hitch'], last: ['hitch'] }, lanyard: { first: ['deadeye'], last: ['deadeye'] },
      foot: { first: ['spar', 'eyebolt', 'block'], last: ['spar', 'eyebolt', 'block'] },
      strop: { first: ['spar', 'eyebolt', 'pin'], last: ['block'] }, boltrope: { first: ['sailpt'], last: ['sailpt'] },
    };
    const err = s => { if (report.errors.length < 60) report.errors.push(s); };
    for (const [list, buf] of allBufs) for (const r of list) {
      const f0 = R.fits.get(r.nodes[0]), f1 = R.fits.get(r.nodes[r.nodes.length - 1]);
      const t = endTypes[r.kind];
      if (!t) err(`unknown kind ${r.kind}`);
      else {
        if (!t.first.includes(f0.type)) err(`${r.name}: starts on a ${f0.type}`);
        if (!t.last.includes(f1.type)) err(`${r.name}: ends on a ${f1.type}`);
      }
      for (let i = 1; i < r.nodes.length - 1; i++) {
        const f = R.fits.get(r.nodes[i]);
        if (!['block', 'sailpt', 'hitch', 'spar', 'eyebolt'].includes(f.type)) err(`${r.name}: passes through a ${f.type}`);
      }
      if (r.group && !this.groupVisible(r.group, r)) continue;
      // the drawn ribbon must actually reach both fittings
      const d = buf.data, k0 = r.at * 12, k1 = (r.at + r.count - 1) * 12;
      const off = r.offset || V3();
      const g0 = Math.hypot(d[k0] - f0.p.x - off.x, d[k0 + 1] - f0.p.y - off.y, d[k0 + 2] - f0.p.z - off.z);
      const g1 = Math.hypot(d[k1 + 4] - f1.p.x - off.x, d[k1 + 5] - f1.p.y - off.y, d[k1 + 6] - f1.p.z - off.z);
      report.maxEndGap = Math.max(report.maxEndGap, g0, g1);
      if (g0 > 0.01 || g1 > 0.01) err(`${r.name}: drawn end is ${Math.max(g0, g1).toFixed(3)} m off its fitting`);
      report.checkedEnds += 2;
    }
    const segDist = (p, a, b) => { const ab = V3().subVectors(b, a); const t = sat(V3().subVectors(p, a).dot(ab) / Math.max(ab.lengthSq(), 1e-9)); return V3().copy(a).addScaledVector(ab, t).distanceTo(p); };
    const mastDist = (p, a) => Math.max(0, Math.hypot(p.x - mastXAt(a.mast, p.y, a.sec), p.z) - (MASTS[a.mast].r * (a.sec === 0 ? 1 : a.sec === 1 ? 0.62 : 0.4)));
    const S = this.rig.S;
    for (const f of R.fitList) {
      if (!f.used) continue;
      const a = f.attach; let gap = 0, limit = 0.06;
      if (!a) { err(`fitting ${f.id} hangs in the air`); continue; }
      if (a.type === 'rail') { const rail = R.rails[a.rail]; gap = Math.min(...rail.pts.map(q => q.distanceTo(f.p))); limit = 0.02; }
      else if (a.type === 'mast') { gap = mastDist(f.p, a); limit = 0.2; }
      else if (a.type === 'strop') { gap = R.P(a.parent).distanceTo(f.p); limit = 1.0; if (!R.fits.has(a.parent)) err(`${f.id}: missing strop parent`); }
      else if (a.type === 'yard') { const y = S.yards[a.yard]; gap = Math.max(0, segDist(f.p, onYard(y, -1.0), onYard(y, 1.0)) - y.r); limit = 0.2; }
      else if (a.type === 'sail') { const q = this.rig.sails[a.sail].sample(a.u, a.v, V3(), a.off); gap = q.distanceTo(f.p); limit = 0.01; }
      else if (a.type === 'rope') { gap = segDist(f.p, R.P(a.a), R.P(a.b)); limit = 0.02; }
      else if (a.type === 'lanyard') { gap = Math.abs(R.P(a.other).distanceTo(f.p) - 0.56); limit = 0.02; }
      else if (a.type === 'chainplate') { gap = Math.abs(Math.abs(f.p.z) - (hullHalf(a.x, a.y) + 0.36)); limit = 0.05; }
      else if (a.type === 'hull') { gap = Math.min(Math.abs(Math.abs(f.p.z) - Math.max(hullHalf(Math.min(f.p.x, xStemC(f.p.y) - 0.02), f.p.y), 0.15)), Math.abs(f.p.x - xStemC(f.p.y))); limit = 0.35; }
      else if (a.type === 'bulwark') { gap = Math.abs(Math.abs(f.p.z) - (hullHalf(f.p.x, f.p.y) - 0.14)); limit = 0.12; }
      else if (a.type === 'deck') { gap = Math.abs(f.p.y - walkDeckY(f.p.x, f.p.z)); limit = 0.45; }
      else if (a.type === 'bowsprit') { gap = Math.abs(f.p.y - bowspritAt(f.p.x).y); limit = 0.5; }
      else if (a.type === 'boom') { gap = segDist(f.p, S.spanker.bA, S.spanker.bE); limit = 0.25; }
      else if (a.type === 'gaff') { gap = segDist(f.p, S.spanker.gA, S.spanker.gE); limit = 0.25; }
      else if (a.type === 'top') { const M = MASTS[a.mast]; gap = Math.abs(f.p.y - M.top - 0.09); limit = 0.05; if (Math.abs(f.p.z) > M.topW + 0.05) err(`${f.id}: outside its top`); }
      else if (a.type === 'crosstree') { gap = Math.abs(f.p.y - MASTS[a.mast].tm - 0.03); limit = 0.05; }
      else if (a.type === 'footrope') { gap = 0; }
      else if (a.type === 'cathead') { gap = f.p.distanceTo(V3(27.38, focsY(27.35) + 0.5, Math.sign(f.p.z) * 5.0)); limit = 0.3; }
      else if (a.type === 'striker') { gap = f.p.distanceTo(BOWSPRIT.striker); limit = 0.02; }
      else if (a.type === 'wheel') { const hy = walkDeckY(-29.25, 0) + 0.86; gap = Math.abs(Math.hypot(f.p.y - hy, f.p.z) - 0.84) + Math.max(0, Math.abs(f.p.x + 29.59) - 0.02); limit = 0.03; }
      else err(`${f.id}: unknown attachment ${a.type}`);
      report.checkedFits++;
      report.maxAttachGap = Math.max(report.maxAttachGap, a.type === 'strop' ? 0 : gap);
      if (gap > limit) err(`${f.id} (${a.type}) is ${gap.toFixed(3)} m from its support`);
    }
    report.ok = report.errors.length === 0;
    return report;
  }
}
