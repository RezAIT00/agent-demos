// FIRST LIGHT — Hero Starship Entry Module (src/world/ship/index.js)
// Implements the exact CONTRACT.md interface:
//   createShip({ renderer, seed }) -> { ship, anchors, setAssembly, setPower, update }

import * as THREE from 'three';
import { createShipMaterials } from './materials.js';
import { buildHull } from './hull.js';
import { buildWeldZone } from './weldZone.js';
import { buildEngines } from './engines.js';
import { buildGreebles } from './greebles.js';
import { buildAssemblyModules } from './assembly.js';
import { clamp } from './prng.js';

export async function createShip({ renderer, seed = 1 } = {}) {
  void renderer;

  const ship = new THREE.Group();
  ship.name = 'FIRST_LIGHT_SHIP';

  const mats = createShipMaterials(seed);

  // Build sub-assemblies
  const hull = buildHull({ mats, seed });
  const weld = buildWeldZone({ mats, seed });
  const engines = buildEngines({ mats });
  const greebles = buildGreebles({ mats, seed });
  const assembly = buildAssemblyModules({ mats, seed });

  ship.add(hull.group);
  ship.add(weld.group);
  ship.add(engines.group);
  ship.add(greebles.group);
  ship.add(assembly.group);

  // --- Exact Anchor Markers (parented inside `ship`) ---
  const anchorCenter = new THREE.Object3D();
  anchorCenter.name = 'anchor_shipCenter';
  anchorCenter.position.set(0, 0, 0);

  const anchorBow = new THREE.Object3D();
  anchorBow.name = 'anchor_bow';
  anchorBow.position.set(300, 1.5, 0);

  const anchorStern = new THREE.Object3D();
  anchorStern.name = 'anchor_stern';
  anchorStern.position.set(-296, -2.0, 0);

  const anchorWeld = new THREE.Object3D();
  anchorWeld.name = 'anchor_weld';
  anchorWeld.position.copy(weld.weldLocalPos);
  anchorWeld.userData = {
    normal: [weld.weldNormal.x, weld.weldNormal.y, weld.weldNormal.z],
    tangentX: [weld.weldTangentX.x, weld.weldTangentX.y, weld.weldTangentX.z],
  };

  ship.add(anchorCenter, anchorBow, anchorStern, anchorWeld);
  for (const ea of engines.engineAnchors) {
    ship.add(ea);
  }

  // Pure deterministic state setters
  function setAssembly(p) {
    assembly.setAssembly(clamp(p, 0, 1));
  }

  function setPower(p) {
    const pc = clamp(p, 0, 1);
    mats.sharedUniforms.uPower.value = pc;
    engines.setPower(pc);

    // Reactor containment slits ramp strongly as bow-to-stern wave reaches stern (p > 0.45)
    const aftWave = clamp((pc - 0.35) / 0.65, 0, 1);
    mats.reactorRing.emissiveIntensity = aftWave * 5.2;

    // Hangar interior floods illuminate during midship wave (p > 0.25)
    const midWave = clamp((pc - 0.22) / 0.55, 0, 1);
    mats.hangarGlow.emissiveIntensity = midWave * 4.4;

    // Radiator fins dull cherry heat veins as reactor warms (restrained realistic glow!)
    const radHeat = clamp((pc - 0.50) / 0.50, 0, 1);
    mats.radiator.emissiveIntensity = radHeat * 1.1;
  }

  function update(t) {
    const time = Number.isFinite(t) ? t : 0;
    mats.sharedUniforms.uTime.value = time;

    // Subtle bridge comms dish sweep & tracking radar rotation
    if (hull.animRefs.commsDish) {
      hull.animRefs.commsDish.rotation.y = Math.sin(time * 0.22) * 0.48;
      hull.animRefs.commsDish.rotation.z = 0.22 + Math.cos(time * 0.16) * 0.08;
    }
    if (hull.animRefs.radarArray) {
      hull.animRefs.radarArray.rotation.y = time * 1.15;
    }

    weld.update(time);
    engines.update(time);
    greebles.update(time);
  }

  // Safe initial state (p=0, t=0)
  setAssembly(0);
  setPower(0);
  update(0);

  // Compute bounding box metadata for debugging / TEAM.md verification
  ship.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(ship);
  ship.userData = {
    stats: {
      greebles: greebles.stats,
      assemblyModules: assembly.count,
      engines: engines.engineAnchors.length,
    },
    weldPosition: anchorWeld.position.toArray(),
    bounds: {
      min: bbox.min.toArray(),
      max: bbox.max.toArray(),
    },
    lockSchedule: assembly.lockSchedule,
  };

  return {
    ship,
    anchors: {
      weld: anchorWeld,
      shipCenter: anchorCenter,
      bow: anchorBow,
      stern: anchorStern,
      engines: engines.engineAnchors,
    },
    setAssembly,
    setPower,
    update,
  };
}
