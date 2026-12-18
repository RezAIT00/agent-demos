// Shared PBR materials + custom bow-to-stern power ripple shader patch.
// Zero Three.js Lights are created in ship — Film owns lights, env & exposure.

import * as THREE from 'three';
import {
  createHullPlateTextures,
  createDarkFrameTextures,
  createMliFoilTextures,
  createNameplateTextures,
  createBowDecalTextures,
  createWeldPlateTextures,
  createWindowAtlasTexture,
  createNozzleTextures,
  createRadiatorTextures,
} from './textures.js';

// Patch any MeshStandardMaterial emissive channel to ripple continuously from
// bow (+300) to stern (-300) according to vertex attribute `aShipX` (or instanced `instanceShipX`).
function attachPowerRipple(mat, sharedUniforms, {
  phaseBias = 0.0,
  waveWidth = 72.0,
  flickerAmt = 0.25,
  boostPulse = 1.65,
  useInstanceShipX = false,
  minBase = 0.0,
} = {}) {
  mat.customProgramCacheKey = () =>
    `fl_power_${useInstanceShipX ? 'inst' : 'vert'}_${phaseBias}_${waveWidth}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPower = sharedUniforms.uPower;
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uWaveWidth = { value: waveWidth };
    shader.uniforms.uPhaseBias = { value: phaseBias };
    shader.uniforms.uFlicker = { value: flickerAmt };
    shader.uniforms.uBoostPulse = { value: boostPulse };
    shader.uniforms.uMinBase = { value: minBase };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${useInstanceShipX ? 'attribute float instanceShipX;' : 'attribute float aShipX;'}
        varying float vFlShipX;
        varying float vFlHash;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFlShipX = ${useInstanceShipX ? 'instanceShipX' : 'aShipX'};
        float hx = floor(vFlShipX * 0.21) * 12.9898 + floor(position.y * 0.7) * 78.233 + floor(position.z * 0.35) * 37.719;
        vFlHash = fract(sin(hx) * 43758.5453);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPower;
        uniform float uTime;
        uniform float uWaveWidth;
        uniform float uPhaseBias;
        uniform float uFlicker;
        uniform float uBoostPulse;
        uniform float uMinBase;
        varying float vFlShipX;
        varying float vFlHash;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Wave front travels from bow (+305) down to stern (-305) as uPower goes 0 -> 1
        float flNormX = clamp((305.0 - vFlShipX) / 610.0, 0.0, 1.0);
        float flTarget = clamp((uPower - uPhaseBias) / max(0.001, 1.0 - uPhaseBias), 0.0, 1.0);
        float flFront = flTarget * 1.18 - 0.05;
        float flMask = smoothstep(flNormX - 0.055, flNormX + 0.045, flFront);
        // Deterministic startup flicker right behind the wavefront
        float flLag = clamp((flFront - flNormX) / 0.14, 0.0, 1.0);
        float flStutter = mix(0.35 + 0.65 * step(0.35, fract(sin((vFlHash * 17.0 + uTime * 19.0) * 12.9898) * 43758.5453)), 1.0, flLag);
        float flWaveEdge = exp(-pow((flFront - flNormX) / max(0.015, uWaveWidth / 610.0), 2.0));
        float flBreathing = 1.0 - uFlicker * 0.12 + uFlicker * 0.12 * sin(uTime * 3.1 + vFlHash * 6.28318);
        float flMul = mix(uMinBase, flMask * flStutter * flBreathing + flWaveEdge * uBoostPulse * step(0.01, flTarget), step(0.001, flTarget));
        // Fade cleanly to zero when uPower == 0 unless uMinBase > 0
        totalEmissiveRadiance *= max(uMinBase, flMul);`
      );
  };
}

