import * as THREE from 'three';
import {
  NUM_WEDGES,
  getBreathingOffset,
  getWedgeAngle,
} from './core/coords.js';
import { nextFrame } from './core/prng.js';
import { initTextures, applyAllDeferredCSM } from './core/textures.js';
import {
  initTerrain,
  buildTerrainMeshes,
  getWorldGroundHeight,
} from './terrain/heightfield.js';
import { initCutFaces, updateCutFaces } from './terrain/cutfaces.js';
import { initMoltenCore, updateMoltenCore } from './core/moltenCore.js';
import {
  initWater,
  updateWater,
  evalWaterWaveY,
} from './water/water.js';
import {
  initEnvironment,
  getCSM,
  registerLocalLight,
  updateCameraClipPlanes,
  updateEnvironment,
} from './lighting/environment.js';
import {
  initPostProcess,
  resizePostProcess,
  renderPostProcess,
} from './lighting/postprocess.js';
import { initFoliage, updateFoliage } from './foliage/foliage.js';
import { initHumans, updateHumans } from './actors/humans.js';
import { initAnimals, updateAnimals } from './actors/animals.js';
import {
  initVehicles,
  updateVehicles,
  setWaterWaveEvaluator,
  getCreatedVehicleLights,
} from './actors/vehicles.js';
import { updateBuildings } from './props/buildings.js';
import {
  setCountryWedgeGroup,
  registerLightsFromProps,
} from './countries/countryHelpers.js';
import { buildJapan } from './countries/japan.js';
import { buildEgypt } from './countries/egypt.js';
import { buildIceland } from './countries/iceland.js';
import { buildBrazil } from './countries/brazil.js';
import { buildUSA } from './countries/usa.js';
import { buildIndia } from './countries/india.js';
import { buildAustralia } from './countries/australia.js';
import { buildKenya } from './countries/kenya.js';
import { evaluateFlight, evaluateWorldClearance } from './camera/flight.js';
import { createLiveControls } from './camera/controls.js';

const RENDER_W = 2880;
const RENDER_H = 1620;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const urlParams = new URLSearchParams(window.location.search);
const isRenderMode = urlParams.get('render') === '1';

// ---------------------------------------------------------------------------
// Live-Mode Minimal UI (Omitted completely when ?render=1)
// ---------------------------------------------------------------------------

function createLiveUI() {
  const root = document.createElement('div');
  root.className = 'ws-ui-root';

  const loader = document.createElement('div');
  loader.className = 'ws-loader';
  const title = document.createElement('div');
  title.className = 'ws-loader-title';
  title.textContent = 'World Slices XL';
  const status = document.createElement('div');
  status.className = 'ws-loader-status';
  status.textContent = 'Sculpting terrain & materials…';
  const track = document.createElement('div');
  track.className = 'ws-loader-track';
  const bar = document.createElement('div');
  bar.className = 'ws-loader-bar';
  track.appendChild(bar);
  loader.append(title, status, track);

  const toast = document.createElement('div');
  toast.className = 'ws-toast';

  const hints = document.createElement('div');
  hints.className = 'ws-hints';
  const hintsHeader = document.createElement('div');
  hintsHeader.className = 'ws-hints-header';
  const hLeft = document.createElement('span');
  hLeft.textContent = 'Controls';
  const hRight = document.createElement('span');
  hRight.textContent = '? / H to toggle';
  hintsHeader.append(hLeft, hRight);

  const grid = document.createElement('div');
  grid.className = 'ws-hints-grid';
  const entries = [
    ['Drag / Shift+Drag', 'Orbit / Pan'],
    ['Scroll Wheel', 'Zoom to cursor (to 2 m)'],
    ['1 – 8', 'Fly to country landmark'],
    ['0 / C', 'Overview / Molten Core'],
    ['F', 'Free Flight (WASD + Shift)'],
    ['T', 'Play 100 s drone tour'],
  ];
  for (const [k, desc] of entries) {
    const kEl = document.createElement('span');
    kEl.className = 'ws-key';
    kEl.textContent = k;
    const dEl = document.createElement('span');
    dEl.textContent = desc;
    grid.append(kEl, dEl);
  }
  hints.append(hintsHeader, grid);

  const modePill = document.createElement('div');
  modePill.className = 'ws-mode-pill is-hidden';

  root.append(loader, toast, hints, modePill);
  document.body.appendChild(root);

  loader.addEventListener('transitionend', () => {
    loader.style.willChange = 'auto';
    if (loader.classList.contains('is-hidden')) {
      loader.remove();
    }
  });

  return {
    setProgress(frac, msg) {
      bar.style.transform = `scaleX(${Math.max(0.02, Math.min(1, frac))})`;
      if (msg) status.textContent = msg;
    },
    hideLoader() {
      bar.style.transform = 'scaleX(1)';
      loader.classList.add('is-hidden');
    },
    hintsEl: hints,
    toastEl: toast,
    modePillEl: modePill,
  };
}

