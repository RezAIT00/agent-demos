// Shader / texture pre-warm (WP-A):  await engine.prewarm(scene?)   -> { materials, textures, ms }
// Call it after the content is loaded and BEFORE the first gameplay frame (loading screen). It
//   1. compiles every material program in the scene asynchronously (renderer.compileAsync = KHR_parallel_shader_compile where available), once per depth-pass
//      camera (layers differ), plus the whole HDR post stack,
//   2. uploads every texture the materials reference (map, normalMap, emissiveMap, ..., ShaderMaterial uniforms, scene.environment) with renderer.initTexture,
//      so the first draw does not stall on a texture upload.
// Materials that are created LATER (a planet streaming in) cannot be warmed in advance - create them hidden early, or call prewarm again after they exist.
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'envMap', 'bumpMap', 'displacementMap', 'lightMap',
  'specularMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap', 'transmissionMap', 'thicknessMap', 'gradientMap'];

export async function prewarm(engine, scene = engine.scene) {
  const r = engine.renderer, t0 = performance.now();
  const mats = new Set(), texs = new Set();
  scene.traverse((o) => {
    const m = o.material;
    if (!m) return;
    if (Array.isArray(m)) for (const mm of m) mats.add(mm); else mats.add(m);
  });
  for (const m of mats) {
    for (let i = 0; i < TEX_KEYS.length; i++) { const t = m[TEX_KEYS[i]]; if (t && t.isTexture) texs.add(t); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) texs.add(v); }
  }
  if (scene.environment && scene.environment.isTexture) texs.add(scene.environment);
  try {
    const jobs = [];
    for (const cam of engine.passes) jobs.push(r.compileAsync ? r.compileAsync(scene, cam) : Promise.resolve(r.compile(scene, cam)));
    await Promise.all(jobs);
  } catch (e) { console.warn('[prewarm] compile failed: ' + (e && e.message)); }
  for (const t of texs) { try { r.initTexture(t); } catch (_) { /* some textures (render targets) cannot be pre-initialised */ } }
  if (engine.pipeline && engine.pipeline.prewarm) { try { await engine.pipeline.prewarm(); } catch (_) { /* optional */ } }
  return { materials: mats.size, textures: texs.size, ms: +(performance.now() - t0).toFixed(1) };
}
