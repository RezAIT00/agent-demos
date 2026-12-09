import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  polarToLocal,
  localToPolar,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import {
  getRenderedMeshHeight,
  getWaterLevel,
  getSurfaceBiome,
} from '../terrain/heightfield.js';
import { registerCutFaceAlcove } from '../terrain/cutfaces.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerFlora } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import {
  setBuildingsWedgeGroups,
  getCreatedPropsLights,
} from '../props/buildings.js';

const _wedgeGroups = new Array(NUM_WEDGES).fill(null);
const _registeredLightSet = new WeakSet();

export function setCountryWedgeGroup(wedgeIdx, wedgeGroup) {
  if (wedgeIdx >= 0 && wedgeIdx < NUM_WEDGES && wedgeGroup) {
    _wedgeGroups[wedgeIdx] = wedgeGroup;
    setBuildingsWedgeGroups(_wedgeGroups);
  }
}

export function getCountryWedgeGroups() {
  return _wedgeGroups;
}

/**
 * Convert canonical wedge-local polar (r, phi) to { x, z }.
 */
export function polarPos(r, phi) {
  return polarToLocal(r, phi);
}

/**
 * Place an Object3D on the exact rendered terrain mesh height at (r, phi) + yOffset.
 * Adds to explicit wedgeGroup if passed, else _wedgeGroups[wedgeIdx] if set.
 */
export function placeGround(wedgeIdx, obj, r, phi, yOffset = 0, wedgeGroup = null) {
  const { x, z } = polarToLocal(r, phi);
  const y = getRenderedMeshHeight(wedgeIdx, x, z) + yOffset;
  if (obj && obj.position) {
    obj.position.set(x, y, z);
  }
  const parent = wedgeGroup || _wedgeGroups[wedgeIdx];
  if (parent && obj && obj.parent !== parent) {
    parent.add(obj);
  }
  return { x, y, z };
}

function _resolveWaypoints(wedgeIdx, polarWaypoints, opts = {}) {
  const useWater = Boolean(opts.useWater);
  const yOffset = opts.yOffset ?? 0;
  const fixedY = typeof opts.yLevel === 'number' ? opts.yLevel : null;

  return polarWaypoints.map((wp) => {
    const r = Array.isArray(wp) ? wp[0] : wp.r;
    const phi = Array.isArray(wp) ? wp[1] : wp.phi;
    const { x, z } = polarToLocal(r, phi);
    let y;
    if (!Array.isArray(wp) && typeof wp.y === 'number') {
      y = wp.y;
    } else if (fixedY !== null) {
      y = fixedY + yOffset;
    } else if (useWater) {
      const wy = getWaterLevel(wedgeIdx, x, z);
      y = (wy !== null ? wy : getRenderedMeshHeight(wedgeIdx, x, z)) + yOffset;
    } else {
      y = getRenderedMeshHeight(wedgeIdx, x, z) + yOffset;
    }
    return new THREE.Vector3(x, y, z);
  });
}

/**
 * Build a smooth closed-loop pathFn(t) -> { x, y, z, yaw, speed }.
 */
export function makeClosedLoopPath(wedgeIdx, polarWaypoints, duration = 30, opts = {}) {
  const pts = _resolveWaypoints(wedgeIdx, polarWaypoints, opts);
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const totalLen = Math.max(1e-3, curve.getLength());
  const dur = Math.max(0.5, duration);
  const phase = opts.phase ?? 0;
  const snapToGround = opts.snapToGround !== false && typeof opts.yLevel !== 'number' && !opts.preserveWaypointY;
  const useWater = Boolean(opts.useWater);
  const yOffset = opts.yOffset ?? 0;

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return function pathFn(t) {
    const raw = (t + phase) / dur;
    const u = ((raw % 1) + 1) % 1;
    curve.getPointAt(u, tmpPos);
    curve.getTangentAt(u, tmpTan);

    let y = tmpPos.y;
    if (snapToGround) {
      if (useWater) {
        const wy = getWaterLevel(wedgeIdx, tmpPos.x, tmpPos.z);
        y = (wy !== null ? wy : getRenderedMeshHeight(wedgeIdx, tmpPos.x, tmpPos.z)) + yOffset;
      } else {
        y = getRenderedMeshHeight(wedgeIdx, tmpPos.x, tmpPos.z) + yOffset;
      }
    }

    const yaw = Math.atan2(tmpTan.x, tmpTan.z);
    const speed = totalLen / dur;
    return { x: tmpPos.x, y, z: tmpPos.z, yaw, speed };
  };
}

/**
 * Build a smooth reciprocating pathFn(t) -> { x, y, z, yaw, speed } with endpoint pauses.
 */
