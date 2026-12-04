// ---------------------------------------------------------------------------
// fx_special.js — the seed swarm (tens of thousands of drones: murmuration that
// condenses into a kilometres-wide ring lens), gravitic drive rings, and the
// shimmering lens surface. All motion is closed form in time.
// ---------------------------------------------------------------------------
const GLSL_SWARM_MOTION = /* glsl */ `
in vec4 aSlot;   // xyz slot in ring frame (metres), w segment index
in vec4 aRnd;    // 4 random numbers
uniform float uTime, uSpawn0, uSpawnDur, uAssemble0;
uniform vec3 uEmit, uRingC, uRingX, uRingY, uRingN, uMid;
float swHash(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
// the murmuration: a flowing stream from the Ark toward the ring, folded by
// slow coherent swirls so the flock stretches and rolls like starlings
vec3 flock(float s, vec4 r, float t) {
  vec3 a = uEmit, b = uMid, c = uRingC + uRingN * 520.0, d = uRingC;
  float u = clamp(s, 0.0, 1.0), v = 1.0 - u;
  vec3 p = a * v * v * v + b * 3.0 * v * v * u + c * 3.0 * v * u * u + d * u * u * u;
  float spread = sin(3.14159 * min(u * 0.92 + 0.04, 1.0));
  float ph = u * 9.0 - t * 1.5;
  // the flock splits into a few large lobes that braid, merge and roll
  float lobe = floor(r.z * 3.0);
  vec3 fold = vec3(sin(ph + lobe * 2.1) * 0.55 + sin(ph * 2.3 + 1.7) * 0.35,
                   cos(ph * 1.4 + lobe * 1.7) * 0.65 + sin(u * 17.0 - t * 2.1 + lobe) * 0.3,
                   sin(ph * 0.8 + 2.0 + lobe * 2.6) * 0.75);
  p += fold * 340.0 * spread;
  // within a lobe, drones gather into dense twisting sheets and thin threads
  float strand = floor(r.x * 11.0);
  float th = strand * 2.39996 + u * 12.0 - t * (1.1 + swHash(strand) * 0.9) + (r.y - 0.5) * 0.55;
  float swell = 0.5 + 0.5 * sin(u * 21.0 - t * 4.2 + strand * 1.9);
  float rad = (22.0 + 205.0 * spread * (0.25 + 0.75 * swell * swell)) * (0.35 + 0.65 * swHash(strand + 7.0));
  rad *= 1.0 + (r.w - 0.5) * 0.42;
  p += uRingX * cos(th) * rad + uRingY * sin(th) * rad * 0.55 + uRingN * (r.z - 0.5) * 70.0;
  vec3 jit = vec3(fract(r.x * 91.7), fract(r.y * 53.3), fract(r.w * 77.1)) - 0.5;
  p += jit * (14.0 + 60.0 * spread * (1.0 - swell));
  return p;
}
vec3 swarmPos(float t, out float born, out float formed) {
  float birth = uSpawn0 + aRnd.z * uSpawnDur;
  float age = t - birth;
  born = age;
  float s = age / (2.3 + aRnd.y * 0.5);
  vec3 f = flock(s, aRnd, t);
  vec3 slot = uRingC + uRingX * aSlot.x + uRingY * aSlot.y + uRingN * aSlot.z;
  float seg = aSlot.w;
  float tA = uAssemble0 + seg * 0.021 + aRnd.w * 0.4;
  float w = clamp((t - tA) / 1.25, 0.0, 1.0);
  w = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  formed = w;
  // arrive along a spiral into the slot
  float sw = (1.0 - w) * w * 4.0;
  vec3 spiral = (uRingX * -aSlot.y + uRingY * aSlot.x) * 0.22 * sw;
  return mix(f, slot, w) + spiral;
}
`;

