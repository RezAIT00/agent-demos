import * as THREE from 'three';
import {
  CAR_COUNT,
  BODY_HALF_LEN,
  CARS_SPEC,
  createArcTable
} from './constants.js';
import {
  createTitaniumMaps,
  createCarbonMaps,
  createLiveryTexture,
  createLiveryEmissiveTexture,
  createSkirtMaps,
  createGlassFritTexture,
  createBellowsTexture
} from './textures.js';
import {
  createMaglevStripMaterial,
  createHoverCushionMaterial,
  createGlassFresnelMaterial,
  createHeadlightBeamMaterial,
  createTailGlowMaterial
} from './shaders.js';
import {
  createTrainMaterials,
  buildCar,
  buildBellowsJoint
} from './carBuilder.js';

export async function createModule({ renderer, seed, track, shared }) {
  const rng = track.mulberry32(seed || 1001);
  const arcTable = createArcTable(track, 2048);

  const root = new THREE.Group();
  root.name = 'train_ext';

  // Build procedural textures & animated shaders
  const titaniumMaps = createTitaniumMaps(rng);
  const carbonMaps = createCarbonMaps();
  const skirtMaps = createSkirtMaps();
  const fritTex = createGlassFritTexture();
  const bellowsTex = createBellowsTexture();

  const shaders = {
    maglevStrip: createMaglevStripMaterial(),
    hoverCushion: createHoverCushionMaterial(),
    glassFresnel: createGlassFresnelMaterial(),
    headlightBeam: createHeadlightBeamMaterial(),
    tailGlow: createTailGlowMaterial()
  };

  const mats = createTrainMaterials({
    titaniumMaps,
    carbonMaps,
    skirtMaps,
    fritTex,
    bellowsTex,
    shaders
  });

  // Build all 5 articulated cars
  const cars = [];
  let noseTipLocal = new THREE.Vector3(0, -2.72, 16.0);
  let tailTipLocal = new THREE.Vector3(0, -2.72, -16.0);

  for (let i = 0; i < CAR_COUNT; i++) {
    const spec = CARS_SPEC[i];
    const livTex = createLiveryTexture({
      carCode: spec.code,
      carLabel: spec.label,
      isLead: spec.role === 'lead',
      isTail: spec.role === 'tail'
    });
    const livEmi = createLiveryEmissiveTexture({
      carCode: spec.code,
      isLead: spec.role === 'lead',
      isTail: spec.role === 'tail'
    });
    const built = buildCar(spec, mats, livTex, livEmi);
    root.add(built.group);
    cars.push({ spec, ...built });
    if (spec.role === 'lead' && built.tipCenter) noseTipLocal = built.tipCenter.clone();
    if (spec.role === 'tail' && built.tipCenter) tailTipLocal = built.tipCenter.clone();
  }

  // Build 4 articulated pleated accordion bellows joints connecting adjacent cars
  const bellowsJoints = [];
  for (let i = 0; i < CAR_COUNT - 1; i++) {
    const rings = buildBellowsJoint(mats, 7);
    const holder = new THREE.Group();
    holder.name = `ae_bellows_${i}`;
    for (const r of rings) holder.add(r);
    root.add(holder);
    bellowsJoints.push(rings);
  }

  // Subtle local practical point lights (NO DirectionalLight / HemisphereLight per CONTRACT.md)
  // Lights up glass tunnel walls & guideway right beside the speeding train!
  const noseLight = new THREE.PointLight(0xbef4ff, 22, 34, 2);
  noseLight.position.set(0, -1.75, 13.0);
  cars[0].group.add(noseLight);

  const maglevGlowLight = new THREE.PointLight(0x00e5ff, 14, 22, 2);
  maglevGlowLight.position.set(0, -3.9, 0);
  cars[2].group.add(maglevGlowLight);

  const tailLight = new THREE.PointLight(0xff2240, 14, 20, 2);
  tailLight.position.set(0, -2.0, -13.6);
  cars[CAR_COUNT - 1].group.add(tailLight);

  // Named anchors exposed for camera/other modules
  const trainNose = new THREE.Object3D();
  trainNose.name = 'trainNose';
  const trainTail = new THREE.Object3D();
  trainTail.name = 'trainTail';
  root.add(trainNose, trainTail);

  // Scratch vectors/quaternions (zero per-frame GC allocation!)
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const frames = new Array(CAR_COUNT);

  function update(t) {
    const tc = Math.max(0, Math.min(track.DURATION, Number(t) || 0));
    const sLead = track.trainS(tc);
    const mLead = arcTable.sToMeters(sLead);

    // Position every car accurately on its own arc-length sample of track.getFrame(s)
    for (let i = 0; i < CAR_COUNT; i++) {
      const dist = CARS_SPEC[i].distBehind;
      const si = i === 0 ? sLead : arcTable.metersToS(mLead - dist);
      const fi = track.getFrame(si);
      frames[i] = fi;

      const carObj = cars[i].group;
      carObj.position.copy(fi.pos);
      carObj.quaternion.copy(fi.quaternion);
    }

    // Smoothly articulate every inter-car bellows ring between car[i] rear (-11.0) and car[i+1] front (+11.0)
    for (let i = 0; i < CAR_COUNT - 1; i++) {
      const fFrontCar = frames[i];     // ahead car
      const fRearCar = frames[i + 1];  // trailing car
      tmpA.copy(fFrontCar.pos).addScaledVector(fFrontCar.tangent, -BODY_HALF_LEN);
      tmpB.copy(fRearCar.pos).addScaledVector(fRearCar.tangent, BODY_HALF_LEN);
      tmpDir.subVectors(tmpA, tmpB);
      if (tmpDir.lengthSq() < 1e-6) tmpDir.copy(fFrontCar.tangent);
      else tmpDir.normalize();

      const rings = bellowsJoints[i];
      const count = rings.length;
      for (let r = 0; r < count; r++) {
        const u = count > 1 ? r / (count - 1) : 0.5;
        const ring = rings[r];
        ring.position.lerpVectors(tmpB, tmpA, u);
        ring.quaternion.slerpQuaternions(fRearCar.quaternion, fFrontCar.quaternion, u);
      }
    }

    // Update trainNose and trainTail world-space anchors precisely
    const f0 = frames[0];
    trainNose.position.copy(noseTipLocal).applyQuaternion(f0.quaternion).add(f0.pos);
    trainNose.quaternion.copy(f0.quaternion);

    const fLast = frames[CAR_COUNT - 1];
    trainTail.position.copy(tailTipLocal).applyQuaternion(fLast.quaternion).add(fLast.pos);
    trainTail.quaternion.copy(fLast.quaternion);

    // Subtle deterministic active aero V-tail trim reacting smoothly to curvature/climb
    const pitchDelta = f0.tangent.y - fLast.tangent.y;
    for (const flap of cars[CAR_COUNT - 1].wingFlaps) {
      flap.mesh.rotation.x = flap.baseRotX + flap.sign * THREE.MathUtils.clamp(pitchDelta * 0.25, -0.06, 0.06);
    }

    // Drive animated shaders & depth-adaptive beam visibility (dramatic in deep ocean, crisp in sunset sky!)
    const depth = f0.depth; // 0 above ocean, up to ~352 in trench
    const aboveSurface = THREE.MathUtils.smoothstep(f0.pos.y, -4.0, 12.0);
    const beamFactor = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.32, 1.0, THREE.MathUtils.smoothstep(depth, 25, 220)),
      0.08,
      aboveSurface
    );

    shaders.maglevStrip.uniforms.uTime.value = tc;
    shaders.maglevStrip.uniforms.uIntensity.value = THREE.MathUtils.lerp(1.25, 0.72, aboveSurface);

    shaders.hoverCushion.uniforms.uTime.value = tc;
    shaders.hoverCushion.uniforms.uIntensity.value = THREE.MathUtils.lerp(1.15, 0.55, aboveSurface);

    shaders.glassFresnel.uniforms.uTime.value = tc;
    shaders.glassFresnel.uniforms.uStrength.value = THREE.MathUtils.lerp(0.46, 0.65, aboveSurface);
    // Warm golden rim sheen once breached into sunset sky!
    shaders.glassFresnel.uniforms.uRimColor.value.setRGB(
      THREE.MathUtils.lerp(0.55, 1.0, aboveSurface),
      THREE.MathUtils.lerp(0.88, 0.80, aboveSurface),
      THREE.MathUtils.lerp(1.0, 0.55, aboveSurface)
    );

    shaders.headlightBeam.uniforms.uTime.value = tc;
    shaders.headlightBeam.uniforms.uIntensity.value = beamFactor;

    shaders.tailGlow.uniforms.uTime.value = tc;
    shaders.tailGlow.uniforms.uIntensity.value = THREE.MathUtils.lerp(1.0, 0.45, aboveSurface);

    noseLight.intensity = THREE.MathUtils.lerp(24, 4, aboveSurface) * THREE.MathUtils.lerp(0.55, 1.15, beamFactor);
    maglevGlowLight.intensity = THREE.MathUtils.lerp(16, 5, aboveSurface);
    tailLight.intensity = THREE.MathUtils.lerp(15, 6, aboveSurface);

    // Subtle flash-safe breathing pulse on emissive livery accents (<= 0.5 Hz)
    mats.cyanLedSoft.emissiveIntensity = 1.9 + 0.35 * Math.sin(tc * 2.2);
  }

  // Initialize pose at t = 0
  update(0);

  return {
    root,
    update,
    anchors: {
      trainNose,
      trainTail,
      leadCar: cars[0].group
    }
  };
}
