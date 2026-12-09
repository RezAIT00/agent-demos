import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_OUTER_LOCAL,
  polarToLocal,
  localToPolar,
} from '../core/coords.js';
import { createPRNG } from '../core/prng.js';
import { getHeight, getWaterLevel } from '../terrain/heightfield.js';
import { getAtmosphereUniforms } from '../lighting/environment.js';

const MAX_WAKE_SOURCES = 16;

let _wedgeGroups = null;
let _csm = null;
let _initialized = false;

const _waterBodies = Array.from({ length: NUM_WEDGES }, () => []);
const _aquariumWalls = Array.from({ length: NUM_WEDGES }, () => []);
const _waterfalls = Array.from({ length: NUM_WEDGES }, () => []);
const _wakeEvaluators = Array.from({ length: NUM_WEDGES }, () => []);
const _steamPlumes = Array.from({ length: NUM_WEDGES }, () => []);
const _geysers = Array.from({ length: NUM_WEDGES }, () => []);

const _waterUniformsByWedge = Array.from({ length: NUM_WEDGES }, () => ({
  uWakePos: {
    value: Array.from({ length: MAX_WAKE_SOURCES }, () => new THREE.Vector4(0, 0, 0, 0)),
  },
  uWakeMeta: {
    value: Array.from({ length: MAX_WAKE_SOURCES }, () => new THREE.Vector4(0, 0, 0, 0)),
  },
}));

const _sharedTime = { value: 0 };
const _dummy = new THREE.Object3D();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function toColor(c, fallbackHex) {
  if (c instanceof THREE.Color) return c.clone();
  if (typeof c === 'number' || typeof c === 'string') return new THREE.Color(c);
  return new THREE.Color(fallbackHex);
}

// ---------------------------------------------------------------------------
// Identical CPU & GPU Wave Equation (Zero Wave Separation)
// ---------------------------------------------------------------------------

function getDefaultWaveParams(desc) {
  const type = desc?.type || 'lake';
  let waveAmp = desc?.waveAmp;
  if (typeof waveAmp !== 'number') {
    if (type === 'paddy' || type === 'pool') waveAmp = 0.0;
    else if (type === 'lake') waveAmp = 0.08;
    else if (type === 'canal') waveAmp = 0.06;
    else if (type === 'river') waveAmp = 0.16;
    else if (type === 'harbour') waveAmp = 0.28;
    else waveAmp = 0.42; // ocean
  }

  let sx = 0;
  let sz = 0;
  let surfAmp = 0;
  if (desc?.surfDir) {
    const len = Math.hypot(desc.surfDir.x || 0, desc.surfDir.z || 0);
    if (len > 1e-4) {
      sx = (desc.surfDir.x || 0) / len;
      sz = (desc.surfDir.z || 0) / len;
      surfAmp = desc.surfAmp ?? (type === 'ocean' ? 0.55 : 0.2);
    }
  }
  return { waveAmp, sx, sz, surfAmp };
}

export function evalWaveOffset(xLocal, zLocal, t, waveAmp, surfDirX = 0, surfDirZ = 0, surfAmp = 0) {
  let dy = 0;
  if (waveAmp > 0) {
    const w1 = Math.sin(xLocal * 0.11 + zLocal * 0.07 + t * 1.45);
    const w2 = Math.sin(xLocal * -0.06 + zLocal * 0.14 - t * 1.15);
    const w3 = Math.sin(xLocal * 0.19 + zLocal * -0.13 + t * 1.95) * 0.45;
    const w4 = Math.cos(xLocal * 0.045 + zLocal * 0.045 + t * 0.85) * 0.65;
    dy += (w1 + w2 + w3 + w4) * (0.35 * waveAmp);
  }
  if (surfAmp > 0 && (surfDirX !== 0 || surfDirZ !== 0)) {
    const proj = xLocal * surfDirX + zLocal * surfDirZ;
    const phase = proj * 0.065 - t * 1.65;
    const crest = Math.sin(phase) + 0.35 * Math.sin(phase * 2.0 - 0.6);
    dy += crest * surfAmp;
  }
  return dy;
}

const GLSL_WAVE_FN = /* glsl */ `
float evalWaterWaveDisp(vec2 xz, float t, float waveAmp, vec2 surfDir, float surfAmp) {
  float dy = 0.0;
  if (waveAmp > 0.0) {
    float w1 = sin(xz.x * 0.11 + xz.y * 0.07 + t * 1.45);
    float w2 = sin(xz.x * -0.06 + xz.y * 0.14 - t * 1.15);
    float w3 = sin(xz.x * 0.19 + xz.y * -0.13 + t * 1.95) * 0.45;
    float w4 = cos(xz.x * 0.045 + xz.y * 0.045 + t * 0.85) * 0.65;
    dy += (w1 + w2 + w3 + w4) * (0.35 * waveAmp);
  }
  if (surfAmp > 0.0 && dot(surfDir, surfDir) > 0.001) {
    float proj = dot(xz, surfDir);
    float phase = proj * 0.065 - t * 1.65;
    float crest = sin(phase) + 0.35 * sin(phase * 2.0 - 0.6);
    dy += crest * surfAmp;
  }
  return dy;
}
`;

function _findMatchingWaterBody(wedgeIdx, r, phi) {
  const bodies = _waterBodies[wedgeIdx];
  if (!bodies || bodies.length === 0) return null;

  for (let k = bodies.length - 1; k >= 0; k--) {
    const b = bodies[k].desc;
    const rMin = b.rMin ?? 0;
    const rMax = b.rMax ?? R_OUTER_LOCAL;
    if (r < rMin - 5 || r > rMax + 5) continue;

    if (typeof b.pathFn === 'function') {
      const pC = b.pathFn(clamp(r, rMin, rMax));
      const hw = typeof b.halfWidthFn === 'function' ? b.halfWidthFn(r) : 35;
      const dM = Math.abs(phi - pC) * Math.max(50, r);
      if (dM <= hw + 12) return b;
    } else {
      const pMin = b.phiMin ?? -WEDGE_HALF_ANGLE;
      const pMax = b.phiMax ?? WEDGE_HALF_ANGLE;
      if (phi >= pMin - 0.01 && phi <= pMax + 0.01) return b;
    }
  }
  return null;
}

/**
 * Exact CPU wave elevation at wedge-local (xLocal, zLocal) and time t.
 * Matches the GPU vertex shader equation identically.
 */
export function evalWaterWaveY(wedgeIdx, xLocal, zLocal, t = 0) {
  const { r, phi } = localToPolar(xLocal, zLocal);
  const body = _findMatchingWaterBody(wedgeIdx, r, phi);
  if (body) {
    const baseY = typeof body.yLevelFn === 'function'
      ? body.yLevelFn(r, phi)
      : (typeof body.yLevel === 'function' ? body.yLevel(r, phi) : (body.yLevel ?? 0));
    const { waveAmp, sx, sz, surfAmp } = getDefaultWaveParams(body);
    return baseY + evalWaveOffset(xLocal, zLocal, t, waveAmp, sx, sz, surfAmp);
  }

  const fallbackY = getWaterLevel(wedgeIdx, xLocal, zLocal);
  if (fallbackY !== null) {
    return fallbackY + evalWaveOffset(xLocal, zLocal, t, 0.22, 0, 0, 0);
  }
  return evalWaveOffset(xLocal, zLocal, t, 0.22, 0, 0, 0);
}

// ---------------------------------------------------------------------------
// Physical Water Surface Builder & Shader
// ---------------------------------------------------------------------------

