// Gets every shader compiled once, in parallel, while the rest of the world is still being built.
//
// The compiling used to begin only after the last area was built, and the world waited on it. Here
// each area's materials are handed to the driver as soon as all the lights exist (the reveal makes
// the stage spots, so it is built before the city: the city is the long build the compiling hides
// under). A throwaway render comes first, so that three counts the lid mirror's clipping plane;
// without it every program built early would be thrown away.

const ORDER = ['instrument', 'reveal', 'city'];

export function stageAreas(areas, { onArea = () => {} } = {}) {
  const rank = (a) => {
    const i = ORDER.indexOf(a.name);
    return i < 0 ? ORDER.length : i;
  };
  const sorted = [...areas].sort((a, b) => rank(a) - rank(b));
  let primed = false;
  let lit = !sorted.some((a) => a.name === 'reveal');
  let target = null;

  // the harness adds the lantern glow after the areas; it changes the program, so it goes on now
  const glow = (ctx, group) => group.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) ctx.lights.applyGlow(m);
  });

  /**
   * Hand programs to the driver; they compile on its own threads. With `group` null this is
   * everything in the scene, otherwise one group that is not in the scene yet.
   */
  function compile(ctx, group) {
    const { THREE, renderer, scene, camera } = ctx;
    target ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const keep = renderer.getRenderTarget();
    renderer.setRenderTarget(target); // linear output, as in the live frame
    if (group) renderer.compile(group, camera, scene);
    else renderer.compile(scene, camera);
    renderer.setRenderTarget(keep);
    renderer.getContext().flush();
  }

  return sorted.map((area) => {
    const create = area.mod.create ?? area.mod.default;
    const mod = {
      ...area.mod,
      async create(ctx) {
        if (!primed) {
          primed = true;
          ctx.renderer.render(new ctx.THREE.Scene(), ctx.camera);
        }
        const started = performance.now();
        const part = await create(ctx);
        const built = performance.now();
        if (part?.group) {
          try {
            glow(ctx, part.group);
            if (area.name === 'reveal') {
              // its stage spots complete the light set: compile it and all that was waiting
              lit = true;
              const parent = part.group.parent;
              ctx.scene.add(part.group);
              compile(ctx, null);
              ctx.scene.remove(part.group);
              parent?.add(part.group);
            } else if (lit) {
              compile(ctx, part.group);
            }
          } catch (e) {
            console.warn('early compile skipped', area.name, e); // the harness compiles it anyway
          }
        }
        onArea(area.name, { build: Math.round(built - started), submit: Math.round(performance.now() - built) });
        return part;
      },
    };
    return { ...area, mod };
  });
}

/**
 * Areas may draw private scenes of their own (the phone's screen), whose programs would be built
 * one at a time on first sight. Draw some frames that only note them, then compile them together.
 */
export async function compilePrivateScenes(harness, times) {
  const { renderer } = harness;
  const render = renderer.render;
  const found = new Map(); // scene -> how it was about to be drawn
  renderer.render = (scene, camera) => {
    if (scene === harness.scene) render.call(renderer, scene, camera);
    else if (!found.has(scene)) found.set(scene, { camera, target: renderer.getRenderTarget() });
  };
  try {
    for (const t of times) harness.renderLive({ t });
  } finally {
    renderer.render = render;
  }
  const ready = [...found].map(([scene, { camera, target }]) => {
    renderer.setRenderTarget(target);
    return renderer.compileAsync(scene, camera);
  });
  renderer.setRenderTarget(null);
  await Promise.all(ready);
}
