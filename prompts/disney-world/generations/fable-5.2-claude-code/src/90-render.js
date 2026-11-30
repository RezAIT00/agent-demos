// ═════════ RENDERER, LIGHT, SKY, POST, CAMERA ═════════
const SIZE = RENDER ? (+QS.get('size') || 1080) : Math.min(innerWidth, innerHeight);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: RENDER, powerPreference: 'high-performance' });
renderer.setPixelRatio(RENDER ? 1 : Math.min(devicePixelRatio || 1, 2));
renderer.setSize(SIZE, SIZE);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +QS.get('exp') || 1.1;
document.getElementById('stage').appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(24, 1, 250, 5000);

// golden-hour sun: low, warm, from the front-right
const SUN_AZ = 44 * Math.PI / 180, SUN_EL = 27 * Math.PI / 180;
const sunDir = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL));
const sun = new THREE.DirectionalLight(0xffc38a, 3.3);
sun.position.copy(sunDir).multiplyScalar(700).add(new THREE.Vector3(0, -20, 0)); sun.target.position.set(0, -20, 0);
sun.castShadow = true; sun.shadow.mapSize.set(RENDER ? 8192 : 4096, RENDER ? 8192 : 4096);
{ const c = sun.shadow.camera; c.left = -275; c.right = 275; c.top = 285; c.bottom = -285; c.near = 150; c.far = 1300; c.updateProjectionMatrix(); }
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.45; sun.shadow.radius = RENDER ? 7 : 3.5;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x9db0ff, 0xffb080, 1.3); scene.add(hemi);
// warm uplights: the castle and Main Street beginning to glow at dusk
{ const c1 = new THREE.PointLight(0xffc98a, 560, 150, 1.7); c1.position.set(0, 30, 28); const c2 = new THREE.PointLight(0xffb070, 200, 90, 1.7); c2.position.set(0, 16, 52); const c3 = new THREE.PointLight(0xffd6a0, 420, 130, 1.7); c3.position.set(-36, 64, 10); scene.add(c1, c2, c3); }
const fill = new THREE.DirectionalLight(0xa8b6ff, 0.42); fill.position.set(-sunDir.x, 0.55, -sunDir.z * 0.4).multiplyScalar(500); scene.add(fill);

