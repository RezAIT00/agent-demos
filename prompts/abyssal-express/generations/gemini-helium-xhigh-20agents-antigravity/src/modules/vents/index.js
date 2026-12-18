import * as THREE from 'three';
import { createVentTextures } from './textures.js';
import {
  createTerrainMaterial,
  createMagmaRiverMaterial,
  createPillowLavaMaterial,
  createColumnarMaterial,
  createChimneyMaterial,
  createVentGlowMaterial,
  createPlumeMaterial,
  createGlowCurtainMaterial,
  createBubbleMaterial,
  createSparkMaterial,
  createTubeWormStalkMaterial,
  createTubeWormPlumeMaterial
} from './shaders.js';
import {
  getLevelFrame,
  riftCenterAt,
  buildTrenchTerrain,
  buildMagmaRivers,
  buildGlowCurtains,
  buildPillowLavaData,
  buildColumnarBasaltData,
  buildChimneys,
  buildTubeWormData,
  buildPlumeGeometry,
  buildParticleData
} from './geometry.js';

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Zone 3: Volcanic Vents & Magma Trench (s = 0.36 .. 0.57, t = 16.5 .. 25.0 s, depth -205 .. -330 m).
 *
 * Exports createModule({ renderer, seed, track, shared }) returning:
 *   { root: THREE.Group, update(t), anchors: { mainVent } }
 */
