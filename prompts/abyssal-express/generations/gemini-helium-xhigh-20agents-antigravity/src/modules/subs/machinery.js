import * as THREE from 'three';
import {
  createVolumetricConeMaterial,
  buildSpotlightConeMesh,
  createTetherMaterial,
  createBeaconFanMaterial
} from './shaders.js';

// Shared rotating amber warning beacon with Fresnel dome, dual sweeping translucent fans, and soft halo sprite
function buildAmberBeacon(textures, scale = 1.0) {
  const group = new THREE.Group();

  // Protective wire cage base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.22 * scale, 0.16 * scale, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e252c, metalness: 0.7, roughness: 0.4 })
  );
  group.add(base);

  // Outer translucent amber glass dome
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15 * scale, 0.16 * scale, 0.28 * scale, 12),
    new THREE.MeshBasicMaterial({ color: 0xffa618, transparent: true, opacity: 0.58 })
  );
  dome.position.y = 0.20 * scale;
  group.add(dome);

  // Rotating reflector core + dual opposing sweeping amber beam fans
  const spinner = new THREE.Group();
  spinner.position.y = 0.20 * scale;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.095 * scale, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff0b0 })
  );
  bulb.position.z = 0.05 * scale;
  spinner.add(bulb);

  const fanMat = createBeaconFanMaterial(0xffa618, 0.64);
  const fanGeo = new THREE.CylinderGeometry(0.12 * scale, 2.35 * scale, 8.8 * scale, 12, 1, true);
  fanGeo.rotateX(-Math.PI / 2);
  fanGeo.translate(0, 0, 4.4 * scale);
  const uv = fanGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1.0 - uv.getY(i));
  uv.needsUpdate = true;

  const fanA = new THREE.Mesh(fanGeo, fanMat);
  fanA.renderOrder = 11;
  spinner.add(fanA);
  const fanB = fanA.clone();
  fanB.rotation.y = Math.PI;
  spinner.add(fanB);
  group.add(spinner);

  // Bright pulsing additive halo sprite so beacon pops clearly from far away
  const haloMat = new THREE.SpriteMaterial({
    map: textures.halo,
    color: 0xffa014,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.y = 0.22 * scale;
  halo.scale.setScalar(3.4 * scale);
  group.add(halo);

  return { group, spinner, halo, haloMat, baseScale: 3.4 * scale };
}

// Sculpted volcanic basalt trench ledge rock pad + bolted steel mooring junction pylon
function buildTrenchLedgeAndPylon(materials, basaltTex, rand, { radiusX = 5.4, radiusZ = 7.2, height = 2.6, pylonOffsetX = 2.4, pylonOffsetZ = -2.2 } = {}) {
  const group = new THREE.Group();

  // Sculpted jagged volcanic terrace platform (top flattened near y = 0)
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 2);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n = 0.84 + 0.28 * Math.sin(x * 5.2 + z * 3.7 + rand() * 0.2) * Math.cos(z * 4.4);
    if (y > 0.12) y = 0.08 + (y - 0.12) * 0.16; // flat walking ledge top around y ~= 0
    else y = y * height * 1.15 - 0.35; // tapered rock underside down into trench shadow
    pos.setXYZ(i, x * radiusX * n, y, z * radiusZ * n);
  }
  rockGeo.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    map: basaltTex,
    roughness: 0.88,
    metalness: 0.14,
    color: 0x4c4d58,
    emissive: 0x160804,
    emissiveIntensity: 0.45
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.position.y = -0.18;
  group.add(rock);

  // Steel industrial mooring grate pad seated on top
  const pad = new THREE.Mesh(new THREE.BoxGeometry(radiusX * 0.85, 0.26, radiusZ * 0.88), materials.titaniumDark);
  pad.position.y = 0.02;
  group.add(pad);

  // Mooring tether junction pylon with glowing cyan/amber status bars
  const pylon = new THREE.Group();
  pylon.position.set(pylonOffsetX, 0.05, pylonOffsetZ);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.35, 8), materials.titanium);
  post.position.y = 1.18;
  pylon.add(post);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.56), materials.yellowPaint);
  box.position.y = 1.85;
  pylon.add(box);
  const glowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.16, 0.60),
    new THREE.MeshBasicMaterial({ color: 0x38f2ff })
  );
  glowStrip.position.y = 2.05;
  pylon.add(glowStrip);
  group.add(pylon);

  const anchorLocal = new THREE.Vector3(pylonOffsetX, 2.35, pylonOffsetZ);
  return { group, anchorLocal };
}

