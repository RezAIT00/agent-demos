// D1 dev scene: orrery contact sheet - several generated star systems drawn top-down on a log-radius scale (planet discs shaded + coloured by their palette).
// params: ids=1431,12,... (default: home + 5 diverse), seed, cols (3), exp
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { createGalaxy } from './galaxy.js';
import { Rng } from '../core/rng.js';

const GLOW_VS = /* glsl */ `attribute vec3 aColor; attribute float aSize; varying vec3 vC; uniform float uPx;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx; vC = aColor; }`;
const GLOW_FS = /* glsl */ `precision highp float; varying vec3 vC; uniform float uGain;
void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard; float a = exp(-d * d * 4.0) + exp(-d * d * 30.0) * 2.0; gl_FragColor = vec4(vC * a * uGain, 1.0); }`;
const BALL_FS = /* glsl */ `precision highp float; varying vec3 vC; uniform float uGain;
void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); if (r > 1.0) discard; vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r * r));
  float l = max(dot(n, normalize(vec3(-0.45, 0.55, 0.7))), 0.0); vec3 c = vC * (0.18 + 1.05 * l) * uGain; c += vec3(0.05, 0.08, 0.14) * pow(1.0 - n.z, 3.0); float e = smoothstep(1.0, 0.92, r); gl_FragColor = vec4(c * e, 1.0); }`;

function pts(pos, col, size, fs, gain, px, additive) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: fs, uniforms: { uPx: { value: px }, uGain: { value: gain } }, transparent: true, depthWrite: false, depthTest: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
function label(text, sub, w = 1500) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const x = cv.getContext('2d');
  x.font = '600 54px "Segoe UI", system-ui, sans-serif'; x.fillStyle = '#e8f4ff'; x.shadowColor = '#000'; x.shadowBlur = 8; x.fillText(text, 8, 56);
  x.font = '400 34px "Segoe UI", system-ui, sans-serif'; x.fillStyle = '#8fb4d8'; x.fillText(sub, 8, 106);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
  s.scale.set(w, w / 8, 1); s.center.set(0, 1); return s;
}
function pickDiverse(gal, homeId) {
  const best = {}; const want = ['F', 'K', 'M', 'B', 'A'];
  for (let id = 0; id < gal.count; id += 3) {
    if (id === homeId) continue;
    const s = gal.system(id), c = s.star.cls + (s.star.giant ? 'g' : '');
    const pl = s.planets.filter((d) => d.kind === 'planet').length;
    const score = pl * 2 + s.planets.filter((d) => d.kind === 'moon').length + (s.planets.some((d) => d.rings) ? 3 : 0) + s.belts.length * 2 + (s.tags.includes('habitable') ? 3 : 0) + (s.planets.some((d) => d.type === 'crystal') ? 1 : 0) + (s.planets.some((d) => d.type === 'lava') ? 1 : 0);
    if (!best[c] || score > best[c].score) best[c] = { id, score };
  }
  const out = [homeId]; for (const c of want) if (best[c]) out.push(best[c].id); if (best.Kg && out.length < 6) out.push(best.Kg.id); if (best.Mg && out.length < 6) out.push(best.Mg.id);
  return out.slice(0, 6);
}