// ---------------------------------------------------------------------------
// Core Bootstrap
// ---------------------------------------------------------------------------

const ui = isRenderMode ? null : createLiveUI();
const setProg = (f, m) => {
  if (ui) ui.setProgress(f, m);
};

const initW = isRenderMode ? RENDER_W : Math.max(1, window.innerWidth);
const initH = isRenderMode ? RENDER_H : Math.max(1, window.innerHeight);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: isRenderMode,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

if (isRenderMode) {
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_W, RENDER_H, false);
} else {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initW, initH);
}
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, initW / initH, 1.0, 20000);

const wedgeGroups = [];
for (let i = 0; i < NUM_WEDGES; i++) {
  const wg = new THREE.Group();
  wg.name = `wedge_group_${i}`;
  const theta = getWedgeAngle(i);
  const d = getBreathingOffset(0);
  wg.position.set(Math.sin(theta) * d, 0, -Math.cos(theta) * d);
  wg.rotation.y = -theta;
  scene.add(wg);
  wedgeGroups.push(wg);
  setCountryWedgeGroup(i, wg);
}

function poseWedges(t) {
  const d = getBreathingOffset(t);
  for (let i = 0; i < NUM_WEDGES; i++) {
    const theta = getWedgeAngle(i);
    wedgeGroups[i].position.set(Math.sin(theta) * d, 0, -Math.cos(theta) * d);
  }
}

const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();

function applyFlightCamera(t) {
  const fl = evaluateFlight(t);
  camera.position.copy(fl.position);
  _camFwd.copy(fl.lookAt).sub(fl.position).normalize();
  _camRight.crossVectors(_camFwd, WORLD_UP);
  if (_camRight.lengthSq() < 1e-6) _camRight.set(1, 0, 0);
  else _camRight.normalize();

  camera.up
    .copy(WORLD_UP)
    .multiplyScalar(Math.cos(fl.bankRad))
    .addScaledVector(_camRight, Math.sin(fl.bankRad))
    .normalize();
  camera.lookAt(fl.lookAt);
  camera.updateMatrixWorld(true);
  return fl;
}

function updateSceneAt(t) {
  poseWedges(t);
  const gh = getWorldGroundHeight(camera.position.x, camera.position.z, t);
  const groundY = gh.hit ? gh.height : 0;
  updateCameraClipPlanes(camera, getCSM(), camera.position, groundY);

  updateEnvironment(t, camera);
  updateCutFaces(t);
  updateMoltenCore(t, camera);
  updateWater(t, camera);
  updateFoliage(t, camera);
  updateHumans(t, camera);
  updateAnimals(t, camera);
  updateVehicles(t, camera);
  updateBuildings(t);
}

// ---------------------------------------------------------------------------
// Deterministic Frame Readback & Debug API
// ---------------------------------------------------------------------------

let _pixelBuf = null;

function readPixelsRGBA() {
  const gl = renderer.getContext();
  const w = gl.drawingBufferWidth;
  const h = gl.drawingBufferHeight;
  const byteLen = w * h * 4;
  if (!_pixelBuf || _pixelBuf.length !== byteLen) {
    _pixelBuf = new Uint8Array(byteLen);
  }
  gl.finish();
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, _pixelBuf);
  return _pixelBuf;
}

window.__getWebGLDebugInfo = () => {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    isRenderMode,
  };
};

