import * as THREE from 'three';

const UP_VEC = new THREE.Vector3(0, 1, 0);

// Sample track densely for exact clearance verification across Zone 3 + neighbors
export function buildTrackSamples(track, s0 = 0.36, s1 = 0.60, count = 160) {
  const samples = [];
  for (let i = 0; i <= count; i++) {
    const s = s0 + (s1 - s0) * (i / count);
    samples.push(track.getFrame(s));
  }
  return samples;
}

export function minDistanceToTrack(worldPos, samples) {
  let minD2 = Infinity;
  let nearest = null;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].pos;
    const dx = worldPos.x - p.x;
    const dy = worldPos.y - p.y;
    const dz = worldPos.z - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < minD2) {
      minD2 = d2;
      nearest = samples[i];
    }
  }
  return { dist: Math.sqrt(minD2), nearest };
}

// Horizontal yaw frame orthogonal to track tangent (so towers stay vertical, gantries square to track)
export function getHorizontalFrame(trackFrame) {
  const flatTan = new THREE.Vector3(trackFrame.tangent.x, 0, trackFrame.tangent.z);
  if (flatTan.lengthSq() < 1e-6) flatTan.set(0, 0, 1);
  flatTan.normalize();
  const flatRight = new THREE.Vector3().crossVectors(UP_VEC, flatTan).normalize();
  // right x up = -tan; makeBasis(right, up, tan) is right-handed because right x up = -tan? Wait:
  // In track.js: right = worldUp x tan => right x worldUp = -tan... wait check cross product:
  // (0,1,0) x (0,0,1) = (1,0,0). (1,0,0) x (0,1,0) = (0,0,1) -> RIGHT-HANDED!
  const mat = new THREE.Matrix4().makeBasis(flatRight, UP_VEC, flatTan);
  const quat = new THREE.Quaternion().setFromRotationMatrix(mat);
  return { pos: trackFrame.pos.clone(), right: flatRight, up: UP_VEC.clone(), tangent: flatTan, quat };
}

// Build a single merged 3D tubular geodesic dome lattice BufferGeometry (upper hemisphere)
export function buildGeodesicStrutGeometry(radius = 1, detail = 2, tubeRadius = 0.025) {
  const ico = new THREE.IcosahedronGeometry(radius, detail);
  const posAttr = ico.attributes.position;
  const edgeMap = new Map();

  const keyPt = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cutoff = -0.06 * radius;

  const addEdge = (a, b) => {
    if (a.y < cutoff && b.y < cutoff) return;
    const ka = keyPt(a.x, a.y, a.z);
    const kb = keyPt(b.x, b.y, b.z);
    const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    if (!edgeMap.has(key)) edgeMap.set(key, [a.clone(), b.clone()]);
  };

  for (let i = 0; i < posAttr.count; i += 3) {
    vA.fromBufferAttribute(posAttr, i);
    vB.fromBufferAttribute(posAttr, i + 1);
    vC.fromBufferAttribute(posAttr, i + 2);
    addEdge(vA, vB);
    addEdge(vB, vC);
    addEdge(vC, vA);
  }
  ico.dispose();

  const cyl = new THREE.CylinderGeometry(tubeRadius, tubeRadius, 1, 5, 1, true);
  const cPos = cyl.attributes.position;
  const cNorm = cyl.attributes.normal;
  const cIdx = cyl.index;
  const vertsPer = cPos.count;
  const idxPer = cIdx.count;
  const edgeCount = edgeMap.size;

  const positions = new Float32Array(edgeCount * vertsPer * 3);
  const normals = new Float32Array(edgeCount * vertsPer * 3);
  const indices = new Uint32Array(edgeCount * idxPer);

  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const mat = new THREE.Matrix4();
  const nMat = new THREE.Matrix3();
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  let eIdx = 0;
  for (const [a, b] of edgeMap.values()) {
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) continue;
    mid.addVectors(a, b).multiplyScalar(0.5);
    q.setFromUnitVectors(UP_VEC, dir.divideScalar(len));
    scale.set(1, len, 1);
    mat.compose(mid, q, scale);
    nMat.getNormalMatrix(mat);

    const vOff = eIdx * vertsPer;
    for (let j = 0; j < vertsPer; j++) {
      tmpV.fromBufferAttribute(cPos, j).applyMatrix4(mat);
      tmpN.fromBufferAttribute(cNorm, j).applyMatrix3(nMat).normalize();
      const o = (vOff + j) * 3;
      positions[o] = tmpV.x;
      positions[o + 1] = tmpV.y;
      positions[o + 2] = tmpV.z;
      normals[o] = tmpN.x;
      normals[o + 1] = tmpN.y;
      normals[o + 2] = tmpN.z;
    }
    const iOff = eIdx * idxPer;
    for (let j = 0; j < idxPer; j++) {
      indices[iOff + j] = cIdx.getX(j) + vOff;
    }
    eIdx++;
  }
  cyl.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, eIdx * vertsPer * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals.subarray(0, eIdx * vertsPer * 3), 3));
  geo.setIndex(new THREE.BufferAttribute(indices.subarray(0, eIdx * idxPer), 1));
  geo.computeBoundingSphere();
  return geo;
}

