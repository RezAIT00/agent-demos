import * as THREE from 'three';
import { YARD_CONFIG } from './config.js';
import { createYardMaterials } from './textures.js';
import { createDockStructure } from './dock.js';
import { createDockingClamps } from './clamps.js';
import { createGantryCranes } from './cranes.js';
import { createDrones } from './drones.js';
import { createPlanet } from './planet.js';

/**
 * CONTRACT.md interface:
 *   export async function createYard({ renderer, seed, shipAnchors })
 * Returns:
 *   { root, anchors: { dock, planet }, setClamps(p), update(t) }
 */
export async function createYard({ renderer, seed = 1337, shipAnchors = null } = {}) {
  const root = new THREE.Group();
  root.name = 'yard_root';

  const dockAnchor = new THREE.Object3D();
  dockAnchor.name = 'anchor_dock';
  root.add(dockAnchor);

  const mats = createYardMaterials(seed);

  const dock = createDockStructure(mats, seed);
  root.add(dock.group);

  const clamps = createDockingClamps(mats);
  root.add(clamps.group);

  const cranes = createGantryCranes(mats);
  root.add(cranes.group);

  const drones = createDrones(mats, seed, shipAnchors);
  root.add(drones.group);

  const planet = createPlanet();
  root.add(planet.group);

  // Subtle read-only metadata / helpers on root.userData for Film & QA inspection
  root.userData = {
    config: YARD_CONFIG,
    sunDirection: planet.sunDirection,
    setSunDirection: planet.setSunDirection,
    weldTorchTip: drones.heroTorchTip,
    weldDrone: drones.heroDroneRoot,
    planetCenter: new THREE.Vector3(...YARD_CONFIG.planet.center),
    planetRadius: YARD_CONFIG.planet.radius,
  };

  function setClamps(p) {
    clamps.setClamps(p);
  }

  function update(t) {
    dock.update(t);
    cranes.update(t);
    drones.update(t);
    planet.update(t);
  }

  // Initialize deterministic frame t=0
  setClamps(0);
  update(0);

  return {
    root,
    anchors: {
      dock: dockAnchor,
      planet: planet.anchor,
    },
    setClamps,
    update,
  };
}
