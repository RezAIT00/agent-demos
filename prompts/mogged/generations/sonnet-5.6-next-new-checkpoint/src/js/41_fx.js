// ---------- drive plumes (ray-marched emission), particles ----------
// emission-line colours (linear sRGB), computed from NIST line lists with the CIE 1931 fit of Wyman et al.
const LINES = {
  H: [1.0, 0.082, 0.878], Ar: [0.42, 0.028, 1.0], Xe: [0.0, 0.306, 1.0], Li: [1.0, 0.0, 0.045], O: [0.62, 1.0, 0.0], Na: [1.0, 0.258, 0.0],
};

const PLUME_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec3 vW;
uniform mat4 uInvModel; uniform vec3 uCamLocal;
uniform vec3 uColSheath, uColCore;
uniform float uI, uFront, uLen, uR0, uSpread, uGain, uTime, uSampleRot, uCoreLen, uSheathLen, uTurbScale;
${GLSL_TRANS}
uniform mat3 uCamRot;
out vec4 o;
uint uh(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float hp(ivec3 q){ q.z = q.z & 127; q += ivec3(300,300,0); return float(uh(uint(q.x) ^ uh(uint(q.y) ^ uh(uint(q.z)))))/4294967295.0; }
// value noise, periodic in z with period 128 so that the loop closes
float pn(vec3 p){
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p); vec3 u = f*f*(3.0-2.0*f);
  return mix(mix(mix(hp(i),hp(i+ivec3(1,0,0)),u.x), mix(hp(i+ivec3(0,1,0)),hp(i+ivec3(1,1,0)),u.x),u.y),
             mix(mix(hp(i+ivec3(0,0,1)),hp(i+ivec3(1,0,1)),u.x), mix(hp(i+ivec3(0,1,1)),hp(i+ivec3(1,1,1)),u.x),u.y), u.z);
}
float radiusAt(float s){ return uR0 + s*uSpread + uSpread*s*s/(uLen*1.4); }
void main(){
  vec3 ro = uCamLocal;
  vec3 wd = normalize(vW);
  vec3 rd = normalize(mat3(uInvModel)*wd);
  float Rm = radiusAt(uLen);
  // slab along the axis (local -Z), infinite cylinder radius Rm
  float t0 = 0.0, t1 = 1e30;
  float a = dot(rd.xy, rd.xy), b = dot(ro.xy, rd.xy), c = dot(ro.xy, ro.xy) - Rm*Rm;
  if(a > 1e-9){ float h = b*b - a*c; if(h <= 0.0) discard; h = sqrt(h); t0 = max(t0, (-b-h)/a); t1 = min(t1, (-b+h)/a); }
  else if(c > 0.0) discard;
  if(abs(rd.z) > 1e-6){ float ta = (6.0 - ro.z)/rd.z, tb = (-uLen - ro.z)/rd.z; t0 = max(t0, min(ta,tb)); t1 = min(t1, max(ta,tb)); }
  else if(ro.z > 6.0 || ro.z < -uLen) discard;
  // stop at the first opaque surface
  float sz = sceneViewZ();
  vec3 vd = transpose(uCamRot)*wd;
  float worldPerLocal = length(mat3(uInvModel)*wd);
  float tMaxW = sz/max(-vd.z, 1e-4);
  t1 = min(t1, tMaxW*worldPerLocal);
  if(t1 <= t0) discard;
  const int N = 72;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSampleRot*0.318);
  float dt = (t1-t0)/float(N);
  vec3 sum = vec3(0.0);
  float tt = mod(uTime, 40.0);
  for(int i=0;i<N;i++){
    vec3 p = ro + rd*(t0 + (float(i)+jit)*dt);
    float s = -p.z; if(s < -6.0) continue;
    float R = radiusAt(max(s,0.0));
    float u = length(p.xy)/R;
    if(u > 1.0) continue;
    float front = smoothstep(uFront, uFront*0.72, s);
    if(front <= 0.0) continue;
    float ang = atan(p.y,p.x);
    vec2 dir = p.xy/max(length(p.xy),1e-4);
    // filaments along magnetic field lines, streaming aft
    float fil = pn(vec3(dir*(7.0*u+1.5), s*0.022*uTurbScale - tt*12.8));
    float fil2 = pn(vec3(dir*(16.0*u+2.0) + 31.0, s*0.07*uTurbScale - tt*22.4));
    float turb = pn(vec3(p.xy*uTurbScale*0.16 + 9.0, s*0.11*uTurbScale - tt*16.0));
    float filament = 0.25 + 1.9*fil*fil + 0.8*pow(fil2, 3.0);
    float head = smoothstep(-5.0, 3.0, s);
    float thin = pow(uR0/R, 1.3);
    float sheath = exp(-u*u*5.0)*(1.0-smoothstep(0.75,1.0,u)) + 0.75*exp(-pow((u-0.60)/0.09,2.0))*smoothstep(0.0,40.0,s);
    float core = (exp(-u*u*60.0)*1.5 + exp(-u*u*18.0)*0.45)*exp(-max(s,0.0)/uCoreLen);
    core *= 1.0 + 0.35*sin(s*0.21*uTurbScale - tt*62.83185*1.0)*exp(-max(s,0.0)*uTurbScale/110.0);
    float knot = 1.0 + 0.5*smoothstep(0.55,0.85,turb) - 0.4*smoothstep(0.45,0.2,turb);
    vec3 em = uColSheath*sheath*filament*knot*thin*exp(-s/uSheathLen)*2.1
            + uColCore*core*(0.8+0.5*fil)*7.0*(0.35+0.65*thin);
    sum += em*head*front*(1.0 - smoothstep(uLen*0.75, uLen, s));
  }
  sum *= dt/uR0*uGain*uI;
  o = vec4(sum, 0.0);
}`;

function makePlume(opts) {
  const r0 = opts.r0, len = opts.len, spread = opts.spread;
  const Rm = r0 + len * spread + spread * len * len / (len * 1.4);
  const geo = new THREE.BoxGeometry(Rm * 2.05, Rm * 2.05, len + 8);
  geo.translate(0, 0, -len / 2 + 3);
  const col = opts.color, core = opts.core ?? [lerp(col[0], 0.75, 0.7), lerp(col[1], 0.85, 0.7), lerp(col[2], 1.0, 0.7)];
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.assign({
      uInvModel: { value: new M4() }, uCamLocal: { value: v3() }, uColSheath: { value: v3(...col) }, uColCore: { value: v3(...core) },
      uI: { value: 1 }, uFront: { value: len * 1.5 }, uLen: { value: len }, uR0: { value: r0 }, uSpread: { value: spread }, uGain: { value: opts.gain ?? 0.2 },
      uCoreLen: { value: opts.coreLen ?? len * 0.2 }, uSheathLen: { value: opts.sheathLen ?? len * 0.6 }, uTurbScale: { value: opts.turb ?? 1 },
    }, TRANS),
    vertexShader: 'out vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = min(gl_Position.z, gl_Position.w*0.999999); }',
    fragmentShader: PLUME_FRAG,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.onBeforeRender = (renderer, scene, camera) => {
    mat.uniforms.uInvModel.value.copy(m.matrixWorld).invert();
    mat.uniforms.uCamLocal.value.copy(camera.position).applyMatrix4(mat.uniforms.uInvModel.value);
    mat.uniformsNeedUpdate = true;
  };
  return m;
}

// ---------- instanced particle quads ----------
class Particles {
  constructor(max, additive = true) {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(max * 4); // centre xyz, size
    this.b = new Float32Array(max * 4); // velocity stretch xyz, softness
    this.c = new Float32Array(max * 4); // colour rgb, alpha
    this.ga = new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage);
    this.gb = new THREE.InstancedBufferAttribute(this.b, 4).setUsage(THREE.DynamicDrawUsage);
    this.gc = new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.ga); g.setAttribute('aStr', this.gb); g.setAttribute('aCol', this.gc);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: Object.assign({ uOrigin: { value: v3() } }, TRANS),
      vertexShader: /* glsl */`
        in vec4 aPos, aStr, aCol; out vec2 vQ; out vec4 vC; out float vZ; out float vSoft; uniform vec2 uRes; uniform vec3 uOrigin;
        void main(){
          vec4 mv = modelViewMatrix*vec4(aPos.xyz + uOrigin, 1.0);
          vec3 stretch = mat3(modelViewMatrix)*aStr.xyz;
          float size = aPos.w;
          // never thinner than 1.5 px: dim instead
          float pxWorld = 2.0*(-mv.z)/(projectionMatrix[1][1]*uRes.y);
          float s = max(size, pxWorld*1.3);
          float dim = size/s;
          vec2 dir = stretch.xy; float L = length(dir); dir = L>1e-5 ? dir/L : vec2(1,0);
          vec2 nrm = vec2(-dir.y, dir.x);
          float halfL = L*0.5 + s;
          mv.xy += dir*position.x*halfL + nrm*position.y*s;
          mv.xy -= dir*L*0.5;
          vQ = vec2(position.x*halfL/s, position.y);
          vZ = -mv.z; vSoft = aStr.w;
          vC = vec4(aCol.rgb*dim*(L>0.0 ? s/(halfL) + 0.3 : 1.0)*(aStr.w>0.5?1.0:dim), aCol.a*dim);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        precision highp float; in vec2 vQ; in vec4 vC; in float vZ; in float vSoft; out vec4 o;
        ${GLSL_TRANS}
        void main(){
          float ex = max(abs(vQ.x) - max(0.0, (abs(vQ.x)-abs(vQ.x))), 0.0);
          vec2 q = vQ; float lx = max(abs(q.x)-0.0, 0.0);
          float d = abs(q.y)*abs(q.y) + pow(max(abs(q.x)-1.0, 0.0), 2.0) + (abs(q.x)<1.0 ? 0.0 : 0.0);
          if(vSoft > 0.5) d = dot(q,q);
          float a = vSoft > 0.5 ? pow(max(0.0, 1.0-d), 2.0) : exp(-d*3.5);
          float sz = sceneViewZ();
          a *= clamp((sz - vZ)/max(0.02, vZ*0.004), 0.0, 1.0);
          if(a <= 0.0005) discard;
          o = vec4(vC.rgb*a, vC.a*a);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.geo = g;
  }
  reset() { this.n = 0; }
  add(x, y, z, size, r, g, b, a = 1, sx = 0, sy = 0, sz = 0, soft = 0) {
    if (this.n >= this.max) return;
    const i = this.n++ * 4;
    this.a[i] = x; this.a[i + 1] = y; this.a[i + 2] = z; this.a[i + 3] = size;
    this.b[i] = sx; this.b[i + 1] = sy; this.b[i + 2] = sz; this.b[i + 3] = soft;
    this.c[i] = r; this.c[i + 1] = g; this.c[i + 2] = b; this.c[i + 3] = a;
  }
  commit() {
    this.geo.instanceCount = this.n;
    for (const at of [this.ga, this.gb, this.gc]) { at.clearUpdateRanges(); at.addUpdateRange(0, this.n * 4); at.needsUpdate = true; }
  }
}