export function makeBackAndForthPath(wedgeIdx, polarWaypoints, duration = 20, pauseFrac = 0.08, opts = {}) {
  const pts = _resolveWaypoints(wedgeIdx, polarWaypoints, opts);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const totalLen = Math.max(1e-3, curve.getLength());
  const dur = Math.max(0.5, duration);
  const pFrac = Math.max(0, Math.min(0.42, pauseFrac));
  const phase = opts.phase ?? 0;
  const snapToGround = opts.snapToGround !== false && typeof opts.yLevel !== 'number' && !opts.preserveWaypointY;
  const useWater = Boolean(opts.useWater);
  const yOffset = opts.yOffset ?? 0;
  const keepOrientation = Boolean(opts.keepOrientation);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return function pathFn(t) {
    const raw = (t + phase) / dur;
    const cyc = ((raw % 1) + 1) % 1;

    let u = 0;
    let dir = 1;
    let speedMul = 0;
    const half = 0.5;
    const moveSpan = Math.max(0.02, half - pFrac);

    if (cyc < moveSpan) {
      const s = cyc / moveSpan;
      u = s * s * (3 - 2 * s);
      dir = 1;
      speedMul = (6 * s * (1 - s)) / moveSpan;
    } else if (cyc < half) {
      u = 1;
      dir = 1;
      speedMul = 0;
    } else if (cyc < half + moveSpan) {
      const s = (cyc - half) / moveSpan;
      u = 1 - s * s * (3 - 2 * s);
      dir = -1;
      speedMul = (6 * s * (1 - s)) / moveSpan;
    } else {
      u = 0;
      dir = -1;
      speedMul = 0;
    }

    curve.getPointAt(u, tmpPos);
    curve.getTangentAt(u, tmpTan);

    let y = tmpPos.y;
    if (snapToGround) {
      if (useWater) {
        const wy = getWaterLevel(wedgeIdx, tmpPos.x, tmpPos.z);
        y = (wy !== null ? wy : getRenderedMeshHeight(wedgeIdx, tmpPos.x, tmpPos.z)) + yOffset;
      } else {
        y = getRenderedMeshHeight(wedgeIdx, tmpPos.x, tmpPos.z) + yOffset;
      }
    }

    const tx = keepOrientation ? tmpTan.x : tmpTan.x * dir;
    const tz = keepOrientation ? tmpTan.z : tmpTan.z * dir;
    const yaw = opts.fixedYaw !== undefined ? opts.fixedYaw : Math.atan2(tx, tz);
    const speed = (totalLen / dur) * speedMul;
    return { x: tmpPos.x, y, z: tmpPos.z, yaw, speed };
  };
}

/**
 * Scatter grounded walk / stand_chat / activity humans cleanly in a polar disc.
 */
export function scatterCrowd(wedgeIdx, rCenter, phiCenter, radius, count, opts = {}, seed = 1000) {
  const rng = createPRNG((seed | 0) + wedgeIdx * 1013);
  const center = polarToLocal(rCenter, phiCenter);
  const allowWater = Boolean(opts.allowWater);
  const maxSlope = opts.maxSlope ?? 0.30;
  const activity = opts.activity || 'mixed';
  const walkRadius = opts.walkRadius ?? 7.5;
  const minR = R_INNER_LOCAL + 4;
  const maxR = R_OUTER_LOCAL - 4;
  const maxPhi = WEDGE_HALF_ANGLE - 0.008;

  const placed = [];
  let attempts = 0;
  const maxAttempts = Math.max(count * 8, 64);

  while (placed.length < count && attempts < maxAttempts) {
    attempts++;
    const ang = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * radius;
    const x = center.x + Math.cos(ang) * dist;
    const z = center.z + Math.sin(ang) * dist;
    const { r, phi } = localToPolar(x, z);
    if (r < minR || r > maxR || Math.abs(phi) > maxPhi) continue;

    if (!allowWater && getWaterLevel(wedgeIdx, x, z) !== null) continue;
    const biome = getSurfaceBiome(wedgeIdx, x, z);
    if (biome.slope > maxSlope) continue;

    const act =
      activity === 'mixed'
        ? rng() < 0.55
          ? 'walk'
          : 'stand_chat'
        : activity;

    const variant = Array.isArray(opts.variants)
      ? opts.variants[(rng() * opts.variants.length) | 0]
      : opts.variant || 'default';

    const scale = opts.scaleRange
      ? opts.scaleRange[0] + (opts.scaleRange[1] - opts.scaleRange[0]) * rng()
      : opts.scale ?? (0.94 + rng() * 0.12);

    const baseYaw = opts.baseYaw !== undefined ? opts.baseYaw : rng() * Math.PI * 2;
    const speed = opts.speed ?? (act === 'walk' ? 0.8 + rng() * 0.5 : 0.4 + rng() * 0.4);
    const phase = rng() * Math.PI * 2;

    let pathFn = null;
    if (act === 'walk' && walkRadius > 0.5) {
      const loopR = walkRadius * (0.55 + rng() * 0.7);
      const pts = [];
      const nPts = 4;
      const startA = rng() * Math.PI * 2;
      const dirSign = rng() < 0.5 ? 1 : -1;
      for (let k = 0; k < nPts; k++) {
        const ka = startA + dirSign * (k / nPts) * Math.PI * 2;
        const wx = x + Math.cos(ka) * loopR;
        const wz = z + Math.sin(ka) * loopR;
        const pol = localToPolar(wx, wz);
        pts.push({
          r: Math.max(minR, Math.min(maxR, pol.r)),
          phi: Math.max(-maxPhi, Math.min(maxPhi, pol.phi)),
        });
      }
      const dur = 12 + rng() * 12;
      pathFn = makeClosedLoopPath(wedgeIdx, pts, dur, {
        phase: rng() * dur,
        useWater: allowWater,
        yOffset: opts.yOffset ?? 0,
      });
    }

    const y =
      opts.y !== undefined
        ? opts.y
        : getRenderedMeshHeight(wedgeIdx, x, z) + (opts.yOffset ?? 0);

    const entry = registerHuman(wedgeIdx, {
      variant,
      activity: act,
      pathFn,
      x,
      z,
      y,
      speed,
      phase,
      scale,
      baseYaw,
      colorPrimary: Array.isArray(opts.colorsPrimary)
        ? opts.colorsPrimary[(rng() * opts.colorsPrimary.length) | 0]
        : opts.colorPrimary,
      colorSecondary: Array.isArray(opts.colorsSecondary)
        ? opts.colorsSecondary[(rng() * opts.colorsSecondary.length) | 0]
        : opts.colorSecondary,
      skinTone: opts.skinTone,
    });
    if (entry) placed.push(entry);
  }
  return placed;
}

