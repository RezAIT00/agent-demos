// ================= renderer / scene / sky / lights / post =================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COL = new THREE.Color(0xe9cba4);
scene.fog = new THREE.Fog(FOG_COL, 150, 560);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.5, 2200);

// ---- sky dome (generated gradient + sun glow) ----
const SUN_DIR = new THREE.Vector3(-0.62, 0.40, 0.68).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uSun: { value: SUN_DIR.clone() }, uT: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vDir; uniform vec3 uSun; uniform float uT;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y); }
    float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p*=2.03; a*=0.5; } return v; }
    void main(){
      float h = clamp(vDir.y, -1.0, 1.0);
      vec3 zen = vec3(0.30, 0.48, 0.78);
      vec3 hor = vec3(0.99, 0.80, 0.57);
      vec3 col = mix(hor, zen, pow(max(h, 0.0), 0.5));
      col = mix(col, vec3(0.86, 0.72, 0.56), smoothstep(0.0, -0.3, h));
      if (h > 0.015) {
        vec2 uv = vDir.xz / (h + 0.14) * 0.55 + vec2(uT * 0.006, uT * 0.002);
        float c = fbm(uv * 1.6);
        float mask = smoothstep(0.48, 0.7, c) * smoothstep(0.0, 0.06, h);
        col = mix(col, vec3(1.45, 1.32, 1.05), mask * 0.85);
        col *= 1.0 - mask * 0.06;
      }
      float sd = max(dot(vDir, uSun), 0.0);
      col += vec3(1.0, 0.78, 0.48) * pow(sd, 350.0) * 6.0;
      col += vec3(1.0, 0.72, 0.42) * pow(sd, 16.0) * 0.38;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const skyGeo = new THREE.SphereGeometry(1000, 32, 20);
scene.add(new THREE.Mesh(skyGeo, skyMat));

// ---- environment map from the sky (code-generated, no HDRIs) ----
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const m = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(m);
  const rt = pmrem.fromScene(envScene, 0.02, 1, 1500);
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
}

// ---- lights ----
const sun = new THREE.DirectionalLight(0xffdcae, 2.8);
sun.position.copy(SUN_DIR).multiplyScalar(190).add(new THREE.Vector3(0, 0, -5));
sun.target.position.set(0, 0, -5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
sun.shadow.camera.top = 88; sun.shadow.camera.bottom = -72;
sun.shadow.camera.near = 40; sun.shadow.camera.far = 380;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.32;
scene.add(sun, sun.target);

const fill = new THREE.DirectionalLight(0xa8c0e8, 0.22);
fill.position.set(90, 60, -120);
scene.add(fill);

const hemi = new THREE.HemisphereLight(0xbdd0f0, 0x8a6a4e, 0.28);
scene.add(hemi);

// ---- post-processing ----
const params = new URLSearchParams(location.search);
const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType, samples: 4,
});
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
let ssao = null;
if (!params.has('noao')) {
  ssao = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
  ssao.kernelRadius = 1.1;
  ssao.minDistance = 0.0015;
  ssao.maxDistance = 0.09;
  composer.addPass(ssao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.5, 0.5, 0.95);
if (params.has('nobloom')) bloom.strength = 0.0;
composer.addPass(bloom);
composer.addPass(new OutputPass());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---- camera path ----
const CAM_OVERRIDE = params.has('cam') ? params.get('cam').split(',').map(Number) : null;
function poseCamera(t) {
  if (CAM_OVERRIDE) {
    camera.position.set(CAM_OVERRIDE[0], CAM_OVERRIDE[1], CAM_OVERRIDE[2]);
    camera.lookAt(CAM_OVERRIDE[3], CAM_OVERRIDE[4], CAM_OVERRIDE[5]);
    return;
  }
  const s = t / 14;
  const e = 0.16 * s + 0.84 * (s * s * (3 - 2 * s));
  const az = THREE.MathUtils.lerp(-0.36, 0.095, e);
  const r = THREE.MathUtils.lerp(170, 116, e);
  const h = THREE.MathUtils.lerp(46, 37, e);
  const ty = THREE.MathUtils.lerp(13, 21, e);
  const tz = THREE.MathUtils.lerp(2, -4, e);
  camera.position.set(r * Math.sin(az), h, tz + r * Math.cos(az));
  camera.lookAt(0, ty, tz);
}

// ---- frame API ----
const _out = document.createElement('canvas');
_out.width = 1280; _out.height = 720;
const _octx = _out.getContext('2d');
_octx.imageSmoothingEnabled = true;
_octx.imageSmoothingQuality = 'high';

window.renderAt = function (t) {
  poseAll(t);
  composer.render();
};
window.renderAtPNG = function (t) {
  poseAll(t);
  composer.render();
  _octx.drawImage(renderer.domElement, 0, 0, 1280, 720);
  return _out.toDataURL('image/png');
};

if (!params.has('capture')) {
  const t0 = performance.now();
  (function loop() {
    const t = ((performance.now() - t0) / 1000) % 14;
    window.renderAt(t);
    requestAnimationFrame(loop);
  })();
}

// GPU info for the capture harness
{
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__glInfo = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
}