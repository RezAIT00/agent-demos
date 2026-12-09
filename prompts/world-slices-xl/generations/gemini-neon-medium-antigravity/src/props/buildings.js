import * as THREE from 'three';
import {
  NUM_WEDGES,
  registerCollider,
} from '../core/coords.js';
import { hash2, createPRNG } from '../core/prng.js';
import { getMaterialTextures, registerDeferredCSM } from '../core/textures.js';
import { getRenderedMeshHeight } from '../terrain/heightfield.js';

// ---------------------------------------------------------------------------
// Module State & Light Registry
// ---------------------------------------------------------------------------

let _wedgeGroups = null;
const _propsLights = Array.from({ length: NUM_WEDGES }, () => []);
const _animatedProps = []; // { type, mesh, phase, speed, light? }
const _matCache = new Map();
const _pbrMatCache = new Map();

const _sharedUniforms = {
  uTime: { value: 0 },
};

export function setBuildingsWedgeGroups(wedgeGroups) {
  _wedgeGroups = wedgeGroups;
}

export function registerBuildingLight(wedgeIdx, light) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !light) return null;
  _propsLights[wedgeIdx].push(light);
  return light;
}

export function getCreatedPropsLights(wedgeIdx) {
  if (typeof wedgeIdx === 'number') {
    return wedgeIdx >= 0 && wedgeIdx < NUM_WEDGES ? _propsLights[wedgeIdx] : [];
  }
  return _propsLights;
}

// ---------------------------------------------------------------------------
// Material Caching (Shared PBR Textures + Deferred CSM Shaders)
// ---------------------------------------------------------------------------

function _stdMat(key, color, roughness = 0.72, metalness = 0.08, extra = {}) {
  if (!_matCache.has(key)) {
    _matCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        ...extra,
      })
    );
  }
  return _matCache.get(key);
}

function _pbrMat(name, repeatX = 1, repeatY = 1, extra = {}) {
  const key = `${name}_${repeatX}_${repeatY}_${extra.emissiveIntensity || 0}`;
  if (_pbrMatCache.has(key)) return _pbrMatCache.get(key);

  const tex = getMaterialTextures(name);
  const map = tex.map;
  const normalMap = tex.normalMap;
  const roughnessMap = tex.roughnessMap;

  // Use UV scaling only if needed by cloning lightweight Texture wrapper when repeat != 1
  let useMap = map;
  let useNorm = normalMap;
  let useRough = roughnessMap;
  if (repeatX !== 1 || repeatY !== 1) {
    useMap = map.clone();
    useMap.repeat.set(repeatX, repeatY);
    useMap.needsUpdate = true;
    useNorm = normalMap.clone();
    useNorm.repeat.set(repeatX, repeatY);
    useNorm.needsUpdate = true;
    useRough = roughnessMap.clone();
    useRough.repeat.set(repeatX, repeatY);
    useRough.needsUpdate = true;
  }

  const mat = new THREE.MeshStandardMaterial({
    map: useMap,
    normalMap: useNorm,
    roughnessMap: useRough,
    roughness: 0.85,
    metalness: 0.04,
    ...extra,
  });
  _pbrMatCache.set(key, mat);
  return mat;
}

function _getCampfireFlameMaterial() {
  if (_matCache.has('campfire_flame')) return _matCache.get('campfire_flame');
  const mat = new THREE.MeshStandardMaterial({
    color: 0xff9b28,
    emissive: 0xff5a0a,
    emissiveIntensity: 3.4,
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
        float hT = clamp(position.y * 0.8, 0.0, 1.0);
        transformed.x += sin(uTime * 11.0 + position.y * 5.0) * 0.09 * hT;
        transformed.z += cos(uTime * 9.5 + position.y * 4.0) * 0.09 * hT;
        transformed.y *= (0.85 + 0.25 * sin(uTime * 14.0));
        `
      );
  };
  mat.onBeforeCompile = patchFn;
  mat.customProgramCacheKey = () => 'nocsm_campfire_flame';
  registerDeferredCSM(mat, patchFn, 'campfire_flame');
  _matCache.set('campfire_flame', mat);
  return mat;
}

function _getLaundryMaterial(colorHex) {
  const key = `laundry_${colorHex}`;
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const patchFn = (shader) => {
    shader.uniforms.uTime = _sharedUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayMask = clamp(-position.y + 0.5, 0.0, 1.2);
        transformed.z += sin(uTime * 2.6 + position.x * 2.5) * 0.14 * swayMask;
        `
      );
  };
  mat.onBeforeCompile = patchFn;
  mat.customProgramCacheKey = () => `nocsm_${key}`;
  registerDeferredCSM(mat, patchFn, key);
  _matCache.set(key, mat);
  return mat;
}

// ---------------------------------------------------------------------------
// Placement, Foundation Skirts & Automatic Collider Helpers
// ---------------------------------------------------------------------------

function _addFoundationSkirt(group, w, d, depth = 2.6, mat = null) {
  const skirtMat = mat || _pbrMat('rock_granite', 1, 1);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, depth + 0.3, d + 0.24), skirtMat);
  skirt.position.set(0, -(depth * 0.5) + 0.1, 0);
  skirt.receiveShadow = true;
  group.add(skirt);
}

function _addPitchedRoof(group, w, d, roofH, overhang, mat, yBase) {
  const halfW = w * 0.5 + overhang;
  const len = d + overhang * 2;
  const slopeLen = Math.hypot(halfW, roofH);
  const angle = Math.atan2(roofH, halfW);

  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.18, len), mat);
    slab.position.set(s * halfW * 0.5, yBase + roofH * 0.5, 0);
    slab.rotation.z = -s * angle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }
  // Ridge cap
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, len + 0.15), mat);
  ridge.position.set(0, yBase + roofH + 0.05, 0);
  group.add(ridge);

  // Gable triangle infill front & back
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w * 0.5, 0);
  gableShape.lineTo(w * 0.5, 0);
  gableShape.lineTo(0, roofH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: d, bevelEnabled: false });
  gableGeo.translate(0, yBase, -d * 0.5);
  return gableGeo;
}

function _addWindowFrame(group, x, y, z, w, h, rotY = 0, lit = false) {
  const frameMat = _stdMat('win_mullion', 0x38322e, 0.65, 0.1);
  const glassMat = lit
    ? _stdMat('win_glass_lit', 0xffdfa2, 0.2, 0.1, { emissive: 0xffc46b, emissiveIntensity: 1.35 })
    : _stdMat('win_glass_dark', 0x263848, 0.14, 0.25);

  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;

  const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.08), glassMat);
  wg.add(pane);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.1, 0.16), frameMat);
  top.position.set(0, h * 0.5, 0.03);
  wg.add(top);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, 0.22), frameMat);
  sill.position.set(0, -h * 0.5, 0.05);
  wg.add(sill);
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.12), frameMat);
  mullion.position.set(0, 0, 0.03);
  wg.add(mullion);
  group.add(wg);
}

function _placeAndRegister(wedgeIdx, group, opts = {}, colSpec = null) {
  const x = opts.x ?? 0;
  const z = opts.z ?? 0;
  const y = opts.y !== undefined ? opts.y : getRenderedMeshHeight(wedgeIdx, x, z);
  const yaw = opts.yaw ?? 0;
  const scale = opts.scale ?? 1.0;

  group.position.set(x, y, z);
  group.rotation.y = yaw;
  group.scale.setScalar(scale);

  if (colSpec) {
    if (colSpec.type === 'cylinder') {
      registerCollider({
        wedgeIdx,
        type: 'cylinder',
        center: { x, y, z },
        radius: (colSpec.radius ?? 2) * scale,
        height: (colSpec.height ?? 5) * scale,
        tag: colSpec.tag || group.name,
      });
    } else {
      const hw = (colSpec.halfW ?? 2) * scale;
      const hd = (colSpec.halfD ?? 2) * scale;
      const h = (colSpec.height ?? 5) * scale;
      const c = Math.abs(Math.cos(yaw));
      const s = Math.abs(Math.sin(yaw));
      const rx = hw * c + hd * s;
      const rz = hw * s + hd * c;
      registerCollider({
        wedgeIdx,
        type: 'box',
        min: { x: x - rx, y: y - 1.5, z: z - rz },
        max: { x: x + rx, y: y + h, z: z + rz },
        tag: colSpec.tag || group.name,
      });
    }
  }

  const parent = opts.parent || (_wedgeGroups && _wedgeGroups[wedgeIdx]);
  if (parent) parent.add(group);
  return group;
}