// =====================================================================
// ARCHETYPE 1: Tethered Industrial Cargo Drone ("MULE-ROV")
// =====================================================================
export function buildCargoDrone(materials, textures, rand, { idx = 0 } = {}) {
  const root = new THREE.Group();

  // Base basalt mooring ledge & junction pylon
  const ledge = buildTrenchLedgeAndPylon(materials, textures.basalt, rand, {
    radiusX: 3.4, radiusZ: 3.8, height: 2.2, pylonOffsetX: 0, pylonOffsetZ: 0
  });
  root.add(ledge.group);

  // Hovering cargo drone rig connected via glowing animated umbilical tether
  const drone = new THREE.Group();
  root.add(drone);

  // Build crisp tubular frame bars for the yellow space-frame roll cage
  const barMat = materials.yellowPaint;
  for (const sx of [-1.25, 1.25]) {
    for (const sy of [-0.72, 0.72]) {
      const zBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 2.95), barMat);
      zBar.position.set(sx, sy, 0);
      drone.add(zBar);
    }
    for (const sz of [-1.42, 1.42]) {
      const yBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.52, 0.16), barMat);
      yBar.position.set(sx, 0, sz);
      drone.add(yBar);
    }
  }
  for (const sy of [-0.72, 0.72]) {
    for (const sz of [-1.42, 1.42]) {
      const xBar = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 0.16), barMat);
      xBar.position.set(0, sy, sz);
      drone.add(xBar);
    }
  }

  // Syntactic buoyancy top cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.56, 2.75), idx % 2 === 0 ? materials.yellowPaint : materials.whitePaint);
  cap.position.y = 0.96;
  drone.add(cap);
  const hazardTrim = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 2.82), materials.hazard);
  hazardTrim.position.y = 0.68;
  drone.add(hazardTrim);

  // Twin strapped cargo pods inside frame (pressurized crate + glowing thermal sample canister)
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.crate, metalness: 0.35, roughness: 0.55 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.96, 1.95), crateMat);
  crate.position.set(-0.48, -0.05, -0.05);
  drone.add(crate);

  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.85, 14), materials.titanium);
  canister.rotation.x = Math.PI / 2;
  canister.position.set(0.58, -0.05, -0.05);
  drone.add(canister);
  const coreGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 0.62, 14),
    new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xffa028 : 0x3ef5ff })
  );
  coreGlow.rotation.x = Math.PI / 2;
  coreGlow.position.set(0.58, -0.05, -0.05);
  drone.add(coreGlow);

  // Quad corner ducted rotor shrouds with spinning blades
  const rotors = [];
  for (const [rx, rz] of [[-1.55, -1.2], [1.55, -1.2], [-1.55, 1.2], [1.55, 1.2]]) {
    const duct = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 18), materials.titaniumDark);
    duct.rotation.x = Math.PI / 2;
    duct.position.set(rx, 0.72, rz);
    drone.add(duct);
    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(rx, 0.72, rz);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.10), materials.bronze);
    const b2 = b1.clone(); b2.rotation.y = Math.PI / 2;
    bladeGroup.add(b1, b2);
    drone.add(bladeGroup);
    rotors.push(bladeGroup);
  }

  // Forward narrow gimbal spotlight cone
  const coneMat = createVolumetricConeMaterial({
    color: 0xaeeeff,
    coreColor: 0xffffff,
    opacity: 0.24,
    power: 2.25,
    length: 28.0
  });
  const cone = buildSpotlightConeMesh({
    topRadius: 0.18,
    bottomRadius: 5.4,
    length: 28.0,
    radialSegments: 20,
    material: coneMat
  });
  cone.position.set(0, 0.12, 1.56);
  drone.add(cone);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), new THREE.MeshBasicMaterial({ color: 0xf4fcff }));
  lens.position.set(0, 0.12, 1.52);
  drone.add(lens);

  // Rotating amber warning beacon on roof
  const beacon = buildAmberBeacon(textures, 1.15);
  beacon.group.position.set(0, 1.28, 0.2);
  drone.add(beacon.group);

  // Glowing animated umbilical tether shader & dynamic curve (updated deterministically in update())
  const tetherMat = createTetherMaterial({
    pulseColor: idx % 2 === 0 ? 0x3ef2ff : 0xffbe33,
    secondaryColor: idx % 2 === 0 ? 0xff9a18 : 0x45f8d0,
    speed: 2.1 + rand() * 0.9,
    phase: rand() * 6.28
  });

  // Pre-build a reusable TubeGeometry by updating curve segments or using fixed catenary + stretch!
  // Using a smooth custom vertex-updated tube avoids recreating GPU buffers every frame:
  const tetherSegs = 20;
  const initCurve = new THREE.CatmullRomCurve3([
    ledge.anchorLocal.clone(),
    new THREE.Vector3(0, 5.0, 0),
    new THREE.Vector3(0, 10.0, 0)
  ]);
  const tetherGeo = new THREE.TubeGeometry(initCurve, tetherSegs, 0.145, 6, false);
  const tetherMesh = new THREE.Mesh(tetherGeo, tetherMat);
  tetherMesh.frustumCulled = false;
  root.add(tetherMesh);

  // Helper to update tether vertices smoothly between anchor and moving drone belly
  const anchorPos = ledge.anchorLocal.clone();
  const baseRingOffsets = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    baseRingOffsets.push([Math.cos(a), Math.sin(a)]);
  }
  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const worldUp = new THREE.Vector3(1, 0, 0);

  function updateTether(dronePos, t) {
    const posAttr = tetherGeo.attributes.position;
    const p0 = anchorPos;
    const p2x = dronePos.x, p2y = dronePos.y - 0.85, p2z = dronePos.z;
    const p1x = (p0.x + p2x) * 0.5 + Math.sin(t * 0.9 + idx) * 1.35;
    const p1y = (p0.y + p2y) * 0.42 - 1.2;
    const p1z = (p0.z + p2z) * 0.5 + Math.cos(t * 0.7 + idx * 1.7) * 1.35;

    for (let s = 0; s <= tetherSegs; s++) {
      const u = s / tetherSegs;
      const iu = 1 - u;
      // Quadratic Bezier point
      const px = iu * iu * p0.x + 2 * iu * u * p1x + u * u * p2x;
      const py = iu * iu * p0.y + 2 * iu * u * p1y + u * u * p2y;
      const pz = iu * iu * p0.z + 2 * iu * u * p1z + u * u * p2z;
      tmpP.set(px, py, pz);

      // Tangent
      tmpT.set(
        2 * iu * (p1x - p0.x) + 2 * u * (p2x - p1x),
        2 * iu * (p1y - p0.y) + 2 * u * (p2y - p1y),
        2 * iu * (p1z - p0.z) + 2 * u * (p2z - p1z)
      ).normalize();
      tmpN.crossVectors(tmpT, worldUp);
      if (tmpN.lengthSq() < 1e-4) tmpN.set(0, 0, 1);
      else tmpN.normalize();
      tmpB.crossVectors(tmpT, tmpN).normalize();

      const rad = 0.145;
      for (let r = 0; r <= 6; r++) {
        const vi = s * 7 + r;
        const [ca, sa] = baseRingOffsets[r];
        posAttr.setXYZ(
          vi,
          tmpP.x + (tmpN.x * ca + tmpB.x * sa) * rad,
          tmpP.y + (tmpN.y * ca + tmpB.y * sa) * rad,
          tmpP.z + (tmpN.z * ca + tmpB.z * sa) * rad
        );
      }
    }
    posAttr.needsUpdate = true;
    tetherGeo.computeVertexNormals();
  }

  return {
    root,
    drone,
    rotors,
    coneMat,
    beacon,
    tetherMat,
    update(t, hoverBase = 7.5, phase = 0) {
      const hx = Math.sin(t * 0.55 + phase) * 2.2;
      const hy = hoverBase + Math.sin(t * 0.92 + phase * 1.3) * 1.65;
      const hz = Math.cos(t * 0.48 + phase * 0.8) * 2.6;
      drone.position.set(hx, hy, hz);
      drone.rotation.y = Math.sin(t * 0.35 + phase) * 0.65 + (idx % 2 === 0 ? 0.35 : -0.35);
      drone.rotation.x = Math.sin(t * 0.72 + phase) * 0.08;
      drone.rotation.z = Math.cos(t * 0.61 + phase) * 0.09;

      for (let i = 0; i < rotors.length; i++) {
        rotors[i].rotation.y = t * (i % 2 === 0 ? 22 : -22);
      }
      beacon.spinner.rotation.y = t * 5.2 + phase;
      const pulse = 0.85 + 0.25 * Math.sin(t * 5.2 + phase);
      beacon.halo.scale.setScalar(beacon.baseScale * pulse);
      beacon.haloMat.opacity = 0.65 + 0.32 * pulse;

      coneMat.uniforms.uTime.value = t;
      tetherMat.uniforms.uTime.value = t;
      updateTether(drone.position, t);
    }
  };
}

