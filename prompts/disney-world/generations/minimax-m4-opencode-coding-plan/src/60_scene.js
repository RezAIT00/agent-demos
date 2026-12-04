// ================================================================ SCENE, LIGHT, POST, CAMERA, MAIN
const canvas = document.getElementById('c');
const boot = document.getElementById('boot'), bootmsg = document.getElementById('bootmsg');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 30, 7000);

// ---- golden hour sun (low, from the front-left) + sky fill
const SUN_AZ = -38 * Math.PI / 180, SUN_EL = 21 * Math.PI / 180;
const sunDir = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL));
const sunTarget = new THREE.Vector3(0, -10, -25);
const sun = new THREE.DirectionalLight(0xffc48a, 3.4);
sun.position.copy(sunDir).multiplyScalar(1000).add(sunTarget);
sun.target.position.copy(sunTarget);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
{ const sc = sun.shadow.camera; sc.left = -450; sc.right = 450; sc.top = 270; sc.bottom = -270; sc.near = 380; sc.far = 1750; }
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.3;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xa9bcf5, 0xdba07e, 0.8));

// ---- sky dome (peach/pink at the horizon grading to deep blue away from it)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: false,
  uniforms: { uSun: { value: sunDir } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w; }`,
  fragmentShader: `
    uniform vec3 uSun; varying vec3 vDir;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
    void main(){
      vec3 d = normalize(vDir);
      float e = asin(clamp(d.y, -1.0, 1.0));
      float a = abs(e);
      float g = clamp((a - 0.16) / 0.62, 0.0, 1.4);
      vec3 peach = vec3(1.00, 0.76, 0.55), pink = vec3(0.97, 0.58, 0.64), lav = vec3(0.60, 0.50, 0.84), blue = vec3(0.22, 0.32, 0.66), deep = vec3(0.06, 0.10, 0.32);
      vec3 col = mix(peach, pink, smoothstep(0.0, 0.26, g));
      col = mix(col, lav, smoothstep(0.20, 0.52, g));
      col = mix(col, blue, smoothstep(0.42, 0.78, g));
      col = mix(col, deep, smoothstep(0.72, 1.15, g));
      float sd = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
      col += vec3(0.50, 0.26, 0.10) * pow(sd, 3.0) * (1.0 - smoothstep(0.0, 0.9, a));
      vec2 q = vec2(atan(d.z, d.x) * 2.4, e * 8.0);
      float c = fbm(q * vec2(1.0, 2.4) + vec2(3.0, 1.0));
      float band = smoothstep(0.50, 0.80, c) * (1.0 - smoothstep(0.10, 0.95, a));
      col = mix(col, vec3(1.0, 0.88, 0.82), band * 0.5);
      gl_FragColor = vec4(pow(col, vec3(2.2)) * 1.15, 1.0);
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat);
sky.frustumCulled = false; sky.renderOrder = -100;
scene.add(sky);
{ // image based fill from the same sky
  const pm = new THREE.PMREMGenerator(renderer);
  const s2 = new THREE.Scene(); s2.add(new THREE.Mesh(sky.geometry, skyMat));
  scene.environment = pm.fromScene(s2, 0, 0.1, 100).texture;
  scene.environmentIntensity = 0.55;
  pm.dispose();
}

// ---- shared materials
const matOpaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.0 });
const matEmis = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.6, 2.6, 2.6) });
const matMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.62, envMapIntensity: 1.0 });
function addVoxMeshes(parent, m, cast = true) {
  const out = [];
  if (m.opaque.attributes.position.count) { const o = new THREE.Mesh(m.opaque, matOpaque); o.castShadow = cast; o.receiveShadow = true; parent.add(o); out.push(o); }
  if (m.emis.attributes.position.count) { const o = new THREE.Mesh(m.emis, matEmis); parent.add(o); out.push(o); }
  if (m.metal.attributes.position.count) { const o = new THREE.Mesh(m.metal, matMetal); o.castShadow = cast; o.receiveShadow = true; parent.add(o); out.push(o); }
  return out;
}