// ---------------------------------------------------------------------------
// JAPAN Builders
// ---------------------------------------------------------------------------

export function buildJapaneseTownHouse(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_townhouse';
  const w = opts.width ?? 6.2;
  const d = opts.depth ?? 7.8;
  const h1 = 2.9;
  const h2 = 2.5;

  const timber = _pbrMat('timber_dark', 2, 2);
  const plaster = _stdMat('jp_plaster', 0xece6d8, 0.85, 0.02);
  const kawara = _pbrMat('tile_kawara', 3, 2);

  _addFoundationSkirt(g, w, d, 2.5);

  // Lower storey + wooden lattice
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), timber);
  lower.position.set(0, h1 * 0.5, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Eave overhang above ground floor
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.14, 1.3), kawara);
  eave.rotation.x = 0.25;
  eave.position.set(0, h1 - 0.15, d * 0.5 + 0.45);
  eave.castShadow = true;
  g.add(eave);

  // Upper storey recessed slightly
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, h2, d - 0.6), plaster);
  upper.position.set(0, h1 + h2 * 0.5, -0.2);
  upper.castShadow = true;
  g.add(upper);

  // Gable & Kawara pitched roof
  const gableGeo = _addPitchedRoof(g, w - 0.2, d, 2.0, 0.85, kawara, h1 + h2);
  g.add(new THREE.Mesh(gableGeo, plaster));

  // Front doorway & warm shoji windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.1, 0.15), _stdMat('jp_shoji', 0xf6ebd2, 0.7, 0.0, { emissive: 0xffcf7a, emissiveIntensity: 0.75 }));
  door.position.set(-0.9, 1.05, d * 0.5 + 0.04);
  g.add(door);
  _addWindowFrame(g, 1.35, 1.5, d * 0.5 + 0.05, 1.6, 1.2, 0, true);
  _addWindowFrame(g, -1.2, h1 + 1.3, d * 0.5 - 0.48, 1.5, 1.1, 0, true);
  _addWindowFrame(g, 1.2, h1 + 1.3, d * 0.5 - 0.48, 1.5, 1.1, 0, false);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.55,
    halfD: d * 0.55,
    height: h1 + h2 + 2.0,
  });
}

export function buildConvenienceStore(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_konbini';
  const w = 10.5;
  const d = 7.4;
  const h = 3.8;

  _addFoundationSkirt(g, w, d, 2.5);
  const wallMat = _stdMat('konbini_wall', 0xf2f0ea, 0.6, 0.05);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Glowing storefront glass interior
  const glowGlass = _stdMat('konbini_glow', 0xf4fbff, 0.15, 0.05, {
    emissive: 0xdff4ff,
    emissiveIntensity: 1.5,
  });
  const storefront = new THREE.Mesh(new THREE.BoxGeometry(w - 1.6, 2.35, 0.16), glowGlass);
  storefront.position.set(0, 1.22, d * 0.5 + 0.03);
  g.add(storefront);

  // Tri-colour illuminated fascia sign
  const signColors = [0xe85a24, 0x168c48, 0x1a5cb8];
  for (let i = 0; i < 3; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.24, 0.35),
      _stdMat(`kon_s_${i}`, signColors[i], 0.35, 0.0, { emissive: signColors[i], emissiveIntensity: 0.75 })
    );
    strip.position.set(0, 2.8 + i * 0.26, d * 0.5 + 0.16);
    g.add(strip);
  }

  // Roof parapet & AC units
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.25, d + 0.3), _stdMat('kon_roof', 0x5c6268, 0.8, 0.1));
  roof.position.set(0, h + 0.12, 0);
  g.add(roof);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.52,
    halfD: d * 0.52,
    height: h + 0.4,
  });
}

export function buildVendingMachine(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_vending';
  const bodyCol = opts.color ?? 0xd83228;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.9, 0.78), _stdMat(`vm_c_${bodyCol}`, bodyCol, 0.35, 0.3));
  chassis.position.set(0, 0.95, 0);
  chassis.castShadow = true;
  g.add(chassis);

  const disp = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.85, 0.08),
    _stdMat('vm_disp', 0xfff8e6, 0.2, 0.0, { emissive: 0xdff6ff, emissiveIntensity: 2.2 })
  );
  disp.position.set(0, 1.32, 0.38);
  g.add(disp);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.08), _stdMat('vm_slot', 0x1e2024, 0.6, 0.4));
  slot.position.set(0, 0.35, 0.38);
  g.add(slot);

  if (opts.addLight) {
    const lt = new THREE.PointLight(0xd8f0ff, 5.5, 14, 2.0);
    lt.position.set(0, 1.35, 0.85);
    g.add(lt);
    registerBuildingLight(wedgeIdx, lt);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 0.65,
    halfD: 0.45,
    height: 1.95,
  });
}

export function buildPaperLantern(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_paper_lantern';
  const col = opts.color ?? 0xe83b28;
  const hPole = opts.poleHeight ?? 3.2;

  if (opts.withPole !== false) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, hPole + 0.6, 6), _pbrMat('timber_dark', 1, 1));
    pole.position.set(0, (hPole - 0.6) * 0.5, 0);
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), _pbrMat('timber_dark', 1, 1));
    arm.position.set(0, hPole, 0.26);
    g.add(arm);
  }

  const ly = opts.withPole !== false ? hPole - 0.35 : 0;
  const lz = opts.withPole !== false ? 0.5 : 0;

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    _stdMat(`plantern_${col}`, col, 0.45, 0.0, { emissive: col, emissiveIntensity: 2.3 })
  );
  glow.scale.set(0.88, 1.28, 0.88);
  glow.position.set(0, ly, lz);
  g.add(glow);

  const capMat = _stdMat('lantern_cap', 0x1a1a1c, 0.7, 0.2);
  for (const cy of [-0.28, 0.28]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 8), capMat);
    cap.position.set(0, ly + cy, lz);
    g.add(cap);
  }

  if (opts.addLight) {
    const lt = new THREE.PointLight(0xff7838, 8.0, 22, 1.8);
    lt.position.set(0, ly, lz);
    g.add(lt);
    registerBuildingLight(wedgeIdx, lt);
  }

  return _placeAndRegister(wedgeIdx, g, opts, null);
}

export function buildStoneLantern(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_stone_lantern';
  const stone = _pbrMat('rock_granite', 1, 1);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.35, 6), stone);
  base.position.set(0, 0.12, 0);
  g.add(base);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.05, 6), stone);
  shaft.position.set(0, 0.82, 0);
  shaft.castShadow = true;
  g.add(shaft);
  const firebox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.36, 6),
    _stdMat('toro_fire', 0xffe0a0, 0.4, 0.0, { emissive: 0xffaa38, emissiveIntensity: 1.9 })
  );
  firebox.position.set(0, 1.52, 0);
  g.add(firebox);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.36, 6), stone);
  roof.position.set(0, 1.88, 0);
  roof.castShadow = true;
  g.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 5), stone);
  finial.position.set(0, 2.12, 0);
  g.add(finial);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 0.55,
    height: 2.2,
  });
}

