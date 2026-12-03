/* ============================ GRAPHICS ============================ */
let renderer, scene, camera, viewScene, viewCamera, distortScene;
const MAT = {};
const TEX = {};

const QUALITY = [
  { name: 'Low', pr: 0.75, msaa: 0, shadow: 1024, bloomLevels: 4, particles: 0.5 },
  { name: 'Medium', pr: 1.0, msaa: 2, shadow: 2048, bloomLevels: 5, particles: 0.8 },
  { name: 'High', pr: 1.0, msaa: 4, shadow: 2048, bloomLevels: 5, particles: 1.0 },
];

function initRenderer() {
  const canvas = document.getElementById('game');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  renderer.autoClear = false;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a0d12, 0.0046);
  camera = new THREE.PerspectiveCamera(82, innerWidth / innerHeight, 0.08, 2200);
  camera.rotation.order = 'YXZ';
  viewScene = new THREE.Scene();
  viewCamera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.02, 20);
  viewCamera.rotation.order = 'YXZ';
  distortScene = new THREE.Scene();
}

/* ---------- procedural textures ---------- */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function canvasTexture(cv, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function normalFromHeight(hc, strength) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/* One layout, drawn three ways: albedo, height and roughness stay registered. */
function makePanelSet(seed, base, size = 512, split = 4) {
  const rng = mulberry32(seed);
  const rects = [];
  (function sub(x, y, w, h, depth) {
    if (depth >= split || (depth > 1 && rng() < 0.28) || w < 70 || h < 70) { rects.push([x, y, w, h]); return; }
    if (w > h) { const s = Math.floor(w * (0.35 + rng() * 0.3)); sub(x, y, s, h, depth + 1); sub(x + s, y, w - s, h, depth + 1); }
    else { const s = Math.floor(h * (0.35 + rng() * 0.3)); sub(x, y, w, s, depth + 1); sub(x, y + s, w, h - s, depth + 1); }
  })(0, 0, size, size, 0);

  const A = makeCanvas(size, size), Hc = makeCanvas(size, size), R = makeCanvas(size, size);
  const a = A.getContext('2d'), h = Hc.getContext('2d'), r = R.getContext('2d');
  a.fillStyle = base; a.fillRect(0, 0, size, size);
  h.fillStyle = '#808080'; h.fillRect(0, 0, size, size);
  r.fillStyle = '#9a9a9a'; r.fillRect(0, 0, size, size);

  for (const [x, y, w, hh] of rects) {
    const tone = rng();
    a.fillStyle = tone < 0.5 ? `rgba(0,0,0,${(0.5 - tone) * 0.42})` : `rgba(255,255,255,${(tone - 0.5) * 0.14})`;
    a.fillRect(x, y, w, hh);
    const lv = 120 + (rng() * 26 | 0);
    h.fillStyle = `rgb(${lv},${lv},${lv})`; h.fillRect(x, y, w, hh);
    const rv = 110 + (rng() * 90 | 0);
    r.fillStyle = `rgb(${rv},${rv},${rv})`; r.fillRect(x, y, w, hh);
    a.strokeStyle = 'rgba(0,0,0,0.75)'; a.lineWidth = 3; a.strokeRect(x + 1.5, y + 1.5, w - 3, hh - 3);
    a.strokeStyle = 'rgba(255,255,255,0.13)'; a.lineWidth = 1; a.strokeRect(x + 4.5, y + 4.5, w - 9, hh - 9);
    h.strokeStyle = '#303030'; h.lineWidth = 4; h.strokeRect(x + 2, y + 2, w - 4, hh - 4);
    r.strokeStyle = '#e0e0e0'; r.lineWidth = 4; r.strokeRect(x + 2, y + 2, w - 4, hh - 4);
    if (w > 50 && hh > 50) {
      for (const [px, py] of [[x + 11, y + 11], [x + w - 11, y + 11], [x + 11, y + hh - 11], [x + w - 11, y + hh - 11]]) {
        a.fillStyle = 'rgba(0,0,0,0.6)'; a.beginPath(); a.arc(px + 1, py + 1, 3.6, 0, TAU); a.fill();
        a.fillStyle = 'rgba(190,196,210,0.45)'; a.beginPath(); a.arc(px, py, 2.6, 0, TAU); a.fill();
        h.fillStyle = '#d0d0d0'; h.beginPath(); h.arc(px, py, 3.4, 0, TAU); h.fill();
      }
    }
    if (rng() < 0.14 && w > 100 && hh > 60) {          // vent slots
      for (let k = 0; k < 6; k++) {
        a.fillStyle = 'rgba(0,0,0,0.8)'; a.fillRect(x + 24 + k * 11, y + 22, 5, hh - 44);
        h.fillStyle = '#202020'; h.fillRect(x + 24 + k * 11, y + 22, 5, hh - 44);
      }
    } else if (rng() < 0.18) {                          // stencil marks
      a.fillStyle = rng() < 0.5 ? 'rgba(214,112,40,0.55)' : 'rgba(200,205,215,0.28)';
      const bx = x + 16, by = y + hh - 26;
      for (let k = 0; k < 9; k++) if (rng() < 0.75) a.fillRect(bx + k * 6, by, 3 + (rng() * 2 | 0), 9);
    }
  }
  for (let i = 0; i < 340; i++) {                       // scratches
    const x = rng() * size, y = rng() * size, ang = rng() * TAU, len = 4 + rng() * rng() * 80;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    a.strokeStyle = `rgba(210,215,225,${0.05 + rng() * 0.2})`; a.lineWidth = rng() < 0.9 ? 1 : 2;
    a.beginPath(); a.moveTo(x, y); a.lineTo(x2, y2); a.stroke();
    r.strokeStyle = 'rgba(40,40,40,0.55)'; r.lineWidth = 1; r.beginPath(); r.moveTo(x, y); r.lineTo(x2, y2); r.stroke();
  }
  for (let i = 0; i < 70; i++) {                        // grime
    const x = rng() * size, y = rng() * size, rad = 8 + rng() * 60;
    const g = a.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${rng() < 0.3 ? '70,34,10' : '0,0,0'},${0.12 + rng() * 0.2})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g; a.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const noise = (ctx, amt) => {
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) { const n = (rng() - 0.5) * amt; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    ctx.putImageData(img, 0, 0);
  };
  noise(a, 18); noise(r, 30);
  return { map: canvasTexture(A), normalMap: canvasTexture(normalFromHeight(Hc, 3.2), false), roughnessMap: canvasTexture(R, false) };
}

function makeHazardTexture() {
  const c = makeCanvas(256, 256), x = c.getContext('2d'), rng = mulberry32(77);
  x.fillStyle = '#17181b'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#d07a1c';
  for (let i = -256; i < 512; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 32, 0); x.lineTo(i + 32 - 256, 256); x.lineTo(i - 256, 256); x.closePath(); x.fill(); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(20,16,12,${rng() * 0.5})`; x.fillRect(rng() * 256, rng() * 256, 1 + rng() * 6, 1 + rng() * 3); }
  return canvasTexture(c);
}

function makeGrateTexture() {
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  x.fillStyle = '#1b1d22'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 32) {
    x.fillStyle = '#4a4e58'; x.fillRect(i, 0, 7, 256); x.fillRect(0, i, 256, 7);
    x.fillStyle = '#737884'; x.fillRect(i, 0, 2, 256); x.fillRect(0, i, 256, 2);
    x.fillStyle = '#08090b'; for (let j = 0; j < 256; j += 32) x.fillRect(i + 11, j + 11, 17, 17);
  }
  return canvasTexture(c);
}

function makeConveyorTexture() {
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  x.fillStyle = '#16171b'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#2b2d34'; for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 10, 128);
  x.strokeStyle = '#e08a26'; x.lineWidth = 9;
  x.beginPath(); x.moveTo(36, 30); x.lineTo(80, 64); x.lineTo(36, 98); x.stroke();
  return canvasTexture(c);
}

function makeRadialTexture(stops, size = 128, noise = 0) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  if (noise) {
    const rng = mulberry32(5);
    for (let i = 0; i < noise; i++) {
      const a = rng() * TAU, d = rng() * size * 0.45;
      x.fillStyle = `rgba(0,0,0,${rng() * 0.6})`;
      x.beginPath(); x.arc(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, rng() * size * 0.07, 0, TAU); x.fill();
    }
  }
  return canvasTexture(c);
}

function initTextures() {
  TEX.floor = makePanelSet(11, '#4a4d56');
  TEX.wall = makePanelSet(29, '#35333d', 512, 4);
  TEX.trim = makePanelSet(53, '#5b606c', 256, 3);
  TEX.hazard = makeHazardTexture();
  TEX.grate = makeGrateTexture();
  TEX.conveyor = makeConveyorTexture();
  TEX.scorch = makeRadialTexture([[0, 'rgba(6,4,3,0.95)'], [0.45, 'rgba(14,9,7,0.75)'], [0.7, 'rgba(40,18,8,0.35)'], [1, 'rgba(0,0,0,0)']], 128, 40);
}

function glowMat(r, g, b) {
  const m = new THREE.MeshBasicMaterial({ fog: true });
  m.color.setRGB(r, g, b);
  return m;
}

function initMaterials() {
  const std = (set, opts) => new THREE.MeshStandardMaterial(Object.assign({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap,
  }, opts));
  MAT.floor = std(TEX.floor, { color: 0xb4b6c2, metalness: 0.72, roughness: 0.78, envMapIntensity: 0.9 });
  MAT.wall = std(TEX.wall, { color: 0xa6a0b4, metalness: 0.6, roughness: 0.7, envMapIntensity: 0.85 });
  MAT.trim = std(TEX.trim, { color: 0xc0c4d0, metalness: 0.9, roughness: 0.5, envMapIntensity: 1.1 });
  MAT.dark = std(TEX.wall, { color: 0x5c5862, metalness: 0.75, roughness: 0.55, envMapIntensity: 0.8 });
  MAT.hazard = new THREE.MeshStandardMaterial({ map: TEX.hazard, metalness: 0.35, roughness: 0.6 });
  MAT.grate = new THREE.MeshStandardMaterial({ map: TEX.grate, metalness: 0.85, roughness: 0.45, envMapIntensity: 1.2 });
  MAT.glowOrange = glowMat(3.4, 1.05, 0.16);
  MAT.glowCyan = glowMat(0.12, 1.9, 2.5);
  MAT.glowMagenta = glowMat(3.2, 0.18, 2.1);
  MAT.glowWhite = glowMat(2.6, 2.5, 2.4);
  MAT.glowRed = glowMat(3.6, 0.2, 0.12);
}

/* ---------- environment map, rendered from a synthetic scene ---------- */
function initEnvironment() {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        vec3 d = normalize(vP);
        vec3 c = mix(vec3(0.045,0.035,0.075), vec3(0.012,0.014,0.035), smoothstep(0.1,0.9,d.y));
        c += vec3(0.85,0.25,0.04) * exp(-pow((d.y+0.12)*4.5,2.0));
        c = mix(c, vec3(0.55,0.12,0.015), smoothstep(-0.25,-0.8,d.y));
        c += vec3(0.05,0.12,0.2) * exp(-pow((d.y-0.35)*5.0,2.0));
        gl_FragColor = vec4(c,1.0);
      }`,
  }));
  env.add(sky);
  const panel = (col, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), glowMat(col[0], col[1], col[2]));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  panel([7, 4.2, 2], 0, 22, -26, 14, 6, 0.5);     // accretion disk
  panel([9, 2.6, 0.35], -30, -6, 6, 0.5, 3, 22);   // molten strips
  panel([9, 2.6, 0.35], 28, -9, -10, 0.5, 2, 18);
  panel([6, 1.6, 0.2], 4, -24, 20, 26, 0.5, 4);
  panel([0.3, 2.6, 3.4], 24, 10, 22, 2, 9, 0.5);   // cyan accents
  panel([0.2, 1.8, 2.6], -20, 16, 20, 7, 0.8, 0.5);
  panel([2.2, 2.2, 2.6], -6, 40, 4, 10, 0.5, 10);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.035);
  scene.environment = rt.texture;
  viewScene.environment = rt.texture;
  pm.dispose();
}

