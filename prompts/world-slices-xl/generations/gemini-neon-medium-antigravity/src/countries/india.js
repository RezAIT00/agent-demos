import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  registerCollider,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import {
  evalCountryDetailAnalytical,
  getRenderedMeshHeight,
  registerTerrainCutout,
} from '../terrain/heightfield.js';
import { registerCutFaceAlcove } from '../terrain/cutfaces.js';
import {
  registerWaterBody,
  registerWaterfall,
  registerWakeSource,
} from '../water/water.js';
import { registerLocalLight } from '../lighting/environment.js';
import { registerFlora, registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import {
  registerVehicle,
  registerKite,
  getActiveWakeSources,
} from '../actors/vehicles.js';
import {
  buildIndianTownBuilding,
  buildGhatSteps,
  buildGatewayRed,
  buildMarketStall,
} from '../props/buildings.js';

const WEDGE_INDIA = 5;

function pbrMat(name, rx = 1, ry = 1, extra = {}) {
  const tex = getMaterialTextures(name);
  let map = tex.map;
  let normalMap = tex.normalMap;
  let roughnessMap = tex.roughnessMap;
  if (rx !== 1 || ry !== 1) {
    map = map.clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    normalMap = normalMap.clone();
    normalMap.repeat.set(rx, ry);
    normalMap.needsUpdate = true;
    roughnessMap = roughnessMap.clone();
    roughnessMap.repeat.set(rx, ry);
    roughnessMap.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    roughness: 0.55,
    metalness: 0.04,
    ...extra,
  });
}

function makePointedArchPanel(w, h, archW, archH, depth, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(w * 0.5, 0);
  shape.lineTo(w * 0.5, h);
  shape.lineTo(-w * 0.5, h);
  shape.closePath();

  const hw = archW * 0.5;
  const springY = archH * 0.62;
  const hole = new THREE.Path();
  hole.moveTo(-hw, 0);
  hole.lineTo(-hw, springY);
  hole.quadraticCurveTo(-hw * 0.65, archH * 0.92, 0, archH);
  hole.quadraticCurveTo(hw * 0.65, archH * 0.92, hw, springY);
  hole.lineTo(hw, 0);
  hole.closePath();
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geom.translate(0, 0, -depth * 0.5);
  return new THREE.Mesh(geom, mat);
}