boot(async (engine, p) => {
  const gal = createGalaxy(+(p.seed || 1337), 6000), px = engine.height / 720;
  const ids = p.ids ? p.ids.split(',').map(Number) : pickDiverse(gal, gal.homeId);
  const cols = +(p.cols || 3), rows = Math.ceil(ids.length / cols);
  engine.post.exposure = +(p.exp || 0.62); engine.fov = 40;
  const group = new THREE.Group(); engine.scene.add(group);
  const CW = 3700, CH = 3150, A0 = 3e9, A1 = 2.6e11, RMIN = 330, RMAX = 1420;
  const rmap = (a) => RMIN + (Math.log(a / A0) / Math.log(A1 / A0)) * (RMAX - RMIN);
  const dist = 9000;
  ids.forEach((id, k) => {
    const s = gal.system(id), cx = ((k % cols) - (cols - 1) / 2) * CW, cz = (Math.floor(k / cols) - (rows - 1) / 2) * CH;
    const rng = new Rng(s.seed);
    // orbits
    const loops = [];
    const planets = s.planets.filter((d) => d.kind === 'planet');
    for (const d of planets) {
      const r = rmap(d.orbit.a), seg = 200, v = [];
      for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; v.push(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const l = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.45, 0.58, 0.8), transparent: true, opacity: 0.9, depthTest: false, toneMapped: false })); l.frustumCulled = false; group.add(l);
    }
    // star glow
    const sc = s.star.color, big = s.star.radius / 2.5e8;
    group.add(pts([cx, 0, cz], [sc[0] * 2.4, sc[1] * 2.4, sc[2] * 2.4], [(40 + 60 * big) * px], GLOW_FS, 1, px, true));
    group.add(pts([cx, 0, cz], [sc[0] * 0.5, sc[1] * 0.5, sc[2] * 0.5], [(150 + 110 * big) * px], GLOW_FS, 0.22, px, true));
    // bodies
    const bp = [], bc = [], bs = [], rp = [], rcol = [], rsz = [];
    const where = new Map();
    for (const d of planets) {
      const r = rmap(d.orbit.a), th = d.orbit.node + d.orbit.peri + d.orbit.M0;
      const x = cx + Math.cos(th) * r, z = cz + Math.sin(th) * r; where.set(d.id, [x, z, th]);
      const gas = d.type === 'gas', pc = gas ? d.palette[1] : d.palette[0];
      bp.push(x, 0, z); bc.push(pc[0] * 1.5, pc[1] * 1.5, pc[2] * 1.5); bs.push((gas ? 13 + 13 * (d.radius - 2e7) / 5e7 : 6 + 7 * (d.radius / 4e6)) * px);
      if (d.rings) { const rr = (d.rings.outer / d.radius) * 6.5; const seg = 64, v = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; v.push(x + Math.cos(a) * rr * 5, 0, z + Math.sin(a) * rr * 1.6); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const l = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: new THREE.Color(d.rings.color[0] * 1.5, d.rings.color[1] * 1.5, d.rings.color[2] * 1.5), transparent: true, opacity: 0.9, depthTest: false, toneMapped: false })); l.frustumCulled = false; group.add(l); }
    }
    let mi = 0, lastHost = null;
    for (const d of s.planets) {
      if (d.kind !== 'moon') { lastHost = d; mi = 0; continue; }
      const w = where.get(d.orbit.parent); if (!w) continue; mi++;
      const off = 38 + mi * 22, a = rng.range(0, 6.28);
      bp.push(w[0] + Math.cos(a) * off, 0, w[1] + Math.sin(a) * off); const pc = d.palette[0]; bc.push(pc[0] * 1.5, pc[1] * 1.5, pc[2] * 1.5); bs.push((3.5 + 3 * d.radius / 3e6) * px);
    }
    group.add(pts(bp, bc, bs, BALL_FS, 1, px, false));
    // belts
    for (const b of s.belts) {
      const r0 = rmap(b.inner), r1 = rmap(b.outer), n = 700, P = [], C = [], S = [];
      for (let i = 0; i < n; i++) { const a = rng.range(0, 6.2832), r = rng.range(r0, r1); P.push(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); const t = rng.range(0.5, 1); C.push(0.7 * t, 0.62 * t, 0.5 * t); S.push(2.2 * px); }
      group.add(pts(P, C, S, GLOW_FS, 1.2, px, true));
    }
    // title
    const t = label(`${s.name}   ·   ${s.star.cls}${s.star.giant ? ' giant' : ''} ${s.star.temperature} K`, `${planets.length} planets, ${s.planets.length - planets.length} moons${s.belts.length ? ', ' + s.belts.length + ' belt' : ''}  ·  danger ${(s.danger * 100).toFixed(0)}%  ·  ${s.tags.slice(1, 4).join(' · ')}`);
    t.position.set(cx - CW * 0.46, 0, cz - CH * 0.44); group.add(t);
    // planet name tags (small)
    for (const d of planets) { const w = where.get(d.id); const lb = label(d.name, d.type + (d.rings ? ' · rings' : ''), 900); lb.position.set(w[0] + 30, 0, w[1] + 8); group.add(lb); }
  });
  const eye = new THREE.Vector3(0, dist, 0), m = new THREE.Matrix4().lookAt(eye, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1));
  engine.camPos.copy(eye); engine.camQuat.setFromRotationMatrix(m);
  engine.addSystem({ order: 70, sync(e) { e.rel(new THREE.Vector3(0, 0, 0), group.position); } });
  console.log('[d1] orrery systems: ' + ids.map((i) => `${i}:${gal.system(i).name}`).join(', '));
});
