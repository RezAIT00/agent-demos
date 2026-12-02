// ── ball-of-water refraction warp ────────────────────────────────────────────
// Interior geometry is rasterised at the place where it APPEARS through the glass.
// For concentric shells n·r·sin(θ) is invariant, so a camera ray with impact parameter b
// travels through the water as a straight line with impact parameter b/1.333. We solve,
// per vertex, for the entry point whose refracted ray passes through the vertex (Newton).
const WARP = { uWarpCam: { value: V3(0, 0, 10) }, uWarpCtr: { value: V3() }, uPixel: { value: 1 } };
const GLSL_WARP = /* glsl */`
uniform vec3 uWarpCam;
uniform vec3 uWarpCtr;
vec3 sgWarp(vec3 wp) {
  const float N = 1.333;
  vec3 C = uWarpCam - uWarpCtr;
  vec3 P = wp - uWarpCtr;
  float D = length(C);
  vec3 e1 = C / D;
  float px = dot(P, e1);
  vec3 perp = P - e1 * px;
  float py = length(perp);
  if (py < 1e-5) return wp;
  vec3 e2 = perp / py;
  float b = clamp(py * N / (1.0 + 0.24 * max(-px, 0.0)), 0.0, 0.985);
  for (int i = 0; i < 7; i++) {
    float d = asin(b) - asin(b / N) - asin(b / D);
    float cd = cos(d), sd = sin(d);
    float f = py * cd - px * sd - b / N;
    float dd = inversesqrt(1.0 - b * b) - inversesqrt(N * N - b * b) - inversesqrt(D * D - b * b);
    float fp = (-py * sd - px * cd) * dd - 1.0 / N;
    b = clamp(b - f / min(fp, -0.05), 0.0, 0.9992);
  }
  if (b > 0.8) b = 0.8 + 0.165 * (1.0 - exp(-(b - 0.8) / 0.165));
  float phi = asin(b) - asin(b / D);
  vec3 S = e1 * cos(phi) + e2 * sin(phi);
  vec3 toS = S - C;
  float lenS = length(toS);
  float along = length(P - S);
  return uWarpCtr + C + toS / lenS * (lenS + along);
}
`;
const WARP_PROJECT = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 sgW = modelMatrix * mvPosition;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * viewMatrix * vec4( sgWarp( sgW.xyz ), 1.0 );
`;

const GLSL_NOISE = /* glsl */`
float sgHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sgNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sgHash(i), sgHash(i + vec3(1,0,0)), f.x), mix(sgHash(i + vec3(0,1,0)), sgHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sgHash(i + vec3(0,0,1)), sgHash(i + vec3(1,0,1)), f.x), mix(sgHash(i + vec3(0,1,1)), sgHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float sgFbm(vec3 x) { return 0.57 * sgNoise(x) + 0.29 * sgNoise(x * 2.07 + 3.1) + 0.14 * sgNoise(x * 4.13 + 7.7); }
`;

// surface detail snippets: [colour modulation, bump height expression, bump strength]
const DETAILS = {
  none: ['', '', 0],
  grain: ['diffuseColor.rgb *= 0.88 + 0.24 * sgFbm(vObj * 190.0);', 'sgNoise(vObj * 300.0)', 0.00035],
  wood: [`{ float w = sgFbm(vObj * vec3(95.0, 22.0, 95.0)); float s = sgNoise(vObj * vec3(420.0, 55.0, 420.0));
            diffuseColor.rgb *= 0.66 + 0.56 * w + 0.2 * s; }`, '(sgNoise(vObj * vec3(380.0, 60.0, 380.0)))', 0.0006],
  plaster: ['diffuseColor.rgb *= 0.86 + 0.26 * sgFbm(vObj * 65.0);', 'sgFbm(vObj * 150.0)', 0.0011],
  stone: [`{ float m = sgFbm(vObj * 120.0); diffuseColor.rgb *= 0.62 + 0.74 * m;
             diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.68, 0.8, sgNoise(vObj * 330.0)); }`, 'sgFbm(vObj * 170.0)', 0.0022],
  snow: ['diffuseColor.rgb *= 0.955 + 0.075 * sgFbm(vObj * 42.0);', '(sgFbm(vObj * 70.0) + 0.35 * sgNoise(vObj * 260.0))', 0.0017],
  fabric: ['diffuseColor.rgb *= 0.84 + 0.2 * sgNoise(vObj * 600.0) + 0.1 * sin(vObj.y * 1500.0);', 'sgNoise(vObj * 520.0)', 0.0004],
  bark: ['diffuseColor.rgb *= 0.55 + 0.9 * sgFbm(vObj * vec3(260.0, 45.0, 260.0));', 'sgFbm(vObj * vec3(240.0, 50.0, 240.0))', 0.0016],
  fur: ['diffuseColor.rgb *= 0.78 + 0.44 * sgNoise(vObj * vec3(520.0, 900.0, 520.0));', 'sgNoise(vObj * 640.0)', 0.0006],
  walnut: [`{ vec3 q = vObj; float warp = sgFbm(q * vec3(3.1, 7.0, 3.1)) * 2.6;
             float ang = atan(q.x, q.z);
             float ring = sin(q.y * 62.0 + warp * 7.0 + sin(ang * 3.0 + warp * 2.0) * 2.2);
             float fine = sgNoise(vec3(ang * 150.0, q.y * 22.0 + warp * 9.0, length(q.xz) * 40.0));
             float fig = sgFbm(vec3(ang * 4.0, q.y * 13.0 + warp * 2.0, 1.7));
             float pore = smoothstep(0.62, 0.9, sgNoise(vec3(ang * 330.0, q.y * 55.0 + warp * 20.0, 2.0)));
             diffuseColor.rgb *= (0.40 + 0.52 * smoothstep(-0.6, 0.9, ring) + 0.34 * fine + 0.72 * smoothstep(0.33, 0.76, fig) - 0.14) * (1.0 - 0.38 * pore); }`, 'sgNoise(vObj * vec3(150.0, 30.0, 150.0))', 0.00016],
};

function sgMaterial(opts, { warp = true, detail = 'none', sparkle = false, skirt = false, key = '' } = {}) {
  const Cls = opts.clearcoat !== undefined || opts.sheen !== undefined ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Cls(Object.assign({ vertexColors: true }, opts));
  const [colCode, bumpExpr, bumpAmt] = DETAILS[detail];
  m.onBeforeCompile = (sh) => {
    if (warp) Object.assign(sh.uniforms, WARP);
    sh.vertexShader = 'attribute float aAO;\nvarying float vAO;\nvarying vec3 vObj;\n' + (warp ? GLSL_WARP : '') + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAO = aAO;
        #ifdef USE_INSTANCING
          vObj = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vObj = transformed;
        #endif`);
    if (warp) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', WARP_PROJECT);
    let fs = 'varying float vAO;\nvarying vec3 vObj;\n' + GLSL_NOISE + sh.fragmentShader;
    if (colCode) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + colCode);
    if (bumpAmt > 0) {
      fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float bh = ${bumpExpr} * ${bumpAmt.toFixed(5)};
        vec3 sdx = dFdx(-vViewPosition), sdy = dFdy(-vViewPosition);
        vec3 r1 = cross(sdy, normal), r2 = cross(normal, sdx);
        float det = dot(sdx, r1);
        vec3 grd = sign(det) * (dFdx(bh) * r1 + dFdy(bh) * r2);
        normal = normalize(abs(det) * normal - grd);
      }`);
    }
    fs = fs.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      {
        float ao = clamp(vAO, 0.0, 1.0);
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.indirectSpecular *= ao * ao;
        reflectedLight.directDiffuse *= mix(1.0, ao, 0.42);
        reflectedLight.directSpecular *= ao;
      }`);
    if (sparkle) {
      fs = fs.replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      {
        vec3 cell = floor(vObj * 310.0);
        float hs = sgHash(cell);
        if (hs > 0.962) {
          vec3 jit = vec3(sgHash(cell + 11.0), sgHash(cell + 23.0), sgHash(cell + 37.0)) - 0.5;
          vec3 fn = normalize(normal + jit * 1.25);
          vec3 rv = reflect(-geometryViewDir, fn);
          float gl = 0.0;
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) gl += pow(max(dot(rv, directionalLights[i].direction), 0.0), 70.0);
          vec3 cf = fract((vObj * 310.0)) - 0.5;
          gl *= smoothstep(0.62, 0.2, length(cf));
          outgoingLight += vec3(1.0, 0.97, 0.94) * gl * 3.2 * clamp(vAO, 0.0, 1.0);
        }
      }
      #endif
      #include <opaque_fragment>`);
    }
    if (skirt) {
      // snow banked down to the collar glows a little from within, so it never reads as grit
      fs = fs.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(0.062, 0.084, 0.150) * smoothstep(-0.455, -0.53, vObj.y);
      #include <opaque_fragment>`);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `sg-${warp}-${detail}-${sparkle}-${skirt}-${key}`;
  return m;
}
// unlit HDR (lamps, bulbs, glowing panes)
function sgGlow(opts, { warp = true } = {}) {
  const m = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, opts));
  m.onBeforeCompile = (sh) => {
    if (!warp) return;
    Object.assign(sh.uniforms, WARP);
    sh.vertexShader = GLSL_WARP + sh.vertexShader.replace('#include <project_vertex>', WARP_PROJECT);
  };
  m.customProgramCacheKey = () => `sgglow-${warp}`;
  m.userData.noCast = true;
  return m;
}

