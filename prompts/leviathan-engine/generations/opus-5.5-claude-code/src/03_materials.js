
// ------------------------------------------------------------------------------------------
// Uber material system: MeshPhysicalMaterial + injected swim deformation + procedural surfaces
// ------------------------------------------------------------------------------------------
const SU = {
  uTime: { value: 0 },
  uSwim: { value: new THREE.Vector4(SWIM.A0, SWIM.k, SWIM.omega, SWIM.heaveA) },
  uVein: { value: new THREE.Vector4(0, 0, 0, -100) },
  uVeinI: { value: 0 },
  uCityGlow: { value: 1 },
  uGlassGlow: { value: 1 },
  uOpenT: { value: 0 },
  uArc: { value: 0 },
};

function patchVertex(src, o, depthOnly) {
  const head = `
${GLSL_DEFORM}
${o.vtxHead || ''}
${depthOnly ? '' : 'varying vec3 vRest; varying vec3 vLocal; varying vec3 vLN; varying vec4 vInst; varying float vScale;'}
`;
  src = src.replace('#include <common>', '#include <common>\n' + head);
  const prelude = `
  vec3 lp = position; vec3 ln = normal;
  ${o.local || ''}
  vec4 rp4 = vec4(lp, 1.0); vec3 rn = ln; float iScale = 1.0;
  #ifdef USE_INSTANCING
    rp4 = instanceMatrix * rp4;
    { mat3 im = mat3(instanceMatrix); vec3 sc = vec3(dot(im[0],im[0]), dot(im[1],im[1]), dot(im[2],im[2])); rn = im * (rn / sc); iScale = sqrt(sc.x); }
  #endif
  rp4 = modelMatrix * rp4; rn = mat3(modelMatrix) * rn;
  vec3 rp = rp4.xyz; mat3 dR = mat3(1.0); vec3 wp = rp;
  ${o.deform !== false ? 'wp = whaleDeform(rp, dR);' : ''}
  ${o.post || ''}
  vec3 wn = normalize(dR * rn);
  ${depthOnly ? '' : `vRest = rp; vLocal = lp; vLN = ln; vScale = iScale; vInst = vec4(0.0); ${o.vary || ''}`}
  `;
  if (depthOnly) {
    src = src.replace('#include <begin_vertex>', prelude + '\nvec3 transformed = wp;');
  } else {
    src = src.replace('#include <beginnormal_vertex>', prelude + '\nvec3 objectNormal = wn;');
    src = src.replace('#include <begin_vertex>', 'vec3 transformed = wp;');
    src = src.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = mat3(viewMatrix) * objectNormal;\n#ifdef FLIP_SIDED\ntransformedNormal = -transformedNormal;\n#endif');
  }
  src = src.replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);\ngl_Position = projectionMatrix * mvPosition;');
  src = src.replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);');
  return src;
}

function patchFragment(src, o) {
  const fh = `
varying vec3 vRest; varying vec3 vLocal; varying vec3 vLN; varying vec4 vInst; varying float vScale;
uniform float uTime; uniform vec4 uVein; uniform float uVeinI; uniform float uCityGlow; uniform float uGlassGlow; uniform float uArc;
${GLSL_NOISE}
${GLSL_SURF}
${o.fragHead || ''}
vec3 sAlb = vec3(1.0); float sRough = 0.5; float sMetal = 1.0; float sH = 0.0; vec3 sEm = vec3(0.0); float sOil = 0.0;
void surfaceModel(){
${o.surf || ''}
}
`;
  src = src.replace('void main() {', fh + '\nvoid main() {');
  src = src.replace('#include <color_fragment>', '#include <color_fragment>\nsurfaceModel(); diffuseColor.rgb *= sAlb;');
  src = src.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * sRough;');
  src = src.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * sMetal;');
  src = src.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = perturbH(-vViewPosition, normal, sH, faceDirection);');
  src = src.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += sEm;');
  src = src.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\n material.iridescence *= sOil;\n#endif');
  return src;
}

