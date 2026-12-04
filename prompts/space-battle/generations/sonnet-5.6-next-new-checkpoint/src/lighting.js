// ---------------------------------------------------------------------------
// lighting.js — sun shadow cascades, screen-space AO, and the deferred
// lighting pass (GGX + clearcoat + thin film, planetshine, environment
// reflections, up to MAX_LIGHTS battle lights, contact shadows, haze and
// gravitational lensing of the background).
// ---------------------------------------------------------------------------
const MAX_LIGHTS = 64;
const MAX_LENS = 10;

class ShadowCascades {
  constructor(size) {
    this.size = size;
    this.targets = [];
    this.cams = [];
    this.matrices = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
    this.texel = [1, 1, 1];
    this.range = [1, 1, 1];
    for (let i = 0; i < 3; i++) {
      const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, type: THREE.UnsignedByteType });
      const dt = new THREE.DepthTexture(size, size, THREE.FloatType);
      dt.compareFunction = THREE.LessEqualCompare;
      dt.minFilter = dt.magFilter = THREE.LinearFilter;
      rt.depthTexture = dt;
      this.targets.push(rt);
      const cam = new THREE.Camera();
      cam.matrixAutoUpdate = false;
      cam.matrixWorldAutoUpdate = false;
      this.cams.push(cam);
    }
    const z = SUN_DIR.clone();
    const x = V3().crossVectors(V3(0, 1, 0), z).normalize();
    const y = V3().crossVectors(z, x);
    this.basis = { x, y, z };
  }

  // spheres: [{c: Vector3 (sector metres), r}], camPos: sector metres
  setup(spheres, camPos) {
    const { x, y, z } = this.basis;
    for (let i = 0; i < 3; i++) {
      const s = spheres[i];
      const r = s.r;
      const texel = (2 * r) / this.size;
      // snap the centre to the texel grid so shadows do not crawl
      const cx = Math.round(s.c.dot(x) / texel) * texel, cy = Math.round(s.c.dot(y) / texel) * texel, cz = s.c.dot(z);
      const c = V3().addScaledVector(x, cx).addScaledVector(y, cy).addScaledVector(z, cz).sub(camPos);
      const dr = Math.max(r * 2.5, s.depth || 1500);
      const cam = this.cams[i];
      cam.matrixWorld.makeBasis(x, y, z).setPosition(c);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.projectionMatrix.set(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / (2 * dr), 0.5, 0, 0, 0, 1);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      this.matrices[i].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.texel[i] = texel;
      this.range[i] = 2 * dr;
    }
  }

  render(scene, casters) {
    for (const m of casters) {
      m.userData.gmat = m.material;
      m.material = m.material.userData.depth || m.material;
    }
    for (let i = 0; i < 3; i++) {
      renderer.setRenderTarget(this.targets[i]);
      renderer.state.buffers.depth.setClear(1);
      renderer.clear(true, true, false);
      renderer.render(scene, this.cams[i]);
    }
    for (const m of casters) m.material = m.userData.gmat;
  }

  dispose() {
    this.targets.forEach((t) => t.dispose());
  }
}