// Smooth volumetric light-cone shader (soft edge fade + longitudinal falloff)
export function createVolumetricConeMaterial(colorHex = 0x52dcff, opacity = 0.20) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 vd = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), vd)), 1.6);
        float heightFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.90 + 0.10 * sin(vUv.y * 14.0 - uTime * 2.2 + vUv.x * 6.2831);
        float alpha = edge * heightFade * uOpacity * shimmer;
        gl_FragColor = vec4(uColor * (1.1 + edge * 0.4), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

// Animated glowing pressure-pipeline shader (flowing thermal/coolant pulses)
export function createFlowPipeMaterial(colorHex = 0xff6b1a, secondaryHex = 0xffd066, texSet = null, speed = 1.4) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uHot: { value: new THREE.Color(secondaryHex) },
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uEmissiveMap: { value: texSet ? texSet.emissiveMap : null },
      uHasMap: { value: texSet ? 1.0 : 0.0 },
      fogColor: { value: new THREE.Color(0x160d0e) },
      fogDensity: { value: 0.0018 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mv.z;
        vNormalW = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uHot;
      uniform float uTime;
      uniform float uSpeed;
      uniform sampler2D uEmissiveMap;
      uniform float uHasMap;
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vFogDepth;
      void main() {
        float flow = 0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * uSpeed * 4.0);
        float surge = pow(max(0.0, sin(vUv.x * 10.0 - uTime * uSpeed * 2.2)), 6.0);
        float fres = pow(1.0 - max(0.0, abs(dot(normalize(vNormalW), normalize(vViewDir)))), 2.0);
        float rib = smoothstep(0.08, 0.14, fract(vUv.x * 14.0)) * smoothstep(0.92, 0.86, fract(vUv.x * 14.0));
        vec3 base = vec3(0.08, 0.10, 0.12);
        vec3 glow = mix(uColor, uHot, flow * 0.45 + surge * 0.85);
        float mapMask = 1.0;
        if (uHasMap > 0.5) {
          vec3 em = texture2D(uEmissiveMap, vec2(vUv.x * 6.0, vUv.y)).rgb;
          mapMask = smoothstep(0.08, 0.65, max(em.r, max(em.g, em.b)));
        }
        vec3 col = mix(base + fres * uColor * 0.35, glow * (1.25 + surge * 1.1), mapMask * rib);
        float fogF = 1.0 - exp(-(fogDensity * vFogDepth) * (fogDensity * vFogDepth));
        col = mix(col, fogColor, clamp(fogF * 0.55, 0.0, 0.72));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    fog: false
  });
}

// Razor-sharp holographic signage ShaderMaterial (gentle scanline & shimmer, flash-safe)
export function createHoloSignMaterial(signTex, brightness = 1.55) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: signTex },
      uTime: { value: 0 },
      uBrightness: { value: brightness },
      uSeed: { value: Math.random() * 10.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uBrightness;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.03) discard;
        // Subtle rolling scanline bar (very smooth, no harsh flashing)
        float scan = 0.94 + 0.06 * sin(vUv.y * 120.0 + uTime * 3.5);
        float sweep = 1.0 + 0.14 * exp(-pow(fract(vUv.y * 0.9 - uTime * 0.18 + uSeed) - 0.5, 2.0) * 80.0);
        float pulse = 0.96 + 0.04 * sin(uTime * 1.6 + uSeed);
        float luma = max(tex.r, max(tex.g, tex.b));
        float outAlpha = mix(tex.a * 0.94, 1.0, smoothstep(0.65, 0.90, luma));
        gl_FragColor = vec4(tex.rgb * uBrightness * scan * sweep * pulse, outAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

// Assemble a holographic billboard with physical projector pylons + subtle rear glow
export function createHoloSign({
  texture,
  width = 22,
  height = 6.9,
  matSteel,
  accentHex = 0x28e5ff,
  brightness = 1.55,
  animatedMats
}) {
  const g = new THREE.Group();
  const mat = createHoloSignMaterial(texture, brightness);
  if (animatedMats) animatedMats.holos.push(mat);

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  g.add(plane);

  // Subtle side projector brackets framing the holo panel
  const frameDepth = 0.7;
  const barGeo = new THREE.BoxGeometry(0.42, height + 0.9, frameDepth);
  const leftBar = new THREE.Mesh(barGeo, matSteel);
  leftBar.position.set(-width * 0.5 - 0.35, 0, -0.2);
  const rightBar = leftBar.clone();
  rightBar.position.x = width * 0.5 + 0.35;
  g.add(leftBar, rightBar);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(width + 1.1, 0.35, frameDepth), matSteel);
  topRail.position.set(0, height * 0.5 + 0.35, -0.2);
  const botRail = topRail.clone();
  botRail.position.y = -height * 0.5 - 0.35;
  g.add(topRail, botRail);

  // Glowing projector emitter diodes on corners
  const emitMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const diodeGeo = new THREE.BoxGeometry(0.9, 0.25, 0.9);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const d = new THREE.Mesh(diodeGeo, emitMat);
      d.position.set(sx * (width * 0.5 + 0.35), sy * (height * 0.5 + 0.35), 0.15);
      g.add(d);
    }
  }
  return g;
}

