// src/film/camera.js
// Theatrical 10-shot camera choreography for 0..40 s (1080x1350 4:5 vertical-cinematic frame).
// Zero sterile constant-radius orbits — every shot has motivated weighty dolly/crane movement,
// intentional focal-length shifts, subtle Dutch roll banking, lock recoil thumps, tension tremor,
// and monumental damped harmonic yard-shudder recoil on ignition.

import * as THREE from 'three';
import {
  LOCK_EVENTS,
  CLAMP_EVENTS,
  clamp,
  lerp,
  smoothstep,
  smootherstep,
  easeOutCubic,
  easeInOutCubic,
  dampedImpulse,
  fbm1,
  getActiveShot,
  getWeldIntensity,
  getYardShudder,
} from './cues.js';

export function createCameraRig({ camera }) {
  // Tuned precisely to real Starship (X:-296..300, |Z|<=53) & Shipyard (clear bay |Z|<=122, outer towers |Z|<=186, wings |Z|<=304, runway pylons X:340..465 |Z|>=152)
  const tuning = {
    gantryStart: new THREE.Vector3(-255, 48, 86),
    gantryMidA:  new THREE.Vector3(-85,  58, 92),
    gantryMidB:  new THREE.Vector3(90,   44, 88),
    gantryEnd:   new THREE.Vector3(265,  62, 98),
    macroDistStart: 3.85,
    macroDistEnd:   38.0,
    revealUnderPosA: new THREE.Vector3(535, -52, 455),
    revealUnderPosB: new THREE.Vector3(435, -8,  475),
    wideStartPos: new THREE.Vector3(-625, 235, 580),
    wideEndPos:   new THREE.Vector3(-475, 360, 745),
  };

  const _pos = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _t1 = new THREE.Vector3();
  const _t2 = new THREE.Vector3();
  const _offset = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();

  // Smooth curve builders for sweeping multi-point dolly moves
  function sampleCurve(points, u, out) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
    curve.getPoint(clamp(u, 0, 1), out);
    return out;
  }

  function update(t, {
    weldPos,
    weldNormal,
    weldTangent,
    shipCenter,
    bowPos,
    sternPos,
    engineCentroid,
    shipOffsetX,
    shipHalfLen = 300,
    shipRadius = 50,
  }) {
    const { shot, u } = getActiveShot(t);
    let fov = 40;
    let rollDeg = 0;

    // Reset camera near/far dynamically so macro has zero Z-fighting and wide sees 100 km planet!
    let near = 0.25;
    let far = 120000;

    if (shot.id === 'macro') {
      // 0 - 5 s: Intimate welding torch hook -> smooth exponential pull-back revealing hull ribs & planet limb!
      near = 0.08;
      _t1.copy(weldTangent).normalize();
      _t2.crossVectors(weldNormal, _t1).normalize();
      _t1.crossVectors(_t2, weldNormal).normalize();

      // First 2.15 s: low oblique grazing hero view past WD-07 arm along beveled titanium seam
      const pullRaw = smoothstep(1.65, 5.0, t);
      const dist = lerp(tuning.macroDistStart, tuning.macroDistEnd, Math.pow(pullRaw, 2.0));
      const sideGlide = lerp(4.65, 18.0, smootherstep(0.0, 5.0, t));
      const heightRise = lerp(0.45, 13.5, Math.pow(pullRaw, 1.55));
      const tangentDrift = lerp(-3.2, -12.5, smootherstep(0.0, 5.0, t));

      _pos
        .copy(weldPos)
        .addScaledVector(weldNormal, dist)
        .addScaledVector(_t1, tangentDrift)
        .addScaledVector(_t2, sideGlide);
      _pos.y += heightRise * 0.36;

      // Frame weld spark burst slightly lower-center and WD-07 silhouette upper-right/center
      _target.copy(weldPos).addScaledVector(_t1, lerp(0.45, 20.0, smoothstep(2.4, 5.0, t)));
      _target.addScaledVector(weldNormal, lerp(0.75, 0.25, smoothstep(0.0, 3.0, t)));
      _target.y += lerp(0.15, -3.5, smoothstep(2.6, 5.0, t));

      fov = lerp(34, 44, smoothstep(1.8, 5.0, t));
      rollDeg = lerp(-4.5, -1.2, smoothstep(0.0, 5.0, t));

      // Subtle weighty arc-buzz servo micro-vibration while torch is roaring (0-2.6 s)
      const wInt = getWeldIntensity(t);
      if (wInt > 0.05) {
        const amp = 0.028 * wInt * (1.0 - smoothstep(1.6, 3.0, t));
        _pos.x += (fbm1(t * 21.0, 2) - 0.5) * amp;
        _pos.y += (fbm1(t * 23.0 + 9.2, 2) - 0.5) * amp;
        _pos.z += (fbm1(t * 19.0 + 4.7, 2) - 0.5) * amp;
      }
    } else if (shot.id === 'reveal1') {
      // 5.0 - 9.2 s: Monumental low-3/4 bow reveal clearing keel girders, showing ship + sunlit planet limb
      const eu = easeInOutCubic(u);
      sampleCurve(
        [
          tuning.revealUnderPosA,
          new THREE.Vector3(415, -42, 438),
          tuning.revealUnderPosB,
        ],
        eu,
        _pos
      );
      _target.set(
        lerp(115, 25, eu),
        lerp(-22, -10, eu),
        lerp(-18, -12, eu)
      );
      fov = lerp(45, 41, eu);
      rollDeg = lerp(2.0, -0.6, eu);
      near = 1.5;
    } else if (shot.id === 'reveal2') {
      // 9.2 - 13.0 s: High unobstructed sweeping crane well clear above solar wings (|z|<=304, y<=164)
      const eu = easeOutCubic(u * 0.85) * 0.8 + u * 0.2;
      _pos.set(
        lerp(-470, -345, eu),
        lerp(275, 225, eu),
        lerp(450, 390, eu)
      );
      _target.set(
        lerp(35, 95, eu),
        lerp(-18, -10, eu),
        lerp(-22, -12, eu)
      );
      fov = lerp(42, 39, eu);
      rollDeg = lerp(-1.8, 0.4, eu);
      near = 1.5;
    } else if (shot.id === 'assembly') {
      // 13.0 - 17.6 s: Unobstructed 3/4 diagonal inside the bay right past the giant FIRST LIGHT hull nameplate!
      const eu = smootherstep(0, 1, u);
      _pos.set(
        lerp(235, 15, eu),
        lerp(10, 26, Math.sin(u * Math.PI * 0.65)),
        lerp(94, 96, eu)
      );
      _target.set(
        lerp(112, -45, eu),
        lerp(-1, 6, eu),
        0
      );
      fov = lerp(42, 46, Math.sin(u * Math.PI * 0.5));
      rollDeg = lerp(-2.2, 1.8, eu);
      near = 0.8;
    } else if (shot.id === 'gantry') {
      // 17.6 - 23.0 s: Sweeping thread-the-needle flight straight through the shipyard gantry arches!
      const eu = easeInOutCubic(u * 0.92 + 0.08 * u);
      sampleCurve(
        [
          tuning.gantryStart,
          tuning.gantryMidA,
          tuning.gantryMidB,
          tuning.gantryEnd,
        ],
        eu,
        _pos
      );
      // Look forward down the hull flank toward the next arch & incoming locking modules
      _target.set(
        lerp(-95, 155, eu),
        lerp(10, 14, eu),
        lerp(-12, -2, eu)
      );
      fov = lerp(48, 44, eu);
      // Dynamic aircraft-like banking inside the corridor
      rollDeg = Math.sin(u * Math.PI * 1.45 - 0.3) * 4.2;
      near = 0.5;
    } else if (shot.id === 'power') {
      // 23.0 - 26.6 s: Clean unobstructed bow-to-stern power ripple sprint INSIDE outer towers (|z|<122)
      const eu = easeInOutCubic(u);
      sampleCurve(
        [
          new THREE.Vector3(350, 74, 106),
          new THREE.Vector3(195, 62, 108),
          new THREE.Vector3(-15, 56, 104),
        ],
        eu,
        _pos
      );
      _target.set(
        lerp(bowPos.x - 55, sternPos.x + 125, eu),
        lerp(6, 0, eu),
        0
      );
      fov = lerp(40, 44, eu);
      rollDeg = lerp(-2.6, 1.4, eu);
      near = 1.0;
    } else if (shot.id === 'clamps') {
      // 26.6 - 30.0 s: Tight menacing stern engine bank & docking clamp release — mounting tension!
      const eu = smootherstep(0, 1, u);
      _pos.set(
        lerp(-402, -372, eu),
        lerp(-28, -20, eu),
        lerp(144, 126, eu)
      );
      _target.set(
        lerp(-238, -268, eu),
        lerp(-5, -2, eu),
        lerp(-6, 0, eu)
      );
      fov = lerp(39, 36, eu);
      rollDeg = lerp(2.0, 0.4, eu);
      near = 0.8;
    } else if (shot.id === 'ignition') {
      // 30.0 - 32.8 s: Clear aft-starboard slipway shot (zero pipes blocking the 7 Mach-diamond plumes!)
      const eu = easeOutCubic(u);
      _pos.set(
        lerp(-415, -438, eu),
        lerp(-24, -14, eu),
        lerp(116, 134, eu)
      );
      _target.set(
        lerp(-235, shipCenter.x - 175, smoothstep(0.05, 1.0, u)),
        lerp(-4, 2, eu),
        0
      );
      fov = lerp(44, 49, smoothstep(0.0, 0.35, u));
      rollDeg = lerp(-1.5, 2.2, Math.sin(u * Math.PI * 0.8));
      near = 0.8;
    } else if (shot.id === 'passby') {
      // 32.8 - 35.0 s: Completely unobstructed forward open-sky rim (x>465 clears ALL runway pylons!)
      const eu = u;
      _pos.set(
        lerp(525, 560, eu),
        lerp(18, 30, eu),
        lerp(195, 220, eu)
      );
      _target.set(
        lerp(shipCenter.x + 85, shipCenter.x - 110, smoothstep(0.0, 1.0, eu)),
        lerp(2, -4, eu),
        0
      );
      fov = lerp(43, 47, Math.sin(u * Math.PI * 0.6));
      rollDeg = lerp(2.2, -2.6, eu);
      near = 1.0;
    } else {
      // 35.0 - 40.0 s (wide): Soaring departure across sunlit planet limb + FIRST LIGHT title — never stops gliding!
      const eu = u;
      _pos.lerpVectors(tuning.wideStartPos, tuning.wideEndPos, eu * 0.72 + smootherstep(0, 1, eu) * 0.28);
      // Look slightly lower to lift shipyard/cryo spheres clear above quiet lower band for FIRST LIGHT title
      _target.set(
        lerp(shipCenter.x * 0.36 + 55, shipCenter.x * 0.52 + 120, eu),
        lerp(-82, -104, eu),
        lerp(-30, -45, eu)
      );
      fov = lerp(43, 40, eu);
      rollDeg = lerp(-1.2, 0.4, eu);
      near = 2.0;
    }

    // --- Tactile camera impulses: Assembly lock thumps & clamp kicks ---
    let impulseAmp = 0;
    for (const ev of LOCK_EVENTS) {
      impulseAmp += dampedImpulse(t, ev.t, 0.02, 0.16) * ev.strength * 0.55;
    }
    for (const ev of CLAMP_EVENTS) {
      impulseAmp += dampedImpulse(t, ev.t, 0.03, 0.18) * ev.strength * 0.32;
    }
    if (impulseAmp > 0.002 && shot.id !== 'wide') {
      const s = shot.id === 'clamps' ? 0.65 : 1.15;
      _pos.x += (fbm1(t * 32.0 + 1.1, 2) - 0.5) * impulseAmp * s;
      _pos.y += (fbm1(t * 34.0 + 5.7, 2) - 0.5) * impulseAmp * s;
      _pos.z += (fbm1(t * 29.0 + 8.3, 2) - 0.5) * impulseAmp * s;
      rollDeg += (fbm1(t * 26.0 + 3.2, 2) - 0.5) * impulseAmp * 0.85;
    }

    // --- Monumental ignition recoil & shipyard structural shudder ---
    const shudder = getYardShudder(t);
    if (shudder > 0.002 && shot.id !== 'wide') {
      const scaleMult = shot.id === 'ignition' ? 3.8 : shot.id === 'passby' ? 2.4 : 0.72;
      const sx = (Math.sin(t * 47.0) * 0.5 + (fbm1(t * 38.0 + 2.3, 2) - 0.5)) * shudder * scaleMult;
      const sy = (Math.cos(t * 53.0 + 1.1) * 0.5 + (fbm1(t * 41.0 + 7.9, 2) - 0.5)) * shudder * scaleMult;
      const sz = (fbm1(t * 35.0 + 11.4, 2) - 0.5) * shudder * scaleMult * 0.85;
      _pos.x += sx;
      _pos.y += sy;
      _pos.z += sz;
      rollDeg += sx * 0.24;
    }

    // Very faint organic camera breathing glide on wide departure (never frozen!)
    if (shot.id === 'wide') {
      _target.y += Math.sin(t * 0.55) * 1.8;
    }

    // Apply pose cleanly
    camera.near = near;
    camera.far = far;
    camera.fov = fov;
    camera.position.copy(_pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(_target);

    if (Math.abs(rollDeg) > 0.001) {
      camera.rotateZ(THREE.MathUtils.degToRad(rollDeg));
    }

    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    return { shot, fov, rollDeg };
  }

  return {
    tuning,
    update,
  };
}