// ---- water (lagoon, lake, rivers): turquoise shallows, sky reflection, sun glint, soft ripples
const waterMat = new THREE.ShaderMaterial({
  transparent: false, lights: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uTime: { value: 0 }, uSun: { value: sunDir.clone() }, uCam: { value: new THREE.Vector3() }, uDbg: { value: 0 } }]),
  vertexShader: `
    attribute float aShore; varying float vShore; varying vec3 vW;
    #include <common>
    #include <shadowmap_pars_vertex>
    void main(){
      vShore = aShore;
      vec3 transformed = position;
      vec3 objectNormal = vec3(0.0, 1.0, 0.0);
      vec3 transformedNormal = normalMatrix * objectNormal;
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
      vW = worldPosition.xyz;
      #include <shadowmap_vertex>
    }`,
  fragmentShader: `
    uniform float uTime; uniform vec3 uSun; uniform vec3 uCam; uniform float uDbg;
    varying float vShore; varying vec3 vW;
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    void main(){
      vec2 p = vW.xz;
      float ph = uTime * 6.2831853 / 12.0;
      vec2 g = vec2(0.0);
      g += vec2(0.80, 0.60) * cos(dot(p, vec2(0.80, 0.60)) * 0.55 + ph * 3.0) * 0.050;
      g += vec2(-0.45, 0.89) * cos(dot(p, vec2(-0.45, 0.89)) * 0.83 + ph * 5.0) * 0.040;
      g += vec2(0.20, -0.98) * cos(dot(p, vec2(0.20, -0.98)) * 1.37 + ph * 8.0) * 0.030;
      g += vec2(0.95, 0.31) * cos(dot(p, vec2(0.95, 0.31)) * 2.30 + ph * 13.0) * 0.018;
      vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 v = normalize(uCam - vW);
      float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 shallow = vec3(0.05, 0.66, 0.62), deep = vec3(0.00, 0.34, 0.56);
      vec3 base = mix(shallow, deep, smoothstep(0.0, 0.8, vShore));
      float sh = getShadowMask();
      float ndl = max(dot(n, uSun), 0.0);
      vec3 col = base * (vec3(0.42, 0.50, 0.66) + vec3(1.25, 0.98, 0.70) * ndl * sh);
      vec3 r = reflect(-v, n);
      vec3 skyc = mix(vec3(1.0, 0.72, 0.56), vec3(0.36, 0.44, 0.86), clamp(r.y * 1.6, 0.0, 1.0));
      col = mix(col, skyc * 0.9, clamp(fres * 0.7 + 0.03, 0.0, 1.0));
      float glint = pow(max(dot(r, uSun), 0.0), 90.0);
      col += vec3(1.6, 1.2, 0.8) * glint * sh;
      // sparkling facets
      vec2 cell = floor(p * 0.7);
      float tw = h21(cell);
      float sp = smoothstep(0.97, 1.0, sin(tw * 6.2831853 + ph * 4.0) * 0.5 + 0.5) * step(0.86, h21(cell + 3.7));
      col += vec3(1.0, 0.95, 0.85) * sp * 0.3 * sh;
      // foam line at the shore
      float foam = (1.0 - smoothstep(0.0, 0.06, vShore)) * (0.6 + 0.4 * sin(ph * 6.0 + p.x * 0.7 + p.y * 0.9));
      col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.75);
      if (uDbg > 0.5 && uDbg < 1.5) col = vec3(sh);
      if (uDbg > 1.5 && uDbg < 2.5) col = base;
      if (uDbg > 2.5) col = vec3(vShore);
      gl_FragColor = vec4(col, 1.0);
    }`,
});