/* ---------- lights: the count never changes after init ---------- */
const LIGHTS = {
  dir: null, hemi: null, flashes: [], molten: [], viewFlash: null,
  init() {
    const dir = new THREE.DirectionalLight(0xffcf9e, 2.1);
    dir.position.set(14, 60, -34);
    dir.castShadow = true;
    const s = dir.shadow;
    s.mapSize.set(2048, 2048);
    s.camera.left = s.camera.bottom = -42; s.camera.right = s.camera.top = 42;
    s.camera.near = 1; s.camera.far = 150;
    s.bias = -0.0006; s.normalBias = 0.045; s.radius = 3;
    scene.add(dir); scene.add(dir.target);
    this.dir = dir;
    this.hemi = new THREE.HemisphereLight(0x4a4a86, 0xff5c18, 0.85);
    scene.add(this.hemi);
    for (let i = 0; i < 5; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 18, 1.6);
      l.userData = { t: 0, dur: 0, peak: 0 };
      scene.add(l); this.flashes.push(l);
    }
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xff5410, 160, 34, 1.7); scene.add(l); this.molten.push(l); }
    // view model lights
    viewScene.add(new THREE.HemisphereLight(0xaab4ee, 0xff7a30, 2.3));
    const vd = new THREE.DirectionalLight(0xffd2a8, 3.2); vd.position.set(0.4, 1, 0.5); viewScene.add(vd);
    const rim = new THREE.DirectionalLight(0x7fd8ff, 1.8); rim.position.set(-1, 0.25, -0.35); viewScene.add(rim);
    this.viewDir = vd;
    const vf = new THREE.PointLight(0x66e8ff, 0, 4, 1.5); vf.position.set(0.35, -0.2, -0.9); viewScene.add(vf);
    this.viewFlash = vf;
  },
  flash(pos, color, intensity, dur = 0.12, dist = 18) {
    let best = null, bestScore = Infinity;
    for (const l of this.flashes) {
      const u = l.userData;
      const left = u.t > 0 ? (u.t / u.dur) * u.peak : 0;
      if (left < bestScore) { bestScore = left; best = l; }
    }
    best.position.copy(pos); best.color.setHex(color); best.distance = dist;
    best.userData.t = dur; best.userData.dur = dur; best.userData.peak = intensity; best.intensity = intensity;
  },
  update(dt, focus) {
    for (const l of this.flashes) {
      const u = l.userData;
      if (u.t > 0) { u.t -= dt; const k = Math.max(0, u.t / u.dur); l.intensity = u.peak * k * k; }
      else l.intensity = 0;
    }
    if (this.viewFlash.intensity > 0) this.viewFlash.intensity = Math.max(0, this.viewFlash.intensity - dt * 60);
    // shadow box follows the player, snapped to texels to stop shimmer
    const texel = 84 / this.dir.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.dir.target.position.set(fx, 0, fz);
    this.dir.position.set(fx + 14, 62, fz - 34);
  },
};