/**
 * Scatter grounded flora instances in a polar belt, skipping water and steep cliffs.
 */
export function scatterFloraBelt(
  wedgeIdx,
  species,
  rMin,
  rMax,
  phiMin,
  phiMax,
  count,
  scaleRange = [0.75, 1.25],
  seed = 2000,
  opts = {}
) {
  const rng = createPRNG((seed | 0) + wedgeIdx * 1307);
  const allowWater = Boolean(opts.allowWater);
  const maxSlope = opts.maxSlope ?? 0.34;
  const minAlt = opts.minAlt ?? -Infinity;
  const maxAlt = opts.maxAlt ?? Infinity;

  const rLo = Math.max(R_INNER_LOCAL + 3, rMin);
  const rHi = Math.min(R_OUTER_LOCAL - 3, rMax);
  const pLo = Math.max(-WEDGE_HALF_ANGLE + 0.004, phiMin);
  const pHi = Math.min(WEDGE_HALF_ANGLE - 0.004, phiMax);

  let placed = 0;
  let attempts = 0;
  const maxAttempts = Math.max(count * 5, 100);

  while (placed < count && attempts < maxAttempts) {
    attempts++;
    // Area-uniform radial sampling inside polar sector
    const tR = rng();
    const r = Math.sqrt(rLo * rLo + tR * (rHi * rHi - rLo * rLo));
    const phi = pLo + rng() * (pHi - pLo);
    const { x, z } = polarToLocal(r, phi);

    const wY = getWaterLevel(wedgeIdx, x, z);
    if (!allowWater && wY !== null) continue;
    if (opts.requireWater && wY === null) continue;

    const biome = getSurfaceBiome(wedgeIdx, x, z);
    if (biome.slope > maxSlope) continue;
    if (biome.altitude < minAlt || biome.altitude > maxAlt) continue;

    if (typeof opts.filterFn === 'function' && !opts.filterFn(r, phi, biome, x, z)) {
      continue;
    }

    const sp = Array.isArray(species) ? species[(rng() * species.length) | 0] : species;
    const sc = scaleRange[0] + (scaleRange[1] - scaleRange[0]) * rng();
    const yaw = rng() * Math.PI * 2;
    registerFlora(wedgeIdx, sp, x, z, sc, yaw);
    placed++;
  }
  return placed;
}

/**
 * Forward all PointLights created by buildings.js for wedgeIdx to environment.js local light pool.
 */
export function registerLightsFromProps(wedgeIdx, maxDist = 450) {
  const lights = getCreatedPropsLights(wedgeIdx);
  let count = 0;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (l && !_registeredLightSet.has(l)) {
      _registeredLightSet.add(l);
      registerLocalLight(wedgeIdx, l, maxDist);
      count++;
    }
  }
  return count;
}

/**
 * Register a cut-face alcove in cutfaces.js and build a crisp 5-sided chamber shell
 * (inset slightly inside the rock opening so zero z-fighting) + warm point light.
 */