class Swarm {
  constructor(engine, count = 52000) {
    this.count = count;
    const rng = makeRng(0x5ea);
    const slot = new Float32Array(count * 4), rnd = new Float32Array(count * 4);
    const SEG = 48;
    // ring lens: three concentric bands, radial struts and an inner iris
    for (let i = 0; i < count; i++) {
      const pick = rng.f();
      let r, a, z, seg;
      if (pick < 0.86) {
        const band = pick < 0.40 ? 0 : pick < 0.66 ? 1 : 2;
        const r0 = [1330, 1010, 760][band], w = [170, 120, 70][band], nseg = [SEG, 36, 24][band];
        seg = Math.floor(rng.f() * nseg);
        const gap = 0.12;
        const fa = (seg + gap / 2 + rng.f() * (1 - gap)) / nseg;
        a = fa * TAU + band * 0.07;
        // drones sit on a precise lattice inside each segment
        const rows = band === 0 ? 7 : band === 1 ? 5 : 4;
        r = r0 + (Math.floor(rng.f() * rows) / (rows - 1) - 0.5) * w;
        z = (rng.int(0, 2) - 1) * [34, 24, 18][band] + band * 45 + rng.gauss() * 2.0;
        seg = Math.floor((seg / nseg) * SEG);
      } else if (pick < 0.95) {
        const k = rng.int(0, 11);
        a = (k / 12) * TAU + 0.07 + (rng.f() - 0.5) * 0.004;
        r = lerp(760, 1330, Math.floor(rng.f() * 90) / 90);
        z = 20 + (rng.f() < 0.5 ? -10 : 10);
        seg = Math.floor((k / 12) * SEG);
      } else {
        a = rng.f() * TAU;
        const petals = 1 + 0.18 * Math.pow(Math.abs(Math.cos(a * 9)), 0.5);
        r = 430 * petals + (rng.int(0, 2) - 1) * 14;
        z = 90;
        seg = Math.floor((a / TAU) * SEG);
      }
      slot.set([Math.cos(a) * r, Math.sin(a) * r, z, seg], i * 4);
      rnd.set([rng.f(), rng.f(), rng.f(), rng.f()], i * 4);
    }
    this.uniforms = {
      uTime: GLOBAL_U.uTime, uSpawn0: { value: 38.0 }, uSpawnDur: { value: 1.9 }, uAssemble0: { value: 39.9 },
      uEmit: { value: V3() }, uRingC: { value: V3() }, uRingX: { value: V3(0, 0, 1) }, uRingY: { value: V3(0, 1, 0) }, uRingN: { value: V3(1, 0, 0) },
      uMid: { value: V3() }, uFire: { value: 0 }, uCharge: { value: 0 }, uFade: { value: 1 },
    };
    // body: a small bladed seed, lit in the G-buffer
    // a slender four-faced seed: needle nose, long tail, two swept vanes (never a block from any side)
    const g = new Geo();
    const nose = V3(4.6, 0, 0), tail = V3(-4.6, 0, 0);
    const waist = [V3(0.7, 0.62, 0), V3(0.7, 0, 0.5), V3(0.7, -0.42, 0), V3(0.7, 0, -0.5)];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      g.face3(waist[k], nose, waist[j], MAT.OBSIDIAN);
      g.face3(waist[j], tail, waist[k], MAT.OBSIDIAN);
    }
    for (const s of [1, -1]) g.face3(V3(1.1, 0, 0.35 * s), V3(-1.4, 0, 0.3 * s), V3(-3.4, 0, 2.1 * s), MAT.OBSIDIAN);
    const base = g.build();
    const bodyGeo = new THREE.InstancedBufferGeometry();
    bodyGeo.setAttribute('position', base.attributes.position);
    bodyGeo.setAttribute('normal', base.attributes.normal);
    bodyGeo.setIndex(base.index);
    bodyGeo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 4));
    bodyGeo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    bodyGeo.instanceCount = count;
    const body = makeMaterial({
      uniforms: Object.assign({ uSizeK: { value: 1.0 } }, this.uniforms),
      vertexShader: /* glsl */ `
        ${GLSL_SWARM_MOTION}
        uniform float uSizeK, uCharge, uFade;
        out vec3 vN, vW, vL;
        out float vViewZ, vFormed, vSeg;
        out vec4 vR;
        void main() {
          float born, formed, b2, f2;
          vec3 p = swarmPos(uTime, born, formed);
          vec3 q = swarmPos(uTime - 0.05, b2, f2);
          if (born < 0.0) { gl_Position = vec4(2.0, 2.0, 0.5, 1.0); return; }
          vec3 fwd = p - q;
          vec3 axis = mix(normalize(fwd + vec3(1e-4)), normalize(uRingX * -aSlot.y + uRingY * aSlot.x), smoothstep(0.6, 1.0, formed));
          vec3 side = normalize(cross(axis, vec3(0.013, 1.0, 0.021)));
          vec3 up = cross(side, axis);
          // seeds that would brush the lens shrink away and leave only their light streak
          float nearK = smoothstep(140.0, 520.0, length((modelViewMatrix * vec4(p, 1.0)).xyz));
          float s = uSizeK * (0.75 + aRnd.x * 0.6) * smoothstep(0.0, 0.25, born) * nearK * smoothstep(0.0, 0.7, uFade - aRnd.z * 0.3);
          vec3 lp = position * s;
          vec3 local = p + axis * lp.x + up * lp.y + side * lp.z;
          vec4 wp = modelMatrix * vec4(local, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * (axis * normal.x + up * normal.y + side * normal.z));
          vL = position;
          vFormed = formed;
          vSeg = aSlot.w;
          vR = aRnd;
          vec4 vp = viewMatrix * wp;
          vViewZ = -vp.z;
          gl_Position = projectionMatrix * vp;
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL_COMMON}
        ${GLSL_GBUF_OUT}
        in vec3 vN, vW, vL;
        in float vViewZ, vFormed, vSeg;
        in vec4 vR;
        uniform float uTime, uAssemble0, uFire;
        void main() {
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) N = -N;
          float lit = smoothstep(0.0, 0.18, uTime - (uAssemble0 + 1.15 + vSeg * 0.027)) * vFormed;
          float tip = smoothstep(1.4, 4.2, abs(vL.x));
          vec3 vc = mix(vec3(0.06, 0.7, 1.0), vec3(0.45, 0.2, 1.0), step(0.72, vR.y));
          float tw = 0.7 + 0.3 * sin(uTime * (3.0 + vR.x * 5.0) + vR.w * 30.0);
          vec3 emis = vc * (0.015 + tip * 0.16) * tw + vc * lit * (0.08 + tip * (0.9 + 3.2 * step(0.9, vR.z))) + vec3(0.8, 0.95, 1.0) * uFire * lit * (2.5 + tip * 8.0);
          gA = vec4(0.03, 0.035, 0.05, 0.4);
          gB = vec4(N, 0.14);
          gC = vec4(emis, 0.42);
          gD = vec4(vViewZ, 1.0, 1.0, 2.0);
        }`,
      side: THREE.DoubleSide,
    });
    body.depthFunc = THREE.GreaterEqualDepth;
    this.body = new THREE.Mesh(bodyGeo, body);

    // glow: a motion-blurred streak per drone
    const sg = new THREE.InstancedBufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    sg.setAttribute('aSlot', bodyGeo.attributes.aSlot);
    sg.setAttribute('aRnd', bodyGeo.attributes.aRnd);
    sg.instanceCount = count;
    const glow = makeMaterial(fxBlend({
      uniforms: Object.assign(fxUniforms(), this.uniforms),
      vertexShader: /* glsl */ `
        ${GLSL_SWARM_MOTION}
        uniform float uShutter, uFire, uFade;
        out vec3 vCol;
        ${GLSL_CAPSULE}
        void main() {
          float born, formed, b2, f2;
          vec3 p = swarmPos(uTime, born, formed);
          if (born < 0.0) { gl_Position = vec4(2.0, 2.0, 0.5, 1.0); vCol = vec3(0.0); return; }
          vec3 q = swarmPos(uTime - max(uShutter, 0.006), b2, f2);
          vec3 va = (modelViewMatrix * vec4(q, 1.0)).xyz, vb = (modelViewMatrix * vec4(p, 1.0)).xyz;
          float lit = smoothstep(0.0, 0.18, uTime - (uAssemble0 + 1.15 + aSlot.w * 0.027)) * formed;
          float flash = exp(-max(uTime - (uAssemble0 + 1.15 + aSlot.w * 0.027), 0.0) * 5.0) * lit;
          vec3 vc = mix(vec3(0.05, 0.6, 1.0), vec3(0.45, 0.18, 1.0), step(0.72, aRnd.y));
          // glints sweep through the murmuration like light off turning wings
          float wave = pow(0.5 + 0.5 * sin(born * 5.5 - uTime * 9.0 + floor(aRnd.x * 11.0) * 1.3 + aRnd.y * 0.9), 8.0);
          float core = step(0.93, aRnd.w);
          float flight = 0.07 + 1.35 * wave + 0.55 * core;
          vec3 hot = mix(vc, vec3(0.75, 0.92, 1.0), wave * 0.45 + flash * 0.5);
          vCol = hot * (mix(flight, 0.12 + 0.9 * lit + 0.5 * core * lit, formed) + 4.5 * flash + 6.0 * uFire * lit) * smoothstep(0.0, 0.3, born);
          float vd = length(vb);
          capsule(va, vb, (1.7 + core * 1.1) * clamp(vd / 320.0, 0.16, 1.0), position.xy, 0.8);
          vCol *= (0.45 + 0.55 * smoothstep(20.0, 300.0, vd)) * uFade;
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
          o = vec4(vCol * p * fxSoft(vViewZ, 6.0) * vEnergy, 0.0);
        }`,
    }));
    this.glow = new THREE.Mesh(sg, glow);
    this.glow.userData.order = 15;
    engine.register(this.body);
    engine.register(this.glow);
    this.body.visible = this.glow.visible = false;
  }
  // geometry of the formation, sector metres
  place(emit, ringCentre, normal) {
    const u = this.uniforms;
    u.uEmit.value.copy(emit);
    u.uRingC.value.copy(ringCentre);
    const n = normal.clone().normalize();
    const x = V3().crossVectors(V3(0, 1, 0), n).normalize();
    const y = V3().crossVectors(n, x);
    u.uRingN.value.copy(n);
    u.uRingX.value.copy(x);
    u.uRingY.value.copy(y);
    u.uMid.value.copy(emit).lerp(ringCentre, 0.4).addScaledVector(y, 760).addScaledVector(x, -980);
  }
  update(t, fire = 0, tEnd = 1e9) {
    const vis = t >= this.uniforms.uSpawn0.value && t < tEnd;
    this.body.visible = this.glow.visible = vis;
    this.uniforms.uFire.value = fire;
    // once the lens has spent itself the array goes dark and drifts out of formation
    this.uniforms.uFade.value = tEnd > 100 ? 1 : 1 - smoother(51.75, 52.45, t);
  }
}

