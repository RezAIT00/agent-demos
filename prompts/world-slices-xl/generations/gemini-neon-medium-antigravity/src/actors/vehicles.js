import * as THREE from 'three';
import {
  NUM_WEDGES,
  wedgeLocalToWorld,
} from '../core/coords.js';
import { hash2, createPRNG } from '../core/prng.js';
import { registerDeferredCSM } from '../core/textures.js';
import { getRenderedMeshHeight, getWaterLevel } from '../terrain/heightfield.js';

// ---------------------------------------------------------------------------
// State & Registries
// ---------------------------------------------------------------------------

const _vehicleQueues = Array.from({ length: NUM_WEDGES }, () => []);
const _wedgeVehicles = Array.from({ length: NUM_WEDGES }, () => []);
const _vehicleLights = Array.from({ length: NUM_WEDGES }, () => []);
let _waterWaveFn = null;
let _initialized = false;

const _sharedUniforms = {
  uTime: { value: 0 },
};

const _matCache = new Map();
const _tmpVec = new THREE.Vector3();

const WATERCRAFT_TYPES = new Set([
  'felucca',
  'trawler',
  'wooden_boat',
  'ferry',
  'sailboat',
  'raft',
]);

const AERIAL_TYPES = new Set(['cable_car', 'hot_air_balloon', 'kite', 'shinkansen', 'commuter_train']);

export function setWaterWaveEvaluator(fn) {
  _waterWaveFn = typeof fn === 'function' ? fn : null;
}

// ---------------------------------------------------------------------------
// Public Registry API (M3 <-> M4)
// ---------------------------------------------------------------------------

/**
 * desc: {
 *   type: 'shinkansen'|'commuter_train'|'car'|'camper_van'|'bus'|'rv'|'auto_rickshaw'|
 *         'donkey_cart'|'road_train'|'safari_truck'|'felucca'|'trawler'|'wooden_boat'|
 *         'ferry'|'sailboat'|'raft'|'cable_car'|'hot_air_balloon'|'kite',
 *   pathFn: (t) => { x, z, y?, yaw?, pitch?, roll? },
 *   speed?: number,
 *   phase?: number,
 *   scale?: number,
 *   color?: number | string,
 *   extra?: object,
 * }
 */
export function registerVehicle(wedgeIdx, desc = {}) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  const entry = {
    wedgeIdx,
    type: desc.type || 'car',
    pathFn: typeof desc.pathFn === 'function' ? desc.pathFn : null,
    x: desc.x ?? 0,
    z: desc.z ?? 0,
    y: desc.y,
    yaw: desc.yaw ?? 0,
    speed: desc.speed ?? 1.0,
    phase: desc.phase ?? 0,
    scale: desc.scale ?? 1.0,
    color: desc.color ?? null,
    extra: desc.extra || {},
  };
  _vehicleQueues[wedgeIdx].push(entry);
  return entry;
}

export function registerKite(wedgeIdx, desc = {}) {
  return registerVehicle(wedgeIdx, {
    ...desc,
    type: 'kite',
  });
}

// ---------------------------------------------------------------------------
// Shared Material Helpers
// ---------------------------------------------------------------------------

function _getMat(key, factory) {
  if (!_matCache.has(key)) {
    _matCache.set(key, factory());
  }
  return _matCache.get(key);
}

function _stdMat(key, color, roughness = 0.55, metalness = 0.15, extra = {}) {
  return _getMat(key, () => new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  }));
}

function _getFlameMaterial() {
  return _getMat('burner_flame', () => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffaa33,
      emissive: 0xff6a10,
      emissiveIntensity: 3.2,
      roughness: 0.4,
      transparent: true,
      opacity: 0.9,
    });
    const patchFn = (shader) => {
      shader.uniforms.uTime = _sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float pulse = 0.65 + 0.55 * max(0.0, sin(uTime * 1.8)) * (0.8 + 0.2 * sin(uTime * 17.0));
          transformed.y *= pulse;
          transformed.xz *= (0.85 + 0.25 * pulse);
          `
        );
    };
    mat.onBeforeCompile = patchFn;
    mat.customProgramCacheKey = () => 'nocsm_burner_flame';
    registerDeferredCSM(mat, patchFn, 'burner_flame');
    return mat;
  });
}

function _getDustMaterial() {
  return _getMat('road_train_dust', () => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc27046,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const patchFn = (shader) => {
      shader.uniforms.uTime = _sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed += normal * (0.12 * sin(uTime * 3.1 + position.x * 2.0 + position.z * 2.0));
          `
        );
    };
    mat.onBeforeCompile = patchFn;
    mat.customProgramCacheKey = () => 'nocsm_road_dust';
    registerDeferredCSM(mat, patchFn, 'road_dust');
    return mat;
  });
}

// ---------------------------------------------------------------------------
// Multi-Part Vehicle Model Builders
// ---------------------------------------------------------------------------

function _addWheels(group, xs, zs, radius, width) {
  const wheelMat = _stdMat('tire_rubber', 0x1e2024, 0.85, 0.05);
  const rimMat = _stdMat('wheel_rim', 0xbac0c8, 0.35, 0.75);
  const wg = new THREE.CylinderGeometry(radius, radius, width, 12);
  wg.rotateZ(Math.PI / 2);
  const rg = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 8);
  rg.rotateZ(Math.PI / 2);

  for (const x of xs) {
    for (const z of zs) {
      const w = new THREE.Mesh(wg, wheelMat);
      w.position.set(x, radius, z);
      w.castShadow = true;
      group.add(w);
      const r = new THREE.Mesh(rg, rimMat);
      r.position.set(x, radius, z);
      group.add(r);
    }
  }
}

