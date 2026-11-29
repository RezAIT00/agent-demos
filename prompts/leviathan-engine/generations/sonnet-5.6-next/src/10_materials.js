/* ================= procedural materials (MeshPhysicalMaterial + injected GLSL) ================= */
U.uSkyCube = { value: null };
U.uSunCol = { value: new THREE.Vector3(1, 0.6, 0.3) };
U.uFogInt = { value: new THREE.Vector3(0.05, 0.03, 0.02) };

const GL_NOISE = /* glsl */`
float h31(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + vec3(17.1,3.7,9.2); a *= 0.5; } return s; }
`;

const GL_SWIM = /* glsl */`
const float SW_K = ${(TAU / 1750).toFixed(8)}, SW_W = ${(TAU / 7.5).toFixed(8)}, SW_PH = 0.6;
float swAmp(float x){ float u = clamp((340.0 - x)/1340.0, 0.0, 1.0); return 3.5 + 76.0*pow(u, 1.75); }
float swAmpD(float x){ float u = clamp((340.0 - x)/1340.0, 0.0, 1.0); return (u > 0.0 && u < 1.0) ? -76.0*1.75*pow(u, 0.75)/1340.0 : 0.0; }
float swSlope(float x, float t){ float a = SW_K*x - SW_W*t + SW_PH; return swAmpD(x)*sin(a) + swAmp(x)*SW_K*cos(a); }
float swY(float x, float t){ return swAmp(x)*sin(SW_K*x - SW_W*t + SW_PH); }
vec3 rotAxis(vec3 v, vec3 ax, float a){ float c = cos(a), s = sin(a); return v*c + cross(ax, v)*s + ax*dot(ax, v)*(1.0 - c); }
vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
`;

const GL_VERT_PARS = /* glsl */`
uniform float uTime; uniform float uOpen; uniform float uIris;
#ifdef LEV_ANIM
attribute vec4 aAnim;
#endif
#ifdef LEV_HINGE
attribute vec4 aHA; attribute vec4 aHB;
#endif
#ifdef LEV_FLAP
attribute vec4 aFlap;
#endif
varying vec3 vLoc; varying vec3 vSc; varying vec3 vBody; varying vec2 vPUv; varying float vSeed; varying vec3 vLN;
void levTransform(vec3 pos, vec3 nrm, out vec3 gP, out vec3 gN){
  vec3 p = pos, n = nrm;
  vLoc = pos; vLN = nrm; vPUv = uv; vSc = vec3(1.0); vSeed = 0.0;
  #ifdef LEV_ANIM
  {
    float ty = aAnim.x, a = 0.0;
    if (ty < 0.5) { a = aAnim.z + aAnim.y*uTime; p.xy = rot2(p.xy, a); n.xy = rot2(n.xy, a); }
    else if (ty < 1.5) { p.z += aAnim.w*0.5*(1.0 - cos(aAnim.y*uTime + aAnim.z)); }
    else if (ty < 2.5) { float u = aAnim.y*uTime + aAnim.z; float k = floor(u); float f = fract(u); a = (k + smoothstep(0.0, 0.22, f))*aAnim.w; p.xy = rot2(p.xy, a); n.xy = rot2(n.xy, a); }
    else if (ty < 3.5) { a = aAnim.w*tanh(2.5*sin(aAnim.y*uTime + aAnim.z)); p.xy = rot2(p.xy, a); n.xy = rot2(n.xy, a); }
    else if (ty < 4.5) { p.y += aAnim.w*0.5*(1.0 - cos(aAnim.y*uTime + aAnim.z)); }
    else if (ty < 5.5) { a = aAnim.z + aAnim.w*uIris; p.xy = rot2(p.xy, a); n.xy = rot2(n.xy, a); }
    else if (ty < 6.5) { float w = abs(p.z); float fl = sin(aAnim.y*uTime + aAnim.z); p.y += (0.35*w + 0.12*w*w)*aAnim.w*fl; n.y += 0.4*sign(p.z)*fl*aAnim.w; }
    else { a = aAnim.z + aAnim.y*uTime; p.xz = rot2(p.xz, a); n.xz = rot2(n.xz, a); }
  }
  #endif
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vSc = vec3(length(im[0]), length(im[1]), length(im[2]));
    vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719)))*43758.5453);
    p = (instanceMatrix*vec4(p, 1.0)).xyz;
    n = normalize(im*(n/vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]))));
  }
  #endif
  #ifdef LEV_HINGE
  {
    float pr = clamp((uOpen - aHA.w)/0.20, 0.0, 1.0);
    float e = 1.0 + 2.70158*pow(pr - 1.0, 3.0) + 1.70158*pow(pr - 1.0, 2.0);
    float ang = aHB.w*e;
    p = aHA.xyz + rotAxis(p - aHA.xyz, aHB.xyz, ang); n = rotAxis(n, aHB.xyz, ang);
  }
  #endif
  #ifdef LEV_FLAP
  {
    float ta = atan(swSlope(aFlap.x, uTime - aFlap.z));
    float fa = aFlap.w*ta;
    p.xy = aFlap.xy + rot2(p.xy - aFlap.xy, fa); n.xy = rot2(n.xy, fa);
  }
  #endif
  vBody = p;
  #ifdef LEV_RIVET
  if (uv.x > 9.5) { float dd = length(p - cameraPosition); float kk = smoothstep(760.0, 380.0, dd); p -= n*(1.0 - kk)*1.1; }
  #endif
  #ifdef LEV_WARP
  {
    float th = atan(swSlope(p.x, uTime)); float st = sin(th), ct = cos(th);
    gP = vec3(p.x - p.y*st, swY(p.x, uTime) + p.y*ct, p.z);
    gN = vec3(n.x*ct - n.y*st, n.x*st + n.y*ct, n.z);
  }
  #else
  gP = p; gN = n;
  #endif
}
`;