// Tiered pressurized geodesic habitat dome with interior miniature city, trees & golden core
export function createGeodesicDome({
  radius = 16,
  caissonDepth = 65,
  rng,
  mats,
  strutGeoUnit,
  collectors,
  hasSubDome = false,
  parkTex,
  glowAmberTex
}) {
  const g = new THREE.Group();

  // 1) Heavy stepped titanium/basalt foundation caisson anchored deep below
  const drumH = radius * 0.42;
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.06, radius * 1.14, drumH, 16),
    mats.hullTitanium
  );
  drum.position.y = -drumH * 0.5;
  g.add(drum);

  const brassRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.04, Math.max(0.45, radius * 0.045), 10, 28),
    mats.brass
  );
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = 0.05;
  g.add(brassRing);

  const lowerRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.12, Math.max(0.35, radius * 0.03), 8, 24),
    mats.hullGunmetal
  );
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -drumH * 0.72;
  g.add(lowerRing);

  // Tapered caisson pier dropping deeply into the volcanic canyon flank
  const caisson = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.52, caissonDepth, 10),
    mats.basaltHull
  );
  caisson.position.y = -drumH - caissonDepth * 0.5;
  g.add(caisson);

  // Glowing pressurized ring band around the base drum
  const ringGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.08, radius * 1.08, Math.max(0.55, radius * 0.05), 24, 1, true),
    mats.amberGlow
  );
  ringGlow.position.y = -drumH * 0.25;
  g.add(ringGlow);

  const cyanTrim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.10, 0.22, 6, 28),
    mats.cyanGlow
  );
  cyanTrim.rotation.x = Math.PI / 2;
  cyanTrim.position.y = -drumH + 0.4;
  g.add(cyanTrim);

  // 8 heavy Art-Deco brass/titanium buttress ribs clamping dome down to caisson
  const finGeo = new THREE.BoxGeometry(radius * 0.11, radius * 0.85, radius * 0.28);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, i % 2 === 0 ? mats.brass : mats.hullGunmetal);
    fin.position.set(Math.cos(a) * radius * 1.04, -drumH * 0.6, Math.sin(a) * radius * 1.04);
    fin.rotation.y = -a + Math.PI / 2;
    fin.rotation.x = 0.24;
    g.add(fin);
  }

  // 2) Interior miniature world (terraces, skyline spires, botanical trees, golden fountain)
  const floorMat = new THREE.MeshStandardMaterial({
    map: parkTex.map,
    emissive: new THREE.Color(0xffb84a),
    emissiveMap: parkTex.emissiveMap,
    emissiveIntensity: 2.1,
    roughness: 0.42,
    metalness: 0.15
  });
  const baseFloor = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.96, 24), floorMat);
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.y = 0.15;
  g.add(baseFloor);

  // Tiered raised terrace ring
  const terrace1 = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.56, radius * 0.62, radius * 0.13, 18),
    mats.brass
  );
  terrace1.position.y = radius * 0.065;
  g.add(terrace1);

  const terraceTopGlow = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.57, 0.18, 6, 24),
    mats.amberGlow
  );
  terraceTopGlow.rotation.x = Math.PI / 2;
  terraceTopGlow.position.y = radius * 0.13;
  g.add(terraceTopGlow);

  // Miniature interior Art-Deco skyline towers & grand central spire
  const spireH = radius * 0.68;
  const centerSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.06, radius * 0.16, spireH, 8),
    mats.towerAmber
  );
  centerSpire.position.y = spireH * 0.5 + radius * 0.10;
  g.add(centerSpire);

  const spireCrown = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.08, radius * 0.22, 8),
    mats.goldWarmGlow
  );
  spireCrown.position.y = spireH + radius * 0.19;
  g.add(spireCrown);

  const miniCount = hasSubDome ? 11 : 7;
  for (let i = 0; i < miniCount; i++) {
    const a = (i / miniCount) * Math.PI * 2 + rng() * 0.35;
    const dist = radius * (0.28 + rng() * 0.42);
    const mw = radius * (0.09 + rng() * 0.08);
    const mh = radius * (0.22 + (1.0 - dist / radius) * 0.36 + rng() * 0.14);
    const miniMat = rng() < 0.78 ? mats.towerAmber : mats.towerCyan;
    const b = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, mw * (0.8 + rng() * 0.45)), miniMat);
    b.position.set(Math.cos(a) * dist, mh * 0.5 + (dist < radius * 0.56 ? radius * 0.1 : 0.1), Math.sin(a) * dist);
    b.rotation.y = rng() * Math.PI;
    g.add(b);

    // Warm golden roof cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(mw * 0.75, 0.28, mw * 0.75), mats.goldWarmGlow);
    cap.position.set(b.position.x, b.position.y + mh * 0.5 + 0.14, b.position.z);
    cap.rotation.y = b.rotation.y;
    g.add(cap);
  }

  // Miniature illuminated emerald botanical trees inside the dome!
  const treeCount = Math.floor(radius * 1.15);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.9 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x267546,
    emissive: new THREE.Color(0x2d8a4e),
    emissiveIntensity: 0.68,
    roughness: 0.65
  });
  for (let i = 0; i < treeCount; i++) {
    const a = rng() * Math.PI * 2;
    const dist = radius * (0.48 + rng() * 0.37);
    const th = radius * (0.08 + rng() * 0.07);
    const tr = th * 0.42;
    const tx = Math.cos(a) * dist;
    const tz = Math.sin(a) * dist;
    const baseY = dist < radius * 0.56 ? radius * 0.13 : 0.15;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.14, tr * 0.2, th * 0.5, 5), trunkMat);
    trunk.position.set(tx, baseY + th * 0.25, tz);
    g.add(trunk);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(tr, 0), canopyMat);
    crown.position.set(tx, baseY + th * 0.65, tz);
    crown.scale.set(1, 0.9 + rng() * 0.5, 1);
    g.add(crown);
  }

  // Soft additive warm golden interior atmosphere halo sprite
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowAmberTex,
      color: 0xffc86a,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  glowSprite.scale.set(radius * 2.8, radius * 2.35, 1);
  glowSprite.position.set(0, radius * 0.34, 0);
  g.add(glowSprite);

  // Subtle warm golden interior atrium core column (shows off miniature towers & trees crisply!)
  const atriumCore = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.13, 12, 10),
    mats.amberGlow
  );
  atriumCore.position.y = radius * 0.34;
  g.add(atriumCore);

  // 3) Translucent pressurized geodesic glass hemisphere
  const glassGeo = new THREE.SphereGeometry(radius * 0.99, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const glass = new THREE.Mesh(glassGeo, mats.domeGlass);
  g.add(glass);

  // 4) Thick 3D tubular geodesic structural lattice
  const lattice = new THREE.Mesh(strutGeoUnit, mats.domeStrut);
  lattice.scale.setScalar(radius);
  g.add(lattice);

  // 5) Crown cupola / docking airlock cap + antenna mast
  const cupola = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.16, radius * 0.24, radius * 0.16, 12),
    mats.brass
  );
  cupola.position.y = radius * 0.96;
  g.add(cupola);

  const cupolaGlow = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.21, 0.22, 6, 16),
    mats.cyanGlow
  );
  cupolaGlow.rotation.x = Math.PI / 2;
  cupolaGlow.position.y = radius * 0.93;
  g.add(cupolaGlow);

  const mastH = radius * 0.55;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.32, mastH, 6), mats.hullGunmetal);
  mast.position.y = radius * 1.03 + mastH * 0.5;
  g.add(mast);

  // Record beacon & instanced habitat window positions in local space (converted later via matrix)
  const localBeacons = [
    { pos: new THREE.Vector3(0, radius * 1.05 + mastH, 0), color: 0xff2c38, scale: 1.1 },
    { pos: new THREE.Vector3(radius * 1.06, 0.6, 0), color: 0xffb347, scale: 0.7 },
    { pos: new THREE.Vector3(-radius * 1.06, 0.6, 0), color: 0xffb347, scale: 0.7 },
    { pos: new THREE.Vector3(0, 0.6, radius * 1.06), color: 0x26e8ff, scale: 0.7 },
    { pos: new THREE.Vector3(0, 0.6, -radius * 1.06), color: 0x26e8ff, scale: 0.7 }
  ];

  // Collect window boxes along the foundation drum
  const localWindows = [];
  const winPerRing = Math.max(12, Math.floor(radius * 1.6));
  for (let i = 0; i < winPerRing; i++) {
    const a = (i / winPerRing) * Math.PI * 2;
    const isLit = rng() < 0.85;
    if (!isLit) continue;
    for (const wy of [-drumH * 0.5, -drumH * 0.82]) {
      const rWin = radius * (wy < -drumH * 0.65 ? 1.115 : 1.078);
      localWindows.push({
        pos: new THREE.Vector3(Math.cos(a) * rWin, wy, Math.sin(a) * rWin),
        rotY: -a + Math.PI / 2,
        scale: new THREE.Vector3(1.5, 0.9, 0.45),
        color: rng() < 0.8 ? 0xffbe55 : 0x3ae8ff
      });
    }
  }

  // Secondary upper lookout satellite dome (optional)
  if (hasSubDome) {
    const subR = radius * 0.44;
    const sub = new THREE.Mesh(
      new THREE.SphereGeometry(subR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.domeGlass
    );
    sub.position.set(radius * 0.78, -drumH * 0.1, -radius * 0.55);
    g.add(sub);
    const subLat = new THREE.Mesh(strutGeoUnit, mats.domeStrut);
    subLat.scale.setScalar(subR * 1.02);
    subLat.position.copy(sub.position);
    g.add(subLat);
    const subBase = new THREE.Mesh(new THREE.CylinderGeometry(subR * 1.08, subR * 0.8, 16, 10), mats.hullTitanium);
    subBase.position.set(sub.position.x, sub.position.y - 8, sub.position.z);
    g.add(subBase);
    const subCore = new THREE.Mesh(new THREE.CylinderGeometry(subR * 0.35, subR * 0.48, subR * 0.6, 8), mats.goldWarmGlow);
    subCore.position.set(sub.position.x, sub.position.y + subR * 0.25, sub.position.z);
    g.add(subCore);
  }

  g.userData.localBeacons = localBeacons;
  g.userData.localWindows = localWindows;
  return g;
}

