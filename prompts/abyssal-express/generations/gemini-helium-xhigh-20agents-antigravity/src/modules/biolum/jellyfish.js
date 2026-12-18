import * as THREE from 'three';
import {
  S_CORE_START,
  S_CORE_END,
  S_ASCENT_END,
  CLEAR_HERO,
  CLEAR_GIANT,
  GLSL_FOG_NOISE,
  pickPalette,
  range,
  enforceClearance
} from './palette.js';

// Merge multiple non-indexed/indexed sub-geometries with uniform attributes:
// position, normal, aUV2 (vec2), aPart (float), aStrand (float)
function mergeParts(parts) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of parts) {
    totalVerts += p.positions.length / 3;
    totalIdx += p.indices.length;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv2 = new Float32Array(totalVerts * 2);
  const part = new Float32Array(totalVerts);
  const strand = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const p of parts) {
    const count = p.positions.length / 3;
    pos.set(p.positions, vOff * 3);
    norm.set(p.normals, vOff * 3);
    uv2.set(p.uv2, vOff * 2);
    part.fill(p.partId, vOff, vOff + count);
    strand.set(p.strand, vOff);
    for (let i = 0; i < p.indices.length; i++) {
      indices[iOff + i] = p.indices[i] + vOff;
    }
    vOff += count;
    iOff += p.indices.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('aUV2', new THREE.BufferAttribute(uv2, 2));
  geo.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  geo.setAttribute('aStrand', new THREE.BufferAttribute(strand, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  // Large safe bounding sphere for vertex-animated instancing
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -3, 0), 16);
  return geo;
}

// Sculpted bell dome with fluted scalloped lappet margin and curled subumbrella lip
function buildBellPart({ radialSegs = 40, heightSegs = 26, lobes = 16, crownGroove = 0.0, aspectY = 0.78, flare = 1.0 }) {
  const positions = [];
  const uv2 = [];
  const strand = [];
  const indices = [];

  for (let iv = 0; iv <= heightSegs; iv++) {
    const v = iv / heightSegs;
    // Polar profile from apex (v=0) down to scalloped margin (v=0.84) and tucked subumbrella lip (v=1.0)
    let r, y;
    if (v <= 0.84) {
      const u = v / 0.84;
      const ang = u * Math.PI * 0.54; // slightly past equator for graceful dome tuck
      r = Math.sin(ang) * flare;
      // Optional Atolla crown radial furrow groove around u ~= 0.56
      const groove = crownGroove > 0
        ? -crownGroove * Math.exp(-Math.pow((u - 0.56) / 0.085, 2.0))
        : 0.0;
      const bulge = crownGroove > 0
        ? crownGroove * 0.65 * Math.exp(-Math.pow((u - 0.72) / 0.10, 2.0))
        : 0.0;
      r = Math.max(0.002, r + groove + bulge);
      y = Math.cos(ang) * aspectY;
      // Subtle saucer lip flare near outer margin
      if (u > 0.78) {
        const lip = (u - 0.78) / 0.22;
        r += lip * lip * 0.11 * flare;
      }
    } else {
      // Inner curled velarium / subumbrella return edge
      const u = (v - 0.84) / 0.16;
      const edgeR = (Math.sin(0.54 * Math.PI) + 0.11) * flare;
      const edgeY = Math.cos(0.54 * Math.PI) * aspectY;
      r = edgeR * (1.0 - 0.34 * u);
      y = edgeY + Math.sin(u * Math.PI * 0.65) * 0.18 * aspectY;
    }

    const lappetEnv = Math.pow(Math.max(0, 1.0 - Math.abs(v - 0.82) / 0.32), 1.6);
    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = u * Math.PI * 2;
      const lobeWave = Math.cos(theta * lobes);
      const lobeWave2 = Math.cos(theta * lobes * 0.5);
      // Softly rounded scalloped petals rather than sharp sawtooth peaks
      const smoothPetal = lobeWave * 0.75 + Math.cos(theta * lobes * 2.0) * -0.10;
      const rMod = r * (1.0 + lappetEnv * (0.042 * smoothPetal + 0.015 * lobeWave2));
      const yMod = y - lappetEnv * (0.050 * Math.max(0, smoothPetal) + 0.018 * lobeWave2) * aspectY;
      // Gentle radial pleated ribbing up the dome
      const rib = (1.0 - Math.pow(1.0 - v, 2.0)) * 0.011 * lobeWave;

      positions.push(
        Math.cos(theta) * (rMod + rib),
        yMod,
        Math.sin(theta) * (rMod + rib)
      );
      uv2.push(u, v);
      strand.push(0.0);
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

  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tempGeo.setIndex(indices);
  tempGeo.computeVertexNormals();

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(tempGeo.attributes.normal.array),
    uv2: new Float32Array(uv2),
    strand: new Float32Array(strand),
    indices,
    partId: 0.0
  };
}

