import * as THREE from 'three';
import { computeSeafloorOffset, lerp, smoothstep } from './utils.js';

/**
 * Multi-plane intersecting volumetric light-shaft fan geometry (unit height 0..1, width centered at 0).
 * 3 planes at 0, 60, 120 degrees eliminate hard flat silhouettes from any camera azimuth.
 */
function createShaftFanGeometry() {
  const planes = 3;
  const segY = 6;
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];

  for (let p = 0; p < planes; p++) {
    const ang = (p / planes) * Math.PI;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const nx = -Math.sin(ang);
    const nz = Math.cos(ang);
    const baseVert = positions.length / 3;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 = bottom (seafloor), 1 = top (ocean surface)
      // Subtle flare wider as light diverges downward through murky water
      const halfW = lerp(1.0, 0.44, v);
      for (let ix = 0; ix <= 1; ix++) {
        const u = ix; // 0 = left edge, 1 = right edge
        const xOff = (u * 2.0 - 1.0) * halfW;
        positions.push(cx * xOff, v, cz * xOff);
        uvs.push(u, v);
        normals.push(nx, 0.0, nz);
      }
    }

    for (let iy = 0; iy < segY; iy++) {
      const a = baseVert + iy * 2;
      const b = a + 1;
      const c = a + 2;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export function buildGodRaysAndParticles({ rng, sampler }) {
  const group = new THREE.Group();
  group.name = 'kelp_godrays_and_snow';

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0.26, 0.94, 0.19).normalize() },
    uFogDensity: { value: 0.0020 }
  };

  // --- 1. Volumetric Slanted Emerald-Gold God-Ray Curtains ---
  const rayCount = 46;
  const shaftGeo = createShaftFanGeometry();
  const aAnchor = new Float32Array(rayCount * 4); // xyz = bottom anchor, w = height
  const aDims = new Float32Array(rayCount * 4);   // x = widthBottom, y = intensity, z = phase, w = streakFreq

  const sunDir = new THREE.Vector3(0.30, 0.93, 0.20).normalize();
  const poolData = [];

  for (let i = 0; i < rayCount; i++) {
    const u = i / (rayCount - 1);
    const s = lerp(0.176, 0.384, u) + (rng() - 0.5) * 0.0022;
    const f = sampler.frameAt(s);

    // Position shaft gaps gracefully between kelp arches & sweeping over the whale corridor
    const rOff = (i % 3 === 0 ? 0.0 : (rng() < 0.5 ? -1 : 1)) * lerp(3.0, 28.0, rng());
    const wx = f.pos.x + f.right.x * rOff;
    const wz = f.pos.z + f.right.z * rOff;
    const floorY = f.pos.y + computeSeafloorOffset(s, rOff, wx, wz) - 2.0;
    const topY = -2.0;
    const height = Math.max(95.0, topY - floorY);

    aAnchor[i * 4] = wx;
    aAnchor[i * 4 + 1] = floorY;
    aAnchor[i * 4 + 2] = wz;
    aAnchor[i * 4 + 3] = height;

    const width = lerp(22.0, 44.0, rng());
    // Radiant throughout the entire Kelp Cathedral, softening only at extreme transition to Vents
    const depthMood = smoothstep(0.394, 0.355, s) * (0.76 + 0.24 * smoothstep(0.168, 0.205, s));
    const intensity = lerp(0.75, 1.25, rng()) * depthMood;
    aDims[i * 4] = width;
    aDims[i * 4 + 1] = intensity;
    aDims[i * 4 + 2] = rng() * Math.PI * 2.0;
    aDims[i * 4 + 3] = lerp(2.2, 4.6, rng());

    // Keep track of major shaft floor strike points for caustic light pools
    if (i % 2 === 0 && Math.abs(rOff) < 22.0) {
      poolData.push({
        x: wx,
        y: floorY + 2.6,
        z: wz,
        radius: width * lerp(0.72, 1.05, rng()),
        intensity,
        phase: rng() * 6.28
      });
    }
  }

  shaftGeo.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(aAnchor, 4));
  shaftGeo.setAttribute('aDims', new THREE.InstancedBufferAttribute(aDims, 4));

  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos,
      uSunDir: uniforms.uSunDir,
      uFogDensity: uniforms.uFogDensity
    },
    vertexShader: /* glsl */ `
      attribute vec4 aAnchor; // xyz = seafloor anchor, w = height
      attribute vec4 aDims;   // x = width, y = intensity, z = phase, w = streakFreq
      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vIntensity;
      varying float vPhase;
      varying float vFreq;
      varying float vHeightNorm;

      void main() {
        vUv = uv;
        vIntensity = aDims.y;
        vPhase = aDims.z;
        vFreq = aDims.w;
        vHeightNorm = uv.y;

        // Orthonormal basis tilted strictly along the overhead sun-beam direction
        vec3 rayUp = normalize(uSunDir);
        vec3 rayRight = normalize(cross(vec3(0.0, 0.0, 1.0), rayUp));
        vec3 rayFwd = cross(rayUp, rayRight);

        float width = aDims.x;
        float height = aAnchor.w;
        // Rotate each shaft gently by phase for organic overlapping planes
        float cr = cos(vPhase), sr = sin(vPhase);
        vec3 locXZ = vec3(position.x * cr - position.z * sr, 0.0, position.x * sr + position.z * cr);
        vec3 locN  = vec3(normal.x * cr - normal.z * sr, 0.0, normal.x * sr + normal.z * cr);

        vec3 worldPos = aAnchor.xyz + (rayRight * locXZ.x + rayFwd * locXZ.z) * width + rayUp * (position.y * height);
        vWPos = worldPos;
        vWNorm = normalize(rayRight * locN.x + rayFwd * locN.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform float uFogDensity;

      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vIntensity;
      varying float vPhase;
      varying float vFreq;
      varying float vHeightNorm;

      void main() {
        // Horizontal Gaussian beam edge falloff
        float edge = abs(vUv.x * 2.0 - 1.0);
        float sideFade = pow(clamp(1.0 - edge, 0.0, 1.0), 1.45);

        // Smooth view-angle fade so intersecting planes NEVER pop or show sharp seams
        vec3 V = normalize(uCamPos - vWPos);
        float faceDot = abs(dot(normalize(vWNorm), V));
        float angleFade = smoothstep(0.03, 0.45, faceDot);

        // Fade smoothly right at the lens while keeping mid/far cathedral shafts LUMINOUS
        float camDist = length(vWPos - uCamPos);
        float nearFade = smoothstep(5.0, 22.0, camDist);
        float farFade = exp(-uFogDensity * uFogDensity * camDist * camDist * 0.24);

        // Vertical fade: blazing golden-emerald canopy vault descending across tunnel & whale pod
        float botFade = smoothstep(0.0, 0.14, vHeightNorm);
        float topFade = 1.0 - smoothstep(0.92, 1.0, vHeightNorm);
        float vertGrad = botFade * topFade * (0.48 + 0.52 * pow(vHeightNorm, 0.72));

        // Crisp high-contrast slanted cathedral curtain striations
        float s1 = 0.5 + 0.5 * sin(vUv.x * vFreq * 6.28318 + uTime * 0.55 + vPhase + sin(uTime * 0.35 + vHeightNorm * 2.5) * 0.7);
        float s2 = 0.5 + 0.5 * sin(vUv.x * vFreq * 11.4 - uTime * 0.42 + vPhase * 1.7);
        float streaks = 0.16 + 0.84 * pow(s1 * 0.62 + s2 * 0.38, 2.25);

        // Luminous emerald-jade deep shafts -> molten golden-amber sunbeams slicing down!
        vec3 deepCol = vec3(0.08, 0.64, 0.40);
        vec3 midCol  = vec3(0.28, 0.86, 0.42);
        vec3 topCol  = vec3(0.98, 0.84, 0.34);
        vec3 col = mix(deepCol, midCol, smoothstep(0.06, 0.50, vHeightNorm));
        col = mix(col, topCol, smoothstep(0.36, 0.88, vHeightNorm) * (0.58 + 0.42 * streaks));

        float alpha = sideFade * angleFade * nearFade * farFade * vertGrad * streaks * vIntensity * 0.28;
        if (alpha < 0.002) discard;
        // Three.js AdditiveBlending multiplies rgb * srcAlpha: pass un-premultiplied col!
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  const shaftMesh = new THREE.InstancedMesh(shaftGeo, shaftMat, rayCount);
  shaftMesh.name = 'kelp_godray_curtains';
  shaftMesh.frustumCulled = false;
  shaftMesh.renderOrder = 4;
  group.add(shaftMesh);

  // --- 2. Overhead Dappled Canopy Sun-Break Halos (right beneath ocean surface Y = -7 m) ---
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  haloGeo.rotateX(Math.PI / 2);
  const haloCount = 24;
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec4 wp = instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float mask = pow(clamp(1.0 - r, 0.0, 1.0), 1.9);
        float ripple = 0.75 + 0.25 * sin(r * 12.0 - uTime * 1.4 + vPhase) * cos(atan(c.y, c.x) * 4.0 + uTime * 0.6);
        vec3 col = mix(vec3(0.18, 0.92, 0.62), vec3(1.0, 0.95, 0.56), pow(clamp(1.0 - r, 0.0, 1.0), 1.2));
        float a = mask * ripple * 0.32;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  const haloPhases = new Float32Array(haloCount);
  const haloMesh = new THREE.InstancedMesh(haloGeo, haloMat, haloCount);
  haloMesh.name = 'kelp_canopy_sunbreaks';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < haloCount; i++) {
    const s = lerp(0.180, 0.370, i / (haloCount - 1));
    const f = sampler.frameAt(s);
    const sideShift = (rng() - 0.5) * 32.0;
    const rad = lerp(28.0, 62.0, rng());
    dummy.position.set(
      f.pos.x + f.right.x * sideShift,
      lerp(-9.0, -22.0, rng()),
      f.pos.z + f.right.z * sideShift
    );
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(rad, 1, rad);
    dummy.updateMatrix();
    haloMesh.setMatrixAt(i, dummy.matrix);
    haloPhases[i] = rng() * Math.PI * 2;
  }
  haloGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(haloPhases, 1));
  haloMesh.instanceMatrix.needsUpdate = true;
  haloMesh.renderOrder = 3;
  group.add(haloMesh);

  // --- 3. Seafloor Caustic Glow Pools beneath main shafts ---
  if (poolData.length > 0) {
    const poolGeo = new THREE.PlaneGeometry(1, 1);
    poolGeo.rotateX(-Math.PI / 2);
    const pPhase = new Float32Array(poolData.length);
    const pInt = new Float32Array(poolData.length);
    const poolMat = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aIntensity;
        varying vec2 vUv;
        varying float vPhase;
        varying float vInt;
        void main() {
          vUv = uv;
          vPhase = aPhase;
          vInt = aIntensity;
          gl_Position = projectionMatrix * viewMatrix * (instanceMatrix * vec4(position, 1.0));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying float vPhase;
        varying float vInt;
        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float r = length(c);
          float fall = pow(clamp(1.0 - r, 0.0, 1.0), 2.1);
          float net = sin(c.x * 9.0 + uTime * 0.8 + vPhase) * cos(c.y * 9.0 - uTime * 0.65);
          float caustic = pow(clamp(0.5 + 0.5 * net, 0.0, 1.0), 2.2);
          vec3 col = mix(vec3(0.06, 0.45, 0.30), vec3(0.76, 0.88, 0.30), caustic);
          float a = fall * (0.18 + 0.82 * caustic) * vInt * 0.16;
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, poolData.length);
    poolMesh.name = 'kelp_floor_caustic_pools';
    for (let i = 0; i < poolData.length; i++) {
      const pd = poolData[i];
      dummy.position.set(pd.x, pd.y, pd.z);
      dummy.rotation.set(0, pd.phase, 0);
      dummy.scale.set(pd.radius * 2, 1, pd.radius * 2);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);
      pPhase[i] = pd.phase;
      pInt[i] = pd.intensity;
    }
    poolGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(pPhase, 1));
    poolGeo.setAttribute('aIntensity', new THREE.InstancedBufferAttribute(pInt, 1));
    poolMesh.instanceMatrix.needsUpdate = true;
    poolMesh.renderOrder = 2;
    group.add(poolMesh);
  }

  // --- 4. Floating Golden Marine Snow / Spores & Rising Micro-Bubbles ---
  const snowCount = 1800;
  const sPos = new Float32Array(snowCount * 3);
  const sMeta = new Float32Array(snowCount * 4); // x = size, y = phase, z = type(0=spore,1=bubble), w = riseSpeed

  let spPlaced = 0;
  for (let i = 0; i < snowCount * 3 && spPlaced < snowCount; i++) {
    const s = lerp(0.174, 0.390, rng());
    const f = sampler.frameAt(s);
    const angle = rng() * Math.PI * 2;
    const rad = lerp(9.4, 62.0, Math.pow(rng(), 0.72));
    const px = f.pos.x + f.right.x * Math.cos(angle) * rad + f.up.x * Math.sin(angle) * rad;
    const py = Math.min(-6.0, f.pos.y + f.right.y * Math.cos(angle) * rad + f.up.y * Math.sin(angle) * rad);
    const pz = f.pos.z + f.right.z * Math.cos(angle) * rad + f.up.z * Math.sin(angle) * rad;

    if (sampler.minDistXYZ(px, py, pz) < 9.2) continue;

    const isBubble = rng() < 0.24 ? 1.0 : 0.0;
    sPos[spPlaced * 3] = px;
    sPos[spPlaced * 3 + 1] = py;
    sPos[spPlaced * 3 + 2] = pz;

    sMeta[spPlaced * 4] = isBubble > 0.5 ? lerp(0.24, 0.62, rng()) : lerp(0.22, 0.78, rng());
    sMeta[spPlaced * 4 + 1] = rng() * Math.PI * 2;
    sMeta[spPlaced * 4 + 2] = isBubble;
    sMeta[spPlaced * 4 + 3] = isBubble > 0.5 ? lerp(1.6, 3.8, rng()) : lerp(0.25, 0.85, rng());
    spPlaced++;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos.subarray(0, spPlaced * 3), 3));
  snowGeo.setAttribute('aMeta', new THREE.BufferAttribute(sMeta.subarray(0, spPlaced * 4), 4));

  const snowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCamPos: uniforms.uCamPos
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta; // size, phase, isBubble, speed
      uniform float uTime;
      uniform vec3 uCamPos;
      varying float vType;
      varying float vAlpha;
      varying float vShimmer;

      void main() {
        vType = aMeta.z;
        float ph = aMeta.y;
        float sp = aMeta.w;

        vec3 p = position;
        // Deterministic looping gentle current swirl & vertical rise (stays below surface)
        p.x += sin(uTime * 0.65 + ph) * (1.2 + (1.0 - vType) * 1.6);
        p.z += cos(uTime * 0.52 + ph * 1.3) * (1.0 + (1.0 - vType) * 1.4);
        float driftY = mod(uTime * sp + ph * 4.0, 28.0) - 14.0;
        p.y = min(-5.0, p.y + (vType > 0.5 ? driftY : sin(uTime * 0.4 + ph) * 2.2));

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((aMeta.x * 580.0) / dist, 1.2, 18.0);
        vAlpha = smoothstep(130.0, 26.0, dist) * smoothstep(2.5, 9.0, dist);
        vShimmer = 0.58 + 0.42 * sin(uTime * 2.6 + ph * 5.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vType;
      varying float vAlpha;
      varying float vShimmer;

      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;

        vec3 col;
        float a;
        if (vType > 0.5) {
          // Crisp glossy pearly rising bubble ring + glint
          float rim = smoothstep(0.45, 0.86, r) * (1.0 - smoothstep(0.86, 1.0, r));
          float glint = exp(-length(c - vec2(-0.28, -0.32)) * 5.5);
          col = vec3(0.62, 0.98, 0.92) * (rim * 0.85 + glint * 1.35 + (1.0 - r) * 0.14);
          a = (rim * 0.72 + glint * 0.95 + (1.0 - r) * 0.12) * vAlpha * 0.72;
        } else {
          // Soft bokeh golden-emerald spore / marine snow catching god-rays
          float bokeh = pow(clamp(1.0 - r, 0.0, 1.0), 2.1);
          col = mix(vec3(0.48, 0.94, 0.62), vec3(1.0, 0.88, 0.42), vShimmer);
          a = bokeh * vAlpha * vShimmer * 0.58;
        }
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.name = 'kelp_marine_snow_bubbles';
  snowPoints.frustumCulled = false;
  snowPoints.renderOrder = 5;
  group.add(snowPoints);

  return {
    group,
    update(t, camPos, sunDir) {
      uniforms.uTime.value = t;
      if (camPos) uniforms.uCamPos.value.copy(camPos);
      if (sunDir) uniforms.uSunDir.value.copy(sunDir).normalize();
    }
  };
}