// Massive stacked titanium geothermal refinery tower anchored to canyon wall
export function createRefineryTower({
  baseRadius = 11,
  height = 88,
  anchorDepth = 65,
  rng,
  mats,
  isHero = false
}) {
  const g = new THREE.Group();
  const localBeacons = [];
  const localWindows = [];
  const elevatorTracks = [];

  // Deep armored flared foundation skirt
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 1.05, baseRadius * 1.55, anchorDepth, 8),
    mats.basaltHull
  );
  skirt.position.y = -anchorDepth * 0.5;
  g.add(skirt);

  // Stacked industrial pressure stages (3..4 tiers)
  const tiers = isHero ? 4 : 3;
  let curY = 0;
  let curR = baseRadius;
  for (let i = 0; i < tiers; i++) {
    const th = height * (i === 0 ? 0.36 : i === tiers - 1 ? 0.20 : 0.24);
    const topR = curR * (i === tiers - 1 ? 0.72 : 0.84);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(topR, curR, th, isHero ? 12 : 8),
      i === 1 ? mats.towerAmber : mats.hullTitanium
    );
    core.position.y = curY + th * 0.5;
    g.add(core);

    // Glowing geothermal turbine louver band inside each collar!
    const bandY = curY + th * 0.72;
    const louver = new THREE.Mesh(
      new THREE.CylinderGeometry(curR * 0.96, curR * 0.98, Math.max(1.4, th * 0.14), 16),
      i % 2 === 0 ? mats.magmaOrangeGlow : mats.cyanGlow
    );
    louver.position.y = bandY;
    g.add(louver);

    // Heavy armor cooling-fin collar wrapping the glowing band
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(curR * 1.15, curR * 1.15, 1.8, 12),
      mats.hullGunmetal
    );
    collar.position.y = curY + th * 0.96;
    g.add(collar);

    const collarLower = new THREE.Mesh(
      new THREE.TorusGeometry(curR * 1.12, 0.42, 6, 16),
      i === 0 ? mats.brass : mats.hullGunmetal
    );
    collarLower.rotation.x = Math.PI / 2;
    collarLower.position.y = bandY - th * 0.08;
    g.add(collarLower);

    // External vertical armored heat-exchanger stacks
    const stackCount = isHero ? 6 : 4;
    for (let k = 0; k < stackCount; k++) {
      const a = (k / stackCount) * Math.PI * 2 + i * 0.35;
      const sx = Math.cos(a) * (curR * 1.06);
      const sz = Math.sin(a) * (curR * 1.06);
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.95, th * 0.92, 8),
        mats.hullGunmetal
      );
      pipe.position.set(sx, curY + th * 0.48, sz);
      g.add(pipe);

      // Glowing core seam stripe down each stack
      if (k % 2 === 0) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, th * 0.85, 0.42),
          k % 4 === 0 ? mats.magmaOrangeGlow : mats.cyanGlow
        );
        stripe.position.set(Math.cos(a) * (curR * 1.15), curY + th * 0.48, Math.sin(a) * (curR * 1.15));
        stripe.rotation.y = -a + Math.PI / 2;
        g.add(stripe);
      }
    }

    // Scattered crisp exterior pod windows on collars
    const wCount = 10;
    for (let w = 0; w < wCount; w++) {
      if (rng() < 0.3) continue;
      const a = (w / wCount) * Math.PI * 2 + rng() * 0.2;
      localWindows.push({
        pos: new THREE.Vector3(Math.cos(a) * (curR * 1.155), curY + th * 0.96, Math.sin(a) * (curR * 1.155)),
        rotY: -a + Math.PI / 2,
        scale: new THREE.Vector3(1.1, 0.65, 0.35),
        color: rng() < 0.72 ? 0xffbb55 : 0x2de8ff
      });
    }

    // Perimeter aviation warning beacons
    if (i === tiers - 1 || i === 1) {
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2;
        localBeacons.push({
          pos: new THREE.Vector3(Math.cos(a) * (curR * 1.18), curY + th * 0.99, Math.sin(a) * (curR * 1.18)),
          color: i === tiers - 1 ? 0xff2832 : 0xffaa28,
          scale: isHero ? 1.15 : 0.85
        });
      }
    }

    curY += th;
    curR = topR;
  }

  // Twin tall geothermal exhaust chimney stacks + glowing molten inner rims
  const numStacks = isHero ? 3 : 2;
  for (let s = 0; s < numStacks; s++) {
    const a = (s / numStacks) * Math.PI * 2;
    const chH = height * (0.28 + rng() * 0.14);
    const chR = Math.max(1.2, curR * 0.28);
    const cx = Math.cos(a) * curR * 0.52;
    const cz = Math.sin(a) * curR * 0.52;
    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(chR * 0.86, chR, chH, 10),
      mats.hullGunmetal
    );
    chimney.position.set(cx, curY + chH * 0.5, cz);
    g.add(chimney);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(chR * 0.74, chR * 0.74, 1.4, 10),
      mats.magmaOrangeGlow
    );
    rim.position.set(cx, curY + chH - 0.1, cz);
    g.add(rim);

    localBeacons.push({
      pos: new THREE.Vector3(cx, curY + chH + 1.4, cz),
      color: 0xff2832,
      scale: 0.95
    });
  }

  // Rooftop mast & cyan sonar ring
  const mastH = height * 0.35;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, mastH, 6), mats.hullGunmetal);
  mast.position.y = curY + mastH * 0.5;
  g.add(mast);
  const sonarRing = new THREE.Mesh(new THREE.TorusGeometry(curR * 0.9, 0.25, 6, 20), mats.cyanGlow);
  sonarRing.rotation.x = Math.PI / 2;
  sonarRing.position.y = curY + 0.6;
  g.add(sonarRing);

  localBeacons.push({
    pos: new THREE.Vector3(0, curY + mastH + 0.8, 0),
    color: 0xff2634,
    scale: 1.35
  });

  // Exterior crane boom on hero towers
  if (isHero) {
    const boom = new THREE.Mesh(new THREE.BoxGeometry(baseRadius * 2.2, 1.2, 1.4), mats.brass);
    boom.position.set(baseRadius * 0.9, curY - 4, 0);
    boom.rotation.z = 0.22;
    g.add(boom);
    localBeacons.push({
      pos: new THREE.Vector3(baseRadius * 1.9, curY - 1.2, 0),
      color: 0x26e8ff,
      scale: 0.9
    });
  }

  // Track elevator rail on side facing outward
  elevatorTracks.push({
    localOffset: new THREE.Vector3(baseRadius * 1.22, 0, 0),
    minY: 4,
    maxY: curY - 4,
    speed: 0.22 + rng() * 0.2,
    phase: rng() * Math.PI * 2
  });

  g.userData.localBeacons = localBeacons;
  g.userData.localWindows = localWindows;
  g.userData.elevatorTracks = elevatorTracks;
  return g;
}

