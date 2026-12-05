// ───────────────────────────────────────────────────────────────────────────
// River, canals and pools (planar reflection, refraction, foam), and the great
// waterfalls that carry the river from slice to slice down the helix.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_NOISE, GLSL_SKY, GLSL_FOG } from './glsl.js';
import { material } from './gfx.js';
import { RIVER, RIVER_EXIT_S, riverHalfWidth, LAND, EXIT, FALL_REACH } from './landform.js';
import { toWorld, STEP, CLOUD_TOP } from './config.js';
import { clamp, smoothstep, lerp, Polyline } from './util.js';
import { Particles, P } from './particles.js';

export const WATER_STYLE = {
  // shallow, deep, clarity (m), wave, foam, glint
  jungle: { shallow: [0.070, 0.105, 0.040], deep: [0.016, 0.044, 0.030], clarity: 2.2, wave: 0.8, foam: 0.5 },
  melt: { shallow: [0.300, 0.420, 0.430], deep: [0.150, 0.270, 0.300], clarity: 0.45, wave: 1.1, foam: 0.85 },
  clear: { shallow: [0.075, 0.150, 0.120], deep: [0.012, 0.062, 0.088], clarity: 3.6, wave: 0.9, foam: 0.55 },
  silt: { shallow: [0.140, 0.140, 0.075], deep: [0.040, 0.070, 0.055], clarity: 1.6, wave: 0.85, foam: 0.5 },
  grim: { shallow: [0.135, 0.100, 0.060], deep: [0.072, 0.055, 0.037], clarity: 0.35, wave: 0.75, foam: 0.35 },
  urban: { shallow: [0.040, 0.095, 0.100], deep: [0.010, 0.043, 0.065], clarity: 2.0, wave: 1.0, foam: 0.4 },
  future: { shallow: [0.040, 0.190, 0.200], deep: [0.006, 0.075, 0.140], clarity: 4.5, wave: 0.85, foam: 0.5 },
  crystal: { shallow: [0.060, 0.170, 0.150], deep: [0.010, 0.095, 0.130], clarity: 8.0, wave: 0.7, foam: 0.45 },
};

const VS = /* glsl */ `
in vec4 aFlow;      // s along (m), u across (m), half width, flow speed
in vec2 aDir;       // flow direction in local xz
out vec3 vWorld;
out vec3 vLocal;
out vec4 vFlow;
out vec2 vDir;
void main(){
  vLocal = position;
  vFlow = aFlow;
  vDir = aDir;
  vec4 wp = modelMatrix*vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}
`;