export function createAlcoveRoom(
  wedgeIdx,
  face,
  rCenter,
  yCenter,
  width,
  height,
  depth,
  wallMat,
  opts = {}
) {
  const phiCenter = opts.phiCenter ?? 0;
  registerCutFaceAlcove({
    wedgeIdx,
    face,
    rCenter,
    phiCenter,
    yCenter,
    width,
    height,
    depth,
  });

  // Compute face frame: tangent (along face) and inward (into wedge)
  let cx, cz, outX, outZ, tanX, tanZ;
  if (face === 'ccw') {
    const p = polarToLocal(rCenter, -WEDGE_HALF_ANGLE);
    cx = p.x;
    cz = p.z;
    outX = -Math.cos(WEDGE_HALF_ANGLE);
    outZ = Math.sin(WEDGE_HALF_ANGLE);
    tanX = Math.sin(WEDGE_HALF_ANGLE);
    tanZ = -Math.cos(WEDGE_HALF_ANGLE);
  } else if (face === 'cw') {
    const p = polarToLocal(rCenter, WEDGE_HALF_ANGLE);
    cx = p.x;
    cz = p.z;
    outX = Math.cos(WEDGE_HALF_ANGLE);
    outZ = Math.sin(WEDGE_HALF_ANGLE);
    tanX = Math.sin(WEDGE_HALF_ANGLE);
    tanZ = -Math.cos(WEDGE_HALF_ANGLE);
  } else {
    // outer rim
    const p = polarToLocal(R_OUTER_LOCAL, phiCenter);
    cx = p.x;
    cz = p.z;
    outX = Math.sin(phiCenter);
    outZ = -Math.cos(phiCenter);
    tanX = Math.cos(phiCenter);
    tanZ = Math.sin(phiCenter);
  }

  const inX = -outX;
  const inZ = -outZ;

  const group = new THREE.Group();
  group.name = `alcove_room_${wedgeIdx}_${face}_${Math.round(rCenter)}`;
  group.position.set(cx, yCenter, cz);

  // Align local +Z = outDir, -Z = inDir, +X = right along face
  const rotY = Math.atan2(outX, outZ);
  group.rotation.y = rotY;

  // Inset shell slightly inside cutfaces.js alcove opening to avoid coplanar z-fighting
  const inset = 0.22;
  const iw = Math.max(2, width - inset * 2);
  const ih = Math.max(2, height - inset * 2);
  const id = Math.max(2, depth - inset);

  const mat =
    wallMat ||
    new THREE.MeshStandardMaterial({
      color: 0x4b3f36,
      roughness: 0.88,
      metalness: 0.05,
    });

  // Back wall (faces +Z outward toward gap)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), mat);
  back.position.set(0, 0, -id);
  back.receiveShadow = true;
  group.add(back);

  // Floor (faces +Y)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(iw, id), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -ih * 0.5, -id * 0.5);
  floor.receiveShadow = true;
  group.add(floor);

  // Ceiling (faces -Y)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(iw, id), mat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ih * 0.5, -id * 0.5);
  group.add(ceil);

  // Left & Right side walls
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(id, ih), mat);
  sideL.rotation.y = Math.PI / 2;
  sideL.position.set(-iw * 0.5, 0, -id * 0.5);
  sideL.receiveShadow = true;
  group.add(sideL);

  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(id, ih), mat);
  sideR.rotation.y = -Math.PI / 2;
  sideR.position.set(iw * 0.5, 0, -id * 0.5);
  sideR.receiveShadow = true;
  group.add(sideR);

  // Warm local point light inside chamber
  let light = null;
  if (opts.addLight !== false) {
    // MOTIVAZIONE: nei varchi profondi non arriva il sole; con l'intensità originale le pareti
    // delle camere restavano nere nel video. x4 intensità, x1.6 raggio.
    light = new THREE.PointLight(
      opts.lightColor ?? 0xff9a44,
      (opts.lightIntensity ?? 22) * 4,
      (opts.lightDistance ?? 48) * 1.6,
      1.6
    );
    light.position.set(0, ih * 0.2, -id * 0.48);
    group.add(light);
    registerLocalLight(wedgeIdx, light, opts.lightMaxDist ?? 480);
  }

  const parent = opts.wedgeGroup || _wedgeGroups[wedgeIdx];
  if (parent) parent.add(group);

  return {
    group,
    center: { x: cx, y: yCenter, z: cz },
    outward: { x: outX, z: outZ },
    inward: { x: inX, z: inZ },
    tangent: { x: tanX, z: tanZ },
    innerWidth: iw,
    innerHeight: ih,
    innerDepth: id,
    floorY: -ih * 0.5,
    ceilY: ih * 0.5,
    light,
  };
}
