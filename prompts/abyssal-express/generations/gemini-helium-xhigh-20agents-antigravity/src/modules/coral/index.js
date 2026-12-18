import * as THREE from 'three';
import { buildTerrain } from './terrain.js';
import { buildCorals } from './corals.js';
import { buildFishSchools } from './fish.js';
import { buildMotes } from './motes.js';

// Zone 1: Sun-drenched tropical turquoise Coral Reef Canyon (s = 0.00 .. 0.21, t = 0 .. 8.5 s)
// Owned exclusively by Agent 05 (src/modules/coral/).
export async function createModule({ renderer, seed, track, shared }) {
  const rng = track.mulberry32((seed >>> 0) ^ 0x5c0a1e3);
  const root = new THREE.Group();
  root.name = 'coral_reef_canyon';

  const terrain = buildTerrain({ track, rng, seed });
  const corals = buildCorals({ terrain, rng });
  const fish = buildFishSchools({ terrain, rng });
  const motes = buildMotes({ terrain, rng });

  root.add(terrain.group);
  root.add(corals.group);
  root.add(fish.group);
  root.add(motes.group);

  // Useful named anchor near the hero coral canyon amphitheater
  const coralArchAnchor = new THREE.Object3D();
  coralArchAnchor.name = 'coralArchHero';
  coralArchAnchor.position.copy(track.trackPoint(0.089, 0, 22));
  root.add(coralArchAnchor);

  root.userData.stats = {
    terrain: terrain.stats,
    corals: corals.stats,
    fish: fish.stats,
    motes: motes.stats
  };

  function update(t) {
    // Stay visible smoothly through Zone 1 + early Zone 2 transition, cull far deep zones
    root.visible = t <= 18.0;
    if (!root.visible) return;
    const sTrain = track.trainS(t);
    terrain.update(t);
    corals.update(t);
    fish.update(t, sTrain);
    motes.update(t);
  }

  // Initialize deterministic t = 0 state
  update(0);

  return {
    root,
    update,
    anchors: {
      coralArchHero: coralArchAnchor
    }
  };
}
