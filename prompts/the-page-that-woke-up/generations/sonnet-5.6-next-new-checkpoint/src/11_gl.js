/* small helpers for the 3D stage */
const GL = (() => {
  const HEAD = `precision highp float;
precision highp int;
precision highp sampler2D;
`;
  const VHEAD = HEAD + `uniform mat4 projectionMatrix, viewMatrix;
`;
  function mat(THREE, vs, fs, uniforms = {}, extra = {}) {
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VHEAD + vs, fragmentShader: HEAD + 'out vec4 outColor;\n' + fs, uniforms, side: THREE.DoubleSide, ...extra });
  }

  const QUAD_VS = `in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // one triangle covering the screen
  function screen(THREE) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const scene = new THREE.Scene(), camera = new THREE.Camera();
    const mesh = new THREE.Mesh(geo, null);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return {
      draw(renderer, material, target = null) { mesh.material = material; renderer.setRenderTarget(target); renderer.render(scene, camera); },
    };
  }
  const pass = (THREE, fs, uniforms, extra = {}) => mat(THREE, QUAD_VS, fs, uniforms, { depthTest: false, depthWrite: false, ...extra });

  // instanced attribute that is rewritten every sub-frame
  function inst(THREE, geo, name, size, count, dynamic = true) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
    if (dynamic) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  }
  function grid(THREE, nx, ny, instanced = true) {
    const g = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
    const pos = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(i / nx, j / ny, 0);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }
  const mesh = (THREE, geo, material, order = 0) => { const m = new THREE.Mesh(geo, material); m.frustumCulled = false; m.renderOrder = order; return m; };
  const target = (THREE, w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...opts });

  const QUAT = `vec3 qrot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
  return { mat, screen, pass, inst, grid, mesh, target, QUAD_VS, QUAT };
})();
