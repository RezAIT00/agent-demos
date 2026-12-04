// ---------------------------------------------------------------------------
// fx_shields.js — Veyl refractive shields (invisible until struck: thin-film
// ripples that bend the scene behind, expanding rings from many impact points,
// and a shatter into tumbling glass plates when overloaded) and Kharr amber
// hexagonal shields that flare locally.
// ---------------------------------------------------------------------------
const MAX_HITS = 16;
const hitArray = () => { const a = []; for (let i = 0; i < MAX_HITS; i++) a.push(new THREE.Vector4()); return a; };

const SHIELD_VERT = /* glsl */ `
  uniform vec3 uRadii;
  out vec3 vDir, vWorld, vN;
  void main() {
    vDir = normalize(position);
    vec3 p = normalize(position) * uRadii;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorld = wp.xyz;
    vN = normalize(mat3(modelMatrix) * (normalize(position) / uRadii));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

// the newest strikes still ringing at time t (the shader has a fixed budget)
function recentHits(hits, t, window_, breakAt) {
  const live = hits.filter((h) => t >= h.t && t <= h.t + window_ && h.t <= breakAt);
  if (live.length > MAX_HITS) live.sort((a, b) => b.t - a.t).length = MAX_HITS;
  return live;
}

function makeVeylShield(engine, radii) {
  const group = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 24);
  const mat = makeMaterial(fxBlend({
    uniforms: fxUniforms({
      uRadii: { value: radii.clone() }, uHits: { value: hitArray() }, uNum: { value: 0 }, uSceneCopy: FWD_U.uSceneCopy,
      uEnvF: FWD_U.uEnvF, uStress: { value: 0 }, uSunColF: FWD_U.uSunColF,
    }),
    vertexShader: SHIELD_VERT,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FX_DEPTH}
      uniform vec4 uHits[${MAX_HITS}];  // xyz unit direction, w time of impact
      uniform int uNum;
      uniform float uTime, uStress;
      uniform vec3 uFwdF, uRadii, uSunDirF, uSunColF;
      uniform sampler2D uSceneCopy;
      uniform samplerCube uEnvF;
      in vec3 vDir, vWorld, vN;
      layout(location = 0) out vec4 o;
      void main() {
        float flare = 0.0, ring = 0.0;
        vec3 push = vec3(0.0);
        vec3 d = normalize(vDir);
        float size = (uRadii.x + uRadii.y + uRadii.z) / 3.0;
        for (int i = 0; i < ${MAX_HITS}; i++) {
          if (i >= uNum) break;
          float age = uTime - uHits[i].w;
          if (age < 0.0 || age > 1.6) continue;
          vec3 h = uHits[i].xyz;
          float th = acos(clamp(dot(d, h), -1.0, 1.0));
          float local_ = exp(-th * th / 0.42);
          float f = exp(-th * th / 0.0045) * exp(-age * 8.0);
          float front = age * 1.5 + 0.02;
          float r = (exp(-pow((th - front) / (0.018 + age * 0.03), 2.0)) * exp(-age * 2.6)
                  + 0.7 * exp(-pow((th - front * 0.66) / 0.014, 2.0)) * exp(-age * 3.4)
                  + 0.45 * exp(-pow((th - front * 0.4) / 0.011, 2.0)) * exp(-age * 4.0)
                  + 0.05 * exp(-th / max(front, 0.05)) * step(th, front) * exp(-age * 3.0)) * local_;
          flare += f;
          ring += r;
          push += normalize(d - h * dot(d, h) + 1e-5) * (r - 0.4 * f);
        }
        float total = flare + ring + uStress * 0.02;
        if (total < 0.004) discard;
        vec3 V = -normalize(vWorld);
        vec3 N = normalize(vN);
        if (dot(N, V) < 0.0) N = -N;
        float occ = fxSoft(dot(vWorld, uFwdF), size * 0.02);
        if (occ <= 0.0) discard;
        float NoV = sat(dot(N, V));
        vec3 q = d * size / 90.0;
        float cells = texture(uNoise3, q * 0.34).g;
        float nz = texture(uNoise3, q * 0.9 + vec3(0.0, uTime * 0.12, 0.0)).r;
        vec3 film = thinFilm(NoV, 260.0 + 380.0 * nz + 260.0 * ring + 150.0 * flare, 1.33, 1.0) * 1.5;
        // refraction of whatever is behind the field
        vec2 uv = gl_FragCoord.xy / uResT;
        vec3 vp = mat3(viewMatrix) * push;
        float bend = sat(total * 1.1);
        vec2 off = vp.xy * 0.022 * sat(total) + vec2(nz - 0.5, cells - 0.5) * 0.004 * bend;
        vec3 behind;
        behind.r = texture(uSceneCopy, uv + off * 1.12).r;
        behind.g = texture(uSceneCopy, uv + off).g;
        behind.b = texture(uSceneCopy, uv + off * 0.88).b;
        float lace = smoothstep(0.09, 0.02, abs(texture(uNoise3, q * 1.9).a - 0.5));
        vec3 glow = film * (ring * (0.55 + 0.7 * lace) + flare * 0.4) + vec3(0.25, 0.8, 1.0) * flare * flare * 2.6 + vec3(0.45, 0.6, 1.0) * ring * ring * 0.22;
        glow += textureLod(uEnvF, reflect(-V, N), 1.0).rgb * (0.02 + pow(1.0 - NoV, 3.0)) * bend * 0.5;
        glow += film * pow(1.0 - NoV, 3.0) * sat(total * 3.0 + uStress * 0.3) * 0.12;
        float H = pow(sat(dot(N, normalize(V + uSunDirF))), 160.0);
        glow += uSunColF * H * bend * 0.5;
        float alpha = bend * occ * 0.92;
        o = vec4(behind * alpha + glow * occ, alpha);
      }`,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.layer = LAYER_REFRACT;
  mesh.userData.order = 12;
  group.add(mesh);

  // ---- shatter: the field breaks into glass plates ----
  const src = new THREE.IcosahedronGeometry(1, 14);
  const pos = src.attributes.position.array;
  const rng = makeRng(4141);
  const seeds = [];
  for (let i = 0; i < 150; i++) seeds.push(rng.sphere());
  const n = pos.length / 3;
  const cen = new Float32Array(n * 3), rnd = new Float32Array(n * 4), edge = new Float32Array(n);
  const sums = seeds.map(() => ({ v: V3(), n: 0 }));
  const owner = new Int32Array(n / 3);
  for (let t = 0; t < n / 3; t++) {
    const c = V3();
    for (let k = 0; k < 3; k++) c.add(V3(pos[t * 9 + k * 3], pos[t * 9 + k * 3 + 1], pos[t * 9 + k * 3 + 2]));
    c.normalize();
    let best = 0, bd = -2;
    seeds.forEach((s, i) => { const d = s.dot(c); if (d > bd) { bd = d; best = i; } });
    owner[t] = best;
    sums[best].v.add(c);
    sums[best].n++;
  }
  const rands = seeds.map(() => [rng.f(), rng.f(), rng.f(), rng.f()]);
  for (let t = 0; t < n / 3; t++) {
    const s = sums[owner[t]];
    const c = s.v.clone().divideScalar(Math.max(1, s.n)).normalize();
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      cen.set([c.x, c.y, c.z], i * 3);
      rnd.set(rands[owner[t]], i * 4);
      // angular distance to the boundary with the nearest neighbouring plate
      const p = V3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).normalize();
      const own = seeds[owner[t]];
      let e = 10;
      for (let j = 0; j < seeds.length; j++) {
        if (j === owner[t]) continue;
        const d = own.clone().sub(seeds[j]);
        const len = d.length();
        e = Math.min(e, Math.abs(p.dot(d)) / len);
      }
      edge[i] = e;
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aCen', new THREE.BufferAttribute(cen, 3));
  sg.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
  sg.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  const smat = makeMaterial(fxBlend({
    uniforms: fxUniforms({
      uRadii: { value: radii.clone() }, uBreak: { value: 1e9 }, uOrigin: { value: V3(1, 0, 0) }, uSceneCopy: FWD_U.uSceneCopy,
      uEnvF: FWD_U.uEnvF, uSunColF: FWD_U.uSunColF,
    }),
    vertexShader: /* glsl */ `
      in vec3 aCen;
      in vec4 aRnd;
      in float aEdge;
      out float vEdge;
      uniform vec3 uRadii, uOrigin;
      uniform float uTime, uBreak;
      out vec3 vWorld, vN, vObj;
      out float vAge, vCrack;
      out vec4 vRnd;
      vec3 rot(vec3 v, vec3 a, float w) { return v * cos(w) + cross(a, v) * sin(w) + a * dot(a, v) * (1.0 - cos(w)); }
      void main() {
        // the break propagates outward from the overload point
        float th = acos(clamp(dot(aCen, uOrigin), -1.0, 1.0));
        // a crack front races out from the overload point; each plate lets go just behind it
        float front = uTime - uBreak - th * 0.034 - aRnd.y * 0.006;
        float age = front - 0.016 - aRnd.z * 0.012;
        vAge = age;
        vCrack = front;
        float size = (uRadii.x + uRadii.y + uRadii.z) / 3.0;
        vec3 c = aCen * uRadii;
        vec3 p = normalize(position) * uRadii;
        vec3 local = p - c;
        vec3 n = normalize(normalize(position) / uRadii);
        if (age > 0.0) {
          vec3 axis = normalize(aRnd.xyz - 0.5);
          local = rot(local, axis, age * (1.5 + aRnd.w * 5.0));
          n = rot(n, axis, age * (1.5 + aRnd.w * 5.0));
          vec3 vel = (normalize(aCen / uRadii) * (0.5 + aRnd.x * 0.9) + (aRnd.yzw - 0.5) * 0.55 + normalize(aCen - uOrigin * 0.7) * 0.35) * size;
          c += vel * (age + 0.055 * smoothstep(0.0, 0.07, age) * (0.4 + aRnd.x));
          local *= 1.0 - 0.085 * smoothstep(0.0, 0.006, age) - 0.2 * smoothstep(0.5, 2.5, age);
        }
        vObj = normalize(position);
        vRnd = aRnd;
        vEdge = aEdge;
        vec4 wp = modelMatrix * vec4(c + local, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FX_DEPTH}
      uniform vec3 uFwdF, uSunDirF, uSunColF, uRadii;
      uniform sampler2D uSceneCopy;
      uniform samplerCube uEnvF;
      in vec3 vWorld, vN, vObj;
      in float vAge, vCrack, vEdge;
      in vec4 vRnd;
      layout(location = 0) out vec4 o;
      void main() {
        vec3 V = -normalize(vWorld);
        vec3 N = normalize(vN);
        if (dot(N, V) < 0.0) N = -N;
        float occ = fxSoft(dot(vWorld, uFwdF), 1.0);
        if (occ <= 0.0) discard;
        float NoV = sat(dot(N, V));
        float size = (uRadii.x + uRadii.y + uRadii.z) / 3.0;
        float reached = step(0.0, vCrack);
        float crack = 1.0 - smoothstep(0.0035, 0.0035 + fwidth(vEdge) * 1.6, vEdge);
        crack += (1.0 - smoothstep(0.0, 0.007, abs(texture(uNoise3, vObj * 2.3 + vRnd.xyz).r - 0.5))) * 0.45 * step(0.35, vRnd.y);
        crack += (1.0 - smoothstep(0.0, 0.005, abs(texture(uNoise3, vObj * 5.1 + vRnd.zyx).g - 0.5))) * 0.22 * step(0.6, vRnd.x);
        crack *= reached;
        // the tip of the front burns brightest
        float tip = reached * exp(-max(vCrack, 0.0) * 60.0);
        float fade = 1.0 - smoothstep(0.7, 2.4, max(vAge, 0.0));
        vec3 film = thinFilm(NoV, 280.0 + 500.0 * vRnd.x + 200.0 * texture(uNoise3, vObj * 2.0).r, 1.33, 1.52) * 2.0;
        vec3 R = reflect(-V, N);
        vec3 refl = textureLod(uEnvF, R, 0.5).rgb * (0.06 + 0.94 * pow(1.0 - NoV, 4.0));
        float glint = pow(sat(dot(N, normalize(V + uSunDirF))), 340.0) * (0.4 + texture(uNoise3, vObj * 7.0).r);
        vec2 uv = gl_FragCoord.xy / uResT;
        vec3 vn = mat3(viewMatrix) * N;
        vec3 behind = texture(uSceneCopy, uv + vn.xy * 0.014 * fade).rgb;
        float early = exp(-max(vCrack, 0.0) * 1.8);
        vec3 glow = refl * 0.8 + film * (0.02 + 0.16 * early * reached) + uSunColF * glint * 0.7 + vec3(0.35, 0.85, 1.0) * crack * (0.12 + 3.4 * early + 5.0 * tip) + vec3(0.7, 0.6, 1.0) * crack * tip * 3.0;
        float broke = step(0.0, vAge);
        float alpha = mix(0.12 * early, 0.34, broke) * fade * occ;
        o = vec4(behind * alpha + glow * fade * occ * mix(early * 0.5 + crack * 0.2, 1.0, broke), alpha);
      }`,
  }));
  const shards = new THREE.Mesh(sg, smat);
  shards.userData.layer = LAYER_REFRACT;
  shards.userData.order = 13;
  shards.visible = false;
  group.add(shards);
  engine.register(group);
  group.visible = false;

  return {
    group, mesh, shards, radii,
    // hits: [{dir (unit, local), t}] ; breakAt: time the field shatters
    update(t, hits, breakAt = 1e9, breakDir = null) {
      const u = mat.uniforms;
      let n = 0;
      for (const h of recentHits(hits, t, 1.6, breakAt)) u.uHits.value[n++].set(h.dir.x, h.dir.y, h.dir.z, h.t);
      u.uNum.value = n;
      u.uStress.value = breakAt < 1e8 && t > breakAt - 1.5 && t < breakAt ? (t - breakAt + 1.5) / 1.5 : 0;
      const broken = t >= breakAt;
      mesh.visible = !broken && (n > 0 || u.uStress.value > 0);
      shards.visible = broken && t < breakAt + 3.2;
      if (shards.visible) {
        smat.uniforms.uBreak.value = breakAt;
        if (breakDir) smat.uniforms.uOrigin.value.copy(breakDir);
      }
      group.visible = mesh.visible || shards.visible;
      return group.visible;
    },
  };
}

