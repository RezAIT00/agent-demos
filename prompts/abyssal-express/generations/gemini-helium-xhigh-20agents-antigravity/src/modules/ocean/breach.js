import * as THREE from 'three';
import { NOISE_GLSL } from './waves.glsl.js';

// Shared helper to map angle around breach ellipse into perimeter point + outward normal.
function ellipsePointAndOutward(angle, semiA, semiB, hFwd, hRight, center) {
  // angle = 0 points along +hFwd (train ascent direction)
  const sa = Math.sin(angle);
  const ca = Math.cos(angle);
  const u = sa * semiA;
  const v = ca * semiB;
  const pos = center.clone().addScaledVector(hRight, u).addScaledVector(hFwd, v);
  // Outward normal of ellipse (u/a)^2 + (v/b)^2 = 1 is (u/a^2, v/b^2)
  const nx = sa / semiA;
  const nz = ca / semiB;
  const nLen = Math.hypot(nx, nz) || 1;
  const out = hRight.clone().multiplyScalar(nx / nLen).addScaledVector(hFwd, nz / nLen).normalize();
  return { pos, out };
}

// -----------------------------------------------------------------------------
// 1. Roaring Concentric Elliptical Boil Collar (3 layered churning foam skirts)
// -----------------------------------------------------------------------------
function createBoilCollar({ center, hFwd, hRight, radii, breachTime, sunDirRef }) {
  const segU = 192;
  const segV = 30;
  const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  const indices = new Uint32Array(segU * segV * 6);

  let vi = 0;
  let ti = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = inner hugging portal ellipse, 1 = outer blend onto Y=0 ocean
    const scale = 1.03 + v * 1.95; // hugs outside glass ribs (1.03) out to 2.98x
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ang = u * Math.PI * 2;
      const { pos } = ellipsePointAndOutward(ang, radii.x * scale, radii.y * scale, hFwd, hRight, center);
      positions[vi++] = pos.x;
      positions[vi++] = 0;
      positions[vi++] = pos.z;
      uvs[ti++] = u;
      uvs[ti++] = v;
    }
  }

  let ii = 0;
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices[ii++] = a;
      indices[ii++] = b;
      indices[ii++] = c;
      indices[ii++] = b;
      indices[ii++] = d;
      indices[ii++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const uniforms = {
    uTime: { value: 0 },
    uBreachTime: { value: breachTime },
    uSunDir: { value: sunDirRef.clone() },
    uSunsetMix: { value: 1 },
    uCenterXZ: { value: new THREE.Vector2(center.x, center.z) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBreachTime;
      uniform vec2 uCenterXZ;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vHeight;
      varying float vActive;
      ${NOISE_GLSL}

      void main() {
        vUv = uv;
        float ang = uv.x * 6.2831853;
        float radial = uv.y; // 0 inner, 1 outer

        float rise = smoothstep(35.3, 37.2, uTime);
        float settle = 1.0 - smoothstep(41.8, 44.8, uTime);
        float peak = smoothstep(35.8, 37.6, uTime) * (1.0 - smoothstep(38.5, 42.2, uTime));
        vActive = rise * settle;

        vec2 dirXZ = normalize(position.xz - uCenterXZ + vec2(1e-4, 0.0));
        // Smooth rolling surf swells (NO jagged high-frequency tent vertices!)
        float n1 = fbm3(vec2(ang * 2.2, radial * 2.6 - uTime * 1.35));
        float roll = 0.5 + 0.5 * sin(ang * 5.0 + n1 * 2.2 - uTime * 1.8);

        float innerCurl = sin(clamp(radial / 0.62, 0.0, 1.0) * 3.14159265);
        float crestProfile = innerCurl * exp(-radial * 1.55);
        float h = (1.5 + 3.8 * peak) * crestProfile * (0.55 + 0.45 * n1) * vActive;
        float frontDip = mix(0.35, 1.0, smoothstep(0.18, 0.65, abs(sin(ang * 0.5))));
        h *= frontDip;

        vec3 wp = position + vec3(dirXZ.x, 0.0, dirXZ.y) * (radial * 2.4 * peak + n1 * 1.2 * crestProfile * vActive);
        wp.y = h - 0.35 * smoothstep(0.75, 1.0, radial);

        vWorldPos = wp;
        vHeight = h;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunsetMix;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vHeight;
      varying float vActive;
      ${NOISE_GLSL}

      void main() {
        if (vActive < 0.01 || cameraPosition.y < -0.8) discard;
        float ang = vUv.x * 6.2831853;
        float r = vUv.y;

        float nA = fbm4(vec2(ang * 7.5 + uTime * 0.4, r * 6.5 - uTime * 2.4));
        float nB = fbm3(vec2(ang * 20.0 - uTime * 0.9, r * 14.0 - uTime * 3.8));
        float froth = smoothstep(0.36, 0.80, nA * 0.58 + nB * 0.56);

        float edgeFade = smoothstep(0.0, 0.14, r) * (1.0 - smoothstep(0.48, 1.0, r));
        float nearFade = smoothstep(4.5, 13.0, length(cameraPosition - vWorldPos));
        float alpha = edgeFade * froth * nearFade * vActive * (0.50 + 0.42 * smoothstep(0.3, 4.0, vHeight));
        if (alpha < 0.02) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float backLit = pow(clamp(dot(-V, L), 1e-4, 1.0), 2.4);

        vec3 deepAqua = mix(vec3(0.012, 0.15, 0.27), vec3(0.010, 0.085, 0.19), uSunsetMix);
        vec3 foamCore = mix(vec3(0.84, 0.93, 0.99), vec3(0.98, 0.82, 0.68), uSunsetMix * 0.78);
        vec3 goldGlow = vec3(1.35, 0.72, 0.28) * backLit * smoothstep(0.8, 4.5, vHeight) * uSunsetMix;

        vec3 col = mix(deepAqua, foamCore, smoothstep(0.34, 0.86, nA * 0.65 + nB * 0.35 + vHeight * 0.05)) + goldGlow * 0.42;
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.5)), clamp(alpha * 0.84, 0.0, 0.84));
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'breach_boil_collar';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, uniforms };
}

