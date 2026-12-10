// ───────────────────────── particles: every one a pure function of time ─────────────────────────
const P_SMOKE = 0, P_LEAF = 1, P_CHAFF = 2, P_BEE = 3, P_MIST = 4, P_DROP = 5, P_SPRAY = 6, P_CAR = 7, P_FOOT = 8;

const PART_VERT = /* glsl */`
precision highp float;
in vec4 aP0;   // base position, kind
in vec4 aP1;   // seed, size, a, b
in vec4 aC;    // colour / velocity, c
uniform float uTime;
uniform float uPixel;
uniform vec4 uRear;      // combine tail position
uniform vec3 uRearDir;
uniform vec2 uNear;
out vec2 vUv;
out vec3 vWorld;
out vec4 vCol;
out float vAlpha;
out float vSoft;
flat out int vKind;
flat out float vSeed;
float riverV(float u){ return 5322.0 + 0.35 * u + 14.0 * sin(u / 37.0); }
void main(){
  int kind = int(aP0.w + 0.5);
  float seed = aP1.x, size = aP1.y;
  vec3 c = aP0.xyz;
  float alpha = 1.0;
  float soft = 0.6;
  vec4 col = aC;
  vec2 stretch = vec2(1.0);
  bool tumble = false;
  float minPix = 0.0;
  if (kind == ${P_SMOKE}) {
    float L = 7.0, age = fract(uTime / L + seed) * L;
    c += vec3(0.50 * age + sin(age * 1.1 + seed * 30.0) * 0.14 * age, age * 1.15, 0.20 * age + cos(age * 0.9 + seed * 17.0) * 0.1 * age);
    size = 0.30 + age * 0.40;
    alpha = 0.62 * smoothstep(0.0, 0.5, age) * pow(1.0 - age / L, 1.4);
    soft = 1.0;
  } else if (kind == ${P_LEAF}) {
    float L = aP1.z, age = fract(uTime / L + seed) * L;
    c += vec3(sin(age * 1.3 + seed * 40.0) * 1.0 + age * 0.45, -age * aP1.w, cos(age * 1.7 + seed * 23.0) * 0.8);
    alpha = smoothstep(0.0, 0.8, age) * smoothstep(L, L - 0.8, age);
    tumble = true; soft = 0.15;
  } else if (kind == ${P_CHAFF}) {
    float L = 2.3, age = fract(uTime / L + seed) * L;
    vec3 side = vec3(-uRearDir.z, 0.0, uRearDir.x);
    c = uRear.xyz - uRearDir * (2.6 * age + 1.4 * age * aP1.z) + side * (aP1.w - 0.5) * (2.4 + 3.0 * age);
    c.y += 1.2 + (1.6 + 2.2 * fract(seed * 7.7)) * age - 2.1 * age * age;
    alpha = smoothstep(0.0, 0.12, age) * smoothstep(L, L - 0.7, age);
    if (aC.w > 0.5) { size = 0.5 + age * 1.5; alpha *= 0.16; c.y = uRear.y + 1.0 + age * 0.8; soft = 2.0; }
  } else if (kind == ${P_BEE}) {
    float w = 1.6 + seed * 2.2;
    c += vec3(sin(uTime * w + seed * 71.0) * 0.45 + sin(uTime * w * 2.6 + seed * 9.0) * 0.12,
              0.10 + sin(uTime * w * 1.7 + seed * 33.0) * 0.17,
              cos(uTime * w * 0.9 + seed * 13.0) * 0.45 + cos(uTime * w * 3.1) * 0.08);
    soft = 0.08;
  } else if (kind == ${P_MIST}) {
    c += vec3(sin(uTime * 0.07 + seed * 20.0) * 3.0 + uTime * aP1.z, sin(uTime * 0.11 + seed * 5.0) * 0.8, cos(uTime * 0.06 + seed * 11.0) * 2.5);
    alpha = aP1.w;
    float d = length(c - cameraPosition);
    alpha *= smoothstep(size * 0.35, size * 2.2, d);
    soft = size * 0.45;
  } else if (kind == ${P_DROP} || kind == ${P_SPRAY}) {
    float age = uTime - aP1.z - seed * aP1.w;
    if (age < 0.0 || age > 4.5) { alpha = 0.0; }
    else if (kind == ${P_DROP}) {
      c += aC.xyz * age + vec3(0.0, -4.9 * age * age, 0.0);
      alpha = 0.9 * smoothstep(0.0, 0.05, age) * smoothstep(-0.4, 0.1, c.y);
    } else {
      c += aC.xyz * (1.0 - exp(-1.3 * age)) / 1.3 + vec3(0.0, -0.9 * age * age, 0.0);
      size *= 1.0 + age * 1.5;
      alpha = 0.55 * exp(-age * 1.05) * smoothstep(0.0, 0.08, age);
    }
    col = vec4(0.9, 0.95, 1.0, 0.0);
    soft = kind == ${P_DROP} ? 0.1 : 1.2;
  } else if (kind == ${P_FOOT}) {
    float L = aP1.z, age = fract(uTime / L + seed) * L;
    c += aC.xyz * age + vec3(0.0, -aP1.w * age * age, 0.0);
    size *= 0.6 + age / L * 2.4;
    alpha = aC.w * smoothstep(0.0, 0.25, age) * pow(1.0 - age / L, 1.3);
    col = vec4(0.92, 0.96, 1.0, 0.0);
    soft = 1.5;
  } else if (kind == ${P_CAR}) {
    float mode = aP0.z, range = aP1.w, speed = aP1.z;
    float s = mod(seed * range + uTime * speed, range);
    float u = aP0.x + (mode > 0.5 ? s : 0.0);
    float v = aP0.y + (mode > 0.5 ? 0.0 : s);
    float a = uCityAz + u / v;
    c = vec3(v * sin(a), 2.62, -v * cos(a));
    alpha = smoothstep(0.0, 3.0, s) * smoothstep(range, range - 3.0, s);
    float dr = abs(v - riverV(u));
    if (aC.w < 0.5) alpha *= smoothstep(11.0, 13.5, dr);
    else if (dr < 13.0) c.y += 0.5 * smoothstep(13.0, 8.0, dr);
    minPix = 1.3; soft = 0.35;
  }
  float dist = length(c - cameraPosition);
  if (kind == ${P_LEAF}) { alpha *= smoothstep(uNear.x, uNear.y, dist); }
  if (minPix > 0.0) {
    float need = dist * uPixel * minPix;
    if (need > size) { alpha *= (size * size) / (need * need) * 0.5 + 0.5 * size / need; size = need; }
  }
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 q = position.xy;
  vec3 wp;
  if (tumble) {
    float a1 = uTime * (1.4 + seed * 2.0) + seed * 50.0, a2 = uTime * (0.9 + seed) + seed * 17.0;
    vec3 e1 = vec3(cos(a2), sin(a1) * 0.5, sin(a2));
    vec3 e2 = vec3(-sin(a2) * cos(a1), sin(a1), cos(a2) * cos(a1));
    wp = c + (normalize(e1) * q.x + normalize(e2) * q.y) * size;
  } else {
    wp = c + (right * q.x * stretch.x + up * q.y * stretch.y) * size;
  }
  vUv = q; vWorld = c; vCol = col; vAlpha = alpha; vSoft = soft; vKind = kind; vSeed = seed;
  gl_Position = alpha <= 0.001 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const PART_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D uScene;
in vec2 vUv;
in vec3 vWorld;
in vec4 vCol;
in float vAlpha;
in float vSoft;
flat in int vKind;
flat in float vSeed;
out vec4 fragColor;
void main(){
  float dist = length(cameraPosition - vWorld);
  float sd = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).a;
  float fade = sat((sd - dist) / vSoft + 0.15);
  if (fade <= 0.0) discard;
  float d = length(vUv);
  vec3 fill; float amb;
  vec3 key = keyLight(vWorld, fill, amb);
  vec3 col; float a = vAlpha * fade;
  if (vKind == ${P_SMOKE} || vKind == ${P_MIST} || vKind == ${P_SPRAY} || vKind == ${P_FOOT}) {
    if (d > 1.0) discard;
    float n = noiseT(vUv * 0.23 + vec2(vSeed * 7.0, vSeed * 3.0 - uTime * 0.02)).r;
    float n2 = noiseT(vUv * 0.61 + vec2(vSeed * 13.0, uTime * 0.03)).g;
    float puff = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.9) * (0.55 + 0.9 * n2);
    a *= sat(puff);
    float lit = 0.75 + 0.35 * vUv.y + (n - 0.5) * 0.3;
    col = vCol.rgb * (key * 0.20 + fill * 1.25) * lit;
    col += vCol.rgb * key * 0.25 * pow(sat(dot(normalize(vWorld - cameraPosition), uKeyDir)), 4.0);
  } else if (vKind == ${P_LEAF}) {
    float ang = atan(vUv.y, vUv.x);
    float edge = 0.70 + 0.28 * pow(abs(cos(ang * 2.5)), 0.6);
    if (length(vUv * vec2(1.0, vCol.w > 0.5 ? 1.5 : 1.05)) > (vCol.w > 0.5 ? 0.9 : edge)) discard;
    col = vCol.rgb * (key * 0.45 + fill * 1.1) * (0.85 + 0.3 * abs(vUv.x));
    col *= 1.0 - 0.28 * smoothstep(0.09, 0.01, abs(vUv.x)) - 0.14 * smoothstep(0.1, 0.01, abs(fract((vUv.y - abs(vUv.x) * 0.8) * 2.4) - 0.5));
  } else if (vKind == ${P_CHAFF}) {
    if (d > 1.0) discard;
    if (vCol.w > 0.5) { a *= smoothstep(1.0, 0.1, d); col = vec3(0.85, 0.66, 0.32) * (key * 0.28 + fill); }
    else col = vCol.rgb * (key * 0.5 + fill);
  } else if (vKind == ${P_BEE}) {
    float body = length(vUv * vec2(1.0, 1.7));
    float wing = min(length((vUv - vec2(-0.1, 0.45)) * vec2(2.3, 1.7)), length((vUv - vec2(0.3, 0.38)) * vec2(2.6, 2.0)));
    if (body < 0.68) {
      float stripe = step(0.5, fract(vUv.x * 2.6 + 0.2));
      col = mix(vec3(0.95, 0.58, 0.03), vec3(0.03, 0.02, 0.01), stripe) * (key * 0.5 + fill);
      a *= smoothstep(0.68, 0.55, body);
    } else if (wing < 0.9) { col = vec3(0.9) * (key * 0.4 + fill); a *= 0.4; }
    else discard;
  } else if (vKind == ${P_DROP}) {
    if (d > 1.0) discard;
    a *= smoothstep(1.0, 0.2, d);
    col = vCol.rgb * (key * 0.30 + fill * 1.45);
  } else {
    if (d > 1.0) discard;
    float g = exp(-d * d * 4.5);
    fragColor = vec4(vCol.rgb * g * a, 0.0);
    return;
  }
  fragColor = vec4(col * a, a);
}
`;

