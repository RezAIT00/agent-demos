// Particle effects. Every particle's state is a closed-form function of uTime, so any
// frame can be rendered on its own. Moving emitters (vehicle dust) are filled on the CPU.
import * as THREE from 'three';
import { LIB } from './glsl.js';
import { G, uniforms } from './uniforms.js';
import { rng, TAU } from '../lib/math.js';

const SCREEN = /* glsl */ `
uniform sampler2D uScene;
uniform mat4 uInvProj;
uniform vec2 uRes;
uniform float uReversed;
float sceneDist(vec2 uv){
  float d = texture(uScene, uv).a;
  float z = uReversed > 0.5 ? d : d*2.0-1.0;
  vec4 p = uInvProj*vec4(uv*2.0-1.0, z, 1.0);
  return -p.z/p.w;
}
`;

const VERT = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform sampler2D uSunHeight;
uniform float uOffset;
uniform vec4 uLife;        // life seconds, cycle period (0 = continuous), burst duration, mode
uniform float uPhase;      // shifts when the eruption cycle starts
uniform vec3 uVel;
uniform vec4 uSpread;      // start radius, velocity spread, vertical spread, turbulence
uniform vec3 uAccel;
uniform vec4 uSize;        // start, end, stretch along velocity, rise of turbulence
uniform vec3 uWind;
attribute vec2 corner;
attribute vec4 aOrigin;    // xyz, scale
attribute vec4 aSeed;
varying vec2 vC;
varying float vAge;
varying float vSeed;
varying float vDist;
varying vec3 vW;
varying float vSun;
varying float vSize;

