// ───────────────────────────── sky, environment & lights ─────────────────────────────
const SUN_DIR = new THREE.Vector3(-0.74, 0.43, 0.52).normalize();

const NOISE_GLSL = `
  float sh1(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.37, 0.71)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float sn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(sh1(i), sh1(i + vec3(1,0,0)), f.x), mix(sh1(i + vec3(0,1,0)), sh1(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(sh1(i + vec3(0,0,1)), sh1(i + vec3(1,0,1)), f.x), mix(sh1(i + vec3(0,1,1)), sh1(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float sfbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * sn3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;

function makeSkyBackground() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: {
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uTime: U.uTime, uPitch: { value: 0.5 }, uTanHalf: { value: 0.23 },
    },
    vertexShader: `varying vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.999999, 1.0); }`,
    fragmentShader: `
      uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform float uTime; uniform float uPitch; uniform float uTanHalf;
      varying vec2 vNdc;
      ${NOISE_GLSL}
      vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
      void main() {
        vec4 v = uInvProj * vec4(vNdc, 0.5, 1.0);
        vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
        float elev = asin(clamp(dir.y, -1.0, 1.0));
        float az = atan(dir.x, -dir.z);
        // 0 at the bottom edge of the frame, 1 at the top edge
        float h = clamp((elev + uPitch) / (2.0 * atan(uTanHalf)) + 0.5, -0.2, 1.2);
        vec3 c;
        c = mix(srgb(98.,62.,128.), srgb(170.,82.,130.), smoothstep(-0.08, 0.09, h));
        c = mix(c, srgb(234.,114.,108.), smoothstep(0.09, 0.215, h));
        c = mix(c, srgb(255.,158.,98.), smoothstep(0.215, 0.31, h));
        c = mix(c, srgb(240.,121.,128.), smoothstep(0.31, 0.43, h));
        c = mix(c, srgb(199.,108.,164.), smoothstep(0.43, 0.545, h));
        c = mix(c, srgb(133.,106.,188.), smoothstep(0.545, 0.67, h));
        c = mix(c, srgb(72.,96.,180.), smoothstep(0.67, 0.795, h));
        c = mix(c, srgb(38.,68.,152.), smoothstep(0.795, 0.905, h));
        c = mix(c, srgb(16.,34.,100.), smoothstep(0.905, 1.04, h));
        // sunset glow low on the sun side
        vec2 g = vec2((az + 0.30) * 2.3, (h - 0.23) * 4.4);
        c += srgb(255.,164.,80.) * exp(-dot(g, g)) * 0.34;
        // long painterly cloud streaks
        float aq = az * 1.0 + sin(uTime * 0.5235988) * 0.012;
        vec3 q = vec3(aq * 4.2, elev * 24.0, 0.0);
        float n = sfbm(q + vec3(sfbm(q * 1.9 + 4.0) * 1.7, 0.0, 0.0));
        float band = smoothstep(0.04, 0.2, h) * (1.0 - smoothstep(0.55, 0.78, h));
        float cl = smoothstep(0.47, 0.74, n) * band;
        float lit = smoothstep(0.50, 0.80, sfbm(q + vec3(0.0, 0.55, 0.0) + vec3(sfbm(q * 1.9 + 4.0) * 1.7, 0.0, 0.0)));
        vec3 cloudCol = mix(srgb(255.,188.,142.), srgb(138.,88.,158.), clamp(lit * 1.1, 0.0, 1.0));
        c = mix(c, cloudCol, cl * 0.66);
        // high wisps
        float w = sfbm(vec3(aq * 7.0 + elev * 9.0, elev * 42.0 - aq * 3.0, 3.3));
        c = mix(c, srgb(214.,176.,226.), smoothstep(0.56, 0.82, w) * smoothstep(0.60, 0.74, h) * (1.0 - smoothstep(0.86, 0.98, h)) * 0.34);
        // soft cloud sea far below
        vec2 sp = dir.xz / max(0.12, -dir.y) * 2.4;
        float sea = sfbm(vec3(sp * 1.25 + vec2(sin(uTime * 0.5235988), cos(uTime * 0.5235988)) * 0.03, 1.0));
        float seaMask = 1.0 - smoothstep(0.02, 0.30, h);
        c = mix(c, mix(srgb(184.,104.,150.), srgb(246.,172.,156.), smoothstep(0.5, 0.8, sea)), smoothstep(0.44, 0.74, sea) * seaMask * 0.72);
        // first stars
        vec2 sc = vec2(az, elev) * 190.0;
        vec2 cell = floor(sc);
        float s = sh1(vec3(cell, 4.0));
        if (s > 0.988) {
          vec2 o = fract(sc) - 0.5 - (vec2(sh1(vec3(cell, 1.0)), sh1(vec3(cell, 2.0))) - 0.5) * 0.7;
          float tw = 0.65 + 0.35 * sin(uTime * 0.5235988 * (3.0 + floor(s * 900.0 - 889.0)) + s * 400.0);
          c += vec3(0.9, 0.92, 1.0) * smoothstep(0.13, 0.0, length(o)) * tw * smoothstep(0.80, 0.98, h) * 0.9;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}

function makeEnvironment(renderer) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vD;
      vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
      void main() {
        vec3 d = normalize(vD);
        float y = d.y;
        vec3 c = mix(srgb(255.,176.,134.), srgb(226.,142.,186.), smoothstep(0.02, 0.2, y));
        c = mix(c, srgb(124.,134.,208.), smoothstep(0.18, 0.46, y));
        c = mix(c, srgb(52.,84.,166.), smoothstep(0.42, 0.95, y));
        vec3 low = mix(srgb(236.,150.,128.), srgb(112.,84.,128.), smoothstep(0.0, -0.55, y));
        c = mix(c, low, smoothstep(0.03, -0.06, y));
        float s = max(0.0, dot(d, uSun));
        c += vec3(1.0, 0.55, 0.22) * pow(s, 9.0) * 0.9 + vec3(1.0, 0.72, 0.42) * pow(s, 180.0) * 11.0;
        // a few brighter cloud bands give metals something to sparkle with
        float b = smoothstep(0.55, 1.0, sin(atan(d.x, d.z) * 7.0 + y * 13.0) * sin(atan(d.x, d.z) * 3.0 - y * 21.0));
        c += vec3(1.0, 0.72, 0.66) * b * 0.55 * smoothstep(-0.15, 0.05, y) * (1.0 - smoothstep(0.25, 0.6, y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.015);
  pm.dispose();
  return rt.texture;
}

function makeLights(scene) {
  const sun = new THREE.DirectionalLight(0xffb468, 3.9);
  sun.position.copy(SUN_DIR).multiplyScalar(600);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const c = sun.shadow.camera;
  c.left = -245; c.right = 245; c.top = 215; c.bottom = -215; c.near = 150; c.far = 1100;
  sun.shadow.bias = -0.00022;
  sun.shadow.normalBias = 0.32;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x93a6ff, 0xc9776a, 0.78);
  scene.add(hemi);
  // cool-violet sky bounce from the opposite side keeps shadow sides sculpted
  const fill = new THREE.DirectionalLight(0x9a86ff, 0.62);
  fill.position.set(0.8, 0.35, -0.25).multiplyScalar(500);
  scene.add(fill);
  const rimL = new THREE.DirectionalLight(0xff7f9e, 0.55);
  rimL.position.set(0.15, 0.22, -0.96).multiplyScalar(500);
  scene.add(rimL);
  return { sun, hemi, fill, rimL };
}