// Blade-Runner-meets-BioShock pressurized skyscraper block with setbacks & glowing light-fins
export function createSkyscraperBlock({
  width = 14,
  depth = 14,
  height = 75,
  anchorDepth = 60,
  variant = 'amber',
  rng,
  mats
}) {
  const g = new THREE.Group();
  const localBeacons = [];
  const localWindows = [];

  const bodyMat = variant === 'cyan' ? mats.towerCyan : mats.towerAmber;
  const accentMat = variant === 'cyan' ? mats.cyanGlow : mats.amberGlow;

  // Deep anchor caisson
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.18, anchorDepth, depth * 1.18),
    mats.basaltHull
  );
  base.position.y = -anchorDepth * 0.5;
  g.add(base);

  // Main tower shaft
  const h1 = height * 0.58;
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(width, h1, depth), bodyMat);
  m1.position.y = h1 * 0.5;
  g.add(m1);

  // Setback mid tier
  const h2 = height * 0.28;
  const w2 = width * 0.78;
  const d2 = depth * 0.78;
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), bodyMat);
  m2.position.y = h1 + h2 * 0.5;
  g.add(m2);

  // Crown tier + angled Art-Deco pediment
  const h3 = height * 0.14;
  const w3 = w2 * 0.7;
  const d3 = d2 * 0.7;
  const m3 = new THREE.Mesh(new THREE.BoxGeometry(w3, h3, d3), mats.hullTitanium);
  m3.position.y = h1 + h2 + h3 * 0.5;
  g.add(m3);

  // Illuminated vertical corner light-fins (iconic Blade-Runner silhouette!)
  const finH = h1 + h2 * 0.92;
  const finGeo = new THREE.BoxGeometry(0.45, finH, 0.75);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(sx * (width * 0.5 + 0.1), finH * 0.5, sz * (depth * 0.5 + 0.1));
      g.add(fin);
    }
  }

  // Heavy horizontal bulkhead collar rings
  for (const ry of [h1 * 0.5, h1, h1 + h2]) {
    const rw = ry <= h1 ? width * 1.08 : w2 * 1.08;
    const rd = ry <= h1 ? depth * 1.08 : d2 * 1.08;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.5, rd), mats.hullGunmetal);
    belt.position.y = ry;
    g.add(belt);
  }

  // Crown light band + glowing twin spire antennas
  const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(w3 * 1.06, 1.0, d3 * 1.06), accentMat);
  crownGlow.position.y = h1 + h2 + h3 * 0.85;
  g.add(crownGlow);

  const antH = 12 + rng() * 16;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, antH, 5), mats.hullGunmetal);
  ant.position.y = h1 + h2 + h3 + antH * 0.5;
  g.add(ant);

  localBeacons.push({
    pos: new THREE.Vector3(0, h1 + h2 + h3 + antH + 0.6, 0),
    color: 0xff2832,
    scale: 0.95
  });
  localBeacons.push({
    pos: new THREE.Vector3(w2 * 0.42, h1 + h2 + 0.8, d2 * 0.42),
    color: variant === 'cyan' ? 0x28f0ff : 0xffb848,
    scale: 0.72
  });

  // Extra glowing external window bay pods (dense facade clusters!)
  for (let i = 0; i < 40; i++) {
    const side = Math.floor(rng() * 4);
    const wy = 4 + rng() * (h1 + h2 * 0.7 - 6);
    const useUpper = wy > h1;
    const hw = (useUpper ? w2 : width) * 0.505;
    const hd = (useUpper ? d2 : depth) * 0.505;
    const span = (side < 2 ? hd : hw) * 1.55;
    const off = (rng() - 0.5) * span;
    const pos = side === 0 ? new THREE.Vector3(hw, wy, off)
      : side === 1 ? new THREE.Vector3(-hw, wy, off)
      : side === 2 ? new THREE.Vector3(off, wy, hd)
      : new THREE.Vector3(off, wy, -hd);
    const rotY = side < 2 ? Math.PI / 2 : 0;
    localWindows.push({
      pos,
      rotY,
      scale: new THREE.Vector3(1.5 + rng() * 1.2, 0.7, 0.35),
      color: rng() < 0.74 ? 0xffbf58 : 0x35ecff
    });
  }

  g.userData.localBeacons = localBeacons;
  g.userData.localWindows = localWindows;
  return g;
}