export function createShipMaterials(seed = 1) {
  const hullTex = createHullPlateTextures(seed + 101);
  const frameTex = createDarkFrameTextures(seed + 202);
  const mliTex = createMliFoilTextures(seed + 303);
  const nameStbdTex = createNameplateTextures({ mirrorText: false, seed: seed + 404 });
  const namePortTex = createNameplateTextures({ mirrorText: true, seed: seed + 405 });
  const bowDecalTex = createBowDecalTextures(seed + 454);
  const weldTex = createWeldPlateTextures(seed + 505);
  const windowAtlas = createWindowAtlasTexture(seed + 606);
  const nozzleTex = createNozzleTextures(seed + 707);
  const radTex = createRadiatorTextures(seed + 808);

  const sharedUniforms = {
    uPower: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  // Primary hull armor — crisp cool aerospace titanium-ceramic
  const hullPrimary = new THREE.MeshStandardMaterial({
    color: 0xd0d7e0,
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.16,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.56,
  });

  // Darker gunmetal armor accent (shoulders, cowling, armored ribs)
  const hullDark = new THREE.MeshStandardMaterial({
    color: 0x5d6673,
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.2,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.52,
    metalness: 0.72,
  });

  // High-contrast light ceramic armor (cryo bay shells, bridge roof, spine crests)
  const hullLight = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.68,
    metalness: 0.28,
  });

  // Aerospace international orange livery & industrial hazard steel
  const hullOrange = new THREE.MeshStandardMaterial({
    color: 0xd95624,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.48,
    metalness: 0.34,
  });

  // Safety yellow construction bulkheads / strongback jigs
  const industrialYellow = new THREE.MeshStandardMaterial({
    color: 0xd89f24,
    bumpMap: frameTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.55,
    metalness: 0.32,
  });

  // Dark internal structural steel / spaceframe trusses
  const frameSteel = new THREE.MeshStandardMaterial({
    color: 0x454d59,
    map: frameTex.map,
    bumpMap: frameTex.bumpMap,
    bumpScale: 0.24,
    roughnessMap: frameTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.78,
  });

  // Bare machined titanium / pipes / actuators
  const rawMetal = new THREE.MeshStandardMaterial({
    color: 0xbac3ce,
    roughness: 0.28,
    metalness: 0.92,
  });

  // Copper busbars & hydraulic manifold fittings
  const copper = new THREE.MeshStandardMaterial({
    color: 0xc97b42,
    roughness: 0.32,
    metalness: 0.90,
  });

  // Crinkled gold Kapton MLI foil (cryo tanks & weld cavity)
  const mliGold = new THREE.MeshStandardMaterial({
    color: 0xf4c356,
    map: mliTex.map,
    bumpMap: mliTex.bumpMap,
    bumpScale: 0.34,
    roughnessMap: mliTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.94,
  });

  // Hero nameplates ("FIRST LIGHT") — Double-check side & slight polygonOffset so zero z-fighting!
  const nameplateStbd = new THREE.MeshStandardMaterial({
    map: nameStbdTex.map,
    bumpMap: nameStbdTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: nameStbdTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const nameplatePort = new THREE.MeshStandardMaterial({
    map: namePortTex.map,
    bumpMap: namePortTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: namePortTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Bow FL-01 decal panels
  const bowDecal = new THREE.MeshStandardMaterial({
    map: bowDecalTex.map,
    bumpMap: bowDecalTex.bumpMap,
    bumpScale: 0.1,
    roughness: 0.52,
    metalness: 0.44,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Hero weld macro plate material (finer bump scale for 1-4 m camera!)
  const weldPlate = new THREE.MeshStandardMaterial({
    color: 0xdbe1e8,
    map: weldTex.map,
    bumpMap: weldTex.bumpMap,
    bumpScale: 0.05,
    roughnessMap: weldTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.80,
  });

  // Molten weld bead glow (t=0..5 white-orange hot, cools later in update(t))
  const weldBeadHot = new THREE.MeshStandardMaterial({
    color: 0x3b2c26,
    emissive: 0xff6e1a,
    emissiveIntensity: 8.0,
    roughness: 0.4,
    metalness: 0.5,
  });

  // Engine nozzle regenerative cooled niobium/inconel outer shell
  const nozzleOuter = new THREE.MeshStandardMaterial({
    color: 0x8f8e94,
    map: nozzleTex.map,
    bumpMap: nozzleTex.bumpMap,
    bumpScale: 0.28,
    roughnessMap: nozzleTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.88,
  });

  // Engine nozzle dark carbon-ablative inner throat
  const nozzleInner = new THREE.MeshStandardMaterial({
    color: 0x222026,
    roughness: 0.65,
    metalness: 0.68,
    side: THREE.BackSide,
  });

  // Radiator fins (emissive thermal glow rises smoothly at higher power)
  const radiator = new THREE.MeshStandardMaterial({
    color: 0x363c46,
    map: radTex.map,
    bumpMap: radTex.bumpMap,
    bumpScale: 0.16,
    emissive: 0xff5a18,
    emissiveMap: radTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.62,
    metalness: 0.68,
  });

  // Dark tinted reflective bridge/viewport glass behind lit slits
  const windowGlass = new THREE.MeshStandardMaterial({
    color: 0x162230,
    emissive: 0xffd599,
    emissiveMap: windowAtlas,
    emissiveIntensity: 3.4,
    roughness: 0.16,
    metalness: 0.85,
  });
  attachPowerRipple(windowGlass, sharedUniforms, {
    phaseBias: 0.0,
    waveWidth: 68.0,
    flickerAmt: 0.35,
    boostPulse: 1.9,
  });

  // Instanced interior corridor / cabin light strips (bow -> stern wave)
  const lightStripWarm = new THREE.MeshStandardMaterial({
    color: 0x2a241d,
    emissive: 0xffc778,
    emissiveIntensity: 4.2,
    roughness: 0.3,
    metalness: 0.2,
  });
  attachPowerRipple(lightStripWarm, sharedUniforms, {
    phaseBias: 0.02,
    waveWidth: 62.0,
    flickerAmt: 0.4,
    boostPulse: 2.1,
    useInstanceShipX: true,
  });

  // Cool cyan busbar / reactor / docking guide strips (bow -> stern wave)
  const lightStripCyan = new THREE.MeshStandardMaterial({
    color: 0x142632,
    emissive: 0x52d4ff,
    emissiveIntensity: 4.6,
    roughness: 0.28,
    metalness: 0.25,
  });
  attachPowerRipple(lightStripCyan, sharedUniforms, {
    phaseBias: 0.04,
    waveWidth: 55.0,
    flickerAmt: 0.3,
    boostPulse: 2.4,
    useInstanceShipX: true,
  });

  // Non-instanced cyan accent (reactor containment rings, hangar rails)
  const reactorRing = new THREE.MeshStandardMaterial({
    color: 0x152533,
    emissive: 0x4fd8ff,
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.4,
  });

  // Hangar bay interior warm deck glow
  const hangarGlow = new THREE.MeshStandardMaterial({
    color: 0x2b2418,
    emissive: 0xffb866,
    emissiveIntensity: 0.0,
    roughness: 0.5,
    metalness: 0.2,
  });

  // Navigation strobes & beacons (animated strictly by update(t))
  const beaconRed = new THREE.MeshBasicMaterial({ color: 0xff3018 });
  const beaconGreen = new THREE.MeshBasicMaterial({ color: 0x26ff78 });
  const beaconWhite = new THREE.MeshBasicMaterial({ color: 0xeef8ff });
  const beaconAmber = new THREE.MeshBasicMaterial({ color: 0xffaa28 });

  // Matte black recessed cavity shadow interior (gives fake extreme AO depth)
  const voidDark = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.92,
    metalness: 0.25,
  });

  // Cryo tank painted frost-white ceramic band
  const cryoWhite = new THREE.MeshStandardMaterial({
    color: 0xe9eef2,
    roughness: 0.56,
    metalness: 0.14,
  });

  return {
    sharedUniforms,
    hullPrimary,
    hullDark,
    hullLight,
    hullOrange,
    industrialYellow,
    frameSteel,
    rawMetal,
    copper,
    mliGold,
    nameplateStbd,
    nameplatePort,
    bowDecal,
    weldPlate,
    weldBeadHot,
    nozzleOuter,
    nozzleInner,
    radiator,
    windowGlass,
    lightStripWarm,
    lightStripCyan,
    reactorRing,
    hangarGlow,
    beaconRed,
    beaconGreen,
    beaconWhite,
    beaconAmber,
    voidDark,
    cryoWhite,
  };
}
