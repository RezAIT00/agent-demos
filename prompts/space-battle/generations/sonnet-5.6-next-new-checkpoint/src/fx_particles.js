// ---------------------------------------------------------------------------
// fx_particles.js — camera-facing capsule sprites. GlowBatch is filled by the
// CPU every sample (flashes, slugs, missile motors, trails, arcs); ParticleCloud
// is prebuilt once and animated in closed form on the GPU (sparks, glittering
// ice, tracer rounds, embers). All motion is Newtonian: p = p0 + v * age, and
// streak length follows the sample shutter so sub-frames join into true blur.
// ---------------------------------------------------------------------------
const FX_SUN_COL = V3(1.0, 0.955, 0.9).multiplyScalar(SUN_E);

// premultiplied-alpha "over": alpha 0 = pure additive
function fxBlend(extra) {
  return Object.assign({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  }, extra);
}
const fxUniforms = (extra = {}) => Object.assign({
  uGDt: FWD_U.uGDt, uResT: FWD_U.uResT, uPixAng: FX_U.uPixAng, uShutter: FX_U.uShutter,
  uTime: GLOBAL_U.uTime, uNoise3: GLOBAL_U.uNoise3, uFwdF: FWD_U.uFwdF, uSunDirF: FWD_U.uSunDirF,
}, extra);

const GLSL_FX_DEPTH = /* glsl */ `
uniform sampler2D uGDt;
uniform vec2 uResT;
float fxSceneZ() { vec4 d = texture(uGDt, gl_FragCoord.xy / uResT); return d.w > 0.5 ? d.x : 1e9; }
float fxSoft(float z, float soft) { return clamp((fxSceneZ() - z) / max(soft, 1e-3) + 0.5, 0.0, 1.0); }
`;

// shared vertex code: expand a segment (view space) into a camera-facing quad
const GLSL_CAPSULE = /* glsl */ `
uniform float uPixAng;
out vec3 vQ;        // along, across, length (metres)
out float vR, vViewZ, vEnergy;
void capsule(vec3 a, vec3 b, float r, vec2 corner, float minPx) {
  vec3 mid = 0.5 * (a + b);
  float z = max(-mid.z, 0.5);
  float rr = max(r, z * uPixAng * minPx);
  vec3 d = b - a;
  float len = length(d);
  vec3 dir = len > 1e-4 ? d / len : vec3(1.0, 0.0, 0.0);
  vec3 side = cross(dir, mid);
  float sl = length(side);
  if (len < 1e-4 || sl < 0.12 * length(mid)) {
    // seen end-on (or a point): plain billboard
    vec3 n = normalize(mid);
    dir = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    side = normalize(cross(n, dir));
    a = mid; len = 0.0;
  } else side /= sl;
  float along = corner.x < 0.0 ? -rr : len + rr;
  float across = corner.y * rr;
  vec3 vp = a + dir * along + side * across;
  vQ = vec3(along, across, len);
  vR = rr;
  // keep total energy when a thin line is widened to stay above a pixel
  float k = r / rr;
  vEnergy = len > rr ? k : k * k;
  vViewZ = -vp.z;
  gl_Position = projectionMatrix * vec4(vp, 1.0);
}
`;

const GLSL_CAPSULE_PROFILE = /* glsl */ `
in vec3 vQ;
in float vR, vViewZ, vEnergy;
// kind: 0 hot core, 1 soft glow, 2 flash with diffraction spikes, 3 ring, 4 flat-capped ribbon
float profile(float kind) {
  float along = vQ.x, across = vQ.y, len = vQ.z;
  if (kind > 3.5) {
    if (along < 0.0 || along > len) return 0.0;
    float d = abs(across) / vR;
    return exp(-d * d * 4.0) * (1.0 - d * d);
  }
  float dx = along - clamp(along, 0.0, len);
  float d = length(vec2(dx, across)) / vR;
  if (d >= 1.0) return 0.0;
  float edge = 1.0 - d * d;
  if (kind < 0.5) return exp(-d * d * 5.0) * edge;
  if (kind < 1.5) return (0.05 / (d * d + 0.05)) * edge * edge;
  if (kind < 2.5) {
    float ang = atan(across, dx);
    float spikes = pow(abs(cos(ang * 3.0 + 0.4)), 90.0) * edge * edge * 0.35 / (1.0 + d * 8.0);
    return (0.012 / (d * d + 0.012)) * edge * edge + spikes;
  }
  float q = (d - 0.82) / 0.07;
  return exp(-q * q) * edge * 3.0;
}
`;