function buildTajMahal(wedgeGroup) {
  // Centered on marble plinth at r = 1795, phi = 0.0, y = 24.5 m
  // Total height from plinth base (y=24.5) to dome finial tip = 73.0 m!
  const center = polarToLocal(1795, 0.0);
  const plinthY = 24.5;

  const taj = new THREE.Group();
  taj.name = 'india_taj_mahal';
  taj.position.set(center.x, plinthY, center.z);
  // Face -r toward reflecting pool (+Z in local group = toward r=1460)
  taj.rotation.y = 0;

  const marblePlain = pbrMat('marble_white_inlay', 1, 1, { roughness: 0.24, metalness: 0.05 });
  const marbleInlay = pbrMat('marble_white_inlay', 4, 4, { roughness: 0.2, metalness: 0.06 });
  const darkVault = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdfb23e, roughness: 0.22, metalness: 0.88 });
  const redSand = pbrMat('rock_red_canyon', 4, 3, { roughness: 0.82 });

  // Lower red sandstone terrace skirt anchoring into y=20..24.5
  const subTerrace = new THREE.Mesh(new THREE.BoxGeometry(108, 6.0, 108), redSand);
  subTerrace.position.set(0, -3.5, 0);
  subTerrace.receiveShadow = true;
  taj.add(subTerrace);

  // Main square white marble plinth (95m x 95m x 5.2m -> top at +0.0..+0.4m local, extending down -5m)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(95, 5.4, 95), marblePlain);
  plinth.position.set(0, -2.5, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  taj.add(plinth);

  // Carved marble terrace balustrade around plinth perimeter
  for (const [px, pz, sx, sz] of [
    [0, 47.2, 95, 0.7],
    [0, -47.2, 95, 0.7],
    [-47.2, 0, 0.7, 95],
    [47.2, 0, 0.7, 95],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.1, sz), marbleInlay);
    rail.position.set(px, 0.7, pz);
    taj.add(rail);
  }
  // Approach stairs on front (+Z)
  for (let s = 0; s < 9; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(14, 0.55, 0.85), marblePlain);
    step.position.set(0, -4.6 + s * 0.55, 51.8 - s * 0.52);
    taj.add(step);
  }

  // Main chamfered octagonal tomb structure (57m wide, 30.5m roof parapet height)
  const bodyW = 57;
  const bodyH = 30.5;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(35.5, 35.5, bodyH, 8), marblePlain);
  core.rotation.y = Math.PI / 8;
  core.position.set(0, bodyH * 0.5, 0);
  core.castShadow = true;
  core.receiveShadow = true;
  taj.add(core);

  // 4 Monumental Pishtaq Iwans (front, back, left, right) with pointed arches + Pietra Dura floral inlay frames
  for (let face = 0; face < 4; face++) {
    const ang = (face * Math.PI) / 2;
    const fg = new THREE.Group();
    fg.rotation.y = ang;
    fg.position.set(Math.sin(ang) * 28.8, 0, Math.cos(ang) * 28.8);

    // Tall Pishtaq projecting portal frame (24m W x 34.5m H) with pointed arch opening
    const pishtaq = makePointedArchPanel(24.0, 34.5, 14.5, 26.5, 4.2, marbleInlay);
    pishtaq.castShadow = true;
    pishtaq.receiveShadow = true;
    fg.add(pishtaq);

    // Recessed dark vault backing behind the central pointed arch
    const vaultBack = new THREE.Mesh(new THREE.BoxGeometry(15.2, 26.0, 1.2), darkVault);
    vaultBack.position.set(0, 13.0, -2.5);
    fg.add(vaultBack);

    // Pietra Dura floral inlay spandrel & vertical calligraphy/floral border strips (high UV repeat close-up!)
    const inlayBorder = new THREE.Mesh(new THREE.BoxGeometry(24.4, 34.8, 0.45), marbleInlay);
    inlayBorder.position.set(0, 17.4, 2.05);
    // Use thin dado inlay panels beside arch
    const leftDado = new THREE.Mesh(new THREE.BoxGeometry(4.4, 26.0, 0.35), marbleInlay);
    leftDado.position.set(-9.6, 13.0, 2.15);
    fg.add(leftDado);
    const rightDado = new THREE.Mesh(new THREE.BoxGeometry(4.4, 26.0, 0.35), marbleInlay);
    rightDado.position.set(9.6, 13.0, 2.15);
    fg.add(rightDado);
    const topFrieze = new THREE.Mesh(new THREE.BoxGeometry(23.8, 5.2, 0.35), marbleInlay);
    topFrieze.position.set(0, 31.2, 2.15);
    fg.add(topFrieze);
    void inlayBorder;

    // Two-storey stacked flanking pointed niches
    for (const sx of [-17.5, 17.5]) {
      for (const sy of [1.0, 15.5]) {
        const niche = makePointedArchPanel(9.5, 13.5, 5.2, 10.5, 2.4, marblePlain);
        niche.position.set(sx, sy, -0.8);
        fg.add(niche);
        const back = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10.5, 0.8), darkVault);
        back.position.set(sx, sy + 5.2, -1.9);
        fg.add(back);
      }
    }

    // Miniature guldasta pinnacles at Pishtaq top corners
    for (const gx of [-11.8, 11.8]) {
      const gul = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 4.2, 8), marblePlain);
      gul.position.set(gx, 36.4, 1.4);
      fg.add(gul);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), goldMat);
      lotus.position.set(gx, 38.6, 1.4);
      fg.add(lotus);
    }

    taj.add(fg);
  }

  // High Cylindrical Drum (y = 30.5 .. 41.5 m)
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11.2, 11.5, 24), marbleInlay);
  drum.position.set(0, 36.2, 0);
  drum.castShadow = true;
  taj.add(drum);

  // Bulbous Onion Dome (LatheGeometry from y=41.5 to y=63.5 -> +9.5m finial = exact 73.0 m tip!)
  const domeProfile = [];
  const dSteps = 22;
  for (let i = 0; i <= dSteps; i++) {
    const u = i / dSteps;
    // Slight inward neck at base, swells to r=12.4m at u=0.32, curves smoothly to pointed tip at u=1.0
    let rad;
    if (u < 0.32) {
      const k = u / 0.32;
      rad = 10.6 + 2.0 * Math.sin(k * Math.PI * 0.5);
    } else {
      const k = (u - 0.32) / 0.68;
      rad = 12.6 * Math.cos(k * Math.PI * 0.5) * (1.0 - 0.18 * k) + (1 - k) * 0.4;
    }
    const y = u * 22.0;
    domeProfile.push(new THREE.Vector2(Math.max(0.02, rad), y));
  }
  const domeGeom = new THREE.LatheGeometry(domeProfile, 28);
  const domeMesh = new THREE.Mesh(domeGeom, marblePlain);
  domeMesh.position.set(0, 41.5, 0);
  domeMesh.castShadow = true;
  domeMesh.receiveShadow = true;
  taj.add(domeMesh);

  // Inverted lotus cap + tall gilded brass kalasha finial reaching y = 73.0 m
  const lotusCap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 12), marblePlain);
  lotusCap.rotation.x = Math.PI;
  lotusCap.position.set(0, 64.2, 0);
  taj.add(lotusCap);

  const finialShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 8.8, 10), goldMat);
  finialShaft.position.set(0, 68.6, 0);
  taj.add(finialShaft);
  for (const fy of [65.5, 67.4, 69.0]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.62 - (fy - 65) * 0.08, 10, 8), goldMat);
    orb.position.set(0, fy, 0);
    taj.add(orb);
  }

  // 4 Roof Chhatri Cupolas around central dome
  for (const sx of [-15.5, 15.5]) {
    for (const sz of [-15.5, 15.5]) {
      const ch = new THREE.Group();
      ch.position.set(sx, 30.5, sz);
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 5.2, 6), marblePlain);
        col.position.set(Math.cos(a) * 3.4, 2.6, Math.sin(a) * 3.4);
        ch.add(col);
      }
      const chEave = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.6, 8), marblePlain);
      chEave.position.set(0, 5.3, 0);
      ch.add(chEave);
      const chDome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 8), marblePlain);
      chDome.scale.set(1.0, 1.15, 1.0);
      chDome.position.set(0, 7.6, 0);
      ch.add(chDome);
      const chFin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.8, 6), goldMat);
      chFin.position.set(0, 12.2, 0);
      ch.add(chFin);
      taj.add(ch);
    }
  }

  // 4 Slender Octagonal Corner Minarets (42 m tall) at plinth corners
  for (const mx of [-42.5, 42.5]) {
    for (const mz of [-42.5, 42.5]) {
      const min = new THREE.Group();
      min.position.set(mx, 0, mz);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 3.0, 8), marblePlain);
      base.position.set(0, 1.5, 0);
      min.add(base);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.75, 32.5, 8), marbleInlay);
      shaft.position.set(0, 19.2, 0);
      shaft.castShadow = true;
      min.add(shaft);

      for (const by of [12.5, 22.8, 33.2]) {
        const balc = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.5, 0.85, 8), marblePlain);
        balc.position.set(0, by, 0);
        min.add(balc);
      }

      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), marblePlain);
        col.position.set(Math.cos(a) * 1.7, 37.1, Math.sin(a) * 1.7);
        min.add(col);
      }
      const mDome = new THREE.Mesh(new THREE.SphereGeometry(2.05, 10, 8), marblePlain);
      mDome.scale.set(1.0, 1.25, 1.0);
      mDome.position.set(0, 39.8, 0);
      min.add(mDome);

      const mFin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.9, 6), goldMat);
      mFin.position.set(0, 42.4, 0);
      min.add(mFin);

      taj.add(min);

      registerCollider({
        wedgeIdx: WEDGE_INDIA,
        type: 'cylinder',
        center: { x: center.x + mx, y: plinthY, z: center.z + mz },
        radius: 3.6,
        height: 44,
        tag: 'taj_minaret',
      });
    }
  }

  // Register colliders for Taj plinth & central mausoleum
  registerCollider({
    wedgeIdx: WEDGE_INDIA,
    type: 'box',
    min: { x: center.x - 48, y: plinthY - 5, z: center.z - 48 },
    max: { x: center.x + 48, y: plinthY + 35, z: center.z + 48 },
    tag: 'taj_mahal_body',
  });
  registerCollider({
    wedgeIdx: WEDGE_INDIA,
    type: 'cylinder',
    center: { x: center.x, y: plinthY + 30, z: center.z },
    radius: 14.5,
    height: 45,
    tag: 'taj_mahal_dome',
  });

  // Warm architectural lights inside front iwan & on dome
  const iwanLight = new THREE.PointLight(0xffcb82, 18, 65, 1.4);
  iwanLight.position.set(0, 18, 29);
  taj.add(iwanLight);
  registerLocalLight(WEDGE_INDIA, iwanLight, 450);

  wedgeGroup.add(taj);
}

