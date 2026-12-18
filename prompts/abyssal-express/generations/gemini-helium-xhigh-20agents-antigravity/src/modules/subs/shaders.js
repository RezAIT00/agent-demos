import * as THREE from 'three';

// Volumetric underwater spotlight cone with smooth Fresnel edge falloff,
// longitudinal inverse-distance attenuation, and drifting marine-snow shafts.
export function createVolumetricConeMaterial({
  color = 0xcceeff,
  coreColor = 0xffffff,
  opacity = 0.24,
  power = 2.4,
  noiseStrength = 0.34,
  length = 48.0
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uCoreColor: { value: new THREE.Color(coreColor) },
      uOpacity: { value: opacity },
      uPower: { value: power },
      uNoise: { value: noiseStrength },
      uLength: { value: length }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      uniform float uOpacity;
      uniform float uPower;
      uniform float uNoise;
      uniform float uLength;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Cylinder geometry aligned along +Z: vUv.y = 1 at apex (lens), 0 at far end
        // We construct cone geometry so local z goes 0 -> uLength; use vUv.y mapped from apex=0 to far=1
        float d = clamp(vUv.y, 0.0, 1.0);

        // Soft volumetric edge falloff: bright center ray, zero hard silhouette edge
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float edge = pow(ndv, uPower);

        // Strong near-lens core, smooth attenuation along distance, soft cap fade
        float nearFade = smoothstep(0.0, 0.03, d);
        float distFade = pow(1.0 - d, 1.38);
        float farFade = smoothstep(1.0, 0.68, d);

        // Drifting marine snow particulates & subtle water scatter turbulence
        vec2 np1 = vec2(vUv.x * 11.0 + uTime * 0.14, d * 6.5 - uTime * 0.32);
        vec2 np2 = vec2(vUv.x * 23.0 - uTime * 0.09, d * 13.0 + uTime * 0.21);
        float n = 0.6 * noise(np1) + 0.4 * noise(np2);
        float dust = mix(1.0, 0.62 + n * 0.88, uNoise);

        // Subtle axial streaks inside beam
        float streak = 0.86 + 0.14 * sin(vUv.x * 25.1327 + uTime * 0.6);

        float alpha = uOpacity * edge * nearFade * distFade * farFade * dust * streak;
        // Hot lens core transitioning to crisp underwater shaft color
        vec3 col = mix(uColor, uCoreColor, exp(-d * 5.0) * 0.72 + pow(ndv, 6.0) * 0.24);

        gl_FragColor = vec4(col * alpha * 1.42, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

// Helper: creates a conical spotlight mesh starting at (0,0,0) widening along +Z
// with UV.y === 0 at the apex (lens) and UV.y === 1 at the far end.
export function buildSpotlightConeMesh({
  topRadius = 0.22,
  bottomRadius = 9.0,
  length = 48.0,
  radialSegments = 28,
  material
}) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, radialSegments, 1, true);
  // Default CylinderGeometry: top at +length/2 (uv.y=1), bottom at -length/2 (uv.y=0)
  // Rotate so top (apex, small radius) sits at z=0 and bottom (wide end) sits at z=+length
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  // Flip uv.y so 0 is at apex (z=0) and 1 is at far end (z=length)
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, 1.0 - uv.getY(i));
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}