export function buildShrine(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_shrine';
  const vermilion = _stdMat('shrine_vermilion', 0xc83222, 0.45, 0.08);
  const timber = _pbrMat('timber_dark', 2, 2);
  const kawara = _pbrMat('tile_kawara', 3, 2);
  const stone = _pbrMat('rock_granite', 2, 2);

  _addFoundationSkirt(g, 9.4, 7.6, 2.8, stone);

  // Raised stone plinth & front stairs
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.0, 7.4), stone);
  plinth.position.set(0, 0.5, 0);
  plinth.receiveShadow = true;
  g.add(plinth);
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 0.45), stone);
    step.position.set(0, 0.12 + s * 0.24, 4.35 - s * 0.35);
    g.add(step);
  }

  // Main sanctuary hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 5.4), timber);
  hall.position.set(0, 2.8, -0.3);
  hall.castShadow = true;
  g.add(hall);

  // Vermilion front columns
  for (const px of [-3.3, -1.3, 1.3, 3.3]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 3.8, 8), vermilion);
    col.position.set(px, 2.9, 2.95);
    col.castShadow = true;
    g.add(col);
  }

  // Sweeping Kawara roof
  const gableGeo = _addPitchedRoof(g, 8.2, 6.8, 2.8, 1.4, kawara, 4.65);
  g.add(new THREE.Mesh(gableGeo, vermilion));

  // Ema wooden prayer plaque rack beside shrine!
  const emaGroup = new THREE.Group();
  emaGroup.position.set(5.8, 0.0, 2.2);
  emaGroup.rotation.y = -0.35;
  for (const ex of [-1.2, 1.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.3, 6), timber);
    post.position.set(ex, 1.15, 0);
    emaGroup.add(post);
  }
  const emaRoof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 0.9), kawara);
  emaRoof.rotation.x = 0.22;
  emaRoof.position.set(0, 2.32, 0);
  emaGroup.add(emaRoof);
  const plaqueWood = _stdMat('ema_plaque', 0xe2c48c, 0.85, 0.0);
  for (let row = 0; row < 2; row++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.06), timber);
    bar.position.set(0, 1.25 + row * 0.55, 0);
    emaGroup.add(bar);
    for (let p = 0; p < 7; p++) {
      const px = -1.05 + p * 0.35;
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.03), plaqueWood);
      plaque.position.set(px, 1.05 + row * 0.55, 0.04);
      plaque.rotation.z = (hash2(p, row, 88) - 0.5) * 0.18;
      emaGroup.add(plaque);
    }
  }
  g.add(emaGroup);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 5.5,
    halfD: 4.5,
    height: 7.8,
  });
}

export function buildBicycleRow(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'jp_bicycle_row';
  const count = opts.count ?? 4;
  const frameColors = [0x2a588a, 0xc83c30, 0xdcdcdc, 0x3a724a];
  const tireMat = _stdMat('bike_tire', 0x1a1c20, 0.85, 0.05);
  const chrome = _stdMat('bike_chrome', 0xbcc2c8, 0.3, 0.8);

  const rack = new THREE.Mesh(new THREE.BoxGeometry(count * 0.72, 0.08, 0.45), chrome);
  rack.position.set(0, 0.04, 0.35);
  g.add(rack);

  for (let i = 0; i < count; i++) {
    const bx = (i - (count - 1) * 0.5) * 0.68;
    const fMat = _stdMat(`bike_f_${i % 4}`, frameColors[i % 4], 0.4, 0.35);
    const bike = new THREE.Group();
    bike.position.set(bx, 0, 0);
    for (const wz of [-0.48, 0.48]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 5, 12), tireMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, 0.34, wz);
      bike.add(wheel);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 5), fMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, 0.68, 0);
    bike.add(bar);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 5), fMat);
    post.position.set(0, 0.62, -0.2);
    bike.add(post);
    const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.04), chrome);
    hbar.position.set(0, 0.95, 0.42);
    bike.add(hbar);
    g.add(bike);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: count * 0.38,
    halfD: 0.95,
    height: 1.1,
  });
}

export function buildUtilityPoleAndLines(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'utility_poles';
  const poles = opts.poles || [
    { x: opts.x ?? 0, z: opts.z ?? 0 },
    { x: (opts.x ?? 0) + 28, z: (opts.z ?? 0) + 2 },
  ];
  const poleMat = _stdMat('pole_concrete', 0x7c7e7a, 0.85, 0.05);
  const wireMat = _stdMat('power_wire', 0x181a1e, 0.6, 0.4);
  const hPole = opts.poleHeight ?? 8.2;

  const worldAnchors = [];
  for (let i = 0; i < poles.length; i++) {
    const px = poles[i].x;
    const pz = poles[i].z;
    const py = poles[i].y !== undefined ? poles[i].y : getRenderedMeshHeight(wedgeIdx, px, pz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, hPole + 1.5, 7), poleMat);
    pole.position.set(px, py + (hPole - 1.5) * 0.5, pz);
    pole.castShadow = true;
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.12), poleMat);
    arm.position.set(px, py + hPole - 0.4, pz);
    g.add(arm);

    if (i % 2 === 0) {
      const xfmr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 8), _stdMat('xfmr_grey', 0x484e54, 0.6, 0.4));
      xfmr.position.set(px + 0.28, py + hPole - 1.4, pz);
      g.add(xfmr);
    }
    worldAnchors.push(new THREE.Vector3(px, py + hPole - 0.35, pz));
  }

  // Sagging catenary power lines between consecutive poles
  for (let i = 0; i < worldAnchors.length - 1; i++) {
    const a = worldAnchors[i];
    const b = worldAnchors[i + 1];
    const sag = Math.min(2.2, a.distanceTo(b) * 0.055);
    for (const offset of [-0.65, 0, 0.65]) {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= sag;
      const p0 = new THREE.Vector3(a.x + offset * 0.3, a.y, a.z + offset);
      const p1 = new THREE.Vector3(mid.x + offset * 0.3, mid.y, mid.z + offset);
      const p2 = new THREE.Vector3(b.x + offset * 0.3, b.y, b.z + offset);
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const tube = new THREE.TubeGeometry(curve, 10, 0.025, 4, false);
      g.add(new THREE.Mesh(tube, wireMat));
    }
  }

  const parent = opts.parent || (_wedgeGroups && _wedgeGroups[wedgeIdx]);
  if (parent) parent.add(g);
  return g;
}

export function buildTunnelPortal(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'tunnel_portal';
  const w = opts.width ?? 10.5;
  const h = opts.height ?? 7.2;
  const depth = opts.depth ?? 22.0;

  const conc = _pbrMat('rock_granite', 2, 2);
  const darkVoid = _stdMat('tunnel_void', 0x050608, 0.98, 0.0, { side: THREE.DoubleSide });

  // Outer arched concrete portal wall
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.72, -2.5);
  shape.lineTo(w * 0.72, -2.5);
  shape.lineTo(w * 0.72, h + 1.8);
  shape.lineTo(-w * 0.72, h + 1.8);
  shape.closePath();

  const hole = new THREE.Path();
  const rw = w * 0.44;
  hole.moveTo(-rw, 0);
  hole.lineTo(-rw, h * 0.55);
  hole.absarc(0, h * 0.55, rw, Math.PI, 0, true);
  hole.lineTo(rw, 0);
  hole.closePath();
  shape.holes.push(hole);

  const portalGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2 });
  portalGeo.translate(0, 0, -1.2);
  const portal = new THREE.Mesh(portalGeo, conc);
  portal.castShadow = true;
  portal.receiveShadow = true;
  g.add(portal);

  // Wing walls
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, h + 1.6, 5.2), conc);
    wing.position.set(s * (w * 0.72), (h - 1.5) * 0.5, 2.2);
    wing.rotation.y = -s * 0.22;
    g.add(wing);
  }

  // Deep dark recessed tunnel barrel so trains/cars cleanly disappear inside
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rw, rw, depth, 14, 1, true, 0, Math.PI), darkVoid);
  barrel.rotation.z = Math.PI / 2;
  barrel.rotation.y = Math.PI / 2;
  barrel.position.set(0, h * 0.55, -depth * 0.5 - 1.0);
  g.add(barrel);

  const backPlug = new THREE.Mesh(new THREE.PlaneGeometry(rw * 2.1, h + 2.0), darkVoid);
  backPlug.position.set(0, h * 0.5, -depth - 1.0);
  g.add(backPlug);

  return _placeAndRegister(wedgeIdx, g, opts, null);
}