function buildFlankingPavilion(wedgeGroup, r, phi, yaw, name) {
  const pos = polarToLocal(r, phi);
  const y = getRenderedMeshHeight(WEDGE_INDIA, pos.x, pos.z);
  const g = new THREE.Group();
  g.name = name;
  g.position.set(pos.x, y, pos.z);
  g.rotation.y = yaw;

  const redSand = pbrMat('rock_red_canyon', 3, 2, { roughness: 0.8 });
  const marble = pbrMat('marble_white_inlay', 2, 2, { roughness: 0.25 });
  const darkVault = new THREE.MeshStandardMaterial({ color: 0x241d19, roughness: 0.9 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 3.0, 42), redSand);
  plinth.position.set(0, 0.5, 0);
  plinth.receiveShadow = true;
  g.add(plinth);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 12.5, 36), redSand);
  wall.position.set(-1.0, 8.2, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Central pishtaq arch facing the Taj Mahal (+X local)
  const archFace = makePointedArchPanel(14.0, 15.5, 8.5, 12.0, 2.2, redSand);
  archFace.rotation.y = Math.PI / 2;
  archFace.position.set(7.4, 2.0, 0);
  g.add(archFace);

  const archBack = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12.0, 9.0), darkVault);
  archBack.position.set(6.4, 8.0, 0);
  g.add(archBack);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.85, 36.4), marble);
  trim.position.set(-1.0, 14.8, 0);
  g.add(trim);

  // 3 White marble onion domes along the roof
  for (let d = -1; d <= 1; d++) {
    const rad = d === 0 ? 4.8 : 3.2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 9), marble);
    dome.scale.set(1.0, 1.18, 1.0);
    dome.position.set(-1.0, 16.5 + (d === 0 ? 1.2 : 0.4), d * 10.5);
    dome.castShadow = true;
    g.add(dome);
  }

  registerCollider({
    wedgeIdx: WEDGE_INDIA,
    type: 'box',
    min: { x: pos.x - 18, y: y - 2, z: pos.z - 22 },
    max: { x: pos.x + 18, y: y + 22, z: pos.z + 22 },
    tag: name,
  });

  wedgeGroup.add(g);
}