function createWaterSurfaceMaterial(wedgeIdx, desc) {
  const atmo = getAtmosphereUniforms();
  const wakeUniforms = _waterUniformsByWedge[wedgeIdx];
  const { waveAmp, sx, sz, surfAmp } = getDefaultWaveParams(desc);

  const type = desc.type || 'lake';
  const shallowDefault =
    type === 'paddy' ? 0x4b6e68 :
    type === 'river' ? 0x2d7b6c :
    type === 'pool' ? 0x2a7a6a :
    0x2ec4b6;
  const deepDefault =
    type === 'paddy' ? 0x1e3638 :
    type === 'river' ? 0x14453d :
    type === 'pool' ? 0x164a45 :
    0x073b5c;

  const colorShallow = toColor(desc.colorShallow, shallowDefault);
  const colorDeep = toColor(desc.colorDeep, deepDefault);
  const turbidity = desc.turbidity ?? (type === 'river' ? 0.35 : type === 'paddy' ? 0.45 : 0.12);
  const flowX = desc.flowDir?.x ?? 0;
  const flowZ = desc.flowDir?.z ?? (type === 'river' || type === 'canal' ? -1 : 0);
  const isMirror = type === 'paddy' || type === 'pool' ? 1.0 : 0.0;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: _sharedTime,
      uWaveAmp: { value: waveAmp },
      uSurfDir: { value: new THREE.Vector2(sx, sz) },
      uSurfAmp: { value: surfAmp },
      uFlowDir: { value: new THREE.Vector2(flowX, flowZ) },
      uColorShallow: { value: colorShallow },
      uColorDeep: { value: colorDeep },
      uTurbidity: { value: turbidity },
      uMirror: { value: isMirror },
      uSunDir: atmo.uSunDir,
      uSunColor: atmo.uSunColor,
      uSkyZenith: atmo.uSkyZenith,
      uSkyHorizon: atmo.uSkyHorizon,
      uHazeDensity: atmo.uHazeDensity,
      uWakePos: wakeUniforms.uWakePos,
      uWakeMeta: wakeUniforms.uWakeMeta,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform vec2 uSurfDir;
      uniform float uSurfAmp;

      attribute float aBedDepth;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vViewPos;
      varying vec3 vWedgeRight;
      varying vec3 vWedgeFwd;
      varying float vBedDepth;
      varying float vWaveDy;

      ${GLSL_WAVE_FN}

      void main() {
        vec3 pos = position;
        float surfMask = clamp(aBedDepth / 2.2, 0.0, 1.0);
        float dy = evalWaterWaveDisp(pos.xz, uTime, uWaveAmp, uSurfDir, uSurfAmp * surfMask);
        pos.y += dy;

        vLocalPos = pos;
        vBedDepth = aBedDepth + dy;
        vWaveDy = dy;
        vWedgeRight = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWedgeFwd = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform vec2 uSurfDir;
      uniform float uSurfAmp;
      uniform vec2 uFlowDir;
      uniform vec3 uColorShallow;
      uniform vec3 uColorDeep;
      uniform float uTurbidity;
      uniform float uMirror;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform float uHazeDensity;
      uniform vec4 uWakePos[${MAX_WAKE_SOURCES}];
      uniform vec4 uWakeMeta[${MAX_WAKE_SOURCES}];

      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vViewPos;
      varying vec3 vWedgeRight;
      varying vec3 vWedgeFwd;
      varying float vBedDepth;
      varying float vWaveDy;

      float wHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 33.17);
        return fract(p.x * p.y);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float rippleHeight(vec2 xz, float t, vec2 flow) {
        vec2 uvA = xz * 0.34 + flow * (t * 1.4) + vec2(t * 0.25, -t * 0.19);
        vec2 uvB = xz * 0.72 - flow * (t * 0.85) + vec2(-t * 0.31, t * 0.27);
        float rA = wNoise(uvA) * 2.0 - 1.0;
        float rB = wNoise(uvB) * 2.0 - 1.0;
        return rA * 0.6 + rB * 0.4;
      }

      void main() {
        // Clip cleanly slightly past terrain contact so shorelines never z-fight
        if (vBedDepth < -0.18) discard;
        float depth = max(0.0, vBedDepth);

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Dual scrolling ripple normal + macro wave slope
        float eps = 0.28;
        float rippleScale = mix(0.24, 0.015, uMirror) * (0.4 + 0.8 * clamp(uWaveAmp + uSurfAmp, 0.1, 1.0));
        float hC = rippleHeight(vLocalPos.xz, uTime, uFlowDir);
        float hX = rippleHeight(vLocalPos.xz + vec2(eps, 0.0), uTime, uFlowDir);
        float hZ = rippleHeight(vLocalPos.xz + vec2(0.0, eps), uTime, uFlowDir);

        vec3 localN = normalize(vec3((hC - hX) * rippleScale / eps, 1.0, (hC - hZ) * rippleScale / eps));
        // Transform local normal into world space via vertex-passed wedge basis
        vec3 N = normalize(localN.x * vWedgeRight + vec3(0.0, localN.y, 0.0) + localN.z * vWedgeFwd);

        // Fresnel Schlick reflection
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float F0 = mix(0.025, 0.08, uMirror);
        float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);
        // MOTIVAZIONE: con il boost precedente (x1.28 + 0.12) le risaie riflettevano quasi solo l'orizzonte
        // chiaro e sembravano neve; limitato per lasciare vedere il fondo scuro dell'acqua.
        fresnel = clamp(mix(fresnel, fresnel * 0.85 + 0.04, uMirror), 0.0, mix(0.96, 0.72, uMirror));

        // Reflected sky + golden sun path
        vec3 R = reflect(-V, N);
        float rY = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(rY, 0.55));
        float sunCosR = max(dot(R, L), 0.0);
        float sunGlow = pow(sunCosR, 24.0) * 0.75;
        float sunGlint = pow(sunCosR, 280.0) * 5.2;
        vec3 reflCol = skyRefl + uSunColor * (sunGlow + sunGlint);

        // Depth-tinted absorption / refraction body color
        float absorb = 1.0 - exp(-depth * mix(0.24, 0.65, uTurbidity));
        vec3 bodyCol = mix(uColorShallow, uColorDeep, clamp(absorb, 0.0, 1.0));
        // Subtle subsurface sun scattering in wave crests
        float crestScatter = max(0.0, vWaveDy) * max(0.0, dot(V, -L)) * 0.45;
        bodyCol += uColorShallow * crestScatter;

        vec3 col = mix(bodyCol, reflCol, fresnel);

        // Shoreline & shallow rock foam
        float shoreNoise = wNoise(vLocalPos.xz * 0.45 + vec2(uTime * 0.35, -uTime * 0.25));
        float shoreFoam = (1.0 - smoothstep(0.04, 0.85, depth)) * smoothstep(0.35, 0.72, shoreNoise + 0.25 * (1.0 - depth));

        // Rolling surf breaker foam on beaches
        float surfFoam = 0.0;
        if (uSurfAmp > 0.01 && dot(uSurfDir, uSurfDir) > 0.001) {
          float proj = dot(vLocalPos.xz, uSurfDir);
          float phase = proj * 0.065 - uTime * 1.65;
          float breaker = smoothstep(0.55, 1.0, sin(phase));
          float shallowZone = smoothstep(0.2, 1.5, depth) * (1.0 - smoothstep(4.5, 11.0, depth));
          surfFoam = breaker * shallowZone * smoothstep(0.32, 0.75, shoreNoise);
        }

        // Dynamic V-wakes & splash rings from boats / ferries / feluccas / wildebeest / surfers
        float wakeFoam = 0.0;
        for (int i = 0; i < ${MAX_WAKE_SOURCES}; i++) {
          vec4 wp = uWakePos[i];
          vec4 wm = uWakeMeta[i];
          if (wm.z < 0.5) continue;

          vec2 rel = vLocalPos.xz - wp.xy;
          float rad = max(1.0, wm.x);
          float inten = wm.y;
          float speed = length(wp.zw);
          float dist = length(rel);

          // Splash ring around craft / wading animals
          float ring = exp(-pow((dist - rad * 1.15) / max(1.2, rad * 0.45), 2.0));
          float ringRipple = 0.5 + 0.5 * sin(dist * 2.2 - uTime * 6.5);
          wakeFoam += ring * ringRipple * inten * 0.48;

          // Kelvin V-wake trailing behind moving vessel
          if (speed > 0.25 && dist < 85.0) {
            vec2 dir = wp.zw / speed;
            vec2 perpDir = vec2(-dir.y, dir.x);
            float behind = -dot(rel, dir);
            if (behind > -rad && behind < 72.0) {
              float lat = abs(dot(rel, perpDir));
              float wakeArm = rad * 0.65 + max(0.0, behind) * 0.34;
              float armDist = abs(lat - wakeArm);
              float armBand = exp(-pow(armDist / max(1.0, 1.6 + behind * 0.04), 2.0));
              float fadeTail = (1.0 - smoothstep(10.0, 72.0, behind)) * smoothstep(-rad, 2.0, behind);
              float chevron = 0.55 + 0.45 * sin(behind * 1.4 - uTime * 5.0);
              wakeFoam += armBand * fadeTail * chevron * inten * 0.85;
            }
          }
        }

        float totalFoam = clamp(shoreFoam * 0.75 + surfFoam * 0.92 + wakeFoam, 0.0, 1.0);
        vec3 foamCol = mix(vec3(0.88, 0.92, 0.95), vec3(1.02, 0.97, 0.92), max(dot(N, L), 0.0));
        col = mix(col, foamCol, totalFoam);

        // Aerial perspective distance haze
        float camDist = length(vViewPos);
        float haze = 1.0 - exp(-camDist * uHazeDensity);
        col = mix(col, uSkyHorizon * 0.92, clamp(haze * 0.65, 0.0, 0.82));

        // Alpha: crisp shallow edge transparency -> opaque deep water / foam
        float edgeAlpha = smoothstep(-0.08, 0.32, vBedDepth);
        float baseAlpha = mix(0.46, 0.92, clamp(absorb + fresnel * 0.55, 0.0, 1.0));
        baseAlpha = mix(baseAlpha, 0.88, uMirror * 0.6);
        float alpha = clamp(max(baseAlpha, totalFoam * 0.92) * edgeAlpha, 0.0, 0.98);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function buildPolarWaterGeometry(wedgeIdx, desc) {
  const rMin = desc.rMin ?? 100;
  const rMax = desc.rMax ?? R_OUTER_LOCAL;
  const pMin = desc.phiMin ?? -WEDGE_HALF_ANGLE;
  const pMax = desc.phiMax ?? WEDGE_HALF_ANGLE;

  const arcLen = Math.max(20, (pMax - pMin) * 0.5 * (rMin + rMax));
  const nr = clamp(Math.ceil((rMax - rMin) / 14), 8, 96);
  const np = clamp(Math.ceil(arcLen / 14), 8, 72);

  const positions = [];
  const bedDepths = [];
  const indices = [];

  for (let ir = 0; ir <= nr; ir++) {
    const r = lerp(rMin, rMax, ir / nr);
    for (let ip = 0; ip <= np; ip++) {
      const phi = lerp(pMin, pMax, ip / np);
      const { x, z } = polarToLocal(r, phi);
      const y = typeof desc.yLevelFn === 'function'
        ? desc.yLevelFn(r, phi)
        : (typeof desc.yLevel === 'function' ? desc.yLevel(r, phi) : (desc.yLevel ?? 0));
      const terrainY = getHeight(wedgeIdx, x, z);
      let depth = y - terrainY;
      // Guarantee clean edge along cut faces / outer rim if water meets wall
      if (
        Math.abs(r - R_OUTER_LOCAL) < 2.0 ||
        Math.abs(Math.abs(phi) - WEDGE_HALF_ANGLE) < 0.004
      ) {
        if (depth > -0.25) depth = Math.max(depth, 0.35);
      }
      positions.push(x, y, z);
      bedDepths.push(depth);
    }
  }

  const np1 = np + 1;
  const minKeepDepth = desc.type === 'paddy' || desc.type === 'pool' ? -0.45 : -0.85;

  for (let ir = 0; ir < nr; ir++) {
    for (let ip = 0; ip < np; ip++) {
      const a = ir * np1 + ip;
      const b = a + 1;
      const c = (ir + 1) * np1 + ip;
      const d = c + 1;

      if (
        bedDepths[a] > minKeepDepth ||
        bedDepths[b] > minKeepDepth ||
        bedDepths[c] > minKeepDepth
      ) {
        indices.push(a, b, c);
      }
      if (
        bedDepths[b] > minKeepDepth ||
        bedDepths[d] > minKeepDepth ||
        bedDepths[c] > minKeepDepth
      ) {
        indices.push(b, d, c);
      }
    }
  }

  if (indices.length === 0) return null;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('aBedDepth', new THREE.Float32BufferAttribute(bedDepths, 1));
  geom.setIndex(indices);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

function buildPathWaterGeometry(wedgeIdx, desc) {
  const rMin = desc.rMin ?? 400;
  const rMax = desc.rMax ?? R_OUTER_LOCAL;
  const nr = clamp(Math.ceil((rMax - rMin) / 14), 16, 140);
  const nu = 10;

  const positions = [];
  const bedDepths = [];
  const indices = [];

  for (let ir = 0; ir <= nr; ir++) {
    const r = lerp(rMin, rMax, ir / nr);
    const phiC = desc.pathFn(r);
    const halfW = (typeof desc.halfWidthFn === 'function' ? desc.halfWidthFn(r) : 32) + 10;
    const halfPhi = halfW / Math.max(60, r);

    for (let iu = 0; iu <= nu; iu++) {
      const t = (iu / nu) * 2 - 1;
      const phi = clamp(phiC + t * halfPhi, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE);
      const { x, z } = polarToLocal(r, phi);
      const y = typeof desc.yLevelFn === 'function'
        ? desc.yLevelFn(r, phi)
        : (typeof desc.yLevel === 'function' ? desc.yLevel(r, phi) : (desc.yLevel ?? 0));
      const terrainY = getHeight(wedgeIdx, x, z);
      const depth = y - terrainY;
      positions.push(x, y, z);
      bedDepths.push(depth);
    }
  }

  const nu1 = nu + 1;
  for (let ir = 0; ir < nr; ir++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = ir * nu1 + iu;
      const b = a + 1;
      const c = (ir + 1) * nu1 + iu;
      const d = c + 1;
      if (bedDepths[a] > -0.9 || bedDepths[b] > -0.9 || bedDepths[c] > -0.9) {
        indices.push(a, b, c);
      }
      if (bedDepths[b] > -0.9 || bedDepths[d] > -0.9 || bedDepths[c] > -0.9) {
        indices.push(b, d, c);
      }
    }
  }

  if (indices.length === 0) return null;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('aBedDepth', new THREE.Float32BufferAttribute(bedDepths, 1));
  geom.setIndex(indices);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

function buildWaterBodyMesh(wedgeIdx, entry) {
  if (entry.mesh) return entry.mesh;
  const desc = entry.desc;
  const geom = typeof desc.pathFn === 'function'
    ? buildPathWaterGeometry(wedgeIdx, desc)
    : buildPolarWaterGeometry(wedgeIdx, desc);
  if (!geom) return null;

  const mat = createWaterSurfaceMaterial(wedgeIdx, desc);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = `water_${wedgeIdx}_${desc.id || 'body'}`;
  mesh.renderOrder = 1;
  entry.mesh = mesh;
  if (_wedgeGroups && _wedgeGroups[wedgeIdx]) {
    _wedgeGroups[wedgeIdx].add(mesh);
  }
  return mesh;
}

// ---------------------------------------------------------------------------
// Aquarium Cut-Face & Outer-Rim Walls + Volumetric Shafts + Aquatic Life
// ---------------------------------------------------------------------------

function evalAquariumPoint(face, s, desc) {
  if (face === 'outer') {
    const r = R_OUTER_LOCAL;
    const phi = s;
    const { x, z } = polarToLocal(r, phi);
    return { r, phi, x, z, inX: -Math.sin(phi), inZ: Math.cos(phi) };
  }
  const phi = face === 'cw' ? WEDGE_HALF_ANGLE : -WEDGE_HALF_ANGLE;
  const r = s;
  const { x, z } = polarToLocal(r, phi);
  const outX = face === 'cw' ? Math.cos(WEDGE_HALF_ANGLE) : -Math.cos(WEDGE_HALF_ANGLE);
  const outZ = Math.sin(WEDGE_HALF_ANGLE);
  return { r, phi, x, z, inX: -outX, inZ: -outZ };
}

function createAquariumWallMaterial(desc, waveParams) {
  const colorShallow = toColor(desc.colorShallow, 0x35d4c6);
  const colorDeep = toColor(desc.colorDeep, 0x063858);

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: _sharedTime,
      uWaveAmp: { value: waveParams.waveAmp },
      uSurfDir: { value: new THREE.Vector2(waveParams.sx, waveParams.sz) },
      uSurfAmp: { value: waveParams.surfAmp },
      uWaterY: { value: desc.waterY ?? 0 },
      uColorShallow: { value: colorShallow },
      uColorDeep: { value: colorDeep },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform vec2 uSurfDir;
      uniform float uSurfAmp;
      uniform float uWaterY;

      attribute float aVFrac; // 0 = bed, 1 = water surface
      varying vec2 vUv;
      varying float vDepthBelow;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      ${GLSL_WAVE_FN}

      void main() {
        vec3 pos = position;
        float dy = evalWaterWaveDisp(pos.xz, uTime, uWaveAmp, uSurfDir, uSurfAmp);
        // Only the top edge tracks the exact water wave; bottom stays anchored in seabed
        pos.y += dy * aVFrac;
        vUv = uv;
        vDepthBelow = max(0.0, (uWaterY + dy) - pos.y);
        vLocalPos = pos;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorShallow;
      uniform vec3 uColorDeep;

      varying vec2 vUv;
      varying float vDepthBelow;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      float aHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
        return fract(p.x * p.y);
      }

      float aNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x),
          mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float depthT = clamp(vDepthBelow / 24.0, 0.0, 1.0);
        vec3 col = mix(uColorShallow, uColorDeep, pow(depthT, 0.72));

        // Downward volumetric god-ray light shafts penetrating from wavy surface
        float rayCoord = vUv.x * 16.0 - vDepthBelow * 0.14;
        float shaftA = pow(0.5 + 0.5 * sin(rayCoord + uTime * 0.65), 4.0);
        float shaftB = pow(0.5 + 0.5 * sin(rayCoord * 1.9 - uTime * 0.45 + 1.3), 5.0);
        float shafts = (shaftA * 0.65 + shaftB * 0.45) * (1.0 - smoothstep(1.0, 26.0, vDepthBelow));
        col += vec3(0.45, 0.85, 0.88) * shafts * 0.55;

        // Subtle suspended plankton shimmer in shader
        vec2 pUv = vec2(vUv.x * 80.0 + sin(uTime * 0.3 + vDepthBelow * 0.2), vDepthBelow * 2.2 - uTime * 0.25);
        float speck = smoothstep(0.88, 0.98, aNoise(pUv));
        col += vec3(0.55, 0.92, 0.95) * speck * 0.35;

        // Crisp bright meniscus rim at top water line
        float meniscus = 1.0 - smoothstep(0.0, 0.32, vDepthBelow);
        col = mix(col, vec3(0.86, 0.97, 1.0), meniscus * 0.65);

        // Glass Fresnel sheen & clear shallow -> deeper rich tint
        vec3 V = normalize(cameraPosition - vWorldPos);
        float alpha = mix(0.28, 0.68, depthT) + meniscus * 0.25 + shafts * 0.08;
        gl_FragColor = vec4(col, clamp(alpha, 0.2, 0.84));
      }
    `,
  });
}

function buildAquariumLife(wedgeIdx, entry, sMin, sMax, rng) {
  const desc = entry.desc;
  const face = desc.face || 'cw';
  const waterY = desc.waterY ?? 0;
  const group = entry.group;
  const animItems = {};

  const getBedY = (s, pt) => {
    if (typeof desc.bedYFn === 'function') return desc.bedYFn(s);
    return getHeight(wedgeIdx, pt.x, pt.z);
  };

  // 1) Volumetric downward god-ray planes just inside the glass
  const rayCount = 6;
  const rayGeom = new THREE.PlaneGeometry(8, 22);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0x8ef2f5,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rayMesh = new THREE.InstancedMesh(rayGeom, rayMat, rayCount);
  rayMesh.name = `aquarium_rays_${wedgeIdx}_${face}`;
  const rayMeta = [];
  for (let i = 0; i < rayCount; i++) {
    const u = (i + 0.5) / rayCount;
    const s = lerp(sMin, sMax, u);
    const pt = evalAquariumPoint(face, s, desc);
    const bedY = getBedY(s, pt);
    const h = Math.max(4, waterY - bedY - 1);
    const inset = 2.5 + rng() * 3.5;
    rayMeta.push({
      x: pt.x + pt.inX * inset,
      z: pt.z + pt.inZ * inset,
      y: waterY - h * 0.5,
      h,
      rotY: Math.atan2(pt.inX, pt.inZ) + (rng() - 0.5) * 0.2,
      phase: rng() * Math.PI * 2,
    });
  }
  group.add(rayMesh);
  animItems.rayMesh = rayMesh;
  animItems.rayMeta = rayMeta;

  // 2) Drifting plankton particles (Points)
  const planktonCount = 140;
  const pPos = new Float32Array(planktonCount * 3);
  const pSeeds = [];
  for (let i = 0; i < planktonCount; i++) {
    const s = lerp(sMin, sMax, rng());
    const pt = evalAquariumPoint(face, s, desc);
    const bedY = getBedY(s, pt);
    const inset = 1.5 + rng() * 14.0;
    const yBase = lerp(bedY + 1.0, waterY - 0.8, rng());
    pSeeds.push({
      bx: pt.x + pt.inX * inset,
      by: yBase,
      bz: pt.z + pt.inZ * inset,
      phase: rng() * Math.PI * 2,
      amp: 0.4 + rng() * 0.9,
      speed: 0.35 + rng() * 0.5,
    });
    pPos[i * 3] = pt.x + pt.inX * inset;
    pPos[i * 3 + 1] = yBase;
    pPos[i * 3 + 2] = pt.z + pt.inZ * inset;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xbffbff,
    size: 0.32,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const planktonPoints = new THREE.Points(pGeom, pMat);
  planktonPoints.name = `aquarium_plankton_${wedgeIdx}_${face}`;
  group.add(planktonPoints);
  animItems.planktonPoints = planktonPoints;
  animItems.pSeeds = pSeeds;

  // 3) Coral Reef (when hasReef)
  if (desc.hasReef) {
    const coralCount = 34;
    const coralGeom = new THREE.DodecahedronGeometry(0.9, 1);
    const coralMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
    });
    const coralMesh = new THREE.InstancedMesh(coralGeom, coralMat, coralCount);
    coralMesh.name = `aquarium_reef_${wedgeIdx}_${face}`;
    const cPal = [0xff6b6b, 0xff9f43, 0xee5253, 0x5f27cd, 0x10ac84, 0xfeca57];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < coralCount; i++) {
      const s = lerp(sMin, sMax, 0.06 + 0.88 * rng());
      const pt = evalAquariumPoint(face, s, desc);
      const bedY = getBedY(s, pt);
      const inset = 2.0 + rng() * 12.0;
      _dummy.position.set(pt.x + pt.inX * inset, bedY + 0.35, pt.z + pt.inZ * inset);
      _dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      const sx = 0.8 + rng() * 2.2;
      const sy = 0.7 + rng() * 2.6;
      const sz = 0.8 + rng() * 2.0;
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      coralMesh.setMatrixAt(i, _dummy.matrix);
      tmpCol.setHex(cPal[i % cPal.length]);
      coralMesh.setColorAt(i, tmpCol);
    }
    coralMesh.instanceMatrix.needsUpdate = true;
    if (coralMesh.instanceColor) coralMesh.instanceColor.needsUpdate = true;
    group.add(coralMesh);
  }

  // 4) Swaying Kelp Fronds (when hasKelp)
  if (desc.hasKelp) {
    const kelpCount = 26;
    const kelpGeom = new THREE.PlaneGeometry(0.65, 1.0, 1, 6);
    kelpGeom.translate(0, 0.5, 0);
    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x266b43,
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    const kelpMesh = new THREE.InstancedMesh(kelpGeom, kelpMat, kelpCount);
    kelpMesh.name = `aquarium_kelp_${wedgeIdx}_${face}`;
    const kelpMeta = [];
    for (let i = 0; i < kelpCount; i++) {
      const s = lerp(sMin, sMax, 0.05 + 0.9 * rng());
      const pt = evalAquariumPoint(face, s, desc);
      const bedY = getBedY(s, pt);
      const inset = 2.0 + rng() * 11.0;
      const h = clamp((waterY - bedY) * (0.45 + 0.38 * rng()), 2.0, 12.0);
      kelpMeta.push({
        x: pt.x + pt.inX * inset,
        y: bedY,
        z: pt.z + pt.inZ * inset,
        h,
        rotY: rng() * Math.PI,
        phase: rng() * Math.PI * 2,
      });
    }
    group.add(kelpMesh);
    animItems.kelpMesh = kelpMesh;
    animItems.kelpMeta = kelpMeta;
  }

  // 5) Articulated Sea Turtle (when hasTurtle)
  if (desc.hasTurtle) {
    const turtle = new THREE.Group();
    turtle.name = `aquarium_turtle_${wedgeIdx}_${face}`;

    const shellMat = new THREE.MeshStandardMaterial({ color: 0x3b5a3a, roughness: 0.45 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x678a56, roughness: 0.55 });

    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), shellMat);
    shell.scale.set(0.85, 0.42, 1.15);
    turtle.add(shell);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skinMat);
    head.position.set(0, 0.05, 1.15);
    head.scale.set(0.85, 0.8, 1.1);
    turtle.add(head);

    const flipperGeom = new THREE.BoxGeometry(0.95, 0.08, 0.36);
    const flL = new THREE.Mesh(flipperGeom, skinMat);
    flL.position.set(-0.95, -0.05, 0.45);
    const flR = new THREE.Mesh(flipperGeom, skinMat);
    flR.position.set(0.95, -0.05, 0.45);
    const flBL = new THREE.Mesh(flipperGeom, skinMat);
    flBL.scale.set(0.55, 1, 0.75);
    flBL.position.set(-0.58, -0.1, -0.85);
    const flBR = new THREE.Mesh(flipperGeom, skinMat);
    flBR.scale.set(0.55, 1, 0.75);
    flBR.position.set(0.58, -0.1, -0.85);
    turtle.add(flL, flR, flBL, flBR);

    const sMid = lerp(sMin, sMax, 0.48);
    const ptMid = evalAquariumPoint(face, sMid, desc);
    const bedMid = getBedY(sMid, ptMid);

    group.add(turtle);
    animItems.turtle = {
      group: turtle,
      flL,
      flR,
      face,
      sMin,
      sMax,
      waterY,
      swimY: lerp(bedMid + 2.5, waterY - 2.5, 0.55),
      desc,
    };
  }

  // 6) Turning School of Tropical Fish (when hasFish)
  if (desc.hasFish) {
    const fCount = Math.max(8, desc.fishCount ?? 28);
    const fishGeom = new THREE.ConeGeometry(0.16, 0.72, 6);
    fishGeom.rotateX(Math.PI * 0.5);
    fishGeom.scale(0.55, 1.0, 1.0);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.2,
    });
    const fishMesh = new THREE.InstancedMesh(fishGeom, fishMat, fCount);
    fishMesh.name = `aquarium_fish_${wedgeIdx}_${face}`;
    const fPal = [0xffb703, 0xfb8500, 0x219ebc, 0x8ecae6, 0xff4d6d, 0xfefae0];
    const tmpCol = new THREE.Color();
    const fishMeta = [];

    for (let i = 0; i < fCount; i++) {
      fishMeta.push({
        phase: rng() * Math.PI * 2,
        sOffset: (rng() - 0.5) * 0.18,
        yOffset: (rng() - 0.5) * 4.5,
        inset: 3.5 + rng() * 9.0,
        scale: 0.75 + rng() * 0.75,
        speed: 0.24 + rng() * 0.08,
      });
      tmpCol.setHex(fPal[i % fPal.length]);
      fishMesh.setColorAt(i, tmpCol);
    }
    if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
    group.add(fishMesh);
    animItems.fish = {
      mesh: fishMesh,
      meta: fishMeta,
      face,
      sMin,
      sMax,
      waterY,
      desc,
      getBedY,
    };
  }

  // 7) Pulsing Translucent Jellyfish (when hasJellyfish)
  if (desc.hasJellyfish) {
    const jCount = 6;
    const jellies = [];
    const bellGeom = new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const tentGeom = new THREE.CylinderGeometry(0.025, 0.01, 1.35, 4);
    const jMat = new THREE.MeshStandardMaterial({
      color: 0xd4a5ff,
      emissive: new THREE.Color(0x7c4dff),
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
    });

    for (let i = 0; i < jCount; i++) {
      const jGrp = new THREE.Group();
      const bell = new THREE.Mesh(bellGeom, jMat);
      jGrp.add(bell);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const tent = new THREE.Mesh(tentGeom, jMat);
        tent.position.set(Math.cos(ang) * 0.22, -0.65, Math.sin(ang) * 0.22);
        jGrp.add(tent);
      }
      const s = lerp(sMin, sMax, 0.15 + 0.7 * rng());
      const pt = evalAquariumPoint(face, s, desc);
      const bedY = getBedY(s, pt);
      const inset = 3.0 + rng() * 8.0;
      const baseY = lerp(bedY + 2.5, waterY - 2.5, rng());
      jGrp.position.set(pt.x + pt.inX * inset, baseY, pt.z + pt.inZ * inset);
      group.add(jGrp);
      jellies.push({
        group: jGrp,
        bell,
        baseX: jGrp.position.x,
        baseY,
        baseZ: jGrp.position.z,
        phase: rng() * Math.PI * 2,
      });
    }
    animItems.jellies = jellies;
  }

  entry.anim = animItems;
}

function buildAquariumWallMesh(wedgeIdx, entry) {
  if (entry.group) return entry.group;
  const desc = entry.desc;
  const face = desc.face || 'cw';
  const waterY = desc.waterY ?? 0;

  const sMin = face === 'outer' ? (desc.phiMin ?? -WEDGE_HALF_ANGLE) : (desc.rMin ?? 1300);
  const sMax = face === 'outer' ? (desc.phiMax ?? WEDGE_HALF_ANGLE) : (desc.rMax ?? R_OUTER_LOCAL);

  const ns = 64;
  const nv = 12;

  const positions = [];
  const uvs = [];
  const vFracs = [];
  const indices = [];

  for (let is = 0; is <= ns; is++) {
    const u = is / ns;
    const s = lerp(sMin, sMax, u);
    const pt = evalAquariumPoint(face, s, desc);
    const rawBed = typeof desc.bedYFn === 'function' ? desc.bedYFn(s) : getHeight(wedgeIdx, pt.x, pt.z);
    const bedY = Math.min(waterY - 0.15, rawBed - 0.25);

    for (let iv = 0; iv <= nv; iv++) {
      const vFrac = iv / nv;
      const y = lerp(bedY, waterY, vFrac);
      positions.push(pt.x, y, pt.z);
      uvs.push(u, vFrac);
      vFracs.push(vFrac);
    }
  }

  const nv1 = nv + 1;
  for (let is = 0; is < ns; is++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = is * nv1 + iv;
      const b = a + 1;
      const c = (is + 1) * nv1 + iv;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aVFrac', new THREE.Float32BufferAttribute(vFracs, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();

  const sMid = 0.5 * (sMin + sMax);
  const ptMid = evalAquariumPoint(face, sMid, desc);
  const matchedBody = _findMatchingWaterBody(wedgeIdx, ptMid.r, ptMid.phi);
  const waveParams = getDefaultWaveParams(matchedBody || { type: face === 'outer' ? 'ocean' : 'river', ...desc });

  const mat = createAquariumWallMaterial(desc, waveParams);
  const wallMesh = new THREE.Mesh(geom, mat);
  wallMesh.name = `aquarium_wall_${wedgeIdx}_${face}`;
  wallMesh.renderOrder = 2;

  const group = new THREE.Group();
  group.name = `aquarium_group_${wedgeIdx}_${face}`;
  group.add(wallMesh);

  entry.group = group;
  entry.wallMesh = wallMesh;
  const rng = createPRNG(31000 + wedgeIdx * 197 + (face === 'outer' ? 3 : face === 'cw' ? 1 : 2));
  buildAquariumLife(wedgeIdx, entry, sMin, sMax, rng);

  if (_wedgeGroups && _wedgeGroups[wedgeIdx]) {
    _wedgeGroups[wedgeIdx].add(group);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Waterfalls, Mist, Rainbow, Geysers & Steam Plumes
// ---------------------------------------------------------------------------

function buildWaterfallGroup(wedgeIdx, entry) {
  if (entry.group) return entry.group;
  const d = entry.desc;
  const r = d.r ?? R_OUTER_LOCAL;
  const phi = d.phi ?? 0;
  const topY = d.topY ?? 0;
  // Cap rim waterfalls so they break into mist long before reaching clouds (y = -850)
  const rawBottomY = d.bottomY ?? topY - 240;
  const bottomY = Math.max(-520, rawBottomY);
  const width = d.width ?? 28;
  const dirPhi = d.directionPhi ?? phi;
  const arcOut = d.arcOut ?? 22;
  const mistDensity = d.mistDensity ?? 1.0;

  const origin = polarToLocal(r, phi);
  const outX = Math.sin(dirPhi);
  const outZ = -Math.cos(dirPhi);
  const tanX = Math.cos(dirPhi);
  const tanZ = Math.sin(dirPhi);

  const nx = 16;
  const ny = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= ny; iy++) {
    const v = iy / ny; // 0 at bottom, 1 at top
    const fallFrac = 1 - v;
    const y = lerp(topY, bottomY, fallFrac * fallFrac * 0.65 + fallFrac * 0.35);
    const outDist = arcOut * Math.sqrt(fallFrac);
    const spread = 1.0 + fallFrac * 0.35;

    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx;
      const side = (u - 0.5) * width * spread;
      const curveArch = Math.sin(u * Math.PI) * 1.6;
      const px = origin.x + outX * (outDist + curveArch) + tanX * side;
      const pz = origin.z + outZ * (outDist + curveArch) + tanZ * side;
      positions.push(px, y, pz);
      uvs.push(u, v);
    }
  }

  const nx1 = nx + 1;
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iy * nx1 + ix;
      const b = a + 1;
      const c = (iy + 1) * nx1 + ix;
      const dIdx = c + 1;
      indices.push(a, b, c);
      indices.push(b, dIdx, c);
    }
  }

  const wfGeom = new THREE.BufferGeometry();
  wfGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wfGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wfGeom.setIndex(indices);
  wfGeom.computeVertexNormals();

  const wfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: _sharedTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      float wfHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 17.3);
        return fract(p.x * p.y);
      }

      float wfNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wfHash(i), wfHash(i + vec2(1.0, 0.0)), f.x),
          mix(wfHash(i + vec2(0.0, 1.0)), wfHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        // High-speed falling streaks
        vec2 sUv1 = vec2(vUv.x * 16.0, vUv.y * 5.0 + uTime * 3.8);
        vec2 sUv2 = vec2(vUv.x * 32.0, vUv.y * 9.0 + uTime * 5.6);
        float streak = wfNoise(sUv1) * 0.65 + wfNoise(sUv2) * 0.35;

        float sideFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        // Aerated white foam increases as water falls & dissolves smoothly into mist at bottom
        float foamGrow = smoothstep(0.85, 0.15, vUv.y);
        float bottomDissolve = smoothstep(0.0, 0.28, vUv.y);

        vec3 blueWater = vec3(0.42, 0.72, 0.84);
        vec3 whiteFoam = vec3(0.95, 0.98, 1.0);
        vec3 col = mix(blueWater, whiteFoam, clamp(streak * 0.75 + foamGrow * 0.65, 0.0, 1.0));

        float alpha = (0.48 + 0.45 * streak) * sideFade * bottomDissolve;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
  });

  const group = new THREE.Group();
  group.name = `waterfall_${wedgeIdx}`;
  const sheetMesh = new THREE.Mesh(wfGeom, wfMat);
  sheetMesh.renderOrder = 3;
  group.add(sheetMesh);

  // Billowy mist puff particles breaking out near base & lower fall
  const rng = createPRNG(54000 + wedgeIdx * 71 + Math.round(r));
  const mistCount = clamp(Math.round(36 * mistDensity), 12, 72);
  const mistGeom = new THREE.DodecahedronGeometry(1.0, 1);
  const mistMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    roughness: 0.95,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const mistMesh = new THREE.InstancedMesh(mistGeom, mistMat, mistCount);
  mistMesh.name = `waterfall_mist_${wedgeIdx}`;
  const mistMeta = [];

  for (let i = 0; i < mistCount; i++) {
    const side = (rng() - 0.5) * width * 1.5;
    const outDist = arcOut * (0.65 + rng() * 0.65);
    mistMeta.push({
      bx: origin.x + outX * outDist + tanX * side,
      by: lerp(bottomY + 4, lerp(bottomY, topY, 0.32), rng()),
      bz: origin.z + outZ * outDist + tanZ * side,
      outX,
      outZ,
      phase: rng(),
      speed: 0.14 + rng() * 0.14,
      baseScale: 3.0 + rng() * 6.5,
      drift: 6 + rng() * 14,
    });
  }
  group.add(mistMesh);

  // Optional faint rainbow arc in waterfall spray (e.g. Iceland waterfall)
  if (d.hasRainbow) {
    const rbGeom = new THREE.RingGeometry(width * 0.55, width * 0.85, 40, 1, 0, Math.PI);
    const rbMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uInnerRatio: { value: 0.55 / 0.85 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uInnerRatio;
        varying vec2 vUv;
        void main() {
          float rNorm = length(vUv - vec2(0.5)) * 2.0;
          float t = clamp((rNorm - uInnerRatio) / max(0.001, 1.0 - uInnerRatio), 0.0, 1.0);
          // Violet inner -> Cyan -> Green -> Yellow -> Red outer
          vec3 violet = vec3(0.42, 0.22, 0.78);
          vec3 cyan   = vec3(0.18, 0.72, 0.92);
          vec3 green  = vec3(0.32, 0.86, 0.36);
          vec3 yellow = vec3(0.98, 0.84, 0.24);
          vec3 red    = vec3(0.96, 0.28, 0.18);
          vec3 col = mix(violet, cyan, smoothstep(0.0, 0.28, t));
          col = mix(col, green, smoothstep(0.25, 0.52, t));
          col = mix(col, yellow, smoothstep(0.48, 0.75, t));
          col = mix(col, red, smoothstep(0.72, 1.0, t));
          float edge = pow(sin(t * 3.14159), 1.4);
          gl_FragColor = vec4(col * 0.65, edge * 0.24);
        }
      `,
    });
    const rbMesh = new THREE.Mesh(rbGeom, rbMat);
    rbMesh.position.set(
      origin.x + outX * (arcOut * 1.15),
      bottomY + Math.min(26, (topY - bottomY) * 0.38),
      origin.z + outZ * (arcOut * 1.15)
    );
    rbMesh.rotation.y = dirPhi;
    group.add(rbMesh);
  }

  entry.group = group;
  entry.mistMesh = mistMesh;
  entry.mistMeta = mistMeta;
  if (_wedgeGroups && _wedgeGroups[wedgeIdx]) {
    _wedgeGroups[wedgeIdx].add(group);
  }
  return group;
}

