import * as THREE from 'three';
import { clamp, computeSeafloorOffset, lerp, smoothstep } from './utils.js';
import { evalKelpSpineJS, KELP_MOTION_GLSL } from './sway.js';

/**
 * Procedural giant kelp stipe unit cylinder (normalized height y in [0, 1], radius 1.0)
 * with flared root buttress, subtle organic helical flute ribs, and tapering tip.
 */
function createStipeGeometry(heightSegs = 18, radialSegs = 7) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const h = iy / heightSegs;
    // Flared base root collar -> sturdy cylindrical column -> slender arching crown tip
    const rootFlare = 1.0 + 1.15 * Math.exp(-h * 16.0);
    const taper = lerp(1.0, 0.28, Math.pow(h, 0.85));
    const rBase = rootFlare * taper;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const ang = u * Math.PI * 2.0;
      const flute = 1.0 + 0.10 * Math.sin(ang * 3.0 + h * 18.0);
      const r = rBase * flute;
      const nx = Math.cos(ang);
      const nz = Math.sin(ang);
      positions.push(nx * r, h, nz * r);
      normals.push(nx, 0.0, nz);
      uvs.push(u, h);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Outward CCW winding: (c - a) x (b - a) = +Y x (+ang) = (+cos, 0, +sin)
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Sculpted gnarled root-tentacle holdfast mound gripping the basalt seafloor.
 */
function createHoldfastGeometry(rng) {
  const radSegs = 16;
  const hSegs = 7;
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs; // 0 = wide bottom root mound, 1 = sturdy stipe neck
    const baseR = lerp(2.85, 0.72, Math.pow(v, 0.62));
    const y = v * 3.1 - 0.85;
    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const ang = u * Math.PI * 2;
      // Rounded gnarled root buttresses clasping the rock ridge (smooth, never black spikes)
      const rootWave = 0.5 + 0.5 * Math.cos(ang * 5.0 + v * 1.15);
      const secondary = 0.5 + 0.5 * Math.sin(ang * 9.0 - v * 2.2);
      const r = baseR * (0.78 + (1.0 - v) * (0.38 * rootWave + 0.14 * secondary));
      positions.push(Math.cos(ang) * r, y + (1.0 - v) * rootWave * 0.25, Math.sin(ang) * r);
      uvs.push(u, v);
    }
  }
  const stride = radSegs + 1;
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Outward CCW winding!
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved lance-shaped Macrocystis kelp blade mesh (unit length along +X, width along Z)
 * with smooth cupped midrib cross section and ruffled blade camber.
 * Analytic fragment shader handles crisp serrated teeth & bullae corrugation!
 */