function _addHeadlights(group, xOffset, y, zFront, zBack) {
  const headMat = _stdMat('headlight_emissive', 0xfff5dd, 0.2, 0.0, {
    emissive: 0xffe4a8,
    emissiveIntensity: 2.6,
  });
  const tailMat = _stdMat('taillight_emissive', 0xd8221c, 0.3, 0.0, {
    emissive: 0xd8221c,
    emissiveIntensity: 1.8,
  });
  const lg = new THREE.BoxGeometry(0.24, 0.14, 0.08);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lg, headMat);
    hl.position.set(sx * xOffset, y, zFront);
    group.add(hl);
    if (zBack !== null) {
      const tl = new THREE.Mesh(lg, tailMat);
      tl.position.set(sx * xOffset, y, zBack);
      group.add(tl);
    }
  }
}

function _buildShinkansenCar(carIdx, totalCars) {
  const g = new THREE.Group();
  const len = 24.4;
  const whiteMat = _stdMat('shinkansen_white', 0xf3f5f8, 0.26, 0.15);
  const blueMat = _stdMat('shinkansen_blue', 0x1652a8, 0.28, 0.2);
  const darkMat = _stdMat('train_under', 0x262930, 0.75, 0.3);
  const winMat = _stdMat('train_win_lit', 0xffdfa8, 0.15, 0.1, {
    emissive: 0xffcf82,
    emissiveIntensity: 1.55,
  });

  const isFront = carIdx === 0;
  const isRear = carIdx === totalCars - 1;
  const bodyLen = isFront || isRear ? 18.5 : len;
  const bodyOffsetZ = isFront ? -2.8 : isRear ? 2.8 : 0;

  // Main streamlined fuselage
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.75, bodyLen), whiteMat);
  body.position.set(0, 2.05, bodyOffsetZ);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Rounded roof shell
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.65, bodyLen, 10, 1, false, 0, Math.PI), whiteMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 2;
  roof.scale.set(1.0, 1.0, 0.48);
  roof.position.set(0, 3.4, bodyOffsetZ);
  g.add(roof);

  // Iconic blue Shinkansen stripe along both flanks
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.36, bodyLen), blueMat);
  stripe.position.set(0, 1.35, bodyOffsetZ);
  g.add(stripe);

  // Lit cabin passenger windows
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.56, bodyLen - 1.2), winMat);
  winBand.position.set(0, 2.38, bodyOffsetZ);
  g.add(winBand);

  // Underbody skirt & bogies
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.68, len - 1.0), darkMat);
  skirt.position.set(0, 0.45, 0);
  g.add(skirt);

  // Aerodynamic duck-bill nose cone for lead/tail car
  if (isFront || isRear) {
    const dir = isFront ? 1 : -1;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 6.2, 12), whiteMat);
    nose.scale.set(1.0, 1.0, 0.68);
    nose.rotation.x = dir * (Math.PI / 2);
    nose.position.set(0, 1.68, dir * (bodyLen * 0.5 + 0.1));
    nose.castShadow = true;
    g.add(nose);

    const noseStripe = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5.2, 10), blueMat);
    noseStripe.scale.set(1.04, 1.0, 0.35);
    noseStripe.rotation.x = dir * (Math.PI / 2);
    noseStripe.position.set(0, 1.25, dir * (bodyLen * 0.5 + 0.2));
    g.add(noseStripe);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 1.6), darkMat);
    cockpit.position.set(0, 2.45, dir * (bodyLen * 0.5 - 0.5));
    g.add(cockpit);

    _addHeadlights(g, 0.95, 1.45, dir * (bodyLen * 0.5 + 2.2), null);
  }

  // Pantograph on cars 1 & 4
  if (carIdx === 1 || carIdx === totalCars - 2) {
    const panto = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.8), darkMat);
    panto.position.set(0, 4.15, 0);
    g.add(panto);
  }

  return g;
}

function _buildCommuterTrainCar(carIdx, totalCars) {
  const g = new THREE.Group();
  const len = 17.5;
  const silver = _stdMat('sydney_train_silver', 0xc8cdd4, 0.35, 0.65);
  const yellow = _stdMat('sydney_train_yellow', 0xe6a822, 0.45, 0.2);
  const winMat = _stdMat('train_win_lit', 0xffdfa8, 0.15, 0.1, {
    emissive: 0xffcf82,
    emissiveIntensity: 1.5,
  });
  const dark = _stdMat('train_under', 0x262930, 0.75, 0.3);

  const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.1, len), silver);
  body.position.set(0, 2.15, 0);
  body.castShadow = true;
  g.add(body);

  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.6, len + 0.05), yellow);
  frontTrim.position.set(0, 1.15, 0);
  g.add(frontTrim);

  const wins = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.75, len - 1.2), winMat);
  wins.position.set(0, 2.55, 0);
  g.add(wins);

  const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, len - 2.0), dark);
  bogie.position.set(0, 0.42, 0);
  g.add(bogie);

  if (carIdx === 0) _addHeadlights(g, 0.9, 1.3, len * 0.5 + 0.05, null);
  if (carIdx === totalCars - 1) _addHeadlights(g, 0.9, 1.3, -len * 0.5 - 0.05, null);
  return g;
}

