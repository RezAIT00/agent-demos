/* one light for everything: the sky, its reflections, fog and the visitor's warm light */
const Shade = (() => {
  const COMMON = `
    uniform vec3 uSunDir, uSunColor, uZenith, uMid, uHorizon, uBelow, uCurPos, uCurColor, uFogColor, uCamPos;
    uniform float uFog, uAurora, uTime, uLit, uCurI, uSkyMix, uHalo, uStars;
    uniform vec3 uAurA, uAurB, uAurC, uHaloDir;

    vec3 skyBase(vec3 d){
      float h = d.y;
      vec3 c = mix(uHorizon, uMid, smoothstep(-0.01, 0.15, h));
      c = mix(c, uZenith, smoothstep(0.08, 0.46, h));
      c = mix(c, uBelow, smoothstep(0.0, -0.22, h));
      float s = max(dot(d, uSunDir), 0.0);
      c += uSunColor * (pow(s, 7.0) * 0.09 + pow(s, 60.0) * 0.24);
      return c;
    }
    // reflections: the sky seen by a surface of a given roughness
    vec3 envColor(vec3 d, float rough){
      vec3 c = skyBase(d);
      float s = max(dot(d, uSunDir), 0.0);
      float sharp = mix(1400.0, 14.0, sqrt(rough));
      c += uSunColor * pow(s, sharp) * (sharp * 0.006 + 0.4);
      if (uAurora > 0.001) {
        float band = exp(-pow((d.y - 0.34 - 0.09 * sin(d.x * 4.0 + uTime * 0.4)) * 6.0, 2.0));
        c += mix(uAurA, uAurB, 0.5 + 0.5 * sin(d.x * 6.0 + d.z * 3.0 + uTime * 0.3)) * band * uAurora * 0.85;
      }
      // a soft studio: two broad panels keep dark solids readable
      c += vec3(0.8, 0.82, 1.0) * pow(max(dot(d, normalize(vec3(-0.55, 0.55, 0.62))), 0.0), mix(60.0, 6.0, rough)) * 0.55;
      c += vec3(1.0, 0.72, 0.62) * pow(max(dot(d, normalize(vec3(0.75, 0.12, 0.35))), 0.0), mix(40.0, 5.0, rough)) * 0.35;
      c += uHalo * vec3(1.0, 0.62, 0.78) * pow(max(dot(d, uHaloDir), 0.0), 10.0);
      return c;
    }
    float fresnel(float c, float f0){ return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
    float ggx(vec3 N, vec3 V, vec3 L, float rough){
      vec3 H = normalize(V + L);
      float a = max(0.002, rough * rough), a2 = a * a;
      float nh = max(dot(N, H), 0.0), nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.05);
      float d = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (3.14159 * d * d);
      float k = a * 0.5;
      float G = (nl / (nl * (1.0 - k) + k)) * (nv / (nv * (1.0 - k) + k));
      return D * G / (4.0 * nv + 1e-4);
    }
    // physically based surface: sun, sky and the visitor's light
    vec3 shade(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float metal, float f0){
      vec3 L = uSunDir;
      float nl = max(dot(N, L), 0.0);
      vec3 F0 = mix(vec3(f0), albedo, metal);
      vec3 diff = albedo * (1.0 - metal);
      vec3 amb = mix(skyBase(vec3(0.0, -0.4, 0.0)), skyBase(normalize(vec3(N.x, abs(N.y) + 0.5, N.z))), N.y * 0.5 + 0.5);
      vec3 col = diff * (uSunColor * nl * 0.9 + amb * 0.85 + vec3(0.11, 0.11, 0.16));
      float nv = max(dot(N, V), 0.0);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - nv, 5.0);
      col += envColor(reflect(-V, N), rough) * F * (1.0 - rough * 0.55);
      col += uSunColor * F * min(ggx(N, V, L, rough), 12.0) * nl;
      vec3 toC = uCurPos - P;
      float d2 = dot(toC, toC);
      float fall = uCurI / (1.0 + d2 / (420.0 * 420.0));
      vec3 Lc = toC * inversesqrt(d2 + 1.0);
      col += uCurColor * fall * (diff * max(dot(N, Lc) * 0.8 + 0.2, 0.0) + F0 * min(ggx(N, V, Lc, max(rough, 0.18)), 6.0));
      return col;
    }
    vec3 applyFog(vec3 c, vec3 P){
      vec3 d = P - uCamPos;
      float dist = length(d);
      float f = 1.0 - exp(-dist * uFog * mix(1.0, 0.45, clamp((P.y + 600.0) / 3000.0, 0.0, 1.0)));
      vec3 dir = d / max(dist, 1.0);
      vec3 fc = skyBase(normalize(vec3(dir.x, max(dir.y, 0.02) * 0.35, dir.z)));
      return mix(c, mix(uFogColor, fc, 0.75), clamp(f, 0.0, 1.0));
    }
    vec3 toLinear(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  `;

  const NOISE = `
    float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    float h13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
    float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float a = mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y);
      float b = mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y);
      return mix(a, b, f.z); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
  `;

  function uniforms(THREE) {
    const v = () => ({ value: new THREE.Vector3() });
    const f = (x = 0) => ({ value: x });
    return {
      uSunDir: v(), uSunColor: v(), uZenith: v(), uMid: v(), uHorizon: v(), uBelow: v(), uCurPos: v(), uCurColor: v(), uFogColor: v(), uCamPos: v(),
      uFog: f(), uAurora: f(), uTime: f(), uLit: f(), uCurI: f(), uSkyMix: f(), uHalo: f(), uStars: f(), uAurA: v(), uAurB: v(), uAurC: v(), uHaloDir: v(),
    };
  }

  // blending presets; colours are premultiplied
  const premultiplied = THREE => ({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const additive = THREE => ({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

  return { COMMON, NOISE, uniforms, premultiplied, additive };
})();
