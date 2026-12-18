import * as THREE from 'three';
import { lerp } from './utils.js';
import { evalKelpSpineJS, KELP_MOTION_GLSL } from './sway.js';

/**
 * Procedural sleek hydrofoil mackerel / jack fish geometry oriented along +Z (nose at +0.52,
 * deeply forked crescent tail reaching -0.66). Smooth normals, dorsal fin, pectoral fins.
 */
function createMackerelGeometry() {
  const segZ = 7;
  const radSeg = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Fusiform torpedo profile (zNorm 0=tail base -> 1=snout)
  const profile = [
    { z: -0.36, w: 0.025, hTop: 0.032, hBot: 0.028 },
    { z: -0.22, w: 0.055, hTop: 0.072, hBot: 0.068 },
    { z: -0.05, w: 0.088, hTop: 0.132, hBot: 0.125 },
    { z:  0.14, w: 0.100, hTop: 0.155, hBot: 0.142 },
    { z:  0.30, w: 0.082, hTop: 0.124, hBot: 0.114 },
    { z:  0.42, w: 0.048, hTop: 0.074, hBot: 0.066 },
    { z:  0.50, w: 0.014, hTop: 0.022, hBot: 0.020 },
    { z:  0.53, w: 0.002, hTop: 0.002, hBot: 0.002 }
  ];

  for (let iz = 0; iz <= segZ; iz++) {
    const p = profile[iz];
    const v = iz / segZ;
    for (let ir = 0; ir <= radSeg; ir++) {
      const u = ir / radSeg;
      const ang = u * Math.PI * 2.0;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const x = sa * p.w;
      const y = ca >= 0 ? ca * p.hTop : ca * p.hBot;
      positions.push(x, y, p.z);
      uvs.push(u, v);
    }
  }

  const stride = radSeg + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ir = 0; ir < radSeg; ir++) {
      const a = iz * stride + ir;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Helper to append crisp double-sided fin triangles
  function addTri(p0, p1, p2, uvZ) {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2);
    uvs.push(0.5, uvZ, 0.5, uvZ, 0.5, uvZ);
    indices.push(base, base + 1, base + 2);
    // Reverse face so fins catch specular from both sides
    positions.push(...p0, ...p2, ...p1);
    uvs.push(0.5, uvZ, 0.5, uvZ, 0.5, uvZ);
    indices.push(base + 3, base + 4, base + 5);
  }

  // Deeply forked crescent mackerel tail fin
  addTri([0, 0.030, -0.34], [0, 0.21, -0.66], [0, 0.02, -0.49], 0.02);
  addTri([0, -0.026, -0.34], [0, -0.02, -0.49], [0, -0.20, -0.65], 0.02);
  // Swept dorsal fin
  addTri([0, 0.145, 0.14], [0, 0.275, -0.03], [0, 0.115, -0.06], 0.55);
  // Paired swept pectoral fins
  addTri([0.088, -0.02, 0.22], [0.23, -0.08, 0.02], [0.080, -0.05, 0.08], 0.65);
  addTri([-0.088, -0.02, 0.22], [-0.080, -0.05, 0.08], [-0.23, -0.08, 0.02], 0.65);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildMackerelVortexes({ rng, sampler, heroArchAnchors }) {
  const group = new THREE.Group();
  group.name = 'kelp_mackerel_schools';

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color(0x052c36) },
    uFogDensity: { value: 0.0022 },
    uSunDir: { value: new THREE.Vector3(0.26, 0.94, 0.19).normalize() }
  };

  // --- Select 10 hero kelp columns flanking the track for tight swirling vortex baitballs ---
  const vortexColumns = [];
  const targetSs = [0.196, 0.214, 0.232, 0.252, 0.272, 0.292, 0.312, 0.332, 0.350, 0.368];
  for (let i = 0; i < targetSs.length; i++) {
    const ts = targetSs[i];
    let bestAnchor = heroArchAnchors[0];
    let bestDist = Infinity;
    for (const a of heroArchAnchors) {
      const d = Math.abs(a.s - ts);
      if (d < bestDist) {
        bestDist = d;
        bestAnchor = a;
      }
    }
    if (!bestAnchor) continue;
    const preferLeft = i % 2 === 0;
    const col = preferLeft ? (bestAnchor.left || bestAnchor.right) : (bestAnchor.right || bestAnchor.left);
    if (col) vortexColumns.push(col);
  }

  // --- Also build 2 sweeping high cathedral ribbon schools arching over the tunnel ---
  const ribbonCount = 2;
  const fishPerVortex = 185;
  const fishPerRibbon = 260;
  const totalFish = vortexColumns.length * fishPerVortex + ribbonCount * fishPerRibbon;

  const fishGeo = createMackerelGeometry();
  const aOrigin = new Float32Array(totalFish * 4);  // xyz = base center, w = helix radius
  const aOrbit = new Float32Array(totalFish * 4);   // x = heightOffset, y = heightBobAmp, z = angleOffset, w = angularSpeed
  const aStyle = new Float32Array(totalFish * 4);   // x = fishScale, y = swimFreq, z = phase, w = dirSign(+-1, >1.5 = ribbon)
  const aArch = new Float32Array(totalFish * 4);    // matches parent kelp arch so vortex hugs swaying trunk!
  const aColHeight = new Float32Array(totalFish * 2); // x = parent kelp height, y = normalized h on trunk

  let idx = 0;

  // Populate kelp-hugging vortex schools
  for (let vi = 0; vi < vortexColumns.length; vi++) {
    const c = vortexColumns[vi];
    const dirSign = vi % 2 === 0 ? 1.0 : -1.0;
    const baseSpeed = lerp(0.55, 0.92, rng());
    const minHNorm = 0.18;
    const maxHNorm = 0.62;

    for (let k = 0; k < fishPerVortex; k++) {
      const f = k / fishPerVortex;
      // Tight dramatic helical ribbon band coiling cleanly around the kelp trunk!
      const hNorm = lerp(minHNorm, maxHNorm, f) + (rng() - 0.5) * 0.022;
      const radius = lerp(4.2, 8.8, Math.pow(rng(), 0.75));
      const angOff = f * Math.PI * 11.0 + (rng() - 0.5) * 0.32;

      // Guarantee vortex orbit stays well clear of the glass tunnel & chase camera
      const spineP = evalKelpSpineJS(c.basePos, c.height, c.archX, c.archZ, c.phase, c.swayScale, hNorm);
      const trackDist = sampler.minDistXYZ(spineP.x, spineP.y, spineP.z);
      const safeRad = Math.min(radius, Math.max(3.0, trackDist - 12.8));

      aOrigin[idx * 4] = c.basePos.x;
      aOrigin[idx * 4 + 1] = c.basePos.y;
      aOrigin[idx * 4 + 2] = c.basePos.z;
      aOrigin[idx * 4 + 3] = safeRad;

      aOrbit[idx * 4] = (rng() - 0.5) * 5.2; // local Y band jitter
      aOrbit[idx * 4 + 1] = lerp(1.5, 4.8, rng()); // vertical helix bob
      aOrbit[idx * 4 + 2] = angOff;
      aOrbit[idx * 4 + 3] = baseSpeed * lerp(0.88, 1.12, rng());

      aStyle[idx * 4] = lerp(0.78, 1.42, Math.pow(rng(), 0.85)); // sleek realistic shimmering mackerel scale
      aStyle[idx * 4 + 1] = lerp(7.5, 11.5, rng());
      aStyle[idx * 4 + 2] = rng() * Math.PI * 2.0;
      aStyle[idx * 4 + 3] = dirSign;

      aArch[idx * 4] = c.archX;
      aArch[idx * 4 + 1] = c.archZ;
      aArch[idx * 4 + 2] = c.phase;
      aArch[idx * 4 + 3] = c.swayScale;

      aColHeight[idx * 2] = c.height;
      aColHeight[idx * 2 + 1] = hNorm;
      idx++;
    }
  }

  // Populate 2 sweeping high cathedral ribbon schools weaving over the whale corridor
  const ribbonAnchors = [
    { sCenter: 0.228, spanX: 34.0, spanZ: 120.0, upBase: 28.0 },
    { sCenter: 0.308, spanX: 38.0, spanZ: 135.0, upBase: 30.0 }
  ];
  for (let ri = 0; ri < ribbonCount; ri++) {
    const rb = ribbonAnchors[ri];
    const cf = sampler.frameAt(rb.sCenter);
    const center = cf.pos.clone().addScaledVector(cf.up, rb.upBase);
    for (let k = 0; k < fishPerRibbon; k++) {
      const f = k / fishPerRibbon;
      aOrigin[idx * 4] = center.x + (rng() - 0.5) * 4.5;
      aOrigin[idx * 4 + 1] = center.y + (rng() - 0.5) * 4.0;
      aOrigin[idx * 4 + 2] = center.z + (rng() - 0.5) * 4.5;
      aOrigin[idx * 4 + 3] = rb.spanX * lerp(0.85, 1.15, rng());

      aOrbit[idx * 4] = rb.spanZ;
      aOrbit[idx * 4 + 1] = lerp(6.0, 12.0, rng());
      aOrbit[idx * 4 + 2] = f * Math.PI * 2.0 + (rng() - 0.5) * 0.22;
      aOrbit[idx * 4 + 3] = lerp(0.28, 0.36, rng()) * (ri === 0 ? 1.0 : -1.0);

      aStyle[idx * 4] = lerp(0.82, 1.48, rng());
      aStyle[idx * 4 + 1] = lerp(8.0, 12.0, rng());
      aStyle[idx * 4 + 2] = rng() * Math.PI * 2.0;
      aStyle[idx * 4 + 3] = 2.0; // flag = high cathedral figure-8 ribbon

      aArch[idx * 4] = 0; aArch[idx * 4 + 1] = 0; aArch[idx * 4 + 2] = 0; aArch[idx * 4 + 3] = 0;
      aColHeight[idx * 2] = 0; aColHeight[idx * 2 + 1] = 0;
      idx++;
    }
  }

  fishGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(aOrigin, 4));
  fishGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(aOrbit, 4));
  fishGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(aStyle, 4));
  fishGeo.setAttribute('aArch', new THREE.InstancedBufferAttribute(aArch, 4));
  fishGeo.setAttribute('aColHeight', new THREE.InstancedBufferAttribute(aColHeight, 2));

  const fishMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uSunDir: uniforms.uSunDir
    },
    vertexShader: /* glsl */ `
      ${KELP_MOTION_GLSL}
      attribute vec4 aOrigin;
      attribute vec4 aOrbit;
      attribute vec4 aStyle;     // x=scale, y=swimFreq, z=phase, w=mode (+-1 vortex, 2 ribbon)
      attribute vec4 aArch;
      attribute vec2 aColHeight;
      uniform float uTime;

      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec3 vLocalPos;
      varying float vBodyY;
      varying float vFlash;
      varying float vSeed;

      vec3 fishPath(float t) {
        if (aStyle.w > 1.5) {
          // Sweeping high cathedral figure-8 ribbon arching above the whales
          float ang = aOrbit.z + t * aOrbit.w;
          float rx = aOrigin.w;
          float rz = aOrbit.x;
          return vec3(
            aOrigin.x + sin(ang) * rx,
            aOrigin.y + sin(ang * 2.0) * aOrbit.y,
            aOrigin.z + cos(ang) * rz * 0.52
          );
        } else {
          // Tight helical vortex swirling around the swaying parent kelp trunk!
          float ang = aOrbit.z + t * aOrbit.w * aStyle.w;
          vec3 spine = kelpSpineOffset(aOrigin.xyz, aColHeight.x, aArch, aColHeight.y, t);
          float r = aOrigin.w * (0.90 + 0.14 * sin(t * 0.8 + aOrbit.z * 2.0));
          float yWave = aOrbit.x + sin(t * 1.15 + aOrbit.z * 3.0) * aOrbit.y;
          return aOrigin.xyz + spine + vec3(cos(ang) * r, yWave, sin(ang) * r);
        }
      }

      void main() {
        vec3 pNow = fishPath(uTime);
        vec3 pNext = fishPath(uTime + 0.05);
        vec3 fwd = normalize(pNext - pNow);
        vec3 upRef = vec3(0.0, 1.0, 0.0);
        vec3 right = normalize(cross(upRef, fwd));
        vec3 up = cross(fwd, right);

        // Organic high-frequency S-wave swimming undulation (stiff snout, whipping tail!)
        float tailMask = clamp((0.40 - position.z) / 1.05, 0.0, 1.0);
        tailMask = tailMask * tailMask;
        float swimWave = sin(uTime * aStyle.y - position.z * 6.5 + aStyle.z);
        vec3 local = position * aStyle.x;
        local.x += swimWave * tailMask * 0.16 * aStyle.x;

        // Subtle banking roll synced to helical swirl
        float roll = sin(uTime * 1.7 + aStyle.z) * 0.24 + (aStyle.w > 1.5 ? 0.18 : 0.26 * aStyle.w);
        float cr = cos(roll), sr = sin(roll);
        vec3 rRoll = right * cr + up * sr;
        vec3 uRoll = -right * sr + up * cr;

        vec3 worldPos = pNow + rRoll * local.x + uRoll * local.y + fwd * local.z;
        vWPos = worldPos;
        vWNorm = normalize(rRoll * normal.x + uRoll * normal.y + fwd * normal.z);
        vLocalPos = position;
        vBodyY = clamp((position.y + 0.15) / 0.30, 0.0, 1.0);
        // Periodic silver flank flash wave moving cohesively through the school
        vFlash = pow(0.5 + 0.5 * sin(uTime * 2.2 + aOrbit.z * 1.8 + aStyle.z * 0.4), 6.0);
        vSeed = aStyle.z;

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
      varying vec3 vLocalPos;
      varying float vBodyY;
      varying float vFlash;
      varying float vSeed;

      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(uCamPos - vWPos);
        if (!gl_FrontFacing) N = -N;

        vec3 H = normalize(uSunDir + V);
        float ndl = max(dot(N, uSunDir), 0.0);
        float spec = pow(max(dot(N, H), 0.0), 48.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

        // Authentic silver mackerel countershading + wavy dorsal tiger bars + crisp dark eye
        float stripe = smoothstep(0.58, 0.85, sin(vLocalPos.z * 38.0 + sin(vLocalPos.y * 22.0) * 1.4));
        vec3 dorsalCol = mix(vec3(0.03, 0.16, 0.24), vec3(0.015, 0.08, 0.13), stripe);
        vec3 silverFlank = vec3(0.32, 0.44, 0.50);
        vec3 bellyCol = vec3(0.46, 0.54, 0.58);
        vec3 baseCol = mix(bellyCol, silverFlank, smoothstep(0.18, 0.56, vBodyY));
        baseCol = mix(baseCol, dorsalCol, smoothstep(0.56, 0.90, vBodyY));

        // Tiny dark eye near snout side
        float eyeDist = length(vec2(vLocalPos.z - 0.36, vLocalPos.y - 0.025));
        float eyeMask = 1.0 - smoothstep(0.020, 0.036, eyeDist);
        baseCol = mix(baseCol, vec3(0.01, 0.015, 0.02), eyeMask * smoothstep(0.28, 0.34, vLocalPos.z));

        // Crisp restrained metallic silver-cyan glint (never blows out to paper white!)
        float flankCatch = abs(dot(N, V));
        float glint = (spec * 0.72 + vFlash * 0.32 * (0.4 + 0.6 * flankCatch) + fresnel * 0.32);
        vec3 col = baseCol * (0.34 + 0.74 * ndl) + mix(vec3(0.40, 0.88, 0.84), vec3(0.95, 0.86, 0.58), vFlash) * glint;

        col = applyKelpFog(col, vWPos, uCamPos, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const fishMesh = new THREE.InstancedMesh(fishGeo, fishMat, totalFish);
  fishMesh.name = 'kelp_mackerel_vortex';
  fishMesh.frustumCulled = false;
  group.add(fishMesh);

  return {
    group,
    count: totalFish,
    update(t, camPos, fogColor, fogDensity, sunDir) {
      uniforms.uTime.value = t;
      if (camPos) uniforms.uCamPos.value.copy(camPos);
      if (fogColor) uniforms.uFogColor.value.copy(fogColor);
      if (fogDensity !== undefined) uniforms.uFogDensity.value = fogDensity;
      if (sunDir) uniforms.uSunDir.value.copy(sunDir).normalize();
    }
  };
}
