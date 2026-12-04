// ================= assembly =================
scene.add(tileBatch.build());
scene.add(rockBatch.build());
scene.add(quayBatch.build());
scene.add(bridgeBatch.build());
scene.add(water);
scene.add(glints.im);
scene.add(ironBatch.build());
scene.add(deckBatch.build());
scene.add(woodBatch.build());
scene.add(girderBatch.build());
scene.add(propBatch.build());
scene.add(forgeCoals.build());
scene.add(bldBatch.build());
scene.add(roofBatch.build());
scene.add(winBatch.build());
scene.add(chimBatch.build());
scene.add(trunkBatch.build());
scene.add(leafBatch.build());
scene.add(sparks.im);
scene.add(sparkGlow.im);
scene.add(dust.im);
scene.add(birds.im);
scene.add(pLegs.im, pTorso.im, pHead.im, pHat.im, pBrim.im, pParasol.im, pArm.im, pHammer.im);

const ENGINE_CHIMNEY = new THREE.Vector3(3.4, 4.0, -30);
const FORGE_POS = new THREE.Vector3(-8, 1.6, -22);
const RIVET_A = new THREE.Vector3(TX + 8.4, 18.8, TZ + 8.4);
const RIVET_B = new THREE.Vector3(TX - 4.0, 34.6, TZ - 4.0);

function poseAll(t) {
  skyMat.uniforms.uT.value = t;
  poseCamera(t);
  poseWater(t);
  poseGlints(t);
  posePeople(t);
  poseSparks(t);
  poseCranes(t);
  poseCarts(t);
  poseBoats(t);
  poseCarriages(t);
  poseBirds(t);
  poseDust(t);
  smokeEngine.pose(t, ENGINE_CHIMNEY);
  smokeForge.pose(t, FORGE_POS);
  smokeRivetA.pose(t, RIVET_A);
  smokeRivetB.pose(t, RIVET_B);
}

window.__ready = true;