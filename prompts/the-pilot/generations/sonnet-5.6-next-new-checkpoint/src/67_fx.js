// ---------------------------------------------------------------------------
// effects: sparks, motes, lightning, debris, steam. Everything is a pure
// function of time (periodic over the 40 s loop).
// ---------------------------------------------------------------------------
const SHUTTER = 1 / 40;

// glowing line segments with analytic depth of field and energy conservation
function makeStreaks(max) {
  const base = new THREE.InstancedBufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  base.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  const C = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), W = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  for (const a of [A, B, C, W]) a.setUsage(THREE.DynamicDrawUsage);
  base.setAttribute('iA', A); base.setAttribute('iB', B); base.setAttribute('iC', C); base.setAttribute('iW', W);
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uDepth: { value: null }, uFocalPx: { value: 1000 }, uCocK: { value: 0 }, uFocus: { value: 10 } },
    vertexShader: `
      in vec3 iA; in vec3 iB; in vec3 iC; in float iW;
      uniform vec2 uRes; uniform float uFocalPx, uCocK, uFocus;
      flat out vec2 sA; flat out vec2 sB; flat out float sR; flat out float sD; flat out vec3 sC; flat out float sT;
      void main(){
        sT = iW < 0.0 ? 0.0 : 1.0;
        vec4 va = viewMatrix*vec4(iA, 1.0), vb = viewMatrix*vec4(iB, 1.0);
        float nearz = -0.04;
        if (va.z > nearz && vb.z > nearz) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (va.z > nearz) va = mix(vb, va, (nearz - vb.z)/(va.z - vb.z));
        if (vb.z > nearz) vb = mix(va, vb, (nearz - va.z)/(vb.z - va.z));
        vec4 ca = projectionMatrix*va, cb = projectionMatrix*vb;
        vec2 a = (ca.xy/ca.w*0.5 + 0.5)*uRes, b = (cb.xy/cb.w*0.5 + 0.5)*uRes;
        float d = -0.5*(va.z + vb.z);
        float core = abs(iW)*uFocalPx/d;
        float coc = abs(d - uFocus)/d*uCocK*0.5;
        float r0 = max(core, 0.65);
        float r = min(sqrt(r0*r0 + coc*coc), 44.0);
        float len = length(b - a);
        // keep the total energy: brightness falls as the footprint grows
        float e0 = len*2.0*r0 + 3.1416*r0*r0, e1 = len*2.0*r + 3.1416*r*r;
        float sub = min(core/0.65, 1.0);
        sC = iC*(e0/e1)*sub*clamp(len > 0.0 ? 2.0*r0*8.0/(len + 2.0*r0*8.0) + 0.45 : 1.0, 0.0, 1.0);
        sA = a; sB = b; sR = r; sD = d;
        vec2 dir = len > 0.001 ? (b - a)/len : vec2(1.0, 0.0);
        vec2 nrm = vec2(-dir.y, dir.x);
        vec2 p = (position.x < 0.0 ? a - dir*(r + 1.5) : b + dir*(r + 1.5)) + nrm*position.y*(r + 1.5);
        gl_Position = vec4(p/uRes*2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `
      precision highp float; flat in vec2 sA; flat in vec2 sB; flat in float sR; flat in float sD; flat in vec3 sC; flat in float sT; layout(location=0) out vec4 o;
      uniform sampler2D uDepth;
      void main(){
        float scene = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).a;
        if (sD > scene*1.002) discard;
        vec2 p = gl_FragCoord.xy, ab = sB - sA;
        float h = clamp(dot(p - sA, ab)/max(dot(ab, ab), 1e-4), 0.0, 1.0);
        float d = length(p - sA - ab*h);
        float soft = sR > 4.0 ? smoothstep(sR + 1.0, sR - 1.5, d)*(0.85 + 0.35*smoothstep(sR*0.45, sR, d)) : exp(-d*d/(sR*sR)*1.6);
        vec3 c = sC;
        // hot metal: white-gold leading end, fading orange tail
        if (sT > 0.5 && dot(ab, ab) > 4.0) c *= mix(vec3(0.16, 0.07, 0.03), vec3(1.25, 1.35, 1.55), h*h);
        o = vec4(c*soft, 0.0);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(base, mat);
  mesh.frustumCulled = false;
  const sys = {
    mesh, mat, n: 0,
    reset() { this.n = 0; },
    add(ax, ay, az, bx, by, bz, r, g, b, w) {
      if (this.n >= max) return;
      const i = this.n++;
      A.array[i * 3] = ax; A.array[i * 3 + 1] = ay; A.array[i * 3 + 2] = az;
      B.array[i * 3] = bx; B.array[i * 3 + 1] = by; B.array[i * 3 + 2] = bz;
      C.array[i * 3] = r; C.array[i * 3 + 1] = g; C.array[i * 3 + 2] = b;
      W.array[i] = w;
    },
    commit() {
      base.instanceCount = this.n;
      for (const a of [A, B, C, W]) { a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, this.n) * a.itemSize); }
      mesh.visible = this.n > 0;
    },
  };
  return sys;
}

