import * as THREE from 'three';
import { SUN_DIR, CORE_POS } from '../config.js';
import { rng } from '../lib/math.js';

export function makeNoiseTexture(N = 512) {
  const data = new Uint8Array(N * N * 4);
  const r = rng(99);
  // periodic value-noise lattices
  const lattice = (period) => {
    const g = new Float32Array(period * period);
    for (let i = 0; i < g.length; i++) g[i] = r();
    return (u, v) => {
      const x = u * period, y = v * period;
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const x0 = xi % period, x1 = (xi + 1) % period, y0 = yi % period, y1 = (yi + 1) % period;
      const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
  };
  const fbmA = [lattice(8), lattice(16), lattice(32), lattice(64), lattice(128)];
  const fbmB = [lattice(8), lattice(16), lattice(32), lattice(64), lattice(128)];
  const fine = lattice(256);
  const cellN = 32;
  const cells = new Float32Array(cellN * cellN * 2);
  for (let i = 0; i < cells.length; i++) cells[i] = r();
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N;
      let a = 0, b = 0, w = 0.5, tot = 0;
      for (let o = 0; o < 5; o++) {
        a += w * fbmA[o](u, v);
        b += w * fbmB[o](u, v);
        tot += w;
        w *= 0.56;
      }
      const cx = u * cellN, cy = v * cellN, ix = Math.floor(cx), iy = Math.floor(cy);
      let f1 = 9;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = (ix + dx + cellN) % cellN, gy = (iy + dy + cellN) % cellN;
          const px = ix + dx + cells[(gy * cellN + gx) * 2], py = iy + dy + cells[(gy * cellN + gx) * 2 + 1];
          const d = Math.hypot(px - cx, py - cy);
          if (d < f1) f1 = d;
        }
      }
      const k = (j * N + i) * 4;
      const contrast = (x) => Math.max(0, Math.min(255, ((x / tot - 0.5) * 1.65 + 0.5) * 255));
      data[k] = contrast(a);
      data[k + 1] = contrast(b);
      data[k + 2] = fine(u, v) * 255;
      data[k + 3] = Math.min(1, f1) * 255;
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const dummy = () => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
};

export const G = {
  uTime: { value: 0 },
  uViewPos: { value: new THREE.Vector3() },
  uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
  uSunColor: { value: new THREE.Vector3(4.25, 2.88, 1.72) },
  uOffset: { value: 60 },
  uNoise: { value: null },

  uShadow0: { value: null },
  uShadow1: { value: null },
  uShadow2: { value: null },
  uShadow3: { value: null },
  uShadowMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  uShadowTexel: { value: new THREE.Vector4(0.05, 0.2, 1, 3) },
  uShadowBias: { value: new THREE.Vector4(0.0002, 0.0002, 0.0002, 0.0002) },
  uShadowRes: { value: new THREE.Vector4(1 / 2048, 1 / 2048, 1 / 2048, 1 / 4096) },
  uSunHeight: { value: dummy() },

  uCorePos: { value: new THREE.Vector3(...CORE_POS) },
  uCoreColor: { value: new THREE.Vector3(5.2, 1.65, 0.34) },
  uLamp: { value: dummy() },
  uLampGain: { value: 2.6 },

  uNearFill: { value: 0 },   // live page only: lifts shade you zoom right into, like the eye adapting
  uClipY: { value: -1e9 },   // reflection pass discards everything below the mirror plane

  // filled in by the pipeline before the transparent pass
  uScene: { value: dummy() },
  uProj: { value: new THREE.Matrix4() },
  uInvProj: { value: new THREE.Matrix4() },
  uRes: { value: new THREE.Vector2(1, 1) },
  uReversed: { value: 1 },
  uBoatN: { value: 0 },

  uHeight: { value: dummy() },
  uSplatA: { value: dummy() },
  uSplatB: { value: dummy() },
  uGrassMask: { value: dummy() },
};

export function initUniforms() {
  G.uNoise.value = makeNoiseTexture();
}

// pick the shared uniform objects by name, plus extra private uniforms
const LIT = [
  'uTime', 'uViewPos', 'uSunDir', 'uSunColor', 'uOffset', 'uNoise', 'uShadow0', 'uShadow1', 'uShadow2', 'uShadow3',
  'uShadowMat', 'uShadowTexel', 'uShadowBias', 'uShadowRes', 'uSunHeight', 'uCorePos', 'uCoreColor', 'uLamp', 'uLampGain', 'uNearFill',
];
const UNLIT = ['uTime', 'uViewPos', 'uSunDir', 'uSunColor', 'uOffset', 'uNoise'];

export function uniforms(extra = {}, lit = true, more = []) {
  const u = {};
  for (const n of lit ? LIT : UNLIT) u[n] = G[n];
  for (const n of more) u[n] = G[n];
  return Object.assign(u, extra);
}
