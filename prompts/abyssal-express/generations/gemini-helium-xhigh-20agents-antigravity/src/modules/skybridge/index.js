import * as THREE from 'three';
import { createViaduct } from './viaduct.js';
import { createSunsetClouds } from './clouds.js';
import { createSeabirds } from './seabirds.js';

// Agent 16: ABYSSAL EXPRESS — Sky Viaduct, Volumetric-Look Sunset Clouds & Coastal Seabirds
// Zone 6: s = BREACH_S .. 1.00, t = 37.5 .. 45.0 s, Y >= 0.
export async function createModule({ renderer, seed = 20261218, track, shared }) {
  const root = new THREE.Group();
  root.name = 'skybridge_module';

  const viaduct = createViaduct({ renderer, seed, track });
  const clouds = createSunsetClouds({ seed });
  const seabirds = createSeabirds({ seed, track });

  root.add(viaduct.root);
  root.add(clouds.root);
  root.add(seabirds.root);

  const sunDirFallback = new THREE.Vector3(-0.22, 0.115, 0.968).normalize();
  const sunScratch = new THREE.Vector3();

  // Safely read Agent 17's sun direction if exposed on shared, otherwise deterministic sunset vector.
  function resolveSunDir() {
    const envDir = shared?.environment?.sunDirection || shared?.scene?.userData?.sunDirection;
    if (envDir && typeof envDir.x === 'number' && envDir.y > -0.15) {
      sunScratch.set(envDir.x, Math.max(0.03, envDir.y), envDir.z);
      if (sunScratch.lengthSq() > 0.01) return sunScratch.normalize();
    }
    return sunDirFallback;
  }

  function update(t) {
    const sunDir = resolveSunDir();
    viaduct.update(t);
    clouds.update(t, sunDir);
    seabirds.update(t, sunDir);
  }

  // Initialize once deterministically at t = 0 so bounding boxes and matrices are populated
  update(0);

  return {
    root,
    update,
    anchors: {
      ...viaduct.anchors,
      skybridgeStart: track.getFrame(track.BREACH_S + 0.004).pos.clone(),
      skybridgeEnd: track.getFrame(0.9999).pos.clone()
    }
  };
}
