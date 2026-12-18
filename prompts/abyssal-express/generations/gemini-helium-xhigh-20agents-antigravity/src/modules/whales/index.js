import * as THREE from 'three';
import { WHALE_SPECS, isPodActive, sampleWhalePose } from './choreography.js';
import { createWhaleFX } from './fx.js';
import { buildWhaleGeometrySet } from './geometry.js';
import { createWhaleMaterials } from './materials.js';
import {
  createBlueFinTexture,
  createBlueWhaleTextures,
  createHumpbackBodyTextures,
  createHumpbackFlipperTextures,
  createHumpbackFlukeTextures
} from './textures.js';

export async function createModule({ renderer, seed = 8000, track, shared }) {
  const root = new THREE.Group();
  root.name = 'whale_pod';

  // Generate shared blue whale textures once + individual humpback ID textures for mother & calf
  const blueTex = {
    body: createBlueWhaleTextures(seed + 404),
    blueFin: createBlueFinTexture(seed + 505)
  };

  // Pre-build reusable blue whale geometry (scaled to 44 / 48 / 50 m per instance!)
  const blueGeoSet = buildWhaleGeometrySet('blue', seed + 700);

  const whaleEntries = [];
  const anchors = {
    whaleLead: new THREE.Object3D(),
    whaleCalf: new THREE.Object3D()
  };
  anchors.whaleLead.name = 'whaleLead';
  anchors.whaleCalf.name = 'whaleCalf';
  root.add(anchors.whaleLead, anchors.whaleCalf);

  for (const spec of WHALE_SPECS) {
    const isHumpback = spec.species === 'humpback';
    const wSeed = seed + spec.seed;

    const textures = isHumpback
      ? {
          body: createHumpbackBodyTextures(wSeed + 101, spec.isCalf),
          flipper: createHumpbackFlipperTextures(wSeed + 202, spec.isCalf),
          fluke: createHumpbackFlukeTextures(wSeed + 303)
        }
      : blueTex;

    const geoSet = isHumpback
      ? buildWhaleGeometrySet('humpback', wSeed)
      : blueGeoSet;

    const mats = createWhaleMaterials(spec, textures);

    const group = new THREE.Group();
    group.name = spec.id;
    group.scale.setScalar(spec.length);

    const bodyMesh = new THREE.Mesh(geoSet.body, mats.bodyMat);
    bodyMesh.name = `${spec.id}_body`;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const pecR = new THREE.Mesh(geoSet.pecRight, mats.flipperMat);
    pecR.name = `${spec.id}_pec_right`;
    pecR.castShadow = true;
    pecR.receiveShadow = true;
    group.add(pecR);

    const pecL = new THREE.Mesh(geoSet.pecLeft, mats.flipperMat);
    pecL.name = `${spec.id}_pec_left`;
    pecL.castShadow = true;
    pecL.receiveShadow = true;
    group.add(pecL);

    const flukes = new THREE.Mesh(geoSet.flukes, mats.flukeMat);
    flukes.name = `${spec.id}_flukes`;
    flukes.castShadow = true;
    flukes.receiveShadow = true;
    group.add(flukes);

    if (geoSet.barnacles && mats.barnacleMat) {
      const barn = new THREE.Mesh(geoSet.barnacles, mats.barnacleMat);
      barn.name = `${spec.id}_barnacles`;
      group.add(barn);
    }

    const eyeL = new THREE.Mesh(geoSet.eyes.left, mats.eyeMat);
    const eyeR = new THREE.Mesh(geoSet.eyes.right, mats.eyeMat);
    group.add(eyeL, eyeR);

    root.add(group);
    whaleEntries.push({
      spec,
      group,
      geoSet,
      uniformsList: [
        mats.bodyMat.userData.whaleUniforms,
        mats.flipperMat.userData.whaleUniforms,
        mats.flukeMat.userData.whaleUniforms,
        mats.barnacleMat?.userData.whaleUniforms,
        mats.eyeMat.userData.whaleUniforms
      ].filter(Boolean)
    });
  }

  // Trailing vortex bubbles + blowhole plumes + escort pilot fish
  const fx = createWhaleFX(seed, whaleEntries);
  root.add(fx.group);

  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();

  function update(t) {
    const active = isPodActive(t);
    root.visible = active;

    // Still update anchors cleanly even if outside Zone 2 so Film lookups are never NaN
    for (const entry of whaleEntries) {
      sampleWhalePose(entry.spec, t, track, _pos, _quat);
      entry.group.position.copy(_pos);
      entry.group.quaternion.copy(_quat);

      if (entry.spec.id === 'whaleLead') {
        anchors.whaleLead.position.copy(_pos);
        anchors.whaleLead.quaternion.copy(_quat);
      } else if (entry.spec.id === 'whaleCalf') {
        anchors.whaleCalf.position.copy(_pos);
        anchors.whaleCalf.quaternion.copy(_quat);
      }

      if (active) {
        for (const u of entry.uniformsList) {
          u.uTime.value = t;
        }
      }
    }

    if (active) {
      fx.update(t);
    }
  }

  // Initialize deterministic state at t = 0
  update(0);

  return { root, update, anchors };
}