// soft lit puffs (steam, smoke, spray)
function makePuffs(max) {
  const base = new THREE.InstancedBufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  base.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), S = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  for (const a of [P, C, S]) a.setUsage(THREE.DynamicDrawUsage);
  base.setAttribute('iP', P); base.setAttribute('iC', C); base.setAttribute('iS', S);
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uDepth: { value: null }, uNoise: G_UNI.uNoise },
    vertexShader: `in vec4 iP; in vec4 iC; in float iS; out vec2 vQ; out vec4 vC; out float vD; flat out float vS; out float vR;
      void main(){ vec4 v = viewMatrix*vec4(iP.xyz, 1.0); v.xy += position.xy*iP.w; vD = -v.z; vR = iP.w; vQ = position.xy; vC = iC; vS = iS; gl_Position = projectionMatrix*v; }`,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vQ; in vec4 vC; in float vD; flat in float vS; in float vR; layout(location=0) out vec4 o;
      uniform sampler2D uDepth; uniform sampler3D uNoise;
      void main(){
        float r = length(vQ); if (r > 1.0) discard;
        vec4 n = texture(uNoise, vec3(vQ*0.34 + vS, vS*1.7));
        vec4 n2 = texture(uNoise, vec3(vQ*1.1 - vS, vS*0.7));
        float a = smoothstep(1.0, 0.15, r + (n.r - 0.5)*0.9 + (n2.a - 0.5)*0.5)*vC.a;
        float scene = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).a;
        a *= clamp((scene - vD)/(vR*0.8) + 0.1, 0.0, 1.0)*smoothstep(0.0, vR*2.0, vD);
        float lit = 0.75 + 0.5*clamp(vQ.y*0.7 + vQ.x*0.4 + (n.g - 0.4), -0.6, 0.8);
        o = vec4(vC.rgb*lit*a, 1.0 - a);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(base, mat);
  mesh.frustumCulled = false;
  return {
    mesh, mat, n: 0,
    reset() { this.n = 0; },
    add(x, y, z, rad, r, g, b, a, seed) {
      if (this.n >= max || a <= 0.002) return;
      const i = this.n++;
      P.array.set([x, y, z, rad], i * 4); C.array.set([r, g, b, a], i * 4); S.array[i] = seed;
    },
    commit() { base.instanceCount = this.n; for (const a of [P, C, S]) a.needsUpdate = true; mesh.visible = this.n > 0; },
  };
}

