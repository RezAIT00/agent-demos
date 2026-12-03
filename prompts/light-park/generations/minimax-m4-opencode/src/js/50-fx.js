// ---------------------------------------------------------------- sky
const MOON_DIR = new THREE.Vector3(-0.1558, -0.0872, -0.9837).normalize();
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uTime: UNI.uTime, uMoon: { value: MOON_DIR } },
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `
uniform float uTime;
uniform vec3 uMoon;
varying vec3 vDir;
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zen = vec3(0.006, 0.008, 0.034);
  vec3 mid = vec3(0.018, 0.019, 0.076);
  vec3 hor = vec3(0.052, 0.046, 0.148);
  vec3 low = vec3(0.014, 0.016, 0.056);
  vec3 col;
  if (h > 0.0) col = mix(hor, mix(mid, zen, smoothstep(0.15, 0.9, h)), smoothstep(0.0, 0.25, h));
  else col = mix(hor, mix(low, vec3(0.006, 0.008, 0.032), smoothstep(0.3, 1.0, -h)), smoothstep(0.0, 0.35, -h));
  float neb = n3(d * 3.0 + 7.0) * n3(d * 7.0 - 3.0);
  col += vec3(0.026, 0.013, 0.055) * smoothstep(0.3, 0.65, neb);
  vec3 p = d * 190.0, ip = floor(p), fp = fract(p) - 0.5;
  vec3 o = (h33(ip) - 0.5) * 0.7;
  float rnd = h13(ip + 3.7);
  float star = (1.0 - smoothstep(0.0, 0.17, length(fp - o))) * step(0.925, rnd);
  float tw = 0.72 + 0.28 * sin(uTime * (1.4 + rnd * 3.0) + rnd * 40.0);
  vec3 sc = mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.9, 0.76), h13(ip + 9.1));
  col += sc * star * tw * (0.55 + 2.4 * pow(rnd, 9.0));
  float ang = acos(clamp(dot(d, uMoon), -1.0, 1.0));
  float R = 0.043;
  float disc = 1.0 - smoothstep(R - 0.0035, R, ang);
  float crater = 0.78 + 0.26 * n3(d * 70.0) - 0.3 * smoothstep(0.48, 0.7, n3(d * 42.0 + 5.0));
  col = mix(col, vec3(0.8, 0.84, 0.97) * crater, disc);
  col += vec3(0.2, 0.27, 0.48) * exp(-ang * 11.0) * 0.5;
  col += vec3(0.08, 0.11, 0.24) * exp(-ang * 2.8) * 0.3;
  gl_FragColor = vec4(col, 1.0);
}`,
});
const SKY = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), skyMat);
SKY.frustumCulled = false;
SKY.renderOrder = -10;

// ---------------------------------------------------------------- water (planar mirror)
const WaterShader = {
  name: 'WaterShader',
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uWaveR: { value: -50 }, uWaveAmp: { value: 0 }, uWaveCol: { value: new THREE.Color(0.72, 0.9, 1.0) },
    uDeep: { value: new THREE.Color(0.02, 0.045, 0.075) }, uStretch: { value: 2.6 },
  }]),
  vertexShader: `
uniform mat4 textureMatrix;
attribute vec3 aLight;
varying vec4 vUv;
varying vec3 vLight;
varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vLight = aLight;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform mat4 textureMatrix;
uniform float uStretch;
uniform float uTime;
uniform float uWaveR;
uniform float uWaveAmp;
uniform vec3 uWaveCol;
uniform vec3 uDeep;
varying vec4 vUv;
varying vec3 vLight;
varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec2 w = vW.xz;
  vec2 rip = vec2(sin(w.x * 1.7 + uTime * 1.3) + sin(w.y * 2.3 - uTime * 1.1), sin(w.y * 1.9 + uTime * 0.9) + sin(w.x * 2.7 + uTime * 1.4)) * 0.0012;
  vec3 V = normalize(cameraPosition - vW);
  vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
  vec3 R2 = normalize(vec3(R.x, R.y * uStretch, R.z));
  vec3 Q = vW + R2 * 260.0;
  vec4 uv = textureMatrix * vec4(Q.x, -Q.z, Q.y - 0.55, 1.0);
  uv.xy += rip * uv.w;
  vec3 refl = texture2DProj(tDiffuse, uv).rgb;
  float fres = pow(1.0 - max(V.y, 0.0), 3.0);
  vec3 body = uDeep * (vec3(0.3, 0.36, 0.6) + vLight * 0.55);
  vec3 col = mix(body, refl, 0.74 + 0.24 * fres) + vLight * 0.012;
  float wr = (length(w) - uWaveR) / 2.2;
  col += uWaveCol * exp(-wr * wr) * uWaveAmp * 0.4;
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`,
};
function buildWater() {
  const pos = [], idx = [];
  let n = 0;
  for (let i = 0; i < WATER.length; i += 2) {
    const x = WATER[i], z = WATER[i + 1];
    pos.push(x, -z, 0, x + 1, -z, 0, x + 1, -z - 1, 0, x, -z - 1, 0);
    idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const water = new Reflector(g, { textureWidth: 3072, textureHeight: 1728, clipBias: 0.02, shader: WaterShader, multisample: 0 });
  const WIDE = new THREE.PerspectiveCamera(110, W / H, 2, 2600);
  WIDE.updateProjectionMatrix();
  const savedProj = new THREE.Matrix4();
  const origBefore = water.onBeforeRender;
  water.onBeforeRender = function (renderer, scene, camera) {
    savedProj.copy(camera.projectionMatrix);
    camera.projectionMatrix.copy(WIDE.projectionMatrix);
    origBefore.call(this, renderer, scene, camera);
    camera.projectionMatrix.copy(savedProj);
  };
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.55;
  water.material.fog = true;
  water.material.uniforms.uTime = UNI.uTime;
  water.material.uniforms.uWaveR = UNI.uWaveR;
  water.material.uniforms.uWaveAmp = UNI.uWaveAmp;
  water.material.uniforms.uWaveCol = UNI.uWaveCol;
  water.frustumCulled = false;
  SCENE.add(water);
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  const wp = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) { wp[i] = pos[i]; wp[i + 1] = 0.55; wp[i + 2] = -pos[i + 1]; }
  LIT.add(wp, nor, 1);
  return water;
}