// =====================================================================
// ARCHETYPE 2: Seafloor Geothermal Crawler Walker ("BASALT STRIDER MK-IV")
// =====================================================================
export function buildCrawlerWalker(materials, textures, rand, { idx = 0 } = {}) {
  const root = new THREE.Group();

  // Wide rocky basalt trench ledge platform for striding + tethered junction pylon
  const ledge = buildTrenchLedgeAndPylon(materials, textures.basalt, rand, {
    radiusX: 5.8, radiusZ: 9.2, height: 3.1, pylonOffsetX: 3.6, pylonOffsetZ: -4.2
  });
  root.add(ledge.group);

  const crawler = new THREE.Group();
  crawler.position.y = 2.05;
  root.add(crawler);

  // Heavy armored octagonal yellow/charcoal carapace
  const chassis = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.65, 1.15, 8), materials.yellowPaint);
  chassis.scale.set(1.05, 1.0, 1.48);
  crawler.add(chassis);

  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.36, 3.25), materials.titaniumDark);
  topDeck.position.y = 0.72;
  crawler.add(topDeck);

  // Hazard armored skirt trim
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 3.65), materials.hazard);
  skirt.position.y = -0.32;
  crawler.add(skirt);

  // Glowing warm amber armored cockpit viewport slit
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.28, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xffaa38 })
  );
  visor.position.set(0, 0.28, 2.06);
  crawler.add(visor);

  // Rear twin cylindrical pressure tanks + glowing thermal radiator core
  for (const sx of [-0.68, 0.68]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.18, 6, 12), materials.titanium);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(sx, 1.12, -1.05);
    crawler.add(tank);
  }
  const radCore = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.42, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xff5a18 })
  );
  radCore.position.set(0, 0.16, -2.18);
  crawler.add(radCore);

  // Articulated geothermal drill / probe boom on bow
  const drillPivot = new THREE.Group();
  drillPivot.position.set(0.0, -0.05, 2.05);
  crawler.add(drillPivot);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 1.85), materials.yellowPaint);
  boom.position.z = 0.9;
  drillPivot.add(boom);
  const auger = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 8), materials.chrome);
  auger.rotation.x = Math.PI / 2;
  auger.position.z = 2.22;
  drillPivot.add(auger);
  const heatTip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff6218 }));
  heatTip.position.z = 2.66;
  drillPivot.add(heatTip);

  // Tall caged rotating amber warning beacon on top deck
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.95, 8), materials.titaniumDark);
  mast.position.set(-0.62, 1.32, 0.85);
  crawler.add(mast);
  const beacon = buildAmberBeacon(textures, 1.32);
  beacon.group.position.set(-0.62, 1.82, 0.85);
  crawler.add(beacon.group);

  // Dual forward worklight volumetric cones sweeping ledge ahead
  const cones = [];
  for (const sx of [-0.95, 0.95]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.18, 10), new THREE.MeshBasicMaterial({ color: 0xffeacc }));
    lens.position.set(sx, 0.52, 2.08);
    crawler.add(lens);
    const cm = createVolumetricConeMaterial({
      color: 0xffd08c,
      coreColor: 0xffffff,
      opacity: 0.26,
      power: 2.2,
      length: 28.0
    });
    const cone = buildSpotlightConeMesh({
      topRadius: 0.18,
      bottomRadius: 5.2,
      length: 28.0,
      radialSegments: 18,
      material: cm
    });
    cone.position.set(sx, 0.52, 2.12);
    cone.rotation.x = 0.28; // tilted slightly down onto trench floor
    crawler.add(cone);
    cones.push(cm);
  }

  // 6 articulated multi-joint legs executing crisp deterministic tripod gait
  const legs = [];
  const legZOffsets = [-1.42, 0.0, 1.42];
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 1.42, -0.18, legZOffsets[row]);
      crawler.add(hip);

      const femur = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.26), materials.titanium);
      femur.position.set(side * 0.55, 0.12, 0);
      femur.rotation.z = side * 0.28;
      hip.add(femur);

      const knee = new THREE.Group();
      knee.position.set(side * 1.08, 0.26, 0);
      hip.add(knee);

      const tibia = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.98, 0.24), materials.yellowPaint);
      tibia.position.set(side * 0.22, -0.92, 0);
      tibia.rotation.z = side * -0.18;
      knee.add(tibia);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.16, 8), materials.titaniumDark);
      foot.position.set(side * 0.42, -1.92, 0);
      knee.add(foot);

      // Alternating tripod phase: (row + (side>0?1:0)) % 2
      const tripodGroup = (row + (side > 0 ? 1 : 0)) % 2;
      legs.push({ hip, knee, side, tripodGroup });
    }
  }

  // Glowing umbilical tether cable from dorsal reel to junction pylon
  const tetherMat = createTetherMaterial({
    pulseColor: 0xffa820,
    secondaryColor: 0x3ef2ff,
    speed: 1.65 + rand() * 0.7,
    phase: rand() * 6.28
  });
  const tetherSegs = 18;
  const initCurve = new THREE.CatmullRomCurve3([
    ledge.anchorLocal.clone(),
    new THREE.Vector3(2.0, 2.2, -2.0),
    new THREE.Vector3(0.0, 2.9, -1.6)
  ]);
  const tetherGeo = new THREE.TubeGeometry(initCurve, tetherSegs, 0.155, 6, false);
  const tetherMesh = new THREE.Mesh(tetherGeo, tetherMat);
  tetherMesh.frustumCulled = false;
  root.add(tetherMesh);

  const anchorPos = ledge.anchorLocal.clone();
  const baseRingOffsets = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    baseRingOffsets.push([Math.cos(a), Math.sin(a)]);
  }
  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const refAxis = new THREE.Vector3(1, 0, 0);

  function updateTether(crawlerPos, t) {
    const posAttr = tetherGeo.attributes.position;
    const p0 = anchorPos;
    const p2x = crawlerPos.x + 0.65, p2y = crawlerPos.y + 0.92, p2z = crawlerPos.z - 1.35;
    const p1x = (p0.x + p2x) * 0.5 + 0.85;
    const p1y = Math.min(p0.y, p2y) - 0.8 + Math.sin(t * 1.1 + idx) * 0.25;
    const p1z = (p0.z + p2z) * 0.5 - 0.5;

    for (let s = 0; s <= tetherSegs; s++) {
      const u = s / tetherSegs;
      const iu = 1 - u;
      tmpP.set(
        iu * iu * p0.x + 2 * iu * u * p1x + u * u * p2x,
        iu * iu * p0.y + 2 * iu * u * p1y + u * u * p2y,
        iu * iu * p0.z + 2 * iu * u * p1z + u * u * p2z
      );
      tmpT.set(
        2 * iu * (p1x - p0.x) + 2 * u * (p2x - p1x),
        2 * iu * (p1y - p0.y) + 2 * u * (p2y - p1y),
        2 * iu * (p1z - p0.z) + 2 * u * (p2z - p1z)
      ).normalize();
      tmpN.crossVectors(tmpT, refAxis);
      if (tmpN.lengthSq() < 1e-4) tmpN.set(0, 0, 1);
      else tmpN.normalize();
      tmpB.crossVectors(tmpT, tmpN).normalize();
      const rad = 0.155;
      for (let r = 0; r <= 6; r++) {
        const vi = s * 7 + r;
        const [ca, sa] = baseRingOffsets[r];
        posAttr.setXYZ(
          vi,
          tmpP.x + (tmpN.x * ca + tmpB.x * sa) * rad,
          tmpP.y + (tmpN.y * ca + tmpB.y * sa) * rad,
          tmpP.z + (tmpN.z * ca + tmpB.z * sa) * rad
        );
      }
    }
    posAttr.needsUpdate = true;
    tetherGeo.computeVertexNormals();
  }

  return {
    root,
    crawler,
    beacon,
    tetherMat,
    cones,
    update(t, phase = 0) {
      // Stride deterministically back and forth along the trench ledge
      const stridePos = Math.sin(t * 0.42 + phase) * 2.8;
      crawler.position.z = stridePos;
      crawler.position.y = 2.05 + Math.abs(Math.sin(t * 3.1 + phase)) * 0.12;
      crawler.rotation.z = Math.sin(t * 1.55 + phase) * 0.035;

      // 6-legged alternating tripod gait
      for (const leg of legs) {
        const p = t * 3.1 + phase + leg.tripodGroup * Math.PI;
        const lift = Math.max(0, Math.sin(p)) * 0.34;
        const swing = Math.cos(p) * 0.24 * leg.side;
        leg.hip.rotation.y = swing;
        leg.hip.rotation.z = leg.side * lift;
        leg.knee.rotation.z = -leg.side * lift * 0.7;
      }

      // Geothermal probe boom & spinning auger
      drillPivot.rotation.x = 0.35 + Math.sin(t * 1.2 + phase) * 0.22;
      drillPivot.rotation.y = Math.sin(t * 0.8 + phase) * 0.32;
      auger.rotation.z = t * 9.5;

      // Rotating amber beacon
      beacon.spinner.rotation.y = t * 4.8 + phase;
      const pulse = 0.82 + 0.28 * Math.sin(t * 4.8 + phase);
      beacon.halo.scale.setScalar(beacon.baseScale * pulse);
      beacon.haloMat.opacity = 0.68 + 0.30 * pulse;

      for (const cm of cones) cm.uniforms.uTime.value = t;
      tetherMat.uniforms.uTime.value = t;
      updateTether(crawler.position, t);
    }
  };
}
