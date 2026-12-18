import * as THREE from 'three';
import {
  S_START,
  S_ASCENT_END,
  CLEAR_HERO,
  GLSL_FOG_NOISE,
  pickPalette,
  range,
  enforceClearance
} from './palette.js';

export function createBiolumPlankton({ rng, trackCache, track }) {
  const group = new THREE.Group();
  group.name = 'biolum_plankton_and_wake';

  // --- 1) 12,000 SPARKLING BIOLUMINESCENT PLANKTON MOTES (deterministic train-wake vortex) ---
  const count = 12000;
  const posArr = new Float32Array(count * 3);
  const centerArr = new Float32Array(count * 3);
  const rightArr = new Float32Array(count * 3);
  const upArr = new Float32Array(count * 3);
  const tangArr = new Float32Array(count * 3);
  const ruArr = new Float32Array(count * 2);
  const colArr = new Float32Array(count * 3);
  const metaArr = new Float32Array(count * 3); // x: s, y: size, z: phase

  const minR = 13.1; // strictly clear of tunnel corridor (CONTRACT.md)
  for (let i = 0; i < count; i++) {
    const s = range(rng, S_START, S_ASCENT_END + 0.008);
    const fr = trackCache.sample(s);
    // Concentrate 55% in dramatic foreground halo (13.1..28 m) and 45% in deep cathedral clouds (28..76 m)
    const rad = rng() < 0.55 ? range(rng, minR, 28.0) : range(rng, 28.0, 76.0);
    const ang = rng() * Math.PI * 2;
    let r = Math.cos(ang) * rad;
    let u = Math.sin(ang) * rad * 0.85 + 3.0;
    if (u < -22.0) u = range(rng, -20.0, 32.0);
    [r, u] = enforceClearance(r, u, minR);

    const p = fr.pos.clone().addScaledVector(fr.right, r).addScaledVector(fr.up, u);
    posArr[i * 3] = p.x; posArr[i * 3 + 1] = p.y; posArr[i * 3 + 2] = p.z;

    centerArr[i * 3] = fr.pos.x; centerArr[i * 3 + 1] = fr.pos.y; centerArr[i * 3 + 2] = fr.pos.z;
    rightArr[i * 3] = fr.right.x; rightArr[i * 3 + 1] = fr.right.y; rightArr[i * 3 + 2] = fr.right.z;
    upArr[i * 3] = fr.up.x; upArr[i * 3 + 1] = fr.up.y; upArr[i * 3 + 2] = fr.up.z;
    tangArr[i * 3] = fr.tangent.x; tangArr[i * 3 + 1] = fr.tangent.y; tangArr[i * 3 + 2] = fr.tangent.z;
    ruArr[i * 2] = r; ruArr[i * 2 + 1] = u;

    // Electric cyan dominant dinoflagellate sparkle, laced with magenta, UV, aqua, gold motes
    const pal = pickPalette(rng, [0.46, 0.16, 0.14, 0.10, 0.14]);
    const c = rng() < 0.35 ? pal.accent : pal.core;
    colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;

    metaArr[i * 3] = s;
    metaArr[i * 3 + 1] = rng() < 0.06 ? range(rng, 2.8, 4.6) : range(rng, 0.9, 2.6);
    metaArr[i * 3 + 2] = range(rng, 0, Math.PI * 2);
  }

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  ptsGeo.setAttribute('aCenter', new THREE.BufferAttribute(centerArr, 3));
  ptsGeo.setAttribute('aRightVec', new THREE.BufferAttribute(rightArr, 3));
  ptsGeo.setAttribute('aUpVec', new THREE.BufferAttribute(upArr, 3));
  ptsGeo.setAttribute('aTangVec', new THREE.BufferAttribute(tangArr, 3));
  ptsGeo.setAttribute('aRU', new THREE.BufferAttribute(ruArr, 2));
  ptsGeo.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));
  ptsGeo.setAttribute('aMeta', new THREE.BufferAttribute(metaArr, 3));
  ptsGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(-40, -280, 3900), 1200);

  const ptsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTrainS: { value: 0.65 },
      uFogDensity: { value: 0.0028 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aRightVec;
      attribute vec3 aUpVec;
      attribute vec3 aTangVec;
      attribute vec2 aRU;
      attribute vec3 aColor;
      attribute vec3 aMeta; // x: s, y: size, z: phase

      uniform float uTime;
      uniform float uTrainS;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vWake;
      varying float vDist;
      varying float vPhase;

      void main() {
        float s = aMeta.x;
        float size = aMeta.y;
        float ph = aMeta.z;

        float r = aRU.x;
        float u = aRU.y;
        float radialDist = length(vec2(r, u));

        // Deterministic hydrodynamic train wake (brightening + helical vortex swirl)
        float ds = s - uTrainS; // negative behind train nose
        float inWake = smoothstep(0.005, -0.0025, ds) * exp(min(0.0, ds + 0.0025) * 46.0);
        float prox = exp(-max(0.0, radialDist - 13.0) * 0.052);
        float wake = inWake * prox;

        // Swirl angle & gentle radial expansion (strictly >= 13.0 m clear of tunnel)
        float swirlSign = mod(ph * 10.0, 2.0) > 1.0 ? 1.0 : -1.0;
        float swirlAng = wake * swirlSign * (1.8 + 0.9 * sin(ph));
        float ca = cos(swirlAng);
        float sa = sin(swirlAng);
        vec2 ruRot = vec2(r * ca - u * sa, r * sa + u * ca);

        // Ambient gentle ocean current drift
        ruRot.x += sin(uTime * 0.42 + ph) * 1.45;
        ruRot.y += cos(uTime * 0.35 + ph * 1.3) * 1.15;

        // Push gently outward on wake pass & strictly enforce >= 13.0 m corridor
        float lenRU = length(ruRot);
        float targetR = max(13.05, lenRU + wake * 2.8);
        ruRot *= (targetR / max(0.001, lenRU));

        vec3 worldP = aCenter
          + aRightVec * ruRot.x
          + aUpVec * ruRot.y
          + aTangVec * (sin(uTime * 0.25 + ph) * 2.0 - wake * 10.5);

        vec4 viewPos = viewMatrix * vec4(worldP, 1.0);
        gl_Position = projectionMatrix * viewPos;
        float dist = max(1.0, length(viewPos.xyz));

        // Gentle organic twinkle (slow harmonic, flash-safe)
        float twinkle = 0.58 + 0.42 * sin(uTime * 2.1 + ph * 7.0);
        float wakeScale = 1.0 + wake * 0.95;
        gl_PointSize = clamp((size * wakeScale * 340.0) / dist, 1.4, 21.0);

        vColor = mix(aColor, vec3(0.65, 0.94, 1.0), wake * 0.45);
        vAlpha = clamp((0.40 + 0.50 * twinkle) * (0.65 + wake * 0.95), 0.0, 1.05);
        vWake = wake;
        vDist = dist;
        vPhase = ph;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFogDensity;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vWake;
      varying float vDist;
      varying float vPhase;
      ${GLSL_FOG_NOISE}
      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float d = length(uv);
        if (d > 1.0) discard;
        // Soft luminous bokeh core + crisp star sparkle on excited wake motes
        float core = exp(-d * d * 7.0);
        float halo = pow(1.0 - d, 2.8) * 0.36;
        float star = (exp(-abs(uv.x) * 12.0) + exp(-abs(uv.y) * 12.0)) * exp(-d * 3.5) * (0.10 + 0.30 * vWake);
        vec3 col = vColor * (core * 1.05 + halo + star) * (0.75 + 0.95 * vWake);
        col = biolumToneFade(col, vDist, uFogDensity, true);
        float camFade = smoothstep(2.5, 8.5, vDist);
        float a = clamp((core + halo * 0.5) * vAlpha * camFade, 0.0, 1.0);
        gl_FragColor = vec4(col * camFade, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  const points = new THREE.Points(ptsGeo, ptsMat);
  points.name = 'biolum_plankton_points';
  points.frustumCulled = false;
  points.renderOrder = 4;
  group.add(points);

  // --- 2) 950 SWIRLING WAKE SPORE STREAKS (elongated luminous hydrodynamic trails behind train) ---
  const streakCount = 950;
  const baseQuad = new THREE.PlaneGeometry(1, 1, 6, 1);
  const sCenter = new Float32Array(streakCount * 3);
  const sRight = new Float32Array(streakCount * 3);
  const sUp = new Float32Array(streakCount * 3);
  const sTang = new Float32Array(streakCount * 3);
  const sParams = new Float32Array(streakCount * 4); // x: s, y: r, z: u, w: phase
  const sColor = new Float32Array(streakCount * 3);

  for (let i = 0; i < streakCount; i++) {
    const s = range(rng, S_START, S_ASCENT_END);
    const fr = trackCache.sample(s);
    const rad = range(rng, 13.4, 30.0);
    const ang = rng() * Math.PI * 2;
    const [r, u] = enforceClearance(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.9 + 1.0, 13.2);
    sCenter[i * 3] = fr.pos.x; sCenter[i * 3 + 1] = fr.pos.y; sCenter[i * 3 + 2] = fr.pos.z;
    sRight[i * 3] = fr.right.x; sRight[i * 3 + 1] = fr.right.y; sRight[i * 3 + 2] = fr.right.z;
    sUp[i * 3] = fr.up.x; sUp[i * 3 + 1] = fr.up.y; sUp[i * 3 + 2] = fr.up.z;
    sTang[i * 3] = fr.tangent.x; sTang[i * 3 + 1] = fr.tangent.y; sTang[i * 3 + 2] = fr.tangent.z;
    sParams[i * 4] = s;
    sParams[i * 4 + 1] = r;
    sParams[i * 4 + 2] = u;
    sParams[i * 4 + 3] = range(rng, 0, Math.PI * 2);

    const pal = pickPalette(rng, [0.52, 0.16, 0.14, 0.08, 0.10]);
    sColor[i * 3] = pal.accent.r; sColor[i * 3 + 1] = pal.accent.g; sColor[i * 3 + 2] = pal.accent.b;
  }

  baseQuad.setAttribute('aCenter', new THREE.InstancedBufferAttribute(sCenter, 3));
  baseQuad.setAttribute('aRightVec', new THREE.InstancedBufferAttribute(sRight, 3));
  baseQuad.setAttribute('aUpVec', new THREE.InstancedBufferAttribute(sUp, 3));
  baseQuad.setAttribute('aTangVec', new THREE.InstancedBufferAttribute(sTang, 3));
  baseQuad.setAttribute('aParams', new THREE.InstancedBufferAttribute(sParams, 4));
  baseQuad.setAttribute('aColor', new THREE.InstancedBufferAttribute(sColor, 3));
  baseQuad.boundingSphere = new THREE.Sphere(new THREE.Vector3(-40, -280, 3900), 1200);

  const streakMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTrainS: { value: 0.65 },
      uFogDensity: { value: 0.0026 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aRightVec;
      attribute vec3 aUpVec;
      attribute vec3 aTangVec;
      attribute vec4 aParams; // x: s, y: r, z: u, w: phase
      attribute vec3 aColor;

      uniform float uTime;
      uniform float uTrainS;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vWake;
      varying float vDist;

      void main() {
        float s = aParams.x;
        float r0 = aParams.y;
        float u0 = aParams.z;
        float ph = aParams.w;

        float ds = s - uTrainS;
        float inWake = smoothstep(0.004, -0.002, ds) * exp(min(0.0, ds + 0.002) * 52.0);
        float radial = length(vec2(r0, u0));
        float prox = exp(-max(0.0, radial - 13.0) * 0.06);
        float wake = inWake * prox;

        // Swirl curved helical ribbon aligned along hydrodynamic wake vortex (organic, not straight sticks!)
        float along = position.x; // -0.5 .. +0.5
        float across = position.y; // -0.5 .. +0.5
        float ribbonLen = mix(2.8, 12.5, wake);
        float ribbonW = mix(0.032, 0.14, wake);

        float swirlSign = mod(ph * 10.0, 2.0) > 1.0 ? 1.0 : -1.0;
        float ang = wake * swirlSign * (1.35 + along * 1.15) + along * 0.35 * swirlSign + sin(uTime * 0.4 + ph) * 0.12;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 ru = vec2(r0 * ca - u0 * sa, r0 * sa + u0 * ca);
        float lenRU = length(ru);
        float safeR = max(CLEAR_MIN, lenRU + wake * 2.0 + sin(along * 3.14159 + ph) * 0.85);
        ru *= (safeR / max(0.001, lenRU));

        vec3 radialDir = normalize(aRightVec * ru.x + aUpVec * ru.y);
        vec3 sideDir = normalize(cross(aTangVec, radialDir));
        vec3 worldP = aCenter
          + aRightVec * ru.x
          + aUpVec * ru.y
          + aTangVec * (along * ribbonLen - wake * 5.0)
          + sideDir * (across * ribbonW);

        vec4 viewPos = viewMatrix * vec4(worldP, 1.0);
        gl_Position = projectionMatrix * viewPos;
        vUv = uv;
        vColor = aColor;
        vWake = wake;
        vDist = length(viewPos.xyz);
      }
    `.replace('CLEAR_MIN', CLEAR_HERO.toFixed(1)),
    fragmentShader: /* glsl */ `
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vWake;
      varying float vDist;
      ${GLSL_FOG_NOISE}
      void main() {
        float xFade = pow(sin(vUv.x * 3.14159), 2.0);
        float yFade = exp(-pow((vUv.y - 0.5) / 0.22, 2.0));
        float camFade = smoothstep(5.0, 14.0, vDist);
        // Streaks ONLY flare inside the train's hydrodynamic vortex wake (no calm-water laser lines)
        float intensity = xFade * yFade * (0.68 * vWake) * camFade;
        vec3 col = vColor * intensity * 0.90;
        col = biolumToneFade(col, vDist, uFogDensity, true);
        gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.80));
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

  const streakMesh = new THREE.InstancedMesh(baseQuad, streakMat, streakCount);
  streakMesh.name = 'biolum_wake_streaks';
  streakMesh.frustumCulled = false;
  streakMesh.renderOrder = 4;
  const identity = new THREE.Matrix4();
  for (let i = 0; i < streakCount; i++) {
    streakMesh.setMatrixAt(i, identity);
  }
  streakMesh.instanceMatrix.needsUpdate = true;
  group.add(streakMesh);

  const update = (t) => {
    const s = track.trainS(t);
    ptsMat.uniforms.uTime.value = t;
    ptsMat.uniforms.uTrainS.value = s;
    streakMat.uniforms.uTime.value = t;
    streakMat.uniforms.uTrainS.value = s;
  };

  return {
    group,
    update,
    counts: { motes: count, wakeStreaks: streakCount }
  };
}