function buildSteamPlumeGroup(wedgeIdx, entry) {
  if (entry.group) return entry.group;
  const d = entry.desc;
  const r = d.r ?? 1520;
  const phi = d.phi ?? 0;
  const baseY = d.y ?? 47;
  const radius = d.radius ?? 7;
  const height = d.height ?? 18;
  const count = clamp(Math.round(22 * (d.density ?? 1.0)), 8, 48);

  const origin = polarToLocal(r, phi);
  const rng = createPRNG(62000 + wedgeIdx * 53 + Math.round(r));

  const geom = new THREE.DodecahedronGeometry(1.0, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: toColor(d.color, 0xf6f8fa),
    roughness: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geom, mat, count);
  mesh.name = `steam_plume_${wedgeIdx}_${Math.round(r)}`;

  const meta = [];
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * radius;
    meta.push({
      bx: origin.x + Math.cos(ang) * rad,
      by: baseY,
      bz: origin.z + Math.sin(ang) * rad,
      phase: rng(),
      speed: 0.08 + rng() * 0.07,
      height: height * (0.75 + rng() * 0.5),
      scale: 1.2 + rng() * 2.2,
      swirlAng: ang,
    });
  }

  const group = new THREE.Group();
  group.add(mesh);
  entry.group = group;
  entry.mesh = mesh;
  entry.meta = meta;
  if (_wedgeGroups && _wedgeGroups[wedgeIdx]) {
    _wedgeGroups[wedgeIdx].add(group);
  }
  return group;
}

