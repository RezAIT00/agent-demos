import * as THREE from 'three';
import {
  S_CORE_START,
  CLEAR_SOLID,
  GLSL_FOG_NOISE,
  pickPalette,
  range
} from './palette.js';

// Generate crisp lacy recursive gorgonian sea-fan filigree CanvasTexture (alpha + luminescence mask)
function createCoralFanTexture(seedRng) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const segments = [];

  function branch(x, y, angle, len, width, depth) {
    if (depth <= 0 || len < 7) return;
    const curve = (seedRng() - 0.5) * 0.16;
    const x2 = x + Math.sin(angle + curve) * len;
    const y2 = y - Math.cos(angle + curve) * len;
    const cx = (x + x2) * 0.5 + Math.cos(angle) * len * curve * 1.4;
    const cy = (y + y2) * 0.5 + Math.sin(angle) * len * curve * 1.4;

    segments.push({ x, y, cx, cy, x2, y2, width, depth });

    const spread = 0.28 + seedRng() * 0.26;
    const shrink = 0.72 + seedRng() * 0.12;
    // Slight inward fan taper so overall silhouette forms a delicate cathedral fan
    const bias = -angle * 0.16;
    branch(x2, y2, angle - spread + bias, len * shrink, width * 0.72, depth - 1);
    branch(x2, y2, angle + spread + bias, len * shrink, width * 0.72, depth - 1);
    if (depth >= 4 && seedRng() < 0.45) {
      branch(x2, y2, angle + (seedRng() - 0.5) * 0.24, len * (shrink * 0.88), width * 0.65, depth - 2);
    }
  }

  branch(size * 0.5, size * 0.97, 0.0, size * 0.22, 14.0, 6);

  // Soft lacy cross-webbing anastomoses (authentic gorgonian lattice!)
  ctx.strokeStyle = 'rgba(200,255,255,0.42)';
  ctx.lineCap = 'round';
  for (let i = 0; i < segments.length; i += 2) {
    const a = segments[i];
    if (a.depth > 3) continue;
    for (let j = i + 1; j < Math.min(segments.length, i + 18); j++) {
      const b = segments[j];
      if (b.depth > 3) continue;
      const d = Math.hypot(a.x2 - b.x2, a.y2 - b.y2);
      if (d > 10 && d < 40) {
        ctx.lineWidth = 1.6 + seedRng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(a.x2, a.y2);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }
    }
  }

  // Main structural branches: bright white core + soft outer bloom halo
  for (const pass of [
    { mul: 2.2, alpha: 0.28 },
    { mul: 1.0, alpha: 0.96 }
  ]) {
    ctx.strokeStyle = `rgba(255,255,255,${pass.alpha})`;
    for (const s of segments) {
      ctx.lineWidth = Math.max(1.2, s.width * pass.mul);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(s.cx, s.cy, s.x2, s.y2);
      ctx.stroke();
    }
  }

  // Luminous polyp bead clusters along fine outer twigs
  for (const s of segments) {
    if (s.depth <= 3) {
      const dots = 3;
      for (let k = 0; k < dots; k++) {
        const t = k / dots;
        const px = s.x + (s.x2 - s.x) * t + (seedRng() - 0.5) * 8;
        const py = s.y + (s.y2 - s.y) * t + (seedRng() - 0.5) * 8;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + seedRng() * 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Sculpted deep-sea basalt holdfast mound (crown at y=0, broad skirt sinking deep to y=-24)
function buildMoundGeometry() {
  const geo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.72);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    // Organic terraced volcanic ridge roughness
    const n1 = Math.sin(ang * 3.0 + y * 2.2) * 0.16;
    const n2 = Math.cos(ang * 5.0 - y * 4.1) * 0.08;
    const crag = 1.0 + (n1 + n2) * (0.4 + 0.6 * r);
    const ny = y > 0 ? y * 0.42 : y * 1.95; // flat-ish rocky shelf crown, deep anchor skirt
    pos.setXYZ(i, x * crag, ny - 0.42, z * crag);
  }
  geo.computeVertexNormals();
  return geo;
}

// Feathery bioluminescent sea-pen colony (arching central stalk + 16 pairs of curved glowing plumes)
function buildSeaPenGeometry() {
  const positions = [];
  const uv2 = [];
  const indices = [];

  let vBase = 0;

  // Central arching rachis stalk (y: 0 -> 1)
  const sSegs = 14;
  for (let i = 0; i <= sSegs; i++) {
    const v = i / sSegs;
    const cx = Math.sin(v * Math.PI * 0.75) * 0.12;
    const cy = v;
    const hw = 0.022 * (1.0 - 0.65 * v);
    positions.push(cx - hw, cy, 0, cx + hw, cy, 0);
    uv2.push(0.0, v, 1.0, v);
  }
  for (let i = 0; i < sSegs; i++) {
    const a = vBase + i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  vBase += (sSegs + 1) * 2;

  // 16 bilateral pairs of sweeping feathery plume leaves
  const pairs = 16;
  for (let k = 0; k < pairs; k++) {
    const v = 0.16 + 0.80 * (k / (pairs - 1));
    const cx = Math.sin(v * Math.PI * 0.75) * 0.12;
    const cy = v;
    // Graceful quill silhouette: widest around v = 0.56, tapering cleanly to top tip
    const env = Math.sin(Math.pow((v - 0.12) / 0.86, 0.85) * Math.PI);
    const frondLen = (0.08 + 0.34 * Math.max(0.05, env));
    const frondW = 0.026 + 0.028 * Math.max(0.0, env);

    for (const side of [-1, 1]) {
      const fSegs = 4;
      for (let j = 0; j <= fSegs; j++) {
        const u = j / fSegs;
        const px = cx + side * u * frondLen;
        const py = cy + Math.sin(u * Math.PI * 0.65) * frondLen * 0.38;
        const pz = side * Math.sin(u * 2.2 + k * 0.5) * 0.045;
        const hw = frondW * (1.0 - 0.75 * u * u);
        positions.push(px, py - hw * 0.55, pz - hw * 0.45);
        positions.push(px, py + hw * 0.55, pz + hw * 0.45);
        uv2.push(u, v, u, v);
      }
      for (let j = 0; j < fSegs; j++) {
        const a = vBase + j * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      vBase += (fSegs + 1) * 2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aUV2', new THREE.Float32BufferAttribute(uv2, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 0.9);
  return geo;
}

// Gracefully cupped 3D coral fan geometry (curved double-winged organic lattice sheet)
function buildCuppedFanGeometry() {
  const segX = 10;
  const segY = 10;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2.0; // -1..+1
      // Gently cupped scalloped fan curve for genuine 3D parallax
      const z = -sx * sx * 0.22 * v + Math.sin(u * Math.PI * 3.0) * 0.06 * v;
      const x = sx * 0.52;
      const y = v;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const row = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 0.9);
  return geo;
}

// Deep-sea glass sponge chalice (Euplectella Venus' flower basket)
function buildGlassSpongeGeometry() {
  const radialSegs = 24;
  const heightSegs = 20;
  const positions = [];
  const uv2 = [];
  const indices = [];

  for (let iv = 0; iv <= heightSegs; iv++) {
    const v = iv / heightSegs;
    const r = (0.14 + 0.12 * Math.sin(v * Math.PI * 0.85) + 0.08 * Math.pow(v, 2.5));
    const swayX = Math.sin(v * Math.PI * 1.1) * 0.08;
    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const th = u * Math.PI * 2;
      const flute = 1.0 + 0.06 * Math.cos(th * 8.0);
      positions.push(swayX + Math.cos(th) * r * flute, v, Math.sin(th) * r * flute);
      uv2.push(u, v);
    }
  }
  const row = radialSegs + 1;
  for (let iv = 0; iv < heightSegs; iv++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = iv * row + ir;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aUV2', new THREE.Float32BufferAttribute(uv2, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 0.7);
  return geo;
}

export function createSeabedEcosystem({ rng, trackCache, palettes }) {
  const group = new THREE.Group();
  group.name = 'biolum_seabed_ecosystem';

  // --- 1) ANCHORED VOLCANIC HOLDFAST MOUNDS (68 dark sculpted shelves flanking the trench) ---
  const moundData = [];
  for (let i = 0; i < 68; i++) {
    const s = range(rng, S_CORE_START, 0.735); // fade out as tunnel launches upward into open water
    const side = i % 2 === 0 ? -1 : 1;
    const r = side * range(rng, 19.5, 64.0);
    const u = range(rng, -26.0, -19.5);
    const pos = trackCache.point(s, r, u);
    if (trackCache.minDistToTrack(pos, s) < CLEAR_SOLID) continue;
    const sx = range(rng, 8.0, 20.0);
    const sy = range(rng, 7.5, 14.0);
    const sz = range(rng, 8.5, 22.0);
    moundData.push({
      pos,
      sx, sy, sz,
      ry: range(rng, 0, Math.PI * 2),
      palette: pickPalette(rng, [0.40, 0.20, 0.20, 0.08, 0.12])
    });
  }

  const moundGeo = buildMoundGeometry();
  const mn = moundData.length;
  const mCore = new Float32Array(mn * 3);
  for (let i = 0; i < mn; i++) {
    mCore[i * 3] = moundData[i].palette.core.r;
    mCore[i * 3 + 1] = moundData[i].palette.core.g;
    mCore[i * 3 + 2] = moundData[i].palette.core.b;
  }
  moundGeo.setAttribute('aVeinColor', new THREE.InstancedBufferAttribute(mCore, 3));

  const moundMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0024 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aVeinColor;
      varying vec3 vPosL;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vVeinColor;
      varying float vDist;
      void main() {
        vec4 mvPos = instanceMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;
        vPosL = position;
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vVeinColor = aVeinColor;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;
      varying vec3 vPosL;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vVeinColor;
      varying float vDist;
      ${GLSL_FOG_NOISE}
      void main() {
        vec3 N = normalize(vNormalW);
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 2.8);
        float upFace = smoothstep(-0.1, 0.8, N.y);
        // Subtle basalt grain & glowing bioluminescent microbial moss veins near the top shelves
        float vein = sin(vPosL.x * 16.0 + sin(vPosL.z * 11.0) * 1.8) * cos(vPosL.z * 14.0 - vPosL.y * 9.0);
        float veinMask = smoothstep(0.62, 0.92, vein) * upFace;
        float pulse = 0.65 + 0.35 * sin(uTime * 0.9 + vPosL.x * 4.0 + vPosL.z * 3.0);
        vec3 rock = vec3(0.008, 0.012, 0.026) * (0.5 + 0.65 * upFace);
        vec3 col = rock + vVeinColor * (veinMask * 0.42 * pulse + fresnel * upFace * 0.16);
        col = biolumToneFade(col, vDist, uFogDensity, false);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: false
  });

  const moundMesh = new THREE.InstancedMesh(moundGeo, moundMat, mn);
  moundMesh.name = 'biolum_basalt_mounds';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < mn; i++) {
    const m = moundData[i];
    dummy.position.copy(m.pos);
    dummy.rotation.set(0, m.ry, 0);
    dummy.scale.set(m.sx, m.sy, m.sz);
    dummy.updateMatrix();
    moundMesh.setMatrixAt(i, dummy.matrix);
  }
  moundMesh.instanceMatrix.needsUpdate = true;
  group.add(moundMesh);

  // Helper: pick an anchored crown point on one of the basalt mounds
  const sampleMoundTop = (m) => {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * 0.62;
    const lx = Math.cos(a) * rad * m.sx;
    const lz = Math.sin(a) * rad * m.sz;
    // Slight dome slope down from apex at local y = 0
    const ly = -rad * rad * m.sy * 0.16;
    return m.pos.clone().add(new THREE.Vector3(lx, ly, lz));
  };

  // --- 2) GLOWING SEABED SEA-PENS (420 lush feathery glowing meadow colonies) ---
  const penData = [];
  for (let i = 0; i < 420; i++) {
    const m = moundData[Math.floor(rng() * mn)];
    const pos = sampleMoundTop(m);
    const h = range(rng, 5.2, 13.5);
    const tip = pos.clone().add(new THREE.Vector3(0, h, 0));
    if (trackCache.minDistToTrack(tip) < CLEAR_SOLID - 2.5) continue;
    penData.push({
      pos,
      h,
      w: h * range(rng, 0.58, 0.90),
      ry: range(rng, 0, Math.PI * 2),
      tilt: range(rng, -0.18, 0.18),
      phase: range(rng, 0, Math.PI * 2),
      palette: rng() < 0.6 ? m.palette : pickPalette(rng, [0.30, 0.25, 0.18, 0.10, 0.17])
    });
  }

  const penGeo = buildSeaPenGeometry();
  const pn = penData.length;
  const pCore = new Float32Array(pn * 3);
  const pAccent = new Float32Array(pn * 3);
  const pPhase = new Float32Array(pn);
  for (let i = 0; i < pn; i++) {
    pCore[i * 3] = penData[i].palette.core.r; pCore[i * 3 + 1] = penData[i].palette.core.g; pCore[i * 3 + 2] = penData[i].palette.core.b;
    pAccent[i * 3] = penData[i].palette.accent.r; pAccent[i * 3 + 1] = penData[i].palette.accent.g; pAccent[i * 3 + 2] = penData[i].palette.accent.b;
    pPhase[i] = penData[i].phase;
  }
  penGeo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(pCore, 3));
  penGeo.setAttribute('aAccentColor', new THREE.InstancedBufferAttribute(pAccent, 3));
  penGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(pPhase, 1));

  const penMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0024 }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aUV2;
      attribute vec3 aCoreColor;
      attribute vec3 aAccentColor;
      attribute float aPhase;
      uniform float uTime;
      varying vec2 vUV2;
      varying vec3 vCoreColor;
      varying vec3 vAccentColor;
      varying float vPhase;
      varying float vDist;
      void main() {
        vec3 p = position;
        float flex = p.y * p.y;
        p.x += sin(uTime * 1.15 + aPhase + p.y * 2.4) * 0.14 * flex;
        p.z += cos(uTime * 0.92 + aPhase * 1.3 + p.y * 1.9) * 0.11 * flex;
        vec4 mvPos = instanceMatrix * vec4(p, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;
        vUV2 = aUV2;
        vCoreColor = aCoreColor;
        vAccentColor = aAccentColor;
        vPhase = aPhase;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;
      varying vec2 vUV2;
      varying vec3 vCoreColor;
      varying vec3 vAccentColor;
      varying float vPhase;
      varying float vDist;
      ${GLSL_FOG_NOISE}
      void main() {
        float u = vUV2.x;
        float v = vUV2.y;
        float wave = pow(0.5 + 0.5 * sin(v * 10.0 - uTime * 2.1 + vPhase), 3.0);
        float tip = smoothstep(0.15, 0.95, u) * 0.75 + smoothstep(0.2, 0.95, v) * 0.35;
        vec3 col = mix(vCoreColor * 0.55, vAccentColor * 0.95, clamp(tip * 0.65 + wave * 0.45, 0.0, 1.0));
        col *= 0.42 + 0.78 * wave + 0.34 * v;
        float camFade = smoothstep(5.0, 13.0, vDist);
        float alpha = clamp((0.42 + 0.42 * tip + 0.22 * wave) * camFade, 0.0, 0.92);
        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  const penMesh = new THREE.InstancedMesh(penGeo, penMat, pn);
  penMesh.name = 'biolum_sea_pens';
  penMesh.frustumCulled = false;
  penMesh.renderOrder = 2;
  for (let i = 0; i < pn; i++) {
    const p = penData[i];
    dummy.position.copy(p.pos);
    dummy.rotation.set(p.tilt, p.ry, p.tilt * 0.5);
    dummy.scale.set(p.w, p.h, p.w);
    dummy.updateMatrix();
    penMesh.setMatrixAt(i, dummy.matrix);
  }
  penMesh.instanceMatrix.needsUpdate = true;
  group.add(penMesh);

  // --- 3) LUMINOUS DEEP-SEA CORAL FANS (175 cupped lacy gorgonian fans with CanvasTexture filigree) ---
  const fanTex = createCoralFanTexture(rng);
  const fanData = [];
  for (let i = 0; i < 175; i++) {
    const m = moundData[Math.floor(rng() * mn)];
    const pos = sampleMoundTop(m);
    const h = range(rng, 5.5, 16.0);
    const tip = pos.clone().add(new THREE.Vector3(0, h, 0));
    if (trackCache.minDistToTrack(tip) < CLEAR_SOLID - 2.0) continue;
    fanData.push({
      pos,
      h,
      w: h * range(rng, 0.85, 1.25),
      ry: range(rng, 0, Math.PI * 2),
      tilt: range(rng, -0.22, 0.22),
      phase: range(rng, 0, Math.PI * 2),
      palette: pickPalette(rng, [0.28, 0.28, 0.18, 0.12, 0.14])
    });
  }

  const fanGeo = buildCuppedFanGeometry();
  const fn = fanData.length;
  const fCore = new Float32Array(fn * 3);
  const fRim = new Float32Array(fn * 3);
  const fPhase = new Float32Array(fn);
  for (let i = 0; i < fn; i++) {
    fCore[i * 3] = fanData[i].palette.core.r; fCore[i * 3 + 1] = fanData[i].palette.core.g; fCore[i * 3 + 2] = fanData[i].palette.core.b;
    fRim[i * 3] = fanData[i].palette.rim.r; fRim[i * 3 + 1] = fanData[i].palette.rim.g; fRim[i * 3 + 2] = fanData[i].palette.rim.b;
    fPhase[i] = fanData[i].phase;
  }
  fanGeo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(fCore, 3));
  fanGeo.setAttribute('aRimColor', new THREE.InstancedBufferAttribute(fRim, 3));
  fanGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(fPhase, 1));

  const fanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMap: { value: fanTex },
      uFogDensity: { value: 0.0024 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCoreColor;
      attribute vec3 aRimColor;
      attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vCoreColor;
      varying vec3 vRimColor;
      varying float vPhase;
      varying float vDist;
      void main() {
        vec3 p = position;
        float flex = p.y * p.y;
        p.z += sin(uTime * 0.85 + aPhase + p.x * 2.5 + p.y * 2.2) * 0.09 * flex;
        vec4 mvPos = instanceMatrix * vec4(p, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;
        vUv = uv;
        vCoreColor = aCoreColor;
        vRimColor = aRimColor;
        vPhase = aPhase;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uMap;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vCoreColor;
      varying vec3 vRimColor;
      varying float vPhase;
      varying float vDist;
      ${GLSL_FOG_NOISE}
      void main() {
        float mask = texture2D(uMap, vUv).r;
        if (mask < 0.04) discard;
        float pulse = 0.60 + 0.48 * sin(uTime * 1.45 - vUv.y * 5.0 + vPhase);
        vec3 col = mix(vRimColor * 0.62, vCoreColor * 0.98, smoothstep(0.08, 0.85, vUv.y) * 0.7 + mask * 0.3);
        col *= mask * (0.68 + 0.52 * pulse);
        float camFade = smoothstep(5.0, 13.0, vDist);
        float alpha = clamp(mask * 0.88 * camFade, 0.0, 0.94);
        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  const fanMesh = new THREE.InstancedMesh(fanGeo, fanMat, fn);
  fanMesh.name = 'biolum_coral_fans';
  fanMesh.frustumCulled = false;
  fanMesh.renderOrder = 2;
  for (let i = 0; i < fn; i++) {
    const f = fanData[i];
    dummy.position.copy(f.pos);
    dummy.rotation.set(f.tilt, f.ry, 0);
    dummy.scale.set(f.w, f.h, f.w);
    dummy.updateMatrix();
    fanMesh.setMatrixAt(i, dummy.matrix);
  }
  fanMesh.instanceMatrix.needsUpdate = true;
  group.add(fanMesh);

  // --- 4) GLASS SPONGE CHALICES (Euplectella cathedral lattice chimneys, 48 towers) ---
  const spongeData = [];
  for (let i = 0; i < 48; i++) {
    const m = moundData[Math.floor(rng() * mn)];
    const pos = sampleMoundTop(m);
    const h = range(rng, 8.5, 19.0);
    const tip = pos.clone().add(new THREE.Vector3(0, h, 0));
    if (trackCache.minDistToTrack(tip) < CLEAR_SOLID - 2.0) continue;
    spongeData.push({
      pos,
      h,
      r: h * range(rng, 0.28, 0.42),
      ry: range(rng, 0, Math.PI * 2),
      phase: range(rng, 0, Math.PI * 2),
      palette: pickPalette(rng, [0.42, 0.14, 0.26, 0.04, 0.14])
    });
  }

  const spongeGeo = buildGlassSpongeGeometry();
  const sn = spongeData.length;
  const sCore = new Float32Array(sn * 3);
  const sPhase = new Float32Array(sn);
  for (let i = 0; i < sn; i++) {
    sCore[i * 3] = spongeData[i].palette.core.r;
    sCore[i * 3 + 1] = spongeData[i].palette.core.g;
    sCore[i * 3 + 2] = spongeData[i].palette.core.b;
    sPhase[i] = spongeData[i].phase;
  }
  spongeGeo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(sCore, 3));
  spongeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(sPhase, 1));

  const spongeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0024 }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aUV2;
      attribute vec3 aCoreColor;
      attribute float aPhase;
      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vCoreColor;
      varying float vPhase;
      varying float vDist;
      void main() {
        vec4 mvPos = instanceMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;
        vUV2 = aUV2;
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vCoreColor = aCoreColor;
        vPhase = aPhase;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;
      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vCoreColor;
      varying float vPhase;
      varying float vDist;
      ${GLSL_FOG_NOISE}
      void main() {
        float u = vUV2.x;
        float v = vUV2.y;
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 2.0);
        // Helical Euplectella diamond glass lattice
        float d1 = pow(0.5 + 0.5 * sin((u * 8.0 + v * 10.0) * 6.28318), 16.0);
        float d2 = pow(0.5 + 0.5 * sin((u * 8.0 - v * 10.0) * 6.28318), 16.0);
        float rings = pow(0.5 + 0.5 * sin(v * 6.28318 * 12.0), 18.0);
        float lattice = max(max(d1, d2), rings * 0.7);
        float rimLip = exp(-pow((v - 0.98) / 0.04, 2.0));
        float wave = 0.55 + 0.45 * sin(v * 8.0 - uTime * 1.6 + vPhase);
        vec3 col = vCoreColor * (lattice * 0.82 + fresnel * 0.36 + rimLip * 0.9) * wave;
        float camFade = smoothstep(5.0, 13.0, vDist);
        float alpha = clamp((lattice * 0.82 + fresnel * 0.28 + rimLip * 0.75) * camFade, 0.0, 0.95);
        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  const spongeMesh = new THREE.InstancedMesh(spongeGeo, spongeMat, sn);
  spongeMesh.name = 'biolum_glass_sponges';
  spongeMesh.frustumCulled = false;
  spongeMesh.renderOrder = 2;
  for (let i = 0; i < sn; i++) {
    const sp = spongeData[i];
    dummy.position.copy(sp.pos);
    dummy.rotation.set(0, sp.ry, 0);
    dummy.scale.set(sp.r, sp.h, sp.r);
    dummy.updateMatrix();
    spongeMesh.setMatrixAt(i, dummy.matrix);
  }
  spongeMesh.instanceMatrix.needsUpdate = true;
  group.add(spongeMesh);

  const update = (t) => {
    moundMat.uniforms.uTime.value = t;
    penMat.uniforms.uTime.value = t;
    fanMat.uniforms.uTime.value = t;
    spongeMat.uniforms.uTime.value = t;
  };

  return {
    group,
    update,
    counts: { mounds: mn, seaPens: pn, coralFans: fn, glassSponges: sn }
  };
}
