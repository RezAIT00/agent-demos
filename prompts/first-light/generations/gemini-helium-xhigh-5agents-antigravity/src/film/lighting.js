// src/film/lighting.js
// Theatrical sci-fi lighting rig: sunrise key (dynamic crisp shadow frustum),
// planet cloud-deck bounce fill, cool steel-blue opposite rim, and beat-synced practical lights.

import * as THREE from 'three';
import {
  LOCK_EVENTS,
  clamp,
  lerp,
  dampedImpulse,
  getWeldIntensity,
  getPowerProgress,
  getEngineThrust,
  getActiveShot,
  smoothstep,
} from './cues.js';

export function createLighting({ scene, sunDir }) {
  // 1. Key Light: golden sunrise sun (4096 crisp PCF soft shadows fitted to active shot focus)
  const keyLight = new THREE.DirectionalLight(0xffd49e, 4.9);
  keyLight.name = 'film_sun_key';
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(4096, 4096);
  keyLight.shadow.camera.near = 50;
  keyLight.shadow.camera.far = 2600;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.22;
  keyLight.shadow.radius = 2.0;
  scene.add(keyLight);
  scene.add(keyLight.target);

  // 2. Planet cloud-deck bounce fill from below (-Y), cool-cyan sky + faint warm terminator tint
  const bounceLight = new THREE.DirectionalLight(0x78aad8, 0.72);
  bounceLight.name = 'film_planet_bounce';
  bounceLight.position.set(0.15, -1.0, 0.35).normalize().multiplyScalar(1000);
  scene.add(bounceLight);

  // 3. Opposite cold steel-blue rim light so dark hull silhouettes read cleanly against deep space
  const rimLight = new THREE.DirectionalLight(0x5d93e0, 1.25);
  rimLight.name = 'film_rim';
  scene.add(rimLight);
  scene.add(rimLight.target);

  // 4. Hemisphere fill (deep navy-black zenith / soft slate-blue planetary reflection nadir)
  const hemiLight = new THREE.HemisphereLight(0x16243d, 0x4b709c, 0.52);
  hemiLight.name = 'film_hemi';
  scene.add(hemiLight);

  // 5. Macro Welding Arc Lights (searing cyan-white plasma + warm amber molten pool bounce)
  const weldCoreLight = new THREE.PointLight(0xbce8ff, 0, 48, 2.0);
  weldCoreLight.name = 'film_weld_core_light';
  scene.add(weldCoreLight);

  const weldWarmLight = new THREE.PointLight(0xff8e3a, 0, 26, 2.0);
  weldWarmLight.name = 'film_weld_warm_light';
  scene.add(weldWarmLight);

  // 6. Active Lock Flash Light (snaps to current locking plate during assembly)
  const lockLight = new THREE.PointLight(0x9bdfff, 0, 180, 1.7);
  lockLight.name = 'film_lock_light';
  scene.add(lockLight);

  // 7. Traveling Power-Ripple Lights (sweep bow +X -> stern -X across 23-29.5 s)
  const powerLightA = new THREE.PointLight(0x55d8ff, 0, 240, 1.5);
  powerLightA.name = 'film_power_light_a';
  scene.add(powerLightA);

  const powerLightB = new THREE.PointLight(0x6ad6ff, 0, 200, 1.5);
  powerLightB.name = 'film_power_light_b';
  scene.add(powerLightB);

  // 8. Main Engine Pre-Heat / Ignition Bounce Light (lights entire aft drydock & gantry trusses!)
  const engineLightMain = new THREE.PointLight(0x9bd4ff, 0, 950, 1.35);
  engineLightMain.name = 'film_engine_light_main';
  scene.add(engineLightMain);

  const engineLightWarm = new THREE.PointLight(0xffc985, 0, 620, 1.5);
  engineLightWarm.name = 'film_engine_light_warm';
  scene.add(engineLightWarm);

  // 9. Subtle warm sodium-amber shipyard practical wash (helps gantry silhouettes feel inhabited)
  const yardFillLight = new THREE.PointLight(0xffa454, 0, 520, 1.5);
  yardFillLight.name = 'film_yard_amber_fill';
  yardFillLight.position.set(-40, 45, 110);
  scene.add(yardFillLight);

  const _rimDir = new THREE.Vector3();
  const _keyTarget = new THREE.Vector3();

  function setSunDir(dir) {
    _rimDir.set(-dir.x * 0.85, 0.34, -dir.z * 0.72 + 0.32).normalize();
    rimLight.position.copy(_rimDir).multiplyScalar(1200);
  }
  setSunDir(sunDir);

  function update(t, {
    weldPos,
    weldNormal,
    shipCenter,
    bowPos,
    sternPos,
    engineCentroid,
    shipOffsetX,
    shipHalfLen = 300,
    shipRadius = 55,
  }) {
    const { shot } = getActiveShot(t);

    // Subtle warm-to-gold evolution across the 40 s film (dawn brightening slightly at launch/departure)
    const dawnProgress = smoothstep(5.0, 39.5, t);
    keyLight.color.setRGB(
      1.0,
      lerp(0.79, 0.87, dawnProgress),
      lerp(0.56, 0.68, dawnProgress)
    );
    keyLight.intensity = lerp(4.2, 4.9, dawnProgress);

    // Tight dynamic shadow frustum tailored per shot class for razor-sharp shadows
    let halfExtent = 420;
    let camDist = 900;
    if (shot.id === 'macro') {
      // Tighten shadows in macro range (0-2.6 s), broaden smoothly as we pull back (2.6-5 s)
      const pull = smoothstep(1.8, 4.9, t);
      halfExtent = lerp(28, 220, pull);
      _keyTarget.lerpVectors(weldPos, shipCenter, pull * 0.35);
      keyLight.shadow.normalBias = lerp(0.03, 0.14, pull);
      keyLight.shadow.bias = lerp(-0.00018, -0.00032, pull);
      camDist = lerp(180, 700, pull);
    } else if (shot.id === 'wide') {
      halfExtent = 1050;
      _keyTarget.set(shipCenter.x * 0.52, 0, 0);
      keyLight.shadow.normalBias = 0.45;
      keyLight.shadow.bias = -0.00045;
      camDist = 1700;
    } else if (shot.id === 'passby' || shot.id === 'ignition') {
      halfExtent = 560;
      _keyTarget.set(shipOffsetX * 0.45, 0, 0);
      keyLight.shadow.normalBias = 0.25;
      keyLight.shadow.bias = -0.00038;
      camDist = 1100;
    } else {
      halfExtent = 460;
      _keyTarget.copy(shipCenter);
      keyLight.shadow.normalBias = 0.20;
      keyLight.shadow.bias = -0.00035;
      camDist = 980;
    }

    // Snap key shadow target to texel grid subtly to avoid shadow crawling
    const texelSize = (halfExtent * 2) / 4096;
    _keyTarget.x = Math.round(_keyTarget.x / texelSize) * texelSize;
    _keyTarget.y = Math.round(_keyTarget.y / texelSize) * texelSize;
    _keyTarget.z = Math.round(_keyTarget.z / texelSize) * texelSize;

    keyLight.target.position.copy(_keyTarget);
    keyLight.position.copy(_keyTarget).addScaledVector(sunDir, camDist);

    const sc = keyLight.shadow.camera;
    sc.left = -halfExtent;
    sc.right = halfExtent;
    sc.top = halfExtent;
    sc.bottom = -halfExtent;
    sc.near = Math.max(20, camDist - halfExtent * 2.2);
    sc.far = camDist + halfExtent * 2.2;
    sc.updateProjectionMatrix();

    rimLight.target.position.copy(shipCenter);
    rimLight.position.copy(shipCenter).addScaledVector(_rimDir, 1100);

    // Subtle warm drydock bounce during gantry/reveal/assembly
    const dockBoost = shot.id === 'gantry' || shot.id === 'assembly' || shot.id === 'reveal2' ? 1.0 : 0.45;
    yardFillLight.intensity = 5500 * dockBoost * (1.0 - 0.6 * smoothstep(33.5, 36.5, t));

    // --- Beat 1: Macro Welding Lights ---
    const weldInt = getWeldIntensity(t);
    if (weldInt > 0.001) {
      weldCoreLight.position.copy(weldPos).addScaledVector(weldNormal, 1.15);
      weldCoreLight.intensity = 28 * weldInt;
      weldWarmLight.position.copy(weldPos).addScaledVector(weldNormal, 0.45);
      weldWarmLight.intensity = 14 * weldInt;
    } else {
      // Cooling molten metal ember tail 3.4 - 4.8 s
      const ember = Math.max(0, 1.0 - smoothstep(3.2, 4.9, t)) * smoothstep(2.4, 3.2, t);
      weldCoreLight.intensity = 0;
      weldWarmLight.position.copy(weldPos).addScaledVector(weldNormal, 0.35);
      weldWarmLight.intensity = 6 * ember;
    }

    // --- Beat 3: Assembly Lock Flashes ---
    let bestLock = 0;
    let bestEv = null;
    for (const ev of LOCK_EVENTS) {
      const imp = dampedImpulse(t, ev.t, 0.025, 0.24) * ev.strength;
      if (imp > bestLock) {
        bestLock = imp;
        bestEv = ev;
      }
    }
    if (bestLock > 0.01 && bestEv) {
      lockLight.position.set(
        shipCenter.x + bestEv.xFrac * shipHalfLen * 0.85,
        shipCenter.y + bestEv.yOff,
        shipCenter.z + bestEv.side * Math.max(bestEv.zOff, shipRadius * 0.85)
      );
      lockLight.intensity = 18000 * bestLock;
    } else {
      lockLight.intensity = 0;
    }

    // --- Beat 4: Power-Up Ripple Lights (bow +X -> stern -X) ---
    const powerP = getPowerProgress(t);
    if (powerP > 0.001 && t < 31.5) {
      const waveX = lerp(bowPos.x + 25, sternPos.x - 15, clamp(powerP * 1.08, 0, 1));
      const fadeEnd = 1.0 - smoothstep(29.8, 31.4, t);
      const fadeIn = smoothstep(23.1, 23.5, t);
      const env = fadeIn * fadeEnd;
      powerLightA.position.set(waveX, shipCenter.y + 18, shipCenter.z + shipRadius * 1.25);
      powerLightA.intensity = 15000 * env * (0.65 + 0.35 * Math.sin(t * 9.0));
      powerLightB.position.set(waveX + 25, shipCenter.y - 10, shipCenter.z - shipRadius * 1.25);
      powerLightB.intensity = 10500 * env;
    } else {
      powerLightA.intensity = 0;
      powerLightB.intensity = 0;
    }

    // --- Beat 4/5/6: Main Engine Pre-Heat & Ignition Bounce ---
    const thrust = getEngineThrust(t);
    if (thrust > 0.005) {
      const igniteFlash = dampedImpulse(t, 30.0, 0.03, 0.38);
      const rearDist = lerp(18, 52, clamp(thrust, 0, 1));
      engineLightMain.position.set(engineCentroid.x - rearDist, engineCentroid.y, engineCentroid.z);
      engineLightWarm.position.set(engineCentroid.x - rearDist * 0.45, engineCentroid.y + 4, engineCentroid.z);
      engineLightMain.intensity = 3100 * Math.pow(thrust, 1.35) + 3600 * igniteFlash;
      engineLightWarm.intensity = 1400 * Math.pow(thrust, 1.6) + 2100 * igniteFlash;
      // Wide shot pulls distance down so engine light cleanly sculpts aft hull without blowing out yard
      if (shot.id === 'wide') {
        engineLightMain.intensity *= 0.55;
        engineLightWarm.intensity *= 0.45;
      }
    } else {
      engineLightMain.intensity = 0;
      engineLightWarm.intensity = 0;
    }
  }

  return {
    keyLight,
    bounceLight,
    rimLight,
    hemiLight,
    setSunDir,
    update,
  };
}
