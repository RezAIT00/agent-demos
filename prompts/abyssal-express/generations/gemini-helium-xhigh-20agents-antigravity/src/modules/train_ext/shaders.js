import * as THREE from 'three';

// Traveling electromagnetic plasma pulse along maglev induction strips (pure function of t)
export function createMaglevStripMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uColorA: { value: new THREE.Color(0x00eaff) },
      uColorB: { value: new THREE.Color(0x90ffff) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        // High-speed traveling wave flowing rearward (simulating 400 km/h linear motor propulsion)
        float wave = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 16.0);
        float fine = 0.5 + 0.5 * sin(vUv.x * 120.0 + uTime * 34.0);
        float pulse = smoothstep(0.15, 0.98, wave) * 0.72 + fine * 0.28;
        float cy = (vUv.y - 0.5) * 2.5;
        float core = exp(-cy * cy);
        vec3 col = mix(uColorA, uColorB, pulse * 0.75 + core * 0.25);
        float alpha = (0.38 + 0.62 * pulse) * core * uIntensity;
        gl_FragColor = vec4(col * (1.25 + 1.35 * pulse), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

// Soft glowing hover cushion ribbon under maglev bogies (between skirt bottom & guideway)
export function createHoverCushionMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 }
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
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float cy = (vUv.y - 0.5) * 2.8;
        float crossFade = exp(-cy * cy);
        float wave = 0.75 + 0.25 * sin(vUv.x * 26.0 + uTime * 20.0);
        vec3 col = mix(vec3(0.0, 0.58, 1.0), vec3(0.45, 0.98, 1.0), crossFade * wave);
        float a = edgeFade * crossFade * wave * 0.55 * uIntensity;
        gl_FragColor = vec4(col * 1.4, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

// Grazing-angle Fresnel glint overlay for the curved panoramic glass canopy
// Crystal clear straight-on so Agent 02's interior shines through; razor-sharp reflections on edges!
export function createGlassFresnelMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRimColor: { value: new THREE.Color(0x9be8ff) },
      uStrength: { value: 0.52 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uRimColor;
      uniform float uStrength;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec2 vUv;
      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 0.0, 1.0);
        float fresnel = pow(max(1e-4, 1.0 - ndotv), 3.2);
        // Subtle animated specular caustic/environment sheen rushing along the curved glass
        float sheen = 0.72 + 0.28 * sin(vUv.x * 16.0 + uTime * 3.8 + vUv.y * 5.0);
        float alpha = fresnel * uStrength * sheen;
        vec3 col = mix(uRimColor, vec3(1.0, 0.98, 0.95), fresnel * 0.45);
        gl_FragColor = vec4(col * (0.85 + 0.65 * fresnel), clamp(alpha, 0.0, 0.68));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide
  });
}

// Volumetric twin laser headlight cone shader (fades cleanly by angle & distance; adapts to depth!)
export function createHeadlightBeamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.75 },
      uColor: { value: new THREE.Color(0x9ceeff) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        // vUv.y = 0 at emitter tip -> 1 at far end of cone (CylinderGeometry flipped below in mesh orientation)
        float distFade = pow(max(1e-4, 1.0 - vUv.y), 2.2) * smoothstep(0.0, 0.06, vUv.y);
        float edgeSoft = pow(max(1e-4, abs(dot(normalize(vNormalW), normalize(vViewDirW)))), 1.8);
        // Very subtle particle scatter shimmer rushing through beam at high speed
        float scatter = 0.88 + 0.12 * sin(vUv.y * 42.0 - uTime * 28.0 + vUv.x * 12.566);
        vec3 col = mix(vec3(0.92, 0.99, 1.0), uColor, smoothstep(0.0, 0.45, vUv.y));
        float a = distFade * edgeSoft * scatter * 0.28 * uIntensity;
        gl_FragColor = vec4(col * 1.15, clamp(a, 0.0, 0.48));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

// Crimson tail-blade wake glow shader
export function createTailGlowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float distFade = pow(max(1e-4, 1.0 - vUv.y), 2.3) * smoothstep(0.0, 0.08, vUv.y);
        float edgeSoft = pow(max(1e-4, abs(dot(normalize(vNormalW), normalize(vViewDirW)))), 1.6);
        float pulse = 0.9 + 0.1 * sin(uTime * 3.0);
        vec3 col = mix(vec3(1.0, 0.35, 0.4), vec3(1.0, 0.04, 0.12), vUv.y);
        gl_FragColor = vec4(col * 1.3, distFade * edgeSoft * pulse * 0.34 * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}