function makeAOPass() {
  return makePass(/* glsl */ `
    ${GLSL_COMMON}
    in vec2 vUv;
    uniform sampler2D uNormal, uDepth;
    uniform vec3 uRight, uUp, uFwd;
    uniform vec4 uProj;
    uniform vec2 uTexel;
    uniform float uSample, uSteps;
    layout(location = 0) out vec4 o;
    vec3 viewPos(vec2 uv, float z) {
      vec2 ndc = uv * 2.0 - 1.0;
      return vec3((ndc.x + uProj.z) * uProj.x, (ndc.y + uProj.w) * uProj.y, 1.0) * z;
    }
    void main() {
      float z = texture(uDepth, vUv).r;
      if (z <= 0.0) { o = vec4(1.0); return; }
      vec3 P = viewPos(vUv, z);
      vec3 Nw = normalize(texture(uNormal, vUv).xyz);
      vec3 N = vec3(dot(Nw, uRight), dot(Nw, uUp), dot(Nw, uFwd));
      vec3 V = -normalize(P);
      // world-space radius that scales with distance (crevices at every scale)
      float R = clamp(z * 0.022, 0.12, 22.0);
      float pxR = clamp(R / (z * uProj.y) * 0.5 / uTexel.y, 3.0, 160.0);
      float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSample * 0.618);
      float noise2 = fract(noise * 13.37 + 0.31);
      float occ = 0.0;
      const int DIRS = 6;
      int STEPS = int(uSteps);
      for (int d = 0; d < DIRS; d++) {
        float a = (float(d) + noise) / float(DIRS) * 6.2831853;
        vec2 dir = vec2(cos(a), sin(a));
        float best = 0.0;
        for (int s = 0; s < 6; s++) {
          if (s >= STEPS) break;
          float t = (float(s) + 0.35 + noise2 * 0.65) / float(STEPS);
          t = t * t;
          vec2 uv = vUv + dir * (t * pxR + 1.0) * uTexel;
          float sz = texture(uDepth, uv).r;
          if (sz <= 0.0) continue;
          vec3 S = viewPos(uv, sz) - P;
          float d2 = dot(S, S);
          float h = dot(S, N) / sqrt(d2 + 1e-6) - 0.08;
          float fall = sat(1.0 - d2 / (R * R * 1.6));
          best = max(best, h * fall);
        }
        occ += best;
      }
      float ao = sat(1.0 - occ / float(DIRS) * 1.35);
      o = vec4(ao, z, 0.0, 1.0);
    }`, {
    uNormal: { value: null }, uDepth: { value: null }, uRight: { value: V3() }, uUp: { value: V3() }, uFwd: { value: V3() },
    uProj: { value: new THREE.Vector4() }, uTexel: { value: new THREE.Vector2() }, uSample: { value: 0 }, uSteps: { value: 5 },
  });
}