// thruster puffs: ballistic gas expanding in vacuum
function emitPuff(P, nozzle, dir, t, t0, dur, seed, scale = 1, bright = 1) {
  const life = 1.1;
  if (t < t0 || t > t0 + dur + life) return;
  const N = 420;
  let u = Math.abs(dir.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
  const s1 = new V3().crossVectors(dir, u).normalize(), s2 = new V3().crossVectors(dir, s1);
  for (let i = 0; i < N; i++) {
    const h1 = ihash(i, seed, 1), h2 = ihash(i, seed, 2), h3 = ihash(i, seed, 3), h4 = ihash(i, seed, 4);
    const born = t0 + (i / N) * dur;
    const age = t - born;
    if (age < 0 || age > life) continue;
    const spd = (9 + 22 * h1) * scale;
    const ang = h2 * TAU, rad = Math.sqrt(h3) * 0.2;
    const vx = dir.x + (s1.x * Math.cos(ang) + s2.x * Math.sin(ang)) * rad;
    const vy = dir.y + (s1.y * Math.cos(ang) + s2.y * Math.sin(ang)) * rad;
    const vz = dir.z + (s1.z * Math.cos(ang) + s2.z * Math.sin(ang)) * rad;
    const d = spd * age;
    const size = (0.035 + age * (0.5 + 0.8 * h4)) * scale;
    const a = Math.pow(1 - age / life, 3) * Math.min(1, age * 60) * 0.065 * bright;
    const st = Math.min(d * 0.35, spd * 0.05);
    P.add(nozzle.x + vx * d, nozzle.y + vy * d, nozzle.z + vz * d, size, a * 0.95, a * 0.98, a * 1.1, a * 0.6, vx * st, vy * st, vz * st, 1);
  }
}
// weld sparks: straight-line ballistic streaks (free fall)
function emitSparks(P, pos, normal, t, rate = 150, scale = 1) {
  const life = 0.9;
  const first = Math.floor((t - life) * rate), last = Math.floor(t * rate);
  const period = 40 * rate;
  for (let k = first; k <= last; k++) {
    const id = ((k % period) + period) % period;
    const born = k / rate;
    const h1 = ihash(id, 11, 1), h2 = ihash(id, 11, 2), h3 = ihash(id, 11, 3), h4 = ihash(id, 11, 4);
    const age = t - born, L = 0.18 + 0.7 * h4;
    if (age < 0 || age > L) continue;
    const dir = v3(h1 - 0.5, h2 - 0.5, h3 - 0.5).normalize();
    if (dir.dot(normal) < 0) dir.addScaledVector(normal, -2 * dir.dot(normal));
    const spd = (0.7 + 4.5 * h4 * h4) * scale;
    const d = spd * age;
    const f = Math.pow(1 - age / L, 1.5);
    const str = Math.min(d, spd * 0.03);
    P.add(pos.x + dir.x * d, pos.y + dir.y * d, pos.z + dir.z * d, 0.006 * scale, 9 * f, 4.2 * f * (0.4 + 0.6 * f), 1.1 * f * f, 0, dir.x * str, dir.y * str, dir.z * str, 0);
  }
  P.add(pos.x, pos.y, pos.z, 0.07 * scale, 7, 5.5, 4.0, 0);
}
// ice crystals boiling off a tank vent, glinting as they tumble
function emitCrystals(P, pos, dir, t, n = 900, scale = 1) {
  const life = 8;
  let s1 = new V3().crossVectors(dir, v3(0, 0, 1)).normalize(); const s2 = new V3().crossVectors(dir, s1);
  for (let i = 0; i < n; i++) {
    const h1 = ihash(i, 31, 1), h2 = ihash(i, 31, 2), h3 = ihash(i, 31, 3), h4 = ihash(i, 31, 4);
    const age = ((t + h1 * life) % life + life) % life;
    const spd = 1.2 + 3.5 * h2;
    const a = h3 * TAU, rad = Math.sqrt(h4) * 0.55;
    const d = spd * age * scale;
    const x = pos.x + (dir.x + (s1.x * Math.cos(a) + s2.x * Math.sin(a)) * rad) * d;
    const y = pos.y + (dir.y + (s1.y * Math.cos(a) + s2.y * Math.sin(a)) * rad) * d;
    const z = pos.z + (dir.z + (s1.z * Math.cos(a) + s2.z * Math.sin(a)) * rad) * d;
    const tw = Math.pow(Math.max(0, Math.sin(age * (2.0 + 3 * h2) + h3 * 40)), 24);
    const f = Math.min(1, age) * (1 - age / life);
    const I = (0.18 + 5 * tw) * f;
    P.add(x, y, z, (0.018 + 0.03 * h4) * scale, I * 0.8, I * 0.92, I * 1.15, 0);
  }
}

// a welding arc big enough to read from a kilometre: flicker plus a shower of hot flecks
function emitWeld(P, pos, t, seed, scale = 1) {
  const step = Math.floor((t + 40) * 24);
  const on = ihash(Math.floor((t + 40) * 2.5 + seed * 7), seed, 9) > 0.35;
  if (!on) return;
  const f = 0.35 + 0.65 * ihash(step % 960, seed, 5);
  P.add(pos.x, pos.y, pos.z, 3.4 * scale * (0.7 + 0.6 * f), 22 * f, 20 * f, 26 * f, 0);
  P.add(pos.x, pos.y, pos.z, 16 * scale, 0.5 * f, 0.55 * f, 0.9 * f, 0);
  for (let i = 0; i < 26; i++) {
    const born = Math.floor((t + 40) * 18) / 18 - ((i % 9) / 18);
    const k = Math.floor((born + 40) * 18) % 720;
    const age = (t + 40) - born;
    const d = v3(ihash(i, seed + k, 1) - 0.5, ihash(i, seed + k, 2) - 0.8, ihash(i, seed + k, 3) - 0.5).normalize();
    const sp = (12 + 40 * ihash(i, seed + k, 4)) * scale;
    const a = Math.max(0, 1 - age / 0.55);
    if (a <= 0) continue;
    P.add(pos.x + d.x * sp * age, pos.y + d.y * sp * age, pos.z + d.z * sp * age, 0.45 * scale, 11 * a, 6 * a * a, 1.8 * a * a, 0, d.x * sp * 0.04, d.y * sp * 0.04, d.z * sp * 0.04, 0);
  }
}