function _buildCarModel(type, colorHex) {
  const g = new THREE.Group();
  const bodyColor = colorHex || (type === 'camper_van' ? 0xeae6dc : type === 'rv' ? 0xf2ece0 : type === 'safari_truck' ? 0x8c7b56 : 0x3b5978);
  const paint = _stdMat(`car_paint_${bodyColor}`, bodyColor, 0.38, 0.35);
  const glass = _stdMat('auto_glass', 0x2a3b4c, 0.15, 0.3);
  const dark = _stdMat('auto_trim', 0x22252a, 0.75, 0.2);

  if (type === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.5, 11.8), paint);
    body.position.set(0, 1.75, 0);
    body.castShadow = true;
    g.add(body);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 10.6), glass);
    win.position.set(0, 2.25, 0.25);
    g.add(win);
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 3.8), _stdMat('bus_ac', 0xdcdcdc, 0.6, 0.1));
    ac.position.set(0, 3.15, -0.5);
    g.add(ac);
    _addWheels(g, [-1.15, 1.15], [3.8, -3.6], 0.52, 0.32);
    _addHeadlights(g, 0.85, 0.95, 5.92, -5.92);
    return g;
  }

  if (type === 'rv') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.5, 8.2), paint);
    body.position.set(0, 1.75, -0.2);
    body.castShadow = true;
    g.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.35, 8.0), _stdMat('rv_stripe', 0xa84828, 0.5, 0.1));
    stripe.position.set(0, 1.45, -0.2);
    g.add(stripe);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 2.2), paint);
    cab.position.set(0, 1.2, 3.6);
    g.add(cab);
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.9, 1.8), paint);
    bunk.position.set(0, 2.55, 3.8);
    g.add(bunk);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 6.2), glass);
    win.position.set(0, 2.1, -0.3);
    g.add(win);
    _addWheels(g, [-1.08, 1.08], [2.9, -2.5], 0.44, 0.28);
    _addHeadlights(g, 0.82, 0.95, 4.72, -4.32);
    return g;
  }

  if (type === 'camper_van') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.7, 5.4), paint);
    body.position.set(0, 1.25, 0);
    body.castShadow = true;
    g.add(body);
    const popTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.65, 3.8), _stdMat('camper_top', 0xf6f4ee, 0.5, 0.05));
    popTop.position.set(0, 2.38, -0.2);
    g.add(popTop);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.58, 4.2), glass);
    win.position.set(0, 1.55, 0.2);
    g.add(win);
    _addWheels(g, [-0.92, 0.92], [1.65, -1.65], 0.38, 0.24);
    _addHeadlights(g, 0.72, 0.85, 2.72, -2.72);
    return g;
  }

  if (type === 'auto_rickshaw') {
    // Yellow-and-green Indian tuk-tuk (2.8 m)
    const green = _stdMat('rickshaw_green', 0x1b6e35, 0.45, 0.2);
    const yellow = _stdMat('rickshaw_yellow', 0xf2b718, 0.45, 0.15);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.75, 2.5), green);
    lower.position.set(0, 0.65, 0);
    lower.castShadow = true;
    g.add(lower);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 2.2, 8, 1, false, 0, Math.PI), yellow);
    hood.rotation.z = Math.PI / 2;
    hood.rotation.x = Math.PI / 2;
    hood.position.set(0, 1.45, -0.1);
    g.add(hood);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.08), glass);
    ws.rotation.x = -0.25;
    ws.position.set(0, 1.3, 0.95);
    g.add(ws);
    _addWheels(g, [-0.65, 0.65], [-0.85], 0.26, 0.14);
    _addWheels(g, [0], [1.02], 0.26, 0.14);
    _addHeadlights(g, 0.0, 0.72, 1.28, -1.26);
    return g;
  }

  if (type === 'safari_truck') {
    // Open-sided 4x4 Land Cruiser with canvas canopy + camera tourists
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.05, 5.6), paint);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    g.add(body);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.85, 1.5), paint);
    hood.position.set(0, 1.05, 2.2);
    g.add(hood);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 3.8), _stdMat('safari_canvas', 0xd6c7a4, 0.85, 0.02));
    canopy.position.set(0, 2.42, -0.6);
    canopy.castShadow = true;
    g.add(canopy);
    for (const px of [-0.95, 0.95]) {
      for (const pz of [0.9, -0.6, -2.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 5), dark);
        post.position.set(px, 1.9, pz);
        g.add(post);
      }
    }
    // Seated tourists with sun hats & cameras
    const tShirtColors = [0x3b7296, 0xc25438, 0xe0c890, 0x487850];
    for (let t = 0; t < 4; t++) {
      const tx = t % 2 === 0 ? -0.52 : 0.52;
      const tz = t < 2 ? 0.15 : -1.25;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.5, 6), _stdMat(`st_t_${t}`, tShirtColors[t], 0.8, 0.0));
      torso.position.set(tx, 1.65, tz);
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), _stdMat('st_skin', 0xd8b090, 0.7, 0.0));
      head.position.set(tx, 2.02, tz);
      g.add(head);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.05, 7), _stdMat('st_hat', 0xd8c8a2, 0.85, 0.0));
      hat.position.set(tx, 2.11, tz);
      g.add(hat);
    }
    _addWheels(g, [-0.98, 0.98], [1.95, -1.75], 0.45, 0.30);
    _addHeadlights(g, 0.68, 1.05, 2.98, -2.82);
    return g;
  }

  if (type === 'donkey_cart') {
    const wood = _stdMat('cart_wood', 0x6b4b2e, 0.88, 0.02);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.25, 2.2), wood);
    bed.position.set(0, 0.75, -0.3);
    bed.castShadow = true;
    g.add(bed);
    // Cargo sacks
    const sackMat = _stdMat('cart_sack', 0xb89c6c, 0.9, 0.0);
    for (let s = 0; s < 3; s++) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36, 7, 5), sackMat);
      sack.scale.set(1.1, 0.75, 1.4);
      sack.position.set((s - 1) * 0.35, 1.02, -0.35 + (s % 2) * 0.25);
      g.add(sack);
    }
    _addWheels(g, [-0.82, 0.82], [-0.4], 0.56, 0.10);
    // Shafts + donkey figure
    for (const sx of [-0.42, 0.42]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 5), wood);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(sx, 0.82, 1.45);
      g.add(shaft);
    }
    const dMat = _stdMat('cart_donkey', 0x7c7268, 0.85, 0.0);
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 5), dMat);
    dBody.scale.set(0.72, 0.82, 1.45);
    dBody.position.set(0, 0.88, 1.65);
    g.add(dBody);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), dMat);
    dHead.scale.set(0.75, 0.85, 1.4);
    dHead.position.set(0, 1.28, 2.28);
    g.add(dHead);
    return g;
  }

  // Standard 4.5 m Car
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.74, 4.45), paint);
  chassis.position.set(0, 0.68, 0);
  chassis.castShadow = true;
  g.add(chassis);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.65, 2.25), glass);
  cabin.position.set(0, 1.32, -0.15);
  cabin.castShadow = true;
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.9), paint);
  roof.position.set(0, 1.66, -0.18);
  g.add(roof);
  _addWheels(g, [-0.88, 0.88], [1.38, -1.38], 0.34, 0.22);
  _addHeadlights(g, 0.64, 0.72, 2.24, -2.24);
  return g;
}