// ---------------------------------------------------------------- sparks
// ballistic with linear drag, plus bounces off the pilot and the deck
function makeSparkSet(seed, origin, g, rate, windows, speed, drag, planes) {
  const r = rng(seed);
  const list = [];
  const kk = drag;
  const posAt = (p0, v0, tau) => {
    const e = (1 - Math.exp(-kk * tau)) / kk;
    return [p0[0] + v0[0] * e, p0[1] - (g / kk) * tau + (v0[1] + g / kk) * e, p0[2] + v0[2] * e];
  };
  const velAt = (v0, tau) => { const e = Math.exp(-kk * tau); return [v0[0] * e, (v0[1] + g / kk) * e - g / kk, v0[2] * e]; };
  const n = Math.round(rate * LOOP);
  for (let i = 0; i < n; i++) {
    const te = ((i + r()) / n) * LOOP;
    const rs = [r(), r(), r(), r(), r(), r(), r(), r()];
    if (rs[0] > windows(te)) continue;
    const az = rs[1] * TAU, elv = Math.asin(lerp(-0.8, 0.9, Math.pow(rs[2], 1.15)));
    const sp = speed * (0.18 + Math.pow(rs[3], 2.2) * 1.5);
    let v = [Math.cos(elv) * Math.sin(az) * sp - 0.22 * speed, Math.sin(elv) * sp, Math.cos(elv) * Math.cos(az) * sp * 0.75 + 0.1 * speed];
    let p = [origin.x + (rs[4] - 0.5) * 0.03, origin.y + (rs[5] - 0.5) * 0.03, origin.z + (rs[6] - 0.5) * 0.03];
    const life = 0.45 + Math.pow(rs[7], 1.6) * 1.35 + (rs[3] > 0.93 ? 0.8 : 0);
    const segs = [{ t: 0, p, v }];
    let t0 = 0;
    for (let bounce = 0; bounce < 3; bounce++) {
      let hit = null;
      const last = segs[segs.length - 1];
      let prev = last.p;
      for (let tau = 0.02; t0 + tau < life * 2.2; tau += 0.02) {
        const q = posAt(last.p, last.v, tau);
        for (const pl of planes) {
          if (prev[1] >= pl.y && q[1] < pl.y && q[0] > pl.x0 && q[0] < pl.x1 && q[2] > pl.z0 && q[2] < pl.z1) {
            const f = (prev[1] - pl.y) / (prev[1] - q[1]);
            hit = { tau: tau - 0.02 + 0.02 * f, y: pl.y };
            break;
          }
        }
        if (hit) break;
        prev = q;
      }
      if (!hit) break;
      const hp = posAt(last.p, last.v, hit.tau), hv = velAt(last.v, hit.tau);
      hp[1] = hit.y + 0.002;
      const nv = [hv[0] * 0.55 + (r() - 0.5) * 0.5 * speed, -hv[1] * (0.22 + r() * 0.3), hv[2] * 0.55 + (r() - 0.5) * 0.5 * speed];
      t0 += hit.tau;
      segs.push({ t: t0, p: hp, v: nv });
    }
    list.push({ te, life, segs, size: 0.6 + r() * r() * 1.4, fork: r() < 0.12, seed: r() });
  }
  const at = (s, age) => {
    let seg = s.segs[0];
    for (const q of s.segs) if (q.t <= age) seg = q;
    return posAt(seg.p, seg.v, Math.max(0, age - seg.t));
  };
  return { list, at };
}

// emit sparks into the streak system. toR(x,y,z) maps local coords to render space.
function drawSparks(set, t, streaks, toR, radius, gain, unitPerR) {
  const a = [0, 0, 0], b = [0, 0, 0];
  for (const s of set.list) {
    let age = t - s.te;
    age = ((age % LOOP) + LOOP) % LOOP;
    if (age > s.life) continue;
    const u = age / s.life;
    const p0 = set.at(s, Math.max(0, age - SHUTTER * 0.5)), p1 = set.at(s, age + SHUTTER * 0.5), pm = set.at(s, age);
    toR(p0, a); toR(p1, b);
    const lum = 0.35 + 2.4 * s.seed * s.seed * s.seed;
    // blackbody-like cooling from white-gold to deep orange-red
    const hot = Math.max(0, 1 - u * 2.2), warm = 1 - smooth(0.55, 1.0, u);
    const I = gain * lum * (6.0 + 60 * hot * hot) * warm * (0.8 + 0.4 * Math.sin(s.seed * 40 + age * 30));
    const cr = 1.0, cg = 0.30 + 0.55 * hot + 0.14 * (1 - u), cb = 0.035 + 0.45 * hot * hot;
    const m = toR(pm, [0, 0, 0]);
    // two pieces so a falling spark curves like it should
    streaks.add(a[0], a[1], a[2], m[0], m[1], m[2], I * cr * 0.28, I * cg * 0.2, I * cb * 0.14, radius * s.size * unitPerR * 0.85);
    streaks.add(m[0], m[1], m[2], b[0], b[1], b[2], I * cr, I * cg, I * cb, radius * s.size * unitPerR);
    // the freshest, biggest sparks bloom into a little halo
    if (s.seed > 0.9 && hot > 0.2) streaks.add(b[0], b[1], b[2], b[0], b[1], b[2], I * 0.10, I * 0.05, I * 0.015, -radius * 4.5 * unitPerR);
    if (s.fork && u > 0.55 && u < 0.85) {
      const w = (u - 0.55) / 0.3;
      for (let k = 0; k < 3; k++) {
        const ang = s.seed * 20 + k * 2.1;
        const o = 0.07 * w * (radius / 0.0011);
        const q = [p1[0] + Math.cos(ang) * o, p1[1] + Math.sin(ang) * o * 0.8, p1[2] + Math.sin(ang * 1.7) * o];
        const q0 = [lerp(p1[0], q[0], 0.55), lerp(p1[1], q[1], 0.55), lerp(p1[2], q[2], 0.55)];
        toR(q0, a); toR(q, b);
        streaks.add(a[0], a[1], a[2], b[0], b[1], b[2], I * 0.6, I * 0.34, I * 0.07, radius * 0.55 * unitPerR);
      }
    }
  }
}