window.__checkFlightClearance = (dt = 0.05) => {
  const steps = Math.round(100 / dt);
  let minClearance = Infinity;
  let minSample = null;
  let maxAbsBankDeg = 0;
  let maxBankSample = null;
  const samples = [];

  for (let i = 0; i <= steps; i++) {
    const t = Math.min(100, i * dt);
    const fl = evaluateFlight(t);
    const clr = evaluateWorldClearance(fl.position, t);
    const bankDeg = Math.abs((fl.bankRad * 180) / Math.PI);

    if (clr.minClearance < minClearance) {
      minClearance = clr.minClearance;
      minSample = { t, ...clr, segment: fl.segmentName, pos: fl.position.toArray() };
    }
    if (bankDeg > maxAbsBankDeg) {
      maxAbsBankDeg = bankDeg;
      maxBankSample = { t, bankDeg, segment: fl.segmentName };
    }
    if (clr.minClearance < 12.0) {
      samples.push({ t: Number(t.toFixed(2)), clearance: Number(clr.minClearance.toFixed(2)), src: clr.nearestSource, seg: fl.segmentName });
    }
  }

  // Also collect worst clearance per segment for quick full-flight diagnostics
  const bySegment = {};
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(100, i * dt);
    const fl = evaluateFlight(t);
    const clr = evaluateWorldClearance(fl.position, t);
    if (!bySegment[fl.segmentName] || clr.minClearance < bySegment[fl.segmentName].clearance) {
      bySegment[fl.segmentName] = {
        t: Number(t.toFixed(2)),
        clearance: Number(clr.minClearance.toFixed(2)),
        src: clr.nearestSource,
      };
    }
  }

  samples.sort((a, b) => a.clearance - b.clearance);
  return {
    totalPoints: steps + 1,
    minClearance,
    minSample,
    maxAbsBankDeg,
    maxBankSample,
    bySegment,
    tightest: samples.slice(0, 12),
  };
};

window.__readPixelsRGBA = () => readPixelsRGBA();

window.__readPixelsBase64 = () => {
  const bytes = readPixelsRGBA();
  const chunks = [];
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + step)));
  }
  return btoa(chunks.join(''));
};

window.__postFrameRGBA = async (postUrl, frameIdx = 0) => {
  const bytes = readPixelsRGBA();
  const resp = await fetch(postUrl, {
    method: 'POST',
    body: bytes,
    headers: {
      'Content-Type': 'application/octet-stream',
      'x-frame': String(frameIdx),
      'x-width': String(renderer.getContext().drawingBufferWidth),
      'x-height': String(renderer.getContext().drawingBufferHeight),
    },
  });
  if (!resp.ok) {
    throw new Error(`POST frame ${frameIdx} failed: ${resp.status}`);
  }
  return resp.status;
};

// ---------------------------------------------------------------------------
// Async Initialization Promise (`window.ready`)
// ---------------------------------------------------------------------------

let _liveControls = null;
const _startupTimings = {};
window.__getStartupTimings = () => ({ ..._startupTimings });

window.__debugViewAt = (t) => {
  window.renderAt(t);
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = rc.intersectObjects(scene.children, true).slice(0, 6).map((h) => ({
    name: h.object.name || h.object.type,
    dist: Number(h.distance.toFixed(2)),
    pt: h.point.toArray().map((v) => Number(v.toFixed(1))),
  }));
  const activeLights = [];
  scene.traverse((o) => {
    if (o.isPointLight && o.intensity > 0.01) {
      activeLights.push({
        name: o.name,
        intensity: Number(o.intensity.toFixed(2)),
        distToCam: Number(o.position.distanceTo(camera.position).toFixed(1)),
      });
    }
  });
  return {
    t,
    camPos: camera.position.toArray().map((v) => Number(v.toFixed(1))),
    camNear: Number(camera.near.toFixed(2)),
    camFar: Number(camera.far.toFixed(1)),
    hits,
    activeLights,
  };
};

