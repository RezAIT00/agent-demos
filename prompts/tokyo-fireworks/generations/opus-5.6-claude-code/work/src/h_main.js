// ============================================================================
//  MAIN
// ============================================================================
const OUTW = 1080, OUTH = 1350; const SS = +(QS.get('ss') || 2);
const canvas = document.getElementById('c'); const isRender = RENDER;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: isRender, stencil: false, depth: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1); renderer.sortObjects = false;
const Q = isRender ? { shadow: +(QS.get('sh') || 2048), moon: 4096, taps: 10, wtaps: 14, mirror: .5 } : { shadow: 1024, moon: 2048, taps: 5, wtaps: 9, mirror: .5 };
const cam = new THREE.PerspectiveCamera(31, OUTW / OUTH, 60, 2600), CT = new THREE.Vector3();
function poseCamera(t) { const k = (1 - Math.cos(TAU * t / T)) / 2, az = azAt(t), el = (23.5 + 4.2 * k + .35 * osc(t, 1)) * Math.PI / 180, D = 652 - 44 * k; const tx = 2 + 4 * k, ty = 55 - 5.5 * k, tz = 2; CT.set(tx, ty, tz); cam.position.set(tx + Math.sin(az) * Math.cos(el) * D, ty + Math.sin(el) * D, tz + Math.cos(az) * Math.cos(el) * D); cam.up.set(0, 1, 0); cam.lookAt(CT); cam.updateMatrixWorld(true); U.uHz.value = -el + .018 - .012 * k; }
const tm = {}; const tick = (n, f) => { const a = performance.now(); const r = f(); tm[n] = Math.round(performance.now() - a); return r; };
let pipe; async function build() { const y = () => new Promise(r => setTimeout(r, 0)); await y(); tick('city', buildCity); await y(); tick('dyn', () => { buildIslets(); buildDyn(); }); await y(); tick('show', buildShow); U.uNoise.value = noiseTex(); tick('water', waterMesh); await y(); tick('occ', bakeOcc); tm.lights = tick('light', bakeLight); await y(); tm.quads = WORLD.n; addGeo(WORLD.geometry()); pipe = new Pipe(renderer, Q); }
function renderFrame(t, live, now) { t = mod(t, T); plC = 0; const S = poseShow(t, live, now ?? t); poseDyn(t, S); plGeo.attributes.iP.needsUpdate = plGeo.attributes.iK.needsUpdate = true; pipe.frame(cam, !!live); }
