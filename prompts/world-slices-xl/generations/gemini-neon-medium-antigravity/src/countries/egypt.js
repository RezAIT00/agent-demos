import * as THREE from 'three';
import {
  WEDGE_HALF_ANGLE,
  polarToLocal,
  registerCollider,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getMaterialTextures } from '../core/textures.js';
import { getRenderedMeshHeight, getWaterLevel } from '../terrain/heightfield.js';
import {
  registerWaterBody,
  registerWaterfall,
  registerWakeSource,
} from '../water/water.js';
import { getAtmosphereUniforms, registerLocalLight } from '../lighting/environment.js';
import { registerGrassZone } from '../foliage/foliage.js';
import { registerHuman } from '../actors/humans.js';
import { registerAnimal } from '../actors/animals.js';
import { registerVehicle, getActiveWakeSources } from '../actors/vehicles.js';
import {
  buildMudBrickHouse,
  buildMinaret,
  buildMarketStall,
} from '../props/buildings.js';
import {
  setCountryWedgeGroup,
  makeClosedLoopPath,
  scatterCrowd,
  scatterFloraBelt,
  registerLightsFromProps,
  createAlcoveRoom,
} from './countryHelpers.js';

const WEDGE_IDX = 1;

function nilePhi(r) {
  return 0.19 + 0.032 * Math.sin(r * 0.0042) + 0.015 * Math.cos(r * 0.009);
}

function _buildSteppedPyramid(name, r, phi, baseW, height, opts = {}) {
  const { x, z } = polarToLocal(r, phi);
  const gy = getRenderedMeshHeight(WEDGE_IDX, x, z);
  const g = new THREE.Group();
  g.name = name;

  const limeTex = getMaterialTextures('rock_limestone');
  const limeMat = new THREE.MeshStandardMaterial({
    map: limeTex.map,
    normalMap: limeTex.normalMap,
    roughnessMap: limeTex.roughnessMap,
    roughness: 0.84,
    metalness: 0.02,
  });
  const smoothCapMat = new THREE.MeshStandardMaterial({
    color: 0xf0e8d4,
    roughness: 0.42,
    metalness: 0.04,
  });
  const graniteTex = getMaterialTextures('rock_granite');
  const graniteMat = new THREE.MeshStandardMaterial({
    map: graniteTex.map,
    normalMap: graniteTex.normalMap,
    color: 0xc2927c,
    roughness: 0.8,
  });

  // Foundation apron so pyramid sits flush on plateau slope
  const apron = new THREE.Mesh(new THREE.BoxGeometry(baseW + 6, 8.0, baseW + 6), limeMat);
  apron.position.y = -3.8;
  apron.receiveShadow = true;
  g.add(apron);

  const courses = opts.courses ?? 18;
  const smoothTopFrac = opts.smoothTopFrac ?? 0.0;
  const graniteBaseFrac = opts.graniteBaseFrac ?? 0.0;

  // Stepped limestone courses (real 51.8° slope profile)
  const stepCutoff = smoothTopFrac > 0 ? 1.0 - smoothTopFrac : 1.0;
  for (let c = 0; c < courses; c++) {
    const t0 = c / courses;
    if (t0 >= stepCutoff) break;
    const t1 = Math.min(stepCutoff, (c + 1) / courses);
    const tMid = 0.5 * (t0 + t1);
    const w = baseW * (1 - tMid);
    const hCourse = (t1 - t0) * height;
    const yMid = tMid * height;
    const mat = t0 < graniteBaseFrac ? graniteMat : limeMat;
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, hCourse + 0.15, w), mat);
    block.position.y = yMid;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);
  }

  // Smooth white Tura limestone apex cap (Khafre!) or golden pyramidion
  if (smoothTopFrac > 0) {
    const capH = height * smoothTopFrac;
    const capBase = baseW * smoothTopFrac;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(capBase * Math.SQRT1_2, capH, 4),
      smoothCapMat
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.y = height * (1 - smoothTopFrac) + capH * 0.5;
    cap.castShadow = true;
    cap.receiveShadow = true;
    g.add(cap);
  } else {
    const capH = Math.max(2.2, height * 0.055);
    const capBase = baseW * 0.055;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(capBase * Math.SQRT1_2, capH, 4),
      limeMat
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.y = height - capH * 0.5;
    g.add(cap);
  }

  g.position.set(x, gy, z);
  registerCollider({
    wedgeIdx: WEDGE_IDX,
    type: 'box',
    min: { x: x - baseW * 0.5, y: gy - 2, z: z - baseW * 0.5 },
    max: { x: x + baseW * 0.5, y: gy + height, z: z + baseW * 0.5 },
    tag: name,
  });

  return { group: g, pos: { x, y: gy, z } };
}