function buildCharbaghAndPoolTrim(wedgeGroup) {
  const g = new THREE.Group();
  g.name = 'india_charbagh_trim';
  const marble = pbrMat('marble_white_inlay', 2, 1, { roughness: 0.25 });
  const redWalk = pbrMat('rock_red_canyon', 4, 16, { roughness: 0.85 });

  // Reflecting pool marble coping along r = 1460..1720, phi = ±0.011
  const poolLen = 264;
  const halfW = 11.5;
  const poolCenter = polarToLocal(1590, 0);
  const poolY = 19.9;

  for (const sx of [-halfW, halfW]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, poolLen), marble);
    curb.position.set(poolCenter.x + sx, poolY, poolCenter.z);
    curb.receiveShadow = true;
    g.add(curb);
  }
  for (const sz of [-poolLen * 0.5, poolLen * 0.5]) {
    const endCurb = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.2, 0.85, 0.95), marble);
    endCurb.position.set(poolCenter.x, poolY, poolCenter.z + sz);
    g.add(endCurb);
  }

  // Central marble lotus fountain platform in middle of reflecting pool
  const tank = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 16), marble);
  tank.position.set(poolCenter.x, 19.8, poolCenter.z);
  g.add(tank);
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 1.2, 12), marble);
  fountain.position.set(poolCenter.x, 20.6, poolCenter.z);
  g.add(fountain);

  // Red sandstone garden walkways framing the reflecting pool & cross axis
  for (const sx of [-16.5, 16.5]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.25, poolLen + 20), redWalk);
    walk.position.set(poolCenter.x + sx, 20.1, poolCenter.z);
    walk.receiveShadow = true;
    g.add(walk);
  }
  const crossWalk = new THREE.Mesh(new THREE.BoxGeometry(310, 0.25, 9.0), redWalk);
  crossWalk.position.set(poolCenter.x, 20.1, poolCenter.z);
  crossWalk.receiveShadow = true;
  g.add(crossWalk);

  // Marigold garland beds & festival arches along the garden promenade
  const marigoldOrange = new THREE.MeshStandardMaterial({ color: 0xf58216, roughness: 0.72 });
  const marigoldGold = new THREE.MeshStandardMaterial({ color: 0xf7b91e, roughness: 0.72 });
  const flowerGeom = new THREE.DodecahedronGeometry(0.32, 0);

  for (let r = 1465; r <= 1715; r += 25) {
    for (const side of [-1, 1]) {
      const fx = side * 20.5;
      const fz = -r;
      // Low marigold border hedge cluster
      for (let k = 0; k < 3; k++) {
        const fl = new THREE.Mesh(flowerGeom, (k + r) % 2 === 0 ? marigoldOrange : marigoldGold);
        fl.position.set(fx, 20.32, fz + (k - 1) * 1.4);
        fl.scale.set(1.3, 0.85, 1.3);
        g.add(fl);
      }
    }
  }

  // Hanging marigold garlands across the red sandstone gateway arch (r=1420, phi=0)
  const gwPos = polarToLocal(1420, 0);
  const gwY = getRenderedMeshHeight(WEDGE_INDIA, gwPos.x, gwPos.z);
  for (let a = -5; a <= 5; a++) {
    const u = a / 5;
    const gx = gwPos.x + u * 4.6;
    const gy = gwY + 9.8 - (1 - u * u) * 1.6;
    const bead = new THREE.Mesh(flowerGeom, a % 2 === 0 ? marigoldOrange : marigoldGold);
    bead.position.set(gx, gy, gwPos.z - 5.7);
    bead.scale.set(0.95, 1.35, 0.95);
    g.add(bead);
  }

  wedgeGroup.add(g);
}

