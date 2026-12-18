// src/film/index.js
// Master Film & VFX orchestrator implementing CONTRACT.md:
//   createFilm({ renderer, scene, camera, world, width, height }) -> { render(t), cues }
//
// Deterministic: every frame render(t) is a pure function of t with zero carried state.

import * as THREE from 'three';
import {
  DEFAULT_SUN_DIR,
  cues,
  getAssemblyProgress,
  getPowerProgress,
  getClampProgress,
  getShipOffsetX,
  getIgnitionFlash,
} from './cues.js';
import { createEnvironment } from './environment.js';
import { createLighting } from './lighting.js';
import { createCameraRig } from './camera.js';
import { createVFX } from './vfx.js';
import { createPost } from './post.js';

export async function createFilm({ renderer, scene, camera, world, width = 1080, height = 1350 }) {
  const baseShipX = world.ship ? world.ship.position.x : 0;

  // Master sunrise direction vector — auto-synced to Shipyard planet metadata if available!
  let initialSun = new THREE.Vector3(DEFAULT_SUN_DIR.x, DEFAULT_SUN_DIR.y, DEFAULT_SUN_DIR.z).normalize();
  let yardPlanetCenter = null;
  let yardPlanetRadius = 0;
  let yardTorchTip = null;
  try {
    world.root?.traverse?.((obj) => {
      if (obj.userData?.sunDirection && !yardPlanetCenter) {
        const sd = obj.userData.sunDirection;
        if (sd.isVector3) initialSun.copy(sd).normalize();
        else if (Array.isArray(sd) && sd.length === 3) initialSun.set(sd[0], sd[1], sd[2]).normalize();
      }
      if (obj.userData?.planetCenter && obj.userData?.planetRadius) {
        const pc = obj.userData.planetCenter;
        yardPlanetCenter = pc.isVector3 ? pc.clone() : new THREE.Vector3(pc[0], pc[1], pc[2]);
        yardPlanetRadius = Number(obj.userData.planetRadius) || 0;
      }
      if (obj.userData?.weldTorchTip && !yardTorchTip) {
        yardTorchTip = obj.userData.weldTorchTip;
      }
    });
  } catch (_) {}

  const sunDir = initialSun.clone().normalize();

  // Configure renderer safely for HDR EffectComposer pipeline
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x02040a, 1.0);

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  const environment = createEnvironment({ renderer, scene, sunDirVec: sunDir });
  if (yardPlanetCenter && yardPlanetRadius > 0) {
    environment.setPlanetBounds(yardPlanetCenter, yardPlanetRadius);
  }
  const lighting = createLighting({ scene, sunDir });
  const cameraRig = createCameraRig({ camera });
  const vfx = createVFX({ scene });
  const post = createPost({ renderer, scene, camera, width, height });

  // Measure ship local radius & half-length cleanly once for scale-adaptive lights/VFX/framing
  let shipHalfLen = 300;
  let shipRadius = 48;
  try {
    if (world.ship) {
      world.ship.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(world.ship);
      if (!box.isEmpty()) {
        const size = new THREE.Vector3();
        box.getSize(size);
        shipHalfLen = Math.max(80, size.x * 0.5);
        shipRadius = Math.max(18, Math.max(size.y, size.z) * 0.5);
      }
    }
  } catch (_) {
    // Fallback to contract dimensions (~600 m along X)
  }

  // Scratch vectors (no per-frame heap churn)
  const _weldPos = new THREE.Vector3();
  const _weldNormal = new THREE.Vector3(0, 0.35, 0.94).normalize();
  const _weldTangent = new THREE.Vector3(1, 0, 0);
  const _shipCenter = new THREE.Vector3();
  const _bowPos = new THREE.Vector3(300, 0, 0);
  const _sternPos = new THREE.Vector3(-300, 0, 0);
  const _planetPos = new THREE.Vector3(0, -1800, 0);
  const _engineCentroid = new THREE.Vector3(-300, 0, 0);
  const _enginePositions = [];
  const _engineRadii = [];
  const _torchPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpMat = new THREE.Vector3();

  // Compute safe weld normal from anchor quaternion or outward radial vector relative to ship center
  function sampleAnchors() {
    const a = world.anchors || {};

    if (a.shipCenter) a.shipCenter.getWorldPosition(_shipCenter);
    else if (world.ship) world.ship.getWorldPosition(_shipCenter);
    else _shipCenter.set(0, 0, 0);

    if (a.bow) a.bow.getWorldPosition(_bowPos);
    else _bowPos.set(_shipCenter.x + shipHalfLen, _shipCenter.y, _shipCenter.z);

    if (a.stern) a.stern.getWorldPosition(_sternPos);
    else _sternPos.set(_shipCenter.x - shipHalfLen, _shipCenter.y, _shipCenter.z);

    if (a.weld) {
      a.weld.getWorldPosition(_weldPos);
      // Prefer exact local normal/tangent published by Starship's anchor_weld.userData!
      const ud = a.weld.userData || {};
      if (Array.isArray(ud.normal) && ud.normal.length === 3 && world.ship) {
        world.ship.getWorldQuaternion(_tmpQuat);
        _weldNormal.set(ud.normal[0], ud.normal[1], ud.normal[2]).applyQuaternion(_tmpQuat).normalize();
        if (Array.isArray(ud.tangentX) && ud.tangentX.length === 3) {
          _weldTangent.set(ud.tangentX[0], ud.tangentX[1], ud.tangentX[2]).applyQuaternion(_tmpQuat).normalize();
        } else {
          _weldTangent.set(1, 0, 0);
        }
      } else {
        // Fallback: outward radial direction from ship centerline X axis (projected into YZ plane)
        _weldNormal.set(0, _weldPos.y - _shipCenter.y, _weldPos.z - _shipCenter.z);
        if (_weldNormal.lengthSq() < 0.01) {
          a.weld.getWorldQuaternion(_tmpQuat);
          _weldNormal.set(0, 1, 0).applyQuaternion(_tmpQuat);
        }
        if (_weldNormal.lengthSq() < 0.01) {
          _weldNormal.set(0, 0.35, 0.94);
        }
        _weldNormal.normalize();
        if (Math.abs(_weldNormal.x) > 0.85) _weldNormal.set(0, 0.35, 0.94).normalize();
        _weldTangent.set(1, 0, 0);
      }
      _tmpMat.copy(_weldNormal).multiplyScalar(_weldTangent.dot(_weldNormal));
      _weldTangent.sub(_tmpMat);
      if (_weldTangent.lengthSq() < 0.001) _weldTangent.set(0, 0, 1);
      _weldTangent.normalize();
    } else {
      _weldPos.set(_shipCenter.x + 80, _shipCenter.y + 12, _shipCenter.z + shipRadius * 0.9);
      _weldNormal.set(0, 0.25, 0.96).normalize();
      _weldTangent.set(1, 0, 0);
    }

    if (a.planet) {
      a.planet.getWorldPosition(_planetPos);
    }

    _enginePositions.length = 0;
    _engineRadii.length = 0;
    _engineCentroid.set(0, 0, 0);
    if (Array.isArray(a.engines) && a.engines.length > 0) {
      for (let i = 0; i < a.engines.length; i++) {
        const ep = new THREE.Vector3();
        a.engines[i].getWorldPosition(ep);
        _enginePositions.push(ep);
        const r = Number(a.engines[i].userData?.radius);
        _engineRadii.push(Number.isFinite(r) && r > 0.5 ? r : 0);
        _engineCentroid.add(ep);
      }
      _engineCentroid.divideScalar(a.engines.length);
    } else {
      _enginePositions.push(_sternPos.clone());
      _engineRadii.push(0);
      _engineCentroid.copy(_sternPos);
    }

    // Track WD-07's literal electrode tip while welding (0..3.4 s) if exposed by Shipyard
    _torchPos.copy(_weldPos);
    if (yardTorchTip) {
      yardTorchTip.getWorldPosition(_tmpMat);
      if (_tmpMat.distanceTo(_weldPos) < 2.2) {
        _torchPos.copy(_tmpMat);
      }
    }
  }

  // Expose tuning hook cleanly for Producer/QA verification & iterative polish
  function setPlanetOcclusion(centerVec3, radius) {
    environment.setPlanetBounds(centerVec3, radius);
  }

  function render(tRaw) {
    const t = Math.max(0, Math.min(40.0, Number.isFinite(tRaw) ? tRaw : 0));

    // 1. Update world state deterministically from t
    const assemblyP = getAssemblyProgress(t);
    const powerP = getPowerProgress(t);
    const clampP = getClampProgress(t);
    const shipOffsetX = getShipOffsetX(t);

    if (typeof world.setAssembly === 'function') world.setAssembly(assemblyP);
    if (typeof world.setPower === 'function') world.setPower(powerP);
    if (typeof world.setClamps === 'function') world.setClamps(clampP);
    if (world.ship) world.ship.position.x = baseShipX + shipOffsetX;
    if (typeof world.update === 'function') world.update(t);

    // Flush world transforms ONCE before querying anchors for lights, camera, and VFX
    scene.updateMatrixWorld(true);
    sampleAnchors();

    // 2. Camera choreography (pure function of t)
    const camState = cameraRig.update(t, {
      weldPos: _weldPos,
      weldNormal: _weldNormal,
      weldTangent: _weldTangent,
      shipCenter: _shipCenter,
      bowPos: _bowPos,
      sternPos: _sternPos,
      engineCentroid: _engineCentroid,
      shipOffsetX,
      shipHalfLen,
      shipRadius,
    });

    // 3. Lighting rig (shadows fitted cleanly to active shot, beat-driven practicals)
    lighting.update(t, {
      weldPos: _weldPos,
      weldNormal: _weldNormal,
      shipCenter: _shipCenter,
      bowPos: _bowPos,
      sternPos: _sternPos,
      engineCentroid: _engineCentroid,
      shipOffsetX,
      shipHalfLen,
      shipRadius,
    });

    // 4. Environment sky dome & sunrise optical flare
    const flareStr =
      camState.shot.id === 'macro' ? 0.25 :
      camState.shot.id === 'reveal1' ? 1.05 :
      camState.shot.id === 'wide' ? 1.15 :
      camState.shot.id === 'ignition' ? 0.72 : 0.65;
    environment.update(t, camera, {
      flareStrength: flareStr,
      ignitionBoost: getIgnitionFlash(t),
    });

    // 5. All beat-synced VFX systems
    vfx.update(t, {
      weldPos: _torchPos,
      weldNormal: _weldNormal,
      weldTangent: _weldTangent,
      shipCenter: _shipCenter,
      bowPos: _bowPos,
      sternPos: _sternPos,
      enginePositions: _enginePositions,
      engineRadii: _engineRadii,
      shipOffsetX,
      shipHalfLen,
      shipRadius,
      cameraPos: camera.position,
    });

    // 6. HDR Bloom + Anamorphic Streak + ACES Filmic Grade + Film Grain + Title Overlay
    const exposure =
      camState.shot.id === 'macro' ? 0.96 :
      camState.shot.id === 'clamps' ? 1.00 :
      camState.shot.id === 'wide' ? 1.08 : 1.02;
    post.render(t, { exposure });
  }

  return {
    render,
    cues,
    // Internal references kept accessible for late calibration against real ship/yard
    _internal: {
      cameraRig,
      environment,
      lighting,
      vfx,
      post,
      setPlanetOcclusion,
    },
  };
}
