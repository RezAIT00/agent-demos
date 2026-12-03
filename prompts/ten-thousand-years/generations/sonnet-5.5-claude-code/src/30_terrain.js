// ------------------------------------------------------------------ terrain mesh + materials
const MESHES = { casters: [], reflectHide: [], mainOnly: [] };
const scene = new THREE.Scene();
const sceneFx = new THREE.Scene();   // transparent effects, drawn after the atmosphere pass

function registerMesh(mesh, { depth = null, shadow = true, reflect = true, parent = scene, reflectMesh = null } = {}) {
  mesh.frustumCulled = false;
  parent.add(mesh);
  if (shadow && depth) MESHES.casters.push({ mesh, main: mesh.material, depth });
  if (!reflect) MESHES.reflectHide.push(mesh);
  return mesh;
}

function axisSteps(bands, from, to) {
  const out = [from];
  let v = from;
  while (v < to - 1e-6) {
    let step = 50;
    for (const [lo, hi, s] of bands) if (v >= lo - 1e-6 && v < hi - 1e-6) { step = s; break; }
    v = Math.min(to, v + step);
    out.push(v);
  }
  return out;
}

const FOREST_DENSITY = (x, z) => {
  const n = fbm2(x * 0.018 + 41, z * 0.018 + 5, 3);
  return clamp(smooth(0.22, 0.44, n) + 0.15);
};