let _matKey = 0;
function makeMat(o) {
  const key = (o.key || 'm') + '_' + (_matKey++);
  const m = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, metalness: 1, roughness: 1 }, o.props || {}));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SU, o.uniforms || {});
    sh.vertexShader = patchVertex(sh.vertexShader, o, false);
    sh.fragmentShader = patchFragment(sh.fragmentShader, o);
  };
  m.customProgramCacheKey = () => 'lev_' + key;
  return m;
}
function makeDepthMat(o) {
  const key = (o.key || 'd') + '_' + (_matKey++);
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SU, o.uniforms || {});
    sh.vertexShader = patchVertex(sh.vertexShader, o, true);
  };
  m.customProgramCacheKey = () => 'levd_' + key;
  return m;
}
// Create a mesh (or instanced mesh) with matching deformed shadow material
function deformedMesh(geo, o, count = -1) {
  const mat = makeMat(o);
  const mesh = count >= 0 ? new THREE.InstancedMesh(geo, mat, count) : new THREE.Mesh(geo, mat);
  mesh.customDepthMaterial = makeDepthMat(o);
  mesh.castShadow = o.castShadow !== false;
  mesh.receiveShadow = o.receiveShadow !== false;
  mesh.frustumCulled = false; // deformation moves vertices outside static bounds
  if (count >= 0) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

// ---- surface models ----------------------------------------------------------------------
const SURF_GEAR = /* glsl */`
  float N = vInst.x, seed = vInst.y, mt = vInst.z, dirt = vInst.w;
  vec3 p = vLocal; vec3 n = normalize(vLN);
  float r = length(p.xy); float a = atan(p.y, p.x);
  float rootR = N*0.5 - 1.25, tipR = N*0.5 + 1.0;
  float az = abs(n.z);
  float face = smoothstep(0.80, 0.97, az);
  float side = 1.0 - smoothstep(0.10, 0.35, az);
  float bevel = clamp(1.0 - face - side, 0.0, 1.0);
  float fw = max(fwidth(r), 1e-5);
  vec3 base = metalColor(mt) * (0.9 + 0.2*hash11(seed*7.31));
  float lf = fbm3(p*0.35 + seed*11.0);
  float g1 = sin(r*20.0 + 2.6*sin(a*9.0 + r*0.7));
  float g2 = sin(r*20.0 - 2.6*sin(a*9.0 + r*0.7));
  float gl = max(smoothstep(0.80,1.0,g1), smoothstep(0.80,1.0,g2));
  float engAA = 1.0 - smoothstep(0.08, 0.30, fw*20.0/6.283);
  float engMask = face * smoothstep(rootR-0.3, rootR-1.1, r) * step(3.0, N*0.5 - 3.0) * engAA;
  float lathe = sin(r*150.0) * (1.0 - smoothstep(0.05, 0.25, fw*150.0/6.283));
  float hob = sin(p.z*70.0 + r*2.0) * (1.0 - smoothstep(0.05, 0.25, fwidth(p.z)*70.0/6.283));
  float cav = (1.0 - smoothstep(rootR - 0.05, rootR + 0.8, r)) * step(rootR - 1.6, r);
  cav = max(cav, side * step(dot(n.xy, p.xy), 0.0) * 0.8);
  cav = clamp(cav, 0.0, 1.0);
  float pat = smoothstep(0.50, 0.78, fbm3(p*1.3 + seed*3.0)) * dirt;
  float verd = clamp(cav*0.85*dirt + pat*0.5, 0.0, 1.0) * (0.45 + 0.55*smoothstep(0.35,0.7,lf));
  float wear = bevel * (0.55 + 0.45*vnoise3(p*5.0));
  wear = max(wear, smoothstep(tipR-0.35, tipR, r)*0.7);
  float oil = smoothstep(0.40, 0.62, fbm3(p*1.9 + 5.0)) * (0.35 + 0.65*smoothstep(rootR-0.6, tipR, r));
  vec3 col = base * (0.86 + 0.28*lf);
  col = mix(col, min(base*1.25 + 0.05, vec3(1.0)), wear*0.65);
  col = mix(col, col*0.45, engMask*gl*0.85);
  col = mix(col, GRIME, cav*0.5*dirt);
  col = mix(col, VERDIGRIS*(0.8+0.4*lf), verd*0.85);
  sAlb = col;
  sMetal = mix(1.0, 0.05, verd*0.92);
  sRough = 0.27 + 0.16*lf;
  sRough = mix(sRough, 0.13, wear);
  sRough = mix(sRough, 0.09, oil*0.75);
  sRough = mix(sRough, 0.85, verd);
  sRough += engMask*gl*0.12;
  sOil = oil;
  sH = vScale * ( face*(engMask*gl*-0.010 + lathe*0.0006) + side*hob*0.0010 + (vnoise3(p*4.0)-0.5)*0.0035 );
`;

const SURF_HULL = /* glsl */`
  vec4 d = vData; float xm = d.x, ym = d.y, Wd = d.z, Hd = d.w;
  float seed = vInst.x, mt = vInst.y, region = vInst.z, sideW = vInst.w;
  float ed = min(min(xm, Wd-xm), min(ym, Hd-ym));
  float fw = max(fwidth(xm), fwidth(ym)) + 1e-4;
  // rivet rows around every plate
  float sp = 0.95, ins = 0.6, rr = 0.17;
  float dmin = 9.0;
  { float cx = (fract((xm - sp*0.5)/sp)-0.5)*sp; dmin = min(dmin, length(vec2(cx, ym-ins))); dmin = min(dmin, length(vec2(cx, Hd-ins-ym))); }
  { float cy = (fract((ym - sp*0.5)/sp)-0.5)*sp; dmin = min(dmin, length(vec2(xm-ins, cy))); dmin = min(dmin, length(vec2(Wd-ins-xm, cy))); }
  float rivAA = 1.0 - smoothstep(0.04, 0.14, fw);
  float riv = sqrt(max(0.0, 1.0 - (dmin*dmin)/(rr*rr))) * rivAA;
  float rivRing = smoothstep(rr+0.14, rr, dmin) * step(rr*0.97, dmin) * rivAA;
  vec3 P = vRest;
  float lf = fbm3(P*0.0042);                                   // continuous large-scale weathering
  float mf = fbm2(vec2(xm, ym)*0.45 + seed*17.0);              // per-plate mottling
  float tone = 0.95 + 0.10*hash11(seed*3.7);
  float upN = normalize(vLN).y + 0.10*(lf - 0.5);
  vec3 zone = mix(metalColor(0.0), metalColor(4.0), smoothstep(0.50, 0.82, upN));
  zone = mix(zone, metalColor(1.0), smoothstep(-0.55, -0.85, upN));
  vec3 base = (mt < 0.5 ? zone : metalColor(mt)) * tone;
  float dents = vnoise2(vec2(xm,ym)*1.25 + seed*5.0);
  // run-off streaks flow downward across plates (world space, continuous over seams)
  float stk = vnoise2(vec2((P.x + P.z)*0.55, P.y*0.035)) * vnoise2(vec2((P.x - P.z)*0.11, P.y*0.012 + 3.0));
  float streak = smoothstep(0.30, 0.62, stk) * 0.6;
  float cav = 1.0 - smoothstep(0.0, 0.45, ed);
  cav = max(cav, rivRing*0.8);
  float belly = smoothstep(0.1, -0.7, normalize(vLN).y);
  float verdAmt = (0.10 + 0.6*belly) * smoothstep(0.35, 0.75, lf + 0.25*mf);
  float verd = clamp(cav*0.8 + streak*0.35 + smoothstep(0.65,0.85,mf)*0.35, 0.0, 1.0) * verdAmt;
  float wear = clamp((1.0 - smoothstep(0.0, 0.10, ed)) + riv*0.7, 0.0, 1.0);
  vec3 col = base * (0.90 + 0.16*mf) * (0.78 + 0.44*lf);
  col = mix(col, GRIME, clamp(streak*0.32 + cav*0.40, 0.0, 1.0) * (0.6 + 0.4*lf));
  col = mix(col, VERDIGRIS*(0.7+0.6*mf), verd);
  col = mix(col, min(base*1.3, vec3(1.0)), wear*0.5*(1.0-verd));
  col = mix(col, GRIME*1.5 + base*0.10, sideW*0.85);
  sAlb = col;
  sMetal = clamp(1.0 - verd*0.92 - streak*0.2, 0.0, 1.0);
  sRough = 0.33 + 0.18*mf + streak*0.20 + (1.0 - lf)*0.08;
  sRough = mix(sRough, 0.16, wear*0.6);
  sRough = mix(sRough, 0.88, verd);
  sRough = mix(sRough, 0.8, sideW);
  sOil = 0.35 * smoothstep(0.55, 0.80, lf + 0.2*mf) * (1.0 - verd) * (1.0 - sideW);
  sH = riv*0.11 + (dents-0.5)*0.06*(1.0 - smoothstep(0.15,1.2,fw)) - cav*0.025;
  float veinD = distance(vRest, uVein.xyz);
  float vdt = uTime - uVein.w;
  float front = vdt*560.0;
  float vein = (exp(-abs(veinD - front)/110.0) * exp(-max(vdt,0.0)*0.8) * step(0.0, vdt) + uVeinI*1.3*exp(-veinD/300.0)) * step(region, 0.5) * (1.0 - smoothstep(21.0, 22.0, uTime));
  float seam = 1.0 - smoothstep(0.0, 0.25, ed);
  float flick = 0.55 + 0.45*vnoise2(vec2(P.x*0.02 + P.z*0.02, uTime*23.0));
  sEm = vec3(0.30, 0.62, 1.0) * seam * vein * 28.0 * flick;
`;

const SURF_STRUCT = /* glsl */`
  vec3 P = vLocal * vScale; vec3 n = normalize(vLN);
  float mt = vInst.z, dirt = vInst.w, seed = vInst.y;
  float lf = fbm3(P*0.045 + seed*3.1);
  float mf = fbm3(P*0.55 + 1.3);
  vec3 base = metalColor(mt) * (0.84 + 0.32*lf);
  vec3 vn = normalize(vNormal);
  float curv = clamp(length(fwidth(vn)) / max(length(fwidth(vViewPosition)), 1e-5) * 0.35, 0.0, 1.0);
  float patch2 = smoothstep(0.52, 0.78, mf) * dirt;
  float hang = smoothstep(0.2, -0.8, n.y) * dirt * 0.5;
  float verd = clamp(patch2*0.7 + hang*smoothstep(0.4,0.7,lf), 0.0, 1.0);
  float streak = smoothstep(0.6, 0.9, vnoise2(vec2(P.z*1.7 + P.x*0.3, P.y*0.12))) * dirt * 0.6;
  vec3 col = base;
  col = mix(col, GRIME, streak*0.6);
  col = mix(col, VERDIGRIS*(0.7+0.6*mf), verd*0.8);
  col = mix(col, min(base*1.35, vec3(1.0)), curv*0.6*(1.0-verd));
  sAlb = col;
  sMetal = clamp(1.0 - verd*0.9, 0.0, 1.0);
  sRough = mix(0.28 + 0.25*mf, 0.15, curv*0.7);
  sRough = mix(sRough, 0.85, verd);
  sH = (vnoise3(P*2.2)-0.5)*0.03*(1.0 - smoothstep(0.1, 1.0, length(fwidth(P))));
  ${''}
`;

const SURF_DARK = /* glsl */`
  vec3 P = vRest;
  float mf = fbm3(P*0.08);
  sAlb = vec3(0.05, 0.045, 0.04) * (0.7 + 0.6*mf);
  sMetal = 0.7; sRough = 0.55 + 0.2*mf;
  float veinD = distance(vRest, uVein.xyz);
  float vdt = uTime - uVein.w;
  float vein = (exp(-abs(veinD - vdt*560.0)/110.0) * exp(-max(vdt,0.0)*0.8) * step(0.0, vdt) + uVeinI*1.3*exp(-veinD/300.0)) * (1.0 - smoothstep(21.0, 22.0, uTime));
  float lines = smoothstep(0.92, 1.0, abs(sin(P.x*0.25 + 1.7*sin(P.z*0.03+P.y*0.02))));
  sEm = vec3(0.3,0.62,1.0) * vein * (6.0 + 30.0*lines);
`;

const SURF_CITY = /* glsl */`
  vec2 f = vData.xy; float bid = vData.z; float kind = vData.w;
  vec2 g = vec2(f.x/3.3, f.y/4.1);
  vec2 cell = floor(g); vec2 lc = fract(g);
  float win = step(0.2, lc.x)*step(lc.x, 0.8)*step(0.3, lc.y)*step(lc.y, 0.82);
  float h = hash12(cell + bid*37.1);
  float isWall = 1.0 - step(0.5, kind);
  float lit = step(0.30, h) * win * isWall;
  vec3 warm = mix(vec3(1.0,0.48,0.13), vec3(1.0,0.74,0.40), hash12(cell*1.7+bid));
  float fw = max(fwidth(g.x), fwidth(g.y));
  float aa = 1.0 - smoothstep(0.25, 0.9, fw);
  float L = mix(0.70*0.6*0.52*isWall, lit, aa);
  float roofLamp = step(1.5, kind) * 1.0;
  sEm = warm * (L * (2.5 + 5.0*hash12(cell+3.3)) + roofLamp*6.0) * uCityGlow;
  vec3 wall = metalColor(mod(bid*7.0, 3.0) < 1.0 ? 1.0 : 4.0) * (0.55 + 0.3*hash11(bid));
  sAlb = mix(wall, vec3(0.015), win*aa*isWall);
  sMetal = mix(0.85, 0.2, win*aa); sRough = mix(0.45, 0.08, win*aa);
`;

const SURF_GLASS = /* glsl */`
  vec2 q = vLocal.xy;
  float rr = length(q);
  vec3 vb = voronoiBorder(q*uGlassScale + vec2(vInst.y*13.0, vInst.y*7.0));
  float lead = 1.0 - smoothstep(0.03, 0.07, vb.x);
  float pick = vb.y;
  vec3 c = pick < 0.2 ? vec3(1.0,0.42,0.05) : pick < 0.4 ? vec3(0.85,0.08,0.05) : pick < 0.6 ? vec3(0.95,0.72,0.15) : pick < 0.8 ? vec3(0.10,0.35,0.95) : vec3(0.12,0.75,0.35);
  c *= 0.75 + 0.5*vb.z;
  float center = smoothstep(1.0, 0.0, rr);
  sAlb = mix(c, vec3(0.02), lead);
  sMetal = lead; sRough = mix(0.04, 0.5, lead);
  sEm = c * (1.0 - lead) * uGlassGlow * vInst.x * (0.6 + 0.6*center) * (0.8 + 0.4*vnoise2(q*3.0 + vb.yz*10.0));
`;