function injectVertex(vs, withNormal) {
  vs = vs.replace('#include <common>', '#include <common>\n' + GL_NOISE + GL_SWIM + GL_VERT_PARS);
  if (withNormal) {
    vs = vs.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 gP, gN; levTransform(position, normal, gP, gN);');
    vs = vs.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * gN;');
  } else {
    vs = vs.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); vec3 gP, gN; levTransform(position, normal, gP, gN);');
  }
  vs = vs.replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(gP, 1.0); gl_Position = projectionMatrix * mvPosition;');
  vs = vs.replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(gP, 1.0);');
  return vs;
}

const GL_FRAG_COMMON = /* glsl */`
uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform mat3 uCamRot; uniform float uFogD; uniform vec3 uFogInt; uniform float uInterior;
uniform samplerCube uSkyCube; uniform float uElec; uniform vec4 uStrike; uniform float uGlow; uniform float uWinGlow;
uniform float uFeat; uniform float uOil; uniform float uBump; uniform float uEng; uniform float uPat; uniform float uRMin;
varying vec3 vLoc; varying vec3 vSc; varying vec3 vBody; varying vec2 vPUv; varying float vSeed; varying vec3 vLN;
vec3 bumpN(vec3 vpos, vec3 n, float h, float fd){
  vec3 sx = dFdx(vpos), sy = dFdy(vpos); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1)*fd;
  vec3 grad = sign(det)*(hx*r1 + hy*r2); return normalize(abs(det)*n - grad);
}
vec3 metalPalette(float t){
  const vec3 brass = vec3(0.80, 0.56, 0.20), copper = vec3(0.86, 0.36, 0.20), steel = vec3(0.19, 0.195, 0.21), bronze = vec3(0.62, 0.40, 0.18);
  return t < 0.33 ? mix(brass, copper, t/0.33) : (t < 0.66 ? mix(copper, steel, (t - 0.33)/0.33) : mix(steel, bronze, (t - 0.66)/0.34));
}
float scratchField(vec3 P, float F, float pf){
  float sp = F*0.9;
  float a = vnoise(vec3(P.x/(sp*14.0), P.y/sp, P.z/sp));
  float b = vnoise(vec3(P.y/(sp*14.0) + 4.0, P.z/sp, P.x/sp));
  float c = vnoise(vec3(P.z/(sp*14.0) + 8.0, P.x/sp, P.y/sp));
  float s = max(smoothstep(0.72, 0.90, a), max(smoothstep(0.72, 0.90, b), smoothstep(0.74, 0.92, c)));
  return s*(1.0 - smoothstep(sp*0.3, sp*1.6, pf));
}
float engraveField(vec3 P, float pf){
  // guilloche rosette on the faces, fine machined grooves on the flanks (metres; fades out when finer than a pixel)
  float sp = 0.0026, f = 6.2831853/sp;
  float r = length(P.xy), th = atan(P.y, P.x);
  float rose = 0.5 + 0.5*sin(r*f + 2.4*sin(th*18.0) + 1.6*sin(th*7.0 + r*40.0));
  float face = smoothstep(0.82, 0.98, rose);
  float groove = smoothstep(0.7, 0.95, 0.5 + 0.5*sin(P.z*f*0.8 + sin(th*5.0)*0.6));
  float fz = smoothstep(0.55, 0.85, abs(vLN.z));
  return mix(groove, face, fz)*(1.0 - smoothstep(sp*0.22, sp*0.8, pf))*uEng;
}
vec3 glassPalette(float h){
  h = fract(h); vec3 c;
  if (h < 0.16) c = vec3(1.0, 0.10, 0.07); else if (h < 0.33) c = vec3(1.0, 0.55, 0.08); else if (h < 0.5) c = vec3(0.95, 0.85, 0.2);
  else if (h < 0.66) c = vec3(0.05, 0.75, 0.55); else if (h < 0.83) c = vec3(0.10, 0.35, 1.0); else c = vec3(0.65, 0.15, 0.95);
  return c;
}
`;