// Monumental overhead industrial portal gantry spanning cleanly >= 16 m above tunnel roof (arch bottom >= +25 m up!)
export function createPortalGantry({
  halfSpan = 28,          // piers strictly at +-28 m (>> 18 m clearance!)
  deckBottomUp = 26,      // deck underside at +26 m above track centerline (>= 18 m above tunnel roof r=8!)
  deckHeight = 7.5,
  depth = 10,
  pierBottomUp = -78,
  mats,
  signTexture = null,
  signAccent = 0x28f0ff,
  animatedMats,
  coneMatCyan,
  coneMatAmber,
  includeCones = true,
  isHero = false
}) {
  const g = new THREE.Group();
  const localBeacons = [];
  const totalPierH = (deckBottomUp + deckHeight + 10) - pierBottomUp;
  const pierMidY = (deckBottomUp + deckHeight + 10 + pierBottomUp) * 0.5;

  // Twin monumental armored A-frame pylons flanking the trench well clear of tunnel
  for (const sx of [-1, 1]) {
    const px = sx * halfSpan;
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, totalPierH, depth * 1.1),
      mats.hullTitanium
    );
    pylon.position.set(px, pierMidY, 0);
    g.add(pylon);

    // Outer buttress sloped leg extending wider for immense industrial silhouette
    const legH = deckBottomUp - pierBottomUp + 4;
    const buttress = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, legH * 1.06, depth * 0.65),
      mats.hullGunmetal
    );
    buttress.position.set(px + sx * 10.5, pierBottomUp + legH * 0.5, 0);
    buttress.rotation.z = sx * 0.24;
    g.add(buttress);

    // Glowing vertical chevron guidance strip facing oncoming train (-Z)
    const stripH = 56;
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, stripH, 0.5),
      sx < 0 ? mats.cyanGlow : mats.amberGlow
    );
    strip.position.set(px - sx * 3.15, deckBottomUp - 20, -depth * 0.56);
    g.add(strip);

    // Reverse side glow too
    const stripB = strip.clone();
    stripB.position.z = depth * 0.56;
    g.add(stripB);

    // Heavy knee haunch gusset angling cleanly flush from pylon up to underside of overhead bridge
    const haunch = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 3.0, depth * 0.85),
      mats.hullGunmetal
    );
    haunch.position.set(px - sx * 3.8, deckBottomUp - 2.2, 0);
    haunch.rotation.z = sx * 0.52;
    g.add(haunch);

    // Side pressurized shoulder pod + aviation beacon mast above deck
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 4.4, 9, 8),
      mats.hullGunmetal
    );
    cap.position.set(px, deckBottomUp + deckHeight + 14, 0);
    g.add(cap);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 22, 6), mats.hullGunmetal);
    mast.position.set(px, deckBottomUp + deckHeight + 29, 0);
    g.add(mast);

    localBeacons.push({
      pos: new THREE.Vector3(px, deckBottomUp + deckHeight + 40.5, 0),
      color: 0xff2832,
      scale: isHero ? 1.5 : 1.1
    });
    localBeacons.push({
      pos: new THREE.Vector3(px - sx * 3.6, deckBottomUp + 1.5, -depth * 0.6),
      color: sx < 0 ? 0x28f0ff : 0xffaa38,
      scale: 0.95
    });
  }

  // Main overhead horizontal box-truss bridge girder spanning cleanly above tunnel
  const bridgeW = halfSpan * 2 + 8;
  const deckY = deckBottomUp + deckHeight * 0.5;
  const mainBeam = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW, deckHeight, depth),
    mats.hullTitanium
  );
  mainBeam.position.set(0, deckY, 0);
  g.add(mainBeam);

  // Upper crown truss arch beam
  const upperBeam = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW * 0.88, 2.8, depth * 0.72),
    mats.hullGunmetal
  );
  upperBeam.position.set(0, deckBottomUp + deckHeight + 5.8, 0);
  g.add(upperBeam);

  // Vertical X-truss struts between main girder and upper crown beam
  const strutGeo = new THREE.BoxGeometry(1.1, 6.2, 1.1);
  for (let x = -halfSpan + 6; x <= halfSpan - 6; x += 7.5) {
    for (const sz of [-depth * 0.34, depth * 0.34]) {
      const s = new THREE.Mesh(strutGeo, mats.brass);
      s.position.set(x, deckBottomUp + deckHeight + 2.6, sz);
      g.add(s);
    }
  }

  // Glowing underside alignment light strip guiding train straight underneath
  const underStrip = new THREE.Mesh(
    new THREE.BoxGeometry(halfSpan * 1.45, 0.45, 1.2),
    mats.cyanGlow
  );
  underStrip.position.set(0, deckBottomUp - 0.15, -depth * 0.25);
  g.add(underStrip);
  const underStripB = new THREE.Mesh(
    new THREE.BoxGeometry(halfSpan * 1.45, 0.45, 1.2),
    mats.amberGlow
  );
  underStripB.position.set(0, deckBottomUp - 0.15, depth * 0.25);
  g.add(underStripB);

  // Overhead twin glowing pressurized conduits riding CLEANLY ATOP the crown arch (never crossing signs!)
  const pipeGeo = new THREE.CylinderGeometry(0.95, 0.95, bridgeW + 10, 10);
  pipeGeo.rotateZ(Math.PI / 2);
  const orangePipe = new THREE.Mesh(pipeGeo, animatedMats.pipeOrange);
  orangePipe.position.set(0, deckBottomUp + deckHeight + 7.9, -depth * 0.24);
  g.add(orangePipe);
  const cyanPipe = new THREE.Mesh(pipeGeo, animatedMats.pipeCyan);
  cyanPipe.position.set(0, deckBottomUp + deckHeight + 7.9, depth * 0.24);
  g.add(cyanPipe);

  // Dramatic downward-angled additive volumetric floodlight cones framing the train!
  if (includeCones) {
    const coneH = 38;
    const coneGeo = new THREE.CylinderGeometry(1.2, 11.5, coneH, 16, 1, true);
    for (const sx of [-1, 1]) {
      const cone = new THREE.Mesh(coneGeo, sx < 0 ? coneMatCyan : coneMatAmber);
      cone.position.set(sx * 16.5, deckBottomUp - coneH * 0.44, 0);
      cone.rotation.z = sx * -0.18;
      g.add(cone);
    }
  }

  // Forward-facing holographic signage mounted cleanly in front of main girder (100% unobstructed!)
  if (signTexture) {
    const signW = isHero ? 30 : 25;
    const signH = signW * (320 / 1024);
    const signY = deckBottomUp + deckHeight * 0.45 + 0.4;
    const sign = createHoloSign({
      texture: signTexture,
      width: signW,
      height: signH,
      matSteel: mats.hullGunmetal,
      accentHex: signAccent,
      brightness: isHero ? 1.55 : 1.45,
      animatedMats
    });
    // Face -Z clearly proud of girder & zero pipes anywhere near it
    sign.rotation.y = Math.PI;
    sign.position.set(0, signY, -depth * 0.56 - 2.0);
    g.add(sign);

    // Steel mount brackets back to the girder face
    const bracketGeo = new THREE.BoxGeometry(0.6, 0.6, 2.2);
    for (const sx of [-1, 1]) {
      const br = new THREE.Mesh(bracketGeo, mats.hullGunmetal);
      br.position.set(sx * (signW * 0.36), signY, -depth * 0.56 - 0.9);
      g.add(br);
    }

    // Second back-facing sign for rear shots
    if (isHero) {
      const signBack = createHoloSign({
        texture: signTexture,
        width: signW * 0.85,
        height: signH * 0.85,
        matSteel: mats.hullGunmetal,
        accentHex: signAccent,
        brightness: 1.38,
        animatedMats
      });
      signBack.position.set(0, signY, depth * 0.56 + 2.0);
      g.add(signBack);
    }
  }

  g.userData.localBeacons = localBeacons;
  return g;
}

