// WP-A HDR reference scene: star disk, procedural planet + atmosphere rim, HDR emissives, lit hull, exposure ramp.
//   node build.mjs a_hdr
//   node tools/shot.mjs dev/a_hdr --q "v=1&tm=agxPunchy" --out shots/a_hdr.png
// params: v=5 (crescent planet, sun visible - best hero)  v=1 (sun behind the planet limb)  v=2 (half-lit planet, sun off to the left)  v=3 (dark space, tiny stars + hull only)  v=4 (flying straight at the star)
//         tm=aces|agx|agxPunchy|neutral   post=0 (old final pass)   ramp=1 (exposure-stop chart)   ev=<stops>   q=ultra|high|medium
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { LAYER_FAR_ONLY } from './engine.js';

function ih(x, y, z) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(ih(xi, yi, zi), ih(xi + 1, yi, zi), fx), l(ih(xi, yi + 1, zi), ih(xi + 1, yi + 1, zi), fx), fy),
    l(l(ih(xi, yi, zi + 1), ih(xi + 1, yi, zi + 1), fx), l(ih(xi, yi + 1, zi + 1), ih(xi + 1, yi + 1, zi + 1), fx), fy), fz);
}
function fbm(x, y, z, oct = 6) { let a = 0.5, s = 0, f = 1; for (let i = 0; i < oct; i++) { s += a * vn(x * f + i * 17.3, y * f + i * 3.1, z * f + i * 9.7); f *= 2.03; a *= 0.5; } return s; }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function planetTextures(W = 1024, H = 512) {
  const cA = document.createElement('canvas'), cC = document.createElement('canvas'), cE = document.createElement('canvas');
  cA.width = cC.width = cE.width = W; cA.height = cC.height = cE.height = H;
  const iA = cA.getContext('2d').createImageData(W, H), iC = cC.getContext('2d').createImageData(W, H), iE = cE.getContext('2d').createImageData(W, H);
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2, dx = cl * Math.cos(lon), dz = cl * Math.sin(lon), dy = sl;
      const h = fbm(dx * 2.1, dy * 2.1, dz * 2.1, 7), m = fbm(dx * 3.0 + 40, dy * 3.0, dz * 3.0, 5), det = fbm(dx * 14, dy * 14, dz * 14, 3);
      let c;
      const sea = 0.5;
      if (h < sea) { c = mix3([5, 24, 62], [16, 104, 132], sm(sea - 0.16, sea, h)); }
      else {
        const e = (h - sea) / 0.28;
        if (e < 0.03) c = [196, 178, 128];
        else {
          const dry = sm(0.42, 0.62, m);
          c = mix3(mix3([26, 70, 28], [48, 100, 36], det), mix3([160, 126, 78], [186, 150, 96], det), dry);
          c = mix3(c, [112, 104, 98], sm(0.45, 0.85, e));
          c = mix3(c, [244, 247, 252], sm(0.82, 1.0, e + (det - 0.5) * 0.2));
        }
      }
      const ice = sm(0.84, 0.93, Math.abs(dy) + (fbm(dx * 5, dy * 5, dz * 5, 3) - 0.5) * 0.12);
      c = mix3(c, [236, 242, 250], ice);
      const k = (y * W + x) * 4;
      iA.data[k] = c[0]; iA.data[k + 1] = c[1]; iA.data[k + 2] = c[2]; iA.data[k + 3] = 255;
      const cl2 = sm(0.5, 0.74, fbm(dx * 3.6 + 7, dy * 4.4, dz * 3.6, 6)) * 0.92;
      iC.data[k] = 250; iC.data[k + 1] = 250; iC.data[k + 2] = 252; iC.data[k + 3] = cl2 * 255;
      // night-side city glow (HDR emissive, only on land near the coast)
      const city = (h > sea + 0.005 && h < sea + 0.14 && Math.abs(dy) < 0.85) ? sm(0.5, 0.62, fbm(dx * 30, dy * 30, dz * 30, 2)) * sm(0.38, 0.5, fbm(dx * 6 + 3, dy * 6, dz * 6, 3)) : 0;
      iE.data[k] = 255 * city; iE.data[k + 1] = 190 * city; iE.data[k + 2] = 110 * city; iE.data[k + 3] = 255;
    }
  }
  cA.getContext('2d').putImageData(iA, 0, 0); cC.getContext('2d').putImageData(iC, 0, 0); cE.getContext('2d').putImageData(iE, 0, 0);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t; };
  return { albedo: mk(cA, true), clouds: mk(cC, true), emissive: mk(cE, true) };
}