function createFrondGeometry(lenSegs = 10, widthSegs = 2) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ix = 0; ix <= lenSegs; ix++) {
    const u = ix / lenSegs; // 0 = bladder attachment base, 1 = tapered tip
    // Graceful long Macrocystis ribbon profile (slightly narrower elegant silhouette)
    const widthEnv = Math.sin(Math.pow(u, 0.52) * Math.PI) * (1.0 - 0.16 * u) + 0.06 * (1.0 - u);
    const halfW = 0.18 * widthEnv;
    // Flowing S-curve drape arch along length
    const droop = -Math.pow(u, 1.65) * 0.28 + Math.sin(u * Math.PI * 1.15) * 0.08;

    for (let iz = 0; iz <= widthSegs; iz++) {
      const v = iz / widthSegs; // [0..1]
      const zv = (v * 2.0 - 1.0); // [-1..1]
      const midCup = (zv * zv) * 0.036 * widthEnv;
      const ruffle = Math.sin(u * 17.0 + zv * 1.6) * Math.abs(zv) * 0.048 * widthEnv;
      positions.push(u, droop + midCup + ruffle, zv * halfW);
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let ix = 0; ix < lenSegs; ix++) {
    for (let iz = 0; iz < widthSegs; iz++) {
      const a = ix * stride + iz;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Plump pear-shaped pneumatocyst gas bladder (unit size, axis along +X from stem to frond).
 */
function createBladderGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -0.05),
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.46, 0.26),
    new THREE.Vector2(0.48, 0.56),
    new THREE.Vector2(0.32, 0.84),
    new THREE.Vector2(0.10, 1.02)
  ];
  const geo = new THREE.LatheGeometry(pts, 7);
  // Orient along +X so base meets stipe and tip meets frond
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildKelpForest({ rng, sampler, track }) {
  const group = new THREE.Group();
  group.name = 'kelp_forest';

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color(0x052c36) },
    uFogDensity: { value: 0.0022 },
    uSunDir: { value: new THREE.Vector3(0.26, 0.94, 0.19).normalize() }
  };

  // --- 1. Plan ~336 towering 80–140 m giant kelp columns across Zone 2 ---
  const columns = [];
  const heroArchAnchors = []; // passed to god-rays & mackerel vortex schools!

  function tryAddColumn(s, rOff, tier, archStrengthPref, archForwardBias = 0) {
    const f = sampler.frameAt(s);
    const wx = f.pos.x + f.right.x * rOff;
    const wz = f.pos.z + f.right.z * rOff;
    const floorUp = computeSeafloorOffset(s, rOff, wx, wz);
    const basePos = f.pos.clone().addScaledVector(f.right, rOff).addScaledVector(f.up, floorUp - 1.4);

    // Guarantee base is strictly >= 20 m clear of track centerline
    if (sampler.minDistXYZ(basePos.x, basePos.y, basePos.z) < 20.5) return null;

    // Height: towering 80–140 m columns, strictly clamped underwater (topY <= -4.5 m)
    const maxSafeHeight = Math.max(40.0, -4.5 - basePos.y);
    const targetH =
      tier === 1
        ? lerp(92.0, 138.0, rng())
        : tier === 2
        ? lerp(84.0, 140.0, rng())
        : lerp(82.0, 136.0, rng());
    const height = Math.min(targetH, maxSafeHeight);
    if (height < 68.0) return null;

    const side = rOff < 0 ? -1 : 1;
    // Arch direction: inward across tunnel for cathedral Gothic nave, slight organic yaw
    const inwardX = -f.right.x * side + f.tangent.x * archForwardBias;
    const inwardZ = -f.right.z * side + f.tangent.z * archForwardBias;
    const iLen = Math.hypot(inwardX, inwardZ) || 1.0;
    let archStrength = archStrengthPref;
    const phase = rng() * Math.PI * 2.0;
    const swayScale = tier === 1 ? lerp(0.85, 1.18, rng()) : lerp(0.75, 1.25, rng());

    // Iteratively verify ALL spine points from h=0..1 clear >= 14.5 m (with generous sway allowance)
    let archX = (inwardX / iLen) * archStrength;
    let archZ = (inwardZ / iLen) * archStrength;
    const minReqClear = tier === 1 ? 16.5 : 15.5;
    for (let attempt = 0; attempt < 5; attempt++) {
      let ok = true;
      for (let k = 1; k <= 10; k++) {
        const h = k / 10;
        const p = evalKelpSpineJS(basePos, height, archX, archZ, phase, swayScale, h);
        // Reserve sway margin so even at maximum ocean-current swing it never touches 12-14 m tunnel zone
        const swayMargin = Math.pow(h, 1.38) * (1.8 + height * 0.022) * swayScale;
        if (sampler.minDistXYZ(p.x, p.y, p.z) < minReqClear + swayMargin * 0.35) {
          ok = false;
          break;
        }
        // Extra whale corridor cushion right over glass roof (|right| < 18, up in 7..25)
        const relY = p.y - f.pos.y;
        const relR = Math.abs((p.x - f.pos.x) * f.right.x + (p.z - f.pos.z) * f.right.z);
        if (tier === 1 && relY > 4.0 && relY < 26.0 && relR < 17.5) {
          ok = false;
          break;
        }
      }
      if (ok) break;
      archStrength *= 0.62;
      archX = (inwardX / iLen) * archStrength;
      archZ = (inwardZ / iLen) * archStrength;
    }

    // Final hard clearance gate
    for (let k = 0; k <= 10; k++) {
      const p = evalKelpSpineJS(basePos, height, archX, archZ, phase, swayScale, k / 10);
      if (sampler.minDistXYZ(p.x, p.y, p.z) < 14.5) return null;
    }

    const radius =
      tier === 1
        ? lerp(0.58, 1.08, Math.pow(rng(), 0.72))
        : tier === 2
        ? lerp(0.46, 0.88, rng())
        : lerp(0.52, 0.96, rng());

    const col = {
      s,
      side,
      tier,
      basePos,
      height,
      archX,
      archZ,
      phase,
      swayScale,
      radius,
      ripeness: rng(),
      hasCompanion: tier === 1 ? rng() < 0.85 : tier === 2 ? rng() < 0.45 : false,
      companionPhase: rng() * Math.PI * 2.0,
      hasHoldfast: tier <= 2
    };
    columns.push(col);
    return col;
  }

  // Tier 1: 54 rhythmic Gothic cathedral nave arch pairs along s = 0.178 .. 0.382 (~108 hero columns)
  // Kept strictly >= 22.5 m laterally so even lush fronds & whales keep the glass tunnel completely unobstructed!
  const archPairs = 54;
  for (let i = 0; i < archPairs; i++) {
    const u = i / (archPairs - 1);
    const s = lerp(0.178, 0.382, u) + (rng() - 0.5) * 0.0014;
    const distL = lerp(22.5, 32.0, rng());
    const distR = lerp(22.5, 32.0, rng());
    const archL = lerp(16.0, 27.5, rng());
    const archR = lerp(16.0, 27.5, rng());
    const fwdBias = (rng() - 0.5) * 0.32;
    const colL = tryAddColumn(s, -distL, 1, archL, fwdBias);
    const colR = tryAddColumn(s + (rng() - 0.5) * 0.0012, distR, 1, archR, -fwdBias * 0.7);
    if (colL || colR) {
      heroArchAnchors.push({ s, left: colL, right: colR });
    }
  }

  // Tier 2: 148 mid-cathedral towering columns
  for (let i = 0; i < 185 && columns.length < 252; i++) {
    const s = lerp(0.172, 0.390, rng());
    const side = rng() < 0.5 ? -1 : 1;
    const rOff = side * lerp(30.0, 68.0, Math.pow(rng(), 0.85));
    const arch = lerp(7.0, 20.0, rng());
    const fwdBias = (rng() - 0.5) * 0.75;
    tryAddColumn(s, rOff, 2, arch, fwdBias);
  }

  // Tier 3: 100 outer ridge silhouette columns
  for (let i = 0; i < 140 && columns.length < 348; i++) {
    const s = lerp(0.170, 0.392, rng());
    const side = rng() < 0.5 ? -1 : 1;
    const rOff = side * lerp(68.0, 142.0, Math.pow(rng(), 0.82));
    const arch = lerp(5.0, 17.0, rng());
    const fwdBias = (rng() - 0.5) * 0.9;
    tryAddColumn(s, rOff, 3, arch, fwdBias);
  }

  const colCount = columns.length;

  // --- 2. Build Main Kelp Stipes (InstancedMesh, custom sway + translucent rim shader) ---
  const stipeGeo = createStipeGeometry(18, 7);
  const sBaseArr = new Float32Array(colCount * 4); // xyz + height
  const sArchArr = new Float32Array(colCount * 4); // archXY, phase, swayScale
  const sStyleArr = new Float32Array(colCount * 3); // radius, ripeness, braidFlag

  for (let i = 0; i < colCount; i++) {
    const c = columns[i];
    sBaseArr[i * 4] = c.basePos.x;
    sBaseArr[i * 4 + 1] = c.basePos.y;
    sBaseArr[i * 4 + 2] = c.basePos.z;
    sBaseArr[i * 4 + 3] = c.height;

    sArchArr[i * 4] = c.archX;
    sArchArr[i * 4 + 1] = c.archZ;
    sArchArr[i * 4 + 2] = c.phase;
    sArchArr[i * 4 + 3] = c.swayScale;

    sStyleArr[i * 3] = c.radius;
    sStyleArr[i * 3 + 1] = c.ripeness;
    sStyleArr[i * 3 + 2] = 0.0;
  }

  stipeGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(sBaseArr, 4));
  stipeGeo.setAttribute('aArch', new THREE.InstancedBufferAttribute(sArchArr, 4));
  stipeGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(sStyleArr, 3));

  const stipeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uSunDir: uniforms.uSunDir
    },
    vertexShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      attribute vec4 aBase;
      attribute vec4 aArch;
      attribute vec3 aStyle; // x = radius, y = ripeness, z = braidSign (0 for main, +-1 for companion vine)
      uniform float uTime;

      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      varying float vRipeness;
      varying float vH;

      void main() {
        vUv = uv;
        vRipeness = aStyle.y;
        float h = uv.y;
        vH = h;

        vec3 basePos = aBase.xyz;
        float height = aBase.w;
        vec3 spine = kelpSpineOffset(basePos, height, aArch, h, uTime);
        vec3 tanDir = kelpSpineTangent(basePos, height, aArch, h, uTime);

        vec3 refUp = abs(tanDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 sideA = normalize(cross(tanDir, refUp));
        vec3 sideB = cross(sideA, tanDir);

        float rScale = aStyle.x;
        vec3 radial = sideA * position.x + sideB * position.z;
        vec3 offset = radial * rScale;

        // If companion braided vine, wrap helically around main stipe
        if (abs(aStyle.z) > 0.5) {
          float wrapAng = h * 15.0 + aArch.z * 2.0 + aStyle.z * 1.4;
          float wrapRad = rScale * (2.65 + 0.55 * sin(h * 11.0)) * (1.0 - 0.35 * h);
          offset += (sideA * cos(wrapAng) + sideB * sin(wrapAng)) * wrapRad;
        }

        vec3 worldPos = basePos + spine + offset;
        vWPos = worldPos;
        vWNorm = normalize(sideA * normal.x + sideB * normal.z + tanDir * 0.08);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;

      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      varying float vRipeness;
      varying float vH;

      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(uCamPos - vWPos);
        float ndl = max(dot(N, uSunDir), 0.0);
        float backLit = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 2.2);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.6);

        // Longitudinal fibrous waxy bark pattern (deep saturated kelp olive-emerald)
        float rib = 0.5 + 0.5 * sin(vUv.x * 38.0 + vUv.y * 54.0);
        float nodeBand = smoothstep(0.92, 0.99, sin(vUv.y * 120.0));
        vec3 darkBark = mix(vec3(0.018, 0.075, 0.032), vec3(0.042, 0.105, 0.032), vRipeness);
        vec3 midCol = mix(vec3(0.048, 0.195, 0.072), vec3(0.145, 0.215, 0.052), vRipeness);
        vec3 baseCol = mix(darkBark, midCol, 0.34 + 0.44 * vH + 0.22 * rib);
        baseCol = mix(baseCol, vec3(0.14, 0.18, 0.04), nodeBand * 0.35);

        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0) * 0.36;
        float caust = kelpCaustic(vWPos.xz + vWPos.y * 0.25, uTime) * smoothstep(0.15, 0.95, vH);
        float upperSun = smoothstep(-245.0, -40.0, vWPos.y);

        vec3 col = baseCol * (0.28 + 0.72 * ndl * (0.40 + 0.60 * upperSun));
        col += mix(vec3(0.06, 0.42, 0.20), vec3(0.46, 0.44, 0.08), vRipeness) * (rim * (0.34 + 0.48 * upperSun) + backLit * 0.24 * vH);
        col += vec3(0.42, 0.78, 0.46) * spec * (0.42 + 0.58 * upperSun);
        col += vec3(0.14, 0.52, 0.28) * caust * 0.18 * upperSun;

        col = applyKelpFog(col, vWPos, uCamPos, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const stipeMesh = new THREE.InstancedMesh(stipeGeo, stipeMat, colCount);
  stipeMesh.name = 'kelp_stipes_main';
  stipeMesh.frustumCulled = false;
  group.add(stipeMesh);

  // --- 3. Braided companion slender vines wrapping hero & midground columns ---
  const compCols = columns.filter((c) => c.hasCompanion);
  const compCount = compCols.length;
  const compGeo = createStipeGeometry(14, 5);
  const cBaseArr = new Float32Array(compCount * 4);
  const cArchArr = new Float32Array(compCount * 4);
  const cStyleArr = new Float32Array(compCount * 3);

  for (let i = 0; i < compCount; i++) {
    const c = compCols[i];
    cBaseArr[i * 4] = c.basePos.x;
    cBaseArr[i * 4 + 1] = c.basePos.y;
    cBaseArr[i * 4 + 2] = c.basePos.z;
    cBaseArr[i * 4 + 3] = c.height * lerp(0.84, 0.98, rng());

    cArchArr[i * 4] = c.archX;
    cArchArr[i * 4 + 1] = c.archZ;
    cArchArr[i * 4 + 2] = c.phase;
    cArchArr[i * 4 + 3] = c.swayScale;

    cStyleArr[i * 3] = c.radius * 0.36;
    cStyleArr[i * 3 + 1] = clamp(c.ripeness + (rng() - 0.5) * 0.25, 0, 1);
    cStyleArr[i * 3 + 2] = rng() < 0.5 ? 1.0 : -1.0;
  }

  compGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(cBaseArr, 4));
  compGeo.setAttribute('aArch', new THREE.InstancedBufferAttribute(cArchArr, 4));
  compGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(cStyleArr, 3));
  const compMesh = new THREE.InstancedMesh(compGeo, stipeMat, compCount);
  compMesh.name = 'kelp_stipes_braided';
  compMesh.frustumCulled = false;
  group.add(compMesh);

  // --- 4. Sculpted Holdfast Root Cones ---
  const hfCols = columns.filter((c) => c.hasHoldfast);
  const hfGeo = createHoldfastGeometry(rng);
  const hfMat = new THREE.MeshStandardMaterial({
    color: 0x3b5226,
    roughness: 0.78,
    metalness: 0.04,
    emissive: 0x0a2212,
    emissiveIntensity: 0.72
  });
  const hfMesh = new THREE.InstancedMesh(hfGeo, hfMat, hfCols.length);
  hfMesh.name = 'kelp_holdfasts';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < hfCols.length; i++) {
    const c = hfCols[i];
    dummy.position.set(c.basePos.x, c.basePos.y + 0.85, c.basePos.z);
    dummy.rotation.set(0, c.phase, 0);
    const sc = c.radius * 1.95;
    dummy.scale.set(sc, sc * 1.05, sc);
    dummy.updateMatrix();
    hfMesh.setMatrixAt(i, dummy.matrix);
  }
  hfMesh.instanceMatrix.needsUpdate = true;
  group.add(hfMesh);

  // --- 5. Plan Frond Nodes & Gas Bladder Nodes (100% locked to exact parent stipes!) ---
  const frondNodes = [];
  const bladderNodes = [];
  const GOLDEN_ANGLE = 2.3999632;

  for (let ci = 0; ci < colCount; ci++) {
    const c = columns[ci];
    const nFronds = c.tier === 1 ? 36 : c.tier === 2 ? 22 : 13;
    const baseYaw = c.phase * 1.7;
    for (let k = 0; k < nFronds; k++) {
      const f = k / Math.max(1, nFronds - 1);
      // Lush canopy curtain biased toward upper arches while keeping tunnel/camera corridor wide open!
      const hOnStalk = lerp(0.12, 0.99, Math.pow(f, 0.68));
      const yaw = baseYaw + k * GOLDEN_ANGLE + (rng() - 0.5) * 0.25;
      const pitch = lerp(-0.34, 0.26, hOnStalk) + (rng() - 0.5) * 0.24;
      let bladeLen =
        c.tier === 1
          ? lerp(4.8, 11.4, smoothstep(0.12, 0.85, hOnStalk)) * lerp(0.84, 1.18, rng())
          : c.tier === 2
          ? lerp(6.8, 14.2, smoothstep(0.12, 0.85, hOnStalk)) * lerp(0.85, 1.22, rng())
          : lerp(8.8, 16.5, smoothstep(0.12, 0.85, hOnStalk)) * lerp(0.85, 1.22, rng());
      // On inner colonnade below the whale/camera vault, trim blades gently so nothing swipes across the lens or glass
      if (c.tier === 1 && hOnStalk < 0.45) {
        bladeLen = Math.min(bladeLen, lerp(5.2, 7.2, hOnStalk / 0.45));
      }
      const bladeWid = lerp(0.88, 1.32, rng());
      const ripeness = clamp(c.ripeness * 0.42 + hOnStalk * 0.58 + (rng() - 0.5) * 0.20, 0, 1);

      const node = {
        c,
        hOnStalk,
        yaw,
        pitch,
        bladeLen,
        bladeWid,
        ripeness,
        flutterPhase: rng() * Math.PI * 2.0
      };
      frondNodes.push(node);

      // Glossy golden gas bladders at junctions on hero Tier 1 (every node up to 3,600 cap) and Tier 2
      if ((c.tier === 1 && k % 1 === 0) || (c.tier === 2 && k % 3 === 0)) {
        bladderNodes.push(node);
      }
    }
  }

  // --- 6. Build Translucent Serrated Golden-Green Fronds (InstancedMesh) ---
  const frondCount = frondNodes.length;
  const frondGeo = createFrondGeometry(10, 2);

  const fBase = new Float32Array(frondCount * 4);
  const fArch = new Float32Array(frondCount * 4);
  const fNode = new Float32Array(frondCount * 4);   // hOnStalk, yaw, pitch, bladeLen
  const fExtra = new Float32Array(frondCount * 4);  // stipeRadius, bladeWid, ripeness, flutterPhase

  for (let i = 0; i < frondCount; i++) {
    const n = frondNodes[i];
    const c = n.c;
    fBase[i * 4] = c.basePos.x;
    fBase[i * 4 + 1] = c.basePos.y;
    fBase[i * 4 + 2] = c.basePos.z;
    fBase[i * 4 + 3] = c.height;

    fArch[i * 4] = c.archX;
    fArch[i * 4 + 1] = c.archZ;
    fArch[i * 4 + 2] = c.phase;
    fArch[i * 4 + 3] = c.swayScale;

    fNode[i * 4] = n.hOnStalk;
    fNode[i * 4 + 1] = n.yaw;
    fNode[i * 4 + 2] = n.pitch;
    fNode[i * 4 + 3] = n.bladeLen;

    fExtra[i * 4] = c.radius * lerp(1.0, 0.28, Math.pow(n.hOnStalk, 0.85));
    fExtra[i * 4 + 1] = n.bladeWid;
    fExtra[i * 4 + 2] = n.ripeness;
    fExtra[i * 4 + 3] = n.flutterPhase;
  }

  frondGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(fBase, 4));
  frondGeo.setAttribute('aArch', new THREE.InstancedBufferAttribute(fArch, 4));
  frondGeo.setAttribute('aNode', new THREE.InstancedBufferAttribute(fNode, 4));
  frondGeo.setAttribute('aExtra', new THREE.InstancedBufferAttribute(fExtra, 4));

  const frondMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uSunDir: uniforms.uSunDir
    },
    vertexShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      attribute vec4 aBase;
      attribute vec4 aArch;
      attribute vec4 aNode;   // x=hOnStalk, y=yaw, z=pitch, w=bladeLen
      attribute vec4 aExtra;  // x=stipeRad, y=bladeWid, z=ripeness, w=flutterPhase
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vRipeness;
      varying float vH;
      varying float vSeed;

      void main() {
        vUv = uv;
        float h = aNode.x;
        float yaw = aNode.y;
        float pitch = aNode.z;
        float bladeLen = aNode.w;
        float stipeRad = aExtra.x;
        float bladeWid = aExtra.y;
        vRipeness = aExtra.z;
        vH = h;
        vSeed = aExtra.w;

        vec3 basePos = aBase.xyz;
        float height = aBase.w;
        vec3 spine = kelpSpineOffset(basePos, height, aArch, h, uTime);
        vec3 tanDir = kelpSpineTangent(basePos, height, aArch, h, uTime);

        vec3 refUp = abs(tanDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 sideA = normalize(cross(tanDir, refUp));
        vec3 sideB = cross(sideA, tanDir);

        vec3 outDir = sideA * cos(yaw) + sideB * sin(yaw);
        vec3 bladeRight = normalize(cross(outDir, tanDir));

        // Pitch outDir relative to local spine tangent
        float cp = cos(pitch), sp = sin(pitch);
        vec3 dirLen = normalize(outDir * cp + tanDir * sp);
        vec3 bladeUp = normalize(cross(bladeRight, dirLen));

        // Organic traveling water-current wave flutter along the frond blade
        float u = position.x;
        float wAmp = bladeLen * (0.045 + 0.145 * pow(u, 1.25));
        float waveA = sin(uTime * 1.95 - u * 5.8 + vSeed);
        float waveB = sin(uTime * 3.10 - u * 9.6 + vSeed * 1.9 + (uv.y - 0.5) * 2.2);
        float waveY = (waveA * 0.72 + waveB * 0.28) * wAmp;
        float waveZ = cos(uTime * 1.35 - u * 4.2 + vSeed * 0.7) * wAmp * 0.55;

        // Subtle twist near blade tip
        float twist = sin(uTime * 1.1 + vSeed) * u * 0.35;
        vec3 locUp = bladeUp * cos(twist) + bladeRight * sin(twist);
        vec3 locRight = bladeRight * cos(twist) - bladeUp * sin(twist);

        // Attach blade base just past the stipe radius (meets gas bladder tip cleanly!)
        vec3 anchor = basePos + spine + outDir * (stipeRad + 0.38);
        vec3 localOff =
          dirLen * (position.x * bladeLen) +
          locUp * (position.y * bladeLen + waveY) +
          locRight * (position.z * bladeLen * bladeWid + waveZ);

        vec3 worldPos = anchor + localOff;
        vWPos = worldPos;

        // Perturb vertex normal with traveling wave slope
        float slope = -5.8 * cos(uTime * 1.95 - u * 5.8 + vSeed) * 0.16 * pow(u, 0.8);
        vec3 wn = normalize(
          dirLen * (normal.x - slope) +
          locUp * normal.y +
          locRight * (normal.z * 0.85)
        );
        vWNorm = wn;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vRipeness;
      varying float vH;
      varying float vSeed;

      void main() {
        float u = vUv.x;
        float dv = abs(vUv.y - 0.5) * 2.0; // 0 = midrib, 1 = outer mesh margin

        // Crisp refined serrated ribbon blade silhouette (delicate organic kelp teeth!)
        float lance = sin(pow(clamp(u, 0.0, 1.0), 0.55) * 3.1415926) * (1.0 - 0.14 * u);
        float serration = sin(u * 96.0 + vSeed * 3.0) * 0.062 * smoothstep(0.06, 0.22, u) * (1.0 - smoothstep(0.82, 1.0, u));
        float bladeMask = (lance * 0.82 + serration) - dv;
        if (bladeMask < 0.02) discard;

        // Subtle organic bullae wrinkles (avoid harsh zebra chevron stripes)
        float corrug = sin(u * 48.0 - dv * 9.5 + sin(vSeed) * 2.0) * 0.5 + 0.5;
        float midrib = exp(-dv * 9.0);
        float edgeThin = smoothstep(0.32, 0.90, dv / max(0.15, lance * 0.82));

        vec3 V = normalize(uCamPos - vWPos);
        vec3 N = normalize(vWNorm);
        if (!gl_FrontFacing) N = -N;
        N = normalize(N + vec3(0.0, (corrug - 0.5) * 0.20, 0.0));

        float ndl = max(dot(N, uSunDir), 0.0);
        float sunThrough = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 2.1);
        float topCatch = smoothstep(-0.25, 0.85, dot(N, uSunDir));
        float upperDepth = smoothstep(-255.0, -35.0, vWPos.y);
        float canopyBoost = smoothstep(0.20, 0.95, vH);

        // DEEP jewel-toned emerald & honey-amber kelp (never bleached pastel yellow under ACES/bloom!)
        vec3 emeraldBase = vec3(0.022, 0.175, 0.070);
        vec3 goldenBase  = vec3(0.195, 0.255, 0.032);
        vec3 leafAlbedo  = mix(emeraldBase, goldenBase, vRipeness * 0.65 + edgeThin * 0.30);
        leafAlbedo *= 0.84 + 0.24 * corrug;
        leafAlbedo = mix(leafAlbedo, vec3(0.28, 0.36, 0.06), midrib * 0.34);

        // Rich stained-glass backlit subsurface glow focused on thin serrated margins & canopy arches
        vec3 transColor = mix(vec3(0.08, 0.58, 0.22), vec3(0.76, 0.52, 0.055), clamp(vRipeness * 0.62 + edgeThin * 0.48 + canopyBoost * 0.25, 0.0, 1.0));
        float sss = (0.20 + 0.68 * sunThrough) * (0.42 + 0.58 * edgeThin + 0.18 * corrug) * (0.38 + 0.62 * upperDepth) * (0.45 + 0.55 * canopyBoost);

        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 40.0) * 0.26 * (0.40 + 0.60 * upperDepth);
        float caust = kelpCaustic(vWPos.xz * 1.15 + vWPos.y * 0.2, uTime);

        vec3 col = leafAlbedo * (0.32 + 0.78 * ndl * (0.38 + 0.62 * upperDepth) + 0.22 * topCatch);
        col += transColor * sss * 0.56;
        col += vec3(0.45, 0.82, 0.34) * spec;
        col += vec3(0.18, 0.60, 0.26) * caust * 0.16 * upperDepth;

        col = applyKelpFog(col, vWPos, uCamPos, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const frondMesh = new THREE.InstancedMesh(frondGeo, frondMat, frondCount);
  frondMesh.name = 'kelp_fronds_serrated';
  frondMesh.frustumCulled = false;
  group.add(frondMesh);

  // --- 7. Glossy Golden-Amber Pneumatocyst Gas Bladders (100% locked to frond bases!) ---
  const bCount = bladderNodes.length;
  const bladderGeo = createBladderGeometry();
  const bBase = new Float32Array(bCount * 4);
  const bArch = new Float32Array(bCount * 4);
  const bNode = new Float32Array(bCount * 4); // hOnStalk, yaw, pitch, scale
  const bExtra = new Float32Array(bCount * 3); // stipeRad, ripeness, phase

  for (let i = 0; i < bCount; i++) {
    const n = bladderNodes[i];
    const c = n.c;
    bBase[i * 4] = c.basePos.x;
    bBase[i * 4 + 1] = c.basePos.y;
    bBase[i * 4 + 2] = c.basePos.z;
    bBase[i * 4 + 3] = c.height;

    bArch[i * 4] = c.archX;
    bArch[i * 4 + 1] = c.archZ;
    bArch[i * 4 + 2] = c.phase;
    bArch[i * 4 + 3] = c.swayScale;

    bNode[i * 4] = n.hOnStalk;
    bNode[i * 4 + 1] = n.yaw;
    bNode[i * 4 + 2] = n.pitch;
    bNode[i * 4 + 3] = lerp(0.50, 0.86, clamp(n.bladeLen / 11.0, 0, 1));

    bExtra[i * 3] = c.radius * lerp(1.0, 0.28, Math.pow(n.hOnStalk, 0.85));
    bExtra[i * 3 + 1] = n.ripeness;
    bExtra[i * 3 + 2] = n.flutterPhase;
  }

  bladderGeo.setAttribute('aBase', new THREE.InstancedBufferAttribute(bBase, 4));
  bladderGeo.setAttribute('aArch', new THREE.InstancedBufferAttribute(bArch, 4));
  bladderGeo.setAttribute('aNode', new THREE.InstancedBufferAttribute(bNode, 4));
  bladderGeo.setAttribute('aExtra', new THREE.InstancedBufferAttribute(bExtra, 3));

  const bladderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uSunDir: uniforms.uSunDir
    },
    vertexShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      attribute vec4 aBase;
      attribute vec4 aArch;
      attribute vec4 aNode;   // h, yaw, pitch, scale
      attribute vec3 aExtra;  // stipeRad, ripeness, phase
      uniform float uTime;

      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vRipeness;

      void main() {
        float h = aNode.x;
        float yaw = aNode.y;
        float pitch = aNode.z;
        float sc = aNode.w;
        float stipeRad = aExtra.x;
        vRipeness = aExtra.y;

        vec3 basePos = aBase.xyz;
        float height = aBase.w;
        vec3 spine = kelpSpineOffset(basePos, height, aArch, h, uTime);
        vec3 tanDir = kelpSpineTangent(basePos, height, aArch, h, uTime);

        vec3 refUp = abs(tanDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 sideA = normalize(cross(tanDir, refUp));
        vec3 sideB = cross(sideA, tanDir);

        vec3 outDir = sideA * cos(yaw) + sideB * sin(yaw);
        vec3 bladeRight = normalize(cross(outDir, tanDir));
        float cp = cos(pitch), sp = sin(pitch);
        vec3 dirLen = normalize(outDir * cp + tanDir * sp);
        vec3 bladeUp = normalize(cross(bladeRight, dirLen));

        vec3 anchor = basePos + spine + outDir * (stipeRad * 0.85);
        vec3 worldPos = anchor + (dirLen * position.x + bladeUp * position.y + bladeRight * position.z) * sc;
        vWPos = worldPos;
        vWNorm = normalize(dirLen * normal.x + bladeUp * normal.y + bladeRight * normal.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      uniform vec3 uCamPos;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;

      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vRipeness;

      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(uCamPos - vWPos);
        vec3 H = normalize(uSunDir + V);
        float ndl = max(dot(N, uSunDir), 0.0);
        float spec = pow(max(dot(N, H), 0.0), 64.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        float upperDepth = smoothstep(-250.0, -35.0, vWPos.y);

        // Plump translucent honey-amber / olive pear bladder (glossy wet gem accent!)
        vec3 col = mix(vec3(0.14, 0.24, 0.03), vec3(0.48, 0.29, 0.03), 0.35 + 0.65 * vRipeness);
        col *= 0.35 + 0.72 * ndl * (0.4 + 0.6 * upperDepth);
        col += vec3(0.82, 0.56, 0.10) * rim * (0.42 + 0.38 * upperDepth);
        col += vec3(1.0, 0.94, 0.70) * spec * 0.92;

        col = applyKelpFog(col, vWPos, uCamPos, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const bladderMesh = new THREE.InstancedMesh(bladderGeo, bladderMat, bCount);
  bladderMesh.name = 'kelp_gas_bladders';
  bladderMesh.frustumCulled = false;
  group.add(bladderMesh);

  return {
    group,
    columns,
    heroArchAnchors,
    stats: {
      columns: colCount,
      braided: compCount,
      holdfasts: hfCols.length,
      fronds: frondCount,
      bladders: bCount
    },
    update(t, camPos, fogColor, fogDensity, sunDir) {
      uniforms.uTime.value = t;
      if (camPos) uniforms.uCamPos.value.copy(camPos);
      if (fogColor) uniforms.uFogColor.value.copy(fogColor);
      if (fogDensity !== undefined) uniforms.uFogDensity.value = fogDensity;
      if (sunDir) uniforms.uSunDir.value.copy(sunDir).normalize();
    }
  };
}
