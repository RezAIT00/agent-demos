// ===================== entities: shader, models, creatures, drops, particles, block entities =====================
const ENTITY_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv; in vec3 color; in float aKind; in float aLayer;
#ifdef INSTANCED
in mat4 instanceMatrix; in vec4 aInst;
#endif
out vec3 vWorld; out vec3 vN; out vec3 vObj; out vec2 vUv; out vec3 vCol; flat out int vKind; flat out int vLayer; out float vViewZ; out vec4 vInst;
void main(){
  vec4 lp = vec4(position, 1.); vec3 nn = normal;
  #ifdef INSTANCED
  lp = instanceMatrix * lp; nn = mat3(instanceMatrix) * nn; vInst = aInst;
  #else
  vInst = vec4(0.);
  #endif
  vec4 wp = modelMatrix * lp; vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * nn); vObj = position; vUv = uv; vCol = color; vKind = int(aKind + 0.5); vLayer = int(aLayer + 0.5);
  #ifdef INSTANCED
  if (aInst.x >= 0.) vLayer = int(aInst.x + 0.5);
  #endif
  vec4 vp = viewMatrix * wp; vViewZ = -vp.z; gl_Position = projectionMatrix * vp;
}`;
const ENTITY_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec3 vObj; in vec2 vUv; in vec3 vCol; flat in int vKind; flat in int vLayer; in float vViewZ; in vec4 vInst;
uniform vec4 uEntLight; uniform float uHit; uniform float uDissolve; uniform vec3 uGlow; uniform float uVM; uniform float uFixedLight;
layout(location=0) out vec4 o;
vec2 wor2(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int z=-1;z<=1;z++) for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec3 g = vec3(x,y,z); vec3 r = g + h33(i+g) - f; float d = dot(r,r); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return vec2(sqrt(d1), sqrt(d2)); }
void main(){
  if (uDissolve > 0. && vnoise3(vObj*9.) < uDissolve) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(uCamPos - vWorld);
  vec3 alb = vCol; float rough = 0.6, metal = 0., sss = 0., sheen = 0.; vec3 emis = vec3(0.);
  int k = vKind;
  if (k == 1) { // fur: strand noise, darker roots, soft sheen
    float s = vnoise3(vObj*vec3(60., 18., 60.)) * 0.6 + vnoise3(vObj*140.)*0.4;
    alb *= 0.7 + 0.55*s; rough = 0.85; sheen = 0.5; sss = 0.25;
    float fz = 1. - abs(dot(n, V)); alb *= 1. - fz*0.25;
  } else if (k == 2) { float b = abs(fract(vObj.x*60. + vnoise3(vObj*12.)*2.) - 0.5); alb *= 0.8 + 0.3*smoothstep(0.1, 0.4, b); rough = 0.5; sheen = 0.3; }
  else if (k == 3) { // chitin: glossy segmented plates
    float seg = smoothstep(0.03, 0.0, abs(fract(vObj.z*7.) - 0.5) - 0.44); alb *= (1. - seg*0.7) * (0.85 + 0.3*vnoise3(vObj*30.)); rough = 0.22 + seg*0.4; }
  else if (k == 4) { // hollow: bark-stone plates with glowing ember fissures
    vec2 w = wor2(vObj*vec3(7., 4., 7.)); float crack = smoothstep(0.035, 0.0, w.y - w.x);
    alb = vec3(0.05, 0.045, 0.04) * (0.7 + 0.6*vnoise3(vObj*25.)); rough = 0.85;
    float pulse = 0.65 + 0.35*sin(uTime*3. + vObj.y*6.);
    emis = vec3(1.0, 0.32, 0.06) * crack * pulse * 4.5;
  }
  else if (k == 5) { // forged metal with hammer marks & brushing
    float hm = vnoise3(vObj*55.); float br = vnoise3(vObj*vec3(400., 6., 6.));
    rough = 0.22 + hm*0.15 + br*0.08; metal = 1.; alb *= 0.85 + 0.2*hm;
    float edge = smoothstep(0.75, 0.95, abs(dot(n, V)));
  }
  else if (k == 6) { // wood grain along local Y
    float g = sin((vObj.x*40. + vnoise3(vObj*vec3(8., 1., 8.))*6.)*3.) * 0.5 + 0.5; alb *= 0.75 + 0.35*g*(0.8 + 0.4*vnoise3(vObj*vec3(30., 2., 30.))); rough = 0.65; }
  else if (k == 7) { // block face from the material arrays
    vec4 A = texture(uTexA, vec3(vUv, vLayer)); vec4 Nm = texture(uTexN, vec3(vUv, vLayer)); vec4 C = texture(uTexC, vec3(vUv, vLayer));
    if (A.a < 0.3 && vLayer >= ${TX.oak_leaves} && vLayer <= ${TX.willow_leaves}) discard;
    alb = A.rgb * vCol; alb = mix(alb, alb*vec3(0.33, 0.6, 0.2)*2.4, C.a); rough = Nm.a; metal = C.r; emis = A.rgb * C.g * 40.;
    if (vLayer == ${TX.lava}) emis = vec3(1., 0.4, 0.08) * 20.;
  }
  else if (k == 8) { emis = vCol * 22.; alb = vec3(0.); }
  else if (k == 9) { float f = pow(1. - sat(dot(n, V)), 3.); rough = 0.06; alb *= 0.5; emis = vCol * (0.6 + f*4.); }
  else if (k == 10) { rough = 0.5; sss = 0.7; alb *= 0.92 + 0.12*vnoise3(vObj*80.); }
  else if (k == 11) { float wv = sin(vObj.x*260.)*sin(vObj.y*260.); alb *= 0.85 + 0.12*wv + 0.1*vnoise3(vObj*30.); rough = 0.95; sheen = 0.4; }
  else if (k == 12) { alb *= 0.8 + 0.3*vnoise3(vObj*40.); rough = 0.55; }
  else if (k == 13) { // flame
    float t = uTime*6.; float nz = vnoise3(vObj*vec3(18., 9., 18.) - vec3(0., t, 0.)); float hgt = sat(vUv.y);
    vec3 f = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.85, 0.5), sat(1. - hgt*1.2 + nz*0.4));
    if (nz < hgt*0.9 - 0.15) discard; o = vec4(f*(uVM > 0.5 ? 7. : 14.), uVM > 0.5 ? 1. : 0.); return;
  }
  float sky = uEntLight.w; float skyV = sky*sky*(3. - 2.*sky); skyV *= skyV;
  float NoL = dot(n, uLightDir); float sh = 1.;
  if (uLightDir.y > 0. && NoL > -0.2) { sh = shadowAt(vWorld, n, uVM > 0.5 ? 2. : vViewZ, sat(NoL), gl_FragCoord.xy) * cloudShadow(vWorld); }
  sh *= mix(1., smoothstep(0.4, 0.9, sky), 1.0);
  vec3 f0 = mix(vec3(0.04), alb, metal); vec3 dif = alb*(1. - metal);
  vec3 H = normalize(V + uLightDir); float NoH = sat(dot(n, H)), NoV = max(dot(n, V), 1e-3); float a = max(rough*rough, 0.004);
  float wrap = sat((NoL + sss*0.5)/(1. + sss*0.5));
  vec3 spec = D_GGX(NoH, a)*V_SmithGGX(NoV, sat(NoL), a)*F_Schlick(f0, sat(dot(V, H)))*sat(NoL);
  vec3 sh_ = vec3(0.); if (sheen > 0.) sh_ = alb*sheen*pow(1. - NoV, 3.)*0.8*sat(NoL + 0.3);
  vec3 col = uLightCol * sh * (dif/PI*mix(sat(NoL), wrap, sss) + spec) + uLightCol*sh*sh_;
  vec3 amb = skyIrr(n) * skyV * uSkyK + uBounce*skyV*sat(-n.y*0.7 + 0.35);
  float ao = mix(0.6, 1., sat(n.y*0.5 + 0.5));
  col += amb * dif * ao + envSpec(reflect(-V, n), rough) * skyV * F_Schlick(f0, NoV) * (1. - rough*0.8) * ao;
  col += pow(uEntLight.rgb, vec3(2.4)) * uBlockK * dif * ao;
  col += pointLights(vWorld, n, V, dif, rough, f0) * ao;
  if (uFixedLight > 0.5) { vec3 L1 = normalize(vec3(0.5, 0.8, 0.6)); col = dif*(sat(dot(n, L1))*2.4 + 0.55) + D_GGX(sat(dot(n, normalize(L1 + V))), a)*F_Schlick(f0, NoV)*2.5; col += emis*0.04; o = vec4(col, 1.); return; }
  col += emis + uGlow;
  col = mix(col, vec3(4., 0.3, 0.2), uHit*0.6);
  col += uLightning * vec3(0.7, 0.75, 1.) * dif * skyV * 0.5;
  o = vec4(col, uVM > 0.5 ? 1. : 0.);
}`;
const ENTITY_PRE_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec3 vObj; in vec2 vUv; in vec3 vCol; flat in int vKind; flat in int vLayer; in float vViewZ; in vec4 vInst;
uniform float uDissolve; layout(location=0) out vec4 o;
void main(){ if (uDissolve > 0. && vnoise3(vObj*9.) < uDissolve) discard; if (vKind == 13) discard; if (vKind == 7 && vLayer >= ${TX.oak_leaves} && vLayer <= ${TX.willow_leaves} && texture(uTexA, vec3(vUv, vLayer)).a < 0.3) discard; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; o = vec4(normalize((viewMatrix*vec4(n,0.)).xyz), vViewZ); }`;
const ENTITY_SH_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec3 vObj; in vec2 vUv; in vec3 vCol; flat in int vKind; flat in int vLayer; in float vViewZ; in vec4 vInst;
uniform float uDissolve; layout(location=0) out vec4 o; void main(){ if (uDissolve > 0. && vnoise3(vObj*9.) < uDissolve) discard; if (vKind == 13 || vKind == 8) discard; o = vec4(1.); }`;
function entityMaterials(instanced = false) {
  const defs = instanced ? '#define INSTANCED\n' : '';
  const u = () => Object.assign({}, U, { uEntLight: { value: new THREE.Vector4(1, 0, 0, 1) }, uHit: { value: 0 }, uDissolve: { value: 0 }, uGlow: { value: V3() }, uVM: { value: 0 }, uFixedLight: { value: 0 } });
  const mk = (fs, o = {}) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: defs + GLSL_COMMON + ENTITY_VS, fragmentShader: defs + GLSL_COMMON + fs, uniforms: u(), side: THREE.DoubleSide }, o));
  const main = mk(ENTITY_FS, { depthFunc: THREE.LessEqualDepth }), pre = mk(ENTITY_PRE_FS), shadow = mk(ENTITY_SH_FS);
  pre.uniforms.uDissolve = main.uniforms.uDissolve; shadow.uniforms.uDissolve = main.uniforms.uDissolve;
  return { pre, main, shadow };
}
// ---------- geometry builder: merge primitive parts with kind / colour / layer attributes ----------
class GeoBuilder {
  constructor() { this.parts = []; }
  add(geo, kind, color, matrix, layer = -1, colorFn = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (matrix) g.applyMatrix4(matrix);
    const n = g.attributes.position.count; const col = new Float32Array(n * 3), kd = new Float32Array(n), ly = new Float32Array(n);
    for (let i = 0; i < n; i++) { let c = color; if (colorFn) c = colorFn(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), c); const lin = kind === 7 ? 1 : 2.2; col[i * 3] = Math.pow(c[0], lin); col[i * 3 + 1] = Math.pow(c[1], lin); col[i * 3 + 2] = Math.pow(c[2], lin); kd[i] = kind; ly[i] = layer; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(kd, 1)); g.setAttribute('aLayer', new THREE.BufferAttribute(ly, 1));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.parts.push(g); return this;
  }
  build() {
    let n = 0; for (const p of this.parts) n += p.attributes.position.count;
    const out = new THREE.BufferGeometry(); const names = ['position', 'normal', 'uv', 'color', 'aKind', 'aLayer']; const sizes = [3, 3, 2, 3, 1, 1];
    names.forEach((nm, k) => { const a = new Float32Array(n * sizes[k]); let o = 0; for (const p of this.parts) { a.set(p.attributes[nm].array, o); o += p.attributes[nm].array.length; } out.setAttribute(nm, new THREE.BufferAttribute(a, sizes[k])); });
    out.computeBoundingSphere(); return out;
  }
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
function lumpyGeo(r, detail = 1, seed = 1, amp = 0.25) { const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const k = 1 + (hash3i(Math.round(v.x * 1000), Math.round(v.y * 1000), Math.round(v.z * 1000), seed) - 0.5) * amp; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; }
// block cube with per-face texture layers (for held blocks, drops, debris, icons)
function blockGeo(id, size = 1) {
  const b = BLOCKS[id]; const gb = new GeoBuilder();
  if (!b.texL) { gb.add(new THREE.BoxGeometry(size, size, size), 0, [0.5, 0.5, 0.5]); return gb.build(); }
  const order = [0, 1, 2, 3, 4, 5]; // three box face order: +x,-x,+y,-y,+z,-z
  const s = size;
  if (b.render === 'plant' || b.render === 'torch' || b.render === 'crystal' || b.render === 'fungus' || b.render === 'leaves' || b.render === 'ladder') {
    const layer = b.texL[0];
    if (b.render === 'torch') { gb.add(new THREE.CylinderGeometry(0.06 * s, 0.07 * s, 0.6 * s, 8), 6, [0.5, 0.36, 0.22], M4(0, -0.05 * s, 0)); gb.add(new THREE.SphereGeometry(0.07 * s, 8, 6), 0, [0.05, 0.04, 0.03], M4(0, 0.26 * s, 0)); return gb.build(); }
    if (b.render === 'crystal') { for (let k = 0; k < 4; k++) gb.add(new THREE.CylinderGeometry(0, 0.09 * s, 0.6 * s, 6), 9, [0.6, 0.4, 1.0], M4((k - 1.5) * 0.12 * s, 0, 0, 0, 0, (k - 1.5) * 0.3)); return gb.build(); }
    if (b.render === 'plant' || b.render === 'fungus') {
      const pc = { 2: [0.92, 0.75, 0.15], 3: [0.3, 0.45, 0.9], 4: [0.8, 0.15, 0.12], 5: [0.95, 0.95, 0.92], 6: [0.55, 0.32, 0.75] }[b.plant];
      for (let k = 0; k < 7; k++) gb.add(new THREE.ConeGeometry(0.03 * s, (0.5 + (k % 3) * 0.15) * s, 4), 0, [0.2, 0.42, 0.12], M4((k - 3) * 0.06 * s, -0.15 * s, (k % 2 - 0.5) * 0.08 * s, 0, 0, (k - 3) * 0.12));
      if (pc) gb.add(new THREE.SphereGeometry(0.1 * s, 8, 6), 0, pc, M4(0, 0.2 * s, 0, 0, 0, 0, 1, 0.5, 1));
      return gb.build();
    }
    const g = new THREE.BoxGeometry(s, s, s); gb.add(g, 7, [1, 1, 1], null, layer); return gb.build();
  }
  const g = new THREE.BoxGeometry(s, s, s).toNonIndexed();
  // assign layer per face (6 faces x 6 verts)
  const ly = new Float32Array(36); const map = [0, 1, 2, 3, 4, 5];
  for (let f = 0; f < 6; f++) { let L = b.texL[map[f]]; if (b.frontL !== undefined && f === 4) L = b.frontL; for (let v = 0; v < 6; v++) ly[f * 6 + v] = L; }
  gb.add(g, 7, b.tint ? [1, 1, 1] : [1, 1, 1], null, 0);
  const built = gb.build(); built.attributes.aLayer.array.set(ly); return built;
}
function toolGeo(def) {
  const gb = new GeoBuilder(); const head = def.head; const tl = def.tool; const ti = def.tier;
  const hk = ti === 0 ? 6 : ti === 1 ? 0 : ti === 2 ? 5 : 9;
  const hc = ti === 1 ? [0.36, 0.36, 0.35] : head;
  // handle with grip wrap
  gb.add(new THREE.CylinderGeometry(0.022, 0.026, tl === 'sword' ? 0.22 : 0.62, 10), 6, [0.48, 0.33, 0.2], M4(0, tl === 'sword' ? -0.2 : -0.02, 0));
  if (tl !== 'sword') gb.add(new THREE.CylinderGeometry(0.029, 0.029, 0.14, 10), 12, [0.25, 0.16, 0.1], M4(0, -0.22, 0));
  if (tl === 'pick') { const curve = new THREE.TorusGeometry(0.28, 0.028, 8, 20, Math.PI * 0.62); gb.add(curve, hk, hc, M4(0, 0.03, 0, 0, 0, Math.PI * 0.19, 1, 0.7, 1.3)); gb.add(new THREE.BoxGeometry(0.07, 0.08, 0.07), hk, hc, M4(0, 0.28, 0)); }
  else if (tl === 'axe') { const sh = new THREE.Shape(); sh.moveTo(0, -0.05); sh.lineTo(0.2, -0.12); sh.quadraticCurveTo(0.26, 0, 0.2, 0.12); sh.lineTo(0, 0.05); sh.lineTo(0, -0.05); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); gb.add(g, hk, hc, M4(0.02, 0.22, -0.015)); gb.add(new THREE.BoxGeometry(0.07, 0.09, 0.06), hk, hc, M4(0, 0.22, 0)); }
  else if (tl === 'shovel') { const g = new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); gb.add(g, hk, hc, M4(0, 0.36, 0, Math.PI, 0, 0, 0.85, 1.4, 0.18)); }
  else if (tl === 'sword') { const sh = new THREE.Shape(); sh.moveTo(-0.035, 0); sh.lineTo(0.035, 0); sh.lineTo(0.03, 0.58); sh.lineTo(0, 0.66); sh.lineTo(-0.03, 0.58); sh.lineTo(-0.035, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); gb.add(g, hk, hc, M4(0, -0.06, -0.004)); gb.add(new THREE.BoxGeometry(0.2, 0.025, 0.04), 5, [0.35, 0.3, 0.25], M4(0, -0.08, 0)); gb.add(new THREE.SphereGeometry(0.03, 8, 6), 5, [0.4, 0.33, 0.2], M4(0, -0.32, 0)); }
  return gb.build();
}
function itemGeo(id) {
  if (id < 256) return blockGeo(id, 1);
  const d = ITEMS[id]; const gb = new GeoBuilder(); const c = d.color || [0.5, 0.5, 0.5];
  switch (d.model) {
    case 'tool': return toolGeo(d);
    case 'stick': gb.add(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 7), 6, [0.5, 0.36, 0.22], M4(0, 0, 0, 0, 0, 0.5)); break;
    case 'lump': gb.add(lumpyGeo(0.16, 1, id, 0.5), 3, c); break;
    case 'ore': gb.add(lumpyGeo(0.15, 1, id, 0.45), 0, [0.35, 0.34, 0.33]); for (let k = 0; k < 4; k++) gb.add(lumpyGeo(0.06, 0, id + k, 0.4), d.name === 'raw_gold' ? 5 : 9, c, M4((hash2i(k, id, 1) - 0.5) * 0.2, (hash2i(k, id, 2) - 0.5) * 0.2, 0.1)); break;
    case 'ingot': { const g = new THREE.CylinderGeometry(0.13, 0.17, 0.09, 4, 1); gb.add(g, 5, c, M4(0, 0, 0, 0, Math.PI / 4, 0, 1.6, 1, 0.8)); break; }
    case 'gem': gb.add(new THREE.OctahedronGeometry(0.15, 0), 9, c, M4(0, 0, 0, 0, 0, 0, 1, 1.4, 1)); break;
    case 'shard': gb.add(lumpyGeo(0.12, 0, id, 0.8), 3, c, M4(0, 0, 0, 0, 0, 0, 1, 0.5, 1)); break;
    case 'berries': for (let k = 0; k < 7; k++) gb.add(new THREE.SphereGeometry(0.05, 8, 6), 9, c, M4(Math.cos(k * 2.4) * 0.07 * (k ? 1 : 0), Math.sin(k * 1.7) * 0.05, Math.sin(k * 2.4) * 0.07 * (k ? 1 : 0))); break;
    case 'apple': gb.add(new THREE.SphereGeometry(0.13, 14, 10), 0, c, M4(0, 0, 0, 0, 0, 0, 1, 0.9, 1)); gb.add(new THREE.CylinderGeometry(0.008, 0.01, 0.07, 5), 6, [0.3, 0.2, 0.1], M4(0, 0.13, 0)); break;
    case 'meat': gb.add(lumpyGeo(0.15, 1, id, 0.3), 12, c, M4(0, 0, 0, 0, 0, 0, 1.3, 0.6, 0.9)); gb.add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), 0, [0.9, 0.88, 0.8], M4(0.2, 0, 0, 0, 0, Math.PI / 2)); break;
    case 'hide': gb.add(new THREE.PlaneGeometry(0.4, 0.3, 4, 4), 12, c); break;
    case 'feather': gb.add(new THREE.PlaneGeometry(0.08, 0.4), 2, c, M4(0, 0, 0, 0, 0, 0.4)); break;
    default: gb.add(new THREE.BoxGeometry(0.2, 0.2, 0.2), 0, c);
  }
  return gb.build();
}
const GEO_CACHE = new Map();
function cachedItemGeo(id) { if (!GEO_CACHE.has(id)) GEO_CACHE.set(id, itemGeo(id)); return GEO_CACHE.get(id); }