// -------------------------- gravitic drive rings ------------------------------
class DriveRings {
  constructor(engine, capacity = 192) {
    const g = new THREE.PlaneGeometry(2, 2);
    g.rotateY(Math.PI / 2);   // faces the ship axis
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iP', attr);
    const mat = makeMaterial(fxBlend({
      uniforms: fxUniforms(),
      vertexShader: /* glsl */ `
        in vec4 iP;  // intensity, phase, hue, radius
        out vec2 vUv2;
        out vec4 vPar;
        out float vViewZ;
        void main() {
          vUv2 = position.zy;
          vPar = iP;
          vec4 vp = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          vViewZ = -vp.z;
          gl_Position = projectionMatrix * vp;
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL_COMMON}
        ${GLSL_NOISE_TEX}
        ${GLSL_FX_DEPTH}
        uniform float uTime;
        in vec2 vUv2;
        in vec4 vPar;
        in float vViewZ;
        layout(location = 0) out vec4 o;
        void main() {
          float r = length(vUv2);
          if (r >= 1.0) discard;
          float a = atan(vUv2.y, vUv2.x);
          float wob = (texture(uNoise3, vec3(cos(a), sin(a), uTime * 0.2 + vPar.y) * 0.5).r - 0.5) * 0.06;
          float ph = fract((r + wob) * 2.6 - uTime * 0.9 - vPar.y);
          float rings = exp(-pow((ph - 0.5) / 0.09, 2.0)) * smoothstep(1.0, 0.55, r) * smoothstep(0.08, 0.35, r);
          float core = exp(-r * r * 9.0);
          vec3 col = mix(vec3(0.07, 0.62, 1.0), vec3(0.46, 0.2, 1.0), vPar.z + r * 0.4);
          o = vec4(col * (rings * 0.22 + core * 0.42) * vPar.x * fxSoft(vViewZ, vPar.w * 0.2), 0.0);
        }`,
    }));
    this.mesh = new THREE.InstancedMesh(g, mat, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.userData.order = 7;
    this.attr = attr;
    this.capacity = capacity;
    this.n = 0;
    this._m = new THREE.Matrix4();
    this._s = V3();
    engine.register(this.mesh);
  }
  reset() { this.n = 0; }
  add(pos, quat, radius, intensity, phase, hue = 0) {
    if (this.n >= this.capacity || intensity <= 0.001) return;
    this._s.set(radius, radius, radius);
    this._m.compose(pos, quat, this._s);
    this.mesh.setMatrixAt(this.n, this._m);
    this.attr.array.set([intensity, phase, hue, radius], this.n * 4);
    this.n++;
  }
  commit() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.attr.needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
}

// ---------------------- the lens surface inside the ring ----------------------
function makeLensDisc(engine) {
  const mat = makeMaterial(fxBlend({
    uniforms: fxUniforms({ uForm: { value: 0 }, uFire: { value: 0 } }),
    vertexShader: /* glsl */ `
      out vec2 vP;
      out float vViewZ;
      void main() {
        vP = position.zy;
        vec4 vp = viewMatrix * modelMatrix * vec4(position, 1.0);
        vViewZ = -vp.z;
        gl_Position = projectionMatrix * vp;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FX_DEPTH}
      uniform float uTime, uForm, uFire;
      in vec2 vP;
      in float vViewZ;
      layout(location = 0) out vec4 o;
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float a = atan(vP.y, vP.x);
        float n = texture(uNoise3, vec3(cos(a) * 0.4, sin(a) * 0.4, r * 1.4 - uTime * 0.5)).r;
        float spokes = pow(abs(sin(a * 24.0 + n * 3.0 + uTime * 0.7)), 18.0);
        float rings = pow(abs(sin((r - uTime * 0.35) * 38.0 + n * 4.0)), 14.0);
        vec3 col = mix(vec3(0.05, 0.4, 0.9), vec3(0.45, 0.2, 1.0), n) * (spokes * 0.012 + rings * 0.01) * smoothstep(1.0, 0.5, r) * uForm * smoothstep(0.15, 0.7, n);
        // on firing, light gathers to a blinding focus
        col += vec3(0.75, 0.92, 1.0) * uFire * (exp(-r * r * 60.0) * 40.0 + exp(-r * r * 6.0) * 2.0 + rings * 1.2 + spokes * 0.8) * smoothstep(1.0, 0.8, r);
        o = vec4(col * fxSoft(vViewZ, 30.0), 0.0);
      }`,
  }));
  const g = new THREE.CircleGeometry(1, 96);
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, mat);
  mesh.userData.order = 6;
  engine.register(mesh);
  mesh.visible = false;
  return mesh;
}