function buildStepwellSecret(wedgeGroup) {
  // MUST register BOTH terrain cutout AND cut-face alcove at CW face (phi=+pi/8, r=1220)
  registerTerrainCutout({
    wedgeIdx: WEDGE_INDIA,
    rCenter: 1220,
    phiCenter: Math.PI / 8,
    halfWidth: 22,
    halfLength: 26,
    floorY: -55,
    openSurface: true,
  });

  registerCutFaceAlcove({
    wedgeIdx: WEDGE_INDIA,
    face: 'cw',
    rCenter: 1220,
    yCenter: -20,
    width: 42,
    height: 64,
    depth: 24,
  });

  const phi = WEDGE_HALF_ANGLE;
  const facePt = polarToLocal(1220, phi);
  const outX = Math.cos(phi);
  const outZ = Math.sin(phi);

  const sw = new THREE.Group();
  sw.name = 'india_chand_baori_stepwell';
  // Center inside the 24 m deep cut-face chamber; local +Z points outward to gap, +X along +r
  const inset = 12.0;
  sw.position.set(facePt.x - outX * inset, 0, facePt.z - outZ * inset);
  sw.rotation.y = Math.atan2(outX, outZ);

  const sandMat = pbrMat('rock_sandstone', 3, 3, { roughness: 0.85 });
  const darkSand = pbrMat('rock_red_canyon', 2, 2, { roughness: 0.88 });

  const innerW = 38.0; // along X (radial r)
  const innerD = 21.0; // along Z (depth from back wall to cut plane)
  const topY = 18.2;
  const waterY = -44.0;
  const floorY = -51.5;

  // Back retaining wall & two side retaining walls (3-sided cut-in-half well!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(innerW + 2.0, topY - floorY, 1.8), darkSand);
  backWall.position.set(0, (topY + floorY) * 0.5, -innerD * 0.5 - 0.5);
  backWall.receiveShadow = true;
  sw.add(backWall);

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, topY - floorY, innerD + 1.0), darkSand);
    sideWall.position.set(sx * (innerW * 0.5 + 0.5), (topY + floorY) * 0.5, 0);
    sideWall.receiveShadow = true;
    sw.add(sideWall);
  }

  // Rim parapet & corner chhatri pavilions at ground surface (y = 18.2)
  const rimBack = new THREE.Mesh(new THREE.BoxGeometry(innerW + 4, 1.6, 2.8), sandMat);
  rimBack.position.set(0, topY + 0.6, -innerD * 0.5 - 1.2);
  sw.add(rimBack);
  for (const sx of [-1, 1]) {
    const rimSide = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, innerD + 3), sandMat);
    rimSide.position.set(sx * (innerW * 0.5 + 1.2), topY + 0.6, -0.5);
    sw.add(rimSide);
    // Corner pavilion cupola
    const pav = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 3.8, 8), sandMat);
    pav.position.set(sx * (innerW * 0.5 - 1.0), topY + 2.0, -innerD * 0.5 + 1.0);
    sw.add(pav);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 7), sandMat);
    dome.position.set(sx * (innerW * 0.5 - 1.0), topY + 4.4, -innerD * 0.5 + 1.0);
    sw.add(dome);
  }

  // Symmetrical Chand Baori zig-zag staircases descending 8 tiers from y = +16 down to y = -44 m!
  const tiers = 8;
  const tierH = (16.0 - waterY) / tiers; // 7.5 m per tier
  const bayCount = 3; // 3 symmetrical double zig-zag triangles along the back wall!
  const bayW = (innerW - 4.0) / bayCount;

  for (let t = 0; t < tiers; t++) {
    const yTop = 16.0 - t * tierH;
    const yBot = yTop - tierH;
    const zOffset = -innerD * 0.5 + 1.8 + t * 1.15;

    // Horizontal stone landing gallery at top of tier
    const landing = new THREE.Mesh(new THREE.BoxGeometry(innerW - 1.0, 0.75, 1.6), sandMat);
    landing.position.set(0, yTop, zOffset - 0.5);
    landing.castShadow = true;
    landing.receiveShadow = true;
    sw.add(landing);

    // Symmetrical zig-zag descending flights across the back & side walls
    for (let b = 0; b < bayCount; b++) {
      const bxCenter = -((bayCount - 1) * 0.5) * bayW + b * bayW;
      for (const dir of [-1, 1]) {
        const stepsInFlight = 8;
        for (let s = 0; s < stepsInFlight; s++) {
          const frac = (s + 0.5) / stepsInFlight;
          const sy = yTop - frac * tierH;
          const sx = bxCenter + dir * (0.5 - frac) * (bayW * 0.44);
          const tread = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.16, 0.48, 1.35), sandMat);
          tread.position.set(sx, sy, zOffset + 0.35);
          tread.castShadow = true;
          tread.receiveShadow = true;
          sw.add(tread);
        }
      }
    }

    // Side wall zig-zag flights descending inward along Z
    for (const side of [-1, 1]) {
      const stepsSide = 7;
      for (let s = 0; s < stepsSide; s++) {
        const frac = (s + 0.5) / stepsSide;
        const sy = yTop - frac * tierH;
        const sz = -innerD * 0.35 + ((t % 2 === 0 ? frac : 1 - frac) * innerD * 0.55);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.48, 1.35), sandMat);
        tread.position.set(side * (innerW * 0.5 - 1.4 - t * 0.65), sy, sz);
        tread.receiveShadow = true;
        sw.add(tread);
      }
    }

    void yBot;
  }

  // Emerald-green water pool at bottom of stepwell (y = -44 m)
  const poolGeo = new THREE.PlaneGeometry(innerW, innerD, 12, 8);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x15785c,
    emissive: 0x0a3b2c,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.9,
  });
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.position.set(0, waterY, 0);
  sw.add(poolMesh);

  // Dark stone basin bottom beneath emerald water
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(innerW + 2, 1.5, innerD + 2), darkSand);
  basinFloor.position.set(0, floorY, 0);
  sw.add(basinFloor);

  // Warm lantern & emerald pool bounce lights inside the half-cut stepwell
  const stepLightTop = new THREE.PointLight(0xffb866, 22, 65, 1.4);
  stepLightTop.position.set(0, -6.0, 2.5);
  sw.add(stepLightTop);
  registerLocalLight(WEDGE_INDIA, stepLightTop, 420);

  const stepLightWater = new THREE.PointLight(0x42c89c, 16, 48, 1.4);
  stepLightWater.position.set(0, -36.0, 3.0);
  sw.add(stepLightWater);
  registerLocalLight(WEDGE_INDIA, stepLightWater, 400);

  wedgeGroup.add(sw);
}