// ---------- creatures ----------
function furColor(base, belly) { return (x, y, z) => { const t = smoothstep(0.1, -0.15, y); return [lerp(base[0], belly[0], t), lerp(base[1], belly[1], t), lerp(base[2], belly[2], t)]; }; }
function limb(len, r0, r1, seg = 8) { const g = new THREE.CylinderGeometry(r1, r0, len, seg, 3); g.translate(0, -len / 2, 0); return g; }
function ellip(rx, ry, rz, ws = 14, hs = 10) { const g = new THREE.SphereGeometry(1, ws, hs); g.scale(rx, ry, rz); return g; }
function part(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat.main); m.userData.pass = mat; m.position.set(x, y, z); parent.add(m); return m; }
const CREATURES = {
  deer: { hp: 10, speed: 1.6, run: 6.5, w: 0.5, h: 1.4, passive: true, drops: () => [[I.venison, 1 + (Math.random() * 2 | 0)], [I.hide, 1]] },
  hare: { hp: 4, speed: 1.4, run: 6, w: 0.3, h: 0.45, passive: true, drops: () => [[I.hide, Math.random() < 0.5 ? 1 : 0]] },
  bird: { hp: 2, speed: 5, run: 9, w: 0.2, h: 0.2, passive: true, flying: true, drops: () => [[I.feather, 1]] },
  hollow: { hp: 24, speed: 2.6, run: 4.4, w: 0.6, h: 2.3, hostile: true, dmg: 5, reach: 2.4, drops: () => [[I.coal, 1 + (Math.random() * 2 | 0)]] },
  skitter: { hp: 14, speed: 3.4, run: 5.5, w: 0.8, h: 0.7, hostile: true, dmg: 3, reach: 1.8, drops: () => [[I.flint, 1]] },
};
function buildCreature(type, mat) {
  const root = new THREE.Group(); const j = {};
  if (type === 'deer') {
    const fur = furColor([0.36, 0.22, 0.12], [0.75, 0.66, 0.55]);
    const body = new GeoBuilder().add(ellip(0.32, 0.36, 0.72), 1, [1, 1, 1], null, -1, fur).add(ellip(0.12, 0.08, 0.1), 1, [0.9, 0.86, 0.8], M4(0, 0.12, -0.7)).build();
    j.body = part(body, mat, root, 0, 1.05, 0);
    j.neck = new THREE.Group(); j.neck.position.set(0, 0.2, 0.58); j.body.add(j.neck);
    part(new GeoBuilder().add(limb(0.55, 0.14, 0.09), 1, [1, 1, 1], M4(0, 0, 0, -0.9, 0, 0), -1, furColor([0.38, 0.24, 0.13], [0.6, 0.5, 0.4])).build(), mat, j.neck);
    j.head = new THREE.Group(); j.head.position.set(0, 0.36, 0.3); j.neck.add(j.head);
    const hb = new GeoBuilder().add(ellip(0.11, 0.12, 0.2), 1, [0.4, 0.26, 0.15], M4(0, 0, 0.08)).add(ellip(0.07, 0.07, 0.1), 1, [0.3, 0.2, 0.12], M4(0, -0.04, 0.26))
      .add(new THREE.SphereGeometry(0.03, 8, 6), 9, [0.02, 0.02, 0.02], M4(0, -0.03, 0.35)).add(new THREE.SphereGeometry(0.022, 8, 6), 9, [0.01, 0.01, 0.01], M4(0.085, 0.05, 0.12)).add(new THREE.SphereGeometry(0.022, 8, 6), 9, [0.01, 0.01, 0.01], M4(-0.085, 0.05, 0.12));
    part(hb.build(), mat, j.head);
    j.ears = [];
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(0.08 * s, 0.1, -0.02); j.head.add(e); part(new GeoBuilder().add(ellip(0.035, 0.09, 0.02), 1, [0.42, 0.3, 0.2], M4(0.04 * s, 0.06, 0, 0, 0, -0.7 * s)).build(), mat, e); j.ears.push(e); }
    // antlers: branching tines
    const ab = new GeoBuilder();
    for (const s of [-1, 1]) { const base = M4(0.06 * s, 0.12, 0, 0.3, 0, -0.5 * s); ab.add(limb(0.38, 0.022, 0.012), 0, [0.72, 0.64, 0.5], M4(0.06 * s, 0.12, 0, Math.PI + 0.3, 0, 0.5 * s));
      for (let t = 0; t < 3; t++) ab.add(limb(0.16 - t * 0.03, 0.012, 0.005), 0, [0.78, 0.7, 0.56], M4(0.06 * s + 0.07 * s * (t + 1), 0.18 + t * 0.09, -0.03 * t, Math.PI - 0.2, 0, -0.1 * s + 0.4 * s * (t % 2 ? 1 : -1))); }
    part(ab.build(), mat, j.head);
    j.legs = [];
    for (const [x, z] of [[0.17, 0.48], [-0.17, 0.48], [0.17, -0.5], [-0.17, -0.5]]) {
      const hip = new THREE.Group(); hip.position.set(x, -0.1, z); j.body.add(hip);
      part(new GeoBuilder().add(limb(0.48, 0.09, 0.05), 1, [0.36, 0.23, 0.13]).build(), mat, hip);
      const knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
      part(new GeoBuilder().add(limb(0.48, 0.045, 0.03), 1, [0.34, 0.22, 0.13]).add(new THREE.CylinderGeometry(0.035, 0.045, 0.06, 8), 3, [0.08, 0.06, 0.05], M4(0, -0.5, 0.01)).build(), mat, knee);
      j.legs.push({ hip, knee });
    }
    j.tail = new THREE.Group(); j.tail.position.set(0, 0.15, -0.72); j.body.add(j.tail); part(new GeoBuilder().add(ellip(0.05, 0.1, 0.04), 1, [0.85, 0.8, 0.75], M4(0, -0.06, -0.02)).build(), mat, j.tail);
  } else if (type === 'hare') {
    const fur = furColor([0.42, 0.34, 0.25], [0.85, 0.8, 0.72]);
    j.body = part(new GeoBuilder().add(ellip(0.13, 0.13, 0.2), 1, [1, 1, 1], null, -1, fur).add(new THREE.SphereGeometry(0.05, 8, 6), 1, [0.95, 0.95, 0.92], M4(0, 0.06, -0.2)).build(), mat, root, 0, 0.2, 0);
    j.head = new THREE.Group(); j.head.position.set(0, 0.1, 0.17); j.body.add(j.head);
    part(new GeoBuilder().add(ellip(0.08, 0.08, 0.1), 1, [0.45, 0.37, 0.28]).add(new THREE.SphereGeometry(0.016, 6, 5), 9, [0.01, 0.01, 0.01], M4(0.055, 0.03, 0.04)).add(new THREE.SphereGeometry(0.016, 6, 5), 9, [0.01, 0.01, 0.01], M4(-0.055, 0.03, 0.04)).build(), mat, j.head);
    j.ears = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(0.03 * s, 0.06, -0.02); j.head.add(e); part(new GeoBuilder().add(ellip(0.025, 0.1, 0.012), 1, [0.48, 0.38, 0.3], M4(0, 0.09, 0, -0.3, 0, 0.15 * s)).build(), mat, e); j.ears.push(e); }
    j.legs = [];
    for (const [x, z, l] of [[0.07, 0.12, 0.12], [-0.07, 0.12, 0.12], [0.09, -0.1, 0.16], [-0.09, -0.1, 0.16]]) { const hip = new THREE.Group(); hip.position.set(x, -0.06, z); j.body.add(hip); part(new GeoBuilder().add(limb(l, 0.035, 0.02), 1, [0.42, 0.34, 0.25]).build(), mat, hip); j.legs.push({ hip, knee: hip }); }
  } else if (type === 'bird') {
    j.body = part(new GeoBuilder().add(ellip(0.05, 0.05, 0.1), 2, [0.3, 0.22, 0.16]).add(ellip(0.04, 0.04, 0.05), 2, [0.35, 0.28, 0.2], M4(0, 0.03, 0.09)).add(new THREE.ConeGeometry(0.012, 0.04, 5), 0, [0.8, 0.6, 0.2], M4(0, 0.03, 0.15, Math.PI / 2, 0, 0)).add(ellip(0.03, 0.006, 0.06), 2, [0.25, 0.18, 0.12], M4(0, 0.01, -0.13)).build(), mat, root, 0, 0, 0);
    j.wings = []; for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(0.04 * s, 0.02, 0); j.body.add(w); part(new GeoBuilder().add(ellip(0.1, 0.006, 0.05), 2, [0.28, 0.2, 0.14], M4(0.1 * s, 0, -0.01)).build(), mat, w); j.wings.push(w); }
  } else if (type === 'hollow') {
    // gaunt hunched figure of bark-stone plates with ember fissures
    j.hips = new THREE.Group(); j.hips.position.set(0, 1.15, 0); root.add(j.hips);
    j.body = part(new GeoBuilder().add(ellip(0.2, 0.45, 0.14), 4, [1, 1, 1], M4(0, 0.4, 0)).add(ellip(0.26, 0.18, 0.17), 4, [1, 1, 1], M4(0, 0.75, 0.05)).add(ellip(0.16, 0.14, 0.12), 4, [1, 1, 1], M4(0, 0.08, 0)).build(), mat, j.hips);
    j.body.rotation.x = 0.35;
    j.head = new THREE.Group(); j.head.position.set(0, 0.95, 0.12); j.body.add(j.head);
    part(new GeoBuilder().add(ellip(0.11, 0.17, 0.12), 4, [1, 1, 1], M4(0, 0.1, 0.02)).add(new THREE.ConeGeometry(0.09, 0.25, 6), 4, [1, 1, 1], M4(0, -0.06, 0.03, Math.PI, 0, 0)).add(ellip(0.045, 0.012, 0.01), 8, [1.0, 0.45, 0.1], M4(0.05, 0.13, 0.12, 0, 0, -0.25)).add(ellip(0.045, 0.012, 0.01), 8, [1.0, 0.45, 0.1], M4(-0.05, 0.13, 0.12, 0, 0, 0.25)).build(), mat, j.head);
    j.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(0.27 * s, 0.78, 0.04); j.body.add(sh);
      part(new GeoBuilder().add(limb(0.62, 0.07, 0.045), 4, [1, 1, 1]).build(), mat, sh);
      const el = new THREE.Group(); el.position.set(0, -0.6, 0); sh.add(el);
      const fg = new GeoBuilder().add(limb(0.62, 0.045, 0.03), 4, [1, 1, 1]);
      for (let f = 0; f < 4; f++) fg.add(limb(0.22, 0.014, 0.004), 3, [0.06, 0.05, 0.05], M4((f - 1.5) * 0.025, -0.62, 0.02, 0.2 + f * 0.05, 0, (f - 1.5) * 0.12));
      part(fg.build(), mat, el); j.arms.push({ sh, el });
    }
    j.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(0.13 * s, 0, 0); j.hips.add(hip);
      part(new GeoBuilder().add(limb(0.6, 0.09, 0.06), 4, [1, 1, 1]).build(), mat, hip);
      const knee = new THREE.Group(); knee.position.set(0, -0.58, 0); hip.add(knee);
      part(new GeoBuilder().add(limb(0.58, 0.06, 0.04), 4, [1, 1, 1]).add(ellip(0.06, 0.03, 0.14), 4, [1, 1, 1], M4(0, -0.58, 0.07)).build(), mat, knee);
      j.legs.push({ hip, knee });
    }
  } else if (type === 'skitter') {
    j.body = part(new GeoBuilder().add(ellip(0.3, 0.16, 0.42), 3, [0.09, 0.08, 0.07], M4(0, 0, -0.1)).add(ellip(0.22, 0.13, 0.2), 3, [0.1, 0.09, 0.08], M4(0, 0.03, 0.32))
      .add(new THREE.SphereGeometry(0.035, 8, 6), 8, [0.2, 1.0, 0.85], M4(0.08, 0.06, 0.5)).add(new THREE.SphereGeometry(0.035, 8, 6), 8, [0.2, 1.0, 0.85], M4(-0.08, 0.06, 0.5)).add(new THREE.SphereGeometry(0.022, 8, 6), 8, [0.2, 1.0, 0.85], M4(0.14, 0.05, 0.44)).add(new THREE.SphereGeometry(0.022, 8, 6), 8, [0.2, 1.0, 0.85], M4(-0.14, 0.05, 0.44))
      .add(ellip(0.2, 0.05, 0.3), 8, [0.05, 0.35, 0.3], M4(0, -0.13, -0.1)).build(), mat, root, 0, 0.42, 0);
    j.mand = []; for (const s of [-1, 1]) { const m = new THREE.Group(); m.position.set(0.09 * s, -0.02, 0.5); j.body.add(m); part(new GeoBuilder().add(new THREE.ConeGeometry(0.03, 0.2, 6), 3, [0.15, 0.12, 0.08], M4(0, 0, 0.09, Math.PI / 2, 0, 0)).build(), mat, m); j.mand.push(m); }
    j.legs = [];
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = 0.25 - Math.floor(i / 2) * 0.28; const hip = new THREE.Group(); hip.position.set(0.24 * s, 0, z); j.body.add(hip);
      part(new GeoBuilder().add(limb(0.4, 0.04, 0.03), 3, [0.12, 0.1, 0.08], M4(0, 0, 0, 0, 0, -1.1 * s)).build(), mat, hip);
      const knee = new THREE.Group(); knee.position.set(0.34 * s, 0.18, 0); hip.add(knee); part(new GeoBuilder().add(limb(0.62, 0.03, 0.012), 3, [0.1, 0.08, 0.07], M4(0, 0, 0, 0, 0, 0.35 * s)).build(), mat, knee); j.legs.push({ hip, knee, s }); }
  }
  return { root, j };
}
class Entity {
  constructor(type, pos) {
    this.type = type; this.def = CREATURES[type]; this.pos = pos.clone(); this.vel = V3(); this.yaw = Math.random() * 6.28; this.hp = this.def.hp; this.alive = true;
    this.mat = entityMaterials(); this.model = buildCreature(type, this.mat); this.root = this.model.root; this.j = this.model.j;
    this.root.position.copy(pos); RENDER_.scene.add(this.root);
    this.state = 'idle'; this.timer = Math.random() * 3; this.target = null; this.phase = Math.random() * 10; this.onGround = false; this.hit = 0; this.deathT = 0; this.attackT = 0; this.cool = 0; this.age = 0;
    this.speedNow = 0; this.flock = null; this.alt = 0;
  }
  dispose() { this.root.parent && this.root.parent.remove(this.root); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
}
class EntityManager {
  constructor() { this.list = []; this.drops = []; this.spawnT = 0; this.flocks = []; }
  spawn(type, pos) { const e = new Entity(type, pos); this.list.push(e); return e; }
  clear() { for (const e of this.list) e.dispose(); this.list = []; for (const d of this.drops) d.mesh.parent && d.mesh.parent.remove(d.mesh); this.drops = []; }
  // ---- physics helper (AABB vs voxels)
  move(e, dt) {
    const w = e.def.w / 2, h = e.def.h; const world = G.world;
    const collide = (p) => { for (let y = Math.floor(p.y); y <= Math.floor(p.y + h - 0.01); y++) for (let z = Math.floor(p.z - w); z <= Math.floor(p.z + w); z++) for (let x = Math.floor(p.x - w); x <= Math.floor(p.x + w); x++) if (world.isSolid(x, y, z)) return true; return false; };
    if (!e.def.flying) e.vel.y -= 24 * dt;
    const inWater = world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y + 0.3), Math.floor(e.pos.z)) === B.water;
    if (inWater && !e.def.flying) { e.vel.y = Math.min(e.vel.y + 30 * dt, 1.5); e.vel.x *= 0.9; e.vel.z *= 0.9; }
    e.onGround = false; e.blocked = false;
    for (const ax of ['x', 'z', 'y']) {
      const d = e.vel[ax] * dt; if (!d) continue; const np = e.pos.clone(); np[ax] += d;
      if (!collide(np)) { e.pos.copy(np); continue; }
      if (ax !== 'y' && e.onGround !== null) { const up = np.clone(); up.y += 1.05; if (!collide(up) && e.wantStep) { e.vel.y = 7.2; } e.blocked = true; }
      if (ax === 'y' && d < 0) { e.onGround = true; e.landV = e.vel.y; }
      e.vel[ax] = 0;
    }
    if (e.pos.y < -20) e.alive = false;
  }
  update(dt, player) {
    const P = player ? player.pos : RENDER_.camera.position;
    const night = U.uNight.value > 0.6;
    // spawning
    this.spawnT -= dt;
    if (this.spawnT <= 0 && G.allowSpawns !== false) {
      this.spawnT = 1.5;
      const animals = this.list.filter(e => e.def.passive).length, hostiles = this.list.filter(e => e.def.hostile).length;
      const a = Math.random() * 6.28, r = 20 + Math.random() * 26; const x = Math.floor(P.x + Math.cos(a) * r), z = Math.floor(P.z + Math.sin(a) * r);
      const y = this.groundY(x, z, P.y);
      if (y !== null) {
        const ground = G.world.getBlock(x, y - 1, z); const light = G.world.getLight(x, y, z);
        if (!night && animals < 10 && (ground === B.grass || ground === B.snow || ground === B.litter)) { const t = Math.random() < 0.45 ? 'deer' : 'hare'; const n = t === 'deer' ? 2 + (Math.random() * 3 | 0) : 1; for (let i = 0; i < n; i++) this.spawn(t, V3(x + 0.5 + Math.random() * 2, y, z + 0.5 + Math.random() * 2)); }
        else if (!night && animals < 14 && Math.random() < 0.3) { const f = { center: V3(x, y + 12, z), vel: V3() }; this.flocks.push(f); for (let i = 0; i < 9; i++) { const b = this.spawn('bird', V3(x + Math.random() * 4, y + 10 + Math.random() * 3, z + Math.random() * 4)); b.flock = f; } }
        const dark = (night && light[0] < 13) || (light[0] < 4 && Math.max(light[1], light[2], light[3]) < 6);
        if (dark && hostiles < 7 && G.mode === 'survival' && Math.max(light[1], light[2], light[3]) < 5) this.spawn(Math.random() < 0.55 ? 'hollow' : 'skitter', V3(x + 0.5, y, z + 0.5));
      }
    }
    for (const e of this.list) this.think(e, dt, P, night);
    this.list = this.list.filter(e => { if (!e.alive || e.pos.distanceTo(P) > 110) { e.dispose(); return false; } return true; });
    this.flocks = this.flocks.filter(f => this.list.some(e => e.flock === f));
    this.updateDrops(dt, player);
  }
  groundY(x, z, nearY) { for (let y = Math.min(WORLD_H - 2, Math.floor(nearY) + 20); y > Math.max(2, nearY - 30); y--) { const b = G.world.getBlock(x, y, z); if (b < 0) return null; if (SOLID[b] && G.world.getBlock(x, y + 1, z) === 0 && G.world.getBlock(x, y + 2, z) === 0) return y + 1; } return null; }
  think(e, dt, P, night) {
    e.age += dt; e.hit = Math.max(0, e.hit - dt * 4); e.cool -= dt; e.mat.main.uniforms.uHit.value = e.hit;
    if (e.hp <= 0) { // death animation: topple and dissolve
      e.deathT += dt; e.root.rotation.z = Math.min(1.5, e.deathT * 3) * (e.type === 'bird' ? 0 : 1); e.mat.main.uniforms.uDissolve.value = smoothstep(0.6, 1.6, e.deathT);
      if (e.def.flying) e.vel.y -= 10 * dt; this.move(e, dt); e.root.position.copy(e.pos);
      if (e.deathT > 1.6) { e.alive = false; for (const [id, n] of e.def.drops()) if (n > 0) this.drop(id, n, e.pos.clone().add(V3(0, 0.5, 0))); }
      return;
    }
    const toP = V3().subVectors(P, e.pos); const dist = toP.length();
    let want = V3(); let speed = 0;
    if (e.type === 'bird') {
      const f = e.flock; if (f) { // boids around a wandering flock centre
        if (!f.vt || f.vt < G.t) { f.vt = G.t + 4 + Math.random() * 4; f.goal = V3(P.x + (Math.random() - 0.5) * 80, (this.groundY(Math.floor(P.x), Math.floor(P.z), P.y) || P.y) + 14 + Math.random() * 14, P.z + (Math.random() - 0.5) * 80); }
        f.center.lerp(f.goal, dt * 0.25);
        const sep = V3(), coh = V3(), ali = V3(); let n = 0;
        for (const o of this.list) { if (o === e || o.flock !== f) continue; const d = o.pos.distanceTo(e.pos); if (d < 2.5) { n++; coh.add(o.pos); ali.add(o.vel); if (d < 0.8) sep.add(V3().subVectors(e.pos, o.pos).multiplyScalar(1 / (d + 0.1))); } }
        want.subVectors(f.center, e.pos).multiplyScalar(0.4);
        if (n) { want.add(coh.multiplyScalar(1 / n).sub(e.pos).multiplyScalar(0.6)); want.add(ali.multiplyScalar(0.25 / n)); }
        want.add(sep.multiplyScalar(2.5)); if (dist < 7) want.add(toP.clone().multiplyScalar(-1.5 / dist));
        if (night) want.y -= 3;
      }
      e.vel.lerp(want.clampLength(0, 8), dt * 1.8); if (e.vel.length() < 3) e.vel.setLength(3);
      e.pos.addScaledVector(e.vel, dt);
      if (night && e.age > 20) e.alive = false;
      e.yaw = Math.atan2(e.vel.x, e.vel.z); const pitch = -Math.atan2(e.vel.y, Math.hypot(e.vel.x, e.vel.z));
      e.root.position.copy(e.pos); e.root.rotation.set(pitch * 0.6, e.yaw, -e.vel.x * 0.0);
      const flap = Math.sin(G.t * 26 + e.phase) * (0.9 + 0.2 * Math.sin(G.t)); e.j.wings[0].rotation.z = flap; e.j.wings[1].rotation.z = -flap;
      return;
    }
    if (e.def.passive) {
      e.timer -= dt;
      if (dist < (e.type === 'hare' ? 5 : 8) && (G.player && (G.player.sprinting || dist < 4)) || e.panic > 0) { e.state = 'flee'; e.timer = 3; e.panic = Math.max(0, (e.panic || 0) - dt); }
      if (e.timer <= 0) { const r = Math.random(); e.state = r < 0.4 ? 'graze' : r < 0.8 ? 'wander' : 'idle'; e.timer = 2 + Math.random() * 5; if (e.state === 'wander') { const a = Math.random() * 6.28; e.target = V3(e.pos.x + Math.cos(a) * 7, e.pos.y, e.pos.z + Math.sin(a) * 7); } }
      if (e.state === 'wander' && e.target) { want.subVectors(e.target, e.pos); want.y = 0; if (want.length() < 0.8) e.state = 'idle'; speed = e.def.speed; }
      if (e.state === 'flee') { want.copy(toP).multiplyScalar(-1); want.y = 0; speed = e.def.run; }
      if (night && e.age > 60 && dist > 40) e.alive = false;
    } else if (e.def.hostile) {
      if (!night && U.uNight.value < 0.25 && e.age > 3 && G.world.getLight(Math.floor(e.pos.x), Math.floor(e.pos.y + 1), Math.floor(e.pos.z))[0] > 10) { e.hp = 0; return; } // dissolve in daylight
      if (G.mode !== 'survival' || !G.player || G.player.dead) { e.state = 'idle'; }
      else if (dist < 30) {
        e.state = 'chase';
        if (dist < e.def.reach && e.cool <= 0 && e.attackT <= 0) { e.attackT = 0.65; e.cool = 1.6; G.audio && G.audio.creature(e.type, 'tell', e.pos); }
      }
      if (e.attackT > 0) { // telegraphed attack
        e.attackT -= dt; speed = 0.3; want.copy(toP); want.y = 0;
        if (e.attackT <= 0.12 && !e.struck) { e.struck = true; if (dist < e.def.reach + 0.6) { G.player.damage(e.def.dmg, 'creature', toP.clone().normalize()); } if (e.type === 'skitter') { e.vel.add(toP.clone().setY(0).setLength(6)); e.vel.y = 5; } }
        if (e.attackT <= 0) e.struck = false;
      } else if (e.state === 'chase') { want.copy(this.pathDir(e, P)); speed = dist < 10 ? e.def.run : e.def.speed; }
      else { e.timer -= dt; if (e.timer <= 0) { e.timer = 3 + Math.random() * 4; const a = Math.random() * 6.28; e.target = V3(e.pos.x + Math.cos(a) * 6, e.pos.y, e.pos.z + Math.sin(a) * 6); } if (e.target) { want.subVectors(e.target, e.pos); want.y = 0; if (want.length() > 0.8) speed = e.def.speed * 0.6; } }
    }
    // steering
    want.y = 0;
    if (want.lengthSq() > 0.001 && speed > 0) { const ty = Math.atan2(want.x, want.z); let d = ty - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 6); }
    e.speedNow = lerp(e.speedNow, speed, Math.min(1, dt * 5));
    const kb = e.kb || V3(); e.kb = kb.multiplyScalar(Math.max(0, 1 - dt * 6));
    e.vel.x = Math.sin(e.yaw) * e.speedNow + kb.x; e.vel.z = Math.cos(e.yaw) * e.speedNow + kb.z;
    e.wantStep = true;
    this.move(e, dt);
    if (e.blocked && e.onGround && e.def.passive) { e.yaw += 1.5; }
    this.animate(e, dt);
  }
  pathDir(e, P) { // greedy steering with obstacle probing (cheap local pathing)
    const dir = V3().subVectors(P, e.pos); dir.y = 0; dir.normalize();
    const probe = (d) => { const x = Math.floor(e.pos.x + d.x * 1.2), z = Math.floor(e.pos.z + d.z * 1.2), y = Math.floor(e.pos.y); const wall = G.world.isSolid(x, y, z) && G.world.isSolid(x, y + 1, z); const drop = !G.world.isSolid(x, y - 1, z) && !G.world.isSolid(x, y - 2, z) && !G.world.isSolid(x, y - 3, z); return !wall && !drop; };
    if (probe(dir)) return dir;
    for (const a of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const d = dir.clone().applyAxisAngle(V3(0, 1, 0), a); if (probe(d)) return d; }
    return dir;
  }
  animate(e, dt) {
    const j = e.j; const sp = e.speedNow; e.phase += dt * (2 + sp * 2.2);
    e.root.position.copy(e.pos); e.root.rotation.y = e.yaw;
    const L = G.world.lightAtSmooth(V3(e.pos.x, e.pos.y + e.def.h * 0.6, e.pos.z)); e.mat.main.uniforms.uEntLight.value.set(L[1] / 15, L[2] / 15, L[3] / 15, L[0] / 15);
    const ph = e.phase, gait = Math.min(1, sp / 2);
    if (e.type === 'deer') {
      const run = sp > 3.5;
      j.legs.forEach((l, i) => { const off = run ? [0, 0.15, 0.5, 0.65][i] : [0, 0.5, 0.75, 0.25][i]; const s = Math.sin((ph + off * 6.28)); l.hip.rotation.x = s * 0.55 * gait; l.knee.rotation.x = Math.max(0, -Math.cos(ph + off * 6.28)) * 0.9 * gait; });
      const graze = e.state === 'graze' ? 1 : 0; e.gz = lerp(e.gz || 0, graze, dt * 2);
      j.neck.rotation.x = e.gz * 1.25 + Math.sin(ph * 0.5) * 0.05; j.head.rotation.x = e.gz * 0.3 - 0.1;
      j.head.rotation.y = Math.sin(G.t * 0.7 + e.phase * 0.1) * 0.3 * (1 - e.gz);
      j.ears.forEach((ea, i) => ea.rotation.z = Math.sin(G.t * 9 + i) > 0.97 ? 0.4 : 0);
      j.tail.rotation.x = run ? -0.6 : Math.sin(G.t * 3) * 0.1;
      j.body.position.y = 1.05 + (run ? Math.abs(Math.sin(ph)) * 0.08 : 0);
    } else if (e.type === 'hare') {
      const hop = sp > 0.3 ? Math.max(0, Math.sin(ph * 1.3)) : 0; j.body.position.y = 0.2 + hop * 0.18; j.body.rotation.x = -hop * 0.3;
      j.legs.forEach((l, i) => l.hip.rotation.x = (i < 2 ? -1 : 1) * hop * 0.8);
      j.ears.forEach((ea, i) => ea.rotation.x = -0.2 + Math.sin(G.t * 5 + i * 2) * 0.08 - hop * 0.3);
      j.head.rotation.x = e.state === 'graze' ? 0.5 : 0;
    } else if (e.type === 'hollow') {
      const tell = e.attackT > 0 ? 1 - Math.max(0, e.attackT - 0.12) / 0.53 : 0;
      j.legs.forEach((l, i) => { const s = Math.sin(ph + i * Math.PI); l.hip.rotation.x = s * 0.6 * gait - 0.2; l.knee.rotation.x = Math.max(0, -Math.cos(ph + i * Math.PI)) * 0.9 * gait + 0.25; });
      j.hips.position.y = 1.15 + Math.abs(Math.sin(ph)) * 0.05 * gait;
      j.arms.forEach((a, i) => { const s = Math.sin(ph + i * Math.PI + Math.PI); a.sh.rotation.x = s * 0.45 * gait - 0.2 - tell * (e.attackT > 0.12 ? 2.6 : -0.6); a.el.rotation.x = -0.4 - tell * 0.6; a.sh.rotation.z = (i ? -1 : 1) * (0.15 + tell * 0.3); });
      j.head.rotation.y = Math.sin(G.t * 1.3) * 0.25; j.head.rotation.x = -0.2 - tell * 0.3;
      e.mat.main.uniforms.uGlow.value.set(0.4, 0.08, 0.01).multiplyScalar(tell * 3);
    } else if (e.type === 'skitter') {
      const tell = e.attackT > 0 ? 1 : 0; e.rear = lerp(e.rear || 0, tell, dt * 8);
      j.legs.forEach((l, i) => { const s = Math.sin(ph * 1.6 + (i % 2 ? Math.PI : 0) + Math.floor(i / 2) * 1.2); l.hip.rotation.y = s * 0.45 * gait; l.hip.rotation.z = Math.max(0, Math.cos(ph * 1.6 + (i % 2 ? Math.PI : 0) + Math.floor(i / 2) * 1.2)) * 0.35 * gait * l.s; });
      j.body.rotation.x = -e.rear * 0.5; j.body.position.y = 0.42 + e.rear * 0.25 + Math.sin(ph * 3.2) * 0.02 * gait;
      j.mand.forEach((m, i) => m.rotation.y = (i ? 1 : -1) * (0.2 + Math.sin(G.t * 20) * 0.15 * (0.3 + e.rear)));
    }
  }
  // ---- combat
  rayHit(o, d, maxD) {
    let best = null, bt = maxD;
    for (const e of this.list) { if (e.hp <= 0) continue; const w = e.def.w / 2 + 0.1, h = e.def.h; const mn = V3(e.pos.x - w, e.pos.y, e.pos.z - w), mx = V3(e.pos.x + w, e.pos.y + h, e.pos.z + w);
      let t0 = 0, t1 = bt, ok = true; for (const ax of ['x', 'y', 'z']) { const inv = 1 / d[ax]; let ta = (mn[ax] - o[ax]) * inv, tb = (mx[ax] - o[ax]) * inv; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } }
      if (ok && t0 < bt) { bt = t0; best = e; } }
    return best ? { e: best, t: bt } : null;
  }
  damage(e, n, dir) {
    e.hp -= n; e.hit = 1; e.kb = dir.clone().setY(0).setLength(5); e.vel.y = 4; e.panic = 4; if (e.def.passive) { e.state = 'flee'; e.timer = 4; }
    G.audio && G.audio.creature(e.type, e.hp <= 0 ? 'die' : 'hurt', e.pos);
    PARTICLES.burst(e.pos.clone().add(V3(0, e.def.h * 0.6, 0)), e.type === 'hollow' ? -2 : -1, 8);
  }
  // ---- item drops
  drop(id, n, pos, vel) {
    const geo = cachedItemGeo(id); const mat = DROP_MAT;
    const m = new THREE.Mesh(geo, mat.main); m.userData.pass = mat; m.scale.setScalar(id < 256 ? 0.28 : 0.5); m.position.copy(pos); RENDER_.scene.add(m);
    const L = G.world.lightAtSmooth(pos);
    this.drops.push({ id, n, pos: pos.clone(), vel: vel || V3((Math.random() - 0.5) * 3, 4, (Math.random() - 0.5) * 3), mesh: m, t: 0, light: L });
  }
  updateDrops(dt, player) {
    for (const d of this.drops) {
      d.t += dt; d.vel.y -= 18 * dt; const np = d.pos.clone().addScaledVector(d.vel, dt);
      if (G.world.isSolid(Math.floor(np.x), Math.floor(np.y - 0.12), Math.floor(np.z))) { np.y = Math.floor(np.y - 0.12) + 1.12; d.vel.y = Math.abs(d.vel.y) > 2 ? -d.vel.y * 0.3 : 0; d.vel.x *= 0.8; d.vel.z *= 0.8; }
      if (G.world.isSolid(Math.floor(np.x), Math.floor(np.y), Math.floor(d.pos.z))) { np.x = d.pos.x; d.vel.x = 0; } if (G.world.isSolid(Math.floor(d.pos.x), Math.floor(np.y), Math.floor(np.z))) { np.z = d.pos.z; d.vel.z = 0; }
      d.pos.copy(np);
      if (player && !player.dead && d.t > 0.5) { const to = V3().subVectors(player.pos, d.pos).add(V3(0, 0.8, 0)); const dist = to.length(); if (dist < 2.2) { d.pos.addScaledVector(to, Math.min(1, dt * 10 / Math.max(dist, 0.3))); if (dist < 0.7) { const left = player.inv.add(d.id, d.n); if (left === 0) { d.dead = true; G.audio && G.audio.pickup(); } else d.n = left; } } }
      d.mesh.position.set(d.pos.x, d.pos.y + Math.sin(d.t * 2.5) * 0.06 + 0.08, d.pos.z); d.mesh.rotation.y = d.t * 1.4;
      if (d.t > 300) d.dead = true;
    }
    this.drops = this.drops.filter(d => { if (d.dead) { d.mesh.parent && d.mesh.parent.remove(d.mesh); return false; } return true; });
  }
}
let DROP_MAT = null;

