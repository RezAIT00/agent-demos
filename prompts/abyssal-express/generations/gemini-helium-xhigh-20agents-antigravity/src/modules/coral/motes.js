import * as THREE from 'three';
import { CORAL_S_START, CORAL_S_END } from './terrain.js';

export function buildMotes({ terrain, rng }) {
  const group = new THREE.Group();
  group.name = 'coral_motes_bubbles';
  const { cache, sampleTerrain } = terrain;

  // 1. Sunlit drifting reef plankton / caustic-lit sediment motes (2,400 points)
  const moteCount = 2400;
  const mPos = new Float32Array(moteCount * 3);
  const mSeed = new Float32Array(moteCount * 3); // x: phase, y: size, z: speed
  const mCol = new Float32Array(moteCount * 3);

  const p = new THREE.Vector3();
  const rVec = new THREE.Vector3();
  const uVec = new THREE.Vector3();
  const cTmp = new THREE.Color();

  for (let i = 0; i < moteCount; i++) {
    const s = CORAL_S_START + 0.01 + rng() * (CORAL_S_END - CORAL_S_START - 0.012);
    cache.interp(s, p, rVec, uVec);
    // Spread across the whole canyon air/water volume while keeping outside tunnel tube (|ru| >= 8.5 m)
    const ang = rng() * Math.PI * 2;
    const rad = 8.8 + Math.pow(rng(), 0.72) * 44.0;
    const rOff = Math.cos(ang) * rad;
    const uOff = Math.sin(ang) * rad * 0.72 + 2.0;
    const wp = p.clone().addScaledVector(rVec, rOff).addScaledVector(uVec, uOff);
    if (wp.y > -2.5) wp.y = -2.5 - rng() * 14.0;

    mPos[i * 3] = wp.x;
    mPos[i * 3 + 1] = wp.y;
    mPos[i * 3 + 2] = wp.z;

    mSeed[i * 3] = rng() * Math.PI * 2;
    mSeed[i * 3 + 1] = 2.0 + rng() * 4.8; // screen px scale reference
    mSeed[i * 3 + 2] = 0.25 + rng() * 0.75;

    // Warm sunlit gold-aqua sparkles near surface, turquoise-cyan deeper
    const shallow = Math.max(0, Math.min(1, (-wp.y - 20) / 80));
    if (rng() < 0.28) cTmp.setRGB(0.95, 0.92, 0.68); // warm golden plankton
    else cTmp.setRGB(0.45 + 0.22 * (1 - shallow), 0.96, 0.98);
    mCol[i * 3] = cTmp.r;
    mCol[i * 3 + 1] = cTmp.g;
    mCol[i * 3 + 2] = cTmp.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(mCol, 3));

  const uniforms = { uTime: { value: 0 } };
  const moteMat = new THREE.ShaderMaterial({
    uniforms,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = color;
        vec3 p = position;
        float ph = aSeed.x + uTime * aSeed.z;
        p.x += sin(ph * 0.8) * 1.15;
        p.y += cos(ph * 0.55) * 0.75 + sin(uTime * 0.2 + aSeed.x) * 0.5;
        p.z += cos(ph * 0.7) * 1.15;
        if (p.y > -2.0) p.y = -2.0;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(6.0, -mv.z);
        float depthFade = exp(-max(0.0, -p.y) * 0.011);
        vAlpha = smoothstep(260.0, 28.0, dist) * smoothstep(4.0, 14.0, dist) * (0.30 + 0.42 * depthFade);
        float twinkle = 0.72 + 0.28 * sin(uTime * 2.4 + aSeed.x * 5.0);
        vAlpha *= twinkle;
        gl_PointSize = clamp(aSeed.y * (115.0 / dist), 1.0, 8.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.2);
        gl_FragColor = vec4(vColor * glow, glow * vAlpha);
      }
    `
  });

  const motes = new THREE.Points(moteGeo, moteMat);
  motes.name = 'coral_sunlit_motes';
  motes.frustumCulled = false;
  group.add(motes);

  // 2. Delicate rising micro-bubble curtains from 12 sandy reef margins (strictly |r| >= 18 m)
  const colCount = 12;
  const perCol = 42;
  const bTotal = colCount * perCol;
  const bBase = new Float32Array(bTotal * 3);
  const bMeta = new Float32Array(bTotal * 3); // x: heightMax, y: phase, z: speed

  let bi = 0;
  for (let c = 0; c < colCount; c++) {
    const s = 0.018 + (c / (colCount - 1)) * 0.175;
    const side = c % 2 === 0 ? -1 : 1;
    const r = side * (18.8 + rng() * 9.5);
    const sample = sampleTerrain(s, r);
    const maxRise = Math.min(28.0, Math.max(8.0, -3.2 - sample.pos.y));
    for (let k = 0; k < perCol; k++) {
      bBase[bi * 3] = sample.pos.x + (rng() - 0.5) * 1.4;
      bBase[bi * 3 + 1] = sample.pos.y + 0.4;
      bBase[bi * 3 + 2] = sample.pos.z + (rng() - 0.5) * 1.4;
      bMeta[bi * 3] = maxRise;
      bMeta[bi * 3 + 1] = rng();
      bMeta[bi * 3 + 2] = 0.16 + rng() * 0.12;
      bi++;
    }
  }

  const bubGeo = new THREE.BufferGeometry();
  bubGeo.setAttribute('position', new THREE.BufferAttribute(bBase, 3));
  bubGeo.setAttribute('aMeta', new THREE.BufferAttribute(bMeta, 3));
  const bubMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aMeta;
      varying float vAlpha;
      void main() {
        float life = fract(aMeta.y + uTime * aMeta.z);
        vec3 p = position;
        p.y += life * aMeta.x;
        p.x += sin(life * 9.0 + aMeta.y * 18.0 + uTime * 1.5) * (0.35 + life * 1.15);
        p.z += cos(life * 7.5 + aMeta.y * 14.0 + uTime * 1.2) * (0.35 + life * 1.15);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(6.0, -mv.z);
        vAlpha = sin(life * 3.14159) * smoothstep(280.0, 22.0, dist) * 0.58;
        gl_PointSize = clamp((3.2 + life * 3.8) * (105.0 / dist), 1.4, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        if (d > 1.0) discard;
        // Crisp glassy bubble ring + bright upper sunlit specular highlight
        float ring = smoothstep(0.55, 0.88, d) * (1.0 - smoothstep(0.88, 1.0, d));
        float spec = exp(-length(q - vec2(-0.18, -0.20)) * 7.5);
        float fill = (1.0 - d) * 0.22;
        float lum = clamp(ring * 0.9 + spec * 1.2 + fill, 0.0, 1.0);
        gl_FragColor = vec4(vec3(0.75, 0.97, 1.0) * lum, lum * vAlpha);
      }
    `
  });

  const bubbles = new THREE.Points(bubGeo, bubMat);
  bubbles.name = 'coral_rising_bubbles';
  bubbles.frustumCulled = false;
  group.add(bubbles);

  return {
    group,
    update(t) {
      uniforms.uTime.value = t;
    },
    stats: {
      motes: moteCount,
      bubbles: bTotal
    }
  };
}
