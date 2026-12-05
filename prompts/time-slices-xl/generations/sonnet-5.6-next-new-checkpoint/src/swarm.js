// ───────────────────────────────────────────────────────────────────────────
// Nanobot swarms. Every bot is a tiny tetrahedron whose position is a pure
// function of time and seed: murmurations, flowing "rivers", self-assembly,
// dormant glimmer, orbiting debris and utility fog that condenses into shapes.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_NOISE, GLSL_SKY, GLSL_FOG } from './glsl.js';
import { material } from './gfx.js';
import { rng } from './util.js';

export const SW = { FLOCK: 0, STREAM: 1, BUILD: 2, DORMANT: 3, ORBIT: 4, FOG: 5 };
const MAXP = 24;

const VS = /* glsl */ `
uniform float uTime;
uniform float uPixelScale;
uniform vec3 uViewPos;
uniform int uMode;
uniform vec3 uCenter;
uniform vec3 uExtent;
uniform vec3 uPath[${MAXP}];
uniform int uPathN;
uniform vec4 uFlow;      // speed, period, radius, closed
uniform vec2 uRange;     // fade-out distance start, end
in vec3 aA;
in vec3 aB;
in vec4 aS;              // seed, size, x, y
out vec3 vWorld;
out vec3 vInfo;          // glow, seed, brightness

vec3 h3(float s){ return fract(sin(vec3(s*127.1, s*311.7, s*74.7))*43758.5453); }
vec3 catmull(float s){
  bool closed = uFlow.w > 0.5;
  int n = uPathN;
  int segs = closed ? n : n - 1;
  float f = clamp(s, 0.0, 0.99999)*float(segs);
  int i = int(f); float t = f - float(i);
  int i0 = closed ? (i - 1 + n) % n : max(i - 1, 0);
  int i1 = i % n;
  int i2 = closed ? (i + 1) % n : min(i + 1, n - 1);
  int i3 = closed ? (i + 2) % n : min(i + 2, n - 1);
  vec3 p0 = uPath[i0], p1 = uPath[i1], p2 = uPath[i2], p3 = uPath[i3];
  float t2 = t*t, t3 = t2*t;
  return 0.5*(2.0*p1 + (-p0 + p2)*t + (2.0*p0 - 5.0*p1 + 4.0*p2 - p3)*t2 + (-p0 + 3.0*p1 - 3.0*p2 + p3)*t3);
}
vec3 swirl(float s, float t){
  return vec3(sin(t*1.7 + s*91.0) + sin(t*0.9 + s*37.0),
              sin(t*1.3 + s*53.0) + sin(t*2.1 + s*17.0),
              sin(t*1.1 + s*71.0) + sin(t*1.9 + s*29.0))*0.5;
}

void main(){
  float seed = aS.x, size = aS.y;
  float t = uTime;
  vec3 r = h3(seed) - 0.5;
  vec3 p = aB;
  float glow = 0.0;
  float grow = 1.0;
  if(uMode == 0){
    // murmuration: a twisting, folding ribbon of bots
    float u = seed*6.2831853;
    float w = t*uFlow.x;
    float th = u*2.0 + w + sin(w*0.43 + u*3.0)*0.9;
    float rad = 0.65 + 0.35*sin(u*5.0 + w*1.3);
    vec3 c = uCenter + vec3(sin(w*0.31)*uExtent.x*0.45, sin(w*0.47 + 1.0)*uExtent.y*0.35, cos(w*0.23)*uExtent.z*0.45);
    vec3 q = vec3(cos(th)*rad*uExtent.x, sin(th*1.5 + w*0.7 + r.x*1.4)*uExtent.y*0.7 + cos(u*3.0 - w)*uExtent.y*0.3, sin(th)*rad*uExtent.z);
    float spread = 0.18 + 0.14*sin(u*7.0 - w*1.7);
    p = c + q + r*uExtent*spread*1.6 + swirl(seed, w*2.0)*1.2;
    glow = pow(0.5 + 0.5*sin(u*3.0 - w*4.0 + r.y*2.0), 10.0);
  } else if(uMode == 1){
    // a river of bots flowing along a spline
    float s = fract(seed + t*uFlow.x*(0.8 + 0.4*aS.z));
    vec3 a = catmull(s), b = catmull(min(s + 0.004, 0.99999));
    vec3 d = normalize(b - a + vec3(1e-4, 0.0, 0.0));
    vec3 sd = normalize(cross(d, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-4));
    vec3 up = cross(sd, d);
    float ang = r.x*6.2831853 + t*(r.y*2.0);
    float rad = uFlow.z*sqrt(fract(seed*97.0))*(0.75 + 0.35*sin(s*38.0 - t*1.3));
    p = a + sd*cos(ang)*rad*uExtent.x + up*sin(ang)*rad*uExtent.y;
    glow = pow(0.5 + 0.5*sin(s*220.0 - t*6.0), 12.0);
    if(uFlow.w < 0.5) grow = smoothstep(0.0, 0.03, s)*(1.0 - smoothstep(0.97, 1.0, s));
  } else if(uMode == 2){
    // self-assembly: fly in from the cloud, lock into place, later let go
    float ph = fract(t/uFlow.y + aS.z + r.x*0.06);
    float k = smoothstep(0.02, 0.34, ph) - smoothstep(0.86, 0.99, ph);
    float mid = sin(k*3.14159265);
    vec3 from = aA + swirl(seed, t*0.8)*uExtent.x;
    p = mix(from, aB, k) + swirl(seed*3.1, t*1.6)*mid*uExtent.y + vec3(-(aB.z - uCenter.z), 0.0, aB.x - uCenter.x)*mid*0.18;
    glow = smoothstep(0.30, 0.36, ph)*(1.0 - smoothstep(0.38, 0.52, ph))*1.4 + mid*0.15;
    grow = mix(0.75, 1.5, smoothstep(0.9, 1.0, k));
  } else if(uMode == 3){
    p = aB + swirl(seed, t*0.25)*uExtent.x;
    glow = pow(max(sin(t*(0.5 + r.y + 0.5) + seed*80.0), 0.0), 18.0)*1.6 + pow(0.5 + 0.5*sin(t*0.9 - aB.y*0.35 - aB.x*0.12), 14.0)*0.7;
  } else if(uMode == 4){
    float ang = seed*6.2831853 + t*uFlow.x*(0.9 + 0.2*aS.z);
    float rad = uExtent.x + aA.x;
    vec3 q = vec3(cos(ang)*rad, aA.y + sin(ang*3.0 + t*0.7)*uExtent.y, sin(ang)*rad);
    float cx = cos(uExtent.z), sx = sin(uExtent.z);
    q = vec3(q.x, q.y*cx - q.z*sx, q.y*sx + q.z*cx);
    p = uCenter + q;
    glow = pow(0.5 + 0.5*sin(ang*18.0 + t*2.0), 8.0);
  } else {
    // utility fog: condense into a shape, hold, evaporate
    float ph = fract(t/uFlow.y + aS.z + r.z*0.05);
    float k = smoothstep(0.05, 0.3, ph) - smoothstep(0.72, 0.97, ph);
    vec3 loose = aB + (aA - aB) + swirl(seed, t*0.6)*uExtent.x;
    p = mix(loose, aB + swirl(seed, t*3.0)*0.05, k);
    glow = (1.0 - k)*0.25 + smoothstep(0.26, 0.31, ph)*(1.0 - smoothstep(0.31, 0.45, ph));
    grow = mix(0.45, 1.35, k);
  }
  vec4 wc = modelMatrix*vec4(p, 1.0);
  float dist = length(cameraPosition - wc.xyz);
  float s = size*grow;
  // never smaller than about a pixel, but dim instead so swarms read as haze far away
  float minS = uPixelScale*dist*0.85;
  float dim = clamp(s/max(minS, 1e-5), 0.3, 1.0);
  // bots right in front of the lens shrink rather than turning into slabs
  s = max(s*mix(0.45, 1.0, smoothstep(1.5, 14.0, dist)), minS);
  float fade = 1.0 - smoothstep(uRange.x, uRange.y, distance(wc.xyz, uViewPos));
  s *= fade;
  // tumble
  float a1 = t*(1.0 + r.x*3.0) + seed*20.0, a2 = t*(1.3 + r.y*2.0) + seed*7.0;
  vec3 v = position;
  v.xy = mat2(cos(a1), sin(a1), -sin(a1), cos(a1))*v.xy;
  v.yz = mat2(cos(a2), sin(a2), -sin(a2), cos(a2))*v.yz;
  wc.xyz += v*s;
  vWorld = wc.xyz;
  vInfo = vec3(glow, seed, dim);
  gl_Position = projectionMatrix*viewMatrix*wc;
  if(s <= 0.0 || grow <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FS = /* glsl */ `
