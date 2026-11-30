// ───────────────────────────── water surfaces ─────────────────────────────
const waterU = {
  uReflTex: { value: null },
  uReflMat: { value: new THREE.Matrix4() },
};

function buildWaterMesh() {
  // distance (in cells) from every water cell to the nearest land cell
  const dist = new Float32Array(TW * TH).fill(99);
  const q = [];
  for (let z = TG.z0; z < TG.z1; z++)
    for (let x = TG.x0; x < TG.x1; x++) {
      if (!isWaterCell(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        if (isLandCell(x + dx, z + dz) && !isWaterCell(x + dx, z + dz)) { dist[gi(x, z)] = 0.5; q.push([x, z]); break; }
    }
  for (let h = 0; h < q.length; h++) {
    const [x, z] = q[h];
    const d = dist[gi(x, z)];
    for (const [dx, dz, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, -1, 1.41], [1, -1, 1.41], [-1, 1, 1.41]]) {
      const nx = x + dx, nz = z + dz;
      if (isWaterCell(nx, nz) && dist[gi(nx, nz)] > d + c) { dist[gi(nx, nz)] = d + c; q.push([nx, nz]); }
    }
  }
  const pos = [], shore = [], index = [];
  const vmap = new Map();
  const vert = (x, z) => {
    const k = (x + 500) * 2000 + (z + 500);
    let v = vmap.get(k);
    if (v !== undefined) return v;
    let sum = 0, n = 0, land = false;
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const cx = x + dx, cz = z + dz;
      if (isWaterCell(cx, cz)) { sum += dist[gi(cx, cz)]; n++; }
      else if (isLandCell(cx, cz)) land = true;
    }
    v = pos.length / 3;
    pos.push(x, WATER_Y, z);
    shore.push(land ? 0 : sum / n);
    vmap.set(k, v);
    return v;
  };
  for (let z = TG.z0; z < TG.z1; z++)
    for (let x = TG.x0; x < TG.x1; x++) {
      if (!isWaterCell(x, z)) continue;
      const a = vert(x, z), b = vert(x + 1, z), c = vert(x + 1, z + 1), d = vert(x, z + 1);
      index.push(a, c, b, a, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, makeWaterMaterial());
  mesh.receiveShadow = true;
  return mesh;
}

function makeWaterMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.0 });
  mat.envMapIntensity = 0.35;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.uniforms.uReflTex = waterU.uReflTex;
    sh.uniforms.uReflMat = waterU.uReflMat;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aShore;
        uniform mat4 uReflMat;
        varying float vShore;
        varying vec3 vW;
        varying vec4 vRefl;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShore = aShore;
        vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vRefl = uReflMat * vec4(vW, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        uniform sampler2D uReflTex;
        varying float vShore;
        varying vec3 vW;
        varying vec4 vRefl;
        float wh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wh(i), wh(i + vec2(1,0)), f.x), mix(wh(i + vec2(0,1)), wh(i + vec2(1,1)), f.x), f.y); }
        vec2 rippleGrad(vec2 p, float ph) {
          vec2 g = vec2(0.0);
          vec2 d; float k;
          d = vec2(0.83, 0.56); k = 0.55; g += d * cos(dot(p, d) * k + ph * 5.0) * 0.050;
          d = vec2(-0.45, 0.89); k = 0.91; g += d * cos(dot(p, d) * k + ph * 7.0 + 1.7) * 0.045;
          d = vec2(0.97, -0.24); k = 1.57; g += d * cos(dot(p, d) * k - ph * 11.0 + 4.1) * 0.030;
          d = vec2(0.21, 0.98); k = 2.31; g += d * cos(dot(p, d) * k + ph * 13.0 + 2.2) * 0.024;
          d = vec2(-0.91, -0.42); k = 3.40; g += d * cos(dot(p, d) * k + ph * 17.0 + 5.3) * 0.017;
          float w = wn(p * 0.23);
          g *= 0.55 + 0.9 * w;
          return g;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ph = uTime * 6.2831853 / 12.0;
        float sd = vShore;
        vec3 shallow = vec3(0.12, 0.70, 0.56);
        vec3 mid = vec3(0.012, 0.47, 0.47);
        vec3 deep = vec3(0.005, 0.25, 0.35);
        float dn = sd + (wn(vW.xz * 0.11) - 0.5) * 3.0;
        vec3 wc = mix(shallow, mid, smoothstep(0.6, 4.5, dn));
        wc = mix(wc, deep, smoothstep(5.0, 15.0, dn));
        // soft moving caustic net in the shallows
        vec2 cp = vW.xz * 0.62;
        float c1 = wn(cp + vec2(sin(ph * 2.0), cos(ph * 2.0)) * 0.9);
        float c2 = wn(cp * 1.31 - vec2(cos(ph * 3.0), sin(ph * 3.0)) * 0.8 + 7.0);
        float caust = pow(1.0 - abs(c1 - c2), 9.0);
        wc += vec3(0.10, 0.28, 0.22) * caust * (1.0 - smoothstep(0.5, 7.0, sd));
        // shore foam, two travelling lines
        float wob = wn(vW.xz * 0.9 + vec2(sin(ph * 3.0), cos(ph * 3.0))) ;
        float foam = smoothstep(0.85, 0.18, sd + (wob - 0.5) * 0.7);
        float band = smoothstep(0.22, 0.0, abs(sd - (1.5 + 0.55 * sin(ph * 4.0 + vW.x * 0.21 + vW.z * 0.17)))) * step(0.42, wn(vW.xz * 0.55 + 3.0));
        foam = max(foam * (0.45 + 0.55 * wob), band * 0.55);
        diffuseColor.rgb = mix(wc, vec3(0.86, 0.93, 0.92), clamp(foam, 0.0, 1.0));
        float foamAmt = clamp(foam, 0.0, 1.0);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec2 rg = rippleGrad(vW.xz, uTime * 6.2831853 / 12.0);
        vec3 wN = normalize(vec3(-rg.x, 1.0, -rg.y));
        normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
        nonPerturbedNormal = normal;`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(cameraPosition - vW);
          float ct = clamp(dot(V, wN), 0.0, 1.0);
          float fres = clamp(0.07 + 0.80 * pow(1.0 - ct, 2.8), 0.0, 0.7);
          vec4 rc = vRefl;
          rc.xy += rg * 0.55 * rc.w * 0.11;
          vec3 refl = texture2DProj(uReflTex, rc).rgb;
          outgoingLight = mix(outgoingLight, refl * vec3(0.72, 1.0, 0.97), fres * (1.0 - foamAmt));
          // golden glitter
          vec2 cell = floor(vW.xz * 1.7);
          float tw = wh(cell);
          float blink = pow(0.5 + 0.5 * sin(uTime * 6.2831853 / 12.0 * (14.0 + floor(wh(cell + 5.0) * 14.0)) + tw * 60.0), 24.0);
          float patchy = smoothstep(0.52, 0.8, wn(vW.xz * 0.06 + 21.0));
          outgoingLight += vec3(2.2, 1.55, 0.95) * step(0.978, tw) * blink * patchy * (1.0 - foamAmt);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'water';
  return mat;
}