// -----------------------------------------------------------------------------
// 2. Sculpted Towering Water Crown Petals & Giant Outer Wing Spray Curtains
//    Pure analytical ballistic curved ribbons bursting out of the breach ellipse!
// -----------------------------------------------------------------------------
function createWaterSheets({ center, hFwd, hRight, radii, rng, layerConfig, sunDirRef }) {
  const { count, segU, segV, name, renderOrder, isOuter } = layerConfig;
  const vertsPerSheet = (segU + 1) * (segV + 1);
  const trisPerSheet = segU * segV * 2;
  const totalVerts = count * vertsPerSheet;
  const totalIdx = count * trisPerSheet * 3;

  const positions = new Float32Array(totalVerts * 3);
  const aUV = new Float32Array(totalVerts * 2);
  const aBase = new Float32Array(totalVerts * 3);
  const aOut = new Float32Array(totalVerts * 3);
  const aTang = new Float32Array(totalVerts * 3);
  // aParams1: (launchTime, peakHeight, flareDist, curlAmount)
  const aParams1 = new Float32Array(totalVerts * 4);
  // aParams2: (halfWidth, lifeSpan, seed, thickFactor)
  const aParams2 = new Float32Array(totalVerts * 4);
  const indices = new Uint32Array(totalIdx);

  let vCursor = 0;
  let iCursor = 0;

  for (let s = 0; s < count; s++) {
    // Distribute around full 360 deg with slight jitter, slightly thicker on hero flanks
    let baseAng = (s / count) * Math.PI * 2 + (rng() - 0.5) * (Math.PI * 2 / count) * 0.55;
    // Shift front-most sheets subtly outward so a heroic V-gap frames the emerging train nose
    const sinHalf = Math.abs(Math.sin(baseAng * 0.5)); // 0 dead front (+hFwd), 1 dead rear (-hFwd)
    if (sinHalf < 0.20) {
      baseAng += (baseAng >= 0 && baseAng < Math.PI ? 1 : -1) * (0.20 - sinHalf) * 1.15;
    }

    const frontClear = Math.pow(THREE.MathUtils.clamp((Math.abs(Math.sin(baseAng * 0.5)) - 0.08) / 0.42, 0, 1), 0.75);
    // Heroic butterfly-wing bias: tallest along left & right flanks (±45° .. ±135°)
    const flankBoost = Math.pow(Math.abs(Math.sin(baseAng)), 0.75);
    const rearBoost = Math.pow(Math.max(0, -Math.cos(baseAng)), 0.65) * 0.55;
    const wingShape = 0.28 + 0.72 * Math.max(flankBoost, rearBoost * 0.85);

    const scaleR = isOuter ? (1.14 + rng() * 0.26) : (1.03 + rng() * 0.14);
    const { pos: basePos, out: outDir } = ellipsePointAndOutward(
      baseAng, radii.x * scaleR, radii.y * scaleR, hFwd, hRight, center
    );
    const tangDir = new THREE.Vector3(-outDir.z, 0, outDir.x).normalize();

    // Timing: staggered wavelets erupting from 36.45..37.25 so t=37.2 is already exploding,
    // t=37.8 is towering peak majesty, and t=38.6 is a roaring golden falling curtain!
    const launchTime = (isOuter ? 36.68 : 36.48) + rng() * 0.55 + (1.0 - frontClear) * 0.28;
    const peakHeight = (isOuter
      ? (34.0 + rng() * 28.0)
      : (22.0 + rng() * 20.0)) * (0.38 + 0.82 * wingShape) * (0.45 + 0.55 * frontClear);
    const flareDist = (isOuter
      ? (24.0 + rng() * 28.0)
      : (12.0 + rng() * 17.0)) * (0.65 + 0.55 * wingShape);
    const curlAmount = isOuter ? (11.0 + rng() * 16.0) : (5.0 + rng() * 9.5);
    const halfWidth = (isOuter ? (8.5 + rng() * 10.0) : (5.8 + rng() * 7.2)) * (0.76 + 0.35 * flankBoost);
    const lifeSpan = isOuter ? (3.2 + rng() * 1.15) : (2.8 + rng() * 1.0);
    const seed = rng() * 100.0;
    const thickFactor = isOuter ? (0.72 + rng() * 0.28) : (0.88 + rng() * 0.20);

    const sheetStart = vCursor;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const p3 = vCursor * 3;
        const p2 = vCursor * 2;
        const p4 = vCursor * 4;

        positions[p3] = basePos.x;
        positions[p3 + 1] = 0;
        positions[p3 + 2] = basePos.z;

        aUV[p2] = u;
        aUV[p2 + 1] = v;

        aBase[p3] = basePos.x;
        aBase[p3 + 1] = basePos.y;
        aBase[p3 + 2] = basePos.z;

        aOut[p3] = outDir.x;
        aOut[p3 + 1] = outDir.y;
        aOut[p3 + 2] = outDir.z;

        aTang[p3] = tangDir.x;
        aTang[p3 + 1] = tangDir.y;
        aTang[p3 + 2] = tangDir.z;

        aParams1[p4] = launchTime;
        aParams1[p4 + 1] = peakHeight;
        aParams1[p4 + 2] = flareDist;
        aParams1[p4 + 3] = curlAmount;

        aParams2[p4] = halfWidth;
        aParams2[p4 + 1] = lifeSpan;
        aParams2[p4 + 2] = seed;
        aParams2[p4 + 3] = thickFactor;

        vCursor++;
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = sheetStart + iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices[iCursor++] = a;
        indices[iCursor++] = b;
        indices[iCursor++] = c;
        indices[iCursor++] = b;
        indices[iCursor++] = d;
        indices[iCursor++] = c;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(aUV, 2));
  geo.setAttribute('aBase', new THREE.BufferAttribute(aBase, 3));
  geo.setAttribute('aOut', new THREE.BufferAttribute(aOut, 3));
  geo.setAttribute('aTang', new THREE.BufferAttribute(aTang, 3));
  geo.setAttribute('aParams1', new THREE.BufferAttribute(aParams1, 4));
  geo.setAttribute('aParams2', new THREE.BufferAttribute(aParams2, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirRef.clone() },
    uSunsetMix: { value: 1 },
    uIsOuter: { value: isOuter ? 1.0 : 0.0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aBase;
      attribute vec3 aOut;
      attribute vec3 aTang;
      attribute vec4 aParams1;
      attribute vec4 aParams2;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vLife;
      varying float vSeed;
      varying float vThick;
      varying float vHeightNorm;

      ${NOISE_GLSL}

      void main() {
        vUv = uv;
        float u = uv.x; // 0..1 width across curved sheet
        float v = uv.y; // 0 base -> 1 curling crest tip
        float uc = (u - 0.5) * 2.0; // -1..+1

        float launchTime = aParams1.x;
        float peakH      = aParams1.y;
        float flareDist  = aParams1.z;
        float curlAmt    = aParams1.w;

        float halfW      = aParams2.x;
        float lifeSpan   = aParams2.y;
        float seed       = aParams2.z;
        float thick      = aParams2.w;

        float age = uTime - launchTime;
        float life = clamp(age / max(lifeSpan, 0.1), 0.0, 1.0);
        vLife = life;
        vSeed = seed;
        vThick = thick;

        if (age <= 0.0 || life >= 1.0) {
          gl_Position = vec4(0.0, -99999.0, 0.0, 1.0);
          vWorldPos = aBase;
          vNormal = vec3(0.0, 1.0, 0.0);
          vHeightNorm = 0.0;
          return;
        }

        // Explosive ballistic rise envelope: NaN-safe pow bases >= 1e-4!
        float riseT = clamp(age / max(lifeSpan * 0.44, 0.01), 0.0, 1.0);
        float riseFrac = 1.0 - pow(max(1.0 - riseT, 1e-4), 2.65);
        float fallT = max(0.0, (age - lifeSpan * 0.44) / max(lifeSpan * 0.56, 0.01));
        float fallDrop = fallT * fallT * 0.62;
        float hEnv = max(0.0, riseFrac * (1.0 - fallDrop * (0.28 + 0.72 * v)));

        // Graceful rounded ocean-wave crest arc (NO jagged sawtooth paper triangles!)
        float arch = sin(u * 3.14159265);
        float gentleSwell = 0.82 + 0.18 * sin(u * 6.2831853 + seed * 3.1) + 0.10 * cos(u * 9.4247 + seed * 1.9);
        float vEff = v * (0.58 + 0.48 * arch) * gentleSwell;

        float y = vEff * peakH * hEnv - fallT * fallT * v * v * (peakH * 0.34);
        float flare = pow(max(v, 1e-4), 1.38) * flareDist * (0.48 + 0.62 * life)
                    + v * fallT * 10.0;
        float curlPhase = smoothstep(0.48, 1.0, v) * (0.45 + 0.72 * life);
        float curlOut = sin(curlPhase * 1.57) * curlAmt;
        float curlDown = (1.0 - cos(curlPhase * 1.57)) * curlAmt * 0.72;
        y = max(-0.8, y - curlDown);

        float fanWidth = halfW * (0.72 + 0.68 * v + 0.36 * life);
        float arcBend = -uc * uc * (2.8 + 4.8 * v);
        float ripple = sin(u * 9.0 + seed * 2.0 + v * 3.8 - uTime * 2.8) * (0.55 + 1.05 * v);
        float flutter = (vnoise(vec2(u * 3.2 + seed, v * 2.4 - uTime * 1.4)) - 0.5) * 2.2 * v;

        vec3 wp = aBase
                + aOut * (flare + curlOut + arcBend + ripple + flutter)
                + aTang * (uc * fanWidth)
                + vec3(0.0, y, 0.0);

        float fluteSlope = cos(u * 9.0 + seed * 2.0 + v * 3.8 - uTime * 2.8) * 0.35;
        vec3 n = normalize(aOut * (0.85 - 0.35 * curlPhase) + vec3(0.0, 0.45 + 0.4 * curlPhase, 0.0) + aTang * (fluteSlope + uc * 0.35));

        vWorldPos = wp;
        vNormal = n;
        vHeightNorm = clamp(y / max(peakH, 1.0), 0.0, 1.2);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunsetMix;
      uniform float uIsOuter;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vLife;
      varying float vSeed;
      varying float vThick;
      varying float vHeightNorm;

      ${NOISE_GLSL}

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        if (vLife <= 0.005 || vLife >= 0.995 || cameraPosition.y < -1.5) discard;

        // Velocity-stretched vertical liquid filaments & perforated lacy breakup near crest/edges
        float stretchY = v * 2.3 - vLife * 1.55 - uTime * 0.52;
        vec2 uvFil1 = vec2(u * (9.5 + 3.0 * uIsOuter) + vSeed, stretchY + vSeed * 0.3);
        vec2 uvFil2 = vec2(u * 23.0 - vSeed * 1.7, v * 5.2 - vLife * 2.8 - uTime * 0.78);
        vec2 uvDrop = vec2(u * 38.0 + vSeed * 2.3, v * 18.0 - vLife * 3.6);

        float fil1 = fbm4(uvFil1);
        float fil2 = fbm3(uvFil2);
        float beads = vnoise(uvDrop);

        float liquidBody = fil1 * 0.62 + fil2 * 0.28 + beads * 0.20;

        float sideFade = smoothstep(0.0, 0.25, u) * smoothstep(1.0, 0.75, u);
        float baseFade = smoothstep(0.0, 0.10, v);
        float topErode = smoothstep(0.22 + v * 0.56 + vLife * 0.16, 0.66 + v * 0.32, liquidBody);
        float lifeFade = smoothstep(0.0, 0.09, vLife) * (1.0 - smoothstep(0.70, 1.0, vLife));
        float nearCamFade = smoothstep(8.0, 22.0, length(cameraPosition - vWorldPos));

        float alpha = sideFade * baseFade * topErode * lifeFade * vThick * nearCamFade;
        float spraySpark = smoothstep(0.62, 0.90, beads * fil2) * smoothstep(0.42, 0.92, v) * sideFade * lifeFade * nearCamFade;
        alpha = clamp(alpha * 0.88 + spraySpark * 0.30, 0.0, 0.88);
        if (alpha < 0.025) discard;

        // Dramatic liquid lighting: rich glossy ocean-teal core -> snowy froth -> fiery backlit golden rim!
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float gradU = (fil2 - 0.5) * 0.55;
        vec3 litN = normalize(N + vec3(gradU, 0.22 * (fil1 - 0.5), -gradU * 0.5));

        float NdL = clamp(dot(litN, L) * 0.5 + 0.5, 0.0, 1.0);
        float backLight = pow(clamp(dot(-V, L), 1e-4, 1.0), 2.2);
        float rim = pow(clamp(1.0 - abs(dot(litN, V)), 1e-4, 1.0), 2.2);
        float spec = pow(clamp(dot(reflect(-L, litN), V), 1e-4, 1.0), 32.0);

        vec3 denseBase  = mix(vec3(0.012, 0.16, 0.28), vec3(0.015, 0.10, 0.22), uSunsetMix);
        vec3 midFoam    = mix(vec3(0.46, 0.72, 0.84), vec3(0.58, 0.54, 0.58), uSunsetMix * 0.72);
        vec3 crestWhite = mix(vec3(0.92, 0.97, 1.00), vec3(1.08, 0.86, 0.66), uSunsetMix);
        vec3 goldScatter = vec3(1.55, 0.82, 0.28);

        float frothMix = clamp(v * 0.88 + fil2 * 0.42 - 0.22 + uIsOuter * 0.18, 0.0, 1.0);
        vec3 col = mix(denseBase, midFoam, smoothstep(0.10, 0.58, frothMix));
        col = mix(col, crestWhite, smoothstep(0.48, 0.94, frothMix) * (0.45 + 0.55 * NdL));

        float thinness = clamp(1.0 - alpha * 0.55 + v * 0.45, 0.0, 1.0);
        col += goldScatter * (backLight * 0.72 + rim * 0.40 + 0.10 * v) * thinness * uSunsetMix;
        col += vec3(1.6, 1.15, 0.68) * spec * (0.30 + 0.55 * uSunsetMix);
        col += vec3(1.4, 0.95, 0.58) * spraySpark * 0.30;

        col *= mix(0.55, 1.06, NdL * 0.74 + backLight * 0.48 + rim * 0.22);

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.5)), alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  return { mesh, uniforms };
}

// -----------------------------------------------------------------------------
// 3. 3,400 Instanced Ballistic Water Droplets & Velocity-Stretched Mist Streaks
// -----------------------------------------------------------------------------
function createBallisticDroplets({ center, hFwd, hRight, radii, rng, sunDirRef }) {
  const count = 6200;
  // Crisp elongated teardrop/diamond quad billboard oriented along projected velocity in vertex shader
  const baseGeo = new THREE.PlaneGeometry(1, 1, 1, 1);

  const aStartPos = new Float32Array(count * 3);
  const aVelocity = new Float32Array(count * 3);
  const aDropMeta = new Float32Array(count * 4); // (launchTime, size, seed, drag)

  for (let i = 0; i < count; i++) {
    let ang = rng() * Math.PI * 2;
    const sinHalf = Math.abs(Math.sin(ang * 0.5));
    const isHeroFlank = sinHalf > 0.22;
    if (!isHeroFlank && rng() < 0.55) {
      ang += (rng() < 0.5 ? 1 : -1) * (0.35 + rng() * 1.4);
    }

    const rScale = 1.04 + rng() * 0.95;
    const { pos, out } = ellipsePointAndOutward(ang, radii.x * rScale, radii.y * rScale, hFwd, hRight, center);
    const pY = rng() * 4.0;

    const launchTime = 36.45 + Math.pow(rng(), 0.72) * 2.15;
    const speedOut = 10.0 + rng() * 32.0;
    const speedUp = (19.0 + rng() * 42.0) * (isHeroFlank ? 1.08 : 0.70);
    const fwdCarry = 4.0 + rng() * 11.0;

    const vx = out.x * speedOut + hFwd.x * fwdCarry + (rng() - 0.5) * 6.5;
    const vy = speedUp;
    const vz = out.z * speedOut + hFwd.z * fwdCarry + (rng() - 0.5) * 6.5;

    const i3 = i * 3;
    const i4 = i * 4;
    aStartPos[i3] = pos.x;
    aStartPos[i3 + 1] = pY;
    aStartPos[i3 + 2] = pos.z;

    aVelocity[i3] = vx;
    aVelocity[i3 + 1] = vy;
    aVelocity[i3 + 2] = vz;

    // Photoreal fine sparkling water spray scale (0.12..0.46 m beads, rare 0.55 m splashes)
    const size = rng() < 0.86 ? (0.11 + rng() * 0.26) : (0.34 + rng() * 0.28);
    const drag = 0.22 + rng() * 0.40;
    aDropMeta[i4] = launchTime;
    aDropMeta[i4 + 1] = size;
    aDropMeta[i4 + 2] = rng() * 100.0;
    aDropMeta[i4 + 3] = drag;
  }

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.setAttribute('position', baseGeo.getAttribute('position'));
  instGeo.setAttribute('uv', baseGeo.getAttribute('uv'));
  instGeo.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(aStartPos, 3));
  instGeo.setAttribute('aVelocity', new THREE.InstancedBufferAttribute(aVelocity, 3));
  instGeo.setAttribute('aDropMeta', new THREE.InstancedBufferAttribute(aDropMeta, 4));
  instGeo.instanceCount = count;

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirRef.clone() },
    uSunsetMix: { value: 1 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aStartPos;
      attribute vec3 aVelocity;
      attribute vec4 aDropMeta;

      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vSpeed;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        float t0   = aDropMeta.x;
        float size = aDropMeta.y;
        float seed = aDropMeta.z;
        float drag = aDropMeta.w;
        vSeed = seed;

        float dt = uTime - t0;
        if (dt <= 0.0 || dt > 5.2) {
          gl_Position = vec4(0.0, -99999.0, 0.0, 1.0);
          vLife = 0.0;
          vSpeed = 0.0;
          vWorldPos = aStartPos;
          return;
        }

        // Exact analytical ballistic arc with exponential air drag
        float g = -15.8;
        float ek = exp(-drag * dt);
        float integ = (1.0 - ek) / max(drag, 0.01);
        vec3 p = aStartPos + aVelocity * integ + vec3(0.0, g * (dt - integ) / max(drag, 0.01), 0.0);
        vec3 vel = aVelocity * ek + vec3(0.0, g * integ, 0.0);

        if (p.y < -1.5) {
          gl_Position = vec4(0.0, -99999.0, 0.0, 1.0);
          vLife = 0.0;
          vSpeed = 0.0;
          vWorldPos = p;
          return;
        }

        float speed = length(vel);
        vSpeed = speed;
        vLife = clamp(dt / 4.2, 0.0, 1.0);

        // Camera-facing streak axis aligned with droplet velocity!
        vec3 toCam = normalize(cameraPosition - p);
        vec3 dir = normalize(vel + vec3(0.0, 1e-4, 0.0));
        vec3 side = cross(toCam, dir);
        float sideLen = length(side);
        if (sideLen < 0.05) {
          side = normalize(cross(toCam, vec3(1.0, 0.0, 0.0)));
        } else {
          side /= sideLen;
        }
        vec3 upAxis = normalize(cross(side, toCam));

        // Stretch proportionally to speed for razor-crisp liquid motion streaks
        float stretch = clamp(1.15 + speed * 0.052, 1.15, 3.2);
        vec3 wp = p + side * (position.x * size) + upAxis * (position.y * size * stretch);
        vWorldPos = wp;

        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uSunsetMix;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vSpeed;
      varying vec3 vWorldPos;

      void main() {
        if (vLife <= 0.0 || cameraPosition.y < -0.5) discard;
        vec2 q = vUv - 0.5;
        float r = length(q * vec2(2.1, 2.0));
        // Guaranteed strict 0.0 well inside quad boundary -> ZERO boxy clipping ever!
        float edgeMask = 1.0 - smoothstep(0.45, 0.94, r);
        if (edgeMask <= 0.005) discard;

        float core = exp(-r * r * 11.0);
        float halo = exp(-r * r * 4.0) * 0.35;
        float shape = (core + halo) * edgeMask;

        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        float nearFade = smoothstep(8.0, 24.0, camDist);
        if (nearFade <= 0.005) discard;

        vec3 V = toCam / max(camDist, 1e-4);
        vec3 L = normalize(uSunDir);
        float backLit = pow(clamp(dot(-V, L), 1e-4, 1.0), 2.0);
        float glint = fract(sin(vSeed * 12.9898) * 43758.5453);

        vec3 coolDrop = vec3(0.76, 0.90, 0.98);
        vec3 warmDrop = vec3(1.18, 0.88, 0.60);
        vec3 col = mix(coolDrop, warmDrop, uSunsetMix * (0.40 + 0.60 * backLit));
        col += vec3(1.55, 1.02, 0.50) * backLit * core * (0.28 + 0.72 * glint);

        float fade = smoothstep(0.0, 0.06, vLife) * (1.0 - smoothstep(0.68, 1.0, vLife));
        float alpha = clamp(shape * fade * nearFade * (0.68 + 0.25 * clamp(vSpeed / 30.0, 0.0, 1.0)), 0.0, 0.92);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.0)), alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.name = 'breach_ballistic_droplets';
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return { mesh, uniforms };
}