/* ---------- sky: stars, lensing, black hole and accretion disk ---------- */
const BH_DIR = new Vector3(-0.1, 0.56, -0.82).normalize();
let skyMesh, lavaMesh, emberPoints, shaftGroup;

const NOISE_GLSL = `
float hash13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=0.5; } return s; }
`;

function initSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uBH: { value: BH_DIR.clone() }, uBoost: { value: 1 } },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `precision highp float; varying vec3 vDir; uniform float uTime; uniform vec3 uBH; uniform float uBoost;
    ${NOISE_GLSL}
    vec3 stars(vec3 d, float scale, float thresh){
      vec3 p = d*scale; vec3 c = floor(p); float h = hash13(c);
      if(h < thresh) return vec3(0.0);
      vec3 o = vec3(hash13(c+1.7), hash13(c+5.3), hash13(c+9.1))*0.6+0.2;
      float dist = length(p - c - o);
      float b = smoothstep(0.34, 0.02, dist) * (0.35 + 2.6*pow(hash13(c+3.3), 6.0));
      return b * mix(vec3(0.65,0.75,1.0), vec3(1.0,0.82,0.62), hash13(c+7.7));
    }
    vec3 diskColor(float r, float rin, float rout, float ang, float dop){
      float u = clamp((r-rin)/(rout-rin), 0.0, 1.0);
      float w = ang*1.0 + uTime*2.6/pow(r,1.5);
      float n = vnoise3(vec3(cos(w)*3.0, sin(w)*3.0, r*3.6)) * 0.65 + vnoise3(vec3(cos(w)*9.0, sin(w)*9.0, r*11.0)) * 0.35;
      vec3 hot = vec3(6.2,4.9,3.6), mid = vec3(4.0,1.35,0.22), cold = vec3(0.9,0.12,0.03);
      vec3 col = u < 0.28 ? mix(hot, mid, u/0.28) : mix(mid, cold, (u-0.28)/0.72);
      float edge = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.45, u);
      return col * edge * (0.22 + 1.45*n*n) * dop;
    }
    void main(){
      vec3 d = normalize(vDir);
      float c = clamp(dot(d, uBH), -1.0, 1.0);
      float theta = acos(c);
      vec3 perp = normalize(d - uBH*c + 1e-5);
      float ths = 0.092;
      // light from behind the hole is bent: sample the background closer to the axis
      float bend = 0.016 / max(theta, 0.045);
      float tl = theta - bend;
      vec3 d2 = normalize(uBH*cos(tl) + perp*sin(tl));
      vec3 col = vec3(0.0045,0.0045,0.012);
      col += stars(d2, 190.0, 0.9935) + stars(d2, 420.0, 0.995)*0.55;
      float neb = fbm(d2.xz*2.2 + d2.y*1.3);
      col += vec3(0.07,0.018,0.05) * pow(neb,3.0)*2.4 + vec3(0.008,0.022,0.045)*pow(fbm(d2.zy*3.1+4.0),3.0)*2.0;
      float band = exp(-pow(dot(d2, normalize(vec3(0.5,0.8,0.32)))*4.2, 2.0));
      col += vec3(0.045,0.032,0.06)*band*(0.4+fbm(d2.xy*9.0));
      // glow around the hole
      col += vec3(1.0,0.34,0.07) * exp(-theta*5.5) * 0.42;

      vec3 N = normalize(vec3(0.17, 0.97, 0.19));
      vec3 e1 = normalize(cross(N, uBH));
      vec3 e2 = cross(N, e1);
      float D = 10.0;
      vec3 bh = uBH*D;
      float denom = dot(d, N);
      float t = dot(bh, N) / (abs(denom) < 1e-4 ? 1e-4 : denom);
      vec3 x = d*t - bh;
      float r = length(x);
      float rin = 1.45, rout = 4.6;
      bool onDisk = t > 0.0 && r > rin && r < rout;
      bool inFront = t < D;

      // shadow, photon ring and the lensed image of the far side of the disk
      float shadow = smoothstep(ths*1.015, ths*0.975, theta);
      col *= 1.0 - shadow;
      vec3 upv = normalize(N - uBH*dot(N,uBH));
      float vert = dot(perp, upv);
      float side = dot(perp, e1);
      float lr = (theta - ths*1.07) / (ths*(vert > 0.0 ? 0.95 : 0.46));
      if(lr > 0.0 && lr < 1.0){
        float ang = atan(vert, side);
        vec3 lc = diskColor(mix(rin, rout*0.82, lr), rin, rout, ang*1.7, 1.0 - 0.45*side);
        col += lc * smoothstep(0.06, 0.55, abs(vert)) * (vert > 0.0 ? 0.95 : 0.55);
      }
      col += vec3(5.0,3.4,2.0) * exp(-pow((theta-ths*1.045)/0.0034, 2.0));
      if(onDisk && (inFront || theta > ths)){
        vec3 tang = normalize(cross(N, x));
        float dop = pow(clamp(1.0 + 0.62*dot(tang, -d), 0.25, 1.8), 2.2);
        float ang = atan(dot(x,e2), dot(x,e1));
        vec3 dc = diskColor(r, rin, rout, ang, dop);
        float a = clamp(dot(dc, vec3(0.25)), 0.0, 0.92);
        col = col*(1.0-a) + dc*0.85;
      }
      gl_FragColor = vec4(col*uBoost, 1.0);
    }`,
  });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -100;
  scene.add(skyMesh);
}

