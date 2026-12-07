/* the sky made of the page's own gradient colours, and dark water ruled by the page's own grid */
const Sky = (() => {
  const RAY = `
    uniform mat4 uInvViewProj;
    vec3 viewRay(vec2 uv){
      vec4 a = uInvViewProj * vec4(uv * 2.0 - 1.0, -1.0, 1.0), b = uInvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
      return normalize(b.xyz / b.w - a.xyz / a.w);
    }`;

  function create(THREE, shared, gridStep) {
    const aurora = GL.target(THREE, 960, 540), auroraBelow = GL.target(THREE, 480, 270);
    const screen = GL.screen(THREE);
    const inv = { value: new THREE.Matrix4() };

    // curtains of light, marched through height
    const auroraMat = GL.pass(THREE, `
      in vec2 vUv;
      ${Shade.COMMON}
      ${Shade.NOISE}
      ${RAY}
      float tri(float x){ return clamp(abs(fract(x) - 0.5), 0.01, 0.49); }
      void main(){
        vec3 d = viewRay(vUv);
        vec3 col = vec3(0.0);
        if (d.y > 0.015 && uAurora > 0.001) {
          float jit = h12(gl_FragCoord.xy);
          vec4 avg = vec4(0.0);
          for (int i = 0; i < 44; i++) {
            float fi = float(i) + jit * 0.8;
            float pt = (0.75 + pow(fi, 1.35) * 0.0115) / (d.y + 0.08);
            vec2 p = d.xz * pt;
            vec2 q = p * 0.55 + vec2(uTime * 0.021, -uTime * 0.013);
            float warp = vnoise(q * 1.3 + vec2(0.0, uTime * 0.05)) * 1.6;
            float curtain = 1.0 - abs(2.0 * vnoise(vec2(q.x * 2.1 + warp, q.y * 0.75 + warp * 0.4)) - 1.0);
            float rays = 0.55 + 0.45 * vnoise(vec2(q.x * 17.0 + warp * 5.0, q.y * 3.0 - uTime * 0.12));
            float v = pow(curtain, 7.0) * rays;
            float h = fi / 44.0;
            vec3 c = h < 0.5 ? mix(uAurA, uAurB, h * 2.0) : mix(uAurB, uAurC, h * 2.0 - 1.0);
            avg = mix(avg, vec4(c * v, v), 0.5);
            col += avg.rgb * exp2(-fi * 0.055 - 2.1) * smoothstep(0.0, 5.0, fi);
          }
          col *= clamp(d.y * 9.0 - 0.1, 0.0, 1.0) * uAurora * 1.25;
        }
        outColor = vec4(col, 1.0);
      }`, { ...shared, uInvViewProj: inv });

    const skyMat = GL.pass(THREE, `
      in vec2 vUv;
      ${Shade.COMMON}
      ${Shade.NOISE}
      ${RAY}
      uniform sampler2D uAuroraTex;
      void main(){
        vec3 d = viewRay(vUv);
        vec3 c = skyBase(d);
        // the rising sun, a soft disc
        float s = dot(d, uSunDir);
        float disc = smoothstep(0.99935, 0.99972, s);
        c += uSunColor * (disc * (0.7 + 0.9 * smoothstep(0.99955, 0.99998, s)) + pow(max(s, 0.0), 900.0) * 0.45 + pow(max(s, 0.0), 120.0) * 0.12) * smoothstep(-0.006, 0.014, d.y);
        // high thin cloud caught by the sun
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.11);
          float cl = smoothstep(0.52, 0.95, fbm(p * vec2(0.55, 1.5) + vec2(uTime * 0.006, 3.0)));
          c = mix(c, c * 0.72 + uSunColor * 0.22 * (0.4 + 2.2 * pow(max(s, 0.0), 5.0)) + uMid * 0.2, cl * smoothstep(0.0, 0.06, d.y) * smoothstep(0.62, 0.12, d.y) * 0.75);
        }
        c += texture(uAuroraTex, vUv).rgb;
        // endless space around the little window: stars, and faint clouds of the page's own colours
        if (uStars > 0.001) {
          vec3 ad = abs(d);
          vec3 fp = ad.x > ad.y && ad.x > ad.z ? vec3(d.yz / ad.x, sign(d.x) * 2.0) : ad.y > ad.z ? vec3(d.xz / ad.y, sign(d.y) * 5.0) : vec3(d.xy / ad.z, sign(d.z) * 9.0);
          vec2 fw2 = fwidth(d.xy) + fwidth(d.zz);
          float px = max(length(fw2), 1e-4);
          for (int L = 0; L < 2; L++) {
            float N = L == 0 ? 90.0 : 230.0;
            vec2 u = fp.xy * N, id = floor(u);
            vec2 key = id + fp.z * 37.0 + float(L) * 101.0;
            float h = h12(key);
            if (h > (L == 0 ? 0.95 : 0.935)) {
              vec2 o = vec2(h12(key + 11.3), h12(key + 27.9)) * 0.7 + 0.15;
              float r = length(u - id - o) / (N * px);
              float mag = pow(h12(key + 5.5), 6.0);
              vec3 tint = mix(vec3(0.55, 0.65, 1.0), vec3(1.0, 0.72, 0.55), h12(key + 41.0));
              c += tint * exp(-r * r * 1.6) * (0.05 + 1.5 * mag) * (L == 0 ? 1.0 : 0.5) * uStars;
            }
          }
          float low = smoothstep(0.1, -0.12, d.y);
          if (low > 0.0) {
            vec2 q = d.xz / (0.35 - d.y);
            float n = fbm(q * 1.7 + vec2(uTime * 0.012, 0.0)), m = fbm(q * 3.1 - vec2(2.0, uTime * 0.009));
            c += (vec3(0.035, 0.012, 0.1) * smoothstep(0.42, 0.85, n) + vec3(0.07, 0.012, 0.045) * smoothstep(0.55, 0.9, m)) * low * uStars;
          }
        }
        // behind the flower: the page's violet and rose, breathing softly
        if (uHalo > 0.001) {
          float hh = max(dot(d, uHaloDir), 0.0);
          c += uHalo * (vec3(0.2, 0.035, 0.17) * pow(hh, 42.0) + vec3(0.045, 0.022, 0.19) * pow(hh, 11.0) + vec3(0.003, 0.02, 0.05) * pow(hh, 3.0));
        }
        // a trace of dither so that smooth skies never band
        c *= 1.0 + (h12(gl_FragCoord.xy + 7.0) - 0.5) * 0.012;
        c = mix(vec3(1.0), c, uSkyMix);
        outColor = vec4(c, 1.0);
      }`, { ...shared, uInvViewProj: inv, uAuroraTex: { value: aurora.texture } });

    // water: ripples, a planar reflection and glowing field boundaries
    const waterU = { ...shared, uRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uGround: { value: 0 }, uSample: { value: 0 }, uDither: { value: 0 }, uTowers: { value: Array.from({ length: 20 }, () => new THREE.Vector4()) }, uStep: { value: gridStep } };
    const waterMat = GL.mat(THREE, `
      in vec3 position; out vec3 vP;
      void main(){ vec3 p = vec3((position.x - 0.5) * 90000.0, ${Director.GROUND - 5}.0, 4000.0 - position.y * 60000.0); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
      in vec3 vP;
      ${Shade.COMMON}
      ${Shade.NOISE}
      uniform sampler2D uRefl; uniform vec2 uRes; uniform float uGround, uStep, uSample, uDither; uniform vec4 uTowers[20];
      float ripple(vec2 p){ return vnoise(p * 0.0042 + vec2(uTime * 0.11, uTime * 0.07)) + 0.55 * vnoise(p * 0.0115 - vec2(uTime * 0.17, -uTime * 0.09)) + 0.22 * vnoise(p * 0.037 + vec2(-uTime * 0.31, uTime * 0.23)); }
      // the page's own colours, as crops
      vec3 crop(float k){
        if (k < 0.24) return vec3(0.004, 0.17, 0.13);
        if (k < 0.36) return vec3(0.045, 0.03, 0.22);
        if (k < 0.52) return vec3(0.27, 0.17, 0.012);
        if (k < 0.62) return vec3(0.24, 0.07, 0.018);
        if (k < 0.70) return vec3(0.13, 0.022, 0.09);
        if (k < 0.84) return vec3(0.008, 0.07, 0.17);
        return vec3(0.03, 0.15, 0.055);
      }
      void main(){
        vec3 V = normalize(uCamPos - vP);
        float dist = length(uCamPos - vP);
        // fields: the page's grid seen from above, its lines turned to hedgerows that wander a little
        float cell = uStep * 9.0;
        vec2 warp = vec2(vnoise(vP.xz * 0.00085) + 0.35 * vnoise(vP.xz * 0.0027), vnoise(vP.xz * 0.00085 + 31.0) + 0.35 * vnoise(vP.xz * 0.0027 + 7.0)) - 0.675;
        vec2 g = (vP.xz + warp * 620.0 + vec2(cell * 0.5, 120.0)) / cell;
        // neighbouring plots slide past each other so the lines never run straight for long
        g.y += h12(vec2(floor(g.x), 5.0)) * 0.75;
        vec2 id = floor(g);
        float split = h12(id + 3.0);
        vec2 f = fract(g);
        // some cells are cut in two, as farmland is
        if (split > 0.55) { if (split > 0.78) { id.x += step(0.5, f.x) * 0.5; f.x = fract(f.x * 2.0); } else { id.y += step(0.5, f.y) * 0.5; f.y = fract(f.y * 2.0); } }
        vec2 fw = max(fwidth(g), vec2(1e-5));
        float k = h12(id * 1.7 + 0.3);
        float wet = step(0.76, h12(id + 11.0));
        float turn = h12(id + 17.0);
        vec2 rd = turn > 0.66 ? vec2(1.0, 0.0) : turn > 0.33 ? vec2(0.0, 1.0) : vec2(0.707, 0.707);
        float row = dot(vP.xz, rd);
        float freq = 0.11 + 0.05 * h12(id + 23.0);
        float ph = row * freq + vnoise(vP.xz * 0.012) * 2.2;
        float soft = clamp(fwidth(row * freq) * 0.5, 0.0, 1.0);
        float ridge = mix(0.5 + 0.5 * cos(ph), 0.5, soft);
        // low sun raking across the rows
        vec2 sun2 = normalize(uSunDir.xz);
        float face = mix(sin(ph) * dot(rd, sun2), 0.0, soft);
        float mottle = vnoise(vP.xz * 0.009) * 0.65 + vnoise(vP.xz * 0.041) * 0.35;
        // gentle swells in the land
        float hx = vnoise(vP.xz * 0.0011 + vec2(0.35, 0.0)) - vnoise(vP.xz * 0.0011 - vec2(0.35, 0.0));
        float hz = vnoise(vP.xz * 0.0011 + vec2(0.0, 0.35)) - vnoise(vP.xz * 0.0011 - vec2(0.0, 0.35));
        float swell = clamp(1.0 - (hx * sun2.x + hz * sun2.y) * 1.7, 0.25, 1.9);
        vec3 amb = mix(uMid, uHorizon, 0.3) * 1.25 + uZenith + vec3(0.045, 0.05, 0.14);
        vec3 albedo = crop(k) * (0.6 + 0.75 * mottle);
        vec3 land = albedo * (amb * (0.12 + 0.88 * ridge * ridge) * 1.25 + uSunColor * (0.16 + 0.95 * max(face, 0.0)) * (0.2 + 0.8 * ridge)) * swell;
        land += albedo * 0.035;
        // dew catching the sun along the ridges
        vec2 sc = vec2(row, dot(vP.xz, vec2(-rd.y, rd.x))) / vec2(6.2831853 / freq, 30.0);
        vec2 sid = floor(sc);
        float sd = length((fract(sc) - 0.5) * vec2(1.0, 1.4));
        float seed = h12(sid + id);
        float tw = 0.5 + 0.5 * sin(uTime * 2.3 + seed * 90.0);
        float near = clamp(1.0 - max(fwidth(sc.x), fwidth(sc.y)) * 1.8, 0.0, 1.0);
        land += mix(albedo * 3.0, vec3(1.0, 0.62, 0.28), step(0.5, fract(seed * 7.0))) * step(0.9, seed) * smoothstep(0.24, 0.04, sd) * near * (0.25 + 0.75 * tw) * 0.9;

        // flooded fields and the lie of water
        float e = max(2.0, dist * 0.0016);
        float h = ripple(vP.xz);
        float amp = 7.0 / (1.0 + dist * 0.00012);
        vec3 N = normalize(vec3(-(ripple(vP.xz + vec2(e, 0.0)) - h) * amp / e, 1.0, -(ripple(vP.xz + vec2(0.0, e)) - h) * amp / e));
        vec2 uv = gl_FragCoord.xy / uRes + N.xz * vec2(0.04, 0.08);
        vec3 refl = texture(uRefl, clamp(uv, 0.002, 0.998)).rgb;
        float F = fresnel(max(dot(N, V), 0.0), 0.04);
        vec3 deep = mix(vec3(0.0025, 0.003, 0.012), crop(k) * 0.07, 0.6);
        vec3 water = mix(deep, refl, clamp(F * 1.7 + 0.1, 0.0, 1.0));
        // young shoots standing in the water
        vec2 sh2 = vec2(row / 46.0, dot(vP.xz, vec2(-rd.y, rd.x)) / 34.0);
        float shoot = smoothstep(0.2, 0.05, length(fract(sh2) - 0.5)) * clamp(1.0 - max(fwidth(sh2.x), fwidth(sh2.y)) * 2.0, 0.0, 1.0);
        water = mix(water, crop(k) * (amb + uSunColor * 0.8) + crop(k) * 0.2, shoot * 0.8);
        vec3 c = mix(land + refl * fresnel(max(V.y, 0.0), 0.02) * 0.25, water, wet);

        // hedgerows along the grid lines: dark, with the sun on their tops
        vec2 edge = min(f, 1.0 - f) * cell * (split > 0.78 ? vec2(0.5, 1.0) : split > 0.55 ? vec2(1.0, 0.5) : vec2(1.0));
        float ed = min(edge.x, edge.y);
        float px = max(fwidth(vP.x), fwidth(vP.z)) + 1e-3;
        float leafy = vnoise(vP.xz * 0.065) * 0.7 + vnoise(vP.xz * 0.19) * 0.3;
        float hedge = clamp((11.0 + 9.0 * leafy - ed) / min(px, 30.0) + 0.5, 0.0, 1.0) * clamp(1.4 - px / 40.0, 0.0, 1.0);
        vec3 hc = vec3(0.004, 0.006, 0.016) + vec3(0.012, 0.07, 0.07) * leafy * (amb + uSunColor * 0.5);
        hc += uSunColor * 0.16 * smoothstep(0.62, 0.9, leafy);
        c = mix(c, hc, hedge);
        // the grid still glows faintly under the soil
        float gl = clamp(1.0 - abs(ed - 1.0) / max(px * 1.2, 1.6), 0.0, 1.0) * clamp(1.2 - px / 14.0, 0.0, 1.0);
        c += mix(vec3(0.09, 0.1, 0.78), crop(k), 0.4) * gl * 0.22;

        // soft shadows beneath the glass city
        float sh = 1.0;
        for (int i = 0; i < 20; i++) {
          vec4 t = uTowers[i];
          if (t.z <= 0.0) continue;
          vec2 q = vP.xz - t.xy;
          float along = clamp(-dot(q, sun2), 0.0, t.w * 1.6);
          float dd = length(q + sun2 * along) - t.z * 0.55;
          sh *= 1.0 - 0.55 * smoothstep(90.0 + along * 0.14, -40.0, dd) * (1.0 - along / (t.w * 1.9));
        }
        c *= sh;
        // the visitor's light on the land
        vec3 toC = uCurPos - vP;
        float fall = uCurI / (1.0 + dot(toC, toC) / (700.0 * 700.0));
        c += uCurColor * fall * (albedo * 0.35 * (0.4 + ridge) * (1.0 - wet) + wet * min(ggx(N, V, normalize(toC), 0.22), 8.0) * 0.12 + 0.012);
        c = applyFog(c, vP);
        float edgeFade = smoothstep(30000.0, 12000.0, dist);
        // The ground arrives sample by sample: each sub-frame draws it whole or not at all, so that what it
        // hides is hidden gradually too. With only one sample it is simply blended.
        if (uDither > 0.5 && fract(h12(gl_FragCoord.xy) + uSample * 0.618034) >= uGround) discard;
        float a = (uDither > 0.5 ? 1.0 : uGround) * edgeFade;
        outColor = vec4(c * a, a);
      }`, waterU, Shade.premultiplied(THREE));
    const water = GL.mesh(THREE, GL.grid(THREE, 1, 1, false), waterMat, -50);

    return {
      water, waterU,
      // once per frame, for the eye and for its reflection
      aurora(renderer, invViewProj, mirror) { inv.value.copy(invViewProj); screen.draw(renderer, auroraMat, mirror ? auroraBelow : aurora); },
      draw(renderer, invViewProj, target, mirror) { inv.value.copy(invViewProj); skyMat.uniforms.uAuroraTex.value = (mirror ? auroraBelow : aurora).texture; screen.draw(renderer, skyMat, target); },
    };
  }
  return { create };
})();