function buildTerrain(maskTex) {
  const xs = axisSteps([[-2800, -1400, 55], [-1400, -700, 22], [-700, -340, 8], [-340, -200, 3.2], [-200, -60, 1.6], [-60, 30, 1.0], [30, 190, 1.6], [190, 340, 3.2], [340, 700, 8], [700, 1400, 22], [1400, 2800, 55]], -2800, 2800);
  const zsPos = axisSteps([[-60, 30, 3], [30, 60, 1.2], [60, 130, 0.9], [130, 220, 1.4], [220, 500, 2.2], [500, 900, 7], [900, 1600, 17], [1600, 4200, 55]], -40, 4000);
  const zs = zsPos.map((v) => -v);
  const nx = xs.length, nzz = zs.length;
  const pos = new Float32Array(nx * nzz * 3);
  const info = new Float32Array(nx * nzz * 3); // forest, bank distance, side
  const H = new Float32Array(nx * nzz);
  for (let j = 0; j < nzz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = xs[i], z = zs[j], k = j * nx + i;
      const h = terrainHeight(x, z);
      H[k] = h;
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      const r = riverInfo(x, z);
      let f = FOREST_DENSITY(x, z);
      if (r.side > 0 && z > -150 && x > -70 && x < 60) f *= 0.05;     // meadow by the river
      if (r.side > 0 && z > -80) f *= 0.12;
      info[k * 3] = f * smooth(1.5, 9, r.e);
      info[k * 3 + 1] = r.e;
      info[k * 3 + 2] = r.side;
    }
  }
  const idx = [];
  for (let j = 0; j < nzz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // make sure normals point up
  const nrm = geo.attributes.normal.array;
  for (let i = 0; i < nrm.length; i += 3) if (nrm[i + 1] < 0) { nrm[i] *= -1; nrm[i + 1] *= -1; nrm[i + 2] *= -1; }

  const mat = shaderMat({
    uniforms: {
      ...G,
      uM1: { value: maskTex[0] }, uM2: { value: maskTex[1] }, uM3: { value: maskTex[2] },
      uBoulder: { value: new THREE.Vector2(BOULDER_POS.x, BOULDER_POS.z) },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aInfo;
      uniform float uClipY;
      varying vec3 vP; varying vec3 vN; varying vec3 vInfo;
      void main() {
        vP = position; vN = normal; vInfo = aInfo;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      uniform sampler2D uM1; uniform sampler2D uM2; uniform sampler2D uM3;
      uniform float uLit;
      uniform vec2 uBoulder;
      varying vec3 vP; varying vec3 vN; varying vec3 vInfo;

      float ramp(float a, float b) { return smoothstep(a, b, uTime); }
      float stripes(float u, float duty) {
        float w = fwidth(u) * 1.0 + 1e-4;
        float f = fract(u);
        float s = smoothstep(duty - w, duty + w, f) * (1.0 - smoothstep(1.0 - w, 1.0, f));
        return mix(s, 1.0 - duty, sat(w * 2.0 - 0.4));
      }

      void main() {
        if (vP.y < uClipY) discard;
        vec2 xz = vP.xz;
        vec4 na = nz(xz * 0.0031);
        vec4 nb = nz(xz * 0.019 + 0.3);
        vec4 nc = nz(xz * 0.11 + 0.7);
        vec4 nd = nz(xz * 0.57);
        vec3 N = normalize(vN);
        float forest = vInfo.x, e = vInfo.y;

        vec3 grassGreen = vec3(0.105, 0.135, 0.032);
        vec3 grassGold = vec3(0.30, 0.205, 0.058);
        vec3 grassDeep = vec3(0.045, 0.078, 0.022);
        vec3 col = mix(grassGreen, grassGold, smoothstep(0.38, 0.68, nb.r * 0.65 + nc.g * 0.35));
        col = mix(col, grassDeep, smoothstep(0.52, 0.74, na.g * 0.5 + nb.b * 0.5));
        col = mix(col, vec3(0.16, 0.12, 0.05), smoothstep(0.62, 0.8, nc.r) * 0.55);
        col *= 0.72 + 0.62 * nd.g;
        // forest floor and distant canopy
        float dist = length(vP - uCamPos);
        float canopy = forest * smoothstep(700.0, 1500.0, dist);
        col = mix(col, vec3(0.030, 0.042, 0.018) * (0.7 + 0.8 * nc.a), forest * 0.78);
        col = mix(col, vec3(0.036, 0.062, 0.030) * (0.45 + 1.4 * nz(xz * 0.043).g), canopy);
        // banks
        float mud = 1.0 - smoothstep(0.18, 0.95, vP.y + (nc.g - 0.5) * 0.7);
        mud *= 1.0 - smoothstep(6.0, 12.0, e);
        col = mix(col, mix(vec3(0.145, 0.108, 0.066), vec3(0.30, 0.235, 0.15), nd.r) * (0.7 + 0.6 * nc.b), mud);
        col *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.35, vP.y));
        // rock
        float rock = smoothstep(0.80, 0.60, N.y + (nc.r - 0.5) * 0.25);
        col = mix(col, vec3(0.17, 0.14, 0.115) * (0.6 + 0.9 * nc.g), rock * 0.85);

        vec3 emissive = vec3(0.0);
        vec2 muv = (xz - vec2(${MASK.x0.toFixed(1)}, ${MASK.z0.toFixed(1)})) / vec2(${(MASK.x1 - MASK.x0).toFixed(1)}, ${(MASK.z1 - MASK.z0).toFixed(1)});
        if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) {
          vec4 m1 = texture(uM1, muv);
          vec4 m2 = texture(uM2, muv);
          vec4 m3 = texture(uM3, muv);
          vec4 m2n = texelFetch(uM2, ivec2(muv * ${MASK.n.toFixed(1)}), 0);
          float back = ramp(49.3 + nb.g * 3.4, 52.2 + nb.g * 3.4);   // nature reclaims everything
          float alive = 1.0 - back;
          float clearT = m2.r * 40.0 + 7.0;
          float cleared = (m2.r > 0.002 ? smoothstep(clearT, clearT + 0.9, uTime) : 0.0) * alive;
          vec3 trampled = mix(vec3(0.20, 0.155, 0.062), vec3(0.17, 0.115, 0.058), smoothstep(0.4, 0.66, nc.r));
          trampled = mix(trampled, vec3(0.13, 0.15, 0.045), smoothstep(0.5, 0.7, nb.g));
          trampled *= 0.75 + 0.55 * nd.b;
          col = mix(col, trampled, cleared * (1.0 - mud * 0.6));

          // field strips: plowed, green, gold, cycling with the seasons
          float fid = floor(m2n.a * 255.0 + 0.5);
          if (fid > 0.5) {
            float h1 = hash11(fid * 7.13);
            float on = smoothstep(9.6 + h1 * 2.4, 10.4 + h1 * 2.4, uTime) * (1.0 - smoothstep(31.4 + h1, 33.0 + h1, uTime));
            if (on > 0.0) {
              float ph = fract(uTime / 3.1 + h1);
              vec3 brown = vec3(0.145, 0.078, 0.035), green = vec3(0.12, 0.215, 0.035), gold = vec3(0.50, 0.33, 0.065);
              vec3 fc = brown;
              fc = mix(fc, green, smoothstep(0.24, 0.36, ph));
              fc = mix(fc, gold, smoothstep(0.58, 0.70, ph));
              fc = mix(fc, brown, smoothstep(0.92, 0.99, ph));
              float ang = m3.r * 3.14159;
              float u = dot(xz, vec2(cos(ang), sin(ang))) / 1.7;
              float fur = stripes(u, 0.45);
              fc *= mix(0.72, 1.16, fur);
              fc *= 0.85 + 0.3 * nd.a;
              col = mix(col, fc, on);
            }
          }
          // dirt paths
          float vpath = m1.r * ramp(9.0, 11.2) * (1.0 - ramp(31.8, 33.4)) * alive;
          col = mix(col, vec3(0.36, 0.25, 0.135) * (0.75 + 0.5 * nd.r), vpath);
          // town ground
          float town = m2.g * ramp(16.0, 18.6) * alive * (1.0 - ramp(32.2, 33.6));
          col = mix(col, mix(vec3(0.185, 0.135, 0.085), vec3(0.24, 0.20, 0.145), nc.g) * (0.75 + 0.5 * nd.g), town * 0.9);
          // cobbles
          float cob = m1.g * ramp(17.0, 19.2) * (1.0 - ramp(32.2, 33.6)) * alive;
          vec2 cq = xz * 1.5 + (nc.rg - 0.5) * 1.6;
          float cobT = hash12(floor(cq));
          float cobAA = sat(1.0 - fwidth(cq.x) * 1.3);
          col = mix(col, vec3(0.285, 0.235, 0.185) * (0.82 + 0.36 * mix(0.5, cobT, cobAA)), cob);
          float plaza = m2.b * ramp(17.4, 19.0) * alive * (1.0 - ramp(32.4, 33.8));
          col = mix(col, vec3(0.42, 0.34, 0.235) * (0.85 + 0.3 * nd.r), plaza);
          // rail ballast and sleepers
          float rail = m3.g * ramp(24.2, 25.4) * (1.0 - ramp(39.8, 41.4)) * alive;
          col = mix(col, vec3(0.075, 0.062, 0.052) * (0.6 + 0.9 * nd.b), rail);
          // soot from the mills
          float soot = (m3.a * 0.8 + m2.g * 0.35) * ramp(24.6, 28.0) * (1.0 - ramp(32.0, 34.0));
          col = mix(col, vec3(0.052, 0.040, 0.033) * (0.7 + 0.7 * nc.b), soot * 0.72);
          // modern city: paving, asphalt, parks
          vec2 mc = (xz - vec2(-40.0, -262.0)) / vec2(148.0, 100.0);
          float city = (1.0 - smoothstep(0.85, 1.08, length(mc) + (nb.r - 0.5) * 0.25)) * smoothstep(5.0, 8.0, e) * (vInfo.z < 0.0 ? 1.0 : 0.0);
          float modern = ramp(32.3, 34.2) * alive;
          vec3 paving = mix(vec3(0.255, 0.225, 0.20), vec3(0.34, 0.30, 0.26), nb.b);
          paving *= 0.9 + 0.2 * hash12(floor(xz / 3.0));
          col = mix(col, paving, city * modern);
          col = mix(col, vec3(0.042, 0.040, 0.043) * (0.85 + 0.3 * nd.g), m1.b * modern);
          float park = m3.b * modern;
          col = mix(col, vec3(0.085, 0.145, 0.032) * (0.7 + 0.6 * nd.g), park);
          // future: pale composite plazas and cyan guide lines
          float fut = ramp(40.4, 42.4) * alive;
          col = mix(col, mix(vec3(0.43, 0.42, 0.40), vec3(0.10, 0.17, 0.052), smoothstep(0.46, 0.54, nb.g)), city * fut * 0.75 * (1.0 - m1.b));
          float glowOn = ramp(41.2, 42.6) * (1.0 - smoothstep(48.2 + nc.r * 1.5, 48.35 + nc.r * 1.5, uTime));
          emissive += vec3(0.10, 0.85, 1.05) * m1.a * glowOn * 1.7;
          // lamplight pooling on the streets
          float streetLit = max(m1.g * cob, m1.b * modern) * uLit;
          emissive += vec3(0.55, 0.30, 0.10) * streetLit * 0.10 * (0.4 + nc.g);
        }

        // detail normal
        vec2 g = vec2(nz(xz * 0.23).r - nz(xz * 0.23 + vec2(0.004, 0.0)).r, nz(xz * 0.23).r - nz(xz * 0.23 + vec2(0.0, 0.004)).r);
        vec3 n = normalize(N + vec3(g.x, 0.0, g.y) * 3.2 + vec3(nd.r - 0.5, 0.0, nd.g - 0.5) * 0.35);

        // season flicker
        float up = sat(N.y);
        col = mix(col, col * vec3(1.75, 1.05, 0.42) + vec3(0.025, 0.012, 0.0), uSeason.x * 0.55);
        col = mix(col, vec3(dot(col, vec3(0.35, 0.5, 0.15))) * vec3(1.15, 0.95, 0.72), uSeason.y * 0.55);
        col = mix(col, vec3(0.60, 0.64, 0.74), uSeason.z * 0.55 * smoothstep(0.35, 0.65, nc.g + nb.a * 0.4) * up);

        vec3 V = normalize(uCamPos - vP);
        float sh = sunShadow(vP, N);
        float ao = 1.0 - forest * 0.35;
        // darken around the foot of the boulder
        ao *= 0.45 + 0.55 * smoothstep(2.8, 7.0, length(xz - uBoulder));
        vec3 c = litSurface(col, n, vP, V, 0.9, 0.0, ao, 0.35, 0.30, sh);
        c += col * uSunCol * pow(sat(dot(-V, uSunDir)), 5.0) * 0.18 * sh * (1.0 - rock); // grazing glow through the grass
        c += emissive;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const depth = shaderMat({
    side: THREE.DoubleSide,
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`,
  });
  return registerMesh(new THREE.Mesh(geo, mat), { depth });
}

// ------------------------------------------------------------------ distant mountains (never change)
function buildMountains() {
  const layers = [
    { z0: -3300, z1: -4300, x: 7200, base: 30, amp: 190, f: 0.0011, seed: 4.2, col: [0.040, 0.060, 0.052], snow: 0 },
    { z0: -4700, z1: -6600, x: 9800, base: 60, amp: 470, f: 0.00072, seed: 9.1, col: [0.075, 0.085, 0.12], snow: 1 },
    { z0: -7400, z1: -9800, x: 14000, base: 120, amp: 640, f: 0.00048, seed: 2.7, col: [0.09, 0.11, 0.17], snow: 1 },
  ];
  for (const L of layers) {
    const nx = 700, nz2 = 70;
    const geo = new THREE.PlaneGeometry(1, 1, nx, nz2);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) + 0.5, v = p.getY(k) + 0.5;
      const x = (u - 0.5) * 2 * L.x;
      const z = lerp(L.z0, L.z1, v);
      const env = Math.pow(Math.sin(Math.PI * clamp(v * 0.94 + 0.03)), 1.3);
      const big = 0.45 + 1.05 * fbm2(x * L.f * 0.42 + L.seed, 3.3, 3);
      const r = ridged2(x * L.f + L.seed, z * L.f * 1.6 + L.seed, 6);
      const saddle = 0.78 + 0.22 * smooth(0.1, 0.5, Math.abs(Math.atan2(x, -z)));
      const h = env * (L.base + L.amp * r * big * saddle) - 12 * (1 - env);
      p.setXYZ(k, x, h, z);
    }
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal.array;
    for (let i = 0; i < nrm.length; i += 3) if (nrm[i + 1] < 0) { nrm[i] *= -1; nrm[i + 1] *= -1; nrm[i + 2] *= -1; }
    const mat = shaderMat({
      uniforms: { ...G, uCol: { value: V3(...L.col) }, uSnow: { value: L.snow }, uTop: { value: L.base + L.amp * 0.9 } },
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: GLSL_COMMON + /* glsl */`
        uniform vec3 uCol; uniform float uSnow; uniform float uTop;
        varying vec3 vP; varying vec3 vN;
        void main() {
          if (vP.y < uClipY) discard;
          vec3 N = normalize(vN);
          vec4 a = nz(vP.xz * 0.0013), b = nz(vec2(vP.x + vP.z, vP.y * 2.2) * 0.0047);
          N = normalize(N + vec3(b.r - 0.5, (b.g - 0.5) * 0.5, b.b - 0.5) * 0.9);
          vec3 col = uCol * (0.65 + 0.75 * a.g) * (0.8 + 0.4 * b.a);
          float snow = uSnow * smoothstep(uTop * 0.55, uTop * 0.80, vP.y + (a.r - 0.5) * 220.0) * smoothstep(0.25, 0.6, N.y + (b.g - 0.5) * 0.5);
          col = mix(col, vec3(0.62, 0.66, 0.80), snow);
          float ndl = max(dot(N, uSunDir), 0.0);
          vec3 amb = mix(vec3(0.16, 0.18, 0.28), vec3(0.45, 0.55, 0.90), sat(N.y));
          vec3 c = col * (uSunCol * ndl * 0.85 + amb);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    registerMesh(new THREE.Mesh(geo, mat), { shadow: false });
  }
}