/* ---------- molten metal ---------- */
function initLava() {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uFade: { value: 1 } }]),
    vertexShader: `uniform float uTime; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){
        vec4 w = modelMatrix * vec4(position,1.0);
        w.y += sin(w.x*0.55+uTime*1.3)*0.05 + sin(w.z*0.42-uTime*1.05)*0.06;
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform float uFade; varying vec3 vW;
      #include <fog_pars_fragment>
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz*0.13;
        vec2 q = vec2(fbm(p + vec2(0.0, uTime*0.045)), fbm(p + vec2(5.2, -uTime*0.038)));
        float n = fbm(p*1.6 + q*2.4 + vec2(uTime*0.03, 0.0));
        float crust = smoothstep(0.42, 0.66, n);
        float vein = pow(1.0 - abs(vnoise(p*5.0 + q*3.0 + uTime*0.1)*2.0 - 1.0), 7.0);
        vec3 hot = mix(vec3(1.9,0.4,0.025), vec3(3.4,1.35,0.22), smoothstep(0.42,0.2,n));
        vec3 dark = vec3(0.11,0.025,0.014);
        vec3 col = mix(hot, dark, crust) + vec3(2.0,0.4,0.03)*vein*crust*0.8;
        col *= 0.9 + 0.1*sin(uTime*2.0 + n*20.0);
        gl_FragColor = vec4(col*uFade, 1.0);
        #include <fog_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(150, 150, 90, 90);
  g.rotateX(-PI / 2);
  lavaMesh = new THREE.Mesh(g, mat);
  lavaMesh.position.y = -1.2;
  scene.add(lavaMesh);
}

/* ---------- drifting embers, animated entirely on the GPU ---------- */
function initEmbers() {
  const N = 1400, rng = mulberry32(99);
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() - 0.5) * 116; pos[i * 3 + 1] = rng() * 34; pos[i * 3 + 2] = (rng() - 0.5) * 116;
    seed[i] = rng();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  emberPoints = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1000 } },
    vertexShader: `uniform float uTime; uniform float uPx; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position;
        float rise = 0.5 + aSeed*1.7;
        p.y = mod(position.y + uTime*rise, 34.0) - 1.5;
        p.x += sin(uTime*0.7 + aSeed*40.0)*1.6;
        p.z += cos(uTime*0.53 + aSeed*63.0)*1.6;
        vec4 mv = viewMatrix*vec4(p,1.0);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = clamp((0.035 + aSeed*0.05) * uPx / -mv.z, 0.0, 9.0);
        vA = (1.0 - p.y/34.0) * (0.55 + 0.45*sin(uTime*5.0 + aSeed*90.0));
      }`,
    fragmentShader: `varying float vA;
      void main(){ vec2 d = gl_PointCoord-0.5; float a = smoothstep(0.5,0.05,length(d)); gl_FragColor = vec4(vec3(3.2,1.05,0.18)*a*vA, 1.0); }`,
  }));
  emberPoints.frustumCulled = false;
  scene.add(emberPoints);
}

/* ---------- light shafts ---------- */
function initShafts() {
  shaftGroup = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz;
        vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      ${NOISE_GLSL}
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
        float h = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
        float dust = 0.55 + 0.45*vnoise(vec2(vW.x*0.5 + vW.z*0.5, vW.y*0.22 - uTime*0.35));
        float near = smoothstep(2.0, 14.0, length(vV));
        gl_FragColor = vec4(vec3(1.0,0.56,0.28)*edge*h*dust*near*0.075, 1.0);
      }`,
  });
  const spots = [[-26, -30, 4], [30, -20, 5], [-34, 18, 3.4], [18, 34, 4.4], [2, -2, 6]];
  const q = new Quaternion().setFromUnitVectors(UP, new Vector3(14, 62, -34).normalize());
  for (const [x, z, r] of spots) {
    const g = new THREE.CylinderGeometry(r * 0.55, r * 1.35, 40, 20, 1, true);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, 18, z); m.quaternion.copy(q);
    m.renderOrder = 5;
    shaftGroup.add(m);
  }
  shaftGroup.userData.mat = mat;
  scene.add(shaftGroup);
}