const GL_FRAG_METAL = (o) => /* glsl */`
{
  vec3 P = ${o.bodyNoise ? 'vBody*0.35' : 'vLoc*vSc.x'} + vSeed*53.0;
  float pf = length(fwidth(P)) + 1e-6;
  float typ = vColor.x, patA = vColor.y*uPat, wearA = vColor.z;
  vec3 base = metalPalette(typ);
  vec3 vp = -vViewPosition;
  vec3 dpx = dFdx(vp), dpy = dFdy(vp), dnx = dFdx(normal), dny = dFdy(normal);
  float curv = (dot(dnx, dpx) + dot(dny, dpy))/(dot(dpx, dpx) + dot(dpy, dpy) + 1e-14);
  float F = uFeat*${o.bodyNoise ? '0.35' : 'vSc.x'};
  float kf = curv*uFeat*${o.bodyNoise ? '1.0' : 'vSc.x'};
  float convex = smoothstep(0.30, 1.0, kf), concave = smoothstep(0.30, 1.0, -kf);
  float big = fbm(P/(F*60.0) + 3.1), mid = fbm(P/(F*9.0) + 9.7), fine = vnoise(P/(F*1.4));
  float scr = scratchField(P, F, pf);
  float pat = patA*(0.12 + 1.5*concave + 0.8*mid + 0.5*smoothstep(0.55, 0.85, big));
  pat += patA*0.55*smoothstep(0.55, 0.80, vnoise(vec3(P.x/(F*5.0), P.y/(F*70.0), P.z/(F*5.0)) + 2.0));
  pat = smoothstep(0.62, 0.95, pat);
  vec3 col = base;
  col *= mix(1.0, 0.55, 0.6*concave + 0.30*smoothstep(0.55, 0.9, big));
  vec3 polished = clamp(base*1.35 + vec3(0.10, 0.09, 0.07), 0.0, 1.0);
  float wear = clamp(convex*(0.55 + wearA), 0.0, 1.0);
  col = mix(col, polished, wear);
  col = mix(col, polished*1.1, scr*0.5);
  col = mix(col, mix(vec3(0.05, 0.32, 0.26), vec3(0.14, 0.52, 0.40), fine), pat);
  float rough = 0.30 + 0.30*mid + 0.12*fine;
  rough = mix(rough, 0.13, wear); rough = mix(rough, 0.82, pat); rough += scr*0.18;
  float oil = smoothstep(0.56, 0.74, fbm(P/(F*20.0) + vec3(11.0, 5.0, 2.0)))*uOil*(1.0 - pat);
  rough = mix(rough, 0.10, oil); col *= mix(1.0, 0.80, oil);
  diffuseColor.rgb = col; roughnessFactor = clamp(max(rough, uRMin), 0.05, 1.0); metalnessFactor = mix(1.0, 0.10, pat);
  float eng = ${o.engrave ? 'engraveField(vLoc*vSc.x, pf)' : '0.0'};
  float hgt = (-scr*0.15 + mid*0.25 + fine*0.10 + big*0.2)*F*0.12 + eng*0.00018;
  normal = bumpN(vp, normal, hgt*uBump, faceDirection);
  vOil = oil;
  ${o.elec ? `
  float eg = 1.0 - smoothstep(0.0, 1.7, vPUv.x);
  float dS = length(vBody - uStrike.xyz); float age = uTime - uStrike.w;
  float front = exp(-pow((dS - age*320.0)/150.0, 2.0));
  float resid = exp(-max(age, 0.0)*0.85)*(1.0 - smoothstep(age*320.0, age*320.0 + 160.0, dS));
  float flick = 0.65 + 0.35*sin(uTime*57.0 + vPUv.y*40.0 + dS*0.045);
  float vein = eg*(front*1.5 + resid*0.7)*flick*uElec*step(0.0, age);
  totalEmissiveRadiance += vec3(0.20, 0.50, 1.0)*vein*1.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.5, 1.0)*0.3, clamp(vein*0.5, 0.0, 0.6));
  ` : ''}
}
`;

