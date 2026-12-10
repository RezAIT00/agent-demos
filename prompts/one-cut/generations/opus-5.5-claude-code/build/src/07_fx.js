// ============================================================================
// Rain streaks (thousands, with parallax) and ground splashes. Rendered into
// their own target; the painter decides their colour (white on dark, ink on
// light) and cuts / misregisters them with everything else.
// ============================================================================
function buildRain(ndTex) {
  const R = rnd(555);
  const N = 7600;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(N * 4), b = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const near = i < 1800;
    const x = near ? (R() - .5) * 5.2 : (R() - .5) * 7.4;
    const z = near ? lerp(6, 27, R()) : lerp(-17, 27, Math.pow(R(), .9));
    a.set([x, R() * 16, z, R()], i * 4);
    b.set([R(), R(), R(), 0], i * 4);
  }
  g.setAttribute('aDrop', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('aDrop2', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = N;
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT_RAIN, fragmentShader: FRAG_RAIN,
    uniforms: { uRainT: SU.uRainT, uRainSpeed: SU.uRainSpeed, uPxScale: { value: PX }, uRes: SU.uRes, uND: { value: ndTex }, uCamPos: { value: V3() } },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;

  const NS = 1100;
  const gs = new THREE.InstancedBufferGeometry();
  gs.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  gs.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) s.set([(R() - .5) * 5.8, lerp(-15.5, 25, Math.pow(R(), .8)), R(), R()], i * 4);
  gs.setAttribute('aSp', new THREE.InstancedBufferAttribute(s, 4));
  gs.instanceCount = NS;
  const ms = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT_SPLASH, fragmentShader: FRAG_SPLASH,
    uniforms: { uRainT: SU.uRainT, uPxScale: { value: PX }, uRes: SU.uRes, uND: { value: ndTex } },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const splash = new THREE.Mesh(gs, ms); splash.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh); scene.add(splash);
  return { scene, mesh, splash, mat, ms };
}
