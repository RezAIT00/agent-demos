// ------------------------------------------------------- GPU light bake -----
// Three 3D light volumes over the core grid, computed by voxel ray marching:
//  A: r = sun visibility, g = sky visibility (cosine weighted, leaves translucent)
//  B: one-bounce indirect light from sunlit + skylit surfaces (coloured)
//  C: emissive light (lava, lava fall, ore clusters, windows, lanterns) with soft occlusion
const MAXL = 256;
const BAKE_FRAG = /* glsl */`
precision highp float;
precision highp sampler3D;
${LAYER_DEFINES}
#define PI 3.14159265359
uniform sampler3D uOcc; uniform sampler3D uVolA;
uniform ivec3 uDim; uniform int uSlice; uniform int uPass; uniform int uIter;
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSHc[9];
uniform vec3 uAlb[32];
uniform vec3 uSkyDirs[32]; uniform vec3 uSphDirs[48];
uniform vec4 uLPos[${MAXL}]; uniform vec4 uLCol[${MAXL}]; uniform int uNL;
in vec2 vUv;

int blockAt(ivec3 c){
  if (c.y < 0) return B_STONE;
  if (c.x < 0 || c.z < 0 || c.x >= uDim.x || c.z >= uDim.z || c.y >= uDim.y) return B_AIR;
  return int(texelFetch(uOcc, c, 0).r*255.0 + 0.5);
}
bool opaqueId(int b){ return b != B_AIR && b != B_WATER && b != B_FALLS && b != B_LEAVES && b != B_PINE; }
float transId(int b){ return (b == B_LEAVES || b == B_PINE) ? 0.42 : (b == B_WATER ? 0.85 : (b == B_FALLS ? 0.5 : 1.0)); }
vec3 shIrr(vec3 n){
  return uSHc[0]*0.282095 + uSHc[1]*0.488603*n.y + uSHc[2]*0.488603*n.z + uSHc[3]*0.488603*n.x
    + uSHc[4]*1.092548*n.x*n.y + uSHc[5]*1.092548*n.y*n.z + uSHc[6]*0.315392*(3.0*n.z*n.z - 1.0)
    + uSHc[7]*1.092548*n.x*n.z + uSHc[8]*0.546274*(n.x*n.x - n.y*n.y);
}
int march(vec3 ro, vec3 rd, float maxT, out ivec3 hit, out ivec3 prev, out float trans){
  ivec3 c = ivec3(floor(ro));
  ivec3 st = ivec3(sign(rd));
  vec3 inv = 1.0/max(abs(rd), vec3(1e-6));
  vec3 fc = vec3(c);
  vec3 tMax = vec3(rd.x > 0.0 ? fc.x + 1.0 - ro.x : ro.x - fc.x, rd.y > 0.0 ? fc.y + 1.0 - ro.y : ro.y - fc.y, rd.z > 0.0 ? fc.z + 1.0 - ro.z : ro.z - fc.z)*inv;
  trans = 1.0; hit = c; prev = c;
  for (int i = 0; i < uIter; i++){
    prev = c;
    float t;
    if (tMax.x < tMax.y && tMax.x < tMax.z){ t = tMax.x; c.x += st.x; tMax.x += inv.x; }
    else if (tMax.y < tMax.z){ t = tMax.y; c.y += st.y; tMax.y += inv.y; }
    else { t = tMax.z; c.z += st.z; tMax.z += inv.z; }
    if (t > maxT) return 0;
    if (c.y >= uDim.y || c.x < 0 || c.z < 0 || c.x >= uDim.x || c.z >= uDim.z) return 0;
    int b = blockAt(c);
    if (opaqueId(b)){ hit = c; return 1; }
    trans *= transId(b);
    if (trans < 0.02){ hit = c; return 2; }
  }
  return 0;
}
const vec3 JIT[4] = vec3[4](vec3(0.5, 0.3, -0.4), vec3(-0.4, 0.5, 0.3), vec3(0.2, -0.5, 0.5), vec3(-0.3, -0.2, -0.6));
void main(){
  ivec3 c = ivec3(int(gl_FragCoord.x), int(gl_FragCoord.y), uSlice);
  int b = blockAt(c);
  bool open = !opaqueId(b);
  if (!open){
    if (!opaqueId(blockAt(c + ivec3(1,0,0))) || !opaqueId(blockAt(c - ivec3(1,0,0))) || !opaqueId(blockAt(c + ivec3(0,1,0))) ||
        !opaqueId(blockAt(c - ivec3(0,1,0))) || !opaqueId(blockAt(c + ivec3(0,0,1))) || !opaqueId(blockAt(c - ivec3(0,0,1)))) open = true;
  }
  if (!open){ gl_FragColor = vec4(0.0); return; }
  vec3 p = vec3(c) + 0.5;
  ivec3 h, pv; float tr;
  if (uPass == 0){
    int r = march(p, uSun, 900.0, h, pv, tr);
    float sunVis = r == 0 ? tr : 0.0;
    float sky = 0.0;
    for (int i = 0; i < 32; i++){ int rr = march(p, uSkyDirs[i], 72.0, h, pv, tr); if (rr == 0) sky += tr; }
    gl_FragColor = vec4(sunVis, sky/32.0, 0.0, 1.0);
  } else if (uPass == 1){
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 48; i++){
      vec3 d = uSphDirs[i];
      int r = march(p, d, 48.0, h, pv, tr);
      if (r == 1){
        int hb = blockAt(h);
        vec3 n = vec3(pv - h);
        vec4 va = texelFetch(uVolA, pv, 0);
        float ndl = max(dot(n, uSun), 0.0);
        vec3 E = uSunCol*ndl*va.r + shIrr(n)*va.g;
        vec3 alb = uAlb[hb];
        if (hb == B_GRASS && n.y < 0.5) alb = uAlb[B_DIRT];
        acc += alb*(1.0/PI)*E*tr;
      }
    }
    gl_FragColor = vec4(acc/48.0, 1.0);
  } else {
    vec3 acc = vec3(0.0);
    for (int l = 0; l < ${MAXL}; l++){
      if (l >= uNL) break;
      vec3 lp = uLPos[l].xyz; float rad = uLPos[l].w;
      vec3 dv = lp - p; float d = length(dv);
      float range = uLCol[l].w;
      if (d > range) continue;
      float vis = 0.0;
      for (int s = 0; s < 4; s++){
        vec3 tg = lp + JIT[s]*rad*0.6;
        vec3 dd = tg - p; float len = length(dd);
        if (len < 0.7){ vis += 1.0; continue; }
        int r = march(p, dd/len, len - 0.6, h, pv, tr);
        vis += r == 0 ? tr : 0.0;
      }
      vis *= 0.25;
      float fall = 1.0/(d*d + rad*rad)*(1.0 - smoothstep(range*0.55, range, d));
      acc += uLCol[l].rgb*vis*fall;
    }
    gl_FragColor = vec4(acc, 1.0);
  }
}
`;

