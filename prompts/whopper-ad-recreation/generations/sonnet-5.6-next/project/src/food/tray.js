// Gold serving tray with a printed retro-stripe liner (painted on a canvas in code).
import * as THREE from 'three';
import { sweepRoundRect, roundRectPlane } from '../core/geo.js';
import { mat } from '../core/material.js';
import { rng } from '../core/util.js';
import { mesh } from './burger.js';

export const TRAY = { W: 1000, D: 701.75, r: 73, hr: 48.3, slope: 15 };

let linerTex = null;
function liner() {
  if (linerTex) return linerTex;
  const c = document.createElement('canvas'); c.width = 2000; c.height = 1400;
  const g = c.getContext('2d');
  const r = rng(5);
  g.fillStyle = '#ece7dc'; g.fillRect(0, 0, 2000, 1400);
  // bands run along the long (x) axis of the tray
  const wavy = (y0, y1, col, x0 = 0, x1 = 2000, amp = 10, seed = 1) => {
    const q = rng(seed);
    g.fillStyle = col; g.beginPath(); g.moveTo(x0, y0);
    for (let x = x0; x <= x1; x += 80) g.lineTo(x, y0 + (q() - 0.5) * amp);
    for (let x = x1; x >= x0; x -= 80) g.lineTo(x, y1 + (q() - 0.5) * amp);
    g.closePath(); g.fill();
  };
  wavy(60, 240, '#e8832a', 0, 2000, 6, 2);
  // dark checker band
  g.fillStyle = '#4a1c10'; g.fillRect(0, 240, 2000, 200);
  g.fillStyle = '#2d120c';
  for (let x = 0; x < 2000; x += 170) { g.beginPath(); g.moveTo(x, 240); g.lineTo(x + 85, 240); g.lineTo(x + 55, 440); g.lineTo(x - 30, 440); g.fill(); }
  wavy(440, 585, '#1f9a5a', 0, 1500, 26, 3);
  // white band with thin dark ticks
  for (let x = 40; x < 2000; x += 92) { g.fillStyle = '#33160d'; g.fillRect(x, 590, 9, 250); }
  wavy(850, 1030, '#e2432a', 0, 1750, 18, 4);
  wavy(1030, 1190, '#1f9a5a', 260, 2000, 40, 5);
  // leaf veins on the upper green
  g.strokeStyle = '#d9ead8'; g.lineWidth = 7;
  for (let k = 0; k < 6; k++) { g.beginPath(); const x = 420 + k * 260; g.moveTo(x, 1180); g.quadraticCurveTo(x + 90, 1090, x + 230, 1048); g.stroke(); }
  wavy(1190, 1330, '#e8832a', 1250, 2000, 22, 6);
  // rounded white blocks (illustrated toppings)
  g.fillStyle = '#eee9de';
  [[300, 560, 260, 120], [880, 600, 330, 130], [1560, 520, 300, 140]].forEach(([x, y, w, h]) => { g.beginPath(); g.roundRect(x, y, w, h, 60); g.fill(); });
  // print grain
  for (let i = 0; i < 20000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * 2000, r() * 1400, 1 + r() * 3, 1 + r() * 2); }
  // press-print is duller than screen colour
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#cfc9bf'; g.fillRect(0, 0, 2000, 1400); g.globalCompositeOperation = 'source-over';
  linerTex = new THREE.CanvasTexture(c);
  linerTex.anisotropy = 8;
  linerTex.colorSpace = THREE.NoColorSpace;
  return linerTex;
}

export function buildTray({ crumbs = true, linerShift = 0 } = {}) {
  const g = new THREE.Group();
  const gold = mat('metal', { a: '#c9a455', p: [0.34, 0, 0.55, 0], q: [1, 0.6, 0, 0], side: THREE.DoubleSide });
  const { W, D, r, slope } = TRAY;
  const section = [[-slope - 14, 2.5], [-slope - 6, 1], [-slope, 0], [-slope * 0.62, 9], [-5, 30], [-1.5, 38], [0, 41.5], [3.5, 43.5], [5, 48], [3, 52], [-2, 53.5], [-8, 52], [-10.5, 48.5], [-11, 45.5], [-14.5, 47.5], [-18, 44], [-23, 26], [-27, 15], [-33, 12]];
  g.add(mesh(sweepRoundRect(W, D, r, section), gold));
  const floor = mesh(roundRectPlane(W - 62, D - 62, r - 28), gold);
  floor.position.y = 11.5;
  g.add(floor);
  const bottom = mesh(roundRectPlane(W - 2 * slope - 20, D - 2 * slope - 20, r - 20), gold);
  bottom.position.y = 3;
  g.add(bottom);
  const lm = mat('paper', { map: liner(), p: [0.46, 0.06, 0.6, 0] });
  const lp = mesh(roundRectPlane(W - 104, D - 104, r - 40), lm);
  lp.position.y = 13.2 + linerShift;
  g.add(lp);
  if (crumbs) {
    const q = rng(11);
    const seedMat = mat('plain', { a: '#e9d6a8', p: [0.45, 0, 0.1, 0] });
    const geo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 14; i++) {
      const s = mesh(geo, seedMat);
      s.position.set((q() - 0.5) * 820, 15.5, (q() - 0.5) * 520);
      s.scale.set(5 + q() * 2, 2.2, 3.2);
      s.rotation.y = q() * 6;
      g.add(s);
    }
  }
  return g;
}