// Shader-driven pulsing aviation / sonar beacons + additive halo sprites (single draw call each!)
export function createBeaconInstancedMeshes(beacons) {
  const count = beacons.length;
  const group = new THREE.Group();

  const orbGeo = new THREE.SphereGeometry(0.65, 8, 6);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpC = new THREE.Color();

  for (let i = 0; i < count; i++) {
    phases[i] = (i * 1.6180339) % (Math.PI * 2);
    tmpC.setHex(beacons[i].color);
    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }
  orbGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  orbGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));

  const orbMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vColor = aColor;
        float w = 0.5 + 0.5 * sin(uTime * 3.1 + aPhase);
        vPulse = 0.55 + 1.65 * pow(w, 2.2);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position * (0.85 + 0.35 * w), 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        gl_FragColor = vec4(vColor * vPulse * 1.35, 1.0);
      }
    `
  });

  const orbs = new THREE.InstancedMesh(orbGeo, orbMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.copy(beacons[i].pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(beacons[i].scale || 1);
    dummy.updateMatrix();
    orbs.setMatrixAt(i, dummy.matrix);
  }
  orbs.instanceMatrix.needsUpdate = true;
  group.add(orbs);

  // Additive camera-facing billboard glow halos!
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  const haloPhases = new Float32Array(count);
  const haloColors = new Float32Array(count * 3);
  haloPhases.set(phases);
  haloColors.set(colors);
  haloGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(haloPhases, 1));
  haloGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(haloColors, 3));

  const haloMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vUv = uv;
        vColor = aColor;
        float w = 0.5 + 0.5 * sin(uTime * 3.1 + aPhase);
        vPulse = 0.32 + 0.88 * pow(w, 2.2);
        vec3 instPos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float instScale = length(instanceMatrix[0].xyz) * (6.0 + 3.2 * w);
        vec4 mvCenter = modelViewMatrix * vec4(instPos, 1.0);
        mvCenter.xy += position.xy * instScale;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        float glow = exp(-d * d * 5.2);
        gl_FragColor = vec4(vColor * vPulse * 1.15, glow * vPulse * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const halos = new THREE.InstancedMesh(haloGeo, haloMat, count);
  for (let i = 0; i < count; i++) {
    dummy.position.copy(beacons[i].pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(beacons[i].scale || 1);
    dummy.updateMatrix();
    halos.setMatrixAt(i, dummy.matrix);
  }
  halos.instanceMatrix.needsUpdate = true;
  group.add(halos);

  return { group, mats: [orbMat, haloMat] };
}
