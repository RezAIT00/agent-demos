import * as THREE from 'three';
import {
  buildAnchorChain,
  buildAdmiraltyAnchor,
  buildNavalCannon,
  buildEncrustations,
  buildAlgaeRibbons,
  buildRockFooting
} from './shared_props.js';

export function buildSunkenSubmarine(mats, rng) {
  const root = new THREE.Group();
  root.name = 'hero_sunken_submarine';

  // --- 1. Main pressure hull (Lathe profile: tapered stern z=-19 -> bulbous bow z=+19) ---
  const profile = [
    new THREE.Vector2(0.01, -19.2),
    new THREE.Vector2(0.55, -18.5),
    new THREE.Vector2(1.18, -15.5),
    new THREE.Vector2(1.92, -11.0),
    new THREE.Vector2(2.38, -6.5),
    new THREE.Vector2(2.50, -1.0),
    new THREE.Vector2(2.50, 8.5),
    new THREE.Vector2(2.36, 13.0),
    new THREE.Vector2(1.95, 16.2),
    new THREE.Vector2(1.18, 18.2),
    new THREE.Vector2(0.45, 18.9),
    new THREE.Vector2(0.01, 19.1)
  ];
  const hullGeo = new THREE.LatheGeometry(profile, 22);
  hullGeo.rotateX(Math.PI * 0.5);
  const hull = new THREE.Mesh(hullGeo, mats.subSteelMat);
  hull.scale.set(1.0, 1.12, 1.0);
  hull.castShadow = hull.receiveShadow = true;
  root.add(hull);

  // Saddle ballast tank blisters flanking midships + dark slotted flooding/limber holes
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 22.0, 12), mats.subSteelMat);
    tank.rotation.x = Math.PI * 0.5;
    tank.scale.set(0.62, 1.0, 1.12);
    tank.position.set(side * 2.15, -0.15, 0.8);
    root.add(tank);

    // Row of recessed dark flooding limber slots
    for (let sz = -9.0; sz <= 10.5; sz += 1.65) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.92), mats.ironMat);
      slot.position.set(side * 2.75, 1.05, sz);
      root.add(slot);
    }
  }

  // Narrow raised flat weather deck casing + perforated grating & bow net-cutter
  const casing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.85, 31.5), mats.dreadDarkMat);
  casing.position.set(0, 2.55, 0.5);
  casing.castShadow = true;
  root.add(casing);

  // Bow stem fin & open torpedo tube ports
  for (const [tx, ty] of [[-0.72, 0.25], [0.72, 0.25], [0, -0.68]]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.2, 10), mats.ironMat);
    tube.rotation.x = Math.PI * 0.5;
    tube.position.set(tx, ty, 18.0);
    root.add(tube);
  }
  const blownDoor = new THREE.Mesh(new THREE.CircleGeometry(0.38, 10), mats.rustIronMat);
  blownDoor.position.set(1.08, 0.28, 18.55);
  blownDoor.rotation.y = 1.05;
  root.add(blownDoor);

  // Forward dive planes (hydroplanes)
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 1.35), mats.rustIronMat);
    fin.position.set(side * 2.95, 0.35, 13.8);
    fin.rotation.x = side * 0.12 - 0.14;
    root.add(fin);
  }

  // --- 2. Iconic Stepped Conning Tower / Sail, Bent Periscopes & Escape Hatch ---
  const sailGroup = new THREE.Group();
  sailGroup.position.set(0, 2.85, 1.6);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 3.6);
  sailShape.quadraticCurveTo(1.25, 2.4, 1.28, -2.2);
  sailShape.lineTo(0.85, -4.6);
  sailShape.lineTo(-0.85, -4.6);
  sailShape.lineTo(-1.28, -2.2);
  sailShape.quadraticCurveTo(-1.25, 2.4, 0, 3.6);
  const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.12, bevelSegments: 2 });
  sailGeo.rotateX(Math.PI * 0.5);
  sailGeo.translate(0, 3.4, 0);
  const sail = new THREE.Mesh(sailGeo, mats.subSteelMat);
  sail.castShadow = true;
  sailGroup.add(sail);

  // Subtle recessed viewport glass catching faint bioluminescent moss glow
  const viewBand = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.42, 0.65), mats.subGlowMat);
  viewBand.position.set(0, 2.75, 2.55);
  sailGroup.add(viewBand);

  // Open circular conning hatch + wheel
  const hatchRim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.42, 12), mats.rustIronMat);
  hatchRim.position.set(0, 3.65, 0.5);
  sailGroup.add(hatchRim);
  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.14, 12), mats.dreadDarkMat);
  hatchLid.position.set(0.55, 4.18, 0.5);
  hatchLid.rotation.z = -1.2;
  sailGroup.add(hatchLid);

  // Twin bent periscopes + radar mast
  const pScope1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.8, 8), mats.ironMat);
  pScope1.position.set(-0.28, 5.6, -0.5);
  pScope1.rotation.set(0.18, 0, -0.22);
  sailGroup.add(pScope1);
  const pScope2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8), mats.rustIronMat);
  pScope2.position.set(0.32, 5.1, -1.2);
  pScope2.rotation.set(-0.28, 0, 0.16);
  sailGroup.add(pScope2);
  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 5.4, 7), mats.ironMat);
  radarMast.position.set(0.0, 5.7, -2.2);
  sailGroup.add(radarMast);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 0.12), mats.rustIronMat);
  radarBar.position.set(0.0, 8.2, -2.2);
  radarBar.rotation.y = 0.65;
  sailGroup.add(radarBar);
  root.add(sailGroup);

  // Forward 88mm deck gun crooked upward
  const gunBase = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.85, 10), mats.dreadDarkMat);
  gunBase.position.set(0, 3.35, 7.6);
  root.add(gunBase);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 3.8, 9), mats.rustIronMat);
  gunBarrel.position.set(0, 4.15, 9.0);
  gunBarrel.rotation.x = 1.24;
  root.add(gunBarrel);

  // Jump wire from bow over sail to stern
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.8, 16.5),
    new THREE.Vector3(0, 5.8, 3.8),
    new THREE.Vector3(0, 5.4, -2.8),
    new THREE.Vector3(0, 2.4, -15.2)
  ]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 22, 0.045, 5, false), mats.ropeMat));

  // --- 3. Cruciform Stern Planes, Rudder & Twin Gleaming Bronze 5-Blade Propellers ---
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 2.9), mats.subSteelMat);
  vTail.position.set(0, 0.1, -16.8);
  root.add(vTail);
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 2.2), mats.subSteelMat);
  hTail.position.set(0, 0.0, -16.6);
  root.add(hTail);

  for (const side of [-1, 1]) {
    const prop = new THREE.Group();
    prop.position.set(side * 1.45, -0.55, -17.2);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.4, 10), mats.bronzeMat);
    hub.rotation.x = Math.PI * 0.5;
    prop.add(hub);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.95, 0.42), mats.bronzeMat);
      blade.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, -0.35);
      blade.rotation.z = a - Math.PI * 0.5;
      blade.rotation.y = 0.48;
      prop.add(blade);
    }
    root.add(prop);
  }

  // --- 4. Grounded limestone reef footing tucked beneath belly ---
  const rock = buildRockFooting(4.6, 6.4, 12.2, mats.rockMat, rng);
  rock.position.set(-1.2, -6.4, -1.5);
  root.add(rock);

  // --- 5. Subtle Encrustations & Long Streaming Algae Ribbons ---
  const encrust = [];
  for (let i = 0; i < 72; i++) {
    const z = -15.5 + rng() * 31.0;
    const th = rng() * Math.PI * 2;
    const rad = z < -12 || z > 13 ? 1.55 : 2.52;
    encrust.push({
      pos: new THREE.Vector3(Math.cos(th) * rad, Math.sin(th) * rad * 1.08, z),
      normal: new THREE.Vector3(Math.cos(th), Math.sin(th), 0).normalize(),
      scale: 0.28 + rng() * 0.36,
      kind: rng() < 0.78 ? 'barnacle' : 'shelf'
    });
  }
  root.add(buildEncrustations(encrust, mats, rng));

  const algae = [];
  for (let i = 0; i < 36; i++) {
    algae.push({
      pos: new THREE.Vector3((rng() - 0.5) * 3.8, 2.2 + rng() * 1.4, -14 + rng() * 28),
      length: 2.2 + rng() * 4.4,
      width: 0.38 + rng() * 0.36,
      phase: rng() * Math.PI * 2
    });
  }
  for (const [ax, ay, az] of [[0, 10.6, -0.6], [-2.8, 0.4, 13.8], [2.8, 0.4, 13.8], [0, 2.6, -16.8]]) {
    for (let k = 0; k < 3; k++) {
      algae.push({
        pos: new THREE.Vector3(ax + (rng() - 0.5) * 0.9, ay, az + (rng() - 0.5) * 0.9),
        length: 2.8 + rng() * 3.6,
        width: 0.38 + rng() * 0.28,
        phase: rng() * Math.PI * 2
      });
    }
  }
  root.add(buildAlgaeRibbons(algae, mats.algaeMat, rng));

  const focus = new THREE.Object3D();
  focus.position.set(0, 3.0, 2.0);
  root.add(focus);

  return { root, focus };
}

