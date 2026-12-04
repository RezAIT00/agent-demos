// ---------------------------------------------------------------------------
// fx_volume.js — raymarched volumes: vacuum fireballs (blackbody emission with
// self-shadowed, quickly thinning soot), spherical shock shells, venting vapour,
// Kharr fusion plumes with shock diamonds and their heat haze.
// ---------------------------------------------------------------------------
const FIREBALL_FRAG = /* glsl */ `
  ${GLSL_COMMON}
  ${GLSL_NOISE_TEX}
  uniform sampler2D uGDt;
  uniform vec2 uResT;
  uniform vec3 uFwdF, uSunDirF;
  uniform vec3 uCentre;            // camera-relative
  uniform float uRadius, uAge, uSeed, uTemp, uSoot, uBright, uTime, uVapour;
  uniform vec3 uTint;
  in vec3 vWorld;
  layout(location = 0) out vec4 o;

  float dens(vec3 p, out float core) {
    float r = length(p);
    core = 0.0;
    if (r > 1.0) return 0.0;
    // noise is advected outward so the ball boils as it expands
    vec3 q = p * (1.0 - uAge * 0.28) * 0.72 + uSeed;
    float n1 = texture(uNoise3, q * 0.62).r;
    float n2 = texture(uNoise3, q * 1.7 + 0.31).g;
    float n3_ = texture(uNoise3, q * 3.9 + 0.67).r;
    float billow = (n1 - 0.5) * 1.5 + (0.5 - n2) * 0.65 + (n3_ - 0.5) * 0.55;
    float shell = 1.0 - smoothstep(0.35, 1.0, r - billow * 0.75);
    float hollow = smoothstep(0.0, 0.75, r + billow * 0.5 + 0.55 - uAge * 0.9);
    float d = sat(shell * hollow * 1.5 - uAge * 0.55 + billow * 0.25);
    core = sat(1.0 - r * 1.25 + billow * 0.9);
    return d;
  }

  void main() {
    vec3 rd = normalize(vWorld);
    vec3 oc = -uCentre;
    float b = dot(oc, rd), c = dot(oc, oc) - uRadius * uRadius;
    float h = b * b - c;
    if (h <= 0.0) discard;
    h = sqrt(h);
    float t0 = max(-b - h, 0.0), t1 = -b + h;
    vec4 gd = texture(uGDt, gl_FragCoord.xy / uResT);
    if (gd.w > 0.5) t1 = min(t1, gd.x / max(dot(rd, uFwdF), 0.05));
    if (t1 <= t0) discard;
    const int N = 44;
    float dt = (t1 - t0) / float(N);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 61.7);
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float stepR = dt / uRadius;
    for (int i = 0; i < N; i++) {
      vec3 p = (oc + rd * (t0 + dt * (float(i) + jit))) / uRadius;
      float core;
      float d = dens(p, core);
      if (d <= 0.002) continue;
      float hot_ = texture(uNoise3, p * 1.9 + uSeed).r;
      float temp = uTemp * (0.30 + 0.66 * core + 1.15 * (hot_ - 0.5) * (0.4 + core) + 0.3 * (texture(uNoise3, p * 5.1 + uSeed).a - 0.5));
      vec3 emit = thermalEmit(temp) * d * uBright * 5.0;
      // sunlit soot / vapour with one shadow step toward the star
      float c2;
      float ds = dens(p + uSunDirF * 0.22, c2);
      vec3 lit = uTint * exp(-ds * 3.0) * (uSoot * 0.05 + uVapour * 1.4);
      float sigma = d * (uSoot * 2.4 + uVapour * 1.3);
      float a = 1.0 - exp(-sigma * stepR);
      acc += T * (emit * stepR + lit * a);
      T *= 1.0 - a;
      if (T < 0.02) break;
    }
    o = vec4(acc, 1.0 - T);
  }`;