function makeKharrShield(engine, radii) {
  const geo = new THREE.IcosahedronGeometry(1, 20);
  const mat = makeMaterial(fxBlend({
    uniforms: fxUniforms({ uRadii: { value: radii.clone() }, uHits: { value: hitArray() }, uNum: { value: 0 } }),
    vertexShader: SHIELD_VERT,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FX_DEPTH}
      uniform vec4 uHits[${MAX_HITS}];
      uniform int uNum;
      uniform float uTime;
      uniform vec3 uFwdF, uRadii;
      in vec3 vDir, vWorld, vN;
      layout(location = 0) out vec4 o;
      // distance to the nearest edge of a hexagonal tiling
      vec2 hexEdge(vec2 p) {
        const vec2 s = vec2(1.0, 1.7320508);
        vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
        vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s);
        vec2 f = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
        vec2 id = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? hc.xy : hc.zw + 17.0;
        vec2 q = abs(f);
        float e = 0.5 - max(dot(q, s * 0.5), q.x);
        return vec2(e, hash12(id * 7.13));
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = vec3(0.0);
        float size = (uRadii.x + uRadii.y + uRadii.z) / 3.0;
        vec3 p = d * uRadii;
        for (int i = 0; i < ${MAX_HITS}; i++) {
          if (i >= uNum) break;
          float age = uTime - uHits[i].w;
          if (age < 0.0 || age > 1.0) continue;
          vec3 h = uHits[i].xyz;
          float th = acos(clamp(dot(d, h), -1.0, 1.0));
          float front = age * 1.4 + 0.05;
          float env = (exp(-th * th / 0.008) * exp(-age * 4.5) * 1.2 + exp(-pow((th - front) / 0.035, 2.0)) * exp(-age * 4.6) * 0.45) * exp(-th * th / 0.3);
          if (env < 0.003) continue;
          // hex lattice laid out in the tangent plane of the impact
          vec3 e1 = normalize(cross(h, vec3(0.113, 0.981, 0.157)));
          vec3 e2 = cross(h, e1);
          vec3 rel = p - h * uRadii;
          vec2 uv = vec2(dot(rel, e1), dot(rel, e2)) / (size * 0.052);
          vec2 hx = hexEdge(uv);
          float w = fwidth(uv.x) * 1.2 + 0.02;
          float line = smoothstep(0.055 + w, 0.02, hx.x);
          float cellFlash = step(0.72, fract(hx.y + floor(uTime * 24.0) * 0.137)) * 0.55;
          float fill = (0.07 + cellFlash * exp(-age * 7.0)) * smoothstep(0.0, 0.1, hx.x);
          col += vec3(1.0, 0.42, 0.055) * (line * 1.5 + fill * 1.0) * env;
          col += vec3(1.0, 0.8, 0.45) * exp(-th * th / 0.0012) * exp(-age * 10.0) * 4.0;
        }
        if (dot(col, col) < 1e-6) discard;
        vec3 V = -normalize(vWorld);
        float NoV = abs(dot(normalize(vN), V));
        float occ = fxSoft(dot(vWorld, uFwdF), size * 0.02);
        o = vec4(col * occ * (0.55 + 0.9 * pow(1.0 - NoV, 2.0)), 0.0);
      }`,
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.order = 11;
  engine.register(mesh);
  mesh.visible = false;
  return {
    group: mesh, radii,
    update(t, hits) {
      const u = mat.uniforms;
      let n = 0;
      for (const h of recentHits(hits, t, 1.0, 1e9)) u.uHits.value[n++].set(h.dir.x, h.dir.y, h.dir.z, h.t);
      u.uNum.value = n;
      mesh.visible = n > 0;
      return mesh.visible;
    },
  };
}