/**
 * Secondary armada debris props tying the entire Zone 1 (s = 0.03 .. 0.18) into one continuous graveyard!
 */
export function buildArmadaDebrisCluster(kind, mats, rng) {
  const g = new THREE.Group();
  const minePivots = [];

  if (kind === 'caravel_ribs') {
    const rock = buildRockFooting(8.5, 6.2, 10.5, mats.rockMat, rng);
    rock.position.set(0, -4.5, 0);
    g.add(rock);
    // Half-buried curved oak hull ribs rising out of sand
    for (let i = 0; i < 8; i++) {
      const z = -6.5 + i * 1.9;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.2, -0.8, z),
        new THREE.Vector3(-3.2, 3.6 + rng() * 2.2, z),
        new THREE.Vector3(-0.6, 5.2 + rng() * 1.6, z + 0.3)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.28, 6, false), mats.woodDarkMat));
    }
    const anchor = buildAdmiraltyAnchor(1.45, mats, rng);
    anchor.position.set(2.4, 0.4, 2.2);
    anchor.rotation.set(0.4, 0.9, 1.15);
    g.add(anchor);
    const cannon = buildNavalCannon(mats, 1.1, false);
    cannon.position.set(-1.5, 0.6, -2.4);
    cannon.rotation.set(0.22, -0.65, 0.4);
    g.add(cannon);
    const ch = buildAnchorChain(
      new THREE.Vector3(2.4, 5.2, 2.2),
      new THREE.Vector3(-3.5, 0.5, 6.2),
      new THREE.Vector3(0.4, -2.2, 0.5),
      0.68,
      mats.rustIronMat
    );
    g.add(ch.mesh);
  } else if (kind === 'fallen_mast') {
    const rock = buildRockFooting(6.8, 5.8, 9.2, mats.rockMat, rng);
    rock.position.set(0, -4.2, 0);
    g.add(rock);
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 22.0, 10), mats.woodHullMat);
    spar.rotation.set(1.22, 0.35, -0.35);
    spar.position.set(0, 4.8, 0);
    g.add(spar);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 11.8, 8), mats.woodDarkMat);
    yard.position.set(1.2, 6.8, 2.8);
    yard.rotation.set(0.25, 0.6, 1.25);
    g.add(yard);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4, 12, 3), mats.pennantMat);
    pen.geometry.setAttribute('aBillowPin', new THREE.BufferAttribute(
      Float32Array.from({ length: pen.geometry.attributes.position.count }, (_, idx) => (pen.geometry.attributes.uv.getX(idx))),
      1
    ));
    pen.position.set(1.5, 8.8, 3.2);
    g.add(pen);
  } else if (kind === 'steamer_funnel') {
    const rock = buildRockFooting(9.5, 6.5, 11.5, mats.rockMat, rng);
    rock.position.set(0, -4.8, 0);
    g.add(rock);
    // Ripped industrial funnel & giant bent 4-blade ship propeller
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 11.5, 14, 1, true), mats.dreadSteelMat);
    funnel.rotation.set(0.55, 0.2, 0.92);
    funnel.position.set(-1.5, 3.8, -1.0);
    g.add(funnel);
    const propGroup = new THREE.Group();
    propGroup.position.set(3.2, 2.6, 3.2);
    propGroup.rotation.set(0.45, -0.75, 0.18);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.8, 10), mats.bronzeMat);
    hub.rotation.x = Math.PI * 0.5;
    propGroup.add(hub);
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 1.45), mats.bronzeMat);
      blade.position.set(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0);
      blade.rotation.z = a - Math.PI * 0.5;
      blade.rotation.y = 0.42;
      propGroup.add(blade);
    }
    g.add(propGroup);
  } else if (kind === 'sea_mines') {
    // Trio of tethered horned naval mines gently bobbing in the canyon current
    const specs = [
      { x: 0, y: 0, z: 0, r: 1.55, len: 16.0, phase: 0.4 },
      { x: -5.2, y: 5.4, z: 9.5, r: 1.38, len: 21.0, phase: 1.8 },
      { x: 4.5, y: -3.2, z: 16.5, r: 1.45, len: 12.0, phase: 3.1 }
    ];
    for (const sp of specs) {
      const pivot = new THREE.Group();
      pivot.position.set(sp.x, sp.y - sp.len, sp.z);
      const bob = new THREE.Group();
      bob.position.y = sp.len;
      const body = new THREE.Mesh(new THREE.SphereGeometry(sp.r, 14, 12), mats.rustIronMat);
      body.castShadow = true;
      bob.add(body);
      const belt = new THREE.Mesh(new THREE.TorusGeometry(sp.r * 1.01, 0.11, 6, 16), mats.ironMat);
      belt.rotation.x = Math.PI * 0.5;
      bob.add(belt);
      // Hertz acid horns protruding radially
      const hornGeo = new THREE.ConeGeometry(0.14, 0.62, 6);
      const hornDirs = [
        [1, 0.5, 0], [-1, 0.5, 0], [0, 0.5, 1], [0, 0.5, -1],
        [0.7, 0.7, 0.7], [-0.7, 0.7, 0.7], [0.7, 0.7, -0.7], [-0.7, 0.7, -0.7],
        [0, 1, 0], [0.8, -0.35, 0.5], [-0.8, -0.35, -0.5]
      ];
      for (const [dx, dy, dz] of hornDirs) {
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        const horn = new THREE.Mesh(hornGeo, mats.ironMat);
        horn.position.copy(dir).multiplyScalar(sp.r * 1.08);
        horn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        bob.add(horn);
      }
      // Subtle rusted tether chain down to seabed anchor block
      const chain = buildAnchorChain(
        new THREE.Vector3(0, -sp.r, 0),
        new THREE.Vector3(0, -sp.len, 0),
        new THREE.Vector3(0.4, 0, 0.3),
        0.38,
        mats.ironMat
      );
      bob.add(chain.mesh);
      pivot.add(bob);
      g.add(pivot);
      minePivots.push({ pivot, phase: sp.phase });
    }
  } else if (kind === 'dread_girder') {
    const rock = buildRockFooting(8.2, 6.2, 9.8, mats.rockMat, rng);
    rock.position.set(0, -4.4, 0);
    g.add(rock);
    const girder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 19.5), mats.dreadSteelMat);
    girder.position.set(0, 4.6, 0);
    girder.rotation.set(0.38, -0.45, 0.25);
    g.add(girder);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 9.2), mats.dreadDarkMat);
    plate.position.set(-1.5, 2.2, 3.2);
    plate.rotation.set(-0.32, 0.5, 0.65);
    g.add(plate);
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.5, 10), mats.rustIronMat);
    bollard.position.set(2.2, 1.8, -1.6);
    g.add(bollard);
  }

  return { group: g, minePivots };
}