function _buildRoadTrainPart(partIdx) {
  const g = new THREE.Group();
  const dark = _stdMat('rt_dark', 0x22252a, 0.75, 0.3);
  if (partIdx === 0) {
    // Prime mover truck cab
    const cabPaint = _stdMat('rt_cab', 0x9e2c22, 0.4, 0.35);
    const chrome = _stdMat('rt_chrome', 0xd8dce0, 0.22, 0.85);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.45, 2.4), cabPaint);
    hood.position.set(0, 1.45, 2.2);
    hood.castShadow = true;
    g.add(hood);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.35, 2.8), cabPaint);
    cab.position.set(0, 1.95, -0.2);
    cab.castShadow = true;
    g.add(cab);
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.22), chrome);
    bullbar.position.set(0, 1.05, 3.55);
    g.add(bullbar);
    for (const sx of [-1.1, 1.1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 6), chrome);
      stack.position.set(sx, 2.9, -1.35);
      g.add(stack);
    }
    _addWheels(g, [-1.1, 1.1], [2.4, -0.4, -1.6], 0.55, 0.34);
    _addHeadlights(g, 0.82, 1.1, 3.45, null);
  } else {
    // 13 m Freight Trailer
    const trailerMat = _stdMat(`rt_tr_${partIdx}`, partIdx % 2 === 1 ? 0xdad5cc : 0x456078, 0.55, 0.25);
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.75, 12.8), trailerMat);
    box.position.set(0, 2.25, 0);
    box.castShadow = true;
    g.add(box);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 12.6), dark);
    chassis.position.set(0, 0.72, 0);
    g.add(chassis);
    _addWheels(g, [-1.1, 1.1], [4.5, -3.8, -5.0], 0.52, 0.32);
  }
  return g;
}