function _buildCauseway(wedgeGroup, startR, startPhi, endR, endPhi, width = 8.5) {
  const p0 = polarToLocal(startR, startPhi);
  const p1 = polarToLocal(endR, endPhi);
  const y0 = getRenderedMeshHeight(WEDGE_IDX, p0.x, p0.z);
  const y1 = getRenderedMeshHeight(WEDGE_IDX, p1.x, p1.z);

  const limeTex = getMaterialTextures('rock_limestone');
  const stoneMat = new THREE.MeshStandardMaterial({
    map: limeTex.map,
    normalMap: limeTex.normalMap,
    roughness: 0.85,
  });

  const dx = p1.x - p0.x;
  const dy = y1 - y0;
  const dz = p1.z - p0.z;
  const lenHoriz = Math.hypot(dx, dz);
  const len3D = Math.hypot(lenHoriz, dy);
  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, lenHoriz);

  const cw = new THREE.Group();
  cw.name = 'egypt_causeway';
  cw.position.set(0.5 * (p0.x + p1.x), 0.5 * (y0 + y1), 0.5 * (p0.z + p1.z));
  cw.rotation.order = 'YXZ';
  cw.rotation.set(pitch, yaw, 0);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 3.2, len3D), stoneMat);
  deck.position.y = -0.8;
  deck.castShadow = true;
  deck.receiveShadow = true;
  cw.add(deck);

  for (const sx of [-width * 0.45, width * 0.45]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, len3D), stoneMat);
    wall.position.set(sx, 1.35, 0);
    wall.castShadow = true;
    cw.add(wall);
  }
  wedgeGroup.add(cw);
}

function _buildGreatSphinx(wedgeGroup) {
  // Great Sphinx at (r=1660, phi=+0.06), 73 m long, 20 m tall, facing East (+X / toward Nile)
  const r = 1660;
  const phi = 0.06;
  const { x, z } = polarToLocal(r, phi);
  const gy = getRenderedMeshHeight(WEDGE_IDX, x, z);

  const g = new THREE.Group();
  g.name = 'egypt_great_sphinx';

  const limeTex = getMaterialTextures('rock_limestone');
  const stoneMat = new THREE.MeshStandardMaterial({
    map: limeTex.map,
    normalMap: limeTex.normalMap,
    roughnessMap: limeTex.roughnessMap,
    color: 0xe6d4ae,
    roughness: 0.86,
  });
  const nemesMat = new THREE.MeshStandardMaterial({
    map: limeTex.map,
    color: 0xdec89c,
    roughness: 0.8,
  });

  // Foundation trench / plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 4.5, 75), stoneMat);
  plinth.position.set(0, -1.8, 0);
  plinth.receiveShadow = true;
  g.add(plinth);

  // Sculpted lion body with layered sedimentary masonry ribs (total ~73 m L)
  for (let i = 0; i < 6; i++) {
    const w = 13.5 - i * 0.65;
    const h = 2.0;
    const l = 48.0 - i * 2.2;
    const layer = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), stoneMat);
    layer.position.set(0, 1.0 + i * 1.9, -4.5);
    layer.castShadow = true;
    layer.receiveShadow = true;
    g.add(layer);
  }
  const backRidge = new THREE.Mesh(new THREE.SphereGeometry(6.2, 12, 8), stoneMat);
  backRidge.scale.set(0.95, 0.65, 3.6);
  backRidge.position.set(0, 11.2, -5.5);
  backRidge.castShadow = true;
  g.add(backRidge);

  // Haunches & curled tail
  for (const sx of [-5.2, 5.2]) {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(4.4, 10, 7), stoneMat);
    haunch.scale.set(0.75, 1.0, 1.7);
    haunch.position.set(sx, 5.0, -21.0);
    g.add(haunch);
  }

  // Outstretched giant front paws (reaching to +36 m front)
  for (const sx of [-4.6, 4.6]) {
    const pawArm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 26.0), stoneMat);
    pawArm.position.set(sx, 1.6, 22.0);
    pawArm.castShadow = true;
    g.add(pawArm);

    const pawTip = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), stoneMat);
    pawTip.scale.set(1.0, 0.72, 1.35);
    pawTip.position.set(sx, 1.5, 34.8);
    g.add(pawTip);
  }

  // Dream Stele tablet between front paws
  const stele = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 0.8), nemesMat);
  stele.position.set(0, 2.2, 26.0);
  g.add(stele);

  // Royal chest, neck & head + Nemes headdress (top at ~20 m)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 9.5, 10), stoneMat);
  chest.position.set(0, 10.5, 13.5);
  chest.castShadow = true;
  g.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 10), nemesMat);
  head.scale.set(0.9, 1.15, 1.05);
  head.position.set(0, 16.5, 15.2);
  head.castShadow = true;
  g.add(head);

  // Flared Nemes headdress wings & uraeus brow
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.2, 3.8), nemesMat);
    wing.rotation.z = -sx * 0.25;
    wing.position.set(sx * 3.8, 15.2, 13.8);
    wing.castShadow = true;
    g.add(wing);
  }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 2.2, 10), nemesMat);
  crown.position.set(0, 18.8, 14.5);
  g.add(crown);

  g.position.set(x, gy, z);
  g.rotation.y = Math.PI * 0.44; // Facing East toward Nile
  wedgeGroup.add(g);

  registerCollider({
    wedgeIdx: WEDGE_IDX,
    type: 'box',
    min: { x: x - 38, y: gy - 2, z: z - 14 },
    max: { x: x + 38, y: gy + 21, z: z + 14 },
    tag: 'egypt_sphinx',
  });
}

