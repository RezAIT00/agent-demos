// ---------------------------------------------------------------------------
// sky.js — the deep sky: a ~70k star field with a real magnitude / colour
// temperature distribution, plus a baked cube map holding the galactic band
// (with dust lanes) and one faint raymarched nebula.
// ---------------------------------------------------------------------------
const GAL_N = new THREE.Vector3(0.45, 0.75, 0.48).normalize();
const GAL_C = (() => {
  const c = new THREE.Vector3(-0.85, 0.53, -0.03);
  c.addScaledVector(GAL_N, -c.dot(GAL_N)).normalize();
  return c;
})();
const NEBULA_DIR = new THREE.Vector3(-0.62, 0.53, -0.58).normalize();

const GLSL_CUBEFACE = /* glsl */ `
vec3 faceDir(int face, vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  if (face == 0) return normalize(vec3(1.0, -c.y, -c.x));
  if (face == 1) return normalize(vec3(-1.0, -c.y, c.x));
  if (face == 2) return normalize(vec3(c.x, 1.0, c.y));
  if (face == 3) return normalize(vec3(c.x, -1.0, -c.y));
  if (face == 4) return normalize(vec3(c.x, -c.y, 1.0));
  return normalize(vec3(-c.x, -c.y, -1.0));
}`;

function bakeSkyCube(size) {
  const rt = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
  });
  const pass = makePass(/* glsl */ `
    ${GLSL_COMMON}
    ${GLSL_SNOISE}
    ${GLSL_CUBEFACE}
    in vec2 vUv;
    uniform int uFace;
    uniform vec3 uGalN, uGalC, uNeb;
    layout(location = 0) out vec4 o;

    float fbmS(vec3 p, int oct) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        s += a * snoise(p);
        p = p * 2.07 + vec3(1.7, 9.2, 3.1);
        a *= 0.52;
      }
      return s;
    }

    vec3 galaxy(vec3 d) {
      float b = dot(d, uGalN);
      vec3 inPlane = normalize(d - uGalN * b);
      float lonc = acos(clamp(dot(inPlane, uGalC), -1.0, 1.0));
      float bulge = exp(-lonc * lonc / 0.55);
      float w = 0.10 + 0.12 * bulge;
      float warp = fbmS(d * 3.0, 4) * 0.07;
      float bw = b + warp;
      float band = exp(-bw * bw / (w * w)) * (0.35 + 0.8 * exp(-lonc * lonc / 1.4));
      float halo = exp(-bw * bw / 0.09) * 0.12;
      float clump = fbmS(d * 7.0 + 3.0, 5);
      float cloud = sat(0.75 + 1.4 * clump);
      float fine = fbmS(d * 31.0, 4);
      band *= cloud * (1.0 + 0.55 * fine);

      // dust lanes: fractal absorbing filaments stretched along the plane
      vec3 flat_ = d - uGalN * b * -1.6;
      vec3 q = flat_ * 7.0 + vec3(fbmS(d * 9.0, 4), fbmS(d * 9.0 + 5.0, 4), fbmS(d * 9.0 + 9.0, 4)) * 0.45;
      float dn = fbmS(q, 7) + 0.35 * fbmS(q * 4.3 + 3.0, 5);
      float lane = smoothstep(0.02, 0.55, dn) * exp(-pow((bw - 0.016 * fine) / (0.048 + 0.03 * bulge), 2.0));
      float dn2 = fbmS(q * 2.6 + 2.0, 6);
      lane = sat(lane * 0.95 + 0.45 * smoothstep(0.18, 0.62, dn2) * exp(-bw * bw / 0.014));

      vec3 cold = vec3(0.55, 0.64, 0.86);
      vec3 warm = vec3(1.0, 0.82, 0.60);
      vec3 col = mix(cold, warm, sat(bulge * 1.2 + fine * 0.3)) * (band + halo);
      vec3 absorb = exp(-lane * vec3(2.0, 2.6, 3.4));
      col *= absorb;
      // faint emission knots (star forming regions)
      float knot = smoothstep(0.32, 0.65, fbmS(d * 19.0 + 11.0, 4)) * exp(-bw * bw / 0.004);
      col += vec3(0.55, 0.16, 0.2) * knot * 0.35 * absorb;
      return col * 0.0105;
    }

    float nebDensity(vec3 p) {
      vec3 w = vec3(fbmS(p * 1.6, 4), fbmS(p * 1.6 + 4.1, 4), fbmS(p * 1.6 + 8.3, 4));
      vec3 q = p + w * 0.75;
      float shape = 1.0 - length(q * vec3(0.85, 1.35, 1.0));
      float n = fbmS(q * 3.4, 6);
      float fil = 1.0 - abs(fbmS(q * 5.0 + w * 1.5, 5)) * 2.2;
      return sat(shape * 1.1 + n * 0.9 - 0.18) * sat(0.25 + 0.9 * fil * fil);
    }

    vec4 nebula(vec3 d) {
      float cosA = dot(d, uNeb);
      if (cosA < 0.8) return vec4(0.0, 0.0, 0.0, 1.0);
      // march a slab of a distant cloud located 4 units away
      vec3 col = vec3(0.0);
      float T = 1.0;
      vec3 ro = -uNeb * 4.0;
      float jit = hash13(d * 917.0);
      for (int i = 0; i < 48; i++) {
        float t = 2.7 + (float(i) + jit) * (2.6 / 48.0);
        vec3 p = ro + d * t;
        mat3 B = basisFromN(uNeb);
        vec3 lp = vec3(dot(p, B[0]) / 1.35, dot(p, B[1]) / 0.95, dot(p, B[2]) / 0.9);
        if (dot(lp, lp) > 2.2) continue;
        float rho = nebDensity(lp);
        if (rho <= 0.001) continue;
        float dustN = fbmS(lp * 4.7 + 21.0, 5);
        float dust = smoothstep(0.02, 0.38, dustN) * rho;
        float hue = fbmS(lp * 1.3 + 2.0, 3);
        vec3 em = mix(vec3(0.42, 0.17, 0.15), vec3(0.12, 0.27, 0.33), sat(0.5 + hue * 1.8));
        // a few hot stars lighting the cavity
        float core = exp(-dot(lp - vec3(0.18, 0.06, 0.0), lp - vec3(0.18, 0.06, 0.0)) * 7.0);
        em += vec3(0.45, 0.55, 0.75) * core * 1.4;
        col += T * em * rho * 0.055;
        T *= exp(-(dust * 5.0 + rho * 0.45) * (2.6 / 48.0) * 2.4);
      }
      float fade = smoothstep(0.8, 0.9, cosA);
      return vec4(col * 0.045 * fade, mix(1.0, T, fade));
    }

    void main() {
      vec3 d = faceDir(uFace, vUv);
      vec3 col = galaxy(d);
      vec4 neb = nebula(d);
      col = col * neb.a + neb.rgb;
      // unresolved stars along the band (granularity)
      float b = dot(d, uGalN);
      vec3 cell = floor(d * 640.0);
      float h = hash13(cell);
      if (h > 0.986) {
        float s = pow(hash13(cell + 7.0), 8.0);
        col += mix(vec3(1.0, 0.8, 0.65), vec3(0.7, 0.8, 1.0), hash13(cell + 3.0)) * s * 0.028 * exp(-b * b / 0.03) * neb.a;
      }
      o = vec4(col, 1.0);
    }`, {
    uFace: { value: 0 }, uGalN: { value: GAL_N }, uGalC: { value: GAL_C }, uNeb: { value: NEBULA_DIR },
  });
  for (let f = 0; f < 6; f++) {
    pass.u.uFace.value = f;
    renderTiled(pass, rt, 4, 4, f);
  }
  renderer.setRenderTarget(null);
  return rt.texture;
}