class GlowBatch {
  constructor(capacity = 4000) {
    this.capacity = capacity;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = () => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.a = mk(); this.b = mk(); this.c = mk();
    g.setAttribute('iA', this.a);
    g.setAttribute('iB', this.b);
    g.setAttribute('iC', this.c);
    g.instanceCount = 0;
    const mat = makeMaterial(fxBlend({
      uniforms: fxUniforms(),
      vertexShader: /* glsl */ `
        in vec4 iA, iB, iC;
        out vec3 vCol;
        flat out float vKind;
        out float vSoft;
        ${GLSL_CAPSULE}
        void main() {
          vec3 a = (modelViewMatrix * vec4(iA.xyz, 1.0)).xyz;
          vec3 b = (modelViewMatrix * vec4(iB.xyz, 1.0)).xyz;
          vCol = iC.rgb;
          vSoft = iC.a;
          vKind = iB.w;
          capsule(a, b, iA.w, position.xy, iB.w > 0.5 && iB.w < 3.5 ? 2.5 : 1.15);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${GLSL_FX_DEPTH}
        ${GLSL_CAPSULE_PROFILE}
        in vec3 vCol;
        flat in float vKind;
        in float vSoft;
        layout(location = 0) out vec4 o;
        void main() {
          float p = profile(vKind);
          if (p <= 0.0) discard;
          // soft intersection; a glow may sit slightly in front of its source
          float occ = fxSoft(vViewZ - vSoft, max(vSoft, vViewZ * 0.002));
          if (occ <= 0.0) discard;
          o = vec4(vCol * p * occ * vEnergy, 0.0);
        }`,
    }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.geo = g;
    this.n = 0;
  }
  reset() { this.n = 0; }
  // positions in sector metres; col = [r,g,b] multiplied by intensity
  add(p0, p1, radius, col, intensity = 1, kind = 0, soft = 0) {
    if (this.n >= this.capacity || intensity <= 1e-4 || radius <= 0) return;
    const i = this.n++ * 4;
    const a = this.a.array, b = this.b.array, c = this.c.array;
    a[i] = p0.x; a[i + 1] = p0.y; a[i + 2] = p0.z; a[i + 3] = radius;
    const q = p1 || p0;
    b[i] = q.x; b[i + 1] = q.y; b[i + 2] = q.z; b[i + 3] = kind;
    c[i] = col[0] * intensity; c[i + 1] = col[1] * intensity; c[i + 2] = col[2] * intensity; c[i + 3] = soft;
  }
  point(p, radius, col, intensity, kind = 1, soft = 0) { this.add(p, null, radius, col, intensity, kind, soft); }
  commit() {
    this.geo.instanceCount = this.n;
    for (const a of [this.a, this.b, this.c]) {
      a.needsUpdate = true;
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(4, this.n * 4));
    }
    this.mesh.visible = this.n > 0;
  }
}

// ---------------------------------------------------------------------------
const PM = { SPARK: 0, ICE: 1, TRACER: 2, EMBER: 3, PLASMA: 4 };

class ParticleCloud {
  constructor() {
    this.P = []; this.V = []; this.C = []; this.M = [];
    this.tMin = 1e9; this.tMax = -1e9;
    this.mesh = null;
  }
  get count() { return this.P.length / 4; }
  // o: {p, v, t0, life, size, color, intensity, mode, streak, heat, seed}
  add(o) {
    this.P.push(o.p.x, o.p.y, o.p.z, o.t0);
    this.V.push(o.v.x, o.v.y, o.v.z, o.life);
    const c = o.color || [1, 1, 1];
    const I = o.intensity ?? 1;
    this.C.push(c[0] * I, c[1] * I, c[2] * I, o.mode || 0);
    this.M.push(o.size || 0.3, o.streak || 0, o.seed ?? hashI(this.count, 91), o.heat || 3200);
    this.tMin = Math.min(this.tMin, o.t0);
    this.tMax = Math.max(this.tMax, o.t0 + o.life);
  }
  // radial burst of sparks / fragments from a point
  burst(rng, o) {
    const n = o.count;
    for (let i = 0; i < n; i++) {
      let d = rng.sphere();
      if (o.dir) d = d.multiplyScalar(o.spread ?? 0.6).add(o.dir).normalize();
      const sp = o.speed * Math.pow(rng.f(), o.speedPow ?? 0.6) + (o.minSpeed || 0);
      const v = d.multiplyScalar(sp);
      if (o.carry) v.add(o.carry);
      const p = o.p.clone().addScaledVector(rng.sphere(), (o.radius || 0) * rng.f());
      this.add({
        p, v, t0: o.t0 + rng.f() * (o.spreadTime || 0), life: o.life * rng.range(0.35, 1.15), size: o.size * rng.range(0.45, 1.5),
        color: o.color, intensity: (o.intensity ?? 1) * rng.range(0.4, 1.4), mode: o.mode ?? PM.SPARK, streak: o.streak || 0,
        heat: (o.heat || 3400) * rng.range(0.82, 1.15), seed: rng.f(),
      });
    }
  }
  build() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(this.P), 4));
    g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(this.V), 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(this.C), 4));
    g.setAttribute('aM', new THREE.InstancedBufferAttribute(new Float32Array(this.M), 4));
    g.instanceCount = this.count;
    const mat = makeMaterial(fxBlend({
      uniforms: fxUniforms(),
      vertexShader: /* glsl */ `
        ${GLSL_COMMON}
        in vec4 aP, aV, aC, aM;
        uniform float uTime, uShutter;
        uniform vec3 uSunDirF;
        out vec3 vCol;
        ${GLSL_CAPSULE}
        void main() {
          float age = uTime - aP.w;
          float life = aV.w;
          if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 0.5, 1.0); vCol = vec3(0.0); return; }
          float mode = aC.w;
          float a01 = age / life;
          float st = max(uShutter, aM.y);
          vec3 p = aP.xyz + aV.xyz * age;
          vec3 q = aP.xyz + aV.xyz * max(age - st, 0.0);
          vec3 va = (modelViewMatrix * vec4(q, 1.0)).xyz;
          vec3 vb = (modelViewMatrix * vec4(p, 1.0)).xyz;
          float size = aM.x;
          vec3 col = aC.rgb;
          float seed = aM.z;
          if (mode < 0.5) {            // incandescent spark cooling as it flies
            float T = mix(aM.w, 1100.0, pow(a01, 0.55));
            col *= thermalEmit(T) * 3.0 * (1.0 - smoothstep(0.65, 1.0, a01));
          } else if (mode < 1.5) {     // tumbling ice: mirror glints of the star
            vec3 axis = normalize(hash31(seed * 91.0) - 0.5);
            vec3 n = normalize(hash31(seed * 17.0 + 3.0) - 0.5);
            float w = (hash11(seed * 53.0) - 0.5) * 22.0 * age;
            n = n * cos(w) + cross(axis, n) * sin(w) + axis * dot(axis, n) * (1.0 - cos(w));
            vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
            vec3 V = -normalize(wp);
            vec3 H = normalize(V + uSunDirF);
            float glint = pow(abs(dot(n, H)), 140.0) * 38.0;
            float forward = pow(sat(dot(-V, uSunDirF)), 12.0) * 3.0;
            col *= (0.10 + 0.28 * abs(dot(n, uSunDirF)) + glint + forward) * smoothstep(0.0, 0.04, age) * (1.0 - smoothstep(0.7, 1.0, a01));
          } else if (mode < 2.5) {     // tracer round
            col *= smoothstep(0.0, 0.03, age) * (1.0 - smoothstep(0.85, 1.0, a01));
          } else if (mode < 3.5) {     // slow glowing fragment
            float T = mix(aM.w, 900.0, pow(a01, 0.7));
            float fl = 0.6 + 0.4 * sin(age * (7.0 + seed * 23.0) + seed * 40.0);
            col *= thermalEmit(T) * 2.2 * fl * (1.0 - smoothstep(0.75, 1.0, a01));
          } else {                     // Veyl plasma mote
            col *= exp(-a01 * 3.0) * (1.0 - smoothstep(0.8, 1.0, a01));
          }
          vCol = col;
          capsule(va, vb, size, position.xy, 1.1);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${GLSL_FX_DEPTH}
        ${GLSL_CAPSULE_PROFILE}
        in vec3 vCol;
        layout(location = 0) out vec4 o;
        void main() {
          float p = profile(0.0);
          if (p <= 0.0) discard;
          float occ = fxSoft(vViewZ, vR);
          o = vec4(vCol * p * occ * vEnergy, 0.0);
        }`,
    }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 18;
    return this.mesh;
  }
  update(t) {
    if (this.mesh) this.mesh.visible = t >= this.tMin && t <= this.tMax;
  }
}