/* ============================ POST PROCESSING ============================ */
const FSQ_VERT = 'varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }';

const POST = {
  rtScene: null, rtDistort: null, bloom: [], w: 1, h: 1,
  u: null, quad: null, cam: null, qScene: null,
  init() {
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, null);
    this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);

    this.down = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } },
      vertexShader: FSQ_VERT,
      fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
        vec3 S(vec2 o){ return min(texture2D(tSrc, vUv + o*uTexel).rgb, vec3(40.0)); }
        void main(){
          vec3 a=S(vec2(-2,-2)), b=S(vec2(0,-2)), c=S(vec2(2,-2)), d=S(vec2(-2,0)), e=S(vec2(0,0)), f=S(vec2(2,0)),
               g=S(vec2(-2,2)), h=S(vec2(0,2)), i=S(vec2(2,2)), j=S(vec2(-1,-1)), k=S(vec2(1,-1)), l=S(vec2(-1,1)), m=S(vec2(1,1));
          vec3 col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
          if(uFirst > 0.5){
            float br = max(col.r, max(col.g, col.b));
            float soft = clamp(br - 0.85, 0.0, 0.6); soft = soft*soft/1.2;
            col *= max(soft, br - 1.15) / max(br, 1e-4);
          }
          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }`,
    });
    this.up = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true,
      uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() }, uScale: { value: 0.85 } },
      vertexShader: FSQ_VERT,
      fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uScale; varying vec2 vUv;
        vec3 S(vec2 o){ return texture2D(tSrc, vUv + o*uTexel).rgb; }
        void main(){
          vec3 col = S(vec2(0))*4.0 + (S(vec2(-1,0))+S(vec2(1,0))+S(vec2(0,-1))+S(vec2(0,1)))*2.0
                   + S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1));
          gl_FragColor = vec4(col/16.0*uScale, 1.0);
        }`,
    });
    this.comp = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tBloom: { value: null }, tDistort: { value: null },
        uTime: { value: 0 }, uAspect: { value: 1.77 }, uSpeed: { value: 0 }, uRadial: { value: 0 },
        uChroma: { value: 0.0016 }, uDamage: { value: 0 }, uOver: { value: 0 }, uFlash: { value: new Vector4(0, 0, 0, 0) },
        uGlitch: { value: 0 }, uTier: { value: new Color(0.6, 0.9, 1.0) }, uBloom: { value: 0.72 }, uExposure: { value: 1.12 },
        uFade: { value: 1 }, uLowHP: { value: 0 },
      },
      vertexShader: FSQ_VERT,
      fragmentShader: `precision highp float;
        uniform sampler2D tScene, tBloom, tDistort;
        uniform float uTime, uAspect, uSpeed, uRadial, uChroma, uDamage, uOver, uGlitch, uBloom, uExposure, uFade, uLowHP;
        uniform vec4 uFlash; uniform vec3 uTier; varying vec2 vUv;
        float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
        vec3 aces(vec3 x){
          const mat3 inM = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
          const mat3 outM = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
          x = inM * (x/0.6);
          vec3 a = x*(x+0.0245786)-0.000090537;
          vec3 b = x*(0.983729*x+0.4329510)+0.238081;
          return clamp(outM*(a/b), 0.0, 1.0);
        }
        void main(){
          vec2 uv = vUv;
          uv += texture2D(tDistort, vUv).rg;
          if(uGlitch > 0.001){
            float band = floor(vUv.y*28.0);
            float r = h12(vec2(band, floor(uTime*22.0)));
            if(r > 1.0 - uGlitch*0.45) uv.x += (h12(vec2(r, band))-0.5)*0.07*uGlitch;
          }
          vec2 cc = uv - 0.5;
          float r2 = dot(cc*vec2(uAspect,1.0), cc*vec2(uAspect,1.0));
          vec2 ca = cc * (uChroma + uDamage*0.008 + uGlitch*0.006) * (0.35 + r2*1.6);
          vec3 col;
          col.r = texture2D(tScene, uv + ca).r;
          col.g = texture2D(tScene, uv).g;
          col.b = texture2D(tScene, uv - ca).b;
          if(uRadial > 0.002){
            float w = smoothstep(0.05, 0.55, r2) * uRadial;
            if(w > 0.001){
              vec3 acc = col; float jit = h12(vUv*vec2(913.0,517.0)+fract(uTime));
              for(int i=1;i<=7;i++){ float t = (float(i)-jit)/7.0; acc += texture2D(tScene, uv - cc*t*w*0.11).rgb; }
              col = acc/8.0;
            }
          }
          col += texture2D(tBloom, uv).rgb * uBloom;
          if(uOver > 0.001){
            float lum = dot(col, vec3(0.25,0.62,0.13));
            // everything greys out except the magenta of weak points
            float weak = clamp((min(col.r, col.b*1.25) - col.g*1.9) * 1.6, 0.0, 1.0);
            vec3 mono = vec3(lum) * vec3(0.78,0.9,1.08);
            col = mix(col, mix(mono, col*vec3(1.35,0.8,1.45), weak), uOver);
          }
          if(uSpeed > 0.01){
            vec2 q = cc*vec2(uAspect,1.0);
            float ang = atan(q.y,q.x);
            float cell = floor(ang*46.0);
            float rnd = h12(vec2(cell, floor(uTime*17.0)));
            float line = smoothstep(0.78, 1.0, rnd) * smoothstep(0.5, 0.06, abs(fract(ang*46.0)-0.5));
            float rad = smoothstep(0.34, 0.95, length(q) + h12(vec2(cell,3.0))*0.12 - 0.06);
            col += uTier * line * rad * uSpeed * 0.62;
          }
          col = aces(col * uExposure);
          float vig = smoothstep(1.25, 0.25, r2);
          col *= mix(0.62, 1.0, vig);
          float edge = smoothstep(0.12, 0.75, r2);
          col = mix(col, vec3(0.75,0.03,0.05), edge * clamp(uDamage*0.85 + uLowHP*(0.35+0.15*sin(uTime*5.0)), 0.0, 0.8));
          col = mix(col, uFlash.rgb, uFlash.a);
          col = mix(col*12.92, pow(col, vec3(1.0/2.4))*1.055-0.055, step(0.0031308, col));
          col += (h12(vUv*vec2(1733.0,977.0) + fract(uTime*7.31)) - 0.5) * 0.028;
          gl_FragColor = vec4(col*uFade, 1.0);
        }`,
    });
    this.u = this.comp.uniforms;
  },
  resize() {
    const q = QUALITY[SETTINGS.quality];
    const pr = Math.min(q.pr, q.pr * (window.devicePixelRatio || 1));
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight, true);
    const w = Math.max(2, Math.floor(innerWidth * pr)), h = Math.max(2, Math.floor(innerHeight * pr));
    this.w = w; this.h = h;
    if (this.rtScene) { this.rtScene.dispose(); this.rtDistort.dispose(); for (const b of this.bloom) b.dispose(); }
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa });
    this.rtDistort = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { type: THREE.HalfFloatType, depthBuffer: false });
    this.bloom = [];
    let bw = w, bh = h;
    for (let i = 0; i < q.bloomLevels; i++) {
      bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1);
      this.bloom.push(new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, depthBuffer: false }));
    }
    camera.aspect = w / h; camera.updateProjectionMatrix();
    viewCamera.aspect = w / h; viewCamera.updateProjectionMatrix();
    this.u.uAspect.value = w / h;
    if (LIGHTS.dir && LIGHTS.dir.shadow.mapSize.x !== q.shadow) {
      LIGHTS.dir.shadow.mapSize.set(q.shadow, q.shadow);
      if (LIGHTS.dir.shadow.map) { LIGHTS.dir.shadow.map.dispose(); LIGHTS.dir.shadow.map = null; }
    }
    if (emberPoints) emberPoints.material.uniforms.uPx.value = h * 0.9;
  },
  pass(mat, target, clear) {
    this.quad.material = mat;
    renderer.setRenderTarget(target);
    if (clear) renderer.clear();
    renderer.render(this.qScene, this.cam);
  },
  render(showView) {
    renderer.info.reset();
    renderer.setRenderTarget(this.rtScene);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);
    if (showView) { renderer.clearDepth(); renderer.render(viewScene, viewCamera); }

    renderer.setRenderTarget(this.rtDistort);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(distortScene, camera);

    const b = this.bloom;
    let src = this.rtScene.texture, sw = this.w, sh = this.h;
    for (let i = 0; i < b.length; i++) {
      this.down.uniforms.tSrc.value = src;
      this.down.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      this.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(this.down, b[i], false);
      src = b[i].texture; sw = b[i].width; sh = b[i].height;
    }
    for (let i = b.length - 2; i >= 0; i--) {
      this.up.uniforms.tSrc.value = b[i + 1].texture;
      this.up.uniforms.uTexel.value.set(1 / b[i + 1].width, 1 / b[i + 1].height);
      this.pass(this.up, b[i], false);
    }
    this.u.tScene.value = this.rtScene.texture;
    this.u.tBloom.value = b[0].texture;
    this.u.tDistort.value = this.rtDistort.texture;
    this.pass(this.comp, null, false);
  },
};

function updateAmbient(t) {
  skyMesh.material.uniforms.uTime.value = t;
  lavaMesh.material.uniforms.uTime.value = t;
  emberPoints.material.uniforms.uTime.value = t;
  shaftGroup.userData.mat.uniforms.uTime.value = t;
}