// -----------------------------------------------------------------------------
// 4. Layered Volumetric Backlit Mist Plumes hanging over the caldera
// -----------------------------------------------------------------------------
function createMistPlumes({ center, hFwd, hRight, radii, rng, sunDirRef }) {
  const count = 170;
  const baseGeo = new THREE.PlaneGeometry(1, 1);

  const aStartPos = new Float32Array(count * 3);
  const aDrift = new Float32Array(count * 3);
  const aMeta = new Float32Array(count * 4); // (t0, life, baseSize, seed)

  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const scale = 1.05 + rng() * 1.45;
    const { pos, out } = ellipsePointAndOutward(ang, radii.x * scale, radii.y * scale, hFwd, hRight, center);
    const i3 = i * 3;
    const i4 = i * 4;

    aStartPos[i3] = pos.x;
    aStartPos[i3 + 1] = 2.0 + rng() * 14.0;
    aStartPos[i3 + 2] = pos.z;

    const driftOut = 3.5 + rng() * 10.0;
    aDrift[i3] = out.x * driftOut + hFwd.x * 3.0;
    aDrift[i3 + 1] = 4.5 + rng() * 11.5;
    aDrift[i3 + 2] = out.z * driftOut + hFwd.z * 3.0;

    aMeta[i4] = 36.5 + rng() * 2.1;
    aMeta[i4 + 1] = 3.2 + rng() * 2.2;
    aMeta[i4 + 2] = 16.0 + rng() * 26.0;
    aMeta[i4 + 3] = rng() * 50.0;
  }

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.setAttribute('position', baseGeo.getAttribute('position'));
  instGeo.setAttribute('uv', baseGeo.getAttribute('uv'));
  instGeo.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(aStartPos, 3));
  instGeo.setAttribute('aDrift', new THREE.InstancedBufferAttribute(aDrift, 3));
  instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
  instGeo.instanceCount = count;

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirRef.clone() },
    uSunsetMix: { value: 1 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aStartPos;
      attribute vec3 aDrift;
      attribute vec4 aMeta;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        float t0 = aMeta.x;
        float lifeDur = aMeta.y;
        float size = aMeta.z;
        vSeed = aMeta.w;

        float dt = uTime - t0;
        if (dt <= 0.0 || dt >= lifeDur) {
          gl_Position = vec4(0.0, -99999.0, 0.0, 1.0);
          vLife = 0.0;
          vWorldPos = aStartPos;
          return;
        }
        float life = dt / lifeDur;
        vLife = life;

        float ease = 1.0 - pow(max(1.0 - life, 1e-4), 1.8);
        vec3 p = aStartPos + aDrift * ease * 1.45;
        float curSize = size * (0.55 + 0.95 * ease);

        vec3 toCam = normalize(cameraPosition - p);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        vec3 up = cross(toCam, right);

        vec3 wp = p + right * (position.x * curSize) + up * (position.y * curSize * 0.78);
        vWorldPos = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunsetMix;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}

      void main() {
        if (vLife <= 0.0 || vLife >= 1.0 || cameraPosition.y < -0.5) discard;
        vec2 q = vUv - 0.5;
        float r = length(q);
        float soft = smoothstep(0.5, 0.08, r);
        if (soft < 0.02) discard;

        float nearFade = smoothstep(10.0, 32.0, length(cameraPosition - vWorldPos));
        float n = fbm3(vUv * 4.2 + vec2(vSeed, -uTime * 0.14));
        float puff = soft * smoothstep(0.28, 0.80, n + soft * 0.35);
        float env = sin(vLife * 3.14159265);
        float alpha = puff * env * nearFade * 0.19;
        if (alpha < 0.008) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float backLit = pow(clamp(dot(-V, L), 1e-4, 1.0), 1.9);

        vec3 mistShadow = mix(vec3(0.55, 0.72, 0.82), vec3(0.46, 0.38, 0.48), uSunsetMix);
        vec3 mistGold   = mix(vec3(0.95, 1.00, 1.05), vec3(1.28, 0.78, 0.42), uSunsetMix);
        vec3 col = mix(mistShadow, mistGold, 0.35 + 0.65 * backLit);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.name = 'breach_mist_plumes';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return { mesh, uniforms };
}

