import * as THREE from 'three';
import { buildPilotFishGeometry } from './geometry.js';
import { mulberry32 } from './noise.js';

// Pure-function-of-t trailing vortex bubbles (wingtips, fluke tips, blowhole plume) + escort pilot fish/remoras!
export function createWhaleFX(seed, whaleEntries) {
  const group = new THREE.Group();
  group.name = 'whale_fx';

  const rng = mulberry32(seed + 909);

  // --- 1. Trailing Vortex Bubble Streams (InstancedMesh) ---
  // Assign emitters across all 5 whales: wingtips + fluke tips + lead/calf blowhole exhalation plumes
  const emitters = [];
  for (const entry of whaleEntries) {
    const { spec, group: wg, geoSet } = entry;
    const isLead = spec.id === 'whaleLead';
    const isCalf = spec.id === 'whaleCalf';
    const countPerWing = isLead ? 68 : isCalf ? 28 : 16;
    const countPerFluke = isLead ? 58 : isCalf ? 24 : 20;

    emitters.push({
      wg,
      local: geoSet.localAnchors.tipLeft,
      scale: spec.length,
      count: countPerWing,
      trailLen: isLead ? 36 : isCalf ? 18 : 30,
      spread: isLead ? 0.85 : 0.60,
      sizeBase: isLead ? 0.16 : isCalf ? 0.11 : 0.18,
      rise: 2.0,
      swirl: 1.0,
      phaseOff: rng() * 10
    });
    emitters.push({
      wg,
      local: geoSet.localAnchors.tipRight,
      scale: spec.length,
      count: countPerWing,
      trailLen: isLead ? 36 : isCalf ? 18 : 30,
      spread: isLead ? 0.85 : 0.60,
      sizeBase: isLead ? 0.16 : isCalf ? 0.11 : 0.18,
      rise: 2.0,
      swirl: -1.0,
      phaseOff: rng() * 10
    });
    emitters.push({
      wg,
      local: geoSet.localAnchors.flukeLeftTip,
      scale: spec.length,
      count: countPerFluke,
      trailLen: isLead ? 42 : 34,
      spread: isLead ? 1.15 : 1.0,
      sizeBase: isLead ? 0.14 : 0.16,
      rise: 2.5,
      swirl: 1.2,
      phaseOff: rng() * 10
    });
    emitters.push({
      wg,
      local: geoSet.localAnchors.flukeRightTip,
      scale: spec.length,
      count: countPerFluke,
      trailLen: isLead ? 42 : 34,
      spread: isLead ? 1.15 : 1.0,
      sizeBase: isLead ? 0.14 : 0.16,
      rise: 2.5,
      swirl: -1.2,
      phaseOff: rng() * 10
    });
    if (isLead || isCalf) {
      // Delicate misty blowhole bubble plume!
      emitters.push({
        wg,
        local: geoSet.localAnchors.blowhole,
        scale: spec.length,
        count: isLead ? 110 : 40,
        trailLen: isLead ? 24 : 12,
        spread: isLead ? 2.1 : 1.0,
        sizeBase: isLead ? 0.19 : 0.12,
        rise: isLead ? 12.0 : 5.5,
        swirl: 0.7,
        isPlume: true,
        phaseOff: isLead ? 0.0 : 1.5
      });
    }
  }

  // Precompute deterministic per-bubble seeds
  const bubbles = [];
  for (const em of emitters) {
    for (let i = 0; i < em.count; i++) {
      bubbles.push({
        em,
        seedPhase: rng(),
        randX: (rng() - 0.5) * 2.0,
        randY: (rng() - 0.5) * 2.0,
        randZ: (rng() - 0.5) * 2.0,
        sizeMul: 0.45 + rng() * 1.15,
        speedMul: 0.8 + rng() * 0.45
      });
    }
  }

  // Glassy refractive Fresnel underwater bubble shader (hollow clear center + silver-cyan rim + specular glint!)
  const bubbleGeo = new THREE.SphereGeometry(0.5, 12, 10);
  const bubbleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {},
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vPosW = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vPosW);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.35);
        vec3 L = normalize(vec3(0.25, 0.92, 0.20));
        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 42.0);
        vec3 col = mix(vec3(0.50, 0.88, 0.94), vec3(0.96, 1.0, 1.0), clamp(fresnel * 0.65 + spec * 1.4, 0.0, 1.0));
        float alpha = clamp(0.03 + fresnel * 0.68 + spec * 0.95, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const bubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbles.length);
  bubbleMesh.frustumCulled = false;
  bubbleMesh.renderOrder = 3;
  group.add(bubbleMesh);

  // --- 2. Escort School of Pilot Fish & Remoras (InstancedMesh) ---
  const leadEntry = whaleEntries.find(e => e.spec.id === 'whaleLead');
  const calfEntry = whaleEntries.find(e => e.spec.id === 'whaleCalf');
  const fishCount = 46;
  const fishData = [];
  for (let i = 0; i < fishCount; i++) {
    const aroundCalf = i >= 34 && calfEntry;
    const host = aroundCalf ? calfEntry : leadEntry;
    const side = rng() < 0.5 ? -1 : 1;
    // School along chin, throat pleats, and pectoral shoulder slipstreams!
    const localOff = aroundCalf
      ? new THREE.Vector3(side * (1.8 + rng() * 2.8), -1.4 + rng() * 2.6, (rng() - 0.35) * 11.0)
      : new THREE.Vector3(side * (2.6 + rng() * 8.2), -3.8 + rng() * 4.5, -2.0 + rng() * 17.0);
    fishData.push({
      host,
      localOff,
      scale: 0.95 + rng() * 0.90,
      phase: rng() * Math.PI * 2,
      freq: 0.9 + rng() * 0.9,
      ampX: 0.35 + rng() * 0.8,
      ampY: 0.25 + rng() * 0.55,
      ampZ: 0.4 + rng() * 1.1
    });
  }

  const fishGeo = buildPilotFishGeometry();
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0xa4cad6,
    roughness: 0.28,
    metalness: 0.52,
    emissive: 0x1c424c,
    emissiveIntensity: 0.50
  });
  const fishUniforms = { uTime: { value: 0 } };
  fishMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = fishUniforms.uTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute float aFishU;
      uniform float uTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.x += sin(uTime * 11.0 - aFishU * 5.0 + float(gl_InstanceID) * 1.7) * 0.085 * pow(aFishU, 1.8);`
    );
  };
  const fishMesh = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  fishMesh.frustumCulled = false;
  group.add(fishMesh);

  // Reusable scratch objects (zero per-frame allocations!)
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _origin = new THREE.Vector3();

  function update(t) {
    fishUniforms.uTime.value = t;

    // Update bubbles
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const em = b.em;
      // Life parameter in [0, 1) purely from t!
      const life = ((t * 0.42 * b.speedMul + b.seedPhase + em.phaseOff) % 1 + 1) % 1;

      _origin.copy(em.local).multiplyScalar(em.scale).applyQuaternion(em.wg.quaternion).add(em.wg.position);
      _fwd.set(0, 0, 1).applyQuaternion(em.wg.quaternion);
      _right.set(1, 0, 0).applyQuaternion(em.wg.quaternion);
      _up.set(0, 1, 0).applyQuaternion(em.wg.quaternion);

      const swirlAng = life * 5.0 * em.swirl + b.seedPhase * 6.283;
      const radial = (0.25 + life * em.spread) * (em.isPlume ? 1.15 : 0.85);
      // Blowhole plume arches up & back dramatically when active around t=11.5..14.0
      const plumeBurst = em.isPlume
        ? Math.max(0.08, Math.pow(Math.max(0, Math.sin((t * 0.55 + em.phaseOff) * 1.4)), 2.2))
        : 1.0;

      _p.copy(_origin)
        .addScaledVector(_fwd, -life * em.trailLen)
        .addScaledVector(_up, life * life * em.rise * plumeBurst + Math.sin(swirlAng) * radial * 0.45 + b.randY * 0.35 * life)
        .addScaledVector(_right, Math.cos(swirlAng) * radial + b.randX * 0.4 * life);

      const fade = Math.sin(life * Math.PI);
      const rad = em.sizeBase * b.sizeMul * (0.4 + 0.85 * fade) * (em.isPlume ? plumeBurst : 1.0);
      _s.set(rad, rad * (0.85 + 0.3 * Math.sin(swirlAng)), rad);
      _m.compose(_p, _q, _s);
      bubbleMesh.setMatrixAt(i, _m);
    }
    bubbleMesh.instanceMatrix.needsUpdate = true;

    // Update escort fish school
    for (let i = 0; i < fishCount; i++) {
      const fd = fishData[i];
      const wg = fd.host.group;
      const ox = fd.localOff.x + Math.sin(t * fd.freq + fd.phase) * fd.ampX;
      const oy = fd.localOff.y + Math.cos(t * fd.freq * 0.8 + fd.phase) * fd.ampY;
      const oz = fd.localOff.z + Math.sin(t * fd.freq * 0.5 + fd.phase * 1.3) * fd.ampZ;
      _p.set(ox, oy, oz).applyQuaternion(wg.quaternion).add(wg.position);
      _s.set(fd.scale, fd.scale, fd.scale * 1.25);
      _m.compose(_p, wg.quaternion, _s);
      fishMesh.setMatrixAt(i, _m);
    }
    fishMesh.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}
