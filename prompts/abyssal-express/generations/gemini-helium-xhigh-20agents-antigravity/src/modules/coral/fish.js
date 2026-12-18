import * as THREE from 'three';
import { clamp, GLSL_REEF_COMMON } from './noise.js';

// Build an authentic sculpted 3D fish geometry (+Z = nose, -Z = forked tail, +Y = dorsal, +X = flank)
// UV.x maps nose (1.0) -> tail (0.0); UV.y maps belly (0.0) -> dorsal (1.0)
function buildFishGeometry(style = 'tang') {
  const isTang = style === 'blue_tang' || style === 'yellow_tang';
  const isAnthias = style === 'anthias';
  const bodyLen = isTang ? 1.0 : isAnthias ? 1.15 : 1.25;
  const maxH = isTang ? 0.62 : isAnthias ? 0.34 : 0.24;
  const maxW = isTang ? 0.14 : isAnthias ? 0.10 : 0.08;

  const segZ = 14;
  const segRing = 12;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const u = iz / segZ; // 0 = tail tip, 1 = snout
    const z = (u - 0.5) * bodyLen;

    // Anatomical lateral profile height(u) & width(u)
    let h, w;
    if (u < 0.20) {
      // Forked caudal fin flaring out
      const ft = (0.20 - u) / 0.20;
      h = (isTang ? 0.14 + ft * 0.28 : isAnthias ? 0.10 + ft * 0.22 : 0.07 + ft * 0.14) * (isTang ? 1.1 : 1.0);
      w = 0.012;
    } else if (u < 0.30) {
      // Narrow caudal peduncle
      const pt = (u - 0.20) / 0.10;
      h = (isTang ? 0.14 : 0.08) + pt * (maxH * 0.32);
      w = 0.02 + pt * (maxW * 0.55);
    } else {
      // Plump rounded torso tapering cleanly to snout
      const bt = (u - 0.30) / 0.70;
      const arch = Math.sin(Math.pow(bt, isTang ? 0.85 : 0.78) * Math.PI);
      h = Math.max(0.025, maxH * arch);
      w = Math.max(0.012, maxW * Math.sin(Math.pow(bt, 0.72) * Math.PI));
    }

    for (let ir = 0; ir <= segRing; ir++) {
      const v = ir / segRing;
      const ang = v * Math.PI * 2; // 0 = dorsal top, pi/2 = right flank, pi = belly
      const sx = Math.sin(ang);
      const cy = Math.cos(ang);
      let px = sx * w;
      let py = cy * h * 0.5;
      let pz = z;

      // Indented fork notch on caudal tail
      if (u < 0.12 && Math.abs(cy) < 0.65) {
        const notch = (1 - Math.abs(cy) / 0.65) * ((0.12 - u) / 0.12);
        pz += notch * (isAnthias ? 0.16 : isTang ? 0.08 : 0.10);
      }
      // Subtle dorsal ridge crest along middle back
      if (u > 0.32 && u < 0.82 && cy > 0.82) {
        py += maxH * (isTang ? 0.16 : 0.12) * Math.sin(((u - 0.32) / 0.50) * Math.PI);
      }
      // Subtle ventral keel / anal fin
      if (u > 0.32 && u < 0.68 && cy < -0.82) {
        py -= maxH * 0.10 * Math.sin(((u - 0.32) / 0.36) * Math.PI);
      }

      positions.push(px, py, pz);
      uvs.push(u, 0.5 + 0.5 * cy);
    }
  }

  const stride = segRing + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ir = 0; ir < segRing; ir++) {
      const a = iz * stride + ir;
      const b = (iz + 1) * stride + ir;
      const c = (iz + 1) * stride + (ir + 1);
      const d = iz * stride + (ir + 1);
      indices.push(a, b, d);
      indices.push(d, b, c);
    }
  }

  // Add subtle swept pectoral fins for silhouette fidelity!
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Painted CanvasTexture flank markings for vivid authentic reef fish species
function makeFishTexture(style) {
  const w = 128, h = 64;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');

  // u=0 (x=0) is TAIL, u=1 (x=w) is SNOUT; y=0 is TOP (dorsal), y=h is BOTTOM (belly)
  if (style === 'blue_tang') {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, '#ffd819'); // iconic canary-yellow crescent tail!
    grad.addColorStop(0.24, '#ffd819');
    grad.addColorStop(0.29, '#122a99');
    grad.addColorStop(0.85, '#1968ff'); // electric regal cobalt blue
    grad.addColorStop(1.0, '#0f3aa6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Iconic black "painter's palette" swoosh across upper flank
    ctx.fillStyle = '#090e1c';
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.20);
    ctx.quadraticCurveTo(w * 0.56, h * 0.06, w * 0.90, h * 0.34);
    ctx.quadraticCurveTo(w * 0.65, h * 0.55, w * 0.42, h * 0.34);
    ctx.quadraticCurveTo(w * 0.30, h * 0.28, w * 0.24, h * 0.32);
    ctx.closePath();
    ctx.fill();

    // Bright yellow dorsal trim & subtle sheen
    ctx.fillStyle = '#ffe147';
    ctx.fillRect(w * 0.28, 0, w * 0.50, h * 0.07);

    // Crisp eye
    ctx.fillStyle = '#ffe875';
    ctx.beginPath(); ctx.arc(w * 0.85, h * 0.36, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#080c14';
    ctx.beginPath(); ctx.arc(w * 0.855, h * 0.36, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'yellow_tang') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#ffe81e');
    grad.addColorStop(0.55, '#ffd012');
    grad.addColorStop(1.0, '#ffb418');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp butterflyfish/tang vertical white & black accents near tail & eye
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(w * 0.24, h * 0.30, w * 0.06, h * 0.40);
    ctx.fillStyle = '#181410';
    ctx.fillRect(w * 0.78, h * 0.05, w * 0.07, h * 0.88);
    ctx.fillStyle = '#0b0a0c';
    ctx.beginPath(); ctx.arc(w * 0.815, h * 0.35, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'anthias') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.0, '#ff4899'); // hot magenta-pink tail tips
    grad.addColorStop(0.32, '#ff6835'); // fiery tangerine flank
    grad.addColorStop(0.75, '#ff9a2e'); // golden amber shoulder
    grad.addColorStop(1.0, '#ff597a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Luminous violet dorsal streak
    ctx.fillStyle = 'rgba(235, 90, 255, 0.55)';
    ctx.fillRect(w * 0.25, 0, w * 0.55, h * 0.16);
    // Iridescent cheek stripe
    ctx.strokeStyle = '#ffd278';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(w * 0.65, h * 0.42); ctx.lineTo(w * 0.90, h * 0.38); ctx.stroke();
    ctx.fillStyle = '#140c18';
    ctx.beginPath(); ctx.arc(w * 0.86, h * 0.34, 3.2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Shimmering metallic silver-cyan baitball sardine
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#2a8ab8'); // blue-teal counter-shaded dorsal back
    grad.addColorStop(0.34, '#8de4f5');
    grad.addColorStop(0.55, '#f2fbff'); // blazing mirror silver flank!
    grad.addColorStop(1.0, '#d2f0ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#183848';
    ctx.beginPath(); ctx.arc(w * 0.88, h * 0.36, 3.0, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// GPU-driven animated reef fish shader: velocity-aligned schooling + S-wave swim + tunnel & train bow-wave parting!
function createFishMaterial(style, map, uniforms) {
  const isSilver = style === 'silver';
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: isSilver ? 0.22 : 0.34,
    metalness: isSilver ? 0.36 : 0.14,
    envMapIntensity: isSilver ? 1.55 : 0.95
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uTrainS = uniforms.uTrainS;
    shader.uniforms.uIsSilver = { value: isSilver ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uTrainS;
        uniform float uIsSilver;

        attribute vec4 aTrackPosS;   // xyz = track center at school s, w = school s
        attribute vec3 aTrackRight;  // orthonormal track frame basis
        attribute vec3 aTrackUp;
        attribute vec3 aTrackTan;
        attribute vec4 aOrbitA;      // x: baseR, y: baseU, z: radiusR, w: radiusU
        attribute vec4 aOrbitB;      // x: speed, y: phase, z: scale, w: alongAmp
        attribute vec4 aMeta;        // x: wiggleFreq, y: schoolDir (+1/-1), z: schoolRadiusPhase, w: partBias

        varying vec3 vFishWp;
        varying vec3 vFishWn;
        varying float vFishPanic;

        // Deterministic 3D fish position in world space + panic factor [0..1] when train shoots past
        vec4 evalFishWorld(float t, out float panicOut) {
          float sBase = aTrackPosS.w;
          float ph = aOrbitB.y + t * aOrbitB.x * aMeta.y;
          float swirlPh = aMeta.z + t * 0.42;

          // Subtle school center breathing / figure-8 drift inside the sunlit canyon
          float cR = aOrbitA.x + sin(swirlPh) * 3.8;
          float cU = aOrbitA.y + cos(swirlPh * 0.78) * 2.6;
          float cZ = sin(swirlPh * 0.55) * 10.0;

          // Individual fish helical/toroidal school motion
          float rOff = cR + cos(ph) * aOrbitA.z + sin(ph * 1.7 + aMeta.z) * 1.1;
          float uOff = cU + sin(ph * 1.05 + 0.4) * aOrbitA.w + cos(ph * 1.3) * 0.9;
          float zOff = cZ + sin(ph * 0.85 + aOrbitB.y * 1.7) * aOrbitB.w;

          // Train bow-wave parting envelope around glass tunnel!
          // Train occupies roughly [uTrainS - 0.022, uTrainS + 0.004]
          float fishS = sBase + zOff / 6177.6;
          float ahead = fishS - (uTrainS + 0.004);
          float approach = smoothstep(0.036, -0.001, ahead);
          float wake = smoothstep(-0.072, -0.022, ahead);
          float panic = clamp(approach * wake, 0.0, 1.0);
          panicOut = panic;

          // Base radial clearance strictly >= 12.6 m (tunnel ribs outer radius ~8.0 m)
          vec2 ru = vec2(rOff, uOff);
          float rad = length(ru);
          vec2 dirRU = rad > 0.01 ? (ru / rad) : vec2(1.0, 0.0);

          float minStatic = 12.6;
          float partExtra = panic * (6.8 + 5.8 * aMeta.w);
          float targetMin = minStatic + partExtra;
          if (rad < targetMin) {
            rad = targetMin;
          } else {
            rad += partExtra * 0.42;
          }
          // Keep fish cleanly below ocean surface (never leap above Y=-4) & above deep sand (~-17.2)
          vec2 finalRU = dirRU * rad;
          finalRU.y = clamp(finalRU.y, -15.6, 22.0);
          // Re-verify minimum radius after vertical clamp
          float r2 = length(finalRU);
          if (r2 < targetMin) {
            float signX = finalRU.x >= 0.0 ? 1.0 : -1.0;
            finalRU.x = signX * sqrt(max(0.0, targetMin * targetMin - finalRU.y * finalRU.y));
          }

          // Dart forward slightly along outer edge during panic wave
          float zSurge = panic * (4.0 + 3.0 * sin(aOrbitB.y * 3.0));
          vec3 wp = aTrackPosS.xyz
            + aTrackRight * finalRU.x
            + aTrackUp * finalRU.y
            + aTrackTan * (zOff + zSurge);

          // Safety clamp below surface Y = -3.5
          if (wp.y > -3.5) wp.y = -3.5;
          return vec4(wp, fishS);
        }
        `
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        #include <beginnormal_vertex>
        float fPanic = 0.0;
        float fPanicNext = 0.0;
        vec4 fPosNow = evalFishWorld(uTime, fPanic);
        vec4 fPosNext = evalFishWorld(uTime + 0.055, fPanicNext);
        vFishPanic = fPanic;

        vec3 fFwd = fPosNext.xyz - fPosNow.xyz;
        if (length(fFwd) < 0.0005) fFwd = aTrackTan;
        else fFwd = normalize(fFwd);

        vec3 fSide = cross(vec3(0.0, 1.0, 0.0), fFwd);
        if (length(fSide) < 0.001) fSide = aTrackRight;
        else fSide = normalize(fSide);
        vec3 fUp = cross(fFwd, fSide);

        mat3 fBasis = mat3(fSide, fUp, fFwd);

        // Rotate normal cleanly into world space (instanceMatrix is identity)
        objectNormal = normalize(fBasis * objectNormal);
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        float fishScale = aOrbitB.z;
        // Authentic S-wave swimming undulation: head steady, caudal tail whips faster when train approaches!
        float wiggleFreq = aMeta.x * (1.0 + fPanic * 1.15);
        float tailMask = pow(clamp((0.42 - transformed.z) / 1.0, 0.0, 1.0), 1.65);
        float wiggle = sin(uTime * wiggleFreq + aOrbitB.y * 5.3 - transformed.z * 5.0) * 0.14 * tailMask * (1.0 + fPanic * 0.45);
        transformed.x += wiggle;

        transformed = fPosNow.xyz + fBasis * (transformed * fishScale);
        vFishWp = transformed;
        vFishWn = objectNormal;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uIsSilver;
        varying vec3 vFishWp;
        varying vec3 vFishWn;
        varying float vFishPanic;
        ${GLSL_REEF_COMMON}
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        vec3 fn = normalize(vFishWn);
        vec3 fv = normalize(cameraPosition - vFishWp);
        float depth = max(0.0, -vFishWp.y);
        float sunFade = exp(-depth * 0.011);
        float caust = crCaustics(vFishWp, fn, uTime).g;

        // Sunlit tropical iridescence & mirror flash for silver baitball flanks (works with OR without envMap!)
        float rim = pow(clamp(1.0 - abs(dot(fn, fv)), 0.0, 1.0), 1.8);
        if (uIsSilver > 0.5) {
          float sunSide = 0.5 + 0.5 * dot(fn, normalize(vec3(0.32, 0.88, 0.25)));
          float flash = pow(max(0.0, dot(reflect(-vec3(0.32, 0.91, 0.24), fn), fv)), 8.0);
          float shimmer = 0.72 + 0.28 * sin(uTime * 5.2 + vFishWp.x * 0.4 + vFishWp.z * 0.3);
          vec3 silverBase = vec3(0.68, 0.93, 1.0) * (0.48 + 0.58 * sunSide) * shimmer;
          totalEmissiveRadiance += (silverBase + vec3(0.95, 1.0, 1.0) * (flash * 1.15 + rim * 0.52 + caust * 0.52)) * (0.55 + 0.45 * sunFade);
        } else {
          // Slight vibrant translucency so tangs and anthias sparkle vividly in turquoise water
          totalEmissiveRadiance += diffuseColor.rgb * (0.30 + rim * 0.38 + caust * 0.26 + vFishPanic * 0.16) * (0.50 + 0.50 * sunFade);
        }
        `
      );
  };
  mat.customProgramCacheKey = () => `coral-fish-${style}`;
  return mat;
}

export function buildFishSchools({ terrain, rng }) {
  const group = new THREE.Group();
  group.name = 'coral_fish_schools';
  const { cache } = terrain;
  const uniforms = {
    uTime: { value: 0 },
    uTrainS: { value: 0.02 }
  };

  // Helper to build one GPU-instanced species mesh from curated schools
  function buildSpeciesMesh(style, schools) {
    let total = 0;
    for (const sc of schools) total += sc.count;

    const geo = buildFishGeometry(style);
    const tex = makeFishTexture(style);
    const mat = createFishMaterial(style, tex, uniforms);
    const mesh = new THREE.InstancedMesh(geo, mat, total);
    mesh.name = `coral_fish_${style}`;
    mesh.frustumCulled = false; // animated in vertex shader across the full 1.3 km canyon!
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const aTrackPosS = new Float32Array(total * 4);
    const aTrackRight = new Float32Array(total * 3);
    const aTrackUp = new Float32Array(total * 3);
    const aTrackTan = new Float32Array(total * 3);
    const aOrbitA = new Float32Array(total * 4);
    const aOrbitB = new Float32Array(total * 4);
    const aMeta = new Float32Array(total * 4);

    const identity = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const rVec = new THREE.Vector3();
    const uVec = new THREE.Vector3();
    const tVec = new THREE.Vector3();
    const cTmp = new THREE.Color();

    let idx = 0;
    for (const sc of schools) {
      for (let k = 0; k < sc.count; k++) {
        // Spread fish longitudinally across the school ribbon for dynamic parallax & wave parting
        const sFish = clamp(sc.s + (rng() - 0.5) * sc.sSpread, 0.002, 0.215);
        cache.interp(sFish, p, rVec, uVec, tVec);

        mesh.setMatrixAt(idx, identity);

        aTrackPosS[idx * 4] = p.x;
        aTrackPosS[idx * 4 + 1] = p.y;
        aTrackPosS[idx * 4 + 2] = p.z;
        aTrackPosS[idx * 4 + 3] = sFish;

        aTrackRight[idx * 3] = rVec.x;
        aTrackRight[idx * 3 + 1] = rVec.y;
        aTrackRight[idx * 3 + 2] = rVec.z;

        aTrackUp[idx * 3] = uVec.x;
        aTrackUp[idx * 3 + 1] = uVec.y;
        aTrackUp[idx * 3 + 2] = uVec.z;

        aTrackTan[idx * 3] = tVec.x;
        aTrackTan[idx * 3 + 1] = tVec.y;
        aTrackTan[idx * 3 + 2] = tVec.z;

        // Toroidal/swirling offset around school center
        const radScale = Math.pow(rng(), 0.65);
        aOrbitA[idx * 4] = sc.baseR;
        aOrbitA[idx * 4 + 1] = sc.baseU;
        aOrbitA[idx * 4 + 2] = sc.radR * (0.35 + 0.85 * radScale);
        aOrbitA[idx * 4 + 3] = sc.radU * (0.35 + 0.85 * radScale);

        const speed = sc.speed * (0.82 + rng() * 0.36);
        const phase = rng() * Math.PI * 2;
        const size = sc.size[0] + rng() * (sc.size[1] - sc.size[0]);
        const alongAmp = sc.alongAmp * (0.55 + rng() * 0.70);
        aOrbitB[idx * 4] = speed;
        aOrbitB[idx * 4 + 1] = phase;
        aOrbitB[idx * 4 + 2] = size;
        aOrbitB[idx * 4 + 3] = alongAmp;

        aMeta[idx * 4] = sc.wiggleFreq * (0.85 + rng() * 0.35);
        aMeta[idx * 4 + 1] = sc.dir;
        aMeta[idx * 4 + 2] = sc.swirlPhase;
        aMeta[idx * 4 + 3] = 0.55 + rng() * 0.75; // parting bias

        // Subtle per-fish brightness/hue sheen
        if (style === 'silver') {
          const b = 0.88 + rng() * 0.24;
          cTmp.setRGB(b * 0.94, b * 0.99, b * 1.04);
        } else {
          const b = 0.92 + rng() * 0.20;
          cTmp.setRGB(b, b, b);
        }
        mesh.setColorAt(idx, cTmp);
        idx++;
      }
    }

    geo.setAttribute('aTrackPosS', new THREE.InstancedBufferAttribute(aTrackPosS, 4));
    geo.setAttribute('aTrackRight', new THREE.InstancedBufferAttribute(aTrackRight, 3));
    geo.setAttribute('aTrackUp', new THREE.InstancedBufferAttribute(aTrackUp, 3));
    geo.setAttribute('aTrackTan', new THREE.InstancedBufferAttribute(aTrackTan, 3));
    geo.setAttribute('aOrbitA', new THREE.InstancedBufferAttribute(aOrbitA, 4));
    geo.setAttribute('aOrbitB', new THREE.InstancedBufferAttribute(aOrbitB, 4));
    geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    return total;
  }

  // Curated hero schools positioned right along the glass tunnel corridor so t=1.0, 4.0, 7.5 ALL burst with life!
  // 1. Regal Blue Tang (720 fish)
  const blueTangSchools = [
    { s: 0.032, sSpread: 0.014, baseR: -14, baseU:  3, radR: 7.5, radU: 5.5, alongAmp: 12, speed: 0.78, dir:  1, swirlPhase: 0.4, wiggleFreq: 10.0, size: [1.05, 1.55], count: 110 },
    { s: 0.048, sSpread: 0.016, baseR:  12, baseU:  5, radR: 8.5, radU: 6.5, alongAmp: 14, speed: 0.72, dir: -1, swirlPhase: 1.7, wiggleFreq: 10.5, size: [1.05, 1.55], count: 120 },
    { s: 0.080, sSpread: 0.018, baseR:  -9, baseU:  9, radR: 11.0, radU: 6.0, alongAmp: 16, speed: 0.80, dir:  1, swirlPhase: 2.3, wiggleFreq: 10.2, size: [1.10, 1.60], count: 125 },
    { s: 0.106, sSpread: 0.018, baseR:  15, baseU:  2, radR: 8.0, radU: 7.0, alongAmp: 15, speed: 0.76, dir: -1, swirlPhase: 3.1, wiggleFreq: 9.8,  size: [1.10, 1.60], count: 125 },
    { s: 0.140, sSpread: 0.018, baseR: -14, baseU:  6, radR: 9.0, radU: 6.5, alongAmp: 16, speed: 0.74, dir:  1, swirlPhase: 4.5, wiggleFreq: 10.0, size: [1.05, 1.55], count: 120 },
    { s: 0.175, sSpread: 0.018, baseR:  10, baseU:  7, radR: 10.0, radU: 6.5, alongAmp: 16, speed: 0.78, dir: -1, swirlPhase: 5.2, wiggleFreq: 10.4, size: [1.05, 1.50], count: 120 }
  ];

  // 2. Yellow Tang / Butterflyfish (660 fish)
  const yellowTangSchools = [
    { s: 0.039, sSpread: 0.016, baseR:  15, baseU:  1, radR: 7.5, radU: 6.5, alongAmp: 14, speed: 0.82, dir: -1, swirlPhase: 1.1, wiggleFreq: 11.2, size: [0.95, 1.40], count: 120 },
    { s: 0.064, sSpread: 0.018, baseR: -13, baseU:  6, radR: 8.5, radU: 5.8, alongAmp: 14, speed: 0.85, dir:  1, swirlPhase: 2.6, wiggleFreq: 11.0, size: [0.95, 1.40], count: 110 },
    { s: 0.098, sSpread: 0.018, baseR: -15, baseU:  3, radR: 8.2, radU: 6.5, alongAmp: 16, speed: 0.80, dir:  1, swirlPhase: 3.8, wiggleFreq: 10.8, size: [0.95, 1.45], count: 120 },
    { s: 0.128, sSpread: 0.018, baseR:  14, baseU:  8, radR: 9.0, radU: 6.0, alongAmp: 15, speed: 0.84, dir: -1, swirlPhase: 4.9, wiggleFreq: 11.4, size: [0.95, 1.42], count: 105 },
    { s: 0.163, sSpread: 0.018, baseR: -13, baseU:  4, radR: 8.0, radU: 6.2, alongAmp: 15, speed: 0.78, dir:  1, swirlPhase: 0.7, wiggleFreq: 11.0, size: [0.95, 1.40], count: 105 },
    { s: 0.188, sSpread: 0.018, baseR:  13, baseU:  4, radR: 8.5, radU: 6.0, alongAmp: 15, speed: 0.80, dir: -1, swirlPhase: 2.0, wiggleFreq: 10.8, size: [0.95, 1.38], count: 100 }
  ];

  // 3. Lyretail Anthias — vibrant orange/magenta swirling ribbons framing arches & tunnel (920 fish)
  const anthiasSchools = [
    { s: 0.025, sSpread: 0.014, baseR:   0, baseU: 13, radR: 13.0, radU: 5.5, alongAmp: 14, speed: 1.05, dir:  1, swirlPhase: 0.2, wiggleFreq: 13.5, size: [0.80, 1.20], count: 110 },
    { s: 0.044, sSpread: 0.014, baseR: -10, baseU:  8, radR: 10.5, radU: 6.0, alongAmp: 13, speed: 1.12, dir: -1, swirlPhase: 1.4, wiggleFreq: 14.0, size: [0.78, 1.18], count: 120 },
    { s: 0.072, sSpread: 0.016, baseR:  11, baseU:  7, radR: 10.0, radU: 6.0, alongAmp: 15, speed: 1.08, dir:  1, swirlPhase: 2.8, wiggleFreq: 13.8, size: [0.80, 1.22], count: 120 },
    { s: 0.102, sSpread: 0.018, baseR:   2, baseU: 12, radR: 14.0, radU: 5.5, alongAmp: 18, speed: 1.10, dir: -1, swirlPhase: 3.5, wiggleFreq: 13.6, size: [0.82, 1.24], count: 130 },
    { s: 0.120, sSpread: 0.016, baseR: -14, baseU: -1, radR: 8.5, radU: 6.8, alongAmp: 14, speed: 1.06, dir:  1, swirlPhase: 4.1, wiggleFreq: 14.2, size: [0.78, 1.16], count: 110 },
    { s: 0.152, sSpread: 0.016, baseR:   8, baseU: 11, radR: 12.5, radU: 5.8, alongAmp: 16, speed: 1.12, dir: -1, swirlPhase: 5.0, wiggleFreq: 13.5, size: [0.80, 1.20], count: 115 },
    { s: 0.172, sSpread: 0.016, baseR: -11, baseU:  9, radR: 11.5, radU: 6.0, alongAmp: 15, speed: 1.08, dir:  1, swirlPhase: 5.9, wiggleFreq: 13.8, size: [0.80, 1.20], count: 115 },
    { s: 0.195, sSpread: 0.016, baseR:   4, baseU: 10, radR: 12.0, radU: 6.0, alongAmp: 16, speed: 1.04, dir: -1, swirlPhase: 0.9, wiggleFreq: 13.2, size: [0.80, 1.18], count: 100 }
  ];

  // 4. Shimmering Silver Baitballs (1,120 fish) — dense metallic vortex clouds parting RIGHT around the glass tube!
  const baitballSchools = [
    { s: 0.041, sSpread: 0.012, baseR:   0, baseU:  4, radR: 12.5, radU: 8.5, alongAmp: 11, speed: 1.28, dir:  1, swirlPhase: 0.6, wiggleFreq: 16.0, size: [0.72, 1.05], count: 220 },
    { s: 0.076, sSpread: 0.012, baseR:   5, baseU:  6, radR: 11.5, radU: 7.5, alongAmp: 12, speed: 1.22, dir: -1, swirlPhase: 1.9, wiggleFreq: 15.8, size: [0.72, 1.05], count: 210 },
    { s: 0.104, sSpread: 0.014, baseR:   0, baseU:  5, radR: 13.0, radU: 9.0, alongAmp: 13, speed: 1.30, dir:  1, swirlPhase: 3.0, wiggleFreq: 16.2, size: [0.74, 1.08], count: 250 },
    { s: 0.138, sSpread: 0.012, baseR:  -4, baseU:  6, radR: 11.5, radU: 7.8, alongAmp: 12, speed: 1.25, dir: -1, swirlPhase: 4.3, wiggleFreq: 15.6, size: [0.72, 1.05], count: 210 },
    { s: 0.172, sSpread: 0.014, baseR:   1, baseU:  5, radR: 12.8, radU: 8.8, alongAmp: 13, speed: 1.28, dir:  1, swirlPhase: 5.5, wiggleFreq: 16.4, size: [0.74, 1.08], count: 230 }
  ];

  const cBlue = buildSpeciesMesh('blue_tang', blueTangSchools);
  const cYellow = buildSpeciesMesh('yellow_tang', yellowTangSchools);
  const cAnthias = buildSpeciesMesh('anthias', anthiasSchools);
  const cSilver = buildSpeciesMesh('silver', baitballSchools);

  return {
    group,
    update(t, trainSVal) {
      uniforms.uTime.value = t;
      uniforms.uTrainS.value = trainSVal;
    },
    stats: {
      totalFish: cBlue + cYellow + cAnthias + cSilver,
      blueTang: cBlue,
      yellowTang: cYellow,
      anthias: cAnthias,
      silverBaitball: cSilver
    }
  };
}