const GL_FRAG_GLASS = /* glsl */`
{
  vec3 P = vLoc;
  float cs = 0.30;
  vec2 g = P.xy/cs + vSeed*40.0; vec2 gi = floor(g), gf = fract(g);
  float d1 = 9.0, d2 = 9.0; vec2 cid = gi;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)); vec2 pt = o + vec2(h21(gi + o + 3.1), h21(gi + o + 11.7));
    float d = length(pt - gf); if (d < d1) { d2 = d1; d1 = d; cid = gi + o; } else if (d < d2) d2 = d;
  }
  float came = smoothstep(0.0, 0.085, d2 - d1);
  vec3 gc = glassPalette(h21(cid + 5.0) + vColor.x);
    float lum = (0.5 + 0.9*h21(cid + 9.0));
  diffuseColor.rgb = mix(vec3(0.02), gc*0.16, came);
  roughnessFactor = mix(0.45, 0.07, came); metalnessFactor = mix(0.9, 0.0, came);
  totalEmissiveRadiance += gc*lum*came*uGlow*(0.7 + 2.0*vColor.y)*(0.8 + 0.2*sin(uTime*1.7 + vSeed*40.0));
  vOil = 0.0;
}
`;

const GL_FRAG_LAMP = /* glsl */`
{ diffuseColor.rgb = vec3(0.02); roughnessFactor = 0.3; metalnessFactor = 0.0; totalEmissiveRadiance = vColor; vOil = 0.0; }
`;

const GL_FRAG_RETINA = /* glsl */`
{ diffuseColor.rgb = vec3(0.02); roughnessFactor = 0.4; metalnessFactor = 0.0; float rr = length(vLoc.xy)/29.0; totalEmissiveRadiance = vColor*(0.10 + 1.5*pow(smoothstep(1.0, 0.0, rr), 1.7)); vOil = 0.0; }
`;

const GL_FRAG_CLEAR = /* glsl */`
{ diffuseColor.rgb = vec3(1.0); roughnessFactor = 0.03; metalnessFactor = 0.0; vOil = 0.0; }
`;

const GL_FRAG_CITY = /* glsl */`
{
  vec3 P = vLoc*vSc;
  bool side = abs(vLN.y) < 0.5;
  vec2 q = abs(vLN.x) > 0.5 ? vec2(P.z, P.y) : vec2(P.x, P.y);
  vec2 cell = vec2(q.x/3.3, q.y/4.6); vec2 ci = floor(cell), cf = fract(cell);
  float win = step(0.22, cf.x)*step(cf.x, 0.78)*step(0.28, cf.y)*step(cf.y, 0.72);
  float rnd = h31(vec3(ci, vSeed*91.0 + floor(vLN.x*2.0)));
  float lit = step(0.42, rnd);
  float tw = 0.75 + 0.25*sin(uTime*(0.7 + rnd*2.0) + rnd*40.0);
  vec3 wc = mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.86, 0.5), h31(vec3(ci, 4.0))); if (rnd > 0.93) wc = vec3(1.0, 0.45, 0.35);
  float sideM = side ? 1.0 : 0.0;
  totalEmissiveRadiance += wc*win*lit*tw*sideM*uWinGlow*5.0;
  float roofBand = smoothstep(0.0, 0.6, abs(fract(q.y/9.0) - 0.5));
  vec3 base = mix(vec3(0.20, 0.12, 0.07), vec3(0.45, 0.30, 0.14), vColor.x);
  diffuseColor.rgb = base*mix(0.7, 1.0, roofBand)*(1.0 - 0.8*win*sideM);
  roughnessFactor = 0.55; metalnessFactor = 0.75; vOil = 0.0;
}
`;

