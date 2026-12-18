import * as THREE from 'three';
import { createWreckMaterials } from './textures.js';
import { buildSpanishGalleon } from './galleon.js';
import { buildDreadnoughtBow } from './dreadnought.js';
import { buildSunkenSubmarine, buildArmadaDebrisCluster } from './submarine.js';
import { buildDriftingSilt, minDistToTrack } from './shared_props.js';

function placeOnTrack(obj, track, s, rightOff, upOff, localEuler) {
  const f = track.getFrame(s);
  const pos = f.pos.clone()
    .addScaledVector(f.right, rightOff)
    .addScaledVector(f.up, upOff);
  obj.position.copy(pos);
  const rotQ = new THREE.Quaternion().setFromEuler(localEuler);
  obj.quaternion.copy(f.quaternion).multiply(rotQ);
  obj.updateMatrixWorld(true);
  return { frame: f, pos };
}

export async function createModule({ seed = 60606, track }) {
  const rng = track.mulberry32(seed ^ 0x51a3d1);
  const mats = createWreckMaterials(rng);

  const root = new THREE.Group();
  root.name = 'sunken_armada_wrecks';

  // --- 1. HERO WRECK 1: 17th-Century Spanish Galleon (s ~ 0.065..0.072, starboard/above-right) ---
  // Positioned right along starboard canyon ledge, dramatically leaning portward over the glass tunnel
  // while keeping EVERY vertex strictly >= 15.0 m from the track centerline!
  const galleonBuild = buildSpanishGalleon(mats, rng);
  // yaw turns broadside + ornate stern castle lanterns & billowing sails cleanly toward approaching camera
  placeOnTrack(
    galleonBuild.root,
    track,
    0.0715,
    29.5,
    -5.0,
    new THREE.Euler(0.10, Math.PI - 0.56, 0.30)
  );
  root.add(galleonBuild.root);

  // --- 2. HERO WRECK 2: Colossal Sunken Iron Dreadnought Bow (s ~ 0.135, port/arching over-left) ---
  // Towering razor prow jutting out high over-left of the glass tunnel with twin turrets & hanging anchor chain!
  const dreadBuild = buildDreadnoughtBow(mats, rng);
  placeOnTrack(
    dreadBuild.root,
    track,
    0.1380,
    -34.8,
    -3.8,
    new THREE.Euler(-0.28, Math.PI - 0.48, -0.22)
  );
  root.add(dreadBuild.root);

  // --- 3. Sunken Submarine Hull (s ~ 0.168, port-side perched prominently above canyon ledge) ---
  const subBuild = buildSunkenSubmarine(mats, rng);
  placeOnTrack(
    subBuild.root,
    track,
    0.1695,
    -26.2,
    -5.5,
    new THREE.Euler(0.14, Math.PI + 0.38, -0.24)
  );
  root.add(subBuild.root);

  // --- 4. Armada Secondary Debris Fields spanning Zone 1 (s = 0.03 .. 0.18) ---
  const debrisSpecs = [
    { kind: 'caravel_ribs',   s: 0.042, right:  24.5, up: -14.0, euler: new THREE.Euler(0.08, 0.45,  0.14) },
    { kind: 'fallen_mast',    s: 0.052, right: -24.5, up: -13.5, euler: new THREE.Euler(0.10, -0.6, -0.18) },
    { kind: 'steamer_funnel', s: 0.099, right:  27.0, up: -14.2, euler: new THREE.Euler(-0.06, -0.8, 0.12) },
    { kind: 'sea_mines',      s: 0.114, right: -29.5, up:   1.5, euler: new THREE.Euler(0, 0.3, 0) },
    { kind: 'dread_girder',   s: 0.153, right:  25.5, up: -14.0, euler: new THREE.Euler(0.10, 0.72, -0.14) }
  ];
  const minePivots = [];
  for (const ds of debrisSpecs) {
    const built = buildArmadaDebrisCluster(ds.kind, mats, rng);
    placeOnTrack(built.group, track, ds.s, ds.right, ds.up, ds.euler);
    root.add(built.group);
    for (const mp of built.minePivots) minePivots.push(mp);
  }

  // --- 5. Drifting underwater silt plumes swirling around all 3 hero wrecks ---
  const galWorld = new THREE.Vector3();
  const dreadWorld = new THREE.Vector3();
  const subWorld = new THREE.Vector3();
  galleonBuild.focus.getWorldPosition(galWorld);
  dreadBuild.focus.getWorldPosition(dreadWorld);
  subBuild.focus.getWorldPosition(subWorld);

  const silt = buildDriftingSilt(
    [
      { pos: galWorld.clone().add(new THREE.Vector3(-4, -3, 0)), radius: 26, size: 12 },
      { pos: dreadWorld.clone().add(new THREE.Vector3(6, -2, -10)), radius: 34, size: 16 },
      { pos: subWorld.clone().add(new THREE.Vector3(2, 0, -4)), radius: 18, size: 9 }
    ],
    mats.siltTex,
    240,
    rng
  );
  root.add(silt.points);

  // Subtle ambient warm-amber lantern flicker base
  const baseLanternEmissive = mats.lanternGlassMat.emissiveIntensity;
  const baseSubEmissive = mats.subGlowMat.emissiveIntensity;

  // Export clean world-space anchor markers (updated lazily once matrices are final)
  const galleonAnchor = new THREE.Object3D();
  galleonAnchor.name = 'anchor_galleon';
  galleonAnchor.position.copy(galWorld);
  const dreadAnchor = new THREE.Object3D();
  dreadAnchor.name = 'anchor_dreadnought';
  dreadAnchor.position.copy(dreadWorld);
  const subAnchor = new THREE.Object3D();
  subAnchor.name = 'anchor_submarine';
  subAnchor.position.copy(subWorld);
  root.add(galleonAnchor, dreadAnchor, subAnchor);

  // Optional sanity metric stored on root.userData for automated QA inspection
  root.userData.clearances = {
    galleonFocus: minDistToTrack(galWorld, track),
    dreadnoughtFocus: minDistToTrack(dreadWorld, track),
    submarineFocus: minDistToTrack(subWorld, track)
  };

  function update(t) {
    // Pure deterministic functions of t (zero state accumulation)
    mats.sailUniforms.uTime.value = t;
    mats.algaeUniforms.uTime.value = t;
    silt.uniforms.uTime.value = t;

    // Very slow underwater current pendulum on hanging anchor assemblies
    galleonBuild.anchorSwingGroup.rotation.z = Math.sin(t * 0.42 + 0.3) * 0.018;
    galleonBuild.anchorSwingGroup.rotation.x = Math.cos(t * 0.31 + 1.1) * 0.012;
    dreadBuild.anchorSwingGroup.rotation.z = Math.sin(t * 0.36 + 2.0) * 0.012;

    // Gentle tethered sea-mine sway
    for (const mp of minePivots) {
      mp.pivot.rotation.z = Math.sin(t * 0.58 + mp.phase) * 0.055;
      mp.pivot.rotation.x = Math.cos(t * 0.44 + mp.phase * 1.3) * 0.04;
    }

    // Gentle haunting glow breath inside Galleon stern castle lanterns & Submarine viewport
    mats.lanternGlassMat.emissiveIntensity = baseLanternEmissive * (0.90 + 0.14 * Math.sin(t * 1.65) + 0.06 * Math.sin(t * 3.1));
    mats.subGlowMat.emissiveIntensity = baseSubEmissive * (0.92 + 0.12 * Math.sin(t * 0.9 + 0.5));
  }

  return {
    root,
    update,
    anchors: {
      galleon: galleonAnchor,
      dreadnought: dreadAnchor,
      submarine: subAnchor
    }
  };
}
