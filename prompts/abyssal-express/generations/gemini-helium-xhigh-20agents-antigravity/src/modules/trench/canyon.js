import * as THREE from 'three';
import { clamp, lerp, smoothstep, fbm2, ridged2, randRange, quatFromUp } from './math.js';
import { applyAbyssalRimShader } from './textures.js';

// Builds a faceted hexagonal basalt column BufferGeometry with stepped beveled fracture cap
function createHexColumnGeometry() {
  const segs = 6;
  const hSegs = 2;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Bottom at y = 0, top at y = 1 (scaled per instance)
  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs;
    const r = iy === hSegs ? 0.92 : (iy === 0 ? 1.06 : 1.0);
    const y = iy === hSegs ? 1.0 : v * 0.94;
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      positions.push(x, y, z);
      uvs.push(ix / segs, v * 2.5);
    }
  }
  const stride = segs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Outward CCW winding
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Slight angled fractured hexagonal top cap (gives jaw-dropping razor light catches)
  const capCenterIdx = positions.length / 3;
  positions.push(0.06, 1.04, -0.04);
  uvs.push(0.5, 0.5);
  const capStart = positions.length / 3;
  for (let ix = 0; ix <= segs; ix++) {
    const a = (ix / segs) * Math.PI * 2;
    const tilt = Math.cos(a + 0.4) * 0.045;
    positions.push(Math.cos(a) * 0.92, 1.0 + tilt, Math.sin(a) * 0.92);
    uvs.push(0.5 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.4);
  }
  for (let ix = 0; ix < segs; ix++) {
    indices.push(capCenterIdx, capStart + ix + 1, capStart + ix);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Convert to non-indexed so every hex facet is razor-sharp!
  const sharp = geo.toNonIndexed();
  sharp.computeVertexNormals();
  geo.dispose();
  return sharp;
}

