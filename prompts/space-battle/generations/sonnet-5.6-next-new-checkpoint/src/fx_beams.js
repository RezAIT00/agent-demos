// ---------------------------------------------------------------------------
// fx_beams.js — lance beams and the Lightfall beam: analytic closest-approach
// integration between the view ray and the beam axis (white-hot core, coloured
// corona, crawling filaments), plus jagged plasma arcs built from segments.
// ---------------------------------------------------------------------------
class BeamPool {
  constructor(engine, count = 40) {
    this.beams = [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < count; i++) {
      const mat = makeMaterial(fxBlend({
        uniforms: fxUniforms({
          uA: { value: V3() }, uB: { value: V3() }, uRadius: { value: 1 }, uGain: { value: 1 }, uSeed: { value: 0 },
          uCore: { value: V3(10, 11, 13) }, uInner: { value: V3(0.25, 1.5, 2.4) }, uOuter: { value: V3(0.55, 0.2, 1.5) }, uBig: { value: 0 }, uCoreW: { value: 0.55 },
        }),
        vertexShader: /* glsl */ `
          uniform vec3 uA, uB;
          uniform float uRadius, uPixAng;
          out vec3 vP;
          flat out vec3 vA, vB;
          void main() {
            vec3 a = (viewMatrix * vec4(uA, 1.0)).xyz, b = (viewMatrix * vec4(uB, 1.0)).xyz;
            vA = a; vB = b;
            // clip the axis to the front of the camera before expanding it
            vec3 ca = a, cb = b;
            float nz = -2.0;
            if (ca.z > nz && cb.z <= nz) ca = mix(cb, ca, (nz - cb.z) / (ca.z - cb.z));
            if (cb.z > nz && ca.z <= nz) cb = mix(ca, cb, (nz - ca.z) / (cb.z - ca.z));
            vec3 end = position.x < 0.0 ? ca : cb;
            vec3 dir = normalize(cb - ca);
            vec3 side = cross(dir, end);
            float sl = length(side);
            side = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
            float w = max(uRadius * 12.0, -end.z * uPixAng * 10.0);
            vec3 vp = end + dir * position.x * w + side * position.y * w;
            vP = vp;
            gl_Position = projectionMatrix * vec4(vp, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${GLSL_COMMON}
          ${GLSL_NOISE_TEX}
          ${GLSL_FX_DEPTH}
          uniform float uRadius, uGain, uSeed, uTime, uPixAng, uBig, uCoreW;
          uniform vec3 uCore, uInner, uOuter;
          in vec3 vP;
          flat in vec3 vA, vB;
          layout(location = 0) out vec4 o;
          void main() {
            vec3 rd = normalize(vP);
            vec3 u = vB - vA;
            float A = dot(u, u), B = dot(u, rd), D = dot(u, vA), E = dot(rd, vA);
            float den = A - B * B;
            float s = den > 1e-6 * A ? clamp((B * E - D) / den, 0.0, 1.0) : 0.0;
            vec3 q = vA + u * s;
            float tr = max(dot(q, rd), 0.1);
            vec3 off = rd * tr - q;
            float dist = length(off);
            float len = sqrt(A);
            vec3 axis = u / max(len, 1e-3);
            float sm = s * len;
            float rc = uRadius;
            float rcA = max(rc, tr * uPixAng * 1.2);
            float thin = rc / rcA;
            // frame around the axis for filament angle
            vec3 e1 = normalize(cross(axis, vec3(0.013, 0.97, 0.23)));
            vec3 e2 = cross(axis, e1);
            float ang = atan(dot(off, e2), dot(off, e1));
            float x = dist / rcA;
            float n1 = texture(uNoise3, vec3(sm / (rc * 38.0) - uTime * 7.0, cos(ang) * 0.34 + x * 0.07, sin(ang) * 0.34 + uSeed)).r;
            // warp the filament coordinate by two unrelated scales so it never visibly repeats
            float warp = texture(uNoise3, vec3(sm / (rc * 97.0) - uTime * 2.3, uSeed * 5.0, 0.21)).r + 0.6 * texture(uNoise3, vec3(sm / (rc * 41.3) + uTime * 3.1, 0.67, uSeed)).r;
            float n2 = texture(uNoise3, vec3(sm / (rc * 31.0) - uTime * 9.0 + warp * 1.9, cos(ang) * 0.8 - x * 0.11, sin(ang) * 0.8 + uSeed * 3.0)).a;
            float fil = pow(sat(1.0 - abs(n2 - 0.5) * 9.0), 2.0) * exp(-pow((x - 1.7 - (n1 - 0.5) * 2.2) / 0.9, 2.0));
            fil *= pow(uCoreW / 0.55, 1.5) * smoothstep(0.42, 0.72, texture(uNoise3, vec3(sm / (rc * 63.0) - uTime * 4.7, uSeed * 7.0, 0.43)).r + 0.04);
            float flick = 0.82 + 0.36 * texture(uNoise3, vec3(sm / (rc * 90.0) - uTime * 4.0, uTime * 3.0, uSeed)).r;
            float wob = 1.0 + (n1 - 0.5) * 0.55;
            float core = exp(-pow(x / (uCoreW * wob), 2.0));
            float inner = exp(-pow(x / (1.55 * wob), 2.0));
            float halo = 0.9 / (1.0 + x * x * 0.55) * exp(-x / 6.0);
            float sinv = sqrt(max(0.03, 1.0 - pow(dot(axis, rd), 2.0)));
            float path = min(1.0 / sinv, 3.5);
            vec3 col = uCore * core + uInner * (inner * 0.85 + fil * 1.5) + uOuter * (halo * 0.28 + fil * 0.35);
            if (uBig > 0.5) {
              // helical strands wound around the doomsday beam
              float h1 = exp(-pow((x - 2.1 - 0.7 * sin(sm / (rc * 3.4) - uTime * 38.0 + ang * 2.0)) / 0.16, 2.0));
              float h2 = exp(-pow((x - 2.8 - 0.8 * sin(sm / (rc * 5.1) - uTime * 27.0 - ang * 3.0 + 2.0)) / 0.22, 2.0));
              col += uInner * (h1 * 0.9 + h2 * 0.5) * (0.4 + n1);
            }
            float capFade = smoothstep(0.0, 0.004, s) * 0.3 + 0.7;
            float occ = fxSoft(-(rd * tr).z, rc * 2.0);
            float edge = 1.0 - smoothstep(8.0, 11.5, x);
            o = vec4(col * flick * path * uGain * occ * edge * capFade * mix(thin, 1.0, 0.35), 0.0);
          }`,
      }));
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 14;
      engine.scene.add(m);
      m.layers.set(LAYER_FWD);
      this.beams.push(m);
    }
    this.n = 0;
  }
  reset() {
    this.n = 0;
    for (const b of this.beams) b.visible = false;
  }
  add(a, b, camPos, radius, gain, seed = 0, big = false, colors = null, coreW = 0.55) {
    if (this.n >= this.beams.length || gain <= 1e-4) return;
    const m = this.beams[this.n++];
    m.visible = true;
    const u = m.material.uniforms;
    u.uA.value.copy(a).sub(camPos);
    u.uB.value.copy(b).sub(camPos);
    u.uRadius.value = radius;
    u.uGain.value = gain;
    u.uSeed.value = seed;
    u.uBig.value = big ? 1 : 0;
    u.uCoreW.value = coreW;
    const c = colors || { core: [10, 11, 13], inner: [0.25, 1.5, 2.4], outer: [0.55, 0.2, 1.5] };
    u.uCore.value.set(...c.core);
    u.uInner.value.set(...c.inner);
    u.uOuter.value.set(...c.outer);
  }
}

// midpoint-displaced lightning between a and b, appended to a GlowBatch
function addArc(batch, a, b, rng, jag, depth, radius, col, intensity, branch = 0.25) {
  const d = a.distanceTo(b);
  if (depth <= 0) {
    batch.add(a, b, radius, col, intensity, 0, radius * 2);
    return;
  }
  const mid = a.clone().add(b).multiplyScalar(0.5).addScaledVector(rng.sphere(), d * jag);
  addArc(batch, a, mid, rng, jag, depth - 1, radius, col, intensity, branch);
  addArc(batch, mid, b, rng, jag, depth - 1, radius, col, intensity, branch);
  if (rng.f() < branch && depth > 1) {
    const end = mid.clone().add(b.clone().sub(a).multiplyScalar(0.3)).addScaledVector(rng.sphere(), d * 0.35);
    addArc(batch, mid, end, rng, jag * 1.3, depth - 2, radius * 0.6, col, intensity * 0.5, 0);
  }
}
