// Seeded textures for areas that need a real texture (most surfaces are procedural shaders in
// materials.js and need none).
//   ctx.textures.noise(size, seed)               tileable RGBA value-noise DataTexture
//   ctx.textures.canvas(w, h, (g, w, h) => {})   CanvasTexture drawn once with 2D canvas calls
//   ctx.textures.shader(w, h, glsl, uniforms)    texture rendered on the GPU; glsl defines
//                                                vec4 texel(vec2 uv)
import { NOISE_GLSL } from './glsl.js';

export function createTextures(THREE, renderer) {
  const cache = new Map();

  function noise(size = 256, seed = 1) {
    const key = `noise:${size}:${seed}`;
    if (cache.has(key)) return cache.get(key);
    let s = (seed * 2654435761) >>> 0;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const data = new Uint8Array(size * size * 4);
    const octaves = [8, 16, 32, 64].map((n) => ({ n, v: Float32Array.from({ length: n * n * 4 }, rand) }));
    const ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (let c = 0; c < 4; c++) {
          let sum = 0, amp = 0.5;
          for (const { n, v } of octaves) {
            const fx = (x / size) * n, fy = (y / size) * n;
            const ix = Math.floor(fx), iy = Math.floor(fy);
            const tx = ease(fx - ix), ty = ease(fy - iy);
            const at = (i, j) => v[(((j % n) * n) + (i % n)) * 4 + c];
            const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx;
            const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
            sum += amp * (a + (b - a) * ty);
            amp *= 0.5;
          }
          data[(y * size + x) * 4 + c] = Math.round((sum / 0.9375) * 255);
        }
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    cache.set(key, tex);
    return tex;
  }

  function canvas(w, h, draw, { srgb = true } = {}) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    draw(el.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(el);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  function shader(w, h, glsl, uniforms = {}, { type = THREE.UnsignedByteType, wrap = THREE.RepeatWrapping } = {}) {
    const target = new THREE.WebGLRenderTarget(w, h, {
      type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: wrap, wrapT: wrap,
    });
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv;\n${NOISE_GLSL}\n${glsl}\nvoid main(){ gl_FragColor = texel(vUv); }`,
      depthTest: false,
      depthWrite: false,
    });
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    scene.add(quad);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(previous);
    quad.geometry.dispose();
    material.dispose();
    return target.texture;
  }

  return { noise, canvas, shader };
}