// sky dome: art-directed gradient (peach → pink → violet → deep blue), follows the camera
const sky = new THREE.Mesh(new THREE.SphereGeometry(3600, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: new THREE.Vector2(sunDir.x, sunDir.z).normalize() }, uTime: U.uTime },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec3 vD; uniform vec2 uSun; uniform float uTime;
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec3 d = normalize(vD);
      float g = clamp((d.y + 0.775) / 0.40, 0.0, 1.0);
      vec3 c0 = vec3(1.12, 0.50, 0.20), c1 = vec3(1.00, 0.33, 0.37), c2 = vec3(0.50, 0.21, 0.56), c3 = vec3(0.10, 0.12, 0.42), c4 = vec3(0.022, 0.035, 0.17);
      vec3 c = mix(c0, c1, smoothstep(0.0, 0.26, g));
      c = mix(c, c2, smoothstep(0.2, 0.5, g));
      c = mix(c, c3, smoothstep(0.42, 0.74, g));
      c = mix(c, c4, smoothstep(0.7, 1.0, g));
      float az = dot(normalize(d.xz), uSun);
      float glow = pow(max(az, 0.0), 3.0);
      c += vec3(1.0, 0.55, 0.18) * glow * (1.0 - smoothstep(0.0, 0.62, g)) * 0.55;
      c += vec3(0.5, 0.16, 0.25) * glow * smoothstep(0.2, 0.5, g) * (1.0 - smoothstep(0.5, 0.9, g)) * 0.35;
      // soft far cloud bands low in the frame
      float a = atan(d.z, d.x);
      float band = vn(vec2(a * 5.0, g * 14.0)) * 0.6 + vn(vec2(a * 11.0 + 3.0, g * 30.0)) * 0.4;
      float cl = smoothstep(0.52, 0.8, band) * (1.0 - smoothstep(0.05, 0.42, g));
      c = mix(c, vec3(1.0, 0.66, 0.44) * (0.9 + 0.5 * glow), cl * 0.5);
      c *= 1.12;
      c += (h21(gl_FragCoord.xy * 0.37) - 0.5) * 0.012;
      gl_FragColor = vec4(c, 1.0);
    }`
}));
sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true; scene.add(sky);

// post chain: MSAA beauty → GTAO → bloom → ACES output
const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: QS.get('msaa') ? +QS.get('msaa') : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(SIZE, SIZE);
composer.addPass(new RenderPass(scene, camera));
const PXW = SIZE * renderer.getPixelRatio();
// GTAOPass builds its denoise noise with Math.random(): seed it so every page load renders identical pixels
const _mathRandom = Math.random; Math.random = mulberry32(20261130);
const gtao = new GTAOPass(scene, camera, PXW, PXW);
Math.random = _mathRandom;
gtao.updateGtaoMaterial({ radius: 5.5, distanceExponent: 1.4, thickness: 3.0, scale: 1.15, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 16 });
gtao.blendIntensity = 0.9;
{ const ov = gtao.overrideVisibility.bind(gtao); gtao.overrideVisibility = function () { ov(); scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); }; }
if (QS.get('noao') !== '1') composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(PXW, PXW), 0.34, 0.62, 0.92);
if (QS.get('nobloom') !== '1') composer.addPass(bloom);
// gentle cinematic vignette (in linear HDR, before tone mapping)
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float v = 1.0 - 0.26 * smoothstep(0.36, 0.8, length(vUv - 0.5)); gl_FragColor = vec4(c.rgb * v, c.a); }' }));
composer.addPass(new OutputPass());

// camera: slow ±25° swing about the castle axis with a light push-in; exactly periodic over LOOP
const CAM = { dist: 1035, el: 36 * Math.PI / 180, ty: -5, swing: 25 * Math.PI / 180 };
let camOverride = QS.get('cam') ? QS.get('cam').split(',').map(Number) : null;
const camInitial = camOverride;
window.__setCam = (s) => { camOverride = s ? s.split(',').map(Number) : camInitial; };
function poseCamera(t) {
  if (camOverride) { const c = camOverride; camera.position.set(c[0], c[1], c[2]); camera.fov = c[6] || 24; camera.near = 4; camera.updateProjectionMatrix(); camera.lookAt(c[3], c[4], c[5]); }
  else {
    const p = TAU * t / LOOP, th = CAM.swing * Math.sin(p), dist = CAM.dist * (1 - 0.045 * (0.5 - 0.5 * Math.cos(p))), el = CAM.el + 0.012 * Math.sin(p * 2);
    if (camera.near !== 250) { camera.near = 250; camera.fov = 24; camera.updateProjectionMatrix(); }
    camera.position.set(Math.sin(th) * Math.cos(el) * dist, CAM.ty + Math.sin(el) * dist, Math.cos(th) * Math.cos(el) * dist);
    camera.lookAt(0, CAM.ty, 0);
  }
  camera.updateMatrixWorld(); sky.position.copy(camera.position);
}
function renderAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  U.uTime.value = t;
  for (let i = 0; i < updaters.length; i++) updaters[i](t);
  poseCamera(t);
  renderer.shadowMap.needsUpdate = true;
  composer.render();
}
window.renderAt = renderAt;
window.__info = { build_ms: Math.round(performance.now() - T0), faces: scene.userData.faces || 0 };
{ const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); window.__info.gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }
document.getElementById('load').remove();
if (RENDER) {
  // Warm-up: shortly after context creation one early frame can differ in a few isolated edge pixels (GPU driver settling).
  // Draw and present a handful of throw-away frames first so that every renderAt(t) issued after __ready is bit-exact.
  for (let i = 0; i < 16; i++) { renderAt(i * 0.731); await new Promise((r) => setTimeout(r, 120)); }
  renderAt(+QS.get('t') || 0); window.__ready = true;
}
else {
  addEventListener('resize', () => { const s = Math.min(innerWidth, innerHeight); renderer.setSize(s, s); composer.setSize(s, s); });
  const loop = () => { renderAt((performance.now() / 1000) % LOOP); requestAnimationFrame(loop); };
  window.__ready = true; requestAnimationFrame(loop);
}