// ---------------------------------------------------------------------------
// EGYPT Builders
// ---------------------------------------------------------------------------

export function buildMudBrickHouse(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'egypt_mudbrick_house';
  const w = opts.width ?? 6.4;
  const d = opts.depth ?? 5.8;
  const h = opts.height ?? 3.6;
  const mud = _pbrMat('brick_mud', 2, 2);
  const wood = _pbrMat('timber_dark', 1, 1);

  _addFoundationSkirt(g, w, d, 2.6, mud);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mud);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Rooftop parapet
  for (const [px, pz, sx, sz] of [
    [0, d * 0.5 - 0.15, w, 0.3],
    [0, -d * 0.5 + 0.15, w, 0.3],
    [w * 0.5 - 0.15, 0, 0.3, d],
    [-w * 0.5 + 0.15, 0, 0.3, d],
  ]) {
    const para = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.65, sz), mud);
    para.position.set(px, h + 0.32, pz);
    g.add(para);
  }

  // Projecting wooden roof beams (toron)
  for (let b = -2; b <= 2; b++) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, d + 0.6, 5), wood);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(b * (w * 0.2), h - 0.25, 0);
    g.add(beam);
  }

  // Recessed wooden door & shuttered windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.16), wood);
  door.position.set(0, 1.02, d * 0.5 + 0.02);
  g.add(door);
  _addWindowFrame(g, -1.7, 1.9, d * 0.5 + 0.03, 0.9, 1.0, 0, false);
  _addWindowFrame(g, 1.7, 1.9, d * 0.5 + 0.03, 0.9, 1.0, 0, false);

  // Rooftop satellite dish!
  const dishGroup = new THREE.Group();
  dishGroup.position.set(w * 0.24, h + 0.05, -d * 0.2);
  dishGroup.rotation.y = 0.6;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 5), _stdMat('sat_pole', 0x55585e, 0.6, 0.5));
  mast.position.set(0, 0.3, 0);
  dishGroup.add(mast);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 10, 6, 0, Math.PI * 2, 0, 0.95),
    _stdMat('sat_dish', 0xe2e4e6, 0.4, 0.25, { side: THREE.DoubleSide })
  );
  dish.rotation.x = 0.85;
  dish.position.set(0, 0.68, 0.1);
  dishGroup.add(dish);
  g.add(dishGroup);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.52,
    halfD: d * 0.52,
    height: h + 1.0,
  });
}

export function buildMinaret(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'egypt_minaret';
  const stone = _pbrMat('rock_limestone', 2, 3);
  const gold = _stdMat('minaret_gold', 0xd8a832, 0.28, 0.85);

  _addFoundationSkirt(g, 4.4, 4.4, 2.8, stone);

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 4.2), stone);
  base.position.set(0, 3.1, 0);
  base.castShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 9.5, 8), stone);
  shaft.position.set(0, 10.95, 0);
  shaft.castShadow = true;
  g.add(shaft);

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.45, 0.85, 8), stone);
  balcony.position.set(0, 15.8, 0);
  g.add(balcony);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 3.4, 8), stone);
  upper.position.set(0, 17.8, 0);
  g.add(upper);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.12, 10, 8), stone);
  dome.scale.set(1.0, 1.45, 1.0);
  dome.position.set(0, 20.1, 0);
  g.add(dome);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 1.4, 6), gold);
  spire.position.set(0, 22.1, 0);
  g.add(spire);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 2.3,
    height: 22.5,
  });
}

export function buildMarketStall(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'market_stall';
  const style = opts.style || 'egypt';
  const wood = _pbrMat('timber_dark', 1, 1);
  const awningColor = opts.color ?? (style === 'india' ? 0xd94b28 : 0xb8382c);
  const awningMat = _stdMat(`awning_${awningColor}`, awningColor, 0.85, 0.0, { side: THREE.DoubleSide });

  // 4 timber posts + table
  for (const px of [-1.45, 1.45]) {
    for (const pz of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.55, 5), wood);
      post.position.set(px, 1.25, pz);
      g.add(post);
    }
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 2.4), awningMat);
  awning.rotation.x = 0.22;
  awning.position.set(0, 2.55, 0.1);
  awning.castShadow = true;
  g.add(awning);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.15), wood);
  counter.position.set(0, 0.42, 0.25);
  g.add(counter);

  // Conical spice mounds (saffron, turmeric, paprika, sumac, indigo)
  const spiceCols = [0xf2a81c, 0xc8321c, 0x8a2418, 0xe8d058, 0x5c8432];
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.36, 8),
      _stdMat(`spice_${i}`, spiceCols[(i + (opts.seed || 0)) % spiceCols.length], 0.95, 0)
    );
    cone.position.set(-0.9 + i * 0.6, 1.02, 0.4);
    g.add(cone);
  }

  // Burlap spice sacks on ground
  const sackMat = _stdMat('spice_sack', 0xb89c6a, 0.92, 0);
  for (let s = 0; s < 2; s++) {
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.56, 7), sackMat);
    sack.position.set(-1.1 + s * 0.55, 0.28, 1.08);
    g.add(sack);
  }

  // Rolled carpets & hanging brass lamps
  const carpetMat = _stdMat('carpet_red', 0x942428, 0.9, 0);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 7), carpetMat);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0.3, 0.98, -0.1);
  g.add(roll);

  const brassMat = _stdMat('brass_lamp', 0xd8a832, 0.28, 0.85, { emissive: 0xffaa30, emissiveIntensity: 0.45 });
  for (const lx of [-0.85, 0.85]) {
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), brassMat);
    lamp.position.set(lx, 2.05, 0.9);
    g.add(lamp);
  }

  // Optional chai kettle for India chai stalls
  if (style === 'india') {
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 5), _stdMat('chai_steel', 0xc8cdd2, 0.25, 0.85));
    kettle.position.set(1.05, 1.02, 0.2);
    g.add(kettle);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 1.65,
    halfD: 1.25,
    height: 2.7,
  });
}

// ---------------------------------------------------------------------------
// ICELAND Builders
// ---------------------------------------------------------------------------

export function buildIcelandChurch(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'iceland_church';
  const w = 6.2;
  const d = 11.4;
  const h = 4.2;

  const white = _stdMat('iceland_white', 0xf3f2ee, 0.65, 0.04);
  const redRoof = _stdMat('iceland_red_roof', 0xb82e24, 0.48, 0.25);
  const stone = _pbrMat('rock_basalt', 2, 2);

  _addFoundationSkirt(g, w, d, 2.8, stone);

  const nave = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white);
  nave.position.set(0, h * 0.5, 0);
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  const gableGeo = _addPitchedRoof(g, w, d, 3.0, 0.4, redRoof, h);
  g.add(new THREE.Mesh(gableGeo, white));

  // Front steeple tower & spire
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 2.6), white);
  tower.position.set(0, 4.1, d * 0.5 + 0.6);
  tower.castShadow = true;
  g.add(tower);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.6, 4), redRoof);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 10.5, d * 0.5 + 0.6);
  spire.castShadow = true;
  g.add(spire);

  // Red church door & side windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 0.16), redRoof);
  door.position.set(0, 1.15, d * 0.5 + 1.92);
  g.add(door);

  for (const wz of [-3.2, 0, 3.2]) {
    _addWindowFrame(g, w * 0.5 + 0.04, 2.2, wz, 0.85, 1.8, Math.PI / 2, true);
    _addWindowFrame(g, -w * 0.5 - 0.04, 2.2, wz, 0.85, 1.8, -Math.PI / 2, true);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.55,
    halfD: d * 0.62,
    height: 12.8,
  });
}