const VOL_VERT = /* glsl */ `
  uniform vec3 uCentre;
  uniform float uRadius;
  out vec3 vWorld;
  void main() {
    vec3 wp = uCentre + position * uRadius * 1.02;
    vWorld = wp;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

// A pool of fireball volumes and shock shells, assigned every sample.
class VolumePool {
  constructor(engine, count = 28) {
    this.balls = [];
    this.shells = [];
    const box = new THREE.BoxGeometry(2, 2, 2);
    for (let i = 0; i < count; i++) {
      const mat = makeMaterial(fxBlend({
        uniforms: fxUniforms({
          uCentre: { value: V3() }, uRadius: { value: 1 }, uAge: { value: 0 }, uSeed: { value: 0 }, uTemp: { value: 3000 },
          uSoot: { value: 0.5 }, uBright: { value: 1 }, uVapour: { value: 0 }, uTint: { value: V3(1, 1, 1) },
        }),
        vertexShader: VOL_VERT, fragmentShader: FIREBALL_FRAG, side: THREE.BackSide,
      }));
      const m = new THREE.Mesh(box, mat);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 8;
      engine.scene.add(m);
      m.layers.set(LAYER_FWD);
      this.balls.push(m);
    }
    const sphere = new THREE.IcosahedronGeometry(1, 5);
    for (let i = 0; i < 14; i++) {
      const mat = makeMaterial(fxBlend({
        uniforms: fxUniforms({ uCentre: { value: V3() }, uRadius: { value: 1 }, uColor: { value: V3(1, 1, 1) }, uSeed: { value: 0 }, uThick: { value: 3 }, uFlat: { value: new THREE.Vector4(0, 1, 0, 0) } }),
        vertexShader: /* glsl */ `
          uniform vec3 uCentre;
          uniform float uRadius;
          uniform vec4 uFlat;   // xyz plane normal, w flattening (1 = planar ring wave)
          out vec3 vWorld, vN, vObj;
          void main() {
            vec3 p = position;
            p -= uFlat.xyz * dot(p, uFlat.xyz) * uFlat.w * 0.94;
            vObj = position;
            vec3 n = normalize(position + uFlat.xyz * dot(position, uFlat.xyz) * uFlat.w * 14.0);
            vec3 wp = uCentre + p * uRadius;
            vWorld = wp;
            vN = n;
            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${GLSL_COMMON}
          ${GLSL_NOISE_TEX}
          ${GLSL_FX_DEPTH}
          uniform vec3 uColor, uFwdF;
          uniform float uRadius, uSeed, uThick;
          uniform vec4 uFlat;
          in vec3 vWorld, vN, vObj;
          layout(location = 0) out vec4 o;
          void main() {
            vec3 V = -normalize(vWorld);
            float NoV = abs(dot(normalize(vN), V));
            float rim = pow(1.0 - NoV, uThick) * smoothstep(0.0, 0.42, NoV) * 1.7;
            float nz = 0.55 + 0.9 * texture(uNoise3, vObj * 1.4 + uSeed).r * texture(uNoise3, vObj * 4.0 + uSeed).a * 2.0;
            float occ = fxSoft(dot(vWorld, uFwdF), uRadius * 0.06);
            float planar = 1.0;
            if (uFlat.w > 0.0) {
              float radial = length(vObj - uFlat.xyz * dot(vObj, uFlat.xyz));
              float az = texture(uNoise3, vec3(normalize(vObj - uFlat.xyz * dot(vObj, uFlat.xyz)) * 2.3 + uSeed)).r;
              float front = exp(-pow((radial - 0.93 - (az - 0.5) * 0.09) / 0.028, 2.0)) * 3.0;
              float wake = smoothstep(0.45, 0.93, radial) * (1.0 - smoothstep(0.9, 0.97, radial));
              planar = front * (0.4 + 1.2 * az * az * 2.0) + wake * wake * 0.45 * (0.3 + 2.4 * az * az);
              rim = 0.5;
            }
            o = vec4(uColor * rim * nz * occ * planar, 0.0);
          }`,
      }));
      const m = new THREE.Mesh(sphere, mat);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 9;
      engine.scene.add(m);
      m.layers.set(LAYER_FWD);
      this.shells.push(m);
    }
    this.nb = 0; this.ns = 0;
  }
  reset() {
    this.nb = 0; this.ns = 0;
    for (const m of this.balls) m.visible = false;
    for (const m of this.shells) m.visible = false;
  }
  // centre in sector metres; camPos subtracted here (these meshes are not under root)
  ball(centre, camPos, o) {
    if (this.nb >= this.balls.length) return;
    const m = this.balls[this.nb++];
    m.visible = true;
    const u = m.material.uniforms;
    u.uCentre.value.copy(centre).sub(camPos);
    u.uRadius.value = o.radius;
    u.uAge.value = o.age;
    u.uSeed.value = o.seed || 0;
    u.uTemp.value = o.temp;
    u.uSoot.value = o.soot ?? 0.4;
    u.uBright.value = o.bright ?? 1;
    u.uVapour.value = o.vapour || 0;
    u.uTint.value.set(...(o.tint || [1, 0.95, 0.9]));
    m.renderOrder = 8 + 1 / (1 + u.uCentre.value.length());
  }
  shell(centre, camPos, radius, color, intensity, seed = 0, thick = 3, flat = null) {
    if (this.ns >= this.shells.length || intensity <= 1e-4) return;
    const m = this.shells[this.ns++];
    m.visible = true;
    const u = m.material.uniforms;
    u.uCentre.value.copy(centre).sub(camPos);
    u.uRadius.value = radius;
    u.uColor.value.set(color[0] * intensity, color[1] * intensity, color[2] * intensity);
    u.uSeed.value = seed;
    u.uThick.value = thick;
    if (flat) u.uFlat.value.set(flat.x, flat.y, flat.z, 1);
    else u.uFlat.value.set(0, 1, 0, 0);
  }
}

// ---------------------------- fusion drive plumes -----------------------------
// Local space: nozzle at origin, exhaust toward -x. x in units of length,
// y/z in units of nozzle radius * 2.
class PlumeField {
  constructor(capacity = 256) {
    this.capacity = capacity;
    const box = new THREE.BoxGeometry(1, 2, 2);
    box.translate(-0.5, 0, 0);
    const make = (distort) => {
      const g = box.clone();
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      attr.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iP', attr);
      const vert = /* glsl */ `
        in vec4 iP;   // throttle, seed, length / radius, kind
        out vec3 vLocal, vCam;
        out vec4 vPar;
        out vec3 vRow;  // view depth change per unit of local x, y, z
        out float vRad;
        uniform vec3 uFwdF;
        void main() {
          mat4 M = modelMatrix * instanceMatrix;
          vLocal = position;
          vCam = (inverse(M) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vPar = iP;
          vRow = vec3(dot(M[0].xyz, uFwdF), dot(M[1].xyz, uFwdF), dot(M[2].xyz, uFwdF));
          vRad = length(M[1].xyz) * 0.5;
          gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0);
        }`;
      const common = /* glsl */ `
        ${GLSL_COMMON}
        ${GLSL_NOISE_TEX}
        uniform sampler2D uGDt;
        uniform vec2 uResT;
        uniform float uTime;
        uniform vec3 uFwdF;
        in vec3 vLocal, vCam, vRow;
        in vec4 vPar;
        in float vRad;
        layout(location = 0) out vec4 o;
        bool hitBox(vec3 ro, vec3 rd, out float t0, out float t1) {
          vec3 inv = 1.0 / rd;
          vec3 a = (vec3(-1.0, -1.0, -1.0) - ro) * inv, b = (vec3(0.0, 1.0, 1.0) - ro) * inv;
          vec3 mn = min(a, b), mx = max(a, b);
          t0 = max(max(mn.x, mn.y), mn.z);
          t1 = min(min(mx.x, mx.y), mx.z);
          t0 = max(t0, 0.0);
          return t1 > t0;
        }`;
      const frag = distort ? /* glsl */ `
        ${common}
        void main() {
          vec3 ro = vCam, rd = normalize(vLocal - vCam);
          // closest approach to the plume axis
          vec2 d2 = rd.yz; float tm = -dot(ro.yz, d2) / max(dot(d2, d2), 1e-5);
          vec3 p = ro + rd * max(tm, 0.0);
          float s = clamp(-p.x, 0.0, 1.0);
          if (-p.x < -0.02 || -p.x > 1.0) discard;
          float r = length(p.yz) / (0.35 + 0.6 * s);
          float fall = exp(-r * r * 2.2) * (1.0 - s) * smoothstep(0.0, 0.08, s);
          float z = dot(vRow, p - vCam);
          vec4 gd = texture(uGDt, gl_FragCoord.xy * 2.0 / uResT);
          if (gd.w > 0.5 && gd.x < z) discard;
          vec3 q = vec3(p.x * vPar.z * 0.09 + uTime * 9.0, p.y * 0.8, p.z * 0.8) + vPar.y;
          vec2 off = vec2(n3(q * 0.35), n3(q * 0.35 + 0.5)) - 0.5;
          float size = min(vRad / max(z, 1.0), 0.05);
          o = vec4(off * fall * vPar.x * size * 0.55, 0.0, 0.0);
        }` : /* glsl */ `
        ${common}
        void main() {
          vec3 ro = vCam, rd = normalize(vLocal - vCam);
          float t0, t1;
          if (!hitBox(ro, rd, t0, t1)) discard;
          vec4 gd = texture(uGDt, gl_FragCoord.xy / uResT);
          float dz = dot(vRow, rd);
          if (gd.w > 0.5 && dz > 1e-6) t1 = min(t1, gd.x / dz);
          if (t1 <= t0) discard;
          const int N = 30;
          float dt = (t1 - t0) / float(N);
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 83.1);
          vec3 acc = vec3(0.0);
          float thr = vPar.x, seed = vPar.y, lr = vPar.z, kind = vPar.w;
          // world path length per step, in nozzle radii
          vec3 stepW = vec3(rd.x * lr, rd.y * 2.0, rd.z * 2.0) * dt;
          float ds = length(stepW);
          for (int i = 0; i < N; i++) {
            vec3 p = ro + rd * (t0 + dt * (float(i) + jit));
            float s = -p.x;
            float r = length(p.yz) * 2.0;           // in nozzle radii
            float turb = n3(vec3(p.x * lr * 0.11 + uTime * 7.0, p.y * 0.9, p.z * 0.9) + seed);
            float turb2 = n3(vec3(p.x * lr * 0.35 + uTime * 17.0, p.y * 2.1, p.z * 2.1) + seed);
            if (kind > 0.5) {
              // RCS cold-gas puff: white, soft, short
              float w = 0.25 + 1.5 * s;
              float d = exp(-(r * r) / (w * w) * 2.0) * pow(max(1.0 - s, 0.0), 1.6) * sat(turb2 * 2.4 - 0.55);
              acc += vec3(0.72, 0.78, 0.86) * d * thr * ds * 0.55;
              continue;
            }
            float w = 0.62 + 1.1 * s * (0.8 + 0.4 * turb);
            float body = exp(-(r * r) / (w * w) * 2.4) * pow(max(1.0 - s, 0.0), 2.2);
            float inner = exp(-(r * r) / (0.34 * 0.34)) * exp(-s * 4.2);
            // standing shock diamonds
            float kd = s * lr / (2.35 + 0.5 * s * lr * 0.1);
            float cell = abs(fract(kd - 0.18) - 0.5) * 2.0;
            float diamond = smoothstep(0.55, 0.0, cell + r * 0.85) * exp(-s * 3.6) * step(0.06, s);
            vec3 outer = mix(vec3(0.10, 0.24, 1.0), vec3(0.28, 0.12, 0.75), s);
            vec3 col = outer * body * (0.35 + 1.1 * turb2) * 0.75
                     + vec3(0.55, 0.75, 1.0) * inner * 3.0
                     + vec3(0.85, 0.92, 1.0) * diamond * 8.0;
            acc += col * ds * thr * thr * (0.7 + 0.6 * turb);
          }
          o = vec4(acc * 1.5, 0.0);
        }`;
      const mat = makeMaterial(fxBlend({ uniforms: fxUniforms(), vertexShader: vert, fragmentShader: frag, side: THREE.BackSide }));
      const mesh = new THREE.InstancedMesh(g, mat, capacity);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.userData.attr = attr;
      mesh.userData.layer = distort ? LAYER_DISTORT : LAYER_FWD;
      mesh.userData.order = 10;
      return mesh;
    };
    this.mesh = make(false);
    this.haze = make(true);
    this.haze.material.blending = THREE.AdditiveBlending;
    this.haze.material.blending = THREE.CustomBlending;
    this.haze.material.blendDst = THREE.OneFactor;
    this.n = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = V3();
  }
  reset() { this.n = 0; }
  // pos: sector metres, dir: unit exhaust direction, radius: nozzle radius
  add(pos, dir, radius, length, throttle, seed = 0, kind = 0) {
    if (this.n >= this.capacity || throttle <= 0.003) return;
    const i = this.n++;
    this._q.setFromUnitVectors(V3(-1, 0, 0), dir);
    this._s.set(length, radius * 2, radius * 2);
    this._m.compose(pos, this._q, this._s);
    for (const m of [this.mesh, this.haze]) {
      m.setMatrixAt(i, this._m);
      m.userData.attr.array.set([throttle, seed, length / radius, kind], i * 4);
    }
  }
  commit() {
    for (const m of [this.mesh, this.haze]) {
      m.count = this.n;
      m.instanceMatrix.needsUpdate = true;
      m.userData.attr.needsUpdate = true;
      m.visible = this.n > 0;
    }
  }
}