// ---- post: MSAA HDR target -> GTAO -> bloom -> grade -> ACES/sRGB
let composer = null, gtao = null, bloom = null;
function setupPost(w, h, pr) {
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: NOPOST ? 0 : 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (!NOPOST) {
    gtao = new GTAOPass(scene, camera, w * pr, h * pr);
    gtao.updateGtaoMaterial({ radius: 7, distanceExponent: 1.2, thickness: 1.4, scale: 1.25, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.9;
    composer.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(w * pr, h * pr), 0.4, 0.7, 1.4);
    composer.addPass(bloom);
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uSat: { value: 1.16 }, uCon: { value: 1.05 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat; uniform float uCon; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          c.rgb = mix(vec3(l), c.rgb, uSat); c.rgb = max(vec3(0.0), (c.rgb - 0.18) * uCon + 0.18); gl_FragColor = c; }`,
    }));
  }
  composer.addPass(new OutputPass());
  window.__post = { composer, gtao, bloom };
}
function resize() {
  const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight);
  const pr = RENDER ? SS : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---- camera: slow sway orbit (about 50 degrees total) with a very light zoom-in; periodic in 12 s
const CAM = { fov: 28, dist: 1600, el: 30 * Math.PI / 180, swing: 25 * Math.PI / 180, target: new THREE.Vector3(0, 17, -30) };
let camOverride = null;
function camPose(t) {
  const u = t / LOOP;
  const f = Math.asin(0.92 * Math.sin(TAU * u)) / Math.asin(0.92);
  let az = CAM.swing * f, el = CAM.el, dist = CAM.dist * (1 - 0.04 * (0.5 - 0.5 * Math.cos(TAU * u))), tg = CAM.target, fov = CAM.fov;
  if (camOverride) { const o = camOverride; az = o.az; el = o.el; dist = o.dist; tg = o.tg; if (o.fov) fov = o.fov; }
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(tg.x + Math.sin(az) * Math.cos(el) * dist, tg.y + Math.sin(el) * dist, tg.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(tg);
  sky.position.copy(camera.position);
  waterMat.uniforms.uCam.value.copy(camera.position);
}
function renderAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  camPose(t);
  for (const u of UPDATERS) u(t);
  renderer.shadowMap.needsUpdate = true;
  composer.render();
}
function live() { renderAt((performance.now() / 1000) % LOOP); requestAnimationFrame(live); }

// ---- boot
const tick = () => new Promise((r) => setTimeout(r, 0));
async function main() {
  const t0 = performance.now();
  bootmsg.textContent = 'shaping the island…'; await tick();
  const wp = planIsland();
  const t1 = performance.now();
  bootmsg.textContent = 'laying rock strata…'; await tick();
  fillIsland();
  const t2 = performance.now();
  for (const s of STEPS) { bootmsg.textContent = s.name + '…'; await tick(); s.fn(wp); }
  const t3 = performance.now();
  bootmsg.textContent = 'meshing voxels…'; await tick();
  const m = meshVox(vox, { water: true });
  const t4 = performance.now();
  const island = new THREE.Group(); scene.add(island);
  addVoxMeshes(island, m);
  if (m.water) { const w = new THREE.Mesh(m.water, waterMat); w.receiveShadow = true; w.renderOrder = 2; scene.add(w); }

  const w = window.innerWidth, h = window.innerHeight;
  setupPost(w, h, RENDER ? SS : Math.min(window.devicePixelRatio || 1, 1.5));
  resize();
  window.addEventListener('resize', resize);
  UPDATERS.push((t) => { waterMat.uniforms.uTime.value = t; });
  renderAt(0);
  const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  window.__info = { w, h, fps: FPS, duration: LOOP, quads: m.quads, planMs: Math.round(t1 - t0), fillMs: Math.round(t2 - t1), buildMs: Math.round(t3 - t2), meshMs: Math.round(t4 - t3), totalMs: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  window.renderAt = renderAt;
  window.__scene = scene;
  window.__project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [Math.round((v.x * 0.5 + 0.5) * 1080), Math.round((1 - (v.y * 0.5 + 0.5)) * 1080)]; };
  window.__cam = (az, el, dist, tx, ty, tz, fov) => { camOverride = { az: az * Math.PI / 180, el: el * Math.PI / 180, dist, tg: new THREE.Vector3(tx, ty, tz), fov: fov || 0 }; };
  boot.classList.add('done');
  window.__ready = true;
  if (!RENDER) requestAnimationFrame(live);
}
main().catch((e) => { console.error(e); bootmsg.textContent = 'error: ' + e.message; });