export function buildTurfHouse(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'iceland_turf_house';
  const w = 5.6;
  const d = 6.8;
  const h = 2.2;

  const moss = _pbrMat('moss_iceland', 2, 2);
  const timber = _pbrMat('timber_dark', 1, 1);

  _addFoundationSkirt(g, w + 1.2, d + 0.8, 2.5, moss);

  // Thick turf side berms
  const mound = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, h, d), moss);
  mound.position.set(0, h * 0.5, 0);
  mound.castShadow = true;
  g.add(mound);

  // Timber front gable wall
  const front = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, h + 0.4, 0.4), timber);
  front.position.set(0, (h + 0.4) * 0.5, d * 0.5 + 0.02);
  g.add(front);

  const gableGeo = _addPitchedRoof(g, w + 1.0, d + 0.4, 1.9, 0.4, moss, h);
  g.add(new THREE.Mesh(gableGeo, timber));

  _addWindowFrame(g, -1.2, 1.15, d * 0.5 + 0.25, 0.85, 0.9, 0, true);
  _addWindowFrame(g, 1.2, 1.15, d * 0.5 + 0.25, 0.85, 0.9, 0, true);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: (w + 1.0) * 0.52,
    halfD: d * 0.55,
    height: h + 2.0,
  });
}

export function buildViewingPlatform(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'viewing_platform';
  const w = opts.width ?? 7.5;
  const d = opts.depth ?? 4.8;
  const deckY = opts.deckHeight ?? 1.4;
  const wood = _pbrMat('timber_dark', 2, 2);

  // Heavy pilings extending 4m down into slope
  for (const px of [-w * 0.44, 0, w * 0.44]) {
    for (const pz of [-d * 0.44, d * 0.44]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, deckY + 4.0, 6), wood);
      post.position.set(px, (deckY - 4.0) * 0.5, pz);
      post.castShadow = true;
      g.add(post);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), wood);
  deck.position.set(0, deckY, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Guard railings
  for (const [rx, rz, rw, rd] of [
    [0, d * 0.47, w, 0.08],
    [w * 0.47, 0, 0.08, d],
    [-w * 0.47, 0, 0.08, d],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.1, rd), wood);
    rail.position.set(rx, deckY + 1.05, rz);
    g.add(rail);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.52,
    halfD: d * 0.52,
    height: deckY + 1.2,
  });
}

export function buildStoneCairn(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'iceland_stone_cairn';
  const stone = _pbrMat('rock_basalt', 1, 1);
  let cy = 0;
  for (let i = 0; i < 6; i++) {
    const r = 0.58 - i * 0.075;
    const h = 0.34 - i * 0.025;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stone);
    rock.scale.set(1.15, h / r, 0.95);
    rock.rotation.y = i * 0.9;
    rock.position.set((hash2(i, 1, 33) - 0.5) * 0.08, cy + h * 0.5, (hash2(i, 2, 33) - 0.5) * 0.08);
    rock.castShadow = true;
    g.add(rock);
    cy += h * 0.85;
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 0.65,
    height: 1.9,
  });
}

export function buildHarbourPier(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'harbour_pier';
  const w = opts.width ?? 6.8;
  const len = opts.length ?? 28.0;
  const wood = _pbrMat('timber_dark', 2, 6);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, len), wood);
  deck.position.set(0, 1.8, len * 0.5);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  for (let z = 1; z <= len; z += 4.5) {
    for (const px of [-w * 0.44, w * 0.44]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 14.0, 7), wood);
      pile.position.set(px, -4.5, z);
      g.add(pile);
      // Mooring bollard
      if (z % 9 < 2) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.65, 6), _stdMat('bollard', 0x262a30, 0.6, 0.6));
        bol.position.set(px * 0.88, 2.2, z);
        g.add(bol);
      }
    }
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.5,
    halfD: len * 0.5,
    height: 2.5,
  });
}

// ---------------------------------------------------------------------------
// BRAZIL Builders
// ---------------------------------------------------------------------------

export function buildFavelaCluster(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'brazil_favela_cluster';
  const rng = createPRNG((opts.seed ?? 411) + wedgeIdx * 79);
  const housePalette = [0xd85c38, 0xe8a832, 0x3b889c, 0xd87a8a, 0x489862, 0xe2d4ba];
  const brick = _pbrMat('brick_mud', 2, 2);
  const tankMat = _stdMat('water_tank_blue', 0x1e6eb8, 0.45, 0.05);

  const count = opts.count ?? 7;
  for (let i = 0; i < count; i++) {
    const col = Math.floor(i % 3) - 1;
    const row = Math.floor(i / 3);
    const hx = col * 5.2 + (rng() - 0.5) * 1.4;
    const hz = row * 5.4 + (rng() - 0.5) * 1.2;
    const hy = row * 2.4; // terraced uphill!
    const hw = 4.2 + rng() * 1.4;
    const hd = 4.0 + rng() * 1.2;
    const hh = 3.2 + rng() * 3.0;

    const hCol = housePalette[(rng() * housePalette.length) | 0];
    const wallMat = i % 2 === 0 ? brick : _stdMat(`fav_c_${hCol}`, hCol, 0.82, 0.02);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.1, 4.5, hd + 0.1), brick);
    skirt.position.set(hx, hy - 2.1, hz);
    g.add(skirt);

    const box = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), wallMat);
    box.position.set(hx, hy + hh * 0.5, hz);
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);

    // Windows
    _addWindowFrame(g, hx - hw * 0.22, hy + hh * 0.55, hz + hd * 0.5 + 0.04, 0.85, 0.9, 0, i % 2 === 0);
    _addWindowFrame(g, hx + hw * 0.22, hy + hh * 0.55, hz + hd * 0.5 + 0.04, 0.85, 0.9, 0, false);

    // Rooftop blue plastic water tank
    if (i % 2 === 0) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 1.05, 8), tankMat);
      tank.position.set(hx + hw * 0.25, hy + hh + 0.52, hz - hd * 0.2);
      g.add(tank);
    }

    // Strung laundry line with swaying clothes
    if (i === 1 || i === 4) {
      const lCols = [0xe83848, 0xf2c830, 0x3b88d8, 0xf6f6f4];
      for (let c = 0; c < 4; c++) {
        const cloth = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.58, 1, 2),
          _getLaundryMaterial(lCols[c])
        );
        cloth.position.set(hx - 1.0 + c * 0.65, hy + hh + 0.8, hz + hd * 0.3);
        g.add(cloth);
      }
    }
  }

  // Rooftop five-a-side football pitch on central terraced block!
  if (opts.withFootballPitch !== false) {
    const px = 0;
    const py = 5.4;
    const pz = 0;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 12.2), _pbrMat('concrete_road', 1, 1));
    slab.position.set(px, py, pz);
    g.add(slab);
    const turf = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.06, 11.4), _stdMat('pitch_turf', 0x267838, 0.88, 0));
    turf.position.set(px, py + 0.23, pz);
    g.add(turf);
    const lineMat = _stdMat('pitch_line', 0xf4f4f2, 0.7, 0);
    const midLine = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.02, 0.12), lineMat);
    midLine.position.set(px, py + 0.27, pz);
    g.add(midLine);
    for (const gz of [-5.5, 5.5]) {
      const goal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 0.8), lineMat);
      goal.position.set(px, py + 0.9, pz + gz);
      g.add(goal);
    }
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 8.5,
    halfD: 8.5,
    height: 11.0,
  });
}

