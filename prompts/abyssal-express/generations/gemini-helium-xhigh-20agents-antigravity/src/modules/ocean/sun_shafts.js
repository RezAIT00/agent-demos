import * as THREE from 'three';
import { NOISE_GLSL } from './waves.glsl.js';

// Subtle shimmering underwater sun-shaft curtains piercing down from Y = 0
// in Zone 1 (coral reef, t = 0..10) and near the ascending breach portal (t = 32.5..38).
// Placed strictly laterally outside the tunnel clear corridor (>= 18 m off track).
export function createSunShafts({ track, breachPos, rng }) {
  const group = new THREE.Group();
  group.name = 'ocean_surface_sun_shafts';

  const count = 42;
  const planes = [];
  const baseGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  const posAttr = baseGeo.getAttribute('position');
  const uvAttr = baseGeo.getAttribute('uv');

  const totalVerts = count * 4;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const aMeta = new Float32Array(totalVerts * 4); // (seed, phase, isBreach, widthFade)
  const indices = new Uint32Array(count * 6);

  const tmpCenter = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpFwd = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();

  let vi = 0, ti = 0, ii = 0;

  for (let i = 0; i < count; i++) {
    const isBreach = i >= 28;
    let width, length, leanX, leanZ, baseX, baseZ;

    if (!isBreach) {
      // Spread along Zone 1 (s = 0.01 .. 0.21) strictly offset left/right of the tunnel
      const s = 0.01 + (i / 28) * 0.20 + (rng() - 0.5) * 0.012;
      const f = track.getFrame(THREE.MathUtils.clamp(s, 0.005, 0.22));
      const side = (i % 2 === 0 ? 1 : -1) * (20 + rng() * 68);
      tmpCenter.copy(f.pos).addScaledVector(f.right, side);
      baseX = tmpCenter.x;
      baseZ = tmpCenter.z;
      width = 16 + rng() * 28;
      length = 72 + rng() * 68;
      leanX = -0.18 + (rng() - 0.5) * 0.08;
      leanZ = -0.26 + (rng() - 0.5) * 0.10;
    } else {
      // Cluster framing the breach portal from below, radius 24..72 m out
      const k = i - 28;
      const ang = (k / 14) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      const r = 24 + rng() * 52;
      baseX = breachPos.x + Math.cos(ang) * r;
      baseZ = breachPos.z + Math.sin(ang) * r;
      width = 18 + rng() * 30;
      length = 85 + rng() * 75;
      leanX = -0.16;
      leanZ = -0.32;
    }

    const yaw = rng() * Math.PI;
    tmpSide.set(Math.cos(yaw), 0, Math.sin(yaw));
    tmpFwd.set(leanX, -1, leanZ).normalize();
    const seed = rng() * 100.0;
    const phase = rng() * 6.283;

    const vBase = vi;
    for (let k = 0; k < 4; k++) {
      const px = posAttr.getX(k); // -0.5 or 0.5
      const py = posAttr.getY(k); // -0.5 (bottom) or 0.5 (top)
      const drop = (0.5 - py) * length; // 0 at top (Y = -0.4), length at bottom
      const fan = 1.0 + (0.5 - py) * 0.85;

      const x = baseX + tmpFwd.x * drop + tmpSide.x * px * width * fan;
      const y = -0.4 + tmpFwd.y * drop;
      const z = baseZ + tmpFwd.z * drop + tmpSide.z * px * width * fan;

      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = z;

      uvs[ti * 2] = uvAttr.getX(k);
      uvs[ti * 2 + 1] = uvAttr.getY(k);

      aMeta[vi * 4] = seed;
      aMeta[vi * 4 + 1] = phase;
      aMeta[vi * 4 + 2] = isBreach ? 1.0 : 0.0;
      aMeta[vi * 4 + 3] = 1.0;

      vi++;
      ti++;
    }
    const bIdx = baseGeo.index;
    for (let k = 0; k < 6; k++) {
      indices[ii++] = vBase + bIdx.getX(k);
    }
    planes.push(baseX);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(aMeta, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const uniforms = {
    uTime: { value: 0 },
    uSunsetMix: { value: 0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      varying vec2 vUv;
      varying vec4 vMeta;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vMeta = aMeta;
        vWorldPos = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSunsetMix;
      varying vec2 vUv;
      varying vec4 vMeta;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}

      void main() {
        if (cameraPosition.y > 0.5) discard;
        float isBreach = vMeta.z;
        float vis = isBreach > 0.5
          ? smoothstep(31.5, 35.2, uTime) * (1.0 - smoothstep(37.4, 38.4, uTime))
          : (1.0 - smoothstep(8.2, 13.5, uTime));
        if (vis <= 0.01) discard;

        // Soft horizontal curtain taper & deep underwater fade
        float hEdge = sin(vUv.x * 3.14159265);
        float vEdge = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float streaks = fbm3(vec2(vUv.x * 6.5 + vMeta.x, uTime * 0.14 + vMeta.y));
        float fine = 0.55 + 0.45 * sin(vUv.x * 19.0 + vMeta.y + uTime * 0.45);
        float ray = pow(max(hEdge, 1e-4), 1.6) * vEdge * smoothstep(0.28, 0.85, streaks) * fine;

        float camFade = smoothstep(12.0, 38.0, length(cameraPosition - vWorldPos));
        float intensity = ray * vis * camFade * (isBreach > 0.5 ? 0.22 : 0.16);
        if (intensity < 0.004) discard;

        vec3 dayCol = vec3(0.28, 0.90, 0.96);
        vec3 duskCol = vec3(1.15, 0.82, 0.44);
        vec3 col = mix(dayCol, duskCol, isBreach * uSunsetMix * 0.85);
        gl_FragColor = vec4(clamp(col * intensity, vec3(0.0), vec3(2.0)), 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ocean_sun_shafts_mesh';
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  group.add(mesh);

  function update(t, sunsetMix) {
    group.visible = (t <= 14.0) || (t >= 31.0 && t <= 38.6);
    uniforms.uTime.value = t;
    uniforms.uSunsetMix.value = sunsetMix;
  }

  return { group, update };
}
