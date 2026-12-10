import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  COUNTRY_NAMES,
  polarToLocal,
  wedgeLocalToWorld,
  worldToWedgeLocal,
  getAllColliders,
} from '../core/coords.js';
import {
  getRenderedMeshHeight,
  getWaterLevel,
  getWorldGroundHeight,
} from '../terrain/heightfield.js';
import { getUndersideHeight } from '../terrain/cutfaces.js';
import { evaluateFlight, FLIGHT_DURATION } from './flight.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const MIN_CLEARANCE = 2.0;

// Curated landmark arrival poses for Keys 1..8, 0 (Overview), and C (Core)
const COUNTRY_PRESETS = [
  // 1: Japan (hovering over rice paddies & town toward pagoda + Mt. Fuji)
  { wedgeIdx: 0, posR: 990, posPhi: -0.09, posY: 68, lookR: 1580, lookPhi: -0.06, lookY: 95 },
  // 2: Egypt (hovering beside Nile & Sphinx looking toward Giza Pyramids)
  { wedgeIdx: 1, posR: 1560, posPhi: 0.16, posY: 64, lookR: 1760, lookPhi: -0.08, lookY: 72 },
  // 3: Iceland (waterfall & geyser basin with glacier behind)
  { wedgeIdx: 2, posR: 1470, posPhi: 0.22, posY: 62, lookR: 1320, lookPhi: 0.08, lookY: 54 },
  // 4: Brazil (Corcovado Christ the Redeemer + Sugarloaf cableway & Copacabana)
  { wedgeIdx: 3, posR: 1550, posPhi: 0.05, posY: 294, lookR: 1460, lookPhi: 0.10, lookY: 256 },
  // 5: United States (Grand Canyon rim watchtower overlooking Colorado River)
  { wedgeIdx: 4, posR: 1590, posPhi: -0.10, posY: 252, lookR: 1380, lookPhi: 0.03, lookY: 45 },
  // 6: India (Charbagh reflecting pool looking straight at Taj Mahal)
  { wedgeIdx: 5, posR: 1500, posPhi: 0.0, posY: 44, lookR: 1795, lookPhi: 0.0, lookY: 56 },
  // 7: Australia (Sydney Harbour past Opera House toward Harbour Bridge)
  { wedgeIdx: 6, posR: 2040, posPhi: -0.09, posY: 38, lookR: 1875, lookPhi: -0.04, lookY: 44 },
  // 8: Kenya (Mara River wildebeest crossing, elephants & hot-air balloon)
  { wedgeIdx: 7, posR: 1440, posPhi: 0.02, posY: 42, lookR: 1560, lookPhi: 0.04, lookY: 18 },
];

const OVERVIEW_POS = new THREE.Vector3(1600, 1450, -3720);
const OVERVIEW_TARGET = new THREE.Vector3(0, -40, 0);

