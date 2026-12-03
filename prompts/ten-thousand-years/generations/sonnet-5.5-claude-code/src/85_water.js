// ------------------------------------------------------------------ river
const HF = { x0: -320, x1: 220, z0: -520, z1: -40, n: 512 };
function buildHeightTextures() {
  const n = HF.n;
  const data = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    const z = HF.z0 + (j + 0.5) / n * (HF.z1 - HF.z0);
    for (let i = 0; i < n; i++) {
      const x = HF.x0 + (i + 0.5) / n * (HF.x1 - HF.x0);
      const r = riverInfo(x, z);
      const k = (j * n + i) * 4;
      data[k] = terrainHeight(x, z);
      data[k + 1] = r.e;
      data[k + 2] = 0;
      data[k + 3] = 1;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.FloatType);
  // half floats filter linearly everywhere
  const half = new Uint16Array(n * n * 4);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(clamp(data[i], -1000, 1000));
  const h = new THREE.DataTexture(half, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  h.magFilter = h.minFilter = THREE.LinearFilter;
  h.needsUpdate = true;
  t.dispose();
  return h;
}

let waterMesh = null, waterMat = null;
function buildWater(heightTex) {
  const pos = [], flow = [], idx = [];
  const across = 14;
  let rows = 0;
  for (let i = 0; i < RIVER.length; i += 2) {
    const p = RIVER[i];
    const w = p.hw + 9;
    for (let j = 0; j <= across; j++) {
      const v = j / across * 2 - 1;
      pos.push(p.x - p.tz * v * w, 0, p.z + p.tx * v * w);
      flow.push(p.tx, p.tz, v * w, p.s);
    }
    rows++;
  }
  for (let r = 0; r < rows - 1; r++) for (let j = 0; j < across; j++) {
    const a = r * (across + 1) + j, b = a + across + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(idx);
  waterMat = shaderMat({
    uniforms: {
      ...G,
      uReflect: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uHeight: { value: heightTex },
      uWake: { value: WAKES }, uFlood: { value: 0 }, uLit: G.uLit,
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aFlow;
      uniform mat4 uReflMat;
      varying vec3 vP; varying vec4 vFlow; varying vec4 vR;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz; vFlow = aFlow; vR = uReflMat * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      uniform sampler2D uReflect; uniform sampler2D uHeight;
      uniform vec4 uWake[14]; uniform float uFlood; uniform float uLit;
      varying vec3 vP; varying vec4 vFlow; varying vec4 vR;
      vec2 grad(vec2 uv, float s) {
        float e = 1.0 / 512.0;
        float c = texture(uNoise, uv).g;
        return vec2(texture(uNoise, uv + vec2(e, 0.0)).g - c, texture(uNoise, uv + vec2(0.0, e)).g - c) * s;
      }
      void main() {
        vec2 xz = vP.xz;
        vec3 V = normalize(uCamPos - vP);
        float dist = length(uCamPos - vP);
        // ripples carried by the current and brushed by the wind
        vec2 fl = vec2(vFlow.w, vFlow.z);
        vec2 g1 = grad(vec2(fl.x * 0.011 - uTime * 0.075, fl.y * 0.023), 2.4);
        vec2 g2 = grad(xz * 0.047 + vec2(uTime * 0.13, -uTime * 0.055), 2.0);
        vec2 g3 = grad(xz * 0.17 + vec2(-uTime * 0.27, uTime * 0.21), 1.3);
        vec2 g4 = grad(xz * 0.41 + vec2(uTime * 0.5, uTime * 0.33), 0.8);
        float rip = 0.55 + 0.7 * texture(uNoise, xz * 0.006 + vec2(uTime * 0.021, 0.0)).r;
        vec2 gg = (g1 * 0.8 + g2 + g3 * 0.8 + g4 * (1.0 - smoothstep(90.0, 260.0, dist))) * rip * (1.0 + uFlood * 0.6);
        vec3 N = normalize(vec3(-gg.x, 1.0, -gg.y));

        vec2 huv = (xz - vec2(${HF.x0.toFixed(1)}, ${HF.z0.toFixed(1)})) / vec2(${(HF.x1 - HF.x0).toFixed(1)}, ${(HF.z1 - HF.z0).toFixed(1)});
        float inMap = step(0.002, huv.x) * step(huv.x, 0.998) * step(0.002, huv.y) * step(huv.y, 0.998);
        vec2 hs = texture(uHeight, huv).rg;
        float depth = mix(3.0, vP.y - hs.x, inMap);
        if (depth < -0.06) discard;
        depth = max(depth, 0.0);

        vec2 ruv = vR.xy / vR.w + N.xz * vec2(0.030, 0.085) * (60.0 / max(dist, 60.0) + 0.35);
        vec3 refl = texture(uReflect, clamp(ruv, 0.001, 0.999)).rgb;

        vec3 bed = mix(vec3(0.16, 0.13, 0.065), vec3(0.075, 0.085, 0.045), smoothstep(0.1, 0.9, depth));
        bed *= 0.7 + 0.6 * texture(uNoise, xz * 0.21).b;
        vec3 deep = mix(vec3(0.012, 0.040, 0.046), vec3(0.085, 0.056, 0.030), uFlood);
        float sh = sunShadow(vP, vec3(0.0, 1.0, 0.0));
        float cl = cloudCover(xz);
        float vis = sh * (1.0 - 0.72 * cl) * (1.0 - 0.3 * uSmog);
        vec3 body = mix(bed, deep, 1.0 - exp(-depth * 1.35));
        body *= uSkyAmb * 0.9 + uSunCol * 0.10 * vis + 0.12;
        body = mix(body, vec3(0.030, 0.026, 0.022) * 2.0, uSmog * 0.45);

        float ndv = max(dot(N, V), 0.0);
        float F = 0.055 + 0.945 * pow(1.0 - ndv, 4.0);
        vec3 col = mix(body, refl * vec3(0.93, 0.95, 0.98), F);
        col *= 1.0 - 0.14 * cl;

        // sun path: a broad glitter lane of individual facets flashing
        vec3 R = reflect(-V, N);
        float rs = max(dot(R, uSunDir), 0.0);
        col += uSunCol * (pow(rs, 520.0) * 3.2 + pow(rs, 80.0) * 0.14) * vis;
        vec2 rq = vec2(xz.x + g2.x * 1.4, xz.y + g2.y * 1.4);
        vec2 cellS = vec2(0.62, 1.9);
        rq.x += hash11(floor(rq.y * cellS.y)) * 7.0;            // break up the rows
        vec2 cid = floor(rq * cellS);
        float tick = floor(uTime * 11.0 + hash12(cid) * 7.0);
        float h0 = hash13(vec3(cid, tick));
        float spark = step(0.955, h0);
        vec2 jit = vec2(hash13(vec3(cid + 3.1, tick)), hash13(vec3(cid + 7.7, tick))) - 0.5;
        vec2 cf = fract(rq * cellS) - 0.5 - jit * 0.62;
        spark *= (1.0 - smoothstep(0.05, 0.30, length(cf * vec2(0.72, 1.25)))) * (0.2 + 1.3 * fract(h0 * 91.7));
        spark *= smoothstep(0.40, 0.68, texture(uNoise, xz * vec2(0.013, 0.031) + vec2(uTime * 0.05, -uTime * 0.02)).g) * 1.35;
        vec3 R0 = reflect(-V, vec3(0.0, 1.0, 0.0));
        float lane = pow(max(dot(normalize(R0.xz), normalize(uSunDir.xz)), 0.0), 7.0);
        col += uSunCol * spark * (lane * 2.4 + pow(rs, 20.0) * 1.0 + 0.012) * vis;

        // wakes
        float wake = 0.0;
        for (int i = 0; i < 14; i++) {
          vec2 d = uWake[i].zw;
          float s = length(d);
          if (s < 0.01) continue;
          d /= s;
          vec2 rel = xz - uWake[i].xy;
          float along = -dot(rel, d);
          if (along < -3.0 || along > 26.0) continue;
          float side = abs(rel.x * d.y - rel.y * d.x);
          float spread = 0.9 + max(along, 0.0) * 0.17;
          float arms = (1.0 - smoothstep(0.0, 1.3, abs(side - spread))) * 0.55 + (1.0 - smoothstep(0.0, spread, side)) * 0.7;
          wake += arms * smoothstep(-3.0, 1.0, along) * pow(1.0 - smoothstep(0.0, 26.0, along), 1.6) * s;
        }
        float churn = texture(uNoise, xz * 0.19 + vec2(uTime * 0.31, -uTime * 0.12)).b * 0.6 + texture(uNoise, xz * 0.71 + uTime * 0.2).a * 0.4;
        wake = sat(wake) * smoothstep(0.40, 0.66, churn);
        float foam = (1.0 - smoothstep(0.02, 0.22, depth)) * smoothstep(0.52, 0.70, texture(uNoise, xz * 0.5 + vec2(uTime * 0.08, 0.0)).b) * 0.55;
        foam += uFlood * smoothstep(0.64, 0.86, texture(uNoise, vec2(fl.x * 0.021 - uTime * 0.23, fl.y * 0.09)).g * 0.6 + texture(uNoise, xz * 0.37 + uTime * 0.17).b * 0.4) * 0.28;
        col = mix(col, vec3(0.72, 0.70, 0.68) * (uSkyAmb + uSunCol * 0.15 * vis), sat(wake * 0.65 + foam));
        // city lamps shiver on the water
        float quay = (1.0 - smoothstep(0.0, 9.0, abs(hs.y))) * inMap;
        col += vec3(0.8, 0.42, 0.16) * uLit * quay * smoothstep(0.6, 0.85, texture(uNoise, vec2(xz.x * 0.21, xz.y * 0.035 + uTime * 0.3)).b) * 0.5;
        float shore = smoothstep(-0.06, 0.12, mix(3.0, vP.y - hs.x, inMap));
        col = mix(vec3(0.10, 0.075, 0.045), col, 0.4 + 0.6 * shore);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  waterMesh = new THREE.Mesh(g, waterMat);
  waterMesh.frustumCulled = false;
  scene.add(waterMesh);
  return waterMesh;
}

function waterLevel(t) {
  const up = smooth(BEATS.floodUp[0], BEATS.floodUp[1], t), down = smooth(BEATS.floodDown[0], BEATS.floodDown[1], t);
  return 1.75 * up * (1 - down);
}
