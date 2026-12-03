// End title, drawn to a 2D canvas with system fonts and composited in the final pass.
import * as THREE from 'three';
import { smooth, easeOut, invLerp } from './util.js';

export const TITLE_IN = 36.3;

export async function createTitle(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.premultiplyAlpha = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;

  const family = '"Bahnschrift", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  try { await document.fonts.load(`300 100px ${family}`); } catch { /* system font */ }

  const word = 'FIRST LIGHT';
  const S = width / 1080;

  function draw(t) {
    g.clearRect(0, 0, width, height);
    const k = invLerp(TITLE_IN, 40, t);
    const size = 94 * S;
    const tracking = (21 + 11 * easeOut(k, 2)) * S;
    g.font = `300 ${size}px ${family}`;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    const widths = [...word].map((c) => g.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * (word.length - 1);
    let x = (width - total) / 2;
    const y = height * 0.815;
    [...word].forEach((ch, i) => {
      const d = Math.abs(i - (word.length - 1) / 2) / (word.length / 2);
      const a = smooth(TITLE_IN + d * 0.55, TITLE_IN + 0.8 + d * 0.55, t);
      g.globalAlpha = a;
      g.fillStyle = '#fdf6ec';
      g.fillText(ch, x, y + (1 - a) * 10 * S);
      x += widths[i] + tracking;
    });
    // hairline under the title
    const w = total * 0.62 * easeOut(invLerp(TITLE_IN + 0.7, TITLE_IN + 2.2, t), 3);
    const grad = g.createLinearGradient(width / 2 - w / 2, 0, width / 2 + w / 2, 0);
    grad.addColorStop(0, 'rgba(255,190,120,0)');
    grad.addColorStop(0.5, 'rgba(255,214,170,0.95)');
    grad.addColorStop(1, 'rgba(255,190,120,0)');
    g.globalAlpha = 1;
    g.fillStyle = grad;
    g.fillRect(width / 2 - w / 2, y + 34 * S, w, Math.max(1, 2 * S));
    texture.needsUpdate = true;
  }

  draw(40);
  return {
    texture,
    update(t) {
      if (t < TITLE_IN) return 0;
      draw(t);
      return 1;
    },
  };
}