export function buildCopacabanaHighRise(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'brazil_copacabana_highrise';
  const floors = opts.floors ?? 10;
  const floorH = 3.2;
  const h = floors * floorH;
  const w = opts.width ?? 16.0;
  const d = opts.depth ?? 13.0;

  const facade = _stdMat('copa_facade', opts.color ?? 0xe8e0d2, 0.65, 0.05);
  const glassLit = _pbrMat('glass_tower_lit', 2, 2, {
    emissive: 0xffffff,
    emissiveMap: getMaterialTextures('glass_tower_lit').map,
    emissiveIntensity: 0.75,
  });
  const balcRail = _stdMat('copa_balcony', 0x7aa4b8, 0.2, 0.2, { transparent: true, opacity: 0.6 });

  _addFoundationSkirt(g, w, d, 3.0);

  const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, h, d - 0.6), facade);
  core.position.set(0, h * 0.5, 0);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const winWrap = new THREE.Mesh(new THREE.BoxGeometry(w - 0.35, h - 2.0, d - 0.35), glassLit);
  winWrap.position.set(0, h * 0.5 + 1.0, 0);
  g.add(winWrap);

  // Cantilevered balconies on front
  for (let f = 1; f < floors; f++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.24, 1.8), facade);
    slab.position.set(0, f * floorH, d * 0.5 + 0.7);
    g.add(slab);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.95, 0.08), balcRail);
    rail.position.set(0, f * floorH + 0.55, d * 0.5 + 1.55);
    g.add(rail);
  }

  // Promenade streetlamp out front
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6), _stdMat('copa_lamp_pole', 0x262a30, 0.5, 0.6));
  lampPost.position.set(w * 0.45, 3.1, d * 0.5 + 3.2);
  g.add(lampPost);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), _stdMat('copa_bulb', 0xffe4aa, 0.2, 0, { emissive: 0xffcc70, emissiveIntensity: 2.2 }));
  bulb.position.set(w * 0.45, 6.2, d * 0.5 + 3.2);
  g.add(bulb);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.54,
    halfD: d * 0.6,
    height: h + 1.0,
  });
}

export function buildBeachUmbrella(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'beach_umbrella';
  const col = opts.color ?? 0xe84238;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.35, 6), _pbrMat('timber_dark', 1, 1));
  pole.position.set(0, 1.15, 0);
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.35, 0.48, 8, 1, true),
    _stdMat(`umb_${col}`, col, 0.85, 0, { side: THREE.DoubleSide })
  );
  canopy.position.set(0, 2.25, 0);
  canopy.rotation.x = 0.08;
  canopy.castShadow = true;
  g.add(canopy);

  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 1.85), _stdMat(`towel_${col}`, 0xf2ece0, 0.9, 0));
  towel.position.set(0.6, 0.03, 0.3);
  g.add(towel);

  return _placeAndRegister(wedgeIdx, g, opts, null);
}

export function buildBeachKiosk(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'beach_kiosk';
  const thatch = _pbrMat('thatch', 2, 1);
  const wood = _pbrMat('timber_dark', 1, 1);
  _addFoundationSkirt(g, 4.4, 3.6, 2.0, wood);

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 3.2), wood);
  base.position.set(0, 0.58, 0);
  base.castShadow = true;
  g.add(base);
  for (const px of [-1.9, 1.9]) {
    for (const pz of [-1.4, 1.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 6), wood);
      p.position.set(px, 1.4, pz);
      g.add(p);
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.65, 8), thatch);
  roof.position.set(0, 3.55, 0);
  roof.castShadow = true;
  g.add(roof);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 2.3,
    halfD: 1.8,
    height: 4.4,
  });
}

export function buildVolleyballCourt(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'volleyball_court';
  const tape = _stdMat('vb_tape', 0x2266b8, 0.7, 0);
  const postMat = _stdMat('vb_post', 0x555c64, 0.5, 0.6);
  const netMat = _stdMat('vb_net', 0xf2f2ee, 0.85, 0, { transparent: true, opacity: 0.65, side: THREE.DoubleSide });

  // Boundary lines (8m x 16m)
  for (const lx of [-4, 4]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 16), tape);
    line.position.set(lx, 0.03, 0);
    g.add(line);
  }
  for (const lz of [-8, 8]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.03, 0.1), tape);
    line.position.set(0, 0.03, lz);
    g.add(line);
  }
  for (const px of [-4.5, 4.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.55, 6), postMat);
    post.position.set(px, 1.27, 0);
    g.add(post);
  }
  const net = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 1.0), netMat);
  net.position.set(0, 1.92, 0);
  g.add(net);

  return _placeAndRegister(wedgeIdx, g, opts, null);
}

// ---------------------------------------------------------------------------
// UNITED STATES Builders
// ---------------------------------------------------------------------------

export function buildWatchtower(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'usa_watchtower';
  const stone = _pbrMat('rock_sandstone', 3, 4);
  const darkStone = _pbrMat('rock_red_canyon', 2, 2);

  _addFoundationSkirt(g, 8.2, 8.2, 3.2, darkStone);

  // Kiva circular base + battered tiered cylindrical tower (21 m tall)
  const kiva = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 3.8, 12), stone);
  kiva.position.set(0, 1.9, 0);
  kiva.castShadow = true;
  g.add(kiva);

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.5, 9.6, 12), stone);
  mid.position.set(0, 8.4, 0);
  mid.castShadow = true;
  g.add(mid);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.8, 6.4, 12), darkStone);
  top.position.set(0, 16.4, 0);
  top.castShadow = true;
  g.add(top);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.65, 1.2, 12), stone);
  cap.position.set(0, 20.1, 0);
  g.add(cap);

  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * Math.PI * 2;
    _addWindowFrame(g, Math.sin(ang) * 2.7, 17.5, Math.cos(ang) * 2.7, 1.0, 1.3, ang, true);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 4.8,
    height: 21.0,
  });
}

export function buildLodge(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'usa_rim_lodge';
  const w = 16.0;
  const d = 11.0;
  const h = 4.6;

  const timber = _pbrMat('timber_dark', 3, 2);
  const stone = _pbrMat('rock_limestone', 2, 2);
  const shingle = _stdMat('lodge_shingle', 0x423830, 0.88, 0.02);

  _addFoundationSkirt(g, w, d, 3.0, stone);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), timber);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const gableGeo = _addPitchedRoof(g, w, d, 3.4, 1.1, shingle, h);
  g.add(new THREE.Mesh(gableGeo, timber));

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.8, h + 4.4, 1.8), stone);
  chimney.position.set(w * 0.35, (h + 4.4) * 0.5, -d * 0.25);
  chimney.castShadow = true;
  g.add(chimney);

  // Porch & warm windows
  const porch = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.35, 2.8), stone);
  porch.position.set(0, 0.18, d * 0.5 + 1.4);
  g.add(porch);
  for (const wx of [-4.8, -1.8, 1.8, 4.8]) {
    _addWindowFrame(g, wx, 2.3, d * 0.5 + 0.05, 1.8, 1.5, 0, true);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.55,
    halfD: d * 0.65,
    height: 8.5,
  });
}

export function buildCanyonCamp(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'usa_canyon_camp';
  const tentColors = [0xd86228, 0x2b78a8, 0xe0aa28];
  const positions = [
    { x: -3.2, z: -2.0, yaw: 0.4 },
    { x: 3.4, z: -1.5, yaw: -0.5 },
    { x: 0.2, z: -4.2, yaw: 0.1 },
  ];

  for (let i = 0; i < positions.length; i++) {
    const tp = positions[i];
    const tMat = _stdMat(`tent_${i}`, tentColors[i], 0.78, 0.02);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), tMat);
    dome.scale.set(1.0, 0.85, 1.25);
    dome.position.set(tp.x, 0, tp.z);
    dome.rotation.y = tp.yaw;
    dome.castShadow = true;
    g.add(dome);
  }

  // Central campfire
  buildCampfire(wedgeIdx, { x: 0, z: 0.8, y: 0, parent: g, addLight: opts.addLight });

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 4.5,
    height: 2.0,
  });
}