const BLOCK_ALBEDO = (() => {
  const a = Array.from({ length: 32 }, () => [0.3, 0.3, 0.3]);
  a[B.STONE] = [0.29, 0.28, 0.27]; a[B.DIRT] = [0.21, 0.14, 0.085]; a[B.GRASS] = [0.12, 0.20, 0.045]; a[B.SAND] = [0.52, 0.44, 0.31];
  a[B.GRAVEL] = [0.30, 0.28, 0.25]; a[B.SNOW] = [0.85, 0.88, 0.93]; a[B.LOG] = [0.22, 0.16, 0.11]; a[B.LEAVES] = [0.10, 0.19, 0.04];
  a[B.PINE] = [0.04, 0.10, 0.05]; a[B.PLANKS] = [0.33, 0.22, 0.12]; a[B.COBBLE] = [0.30, 0.29, 0.27]; a[B.GLASS] = [0.2, 0.2, 0.2];
  a[B.ROOF] = [0.15, 0.11, 0.09]; a[B.FARM] = [0.14, 0.09, 0.055]; a[B.ORE_B] = [0.2, 0.25, 0.4]; a[B.ORE_R] = [0.4, 0.15, 0.12];
  a[B.ORE_G] = [0.45, 0.36, 0.2]; a[B.LAVA] = [0.1, 0.05, 0.03]; a[B.BASALT] = [0.12, 0.11, 0.11]; a[B.MOSSY] = [0.16, 0.21, 0.08];
  a[B.LANTERN] = [0.3, 0.25, 0.2]; a[B.TIMBER] = [0.15, 0.10, 0.06]; a[B.PATH] = [0.30, 0.24, 0.17]; a[B.DOOR] = [0.2, 0.13, 0.08];
  a[B.PINELOG] = [0.22, 0.13, 0.08];
  return a;
})();