function _buildBoatModel(type) {
  const g = new THREE.Group();

  if (type === 'felucca') {
    // 10 m hull + tilted mast + patched triangular lateen sail + rigging ropes + sailor
    const wood = _stdMat('felucca_wood', 0x6e4a2b, 0.8, 0.05);
    const deck = _stdMat('felucca_deck', 0x9c764c, 0.82, 0.02);
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.35, 9.8, 8), wood);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.25, 1.0, 0.55);
    hull.position.set(0, 0.35, 0);
    hull.castShadow = true;
    g.add(hull);

    const deckM = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 7.6), deck);
    deckM.position.set(0, 0.65, -0.3);
    g.add(deckM);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.8, 6), wood);
    mast.rotation.x = 0.12;
    mast.position.set(0, 4.2, 0.8);
    g.add(mast);

    // Lateen yardarm
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 10.6, 5), wood);
    yard.rotation.x = -0.82;
    yard.position.set(0, 6.2, 0.2);
    g.add(yard);

    // Patched triangular lateen sail
    const sailGeom = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 9.6, -3.5,
      0, 2.2, 3.8,
      0, 1.8, -2.8,
    ]);
    sailGeom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    sailGeom.computeVertexNormals();
    const sailMat = _stdMat('felucca_sail', 0xf2e9d6, 0.9, 0.0, { side: THREE.DoubleSide });
    const sail = new THREE.Mesh(sailGeom, sailMat);
    sail.castShadow = true;
    g.add(sail);

    // Stitched sail patches
    const patchMat = _stdMat('felucca_patch', 0xd6c39c, 0.92, 0.0, { side: THREE.DoubleSide });
    const patch1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), patchMat);
    patch1.rotation.y = Math.PI / 2;
    patch1.position.set(0.03, 4.2, 0.4);
    g.add(patch1);
    const patch2 = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.75), patchMat);
    patch2.rotation.y = Math.PI / 2;
    patch2.position.set(-0.03, 5.8, -1.2);
    g.add(patch2);

    // Rigging ropes
    const ropeMat = _stdMat('rope_dark', 0x4a3b2a, 0.9, 0.0);
    for (const rx of [-1.0, 1.0]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 6.8, 4), ropeMat);
      rope.rotation.z = rx * 0.16;
      rope.position.set(rx * 0.5, 4.1, 0.2);
      g.add(rope);
    }

    // Sailor silhouette
    const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 6), _stdMat('sailor_garb', 0xe6e0d4, 0.85, 0.0));
    sBody.position.set(0.2, 1.1, -3.0);
    g.add(sBody);
    const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), _stdMat('sailor_skin', 0x7c543a, 0.7, 0.0));
    sHead.position.set(0.2, 1.65, -3.0);
    g.add(sHead);
    return g;
  }

  if (type === 'ferry') {
    // 24 m green-and-gold Sydney ferry with warm cabin lights & deck passengers
    const green = _stdMat('ferry_green', 0x165e3a, 0.42, 0.18);
    const gold = _stdMat('ferry_gold', 0xe0a828, 0.45, 0.2);
    const cream = _stdMat('ferry_cream', 0xf2ecda, 0.55, 0.05);
    const winLit = _stdMat('ferry_win_lit', 0xffdda0, 0.18, 0.1, {
      emissive: 0xffc870,
      emissiveIntensity: 1.8,
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.6, 2.2, 23.5), green);
    hull.position.set(0, 0.65, 0);
    hull.castShadow = true;
    g.add(hull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.48, 23.6), gold);
    stripe.position.set(0, 1.55, 0);
    g.add(stripe);

    const lowerCabin = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.3, 17.8), cream);
    lowerCabin.position.set(0, 2.9, 0);
    lowerCabin.castShadow = true;
    g.add(lowerCabin);

    const lowerWins = new THREE.Mesh(new THREE.BoxGeometry(5.66, 1.15, 16.4), winLit);
    lowerWins.position.set(0, 3.0, 0);
    g.add(lowerWins);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.9, 13.0), cream);
    upperDeck.position.set(0, 4.95, 0);
    upperDeck.castShadow = true;
    g.add(upperDeck);

    const upperWins = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.9, 11.4), winLit);
    upperWins.position.set(0, 5.05, 0);
    g.add(upperWins);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 3.8), green);
    bridge.position.set(0, 6.55, 0);
    g.add(bridge);

    // Deck passengers
    for (let p = 0; p < 8; p++) {
      const side = p % 2 === 0 ? -2.4 : 2.4;
      const pz = -5.5 + p * 1.5;
      const pax = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 5), _stdMat(`fp_${p % 3}`, [0x385880, 0xb84438, 0xd8b868][p % 3], 0.8, 0));
      pax.position.set(side, 2.4, pz);
      g.add(pax);
    }
    return g;
  }

  if (type === 'trawler') {
    const hullMat = _stdMat('trawler_hull', 0x24384c, 0.6, 0.2);
    const rust = _stdMat('trawler_trim', 0x8c3424, 0.75, 0.1);
    const white = _stdMat('trawler_cabin', 0xeaeae6, 0.55, 0.05);
    const winLit = _stdMat('trawler_win', 0xffe2a8, 0.2, 0.0, { emissive: 0xffc978, emissiveIntensity: 1.6 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 13.8), hullMat);
    hull.position.set(0, 0.65, 0);
    hull.castShadow = true;
    g.add(hull);
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.4, 14.0), rust);
    gunwale.position.set(0, 1.55, 0);
    g.add(gunwale);
    const house = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.5, 4.2), white);
    house.position.set(0, 2.8, 2.4);
    house.castShadow = true;
    g.add(house);
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.7, 2.6), winLit);
    win.position.set(0, 3.35, 2.8);
    g.add(win);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6), white);
    mast.position.set(0, 5.2, -1.2);
    g.add(mast);
    return g;
  }

  if (type === 'sailboat') {
    const white = _stdMat('sb_hull', 0xf4f5f6, 0.3, 0.15);
    const sailMat = _stdMat('sb_sail', 0xfaf8f2, 0.8, 0.0, { side: THREE.DoubleSide });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 8.8), white);
    hull.position.set(0, 0.42, 0);
    hull.castShadow = true;
    g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 10.5, 6), _stdMat('sb_mast', 0xbcc2c8, 0.4, 0.7));
    mast.position.set(0, 5.6, 0.4);
    g.add(mast);
    const sailGeom = new THREE.BufferGeometry();
    sailGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 10.6, 0.4, 0, 1.8, 0.4, 0, 1.8, -3.4]), 3));
    sailGeom.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeom, sailMat);
    sail.castShadow = true;
    g.add(sail);
    return g;
  }

  if (type === 'raft') {
    // 4.5 m inflatable whitewater raft + helmeted paddlers
    const tubeMat = _stdMat('raft_tube', 0xe89c1c, 0.55, 0.05);
    const tube = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.42, 8, 16), tubeMat);
    tube.rotation.x = Math.PI / 2;
    tube.scale.set(0.76, 1.32, 1.0);
    tube.position.set(0, 0.38, 0);
    tube.castShadow = true;
    g.add(tube);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 10), _stdMat('raft_floor', 0x353b42, 0.85, 0.0));
    floor.scale.set(0.95, 1.0, 1.75);
    floor.position.set(0, 0.22, 0);
    g.add(floor);
    for (let p = 0; p < 4; p++) {
      const px = p % 2 === 0 ? -0.92 : 0.92;
      const pz = p < 2 ? 0.85 : -0.85;
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.52, 6), _stdMat('raft_vest', 0xd84624, 0.75, 0));
      vest.position.set(px, 0.82, pz);
      g.add(vest);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), _stdMat('raft_helm', 0x2266b8, 0.4, 0.1));
      helm.position.set(px, 1.22, pz);
      g.add(helm);
    }
    return g;
  }

  // wooden_boat (Yamuna rowboat)
  const wood = _stdMat('wboat_wood', 0x5c3e24, 0.85, 0.02);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 5.4), wood);
  hull.position.set(0, 0.28, 0);
  hull.castShadow = true;
  g.add(hull);
  const rower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.75, 6), _stdMat('wb_shirt', 0xe2d8c4, 0.85, 0));
  rower.position.set(0, 0.82, -0.4);
  g.add(rower);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), _stdMat('wb_skin', 0x6e4a32, 0.75, 0));
  head.position.set(0, 1.32, -0.4);
  g.add(head);
  return g;
}