// ---------- debris particles (instanced lit cubes) & dust puffs ----------
const DUST_VS = /* glsl */`
in vec3 position; in vec4 aPos; in vec4 aCol; out vec2 vUv; out vec4 vCol; out vec3 vWorld;
void main(){ vec3 c = aPos.xyz; float s = aPos.w; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = c + (r*position.x + u*position.y)*s; vUv = position.xy + 0.5; vCol = aCol; vWorld = wp; gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.); }`;
const DUST_FS = /* glsl */`
in vec2 vUv; in vec4 vCol; in vec3 vWorld; layout(location=0) out vec4 o;
void main(){ vec2 p = vUv*2. - 1.; float r = dot(p,p); if (r > 1.) discard; float n = vnoise3(vec3(p*3., vCol.a*10.) + vWorld*0.5); float a = (1. - r)*(0.5 + 0.5*n)*vCol.a; o = vec4(vCol.rgb*a, a); }`;
class Particles {
  constructor() {
    this.max = 600; const mats = entityMaterials(true); this.mats = mats;
    const geo = new GeoBuilder().add(new THREE.BoxGeometry(1, 1, 1), 7, [1, 1, 1], null, 0).build();
    this.inst = new Float32Array(this.max * 4); geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(this.inst, 4));
    this.mesh = new THREE.InstancedMesh(geo, mats.main, this.max); this.mesh.userData.pass = mats; this.mesh.frustumCulled = false; this.mesh.count = 0; RENDER_.scene.add(this.mesh);
    this.p = [];
    // dust (billboards, transparent pass)
    this.dmax = 400; const dg = new THREE.InstancedBufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); dg.setIndex([0, 1, 2, 0, 2, 3]);
    this.dpos = new Float32Array(this.dmax * 4); this.dcol = new Float32Array(this.dmax * 4); dg.setAttribute('aPos', new THREE.InstancedBufferAttribute(this.dpos, 4)); dg.setAttribute('aCol', new THREE.InstancedBufferAttribute(this.dcol, 4)); dg.instanceCount = 0;
    this.dmesh = new THREE.Mesh(dg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + DUST_VS, fragmentShader: GLSL_COMMON + DUST_FS, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.dmesh.frustumCulled = false; this.dmesh.renderOrder = 5; RENDER_.transScene.add(this.dmesh); this.d = [];
  }
  // layer >= 0: block debris; -1 blood-ish dust; -2 embers
  burst(pos, layer, n, blockId) {
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      const s = 0.04 + Math.random() * 0.07;
      this.p.push({ pos: pos.clone().add(V3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6)), vel: V3((Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4), rot: V3(Math.random() * 6, Math.random() * 6, Math.random() * 6), spin: V3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12), s, layer: layer >= 0 ? layer : (layer === -2 ? TX.lava : TX.dirt), t: 0, life: 2.5 + Math.random() * 2, rest: false });
    }
  }
  dust(pos, color, n = 6, size = 0.5) {
    for (let i = 0; i < n; i++) { if (this.d.length >= this.dmax) this.d.shift(); this.d.push({ pos: pos.clone().add(V3((Math.random() - 0.5) * 0.8, (Math.random() - 0.3) * 0.6, (Math.random() - 0.5) * 0.8)), vel: V3((Math.random() - 0.5) * 0.8, Math.random() * 0.6 + 0.2, (Math.random() - 0.5) * 0.8), s: size * (0.6 + Math.random() * 0.6), t: 0, life: 1.2 + Math.random(), col: color }); }
  }
  update(dt) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let k = 0;
    for (const p of this.p) {
      p.t += dt;
      if (!p.rest) {
        p.vel.y -= 20 * dt; const np = p.pos.clone().addScaledVector(p.vel, dt);
        if (G.world.isSolid(Math.floor(np.x), Math.floor(np.y - p.s), Math.floor(np.z))) { np.y = Math.floor(np.y - p.s) + 1 + p.s; p.vel.y *= -0.35; p.vel.x *= 0.6; p.vel.z *= 0.6; p.spin.multiplyScalar(0.5); if (Math.abs(p.vel.y) < 0.6) { p.rest = true; p.rot.x = Math.round(p.rot.x / 1.5708) * 1.5708; p.rot.z = Math.round(p.rot.z / 1.5708) * 1.5708; } }
        if (G.world.isSolid(Math.floor(np.x), Math.floor(np.y), Math.floor(p.pos.z))) { np.x = p.pos.x; p.vel.x *= -0.4; }
        if (G.world.isSolid(Math.floor(p.pos.x), Math.floor(np.y), Math.floor(np.z))) { np.z = p.pos.z; p.vel.z *= -0.4; }
        p.pos.copy(np); p.rot.addScaledVector(p.spin, dt);
      }
      const sc = p.s * (p.t > p.life - 0.5 ? Math.max(0, (p.life - p.t) / 0.5) : 1);
      m4.compose(p.pos, q.setFromEuler(e.set(p.rot.x, p.rot.y, p.rot.z)), V3(sc, sc, sc)); this.mesh.setMatrixAt(k, m4); this.inst[k * 4] = p.layer; k++;
    }
    this.p = this.p.filter(p => p.t < p.life);
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.geometry.attributes.aInst.needsUpdate = true;
    // particles lit by local light (use camera-near light sample)
    const L = G.world ? G.world.lightAtSmooth(RENDER_.camera.position) : [15, 0, 0, 0]; this.mats.main.uniforms.uEntLight.value.set(L[1] / 15, L[2] / 15, L[3] / 15, Math.max(L[0] / 15, 0.2));
    let j = 0;
    for (const d of this.d) {
      d.t += dt; d.pos.addScaledVector(d.vel, dt); d.vel.multiplyScalar(1 - dt * 1.5); d.s += dt * 0.5;
      const a = Math.min(1, d.t * 6) * Math.max(0, 1 - d.t / d.life) * 0.5;
      this.dpos.set([d.pos.x, d.pos.y, d.pos.z, d.s], j * 4); this.dcol.set([d.col[0], d.col[1], d.col[2], a], j * 4); j++;
    }
    this.d = this.d.filter(d => d.t < d.life);
    this.dmesh.geometry.instanceCount = j; this.dmesh.geometry.attributes.aPos.needsUpdate = true; this.dmesh.geometry.attributes.aCol.needsUpdate = true;
  }
}
let PARTICLES = null;