// Glowing armored umbilical cable tether with traveling amber/cyan data pulses
export function createTetherMaterial({
  baseColor = 0x161c22,
  pulseColor = 0x38f2ff,
  secondaryColor = 0xffa822,
  speed = 1.8,
  phase = 0.0
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uPulseColor: { value: new THREE.Color(pulseColor) },
      uSecondaryColor: { value: new THREE.Color(secondaryColor) },
      uSpeed: { value: speed },
      uPhase: { value: phase }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uPulseColor;
      uniform vec3 uSecondaryColor;
      uniform float uSpeed;
      uniform float uPhase;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        // Armored cable ribbing
        float rib = 0.8 + 0.2 * sin(vUv.x * 160.0);
        vec3 col = uBaseColor * rib * (0.65 + 0.55 * ndv);

        // Helical fiber-optic guide stripes running down the tether
        float helixA = sin(vUv.y * 12.56637 + vUv.x * 48.0);
        float helixB = sin(vUv.y * 12.56637 - vUv.x * 48.0 + 3.14159);
        float stripeA = smoothstep(0.68, 0.96, helixA);
        float stripeB = smoothstep(0.74, 0.97, helixB);

        // Traveling energy pulses (bidirectional)
        float p1 = pow(0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * uSpeed + uPhase), 8.0);
        float p2 = pow(0.5 + 0.5 * sin(vUv.x * 10.0 + uTime * uSpeed * 0.65 + uPhase * 2.1), 10.0);
        float glow = 0.48 + 2.6 * p1;
        float glow2 = 0.32 + 2.1 * p2;

        col += uPulseColor * (stripeA * glow + p1 * 0.65);
        col += uSecondaryColor * (stripeB * glow2 + p2 * 0.48);

        // Subtle rim sheen underwater
        col += mix(uPulseColor, uSecondaryColor, 0.5) * pow(1.0 - ndv, 3.0) * 0.34;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// Pure-function GPU-driven bubble stream trailing backward from propeller shrouds
// Zero frame-to-frame accumulated state; deterministic function of uTime.
export function createBubbleStream(bubbleTexture, rand, {
  count = 96,
  spread = 0.72,
  length = 18.0,
  riseHeight = 5.2,
  minSize = 18.0,
  maxSize = 54.0,
  speed = 0.65,
  color = 0xbef0ff
} = {}) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3); // x: phase, y: radial angle, z: size/radius mix
  const randExtra = new Float32Array(count * 2); // x: speed jitter, y: radial jitter

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = 0;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = 0;
    seeds[i * 3 + 0] = rand();
    seeds[i * 3 + 1] = rand() * Math.PI * 2.0;
    seeds[i * 3 + 2] = rand();
    randExtra[i * 2 + 0] = 0.75 + rand() * 0.55;
    randExtra[i * 2 + 1] = 0.25 + rand() * 0.9;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute('aExtra', new THREE.BufferAttribute(randExtra, 2));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTex: { value: bubbleTexture },
      uColor: { value: new THREE.Color(color) },
      uSpread: { value: spread },
      uLength: { value: length },
      uRise: { value: riseHeight },
      uMinSize: { value: minSize },
      uMaxSize: { value: maxSize },
      uSpeed: { value: speed },
      uScale: { value: 460.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpread;
      uniform float uLength;
      uniform float uRise;
      uniform float uMinSize;
      uniform float uMaxSize;
      uniform float uSpeed;
      uniform float uScale;

      attribute vec3 aSeed;
      attribute vec2 aExtra;

      varying float vLife;
      varying float vShimmer;

      void main() {
        float life = fract(aSeed.x + uTime * uSpeed * aExtra.x);
        vLife = life;

        // Swirl outward behind propeller (-Z in local sub frame) and drift upward (+Y)
        float angle = aSeed.y + life * 7.5 + sin(uTime * 3.0 + aSeed.x * 12.0) * 0.4;
        float r = uSpread * aExtra.y * (0.35 + life * 2.4);

        vec3 p = vec3(
          cos(angle) * r + sin(uTime * 2.6 + aSeed.x * 20.0 + life * 6.0) * 0.22 * life,
          sin(angle) * r + uRise * pow(life, 1.45),
          -uLength * life
        );

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float sizePx = mix(uMinSize, uMaxSize, aSeed.z) * (0.48 + life * 0.55);
        gl_PointSize = clamp(sizePx * (uScale / max(4.0, -mvPosition.z)) * 0.024, 1.2, 12.5);
        vShimmer = 0.72 + 0.28 * sin(uTime * 7.0 + aSeed.x * 31.4);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform vec3 uColor;
      varying float vLife;
      varying float vShimmer;

      void main() {
        vec4 tex = texture2D(uTex, gl_PointCoord);
        float fadeIn = smoothstep(0.0, 0.06, vLife);
        float fadeOut = smoothstep(1.0, 0.22, vLife);
        float alpha = tex.a * fadeIn * fadeOut * 0.52 * vShimmer;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(uColor * tex.rgb * 1.2, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 10;
  return { points: pts, material: mat };
}

// Dual sweeping amber fan blades for rotating warning beacons
export function createBeaconFanMaterial(color = 0xffa618, opacity = 0.36) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float d = clamp(vUv.y, 0.0, 1.0);
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float a = uOpacity * pow(1.0 - d, 1.9) * smoothstep(0.0, 0.08, d) * pow(ndv, 1.35);
        gl_FragColor = vec4(uColor * a * 2.2, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}
