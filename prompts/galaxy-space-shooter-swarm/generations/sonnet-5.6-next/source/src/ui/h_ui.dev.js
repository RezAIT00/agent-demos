// WP-H dev scene: UI over a bright HDR backdrop (planet limb + sun + stars) with fake player/combat/world state.
//   ?view=hud|title|pause|upgrades|settings|map   &warn=hull|shield|heat|warp|pullup   &mode=atmo   &boost=1
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { mulberry32 } from '../core/rng.js';
import { installGame } from '../game/index.js';
import { installUI } from './index.js';
import { installFake } from './fake.js';

function noise3(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t; let r = 0;
  for (let k = 0; k < 2; k++) { const a = l(l(noise3(xi, yi, zi + k), noise3(xi + 1, yi, zi + k), u), l(noise3(xi, yi + 1, zi + k), noise3(xi + 1, yi + 1, zi + k), u), v); r = k === 0 ? a * (1 - w) : r + a * w; }
  return r;
}

function backdrop(engine, center) {
  const sun = new THREE.Vector3(0.55, 0.32, -0.77).normalize();
  engine.sunDirUniv.copy(sun);
  // stars
  const rng = mulberry32(5), N = 3000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = rng() * 6.283, b = Math.acos(2 * rng() - 1), r = 1e12; pos[3 * i] = Math.sin(b) * Math.cos(a) * r; pos[3 * i + 1] = Math.cos(b) * r; pos[3 * i + 2] = Math.sin(b) * Math.sin(a) * r; const m = 0.5 + 3 * Math.pow(rng(), 4); col[3 * i] = m; col[3 * i + 1] = m * (0.85 + 0.15 * rng()); col[3 * i + 2] = m * (0.8 + 0.3 * rng()); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true })); stars.frustumCulled = false; stars.layers.set(1); engine.scene.add(stars);
  // planet
  const geo = new THREE.IcosahedronGeometry(6.4e6, 48), p = geo.attributes.position, cols = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = vnoise(v.x * 3, v.y * 3, v.z * 3) * 0.55 + vnoise(v.x * 7, v.y * 7, v.z * 7) * 0.3 + vnoise(v.x * 17, v.y * 17, v.z * 17) * 0.15;
    let r, g, b;
    if (n < 0.5) { const d = (0.5 - n) * 2.2; r = 0.02 + 0.03 * (1 - d); g = 0.12 + 0.14 * (1 - d); b = 0.28 + 0.25 * (1 - d); }
    else if (n < 0.54) { r = 0.55; g = 0.5; b = 0.34; }
    else { const h = n - 0.54; r = 0.12 + h * 0.9; g = 0.28 + h * 0.5; b = 0.1 + h * 0.4; }
    if (Math.abs(v.y) > 0.9) { r = g = b = 0.6; }
    cols[3 * i] = r; cols[3 * i + 1] = g; cols[3 * i + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const planet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
  planet.position.copy(center); planet.rotation.set(1.25, 0.6, 0.3); engine.scene.add(planet);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(6.4e6 * 1.025, 96, 64), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(vec3(0.22,0.5,1.0)*f*1.6, 1.0); }' }));
  rim.position.copy(planet.position); engine.scene.add(rim);
  const light = new THREE.DirectionalLight(0xfff0dd, 8.5); light.position.copy(sun); engine.scene.add(light, new THREE.AmbientLight(0x203a66, 0.7));
  // sun disk + halo
  const sd = sun.clone().multiplyScalar(1.5e11);
  const disk = new THREE.Mesh(new THREE.SphereGeometry(6.5e8, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(260, 230, 180) })); disk.position.copy(sd); engine.scene.add(disk);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7e10, 7e10), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float a = exp(-r*14.0)*22.0 + pow(max(1.0-r,0.0),3.0)*1.8; gl_FragColor = vec4(vec3(1.0,0.86,0.62)*a, 1.0); }' }));
  halo.position.copy(sd.clone().multiplyScalar(0.98)); engine.scene.add(halo);
}

boot(async (engine, p) => {
  // planet centre in the camera frame: altitude via &alt=<metres> (default ~301 km); the ladder test uses a low alt so the limb is near the geometric horizon
  const alt = +(p.alt || 301700), dir = new THREE.Vector3(0, -0.97, -0.243).normalize(), center = dir.multiplyScalar(6.4e6 + alt);
  backdrop(engine, center);
  installGame(engine);
  if (p.bare !== '1') installFake(engine, { ...p, center });   // ?bare=1: no player/combat/world at all (robustness test: everything must degrade gracefully)
  installUI(engine);
  const view = p.view || 'hud';
  if (view === 'hud') {
    engine.ui.toast('+250 Credits', { kind: 'good' });
    engine.ui.toast('Hostile wave detected', { kind: 'warn', sub: '8 CONTACTS · THREAT 3' });
    engine.ui.toast('Scanner calibrated', { sub: 'RANGE 9.5 KM' });
  } else {
    if (p.tab) engine.ui.menus.setTab = p.tab;                    // ?view=settings&tab=video|audio|input|game|controls   (?view=controls also works)
    if (p.pad === '1' && engine.input) engine.input.pad.connected = true;
    engine.ui.showMenu(view);
    if (p.row) { engine.ui.menus.srow = +p.row; engine.ui.menus.hotRows(); }
  }
  if (p.hud === '0') engine.ui.hud.show(false);
  if (p.hudmode) engine.ui.hud.setMode(p.hudmode, false);        // ?hudmode=minimal|off|full
  if (p.cine === '1') engine.ui.cinematic = true;
  if (p.help === '1') engine.emit('game:start', { continue: false });
  if (p.dead === '1') { const pl = engine.player; pl.ship.mode = 'dead'; pl.stats.hull = 0; pl.respawn = () => { pl.ship.mode = 'combat'; pl.stats.hull = pl.stats.hullMax; }; engine.emit('player:destroyed', {}); }
  if (view === 'map') {
    const m = engine.ui.map;
    if (p.zoom === 'local') { m.focusOn(m.cur, m.range * 2.6); m.fx = m.tfx; m.fy = m.tfy; m.fz = m.tfz; m.dist = m.tdist; m.auto = false; m.yaw = 0.5; m.pitch = 0.9; }
    if (p.sel) {
      let best = -1, bd = 1e9; const want = m.range * 0.72;
      for (let i = 0; i < m.n; i++) { if (!m.inRange[i]) continue; const d = Math.abs(m.distLy(m.cur, i) - want); if (d < bd) { bd = d; best = i; } }
      m.select(p.sel === 'far' ? (m.cur + 977) % m.n : best);
    }
  }
});