function _buildAerialModel(type, colorHex) {
  const g = new THREE.Group();

  if (type === 'cable_car') {
    const steel = _stdMat('cc_steel', 0x424852, 0.4, 0.7);
    const red = _stdMat('cc_red', 0xc8382c, 0.35, 0.25);
    const glass = _stdMat('cc_glass', 0x8bb8d4, 0.12, 0.15, { transparent: true, opacity: 0.52 });

    // Overhead hanger arm & bogie
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), steel);
    arm.position.set(0, 2.8, 0);
    g.add(arm);
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 2.6), steel);
    bogie.position.set(0, 4.4, 0);
    g.add(bogie);

    // Cabin frame + floor + roof
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 3.8), red);
    floor.position.set(0, -0.9, 0);
    floor.castShadow = true;
    g.add(floor);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.25, 3.9), red);
    roof.position.set(0, 1.25, 0);
    g.add(roof);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.85, 3.65), glass);
    cabinGlass.position.set(0, 0.18, 0);
    g.add(cabinGlass);

    // Passengers inside cabin
    for (let p = 0; p < 5; p++) {
      const px = ((p % 3) - 1) * 0.68;
      const pz = p < 3 ? 0.75 : -0.75;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.15, 5), _stdMat(`ccp_${p % 3}`, [0x3b6894, 0xd4a438, 0x983848][p % 3], 0.8, 0));
      body.position.set(px, -0.1, pz);
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 5, 5), _stdMat('cc_skin', 0xb88464, 0.7, 0));
      head.position.set(px, 0.60, pz);
      g.add(head);
    }
    return g;
  }

  if (type === 'hot_air_balloon') {
    const gores = 12;
    const goreColors = [0xd83226, 0xf2b41c, 0x1e56a8, 0xf4efe2];
    const envGroup = new THREE.Group();
    for (let i = 0; i < gores; i++) {
      const a0 = (i / gores) * Math.PI * 2;
      const aSpan = (Math.PI * 2) / gores + 0.02;
      const gore = new THREE.SphereGeometry(5.8, 4, 10, a0, aSpan, 0.1, 2.55);
      gore.scale(1.0, 1.28, 1.0);
      const gm = new THREE.Mesh(gore, _stdMat(`hab_g_${i % 4}`, goreColors[i % 4], 0.65, 0.05, { side: THREE.DoubleSide }));
      gm.position.set(0, 10.2, 0);
      gm.castShadow = true;
      envGroup.add(gm);
    }
    g.add(envGroup);

    // Woven wicker basket
    const wicker = _stdMat('hab_basket', 0x8e6438, 0.88, 0.02);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 1.8), wicker);
    basket.position.set(0, 0.7, 0);
    basket.castShadow = true;
    g.add(basket);

    // Suspension cables
    const cableMat = _stdMat('hab_cable', 0x3a3a3e, 0.6, 0.5);
    for (const sx of [-0.95, 0.95]) {
      for (const sz of [-0.75, 0.75]) {
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 4), cableMat);
        cab.position.set(sx * 1.15, 2.7, sz * 1.15);
        g.add(cab);
      }
    }

    // Passengers inside basket
    for (let p = 0; p < 3; p++) {
      const px = (p - 1) * 0.55;
      const pax = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.75, 5), _stdMat(`habp_${p}`, [0x3c5a3e, 0xc86438, 0x385888][p], 0.8, 0));
      pax.position.set(px, 1.5, 0);
      g.add(pax);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.11, 5, 5), _stdMat('hab_skin', 0xc89874, 0.7, 0));
      hd.position.set(px, 1.98, 0);
      g.add(hd);
    }

    // Flickering burner flame + warm light
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 7), _getFlameMaterial());
    flame.position.set(0, 2.85, 0);
    g.add(flame);

    const flameLight = new THREE.PointLight(0xff8c2a, 16, 48, 1.8);
    flameLight.position.set(0, 2.9, 0);
    g.add(flameLight);
    g.userData.burnerLight = flameLight;
    return g;
  }

  // Kite (colourful Indian diamond fighter kite + tail + taut anchor string)
  const kCol = colorHex || 0xe83848;
  const kiteMat = _stdMat(`kite_${kCol}`, kCol, 0.65, 0.0, {
    emissive: kCol,
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  const diamond = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), kiteMat);
  diamond.rotation.z = Math.PI / 4;
  diamond.rotation.x = -0.35;
  diamond.castShadow = true;
  g.add(diamond);

  const tailMat = _stdMat('kite_tail', 0xf2c830, 0.75, 0, { side: THREE.DoubleSide });
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.1), tailMat);
  tail.position.set(0, -1.5, -0.3);
  tail.rotation.x = -0.25;
  g.add(tail);

  const stringMat = _stdMat('kite_string', 0xdddddc, 0.8, 0);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 24, 3), stringMat);
  str.position.set(0, -12, 0);
  g.add(str);
  return g;
}