const FS = /* glsl */ `
${GLSL_FRAG_HEADER}
uniform sampler2D uSceneColor;
uniform sampler2D uReflection;
uniform mat4 uReflectionMat;
uniform float uReflectY;
uniform float uReflectWeight;
uniform vec2 uResolution;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec4 uWater;        // clarity, wave, foam, nano glints
uniform mat4 uSliceM;
uniform vec4 uBoats[12];    // x, z, heading, strength (slice local)
uniform vec4 uRocks[16];    // x, z, radius, strength
uniform vec2 uLanding;
uniform float uLandStrength;
in vec3 vWorld;
in vec3 vLocal;
in vec4 vFlow;
in vec2 vDir;
layout(location=0) out vec4 outColor;
vec2 grad(vec2 uv){ return (texture(uNoiseN, uv).rg - 0.5)*2.0; }
void main(){
  if(vWorld.y < uClipY) discard;
  vec2 lp = vLocal.xz;
  if(dot(lp,lp) > 1001.0*1001.0) discard;
  vec2 uvh = ((lp + 1024.0)*0.5 + 0.5)/1025.0;
  float bed = texture(uHeightMap, uvh).r;
  float depth = vLocal.y - bed;
  if(depth < -0.35) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  float fp = length(fwidth(lp));
  vec2 dir = normalize(vDir + vec2(1e-5));
  vec2 side = vec2(-dir.y, dir.x);
  // flow-aligned coordinates (metres)
  vec2 fc = vec2(vFlow.x, vFlow.y);
  float sp = vFlow.w;
  float edge = vFlow.z - abs(vFlow.y);
  float spd = sp*mix(0.55, 1.15, clamp(edge/vFlow.z, 0.0, 1.0));
  float t = uTime;
  vec2 g1 = grad(vec2(fc.x - t*spd*2.2, fc.y)/vec2(61.0,47.0));
  vec2 g2 = grad(vec2(fc.x - t*spd*3.3, fc.y + t*0.5)/vec2(19.0,17.0) + 0.37);
  vec2 g3 = grad(vec2(lp.x + t*0.9, lp.y + t*0.35)/6.4 + 0.11);
  vec2 g4 = grad(vec2(lp.x - t*0.4, lp.y - t*0.8)/2.3 + 0.63);
  float f3 = 1.0 - smoothstep(0.4, 2.0, fp), f4 = 1.0 - smoothstep(0.12, 0.7, fp);
  vec2 gf = g1*0.10 + g2*0.12 + (g3.x*vec2(1,0)+g3.y*vec2(0,1))*0.0;
  vec2 gl = dir*gf.x + side*gf.y + g3*0.17*f3 + g4*0.12*f4 + (g2.x*dir+g2.y*side)*0.05;
  gl *= uWater.y;
  // wakes behind moving boats
  float wakeFoam = 0.0;
  for(int i=0;i<12;i++){
    vec4 b = uBoats[i];
    if(b.w <= 0.0) continue;
    vec2 d = lp - b.xy;
    vec2 h = vec2(cos(b.z), sin(b.z));
    float back = -dot(d, h);
    float lat = dot(d, vec2(-h.y, h.x));
    if(back < -8.0 || back > 130.0) continue;
    float spread = 3.0 + back*0.34;
    float armd = (abs(lat) - spread)/(1.2+back*0.045); float arm = exp(-armd*armd)*exp(-back/55.0)*step(0.0, back);
    float cored = lat/(2.2+back*0.07); float core = exp(-cored*cored)*exp(-max(back,0.0)/34.0)*smoothstep(-6.0, 2.0, back);
    float rip = sin(back*1.4 - abs(lat)*0.7 - t*5.0);
    gl += vec2(-h.y, h.x)*sign(lat)*rip*arm*0.30*b.w;
    wakeFoam += (core*0.95 + arm*0.35)*b.w;
  }
  vec3 N = normalize(mat3(uSliceM)*normalize(vec3(-gl.x, 1.0, -gl.y)));
  vec2 suv = gl_FragCoord.xy/uResolution;
  float viewZ = -(viewMatrix*vec4(vWorld,1.0)).z;
  // refraction
  vec3 Nv = mat3(viewMatrix)*N;
  vec3 Uv = mat3(viewMatrix)*normalize(mat3(uSliceM)*vec3(0,1,0));
  vec2 off = (Nv.xy - Uv.xy)*0.16*clamp(depth*0.5, 0.0, 1.0)*clamp(25.0/viewZ, 0.1, 1.0);
  vec4 sc = texture(uSceneColor, suv + off);
  if(sc.a < viewZ) { off = vec2(0.0); sc = texture(uSceneColor, suv); }
  float thick = max(sc.a - viewZ, 0.0);
  float vdepth = max(depth, 0.0);
  float path = min(thick, vdepth/max(abs(dot(V, normalize(mat3(uSliceM)*vec3(0,1,0)))), 0.12));
  path = max(path, vdepth*0.8);
  float clarity = uWater.x;
  vec3 trans = exp(-path/clarity*vec3(1.7, 0.9, 0.8));
  float sh = sunShadow(vWorld, vec3(0,1,0))*helixShadow(vWorld);
  // light scattered inside the water is only partly shaded by what stands over it
  vec3 light = uSunColor*max(uSunDir.y,0.0)*mix(0.6, 1.0, sh)*0.5 + ambientLight(vec3(0,1,0))*0.85;
  vec3 body = mix(uShallow, uDeep, smoothstep(0.3, 4.0, vdepth))*light*1.5;
  vec3 under = sc.rgb*trans + body*(1.0 - exp(-path/(clarity*0.8)));
  // reflection
  vec3 R = reflect(-V, N);
  vec3 upW = vec3(0,1,0);
  if(dot(R, upW) < 0.015) R = normalize(R + upW*(0.03 - dot(R,upW)));
  vec3 refl = textureLod(uEnvMap, R, 0.6).rgb;
  float wPlanar = uReflectWeight*(1.0 - step(0.6, abs(vWorld.y - uReflectY)));
  if(wPlanar > 0.001){
    vec4 rp = uReflectionMat*vec4(vWorld, 1.0);
    vec2 ruv = rp.xy/rp.w + (Nv.xy - Uv.xy)*vec2(0.10, 0.22)*clamp(60.0/viewZ, 0.2, 1.0);
    ruv = clamp(ruv, vec2(0.002), vec2(0.998));
    vec3 pr = texture(uReflection, ruv).rgb;
    refl = mix(refl, pr, wPlanar);
  }
  float NoV = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98*pow(max(1.0 - NoV, 0.0), 5.0);
  F = min(F, 0.9);
  vec3 col = mix(under, refl, F);
  // sun glitter path
  vec3 H = normalize(V + uSunDir);
  float rough = mix(0.10, 0.28, smoothstep(0.3, 6.0, fp));
  float a2 = rough*rough*rough*rough;
  float NoH = max(dot(N,H),0.0);
  float dd = (NoH*NoH)*(a2-1.0)+1.0;
  col += uSunColor*sh*min(a2/(3.14159*dd*dd), 60.0)*0.06*max(dot(N,uSunDir),0.0)*3.0;
  // foam: shoreline lapping, rocks, wakes, the landing of the fall
  float n1 = ntex(vec2(fc.x - t*spd*2.4, fc.y)/vec2(11.0, 6.0)).r;
  float n2 = ntex(lp/3.1 + vec2(t*0.11, -t*0.07)).g;
  float n3 = ntex(lp/1.2 - vec2(t*0.2, t*0.16)).r;
  float lap = sin(depth*13.0 - t*2.1 + n1*7.0);
  float shore = (1.0 - smoothstep(0.02, 0.55, depth))*smoothstep(0.42, 0.72, n2*0.7 + n3*0.3 + lap*0.14);
  float foam = shore*uWater.z;
  for(int i=0;i<16;i++){
    vec4 r = uRocks[i];
    if(r.w <= 0.0) continue;
    vec2 d = lp - r.xy;
    float dd2 = length(d - dir*min(max(dot(d,dir),0.0), r.z*2.6));
    float ring = (1.0 - smoothstep(r.z*0.9, r.z*1.75, dd2 + (n2-0.5)*r.z))*smoothstep(0.45, 0.65, n1*0.5+n3*0.5);
    foam += ring*r.w;
  }
  foam += wakeFoam*smoothstep(0.35, 0.7, n2*0.6+n3*0.4)*1.3;
  // rapids where the river races to the lip
  float lipK = smoothstep(${(RIVER_EXIT_S - 130).toFixed(1)}, ${(RIVER_EXIT_S - 5).toFixed(1)}, vFlow.x)*step(vFlow.x, ${(RIVER_EXIT_S + 60).toFixed(1)});
  foam += lipK*smoothstep(0.55 - lipK*0.2, 0.8, ntex(vec2(fc.x - t*14.0, fc.y*2.0)/vec2(26.0, 17.0)).g*0.7 + n3*0.3)*step(0.1, sp);
  // churn beneath the incoming fall
  if(uLandStrength > 0.0){
    vec2 d = lp - uLanding;
    float rl = length(d);
    if(rl < 190.0){
      float ang = atan(d.y, d.x);
      float churn = (1.0 - smoothstep(22.0, 70.0, rl + (ntex(vec2(ang*1.8, rl/40.0 - t*0.9)).r - 0.5)*30.0));
      float rings = smoothstep(0.55, 0.8, ntex(vec2(ang*2.4 + t*0.03, rl/17.0 - t*1.05)).g)*(1.0-smoothstep(50.0, 150.0, rl));
      foam += (churn*(0.7+0.6*smoothstep(0.3,0.7,n3)) + rings*0.65)*uLandStrength;
      N = normalize(N + vec3((n2-0.5), 0.0, (n3-0.5))*churn*1.4);
    }
  }
  foam = clamp(foam, 0.0, 1.0);
  vec3 foamCol = vec3(0.78,0.81,0.84)*(uSunColor*sh*(0.12+0.25*max(uSunDir.y,0.0)) + ambientLight(vec3(0,1,0))*1.05);
  col = mix(col, foamCol, foam);
  // filter swarms glinting under the surface
  if(uWater.w > 0.0){
    vec2 cell = floor((lp + vec2(sin(t*0.4+lp.y*0.05), cos(t*0.31+lp.x*0.04))*3.0 - dir*t*1.2)*1.35);
    float h = hash12(cell);
    float school = smoothstep(0.55, 0.78, ntex((lp - dir*t*2.5)/57.0).g);
    float tw = pow(0.5+0.5*sin(t*4.0 + h*80.0), 8.0);
    float spark = step(0.90, h)*school*(0.25+tw*2.2)*(1.0-smoothstep(0.7,3.0,fp));
    col += vec3(0.1,0.85,0.95)*(spark*1.3 + school*0.045)*uWater.w;
  }
  col += localLights(vWorld, N, vec3(0.05));
  // soft shore
  float a = smoothstep(-0.3, 0.12, depth);
  col = applyAtmosphere(col, vWorld);
  vec3 bg = texture(uSceneColor, suv).rgb;
  outColor = vec4(mix(bg, col, a), 1.0);
}
`;

