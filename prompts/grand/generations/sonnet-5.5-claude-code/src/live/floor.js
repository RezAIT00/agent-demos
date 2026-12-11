// The height of whatever is solid inside the case, so the free camera never goes into it. It is
// read once from the finished scene itself (a depth image from straight above, tile by tile), so
// it follows every house, pin and gatehouse the areas have built, whatever they add.

const X0 = -800, X1 = 800, Z0 = -2800, Z1 = 40;
const CELL = 3;
const TOP = 96; // look down from here: under the lid, above everything in the case
const DEPTH = 420;
export const NOTHING = -1e9;

export async function buildFloor(harness, t = 6) {
  const { THREE, renderer, scene, uniforms } = harness.ctx;
  const W = Math.ceil((X1 - X0) / CELL);
  const H = Math.ceil((Z1 - Z0) / CELL);
  const raw = new Float32Array(W * H).fill(NOTHING);
  const tilesX = 2, tilesZ = 3;
  const tw = Math.ceil(W / tilesX), th = Math.ceil(H / tilesZ);

  const depthTarget = new THREE.WebGLRenderTarget(tw, th, { depthTexture: new THREE.DepthTexture(tw, th, THREE.FloatType) });
  const readTarget = new THREE.WebGLRenderTarget(tw, th, { type: THREE.FloatType, depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tDepth: { value: depthTarget.depthTexture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform highp sampler2D tDepth; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tDepth, vUv).x, 0.0, 0.0, 1.0); }',
    depthTest: false,
    depthWrite: false,
  }));
  const flat = new THREE.Scene();
  flat.add(quad);
  const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pixels = new Float32Array(tw * th * 4);
  const ortho = new THREE.OrthographicCamera(-(tw * CELL) / 2, (tw * CELL) / 2, (th * CELL) / 2, -(th * CELL) / 2, 0, DEPTH);

  for (let tz = 0; tz < tilesZ; tz++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const cx = X0 + (tx * tw + tw / 2) * CELL;
      const cz = Z0 + (tz * th + th / 2) * CELL;
      // a frame from above first, so that detail levels are chosen for this part of the piano
      harness.renderLive({ t, camera: { position: [cx, 420, cz + 2], target: [cx, 0, cz], focalLength: 12, fNumber: 8, focusDistance: 420 } });
      const origin = uniforms.uOrigin.value;
      ortho.position.set(cx - origin.x, TOP - origin.y, cz - origin.z);
      ortho.up.set(0, 0, -1);
      ortho.lookAt(cx - origin.x, TOP - origin.y - 100, cz - origin.z);
      ortho.updateMatrixWorld();
      renderer.setRenderTarget(depthTarget);
      renderer.render(scene, ortho);
      renderer.setRenderTarget(readTarget);
      renderer.render(flat, flatCamera);
      renderer.readRenderTargetPixels(readTarget, 0, 0, tw, th, pixels);
      renderer.setRenderTarget(null);
      for (let row = 0; row < th; row++) {
        // image rows run bottom (+z) to top (-z)
        const gz = tz * th + (th - 1 - row);
        if (gz >= H) continue;
        for (let col = 0; col < tw; col++) {
          const gx = tx * tw + col;
          if (gx >= W) continue;
          const d = pixels[(row * tw + col) * 4];
          if (d < 1) raw[gz * W + gx] = TOP - d * DEPTH;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  depthTarget.dispose();
  readTarget.dispose();
  quad.geometry.dispose();
  quad.material.dispose();

  // widen every thing a little and round its shoulders, so the camera rides over it smoothly
  const spread = (src, r, pick) => {
    const mid = new Float32Array(W * H);
    const out = new Float32Array(W * H);
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        let v = src[z * W + x];
        for (let k = -r; k <= r; k++) v = pick(v, src[z * W + Math.min(W - 1, Math.max(0, x + k))]);
        mid[z * W + x] = v;
      }
    }
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        let v = mid[z * W + x];
        for (let k = -r; k <= r; k++) v = pick(v, mid[Math.min(H - 1, Math.max(0, z + k)) * W + x]);
        out[z * W + x] = v;
      }
    }
    return out;
  };
  const wide = spread(raw, 2, Math.max);

  const sample = (grid, x, z) => {
    const fx = (x - X0) / CELL - 0.5;
    const fz = (z - Z0) / CELL - 0.5;
    if (fx < 0 || fz < 0 || fx >= W - 1 || fz >= H - 1) return NOTHING;
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const a = grid[j * W + i], b = grid[j * W + i + 1], c = grid[(j + 1) * W + i], d = grid[(j + 1) * W + i + 1];
    if (a === NOTHING || b === NOTHING || c === NOTHING || d === NOTHING) return Math.max(a, b, c, d);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };

  let filled = 0;
  for (const v of raw) if (v !== NOTHING) filled++;
  return {
    /** Exact-ish surface, for picking what is under the cursor. */
    surface: (x, z) => sample(raw, x, z),
    /** Widened surface, for keeping the camera out of things. */
    solid: (x, z) => sample(wide, x, z),
    coverage: filled / raw.length,
  };
}