function makeAOBlur() {
  return makePass(/* glsl */ `
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uDir;
    layout(location = 0) out vec4 o;
    void main() {
      vec2 c = texture(uTex, vUv).rg;
      float acc = c.r, w = 1.0;
      for (int i = -4; i <= 4; i++) {
        if (i == 0) continue;
        vec2 s = texture(uTex, vUv + uDir * float(i)).rg;
        float k = exp(-float(i * i) / 10.0) * exp(-abs(s.g - c.g) / max(c.g * 0.006, 0.05));
        acc += s.r * k;
        w += k;
      }
      o = vec4(acc / w, c.g, 0.0, 1.0);
    }`, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
}

function makeLightingPass() {
  const lights = () => {
    const a = [];
    for (let i = 0; i < MAX_LIGHTS; i++) a.push(new THREE.Vector4());
    return a;
  };
  const lens = [];
  for (let i = 0; i < MAX_LENS; i++) lens.push(new THREE.Vector4());
  return makePass(/* glsl */ `
    ${GLSL_COMMON}
    ${GLSL_RINGHAZE}
    precision highp sampler2DShadow;
    in vec2 vUv;
    uniform sampler2D uGA, uGB, uGC, uGD, uBg, uAO;
    uniform samplerCube uEnv;
    uniform sampler2DShadow uShadow0, uShadow1, uShadow2;
    uniform mat4 uShadowM0, uShadowM1, uShadowM2;
    uniform vec3 uTexelW, uRangeW;
    uniform vec3 uShadowShift;
    uniform vec3 uRight, uUp, uFwd;
    uniform vec4 uProj;
    uniform vec3 uSunDir, uSunCol, uPlanetDir, uPlanetCol, uRingCol, uCamKm, uAmbient;
    uniform float uPlanetSin, uHaze, uSample, uContact, uTime, uAspect;
    uniform int uNumLights;
    uniform vec4 uLightA[${MAX_LIGHTS}];  // xyz position, w source size
    uniform vec4 uLightB[${MAX_LIGHTS}];  // xyz segment end, w range
    uniform vec4 uLightC[${MAX_LIGHTS}];  // rgb intensity, w = 1 if segment
    uniform vec4 uLens[${MAX_LENS}];      // xy uv, z Einstein radius, w type
    uniform int uNumLens;
    layout(location = 0) out vec4 o;

    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

    float D_ggx(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-9); }
    float V_smith(float NoV, float NoL, float a) {
      float a2 = a * a;
      float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
      float gvl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
      return 0.5 / max(gv + gvl, 1e-5);
    }
    vec3 F_schlick(float u, vec3 f0) { return f0 + (1.0 - f0) * pow(1.0 - u, 5.0); }

    vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 diffC, vec3 F0, float a, float cc) {
      float NoL = max(dot(N, L), 0.0);
      if (NoL <= 0.0) return vec3(0.0);
      vec3 H = normalize(V + L);
      float NoV = max(dot(N, V), 1e-3);
      float NoH = max(dot(N, H), 0.0);
      float LoH = max(dot(L, H), 0.0);
      vec3 F = F_schlick(LoH, F0);
      vec3 spec = D_ggx(NoH, a) * V_smith(NoV, NoL, a) * F;
      vec3 col = diffC / PI * (1.0 - F) + spec;
      if (cc > 0.0) {
        float Fc = (0.04 + 0.96 * pow(1.0 - LoH, 5.0)) * cc;
        col = col * (1.0 - Fc) + vec3(D_ggx(NoH, 0.012) * V_smith(NoV, NoL, 0.012) * Fc);
      }
      return col * NoL;
    }

    float sampleCascade(sampler2DShadow map, vec3 sc, float bias, float spread, float rot) {
      float s = 0.0;
      vec2 ts = vec2(1.0) / vec2(textureSize(map, 0));
      for (int i = 0; i < 12; i++) {
        float r = sqrt((float(i) + 0.5) / 12.0);
        float a = float(i) * 2.39996 + rot;
        s += texture(map, vec3(sc.xy + vec2(cos(a), sin(a)) * r * spread * ts, sc.z - bias));
      }
      return s / 12.0;
    }

    float sunShadow(vec3 P, vec3 Ng, float rot) {
      vec3 Ps = P + uShadowShift;
      float ndl = sat(dot(Ng, uSunDir));
      float off = 1.0 + 1.6 * (1.0 - ndl);
      vec4 s0 = uShadowM0 * vec4(Ps + Ng * uTexelW.x * off, 1.0);
      vec3 c0 = vec3(s0.xy * 0.5 + 0.5, s0.z);
      if (all(greaterThan(c0.xy, vec2(0.01))) && all(lessThan(c0.xy, vec2(0.99))) && c0.z < 1.0)
        return sampleCascade(uShadow0, c0, uTexelW.x * 0.6 / uRangeW.x, 1.8, rot);
      vec4 s1 = uShadowM1 * vec4(Ps + Ng * uTexelW.y * off, 1.0);
      vec3 c1 = vec3(s1.xy * 0.5 + 0.5, s1.z);
      if (all(greaterThan(c1.xy, vec2(0.01))) && all(lessThan(c1.xy, vec2(0.99))) && c1.z < 1.0)
        return sampleCascade(uShadow1, c1, uTexelW.y * 0.7 / uRangeW.y, 1.5, rot);
      vec4 s2 = uShadowM2 * vec4(Ps + Ng * uTexelW.z * off, 1.0);
      vec3 c2 = vec3(s2.xy * 0.5 + 0.5, s2.z);
      if (all(greaterThan(c2.xy, vec2(0.005))) && all(lessThan(c2.xy, vec2(0.995))) && c2.z < 1.0)
        return sampleCascade(uShadow2, c2, uTexelW.z * 0.8 / uRangeW.z, 1.2, rot);
      return 1.0;
    }

    // short screen-space march toward the star: greeble contact shadows
    float contactShadow(vec3 P, float z, float jit) {
      float len = clamp(z * 0.012, 0.15, 14.0);
      vec3 Lv = vec3(dot(uSunDir, uRight), dot(uSunDir, uUp), dot(uSunDir, uFwd));
      vec3 Pv = vec3(dot(P, uRight), dot(P, uUp), dot(P, uFwd));
      for (int i = 0; i < 14; i++) {
        float t = (float(i) + jit) / 14.0;
        vec3 q = Pv + Lv * (len * t + z * 0.0007);
        if (q.z <= 0.1) break;
        vec2 uv = vec2(q.x / q.z / uProj.x - uProj.z, q.y / q.z / uProj.y - uProj.w) * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float sz = texture(uGD, uv).x;
        if (sz <= 0.0) continue;
        float diff = q.z - sz;
        if (diff > z * 0.0006 && diff < len * 0.9) return mix(0.12, 1.0, t * t);
      }
      return 1.0;
    }

    vec3 lensedBg(vec2 uv) {
      if (uNumLens == 0) return texture(uBg, uv).rgb;
      vec3 col = vec3(0.0);
      for (int ch = 0; ch < 3; ch++) {
        float cm = 1.0 + (float(ch) - 1.0) * 0.016;
        vec2 p = uv;
        for (int i = 0; i < ${MAX_LENS}; i++) {
          if (i >= uNumLens) break;
          vec4 L = uLens[i];
          vec2 d = (uv - L.xy) * vec2(uAspect, 1.0);
          float r = length(d);
          if (L.w < 0.5) {
            // point-mass lens: source = theta - thetaE^2 / theta
            float te = L.z * cm;
            float fall = exp(-pow(r / (L.z * 7.0 + 1e-4), 2.0));
            vec2 off = -d * (te * te / max(r * r, te * te * 0.06)) * fall;
            p += off / vec2(uAspect, 1.0);
          } else {
            // gravitic drive: soft concentric ripples
            float R = L.z;
            if (r < R) {
              float x = r / R;
              float env = (1.0 - x) * (1.0 - x) * smoothstep(0.0, 0.12, x);
              float rip = sin(x * 26.0 - uTime * 11.0 + float(i)) * env * R * 0.045 * (L.w - 1.0) * cm;
              float pinch = -env * R * 0.16 * (L.w - 1.0) * cm;
              p += normalize(d + 1e-6) * (rip + pinch) / vec2(uAspect, 1.0);
            }
          }
        }
        col[ch] = texture(uBg, clamp(p, vec2(0.001), vec2(0.999)))[ch];
      }
      return col;
    }

    void main() {
      vec4 gd = texture(uGD, vUv);
      vec2 ndc = vUv * 2.0 - 1.0;
      vec3 ray = uFwd + uRight * (ndc.x + uProj.z) * uProj.x + uUp * (ndc.y + uProj.w) * uProj.y;
      if (gd.w < 0.5) { o = vec4(lensedBg(vUv), 1.0); return; }
      float z = gd.x;
      vec3 P = ray * z;
      float dist = length(P);
      vec3 V = -P / dist;
      vec4 ga = texture(uGA, vUv), gb = texture(uGB, vUv), gc = texture(uGC, vUv);
      int cls = int(gd.w + 0.5);
      if (cls == 5) { // lamps: pure emitters
        vec3 c = gc.rgb;
        vec4 hz = ringHaze(uCamKm, -V, dist * 0.001, uSunDir, uHaze);
        o = vec4(c * hz.a + hz.rgb, 1.0);
        return;
      }
      vec3 albedo = ga.rgb;
      float metal = ga.a;
      vec3 N = normalize(gb.xyz);
      float rough = gb.a;
      float matAO = gd.y;
      float cc = gd.z;
      float film = gc.a;
      float a = max(rough * rough, 0.0025);
      float NoV = max(dot(N, V), 1e-3);

      // specular anti-aliasing (Toksvig style, from normal variance)
      vec3 dNx = dFdx(N), dNy = dFdy(N);
      float nvar = min(0.35, 0.5 * (dot(dNx, dNx) + dot(dNy, dNy)));
      a = sqrt(sat(a * a + nvar * 0.45));

      vec3 F0 = mix(vec3(0.04), albedo, metal);
      vec3 diffC = albedo * (1.0 - metal);
      if (film > 0.0) {
        bool weak = film >= 2.0;
        float th = (weak ? film - 2.0 : film) * 1000.0;
        vec3 tf = thinFilm(sqrt(sat(1.0 - (1.0 - NoV * NoV) * 0.9)), th, 1.38, 2.1);
        if (weak) F0 = max(F0, tf * 0.32);
        else {
          F0 = mix(F0, sat(tf * 2.1), 0.82);
          diffC = albedo * (1.0 - metal) * mix(vec3(1.0), sat(1.35 - tf * 2.0), 0.55);
          // nacre has a milky sub-surface interference colour too
          diffC += albedo * tf * 0.55;
        }
      }

      float ssao = texture(uAO, vUv).r;
      float ao = ssao * matAO;
      float jit = fract(ign(gl_FragCoord.xy) + uSample * 0.618034);
      float rot = jit * 6.2831853;

      vec3 col = vec3(0.0);
      // ---- the star ----
      float NoLs = dot(N, uSunDir);
      if (NoLs > 0.0) {
        float sh = sunShadow(P, N, rot);
        if (sh > 0.001 && uContact > 0.5) sh *= contactShadow(P, z, jit);
        col += brdf(N, V, uSunDir, diffC, F0, a, cc) * uSunCol * sh * mix(1.0, ao, 0.25);
      }
      // ---- Kessra as a huge soft source (warm bounce) ----
      float NoP = dot(N, uPlanetDir);
      float wrap = sat((NoP + uPlanetSin) / (1.0 + uPlanetSin));
      col += diffC * uPlanetCol * wrap * wrap * 1.3 * ao;
      float NoD = dot(N, vec3(0.0, -1.0, 0.0));
      col += diffC * uRingCol * sat(NoD * 0.7 + 0.3) * ao;
      col += diffC * uAmbient * ao;

      // ---- environment reflections ----
      vec3 R = reflect(-V, N);
      float maxMip = float(textureSize(uEnv, 0).x);
      maxMip = log2(maxMip);
      vec3 env = textureLod(uEnv, R, rough * maxMip * 0.85).rgb;
      vec3 Fr = max(vec3(1.0 - rough), F0) - F0;
      vec3 Fe = F0 + Fr * pow(1.0 - NoV, 5.0);
      float specAO = sat(pow(NoV + ao, 2.0) - 1.0 + ao);
      col += env * Fe * specAO;
      if (cc > 0.0) col += textureLod(uEnv, R, 1.0).rgb * (0.04 + 0.96 * pow(1.0 - NoV, 5.0)) * cc * specAO;

      // ---- battle lights ----
      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        if (i >= uNumLights) break;
        vec4 A = uLightA[i], B = uLightB[i], C = uLightC[i];
        vec3 Lp = A.xyz;
        if (C.w > 0.5) {
          vec3 ab = B.xyz - A.xyz;
          float t = clamp(dot(P - A.xyz, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
          Lp = A.xyz + ab * t;
        }
        vec3 toL = Lp - P;
        float d2 = dot(toL, toL);
        float range = B.w;
        if (d2 > range * range) continue;
        float d = sqrt(d2);
        vec3 L = toL / max(d, 1e-4);
        float x = d2 / (range * range);
        float win = sat(1.0 - x * x);
        float s2 = A.w * A.w;
        float att = (C.w > 0.5 ? s2 / (s2 * 0.25 + d * A.w) : s2 / (s2 + d2)) * win * win;
        float aL = sqrt(sat(a * a + min(0.5, A.w / max(d, 1e-3)) * 0.3));
        col += brdf(N, V, L, diffC, F0, aL, cc) * C.rgb * att * PI * mix(1.0, ao, 0.4);
      }

      col += gc.rgb;

      vec4 hz = ringHaze(uCamKm, -V, dist * 0.001, uSunDir, uHaze);
      col = col * hz.a + hz.rgb;
      o = vec4(col, 1.0);
    }`, {
    uGA: { value: null }, uGB: { value: null }, uGC: { value: null }, uGD: { value: null }, uBg: { value: null }, uAO: { value: null },
    uEnv: { value: null }, uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null },
    uShadowM0: { value: new THREE.Matrix4() }, uShadowM1: { value: new THREE.Matrix4() }, uShadowM2: { value: new THREE.Matrix4() },
    uTexelW: { value: V3(1, 1, 1) }, uRangeW: { value: V3(1, 1, 1) }, uShadowShift: { value: V3() },
    uRight: { value: V3() }, uUp: { value: V3() }, uFwd: { value: V3() }, uProj: { value: new THREE.Vector4() },
    uSunDir: { value: SUN_DIR.clone() }, uSunCol: { value: V3(1.0, 0.955, 0.9).multiplyScalar(SUN_E) },
    uPlanetDir: { value: V3(0, 0, -1) }, uPlanetCol: { value: V3(0.3, 0.22, 0.15) }, uPlanetSin: { value: 0.57 },
    uRingCol: { value: V3(0.135, 0.113, 0.086) }, uCamKm: { value: V3() }, uAmbient: { value: V3(0.0022, 0.0028, 0.004) },
    uHaze: { value: 0 }, uSample: { value: 0 }, uContact: { value: 1 }, uTime: { value: 0 }, uAspect: { value: 16 / 9 },
    uNumLights: { value: 0 }, uLightA: { value: lights() }, uLightB: { value: lights() }, uLightC: { value: lights() },
    uLens: { value: lens }, uNumLens: { value: 0 },
  });
}

