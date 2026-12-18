import * as THREE from 'three';
import {
  computeSeafloorOffset,
  createBasaltTextures,
  fbm2D,
  lerp,
  smoothstep
} from './utils.js';
import { KELP_MOTION_GLSL } from './sway.js';

function createBoulderGeometry(rng, segsW = 14, segsH = 10, strataFactor = 0.35) {
  // SphereGeometry has continuous welded UVs & smooth shared normals (zero Icosahedron seam bands)
  const geo = new THREE.SphereGeometry(1.0, segsW, segsH);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const s1 = rng() * 100;
  const s2 = rng() * 100;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = fbm2D(v.x * 1.6 + s1, v.z * 1.6 + v.y * 1.2 + s2, 3);
    const n2 = Math.sin(v.y * 7.2 + n1 * 2.8) * 0.5 + 0.5;
    const rad = 0.72 + n1 * 0.44 + (n2 - 0.5) * 0.16 * strataFactor;
    v.multiplyScalar(rad);
    if (v.y < -0.35) v.y = lerp(v.y, -0.58, 0.5);
    v.y *= 0.66 + 0.28 * (1.0 - strataFactor);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createUnderstoryRibbonGeometry() {
  // Curved tapering fan-kelp / sea-grass ribbon rising along +Y (length 1.0, width ~0.22)
  const segsY = 6;
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const halfW = 0.13 * Math.sin(Math.pow(v, 0.62) * Math.PI * 0.92 + 0.12) * (1.0 - 0.18 * v);
    const camber = 0.03 * Math.sin(v * Math.PI);
    // 3 verts across width for nice curved cross section
    positions.push(-halfW, v, camber);
    uvs.push(0.0, v);
    positions.push(0.0, v, -camber * 0.5);
    uvs.push(0.5, v);
    positions.push(halfW, v, camber);
    uvs.push(1.0, v);

    if (iy < segsY) {
      const a = iy * 3;
      const b = (iy + 1) * 3;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTerrain({ rng, sampler, track }) {
  const group = new THREE.Group();
  group.name = 'kelp_terrain';

  const textures = createBasaltTextures(rng);
  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color(0x052c36) },
    uFogDensity: { value: 0.0022 }
  };

  // --- 1. Continuous sculpted canyon floor ribbon (s = 0.165 .. 0.398) ---
  const segS = 136;
  const segR = 60;
  const sStart = 0.165;
  const sEnd = 0.398;

  // Non-uniform cross-track distribution: dense around ridges near tunnel, stretched far out
  const rightCoords = new Float32Array(segR + 1);
  for (let ir = 0; ir <= segR; ir++) {
    const u = (ir / segR) * 2.0 - 1.0; // [-1, 1]
    const sgn = u < 0 ? -1 : 1;
    rightCoords[ir] = sgn * (Math.abs(u) * 65.0 + Math.pow(Math.abs(u), 2.15) * 155.0);
  }

  const vertCount = (segS + 1) * (segR + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const tmpPos = new THREE.Vector3();
  let ptr = 0;
  let uvPtr = 0;
  let colPtr = 0;

  for (let is = 0; is <= segS; is++) {
    const fs = is / segS;
    const s = lerp(sStart, sEnd, fs);
    const f = sampler.frameAt(s);

    // Smooth fade-down skirt at front/back edges so transitions hide cleanly
    const edgeDrop =
      (1.0 - smoothstep(0.0, 0.09, fs)) * 18.0 +
      smoothstep(0.91, 1.0, fs) * 22.0;

    for (let ir = 0; ir <= segR; ir++) {
      const rOff = rightCoords[ir];
      const baseWX = f.pos.x + f.right.x * rOff;
      const baseWZ = f.pos.z + f.right.z * rOff;
      let upOff = computeSeafloorOffset(s, rOff, baseWX, baseWZ) - edgeDrop;

      // Exact 3D track clearance enforcement: push away downward if ever within 22.5 m
      tmpPos.copy(f.pos).addScaledVector(f.right, rOff).addScaledVector(f.up, upOff);
      const minD = sampler.minDistXYZ(tmpPos.x, tmpPos.y, tmpPos.z);
      if (minD < 22.5) {
        tmpPos.y -= (22.5 - minD) + 2.0;
      }

      // Drop far side skirts so the canyon never looks like a floating strip
      const outerSkirt = smoothstep(185.0, 220.0, Math.abs(rOff));
      tmpPos.y -= outerSkirt * 42.0;

      positions[ptr++] = tmpPos.x;
      positions[ptr++] = tmpPos.y;
      positions[ptr++] = tmpPos.z;

      uvs[uvPtr++] = (rOff + 220.0) / 440.0;
      uvs[uvPtr++] = fs;

      // Vertex color biome tint: DRAMATIC dark mossy volcanic slate seafloor!
      // Deep canyon floor stays brooding charcoal-emerald so glowing train, golden kelp & god-rays pop!
      const absR = Math.abs(rOff);
      const ridgeTint = smoothstep(22.0, 110.0, absR);
      const mossPatch = fbm2D(tmpPos.x * 0.036 + 1.2, tmpPos.z * 0.036 - 3.4, 4);
      const crag = fbm2D(tmpPos.x * 0.095 - 5.1, tmpPos.z * 0.095 + 2.7, 3);
      const goldSilt = smoothstep(0.64, 0.88, mossPatch) * (1.0 - smoothstep(105.0, 185.0, absR));

      // Fade slightly darker toward Volcanic Vents (s > 0.35)
      const ventsFade = smoothstep(0.34, 0.398, s);
      let cr = lerp(0.055, 0.135, ridgeTint * mossPatch) + goldSilt * 0.075;
      let cg = lerp(0.11, 0.26, mossPatch * 0.75 + ridgeTint * 0.25) + goldSilt * 0.045;
      let cb = lerp(0.11, 0.13, ridgeTint) - goldSilt * 0.03;

      const ao = 0.62 + 0.56 * crag;
      cr *= ao; cg *= ao; cb *= ao;

      cr = lerp(cr, cr * 0.55 + 0.04, ventsFade);
      cg = lerp(cg, cg * 0.38, ventsFade);
      cb = lerp(cb, cb * 0.42, ventsFade);

      colors[colPtr++] = cr;
      colors[colPtr++] = cg;
      colors[colPtr++] = cb;
    }
  }

  const indices = [];
  for (let is = 0; is < segS; is++) {
    for (let ir = 0; ir < segR; ir++) {
      const a = is * (segR + 1) + ir;
      const b = a + 1;
      const c = a + (segR + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: 1.45,
    roughnessMap: textures.roughnessMap,
    roughness: 0.86,
    metalness: 0.06,
    vertexColors: true
  });

  // Inject animated emerald-gold caustics + wet slope shading while keeping Three PBR lighting/shadows/fog
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vKelpWPos;
        varying vec3 vKelpWNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vKelpWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vKelpWNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vKelpWPos;
        varying vec3 vKelpWNorm;
        float kelpFloorCaustic(vec2 p, float t) {
          vec2 p1 = p * 0.115 + vec2(t * 0.21, -t * 0.14);
          vec2 p2 = p * 0.168 - vec2(t * 0.18, t * 0.23);
          float a = sin(p1.x + sin(p1.y * 1.28 + t * 0.54));
          vec2 p3 = p * 0.072 + vec2(-t * 0.09, t * 0.11);
          float b = sin(p2.y + cos(p2.x * 1.22 - t * 0.46));
          float d = pow(clamp(1.0 - abs(a + b) * 0.5, 0.0, 1.0), 6.2);
          float pool = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(p3.x) * cos(p3.y));
          return d * (0.28 + 0.72 * pool);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float upFacing = smoothstep(0.32, 0.92, vKelpWNorm.y);
        float cVal = kelpFloorCaustic(vKelpWPos.xz, uTime) * 0.72 + kelpFloorCaustic(vKelpWPos.xz * 1.7 + 14.0, -uTime * 0.75) * 0.28;
        float depthFade = smoothstep(-270.0, -105.0, vKelpWPos.y);
        // Subtle crisp dappled golden-emerald caustics (keeps mossy basalt dramatically dark!)
        vec3 causticTint = mix(vec3(0.05, 0.34, 0.24), vec3(0.56, 0.72, 0.22), smoothstep(0.25, 0.9, cVal));
        totalEmissiveRadiance += causticTint * cVal * upFacing * (0.16 + 0.32 * depthFade);
        totalEmissiveRadiance += vec3(0.008, 0.028, 0.020) * upFacing * (0.4 + 0.6 * depthFade);`
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'kelp_seafloor_ridges';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --- 2. Instanced sculpted basalt rock shelves, outcrops & mossy boulders ---
  const rockGeoA = createBoulderGeometry(rng, 14, 10, 0.72); // layered flat basalt shelf
  const rockGeoB = createBoulderGeometry(rng, 12, 9, 0.22);  // craggy mossy boulder

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: 1.2,
    roughness: 0.78,
    metalness: 0.08,
    color: 0xffffff
  });
  rockMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRockWPos;
        varying vec3 vRockWNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 rwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          rwp = instanceMatrix * rwp;
        #endif
        vRockWPos = (modelMatrix * rwp).xyz;
        vec3 rn = objectNormal;
        #ifdef USE_INSTANCING
          rn = mat3(instanceMatrix) * rn;
        #endif
        vRockWNorm = normalize(mat3(modelMatrix) * rn);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vRockWPos;
        varying vec3 vRockWNorm;
        float kelpRockCaustic(vec2 p, float t) {
          vec2 p1 = p * 0.09 + vec2(t * 0.21, -t * 0.13);
          vec2 p2 = p * 0.14 - vec2(t * 0.15, t * 0.23);
          return pow(clamp(1.0 - abs(sin(p1.x + sin(p1.y * 1.3 + t * 0.5)) + sin(p2.y + cos(p2.x * 1.15 - t * 0.42))) * 0.5, 0.0, 1.0), 3.8);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rUp = smoothstep(0.32, 0.9, vRockWNorm.y);
        float rc = kelpRockCaustic(vRockWPos.xz, uTime);
        float rDepth = smoothstep(-270.0, -105.0, vRockWPos.y);
        totalEmissiveRadiance += mix(vec3(0.04, 0.26, 0.18), vec3(0.45, 0.62, 0.20), rc) * rc * rUp * (0.14 + 0.26 * rDepth);`
      );
  };

  const countA = 140;
  const countB = 180;
  const rocksA = new THREE.InstancedMesh(rockGeoA, rockMat, countA);
  const rocksB = new THREE.InstancedMesh(rockGeoB, rockMat, countB);
  rocksA.name = 'kelp_basalt_shelves';
  rocksB.name = 'kelp_mossy_boulders';
  rocksA.castShadow = false;
  rocksA.receiveShadow = true;
  rocksB.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  function populateRocks(mesh, count, isShelf) {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 8) {
      attempts++;
      const s = lerp(0.172, 0.392, rng());
      const f = sampler.frameAt(s);
      const side = rng() < 0.5 ? -1 : 1;
      const dist = isShelf ? lerp(25.0, 130.0, Math.pow(rng(), 0.78)) : lerp(21.0, 96.0, Math.pow(rng(), 0.82));
      const rOff = side * dist;
      const wx = f.pos.x + f.right.x * rOff;
      const wz = f.pos.z + f.right.z * rOff;
      const floorUp = computeSeafloorOffset(s, rOff, wx, wz);
      const p = f.pos.clone().addScaledVector(f.right, rOff).addScaledVector(f.up, floorUp);

      const sx = isShelf ? lerp(6.5, 19.0, rng()) : lerp(2.2, 7.8, rng());
      const sy = isShelf ? lerp(3.8, 12.0, rng()) : lerp(2.0, 7.5, rng());
      const sz = isShelf ? lerp(6.0, 18.0, rng()) : lerp(2.2, 8.2, rng());
      const maxRad = Math.max(sx, sy, sz);

      // Embed slightly into floor so zero floating rocks
      p.y -= sy * 0.28;
      if (sampler.minDistXYZ(p.x, p.y, p.z) < 20.5 + maxRad * 0.88) continue;

      dummy.position.copy(p);
      dummy.rotation.set(
        (rng() - 0.5) * 0.28,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.28
      );
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);

      const moss = rng();
      cTmp.setRGB(
        lerp(0.11, 0.22, moss),
        lerp(0.19, 0.36, moss),
        lerp(0.17, 0.21, moss * 0.7)
      );
      mesh.setColorAt(placed, cTmp);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  populateRocks(rocksA, countA, true);
  populateRocks(rocksB, countB, false);
  group.add(rocksA, rocksB);

  // --- 3. Lush swaying understory sea-grass / laminar kelp ribbons along canyon shoulders ---
  const grassCount = 1200;
  const grassGeo = createUnderstoryRibbonGeometry();
  const grassMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity
    },
    vertexShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      attribute vec4 aBase;   // xyz = world base, w = height
      attribute vec4 aParam;  // x = yaw, y = tilt, z = phase, w = widthScale
      attribute vec3 aTint;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vTint;
      varying float vHeight;

      void main() {
        vUv = uv;
        vTint = aTint;
        vHeight = uv.y;

        float h = uv.y;
        float height = aBase.w;
        float yaw = aParam.x;
        float phase = aParam.z;

        vec3 local = vec3(position.x * aParam.w * height * 0.38, position.y * height, position.z * height * 0.38);
        // Rotate around Y
        float cy = cos(yaw), sy = sin(yaw);
        vec3 rot = vec3(local.x * cy - local.z * sy, local.y, local.x * sy + local.z * cy);

        // Gentle lean + multi-wave ocean current ripple
        float wave = sin(uTime * 1.35 + h * 3.8 + phase) * 0.7 + sin(uTime * 2.1 - h * 5.2 + phase * 1.4) * 0.3;
        float leanAmt = pow(h, 1.35) * height * (0.28 + 0.16 * wave);
        rot.x += cos(yaw + aParam.y) * leanAmt + sin(uTime * 0.8 + aBase.z * 0.04 + h * 2.4) * h * 1.45;
        rot.z += sin(yaw + aParam.y) * leanAmt + cos(uTime * 0.65 + aBase.x * 0.04 + h * 2.0) * h * 1.0;

        vec3 worldPos = aBase.xyz + rot;
        vWPos = worldPos;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vTint;
      varying float vHeight;

      void main() {
        vec3 viewDir = normalize(vWPos - uCamPos);
        vec3 sunDir = normalize(vec3(0.24, 0.95, 0.14));
        float back = pow(clamp(dot(viewDir, -sunDir), 0.0, 1.0), 2.2);
        float rib = exp(-abs(vUv.x - 0.5) * 8.0);
        vec3 baseCol = mix(vTint * 0.35, vTint * 1.25, smoothstep(0.0, 0.95, vHeight));
        // Golden-emerald backlit glow on upper blade tips
        vec3 glowCol = mix(vec3(0.20, 0.78, 0.42), vec3(0.76, 0.86, 0.28), vHeight);
        vec3 col = baseCol * (0.55 + 0.35 * rib) + glowCol * (0.22 + 0.68 * back) * smoothstep(0.15, 1.0, vHeight);
        col = applyKelpFog(col, vWPos, uCamPos, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const gBase = new Float32Array(grassCount * 4);
  const gParam = new Float32Array(grassCount * 4);
  const gTint = new Float32Array(grassCount * 3);
  let gPlaced = 0;

  for (let i = 0; i < grassCount * 4 && gPlaced < grassCount; i++) {
    const s = lerp(0.175, 0.385, rng());
    const f = sampler.frameAt(s);
    const side = rng() < 0.5 ? -1 : 1;
    const rOff = side * lerp(18.5, 76.0, Math.pow(rng(), 0.9));
    const wx = f.pos.x + f.right.x * rOff;
    const wz = f.pos.z + f.right.z * rOff;
    const floorUp = computeSeafloorOffset(s, rOff, wx, wz);
    const p = f.pos.clone().addScaledVector(f.right, rOff).addScaledVector(f.up, floorUp - 0.4);
    if (sampler.minDistXYZ(p.x, p.y, p.z) < 20.0) continue;

    // Clump 3-5 ribbons loosely by reusing slight jittered anchor
    const clump = 1 + Math.floor(rng() * 3);
    for (let c = 0; c < clump && gPlaced < grassCount; c++) {
      const px = p.x + (rng() - 0.5) * 2.8;
      const pz = p.z + (rng() - 0.5) * 2.8;
      const py = p.y;
      const h = lerp(4.5, 13.5, Math.pow(rng(), 1.1));
      if (sampler.minDistXYZ(px, py + h, pz) < 16.0) continue;

      gBase[gPlaced * 4] = px;
      gBase[gPlaced * 4 + 1] = py;
      gBase[gPlaced * 4 + 2] = pz;
      gBase[gPlaced * 4 + 3] = h;

      gParam[gPlaced * 4] = rng() * Math.PI * 2;
      gParam[gPlaced * 4 + 1] = (rng() - 0.5) * 0.9;
      gParam[gPlaced * 4 + 2] = rng() * Math.PI * 2;
      gParam[gPlaced * 4 + 3] = lerp(0.65, 1.35, rng());

      const gold = rng();
      gTint[gPlaced * 3] = lerp(0.08, 0.28, gold);
      gTint[gPlaced * 3 + 1] = lerp(0.32, 0.58, gold);
      gTint[gPlaced * 3 + 2] = lerp(0.14, 0.16, gold);
      gPlaced++;
    }
  }

  grassGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(gBase.subarray(0, gPlaced * 4), 4));
  grassGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(gParam.subarray(0, gPlaced * 4), 4));
  grassGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(gTint.subarray(0, gPlaced * 3), 3));
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, gPlaced);
  grassMesh.name = 'kelp_understory_ribbons';
  grassMesh.frustumCulled = false;
  group.add(grassMesh);

  return {
    group,
    update(t, camPos, fogColor, fogDensity) {
      uniforms.uTime.value = t;
      if (camPos) uniforms.uCamPos.value.copy(camPos);
      if (fogColor) uniforms.uFogColor.value.copy(fogColor);
      if (fogDensity !== undefined) uniforms.uFogDensity.value = fogDensity;
    }
  };
}