// Chunky angular volcanic basalt crag / rock buttress (seated deep into cliffs, never flat floating plates!)
function createStrataSlabGeometry() {
  const geo = new THREE.IcosahedronGeometry(0.68, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Bold vertical-biased volcanic rock buttress tapering slightly toward +X face
    const tip = smoothstep(-0.6, 0.65, x);
    y *= lerp(1.35, 0.62, tip);
    z *= lerp(1.12, 0.58, tip);
    const n = ridged2(x * 2.8 + 1.7, z * 3.1 + y * 1.9, 727, 2);
    y += (n - 0.5) * 0.28;
    x += (n - 0.45) * 0.24;
    z += Math.sin(x * 4.2 + y * 3.4) * 0.12;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildCanyon({ track, checker, rng, textures, veinMat }) {
  const group = new THREE.Group();
  group.name = 'trench_canyon';

  const sStart = 0.535;
  const sEnd = 0.812;
  const segS = 140;
  // Cross-section stops: negative = left wall rim -> floor -> right wall rim
  const halfProfile = 15; // total cross-section vertices = 2*halfProfile + 1 = 31
  const segU = halfProfile * 2;

  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const colDeep = new THREE.Color(0x0b1624);
  const colSlate = new THREE.Color(0x1f334a);
  const colEdge = new THREE.Color(0x314e6b);
  const colTeal = new THREE.Color(0x11586a);
  const colTmp = new THREE.Color();

  for (let is = 0; is <= segS; is++) {
    const fs = is / segS;
    const s = lerp(sStart, sEnd, fs);
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    // Horizontal right vector without excessive banking so canyon walls stay majestically vertical
    const horizRight = new THREE.Vector3(0, 1, 0).crossVectors(new THREE.Vector3(0, 1, 0), f.tangent);
    if (horizRight.lengthSq() < 1e-6) horizRight.set(1, 0, 0);
    else horizRight.normalize();

    for (let iu = 0; iu <= segU; iu++) {
      const fu = (iu / segU) * 2 - 1; // -1 (left cliff rim) .. 0 (chasm floor) .. +1 (right cliff rim)
      const absU = Math.abs(fu);
      const side = fu < 0 ? -1 : 1;

      const wJitter = (fbm2(s * 34, side * 3.7 + 1.1, 401, 3) - 0.5) * 14;
      const wallBaseHalfW = env.baseHalfW + wJitter;

      let lat = 0;
      let worldY = 0;

      if (absU <= 0.42) {
        // Sculpted abyssal chasm floor underneath the tunnel
        const tFloor = absU / 0.42;
        lat = side * tFloor * (wallBaseHalfW * 0.56);
        const fNoise = (fbm2(s * 58, lat * 0.032, 911, 3) - 0.5) * 11;
        const rNoise = ridged2(s * 42, lat * 0.024, 1307, 3) * 9;
        // Center rift trough dipping down right below tunnel
        const riftDip = Math.exp(-Math.pow(tFloor / 0.28, 2)) * 9.0;
        const floorRel = -env.floorDrop - riftDip + fNoise + rNoise * 0.65;
        worldY = f.pos.y + Math.min(floorRel, -38);
      } else {
        // Sheer stepped cathedral basalt cliff wall rising straight up out of the abyss!
        const tWall = (absU - 0.42) / 0.58; // 0 = base of cliff, 1 = high outer rim
        // Terraced horizontal cliff ledges + near-vertical dramatic faces
        const shelfStep = Math.floor(tWall * 4.0) * 0.045;
        const latFactor = 0.56 + 0.44 * Math.pow(tWall, 0.72) + Math.pow(tWall, 2.2) * 0.72 + shelfStep;
        // Vertical razor cliff fluting / protruding ribs
        const flute = (ridged2(s * 95, tWall * 4.5 + side * 2.1, 613, 3) - 0.35) * 18 * smoothstep(0.0, 0.35, tWall);
        lat = side * (wallBaseHalfW * latFactor - flute * 0.45);
        // Ensure strict clearance from track centerline
        if (Math.abs(lat) < 42) lat = side * 42;

        const floorY = f.pos.y - env.floorDrop + 2;
        // Tower soaring height in Zone 4, tapering gracefully near entry & down into caldera rim in Zone 5
        const rimJitter = (fbm2(s * 28, side * 9.3, 1871, 3) - 0.5) * 34;
        const targetTop = env.worldWallTop + rimJitter;
        // Dramatic steep rise (so lower 70% of wall is sheer!)
        const riseCurve = Math.pow(clamp(tWall / 0.78, 0, 1), 0.55);
        const outerPlateau = smoothstep(0.76, 1.0, tWall) * 26;
        // Keep trench rim strictly well below ocean surface Y = 0
        const rawTop = lerp(floorY, targetTop, env.edgeFade);
        worldY = Math.min(lerp(floorY, rawTop, riseCurve) + outerPlateau * (1 - env.exitOpen * 0.8), -72);

        // Organic rugged 3D volcanic cliff displacement (breaks up smooth sweeping ribbon walls!)
        const crag = (ridged2(s * 68, tWall * 5.2 + side * 4.3, 1489, 3) - 0.35) * 16.0;
        const ledgeWave = Math.sin(tWall * Math.PI * 6.5 + fbm2(s * 30, side * 2.5, 709, 2) * 3.8) * 4.2 * (1 - env.exitOpen * 0.45);
        worldY += ledgeWave;
        lat += side * crag * smoothstep(0.05, 0.42, tWall) * 0.65;
        if (Math.abs(lat) < 42) lat = side * 42;
      }

      // Compute world coordinate
      const wx = f.pos.x + horizRight.x * lat;
      const wz = f.pos.z + horizRight.z * lat;
      const p = new THREE.Vector3(wx, worldY, wz);

      // Final exact safety check against entire track curve (keep >= 36 m clear everywhere)
      const ci = checker.closestInfo(p);
      if (ci.dist < 36) {
        const pushDir = new THREE.Vector3().subVectors(p, ci.frame.pos);
        if (pushDir.lengthSq() < 1e-4) pushDir.set(horizRight.x * side, -1, horizRight.z * side);
        pushDir.normalize();
        p.copy(ci.frame.pos).addScaledVector(pushDir, 36.5);
        if (p.y > -70) p.y = -70;
      }

      positions.push(p.x, p.y, p.z);
      // Organic low-repeat rock UV scaling (eliminates corrugated/brick grid look!)
      uvs.push(fs * 9.5 + side * 0.37, absU * 2.3);

      // Vertex colors sculpt geological depth & strata highlights
      const wallFrac = smoothstep(0.42, 0.92, absU);
      const strataBand = Math.pow(clamp(Math.sin(worldY * 0.22 + fbm2(s * 24, absU * 6, 307, 2) * 3.0) * 0.5 + 0.5, 0, 1), 3.0);
      const riftCenter = (1 - smoothstep(0.0, 0.14, absU)) * (1 - env.exitOpen * 0.65);

      colTmp.copy(colDeep).lerp(colSlate, wallFrac * 0.72 + strataBand * 0.35);
      colTmp.lerp(colEdge, strataBand * wallFrac * 0.55);
      colTmp.lerp(colTeal, riftCenter * 0.42 + (1 - env.exitOpen) * smoothstep(0.32, 0.46, absU) * (1 - smoothstep(0.46, 0.60, absU)) * 0.18);
      colors.push(colTmp.r, colTmp.g, colTmp.b);
    }
  }

  const rowStride = segU + 1;
  for (let is = 0; is < segS; is++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = is * rowStride + iu;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      // Front faces pointing UP/INWARD toward the track
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const terrainMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    bumpMap: textures.basalt.bumpMap,
    bumpScale: 2.3,
    roughnessMap: textures.basalt.roughnessMap,
    roughness: 0.78,
    metalness: 0.20,
    vertexColors: true,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide
  }), { rimColor: new THREE.Color(0x134e74), rimStrength: 0.24, rimPower: 2.5, fogFade: 0.0018 });
  // Slight emissive seam hints via floor texture on a separate rift mesh below keeps terrain clean
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'trench_walls_terrain';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Subtle floor mineral-fault overlay strip along the deepest chasm bottom (s = 0.555 .. 0.748)
  const riftPositions = [];
  const riftUvs = [];
  const riftIndices = [];
  const riftS = 88;
  const riftW = 3;
  for (let i = 0; i <= riftS; i++) {
    const fs = i / riftS;
    const s = lerp(0.555, 0.748, fs);
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3(0, 1, 0).crossVectors(new THREE.Vector3(0, 1, 0), f.tangent).normalize();
    const meander = Math.sin(s * 115.0) * 14.0 + Math.cos(s * 67.0) * 7.5;
    const halfW = 1.6 + Math.sin(s * 190.0) * 0.9 + Math.max(0, Math.cos(s * 83.0)) * 1.4;
    const cy = f.pos.y - env.floorDrop - 5.2 + (fbm2(s * 58, meander * 0.032, 911, 3) - 0.5) * 8.0;
    for (let j = 0; j <= riftW; j++) {
      const fj = j / riftW;
      const lat = meander + (fj * 2 - 1) * halfW;
      riftPositions.push(f.pos.x + hr.x * lat, Math.min(cy + 2.2, f.pos.y - 42), f.pos.z + hr.z * lat);
      riftUvs.push(fj, fs * 20);
    }
  }
  for (let i = 0; i < riftS; i++) {
    for (let j = 0; j < riftW; j++) {
      const a = i * (riftW + 1) + j;
      const b = a + 1;
      const c = a + (riftW + 1);
      const d = c + 1;
      riftIndices.push(a, c, b, b, c, d);
    }
  }
  const riftGeo = new THREE.BufferGeometry();
  riftGeo.setAttribute('position', new THREE.Float32BufferAttribute(riftPositions, 3));
  riftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(riftUvs, 2));
  riftGeo.setIndex(riftIndices);
  riftGeo.computeVertexNormals();
  const riftMat = veinMat.clone();
  riftMat.uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0x066c8a) },
    uPeakColor: { value: new THREE.Color(0x28e6e2) },
    uSpeed: { value: 0.48 },
    uFreq: { value: 0.032 },
    uIntensity: { value: 1.45 }
  };
  riftMat.side = THREE.DoubleSide;
  const riftMesh = new THREE.Mesh(riftGeo, riftMat);
  riftMesh.name = 'trench_abyssal_rift';
  group.add(riftMesh);

  // Secondary parallel fault branch on left & right floor shoulders for depth
  const riftBranches = [];
  for (const branchSide of [-1, 1]) {
    const bp = [], bu = [], bi = [];
    const nS = 54;
    for (let i = 0; i <= nS; i++) {
      const fs = i / nS;
      const s = lerp(0.568, 0.728, fs);
      const f = track.getFrame(s);
      const env = checker.canyonEnvelope(s);
      const hr = new THREE.Vector3(0, 1, 0).crossVectors(new THREE.Vector3(0, 1, 0), f.tangent).normalize();
      const baseLat = branchSide * (24 + Math.sin(s * 96 + branchSide) * 8);
      const halfW = 0.85 + Math.max(0, Math.sin(s * 240 + branchSide * 2)) * 0.75;
      const cy = f.pos.y - env.floorDrop - 2.0 + (fbm2(s * 58, baseLat * 0.032, 911, 3) - 0.5) * 9.0;
      for (let j = 0; j <= 1; j++) {
        const lat = baseLat + (j * 2 - 1) * halfW;
        bp.push(f.pos.x + hr.x * lat, Math.min(cy + 3.0, f.pos.y - 40), f.pos.z + hr.z * lat);
        bu.push(j, fs * 14);
      }
    }
    for (let i = 0; i < nS; i++) {
      const a = i * 2;
      bi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
    bGeo.setIndex(bi);
    bGeo.computeVertexNormals();
    const bm = new THREE.Mesh(bGeo, riftMat);
    group.add(bm);
    riftBranches.push(bm);
  }

  // ---- INSTANCED HEXAGONAL BASALT COLUMNS (cathedral organ-pipe cliffs!) ----
  const hexGeo = createHexColumnGeometry();
  const hexMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    bumpMap: textures.basalt.bumpMap,
    bumpScale: 1.25,
    roughnessMap: textures.basalt.roughnessMap,
    roughness: 0.50,
    metalness: 0.38,
    envMapIntensity: 1.25
  }), { rimColor: new THREE.Color(0x17698f), rimStrength: 0.29, rimPower: 2.4, fogFade: 0.0018 });

  const colPlacements = [];
  const colColors = [];
  const tmpM = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const cBase = new THREE.Color();

  // Tightly packed organ-pipe clusters along BOTH canyon walls (`s = 0.552 .. 0.785`)
  const clusterCount = 175;
  for (let cl = 0; cl < clusterCount; cl++) {
    const s = lerp(0.550, 0.788, (cl + rng() * 0.85) / clusterCount);
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const side = cl % 2 === 0 ? -1 : 1;

    // Organ-pipe tier: lower shelf buttresses or soaring upper cliff columns
    const tier = rng();
    const wJitter = (fbm2(s * 34, side * 3.7 + 1.1, 401, 3) - 0.5) * 14;
    const baseDist = (env.baseHalfW + wJitter) * lerp(0.55, 1.02, tier);
    const clusterCenterLat = side * Math.max(44, baseDist);
    const clusterBaseY = f.pos.y - env.floorDrop - 12 + tier * 24;
    const countInCluster = 9 + Math.floor(rng() * 10);

    for (let k = 0; k < countInCluster; k++) {
      const ds = (rng() - 0.5) * 0.0085;
      const df = track.getFrame(clamp(s + ds, 0.54, 0.80));
      const dhr = new THREE.Vector3().crossVectors(upVec, df.tangent).normalize();
      const lat = clusterCenterLat + (rng() - 0.5) * 18;
      // Strict side wall clearance
      if (Math.abs(lat) < 42) continue;

      const rad = randRange(rng, 2.3, 6.4);
      // Cathedral heights! Shorter stepped columns near floor, monumental 130..205 m columns hugging cliff walls
      const maxH = lerp(22, env.worldWallTop - clusterBaseY + 12, smoothstep(0.15, 0.92, tier)) * env.edgeFade;
      const h = clamp(randRange(rng, maxH * 0.35, maxH * 1.12) + (k === 0 ? 18 : 0), 16, 215);
      // Slight dramatic cant on some inner columns
      const tiltMag = tier < 0.35 ? randRange(rng, 0.0, 0.16) : randRange(rng, 0.0, 0.06);
      const axis = new THREE.Vector3(-side * tiltMag, 1, (rng() - 0.5) * 0.08).normalize();
      const yaw = new THREE.Quaternion().setFromAxisAngle(upVec, rng() * Math.PI * 2);
      tmpQ.copy(quatFromUp(axis)).multiply(yaw);

      const baseY = clusterBaseY - randRange(rng, 4, 16);
      const topY = Math.min(baseY + h, -66); // never near ocean surface
      const finalH = topY - baseY;
      if (finalH < 12) continue;

      tmpP.set(df.pos.x + dhr.x * lat, baseY, df.pos.z + dhr.z * lat);
      // Verify BOTH base and midpoint/top stay strictly >= 36 m clear of track
      const midP = tmpP.clone().addScaledVector(axis, finalH * 0.5);
      const topP = tmpP.clone().addScaledVector(axis, finalH);
      if (checker.closestInfo(tmpP).dist < 38 || checker.closestInfo(midP).dist < 38 || checker.closestInfo(topP).dist < 38) {
        continue;
      }

      tmpS.set(rad, finalH, rad * randRange(rng, 0.88, 1.14));
      tmpM.compose(tmpP, tmpQ, tmpS);
      colPlacements.push(tmpM.clone());

      // Varied slate-obsidian-indigo column tints so adjacent hex pillars read sharply!
      const shade = randRange(rng, 0.65, 1.35);
      cBase.setRGB(0.58 * shade, 0.72 * shade, 0.92 * shade);
      if (rng() > 0.82) cBase.multiplyScalar(1.22); // pale slate highlight pillar
      colColors.push(cBase.r, cBase.g, cBase.b);
    }
  }

  const hexMesh = new THREE.InstancedMesh(hexGeo, hexMat, colPlacements.length);
  hexMesh.name = 'trench_hex_basalt_columns';
  for (let i = 0; i < colPlacements.length; i++) {
    hexMesh.setMatrixAt(i, colPlacements[i]);
    hexMesh.setColorAt(i, new THREE.Color(colColors[i * 3], colColors[i * 3 + 1], colColors[i * 3 + 2]));
  }
  hexMesh.instanceMatrix.needsUpdate = true;
  if (hexMesh.instanceColor) hexMesh.instanceColor.needsUpdate = true;
  hexMesh.computeBoundingSphere();
  group.add(hexMesh);

  // ---- INSTANCED VOLCANIC BASALT BUTTRESS CRAGS (seated deeply into canyon walls!) ----
  const slabGeo = createStrataSlabGeometry();
  const slabMat = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    bumpMap: textures.basalt.bumpMap,
    bumpScale: 1.7,
    roughness: 0.56,
    metalness: 0.28,
    color: 0x33485f,
    envMapIntensity: 1.15
  }), { rimColor: new THREE.Color(0x165a7e), rimStrength: 0.18, rimPower: 2.6, fogFade: 0.0018 });

  const slabPlacements = [];
  const slabColors = [];
  const slabCount = 260;
  for (let i = 0; i < slabCount; i++) {
    const s = lerp(0.556, 0.768, rng());
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    if (env.edgeFade < 0.25) continue;
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const hFrac = randRange(rng, 0.08, 0.76);
    const floorY = f.pos.y - env.floorDrop + 4;
    const y = Math.min(lerp(floorY, env.worldWallTop - 12, hFrac), -82);
    const wJitter = (fbm2(s * 34, side * 3.7 + 1.1, 401, 3) - 0.5) * 14;
    const wallX = env.baseHalfW + wJitter;
    const len = randRange(rng, 28, 56);
    // Embed back 65% of the rock buttress deep INTO the basalt cliff wall!
    const lat = side * (wallX * lerp(0.84, 1.08, hFrac) + len * 0.24);
    tmpP.set(f.pos.x + hr.x * lat, y, f.pos.z + hr.z * lat);
    // Check inward face stays strictly >= 40 m clear
    const tipWorld = tmpP.clone().addScaledVector(hr, -side * len * 0.42);
    if (checker.closestInfo(tipWorld).dist < 40 || checker.closestInfo(tmpP).dist < 40) continue;

    // Orient local +X toward chasm center (-side * hr)
    const dirIn = hr.clone().multiplyScalar(-side);
    const zAxis = new THREE.Vector3().crossVectors(dirIn, upVec).normalize();
    const tiltAngle = randRange(rng, -0.14, 0.14);
    const mBasis = new THREE.Matrix4().makeBasis(dirIn, upVec, zAxis);
    tmpQ.setFromRotationMatrix(mBasis);
    tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(zAxis, tiltAngle));

    const thick = randRange(rng, 16, 36);
    const width = randRange(rng, 18, 42);
    tmpS.set(len, thick, width);
    tmpM.compose(tmpP, tmpQ, tmpS);
    slabPlacements.push(tmpM.clone());

    const shade = randRange(rng, 0.65, 1.3);
    slabColors.push(0.55 * shade, 0.7 * shade, 0.9 * shade);
  }

  const slabMesh = new THREE.InstancedMesh(slabGeo, slabMat, slabPlacements.length);
  slabMesh.name = 'trench_strata_fins';
  for (let i = 0; i < slabPlacements.length; i++) {
    slabMesh.setMatrixAt(i, slabPlacements[i]);
    slabMesh.setColorAt(i, new THREE.Color(slabColors[i * 3], slabColors[i * 3 + 1], slabColors[i * 3 + 2]));
  }
  slabMesh.instanceMatrix.needsUpdate = true;
  if (slabMesh.instanceColor) slabMesh.instanceColor.needsUpdate = true;
  slabMesh.computeBoundingSphere();
  group.add(slabMesh);

  // Organic recessed mineral-fault cracks hugging the lower cliff bases (no straight floating laser sticks!)
  const cliffVeinMat = veinMat.clone();
  cliffVeinMat.uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0x056880) },
    uPeakColor: { value: new THREE.Color(0x26e2d8) },
    uSpeed: { value: 0.48 },
    uFreq: { value: 0.048 },
    uIntensity: { value: 1.25 }
  };
  cliffVeinMat.side = THREE.DoubleSide;
  const crackGeo = new THREE.PlaneGeometry(1.0, 1.0, 1, 8);
  const cPos = crackGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const y = cPos.getY(i);
    const x = cPos.getX(i);
    const zig = Math.sin(y * 14.0) * 0.65 + Math.cos(y * 23.0) * 0.35;
    // Taper sharply at top & bottom tips so fissures vanish organically into dark basalt!
    const tipFade = Math.max(0.08, 1.0 - Math.abs(y * 2.0));
    cPos.setX(i, x * tipFade + zig * 0.8);
  }
  crackGeo.computeVertexNormals();
  const cliffVeinMats = [];
  for (let i = 0; i < 36; i++) {
    const s = lerp(0.568, 0.722, rng());
    const f = track.getFrame(s);
    const env = checker.canyonEnvelope(s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    // Tuck tightly along the cliff toe ledge where rock rises steeply
    const wJitter = (fbm2(s * 34, side * 3.7 + 1.1, 401, 3) - 0.5) * 14;
    const lat = side * ((env.baseHalfW + wJitter) * 0.62 + 4.0);
    const y = f.pos.y - env.floorDrop + randRange(rng, 10, 26);
    tmpP.set(f.pos.x + hr.x * lat, y, f.pos.z + hr.z * lat);
    if (checker.closestInfo(tmpP).dist < 42) continue;

    const lookTarget = tmpP.clone().addScaledVector(hr, -side * 10);
    const mLook = new THREE.Matrix4().lookAt(tmpP, lookTarget, upVec);
    tmpQ.setFromRotationMatrix(mLook);
    tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), randRange(rng, -0.45, 0.45)));
    tmpS.set(randRange(rng, 0.55, 1.05), randRange(rng, 16, 36), 1);
    tmpM.compose(tmpP, tmpQ, tmpS);
    cliffVeinMats.push(tmpM.clone());
  }
  const cliffVeinMesh = new THREE.InstancedMesh(crackGeo, cliffVeinMat, cliffVeinMats.length);
  cliffVeinMesh.name = 'trench_cliff_veins';
  for (let i = 0; i < cliffVeinMats.length; i++) cliffVeinMesh.setMatrixAt(i, cliffVeinMats[i]);
  cliffVeinMesh.instanceMatrix.needsUpdate = true;
  cliffVeinMesh.computeBoundingSphere();
  group.add(cliffVeinMesh);

  return {
    group,
    stats: { hexColumns: colPlacements.length, strataFins: slabPlacements.length, cliffVeins: cliffVeinMats.length },
    update(t) {
      riftMat.uniforms.uTime.value = t;
      cliffVeinMat.uniforms.uTime.value = t;
    }
  };
}
