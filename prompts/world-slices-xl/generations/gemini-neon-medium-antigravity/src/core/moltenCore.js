import * as THREE from 'three';
import { createPRNG } from './prng.js';

const CORE_CENTER_Y = -180;
const CORE_RADIUS = 52;
const EMBER_COUNT = 600;

let _coreGroup = null;
let _coreMat = null;
let _shimmerMatA = null;
let _shimmerMatB = null;
let _crustMesh = null;
let _crustData = [];
let _emberMesh = null;
let _emberData = [];
let _topLight = null;
let _bottomLight = null;
let _rimLight = null;

const _dummy = new THREE.Object3D();

function createCoreSphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vObjPos;
      varying vec3 vNormalW;
      varying vec3 vViewPos;

      float h31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float n3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x),
              mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x),
              mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 dir = normalize(position);
        float pulse = n3(dir * 3.5 + vec3(0.0, uTime * 0.16, uTime * 0.08));
        vec3 displaced = position + dir * (pulse - 0.5) * 2.2;
        vObjPos = displaced;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vObjPos;
      varying vec3 vNormalW;
      varying vec3 vViewPos;

      vec3 hash33(vec3 p) {
        p = vec3(
          dot(p, vec3(127.1, 311.7, 74.7)),
          dot(p, vec3(269.5, 183.3, 246.1)),
          dot(p, vec3(113.5, 271.9, 124.6))
        );
        return fract(sin(p) * 43758.5453123);
      }

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * noise3(p);
          p *= 2.06;
          a *= 0.5;
        }
        return s;
      }

      float voronoiEdge(vec3 p) {
        vec3 n = floor(p);
        vec3 f = fract(p);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int k = -1; k <= 1; k++) {
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec3 g = vec3(float(i), float(j), float(k));
              vec3 o = hash33(n + g);
              vec3 r = g + o - f;
              float d = dot(r, r);
              if (d < d1) {
                d2 = d1;
                d1 = d;
              } else if (d < d2) {
                d2 = d;
              }
            }
          }
        }
        return sqrt(d2) - sqrt(d1);
      }

      void main() {
        vec3 dir = normalize(vObjPos);
        // Slow convective swirl (pure f(t))
        float angle = uTime * 0.06;
        float c = cos(angle);
        float s = sin(angle);
        vec3 rotDir = vec3(dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c);

        vec3 warp = vec3(
          fbm3(rotDir * 3.2 + vec3(0.0, uTime * 0.09, 0.0)),
          fbm3(rotDir * 3.2 + vec3(5.2, -uTime * 0.07, 1.3)),
          fbm3(rotDir * 3.2 + vec3(2.1, uTime * 0.08, 4.7))
        );

        float cells = voronoiEdge(rotDir * 4.4 + (warp - 0.5) * 1.45);
        float fineCells = voronoiEdge(rotDir * 9.5 + (warp - 0.5) * 0.9);
        float conv = fbm3(rotDir * 5.0 - vec3(0.0, uTime * 0.14, 0.0));

        // White-hot 3000K plasma cracks -> orange-red cooling crust
        float crack = 1.0 - smoothstep(0.02, 0.24, cells);
        float microCrack = (1.0 - smoothstep(0.015, 0.14, fineCells)) * 0.55;
        float heat = clamp(max(crack, microCrack) * 0.92 + conv * 0.38, 0.0, 1.35);

        vec3 darkCrust = vec3(0.08, 0.02, 0.015);
        vec3 deepRed = vec3(0.95, 0.16, 0.02);
        vec3 moltenOrange = vec3(2.1, 0.72, 0.12);
        vec3 whiteHot = vec3(3.4, 2.75, 1.65);

        vec3 col = mix(darkCrust, deepRed, smoothstep(0.18, 0.45, heat));
        col = mix(col, moltenOrange, smoothstep(0.42, 0.78, heat));
        col = mix(col, whiteHot, smoothstep(0.76, 1.12, heat));

        // Subtle limb plasma corona
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 2.5);
        col += vec3(1.5, 0.48, 0.08) * fresnel * 0.65;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createHeatShimmerMaterial(speedScale = 1.0, opacityScale = 0.18) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: speedScale },
      uOpacity: { value: opacityScale },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float waveA = sin(pos.y * 0.08 - uTime * 2.4 * uSpeed + pos.x * 0.12);
        float waveB = cos(pos.y * 0.13 - uTime * 1.7 * uSpeed + pos.z * 0.14);
        vec2 radial = normalize(pos.xz + vec2(1e-5));
        pos.xz += radial * (waveA * 2.4 + waveB * 1.6);

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      float sHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 19.19);
        return fract(p.x * p.y);
      }

      float sNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x),
          mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 10.0, vUv.y * 4.5 - uTime * 0.45 * uSpeed);
        float n1 = sNoise(flowUv);
        float n2 = sNoise(flowUv * 2.3 + vec2(uTime * 0.15, -uTime * 0.35));
        float streaks = smoothstep(0.35, 0.85, n1 * 0.6 + n2 * 0.4);

        // Fade cleanly at bottom & top of [-250, +120] shaft
        float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edge = pow(abs(dot(normalize(vNormalW), viewDir)), 0.7);

        vec3 col = mix(vec3(1.1, 0.38, 0.08), vec3(1.5, 0.82, 0.35), streaks);
        float alpha = streaks * vFade * edge * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function initMoltenCore(scene) {
  if (_coreGroup) return _coreGroup;

  const rng = createPRNG(90210);
  _coreGroup = new THREE.Group();
  _coreGroup.name = 'molten_core_group';
  scene.add(_coreGroup);

  // 1) Central glowing molten sphere at (0, -180, 0)
  const coreGeom = new THREE.SphereGeometry(CORE_RADIUS, 64, 48);
  _coreMat = createCoreSphereMaterial();
  const coreMesh = new THREE.Mesh(coreGeom, _coreMat);
  coreMesh.position.set(0, CORE_CENTER_Y, 0);
  coreMesh.name = 'molten_core_sphere';
  _coreGroup.add(coreMesh);

  // 2) Floating fractured tectonic crust plates orbiting slowly on the core surface
  const plateCount = 20;
  const plateGeom = new THREE.DodecahedronGeometry(1.0, 1);
  plateGeom.scale(1.0, 0.24, 0.82);
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x1c1412,
    emissive: new THREE.Color(0x882205),
    emissiveIntensity: 0.45,
    roughness: 0.9,
    metalness: 0.15,
  });
  _crustMesh = new THREE.InstancedMesh(plateGeom, plateMat, plateCount);
  _crustMesh.name = 'molten_core_crust_plates';
  _crustData = [];

  for (let i = 0; i < plateCount; i++) {
    const theta0 = rng() * Math.PI * 2;
    const phi0 = (rng() - 0.5) * Math.PI * 0.78;
    const radius = CORE_RADIUS + 0.8 + rng() * 3.2;
    const scale = 7.0 + rng() * 8.5;
    const orbitSpeed = (rng() > 0.5 ? 1 : -1) * (0.03 + rng() * 0.05);
    const bobPhase = rng() * Math.PI * 2;
    const spin = rng() * Math.PI * 2;
    _crustData.push({ theta0, phi0, radius, scale, orbitSpeed, bobPhase, spin });
  }
  _coreGroup.add(_crustMesh);

  // 3) Rising heat-shimmer cylinder shells spanning y = -250 .. +120 m (height 370 m, center y = -65)
  const shimmerHeight = 370;
  const shimmerCenterY = -65;

  const cylGeomA = new THREE.CylinderGeometry(48, 56, shimmerHeight, 48, 24, true);
  _shimmerMatA = createHeatShimmerMaterial(1.0, 0.16);
  const shimmerMeshA = new THREE.Mesh(cylGeomA, _shimmerMatA);
  shimmerMeshA.position.set(0, shimmerCenterY, 0);
  shimmerMeshA.name = 'molten_core_shimmer_inner';
  _coreGroup.add(shimmerMeshA);

  const cylGeomB = new THREE.CylinderGeometry(64, 74, shimmerHeight, 48, 24, true);
  _shimmerMatB = createHeatShimmerMaterial(0.74, 0.11);
  const shimmerMeshB = new THREE.Mesh(cylGeomB, _shimmerMatB);
  shimmerMeshB.position.set(0, shimmerCenterY, 0);
  shimmerMeshB.name = 'molten_core_shimmer_outer';
  _coreGroup.add(shimmerMeshB);

  // 4) 600 instanced spiraling embers (y = -220 .. +260 m), pure f(t)
  const emberGeom = new THREE.OctahedronGeometry(0.45, 0);
  emberGeom.scale(0.65, 1.85, 0.65);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  _emberMesh = new THREE.InstancedMesh(emberGeom, emberMat, EMBER_COUNT);
  _emberMesh.name = 'molten_core_embers';
  _emberMesh.frustumCulled = false;

  const emberCol = new THREE.Color();
  _emberData = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    const phase = rng();
    const radius0 = 18 + rng() * 54;
    const angle0 = rng() * Math.PI * 2;
    const speedY = 0.025 + rng() * 0.045;
    const angularVel = (0.35 + rng() * 0.55) * (rng() > 0.15 ? 1 : -1);
    const swirlAmp = 4 + rng() * 14;
    const size = 0.45 + rng() * 1.15;
    _emberData.push({ phase, radius0, angle0, speedY, angularVel, swirlAmp, size });

    const heat = rng();
    // HDR RGB values > 1.05 trigger subtle bloom glow
    emberCol.setRGB(
      2.2 + heat * 1.4,
      0.65 + heat * 1.25,
      0.12 + heat * 0.45
    );
    _emberMesh.setColorAt(i, emberCol);
  }
  if (_emberMesh.instanceColor) _emberMesh.instanceColor.needsUpdate = true;
  _coreGroup.add(_emberMesh);

  // 5) Core PointLight cluster illuminating inner cut faces & underside spires from below
  _topLight = new THREE.PointLight(0xff7b29, 5.2, 950, 0.85);
  _topLight.position.set(0, -140, 0);
  _topLight.name = 'molten_core_light_upper';
  _coreGroup.add(_topLight);

  _bottomLight = new THREE.PointLight(0xff5212, 4.6, 950, 0.85);
  _bottomLight.position.set(0, -320, 0);
  _bottomLight.name = 'molten_core_light_lower';
  _coreGroup.add(_bottomLight);

  _rimLight = new THREE.PointLight(0xffaa48, 2.8, 650, 1.0);
  _rimLight.position.set(0, -60, 0);
  _rimLight.name = 'molten_core_light_shaft';
  _coreGroup.add(_rimLight);

  updateMoltenCore(0);
  return _coreGroup;
}

