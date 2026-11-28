// WP-I capture-pipeline test scene. Moving camera, HDR emissives, frame-index barcode drawn INSIDE the WebGL canvas (16 bits, top-left) and in the DOM
// (top-right) + DOM colour swatches + timecode, so tools/capture.mjs output can be verified frame-exactly (no drops / duplicates / stale frames) and for colour.
//   node build.mjs i_pipeline  &&  node tools/capture.mjs dev/i_pipeline --q "dur=10" --seconds 10 --seg 5 --out renders/test_pipeline.mp4
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { mulberry32 } from '../core/rng.js';
import { installCapture } from './capture-hook.js';
import { renderScoreWav } from './score.js';

boot(async (engine, p) => {
  const DUR = +(p.dur || 10);
  const W = engine.canvas.width, H = engine.canvas.height;
  const R = mulberry32(11);
  const T = { t0: 0 };

  // ---- scene content ----
  engine.sunDirUniv.set(0.5, 0.35, 0.8).normalize();
  const planetTex = (() => { // banded gas-giant-ish texture (seeded)
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); const r = mulberry32(5);
    for (let y = 0; y < 256; y++) { const v = 0.5 + 0.25 * Math.sin(y * 0.13 + Math.sin(y * 0.031) * 3) + (r() - 0.5) * 0.08; g.fillStyle = `rgb(${Math.round(210 * v + 30)},${Math.round(140 * v + 40)},${Math.round(90 * v + 40)})`; g.fillRect(0, y, 512, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(30, 96, 48), new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.9, metalness: 0 }));
  // the scene is CAMERA-RELATIVE (engine.js): every object keeps a univ position and sync() writes mesh.position = univ - engine.origin
  planet.userData.univ = new THREE.Vector3(-26, 6, -75);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 5), new THREE.MeshStandardMaterial({ color: 0x88aaff, metalness: 0.35, roughness: 0.3 }));
  core.userData.univ = new THREE.Vector3(0, 0, 0);
  const orbs = [];
  for (let i = 0; i < 7; i++) {
    const hue = new THREE.Color().setHSL(i / 7, 0.8, 0.5).multiplyScalar(14);
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 12), new THREE.MeshBasicMaterial({ color: hue }));
    o.userData = { ph: (i / 7) * Math.PI * 2, rad: 4.2 + (i % 3) * 0.9, sp: 0.55 + (i % 4) * 0.12, tilt: i * 0.37, univ: new THREE.Vector3() };
    orbs.push(o);
  }
  const starPos = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) { const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = 300 + R() * 200; starPos.set([s * Math.cos(th) * d, u * d, s * Math.sin(th) * d], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(9, 9, 11), size: 1.6, sizeAttenuation: false }));
  stars.frustumCulled = false;
  engine.scene.add(planet, core, stars, ...orbs);

  // ---- WebGL-side frame barcode: 16 quads glued to the camera (view space), each 24 px, row at y=24px from x=24px step 30px ----
  const bits = [];
  const qg = new THREE.PlaneGeometry(1, 1);
  for (let k = 0; k < 16; k++) { const m = new THREE.Mesh(qg, new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) })); m.frustumCulled = false; bits.push(m); engine.scene.add(m); }
  const bg = new THREE.Mesh(qg, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.02, 0.02) })); bg.frustumCulled = false; engine.scene.add(bg);

  // ---- DOM overlays (captured by Page.captureScreenshot only): timecode, DOM barcode (top-right) and exact-sRGB swatches (bottom-right) ----
  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;left:24px;bottom:20px;font:700 30px/1.1 Consolas,monospace;color:#fff;text-shadow:0 0 6px #000;white-space:pre';
  const domBits = document.createElement('div'); domBits.style.cssText = 'position:fixed;right:24px;top:24px;display:flex;gap:6px';
  const dbs = []; for (let k = 0; k < 16; k++) { const d = document.createElement('div'); d.style.cssText = 'width:24px;height:24px;background:#000'; domBits.appendChild(d); dbs.push(d); }
  const sw = document.createElement('div'); sw.style.cssText = 'position:fixed;right:24px;bottom:20px;display:flex;gap:6px';
  for (const c of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#808080', '#000000', '#ffcc99', '#336699']) { const d = document.createElement('div'); d.style.cssText = `width:44px;height:44px;background:${c}`; sw.appendChild(d); }
  document.body.append(hud, domBits, sw);

  const q = new THREE.Quaternion(), v = new THREE.Vector3(), m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), tgt = new THREE.Vector3(), cp = new THREE.Vector3();
  const fpsOf = () => (window.__capture && window.__capture.state.fps) || 60;
  const quadAt = (mesh, pxX, pxY, wPx, hPx = wPx) => { // place a quad glued to the camera at view distance 0.5 (pixel-exact: centre pxX,pxY size wPx x hPx)
    const fov = (engine.fov * Math.PI) / 180, halfH = Math.tan(fov / 2) * 0.5, halfW = halfH * (W / H);
    v.set((pxX / W * 2 - 1) * halfW, (1 - pxY / H * 2) * halfH, -0.5).applyQuaternion(engine.camQuat);
    mesh.position.copy(v); mesh.quaternion.copy(engine.camQuat); mesh.scale.set((wPx / H) * 2 * halfH, (hPx / H) * 2 * halfH, 1);
  };

  engine.addSystem({
    order: 40,
    update() {
      const t = engine.time - T.t0, k = t / DUR;
      // camera: slow orbit + push-in (pure function of film time)
      const a = t * 0.42, rad = 15 - 7 * Math.sin(k * Math.PI) ;
      cp.set(Math.cos(a) * rad, 2.5 + Math.sin(t * 0.7) * 1.4, Math.sin(a) * rad);
      engine.camPos.copy(cp);
      tgt.set(0, 0, 0); m4.lookAt(cp, tgt, up); engine.camQuat.setFromRotationMatrix(m4);
      engine.fov = 58 + 6 * Math.sin(t * 0.9);
      core.rotation.y = t * 0.5; core.rotation.x = t * 0.21;
      planet.rotation.y = t * 0.05;
      for (const o of orbs) { const d = o.userData, ang = d.ph + t * d.sp; d.univ.set(Math.cos(ang) * d.rad, Math.sin(ang * 1.3 + d.tilt) * 1.6, Math.sin(ang) * d.rad); }
    },
    sync() {
      for (const m of [planet, core, ...orbs]) engine.rel(m.userData.univ, m.position); // camera-relative placement
      stars.position.copy(engine.origin).multiplyScalar(-1); // stars are 'infinitely' far: keep them centred on the camera... (univ origin offset only)
      const t = engine.time - T.t0, idx = Math.max(0, Math.round(t * fpsOf()));
      quadAt(bg, 24 + (15 * 30) / 2 + 12, 24 + 12, 16 * 30 + 8, 36);
      bg.position.multiplyScalar(1.0002); // keep the bits in front of the backing plate (depth)
      for (let b = 0; b < 16; b++) {
        const on = (idx >> (15 - b)) & 1;
        quadAt(bits[b], 24 + b * 30 + 12, 24 + 12, 24);
        bits[b].material.color.setScalar(on ? 40 : 0);
        dbs[b].style.background = on ? '#fff' : '#000';
      }
      hud.textContent = `FRAME ${String(idx).padStart(5, '0')}   T ${t.toFixed(3)} s`;
    },
  });

  const director = {
    duration: DUR,
    shots: [{ id: 'hero', t0: 0, t1: DUR * 0.5 }, { id: 'combat', t0: DUR * 0.5, t1: DUR }],
    start(e) { T.t0 = e.time; },
  };
  installCapture(engine, { director, score: (o) => renderScoreWav({ seed: 7, ...o }) });
});
