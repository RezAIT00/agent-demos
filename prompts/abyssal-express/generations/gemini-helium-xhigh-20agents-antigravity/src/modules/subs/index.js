import * as THREE from 'three';
import { createSubTextures } from './textures.js';
import {
  createSubMaterials,
  buildYellowWorkSub,
  buildWhiteBathysphere,
  buildMantaSurveySub
} from './submersibles.js';
import { buildCargoDrone, buildCrawlerWalker } from './machinery.js';

const ZONE_S_MIN = 0.370;
const ZONE_S_MAX = 0.560;
const SUB_MIN_RADIUS = 17.6;      // Guarantees every solid vertex (max r ~3.5 m) stays >= 14.0 m from centerline
const MACHINE_MIN_RADIUS = 25.5;  // Guarantees drones/crawlers stay strictly >= 24.0 m from centerline

function clampRadialOffset(right, up, minRadius) {
  const r = Math.hypot(right, up);
  if (r >= minRadius) return [right, up];
  if (r < 1e-4) return [minRadius, 0];
  const scale = minRadius / r;
  return [right * scale, up * scale];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Compute smooth local frame orientation (quaternion) looking along worldDir with gentle up stabilization
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpTarget = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _tmpAhead = new THREE.Vector3();

function orientVehicle(obj, pos, lookDir, bank = 0) {
  _fwd.copy(lookDir).normalize();
  _right.crossVectors(_worldUp, _fwd);
  if (_right.lengthSq() < 1e-5) _right.set(1, 0, 0);
  else _right.normalize();
  _up.crossVectors(_fwd, _right).normalize();
  if (Math.abs(bank) > 1e-4) {
    const qBank = new THREE.Quaternion().setFromAxisAngle(_fwd, bank);
    _right.applyQuaternion(qBank).normalize();
    _up.applyQuaternion(qBank).normalize();
  }
  _mat.makeBasis(_right, _up, _fwd);
  obj.position.copy(pos);
  obj.quaternion.setFromRotationMatrix(_mat);
}

export async function createModule({ renderer, seed = 11011, track }) {
  const rand = track.mulberry32(seed);
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;

  const textures = createSubTextures(track.mulberry32, seed + 17, maxAniso);
  const materials = createSubMaterials(textures);

  const root = new THREE.Group();
  root.name = 'subs_and_machinery';

  const leadSubAnchor = new THREE.Object3D();
  leadSubAnchor.name = 'leadSub';
  root.add(leadSubAnchor);

  // =========================================================================
  // 8 Hero Deep-Sea Submersibles & Research Bathyspheres (Zone 3: 0.37..0.56)
  // =========================================================================
  // 3 Escort vessels travel beside/ahead of the train during t=16.5..25.0
  // (smoothly entering/holding patrol at Zone 3 boundaries outside that window).
  // 5 Passing/Patrol vessels cruise independently across Zone 3 so there is
  // multi-layered traffic sweeping spotlights across tunnel & Hadal Station.
  const subSpecs = [
    // 0: HERO leadSub — Heavy Yellow Industrial Work Sub escorting ahead-right in open canyon lane
    {
      kind: 'yellow',
      role: 'escort',
      scale: 1.12,
      withPointLight: true,
      dsOffset: 0.0056,
      dsWaveAmp: 0.0012,
      dsWaveFreq: 0.48,
      baseRight: 18.6,
      rightAmp: 1.2,
      rightFreq: 0.52,
      baseUp: 6.2,
      upAmp: 2.2,
      upFreq: 0.44,
      coneLength: 62.0,
      coneColor: 0x8be4ff,
      coneOpacity: 0.23,
      sweepSide: -1, // sweeps inward onto glass tunnel & Hadal Station
      phase: 0.2
    },
    // 1: White & Crimson Research Bathysphere escorting high-left in open canyon lane
    {
      kind: 'white',
      role: 'escort',
      scale: 1.10,
      withPointLight: true,
      dsOffset: 0.0026,
      dsWaveAmp: 0.0010,
      dsWaveFreq: 0.42,
      baseRight: -18.8,
      rightAmp: 1.1,
      rightFreq: 0.45,
      baseUp: 8.6,
      upAmp: 1.8,
      upFreq: 0.51,
      coneLength: 58.0,
      coneColor: 0xc2f0ff,
      coneOpacity: 0.22,
      sweepSide: 1,
      phase: 1.7
    },
    // 2: Twin-Pod Catamaran "Manta" Survey Sub escorting far ahead-left in open canyon lane
    {
      kind: 'manta',
      role: 'escort',
      scale: 1.06,
      withPointLight: true,
      dsOffset: 0.0092,
      dsWaveAmp: 0.0014,
      dsWaveFreq: 0.36,
      baseRight: -19.2,
      rightAmp: 1.2,
      rightFreq: 0.38,
      baseUp: 2.8,
      upAmp: 2.2,
      upFreq: 0.42,
      coneLength: 62.0,
      coneColor: 0x9ceaff,
      coneOpacity: 0.16,
      sweepSide: 1,
      phase: 3.1
    },
    // 3: Passing White Bathysphere (oncoming near t=18.0, canyon lane clear of domes)
    {
      kind: 'white',
      role: 'patrol',
      scale: 1.02,
      sRef: 0.4105,
      tRef: 18.0,
      sSpeed: -0.0038, // oncoming toward the train
      baseRight: 20.4,
      rightAmp: 1.2,
      rightFreq: 0.34,
      baseUp: 11.8,
      upAmp: 2.0,
      upFreq: 0.46,
      coneLength: 56.0,
      coneColor: 0xbceeff,
      coneOpacity: 0.21,
      sweepSide: -1,
      phase: 0.8
    },
    // 4: Passing Yellow Work Sub (high-left station lane over dome shelf near t=18.0..19.0)
    {
      kind: 'yellow',
      role: 'patrol',
      scale: 1.04,
      sRef: 0.4165,
      tRef: 18.0,
      sSpeed: 0.0024,
      baseRight: -19.8,
      rightAmp: 1.4,
      rightFreq: 0.29,
      baseUp: 16.5,
      upAmp: 2.0,
      upFreq: 0.40,
      coneLength: 58.0,
      coneColor: 0x96e8ff,
      coneOpacity: 0.21,
      sweepSide: 1,
      phase: 2.4
    },
    // 5: Passing Manta Survey Rig (mid-zone hero pass near t=21.0, clearly in front of Citadel Dome!)
    {
      kind: 'manta',
      role: 'patrol',
      scale: 1.08,
      sRef: 0.4780,
      tRef: 21.0,
      sSpeed: -0.0032,
      baseRight: 19.6,
      rightAmp: 1.1,
      rightFreq: 0.36,
      baseUp: 3.8,
      upAmp: 1.8,
      upFreq: 0.49,
      coneLength: 60.0,
      coneColor: 0x8ce8ff,
      coneOpacity: 0.16,
      sweepSide: -1,
      phase: 4.0
    },
    // 6: Passing Yellow Work Sub (high-left patrol near t=21.0)
    {
      kind: 'yellow',
      role: 'patrol',
      scale: 1.00,
      sRef: 0.4835,
      tRef: 21.0,
      sSpeed: 0.0028,
      baseRight: -20.2,
      rightAmp: 1.2,
      rightFreq: 0.31,
      baseUp: 14.5,
      upAmp: 1.8,
      upFreq: 0.43,
      coneLength: 56.0,
      coneColor: 0xffd89e, // warm halogen contrast beam
      coneOpacity: 0.21,
      sweepSide: 1,
      phase: 5.1
    },
    // 7: Passing White Bathysphere (Zone 3 exit trench sentry near t=24.0)
    {
      kind: 'white',
      role: 'patrol',
      scale: 1.05,
      sRef: 0.5450,
      tRef: 24.0,
      sSpeed: -0.0030,
      baseRight: -19.2,
      rightAmp: 1.2,
      rightFreq: 0.35,
      baseUp: 9.2,
      upAmp: 2.0,
      upFreq: 0.42,
      coneLength: 58.0,
      coneColor: 0xb0eeff,
      coneOpacity: 0.22,
      sweepSide: 1,
      phase: 3.7
    }
  ];

  const subEntries = [];
  for (let i = 0; i < subSpecs.length; i++) {
    const sp = subSpecs[i];
    let built;
    const opts = {
      scale: sp.scale,
      withPointLight: sp.withPointLight,
      coneLength: sp.coneLength,
      coneColor: sp.coneColor,
      coneOpacity: sp.coneOpacity
    };
    if (sp.kind === 'yellow') built = buildYellowWorkSub(materials, textures, rand, opts);
    else if (sp.kind === 'white') built = buildWhiteBathysphere(materials, textures, rand, opts);
    else built = buildMantaSurveySub(materials, textures, rand, opts);

    built.group.name = `sub_${i}_${sp.kind}`;
    root.add(built.group);
    subEntries.push({ spec: sp, built });
  }

  // =========================================================================
  // 12 Tethered Cargo Drones (6) & Geothermal Crawler Walkers (6)
  // Operating along trench ledges >= 30 m from centerline (solid margin!)
  // =========================================================================
  const machineSpecs = [
    // Cluster A — visible around t=18.0 (s ~= 0.4035), kept cleanly below/outside domes & >= 25.5 m
    { kind: 'crawler', s: 0.4065, right:  28.5, up: -11.8, yawOffset: -0.35, phase: 0.2 },
    { kind: 'drone',   s: 0.4025, right: -26.5, up: -10.0, hover:  8.5, phase: 1.4 },
    { kind: 'crawler', s: 0.4145, right: -28.5, up: -12.5, yawOffset:  0.42, phase: 2.3 },
    { kind: 'drone',   s: 0.4170, right:  26.5, up:  -9.5, hover:  8.8, phase: 0.9 },

    // Mid-Zone bridge — visible around t=19.5..20.0
    { kind: 'drone',   s: 0.4385, right:  27.0, up: -10.5, hover:  8.5, phase: 3.1 },
    { kind: 'crawler', s: 0.4495, right: -29.5, up: -11.8, yawOffset:  0.28, phase: 4.2 },

    // Cluster B — visible around t=21.0 (s ~= 0.4706), lower canyon shelf in front of domes
    { kind: 'crawler', s: 0.4730, right:  28.5, up: -11.6, yawOffset: -0.45, phase: 1.8 },
    { kind: 'drone',   s: 0.4765, right: -26.2, up:  -9.5, hover:  8.2, phase: 2.7 },
    { kind: 'crawler', s: 0.4810, right: -29.5, up: -12.8, yawOffset:  0.38, phase: 5.0 },
    { kind: 'drone',   s: 0.4845, right:  27.5, up:  -9.0, hover:  8.0, phase: 0.6 },

    // Cluster C — visible around t=24.0 (s ~= 0.5376)
    { kind: 'crawler', s: 0.5405, right: -28.5, up: -12.0, yawOffset:  0.32, phase: 3.6 },
    { kind: 'drone',   s: 0.5445, right:  27.5, up:  -9.5, hover:  8.6, phase: 4.7 }
  ];

  const machineEntries = [];
  for (let i = 0; i < machineSpecs.length; i++) {
    const ms = machineSpecs[i];
    const [rSafe, uSafe] = clampRadialOffset(ms.right, ms.up, MACHINE_MIN_RADIUS);
    const frame = track.getFrame(ms.s);
    const anchorPos = frame.pos.clone()
      .addScaledVector(frame.right, rSafe)
      .addScaledVector(frame.up, uSafe);

    let built;
    if (ms.kind === 'drone') {
      built = buildCargoDrone(materials, textures, rand, { idx: i });
      built.root.name = `cargo_drone_${i}`;
    } else {
      built = buildCrawlerWalker(materials, textures, rand, { idx: i });
      built.root.name = `geothermal_crawler_${i}`;
    }

    // Orient ledge upright in world Y while angling nicely along the trench wall facing toward the tunnel
    const inward = frame.pos.clone().sub(anchorPos);
    inward.y = 0;
    if (inward.lengthSq() < 1e-4) inward.copy(frame.tangent);
    inward.normalize();
    const baseYaw = Math.atan2(inward.x, inward.z) + (ms.yawOffset || (i % 2 === 0 ? 0.5 : -0.5));
    built.root.position.copy(anchorPos);
    built.root.rotation.set(0, baseYaw, 0);
    root.add(built.root);
    machineEntries.push({ spec: ms, built });
  }

  function update(t) {
    const ts = track.trainS(t);

    // Smooth zone proximity multiplier for escort PointLights so lights never waste work far away
    const inZoneWeight = smoothstep(14.5, 16.5, t) * (1.0 - smoothstep(25.0, 27.0, t));

    for (let i = 0; i < subEntries.length; i++) {
      const { spec, built } = subEntries[i];

      let sNow, dirSign = 1;
      if (spec.role === 'escort') {
        const rawS = ts + spec.dsOffset + Math.sin(t * spec.dsWaveFreq + spec.phase) * spec.dsWaveAmp;
        // Clamp escort subs inside Zone 3 with smooth holding drift before/after Zone 3
        sNow = THREE.MathUtils.clamp(rawS, ZONE_S_MIN + 0.002, ZONE_S_MAX - 0.002);
        dirSign = 1;
      } else {
        const rawS = spec.sRef + (t - spec.tRef) * spec.sSpeed;
        // Ping-pong smoothly inside Zone 3 so patrol subs never escape the biome
        const span = (ZONE_S_MAX - 0.006) - (ZONE_S_MIN + 0.006);
        const norm = ((rawS - (ZONE_S_MIN + 0.006)) % (span * 2) + span * 2) % (span * 2);
        if (norm <= span) {
          sNow = ZONE_S_MIN + 0.006 + norm;
          dirSign = spec.sSpeed >= 0 ? 1 : -1;
        } else {
          sNow = ZONE_S_MIN + 0.006 + (span * 2 - norm);
          dirSign = spec.sSpeed >= 0 ? -1 : 1;
        }
      }

      const rawRight = spec.baseRight + Math.sin(t * spec.rightFreq + spec.phase) * spec.rightAmp;
      const rawUp = spec.baseUp + Math.cos(t * spec.upFreq + spec.phase * 1.3) * spec.upAmp;
      const [rSafe, uSafe] = clampRadialOffset(rawRight, rawUp, SUB_MIN_RADIUS);

      const frame = track.getFrame(sNow);
      _tmpPos.copy(frame.pos)
        .addScaledVector(frame.right, rSafe)
        .addScaledVector(frame.up, uSafe);

      // Compute smooth heading ahead/behind along track with subtle yaw weave toward the tunnel
      const sLook = THREE.MathUtils.clamp(sNow + dirSign * 0.008, 0.001, 0.999);
      const lookFrame = track.getFrame(sLook);
      _tmpAhead.copy(lookFrame.pos)
        .addScaledVector(lookFrame.right, rSafe * 0.94 + Math.sin(t * spec.rightFreq + spec.phase + 0.3) * 1.4)
        .addScaledVector(lookFrame.up, uSafe + Math.cos(t * spec.upFreq + spec.phase) * 0.8)
        .sub(_tmpPos);

      const bank = THREE.MathUtils.clamp(
        Math.cos(t * spec.rightFreq + spec.phase) * spec.sweepSide * 0.14,
        -0.22,
        0.22
      );
      orientVehicle(built.group, _tmpPos, _tmpAhead, bank);

      // Update leadSub anchor right on Sub 0
      if (i === 0) {
        leadSubAnchor.position.copy(built.group.position);
        leadSubAnchor.quaternion.copy(built.group.quaternion);
      }

      // Spin shrouded propellers continuously
      for (const p of built.propellers) {
        p.rotor.rotation.z = t * p.speed;
      }

      // Update trailing bubble stream uniforms (pure function of t)
      for (const bm of built.bubbleMats) {
        bm.uniforms.uTime.value = t;
      }

      // Articulated robotic manipulator arms performing gentle sampling/inspection gestures
      for (let a = 0; a < built.arms.length; a++) {
        const arm = built.arms[a];
        const ph = spec.phase + a * 1.9;
        arm.yawPivot.rotation.y = arm.side * (0.24 + Math.sin(t * 0.85 + ph) * 0.18);
        arm.yawPivot.rotation.x = 0.22 + Math.cos(t * 0.72 + ph) * 0.14;
        arm.elbowPivot.rotation.x = -0.52 + Math.sin(t * 1.15 + ph) * 0.22;
        arm.wristPivot.rotation.z = Math.sin(t * 1.4 + ph) * 0.35;
        const grip = 0.08 + (0.5 + 0.5 * Math.sin(t * 1.8 + ph)) * 0.24;
        arm.jawL.rotation.y = grip;
        arm.jawR.rotation.y = -grip;
      }

      // Volumetric spotlights actively sweep across the glass tunnel & Hadal Station!
      for (let sIdx = 0; sIdx < built.spotlights.length; sIdx++) {
        const sp = built.spotlights[sIdx];
        sp.coneMat.uniforms.uTime.value = t;
        // Aim smoothly right across the glass tunnel and oncoming train/station
        const sweepAlong = dirSign * (11.0 + sIdx * 8.0 + Math.sin(t * 0.7 + spec.phase + sIdx) * 10.0);
        const sweepUp = Math.sin(t * 0.92 + spec.phase + sIdx * 1.4) * 7.5;
        const sweepCross = spec.sweepSide * (Math.cos(t * 0.65 + spec.phase + sIdx) * 6.5 + 3.5);

        _tmpTarget.copy(frame.pos)
          .addScaledVector(frame.tangent, sweepAlong)
          .addScaledVector(frame.up, sweepUp)
          .addScaledVector(frame.right, sweepCross);
        sp.pivot.lookAt(_tmpTarget);
      }

      // Blinking red/amber navigation strobes (calm <= 1.3 Hz, flash-safe)
      for (const st of built.strobes) {
        if (st.mode === 'steady') {
          st.halo.scale.setScalar(st.baseScale * (0.94 + 0.06 * Math.sin(t * 2.0 + spec.phase)));
          st.haloMat.opacity = 0.78;
        } else {
          // Sharp aviation/marine double-pulse or single clean strobe blink
          const cyc = ((t * st.freq + st.phase) % 1.0 + 1.0) % 1.0;
          const on = cyc < 0.16 ? 1.0 : (cyc > 0.24 && cyc < 0.34 ? 0.75 : 0.10);
          st.halo.scale.setScalar(st.baseScale * (0.45 + 0.85 * on));
          st.haloMat.opacity = 0.18 + 0.80 * on;
          st.bulbMat.color.setHex(on > 0.5 ? st.baseColor : 0x3a1808);
        }
      }

      // Modulate hero PointLight smoothly when camera is in Zone 3
      if (built.localLight) {
        built.localLight.intensity = (i === 0 ? 28 : 22) * (0.25 + 0.75 * inZoneWeight);
      }
    }

    // Update all 12 tethered cargo drones & seafloor geothermal crawler walkers
    for (let i = 0; i < machineEntries.length; i++) {
      const { spec, built } = machineEntries[i];
      if (spec.kind === 'drone') {
        built.update(t, spec.hover, spec.phase);
      } else {
        built.update(t, spec.phase);
      }
    }
  }

  // Initialize cleanly at t=18.0
  update(18.0);

  return {
    root,
    update,
    anchors: {
      leadSub: leadSubAnchor
    }
  };
}