export function updateMoltenCore(t = 0, _camera = null) {
  if (!_coreGroup) return;

  if (_coreMat) _coreMat.uniforms.uTime.value = t;
  if (_shimmerMatA) _shimmerMatA.uniforms.uTime.value = t;
  if (_shimmerMatB) _shimmerMatB.uniforms.uTime.value = t;

  // Orbit & bob fractured crust plates deterministically
  if (_crustMesh) {
    for (let i = 0; i < _crustData.length; i++) {
      const p = _crustData[i];
      const theta = p.theta0 + t * p.orbitSpeed;
      const phi = p.phi0 + Math.sin(t * 0.25 + p.bobPhase) * 0.08;
      const r = p.radius + Math.sin(t * 0.7 + p.bobPhase) * 1.1;
      const cosPhi = Math.cos(phi);
      const x = r * cosPhi * Math.cos(theta);
      const y = CORE_CENTER_Y + r * Math.sin(phi);
      const z = r * cosPhi * Math.sin(theta);

      _dummy.position.set(x, y, z);
      _dummy.lookAt(0, CORE_CENTER_Y, 0);
      _dummy.rotateX(Math.PI * 0.5);
      _dummy.rotateY(p.spin + t * 0.08);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      _crustMesh.setMatrixAt(i, _dummy.matrix);
    }
    _crustMesh.instanceMatrix.needsUpdate = true;
  }

  // Update 600 spiraling embers purely as f(t) from y = -220 to +260 m
  if (_emberMesh) {
    for (let i = 0; i < _emberData.length; i++) {
      const e = _emberData[i];
      const prog = (((e.phase + t * e.speedY) % 1.0) + 1.0) % 1.0;
      const y = -220 + prog * 480; // [-220, +260]
      const r = e.radius0 + prog * 28 + e.swirlAmp * Math.sin(prog * 9.42477 + e.angle0);
      const ang = e.angle0 + t * e.angularVel + prog * 5.0;
      const x = r * Math.cos(ang);
      const z = r * Math.sin(ang);

      const lifeFade = Math.sin(prog * Math.PI);
      const s = e.size * (0.25 + 0.95 * lifeFade);

      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0.3 * Math.sin(ang), -ang, 0.28);
      _dummy.scale.set(s, s * (1.2 + 0.8 * lifeFade), s);
      _dummy.updateMatrix();
      _emberMesh.setMatrixAt(i, _dummy.matrix);
    }
    _emberMesh.instanceMatrix.needsUpdate = true;
  }

  // Subtle deterministic convection pulse on core lights
  const flickerA = 1.0 + 0.12 * Math.sin(t * 2.3) + 0.06 * Math.cos(t * 5.1);
  const flickerB = 1.0 + 0.10 * Math.cos(t * 1.9 + 1.1) + 0.05 * Math.sin(t * 4.3);
  if (_topLight) _topLight.intensity = 5.2 * flickerA;
  if (_bottomLight) _bottomLight.intensity = 4.6 * flickerB;
  if (_rimLight) _rimLight.intensity = 2.8 * (0.92 + 0.08 * Math.sin(t * 3.1));
}