function buildGeyserGroup(wedgeIdx, entry) {
  if (entry.group) return entry.group;
  const d = entry.desc;
  const r = d.r ?? 1040;
  const phi = d.phi ?? -0.04;
  const baseY = d.y ?? 27.2;
  const maxHeight = d.maxHeight ?? 36;
  const radius = d.radius ?? 2.8;

  const origin = polarToLocal(r, phi);
  const rng = createPRNG(71000 + wedgeIdx * 97 + Math.round(r));

  const group = new THREE.Group();
  group.name = `geyser_${wedgeIdx}`;

  // Central foaming water jet cone/cylinder
  const jetGeom = new THREE.CylinderGeometry(radius * 0.55, radius * 1.15, 1.0, 12, 4);
  jetGeom.translate(0, 0.5, 0);
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xecf8ff,
    emissive: new THREE.Color(0x5aa8c4),
    emissiveIntensity: 0.25,
    roughness: 0.25,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const jetMesh = new THREE.Mesh(jetGeom, jetMat);
  jetMesh.position.set(origin.x, baseY - 0.5, origin.z);
  group.add(jetMesh);

  // Erupting spray & steam puffs (pure f(t))
  const puffCount = 34;
  const puffGeom = new THREE.DodecahedronGeometry(1.0, 1);
  const puffMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    roughness: 0.95,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const puffMesh = new THREE.InstancedMesh(puffGeom, puffMat, puffCount);
  const puffMeta = [];
  for (let i = 0; i < puffCount; i++) {
    const ang = rng() * Math.PI * 2;
    puffMeta.push({
      bx: origin.x + Math.cos(ang) * (rng() * radius * 0.8),
      by: baseY,
      bz: origin.z + Math.sin(ang) * (rng() * radius * 0.8),
      ang,
      phase: rng(),
      speed: 0.22 + rng() * 0.16,
      scale: 1.4 + rng() * 3.0,
      spread: 2.5 + rng() * 4.5,
    });
  }
  group.add(puffMesh);

  entry.group = group;
  entry.jetMesh = jetMesh;
  entry.puffMesh = puffMesh;
  entry.puffMeta = puffMeta;
  entry.origin = origin;
  entry.baseY = baseY;
  entry.maxHeight = maxHeight;
  entry.period = d.period ?? 16;
  entry.activeDuration = d.activeDuration ?? 8;

  if (_wedgeGroups && _wedgeGroups[wedgeIdx]) {
    _wedgeGroups[wedgeIdx].add(group);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Public Registry API
// ---------------------------------------------------------------------------

export function registerWaterBody(wedgeIdx, desc) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !desc) return null;
  const entry = { desc: { ...desc }, mesh: null };
  _waterBodies[wedgeIdx].push(entry);
  if (_initialized) buildWaterBodyMesh(wedgeIdx, entry);
  return entry;
}