const SPHERE_VS = /* glsl */ `
varying vec3 vN; varying vec3 vP;
void main() { vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }
`;

boot(async (engine, p) => {
  const view = +(p.v || 1);
  if (p.post === '0') engine.post.enabled = false;
  if (p.auto === '0') engine.post.auto = false;
  if (p.exp) engine.post.exposure = +p.exp;
  if (p.tm) engine.post.tonemap = p.tm;
  if (p.look) engine.setLook(p.look);
  if (p.ev) engine.post.ev = +p.ev;
  if (p.q) engine.setQuality(p.q);
  if (p.bloom) engine.post.bloom.strength = +p.bloom;
  if (p.bclamp) engine.post.bloom.clamp = +p.bclamp;
  if (p.brad) engine.post.bloom.radius = +p.brad;
  if (p.flare) engine.post.flare = +p.flare;
  if (p.letterbox) engine.post.letterbox = +p.letterbox;
  if (p.streak) engine.post.streak = +p.streak;
  if (p.rays) engine.post.rays = +p.rays;
  if (p.fx) { const [k, v] = p.fx.split(':'); engine.post.fx[k] = +v; }

  // ---- star -------------------------------------------------------------------------------------------------------------------
  const sunDirs = { 1: [-0.25, 0.19, -0.95], 2: [-0.88, 0.16, -0.30], 3: [-0.45, 0.3, -0.84], 4: [0.0, 0.03, -1.0], 5: [-0.58, 0.28, -0.76] };
  const sunDir = new THREE.Vector3(...sunDirs[view]).normalize();
  engine.sunDirUniv.copy(sunDir);
  engine.sunColor.set(3.0, 2.82, 2.55);
  engine.hemiLight.color.setRGB(0.05, 0.075, 0.13); engine.hemiLight.groundColor.setRGB(0.03, 0.024, 0.02); // dev scene drives the ambient itself
  const sunDist = 1.5e9, sunR = 4.2e7;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(sunR, 64, 32), new THREE.ShaderMaterial({
    vertexShader: SPHERE_VS,
    fragmentShader: /* glsl */ `varying vec3 vN; varying vec3 vP;
      void main() { float mu = clamp(dot(normalize(vN), normalize(-vP)), 0.0, 1.0);
        float limb = 0.38 + 0.62 * pow(mu, 0.55);
        gl_FragColor = vec4(vec3(3400.0, 2750.0, 1900.0) * limb, 1.0); }`,
  }));
  sun.position.copy(sunDir).multiplyScalar(sunDist);
  sun.layers.set(LAYER_FAR_ONLY); sun.frustumCulled = false;
  engine.scene.add(sun);

  // ---- stars ------------------------------------------------------------------------------------------------------------------
  {
    const n = 5000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = ih(i, 1, 7) * 2 - 1, a = ih(i, 2, 7) * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = r * Math.cos(a) * 1e11; pos[i * 3 + 1] = u * 1e11; pos[i * 3 + 2] = r * Math.sin(a) * 1e11;
      const m = Math.pow(ih(i, 3, 7), 6) * 14 + 0.25, t = ih(i, 4, 7);
      const c = t < 0.2 ? [0.7, 0.8, 1.2] : t < 0.7 ? [1, 0.97, 0.92] : [1.2, 0.85, 0.6];
      col[i * 3] = c[0] * m; col[i * 3 + 1] = c[1] * m; col[i * 3 + 2] = c[2] * m;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.0, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.layers.set(LAYER_FAR_ONLY); pts.frustumCulled = false;
    engine.scene.add(pts);
  }

  // ---- planet -----------------------------------------------------------------------------------------------------------------
  if (view !== 3 && view !== 4) {
    const tex = planetTextures(1024, 512);
    const R = 2300;
    const planet = new THREE.Group();
    const surf = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), new THREE.MeshStandardMaterial({ map: tex.albedo, roughness: 0.82, metalness: 0.0, emissiveMap: tex.emissive, emissive: new THREE.Color(22, 22, 22) }));
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 128, 64), new THREE.MeshStandardMaterial({ map: tex.clouds, transparent: true, roughness: 1, depthWrite: false }));
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 96, 48), new THREE.ShaderMaterial({
      uniforms: { uSunDirView: engine.shared.uSunDirView },
      vertexShader: SPHERE_VS,
      fragmentShader: /* glsl */ `uniform vec3 uSunDirView; varying vec3 vN; varying vec3 vP;
        void main() {
          vec3 N = normalize(vN), V = normalize(-vP);
          float f = 1.0 - max(dot(N, V), 0.0);
          float rim = pow(f, 5.5);
          float sunSide = dot(N, uSunDirView);
          float lit = smoothstep(-1.1, 0.7, sunSide);                 // wraps the whole limb when the star is behind the planet
          float twi = exp(-pow((sunSide - 0.05) * 3.2, 2.0));
          vec3 blue = vec3(0.16, 0.42, 1.0), warm = vec3(1.0, 0.45, 0.16);
          vec3 col = mix(blue, warm, twi * 0.75) * rim * (0.10 + 9.0 * lit);
          gl_FragColor = vec4(col, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    planet.add(surf, cloud, atmo);
    planet.position.set(view === 1 ? 400 : view === 5 ? 650 : 1500, view === 1 ? -200 : view === 5 ? -260 : -420, view === 1 ? -6000 : view === 5 ? -6300 : -6800);
    planet.rotation.set(0.35, 1.6, 0.18);
    engine.scene.add(planet);
    engine.addSystem({ update(dt) { planet.rotation.y += dt * 0.02; cloud.rotation.y += dt * 0.005; } });
  }

  // ---- foreground: lit hull + HDR emissives ---------------------------------------------------------------------------------------
  const hull = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8e9db2, roughness: 0.34, metalness: 0.55 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 6.4, 24, 1), hullMat); body.rotation.x = Math.PI / 2; hull.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 24), hullMat); nose.rotation.x = -Math.PI / 2; nose.position.z = -4.4; hull.add(nose);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 2.6), hullMat); wing.position.set(s * 2.1, -0.1, 1.2); wing.rotation.z = s * -0.08; hull.add(wing);
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 3.0, 16), hullMat); nac.rotation.x = Math.PI / 2; nac.position.set(s * 3.2, -0.1, 2.0); hull.add(nac);
    const noz = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 28, 90) })); noz.position.set(s * 3.2, -0.1, 3.52); hull.add(noz);
    const glow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.6, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.6, 5.0), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    glow.rotation.x = Math.PI / 2; glow.position.set(s * 3.2, -0.1, 3.52 + 1.3); hull.add(glow);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 3.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 6.0, 12.0) })); strip.position.set(s * 0.78, 0.18, -0.2); hull.add(strip);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 6, 4) })); beacon.position.set(-4.7, 0.2, 2.2); hull.add(beacon);
  const beacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 50, 8) })); beacon2.position.set(4.7, 0.2, 2.2); hull.add(beacon2);
  hull.position.set(view === 2 ? 3.4 : -3.9, view === 2 ? -2.0 : -2.5, -14);
  hull.rotation.set(0.14, view === 2 ? 0.75 : 0.62, view === 2 ? 0.16 : 0.1);
  engine.scene.add(hull);
  engine.addSystem({ update(dt) { hull.rotation.y += dt * 0.0; } });

  // row of glowing orbs across hues and HDR intensities (view 2 or orbs=1)
  if (view === 2 || p.orbs) {
    const hues = [[0.1, 0.8, 1.0], [1.0, 0.2, 0.85], [1.0, 0.55, 0.12], [0.3, 1.0, 0.35], [0.5, 0.5, 1.0]];
    const ints = [1.5, 4, 10, 24, 56];
    for (let i = 0; i < 5; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(...hues[i]).multiplyScalar(ints[i]) }));
      o.position.set(2.0 + i * 1.1, -3.5 + (i % 2) * 0.25, -13); engine.scene.add(o);
    }
  }
  if (view === 3) {
    // dark-space: hull only, one distant star for a pure exposure test
  }

  // ---- exposure-stop chart (ramp=1): grey patches from -6 to +8 stops around 0.18 ---------------------------------------------------
  if (p.ramp) {
    const n = 15;
    for (let i = 0; i < n; i++) {
      const v = 0.18 * Math.pow(2, i - 6);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) }));
      q.position.set((i - (n - 1) / 2) * 0.68, -2.2, -6); engine.scene.add(q);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(v * 0.5, v * 0.15, v * 0.05).add(new THREE.Color(0, v * 0.2, v)) }));
      t.position.set((i - (n - 1) / 2) * 0.68, -3.4, -6); engine.scene.add(t);
    }
  }
  engine.camPos.set(0, 0, 0);
  engine.camQuat.identity();
});