const GL_FRAG_FOG = /* glsl */`
#ifdef USE_FOG
{
  vec3 vd = normalize(uCamRot*normalize(-vViewPosition));
  float ff = 1.0 - exp(-uFogD*uFogD*vFogDepth*vFogDepth);
  vec3 hz = textureLod(uSkyCube, vd, 2.0).rgb;
  hz = mix(hz, uFogInt, uInterior);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, clamp(ff, 0.0, 1.0));
}
#endif
`;

function makeMat(o = {}) {
  const kind = o.kind || 'metal';
  const flags = { kind, rivet: !!o.rivet, anim: !!o.anim, hinge: !!o.hinge, flap: !!o.flap, warp: o.warp !== false, elec: !!o.elec, bodyNoise: !!o.bodyNoise, engrave: !!o.engrave };
  const key = 'lev' + JSON.stringify(flags);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 1.0, roughness: 0.4, vertexColors: !!o.vertexColors,
    clearcoat: 1.0, clearcoatRoughness: 0.18, iridescence: 1.0, iridescenceIOR: 1.55, iridescenceThicknessRange: [200, 640],
    envMapIntensity: o.env ?? 1.0, side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent, opacity: o.opacity ?? 1.0, transmission: o.transmission ?? 0, ior: 1.5, thickness: 3.0, attenuationColor: new THREE.Color(1.0, 0.85, 0.6), attenuationDistance: 60,
  });
  mat.userData.lev = true;
  const uni = {
    uRMin: { value: o.rmin ?? 0.05 }, uFeat: { value: o.feat ?? 0.1 }, uOil: { value: o.oil ?? 0.6 }, uBump: { value: o.bump ?? 1.0 }, uEng: { value: o.eng ?? 0.0 }, uPat: { value: o.pat ?? 1.0 },
  };
  mat.userData.uni = uni;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, uni);
    let vs = shader.vertexShader;
    const defs = (flags.anim ? '#define LEV_ANIM\n' : '') + (flags.hinge ? '#define LEV_HINGE\n' : '') + (flags.flap ? '#define LEV_FLAP\n' : '') + (flags.warp ? '#define LEV_WARP\n' : '');
    vs = defs + injectVertex(vs, true);
    let fs = shader.fragmentShader;
    fs = fs.replace('#include <common>', '#include <common>\n' + GL_NOISE + GL_FRAG_COMMON + 'float vOil;\n');
    fs = fs.replace('#include <color_fragment>', '');
    const body = kind === 'glass' ? GL_FRAG_GLASS : kind === 'city' ? GL_FRAG_CITY : kind === 'lamp' ? GL_FRAG_LAMP : kind === 'clear' ? GL_FRAG_CLEAR : kind === 'retina' ? GL_FRAG_RETINA : GL_FRAG_METAL(flags);
    fs = fs.replace('#include <lights_physical_fragment>', body + '\n#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat = vOil*0.95; material.clearcoatRoughness = 0.10;\n#endif\n#ifdef USE_IRIDESCENCE\n material.iridescence = vOil*0.9;\n#endif\n');
    fs = fs.replace('#include <fog_fragment>', GL_FRAG_FOG);
    shader.vertexShader = vs; shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// depth material that applies the identical transform (needed for shadow maps of animated / warped instances)
const depthMatCache = {};
function makeDepthMat(o = {}) {
  const flags = { anim: !!o.anim, hinge: !!o.hinge, flap: !!o.flap, warp: o.warp !== false };
  const key = 'levd' + JSON.stringify(flags);
  if (depthMatCache[key]) return depthMatCache[key];
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: U.uTime, uOpen: U.uOpen, uIris: U.uIris });
    const defs = (flags.anim ? '#define LEV_ANIM\n' : '') + (flags.hinge ? '#define LEV_HINGE\n' : '') + (flags.flap ? '#define LEV_FLAP\n' : '') + (flags.warp ? '#define LEV_WARP\n' : '');
    shader.vertexShader = defs + injectVertex(shader.vertexShader, false);
  };
  m.customProgramCacheKey = () => key;
  depthMatCache[key] = m;
  return m;
}

// helper: register a mesh with the shadow system
function shadowify(mesh, o = {}) {
  mesh.frustumCulled = false;
  mesh.castShadow = o.cast !== false; mesh.receiveShadow = o.receive !== false;
  if (mesh.castShadow) mesh.customDepthMaterial = makeDepthMat({ anim: o.anim, hinge: o.hinge, flap: o.flap, warp: o.warp });
  return mesh;
}