export function registerAquariumWall(wedgeIdx, desc) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !desc) return null;
  const entry = { desc: { ...desc }, group: null, wallMesh: null, anim: null };
  _aquariumWalls[wedgeIdx].push(entry);
  if (_initialized) buildAquariumWallMesh(wedgeIdx, entry);
  return entry;
}

export function registerWaterfall(wedgeIdx, desc) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !desc) return null;
  const entry = { desc: { ...desc }, group: null, mistMesh: null, mistMeta: null };
  _waterfalls[wedgeIdx].push(entry);
  if (_initialized) buildWaterfallGroup(wedgeIdx, entry);
  return entry;
}

export function registerWakeSource(wedgeIdx, evalFn) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || typeof evalFn !== 'function') return null;
  _wakeEvaluators[wedgeIdx].push(evalFn);
  return evalFn;
}

export function registerSteamPlume(wedgeIdx, desc) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !desc) return null;
  const entry = { desc: { ...desc }, group: null, mesh: null, meta: null };
  _steamPlumes[wedgeIdx].push(entry);
  if (_initialized) buildSteamPlumeGroup(wedgeIdx, entry);
  return entry;
}

export function registerGeyser(wedgeIdx, desc) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES || !desc) return null;
  const entry = { desc: { ...desc }, group: null };
  _geysers[wedgeIdx].push(entry);
  if (_initialized) buildGeyserGroup(wedgeIdx, entry);
  return entry;
}