export function buildViewingTelescope(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'viewing_telescope';
  const chrome = _stdMat('tele_chrome', 0xd0d4da, 0.24, 0.85);
  const iron = _stdMat('tele_iron', 0x35393e, 0.6, 0.6);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.38, 7), iron);
  stand.position.set(0, 0.69, 0);
  g.add(stand);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.48, 8), chrome);
  scope.rotation.x = Math.PI / 2 - 0.12;
  scope.position.set(0, 1.44, 0.05);
  g.add(scope);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 0.3,
    height: 1.55,
  });
}

// ---------------------------------------------------------------------------
// INDIA Builders
// ---------------------------------------------------------------------------

export function buildIndianTownBuilding(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'india_town_building';
  const w = opts.width ?? 7.2;
  const d = opts.depth ?? 6.8;
  const floors = opts.floors ?? 2;
  const h = floors * 3.1;

  const palette = [0xdf9e6e, 0xe8c488, 0xd47864, 0x86b2b8, 0xe6ddd0];
  const wallCol = opts.color ?? palette[(opts.seed ?? 5) % palette.length];
  const wallMat = _stdMat(`in_wall_${wallCol}`, wallCol, 0.82, 0.02);
  const stone = _pbrMat('rock_sandstone', 2, 2);

  _addFoundationSkirt(g, w, d, 2.5, stone);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Parapet cornice
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.65, d + 0.35), stone);
  parapet.position.set(0, h + 0.32, 0);
  g.add(parapet);

  // Coloured shopfront fabric awning
  const awnCol = opts.awningColor ?? 0xd83b28;
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.6, 0.08, 1.8),
    _stdMat(`in_awn_${awnCol}`, awnCol, 0.85, 0)
  );
  awning.rotation.x = 0.28;
  awning.position.set(0, 2.65, d * 0.5 + 0.82);
  awning.castShadow = true;
  g.add(awning);

  for (let f = 1; f < floors; f++) {
    _addWindowFrame(g, -w * 0.24, f * 3.1 + 1.5, d * 0.5 + 0.04, 1.1, 1.35, 0, true);
    _addWindowFrame(g, w * 0.24, f * 3.1 + 1.5, d * 0.5 + 0.04, 1.1, 1.35, 0, false);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.52,
    halfD: d * 0.52,
    height: h + 0.8,
  });
}

export function buildGhatSteps(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'india_ghat_steps';
  const w = opts.width ?? 22.0;
  const steps = opts.steps ?? 12;
  const stone = _pbrMat('rock_sandstone', 4, 2);

  for (let s = 0; s < steps; s++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(w, 0.65, 1.6), stone);
    tread.position.set(0, -s * 0.52, s * 1.35);
    tread.receiveShadow = true;
    g.add(tread);
  }

  // Spread colourful saris / laundry drying on stone steps
  const sariCols = [0xe82858, 0xf2a618, 0x188c7c, 0x98289c, 0xd84828];
  for (let i = 0; i < 6; i++) {
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.05, 1.1),
      _stdMat(`ghat_sari_${i % 5}`, sariCols[i % 5], 0.9, 0)
    );
    cloth.position.set(-w * 0.34 + i * 3.1, -((i % 3) + 2) * 0.52 + 0.34, ((i % 3) + 2) * 1.35);
    g.add(cloth);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.5,
    halfD: steps * 0.7,
    height: 1.5,
  });
}

export function buildGatewayRed(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'india_gateway_red';
  const w = opts.width ?? 26.0;
  const h = opts.height ?? 16.5;
  const d = opts.depth ?? 11.0;

  const redSand = _pbrMat('rock_red_canyon', 3, 2);
  const marble = _pbrMat('marble_white_inlay', 2, 2);

  _addFoundationSkirt(g, w, d, 3.0, redSand);

  // Left & right monumental piers flanking central archway
  for (const s of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, h, d), redSand);
    pier.position.set(s * (w * 0.34), h * 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);

    // Octagonal corner turrets + white marble chhatri domes
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.55, h + 2.5, 8), redSand);
    turret.position.set(s * (w * 0.5), (h + 2.5) * 0.5, d * 0.45);
    g.add(turret);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 7), marble);
    dome.position.set(s * (w * 0.5), h + 3.2, d * 0.45);
    g.add(dome);
  }

  // Central lintel spandrel above grand arch
  const spandrel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, h * 0.36, d), redSand);
  spandrel.position.set(0, h * 0.82, 0);
  spandrel.castShadow = true;
  g.add(spandrel);

  // Marble inlay trim arch frame
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.7, d + 0.3), marble);
  trim.position.set(0, h + 0.25, 0);
  g.add(trim);

  // Roofline row of miniature chhatri cupolas
  for (let c = -2; c <= 2; c++) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), marble);
    cup.position.set(c * 3.2, h + 1.8, 0);
    g.add(cup);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.52,
    halfD: d * 0.52,
    height: h + 3.5,
  });
}

// ---------------------------------------------------------------------------
// AUSTRALIA Builders
// ---------------------------------------------------------------------------

export function buildSydneyTower(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'australia_sydney_tower';
  const w = opts.width ?? 18.0;
  const d = opts.depth ?? 16.0;
  const h = opts.height ?? 68.0;

  const glassLit = _pbrMat('glass_tower_lit', Math.max(2, Math.round(w / 6)), Math.max(4, Math.round(h / 12)), {
    emissive: 0xffffff,
    emissiveMap: getMaterialTextures('glass_tower_lit').map,
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.45,
  });
  const frameMat = _stdMat('cbd_steel', 0x363d48, 0.45, 0.7);

  _addFoundationSkirt(g, w, d, 3.5, frameMat);

  // Podium base
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 2.0, 7.5, d + 2.0), frameMat);
  podium.position.set(0, 3.75, 0);
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Curtain-wall glass tower body (with lit rooms & people silhouettes!)
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h - 7.5, d), glassLit);
  shaft.position.set(0, 7.5 + (h - 7.5) * 0.5, 0);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Structural corner mullions & crown
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, h, 0.65), frameMat);
      pil.position.set(sx, h * 0.5, sz);
      g.add(pil);
    }
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 4.2, d * 0.76), frameMat);
  crown.position.set(0, h + 2.1, 0);
  g.add(crown);

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: w * 0.54,
    halfD: d * 0.54,
    height: h + 4.2,
  });
}

export function buildWaterfrontCafe(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'australia_waterfront_cafe';
  const wood = _pbrMat('timber_dark', 2, 2);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.35, 8.0), wood);
  deck.position.set(0, 0.18, 0);
  deck.receiveShadow = true;
  g.add(deck);
  _addFoundationSkirt(g, 11.0, 8.0, 2.5, wood);

  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.1, 3.4), _stdMat('cafe_wall', 0x2c343c, 0.5, 0.2));
  kiosk.position.set(0, 1.75, -1.8);
  kiosk.castShadow = true;
  g.add(kiosk);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.12, 3.2), _stdMat('cafe_awn', 0xeae4d6, 0.8, 0));
  awning.rotation.x = 0.15;
  awning.position.set(0, 3.1, 0.8);
  awning.castShadow = true;
  g.add(awning);

  // Outdoor café tables + umbrellas
  for (const tx of [-3.0, 0, 3.0]) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 10), _stdMat('cafe_tbl', 0xf2f0ea, 0.5, 0.1));
    tbl.position.set(tx, 0.95, 2.1);
    g.add(tbl);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.78, 6), _stdMat('cafe_leg', 0x2a2c30, 0.5, 0.6));
    leg.position.set(tx, 0.55, 2.1);
    g.add(leg);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'box',
    halfW: 5.6,
    halfD: 4.1,
    height: 3.5,
  });
}