// ---------------------------------------------------------------------------
// Point stars
// ---------------------------------------------------------------------------
function makeStars(count) {
  const rng = makeRng(0x57a25);
  const dirs = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const mMin = -1.2, mMax = 8.6;
  const k = 0.48;
  const a = Math.pow(10, k * mMin), b = Math.pow(10, k * mMax);
  const bb = (T) => {
    const t = T / 100;
    let r, g, bl;
    if (t <= 66) {
      r = 1;
      g = clamp(0.39008158 * Math.log(t) - 0.63184144);
      bl = t <= 19 ? 0 : clamp(0.54320679 * Math.log(t - 10) - 1.19625409);
    } else {
      r = clamp(1.29293618 * Math.pow(t - 60, -0.1332047592));
      g = clamp(1.12989086 * Math.pow(t - 60, -0.0755148492));
      bl = 1;
    }
    const c = [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(bl, 2.2)];
    const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return c.map((v) => v / l);
  };
  const T1 = V3().crossVectors(GAL_N, GAL_C).normalize();
  for (let i = 0; i < count; i++) {
    let d;
    if (rng.f() < 0.42) {
      const lon = rng.chance(0.5) ? rng.gauss() * 1.1 : rng.f() * TAU;
      const lat = rng.gauss() * 0.13;
      d = V3()
        .addScaledVector(GAL_C, Math.cos(lon) * Math.cos(lat))
        .addScaledVector(T1, Math.sin(lon) * Math.cos(lat))
        .addScaledVector(GAL_N, Math.sin(lat));
    } else d = rng.sphere();
    d.normalize();
    const m = Math.log10(a + rng.f() * (b - a)) / k;
    // effective temperatures: mostly K/M dwarfs and F/G, rare hot blue giants
    const u = rng.f();
    let T;
    if (u < 0.30) T = rng.range(2900, 3900);
    else if (u < 0.55) T = rng.range(3900, 5200);
    else if (u < 0.76) T = rng.range(5200, 6600);
    else if (u < 0.91) T = rng.range(6600, 9800);
    else if (u < 0.985) T = rng.range(9800, 18000);
    else T = rng.range(18000, 34000);
    if (m < 1.5 && rng.chance(0.4)) T = rng.range(9000, 24000);
    const c = bb(T);
    // flux relative to magnitude 0, mildly compressed so the faint end survives tone mapping
    const flux = 5.0 * Math.pow(Math.pow(10, -0.4 * m), 0.82);
    dirs.set([d.x, d.y, d.z], i * 3);
    cols.set([c[0] * flux, c[1] * flux, c[2] * flux], i * 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dirs, 3));
  g.setAttribute('aCol', new THREE.InstancedBufferAttribute(cols, 3));
  g.instanceCount = count;
  const mat = makeMaterial({
    uniforms: {
      uRight: { value: V3() }, uUp: { value: V3() }, uFwd: { value: V3() },
      uProj: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2(1, 1) },
      uPxScale: { value: 1 }, uCamKm: { value: V3() }, uMoon: { value: new THREE.Vector4() },
      uPlanetR: { value: 1 }, uOblate: { value: 1 }, uSunDir: { value: V3(1, 0, 0) }, uGain: { value: 1 },
      uRingTex: { value: null }, uRingRange: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      in vec3 aDir, aCol;
      uniform vec3 uRight, uUp, uFwd, uCamKm, uSunDir;
      uniform vec4 uProj, uMoon;
      uniform vec2 uRes, uRingRange;
      uniform float uPxScale, uPlanetR, uOblate, uGain;
      uniform sampler2D uRingTex;
      out vec2 vOff;
      out vec3 vCol;
      float hitSphere(vec3 ro, vec3 rd, float r) {
        float b = dot(ro, rd), c = dot(ro, ro) - r * r, h = b * b - c;
        if (h < 0.0) return -1.0;
        return -b - sqrt(h);
      }
      void main() {
        vec3 d = aDir;
        float z = dot(d, uFwd);
        vec2 ndc = vec2(dot(d, uRight) / max(z, 1e-3) / uProj.x - uProj.z,
                        dot(d, uUp) / max(z, 1e-3) / uProj.y - uProj.w);
        vec3 col = aCol * uGain;
        vec3 sc = vec3(1.0, 1.0 / uOblate, 1.0);
        vec3 ro = uCamKm * sc, rd = normalize(d * sc);
        float vis = 1.0;
        if (hitSphere(ro, rd, uPlanetR * 1.006) > 0.0) vis = 0.0;
        if (hitSphere(uCamKm - uMoon.xyz, d, uMoon.w) > 0.0) vis = 0.0;
        if (abs(d.y) > 1e-5) {
          float t = -uCamKm.y / d.y;
          if (t > 0.0) {
            vec3 p = uCamKm + d * t;
            float r = length(p.xz) / uPlanetR;
            float u = (r - uRingRange.x) / (uRingRange.y - uRingRange.x);
            if (u > 0.0 && u < 1.0) vis *= exp(-textureLod(uRingTex, vec2(u, 0.5), 3.0).a / max(abs(d.y), 0.03));
          }
        }
        col *= vis;
        float rad = 2.4 * uPxScale;
        vOff = position.xy * rad / uPxScale;
        vCol = col;
        gl_Position = vec4(ndc + position.xy * rad * 2.0 / uRes, 0.0, 1.0);
        if (z < 0.05 || vis <= 0.001 || abs(ndc.x) > 1.1 || abs(ndc.y) > 1.15) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec2 vOff;
      in vec3 vCol;
      layout(location = 0) out vec4 o;
      void main() {
        const float s2 = 0.42; // PSF sigma^2 in output pixels
        float r2 = dot(vOff, vOff);
        float w = exp(-r2 / (2.0 * s2)) / (6.2831853 * s2);
        o = vec4(vCol * w, 1.0);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false, transparent: true,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  return { mesh, mat, u: mat.uniforms };
}