export async function createModule({ renderer, seed = 9091, track }) {
  const rand = track.mulberry32(seed);
  const root = new THREE.Group();
  root.name = 'vents_magma_trench';

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 4;
  const textures = createVentTextures(seed + 17, maxAniso);
  const sharedUniforms = { uTime: { value: 0 } };

  // 1. Continuous jagged obsidian & basalt trench floor + towering flanking rift cliffs
  const terrainGeo = buildTrenchTerrain(track);
  const terrainMat = createTerrainMaterial(textures, sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'vents_trench_terrain';
  terrainMesh.matrixAutoUpdate = false;
  terrainMesh.updateMatrix();
  root.add(terrainMesh);

  // 2. Incandescent molten magma rivers & diagonal branching seabed fissures
  const magmaGeo = buildMagmaRivers(track, rand);
  const magmaMat = createMagmaRiverMaterial(sharedUniforms);
  const magmaMesh = new THREE.Mesh(magmaGeo, magmaMat);
  magmaMesh.name = 'vents_magma_rivers';
  magmaMesh.matrixAutoUpdate = false;
  magmaMesh.updateMatrix();
  root.add(magmaMesh);

  // 3. Soft additive volcanic glow curtains rising directly under the glass tunnel
  const curtainGeo = buildGlowCurtains(track);
  const curtainMat = createGlowCurtainMaterial(sharedUniforms);
  const curtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  curtainMesh.name = 'vents_glow_curtains';
  curtainMesh.renderOrder = 1;
  curtainMesh.matrixAutoUpdate = false;
  curtainMesh.updateMatrix();
  root.add(curtainMesh);

  // 4. Rounded glossy black pillow-lava basalt lobes with glowing cooling seams
  const pillowData = buildPillowLavaData(track, rand);
  const pillowMat = createPillowLavaMaterial(textures, sharedUniforms);
  const pillowMesh = new THREE.InstancedMesh(pillowData.geo, pillowMat, pillowData.matrices.length);
  pillowMesh.name = 'vents_pillow_lava';
  for (let i = 0; i < pillowData.matrices.length; i++) {
    pillowMesh.setMatrixAt(i, pillowData.matrices[i]);
  }
  pillowMesh.instanceMatrix.needsUpdate = true;
  pillowMesh.computeBoundingSphere();
  root.add(pillowMesh);

  // 5. Interlocking hexagonal columnar basalt organ-pipes & jagged obsidian shards
  const colData = buildColumnarBasaltData(track, rand);
  const colMat = createColumnarMaterial(textures, sharedUniforms);

  const colMesh = new THREE.InstancedMesh(colData.colGeo, colMat, colData.colMatrices.length);
  colMesh.name = 'vents_columnar_basalt';
  for (let i = 0; i < colData.colMatrices.length; i++) {
    colMesh.setMatrixAt(i, colData.colMatrices[i]);
  }
  colMesh.instanceMatrix.needsUpdate = true;
  colMesh.computeBoundingSphere();
  root.add(colMesh);

  const shardMesh = new THREE.InstancedMesh(colData.shardGeo, colMat, colData.shardMatrices.length);
  shardMesh.name = 'vents_obsidian_shards';
  for (let i = 0; i < colData.shardMatrices.length; i++) {
    shardMesh.setMatrixAt(i, colData.shardMatrices[i]);
  }
  shardMesh.instanceMatrix.needsUpdate = true;
  shardMesh.computeBoundingSphere();
  root.add(shardMesh);

  // 6. 54 Towering hydrothermal black-smoker sulfide chimneys (3 sculptural archetypes)
  const chimneyData = buildChimneys(track, rand);
  const chimneyMat = createChimneyMaterial(textures, sharedUniforms);
  const grouped = [[], [], []];
  for (const ch of chimneyData.placed) {
    grouped[ch.arch].push(ch);
  }
  for (let a = 0; a < 3; a++) {
    const list = grouped[a];
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(chimneyData.archetypes[a].geo, chimneyMat, list.length);
    mesh.name = `vents_chimneys_arch${a}`;
    for (let i = 0; i < list.length; i++) {
      mesh.setMatrixAt(i, list[i].matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }

  // 7. Superheated glowing mineral throat orifices inside every chimney crown
  const ventGeo = new THREE.CircleGeometry(1.0, 14);
  ventGeo.rotateX(-Math.PI / 2);
  const ventSeeds = new Float32Array(chimneyData.allVents.length);
  for (let i = 0; i < chimneyData.allVents.length; i++) {
    ventSeeds[i] = chimneyData.allVents[i].seed;
  }
  ventGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(ventSeeds, 1));
  const ventMat = createVentGlowMaterial(sharedUniforms);
  const ventMesh = new THREE.InstancedMesh(ventGeo, ventMat, chimneyData.allVents.length);
  ventMesh.name = 'vents_orifice_glow';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < chimneyData.allVents.length; i++) {
    const v = chimneyData.allVents[i];
    dummy.position.set(v.pos.x, v.pos.y - 0.15, v.pos.z);
    dummy.rotation.set(0, v.seed * Math.PI * 2, 0);
    dummy.scale.set(v.radius * 0.92, 1, v.radius * 0.92);
    dummy.updateMatrix();
    ventMesh.setMatrixAt(i, dummy.matrix);
  }
  ventMesh.instanceMatrix.needsUpdate = true;
  ventMesh.computeBoundingSphere();
  root.add(ventMesh);

  // 8. Giant red-tipped hydrothermal tube worms (Riftia pachyptila) in lush bouquets
  const wormData = buildTubeWormData(chimneyData, track, rand);
  const stalkMat = createTubeWormStalkMaterial(sharedUniforms);
  const plumeTipMat = createTubeWormPlumeMaterial(sharedUniforms);

  const stalkMesh = new THREE.InstancedMesh(wormData.stalkGeo, stalkMat, wormData.matrices.length);
  stalkMesh.name = 'vents_tubeworm_stalks';
  const tipMesh = new THREE.InstancedMesh(wormData.plumeGeo, plumeTipMat, wormData.matrices.length);
  tipMesh.name = 'vents_tubeworm_plumes';
  for (let i = 0; i < wormData.matrices.length; i++) {
    stalkMesh.setMatrixAt(i, wormData.matrices[i]);
    tipMesh.setMatrixAt(i, wormData.matrices[i]);
  }
  stalkMesh.instanceMatrix.needsUpdate = true;
  tipMesh.instanceMatrix.needsUpdate = true;
  stalkMesh.frustumCulled = false;
  tipMesh.frustumCulled = false;
  root.add(stalkMesh, tipMesh);

  // 9. Billowing volumetric black-smoker plumes lit molten orange from below
  const plumeGeo = buildPlumeGeometry(chimneyData.allVents, rand);
  const plumeMat = createPlumeMaterial(textures, sharedUniforms);
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.name = 'vents_smoker_plumes';
  plumeMesh.frustumCulled = false;
  plumeMesh.renderOrder = 2;
  root.add(plumeMesh);

  // 10. Shimmering rising hydrothermal bubbles & glowing volcanic embers/sparks
  const { bubbleGeo, sparkGeo } = buildParticleData(chimneyData.allVents, track, rand);
  const bubbleMat = createBubbleMaterial(sharedUniforms);
  const bubblePoints = new THREE.Points(bubbleGeo, bubbleMat);
  bubblePoints.name = 'vents_thermal_bubbles';
  bubblePoints.frustumCulled = false;
  bubblePoints.renderOrder = 3;
  root.add(bubblePoints);

  const sparkMat = createSparkMaterial(sharedUniforms);
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.name = 'vents_magma_sparks';
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 3;
  root.add(sparkPoints);

  // 11. Local volcanic orange accent PointLights (ZERO DirectionalLight / HemisphereLight!)
  //     Bathes glass tunnel, train exterior belly, and nearby Agent 10 megacity in fierce magma glow.
  const clusterLights = [];
  const lightStations = [
    { s: 0.402, r: 0, u: -17, color: 0xff4e0c, baseIntensity: 1450, dist: 190 },
    { s: 0.464, r: -16, u: -10, color: 0xff5a12, baseIntensity: 2050, dist: 215 },
    { s: 0.534, r: 0, u: -17, color: 0xff480a, baseIntensity: 1500, dist: 190 }
  ];
  for (let i = 0; i < lightStations.length; i++) {
    const ls = lightStations[i];
    const f = getLevelFrame(ls.s, track);
    const lgt = new THREE.PointLight(ls.color, ls.baseIntensity, ls.dist, 1.85);
    lgt.position.set(
      f.pos.x + f.right.x * ls.r,
      f.pos.y + ls.u,
      f.pos.z + f.right.z * ls.r
    );
    lgt.castShadow = false;
    root.add(lgt);
    clusterLights.push({ light: lgt, base: ls.baseIntensity, phase: i * 2.1 });
  }

  // Traveling magma underglow PointLight riding in the fissure directly under the train in Zone 3
  const trainUnderglow = new THREE.PointLight(0xff5e12, 0, 145, 1.8);
  trainUnderglow.castShadow = false;
  root.add(trainUnderglow);

  // 12. Named hero anchor for camera / film coordination
  const mainVent = new THREE.Object3D();
  mainVent.name = 'mainVent';
  mainVent.position.copy(chimneyData.mainVentPos);
  root.add(mainVent);

  function update(t) {
    sharedUniforms.uTime.value = t;

    const s = track.trainS(t);
    const zoneFade = smoothstep(0.340, 0.372, s) * (1.0 - smoothstep(0.556, 0.588, s));

    for (let i = 0; i < clusterLights.length; i++) {
      const cl = clusterLights[i];
      const breathe = 0.88 + 0.12 * Math.sin(t * 1.15 + cl.phase);
      cl.light.intensity = cl.base * breathe * (0.25 + 0.75 * zoneFade);
    }

    if (zoneFade > 0.001) {
      const f = getLevelFrame(s, track);
      const rc = riftCenterAt(s);
      trainUnderglow.position.set(
        f.pos.x + f.right.x * rc,
        f.pos.y - 16.5,
        f.pos.z + f.right.z * rc
      );
      const underBreathe = 0.89 + 0.11 * Math.sin(t * 1.55);
      trainUnderglow.intensity = 1750 * zoneFade * underBreathe;
    } else {
      trainUnderglow.intensity = 0;
    }
  }

  // Initialize deterministically at t = 0
  update(0);

  return {
    root,
    update,
    anchors: { mainVent }
  };
}
