// Small helpers for building sets in screen-anchored coordinates.
import * as THREE from 'three';
import { sp } from './camera.js';
import { grid } from './geo.js';
import { mat } from './material.js';
import { mesh } from '../food/burger.js';

export function roundedShape(x0, y0, x1, y1, r) {
  const s = new THREE.Shape();
  const w = x1 - x0, h = y1 - y0;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

// rounded bevelled box given in screen pixels; front face at depth zf
export function rbox(D, x0, y0, x1, y1, zf, depth, material, { r = 8, bevel = 4, hole = null } = {}) {
  const a = sp(D, x0, y0, zf), b = sp(D, x1, y1, zf);
  const shape = roundedShape(a.x + bevel, b.y + bevel, b.x - bevel, a.y - bevel, r);
  if (hole) {
    const ha = sp(D, hole[0], hole[1], zf), hb = sp(D, hole[2], hole[3], zf);
    const h = roundedShape(ha.x, hb.y, hb.x, ha.y, hole[4] || 10);
    shape.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 16 });
  const m = mesh(g, material);
  m.position.z = zf - depth + bevel;
  return m;
}

// flat quad covering a screen rectangle at depth z; aData.xy carries screen pixel coordinates
export function quad(D, x0, y0, x1, y1, z, material, nx = 1, ny = 1) {
  const g = grid(nx, ny, (u, v) => {
    const X = x0 + (x1 - x0) * u, Y = y1 + (y0 - y1) * v;
    const p = sp(D, X, Y, z);
    return { p: [p.x, p.y, p.z], uv: [u, v], d: [X, Y, 0, 0] };
  });
  return mesh(g, material);
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, c);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

// vertical colour ramp texture from [[screenY, '#hex'], ...]
export function rampTex(stops, y0, y1) {
  return canvasTex(4, 1024, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 1024);
    for (const [y, c] of stops) gr.addColorStop(Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), c);
    g.fillStyle = gr; g.fillRect(0, 0, 4, 1024);
  });
}

// material whose tone follows a measured vertical ramp (brushed stainless, painted panels)
export function rampMat(D, stops, y0, y1, { brush = 0.05, diffuse = 0.25, self = 0.82, rough = 0.34, spec = 0.35, xTint = [1, 1, 1] } = {}) {
  return mat('ramp', { map: rampTex(stops, y0, y1), p: [D, y0, y1, brush], q: [diffuse, self, rough, spec], a: [xTint[0], xTint[0], xTint[0]], b: [xTint[1], xTint[1], xTint[1]], c: [xTint[2], xTint[2], xTint[2]] });
}

// alpha-tested printed decal drawn with canvas code, placed over a screen rectangle
export function decal(D, x0, y0, x1, y1, z, draw, { scale = 2, rough = 0.6, self = 0, diffuse = 1 } = {}) {
  const tex = canvasTex(Math.ceil((x1 - x0) * scale), Math.ceil((y1 - y0) * scale), (g) => {
    g.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    draw(g);
  });
  return quad(D, x0, y0, x1, y1, z, mat('decal', { map: tex, p: [rough, self, diffuse, 0] }));
}

export const flat = (hex, rough = 0.5, metal = 0, coat = 0, self = 0) => mat('plain', { a: hex, p: [rough, metal, coat, self] });