function buildLightList() {
  const L = [];
  const [px, pz] = CAVE.pool;
  for (const [ox, oz] of [[0, 0], [2.6, 1.4], [-2.1, -2.0], [1.4, -2.6], [-2.4, 2.2]]) L.push({ p: [px + ox, 43.2, pz + oz], r: 1.6, c: [1.0, 0.28, 0.05], i: 34, range: 36 });
  for (const y of [44, 47.5, 51, 54.5]) L.push({ p: [CAVE.fallX + 1.7, y, (CAVE.fallZ0 + CAVE.fallZ1) / 2 + 0.5], r: 1.5, c: [1.0, 0.32, 0.06], i: 24, range: 32 });
  const clusters = new Map();
  for (const [x, y, z, t] of ORE_CELLS) {
    let ax = 0, ay = 0, az = 0, n = 0;
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (getB(x + a, y + b, z + c) === B.AIR) { ax += a; ay += b; az += c; n++; }
    if (!n) continue;
    const key = `${t}_${Math.floor(x / 3)}_${Math.floor(y / 3)}_${Math.floor(z / 3)}`;
    const c = clusters.get(key) || { t, sx: 0, sy: 0, sz: 0, n: 0 };
    c.sx += x + 0.5 + ax / n * 0.95; c.sy += y + 0.5 + ay / n * 0.95; c.sz += z + 0.5 + az / n * 0.95; c.n++;
    clusters.set(key, c);
  }
  for (const c of clusters.values()) {
    const col = c.t === B.ORE_B ? [0.09, 0.25, 0.6] : c.t === B.ORE_R ? [1.0, 0.10, 0.05] : [1.0, 0.46, 0.10];
    L.push({ p: [c.sx / c.n, c.sy / c.n, c.sz / c.n], r: 0.6, c: col, i: Math.min(0.7 * c.n, 3.5), range: 8 });
  }
  for (const l of LIGHTS) L.push(l);
  if (L.length > MAXL) { console.warn('too many lights', L.length); L.length = MAXL; }
  return L;
}

const VOL = {};
async function bakeVolumes(renderer) {
  const occ = new THREE.Data3DTexture(blocks, WX, WY, WZ);
  occ.format = THREE.RedFormat; occ.type = THREE.UnsignedByteType;
  occ.minFilter = occ.magFilter = THREE.NearestFilter; occ.unpackAlignment = 1; occ.generateMipmaps = false; occ.needsUpdate = true;
  const mk = () => {
    const rt = new THREE.WebGL3DRenderTarget(WX, WY, WZ, { type: THREE.HalfFloatType, depthBuffer: false });
    const t = rt.texture; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.generateMipmaps = false;
    return rt;
  };
  const vA = mk(), vB = mk(), vC = mk();
  // ray directions
  const skyDirs = [], sphDirs = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 32; i++) { const u = (i + 0.5) / 32, r = Math.sqrt(u), ph = i * ga; skyDirs.push(new THREE.Vector3(r * Math.cos(ph), Math.sqrt(1 - u), r * Math.sin(ph))); }
  for (let i = 0; i < 48; i++) { const y = 1 - 2 * (i + 0.5) / 48, r = Math.sqrt(1 - y * y), ph = i * ga; sphDirs.push(new THREE.Vector3(r * Math.cos(ph), y, r * Math.sin(ph))); }
  const lights = buildLightList();
  const lpos = [], lcol = [];
  for (let i = 0; i < MAXL; i++) {
    const l = lights[i];
    if (l) { lpos.push(new THREE.Vector4(l.p[0] - OX, l.p[1], l.p[2] - OZ, l.r)); lcol.push(new THREE.Vector4(l.c[0] * l.i, l.c[1] * l.i, l.c[2] * l.i, l.range)); }
    else { lpos.push(new THREE.Vector4()); lcol.push(new THREE.Vector4()); }
  }
  const mat = new THREE.ShaderMaterial({
    vertexShader: FS_VERT, fragmentShader: BAKE_FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      uOcc: { value: occ }, uVolA: { value: vA.texture }, uDim: { value: [WX, WY, WZ] }, uSlice: { value: 0 }, uPass: { value: 0 }, uIter: { value: 1200 },
      uSun: { value: SUN.clone() }, uSunCol: { value: new THREE.Vector3(...SKY.sunIrr) }, uSHc: { value: SKY.sh },
      uAlb: { value: BLOCK_ALBEDO.map(a => new THREE.Vector3(...a)) }, uSkyDirs: { value: skyDirs }, uSphDirs: { value: sphDirs },
      uLPos: { value: lpos }, uLCol: { value: lcol }, uNL: { value: Math.min(lights.length, MAXL) },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const dummy = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); dummy.needsUpdate = true;
  const passes = [[0, vA], [1, vB], [2, vC]];
  for (const [pass, rt] of passes) {
    mat.uniforms.uPass.value = pass;
    mat.uniforms.uVolA.value = pass === 0 ? dummy : vA.texture;   // never sample the volume being written
    for (let z = 0; z < WZ; z++) {
      mat.uniforms.uSlice.value = z;
      renderer.setRenderTarget(rt, z);
      renderer.render(scene, cam);
      if ((z & 31) === 31) { renderer.getContext().finish(); await tick(); loadBar(0.55 + 0.3 * ((pass * WZ + z) / (3 * WZ))); }
    }
    logT(`bake pass ${pass} done`);
  }
  renderer.setRenderTarget(null);
  VOL.A = vA.texture; VOL.B = vB.texture; VOL.C = vC.texture; VOL.occ = occ;
  VOL.nLights = lights.length;
  logT(`bake: ${lights.length} lights`);
}