// every mesh drawn with an sgMaterial needs the aAO attribute
function ensureAO(root) {
  root.traverse((o) => {
    if (o.isMesh && !o.geometry.attributes.aAO) {
      const n = o.geometry.attributes.position.count;
      o.geometry.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    }
    if (o.isMesh && !o.geometry.attributes.color) colorize(o.geometry, 0xffffff);
  });
}

// ── canvas textures ──────────────────────────────────────────────────────────
function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// feathery window frost: recursive ice ferns
function drawFern(g, x, y, ang, len, wid, depth, rnd, alpha) {
  if (len < 3 || depth < 0) return;
  const steps = Math.max(3, Math.floor(len / 7));
  const seg = len / steps;
  let a = ang;
  const bend = (rnd() - 0.5) * 0.09;
  for (let i = 0; i < steps; i++) {
    const nx = x + Math.cos(a) * seg, ny = y + Math.sin(a) * seg;
    const f = 1 - i / steps;
    g.strokeStyle = `rgba(228,240,255,${alpha * (0.35 + 0.65 * f)})`;
    g.lineWidth = Math.max(0.6, wid * f);
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    x = nx; y = ny; a += bend + (rnd() - 0.5) * 0.12;
    if (depth > 0 && i % 1 === 0 && i > 0) {
      const bl = len * 0.42 * f * (0.55 + rnd() * 0.6);
      drawFern(g, x, y, a + 0.95 + (rnd() - 0.5) * 0.2, bl, wid * 0.55, depth - 1, rnd, alpha * 0.82);
      drawFern(g, x, y, a - 0.95 + (rnd() - 0.5) * 0.2, bl * (0.6 + rnd() * 0.5), wid * 0.55, depth - 1, rnd, alpha * 0.82);
    }
  }
}
function drawFrost(g, W, H, rnd, amount = 1, thick = 1) {
  g.lineCap = 'round';
  const corners = [[0, 0, 0.78], [W, 0, 2.36], [0, H, -0.78], [W, H, -2.36]];
  corners.forEach(([cx, cy, a], ci) => {
    const strength = ci >= 2 ? 1.0 : 0.46;
    const R = Math.min(W, H) * 0.5 * strength * amount;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.15);
    gr.addColorStop(0, 'rgba(215,232,255,0.52)'); gr.addColorStop(0.3, 'rgba(205,226,255,0.17)'); gr.addColorStop(1, 'rgba(200,222,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 11; i++) {
      const aa = a + (rnd() - 0.5) * 1.55;
      drawFern(g, cx + Math.cos(aa) * 8 * rnd(), cy + Math.sin(aa) * 8 * rnd(), aa, R * (0.35 + rnd() * 0.75), 3.2 * thick, 2, rnd, Math.min(0.95, 0.52 * thick));
    }
    for (let i = 0; i < 1400 * strength; i++) {
      const r = Math.pow(rnd(), 1.6) * R * 1.1, t = rnd() * TAU;
      g.fillStyle = `rgba(232,243,255,${0.15 + rnd() * 0.35})`;
      g.fillRect(cx + Math.cos(t) * r, cy + Math.sin(t) * r, 1.4, 1.4);
    }
  });
  // thin frozen rim along the bottom edge
  const gb = g.createLinearGradient(0, H, 0, H * 0.86);
  gb.addColorStop(0, 'rgba(210,230,255,0.42)'); gb.addColorStop(1, 'rgba(210,230,255,0)');
  g.fillStyle = gb; g.fillRect(0, H * 0.86, W, H * 0.14);
  for (let x = 10; x < W; x += 16 + rnd() * 26) drawFern(g, x, H, -PI / 2 + (rnd() - 0.5) * 0.9, 20 + rnd() * 60 * amount, 2, 1, rnd, 0.4);
}

