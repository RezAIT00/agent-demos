import * as THREE from 'three';
import {
  S_CORE_START,
  S_ASCENT_END,
  CLEAR_CURTAIN,
  CLEAR_HERO,
  GLSL_FOG_NOISE,
  pickPalette,
  range,
  enforceClearance
} from './palette.js';

// Build a single majestic siphonophore curtain mesh geometry (in local coords: Y in [-0.5, +0.5], width ~1.0)
// Combines cascading silk colonial curtains + glowing beaded zooid strands + bulbous nectosome spine
function buildSiphonophoreGeometry({ strands = 16, segs = 44, veilWidth = 1.0 }) {
  const positions = [];
  const uv2 = [];
  const strandAttr = [];
  const indices = [];

  let vBase = 0;

  // 1) Lush billowing beaded zooid ribbon filaments hanging in a sweeping curved cathedral fan
  for (let k = 0; k < strands; k++) {
    const f = k / (strands - 1);
    const sCurve = (f - 0.5) * 2.0; // -1..+1 across curtain width
    const xBase = sCurve * veilWidth * 0.5;
    // Arched cathedral profile: center strands hang tallest & deepest
    const topY = 0.50 - 0.14 * sCurve * sCurve + 0.04 * Math.sin(k * 2.3);
    const botY = -0.50 + 0.18 * sCurve * sCurve + 0.05 * Math.cos(k * 1.9);
    const zBow = Math.cos(sCurve * Math.PI * 0.5) * 0.26 + Math.sin(k * 1.7) * 0.08;
    const width = 0.015 + (k % 3 === 0 ? 0.012 : 0.005);

    for (let iv = 0; iv <= segs; iv++) {
      const v = iv / segs;
      const y = topY + (botY - topY) * v;
      // Graceful billowing sinusoidal drape (looks like silk underwater curtains, not laser rods!)
      const cx = xBase + Math.sin(v * 6.8 + k * 0.75) * (0.06 + 0.09 * v);
      const cz = zBow + Math.cos(v * 5.6 + k * 0.55) * (0.08 + 0.12 * v);
      const taper = 1.0 - 0.42 * v * v;
      const hw = width * taper;

      // Alternate ribbon angle slightly so filaments shimmer cleanly from every view direction
      const twist = k * 0.45 + v * 2.8;
      const wx = Math.cos(twist) * hw;
      const wz = Math.sin(twist) * hw;

      positions.push(cx - wx, y, cz - wz);
      positions.push(cx + wx, y, cz + wz);
      uv2.push(0.0, v, 1.0, v);
      strandAttr.push(f, f);
    }

    for (let iv = 0; iv < segs; iv++) {
      const a = vBase + iv * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    vBase += (segs + 1) * 2;
  }

  // 2) Gossamer translucent organ-veil connecting sheet right behind the filaments
  const wSegs = 14;
  const hSegs = 26;
  const veilBase = vBase;
  for (let iv = 0; iv <= hSegs; iv++) {
    const v = iv / hSegs;
    for (let iu = 0; iu <= wSegs; iu++) {
      const u = iu / wSegs;
      const sCurve = (u - 0.5) * 2.0;
      const x = sCurve * veilWidth * 0.48 + Math.sin(v * 4.0 + u * 3.0) * 0.05;
      const topY = 0.48 - 0.16 * sCurve * sCurve;
      const botY = -0.46 + 0.24 * sCurve * sCurve;
      const y = topY + (botY - topY) * v;
      const z = Math.cos(sCurve * Math.PI * 0.5) * 0.18 + Math.sin(u * 12.0 + v * 2.6) * 0.06;
      positions.push(x, y, z);
      uv2.push(u, v);
      // Tag veil vertices with negative strand value so shader differentiates silk sheet vs bright zooids
      strandAttr.push(-1.0);
    }
  }
  const row = wSegs + 1;
  for (let iv = 0; iv < hSegs; iv++) {
    for (let iu = 0; iu < wSegs; iu++) {
      const a = veilBase + iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aUV2', new THREE.Float32BufferAttribute(uv2, 2));
  geo.setAttribute('aStrand', new THREE.Float32BufferAttribute(strandAttr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.4);
  return geo;
}

// Build a monumental undulating comb-jelly ribbon (Venus' Girdle / Cestum veneris)
function buildCombRibbonGeometry({ lenSegs = 96, hSegs = 10 }) {
  const positions = [];
  const uv2 = [];
  const indices = [];

  for (let il = 0; il <= lenSegs; il++) {
    const u = il / lenSegs; // 0..1 along ribbon length
    const s = (u - 0.5) * 2.0; // -1..+1
    // Graceful broad cathedral S-sweep + helical arch
    const cx = s * 0.5;
    const cy = Math.sin(u * Math.PI * 1.8) * 0.11 + Math.cos(u * Math.PI * 2.6) * 0.032;
    const cz = Math.sin(u * Math.PI * 1.25) * 0.16;
    // Broad graceful ribbon body tapering softly into silk points
    const env = Math.max(0.0, Math.sin(u * Math.PI));
    const ribbonH = (0.018 + 0.145 * Math.pow(env, 0.52));
    const twist = (u - 0.5) * 2.0;
    const ny = Math.cos(twist);
    const nz = Math.sin(twist);

    for (let ih = 0; ih <= hSegs; ih++) {
      const v = ih / hSegs; // 0..1 bottom..top
      const hv = (v - 0.5) * 2.0; // -1..+1
      // Subtle translucent lenticular puff along center spine
      const bulge = Math.sin(v * Math.PI) * 0.014 * env;
      const py = cy + hv * ribbonH * ny;
      const pz = cz + hv * ribbonH * nz + bulge;
      positions.push(cx, py, pz);
      uv2.push(u, v);
    }
  }

  const row = hSegs + 1;
  for (let il = 0; il < lenSegs; il++) {
    for (let ih = 0; ih < hSegs; ih++) {
      const a = il * row + ih;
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
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 0.9);
  return geo;
}

// Build an iridescent lobed comb-jelly (ctenophore) body with 8 longitudinal fluted comb ribs
function buildCtenophoreGeometry({ radialSegs = 32, heightSegs = 20 }) {
  const positions = [];
  const uv2 = [];
  const indices = [];

  for (let iv = 0; iv <= heightSegs; iv++) {
    const v = iv / heightSegs; // 0 apex .. 1 mouth/lobes
    const phi = v * Math.PI;
    let r = Math.sin(phi) * 0.62;
    let y = Math.cos(phi) * 0.95;
    // Slight trailing flared oral lobes near bottom
    if (v > 0.65) {
      const f = (v - 0.65) / 0.35;
      r += Math.sin(f * Math.PI) * 0.16;
    }

    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const th = u * Math.PI * 2;
      // 8 delicate fluted comb-row ridges running pole to pole
      const ridge = Math.pow(0.5 + 0.5 * Math.cos(th * 8.0), 4.0) * 0.08 * Math.sin(phi);
      // Slight elliptical bi-radial symmetry like real Mnemiopsis/Beroe
      const oval = 1.0 + 0.14 * Math.cos(th * 2.0);
      const rr = (r + ridge) * oval;
      positions.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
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
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.3);
  return geo;
}

// Smooth rainbow-cyan spectral diffraction palette (iridescent ctenophore cilia)
const GLSL_RAINBOW_CYAN = /* glsl */ `
vec3 ciliaryPrism(float phase) {
  // Rich electric cyan-biased spectral palette avoiding muddy browns
  vec3 a = vec3(0.18, 0.56, 0.72);
  vec3 b = vec3(0.45, 0.44, 0.38);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.58, 0.08, 0.32); // sweeps cyan -> aqua -> gold -> magenta -> violet -> blue
  vec3 rgb = a + b * cos(6.28318 * (c * phase + d));
  return clamp(rgb, 0.0, 1.0);
}
`;

export function createCurtainsAndCombJellies({ rng, trackCache, palettes }) {
  const group = new THREE.Group();
  group.name = 'biolum_curtains_and_combs';

  // --- 1) TOWERING LUMINOUS SIPHONOPHORE CURTAINS (42 monumental cathedral drapes) ---
  const curtainInstances = [];
  const ascentAnchors = [];

  // Hand-placed hero framing curtains flanking t=26.0, 29.5, 33.0 & climbing into spiral ascent
  const heroCurtains = [
    { s: 0.591, r: -34, w: 13, h: 66, uMid: 14, pal: 0 },
    { s: 0.600, r: 36,  w: 14, h: 74, uMid: 18, pal: 3 },
    { s: 0.608, r: -44, w: 16, h: 82, uMid: 20, pal: 1 },
    { s: 0.648, r: -36, w: 13, h: 72, uMid: 16, pal: 2 },
    { s: 0.659, r: 33,  w: 15, h: 78, uMid: 20, pal: 0 },
    { s: 0.668, r: -32, w: 12, h: 68, uMid: 15, pal: 3 },
    { s: 0.677, r: 40,  w: 16, h: 86, uMid: 22, pal: 1 },
    { s: 0.722, r: -34, w: 13, h: 74, uMid: 14, pal: 4 },
    { s: 0.733, r: 33,  w: 15, h: 82, uMid: 18, pal: 0 },
    { s: 0.742, r: -36, w: 14, h: 78, uMid: 16, pal: 1 },
    { s: 0.752, r: 35,  w: 16, h: 88, uMid: 18, pal: 3 },
    { s: 0.764, r: -32, w: 14, h: 82, uMid: 16, pal: 2 },
    { s: 0.774, r: 34,  w: 15, h: 84, uMid: 18, pal: 0 }
  ];

  const tryPushCurtain = (s, rRaw, uMid, width, height, pal, yawBias = 0) => {
    const fr = trackCache.sample(s);
    const [r, u] = enforceClearance(rRaw, uMid, Math.max(CLEAR_CURTAIN + 4.0, Math.abs(rRaw)));
    const pCenter = fr.pos.clone().addScaledVector(fr.right, r).addScaledVector(fr.up, u);
    const pTop = pCenter.clone().add(new THREE.Vector3(0, height * 0.5, 0));
    const pBot = pCenter.clone().add(new THREE.Vector3(0, -height * 0.5, 0));
    if (!trackCache.segmentClear(pBot, pTop, CLEAR_CURTAIN, s, 11)) return false;

    // Orient curtain angled gracefully toward the corridor nave like cathedral banners
    const baseYaw = Math.atan2(fr.tangent.x, fr.tangent.z);
    const inwardYaw = baseYaw + (r > 0 ? -0.58 : 0.58) + yawBias;
    curtainInstances.push({
      pos: pCenter,
      width,
      height,
      yaw: inwardYaw,
      tilt: range(rng, -0.09, 0.09),
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.55, 1.1),
      palette: pal
    });
    if (s > 0.735 && ascentAnchors.length === 0) ascentAnchors.push(pCenter.clone());
    return true;
  };

  for (const hc of heroCurtains) {
    tryPushCurtain(hc.s, hc.r, hc.uMid, hc.w, hc.h, palettes[hc.pal], range(rng, -0.22, 0.22));
  }

  // Procedural background/midground stained-glass curtain colonnade
  for (let i = 0; i < 42; i++) {
    const s = range(rng, S_CORE_START, S_ASCENT_END);
    const side = i % 2 === 0 ? -1 : 1;
    const r = side * range(rng, 22.0, 68.0);
    const h = range(rng, 38.0, 96.0);
    const w = range(rng, 6.5, 16.0);
    const uMid = range(rng, 6.0, 26.0);
    const pal = pickPalette(rng, [0.30, 0.22, 0.18, 0.20, 0.10]);
    tryPushCurtain(s, r, uMid, w, h, pal, range(rng, -0.45, 0.45));
  }

  const curtainGeo = buildSiphonophoreGeometry({ strands: 16, segs: 34, veilWidth: 1.0 });
  const cn = curtainInstances.length;
  const cCore = new Float32Array(cn * 3);
  const cRim = new Float32Array(cn * 3);
  const cAccent = new Float32Array(cn * 3);
  const cAnim = new Float32Array(cn * 2);
  for (let i = 0; i < cn; i++) {
    const c = curtainInstances[i];
    cCore[i * 3] = c.palette.core.r; cCore[i * 3 + 1] = c.palette.core.g; cCore[i * 3 + 2] = c.palette.core.b;
    cRim[i * 3] = c.palette.rim.r; cRim[i * 3 + 1] = c.palette.rim.g; cRim[i * 3 + 2] = c.palette.rim.b;
    cAccent[i * 3] = c.palette.accent.r; cAccent[i * 3 + 1] = c.palette.accent.g; cAccent[i * 3 + 2] = c.palette.accent.b;
    cAnim[i * 2] = c.phase; cAnim[i * 2 + 1] = c.speed;
  }
  curtainGeo.setAttribute('aCoreColor', new THREE.InstancedBufferAttribute(cCore, 3));
  curtainGeo.setAttribute('aRimColor', new THREE.InstancedBufferAttribute(cRim, 3));
  curtainGeo.setAttribute('aAccentColor', new THREE.InstancedBufferAttribute(cAccent, 3));
  curtainGeo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(cAnim, 2));

  const curtainMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0023 }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aUV2;
      attribute float aStrand;
      attribute vec3 aCoreColor;
      attribute vec3 aRimColor;
      attribute vec3 aAccentColor;
      attribute vec2 aAnim;

      uniform float uTime;

      varying vec2 vUV2;
      varying float vStrand;
      varying vec3 vCoreColor;
      varying vec3 vRimColor;
      varying vec3 vAccentColor;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec3 p = position;
        float ph = uTime * aAnim.y + aAnim.x;
        float drape = 0.2 + 0.8 * aUV2.y;
        // Billowing underwater ocean-current curtain wave (bounded so clearance stays safe)
        p.z += sin(p.y * 5.2 - ph * 1.15 + p.x * 3.8) * 0.10 * drape;
        p.x += cos(p.y * 4.1 - ph * 0.85 + max(0.0, aStrand) * 4.5) * 0.045 * drape;

        vec4 mvPos = instanceMatrix * vec4(p, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec3 nWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;

        vUV2 = aUV2;
        vStrand = aStrand;
        vCoreColor = aCoreColor;
        vRimColor = aRimColor;
        vAccentColor = aAccentColor;
        vNormalW = nWorld;
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vPhase = ph;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;

      varying vec2 vUV2;
      varying float vStrand;
      varying vec3 vCoreColor;
      varying vec3 vRimColor;
      varying vec3 vAccentColor;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vDist;

      ${GLSL_FOG_NOISE}
      ${GLSL_RAINBOW_CYAN}

      void main() {
        float u = vUV2.x;
        float v = vUV2.y;
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 1.7);
        float edgeFade = smoothstep(0.0, 0.18, v) * (1.0 - smoothstep(0.70, 1.0, v));
        float camFade = smoothstep(10.0, 26.0, vDist);

        vec3 col;
        float alpha;

        if (vStrand < -0.5) {
          // Gossamer translucent silk cathedral curtain sheet behind filaments
          float sideFade = smoothstep(0.0, 0.18, u) * smoothstep(1.0, 0.82, u);
          float folds = 0.5 + 0.5 * sin(u * 32.0 + sin(v * 6.0 - vPhase) * 1.6);
          float wavePulse = pow(0.5 + 0.5 * sin(v * 12.0 - vPhase * 2.0 + u * 5.0), 3.0);
          vec3 prism = ciliaryPrism(v * 1.15 - uTime * 0.18 + u * 0.35);
          col = mix(vRimColor * 0.36, vCoreColor * 0.58, folds * 0.55 + wavePulse * 0.45);
          col = mix(col, prism * 0.50, 0.28 * (0.4 + 0.6 * wavePulse));
          col *= (0.22 + 0.32 * fresnel + 0.38 * wavePulse) * sideFade * edgeFade;
          alpha = clamp((0.14 + 0.26 * wavePulse + 0.16 * folds) * sideFade * edgeFade, 0.0, 0.62);
        } else {
          // Luminous colonial siphonophore zooid strand with soft peristaltic beads
          float core = pow(1.0 - abs(u * 2.0 - 1.0), 1.4);
          float waveDown = pow(0.5 + 0.5 * sin(v * 14.0 - vPhase * 2.3 + vStrand * 11.0), 4.0);
          float beads = pow(0.5 + 0.5 * sin(v * 68.0 - vPhase * 3.6 + vStrand * 29.0), 9.0);
          float nectophoreGlow = smoothstep(0.28, 0.04, v) * 0.52;
          vec3 strandTint = mix(vCoreColor, vAccentColor, clamp(beads * 0.55 + waveDown * 0.28 + nectophoreGlow * 0.3, 0.0, 1.0));
          // Iridescent rainbow-cyan shimmer gliding down the colonial curtain
          strandTint = mix(strandTint, ciliaryPrism(v * 1.35 + vStrand * 0.45 - uTime * 0.24), 0.32 * waveDown);
          float intensity = (0.28 + 0.65 * waveDown + 0.85 * beads + nectophoreGlow) * core * edgeFade;
          col = strandTint * intensity * 0.72;
          alpha = clamp(intensity, 0.0, 0.92);
        }

        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        alpha *= camFade;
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

  const curtainMesh = new THREE.InstancedMesh(curtainGeo, curtainMat, cn);
  curtainMesh.name = 'siphonophore_curtains';
  curtainMesh.frustumCulled = false;
  curtainMesh.renderOrder = 2;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < cn; i++) {
    const c = curtainInstances[i];
    dummy.position.copy(c.pos);
    dummy.rotation.set(c.tilt, c.yaw, c.tilt * 0.5);
    dummy.scale.set(c.width, c.height, c.width * 0.85);
    dummy.updateMatrix();
    curtainMesh.setMatrixAt(i, dummy.matrix);
  }
  curtainMesh.instanceMatrix.needsUpdate = true;
  group.add(curtainMesh);

  // --- 2) GIANT FLOWING COMB-JELLY RIBBONS (Venus' Girdle / Cestum veneris, 30 sweeping ribbons) ---
  const ribbonInstances = [];
  for (let i = 0; i < 30; i++) {
    const s = S_CORE_START + (S_ASCENT_END - S_CORE_START) * (i / 29) + range(rng, -0.005, 0.005);
    const sc = Math.max(S_CORE_START - 0.004, Math.min(S_ASCENT_END, s));
    const fr = trackCache.sample(sc);
    const side = i % 2 === 0 ? -1 : 1;
    const len = range(rng, 16.0, 34.0);
    const rRaw = side * range(rng, 16.5, 42.0);
    const uRaw = range(rng, -6.0, 30.0);
    const [r, u] = enforceClearance(rRaw, uRaw, CLEAR_CURTAIN + 1.5);
    const center = fr.pos.clone().addScaledVector(fr.right, r).addScaledVector(fr.up, u);
    if (trackCache.minDistToTrack(center, sc) < CLEAR_CURTAIN) continue;

    // Align ribbon gracefully sweeping diagonally across & arching over the corridor for dramatic broadside reads
    const sideDir = fr.right.clone().multiplyScalar(side);
    const axis = fr.tangent.clone().multiplyScalar(0.55)
      .addScaledVector(sideDir, -0.78)
      .addScaledVector(fr.up, range(rng, -0.18, 0.42))
      .normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      axis
    );
    const roll = new THREE.Quaternion().setFromAxisAngle(axis, range(rng, -0.5, 0.5));
    q.premultiply(roll);

    ribbonInstances.push({
      pos: center,
      quat: q,
      length: len,
      height: len * range(rng, 0.52, 0.72),
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.95, 1.85),
      palShift: rng()
    });
  }

  const ribbonGeo = buildCombRibbonGeometry({ lenSegs: 68, hSegs: 8 });
  const rn = ribbonInstances.length;
  const rAnim = new Float32Array(rn * 3);
  for (let i = 0; i < rn; i++) {
    rAnim[i * 3] = ribbonInstances[i].phase;
    rAnim[i * 3 + 1] = ribbonInstances[i].speed;
    rAnim[i * 3 + 2] = ribbonInstances[i].palShift;
  }
  ribbonGeo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(rAnim, 3));

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0022 }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aUV2;
      attribute vec3 aAnim;

      uniform float uTime;

      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vShift;
      varying float vDist;

      void main() {
        vec3 p = position;
        float ph = uTime * aAnim.y + aAnim.x;
        // Serpentine swimming ribbon undulation along length
        float env = sin(aUV2.x * 3.14159);
        p.z += sin(aUV2.x * 11.0 - ph * 1.9) * 0.065 * env;
        p.y += cos(aUV2.x * 8.5 - ph * 1.4) * 0.032 * env;

        vec4 mvPos = instanceMatrix * vec4(p, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec3 nWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;

        vUV2 = aUV2;
        vNormalW = nWorld;
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vPhase = ph;
        vShift = aAnim.z;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;

      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vShift;
      varying float vDist;

      ${GLSL_FOG_NOISE}
      ${GLSL_RAINBOW_CYAN}

      void main() {
        float u = vUV2.x;
        float v = vUV2.y;
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 1.9);
        float tipFade = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.93, u);

        // Two blazing ciliary comb rows running along top & bottom edges of the ribbon
        float edgeDist = min(v, 1.0 - v);
        float combEdge = exp(-pow(edgeDist / 0.10, 2.0));
        // Microscopic iridescent paddle teeth rippling rapidly down both edges
        float ciliaTeeth = 0.55 + 0.45 * sin(u * 120.0 - uTime * 9.0 + vPhase * 2.0);
        // Smooth traveling rainbow-cyan diffraction wave
        float prismWave = u * 2.2 - uTime * 0.42 + vShift;
        vec3 prism = ciliaryPrism(prismWave);
        vec3 cyanCore = vec3(0.02, 0.88, 1.0);

        float spine = exp(-pow((v - 0.5) / 0.08, 2.0)) * 0.35;
        vec3 bodyCol = mix(cyanCore * 0.18, prism * 0.72, 0.55 + 0.45 * fresnel);
        vec3 edgeCol = mix(cyanCore * 0.85, prism * 1.18, 0.78) * combEdge * (0.68 + 0.78 * ciliaTeeth);
        vec3 col = (bodyCol * (0.24 + 0.58 * fresnel) + edgeCol * 0.95 + cyanCore * spine) * tipFade;
        float alpha = clamp((0.18 + 0.40 * fresnel + combEdge * 0.78 + spine * 0.32) * tipFade, 0.0, 0.92);

        float camFade = smoothstep(8.0, 20.0, vDist);
        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        alpha *= camFade;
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

  const ribbonMesh = new THREE.InstancedMesh(ribbonGeo, ribbonMat, rn);
  ribbonMesh.name = 'comb_jelly_ribbons';
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 3;

  for (let i = 0; i < rn; i++) {
    const rb = ribbonInstances[i];
    dummy.position.copy(rb.pos);
    dummy.quaternion.copy(rb.quat);
    dummy.scale.set(rb.length, rb.height, rb.height * 0.55);
    dummy.updateMatrix();
    ribbonMesh.setMatrixAt(i, dummy.matrix);
  }
  ribbonMesh.instanceMatrix.needsUpdate = true;
  group.add(ribbonMesh);

  // --- 3) IRIDESCENT OVAL/LOBED COMB JELLIES (82 hovering ctenophores with 8 rainbow ciliary rows) ---
  const ctenoInstances = [];
  for (let i = 0; i < 82; i++) {
    const s = range(rng, S_CORE_START, S_ASCENT_END);
    const angle = rng() * Math.PI * 2;
    const rad = range(rng, 14.5, 44.0);
    let r = Math.cos(angle) * rad;
    let u = Math.sin(angle) * rad * 0.72 + 8.0;
    if (u < -15.0) u = -15.0 + rng() * 14.0;
    const [rc, uc] = enforceClearance(r, u, CLEAR_HERO + 0.6);
    const pos = trackCache.point(s, rc, uc);
    if (trackCache.minDistToTrack(pos, s) < CLEAR_HERO) continue;
    ctenoInstances.push({
      pos,
      scale: range(rng, 0.85, 2.5),
      rx: range(rng, -0.5, 0.5),
      ry: range(rng, 0, Math.PI * 2),
      rz: range(rng, -0.5, 0.5),
      phase: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.9, 1.8),
      shift: rng()
    });
  }

  const ctenoGeo = buildCtenophoreGeometry({ radialSegs: 32, heightSegs: 20 });
  const ctn = ctenoInstances.length;
  const ctAnim = new Float32Array(ctn * 3);
  for (let i = 0; i < ctn; i++) {
    ctAnim[i * 3] = ctenoInstances[i].phase;
    ctAnim[i * 3 + 1] = ctenoInstances[i].speed;
    ctAnim[i * 3 + 2] = ctenoInstances[i].shift;
  }
  ctenoGeo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(ctAnim, 3));

  const ctenoMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: 0.0023 }
    },
    vertexShader: /* glsl */ `
      attribute vec2 aUV2;
      attribute vec3 aAnim;

      uniform float uTime;

      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vShift;
      varying float vDist;

      void main() {
        vec3 p = position;
        float ph = uTime * aAnim.y + aAnim.x;
        // Subtle glassy breathing pulse
        float b = 1.0 + 0.06 * sin(ph * 1.4 - aUV2.y * 3.0);
        p.xz *= b;

        vec4 mvPos = instanceMatrix * vec4(p, 1.0);
        vec4 worldPos = modelMatrix * mvPos;
        vec3 nWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 viewPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * viewPos;

        vUV2 = aUV2;
        vNormalW = nWorld;
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vPhase = ph;
        vShift = aAnim.z;
        vDist = length(viewPos.xyz);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFogDensity;

      varying vec2 vUV2;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vPhase;
      varying float vShift;
      varying float vDist;

      ${GLSL_FOG_NOISE}
      ${GLSL_RAINBOW_CYAN}

      void main() {
        float u = vUV2.x;
        float v = vUV2.y;
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 2.2);

        // 8 crisp longitudinal ciliary comb rows radiating pole-to-pole
        float combRow = pow(0.5 + 0.5 * cos(u * 6.2831853 * 8.0), 22.0);
        float rowMask = smoothstep(0.08, 0.22, v) * smoothstep(0.96, 0.78, v);
        float ciliaRipple = 0.5 + 0.5 * sin(v * 72.0 - uTime * 8.2 + vPhase * 1.5);
        vec3 prism = ciliaryPrism(v * 1.9 - uTime * 0.45 + vShift + u * 0.25);

        vec3 glassTint = vec3(0.03, 0.36, 0.72) * (0.22 + 0.68 * fresnel);
        vec3 combGlow = prism * combRow * rowMask * (0.65 + 1.05 * ciliaRipple) * 0.95;
        vec3 col = glassTint + combGlow;
        float alpha = clamp(0.12 + 0.38 * fresnel + combRow * rowMask * 0.82, 0.0, 0.92);

        float camFade = smoothstep(3.5, 10.0, vDist);
        col = biolumToneFade(col, vDist, uFogDensity, true) * camFade;
        alpha *= camFade;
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

  const ctenoMesh = new THREE.InstancedMesh(ctenoGeo, ctenoMat, ctn);
  ctenoMesh.name = 'iridescent_ctenophores';
  ctenoMesh.frustumCulled = false;
  ctenoMesh.renderOrder = 3;

  for (let i = 0; i < ctn; i++) {
    const c = ctenoInstances[i];
    dummy.position.copy(c.pos);
    dummy.rotation.set(c.rx, c.ry, c.rz);
    dummy.scale.setScalar(c.scale);
    dummy.updateMatrix();
    ctenoMesh.setMatrixAt(i, dummy.matrix);
  }
  ctenoMesh.instanceMatrix.needsUpdate = true;
  group.add(ctenoMesh);

  const ascentAnchor = new THREE.Object3D();
  ascentAnchor.name = 'biolumAscentCurtain';
  if (ascentAnchors[0]) ascentAnchor.position.copy(ascentAnchors[0]);

  const update = (t) => {
    curtainMat.uniforms.uTime.value = t;
    ribbonMat.uniforms.uTime.value = t;
    ctenoMat.uniforms.uTime.value = t;
    // Ultra-gentle buoyant breathing
    ribbonMesh.position.y = Math.sin(t * 0.31 + 0.7) * 0.55;
    ctenoMesh.position.y = Math.cos(t * 0.42 + 1.5) * 0.45;
  };

  return {
    group,
    update,
    ascentAnchor,
    counts: {
      curtains: cn,
      ribbons: rn,
      ctenophores: ctn
    }
  };
}