export function initWater(wedgeGroups, csm = null) {
  _wedgeGroups = wedgeGroups;
  _csm = csm;
  _initialized = true;

  for (let i = 0; i < NUM_WEDGES; i++) {
    for (const b of _waterBodies[i]) buildWaterBodyMesh(i, b);
    for (const a of _aquariumWalls[i]) buildAquariumWallMesh(i, a);
    for (const w of _waterfalls[i]) buildWaterfallGroup(i, w);
    for (const s of _steamPlumes[i]) buildSteamPlumeGroup(i, s);
    for (const g of _geysers[i]) buildGeyserGroup(i, g);
  }
  updateWater(0);
}

// ---------------------------------------------------------------------------
// Deterministic Per-Frame Water Update (Pure f(t))
// ---------------------------------------------------------------------------

export function updateWater(t = 0, _camera = null) {
  _sharedTime.value = t;

  for (let i = 0; i < NUM_WEDGES; i++) {
    // 1) Update V-wake & splash source uniforms for this wedge
    const uW = _waterUniformsByWedge[i];
    const evals = _wakeEvaluators[i];
    let wCount = 0;

    for (let e = 0; e < evals.length && wCount < MAX_WAKE_SOURCES; e++) {
      const list = evals[e](t);
      if (!Array.isArray(list)) continue;
      for (let k = 0; k < list.length && wCount < MAX_WAKE_SOURCES; k++) {
        const src = list[k];
        if (!src) continue;
        uW.uWakePos.value[wCount].set(src.x ?? 0, src.z ?? 0, src.vx ?? 0, src.vz ?? 0);
        uW.uWakeMeta.value[wCount].set(src.radius ?? 3, src.intensity ?? 1, 1, 0);
        wCount++;
      }
    }
    for (let k = wCount; k < MAX_WAKE_SOURCES; k++) {
      uW.uWakeMeta.value[k].set(0, 0, 0, 0);
    }

    // 2) Update aquarium aquatic life, shafts, plankton
    const aquas = _aquariumWalls[i];
    for (let a = 0; a < aquas.length; a++) {
      const anim = aquas[a].anim;
      if (!anim) continue;

      if (anim.rayMesh && anim.rayMeta) {
        for (let r = 0; r < anim.rayMeta.length; r++) {
          const rm = anim.rayMeta[r];
          _dummy.position.set(rm.x + Math.sin(t * 0.4 + rm.phase) * 0.8, rm.y, rm.z);
          _dummy.rotation.set(0, rm.rotY, 0.14 * Math.sin(t * 0.3 + rm.phase));
          _dummy.scale.set(0.8 + 0.25 * Math.sin(t * 0.7 + rm.phase), rm.h / 22, 1);
          _dummy.updateMatrix();
          anim.rayMesh.setMatrixAt(r, _dummy.matrix);
        }
        anim.rayMesh.instanceMatrix.needsUpdate = true;
      }

      if (anim.planktonPoints && anim.pSeeds) {
        const posAttr = anim.planktonPoints.geometry.getAttribute('position');
        const arr = posAttr.array;
        for (let p = 0; p < anim.pSeeds.length; p++) {
          const ps = anim.pSeeds[p];
          arr[p * 3] = ps.bx + Math.sin(t * ps.speed + ps.phase) * ps.amp;
          arr[p * 3 + 1] = ps.by + Math.cos(t * ps.speed * 0.7 + ps.phase) * ps.amp * 0.6;
          arr[p * 3 + 2] = ps.bz + Math.cos(t * ps.speed + ps.phase) * ps.amp;
        }
        posAttr.needsUpdate = true;
      }

      if (anim.kelpMesh && anim.kelpMeta) {
        for (let k = 0; k < anim.kelpMeta.length; k++) {
          const km = anim.kelpMeta[k];
          _dummy.position.set(km.x, km.y, km.z);
          _dummy.rotation.set(
            Math.sin(t * 1.1 + km.phase) * 0.16,
            km.rotY,
            Math.cos(t * 0.9 + km.phase) * 0.16
          );
          _dummy.scale.set(1, km.h, 1);
          _dummy.updateMatrix();
          anim.kelpMesh.setMatrixAt(k, _dummy.matrix);
        }
        anim.kelpMesh.instanceMatrix.needsUpdate = true;
      }

      if (anim.turtle) {
        const tu = anim.turtle;
        const u = 0.5 + 0.38 * Math.sin(t * 0.14);
        const s = lerp(tu.sMin, tu.sMax, u);
        const dirSign = Math.cos(t * 0.14) >= 0 ? 1 : -1;
        const pt = evalAquariumPoint(tu.face, s, tu.desc);
        const ptAhead = evalAquariumPoint(tu.face, s + dirSign * 0.01, tu.desc);
        const inset = 4.5 + 2.2 * Math.sin(t * 0.28);
        const tx = pt.x + pt.inX * inset;
        const tz = pt.z + pt.inZ * inset;
        const ty = tu.swimY + Math.sin(t * 0.65) * 1.4;

        tu.group.position.set(tx, ty, tz);
        tu.group.lookAt(
          ptAhead.x + ptAhead.inX * inset,
          ty + Math.cos(t * 0.65) * 0.35,
          ptAhead.z + ptAhead.inZ * inset
        );
        const flap = Math.sin(t * 3.1) * 0.52;
        tu.flL.rotation.z = flap;
        tu.flR.rotation.z = -flap;
      }

      if (anim.fish) {
        const fi = anim.fish;
        const schoolU = 0.5 + 0.34 * Math.sin(t * 0.21);
        const schoolDir = Math.cos(t * 0.21) >= 0 ? 1 : -1;
        for (let k = 0; k < fi.meta.length; k++) {
          const fm = fi.meta[k];
          const u = clamp(schoolU + fm.sOffset + 0.04 * Math.sin(t * 1.4 + fm.phase), 0.05, 0.95);
          const s = lerp(fi.sMin, fi.sMax, u);
          const pt = evalAquariumPoint(fi.face, s, fi.desc);
          const bedY = fi.getBedY(s, pt);
          const inset = fm.inset + Math.sin(t * 0.9 + fm.phase) * 1.2;
          const yMid = lerp(bedY + 1.8, fi.waterY - 1.5, 0.55) + fm.yOffset;

          _dummy.position.set(
            pt.x + pt.inX * inset,
            clamp(yMid + Math.sin(t * 1.8 + fm.phase) * 0.45, bedY + 1.0, fi.waterY - 0.8),
            pt.z + pt.inZ * inset
          );
          const ptNext = evalAquariumPoint(fi.face, s + schoolDir * 0.02, fi.desc);
          _dummy.lookAt(ptNext.x + ptNext.inX * inset, _dummy.position.y, ptNext.z + ptNext.inZ * inset);
          _dummy.rotateY(Math.sin(t * 8.0 + fm.phase) * 0.14);
          _dummy.scale.setScalar(fm.scale);
          _dummy.updateMatrix();
          fi.mesh.setMatrixAt(k, _dummy.matrix);
        }
        fi.mesh.instanceMatrix.needsUpdate = true;
      }

      if (anim.jellies) {
        for (let j = 0; j < anim.jellies.length; j++) {
          const jel = anim.jellies[j];
          const pulse = Math.sin(t * 2.2 + jel.phase);
          jel.group.position.set(
            jel.baseX + Math.sin(t * 0.4 + jel.phase) * 0.6,
            jel.baseY + Math.sin(t * 0.7 + jel.phase) * 1.1,
            jel.baseZ + Math.cos(t * 0.4 + jel.phase) * 0.6
          );
          jel.bell.scale.set(1.0 + pulse * 0.16, 1.0 - pulse * 0.18, 1.0 + pulse * 0.16);
        }
      }
    }

    // 3) Update waterfall mist puffs
    const wfs = _waterfalls[i];
    for (let w = 0; w < wfs.length; w++) {
      const wf = wfs[w];
      if (!wf.mistMesh || !wf.mistMeta) continue;
      for (let m = 0; m < wf.mistMeta.length; m++) {
        const mm = wf.mistMeta[m];
        const prog = (((mm.phase + t * mm.speed) % 1.0) + 1.0) % 1.0;
        const fade = Math.sin(prog * Math.PI);
        _dummy.position.set(
          mm.bx + mm.outX * prog * mm.drift + Math.sin(t * 0.9 + mm.phase * 6.28) * 1.8,
          mm.by + prog * 18.0,
          mm.bz + mm.outZ * prog * mm.drift + Math.cos(t * 0.8 + mm.phase * 6.28) * 1.8
        );
        _dummy.rotation.set(t * 0.2 + mm.phase, t * 0.15, 0);
        _dummy.scale.setScalar(mm.baseScale * (0.4 + 0.9 * prog) * Math.max(0.05, fade));
        _dummy.updateMatrix();
        wf.mistMesh.setMatrixAt(m, _dummy.matrix);
      }
      wf.mistMesh.instanceMatrix.needsUpdate = true;
    }

    // 4) Update steam plumes (onsen / volcanic pocket)
    const steams = _steamPlumes[i];
    for (let s = 0; s < steams.length; s++) {
      const st = steams[s];
      if (!st.mesh || !st.meta) continue;
      for (let k = 0; k < st.meta.length; k++) {
        const sm = st.meta[k];
        const prog = (((sm.phase + t * sm.speed) % 1.0) + 1.0) % 1.0;
        const fade = Math.sin(prog * Math.PI);
        _dummy.position.set(
          sm.bx + Math.sin(t * 0.7 + sm.swirlAng + prog * 3.0) * (1.5 + prog * 2.5),
          sm.by + prog * sm.height,
          sm.bz + Math.cos(t * 0.65 + sm.swirlAng + prog * 3.0) * (1.5 + prog * 2.5)
        );
        _dummy.rotation.set(0, prog * 2.0, 0);
        _dummy.scale.setScalar(sm.scale * (0.45 + 0.85 * prog) * Math.max(0.05, fade));
        _dummy.updateMatrix();
        st.mesh.setMatrixAt(k, _dummy.matrix);
      }
      st.mesh.instanceMatrix.needsUpdate = true;
    }

    // 5) Update periodic 8s eruption geysers every 16s
    const geysers = _geysers[i];
    for (let g = 0; g < geysers.length; g++) {
      const gy = geysers[g];
      if (!gy.jetMesh) continue;
      const period = gy.period || 16;
      const dur = gy.activeDuration || 8;
      const phase = ((t % period) + period) % period;

      let erupt = 0;
      if (phase < dur) {
        const u = phase / dur;
        const rampUp = clamp01(u / 0.14);
        const rampDown = 1.0 - clamp01((u - 0.78) / 0.22);
        const surge = 0.86 + 0.14 * Math.sin(t * 9.0) + 0.08 * Math.cos(t * 15.0);
        erupt = rampUp * rampDown * surge;
      }

      const jetH = Math.max(0.1, gy.maxHeight * erupt);
      gy.jetMesh.visible = erupt > 0.02;
      gy.jetMesh.scale.set(0.6 + 0.5 * erupt, jetH, 0.6 + 0.5 * erupt);

      for (let k = 0; k < gy.puffMeta.length; k++) {
        const pm = gy.puffMeta[k];
        const prog = (((pm.phase + t * pm.speed * (0.4 + 1.4 * erupt)) % 1.0) + 1.0) % 1.0;
        const fade = Math.sin(prog * Math.PI);
        const maxH = lerp(8.0, gy.maxHeight * 1.18, erupt);
        const spread = pm.spread * (0.4 + 0.8 * erupt) * prog;
        _dummy.position.set(
          pm.bx + Math.cos(pm.ang) * spread,
          pm.by + prog * maxH,
          pm.bz + Math.sin(pm.ang) * spread
        );
        _dummy.rotation.set(t * 0.4, pm.ang, 0);
        _dummy.scale.setScalar(pm.scale * (0.35 + 0.85 * erupt) * (0.5 + 0.7 * prog) * Math.max(0.05, fade));
        _dummy.updateMatrix();
        gy.puffMesh.setMatrixAt(k, _dummy.matrix);
      }
      gy.puffMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