// ---------------------------------------------------------------------------
// Init & Update
// ---------------------------------------------------------------------------

export function initVehicles(wedgeGroups) {
  if (_initialized) return;

  for (let w = 0; w < NUM_WEDGES; w++) {
    const group = wedgeGroups && wedgeGroups[w] ? wedgeGroups[w] : new THREE.Group();
    const list = _vehicleQueues[w];
    const records = [];

    for (let i = 0; i < list.length; i++) {
      const v = list[i];

      if (v.type === 'shinkansen' || v.type === 'commuter_train') {
        const carCount = v.type === 'shinkansen' ? 6 : 4;
        const carLag = v.extra?.carLag ?? (v.type === 'shinkansen' ? 0.56 : 0.42);
        const cars = [];
        for (let c = 0; c < carCount; c++) {
          const mesh = v.type === 'shinkansen'
            ? _buildShinkansenCar(c, carCount)
            : _buildCommuterTrainCar(c, carCount);
          mesh.scale.setScalar(v.scale);
          mesh.name = `${v.type}_w${w}_i${i}_c${c}`;
          group.add(mesh);
          cars.push(mesh);
        }
        records.push({ ...v, cars, carLag });
        continue;
      }

      if (v.type === 'road_train') {
        const parts = [];
        const lag = v.extra?.trailerLag ?? 0.55;
        for (let p = 0; p < 4; p++) {
          const m = _buildRoadTrainPart(p);
          m.scale.setScalar(v.scale);
          m.name = `road_train_w${w}_i${i}_p${p}`;
          group.add(m);
          parts.push(m);
        }
        // Trailing ochre dust puffs
        const dustMat = _getDustMaterial();
        const dustGeom = new THREE.IcosahedronGeometry(1.6, 1);
        const dustMeshes = [];
        for (let d = 0; d < 16; d++) {
          const puff = new THREE.Mesh(dustGeom, dustMat);
          puff.name = `road_train_dust_w${w}_i${i}_${d}`;
          group.add(puff);
          dustMeshes.push(puff);
        }
        records.push({ ...v, cars: parts, carLag: lag, dustMeshes });
        continue;
      }

      let mesh;
      if (WATERCRAFT_TYPES.has(v.type)) {
        mesh = _buildBoatModel(v.type);
      } else if (v.type === 'cable_car' || v.type === 'hot_air_balloon' || v.type === 'kite') {
        mesh = _buildAerialModel(v.type, v.color);
      } else {
        mesh = _buildCarModel(v.type, v.color);
      }

      mesh.scale.setScalar(v.scale);
      mesh.name = `${v.type}_w${w}_i${i}`;
      group.add(mesh);

      if (mesh.userData.burnerLight) {
        _vehicleLights[w].push(mesh.userData.burnerLight);
      }

      records.push({ ...v, mesh });
    }

    _wedgeVehicles[w] = records;
  }

  _initialized = true;
}

