// Film frames by accumulation. Each sub-sample has its own instant inside a 180 degree shutter,
// its own point on the lens, pixel offset, sun direction and sky direction; they are averaged
// in linear light, then graded once.
import { sampleTable } from './lens.js';

export const SHUTTER = 1 / 120; // seconds of film time open per 1/60 s frame

// yield without the 4 ms clamp of setTimeout, so the GPU queue stays short
const channel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
const queue = [];
if (channel) channel.port1.onmessage = () => queue.shift()?.();
export const nextTask = () => new Promise((resolve) => {
  if (!channel) return setTimeout(resolve, 0);
  queue.push(resolve);
  channel.port2.postMessage(0);
});

export function createAccumulator(THREE, renderer, post) {
  const floatBlend = renderer.extensions.has('EXT_float_blend');
  let sampleTarget = null, sumTarget = null;

  const add = post.material(/* glsl */ `
uniform sampler2D tMap; uniform float uWeight;
varying vec2 vUv;
void main() {
	vec3 c = texture2D(tMap, vUv).rgb;
	if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
	gl_FragColor = vec4(clamp(c, 0.0, 160.0) * uWeight, 1.0);
}`, { tMap: { value: null }, uWeight: { value: 1 } }, {
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true,
  });

  function setSize(w, h) {
    if (sampleTarget && sampleTarget.width === w && sampleTarget.height === h) return;
    sampleTarget?.dispose();
    sumTarget?.dispose();
    sampleTarget = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    sumTarget = new THREE.WebGLRenderTarget(w, h, { type: floatBlend ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false });
  }

  /**
   * draw(sample, index) poses the world and renders it into `target`.
   * Resolves with the averaged HDR texture.
   */
  async function accumulate(n, draw) {
    const table = sampleTable(n);
    const gl = renderer.getContext();
    renderer.setRenderTarget(sumTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, false, false);
    for (let i = 0; i < n; i++) {
      draw(table[i], sampleTarget);
      add.uniforms.tMap.value = sampleTarget.texture;
      add.uniforms.uWeight.value = 1 / n;
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      post.pass(add, sumTarget);
      renderer.autoClear = auto;
      gl.flush();
      if (i % 8 === 7) await nextTask();
    }
    return sumTarget.texture;
  }

  return {
    setSize,
    accumulate,
    get target() { return sampleTarget; },
  };
}
