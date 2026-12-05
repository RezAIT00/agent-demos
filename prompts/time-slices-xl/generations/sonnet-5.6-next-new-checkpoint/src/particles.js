// ───────────────────────────────────────────────────────────────────────────
// Stateless GPU particles: smoke, steam, fire, sparks, spray, mist, breath,
// snow, dust, glints. Position is a pure function of time and seed.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_NOISE, GLSL_SKY, GLSL_FOG } from './glsl.js';
import { material, G } from './gfx.js';
import { rng } from './util.js';
import { GLSL_PATH } from './paths.js';

export const P = {
  SMOKE: 0, SOOT: 1, STEAM: 2, FIRE: 3, SPARK: 4, MIST: 5, SPRAY: 6, BREATH: 7,
  SNOW: 8, DUST: 9, EMBER: 10, GLINT: 11, FIREFLY: 12, ASH: 13,
};

const VS = /* glsl */ `
uniform float uTime;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uPixelScale;
in vec3 aPos;
in vec3 aVel;
in vec4 aA;   // life, seed, size0, size1
in vec4 aB;   // type, spread, gravity, alpha
in vec4 aC;   // path row (< 0 none), start distance, speed, unused
${GLSL_PATH}
out vec2 vQ;
out vec4 vInfo;   // type, age, seed, alpha
out vec3 vWorld;
out float vViewZ;
out float vSize;
vec3 h3(float s){ return fract(sin(vec3(s*91.7, s*47.3, s*13.9))*43758.5453) ; }
void main(){
  float life = aA.x, seed = aA.y;
  float age = fract(uTime/life + seed);
  float t = age*life;
  float cyc = floor(uTime/life + seed);
  vec3 rr = h3(seed + mod(cyc, 17.0)*0.137)*2.0 - 1.0;
  vec3 rr2 = h3(seed*3.7 + mod(cyc, 23.0)*0.071);
  int type = int(aB.x + 0.5);
  vec3 base = aPos;
  if(aC.x > -0.5){
    // emitted by something travelling a path: the puff stays where it was born
    vec3 pp, dd; pathSample(aC.x, aC.y + aC.z*(uTime - t), pp, dd);
    vec2 h = normalize(dd.xz + vec2(1e-5));
    base = pp + vec3(h.x*aPos.x - h.y*aPos.z, aPos.y, h.y*aPos.x + h.x*aPos.z);
  }
  vec3 p = base + vec3(rr.x, rr.y*0.35, rr.z)*aB.y;
  vec3 v = aVel*(0.75 + 0.5*rr2.x);
  p += v*t + vec3(0.0, -0.5*aB.z*t*t, 0.0);
  float size = mix(aA.z, aA.w, type==1||type==0||type==13||type==2 ? pow(age, 0.65) : age);
  if(type <= 2 || type == 13){
    // plumes drift with the wind and wander
    vec2 wind = vec2(3.4, 1.5);
    p.xz += wind*t*t/(life+1.0)*0.9;
    p.x += sin(t*0.55 + seed*31.0)*size*0.28;
    p.z += cos(t*0.47 + seed*17.0)*size*0.28;
  } else if(type == 5){
    p.x += sin(t*0.6 + seed*20.0)*size*0.2;
    p.z += cos(t*0.5 + seed*11.0)*size*0.2;
  } else if(type == 8){
    p.x += sin(t*1.3 + seed*40.0)*0.9 + 1.4*t;
    p.z += cos(t*1.1 + seed*23.0)*0.9;
  } else if(type == 3){
    p.x += sin(t*9.0 + seed*40.0)*size*0.12*age;
  } else if(type == 12 || type == 11){
    p += vec3(sin(t*0.9+seed*50.0), sin(t*1.3+seed*20.0)*0.6, cos(t*0.7+seed*30.0))*aB.y*0.35;
  }
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vec3 toCam = cameraPosition - wp.xyz;
  float dist = length(toCam);
  // keep tiny things at least ~1px so they do not sparkle away
  float minS = uPixelScale*dist*(type==4||type==6||type==10||type==11||type==12||type==8 ? 0.9 : 0.0);
  float alphaK = 1.0;
  if(size < minS){ alphaK = size/max(minS,1e-4); size = minS; }
  vec2 q = position.xy;
  vec3 right = uCamRight, up = uCamUp;
  if(type == 4){ // sparks stretch along velocity
    vec3 vel = mat3(modelMatrix)*(v + vec3(0.0, -aB.z*t, 0.0));
    vec3 ax = normalize(vel + vec3(1e-4));
    right = normalize(cross(ax, normalize(toCam)));
    up = ax*4.0;
  }
  float rot = seed*6.28 + t*(rr.x*0.25);
  if(type <= 2 || type == 5 || type == 13){ float c = cos(rot), s = sin(rot); q = mat2(c, s, -s, c)*q; }
  wp.xyz += (right*q.x + up*q.y)*size;
  // fires and plumes keep their base on the emitter
  if(type == 3) wp.y += size*0.55;
  vWorld = wp.xyz;
  vQ = position.xy;
  float env = smoothstep(0.0, type==3?0.12:0.16, age)*(1.0 - smoothstep(0.55, 1.0, age));
  float fade = smoothstep(0.35, 2.5, dist/max(size,0.05));   // never fill the lens
  vInfo = vec4(aB.x, age, seed, aB.w*env*alphaK*mix(0.15,1.0,fade));
  vec4 mv = viewMatrix*wp;
  vViewZ = -mv.z;
  vSize = size;
  gl_Position = projectionMatrix*mv;
  if(vInfo.a <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FS = /* glsl */ `