// ---------------------------------------------------------------- lightning (inside capsule 4)
const FLASHES = [
  { t: 18.35, c: [-4.3, -2.2], s: 1 }, { t: 20.7, c: [4.7, -3.4], s: 2 }, { t: 22.15, c: [-3.4, 2.6], s: 3 },
  { t: 22.9, c: [-4.3, -2.2], s: 4 }, { t: 23.85, c: [4.7, -3.4], s: 5 }, { t: 24.75, c: [-4.3, -2.2], s: 6 },
  { t: 25.45, c: [4.7, -3.4], s: 7 }, { t: 27.9, c: [-4.3, -2.2], s: 8 }, { t: 33.9, c: [4.7, -3.4], s: 9 },
  { t: 34.75, c: [-4.3, -2.2], s: 10 }, { t: 35.7, c: [-3.4, 2.6], s: 11 },
];
// smooth envelope: a main stroke and one weaker return stroke
function flashEnv(dt) {
  if (dt < -0.06 || dt > 0.7) return 0;
  const one = (d) => (d < 0 ? Math.exp(-d * d / 0.0006) : Math.exp(-d / 0.11));
  return one(dt) + 0.45 * (dt > 0.12 ? one(dt - 0.19) : 0);
}
function lightningState(t) {
  let best = null, e = 0;
  for (const f of FLASHES) { const v = flashEnv(t - f.t); if (v > e) { e = v; best = f; } }
  return { f: best, e };
}
const _bolts = new Map();
// a jagged 12-segment channel from high in the storm to the ground, on the side facing the camera
function boltPath(f) {
  let b = _bolts.get(f.s);
  if (b) return b;
  const r = rng(4000 + f.s);
  // 1.7 units out from the storm axis toward the camera side of the hall
  const tx = 3.6 - f.c[0], tz = 8.6 - f.c[1], tl = Math.hypot(tx, tz);
  const x0 = f.c[0] + (tx / tl) * 2.15 - (f.c[0] < 0 ? 0.3 : 0.6), z0 = f.c[1] + (tz / tl) * 2.15;
  const y0 = FLOOR_Y + 1.75, y1 = FLOOR_Y + 0.04;
  b = [V3(f.c[0], y0 + 0.25, f.c[1])];
  for (let i = 1; i <= 12; i++) {
    const k = i / 12;
    b.push(V3(lerp(x0, x0 + (r() - 0.5) * 0.7, k) + (r() - 0.5) * 0.24, lerp(y0, y1, k) + (i < 12 ? (r() - 0.5) * 0.07 : 0), lerp(z0, z0 + 0.35, k) + (r() - 0.5) * 0.24));
  }
  _bolts.set(f.s, b);
  return b;
}

// ---------------------------------------------------------------- debris from the raised hands
function buildDebrisGeo(zm, seed) {
  const b = new Builder(seed), r = rng(seed);
  b.box(1, 0.35, 0.8, 0.12, M(), { c: [0.55, 0.52, 0.5], r: 0.5, m: MAT.STEEL });
  b.box(0.6, 0.5, 0.45, 0.14, M(0.2, 0.18, 0.05, 0.4, 0.6, 0.2), { c: [0.6, 0.62, 0.66], r: 0.5, m: MAT.PAINT, p: 20 });
  b.box(0.8, 0.12, 0.3, 0.03, M(-0.3, -0.15, 0.4, 0.1, -0.5, 0.35), { c: [0.04, 0.04, 0.05], r: 0.5, m: MAT.DARK });
  for (let i = 0; i < 7; i++) b.box(0.1 + r() * 0.3, 0.08 + r() * 0.2, 0.1 + r() * 0.3, 0.03, M((r() - 0.5) * 1.2, (r() - 0.5) * 0.5, (r() - 0.5), r() * 3, r() * 3, r() * 3), { c: [0.5, 0.5, 0.52], r: 0.4, m: MAT.STEEL, p: 180 });
  return b.geometry();
}