// Collects the battle's lights for the current instant.
class LightList {
  constructor() {
    this.items = [];
  }
  clear() { this.items.length = 0; }
  // positions in sector metres; color is linear rgb intensity (radiance at `size`)
  add(pos, color, intensity, size, range, end = null) {
    if (intensity <= 0.001) return;
    this.items.push({ pos, end, r: color[0] * intensity, g: color[1] * intensity, b: color[2] * intensity, size, range });
  }
  upload(pass, camPos) {
    // keep the lights that matter most to this view
    const items = this.items;
    if (items.length > MAX_LIGHTS) {
      for (const L of items) {
        const d = Math.max(1, L.pos.distanceTo(camPos) - L.range);
        L.score = (Math.max(L.r, L.g, L.b) * L.size * L.size) / (d * d) + L.size * 1e-6;
      }
      items.sort((a, b) => b.score - a.score);
    }
    const n = Math.min(items.length, MAX_LIGHTS);
    const u = pass.u;
    for (let i = 0; i < n; i++) {
      const L = items[i];
      u.uLightA.value[i].set(L.pos.x - camPos.x, L.pos.y - camPos.y, L.pos.z - camPos.z, L.size);
      const e = L.end || L.pos;
      u.uLightB.value[i].set(e.x - camPos.x, e.y - camPos.y, e.z - camPos.z, L.range);
      u.uLightC.value[i].set(L.r, L.g, L.b, L.end ? 1 : 0);
    }
    u.uNumLights.value = n;
  }
}