export function buildWindmill(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'australia_windmill';
  const steel = _stdMat('windmill_steel', 0x8e949c, 0.48, 0.68);
  const galv = _stdMat('windmill_galv', 0xbac0c6, 0.35, 0.75);
  const h = opts.height ?? 13.5;

  // 4-leg tapered steel lattice legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, h + 1.5, 5), steel);
      leg.position.set(sx * 0.9, (h - 1.5) * 0.5, sz * 0.9);
      leg.rotation.z = sx * 0.09;
      leg.rotation.x = -sz * 0.09;
      leg.castShadow = true;
      g.add(leg);
    }
  }
  for (let y = 3; y < h; y += 3) {
    const w = 1.8 * (1 - y / (h * 1.4));
    const brace = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, w), steel);
    brace.position.set(0, y, 0);
    g.add(brace);
  }

  // Spinning rotor hub
  const rotor = new THREE.Group();
  rotor.position.set(0, h, 0.65);
  const blades = 12;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.95, 0.04), galv);
    blade.position.set(Math.sin(a) * 1.35, Math.cos(a) * 1.35, 0);
    blade.rotation.z = -a;
    blade.rotation.y = 0.45;
    rotor.add(blade);
  }
  g.add(rotor);

  // Tail vane
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 2.2), galv);
  tail.position.set(0, h, -1.3);
  g.add(tail);

  // Corrugated stock water tank beside windmill
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 2.2, 14), galv);
  tank.position.set(3.4, 1.1, 0.5);
  tank.castShadow = true;
  g.add(tank);

  _animatedProps.push({
    type: 'windmill_rotor',
    mesh: rotor,
    phase: opts.phase ?? hash2(Math.round(opts.x ?? 0), Math.round(opts.z ?? 0), 77) * Math.PI * 2,
    speed: opts.speed ?? 1.8,
  });

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 2.2,
    height: h + 2.0,
  });
}

export function buildTermiteMound(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'termite_mound';
  const clay = _pbrMat('soil_laterite', 2, 2);
  const h = opts.height ?? 3.4;

  const main = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 8, 3), clay);
  main.scale.set(1.0, 1.0, 0.75);
  main.position.set(0, h * 0.5 - 0.3, 0);
  main.castShadow = true;
  g.add(main);
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, h * 0.72, 6), clay);
    spire.position.set(Math.cos(a) * 0.6, h * 0.32 - 0.2, Math.sin(a) * 0.5);
    g.add(spire);
  }

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 1.25,
    height: h,
  });
}

export function buildCampfire(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'campfire';
  const stone = _pbrMat('rock_basalt', 1, 1);
  const wood = _pbrMat('timber_dark', 1, 1);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stone);
    rock.position.set(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62);
    g.add(rock);
  }
  for (let l = 0; l < 3; l++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 1.1, 6), wood);
    log.rotation.z = Math.PI / 2 - 0.25;
    log.rotation.y = (l / 3) * Math.PI;
    log.position.set(0, 0.14, 0);
    g.add(log);
  }
  const ember = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 7, 5),
    _stdMat('ember_bed', 0xff4508, 0.6, 0, { emissive: 0xff3d00, emissiveIntensity: 2.5 })
  );
  ember.scale.set(1.2, 0.35, 1.2);
  ember.position.set(0, 0.1, 0);
  g.add(ember);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 6), _getCampfireFlameMaterial());
  flame.position.set(0, 0.45, 0);
  g.add(flame);

  let lt = null;
  if (opts.addLight !== false) {
    lt = new THREE.PointLight(0xff7d28, 11.0, 28, 1.8);
    lt.position.set(0, 0.9, 0);
    g.add(lt);
    registerBuildingLight(wedgeIdx, lt);
  }

  _animatedProps.push({
    type: 'campfire',
    mesh: flame,
    light: lt,
    phase: opts.phase ?? hash2(Math.round(opts.x ?? 0), Math.round(opts.z ?? 0), 99) * Math.PI * 2,
    speed: 1.0,
  });

  if (opts.parent) {
    g.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
    opts.parent.add(g);
    return g;
  }
  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: 0.75,
    height: 1.0,
  });
}

// ---------------------------------------------------------------------------
// KENYA Builders
// ---------------------------------------------------------------------------

export function buildMaasaiKraal(wedgeIdx, opts = {}) {
  const g = new THREE.Group();
  g.name = 'kenya_maasai_kraal';
  const radius = opts.radius ?? 22.0;
  const mud = _pbrMat('brick_mud', 2, 2);
  const thatch = _pbrMat('thatch', 2, 2);
  const thornMat = _stdMat('boma_thorn', 0x4c422c, 0.95, 0);

  // Circular acacia-thorn boma enclosure ring (with gateway gap at +Z)
  const segs = 28;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    if (Math.abs(a - Math.PI * 0.5) < 0.22) continue; // entrance gap
    const bx = Math.cos(a) * radius;
    const bz = Math.sin(a) * radius;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), thornMat);
    bush.scale.set(1.5, 0.85, 1.15);
    bush.rotation.y = -a;
    bush.position.set(bx, 0.65, bz);
    bush.castShadow = true;
    g.add(bush);
  }

  // Round mud-and-thatch enkaji huts inside perimeter
  const hutAngles = [0.2, 1.35, 2.45, 3.6, 4.75];
  for (let i = 0; i < hutAngles.length; i++) {
    const a = hutAngles[i];
    const hx = Math.cos(a) * (radius * 0.62);
    const hz = Math.sin(a) * (radius * 0.62);
    const hut = new THREE.Group();
    hut.position.set(hx, 0, hz);
    hut.rotation.y = -a + Math.PI / 2;

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 1.85, 10), mud);
    wall.position.set(0, 0.92, 0);
    wall.castShadow = true;
    hut.add(wall);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.65, 10), thatch);
    roof.position.set(0, 2.45, 0);
    roof.castShadow = true;
    hut.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.35, 0.2), _stdMat('hut_door', 0x221a14, 0.9, 0));
    door.position.set(0, 0.68, 2.35);
    hut.add(door);
    g.add(hut);
  }

  // Colourful Maasai beadwork display rack
  const beadRack = new THREE.Group();
  beadRack.position.set(4.5, 0, 6.5);
  const post = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.12), _pbrMat('timber_dark', 1, 1));
  post.position.set(0, 0.7, 0);
  beadRack.add(post);
  const beadCols = [0xd82222, 0xf2c822, 0x2266c8, 0xffffff, 0x229848];
  for (let b = 0; b < 5; b++) {
    const necklace = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.055, 5, 10),
      _stdMat(`bead_${b}`, beadCols[b], 0.4, 0.1)
    );
    necklace.position.set(-0.95 + b * 0.48, 0.95, 0.1);
    beadRack.add(necklace);
  }
  g.add(beadRack);

  // Central firelight
  buildCampfire(wedgeIdx, { x: 0, z: 0, y: 0, parent: g, addLight: opts.addLight !== false });

  return _placeAndRegister(wedgeIdx, g, opts, {
    type: 'cylinder',
    radius: radius + 1.5,
    height: 3.5,
  });
}

// ---------------------------------------------------------------------------
// Per-Frame Pure f(t) Update for Animated Props (Windmills, Campfires)
// ---------------------------------------------------------------------------

export function updateBuildings(t) {
  _sharedUniforms.uTime.value = t;
  for (let i = 0; i < _animatedProps.length; i++) {
    const p = _animatedProps[i];
    if (p.type === 'windmill_rotor') {
      p.mesh.rotation.z = t * p.speed + p.phase;
    } else if (p.type === 'campfire' && p.light) {
      const flicker = 0.78 + 0.22 * Math.sin(t * 13.0 + p.phase) * Math.cos(t * 7.3 + p.phase);
      p.light.intensity = 11.5 * flicker;
    }
  }
}
