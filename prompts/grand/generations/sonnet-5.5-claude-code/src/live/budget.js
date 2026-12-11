// Keeps the live page's frame cheap. The frame is held up by the main thread issuing draw calls,
// and half of them go into three shadow maps that hardly change from one frame to the next, so one
// map is redrawn per frame (the near one every other frame) and the lid's reflection every other
// frame (every fourth while this thread is below about 45 frames a second). A map that is not redrawn is carried along when the floating origin moves. Things smaller
// than a texel of the map being drawn are left out of it: their shadow could not be seen. While the
// main thread is still behind (the pull-out to the hall), maps and reflection take turns. The picture
// gives up resolution only when it is the graphics card that is behind, since fewer pixels cannot
// help a frame that is waiting on the main thread.
import { Matrix4, Vector3 } from 'three';

/** Radius of one copy of a mesh in the world; Infinity where the shader decides its shape. */
function sizeOf(o) {
  if (o.isSkinnedMesh || o.customDepthMaterial) return Infinity;
  const g = o.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  let stretch = 1;
  if (o.isInstancedMesh) {
    const m = o.instanceMatrix.array;
    let most = 0;
    for (let i = 0; i < m.length; i += 16) {
      for (let c = i; c < i + 12; c += 4) most = Math.max(most, m[c] * m[c] + m[c + 1] * m[c + 1] + m[c + 2] * m[c + 2]);
    }
    if (!most) return Infinity; // nothing placed yet: cannot tell
    stretch = Math.sqrt(most);
  }
  return g.boundingSphere.radius * stretch * o.matrixWorld.getMaxScaleOnAxis();
}

export function createBudget(harness) {
  const { renderer, world } = harness;
  const { key, keyNear, sky } = harness.ctx.lights;
  const mirrors = harness.ctx.mirrors;
  const maps = [key, keyNear, sky];
  const turns = [keyNear, key, keyNear, sky];
  const origins = new Map(maps.map((l) => [l, new Vector3()])); // what each map's matrix refers to
  const here = new Vector3(), move = new Matrix4();
  const drawShadows = renderer.shadowMap.render;
  const drawMirrors = mirrors.render;
  let turn = 0, whole = 3, tick = 0, lean = false;
  let scale = 1, last = 0, gap = 0, work = 0, count = 0;

  for (const l of maps) l.shadow.autoUpdate = false;
  const casters = [];
  world.updateMatrixWorld(true);
  world.traverse((o) => {
    if (o.isMesh && o.castShadow) casters.push({ mesh: o, size: sizeOf(o) });
  });

  let enabled = true;

  renderer.shadowMap.render = (lights, scene, camera) => {
    if (!renderer.shadowMap.needsUpdate) return; // a second view of the same frame
    if (!enabled) whole = 1;
    here.copy(world.position).negate();
    // lean, a reflection frame draws no map
    const now = lean && tick % 2 === 0 ? null : turns[turn++ % turns.length];
    let texel = Infinity; // of the finest map drawn this time
    for (const l of maps) {
      const from = origins.get(l);
      const draw = whole > 0 || l === now;
      l.shadow.needsUpdate = draw;
      if (!draw) l.shadow.matrix.multiply(move.makeTranslation(here.x - from.x, here.y - from.y, here.z - from.z));
      from.copy(here);
      if (draw) texel = Math.min(texel, (2 * l.shadow.camera.right) / l.shadow.mapSize.x);
    }
    whole--;
    for (const c of casters) c.mesh.castShadow = !enabled || c.size > texel;
    drawShadows.call(renderer.shadowMap, lights, scene, camera);
  };

  mirrors.render = (scene, camera) => {
    if (!enabled || whole >= 0 || tick % (lean ? 4 : 2) === 0) drawMirrors(scene, camera);
  };

  /** Every 20 frames: how far apart they were, and how much of that this thread was drawing. */
  function resize() {
    const between = gap / count, drawing = work / count;
    let next = scale;
    if (between > 23.5 && drawing < 0.65 * between) next = Math.max(0.6, scale - 0.08);
    else if (between < 19 || drawing > 0.8 * between) next = Math.min(1, scale + 0.05);
    if (next !== scale) harness.setResolutionScale((scale = next), { automatic: false });
    if (between > 21.5 && drawing > 0.65 * between) lean = true;
    else if (between < 17) lean = false;
    gap = work = count = 0;
  }

  return {
    /** One live frame (harness.renderLive), timed. */
    draw(frame) {
      const start = performance.now();
      if (last && start - last < 250) {
        gap += start - last;
        count++;
      }
      last = start;
      tick++;
      harness.renderLive(frame);
      if (count) work += performance.now() - start;
      if (count >= 20) resize();
    },
    /** Off, every map and the mirror are drawn every frame (for measuring). */
    set enabled(on) {
      enabled = on;
    },
    /** After a jump of the camera: every map afresh for a few frames. */
    refresh() {
      whole = 2;
    },
  };
}