function makeParticles(splashes) {
  const P0 = [], P1 = [], C = [];
  let n = 0;
  const add = (x, y, z, kind, seed, size, a, b, c0, c1, c2, c3) => {
    P0.push(x, y, z, kind); P1.push(seed, size, a, b); C.push(c0, c1, c2, c3); n++;
  };
  const r = rng(8101);
  const at = (L, u, v, dy) => { const [x, z] = world(L, u, v); return [x, heightAt(L, u, v) + dy, z]; };

  // chimney smoke over the village, the farm and the monastery
  const smoke = CHIMNEYS.slice();
  smoke.push(at(YELLOW, FARM.u + 1.5, FARM.v, 8.6));
  smoke.push(at(VIOLET, MONASTERY.u - 4, MONASTERY.v + 3, 15));
  for (const p of smoke) for (let i = 0; i < 26; i++) add(p[0], p[1], p[2], P_SMOKE, (i + r()) / 26, 1, 0, 0, 0.86, 0.84, 0.9, 0);

  // maple leaves drifting down
  const leafCols = [0xd8340c, 0xf06a0a, 0xf8a012, 0xb81c10, 0xe8b820].map(lin);
  for (let i = 0; i < 4200; i++) {
    const v = i < 3000 ? r.range(4590, 4900) : r.range(4350, 5200);
    const hw = halfWidth(ORANGE, v);
    const p = at(ORANGE, r.range(-1, 1) * hw, v, r.range(6, 19));
    const c = r.pick(leafCols);
    add(p[0], p[1], p[2], P_LEAF, r(), r.range(0.09, 0.17), r.range(7, 11), r.range(0.7, 1.3), c[0], c[1], c[2], 0);
  }
  // petals over the wisteria tunnel and the jacaranda avenue
  const petalCols = [0x9a6ae8, 0xb48cf4, 0xe0b8f8, 0x7a4ad8, 0xf2ddff].map(lin);
  for (let i = 0; i < 3200; i++) {
    let p;
    if (i < 1700) {
      const t = r.range(30.2, 32.1), q = CAM(t).pos;
      p = [q[0] + r.range(-7, 7), q[1] + r.range(-0.5, 5), q[2] + r.range(-7, 7)];
    } else {
      const u = JACARANDA_AVENUE.u + r.range(-90, 90);
      p = at(VIOLET, u, JACARANDA_AVENUE.v + 0.35 * (u - JACARANDA_AVENUE.u) + r.range(-12, 12), r.range(3, 12));
    }
    const c = r.pick(petalCols);
    add(p[0], p[1], p[2], P_LEAF, r(), r.range(0.035, 0.07), r.range(6, 10), r.range(0.4, 0.8), c[0], c[1], c[2], 1);
  }
  // straw thrown out behind the combine
  for (let i = 0; i < 900; i++) add(0, 0, 0, P_CHAFF, r(), r.range(0.045, 0.12), r(), r(), 0.95, 0.72, 0.22, i < 90 ? 1 : 0);
  // bees among the sunflowers
  for (let i = 0, k = 0; i < 4000 && k < 300; i++) {
    const v = r.range(4850, 4950), hw = halfWidth(YELLOW, v);
    const u = r.range(-hw + 1, hw - 1);
    if (yellowField(u, v) !== 0) continue;
    const p = at(YELLOW, u, v, r.range(1.9, 2.7));
    add(p[0], p[1], p[2], P_BEE, r(), 0.085, 0, 0, 1, 0.8, 0.1, 0);
    k++;
  }
  // mist lying in the jungle
  for (let i = 0; i < 420; i++) {
    const v = i < 300 ? r.range(4900, 5420) : r.range(3200, 7000);
    const hw = halfWidth(GREEN, v);
    const u = r.range(-1, 1) * (hw - 4);
    if (greenPlateau(u, v) > 0.05 && v < 5400) continue;
    const p = at(GREEN, u, v, r.range(3, 13));
    add(p[0], p[1], p[2], P_MIST, r(), r.range(6, 17), r.range(0.1, 0.5), r.range(0.07, 0.2), 0.88, 0.97, 0.93, 0);
  }
  // thin haze in the canyon floor, over the city river and along the far violet valleys
  for (let i = 0; i < 90; i++) {
    const v = r.range(4300, 5200);
    const [x, z] = world(RED, canyonU(v) + r.range(-6, 6), v);
    add(x, r.range(-18, -9), z, P_MIST, r(), r.range(7, 13), r.range(0.1, 0.4), r.range(0.04, 0.09), 1.0, 0.82, 0.72, 0);
  }
  for (let i = 0; i < 90; i++) {
    const u = r.range(-80, 80);
    const [x, z] = world(INDIGO, u, indigoRiverV(u) + r.range(-9, 9));
    add(x, r.range(0.5, 3.5), z, P_MIST, r(), r.range(5, 10), r.range(0.1, 0.3), r.range(0.07, 0.13), 0.65, 0.5, 1.0, 0);
  }
  for (let i = 0; i < 200; i++) {
    const v = r.range(5700, 7600), hw = halfWidth(VIOLET, v);
    const p = at(VIOLET, r.range(-1, 1) * hw, v, r.range(4, 14));
    if (p[1] > 60) continue;
    add(p[0], p[1], p[2], P_MIST, r(), r.range(25, 55), r.range(0.2, 0.7), r.range(0.07, 0.15), 0.95, 0.9, 1.0, 0);
  }
  // the roar at the foot of the great fall
  for (let i = 0; i < 520; i++) {
    const [x, z] = world(GREEN, FALL.u + r.range(-7, 7), fallLipV(FALL.u) - r.range(3, 8));
    const a = r() * TAU, sp = r.range(0.4, 3.4);
    add(x, GREEN_RIVER_Y + r.range(0, 1.5), z, P_FOOT, r(), r.range(0.7, 2.2), r.range(2.2, 4.5), r.range(0.15, 0.4), Math.cos(a) * sp, r.range(0.8, 4.2), Math.sin(a) * sp, r.range(0.16, 0.4));
  }
  // spray where each edge fall leaps from the cliff
  for (const f of EDGE_FALLS) {
    if (f.topY === undefined) continue;
    for (let i = 0; i < 26; i++) {
      const w = r.range(-0.5, 0.5) * f.width;
      add(f.lip[0] + f.tan[0] * w + f.out[0] * 0.6, f.topY - r.range(0, 1), f.lip[1] + f.tan[2] * w + f.out[2] * 0.6, P_FOOT, r(), r.range(0.4, 1.1), r.range(1.4, 3), 2.4,
        f.out[0] * r.range(0.4, 2.2), r.range(-0.5, 1.4), f.out[2] * r.range(0.4, 2.2), 0.28);
    }
  }
  // whale splashes
  for (const s of splashes) {
    const big = s.power;
    for (let i = 0; i < 1500 * big; i++) {
      const a = r() * TAU, rad = Math.sqrt(r()) * 3.2 * big;
      const out = r.range(0.3, 6.5) * big, up = (r.range(2, 15) * (1 - 0.35 * r())) * Math.sqrt(big);
      add(s.x + Math.cos(a) * rad, 0.0, s.z + Math.sin(a) * rad, P_DROP, r(), r.range(0.03, 0.13), s.t0, 0.45, Math.cos(a) * out, up, Math.sin(a) * out, 0);
    }
    for (let i = 0; i < 230 * big; i++) {
      const a = r() * TAU, rad = Math.sqrt(r()) * 3.6 * big;
      const out = r.range(0.5, 5) * big, up = r.range(1.5, 10) * Math.sqrt(big);
      add(s.x + Math.cos(a) * rad, 0.2, s.z + Math.sin(a) * rad, P_SPRAY, r(), r.range(0.4, 1.3) * big, s.t0, 0.5, Math.cos(a) * out, up, Math.sin(a) * out, 0);
    }
  }
  // rivers of headlights
  const head = [3.2, 2.5, 1.5], tail = [3.4, 0.22, 0.10];
  const hwI = (v) => halfWidth(INDIGO, v);
  const cars = [];       // one body for every pair of lamps (see Traffic)
  for (const [v0, v1, gap, bright] of [[4200, 6500, 13, 1.0], [2200, 4200, 26, 1.25], [6500, 9500, 34, 1.4]]) {
    const range = v1 - v0;
    for (let k = Math.floor((200 - hwI(v1)) / CITY_BU); k * CITY_BU - 200 < hwI(v1); k++) {
      const uc = k * CITY_BU - 200 + 2.6;
      const bridge = BRIDGE_US.some((b) => Math.abs(b - uc) < 4) ? 1 : 0;
      for (const lane of [-1, 1]) {
        const u = uc + lane * 1.25;
        // lane going away shows tail lamps, lane coming back shows headlamps
        const col = lane > 0 ? tail : head;
        const speed = lane * r.range(9, 13);
        for (let s = 0; s < range; s += gap * r.range(0.55, 1.5)) {
          if (Math.abs(u) > hwI(v0 + s) - 2) continue;
          const seed = s / range;
          cars.push({ u, v: v0, mode: 0, seed, speed, range, bridge, tail: lane > 0 });
          for (const side of [-0.42, 0.42]) add(u + side, v0, 0, P_CAR, seed, 0.2, speed, range, col[0] * bright, col[1] * bright, col[2] * bright, bridge);
        }
      }
    }
  }
  for (let m = Math.ceil(4200 / CITY_BV); m * CITY_BV < 6500; m++) {
    const vc = m * CITY_BV + 2.6;
    const hw = hwI(vc) - 2;
    if (Math.abs(vc - indigoRiverV(0)) < 45) continue;
    for (const lane of [-1, 1]) {
      const col = lane > 0 ? head : tail;
      const speed = lane * r.range(7, 11);
      for (let s = 0; s < 2 * hw; s += r.range(9, 24)) {
        cars.push({ u: -hw, v: vc + lane * 1.25, mode: 1, seed: s / (2 * hw), speed, range: 2 * hw, bridge: 1, tail: lane < 0 });
        for (const side of [-0.42, 0.42]) add(-hw, vc + lane * 1.25 + side, 1, P_CAR, s / (2 * hw), 0.18, speed, 2 * hw, col[0], col[1], col[2], 1);
      }
    }
  }

  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP0', new THREE.InstancedBufferAttribute(new Float32Array(P0), 4));
  g.setAttribute('aP1', new THREE.InstancedBufferAttribute(new Float32Array(P1), 4));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4));
  g.instanceCount = n;
  const uniforms = Object.assign({}, U, {
    uScene: { value: null },
    uPixel: { value: 0.0005 },
    uRear: { value: new THREE.Vector4() },
    uRearDir: { value: new THREE.Vector3(0, 0, -1) },
    uCityAz: { value: LANDS[INDIGO].azc },
    uNear: { value: new THREE.Vector2(0.2, 0.9) },
  });
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'uniform float uCityAz;\n' + PART_VERT,
    fragmentShader: PART_FRAG,
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return {
    mesh, uniforms, count: n, cars,
    update(t) {
      const v = combineV(t) - 10;
      const [x, z] = world(YELLOW, COMBINE.u, v);
      const [x2, z2] = world(YELLOW, COMBINE.u, v + 1);
      uniforms.uRear.value.set(x, heightAt(YELLOW, COMBINE.u, v), z, 0);
      uniforms.uRearDir.value.set(x2 - x, 0, z2 - z).normalize();
    },
  };
}