function _buildHieroglyphTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm sandstone plaster background
  ctx.fillStyle = '#c89e64';
  ctx.fillRect(0, 0, 512, 512);

  const rng = createPRNG(2088);
  // Subtle stone block joints & weathered patina
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(120,82,42,0.08)' : 'rgba(245,215,165,0.08)';
    ctx.fillRect(rng() * 512, rng() * 512, 8 + rng() * 24, 4 + rng() * 14);
  }

  // Painted Egyptian frieze registers (bands)
  const registerY = [56, 176, 296, 416];
  const colors = ['#9e2a1e', '#1d4d6e', '#266844', '#2b2118', '#c48f22'];

  for (let r = 0; r < registerY.length; r++) {
    const ry = registerY[r];
    ctx.fillStyle = '#8b2418';
    ctx.fillRect(0, ry - 44, 512, 4);
    ctx.fillStyle = '#1b4764';
    ctx.fillRect(0, ry + 44, 512, 4);

    // Repeating hieroglyphic glyphs & cartouches
    for (let col = 0; col < 10; col++) {
      const gx = 28 + col * 48;
      const gType = (r * 7 + col) % 6;
      ctx.strokeStyle = colors[(col + r) % colors.length];
      ctx.fillStyle = colors[(col + r) % colors.length];
      ctx.lineWidth = 3;

      if (gType === 0) {
        // Ankh
        ctx.beginPath();
        ctx.arc(gx, ry - 14, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, ry - 6);
        ctx.lineTo(gx, ry + 20);
        ctx.moveTo(gx - 10, ry + 2);
        ctx.lineTo(gx + 10, ry + 2);
        ctx.stroke();
      } else if (gType === 1) {
        // Eye of Horus
        ctx.beginPath();
        ctx.ellipse(gx, ry, 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(gx + 3, ry + 7);
        ctx.lineTo(gx + 10, ry + 20);
        ctx.stroke();
      } else if (gType === 2) {
        // Royal Cartouche oval
        ctx.strokeStyle = '#c89220';
        ctx.beginPath();
        ctx.roundRect(gx - 10, ry - 26, 20, 52, 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx, ry - 10, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(gx - 5, ry + 4, 10, 12);
      } else if (gType === 3) {
        // Scarab / Sun disc
        ctx.fillStyle = '#b42b1c';
        ctx.beginPath();
        ctx.arc(gx, ry - 12, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(gx, ry + 10, 10, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (gType === 4) {
        // Lotus / Reed
        ctx.beginPath();
        ctx.moveTo(gx, ry + 22);
        ctx.lineTo(gx, ry - 12);
        ctx.lineTo(gx - 10, ry - 22);
        ctx.moveTo(gx, ry - 12);
        ctx.lineTo(gx + 10, ry - 22);
        ctx.stroke();
      } else {
        // Stepped Pyramid / Falcon glyph
        ctx.beginPath();
        ctx.moveTo(gx - 14, ry + 18);
        ctx.lineTo(gx, ry - 16);
        ctx.lineTo(gx + 14, ry + 18);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function _buildPaintedTombAlcove(wedgeGroup) {
  const hieroTex = _buildHieroglyphTexture();
  const wallMat = new THREE.MeshStandardMaterial({
    map: hieroTex,
    roughness: 0.72,
    metalness: 0.05,
  });

  const room = createAlcoveRoom(WEDGE_IDX, 'cw', 1560, -65, 24, 15, 16, wallMat, {
    lightColor: 0xffa63a,
    lightIntensity: 32,
    lightDistance: 62,
    wedgeGroup,
  });

  const sandstoneTex = getMaterialTextures('rock_sandstone');
  const stoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex.map,
    normalMap: sandstoneTex.normalMap,
    roughness: 0.8,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc83c,
    emissive: 0x3b2604,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.94,
  });
  const lapisMat = new THREE.MeshStandardMaterial({
    color: 0x164488,
    roughness: 0.25,
    metalness: 0.35,
  });

  // Stepped limestone dais in center of tomb chamber
  const dais = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 5.4), stoneMat);
  dais.position.set(0, room.floorY + 0.45, -room.innerDepth * 0.52);
  room.group.add(dais);

  // Ornate Gold-trimmed Sarcophagus!
  const sarcGroup = new THREE.Group();
  sarcGroup.position.set(0, room.floorY + 0.9, -room.innerDepth * 0.52);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.85, 2.45), stoneMat);
  chest.position.y = 0.92;
  chest.castShadow = true;
  sarcGroup.add(chest);

  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.32, 2.55), goldMat);
  goldTrim.position.y = 1.78;
  sarcGroup.add(goldTrim);

  // Gilded effigy lid + Pharaoh mask
  const lid = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.52, 2.3), goldMat);
  lid.position.y = 2.1;
  sarcGroup.add(lid);
  const lapisInlay = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.56, 0.55), lapisMat);
  lapisInlay.position.y = 2.12;
  sarcGroup.add(lapisInlay);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), goldMat);
  mask.scale.set(1.2, 0.65, 0.95);
  mask.position.set(-1.6, 2.45, 0);
  sarcGroup.add(mask);
  room.group.add(sarcGroup);

  // Treasure chests, golden amphorae & glint-of-gold offerings!
  for (const sx of [-6.8, -5.2, 5.4, 7.0]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.1), goldMat);
    box.position.set(sx, room.floorY + 0.55, -room.innerDepth * 0.62);
    box.rotation.y = sx * 0.15;
    room.group.add(box);

    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.4, 10), goldMat);
    vessel.position.set(sx * 0.85, room.floorY + 0.7, -room.innerDepth * 0.35);
    room.group.add(vessel);
  }

  // Flickering wall torches using shared atmosphere uTime (pure f(t))
  const atmo = getAtmosphereUniforms();
  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: atmo.uTime },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vY;
      void main() {
        vY = clamp(position.y + 0.5, 0.0, 1.0);
        vec3 p = position;
        p.x += sin(uTime * 12.0 + position.y * 6.0) * 0.08 * vY;
        p.z += cos(uTime * 9.5 + position.y * 5.0) * 0.08 * vY;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vY;
      void main() {
        vec3 col = mix(vec3(1.4, 0.42, 0.06), vec3(1.8, 1.35, 0.55), 1.0 - vY);
        gl_FragColor = vec4(col, 0.92 * (1.0 - vY * 0.65));
      }
    `,
  });

  for (const tx of [-7.5, 7.5]) {
    const sconce = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.08, 1.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2c1a, roughness: 0.7, metalness: 0.5 })
    );
    sconce.position.set(tx, 1.2, -room.innerDepth + 0.4);
    room.group.add(sconce);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 6), flameMat);
    flame.position.set(tx, 2.05, -room.innerDepth + 0.4);
    room.group.add(flame);

    const tLt = new THREE.PointLight(0xff8e2c, 18, 32, 1.6);
    tLt.position.set(tx, 2.2, -room.innerDepth + 1.2);
    room.group.add(tLt);
    registerLocalLight(WEDGE_IDX, tLt, 480);
  }
}

export function buildEgypt(wedgeGroup, _csm = null) {
  setCountryWedgeGroup(WEDGE_IDX, wedgeGroup);
  const rng = createPRNG(2042);

  // 1. Giza Plateau Monuments (Khufu, Khafre w/ smooth cap, Menkaure, 3 Queens' pyramids, Causeways, Sphinx)
  const khufu = _buildSteppedPyramid('pyramid_khufu', 1945, -0.165, 230, 139, { courses: 22 });
  wedgeGroup.add(khufu.group);

  const khafre = _buildSteppedPyramid('pyramid_khafre', 1705, -0.045, 215, 136, {
    courses: 20,
    smoothTopFrac: 0.27,
  });
  wedgeGroup.add(khafre.group);

  const menkaure = _buildSteppedPyramid('pyramid_menkaure', 1575, -0.155, 105, 61, {
    courses: 14,
    graniteBaseFrac: 0.22,
  });
  wedgeGroup.add(menkaure.group);

  for (let q = 0; q < 3; q++) {
    const qp = _buildSteppedPyramid(`pyramid_queen_${q}`, 1510, -0.19 + q * 0.032, 36, 23, {
      courses: 8,
    });
    wedgeGroup.add(qp.group);
  }

  _buildCauseway(wedgeGroup, 1945, -0.095, 1945, 0.04, 8.5);
  _buildCauseway(wedgeGroup, 1705, 0.018, 1685, 0.085, 7.5);
  _buildGreatSphinx(wedgeGroup);

  // Tourists riding camels & walking around Giza & Sphinx!
  for (let c = 0; c < 6; c++) {
    const basePhi = -0.01 + c * 0.016;
    const loop = makeClosedLoopPath(WEDGE_IDX, [
      { r: 1620, phi: basePhi - 0.02 },
      { r: 1685, phi: basePhi + 0.03 },
      { r: 1735, phi: basePhi - 0.01 },
      { r: 1660, phi: basePhi - 0.04 },
    ], 34 + c * 4, { phase: c * 5.2 });
    registerAnimal(WEDGE_IDX, {
      species: 'camel',
      hasRider: true,
      pathFn: loop,
      speed: 0.65,
      scale: 1.05,
    });
  }
  scatterCrowd(WEDGE_IDX, 1655, 0.045, 55, 28, {
    activity: 'mixed',
    variants: ['tourist', 'backpack'],
    walkRadius: 8,
  }, 2105);

  // 2. Nile River, Irrigation Canal & Rim Waterfall
  registerWaterBody(WEDGE_IDX, {
    id: 'egypt_nile',
    type: 'river',
    rMin: 420,
    rMax: 2200,
    pathFn: nilePhi,
    halfWidthFn: () => 50,
    yLevel: 0.0,
    flowDir: { x: 0.19, z: -1 },
    colorShallow: 0x2a8272,
    colorDeep: 0x0e3d38,
    turbidity: 0.34,
  });

  registerWaterBody(WEDGE_IDX, {
    id: 'egypt_canal',
    type: 'canal',
    rMin: 1265,
    rMax: 1715,
    phiMin: 0.11,
    phiMax: 0.132,
    yLevel: 0.0,
    waveAmp: 0.04,
    colorShallow: 0x357a62,
    colorDeep: 0x164234,
    turbidity: 0.42,
  });

  const nileRimPhi = nilePhi(2200);
  registerWaterfall(WEDGE_IDX, {
    r: 2200,
    phi: nileRimPhi,
    topY: 0.0,
    bottomY: -360,
    width: 50,
    directionPhi: nileRimPhi,
    arcOut: 24,
    mistDensity: 1.25,
  });

  // White-sailed Feluccas (10 m with ropes & patched sail) + V-wakes
  for (let f = 0; f < 4; f++) {
    const rStart = 720 + f * 320;
    const rEnd = Math.min(2060, rStart + 420);
    const phiOff = (f % 2 === 0 ? -0.008 : 0.008);
    const felPath = makeClosedLoopPath(WEDGE_IDX, [
      { r: rStart, phi: nilePhi(rStart) + phiOff },
      { r: 0.5 * (rStart + rEnd), phi: nilePhi(0.5 * (rStart + rEnd)) + phiOff + 0.006 },
      { r: rEnd, phi: nilePhi(rEnd) - phiOff },
      { r: 0.5 * (rStart + rEnd), phi: nilePhi(0.5 * (rStart + rEnd)) - phiOff - 0.006 },
    ], 44 + f * 6, { yLevel: 0.0, useWater: true, phase: f * 9 });

    registerVehicle(WEDGE_IDX, {
      type: 'felucca',
      pathFn: felPath,
      phase: f * 1.4,
    });
  }
  registerWakeSource(WEDGE_IDX, (t) => getActiveWakeSources(WEDGE_IDX, t));

  // Fishermen casting nets along Nile banks (small boats + standing bank fishers)
  for (let i = 0; i < 6; i++) {
    const rF = 980 + i * 195;
    const pF = nilePhi(rF) + (i % 2 === 0 ? -0.018 : 0.018);
    const pt = polarToLocal(rF, pF);
    if (i % 2 === 0) {
      registerVehicle(WEDGE_IDX, {
        type: 'wooden_boat',
        x: pt.x,
        z: pt.z,
        yaw: pF + 0.4,
        scale: 0.85,
      });
      registerHuman(WEDGE_IDX, {
        variant: 'default',
        activity: 'paddle_row',
        x: pt.x,
        z: pt.z,
        y: 0.15,
        baseYaw: pF + 0.4,
      });
    } else {
      const bankPos = polarToLocal(rF, nilePhi(rF) - 0.032);
      registerHuman(WEDGE_IDX, {
        variant: 'default',
        activity: 'stand_chat',
        x: bankPos.x,
        z: bankPos.z,
        baseYaw: nilePhi(rF) + Math.PI * 0.5,
      });
    }
  }

  // Water buffalo wading in the irrigation canal (r=1360..1620, phi=+0.12)
  for (let b = 0; b < 5; b++) {
    const rB = 1365 + b * 55;
    const pB = 0.118 + (b % 2 === 0 ? 0.002 : -0.002);
    const pos = polarToLocal(rB, pB);
    registerAnimal(WEDGE_IDX, {
      species: 'hippo',
      x: pos.x,
      z: pos.z,
      y: -0.75,
      baseYaw: b * 1.2,
      scale: 0.88,
      speed: 0.0,
    });
  }

  // 3. Mud-Brick Village (r=950..1320, phi=+0.01..+0.12)
  const vRowsR = [985, 1035, 1085, 1135, 1185, 1235];
  const vPhis = [0.025, 0.058, 0.095];
  for (let ri = 0; ri < vRowsR.length; ri++) {
    for (let pi = 0; pi < vPhis.length; pi++) {
      const r = vRowsR[ri] + (rng() - 0.5) * 10;
      const phi = vPhis[pi] + (rng() - 0.5) * 0.008;
      const { x, z } = polarToLocal(r, phi);
      const yaw = phi + (pi % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5);

      if (ri === 3 && pi === 1) {
        buildMinaret(WEDGE_IDX, { x, z, yaw });
      } else if (ri === 2 && (pi === 0 || pi === 1)) {
        buildMarketStall(WEDGE_IDX, {
          x,
          z,
          yaw,
          style: 'egypt',
          seed: ri * 10 + pi,
        });
      } else {
        buildMudBrickHouse(WEDGE_IDX, {
          x,
          z,
          yaw,
          width: 5.8 + rng() * 1.5,
          depth: 5.4 + rng() * 1.3,
          height: 3.3 + rng() * 1.1,
        });
      }
    }
  }

  // Extra spice/carpet/brass-lamp market plaza beside minaret
  for (let m = 0; m < 4; m++) {
    const mp = polarToLocal(1095 + (m % 2) * 14, 0.038 + Math.floor(m / 2) * 0.018);
    buildMarketStall(WEDGE_IDX, {
      x: mp.x,
      z: mp.z,
      yaw: 0.3 + m * 0.8,
      style: 'egypt',
      seed: 40 + m,
    });
  }

  // Warm village oil lamps (local PointLights)
  for (const [lr, lphi] of [[1100, 0.045], [1145, 0.07], [1055, 0.06]]) {
    const lp = polarToLocal(lr, lphi);
    const ly = getRenderedMeshHeight(WEDGE_IDX, lp.x, lp.z);
    const lt = new THREE.PointLight(0xffaa44, 12, 34, 1.7);
    lt.position.set(lp.x, ly + 3.2, lp.z);
    wedgeGroup.add(lt);
    registerLocalLight(WEDGE_IDX, lt, 450);
  }

  // Donkey carts driving along village lanes
  for (let dc = 0; dc < 2; dc++) {
    const cartLoop = makeClosedLoopPath(WEDGE_IDX, [
      { r: 990, phi: 0.042 },
      { r: 1210, phi: 0.042 },
      { r: 1210, phi: 0.082 },
      { r: 990, phi: 0.082 },
    ], 38 + dc * 8, { phase: dc * 18 });
    registerVehicle(WEDGE_IDX, { type: 'donkey_cart', pathFn: cartLoop });
  }

  scatterCrowd(WEDGE_IDX, 1110, 0.058, 65, 45, {
    activity: 'mixed',
    variants: ['default', 'tourist'],
    colorsPrimary: [0xe6dcc8, 0xc89a58, 0x3b5878, 0x9e3428],
    walkRadius: 8,
  }, 2201);

  // 4. Camel Caravan crossing rolling dunes (r=650..1500, phi=-0.34..0.0)
  for (let c = 0; c < 6; c++) {
    const caravanLoop = makeClosedLoopPath(WEDGE_IDX, [
      { r: 820, phi: -0.26 },
      { r: 1080, phi: -0.14 },
      { r: 1360, phi: -0.22 },
      { r: 1250, phi: -0.32 },
      { r: 960, phi: -0.30 },
    ], 72, { phase: -c * 1.4 });
    registerAnimal(WEDGE_IDX, {
      species: 'camel',
      hasRider: c === 0 || c === 3,
      pathFn: caravanLoop,
      speed: 0.55,
      scale: 1.0,
    });
  }

  // 5. Date Palms & Lush Strip along Nile & Canal
  registerGrassZone(WEDGE_IDX, 'lush', 430, 2170, 0.085, 0.31, 0.85);
  const isNileOasis = (r, phi) => {
    const dNile = Math.abs(phi - nilePhi(r)) * r;
    const dCanal = Math.abs(phi - 0.12) * r;
    const inVillage = r > 945 && r < 1280 && phi > 0.005 && phi < 0.11;
    return !inVillage && (dNile < 165 || (r > 1250 && r < 1730 && dCanal < 45));
  };

  scatterFloraBelt(WEDGE_IDX, 'date_palm', 450, 2160, 0.06, 0.32, 1650, [0.85, 1.35], 2301, {
    filterFn: isNileOasis,
  });
  scatterFloraBelt(WEDGE_IDX, 'shrub', 450, 2160, 0.06, 0.32, 950, [0.7, 1.25], 2302, {
    filterFn: isNileOasis,
  });
  // Sparse desert spinifex tufts near dune edges
  scatterFloraBelt(WEDGE_IDX, 'spinifex', 520, 1460, -0.35, 0.01, 240, [0.7, 1.2], 2303);

  // 6. Cut Face Buried Secret: Painted Tomb Chamber (phi=+pi/8, r=1560, y=-65 m)
  _buildPaintedTombAlcove(wedgeGroup);

  registerLightsFromProps(WEDGE_IDX, 460);

  return { wedgeIdx: WEDGE_IDX, name: 'Egypt' };
}