${GLSL_NOISE}
${GLSL_SKY}
uniform float uTime;
uniform vec4 uHaze;
uniform mat4 uSliceInv;
uniform float uClipY;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uGlow;
in vec3 vWorld;
in vec3 vInfo;
layout(location=0) out vec4 outColor;
${GLSL_FOG}
void main(){
  if(vWorld.y < uClipY) discard;
  vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 V = normalize(cameraPosition - vWorld);
  if(dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 sky = skyBase(normalize(vec3(R.x, abs(R.y)*0.7 + 0.05, R.z)));
  float spec = pow(max(dot(R, uSunDir), 0.0), 30.0);
  vec3 col = uColorA*(ndl*vec3(1.0, 0.68, 0.42)*2.2 + vec3(0.16, 0.2, 0.34)) + uColorA*sky*0.75 + vec3(1.0, 0.75, 0.5)*spec*5.0;
  col += uColorB*(vInfo.x*uGlow*3.2 + 0.07*uGlow);
  col *= mix(0.55, 1.0, vInfo.z);
  outColor = vec4(applyAtmosphere(col, vWorld), 1.0);
}
`;

// a slightly stretched octahedron: reads as a bead of machinery, not a flake
const TET = (() => {
  const px = [1, 0, 0], nx = [-1, 0, 0], py = [0, 0.62, 0], ny = [0, -0.62, 0], pz = [0, 0, 0.62], nz = [0, 0, -0.62];
  const f = [[px, py, pz], [pz, py, nx], [nx, py, nz], [nz, py, px], [pz, ny, px], [nx, ny, pz], [nz, ny, nx], [px, ny, nz]];
  return new Float32Array(f.flat(2));
})();

// opts: mode, count, size, box [x0,y0,z0,x1,y1,z1], center, extent, path [[x,y,z]],
// speed, period, radius, closed, color, glowColor, glow, fill(i, rand, A, B, S)
export function swarm(S, { mode = SW.FLOCK, count = 5000, size = 0.12, box, center = [0, 0, 0], extent = [10, 6, 10], path = null, speed = 1, period = 20, radius = 1, closed = false, color = 0xb8c4d4, glowColor = 0x40d8ff, glow = 1, fill = null, seed = 1, range = [2600, 3200], cast = false } = {}) {
  const r = rng(7100 + seed * 31 + S.i * 977);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(TET, 3));
  const A = new Float32Array(count * 3), B = new Float32Array(count * 3), Sd = new Float32Array(count * 4);
  const a = [0, 0, 0], b = [0, 0, 0], s = [0, 1, 0, 0];
  for (let i = 0; i < count; i++) {
    a[0] = a[1] = a[2] = b[0] = b[1] = b[2] = 0;
    s[0] = r();
    s[1] = size * r.range(0.6, 1.4);
    s[2] = r();
    s[3] = r();
    if (fill) fill(i, r, a, b, s);
    A.set(a, i * 3);
    B.set(b, i * 3);
    Sd.set(s, i * 4);
  }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 3));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(Sd, 4));
  g.instanceCount = count;
  const pts = Array.from({ length: MAXP }, (_, i) => new THREE.Vector3(...(path ? path[Math.min(i, path.length - 1)] : [0, 0, 0])));
  let len = 0;
  if (path) for (let i = 1; i < path.length + (closed ? 1 : 0); i++) { const p = path[i % path.length], q = path[i - 1]; len += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
  const m = material(S.i, {
    vertex: VS,
    fragment: FS,
    uniforms: {
      uMode: { value: mode },
      uCenter: { value: new THREE.Vector3(...center) },
      uExtent: { value: new THREE.Vector3(...extent) },
      uPath: { value: pts },
      uPathN: { value: path ? Math.min(path.length, MAXP) : 1 },
      uFlow: { value: new THREE.Vector4(mode === SW.STREAM ? speed / Math.max(len, 1) : speed, period, radius, closed ? 1 : 0) },
      uRange: { value: new THREE.Vector2(...range) },
      uColorA: { value: new THREE.Color(color) },
      uColorB: { value: new THREE.Color(glowColor) },
      uGlow: { value: glow },
    },
    side: THREE.DoubleSide,
    name: 'swarm',
  });
  const mesh = new THREE.Mesh(g, m);
  const bx = new THREE.Box3(new THREE.Vector3(box[0], box[1], box[2]), new THREE.Vector3(box[3], box[4], box[5]));
  g.boundingBox = bx;
  g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
  S.add(mesh, { box: bx, cast, refl: false, bake: false });
  return mesh;
}