void main(){
  float life = uLife.x*(0.7 + 0.6*aSeed.y);
  float phase = fract(uTime/life + aSeed.x);
  float t = phase*life;
  float on = 1.0;
  if (uLife.y > 0.0) {
    // eruption cycle: only particles born inside the burst window exist
    float born = uTime - t;
    float c = mod(born + aOrigin.x*0.13 - uPhase, uLife.y);
    on = step(c, uLife.z);
    on *= 0.55 + 0.45*sin(clamp(c/max(uLife.z, 0.01), 0.0, 1.0)*3.14159);
  }
  vec3 r = vec3(aSeed.y, aSeed.z, aSeed.w);
  float a = aSeed.z*6.28318;
  float rad = sqrt(aSeed.w)*uSpread.x;
  vec3 p = aOrigin.xyz + vec3(cos(a)*rad, 0.0, sin(a)*rad)*aOrigin.w;
  float a2 = fract(aSeed.w*17.31)*6.28318;
  float rv = sqrt(fract(aSeed.y*7.77))*uSpread.y;
  vec3 vel = uVel + vec3(cos(a2)*rv, (fract(aSeed.z*13.7) - 0.5)*uSpread.z, sin(a2)*rv);
  vec3 acc = uAccel;
  float mode = uLife.w;
  if (mode > 1.5 && mode < 2.5) {        // ballistic with drag
    float k = 0.55;
    float e = (1.0 - exp(-k*t))/k;
    p += (vel*e + (acc/k)*(t - e))*aOrigin.w;
  } else p += (vel*t + 0.5*acc*t*t)*aOrigin.w;
  p += uWind*t*(0.5 + 0.5*phase);
  float tb = uSpread.w*aOrigin.w*(0.2 + phase*uSize.w);
  p += vec3(sin(uTime*0.9 + a*3.0 + p.y*0.35), sin(uTime*0.7 + a*5.0)*0.4, cos(uTime*1.1 + a*7.0 + p.y*0.27))*tb;

  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz;
  float size = mix(uSize.x, uSize.y, mode > 3.5 && mode < 4.5 ? phase : sqrt(phase))*(0.65 + 0.7*fract(aSeed.x*31.7))*aOrigin.w*on;
  vec4 mv = viewMatrix*w;
  float ang = aSeed.y*6.28 + uTime*(aSeed.z - 0.5)*0.8;
  vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang))*corner;
  if (uSize.z > 0.0) {
    // streak along the screen-space velocity
    vec3 vv = mat3(viewMatrix*modelMatrix)*(vel + acc*t);
    vec2 dir = normalize(vv.xy + vec2(1e-4));
    q = dir*corner.x*(1.0 + uSize.z*min(length(vv)*0.08, 3.0)) + vec2(-dir.y, dir.x)*corner.y;
  }
  vSize = size;
  mv.xy += q*size;
  gl_Position = projectionMatrix*mv;
  if (on <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vC = corner;
  vAge = phase;
  vSeed = aSeed.x;
  vDist = -mv.z;
  vec2 sd = vec2(0.0);
  float sa = floor(atan(w.x, -w.z)/0.78539816339 + 0.5)*0.78539816339;
  vec3 D = w.xyz - vec3(sin(sa), 0.0, -cos(sa))*uOffset;
  float h = textureLod(uSunHeight, D.xz/4480.0 + 0.5, 0.0).r;
  vSun = smoothstep(h - 6.0, h + 4.0, w.y);
}
`;

const FRAG = /* glsl */ `
precision highp float;
${LIB}
${SCREEN}
uniform vec3 uColor;
uniform vec3 uColor2;
uniform vec4 uLook;        // opacity, softness, additive, lit
uniform float uKind;       // 0 puff, 1 droplet, 2 spark, 3 flame
varying vec2 vC;
varying float vAge;
varying float vSeed;
varying float vDist;
varying vec3 vW;
varying float vSun;
varying float vSize;
void main(){
  float r = length(vC);
  float a;
  if (uKind < 0.5) {
    vec2 n = vec2(nz(vC*0.19 + vSeed*7.0 + uTime*0.011), nz2(vC*0.31 + vSeed*3.0 - uTime*0.013));
    float rr = r + (n.x - 0.5)*0.85 + (n.y - 0.5)*0.4;
    a = smoothstep(1.0, 0.05, rr);
    // wisps and holes, so a cloud of puffs never reads as one smooth ball
    float wisp = nz(vC*0.63 + vSeed*11.0 - uTime*0.017);
    a *= clamp(0.25 + 2.1*(wisp - 0.18), 0.0, 1.5);
  } else if (uKind < 1.5) a = smoothstep(1.0, 0.35, r);
  else if (uKind < 2.5) a = smoothstep(1.0, 0.0, r);
  else {
    vec2 q = vC*vec2(1.0, 0.8);
    float n = nz(q*0.42 + vec2(vSeed*5.0, -uTime*0.9));
    a = smoothstep(1.0, 0.1, length(q) + (n - 0.5)*1.2);
  }
  float fadeIn = smoothstep(0.0, uKind > 1.5 ? 0.04 : 0.14, vAge);
  float fadeOut = 1.0 - smoothstep(0.45, 1.0, vAge);
  a *= fadeIn*fadeOut*uLook.x;
  if (a < 0.004) discard;
  vec2 uv = gl_FragCoord.xy/uRes;
  float bg = sceneDist(uv);
  a *= clamp((bg - vDist)/max(vSize*uLook.y, 0.05), 0.0, 1.0);
  a *= smoothstep(0.6, 2.2 + vSize, vDist);
  if (a < 0.004) discard;
  vec3 col = mix(uColor, uColor2, vAge);
  if (uLook.w > 0.5) {
    vec3 V = normalize(cameraPosition - vW);
    float fwd = pow(max(dot(-V, uSunDir), 0.0), 5.0);
    vec3 light = skyIrradiance(vec3(0.0, 1.0, 0.0))*1.05 + uSunColor*vSun*(0.22 + 0.9*fwd + 0.12*(vC.x*uSunDir.x - vC.y*0.2));
    col *= light;
    col += uColor*coreLight(vW, vec3(0.0, -1.0, 0.0));
  }
  col = applyFog(col, vW);
  if (uLook.z > 0.5) gl_FragColor = vec4(col*a, 0.0);
  else gl_FragColor = vec4(col*a, a);
}
`;

export const FX = {
  steam: { life: 6.5, vel: [0, 0.75, 0], spread: [1, 0.25, 0.25, 0.55], accel: [0, 0.02, 0], size: [0.55, 2.6, 0, 1.4], wind: [0.18, 0, 0.1], color: [0.86, 0.86, 0.88], color2: [0.86, 0.86, 0.88], look: [0.34, 1.1, 0, 1], kind: 0, count: 46 },
  wisp: { life: 6.0, vel: [0, 0.6, 0], spread: [1, 0.2, 0.2, 0.45], accel: [0, 0.02, 0], size: [0.4, 1.9, 0, 1.4], wind: [0.2, 0, 0.1], color: [0.9, 0.88, 0.86], color2: [0.9, 0.88, 0.86], look: [0.15, 1.2, 0, 1], kind: 0, count: 40 },
  vapor: { life: 4.0, vel: [0, 0.35, 0], spread: [1, 0.12, 0.12, 0.2], accel: [0, 0, 0], size: [0.12, 0.6, 0, 1], wind: [0.07, 0, 0.04], color: [0.9, 0.9, 0.9], color2: [0.9, 0.9, 0.9], look: [0.26, 1, 0, 1], kind: 0, count: 14 },
  smoke: { life: 9, vel: [0, 1.1, 0], spread: [1, 0.3, 0.3, 0.7], accel: [0, 0.01, 0], size: [0.35, 3.4, 0, 2], wind: [0.55, 0, 0.22], color: [0.34, 0.31, 0.30], color2: [0.52, 0.50, 0.50], look: [0.34, 1.2, 0, 1], kind: 0, count: 40 },
  mist: { life: 7.5, vel: [0, 1.2, 0], spread: [1, 1.8, 1.0, 1.1], accel: [0, -0.04, 0], size: [3.0, 11, 0, 1], wind: [0.4, 0, 0.2], color: [0.82, 0.85, 0.90], color2: [0.82, 0.85, 0.90], look: [0.20, 1.3, 0, 1], kind: 0, count: 70 },
  bigmist: { life: 12, vel: [0, 3, 0], spread: [1, 3.5, 3, 2.5], accel: [0, -0.12, 0], size: [12, 46, 0, 1], wind: [1.5, 0, 0.8], color: [0.86, 0.86, 0.9], color2: [0.9, 0.88, 0.9], look: [0.14, 1.2, 0, 1], kind: 0, count: 40 },
  spray: { life: 1.5, vel: [0, 4.2, 0], spread: [1, 2.6, 3.0, 0.1], accel: [0, -8.5, 0], size: [0.11, 0.07, 1.0, 0], wind: [0.2, 0, 0.1], color: [0.88, 0.92, 0.95], color2: [0.88, 0.92, 0.95], look: [0.75, 2.5, 0, 1], kind: 1, count: 260, mode: 2 },
  geyserCore: { life: 3.1, vel: [0, 29, 0], spread: [1, 2.4, 11, 0.5], accel: [0, -9.8, 0], size: [0.55, 3.2, 0, 0.6], wind: [0.9, 0, 0.35], color: [0.90, 0.92, 0.95], color2: [0.84, 0.86, 0.9], look: [0.62, 0.9, 0, 1], kind: 0, count: 620, mode: 2, phase: 2.6, cycle: 6.4, burst: 2.1 },
  geyserDrops: { life: 3.4, vel: [0, 31, 0], spread: [1, 5.5, 12, 0.1], accel: [0, -9.8, 0], size: [0.085, 0.07, 1.2, 0], wind: [1.0, 0, 0.4], color: [0.92, 0.94, 0.97], color2: [0.92, 0.94, 0.97], look: [0.85, 2, 0, 1], kind: 1, count: 700, mode: 2, phase: 2.6, cycle: 6.4, burst: 2.1 },
  geyserSteam: { life: 5.4, vel: [0, 8, 0], spread: [1, 1.6, 4, 1.2], accel: [0, -0.7, 0], size: [2.0, 9.5, 0, 1.2], wind: [2.2, 0, 0.8], color: [0.86, 0.87, 0.9], color2: [0.86, 0.87, 0.9], look: [0.24, 1.2, 0, 1], kind: 0, count: 130, phase: 2.6, cycle: 6.4, burst: 2.6 },
  flame: { life: 0.75, vel: [0, 1.6, 0], spread: [1, 0.25, 0.5, 0.06], accel: [0, 1.2, 0], size: [0.34, 0.07, 0, 1], wind: [0.1, 0, 0.05], color: [9.0, 3.6, 0.7], color2: [3.4, 0.55, 0.05], look: [0.85, 0.6, 1, 0], kind: 3, count: 34 },
  sparks: { life: 2.4, vel: [0, 1.9, 0], spread: [1, 0.7, 0.9, 0.5], accel: [0, -0.2, 0], size: [0.035, 0.012, 0, 2], wind: [0.4, 0, 0.2], color: [14, 6, 1.2], color2: [5, 0.8, 0.1], look: [1, 0.5, 1, 0], kind: 2, count: 18 },
  embers: { life: 14, vel: [0, 19, 0], spread: [1, 3.2, 8, 7], accel: [0, 0, 0], size: [0.75, 0.2, 0, 2.5], wind: [0.6, 0, 0.3], color: [16, 6.2, 1.1], color2: [3.5, 0.5, 0.06], look: [1, 0.5, 1, 0], kind: 2, count: 2600 },
  emberFine: { life: 9, vel: [0, 11, 0], spread: [1, 2.0, 5, 4], accel: [0, 0, 0], size: [0.2, 0.05, 0, 2], wind: [0.3, 0, 0.2], color: [13, 5.0, 0.9], color2: [3.0, 0.45, 0.05], look: [1, 0.5, 1, 0], kind: 2, count: 3200 },
  dripFall: { life: 2.6, vel: [0, -0.2, 0], spread: [1, 0.05, 0.1, 0.01], accel: [0, -9.8, 0], size: [0.12, 0.10, 2.5, 0], wind: [0, 0, 0], color: [0.55, 0.7, 0.8], color2: [0.55, 0.7, 0.8], look: [0.8, 2, 0, 1], kind: 1, count: 6 },
  snowWisp: { life: 9, vel: [6, 0.5, 2], spread: [1, 1.2, 0.8, 2.2], accel: [0, -0.06, 0], size: [3.5, 16, 0, 1.5], wind: [2.4, 0, 0.9], color: [0.95, 0.95, 0.98], color2: [0.95, 0.95, 0.98], look: [0.17, 1.4, 0, 1], kind: 0, count: 55 },
  surfSpray: { life: 2.0, vel: [0, 2.2, 0], spread: [1, 1.4, 1.4, 0.3], accel: [0, -3.2, 0], size: [0.5, 2.1, 0, 1], wind: [0.8, 0, 0.3], color: [0.92, 0.94, 0.96], color2: [0.92, 0.94, 0.96], look: [0.34, 1.0, 0, 1], kind: 0, count: 24 },
  motes: { life: 16, vel: [0, 0.05, 0], spread: [1, 0.12, 0.1, 1.4], accel: [0, 0, 0], size: [0.028, 0.028, 0, 1], wind: [0.1, 0, 0.05], color: [2.4, 1.7, 0.8], color2: [2.4, 1.7, 0.8], look: [0.7, 0.4, 1, 0], kind: 2, count: 220 },
};

export class Effects {
  constructor(world) {
    this.world = world;
    this.batches = new Map();     // `${wedge}|${type}` -> list of emitters
    this.trails = [];
    this.rainbows = [];
  }

  // emitter at a wedge-local point (w = -1: world space). radius = start disc, scale multiplies motion and size
  add(w, type, x, y, z, { radius = 0.5, scale = 1, count = null } = {}) {
    const key = `${w}|${type}`;
    let list = this.batches.get(key);
    if (!list) this.batches.set(key, (list = []));
    list.push({ x, y, z, radius, scale, count: count ?? FX[type].count });
  }

  material(type, spreadRadius) {
    const F = FX[type];
    const additive = F.look[2] > 0.5;
    return new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: uniforms({
        uLife: { value: new THREE.Vector4(F.life, F.cycle || 0, F.burst || 0, F.mode || 0) },
        uPhase: { value: F.phase || 0 },
        uVel: { value: new THREE.Vector3(...F.vel) },
        uSpread: { value: new THREE.Vector4(spreadRadius, F.spread[1], F.spread[2], F.spread[3]) },
        uAccel: { value: new THREE.Vector3(...F.accel) },
        uSize: { value: new THREE.Vector4(...F.size) },
        uWind: { value: new THREE.Vector3(...F.wind) },
        uColor: { value: new THREE.Vector3(...F.color) },
        uColor2: { value: new THREE.Vector3(...F.color2) },
        uLook: { value: new THREE.Vector4(...F.look) },
        uKind: { value: F.kind },
        uScene: G.uScene, uInvProj: G.uInvProj, uRes: G.uRes, uReversed: G.uReversed,
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      side: THREE.DoubleSide,
      defines: additive ? { ADDITIVE: 1 } : {},
    });
  }

  quad() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }

  finalize() {
    const R = rng(4242);
    for (const [key, list] of this.batches) {
      const [ws, type] = key.split('|');
      const w = +ws;
      // emitters that are far apart get their own batch so they can be culled
      const groups = [];
      for (const e of list) {
        let g = groups.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 140);
        if (!g) groups.push((g = { x: e.x, z: e.z, list: [], radius: e.radius }));
        g.list.push(e);
      }
      for (const grp of groups) {
        // one start radius per batch: emitters carry the ratio in their scale
        const byRadius = new Map();
        for (const e of grp.list) {
          const k = Math.round(e.radius * 4) / 4;
          if (!byRadius.has(k)) byRadius.set(k, []);
          byRadius.get(k).push(e);
        }
        for (const [radius, emitters] of byRadius) {
          const total = emitters.reduce((a, e) => a + e.count, 0);
          const origin = new Float32Array(total * 4), seed = new Float32Array(total * 4);
          let k = 0;
          const box = new THREE.Box3();
          const v = new THREE.Vector3();
          for (const e of emitters) {
            box.expandByPoint(v.set(e.x, e.y, e.z));
            for (let i = 0; i < e.count; i++, k++) {
              origin.set([e.x, e.y, e.z, e.scale], k * 4);
              seed.set([(i + R()) / e.count, R(), R(), R()], k * 4);
            }
          }
          const g = this.quad();
          g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origin, 4));
          g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
          g.instanceCount = total;
          const F = FX[type];
          const reach = Math.hypot(...F.vel) * Math.min(F.life, 5) + radius + 30;
          g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
          g.boundingSphere.radius += reach * Math.max(...emitters.map((e) => e.scale));
          const m = new THREE.Mesh(g, this.material(type, radius / Math.max(1e-3, emitters[0].scale)));
          m.layers.set(10);
          m.renderOrder = F.look[2] > 0.5 ? 7 : 6;
          m.name = 'fx-' + type;
          if (w >= 0) this.world.wedges[w].group.add(m);
          else this.world.scene.add(m);
          m.userData.range = type.startsWith('embers') ? 1e9 : Math.max(350, g.boundingSphere.radius * 14);
        }
      }
    }
    this.batches.clear();
    this.makeRainbows();
    for (const tr of this.trails) this.makeTrail(tr);
  }

  // dust or spray left behind something that moves along a known path.
  // source(time) -> {x, y, z} in wedge-local coordinates
  trail(w, source, { count = 90, life = 3.2, size = [0.6, 4.2], color = [0.62, 0.36, 0.2], opacity = 0.34, rise = 0.7, radius = 0.6 } = {}) {
    this.trails.push({ w, source, count, life, size, color, opacity, rise, radius });
  }

  makeTrail(tr) {
    const g = this.quad();
    const origin = new Float32Array(tr.count * 4), seed = new Float32Array(tr.count * 4);
    const R = rng(77);
    for (let i = 0; i < tr.count; i++) seed.set([i / tr.count, R(), R(), R()], i * 4);
    const aO = new THREE.InstancedBufferAttribute(origin, 4);
    aO.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aOrigin', aO);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = tr.count;
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uTrailSize;
        uniform float uTrailLife;
        attribute vec2 corner;
        attribute vec4 aOrigin;   // xyz, age 0..1
        attribute vec4 aSeed;
        varying vec2 vC; varying float vAge; varying float vSeed; varying float vDist; varying vec3 vW; varying float vSun; varying float vSize;
        void main(){
          vec4 w = modelMatrix*vec4(aOrigin.xyz, 1.0);
          vW = w.xyz;
          float size = mix(uTrailSize.x, uTrailSize.y, sqrt(aOrigin.w))*(0.7 + 0.6*aSeed.y);
          vec4 mv = viewMatrix*w;
          mv.xy += corner*size;
          gl_Position = projectionMatrix*mv;
          vC = corner; vAge = aOrigin.w; vSeed = aSeed.x; vDist = -mv.z; vSun = 1.0; vSize = size;
        }`,
      fragmentShader: FRAG,
      uniforms: uniforms({
        uTrailSize: { value: new THREE.Vector2(...tr.size) }, uTrailLife: { value: tr.life },
        uColor: { value: new THREE.Vector3(...tr.color) }, uColor2: { value: new THREE.Vector3(...tr.color) },
        uLook: { value: new THREE.Vector4(tr.opacity, 1.0, 0, 1) }, uKind: { value: 0 },
        uScene: G.uScene, uInvProj: G.uInvProj, uRes: G.uRes, uReversed: G.uReversed,
      }),
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.layers.set(10);
    m.renderOrder = 6;
    this.world.wedges[tr.w].group.add(m);
    const data = [];
    for (let i = 0; i < tr.count; i++) data.push([seed[i * 4 + 1], seed[i * 4 + 2], seed[i * 4 + 3]]);
    this.world.updaters.push((t) => {
      const gap = tr.life / tr.count;
      const newest = Math.floor(t / gap);
      for (let k = 0; k < tr.count; k++) {
        const id = newest - k;
        const born = id * gap;
        const age = (t - born) / tr.life;
        const slot = ((id % tr.count) + tr.count) % tr.count;
        const s = data[slot];
        const p = tr.source(born);
        const a = s[0] * TAU;
        const r = tr.radius * s[1] + age * 1.6 * s[2];
        origin[slot * 4] = p.x + Math.cos(a) * r;
        origin[slot * 4 + 1] = p.y + 0.3 + age * tr.rise * tr.life * (0.5 + s[2] * 0.7);
        origin[slot * 4 + 2] = p.z + Math.sin(a) * r;
        origin[slot * 4 + 3] = Math.min(1, Math.max(0, age));
      }
      aO.needsUpdate = true;
    });
  }

  rainbow(w, x, y, z, radius, strength = 1) {
    this.rainbows.push({ w, x, y, z, radius, strength });
  }

  makeRainbows() {
    for (const rb of this.rainbows) {
      const g = new THREE.PlaneGeometry(rb.radius * 2.5, rb.radius * 1.5);
      g.translate(0, rb.radius * 0.55, 0);
      const mat = new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec2 vP; varying vec3 vW;
          void main(){
            vP = position.xy;
            // turn about the vertical axis to face the viewer
            vec4 c = modelMatrix*vec4(0.0, 0.0, 0.0, 1.0);
            vec3 toCam = cameraPosition - c.xyz; toCam.y = 0.0;
            vec3 f = normalize(toCam), r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
            vec3 w = c.xyz + r*position.x + vec3(0.0, position.y, 0.0);
            vW = w;
            gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          precision highp float;
          ${LIB}
          uniform float uRadius; uniform float uStrength;
          varying vec2 vP; varying vec3 vW;
          vec3 spectrum(float x){
            vec3 c = clamp(vec3(1.5 - abs(4.0*x - 3.0), 1.5 - abs(4.0*x - 2.0), 1.5 - abs(4.0*x - 1.0)), 0.0, 1.0);
            return c;
          }
          void main(){
            float r = length(vP)/uRadius;
            float x = (r - 0.84)/0.20;               // violet inside, red outside
            if (x < 0.0 || x > 1.0) discard;
            float band = smoothstep(0.0, 0.25, x)*smoothstep(1.0, 0.75, x);
            float fade = smoothstep(0.12, 0.62, vP.y/uRadius)*(0.3 + 0.7*smoothstep(0.25, 0.75, nz(vP*0.021 + uTime*0.012)));
            float d = length(cameraPosition - vW);
            float a = band*fade*uStrength*smoothstep(12.0, 60.0, d)*smoothstep(900.0, 300.0, d);
            gl_FragColor = vec4(spectrum(x)*a*0.30, 0.0);
          }`,
        uniforms: uniforms({ uRadius: { value: rb.radius }, uStrength: { value: rb.strength } }),
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      });
      const m = new THREE.Mesh(g, mat);
      m.position.set(rb.x, rb.y, rb.z);
      m.frustumCulled = false;
      m.layers.set(10);
      m.renderOrder = 8;
      this.world.wedges[rb.w].group.add(m);
    }
  }
}

// cherry petals: a long drifting stream that tumbles off Japan into the gap
export function petalStream(world, w, sources, count, { drift = [0.5, -0.35, -2.2], life = 22, spread = [18, 9, 18], size = 0.055, color = [0.92, 0.55, 0.62] } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0, -0.7, 1, 0, 0, 0, 0, 0.7], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const origin = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  const R = rng(515 + count);
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const s = sources[Math.floor(R() * sources.length)];
    origin.set([s[0] + (R() - 0.5) * spread[0], s[1] + (R() - 0.5) * spread[1], s[2] + (R() - 0.5) * spread[2]], i * 3);
    box.expandByPoint(v.set(origin[i * 3], origin[i * 3 + 1], origin[i * 3 + 2]));
    seed.set([R(), R(), R(), R()], i * 4);
  }
  g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origin, 3));
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = count;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += Math.hypot(...drift) * life * 1.4 + 20;
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec3 uDrift; uniform float uLifeP; uniform float uSizeP;
      attribute vec3 aOrigin; attribute vec4 aSeed;
      varying vec3 vW; varying vec3 vN; varying float vA;
      mat3 rotAx(vec3 a, float t){ float c = cos(t), s = sin(t), k = 1.0 - c;
        return mat3(a.x*a.x*k + c, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s, a.x*a.y*k - a.z*s, a.y*a.y*k + c, a.z*a.y*k + a.x*s, a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, a.z*a.z*k + c); }
      void main(){
        float life = uLifeP*(0.65 + 0.7*aSeed.y);
        float ph = fract(uTime/life + aSeed.x);
        float t = ph*life;
        vec3 p = aOrigin + uDrift*t*(0.7 + 0.6*aSeed.z);
        p += vec3(sin(t*0.9 + aSeed.x*20.0)*1.6 + sin(t*0.31 + aSeed.z*9.0)*3.0, sin(t*1.7 + aSeed.y*11.0)*0.7, cos(t*0.8 + aSeed.w*15.0)*1.6);
        vec3 axis = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, aSeed.w - 0.5) + vec3(0.0, 0.001, 0.0));
        mat3 R = rotAx(axis, uTime*(2.0 + aSeed.x*3.0) + aSeed.w*6.0);
        vec3 q = R*(position*uSizeP*(0.7 + 0.6*aSeed.z)*smoothstep(0.0, 0.05, ph)*smoothstep(1.0, 0.9, ph));
        vec4 w = modelMatrix*vec4(p + q, 1.0);
        vW = w.xyz; vN = mat3(modelMatrix)*(R*vec3(0.0, 1.0, 0.0)); vA = aSeed.y;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${LIB}
      uniform vec3 uColor;
      varying vec3 vW; varying vec3 vN; varying float vA;
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        if (dot(N, V) < 0.0) N = -N;
        vec3 alb = uColor*(0.85 + 0.35*vA);
        float sh = sunShadow(vW, N);
        vec3 col = shadeSurface(vW, N, V, alb, 0.7, 0.0, 1.0, sh) + transmit(V, alb, 0.5, sh*0.7 + 0.1);
        gl_FragColor = vec4(applyFog(col, vW), 1.0);
      }`,
    uniforms: uniforms({ uDrift: { value: new THREE.Vector3(...drift) }, uLifeP: { value: life }, uSizeP: { value: size }, uColor: { value: new THREE.Vector3(...color) } }),
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'petals';
  world.wedges[w].group.add(m);
  return m;
}