export function waterMaterial(slice, style, extra = {}) {
  const s = WATER_STYLE[style];
  return material(slice, {
    vertex: VS,
    fragment: FS,
    uniforms: {
      uShallow: { value: new THREE.Vector3(...s.shallow) },
      uDeep: { value: new THREE.Vector3(...s.deep) },
      uWater: { value: new THREE.Vector4(s.clarity, s.wave, s.foam, extra.glints || 0) },
      uBoats: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) },
      uRocks: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
      uLanding: { value: new THREE.Vector2(LAND.x, LAND.y) },
      uLandStrength: { value: extra.landing ?? 1 },
    },
    side: THREE.DoubleSide,
    name: 'water',
  });
}

function ribbonGeometry(line, halfW, y, flow, across = 14, s0 = 0, s1 = line.length, step = 5) {
  const pos = [];
  const fl = [];
  const dr = [];
  const idx = [];
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const ta = new THREE.Vector3();
  const tb = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    line.at(s, p);
    line.tangent(Math.max(0, s - 6), ta);
    line.tangent(Math.min(line.length - 0.01, s + 6), tb);
    t.addVectors(ta, tb).add(line.tangent(Math.min(s, line.length - 0.01))).normalize();
    const w = typeof halfW === 'function' ? halfW(s) : halfW;
    for (let j = 0; j <= across; j++) {
      const u = (j / across) * 2 - 1;
      const x = p.x - t.z * u * w;
      const z = p.z + t.x * u * w;
      const yy = typeof y === 'function' ? y(s) : y;
      pos.push(x, yy, z);
      fl.push(s, u * w, w, flow);
      dr.push(t.x, t.z);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return { pos, fl, dr, idx };
}

function toGeometry(parts) {
  const pos = [];
  const fl = [];
  const dr = [];
  const idx = [];
  for (const p of parts) {
    const base = pos.length / 3;
    for (const v of p.pos) pos.push(v);
    for (const v of p.fl) fl.push(v);
    for (const v of p.dr) dr.push(v);
    for (const v of p.idx) idx.push(v + base);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 4));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dr, 2));
  g.setIndex(idx);
  return g;
}