// -----------------------------------------------------------------------------
// 5. Two Expanding Raised Translucent Shockwave Crest Rings on Y = 0
// -----------------------------------------------------------------------------
function createShockwaveRings({ center, hFwd, hRight, radii, sunDirRef }) {
  const segU = 192;
  const segV = 16;
  const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  const indices = new Uint32Array(segU * segV * 6);

  let vi = 0, ti = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ang = u * Math.PI * 2;
      positions[vi++] = Math.sin(ang);
      positions[vi++] = 0;
      positions[vi++] = Math.cos(ang);
      uvs[ti++] = u;
      uvs[ti++] = v;
    }
  }
  let ii = 0;
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices[ii++] = a; indices[ii++] = b; indices[ii++] = c;
      indices[ii++] = b; indices[ii++] = d; indices[ii++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const group = new THREE.Group();
  group.name = 'breach_shockwave_rings';
  const ringUniforms = [];

  for (let r = 0; r < 2; r++) {
    const uniforms = {
      uTime: { value: 0 },
      uStartT: { value: r === 0 ? 36.6 : 37.35 },
      uSpeed: { value: r === 0 ? 28.0 : 34.0 },
      uMaxH: { value: r === 0 ? 4.2 : 2.9 },
      uCenter: { value: center.clone() },
      uFwd: { value: hFwd.clone() },
      uRight: { value: hRight.clone() },
      uRadii: { value: radii.clone() },
      uSunDir: { value: sunDirRef.clone() },
      uSunsetMix: { value: 1 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uStartT;
        uniform float uSpeed;
        uniform float uMaxH;
        uniform vec3 uCenter;
        uniform vec3 uFwd;
        uniform vec3 uRight;
        uniform vec2 uRadii;
        varying vec2 vUv;
        varying float vEnv;
        varying vec3 vWorldPos;
        ${NOISE_GLSL}

        void main() {
          vUv = uv;
          float dt = uTime - uStartT;
          float env = smoothstep(0.0, 0.35, dt) * (1.0 - smoothstep(3.2, 6.2, dt));
          vEnv = env;
          if (env <= 0.005) {
            gl_Position = vec4(0.0, -99999.0, 0.0, 1.0);
            vWorldPos = uCenter;
            return;
          }
          float expand = max(0.0, dt * uSpeed);
          float v = uv.y;
          float ang = uv.x * 6.2831853;
          float wobble = 1.0 + 0.14 * sin(ang * 7.0 + uTime * 2.5) + 0.09 * cos(ang * 13.0 - uTime * 3.1);
          float rA = uRadii.x * 1.15 + expand * 0.92 * wobble;
          float rB = uRadii.y * 1.08 + expand * 0.92 * wobble;

          float s = sin(ang);
          float c = cos(ang);
          float lipFlare = v * (4.5 + expand * 0.08);
          vec3 wp = uCenter
                  + uRight * (s * (rA + lipFlare))
                  + uFwd * (c * (rB + lipFlare));
          float h = sin(v * 3.14159265) * uMaxH * env * (0.65 + 0.5 * vnoise(vec2(ang * 6.0, uTime * 1.8)));
          wp.y = h - 0.5;
          vWorldPos = wp;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uSunsetMix;
        varying vec2 vUv;
        varying float vEnv;
        varying vec3 vWorldPos;
        ${NOISE_GLSL}

        void main() {
          if (vEnv <= 0.005 || cameraPosition.y < -0.5) discard;
          float n = fbm3(vec2(vUv.x * 28.0 + uTime * 0.5, vUv.y * 6.0 - uTime * 2.0));
          float mask = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.44, vUv.y) * smoothstep(0.38, 0.82, n);
          float nearFade = smoothstep(6.0, 16.0, length(cameraPosition - vWorldPos));
          float alpha = mask * vEnv * nearFade * 0.48;
          if (alpha < 0.02) discard;

          vec3 V = normalize(cameraPosition - vWorldPos);
          float backLit = pow(clamp(dot(-V, normalize(uSunDir)), 1e-4, 1.0), 2.2);
          vec3 deepCol = vec3(0.04, 0.20, 0.34);
          vec3 foamCol = mix(vec3(0.72, 0.89, 0.96), vec3(1.18, 0.82, 0.50), uSunsetMix * (0.50 + 0.50 * backLit));
          vec3 col = mix(deepCol, foamCol, smoothstep(0.35, 0.85, n));
          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), alpha);
        }
      `
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = 2;
    group.add(m);
    ringUniforms.push(uniforms);
  }
  return { group, ringUniforms };
}

// -----------------------------------------------------------------------------
// 6. Underwater Cavitation Bubble Vortex Column (wrapping OUTSIDE glass tower)
//    Visible during ascent t = 33.8 .. 37.6 looking up toward the ocean surface.
// -----------------------------------------------------------------------------
function createUnderwaterVortex({ track, sunDirRef }) {
  const segT = 48; // along curve from Y=-98 up to Y=-1
  const segA = 36;
  const sStart = 0.782;
  const sEnd = track.BREACH_S - 0.0012;

  const positions = new Float32Array((segT + 1) * (segA + 1) * 3);
  const uvs = new Float32Array((segT + 1) * (segA + 1) * 2);
  const indices = new Uint32Array(segT * segA * 6);

  let vi = 0, ti = 0;
  for (let it = 0; it <= segT; it++) {
    const v = it / segT;
    const s = sStart + (sEnd - sStart) * v;
    const f = track.getFrame(s);
    // Funnel flares gracefully upward near ocean surface, ALWAYS >= 9.6 m clear of tunnel centerline!
    const rad = 9.8 + Math.pow(v, 2.2) * 14.0;
    for (let ia = 0; ia <= segA; ia++) {
      const u = ia / segA;
      const ang = u * Math.PI * 2;
      const p = f.pos.clone()
        .addScaledVector(f.right, Math.cos(ang) * rad)
        .addScaledVector(f.up, Math.sin(ang) * rad);
      // Clamp strictly below ocean surface
      if (p.y > -0.6) p.y = -0.6;
      positions[vi++] = p.x;
      positions[vi++] = p.y;
      positions[vi++] = p.z;
      uvs[ti++] = u;
      uvs[ti++] = v;
    }
  }
  let ii = 0;
  const stride = segA + 1;
  for (let it = 0; it < segT; it++) {
    for (let ia = 0; ia < segA; ia++) {
      const a = it * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices[ii++] = a; indices[ii++] = b; indices[ii++] = c;
      indices[ii++] = b; indices[ii++] = d; indices[ii++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirRef.clone() }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vWorldPos = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}

      void main() {
        if (cameraPosition.y > 4.0) discard;
        float env = smoothstep(32.8, 35.8, uTime) * (1.0 - smoothstep(38.0, 39.2, uTime));
        if (env <= 0.01) discard;

        // Rising helical cavitation bubble ribbons swirling toward Snell's window
        // Smoothly fades well below Y = 0 so NO hard cylinder edge ever crosses the silo crown!
        float swirl = vUv.x * 6.0 + vUv.y * 4.5 - uTime * 1.45;
        float s1 = smoothstep(0.42, 0.90, fbm3(vec2(swirl, vUv.y * 5.0 - uTime * 2.2)));
        float s2 = pow(max(0.5 + 0.5 * sin(swirl * 6.28318), 1e-4), 4.0);
        float verticalFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(0.96, 0.48, vUv.y);
        float depthFade = smoothstep(-2.0, -14.0, vWorldPos.y);
        float intensity = (s1 * 0.60 + s2 * 0.45) * verticalFade * depthFade * env;
        if (intensity < 0.02) discard;

        vec3 col = mix(vec3(0.16, 0.72, 0.88), vec3(0.92, 0.72, 0.42), smoothstep(0.35, 0.85, vUv.y));
        gl_FragColor = vec4(clamp(col * intensity * 0.28, vec3(0.0), vec3(1.5)), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'breach_underwater_vortex';
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, uniforms };
}

export function createBreachSystem({ track, breachPos, breachFwd, breachRight, breachRadii, rng, sunDirRef }) {
  const root = new THREE.Group();
  root.name = 'ocean_breach_system';

  // Shift center +1.0 m forward along hFwd to match exact cutout in surface.js
  const center = breachPos.clone().addScaledVector(breachFwd, 1.0);
  center.y = 0;

  const boil = createBoilCollar({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    breachTime: track.BREACH_TIME,
    sunDirRef
  });
  root.add(boil.mesh);

  const innerCrown = createWaterSheets({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    rng,
    sunDirRef,
    layerConfig: {
      count: 28,
      segU: 22,
      segV: 30,
      name: 'breach_inner_crown',
      renderOrder: 4,
      isOuter: false
    }
  });
  root.add(innerCrown.mesh);

  const outerWings = createWaterSheets({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    rng,
    sunDirRef,
    layerConfig: {
      count: 34,
      segU: 24,
      segV: 34,
      name: 'breach_outer_wings',
      renderOrder: 5,
      isOuter: true
    }
  });
  root.add(outerWings.mesh);

  const droplets = createBallisticDroplets({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    rng,
    sunDirRef
  });
  root.add(droplets.mesh);

  const mist = createMistPlumes({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    rng,
    sunDirRef
  });
  root.add(mist.mesh);

  const shocks = createShockwaveRings({
    center,
    hFwd: breachFwd,
    hRight: breachRight,
    radii: breachRadii,
    sunDirRef
  });
  root.add(shocks.group);

  const vortex = createUnderwaterVortex({ track, sunDirRef });
  root.add(vortex.mesh);

  function update(t, sunDir, sunsetMix) {
    // Only keep explosive above-water breach elements visible during their active window
    const breachActive = t >= 35.1 && t <= 44.9;
    boil.mesh.visible = breachActive;
    innerCrown.mesh.visible = breachActive;
    outerWings.mesh.visible = breachActive;
    droplets.mesh.visible = t >= 36.4 && t <= 44.5;
    mist.mesh.visible = t >= 36.4 && t <= 44.8;
    shocks.group.visible = t >= 36.5 && t <= 44.8;
    vortex.mesh.visible = t >= 32.7 && t <= 39.3;

    boil.uniforms.uTime.value = t;
    boil.uniforms.uSunDir.value.copy(sunDir);
    boil.uniforms.uSunsetMix.value = sunsetMix;

    innerCrown.uniforms.uTime.value = t;
    innerCrown.uniforms.uSunDir.value.copy(sunDir);
    innerCrown.uniforms.uSunsetMix.value = sunsetMix;

    outerWings.uniforms.uTime.value = t;
    outerWings.uniforms.uSunDir.value.copy(sunDir);
    outerWings.uniforms.uSunsetMix.value = sunsetMix;

    droplets.uniforms.uTime.value = t;
    droplets.uniforms.uSunDir.value.copy(sunDir);
    droplets.uniforms.uSunsetMix.value = sunsetMix;

    mist.uniforms.uTime.value = t;
    mist.uniforms.uSunDir.value.copy(sunDir);
    mist.uniforms.uSunsetMix.value = sunsetMix;

    for (const u of shocks.ringUniforms) {
      u.uTime.value = t;
      u.uSunDir.value.copy(sunDir);
      u.uSunsetMix.value = sunsetMix;
    }

    vortex.uniforms.uTime.value = t;
    vortex.uniforms.uSunDir.value.copy(sunDir);
  }

  return { root, update };
}