// Internal 4-leaf horseshoe gonad nucleus nestled inside the upper bell cavity
function buildGonadPart({ lobes = 4, segs = 64, tubeSegs = 16, radius = 0.30, yCenter = 0.44 }) {
  const positions = [];
  const uv2 = [];
  const strand = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    // Soft, organic rounded crescent horseshoe lobes (avoid harsh angular star kinks)
    const clover = 0.5 + 0.5 * Math.cos(th * lobes);
    const cr = radius * (0.72 + 0.32 * Math.pow(clover, 0.75));
    const cy = yCenter + 0.04 * Math.sin(th * lobes);
    const cx = Math.cos(th) * cr;
    const cz = Math.sin(th) * cr;

    // Delicate glowing ribbon tube thickest along the outer horseshoe curve
    const tubeR = 0.024 + 0.026 * clover;

    for (let j = 0; j <= tubeSegs; j++) {
      const v = j / tubeSegs;
      const phi = v * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const px = cx + (Math.cos(th) * cp) * tubeR;
      const py = cy + sp * tubeR * 0.65;
      const pz = cz + (Math.sin(th) * cp) * tubeR;
      positions.push(px, py, pz);
      uv2.push(u, v);
      strand.push(0.5);
    }
  }

  const row = tubeSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < tubeSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tempGeo.setIndex(indices);
  tempGeo.computeVertexNormals();

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(tempGeo.attributes.normal.array),
    uv2: new Float32Array(uv2),
    strand: new Float32Array(strand),
    indices,
    partId: 2.0
  };
}