window.ready = (async () => {
  const tBoot0 = performance.now();
  const markStage = (name, tPrev) => {
    const now = performance.now();
    _startupTimings[name] = Number(((now - tPrev) / 1000).toFixed(2));
    return now;
  };

  let tStage = performance.now();
  setProg(0.06, 'Synthesizing procedural PBR textures…');
  await initTextures(3);
  tStage = markStage('textures_s', tStage);

  setProg(0.22, 'Sculpting 8 regional heightfields…');
  await initTerrain();
  tStage = markStage('terrain_grids_s', tStage);

  setProg(0.36, 'Initializing golden-hour atmosphere & CSM…');
  initEnvironment(scene, camera, renderer);
  const csm = getCSM();
  tStage = markStage('environment_s', tStage);

  const builders = [
    ['Japan', buildJapan],
    ['Egypt', buildEgypt],
    ['Iceland', buildIceland],
    ['Brazil', buildBrazil],
    ['United States', buildUSA],
    ['India', buildIndia],
    ['Australia', buildAustralia],
    ['Kenya', buildKenya],
  ];

  for (let i = 0; i < builders.length; i++) {
    const [name, fn] = builders[i];
    setProg(0.38 + (i / builders.length) * 0.24, `Populating ${name}…`);
    fn(wedgeGroups[i], csm);
    await nextFrame();
  }
  tStage = markStage('countries_s', tStage);

  setProg(0.65, 'Building terrain chunks & geological cut faces…');
  buildTerrainMeshes(wedgeGroups, csm);
  await initCutFaces({ wedgeGroups, csm });
  tStage = markStage('terrain_cutfaces_meshes_s', tStage);

  setProg(0.76, 'Igniting central molten core & physical water…');
  initMoltenCore(scene);
  initWater(wedgeGroups, csm);
  setWaterWaveEvaluator(evalWaterWaveY);
  await nextFrame();
  tStage = markStage('core_water_s', tStage);

  setProg(0.84, 'Instancing foliage, wildlife, citizens & traffic…');
  initFoliage(wedgeGroups);
  await nextFrame();
  initHumans(wedgeGroups);
  initAnimals(wedgeGroups);
  initVehicles(wedgeGroups);
  tStage = markStage('foliage_actors_vehicles_s', tStage);

  // Register all prop & vehicle lights into pooled distance-culled local lights
  for (let i = 0; i < NUM_WEDGES; i++) {
    registerLightsFromProps(i, 480);
  }
  const vehicleLights = getCreatedVehicleLights();
  for (let i = 0; i < NUM_WEDGES; i++) {
    const list = vehicleLights[i] || [];
    for (let k = 0; k < list.length; k++) {
      registerLocalLight(i, list[k], 450);
    }
  }

  // Chain CSM onto all deferred custom materials (foliage, humans, animals, vehicles, props)
  applyAllDeferredCSM(csm);

  setProg(0.92, 'Preparing post-processing & SMAA…');
  const composer = await initPostProcess(renderer, scene, camera, initW, initH);
  if (isRenderMode) {
    composer.setPixelRatio(1);
    resizePostProcess(RENDER_W, RENDER_H);
  }
  tStage = markStage('postprocess_s', tStage);

  setProg(0.97, 'Compiling shaders & warming pipeline…');
  applyFlightCamera(0);
  updateSceneAt(0);
  renderer.compile(scene, camera);
  renderPostProcess(0);
  tStage = markStage('compile_warmup_s', tStage);

  if (!isRenderMode) {
    _liveControls = createLiveControls(camera, renderer.domElement, {
      hintsEl: ui.hintsEl,
      toastEl: ui.toastEl,
      modePillEl: ui.modePillEl,
    });
    _liveControls.update(0.016, 0);
    updateSceneAt(0);
    renderPostProcess(0);
    ui.hideLoader();
    markStage('live_ui_first_frame_s', tStage);
  }
  _startupTimings.total_ready_s = Number(((performance.now() - tBoot0) / 1000).toFixed(2));
})();

// ---------------------------------------------------------------------------
// Deterministic `?render=1` Entry Point
// ---------------------------------------------------------------------------

window.renderAt = function renderAt(t = 0) {
  const tc = Math.max(0, Math.min(100, Number(t) || 0));
  applyFlightCamera(tc);
  updateSceneAt(tc);
  renderPostProcess(tc);
};

// ---------------------------------------------------------------------------
// Interactive Live Loop (Disabled in ?render=1)
// ---------------------------------------------------------------------------

if (!isRenderMode) {
  window.addEventListener('resize', () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    resizePostProcess(w, h);
  });

  window.ready.then(() => {
    let prevMs = performance.now();
    let worldClock = 0;

    function tick(nowMs) {
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - prevMs) * 0.001));
      prevMs = nowMs;
      worldClock += dt;

      const evalTime = _liveControls ? _liveControls.update(dt, worldClock) : worldClock;
      updateSceneAt(evalTime);
      renderPostProcess(evalTime);
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  });
}
