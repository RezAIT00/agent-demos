// WORLD: shipyard, starship, drones, planet. See CONTRACT.md for the interface.
import * as THREE from 'three';
import { createMaterials } from './materials.js';
import { makeDetailMaps, makeDecalAtlas } from './textures.js';
import { createHull, WELD } from './hull.js';
import { createEngines } from './engines.js';
import { createSuperstructure } from './superstructure.js';
import { createPlanet, PLANET_CENTER, PLANET_RADIUS } from './planet.js';
import { createYard, createCranes, createClamps } from './yard.js';
import { createWeld } from './weld.js';
import { createCrew } from './crew.js';
import { createWeldBay } from './weldbay.js';
import { frame } from './loft.js';
import { clamp } from './util.js';

export async function createWorld({ renderer, seed = 1 } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uPower: { value: 0 },
    uAssembly: { value: 0 },
    uClamps: { value: 0 },
  };
  const detail = makeDetailMaps(renderer, seed);
  const atlas = makeDecalAtlas(renderer);
  const materials = createMaterials({ detail, uniforms });

  const root = new THREE.Group();
  root.name = 'world';
  const ship = new THREE.Group();
  ship.name = 'ship';
  root.add(ship);

  const ctx = { renderer, seed, materials, atlas, uniforms };
  const hull = createHull(ctx);
  ship.add(hull.group);
  const engines = createEngines({ ...ctx, group: ship });
  const sup = createSuperstructure({ ...ctx, group: ship, glow: engines.glow });
  const planet = createPlanet({ renderer });
  root.add(planet.group);
  const yard = createYard(ctx);
  root.add(yard.group);
  const cranes = createCranes({ ...ctx, group: yard.group, superstructure: sup });
  const clamps = createClamps({ ...ctx, group: yard.group });

  const weldRig = createWeld({ ...ctx, root, ship });
  const crew = createCrew({ ...ctx, root, hull, yard, superstructure: sup });
  const weldBay = createWeldBay({ ...ctx, ship });

  const anchor = (name, parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const weld = new THREE.Object3D();
  weld.name = 'weld';
  frame(WELD.x, WELD.k, WELD.u, WELD.side, WELD.h).decompose(weld.position, weld.quaternion, weld.scale);
  ship.add(weld);

  const planetAnchor = anchor('planet', root, PLANET_CENTER.x, PLANET_CENTER.y, PLANET_CENTER.z);
  planetAnchor.userData.radius = PLANET_RADIUS;

  const anchors = {
    weld,
    shipCenter: anchor('shipCenter', ship, 0, 0, 0),
    bow: anchor('bow', ship, 305, 0, 0),
    stern: anchor('stern', ship, -300, 2, 0),
    dock: anchor('dock', root, 0, -60, 0),
    planet: planetAnchor,
    engines: [...engines.anchors, ...sup.anchors],
    torchTip: weldRig.torchTip,
    clamps: clamps.anchors,
  };

  let lastAssembly = -1;
  let lastPower = -1;

  const world = {
    root,
    ship,
    anchors,
    sunDirection: planet.uniforms.uSun.value,
    planet,
    assemblyEvents: [...hull.assemblyEvents, ...sup.assemblyEvents].sort((a, b) => a.p - b.p),
    // clear corridor between the hull and the +Z gantries, stern to bow
    flightPath: [
      [-372, 62, 150],
      [-278, 54, 106],
      [-170, 48, 92],
      [-60, 52, 86],
      [45, 44, 82],
      [150, 36, 80],
      [240, 40, 90],
      [335, 62, 138],
    ].map((p) => new THREE.Vector3(...p)),
    // reference numbers for framing (metres, world space, ship at rest)
    info: {
      yard: { wallZ: 138, floorY: -92, roofY: 132, boomY: 124 },
      views: [
        { name: 'weldMacro', position: [37.1, 23.9, 22.7], target: [36, 23.09, 21.57], fov: 40 },
        { name: 'name', position: [120, 46, 128], target: [96, 6, 24], fov: 40 },
        { name: 'wide', position: [-330, 190, 560], target: [0, 0, 0], fov: 40 },
        { name: 'engines', position: [-430, 40, 110], target: [-300, 6, 0], fov: 40 },
      ],
    },
    setSunDirection(v) {
      planet.setSunDirection(v);
    },
    setAssembly(p) {
      p = clamp(p);
      if (p === lastAssembly) return;
      lastAssembly = p;
      uniforms.uAssembly.value = p;
      hull.setAssembly(p);
      sup.setAssembly(p);
      cranes.setAssembly(p);
      crew.setAssembly(p);
    },
    setPower(p) {
      p = clamp(p);
      if (p === lastPower) return;
      lastPower = p;
      uniforms.uPower.value = p;
      engines.setPower(p);
      sup.setPower(p);
    },
    setClamps(p) {
      uniforms.uClamps.value = clamp(p);
      clamps.setClamps(clamp(p));
    },
    update(t) {
      uniforms.uTime.value = t;
      weldRig.update(t, weld);
      crew.update(t);
      weldBay.update(t);
      engines.update(t);
      planet.update(t);
    },
  };

  world.setAssembly(0);
  world.setPower(0);
  world.setClamps(0);
  world.update(0);
  return world;
}