// Wide pleated, ruffled gossamer oral arms descending from under the bell
function buildOralArmsPart({ count = 4, length = 4.6, lenSegs = 32, widSegs = 4, baseWidth = 0.24, ruffleAmp = 0.14, twistTurns = 1.6 }) {
  const positions = [];
  const uv2 = [];
  const strand = [];
  const indices = [];

  let vBase = 0;
  for (let k = 0; k < count; k++) {
    const a0 = (k / count) * Math.PI * 2 + 0.25;
    const strandId = k / count;
    const lenMul = 0.88 + 0.24 * Math.sin(k * 2.1 + 0.7);
    const armLen = length * lenMul;

    for (let iv = 0; iv <= lenSegs; iv++) {
      const v = iv / lenSegs;
      // Graceful billowing S-curve centerline descending below bell center
      const rCore = 0.16 + 0.28 * Math.pow(v, 0.7) + 0.16 * Math.sin(v * Math.PI * 2.5 + k * 1.3);
      const swirl = a0 + v * 0.95 + 0.22 * Math.sin(v * 5.0 + k);
      const cx = Math.cos(swirl) * rCore;
      const cz = Math.sin(swirl) * rCore;
      const cy = 0.14 - v * armLen;

      // Flared width near upper-mid arm, tapering gracefully into silk wisp
      const wEnv = baseWidth * (0.45 + 1.35 * Math.sin(Math.pow(v, 0.7) * Math.PI)) * (1.0 - 0.65 * v * v);
      const twist = a0 + v * Math.PI * 2 * twistTurns;
      const dirX = Math.cos(twist);
      const dirZ = Math.sin(twist);

      for (let iu = 0; iu <= widSegs; iu++) {
        const u = iu / widSegs;
        const s = u * 2.0 - 1.0; // -1 .. +1 across ribbon width
        const edge = Math.abs(s);
        // Smooth flowing silk organza ripples along ribbon edges (no zig-zag aliasing)
        const ruffle = Math.sin(v * 11.5 + k * 2.1 + s * 1.1) * ruffleAmp * Math.pow(edge, 1.35) * (1.0 - 0.5 * v);
        const rippleZ = Math.cos(v * 9.5 + k * 1.6 + s * 0.9) * ruffleAmp * 0.72 * Math.pow(edge, 1.45) * (1.0 - 0.4 * v);

        const px = cx + dirX * (s * wEnv) - dirZ * ruffle;
        const pz = cz + dirZ * (s * wEnv) + dirX * ruffle;
        const py = cy + rippleZ * 0.6;

        positions.push(px, py, pz);
        uv2.push(u, v);
        strand.push(strandId);
      }
    }

    const row = widSegs + 1;
    for (let iv = 0; iv < lenSegs; iv++) {
      for (let iu = 0; iu < widSegs; iu++) {
        const a = vBase + iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    vBase += (lenSegs + 1) * (widSegs + 1);
  }

  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tempGeo.setIndex(indices);
  tempGeo.computeVertexNormals();

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(tempGeo.attributes.normal.array),
    uv2: new Float32Array(uv2),
    strand: new Float32Array(strand),
    indices,
    partId: 1.0
  };
}

// Delicate trailing marginal nematocyst filaments (with crossed thin strips for crisp all-angle readability)
function buildTentaclesPart({ count = 20, length = 6.2, segs = 26, width = 0.022, attachR = 0.96, attachY = -0.02, whipIndex = -1, whipLength = 11.5 }) {
  const positions = [];
  const uv2 = [];
  const strand = [];
  const indices = [];

  let vBase = 0;
  for (let k = 0; k < count; k++) {
    const isWhip = k === whipIndex;
    const a0 = (k / count) * Math.PI * 2;
    const sId = (k + 0.5) / count;
    const len = isWhip ? whipLength : length * (0.72 + 0.45 * ((Math.sin(k * 7.31) * 0.5 + 0.5)));
    const w0 = isWhip ? width * 1.9 : width;
    const r0 = attachR * (0.94 + 0.07 * Math.cos(a0 * (count * 0.5)));
    const tangX = -Math.sin(a0);
    const tangZ = Math.cos(a0);
    const radX = Math.cos(a0);
    const radZ = Math.sin(a0);

    for (let iv = 0; iv <= segs; iv++) {
      const v = iv / segs;
      const swayR = r0 + Math.sin(v * 3.8 + k * 1.7) * (0.14 + 0.25 * v) + 0.09 * v;
      const swayA = a0 + Math.sin(v * 2.9 + k * 2.3) * 0.16 * v;
      const cx = Math.cos(swayA) * swayR;
      const cz = Math.sin(swayA) * swayR;
      const cy = attachY - v * len;

      const w = w0 * (1.0 - 0.62 * v);
      // Slight ribbon twist so filaments catch light cleanly from every camera angle
      const flip = Math.sin(v * 4.5 + k);
      const wx = tangX * Math.cos(flip) + radX * Math.sin(flip);
      const wz = tangZ * Math.cos(flip) + radZ * Math.sin(flip);

      positions.push(cx - wx * w, cy, cz - wz * w);
      positions.push(cx + wx * w, cy, cz + wz * w);
      uv2.push(0, v, 1, v);
      strand.push(sId, sId);
    }

    for (let iv = 0; iv < segs; iv++) {
      const a = vBase + iv * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    vBase += (segs + 1) * 2;
  }

  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tempGeo.setIndex(indices);
  tempGeo.computeVertexNormals();

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(tempGeo.attributes.normal.array),
    uv2: new Float32Array(uv2),
    strand: new Float32Array(strand),
    indices,
    partId: 3.0
  };
}

function createJellyShaders({ isAdditive, lobes, hasCrownRing = false, nearFadeStart = 7.0, nearFadeEnd = 20.0, brightness = 0.80 }) {
  const vertexShader = /* glsl */ `
    attribute vec2 aUV2;
    attribute float aPart;
    attribute float aStrand;

    attribute vec3 aCoreColor;
    attribute vec3 aRimColor;
    attribute vec3 aAccentColor;
    attribute vec3 aDeepColor;
    attribute vec3 aAnim; // x: phase, y: speed, z: pulseAmp

    uniform float uTime;

    varying vec3 vNormalW;
    varying vec3 vViewDir;
    varying vec2 vUV2;
    varying float vPart;
    varying float vStrand;
    varying vec3 vCoreColor;
    varying vec3 vRimColor;
    varying vec3 vAccentColor;
    varying vec3 vDeepColor;
    varying float vPulse;
    varying float vDist;
    varying float vPhase;

    void main() {
      vec3 p = position;
      vec3 n = normal;

      float phase = aAnim.x;
      float speed = aAnim.y;
      float amp = aAnim.z;

      float ph = uTime * speed + phase;
      // Asymmetric swimming pulse: brisk jet contraction, relaxed graceful flare
      float wave = sin(ph) + 0.28 * sin(ph * 2.0 - 0.55);
      float bellV = clamp(aUV2.y, 0.0, 1.0);
      float radialLen = length(p.xz);

      if (aPart < 0.5) {
        // Bell dome peristaltic jet contraction traveling apex -> scalloped margin
        float localPh = ph - bellV * 1.95;
        float squeeze = sin(localPh) + 0.24 * sin(localPh * 2.0 - 0.4);
        float marginWeight = smoothstep(0.08, 0.86, bellV);
        float radialScale = 1.0 - amp * 0.24 * squeeze * marginWeight;
        p.xz *= radialScale;
        // Elongate slightly upward on squeeze (volume conservation)
        p.y += amp * 0.14 * squeeze * (1.0 - bellV * 0.65);
        // Gentle scalloped flutter right at the velarium lip
        p.y += amp * 0.032 * sin(ph * 2.0 + aUV2.x * 6.28318 * ${lobes.toFixed(1)}) * smoothstep(0.65, 0.96, bellV);
        // Approximate normal stretch
        n.xz /= max(0.55, radialScale);
      } else if (aPart < 1.5) {
        // Ruffled oral arms: phase-delayed billowing wave dragging behind bell pulse
        float lag = bellV * 3.1 + aStrand * 6.28318;
        float swayX = sin(ph * 0.72 - lag) * (0.08 + 0.42 * bellV) * amp;
        float swayZ = cos(ph * 0.64 - lag * 0.85) * (0.08 + 0.42 * bellV) * amp;
        p.x += swayX;
        p.z += swayZ;
        // Breathing ruffle ripple along edge
        float edge = abs(aUV2.x * 2.0 - 1.0);
        p.xz *= 1.0 + 0.12 * sin(ph * 1.4 - bellV * 7.0 + aStrand * 12.0) * edge;
        p.y += 0.08 * wave * (1.0 - bellV) * amp;
      } else if (aPart < 2.5) {
        // Internal horseshoe gonad core pulses tightly with apex squeeze
        float gScale = 1.0 - 0.12 * amp * wave;
        p.xz *= gScale;
        p.y += 0.10 * amp * wave;
      } else {
        // Filament tentacles stream behind the swimming pulse in graceful sinusoidal arcs
        float lag = bellV * 3.8 + aStrand * 18.85;
        float whip = (0.09 + 0.85 * bellV * bellV) * amp;
        p.x += sin(ph * 0.58 - lag) * whip + sin(uTime * 0.35 + bellV * 2.2 + phase) * 0.25 * bellV;
        p.z += cos(ph * 0.52 - lag * 0.9) * whip + cos(uTime * 0.29 + bellV * 2.5 + phase) * 0.25 * bellV;
        // Slight radial anchor sync with bell margin
        float rimSqueeze = sin(ph - 1.65) + 0.24 * sin((ph - 1.65) * 2.0 - 0.4);
        if (radialLen > 0.001) {
          float anchorBlend = smoothstep(0.30, 0.0, bellV);
          p.xz *= 1.0 - amp * 0.22 * rimSqueeze * anchorBlend;
        }
      }

      // Whole-body gentle jet-propulsion surge synchronized with bell contraction
      p.y -= wave * 0.24 * amp;

      vec4 mvPos = vec4(p, 1.0);
      #ifdef USE_INSTANCING
        mvPos = instanceMatrix * mvPos;
        vec3 nWorld = normalize(mat3(instanceMatrix) * n);
      #else
        vec3 nWorld = normalize(n);
      #endif
      vec4 worldPos = modelMatrix * mvPos;
      nWorld = normalize(mat3(modelMatrix) * nWorld);

      vec4 viewPos = viewMatrix * worldPos;
      gl_Position = projectionMatrix * viewPos;

      vNormalW = nWorld;
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      vUV2 = aUV2;
      vPart = aPart;
      vStrand = aStrand;
      vCoreColor = aCoreColor;
      vRimColor = aRimColor;
      vAccentColor = aAccentColor;
      vDeepColor = aDeepColor;
      vPulse = 0.5 + 0.5 * wave;
      vDist = length(viewPos.xyz);
      vPhase = ph;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uFogDensity;
    uniform float uBrightness;

    varying vec3 vNormalW;
    varying vec3 vViewDir;
    varying vec2 vUV2;
    varying float vPart;
    varying float vStrand;
    varying vec3 vCoreColor;
    varying vec3 vRimColor;
    varying vec3 vAccentColor;
    varying vec3 vDeepColor;
    varying float vPulse;
    varying float vDist;
    varying float vPhase;

    ${GLSL_FOG_NOISE}

    void main() {
      vec3 N = normalize(vNormalW);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vViewDir);
      float ndv = abs(dot(N, V));
      float fresnel = pow(1.0 - ndv, 2.35);
      float rimTight = pow(1.0 - ndv, 4.2);

      float u = vUV2.x;
      float v = vUV2.y;
      vec3 col = vec3(0.0);
      float alpha = 1.0;

      if (vPart < 0.5) {
        // BELL DOME
        float theta = u * 6.2831853;
        float radialVeins = pow(0.5 + 0.5 * cos(theta * ${lobes.toFixed(1)}), 10.0);
        float fineVeins = pow(0.5 + 0.5 * cos(theta * ${(lobes * 2).toFixed(1)}), 8.0);
        float ringCanal = exp(-pow((v - 0.78) / 0.032, 2.0));
        float marginGlow = smoothstep(0.56, 0.88, v) * (1.0 - smoothstep(0.92, 1.0, v));
        float apexCore = exp(-pow(v / 0.34, 2.0));

        // Traveling luminous wave sweeping from apex to rim
        float pulseBand = exp(-pow((fract(v - vPhase * 0.16) - 0.5) / 0.18, 2.0));
        float lappetSpots = pow(0.5 + 0.5 * cos(theta * ${lobes.toFixed(1)}), 14.0) * exp(-pow((v - 0.83) / 0.045, 2.0));

        ${hasCrownRing ? `
        // Atolla deep-sea coronal alarm ring wave rotating gently around the furrow
        float ringBand = exp(-pow((v - 0.47) / 0.045, 2.0));
        float chasingArc = pow(0.5 + 0.5 * sin(theta * 2.0 - uTime * 2.4 + vPhase), 4.0);
        float chasingSpark = ringBand * (0.45 + 1.35 * chasingArc);
        ` : `
        float chasingSpark = 0.0;
        `}

        ${isAdditive ? `
          // Additive highlight pass: razor-crisp radial canals, lappet pearls, crown ring
          float canal = (radialVeins * 0.62 + fineVeins * 0.20) * smoothstep(0.08, 0.45, v) * smoothstep(0.98, 0.78, v);
          float glow = canal * (0.45 + 0.50 * pulseBand)
                     + ringCanal * 0.48
                     + lappetSpots * (0.58 + 0.40 * vPulse)
                     + chasingSpark * 0.82
                     + rimTight * (0.30 + 0.25 * vPulse);
          col = mix(vCoreColor, vAccentColor, clamp(lappetSpots * 0.55 + chasingSpark * 0.45 + ringCanal * 0.25, 0.0, 1.0));
          col = mix(col, vRimColor, rimTight * 0.65);
          col *= glow * uBrightness;
          alpha = clamp(glow, 0.0, 1.0);
        ` : `
          // Translucent velvet bell body pass: saturated color depth + Fresnel luminescence
          vec3 bodyCol = mix(vDeepColor * 1.15, vCoreColor * 0.72, 0.18 + 0.48 * apexCore + 0.30 * marginGlow);
          bodyCol = mix(bodyCol, vRimColor * 1.05, fresnel * 0.88);
          bodyCol += vAccentColor * (lappetSpots * 0.38 + ringCanal * 0.24 + chasingSpark * 0.52);
          bodyCol += vCoreColor * (radialVeins * 0.32 + pulseBand * 0.20 * (0.3 + 0.7 * v));
          bodyCol *= (0.72 + 0.28 * vPulse) * uBrightness;
          col = bodyCol;
          alpha = clamp(0.14 + 0.52 * fresnel + 0.32 * marginGlow + 0.22 * apexCore + 0.18 * ringCanal + chasingSpark * 0.26, 0.0, 0.84);
        `}
      } else if (vPart < 1.5) {
        // RUFFLED SILK ORAL ARMS (feathered gossamer edges melting smoothly into abyss)
        float edge = abs(u * 2.0 - 1.0);
        float softEdge = 1.0 - smoothstep(0.55, 1.0, edge);
        float tipFade = (1.0 - smoothstep(0.60, 1.0, v)) * smoothstep(0.0, 0.06, v);
        float frill = sin(edge * 1.5708) * (1.0 - smoothstep(0.76, 1.0, edge));
        float wave = 0.5 + 0.5 * sin(v * 14.0 - uTime * 2.2 + vStrand * 12.56);
        vec3 ribbonCol = mix(vCoreColor * 0.85, vRimColor * 1.05, smoothstep(0.1, 0.9, v));
        ribbonCol = mix(ribbonCol, vAccentColor * 1.08, frill * (0.32 + 0.40 * wave));
        col = ribbonCol * (0.50 + 0.38 * fresnel + 0.24 * wave) * uBrightness;
        alpha = clamp((0.18 + 0.42 * frill + 0.18 * fresnel) * (0.35 + 0.65 * softEdge) * tipFade, 0.0, 0.78);
      } else if (vPart < 2.5) {
        // INTERNAL GONAD CLOVER NUCLEUS (softly feathered translucent glowing tissue, additive)
        float softCore = pow(max(0.0, ndv), 1.35);
        float glow = softCore * (0.58 + 0.32 * vPulse);
        col = mix(vCoreColor * 0.95, vAccentColor * 0.80, 0.18 + 0.22 * vPulse) * glow * 0.56 * uBrightness;
        alpha = clamp(glow * 0.72, 0.0, 0.75);
      } else {
        // TRAILING FILAMENT TENTACLES (delicate additive beaded pearls)
        float tipFade = pow(1.0 - v, 1.25);
        float beads = pow(0.5 + 0.5 * sin(v * 64.0 - uTime * 3.4 + vStrand * 42.0), 10.0);
        float coreLine = pow(1.0 - abs(u * 2.0 - 1.0), 1.3);
        float sparkle = coreLine * (0.34 + 0.95 * beads) * tipFade;
        col = mix(vRimColor, vAccentColor, 0.25 + 0.55 * beads) * sparkle * 0.82 * uBrightness;
        alpha = clamp(sparkle, 0.0, 1.0);
      }

      // Near-camera soft mist dissolve so passing close to any giant bell never walls off the lens
      float camFade = smoothstep(${nearFadeStart.toFixed(1)}, ${nearFadeEnd.toFixed(1)}, vDist);
      float fogF = abyssalFogFactor(vDist, uFogDensity);
      col = biolumToneFade(col, vDist, uFogDensity, ${isAdditive ? 'true' : 'false'}) * camFade;
      alpha *= camFade * (${isAdditive ? '1.0' : 'fogF'});
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: isAdditive ? 0.0024 : 0.0022 },
      uBrightness: { value: brightness }
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: isAdditive ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog: false
  });
}

function attachInstanceAttributes(geo, instances) {
  const n = instances.length;
  const core = new Float32Array(n * 3);
  const rim = new Float32Array(n * 3);
  const accent = new Float32Array(n * 3);
  const deep = new Float32Array(n * 3);
  const anim = new Float32Array(n * 3);

  for (let i = 0; i < n; i++) {
    const inst = instances[i];
    core[i * 3] = inst.palette.core.r;
    core[i * 3 + 1] = inst.palette.core.g;
    core[i * 3 + 2] = inst.palette.core.b;

    rim[i * 3] = inst.palette.rim.r;
    rim[i * 3 + 1] = inst.palette.rim.g;
    rim[i * 3 + 2] = inst.palette.rim.b;

    accent[i * 3] = inst.palette.accent.r;
    accent[i * 3 + 1] = inst.palette.accent.g;
    accent[i * 3 + 2] = inst.palette.accent.b;

    deep[i * 3] = inst.palette.deep.r;
    deep[i * 3 + 1] = inst.palette.deep.g;
    deep[i * 3 + 2] = inst.palette.deep.b;

    anim[i * 3] = inst.phase;
    anim[i * 3 + 1] = inst.speed;
    anim[i * 3 + 2] = inst.amp;
  }

  geo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(core, 3));
  geo.setAttribute('aRimColor', new THREE.InstancedBufferAttribute(rim, 3));
  geo.setAttribute('aAccentColor', new THREE.InstancedBufferAttribute(accent, 3));
  geo.setAttribute('aDeepColor', new THREE.InstancedBufferAttribute(deep, 3));
  geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(anim, 3));
}

function createSpeciesMeshes(name, bodyGeo, glowGeo, bodyMat, glowMat, instances) {
  const n = instances.length;
  attachInstanceAttributes(bodyGeo, instances);
  attachInstanceAttributes(glowGeo, instances);

  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, n);
  const glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, n);
  bodyMesh.name = `${name}_body`;
  glowMesh.name = `${name}_glow`;
  bodyMesh.frustumCulled = false;
  glowMesh.frustumCulled = false;
  // Render solid translucent shells before additive filaments/cores for crisp depth layering
  bodyMesh.renderOrder = 2;
  glowMesh.renderOrder = 3;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const inst = instances[i];
    dummy.position.copy(inst.pos);
    dummy.rotation.set(inst.rx, inst.ry, inst.rz);
    dummy.scale.set(inst.scale, inst.scale * inst.stretchY, inst.scale);
    dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, dummy.matrix);
    glowMesh.setMatrixAt(i, dummy.matrix);
  }
  bodyMesh.instanceMatrix.needsUpdate = true;
  glowMesh.instanceMatrix.needsUpdate = true;

  return { bodyMesh, glowMesh, bodyMat, glowMat };
}

export function createJellyfishCathedral({ rng, trackCache, palettes }) {
  const group = new THREE.Group();
  group.name = 'biolum_jellyfish_cathedral';

  // --- SPECIES A: Cathedral Dome Giants (54 sculptural hero giants, radius 4.2 .. 11.5 m) ---
  const giantInstances = [];

  // Hand-choreographed hero sentinel framing across key beats (t=26.0, 29.5, 33.0 & ascent)
  // so every chase shot, wide shot, and interior POV has unforgettable cathedral parallax!
  const heroDefs = [
    // Near t = 26.0 (s ~ 0.581..0.610) — pushed wide enough to frame chase & sweeping side cams cleanly
    { s: 0.590, r: -30, u: 18, scale: 9.2, pal: 0, rx: 0.14, rz: 0.18 },
    { s: 0.596, r: 29,  u: 21, scale: 8.6, pal: 1, rx: -0.10, rz: -0.22 },
    { s: 0.602, r: -16, u: 34, scale: 11.2, pal: 2, rx: 0.08, rz: 0.10 },
    { s: 0.610, r: 34,  u: 6,  scale: 8.2, pal: 3, rx: 0.16, rz: -0.14 },
    { s: 0.584, r: 34,  u: 14, scale: 7.4, pal: 4, rx: 0.12, rz: -0.25 },
    // Mid-trench deep heart (t = 27.5..30.5, s ~ 0.625..0.680)
    { s: 0.632, r: -28, u: 24, scale: 9.4, pal: 1, rx: -0.08, rz: 0.16 },
    { s: 0.651, r: 29,  u: 24, scale: 10.6, pal: 0, rx: 0.12, rz: -0.15 },
    { s: 0.660, r: -26, u: 18, scale: 8.8, pal: 3, rx: 0.10, rz: 0.20 },
    { s: 0.666, r: 22,  u: 32, scale: 11.4, pal: 2, rx: -0.12, rz: -0.12 },
    { s: 0.672, r: -35, u: 10, scale: 8.2, pal: 1, rx: 0.18, rz: 0.22 },
    { s: 0.678, r: 33,  u: 14, scale: 9.2, pal: 4, rx: -0.06, rz: -0.18 },
    // Climbing toward spiral ascent (t = 32.0..34.5, s ~ 0.718..0.768)
    { s: 0.722, r: -26, u: 20, scale: 9.2, pal: 0, rx: 0.15, rz: 0.12 },
    { s: 0.733, r: 27,  u: 22, scale: 10.4, pal: 1, rx: -0.14, rz: -0.20 },
    { s: 0.739, r: -18, u: 30, scale: 11.0, pal: 3, rx: 0.08, rz: 0.14 },
    { s: 0.746, r: 30,  u: 11, scale: 8.4, pal: 2, rx: 0.18, rz: -0.24 },
    { s: 0.754, r: -29, u: 16, scale: 9.6, pal: 0, rx: -0.10, rz: 0.18 },
    { s: 0.762, r: 25,  u: 25, scale: 8.8, pal: 4, rx: 0.12, rz: -0.16 }
  ];

  let heroAnchorPos = new THREE.Vector3();
  heroDefs.forEach((h, idx) => {
    const minDist = Math.max(CLEAR_GIANT, h.scale * 1.15 + 11.5);
    const [r, u] = enforceClearance(h.r, h.u, minDist);
    const pos = trackCache.point(h.s, r, u);
    // Double-check against curved track
    if (trackCache.minDistToTrack(pos, h.s) < minDist - 1.5) return;
    if (idx === 7) heroAnchorPos.copy(pos);
    giantInstances.push({
      pos,
      scale: h.scale,
      stretchY: range(rng, 0.94, 1.12),
      rx: h.rx,
      ry: range(rng, 0, Math.PI * 2),
      rz: h.rz,
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 1.25, 1.95),
      amp: range(rng, 0.85, 1.15),
      palette: palettes[h.pal]
    });
  });

  // Procedural cathedral giant drift across entire Zone 4 + ascent entry
  for (let i = 0; i < 40; i++) {
    const s = range(rng, S_CORE_START, 0.770);
    const side = rng() < 0.5 ? -1 : 1;
    const scale = range(rng, 4.4, 9.6);
    const r = side * range(rng, 19.0 + scale * 0.9, 68.0);
    const u = range(rng, 2.0, 56.0);
    const [rc, uc] = enforceClearance(r, u, Math.max(CLEAR_GIANT, scale * 1.15 + 12.0));
    const pos = trackCache.point(s, rc, uc);
    if (trackCache.minDistToTrack(pos, s) < Math.max(CLEAR_GIANT, scale * 1.05 + 11.0)) continue;
    giantInstances.push({
      pos,
      scale,
      stretchY: range(rng, 0.9, 1.18),
      rx: range(rng, -0.28, 0.28),
      ry: range(rng, 0, Math.PI * 2),
      rz: range(rng, -0.28, 0.28),
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 1.15, 2.1),
      amp: range(rng, 0.8, 1.2),
      palette: pickPalette(rng, [0.32, 0.26, 0.20, 0.14, 0.08])
    });
  }

  const giantBodyGeo = mergeParts([
    buildBellPart({ radialSegs: 96, heightSegs: 36, lobes: 16, aspectY: 0.78, flare: 1.0 }),
    buildOralArmsPart({ count: 6, length: 5.0, lenSegs: 52, widSegs: 6, baseWidth: 0.22, ruffleAmp: 0.11, twistTurns: 1.55 })
  ]);
  const giantGlowGeo = mergeParts([
    buildBellPart({ radialSegs: 96, heightSegs: 32, lobes: 16, aspectY: 0.78, flare: 1.003 }),
    buildGonadPart({ lobes: 4, segs: 64, tubeSegs: 16, radius: 0.30, yCenter: 0.44 }),
    buildTentaclesPart({ count: 24, length: 6.4, segs: 28, width: 0.015, attachR: 0.97, attachY: -0.02 })
  ]);

  const giantBodyMat = createJellyShaders({ isAdditive: false, lobes: 16, nearFadeStart: 10.0, nearFadeEnd: 26.0, brightness: 0.88 });
  const giantGlowMat = createJellyShaders({ isAdditive: true, lobes: 16, nearFadeStart: 10.0, nearFadeEnd: 26.0, brightness: 0.72 });
  const giants = createSpeciesMeshes('giant_medusa', giantBodyGeo, giantGlowGeo, giantBodyMat, giantGlowMat, giantInstances);
  group.add(giants.bodyMesh, giants.glowMesh);

  // --- SPECIES B: Atolla Crown / Ring Jewel Jellies (118 medium-large saucer jellies, radius 1.8 .. 4.6 m) ---
  const atollaInstances = [];
  for (let i = 0; i < 118; i++) {
    const s = range(rng, S_CORE_START, S_ASCENT_END - 0.005);
    const angle = rng() * Math.PI * 2;
    const scale = range(rng, 1.8, 4.6);
    const distBase = range(rng, 15.0 + scale * 0.75, 58.0);
    let r = Math.cos(angle) * distBase;
    let u = Math.sin(angle) * distBase * 0.78 + 8.0; // bias slightly above seabed
    if (u < -15.5) u = -15.5 + rng() * 18.0;
    const [rc, uc] = enforceClearance(r, u, Math.max(CLEAR_HERO, scale * 0.9 + 12.6));
    const pos = trackCache.point(s, rc, uc);
    if (trackCache.minDistToTrack(pos, s) < CLEAR_HERO) continue;
    atollaInstances.push({
      pos,
      scale,
      stretchY: range(rng, 0.85, 1.15),
      rx: range(rng, -0.45, 0.45),
      ry: range(rng, 0, Math.PI * 2),
      rz: range(rng, -0.45, 0.45),
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 1.75, 2.75),
      amp: range(rng, 0.85, 1.2),
      palette: pickPalette(rng, [0.18, 0.36, 0.22, 0.16, 0.08]) // richer magenta/UV/gold mix
    });
  }

  const atollaBodyGeo = mergeParts([
    buildBellPart({ radialSegs: 72, heightSegs: 28, lobes: 18, crownGroove: 0.095, aspectY: 0.56, flare: 1.06 }),
    buildOralArmsPart({ count: 4, length: 3.3, lenSegs: 34, widSegs: 4, baseWidth: 0.16, ruffleAmp: 0.075, twistTurns: 1.2 })
  ]);
  const atollaGlowGeo = mergeParts([
    buildBellPart({ radialSegs: 72, heightSegs: 26, lobes: 18, crownGroove: 0.095, aspectY: 0.56, flare: 1.064 }),
    buildGonadPart({ lobes: 6, segs: 48, tubeSegs: 12, radius: 0.30, yCenter: 0.29 }),
    buildTentaclesPart({ count: 16, length: 3.8, segs: 22, width: 0.016, attachR: 1.02, attachY: 0.0, whipIndex: 0, whipLength: 8.6 })
  ]);

  const atollaBodyMat = createJellyShaders({ isAdditive: false, lobes: 18, hasCrownRing: true, nearFadeStart: 6.0, nearFadeEnd: 16.0, brightness: 0.90 });
  const atollaGlowMat = createJellyShaders({ isAdditive: true, lobes: 18, hasCrownRing: true, nearFadeStart: 6.0, nearFadeEnd: 16.0, brightness: 0.72 });
  const atollas = createSpeciesMeshes('atolla_crown', atollaBodyGeo, atollaGlowGeo, atollaBodyMat, atollaGlowMat, atollaInstances);
  group.add(atollas.bodyMesh, atollas.glowMesh);

  // --- SPECIES C: Pelagia Moon/Bell Swarms (240 luminous small-medium pulsing bells, radius 0.7 .. 2.4 m) ---
  const swarmInstances = [];
  // Create poetic cathedral clusters & helical arches over the tube
  const clusterCount = 24;
  for (let c = 0; c < clusterCount; c++) {
    const cs = S_CORE_START + (S_ASCENT_END - S_CORE_START) * (c / clusterCount) + range(rng, -0.004, 0.004);
    const cAngle = c * 2.39996 + rng() * 0.5;
    const cRad = range(rng, 17.5, 42.0);
    const cr = Math.cos(cAngle) * cRad;
    const cu = Math.max(-10.0, Math.sin(cAngle) * cRad * 0.65 + 11.0);
    const cPal = pickPalette(rng, [0.36, 0.22, 0.18, 0.14, 0.10]);
    const inCluster = 10;
    for (let j = 0; j < inCluster; j++) {
      const s = Math.max(S_CORE_START - 0.005, Math.min(S_ASCENT_END, cs + range(rng, -0.008, 0.008)));
      const rRaw = cr + range(rng, -11.0, 11.0);
      const uRaw = Math.max(-14.0, cu + range(rng, -8.0, 11.0));
      const [rc, uc] = enforceClearance(rRaw, uRaw, CLEAR_HERO);
      const pos = trackCache.point(s, rc, uc);
      if (trackCache.minDistToTrack(pos, s) < CLEAR_HERO - 0.3) continue;
      // Slight color variation inside cluster for natural biolum harmony
      const pal = rng() < 0.78 ? cPal : pickPalette(rng);
      swarmInstances.push({
        pos,
        scale: range(rng, 0.72, 2.35),
        stretchY: range(rng, 0.88, 1.24),
        rx: range(rng, -0.4, 0.4),
        ry: range(rng, 0, Math.PI * 2),
        rz: range(rng, -0.4, 0.4),
        phase: range(rng, 0, Math.PI * 2),
        speed: range(rng, 2.0, 3.3),
        amp: range(rng, 0.85, 1.2),
        palette: pal
      });
    }
  }

  const swarmBodyGeo = mergeParts([
    buildBellPart({ radialSegs: 36, heightSegs: 18, lobes: 12, aspectY: 0.86, flare: 0.96 }),
    buildOralArmsPart({ count: 4, length: 3.4, lenSegs: 22, widSegs: 3, baseWidth: 0.14, ruffleAmp: 0.055, twistTurns: 1.3 })
  ]);
  const swarmGlowGeo = mergeParts([
    buildBellPart({ radialSegs: 36, heightSegs: 18, lobes: 12, aspectY: 0.86, flare: 0.964 }),
    buildGonadPart({ lobes: 4, segs: 28, tubeSegs: 10, radius: 0.24, yCenter: 0.44 }),
    buildTentaclesPart({ count: 8, length: 4.2, segs: 16, width: 0.018, attachR: 0.92, attachY: -0.02 })
  ]);

  const swarmBodyMat = createJellyShaders({ isAdditive: false, lobes: 12, nearFadeStart: 3.5, nearFadeEnd: 10.5, brightness: 0.90 });
  const swarmGlowMat = createJellyShaders({ isAdditive: true, lobes: 12, nearFadeStart: 3.5, nearFadeEnd: 10.5, brightness: 0.72 });
  const swarms = createSpeciesMeshes('pelagia_swarm', swarmBodyGeo, swarmGlowGeo, swarmBodyMat, swarmGlowMat, swarmInstances);
  group.add(swarms.bodyMesh, swarms.glowMesh);

  const materials = [
    giantBodyMat, giantGlowMat,
    atollaBodyMat, atollaGlowMat,
    swarmBodyMat, swarmGlowMat
  ];

  // Subtle deterministic collective bob drift on the whole species groups
  const update = (t) => {
    for (const m of materials) {
      m.uniforms.uTime.value = t;
    }
    // Very slow ocean-current vertical breathe (sub-meter, stays well clear of corridor)
    giants.bodyMesh.position.y = Math.sin(t * 0.28) * 0.65;
    giants.glowMesh.position.y = giants.bodyMesh.position.y;
    atollas.bodyMesh.position.y = Math.sin(t * 0.36 + 1.2) * 0.55;
    atollas.glowMesh.position.y = atollas.bodyMesh.position.y;
    swarms.bodyMesh.position.y = Math.cos(t * 0.44 + 0.5) * 0.45;
    swarms.glowMesh.position.y = swarms.bodyMesh.position.y;
  };

  const heroAnchor = new THREE.Object3D();
  heroAnchor.name = 'biolumHeroJelly';
  heroAnchor.position.copy(heroAnchorPos);

  return {
    group,
    update,
    heroAnchor,
    counts: {
      giants: giantInstances.length,
      atolla: atollaInstances.length,
      swarm: swarmInstances.length,
      total: giantInstances.length + atollaInstances.length + swarmInstances.length
    }
  };
}