function _evalPose(wedgeIdx, v, tEval) {
  const p = v.pathFn ? v.pathFn(tEval) : { x: v.x, z: v.z, y: v.y, yaw: v.yaw };
  const x = p.x ?? v.x;
  const z = p.z ?? v.z;

  let yaw = p.yaw;
  let vx = 0;
  let vz = 0;
  if (v.pathFn) {
    const dt = 0.05;
    const pN = v.pathFn(tEval + dt);
    const dx = (pN.x ?? x) - x;
    const dz = (pN.z ?? z) - z;
    vx = dx / dt;
    vz = dz / dt;
    if (yaw === undefined) {
      yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : v.yaw;
    }
  } else if (yaw === undefined) {
    yaw = v.yaw;
  }

  let y = p.y;
  let pitch = p.pitch ?? 0;
  let roll = p.roll ?? 0;

  if (y === undefined) {
    if (WATERCRAFT_TYPES.has(v.type)) {
      const waveY = _waterWaveFn ? _waterWaveFn(wedgeIdx, x, z, tEval) : null;
      const baseWater = waveY !== null && waveY !== undefined ? waveY : (getWaterLevel(wedgeIdx, x, z) ?? 0);
      y = baseWater;
      pitch = Math.sin(tEval * 1.4 + v.phase) * 0.028;
      roll = Math.cos(tEval * 1.1 + v.phase) * 0.032;
    } else if (v.type === 'kite') {
      const gy = getRenderedMeshHeight(wedgeIdx, x, z);
      y = gy + 24 + Math.sin(tEval * 1.6 + v.phase) * 1.8;
      roll = Math.sin(tEval * 2.3 + v.phase) * 0.25;
      pitch = Math.cos(tEval * 1.9 + v.phase) * 0.14;
    } else if (v.type === 'hot_air_balloon') {
      const gy = getRenderedMeshHeight(wedgeIdx, x, z);
      y = gy + 38 + Math.sin(tEval * 0.35 + v.phase) * 4.5;
    } else {
      y = getRenderedMeshHeight(wedgeIdx, x, z);
      if (!AERIAL_TYPES.has(v.type)) {
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const hF = getRenderedMeshHeight(wedgeIdx, x + sinY * 1.8, z + cosY * 1.8);
        const hB = getRenderedMeshHeight(wedgeIdx, x - sinY * 1.8, z - cosY * 1.8);
        pitch = -Math.atan2(hF - hB, 3.6);
      }
    }
  }

  return { x, y, z, yaw, pitch, roll, vx, vz };
}

export function updateVehicles(t, camera) {
  _sharedUniforms.uTime.value = t;
  if (!_initialized) return;

  for (let w = 0; w < NUM_WEDGES; w++) {
    const records = _wedgeVehicles[w];
    for (let i = 0; i < records.length; i++) {
      const v = records[i];

      if (v.cars) {
        // Multi-car articulated trains & road_train
        for (let c = 0; c < v.cars.length; c++) {
          const tCar = t - c * v.carLag;
          const pose = _evalPose(w, v, tCar);
          const carMesh = v.cars[c];
          carMesh.position.set(pose.x, pose.y, pose.z);
          carMesh.rotation.order = 'YXZ';
          carMesh.rotation.set(pose.pitch, pose.yaw, pose.roll);
          if (pVisibleCheck(camera, w, t, pose, 4200)) {
            carMesh.visible = true;
          } else {
            carMesh.visible = false;
          }
        }

        // Road train trailing dust cloud
        if (v.dustMeshes) {
          for (let d = 0; d < v.dustMeshes.length; d++) {
            const puff = v.dustMeshes[d];
            const dLag = 1.8 + d * 0.28;
            const pose = _evalPose(w, v, t - dLag);
            const hJitter = (hash2(d, i, w * 71) - 0.5) * 2.4;
            const lift = 0.7 + (d / v.dustMeshes.length) * 4.5;
            const sc = (0.7 + (d / v.dustMeshes.length) * 2.6) * v.scale;
            puff.position.set(pose.x + hJitter, pose.y + lift, pose.z - hJitter * 0.6);
            puff.scale.setScalar(sc);
            puff.rotation.y = t * 0.5 + d;
          }
        }
        continue;
      }

      const pose = _evalPose(w, v, t);
      const m = v.mesh;
      m.position.set(pose.x, pose.y, pose.z);
      m.rotation.order = 'YXZ';
      m.rotation.set(pose.pitch, pose.yaw, pose.roll);

      if (m.userData.burnerLight) {
        // Deterministic flickering burner intensity
        const flicker = Math.max(0.15, Math.sin(t * 1.8 + v.phase)) * (0.75 + 0.25 * Math.sin(t * 19.0));
        m.userData.burnerLight.intensity = 18 * flicker;
      }
    }
  }
}

function pVisibleCheck(camera, wedgeIdx, t, pose, maxDist) {
  if (!camera) return true;
  wedgeLocalToWorld(wedgeIdx, { x: pose.x, y: pose.y, z: pose.z }, t, _tmpVec);
  const d = _tmpVec.distanceTo(camera.position);
  return d < maxDist;
}

/**
 * Returns active water wake emitters for water.js at time t.
 */
export function getActiveWakeSources(wedgeIdx, t) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return [];
  const sources = [];
  const records = _initialized ? _wedgeVehicles[wedgeIdx] : _vehicleQueues[wedgeIdx];
  for (let i = 0; i < records.length; i++) {
    const v = records[i];
    if (!WATERCRAFT_TYPES.has(v.type)) continue;
    const pose = _evalPose(wedgeIdx, v, t);
    sources.push({
      x: pose.x,
      z: pose.z,
      vx: pose.vx,
      vz: pose.vz,
      radius: v.type === 'ferry' ? 4.5 : v.type === 'trawler' ? 3.2 : 1.8,
      strength: v.type === 'ferry' ? 1.0 : v.type === 'raft' ? 0.75 : 0.6,
      type: v.type,
    });
  }
  return sources;
}

export function getCreatedVehicleLights() {
  return _vehicleLights;
}

export function getVehiclesStats() {
  let count = 0;
  for (let w = 0; w < NUM_WEDGES; w++) count += _vehicleQueues[w].length;
  return { totalVehicles: count };
}