export class WaterBodies {
  constructor(slice, style, extra = {}) {
    this.slice = slice;
    this.parts = [];
    this.material = waterMaterial(slice, style, extra);
    this.nRocks = 0;
  }
  river(halfExtra = 7) {
    const w = (s) => riverHalfWidth(s) + halfExtra;
    // the very last stretch follows the curve over the lip
    this.parts.push(ribbonGeometry(RIVER, w, 0, 2.2, 18, 0, RIVER_EXIT_S + 4, 5));
    return this;
  }
  plunge(r = 74, y = 0.02) {
    this.disc(LAND.x, LAND.y, r, y - 0.01, 0.6);
    return this;
  }
  disc(cx, cz, rad, y, flow = 0.15, seg = 40, rings = 6) {
    const pos = [];
    const fl = [];
    const dr = [];
    const idx = [];
    for (let i = 0; i <= rings; i++) {
      const r = (i / rings) * rad;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        pos.push(x, y, z);
        fl.push(x - cx, z - cz, rad + 4, flow);
        dr.push(-1, 0);
      }
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j;
        const b = a + seg + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    this.parts.push({ pos, fl, dr, idx });
    return this;
  }
  channel(points, halfWidth, y, flow = 0.8, step = 4) {
    const line = points instanceof Polyline ? points : new Polyline(points.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    this.parts.push(ribbonGeometry(line, halfWidth, y, flow, 5, 0, line.length, step));
    return line;
  }
  rock(x, z, r, strength = 1) {
    if (this.nRocks < 16) this.material.uniforms.uRocks.value[this.nRocks++].set(x, z, r, strength);
  }
  build(group) {
    const mesh = new THREE.Mesh(toGeometry(this.parts), this.material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    this.mesh = mesh;
    return mesh;
  }
}

// ── The falls ─────────────────────────────────────────────────────────────
const FALL_VS = /* glsl */ `
in vec3 aUV;     // u across 0..1, metres fallen, layer
uniform float uTime;
out vec3 vWorld;
out vec3 vUV;
out float vViewZ;
void main(){
  vec3 p = position;
  float tau = sqrt(max(aUV.y, 0.0)/4.9);
  float wob = sin(tau*5.0 - uTime*4.2 + aUV.x*17.0 + aUV.z*2.0)*0.9 + sin(tau*11.0 - uTime*7.0 + aUV.x*41.0)*0.45;
  p.xz += normal.xz*wob*clamp(aUV.y/90.0, 0.0, 1.0)*2.4;
  vec4 wp = modelMatrix*vec4(p,1.0);
  vWorld = wp.xyz;
  vUV = aUV;
  vec4 mv = viewMatrix*wp;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;
const FALL_FS = /* glsl */ `
${GLSL_NOISE}
${GLSL_SKY}
uniform float uTime;
uniform vec4 uHaze;
uniform mat4 uSliceInv;
uniform sampler2D uSceneDepth;
uniform vec2 uResolution;
uniform float uClipY;
uniform float uDrop;
uniform float uWidth;
uniform float uIntoCloud;
uniform vec3 uTint;
in vec3 vWorld;
in vec3 vUV;
in float vViewZ;
layout(location=0) out vec4 outColor;
${GLSL_FOG}
void main(){
  if(vWorld.y < uClipY) discard;
  float u = vUV.x, d = max(vUV.y, 0.0), layer = vUV.z;
  float tau = sqrt(d/4.9 + 0.04);
  float x = u*uWidth;
  float k = clamp(d/uDrop, 0.0, 1.0);
  float n1 = ntex(vec2(x/23.0 + layer*0.37, (tau - uTime)*0.17)).r;
  float n2 = ntex(vec2(x/7.5 + layer*0.71, (tau - uTime)*0.52)).g;
  float n3 = ntex(vec2(x/2.4 + layer*0.13, (tau - uTime)*1.35)).r;
  float n4 = ntex(vec2(x/61.0 + layer*0.5, d/210.0 - uTime*0.19)).g;
  float streak = n1*0.42 + n2*0.34 + n3*0.24;
  float edge = min(u, 1.0-u);
  float fray = smoothstep(0.0, 0.10 + k*0.26, edge + (n2 - 0.5)*(0.07+k*0.34) + (n1-0.5)*0.16*k);
  float body = smoothstep(0.30 + k*0.15, 0.78, streak + (1.0-k)*0.18 + (n4-0.5)*0.35);
  float a = fray*(0.20 + 0.80*body);
  a *= mix(0.98, 0.60, smoothstep(0.1, 0.85, k));
  a *= layer < 0.5 ? 1.0 : 0.55;
  a *= smoothstep(-6.0, 3.0, vUV.y);
  if(uIntoCloud > 0.5) a *= smoothstep(${(CLOUD_TOP - 150).toFixed(1)}, ${(CLOUD_TOP + 90).toFixed(1)}, vWorld.y);
  vec3 V = normalize(cameraPosition - vWorld);
  float thru = pow(max(dot(-V, uSunDir), 0.0), 3.0);
  vec3 sun = uSunColor*(0.20 + thru*0.55);
  vec3 sky = vec3(0.34,0.45,0.70);
  vec3 white = vec3(0.92,0.95,1.0)*(sun*0.9 + sky*0.9);
  vec3 water = uTint*(sun*0.6 + sky);
  vec3 col = mix(water, white, smoothstep(0.02, 0.30, k + (streak-0.5)*0.9 + 0.10));
  col *= 0.72 + 0.55*smoothstep(0.3,0.75,n2*0.6+n3*0.4);
  float sd = texture(uSceneDepth, gl_FragCoord.xy/uResolution).a;
  a *= clamp((sd - vViewZ)/6.0, 0.0, 1.0);
  a *= smoothstep(1.5, 14.0, length(cameraPosition - vWorld));
  if(a < 0.004) discard;
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col*a, a);
}
`;

// World-space description of the fall that leaves slice i.
export function fallPath(i) {
  const lip = toWorld(i, EXIT.x * 0.999, 0, EXIT.y * 0.999);
  const reach = toWorld(i, EXIT.x * FALL_REACH, 0, EXIT.y * FALL_REACH);
  const drop = i === 0 ? 0 - CLOUD_TOP + 150 : STEP;
  const hor = reach.clone().sub(lip);
  if (i === 0) hor.multiplyScalar(1.25);
  const outward = toWorld(i, EXIT.x * 1.2, 0, EXIT.y * 1.2).sub(lip).setY(0).normalize();
  const across = new THREE.Vector3(-outward.z, 0, outward.x);
  const at = (k) => {
    // k: 0 at lip .. 1 at landing; parabolic
    const y = drop * k;
    const tt = Math.sqrt(k);
    return new THREE.Vector3(lip.x + hor.x * tt, lip.y - y, lip.z + hor.z * tt);
  };
  const width = (k) => lerp(riverHalfWidth(RIVER_EXIT_S) * 2 - 4, 84, Math.sqrt(k));
  return { lip, drop, outward, across, at, width, land: at(1) };
}

export function buildWaterfall(i, tint = [0.10, 0.22, 0.22]) {
  const f = fallPath(i);
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const NU = 36;
  const NV = 140;
  const layers = 3;
  for (let L = 0; L < layers; L++) {
    const base = pos.length / 3;
    const off = L === 0 ? 0 : L === 1 ? 4.5 : -3.8;
    for (let v = 0; v <= NV; v++) {
      const q = v / NV;
      const k = q * q * 0.35 + q * 0.65;
      const c = f.at(k);
      const w = f.width(k) * (L === 0 ? 1 : 0.86);
      for (let u = 0; u <= NU; u++) {
        const s = u / NU - 0.5;
        const bow = (1 - 4 * s * s) * 3.5 * Math.min(1, k * 8);
        const ox = off * Math.min(1, k * 6) + bow;
        pos.push(c.x + f.across.x * s * w + f.outward.x * ox, c.y - (L === 0 ? 0 : 0.6), c.z + f.across.z * s * w + f.outward.z * ox);
        nor.push(f.outward.x, 0, f.outward.z);
        uv.push(u / NU, f.drop * k, L);
      }
    }
    for (let v = 0; v < NV; v++)
      for (let u = 0; u < NU; u++) {
        const a = base + v * (NU + 1) + u;
        const b = a + NU + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 3));
  g.setIndex(idx);
  const m = material(i, {
    vertex: FALL_VS,
    fragment: FALL_FS,
    uniforms: { uDrop: { value: f.drop }, uWidth: { value: 70 }, uIntoCloud: { value: i === 0 ? 1 : 0 }, uTint: { value: new THREE.Vector3(...tint) } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    name: 'fall',
  });
  // the fall lives in world space
  m.uniforms.uSliceInv = { value: new THREE.Matrix4() };
  m.uniforms.uHaze = { value: new THREE.Vector4() };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  // spray and mist (world space)
  const parts = new Particles(i, 77);
  const toArr = (v) => [v.x, v.y, v.z];
  const o = f.outward;
  const a = f.across;
  const at = (k, s, push = 0) => {
    const c = f.at(k);
    const w = f.width(k);
    return [c.x + a.x * s * w + o.x * push, c.y, c.z + a.z * s * w + o.z * push];
  };
  // lip spray
  for (let k = -2; k <= 2; k++) parts.emit({ pos: at(0.012, k * 0.2, 2), vel: [o.x * 7, -5, o.z * 7], count: 26, life: 2.6, size: [2, 9], type: P.MIST, spread: 4, gravity: 5, alpha: 0.22 });
  parts.emit({ pos: at(0.004, 0, 1), vel: [o.x * 9, 3, o.z * 9], count: 240, life: 2.2, size: [0.25, 0.5], type: P.SPRAY, spread: 30, gravity: 9.8, alpha: 0.7 });
  // falling veils shed down the column
  for (let j = 1; j <= 14; j++) {
    const k = j / 15;
    const spd = Math.sqrt(2 * 9.8 * f.drop * k) * 0.35;
    for (let s = -1; s <= 1; s += 2) parts.emit({ pos: at(k, s * 0.42, 1), vel: [a.x * s * 3 + o.x * 2, -spd, a.z * s * 3 + o.z * 2], count: 7, life: 2.4, size: [4, 15], type: P.MIST, spread: 5, alpha: 0.18 });
    parts.emit({ pos: at(k, 0, 5), vel: [o.x * 5, -spd * 1.1, o.z * 5], count: 40, life: 1.8, size: [0.35, 0.8], type: P.SPRAY, spread: f.width(k) * 0.46, gravity: 6, alpha: 0.45 });
  }
  if (i > 0) {
    // the boil where it lands
    const land = f.land;
    for (let k = 0; k < 22; k++) {
      const ang = (k / 22) * Math.PI * 2;
      const rad = 18 + (k % 3) * 9;
      const p = [land.x + Math.cos(ang) * rad, land.y + 3, land.z + Math.sin(ang) * rad];
      parts.emit({ pos: p, vel: [Math.cos(ang) * 6, 5.5, Math.sin(ang) * 6], count: 9, life: 6.5, size: [9, 36], type: P.MIST, spread: 8, gravity: 0.35, alpha: 0.24 });
    }
    parts.emit({ pos: [land.x, land.y + 2, land.z], vel: [0, 11, 0], count: 90, life: 7.5, size: [14, 58], type: P.MIST, spread: 24, gravity: 0.6, alpha: 0.20 });
    parts.emit({ pos: [land.x, land.y + 0.5, land.z], vel: [0, 19, 0], count: 700, life: 3.2, size: [0.3, 0.75], type: P.SPRAY, spread: 34, gravity: 12, alpha: 0.8 });
  } else {
    const land = f.at(1);
    parts.emit({ pos: [land.x, CLOUD_TOP - 20, land.z], vel: [0, 10, 0], count: 130, life: 9, size: [30, 120], type: P.MIST, spread: 55, gravity: 0.5, alpha: 0.2 });
  }
  const pm = parts.build('fallspray');
  pm.material.uniforms.uSliceInv = { value: new THREE.Matrix4() };
  pm.material.uniforms.uHaze = { value: new THREE.Vector4() };
  pm.renderOrder = 12;
  return { mesh, particles: pm, path: f };
}

// A small fall that lives inside a slice (local space): terraces, aqueducts.
// lip [x, y, z], outward [ox, oz] unit, returns the mesh for S.add(..., trans)
export function localFall(S, lip, outward, width, drop, { push = 4, tint = [0.16, 0.34, 0.40], spray = true, spread = 0.5 } = {}) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const NU = 8;
  const NV = Math.max(10, Math.min(40, Math.round(drop / 2)));
  const [ox, oz] = outward;
  const ax = -oz, az = ox;
  const at = (k, s, off) => {
    const w = width * (1 + spread * Math.sqrt(k));
    const p = push * Math.sqrt(k) + off;
    return [lip[0] + ox * p + ax * s * w, lip[1] - drop * k, lip[2] + oz * p + az * s * w];
  };
  for (let L = 0; L < 2; L++) {
    const base = pos.length / 3;
    for (let v = 0; v <= NV; v++) {
      const q = v / NV;
      const k = q * q * 0.35 + q * 0.65;
      for (let u = 0; u <= NU; u++) {
        const s = u / NU - 0.5;
        pos.push(...at(k, s * (L ? 0.8 : 1), L ? 0.5 + 1.3 * (1 - 4 * s * s) : 0));
        nor.push(ox * 0.25, 0, oz * 0.25);
        uv.push(u / NU, drop * k, L);
      }
    }
    for (let v = 0; v < NV; v++)
      for (let u = 0; u < NU; u++) {
        const a = base + v * (NU + 1) + u;
        const b = a + NU + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 3));
  g.setIndex(idx);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const m = material(S.i, {
    vertex: FALL_VS,
    fragment: FALL_FS,
    uniforms: { uDrop: { value: drop }, uWidth: { value: width }, uIntoCloud: { value: 0 }, uTint: { value: new THREE.Vector3(...tint) } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    name: 'fall',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 10;
  S.add(mesh, { trans: true, refl: false, cast: false, max: 1500 });
  if (spray) {
    const foot = at(1, 0, 0);
    const spd = Math.sqrt(2 * 9.8 * drop) * 0.3;
    S.particles.emit({ pos: [foot[0], foot[1] + 0.4, foot[2]], vel: [ox * 1.5, 3.2, oz * 1.5], count: Math.round(width * 16), life: 1.3, size: [0.08, 0.2], type: P.SPRAY, spread: width * 0.55, gravity: 9, alpha: 0.7 });
    S.particles.emit({ pos: [foot[0], foot[1] + 0.8, foot[2]], vel: [ox, 1.4, oz], count: 18, life: 4, size: [width * 0.35, width * 1.5], type: P.MIST, spread: width * 0.5, gravity: 0.15, alpha: 0.2 });
    S.particles.emit({ pos: [lip[0] + ox, lip[1] - drop * 0.4, lip[2] + oz], vel: [ox, -spd, oz], count: Math.round(width * 8), life: 1.2, size: [0.06, 0.16], type: P.SPRAY, spread: width * 0.6, gravity: 6, alpha: 0.6 });
  }
  return mesh;
}