// ---------------------------------------------------------------- haze sheets (lit by the CPU light field)
function makeNoiseTex() {
  const N = 128, d = new Uint8Array(N * N * 4);
  const tile = (x, y, f) => {
    let s = 0, a = 0.5;
    for (let o = 0; o < 4; o++) {
      const fx = x * f, fy = y * f, per = Math.round(f);
      const xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const h = (i, j) => hash3(((i % per) + per) % per, ((j % per) + per) % per, o * 17 + 3);
      const p = h(xi, yi), q = h(xi + 1, yi), r = h(xi, yi + 1), s2 = h(xi + 1, yi + 1);
      s += a * (p + (q - p) * u + (r - p) * v + (p - q - r + s2) * u * v);
      f *= 2; a *= 0.5;
    }
    return s;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = Math.round(clamp(tile(x / N, y / N, 4) * 1.5, 0, 1) * 255);
    const k = (y * N + x) * 4;
    d[k] = v; d[k + 1] = v; d[k + 2] = v; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
function buildHaze() {
  const noise = makeNoiseTex();
  const pos = [], idx = [];
  let n = 0;
  const STEP = 4, R = 68;
  for (const y of [3.5, 7.5, 12.5]) {
    for (let z = -R; z < R; z += STEP) for (let x = -R; x < R; x += STEP) {
      pos.push(x, y, z, x + STEP, y, z, x + STEP, y, z + STEP, x, y, z + STEP);
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
      n += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uNoise: { value: noise }, uTime: UNI.uTime, uGain: { value: 0.014 } },
    vertexShader: `
attribute vec3 aLight;
varying vec3 vL;
varying vec3 vW;
void main() { vL = aLight; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
uniform sampler2D uNoise;
uniform float uTime;
uniform float uGain;
varying vec3 vL;
varying vec3 vW;
void main() {
  vec2 uv = vW.xz * 0.02;
  float n = texture2D(uNoise, uv + vec2(uTime * 0.004, uTime * 0.0025)).r;
  n *= texture2D(uNoise, uv * 2.3 - vec2(uTime * 0.006, 0.0)).r * 2.4;
  float edge = 1.0 - smoothstep(50.0, 67.0, length(vW.xz));
  gl_FragColor = vec4(vL * (n * uGain * edge), 1.0);
}`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(1);
  SCENE.add(mesh);
  LIT.add(new Float32Array(pos), new Float32Array(pos.length), 4);
  return mesh;
}

// ---------------------------------------------------------------- soft additive sprites (steam, mist, smoke)
const SPR = { cap: 400, n: 0, pos: new Float32Array(400 * 3), size: new Float32Array(400), col: new Float32Array(400 * 3) };
function buildSprites() {
  const plane = new THREE.PlaneGeometry(2, 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(SPR.pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(SPR.size, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aCol', new THREE.InstancedBufferAttribute(SPR.col, 3).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    vertexShader: `
attribute vec3 aPos; attribute float aSize; attribute vec3 aCol;
varying vec2 vUv; varying vec3 vCol;
void main() {
  vUv = position.xy; vCol = aCol;
  vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
  mv.xy += position.xy * aSize;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
varying vec2 vUv; varying vec3 vCol;
void main() {
  float a = 1.0 - smoothstep(0.0, 1.0, length(vUv));
  gl_FragColor = vec4(vCol * a * a, 1.0);
}`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  SCENE.add(mesh);
  SPR.mesh = mesh;
}
function spr(x, y, z, size, r, g, b) {
  if (SPR.n >= SPR.cap) return;
  const k = SPR.n * 3;
  SPR.pos[k] = x; SPR.pos[k + 1] = y; SPR.pos[k + 2] = z;
  SPR.size[SPR.n] = size;
  SPR.col[k] = r; SPR.col[k + 1] = g; SPR.col[k + 2] = b;
  SPR.n++;
}
function updateSprites(t) {
  SPR.n = 0;
  const on = onAt(t, 26, 1000);
  for (let i = 0; i < 5; i++) {
    const cx = -10 + i * 5;
    for (let k = 0; k < 6; k++) {
      const ph = fract(t * 0.33 + k / 6 + i * 0.13);
      const f = (1 - ph) * 0.42 * on;
      spr(cx + Math.sin(t * 0.8 + k * 2 + i) * 0.5, 2.2 + ph * 5.0, 28.3 + Math.cos(t * 0.6 + k) * 0.3, 0.7 + ph * 1.7, 1.0 * f, 0.72 * f, 0.45 * f);
    }
  }
  const fo = 0.3 + 0.7 * onAt(t, Math.hypot(FALL.x, FALL.z), 120);
  for (let k = 0; k < 26; k++) {
    const h1 = hash2(k, 71), h2 = hash2(k, 72), h3 = hash2(k, 73);
    const y = -24 - h1 * 30 + Math.sin(t * 0.5 + k) * 1.5;
    const out = 2.5 + h2 * 8 + (t * 0.5) % 3;
    const c = pal(y * 0.03 + t * 0.4, 1);
    const f = 0.2 * fo * (0.6 + 0.4 * Math.sin(t * 0.9 + k * 1.3));
    spr(FALL.x + FALL.dx * out + (h3 - 0.5) * 7, y, FALL.z + FALL.dz * out + (h2 - 0.5) * 7, 4.5 + h1 * 5, c[0] * f, c[1] * f, c[2] * f);
  }
  for (let k = 0; k < JETS.length; k++) {
    const J = JETS[k], c = pal(k / 9 + t * 0.22, 1), on2 = onAt(t, 11, 9), H = jetHeight(k, t);
    const f = 0.1 * on2 * (0.6 + H * 0.08);
    spr(J.x, 1.2 + H * 0.3, J.z, 2.6, c[0] * f, c[1] * f, c[2] * f);
  }
  const onT = onAt(t, 0, 1);
  spr(0, TOWER.crystalY, 0, 9, 0.4 * onT, 0.55 * onT, 0.8 * onT);
  // firework smoke lit by the bursts
  let sr = 0.003, sg = 0.004, sb = 0.007;
  for (const F of FW) {
    const tau = t - F.T;
    if (tau < 0 || tau > 1.7) continue;
    const k = clamp(1 - tau / 1.6, 0, 1);
    const fl = Math.exp(-tau * 2.4) * 0.03 + Math.pow(k, 1.15) * 0.014;
    sr += F.c[0] * fl; sg += F.c[1] * fl; sb += F.c[2] * fl;
  }
  for (const F of FW) {
    const tau = t - F.T;
    if (tau < 0) continue;
    for (let k = 0; k < 5; k++) {
      const h1 = hash2(F.seed * 7 + k, 1) - 0.5, h2 = hash2(F.seed * 7 + k, 2) - 0.5, h3 = hash2(F.seed * 7 + k, 3) - 0.5;
      const a = clamp(tau / 0.5, 0, 1) * clamp((2.6 - tau) / 1.2, 0, 1);
      spr(F.x + h1 * (10 + tau * 5), F.y + h2 * (8 + tau * 4) - tau * 0.8, F.z + h3 * 9, 5 + tau * 3.5, sr * a, sg * a, sb * a);
    }
  }
  SPR.mesh.geometry.instanceCount = SPR.n;
  SPR.mesh.geometry.attributes.aPos.needsUpdate = true;
  SPR.mesh.geometry.attributes.aSize.needsUpdate = true;
  SPR.mesh.geometry.attributes.aCol.needsUpdate = true;
}