// ---------- block entities: chests (hinged lid), doors (swing), torch flames, emitter point lights ----------
class BlockEntities {
  constructor() { this.map = new Map(); this.flameMat = entityMaterials(); this.chestMat = entityMaterials(); this.doorMat = entityMaterials(); this.lights = []; }
  key(x, y, z) { return x + ',' + y + ',' + z; }
  syncChunk(c) {
    // remove stale
    for (const [k, be] of this.map) if (be.cx === c.cx && be.cz === c.cz) { const id = G.world.getBlock(be.x, be.y, be.z); if (id !== be.id || (be.id === B.door && (G.world.getMeta(be.x, be.y, be.z) & 3) !== be.facing)) { be.obj.parent && be.obj.parent.remove(be.obj); this.map.delete(k); } }
    if (!c.blocks) return;
    const b = c.blocks;
    for (let i = 0; i < CH_VOL; i++) {
      const id = b[i]; if (id !== B.chest && id !== B.door && id !== B.torch) continue;
      const x = c.cx * 16 + (i & 15), z = c.cz * 16 + ((i >> 4) & 15), y = i >> 8; const k = this.key(x, y, z); if (this.map.has(k)) continue;
      const meta = c.meta[i]; let obj;
      if (id === B.chest) obj = this.makeChest(meta & 3);
      else if (id === B.door) obj = this.makeDoor(meta & 3);
      else obj = this.makeFlame(meta & 7);
      obj.position.set(x + 0.5, y, z + 0.5); RENDER_.scene.add(obj);
      this.map.set(k, { id, x, y, z, cx: c.cx, cz: c.cz, obj, open: 0, facing: meta & 3 });
    }
  }
  unloadChunk(c) { for (const [k, be] of this.map) if (be.cx === c.cx && be.cz === c.cz) { be.obj.parent && be.obj.parent.remove(be.obj); this.map.delete(k); } }
  makeChest(f) {
    const g = new THREE.Group(); g.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][f];
    const body = new GeoBuilder().add(new THREE.BoxGeometry(0.86, 0.6, 0.86), 7, [1, 1, 1], M4(0, 0.3, 0), TX.chest_side)
      .add(new THREE.BoxGeometry(0.9, 0.05, 0.9), 5, [0.22, 0.21, 0.2], M4(0, 0.58, 0)).add(new THREE.BoxGeometry(0.06, 0.6, 0.9), 5, [0.22, 0.21, 0.2], M4(0.33, 0.3, 0)).add(new THREE.BoxGeometry(0.06, 0.6, 0.9), 5, [0.22, 0.21, 0.2], M4(-0.33, 0.3, 0)).build();
    const m = new THREE.Mesh(body, this.chestMat.main); m.userData.pass = this.chestMat; g.add(m);
    const lidG = new THREE.Group(); lidG.position.set(0, 0.6, -0.43); g.add(lidG);
    const lid = new GeoBuilder().add(new THREE.BoxGeometry(0.86, 0.26, 0.86), 7, [1, 1, 1], M4(0, 0.13, 0.43), TX.chest_top).add(new THREE.BoxGeometry(0.06, 0.28, 0.9), 5, [0.22, 0.21, 0.2], M4(0.33, 0.13, 0.43)).add(new THREE.BoxGeometry(0.06, 0.28, 0.9), 5, [0.22, 0.21, 0.2], M4(-0.33, 0.13, 0.43))
      .add(new THREE.BoxGeometry(0.12, 0.16, 0.04), 5, [0.75, 0.6, 0.3], M4(0, 0.02, 0.88)).build();
    const lm = new THREE.Mesh(lid, this.chestMat.main); lm.userData.pass = this.chestMat; lidG.add(lm); g.userData.lid = lidG;
    return g;
  }
  makeDoor(f) {
    const g = new THREE.Group(); g.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][f];
    const hinge = new THREE.Group(); hinge.position.set(-0.5, 0, 0.44); g.add(hinge);
    const geo = new GeoBuilder().add(new THREE.BoxGeometry(1, 2, 0.12), 7, [1, 1, 1], M4(0.5, 1, 0), TX.door).add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), 5, [0.2, 0.2, 0.2], M4(0.85, 1.0, 0.09, Math.PI / 2, 0, 0)).build();
    // fix uv so the 2-tall door uses the texture twice vertically
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2 % 2.0001);
    const m = new THREE.Mesh(geo, this.doorMat.main); m.userData.pass = this.doorMat; hinge.add(m); g.userData.hinge = hinge;
    return g;
  }
  makeFlame(m) {
    const g = new THREE.Group(); let ox = 0, oz = 0, oy = 0.7;
    if (m === 1) { ox = 0.375; oy = 0.86; } else if (m === 2) { ox = -0.375; oy = 0.86; } else if (m === 3) { oz = 0.375; oy = 0.86; } else if (m === 4) { oz = -0.375; oy = 0.86; }
    const fg = new GeoBuilder().add(new THREE.SphereGeometry(0.06, 10, 10, 0, Math.PI * 2, 0, Math.PI), 13, [1, 0.6, 0.2], M4(0, 0.06, 0, 0, 0, 0, 0.9, 2.0, 0.9)).build();
    const uv = fg.attributes.uv; const p = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, (p.getY(i) + 0.06) / 0.24);
    const mesh = new THREE.Mesh(fg, this.flameMat.main); mesh.userData.pass = { main: this.flameMat.main, pre: null, shadow: null }; mesh.position.set(ox, oy - 0.08, oz); g.add(mesh);
    return g;
  }
  interactChest(x, y, z, open) { const be = this.map.get(this.key(x, y, z)); if (be) be.targetOpen = open ? 1 : 0; }
  update(dt) {
    for (const be of this.map.values()) {
      if (be.id === B.chest) { be.open = lerp(be.open, be.targetOpen || 0, Math.min(1, dt * 8)); be.obj.userData.lid.rotation.x = -be.open * 1.4; }
      if (be.id === B.door) { const want = (G.world.getMeta(be.x, be.y, be.z) & 4) ? 1 : 0; be.open = lerp(be.open, want, Math.min(1, dt * 7)); be.obj.userData.hinge.rotation.y = -be.open * Math.PI / 2; }
    }
    // light for chests/doors: approximate with camera-region light
    const L = G.world.lightAtSmooth(RENDER_.camera.position);
    for (const m of [this.chestMat, this.doorMat]) m.main.uniforms.uEntLight.value.set(L[1] / 15, L[2] / 15, L[3] / 15, L[0] / 15);
  }
  // nearest emitters -> shadowless flickering point lights
  updateLights(camPos, t) {
    const cand = []; const cx = Math.floor(camPos.x / 16), cz = Math.floor(camPos.z / 16);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const c = G.world.getChunk(cx + dx, cz + dz); if (!c || !c.emitters) continue; for (const e of c.emitters) { const d = (e[0] + 0.5 - camPos.x) ** 2 + (e[1] + 0.5 - camPos.y) ** 2 + (e[2] + 0.5 - camPos.z) ** 2; if (d < 900) cand.push([d, e]); } }
    if (this.extraLights) for (const e of this.extraLights) cand.push([e[0].distanceToSquared(camPos), [e[0].x - 0.5, e[0].y - 0.5, e[0].z - 0.5, e[1]]]);
    cand.sort((a, b) => a[0] - b[0]);
    const n = Math.min(cand.length, QUALITY.lights, MAX_LIGHTS);
    for (let i = 0; i < n; i++) {
      const e = cand[i][1]; const id = e[3]; const h = hash3i(e[0], e[1], e[2], 7);
      let col, r, y = 0.5, inten;
      const fl = 0.82 + 0.1 * Math.sin(t * 11 + h * 40) + 0.08 * Math.sin(t * 23.7 + h * 13) + 0.05 * Math.sin(t * 5.3 + h * 7);
      if (id === B.torch) { col = [1.0, 0.68, 0.36]; r = 10; inten = 1.6 * fl; const m = G.world.getMeta(e[0], e[1], e[2]) & 7; y = m ? 0.85 : 0.72; }
      else if (id === B.lamp) { col = [1.0, 0.75, 0.45]; r = 12; inten = 1.8 * (0.97 + 0.03 * fl); }
      else if (id === B.furnace_lit) { col = [1.0, 0.45, 0.12]; r = 8; inten = 1.4 * fl; }
      else if (id === B.lava) { col = [1.0, 0.32, 0.06]; r = 12; inten = 2.2 * (0.9 + 0.1 * fl); y = 1.2; }
      else if (id === B.crystal) { col = [0.5, 0.35, 1.0]; r = 7; inten = 0.9; }
      else if (id === B.glow_fungus) { col = [0.15, 0.85, 0.75]; r = 5; inten = 0.5; }
      else if (id === -1) { col = [1.0, 0.55, 0.22]; r = 9; inten = 1.4 * fl; y = 0; } // held torch
      else { col = [1, 1, 1]; r = 6; inten = 0.5; }
      U.uLights.value[i].set(e[0] + 0.5, e[1] + y, e[2] + 0.5, r); U.uLightCols.value[i].set(col[0] * inten, col[1] * inten, col[2] * inten);
    }
    U.uNumLights.value = n;
  }
}
let BLOCK_ENT = null;