const CORE_POS = new THREE.Vector3(0, -125, -108);
const CORE_TARGET = new THREE.Vector3(0, -178, 0);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeInOutCubic(u) {
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

// ---------------------------------------------------------------------------
// Per-Frame Solid Surface Collision Clamping (>= 2.0 m clear)
// ---------------------------------------------------------------------------

const _chkLocal = { x: 0, y: 0, z: 0 };
const _tmpWorld = new THREE.Vector3();

function clampAgainstColliders(pos, t) {
  const allCols = getAllColliders();
  for (let w = 0; w < NUM_WEDGES; w++) {
    const cols = allCols[w];
    if (!cols || !cols.length) continue;
    worldToWedgeLocal(w, pos, t, _chkLocal);
    let lx = _chkLocal.x;
    let ly = _chkLocal.y;
    let lz = _chkLocal.z;
    let dirty = false;

    for (let c = 0; c < cols.length; c++) {
      const col = cols[c];
      if (col.type === 'cylinder') {
        const minY = col.center.y - MIN_CLEARANCE;
        const maxY = col.center.y + (col.height ?? 10) + MIN_CLEARANCE;
        if (ly < minY || ly > maxY) continue;
        const dx = lx - col.center.x;
        const dz = lz - col.center.z;
        const dist = Math.hypot(dx, dz);
        const minR = col.radius + MIN_CLEARANCE;
        if (dist < minR) {
          if (ly > col.center.y + (col.height ?? 10) * 0.75) {
            ly = maxY;
          } else if (dist > 1e-4) {
            lx = col.center.x + (dx / dist) * minR;
            lz = col.center.z + (dz / dist) * minR;
          } else {
            lx = col.center.x + minR;
          }
          dirty = true;
        }
      } else if (col.type === 'box') {
        const minX = col.min.x - MIN_CLEARANCE;
        const maxX = col.max.x + MIN_CLEARANCE;
        const minY = col.min.y - MIN_CLEARANCE;
        const maxY = col.max.y + MIN_CLEARANCE;
        const minZ = col.min.z - MIN_CLEARANCE;
        const maxZ = col.max.z + MIN_CLEARANCE;
        if (lx > minX && lx < maxX && ly > minY && ly < maxY && lz > minZ && lz < maxZ) {
          const dx0 = lx - minX;
          const dx1 = maxX - lx;
          const dy1 = maxY - ly;
          const dz0 = lz - minZ;
          const dz1 = maxZ - lz;
          const m = Math.min(dx0, dx1, dy1, dz0, dz1);
          if (m === dy1) ly = maxY;
          else if (m === dx0) lx = minX;
          else if (m === dx1) lx = maxX;
          else if (m === dz0) lz = minZ;
          else lz = maxZ;
          dirty = true;
        }
      }
    }

    if (dirty) {
      wedgeLocalToWorld(w, { x: lx, y: ly, z: lz }, t, pos);
    }
  }
}

export function enforceCameraCollision(pos, t = 0) {
  // 1. Central molten core sphere at (0, -180, 0), radius 56 m + 2 m
  const coreDx = pos.x;
  const coreDy = pos.y + 180;
  const coreDz = pos.z;
  const coreDist = Math.hypot(coreDx, coreDy, coreDz);
  const minCoreDist = 58.0;
  if (coreDist < minCoreDist) {
    if (coreDist > 1e-4) {
      const s = minCoreDist / coreDist;
      pos.set(coreDx * s, -180 + coreDy * s, coreDz * s);
    } else {
      pos.set(0, -180 + minCoreDist, 0);
    }
  }

  // 2. Wedge terrain, water & cut-face boundaries
  for (let w = 0; w < NUM_WEDGES; w++) {
    worldToWedgeLocal(w, pos, t, _chkLocal);
    let lx = _chkLocal.x;
    let ly = _chkLocal.y;
    let lz = _chkLocal.z;
    const r = Math.hypot(lx, -lz);
    const phi = Math.atan2(lx, -lz);

    if (r > R_OUTER_LOCAL + 40) continue;

    const dPhiOut = Math.abs(phi) - WEDGE_HALF_ANGLE;
    const distOutsideSide = dPhiOut > 0 ? r * Math.sin(dPhiOut) : -r * Math.sin(-dPhiOut);
    const distOutsideOuter = r - R_OUTER_LOCAL;
    const distOutsideInner = R_INNER_LOCAL - r;
    const horizOutside = Math.max(distOutsideSide, distOutsideOuter, distOutsideInner);

    if (horizOutside < MIN_CLEARANCE) {
      const rClamp = clamp(r, R_INNER_LOCAL, R_OUTER_LOCAL);
      const phiClamp = clamp(phi, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE);
      const pClamp = polarToLocal(rClamp, phiClamp);
      const topY = getRenderedMeshHeight(w, pClamp.x, pClamp.z);
      const wY = getWaterLevel(w, pClamp.x, pClamp.z);
      const surfTop = wY !== null ? Math.max(topY, wY) : topY;
      const botY = getUndersideHeight(w, pClamp.x, pClamp.z);

      if (ly < surfTop + MIN_CLEARANCE && ly > botY - MIN_CLEARANCE) {
        // Above or near top surface -> push vertically above ground
        if (ly >= surfTop - 6.0 && horizOutside < 0.5) {
          ly = surfTop + MIN_CLEARANCE;
        } else if (ly <= botY + 6.0 && horizOutside < 0.5) {
          ly = botY - MIN_CLEARANCE;
        } else {
          // Inside side/inner/outer cut wall envelope -> push outward into gap/space
          if (distOutsideInner >= distOutsideSide && distOutsideInner >= distOutsideOuter) {
            const pOut = polarToLocal(R_INNER_LOCAL - MIN_CLEARANCE, phi);
            lx = pOut.x;
            lz = pOut.z;
          } else if (distOutsideOuter >= distOutsideSide) {
            const pOut = polarToLocal(R_OUTER_LOCAL + MIN_CLEARANCE, phi);
            lx = pOut.x;
            lz = pOut.z;
          } else {
            const signPhi = phi >= 0 ? 1 : -1;
            const dPhiMin = MIN_CLEARANCE / Math.max(40, r);
            const pOut = polarToLocal(r, signPhi * (WEDGE_HALF_ANGLE + dPhiMin));
            lx = pOut.x;
            lz = pOut.z;
          }
        }
        wedgeLocalToWorld(w, { x: lx, y: ly, z: lz }, t, pos);
      }
    }
  }

  // 3. Landmark & building colliders
  clampAgainstColliders(pos, t);

  // 4. Keep camera above cloud sea floor
  if (pos.y < -810) pos.y = -810;
}

// ---------------------------------------------------------------------------
// Fast Ray-Surface Hit for Smooth Zoom-to-Cursor
// ---------------------------------------------------------------------------

function raycastWorldSurface(rayOrigin, rayDir, t, outHit) {
  let maxDist = 9000;
  let step = 12;
  let prevDist = 1;
  let hitFound = false;

  for (let d = 6; d <= maxDist; d += step) {
    const px = rayOrigin.x + rayDir.x * d;
    const py = rayOrigin.y + rayDir.y * d;
    const pz = rayOrigin.z + rayDir.z * d;

    const g = getWorldGroundHeight(px, pz, t);
    if (g.hit) {
      const surfY = Math.max(g.height, 0.0);
      if (py <= surfY) {
        // Binary refine between prevDist and d
        let lo = prevDist;
        let hi = d;
        for (let k = 0; k < 6; k++) {
          const mid = 0.5 * (lo + hi);
          const mx = rayOrigin.x + rayDir.x * mid;
          const my = rayOrigin.y + rayDir.y * mid;
          const mz = rayOrigin.z + rayDir.z * mid;
          const gm = getWorldGroundHeight(mx, mz, t);
          const sy = gm.hit ? Math.max(gm.height, 0.0) : -600;
          if (my <= sy) hi = mid;
          else lo = mid;
        }
        const hitD = 0.5 * (lo + hi);
        outHit.set(
          rayOrigin.x + rayDir.x * hitD,
          rayOrigin.y + rayDir.y * hitD,
          rayOrigin.z + rayDir.z * hitD
        );
        hitFound = true;
        break;
      }
    }
    prevDist = d;
    step = Math.max(6, Math.min(85, d * 0.045));
  }

  if (!hitFound) {
    // Fallback intersect y = 0 horizontal plane
    if (rayDir.y < -0.02 && rayOrigin.y > 0) {
      const d = Math.min(7000, -rayOrigin.y / rayDir.y);
      outHit.copy(rayOrigin).addScaledVector(rayDir, d);
      return true;
    }
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Live Interactive Controller
// ---------------------------------------------------------------------------

export function createLiveControls(camera, domElement, uiRefs = {}) {
  let mode = 'auto_orbit'; // 'auto_orbit' | 'orbit' | 'fly_to' | 'free_flight' | 'tour'
  let tourTime = 0;
  let worldTimeRef = 0;

  // Orbit spherical state around target
  const target = OVERVIEW_TARGET.clone();
  const offset = OVERVIEW_POS.clone().sub(target);
  let radius = offset.length();
  let theta = Math.atan2(offset.x, offset.z);
  let phi = Math.acos(clamp(offset.y / radius, -0.999, 0.999));

  // Damped desired orbit values
  let targetGoal = target.clone();
  let radiusGoal = radius;
  let thetaGoal = theta;
  let phiGoal = phi;

  // Eased flight-to state
  const flyStartPos = new THREE.Vector3();
  const flyStartLook = new THREE.Vector3();
  const flyEndPos = new THREE.Vector3();
  const flyEndLook = new THREE.Vector3();
  let flyElapsed = 0;
  let flyDuration = 2.4;

  // Free flight state
  let yaw = 0;
  let pitch = 0;
  const keysDown = new Set();

  // Drag state
  let dragging = false;
  let dragMode = 'orbit'; // 'orbit' | 'pan' | 'look'
  let lastX = 0;
  let lastY = 0;

  // UI refs & timers
  const { hintsEl, toastEl, modePillEl } = uiRefs;
  let toastTimer = null;
  let hintsTimer = null;
  let hintsVisible = Boolean(hintsEl);

  const _raycaster = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const _hitPt = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _move = new THREE.Vector3();
  const _lookPos = new THREE.Vector3();
  const _bankUp = new THREE.Vector3();

  function setModeBadge(text) {
    if (!modePillEl) return;
    modePillEl.textContent = text;
    modePillEl.classList.remove('is-hidden');
  }

  function showToast(text, durationMs = 2200) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.style.willChange = 'opacity, transform';
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, durationMs);
  }

  function setHintsVisible(visible) {
    if (!hintsEl) return;
    hintsVisible = visible;
    hintsEl.style.willChange = 'opacity, transform';
    if (visible) {
      hintsEl.classList.remove('is-hidden');
    } else {
      hintsEl.classList.add('is-hidden');
    }
  }

  function bindCleanWillChange(el) {
    if (!el) return;
    el.addEventListener('transitionend', () => {
      el.style.willChange = 'auto';
    });
  }
  bindCleanWillChange(hintsEl);
  bindCleanWillChange(toastEl);

  if (hintsEl) {
    hintsTimer = setTimeout(() => setHintsVisible(false), 6000);
  }

  function syncOrbitFromCamera(lookTarget = null) {
    if (lookTarget) {
      target.copy(lookTarget);
      targetGoal.copy(lookTarget);
    } else {
      camera.getWorldDirection(_fwd);
      const dist = clamp(camera.position.length() * 0.28, 35, 900);
      target.copy(camera.position).addScaledVector(_fwd, dist);
      targetGoal.copy(target);
    }
    offset.copy(camera.position).sub(target);
    radius = Math.max(4, offset.length());
    radiusGoal = radius;
    theta = Math.atan2(offset.x, offset.z);
    thetaGoal = theta;
    phi = Math.acos(clamp(offset.y / radius, -0.999, 0.999));
    phiGoal = phi;
    camera.up.copy(WORLD_UP);
  }

  function syncFreeFlightFromCamera() {
    camera.getWorldDirection(_fwd);
    yaw = Math.atan2(-_fwd.x, -_fwd.z);
    pitch = Math.asin(clamp(_fwd.y, -0.98, 0.98));
    camera.up.copy(WORLD_UP);
  }

  function interruptTourOrAuto() {
    if (mode === 'tour') {
      syncOrbitFromCamera();
      mode = 'orbit';
      setModeBadge('Orbit  ·  [?] Controls');
    } else if (mode === 'auto_orbit' || mode === 'fly_to') {
      syncOrbitFromCamera();
      mode = 'orbit';
      setModeBadge('Orbit  ·  [?] Controls');
    }
  }

  function startFlyTo(endPos, endLook, label = null, dur = 2.4) {
    if (document.pointerLockElement === domElement) {
      document.exitPointerLock?.();
    }
    flyStartPos.copy(camera.position);
    camera.getWorldDirection(_fwd);
    const curLookDist = Math.max(30, camera.position.distanceTo(target));
    flyStartLook.copy(camera.position).addScaledVector(_fwd, curLookDist);
    flyEndPos.copy(endPos);
    flyEndLook.copy(endLook);
    enforceCameraCollision(flyEndPos, worldTimeRef);
    flyElapsed = 0;
    flyDuration = dur;
    mode = 'fly_to';
    if (label) showToast(label, 2200);
    setModeBadge(label ? `Flying to ${label}` : 'Eased Flight');
  }

  function flyToCountry(idx) {
    const p = COUNTRY_PRESETS[idx];
    if (!p) return;
    const pLocal = polarToLocal(p.posR, p.posPhi);
    const lLocal = polarToLocal(p.lookR, p.lookPhi);
    const endPos = new THREE.Vector3();
    const endLook = new THREE.Vector3();
    wedgeLocalToWorld(p.wedgeIdx, { x: pLocal.x, y: p.posY, z: pLocal.z }, worldTimeRef, endPos);
    wedgeLocalToWorld(p.wedgeIdx, { x: lLocal.x, y: p.lookY, z: lLocal.z }, worldTimeRef, endLook);
    startFlyTo(endPos, endLook, COUNTRY_NAMES[p.wedgeIdx], 2.4);
  }

  function startOverview() {
    startFlyTo(OVERVIEW_POS, OVERVIEW_TARGET, 'Overview', 2.4);
  }

  function startCoreDive() {
    startFlyTo(CORE_POS, CORE_TARGET, 'Molten Core', 2.4);
  }

  function startTour() {
    if (document.pointerLockElement === domElement) {
      document.exitPointerLock?.();
    }
    tourTime = 0;
    mode = 'tour';
    showToast('Guided Drone Flight (100s)', 2200);
    setModeBadge('Guided Tour  ·  Any input to take over');
  }

  function toggleFreeFlight() {
    if (mode === 'free_flight') {
      if (document.pointerLockElement === domElement) {
        document.exitPointerLock?.();
      }
      syncOrbitFromCamera();
      mode = 'orbit';
      showToast('Orbit Mode', 1600);
      setModeBadge('Orbit  ·  [?] Controls');
    } else {
      syncFreeFlightFromCamera();
      mode = 'free_flight';
      showToast('Free Flight (WASD + Mouse, Shift boost)', 2400);
      setModeBadge('Free Flight  ·  [F] Exit');
    }
  }

  // -------------------------------------------------------------------------
  // DOM Event Listeners
  // -------------------------------------------------------------------------

  const onContextMenu = (e) => e.preventDefault();

  const onMouseDown = (e) => {
    if (e.button !== 0 && e.button !== 2 && e.button !== 1) return;
    if (mode === 'tour' || mode === 'auto_orbit' || mode === 'fly_to') {
      interruptTourOrAuto();
    }
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    if (mode === 'free_flight') {
      dragMode = 'look';
      if (e.button === 0 && document.pointerLockElement !== domElement) {
        domElement.requestPointerLock?.();
      }
    } else {
      dragMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
    }
  };

  const onMouseMove = (e) => {
    if (mode === 'free_flight' && document.pointerLockElement === domElement) {
      yaw -= e.movementX * 0.0024;
      pitch = clamp(pitch - e.movementY * 0.0024, -1.48, 1.48);
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (dragMode === 'look') {
      yaw -= dx * 0.0032;
      pitch = clamp(pitch - dy * 0.0032, -1.48, 1.48);
      return;
    }

    if (dragMode === 'orbit') {
      thetaGoal -= dx * 0.0052;
      phiGoal = clamp(phiGoal - dy * 0.0048, 0.08, Math.PI - 0.14);
    } else {
      // Pan scaled by orbit radius
      const panScale = Math.max(0.08, radiusGoal * 0.0011);
      camera.getWorldDirection(_fwd);
      _right.crossVectors(_fwd, WORLD_UP).normalize();
      const upVec = new THREE.Vector3().crossVectors(_right, _fwd).normalize();
      _move.set(0, 0, 0)
        .addScaledVector(_right, -dx * panScale)
        .addScaledVector(upVec, dy * panScale);
      targetGoal.add(_move);
    }
  };

  const onMouseUp = () => {
    dragging = false;
  };

  const onWheel = (e) => {
    e.preventDefault();
    if (mode === 'tour' || mode === 'auto_orbit' || mode === 'fly_to') {
      interruptTourOrAuto();
    }
    if (mode === 'free_flight') {
      const dirSign = e.deltaY < 0 ? 1 : -1;
      camera.getWorldDirection(_fwd);
      const alt = Math.max(2, camera.position.y);
      camera.position.addScaledVector(_fwd, dirSign * clamp(alt * 0.18, 4, 220));
      enforceCameraCollision(camera.position, worldTimeRef);
      return;
    }

    const rect = domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, camera);

    const zoomFactor = Math.exp(e.deltaY * 0.0011);
    const nextRadius = clamp(radiusGoal * zoomFactor, 2.5, 6800);

    // Zoom-to-cursor: shift orbit target softly toward cursor surface hit
    if (e.deltaY < 0 && raycastWorldSurface(_raycaster.ray.origin, _raycaster.ray.direction, worldTimeRef, _hitPt)) {
      const blend = clamp(1 - zoomFactor, 0.04, 0.36);
      targetGoal.lerp(_hitPt, blend);
    }
    radiusGoal = nextRadius;
  };

  const onKeyDown = (e) => {
    const key = e.key;
    if (key === '?' || key === 'h' || key === 'H') {
      if (hintsTimer) clearTimeout(hintsTimer);
      setHintsVisible(!hintsVisible);
      return;
    }

    if (key >= '1' && key <= '8') {
      flyToCountry(Number(key) - 1);
      return;
    }
    if (key === '0') {
      startOverview();
      return;
    }
    if (key === 'c' || key === 'C') {
      startCoreDive();
      return;
    }
    if (key === 'f' || key === 'F') {
      toggleFreeFlight();
      return;
    }
    if (key === 't' || key === 'T') {
      startTour();
      return;
    }

    // Any movement/other input during tour hands back control
    if (mode === 'tour') {
      interruptTourOrAuto();
    } else if (mode === 'auto_orbit' || mode === 'fly_to') {
      if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        interruptTourOrAuto();
      }
    }

    keysDown.add(key.toLowerCase());
  };

  const onKeyUp = (e) => {
    keysDown.delete(e.key.toLowerCase());
  };

  domElement.addEventListener('contextmenu', onContextMenu);
  domElement.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  domElement.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  setModeBadge('Overview Orbit  ·  [?] Controls');

  // -------------------------------------------------------------------------
  // Per-Frame Update
  // -------------------------------------------------------------------------

  function update(dt, worldTime) {
    worldTimeRef = worldTime;
    const safeDt = Math.min(0.1, Math.max(0.001, dt));

    if (mode === 'tour') {
      tourTime = Math.min(FLIGHT_DURATION, tourTime + safeDt);
      const fl = evaluateFlight(tourTime);
      camera.position.copy(fl.position);
      _fwd.copy(fl.lookAt).sub(fl.position).normalize();
      _right.crossVectors(_fwd, WORLD_UP);
      if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
      else _right.normalize();
      _bankUp
        .copy(WORLD_UP)
        .multiplyScalar(Math.cos(fl.bankRad))
        .addScaledVector(_right, Math.sin(fl.bankRad))
        .normalize();
      camera.up.copy(_bankUp);
      camera.lookAt(fl.lookAt);

      if (tourTime >= FLIGHT_DURATION) {
        syncOrbitFromCamera(fl.lookAt);
        mode = 'orbit';
        setModeBadge('Orbit  ·  [?] Controls');
      }
      return tourTime;
    }

    if (mode === 'fly_to') {
      flyElapsed += safeDt;
      const u = clamp(flyElapsed / flyDuration, 0, 1);
      const e = easeInOutCubic(u);
      camera.position.lerpVectors(flyStartPos, flyEndPos, e);
      _lookPos.lerpVectors(flyStartLook, flyEndLook, e);
      enforceCameraCollision(camera.position, worldTime);
      camera.up.copy(WORLD_UP);
      camera.lookAt(_lookPos);

      if (u >= 1) {
        syncOrbitFromCamera(flyEndLook);
        mode = 'orbit';
        setModeBadge('Orbit  ·  [?] Controls');
      }
      return worldTime;
    }

    if (mode === 'free_flight') {
      const gh = getWorldGroundHeight(camera.position.x, camera.position.z, worldTime);
      const groundY = gh.hit ? Math.max(0, gh.height) : 0;
      const altitude = Math.max(2, camera.position.y - groundY);
      const baseSpeed = Math.max(6, altitude * 0.25);
      const boost = keysDown.has('shift') ? 2.8 : 1.0;
      const speed = baseSpeed * boost;

      _fwd.set(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch)
      ).normalize();
      _right.crossVectors(_fwd, WORLD_UP).normalize();

      _move.set(0, 0, 0);
      if (keysDown.has('w') || keysDown.has('arrowup')) _move.add(_fwd);
      if (keysDown.has('s') || keysDown.has('arrowdown')) _move.sub(_fwd);
      if (keysDown.has('d') || keysDown.has('arrowright')) _move.add(_right);
      if (keysDown.has('a') || keysDown.has('arrowleft')) _move.sub(_right);
      if (keysDown.has('e') || keysDown.has(' ')) _move.add(WORLD_UP);
      if (keysDown.has('q') || keysDown.has('control')) _move.sub(WORLD_UP);

      if (_move.lengthSq() > 1e-6) {
        _move.normalize().multiplyScalar(speed * safeDt);
        camera.position.add(_move);
      }

      enforceCameraCollision(camera.position, worldTime);
      _lookPos.copy(camera.position).add(_fwd);
      camera.up.copy(WORLD_UP);
      camera.lookAt(_lookPos);
      return worldTime;
    }

    // 'auto_orbit' or 'orbit'
    if (mode === 'auto_orbit') {
      thetaGoal += safeDt * 0.045;
    }

    const damp = 1 - Math.exp(-safeDt * 9.5);
    target.lerp(targetGoal, damp);
    radius += (radiusGoal - radius) * damp;
    theta += (thetaGoal - theta) * damp;
    phi += (phiGoal - phi) * damp;

    const sinP = Math.sin(phi);
    camera.position.set(
      target.x + radius * sinP * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * sinP * Math.cos(theta)
    );

    enforceCameraCollision(camera.position, worldTime);
    camera.up.copy(WORLD_UP);
    camera.lookAt(target);
    return worldTime;
  }

  function dispose() {
    domElement.removeEventListener('contextmenu', onContextMenu);
    domElement.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    domElement.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    if (toastTimer) clearTimeout(toastTimer);
    if (hintsTimer) clearTimeout(hintsTimer);
  }

  return {
    update,
    dispose,
    flyToCountry,
    startOverview,
    startCoreDive,
    startTour,
    toggleFreeFlight,
    getMode: () => mode,
  };
}