${GLSL_NOISE}
${GLSL_SKY}
uniform float uTime;
uniform vec4 uHaze;
uniform mat4 uSliceInv;
uniform sampler2D uSceneDepth;
uniform vec2 uResolution;
uniform float uClipY;
in vec2 vQ;
in vec4 vInfo;
in vec3 vWorld;
in float vViewZ;
in float vSize;
layout(location=0) out vec4 outColor;
${GLSL_FOG}
void main(){
  if(vWorld.y < uClipY) discard;
  int type = int(vInfo.x + 0.5);
  float age = vInfo.y, seed = vInfo.z, a = vInfo.w;
  float r = length(vQ)*2.0;
  vec3 col = vec3(0.0);
  float add = 0.0;
  if(type <= 2 || type == 13 || type == 5 || type == 7 || type == 9){
    float n = ntex(vQ*0.42 + seed*7.31 + vec2(0.0, -age*0.12)).r;
    float n2 = ntex(vQ*1.15 + seed*3.17 + vec2(age*0.07)).g;
    float shape = clamp(1.0 - r + (n - 0.5)*1.25 + (n2-0.5)*0.55, 0.0, 1.0);
    a *= smoothstep(0.0, 0.55, shape)*(1.0 - smoothstep(0.85, 1.0, r));
    if(a <= 0.003) discard;
    // fake a rounded volume for sun shading
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 R = normalize(cross(vec3(0,1,0), V));
    vec3 U = cross(V, R);
    vec2 q = vQ*2.0 + (vec2(n, n2)-0.5)*0.9;
    vec3 N = normalize(R*q.x + U*q.y + V*sqrt(max(1.0 - dot(q,q), 0.05)));
    float ndl = max(dot(N, uSunDir)*0.6 + 0.4, 0.0);
    float thru = pow(max(dot(-V, uSunDir), 0.0), 5.0);
    vec3 base = type==1 ? vec3(0.085,0.072,0.066) : type==0 ? vec3(0.30,0.28,0.28) : type==13 ? vec3(0.13,0.10,0.09) : type==9 ? vec3(0.42,0.31,0.20) : vec3(0.80,0.83,0.88);
    vec3 sun = vec3(1.0,0.66,0.40)*(2.6*ndl + thru*2.2);
    vec3 amb = mix(vec3(0.20,0.22,0.34), vec3(0.34,0.42,0.66), N.y*0.5+0.5);
    col = base*(sun*0.8 + amb);
    if(type == 13) col += vec3(2.6,0.55,0.08)*pow(max(1.0-age*3.4,0.0),2.0);
    if(type == 1 && age < 0.08) col *= 0.8;
  } else if(type == 3){
    vec2 q = vQ*vec2(2.0, 1.55);
    float n = ntex(vec2(vQ.x*1.1 + seed*5.0, vQ.y*0.8 - uTime*1.35 - seed*3.0)).g;
    float f = 1.0 - length(vec2(q.x*(1.0 + max(q.y,0.0)*1.5), q.y*0.8)) + (n-0.5)*1.35;
    f = clamp(f, 0.0, 1.0);
    if(f <= 0.01) discard;
    vec3 hot = mix(vec3(1.8,0.28,0.02), vec3(5.0,2.6,0.7), smoothstep(0.25,0.85,f));
    col = hot*smoothstep(0.0,0.4,f)*a*2.1*(1.0-age*0.5);
    add = 1.0;
  } else if(type == 4 || type == 10){
    float f = max(1.0 - r, 0.0);
    col = vec3(6.0,2.4,0.55)*f*f*a*3.0*(1.0-age*0.6); add = 1.0;
  } else if(type == 6){
    float f = smoothstep(1.0, 0.25, r);
    a *= f; col = vec3(0.85,0.88,0.95)*(vec3(0.35,0.42,0.62) + vec3(1.0,0.68,0.42)*1.7);
  } else if(type == 8){
    a *= smoothstep(1.0, 0.2, r); col = vec3(0.9,0.92,1.0)*(vec3(0.4,0.48,0.7)+vec3(1.0,0.7,0.45)*1.2);
  } else if(type == 11){
    float f = max(1.0 - r, 0.0);
    float tw = pow(0.5+0.5*sin(uTime*(5.0+seed*9.0)+seed*100.0), 6.0);
    col = mix(vec3(0.18,0.85,1.0), vec3(0.85,0.95,1.0), tw)*(f*f)*a*(1.2+tw*5.0); add = 1.0;
  } else if(type == 12){
    float f = max(1.0 - r, 0.0);
    float tw = 0.5+0.5*sin(uTime*(1.2+seed*2.0)+seed*60.0);
    col = mix(vec3(0.25,1.0,0.65), vec3(0.45,0.6,1.0), fract(seed*7.0))*f*f*a*tw*3.0; add = 1.0;
  }
  // soft intersection with solid geometry
  float sd = texture(uSceneDepth, gl_FragCoord.xy/uResolution).a;
  float soft = clamp((sd - vViewZ)/(vSize*0.45 + 0.15), 0.0, 1.0);
  // and where a billboard dips into the river, so no straight cut shows
  vec3 lp = (uSliceInv*vec4(vWorld, 1.0)).xyz;
  if(dot(lp.xz, lp.xz) < 990000.0) soft *= smoothstep(-0.02, vSize*0.32 + 0.06, lp.y);
  if(add > 0.5){
    col *= soft;
    if(max(col.r, max(col.g, col.b)) < 0.003) discard;
    outColor = vec4(col, 0.0);
  } else {
    a *= soft;
    if(a <= 0.003) discard;
    col = applyAtmosphere(col, vWorld);
    outColor = vec4(col*a, a);
  }
}
`;

const QUAD = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);

export class Particles {
  constructor(slice, seed = 1) {
    this.slice = slice;
    this.rand = rng(9000 + seed * 13 + slice);
    this.d = { pos: [], vel: [], a: [], b: [], c: [] };
    this.n = 0;
  }
  // count particles from one emitter
  emit({ pos, vel = [0, 1, 0], count = 20, life = 4, size = [1, 3], type = P.SMOKE, spread = 0.5, gravity = 0, alpha = 0.5, path = -1, start = 0, speed = 0 }) {
    const r = this.rand;
    for (let i = 0; i < count; i++) {
      this.d.pos.push(pos[0], pos[1], pos[2]);
      this.d.vel.push(vel[0] + r.range(-0.12, 0.12) * Math.abs(vel[1] || 1), vel[1], vel[2] + r.range(-0.12, 0.12) * Math.abs(vel[1] || 1));
      const lj = life * r.range(0.85, 1.15);
      this.d.a.push(lj, (i + r() * 0.7) / count, size[0] * r.range(0.8, 1.2), size[1] * r.range(0.75, 1.25));
      this.d.b.push(type, spread, gravity, alpha * r.range(0.75, 1.0));
      this.d.c.push(path, start, speed, 0);
      this.n++;
    }
    return this;
  }
  build(name = 'particles', pathTex = null) {
    if (!this.n) return null;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.d.pos), 3));
    g.setAttribute('aVel', new THREE.InstancedBufferAttribute(new Float32Array(this.d.vel), 3));
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(this.d.a), 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(this.d.b), 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(this.d.c), 4));
    g.instanceCount = this.n;
    const m = material(this.slice, {
      vertex: VS,
      fragment: FS,
      uniforms: { uPathTex: { value: pathTex }, uSignal: { value: new THREE.Vector4(14, 90, 0, 0) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      side: THREE.DoubleSide,
      name,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    return mesh;
  }
}