// ── procedural studio environment (reflections on brass, wood, ice, baubles) ──
function makeStudioEnv(renderer) {
  const sc = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vD;
      float box(vec3 d, vec3 c, vec2 half_, float soft) {
        c = normalize(c); vec3 r = normalize(cross(vec3(0,1,0), c)); vec3 u = cross(c, r);
        float z = dot(d, c); if (z < 0.05) return 0.0;
        vec2 q = abs(vec2(dot(d, r), dot(d, u)) / z) - half_;
        return 1.0 - smoothstep(0.0, soft, max(q.x, q.y));
      }
      void main() {
        vec3 d = normalize(vD);
        vec3 col = mix(vec3(0.055,0.032,0.022), vec3(0.030,0.040,0.075), smoothstep(-0.5, 0.35, d.y));
        col += vec3(0.30,0.42,0.80) * box(d, vec3(0.15,0.35,-1.0), vec2(0.55,0.5), 0.15) * 0.85;
        col += vec3(1.0,0.50,0.18) * exp(-pow(distance(d, normalize(vec3(-1.0,-0.05,0.35))) / 0.42, 2.0)) * 3.2;
        col += vec3(1.0,0.86,0.68) * box(d, vec3(0.55,0.6,0.58), vec2(0.34,0.22), 0.25) * 2.0;
        col += vec3(0.70,0.80,1.0) * box(d, vec3(-0.6,0.55,0.58), vec2(0.16,0.3), 0.12) * 1.6;
        col += vec3(1.0,0.62,0.25) * exp(-pow(distance(d, normalize(vec3(0.95,0.05,-0.15))) / 0.12, 2.0)) * 7.0;
        col += vec3(0.9,0.75,0.55) * smoothstep(0.7, 1.0, d.y) * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(sc, 0.02);
  pm.dispose();
  return rt.texture;
}