export function buildIndia(wedgeGroup, _csm) {
  const rng = createPRNG(50505);

  // 1. Taj Mahal + Red Sandstone Mosque & Jawab + Red Gateway
  buildTajMahal(wedgeGroup);
  buildFlankingPavilion(wedgeGroup, 1795, -0.042, 0.0, 'india_taj_mosque');
  buildFlankingPavilion(wedgeGroup, 1795, +0.042, Math.PI, 'india_taj_jawab');

  const gwPos = polarToLocal(1420, 0.0);
  buildGatewayRed(WEDGE_INDIA, {
    x: gwPos.x,
    z: gwPos.z,
    yaw: 0.0,
  });

  // 2. Charbagh Gardens, Reflecting Pool, Cypress Avenues, Gardeners & Sari Visitors
  registerWaterBody(WEDGE_INDIA, {
    id: 'taj_reflecting_pool',
    type: 'pool',
    rMin: 1458,
    rMax: 1722,
    phiMin: -0.011,
    phiMax: 0.011,
    yLevel: 19.6,
    colorShallow: 0x26756a,
    colorDeep: 0x11403b,
    turbidity: 0.1,
    waveAmp: 0.0,
  });
  buildCharbaghAndPoolTrim(wedgeGroup);

  // Cypress avenues along reflecting pool
  for (let r = 1472; r <= 1712; r += 20) {
    for (const side of [-1, 1]) {
      const p = polarToLocal(r, side * 0.0145);
      registerFlora(WEDGE_INDIA, 'cypress', p.x, p.z, 0.92 + (r % 3) * 0.08, r * 0.3);
    }
  }
  // Outer garden perimeter trees
  for (let r = 1445; r <= 1845; r += 38) {
    for (const phi of [-0.105, -0.085, 0.085, 0.105]) {
      const p = polarToLocal(r, phi);
      registerFlora(WEDGE_INDIA, r % 2 === 0 ? 'date_palm' : 'rainforest_broadleaf', p.x, p.z, 0.85, rng() * Math.PI * 2);
    }
  }
  registerGrassZone(WEDGE_INDIA, 'lush', 1420, 1860, -0.12, 0.12, 0.92);

  // Gardeners & Visitors in colourful saris in Taj Mahal gardens
  for (let i = 0; i < 12; i++) {
    const r = 1480 + (i % 6) * 40;
    const phi = (i < 6 ? -1 : 1) * (0.025 + (i % 3) * 0.022);
    const p = polarToLocal(r, phi);
    registerHuman(WEDGE_INDIA, {
      variant: i % 3 === 0 ? 'default' : 'sari',
      activity: i % 3 === 0 ? 'farm_bend' : 'stand_chat',
      x: p.x,
      z: p.z,
      baseYaw: rng() * Math.PI * 2,
    });
  }
  // Strolling visitors along reflecting pool walkways
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const phase = i * 0.42;
    registerHuman(WEDGE_INDIA, {
      variant: i % 4 === 0 ? 'tourist' : 'sari',
      activity: 'walk',
      speed: 0.95,
      phase,
      pathFn: (t) => {
        const u = ((t * 0.018 + i / 16) % 1.0);
        const ping = u < 0.5 ? u * 2 : (1 - u) * 2;
        const r = 1475 + ping * 235;
        const p = polarToLocal(r, side * 0.0108);
        return { x: p.x, z: p.z };
      },
    });
  }

  // 3. Yamuna River (r = 1945..2200), Rim Waterfall, Ghat Steps & Wooden Boats
  registerWaterBody(WEDGE_INDIA, {
    id: 'yamuna_river',
    type: 'river',
    rMin: 1930,
    rMax: 2200,
    phiMin: -WEDGE_HALF_ANGLE,
    phiMax: WEDGE_HALF_ANGLE,
    yLevel: 0.0,
    colorShallow: 0x4b7466,
    colorDeep: 0x1a3833,
    turbidity: 0.42,
    waveAmp: 0.14,
    flowDir: { x: 1, z: 0 },
  });

  registerWaterfall(WEDGE_INDIA, {
    r: 2200,
    phi: 0.06,
    topY: 0.0,
    bottomY: -240,
    width: 68,
    directionPhi: 0.06,
    arcOut: 22,
    mistDensity: 1.0,
  });

  // Riverside Ghat steps with laundry being washed
  for (const gPhi of [-0.18, 0.16]) {
    const gp = polarToLocal(1938, gPhi);
    buildGhatSteps(WEDGE_INDIA, {
      x: gp.x,
      z: gp.z,
      y: 6.2,
      yaw: -gPhi + Math.PI,
      width: 24,
      steps: 12,
    });
    for (let w = 0; w < 5; w++) {
      const wp = polarToLocal(1950, gPhi + (w - 2) * 0.0028);
      registerHuman(WEDGE_INDIA, {
        variant: 'sari',
        activity: 'wash_laundry',
        x: wp.x,
        z: wp.z,
        y: 0.15,
        baseYaw: -gPhi + Math.PI,
      });
    }
  }

  // Wooden boats gliding along Yamuna River
  for (let b = 0; b < 4; b++) {
    const rLane = 2040 + b * 32;
    const phase = b * 1.5;
    registerVehicle(WEDGE_INDIA, {
      type: 'wooden_boat',
      phase,
      pathFn: (t) => {
        const phi = 0.28 * Math.sin(t * 0.08 + phase);
        const p = polarToLocal(rLane, phi);
        return { x: p.x, z: p.z };
      },
    });
  }
  registerWakeSource(WEDGE_INDIA, (t) =>
    getActiveWakeSources(WEDGE_INDIA, t).map((s) => ({
      x: s.x,
      z: s.z,
      vx: s.vx,
      vz: s.vz,
      radius: s.radius,
      intensity: s.strength ?? 0.65,
    }))
  );

  // 4. Market Town (r = 800..1360, phi = -0.32..+0.28)
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf48c1c, roughness: 0.72 });
  const garlandGroup = new THREE.Group();
  garlandGroup.name = 'india_bazaar_garlands';
  const garlandRingGeom = new THREE.TorusGeometry(0.45, 0.12, 5, 10, Math.PI);

  const townRadii = [880, 965, 1050, 1140, 1235, 1320];
  const townPhis = [-0.26, -0.17, -0.08, 0.02, 0.11, 0.20];
  let bSeed = 10;

  for (let ir = 0; ir < townRadii.length; ir++) {
    for (let ip = 0; ip < townPhis.length; ip++) {
      bSeed++;
      const r = townRadii[ir];
      const phi = townPhis[ip];
      // Leave clean central market avenue at phi ~ -0.02..+0.03 and keep clear of stepwell cutout (r=1220, phi~pi/8)
      if (Math.abs(phi) < 0.028 && r > 1200) continue;
      if (r > 1160 && phi > 0.25) continue;

      const p = polarToLocal(r, phi);
      const yaw = (ip % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5) - phi;
      buildIndianTownBuilding(WEDGE_INDIA, {
        x: p.x,
        z: p.z,
        yaw,
        floors: 2 + (bSeed % 2),
        seed: bSeed,
        awningColor: [0xd83b28, 0x1e78b4, 0xe89b1c, 0x228858][bSeed % 4],
      });

      // Monkeys perched on town parapet roofs & walls!
      if ((ir + ip) % 3 === 0) {
        const gy = getRenderedMeshHeight(WEDGE_INDIA, p.x, p.z);
        const floors = 2 + (bSeed % 2);
        registerAnimal(WEDGE_INDIA, {
          species: 'monkey',
          x: p.x + 1.8,
          y: gy + floors * 3.1 + 0.65,
          z: p.z + 1.2,
          scale: 1.15,
          speed: 0.4,
          baseYaw: rng() * Math.PI * 2,
        });
      }

      // Market stalls & chai stalls along bazaar rows
      if (ip % 2 === 0 && ir < 5) {
        const sp = polarToLocal(r + 12, phi + 0.018);
        buildMarketStall(WEDGE_INDIA, {
          x: sp.x,
          z: sp.z,
          yaw: -phi,
          style: 'india',
          color: [0xe84828, 0xf2a618, 0x1c78a8, 0x9c287c][(ir + ip) % 4],
          seed: bSeed,
        });
      }

      // Overhead marigold festival garlands strung across street
      if (ir % 2 === 1 && ip < townPhis.length - 1) {
        const gp = polarToLocal(r, phi + 0.045);
        const gy = getRenderedMeshHeight(WEDGE_INDIA, gp.x, gp.z);
        const gar = new THREE.Mesh(garlandRingGeom, marigoldMat);
        gar.position.set(gp.x, gy + 5.6, gp.z);
        gar.rotation.set(Math.PI, -phi, 0);
        gar.scale.set(4.5, 1.8, 1.0);
        garlandGroup.add(gar);
      }
    }
  }
  wedgeGroup.add(garlandGroup);

  // Auto-rickshaws driving closed street loops in the market town
  const rickshawLoops = [
    { rC: 1005, phiC: -0.06, radR: 62, radPhi: 0.065, speed: 0.14 },
    { rC: 1185, phiC: -0.14, radR: 55, radPhi: 0.055, speed: -0.12 },
    { rC: 1090, phiC: 0.11, radR: 60, radPhi: 0.055, speed: 0.13 },
    { rC: 1275, phiC: 0.05, radR: 48, radPhi: 0.05, speed: -0.15 },
    { rC: 920, phiC: 0.03, radR: 52, radPhi: 0.06, speed: 0.14 },
  ];
  for (let i = 0; i < rickshawLoops.length; i++) {
    const lp = rickshawLoops[i];
    registerVehicle(WEDGE_INDIA, {
      type: 'auto_rickshaw',
      phase: i * 1.3,
      pathFn: (t) => {
        const a = t * lp.speed + i * 1.3;
        const r = lp.rC + Math.cos(a) * lp.radR;
        const phi = lp.phiC + Math.sin(a) * lp.radPhi;
        const p = polarToLocal(r, phi);
        return { x: p.x, z: p.z };
      },
    });
  }

  // Indian cows in the bazaar streets
  const cowSpots = [
    [930, -0.04],
    [1015, 0.06],
    [1105, -0.12],
    [1190, 0.02],
    [1260, -0.06],
    [1040, -0.21],
    [1160, 0.14],
  ];
  for (let i = 0; i < cowSpots.length; i++) {
    const [cr, cphi] = cowSpots[i];
    const cp = polarToLocal(cr, cphi);
    registerAnimal(WEDGE_INDIA, {
      species: 'cow_indian',
      speed: 0.25,
      phase: i * 1.1,
      pathFn: (t) => {
        const a = t * 0.08 + i * 1.1;
        const r = cr + Math.sin(a) * 3.5;
        const phi = cphi + Math.cos(a) * 0.003;
        const p = polarToLocal(r, phi);
        return { x: p.x, z: p.z };
      },
    });
    void cp;
  }

  // Bustling market street pedestrians (sari & default)
  for (let i = 0; i < 36; i++) {
    const rBase = 875 + (i % 6) * 82;
    const phiBase = -0.24 + ((i * 7) % 11) * 0.046;
    if (i % 3 === 0) {
      const p = polarToLocal(rBase, phiBase);
      registerHuman(WEDGE_INDIA, {
        variant: i % 2 === 0 ? 'sari' : 'default',
        activity: 'stand_chat',
        x: p.x,
        z: p.z,
        baseYaw: rng() * Math.PI * 2,
      });
    } else {
      registerHuman(WEDGE_INDIA, {
        variant: i % 2 === 0 ? 'sari' : 'default',
        activity: 'walk',
        speed: 0.9,
        phase: i * 0.5,
        pathFn: (t) => {
          const a = t * 0.22 + i * 0.8;
          const r = rBase + Math.sin(a) * 14;
          const phi = phiBase + Math.cos(a) * 0.012;
          return polarToLocal(r, phi);
        },
      });
    }
  }

  // 5. Bright Paper Kites Drifting Overhead above Town & Taj Gardens
  const kiteColors = [0xe83848, 0xf2b718, 0x2288d8, 0x28a858, 0xd838a8, 0xf26418];
  for (let k = 0; k < 18; k++) {
    const kr = 1020 + (k % 6) * 115;
    const kphi = -0.22 + (Math.floor(k / 6) - 1) * 0.14 + (k % 3 - 1) * 0.04;
    const center = polarToLocal(kr, kphi);
    registerKite(WEDGE_INDIA, {
      color: kiteColors[k % kiteColors.length],
      phase: k * 0.7,
      scale: 1.45 + (k % 3) * 0.35,
      pathFn: (t) => {
        const swayX = Math.sin(t * 0.75 + k * 1.1) * 9.0;
        const swayZ = Math.cos(t * 0.62 + k * 0.9) * 7.0;
        const x = center.x + swayX;
        const z = center.z + swayZ;
        const gy = getRenderedMeshHeight(WEDGE_INDIA, x, z);
        return {
          x,
          z,
          y: gy + 36 + Math.sin(t * 1.15 + k) * 5.5,
          yaw: Math.sin(t * 0.5 + k) * 0.4,
        };
      },
    });
  }

  // Countryside flora & grass toward inner wedge tip (r = 350..800)
  registerGrassZone(WEDGE_INDIA, 'lush', 320, 820, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE, 0.82);
  let ruralFlora = 0;
  let attempts = 0;
  while (ruralFlora < 700 && attempts < 2800) {
    attempts++;
    const r = 340 + rng() * 440;
    const phi = (-WEDGE_HALF_ANGLE + 0.01) + rng() * (WEDGE_HALF_ANGLE * 2 - 0.02);
    const { waterY } = evalCountryDetailAnalytical(WEDGE_INDIA, r, phi);
    if (waterY !== null) continue;
    const p = polarToLocal(r, phi);
    const sp = rng() < 0.45 ? 'date_palm' : rng() < 0.75 ? 'rainforest_broadleaf' : 'shrub';
    registerFlora(WEDGE_INDIA, sp, p.x, p.z, 0.75 + rng() * 0.55, rng() * Math.PI * 2);
    ruralFlora++;
  }

  // 6. Cut Face Buried Secret: Half-Cut Stepwell (phi = +pi/8, r = 1220, y = -40 m)
  buildStepwellSecret(wedgeGroup);
}
