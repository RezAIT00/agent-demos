// ================================================================ RENDERER / LIGHTS / CAMERA
const DURATION = 14;
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
let SS = parseFloat(QS.get('ss') || (QS.has('capture') ? '2' : '1.25'));
const VW = 1280, VH = 720;

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0xe6c9a6, 1);
renderer.domElement.id = 'c';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe2b99a, 0.0008);
const camera = new THREE.PerspectiveCamera(30, VW / VH, 20, 3000);

// sky dome
const SUN_DIR = new THREE.Vector3(-0.75, 0.62, 0.42).normalize();
{
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR.clone() }, res: { value: new THREE.Vector2(1280, 720) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 sunDir; uniform vec2 res;
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        float t = smoothstep(-0.72, -0.06, d.y);
        vec3 bottom = vec3(0.17,0.32,0.66);
        vec3 midc = vec3(0.62,0.58,0.76);
        vec3 top = vec3(1.0,0.70,0.46);
        vec3 col = mix(bottom, midc, smoothstep(0.0,0.55,t));
        col = mix(col, top, smoothstep(0.50,1.0,t));
        float sd = max(dot(d, sunDir), 0.0);
        vec2 uv = gl_FragCoord.xy / res;
        float gl = exp(-pow(length((uv - vec2(0.12, 1.02)) * vec2(1.6, 1.0)) * 1.9, 2.0));
        col += vec3(1.0,0.62,0.30) * gl * 0.55;
        col += vec3(1.0,0.72,0.42) * pow(sd, 6.0) * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky); window.__skyMat = mat;
}

// lights
const sun = new THREE.DirectionalLight(0xffcf94, 3.9);
const SUN_TARGET = new THREE.Vector3(0, 10, 6);
sun.position.copy(SUN_TARGET).addScaledVector(SUN_DIR, 420);
sun.target.position.copy(SUN_TARGET);
sun.castShadow = true;
sun.shadow.mapSize.set(CAPTURE ? 8192 : 4096, CAPTURE ? 8192 : 4096);
const SC = sun.shadow.camera; SC.left = -175; SC.right = 175; SC.top = 160; SC.bottom = -160; SC.near = 50; SC.far = 900;
sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.28; sun.shadow.radius = 2.2;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xb4cdf0, 0x9a8468, 1.0);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0x9db6e6, 0.55);
fill.position.set(60, 90, 300); scene.add(fill);

// materials
const matStatic = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0 });
const matDyn = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0 });
const matGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });

// post
let composer, bloomPass;
function setupComposer() {
  const w = Math.round(VW * SS), h = Math.round(VH * SS);
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = VW + 'px'; renderer.domElement.style.height = VH + 'px';
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.85, 0.75, 1.5);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  if (window.__skyMat) window.__skyMat.uniforms.res.value.set(w, h);
}
setupComposer();

// camera path
const camTarget = new THREE.Vector3();
function placeCamera(t) {
  if (window.__cam) { const c = window.__cam; camera.fov = c.fov || 30; camera.updateProjectionMatrix(); camera.position.set(c.x, c.y, c.z); camera.lookAt(c.tx, c.ty, c.tz); camera.updateMatrixWorld(); return; }
  const u = clamp(t / DURATION, 0, 1);
  const e = lerp(u, u * u * (3 - 2 * u), 0.55);
  const az = (-15 + 25 * e) * PI / 180;
  const R = lerp(385, 345, e);
  const el = lerp(19.5, 17.5, e) * PI / 180;
  camTarget.set(lerp(2, 0, e), lerp(24, 33, e), lerp(8, 0, e));
  camera.position.set(camTarget.x + R * Math.sin(az) * Math.cos(el), camTarget.y + R * Math.sin(el), camTarget.z + R * Math.cos(az) * Math.cos(el));
  camera.lookAt(camTarget);
  camera.updateMatrixWorld();
}

const UPDATERS = [];          // fn(t)
function renderAt(t) {
  placeCamera(t);
  for (const fn of UPDATERS) fn(t);
  composer.render();
}
window.renderAt = renderAt;
