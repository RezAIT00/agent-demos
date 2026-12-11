// The city built into the piano: houses on the soundboard plain and the golden web, markets on the
// bridge, the harbour among the tuning pins, the interchange, and everyone who lives there.
// Everything is a function of tau and repeats every loop.
import { createPlan } from './plan.js';
import { createTown } from './town.js';
import { createCrowd } from './crowd.js';
import { createRiders } from './riders.js';
import { createProps } from './props.js';
import { createDetails } from './details.js';
import { createQuays } from './quays.js';
import { createHeights } from './heights.js';
import { createFx } from './fx.js';
import { lodPose } from './util.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export async function create(ctx) {
  const { THREE, score } = ctx;
  const group = new THREE.Group();
  group.name = 'city';
  const loop = score.tauEncore;
  const shared = {
    loop,
    plan: createPlan(ctx.layout, ctx.instrument),
    uShake: { value: 0 },
    stats: {},
    citizenUniforms: {
      uTau: ctx.uniforms.uTau,
      uLoop: { value: loop },
      uLookUp: { value: 0 },
      uNote: { value: Array.from({ length: 23 }, () => new THREE.Vector4()) },
    },
  };

  // how long each part of the build takes, in seconds (see __city.seconds)
  const seconds = (shared.stats.seconds = {});
  let mark = performance.now();
  const lap = (name, value) => {
    const now = performance.now();
    seconds[name] = Math.round((now - mark) / 10) / 100;
    mark = now;
    return value;
  };
  // the waves of the loud strikes: the citizens, lanterns and washing all read the same ones
  const fx = lap('fx', createFx(ctx, shared));
  shared.fx = fx;
  shared.citizenUniforms.uBlast = fx.uniform;
  const town = lap('town', createTown(ctx, shared));
  group.add(town.group);
  const crowd = createCrowd(ctx, shared);
  const props = createProps(ctx, shared);
  const tools = { town, crowd, props, group };
  lap('details', createDetails(ctx, shared, tools)); // also publishes shared.occupied
  const stalls = lap('quays', createQuays(ctx, shared, tools));
  lap('heights', createHeights(ctx, shared, tools));
  const people = lap('people', crowd.build(group));
  const fields = [...town.fields, ...stalls, ...people, ...lap('props', props.build(group))];
  const riders = lap('riders', createRiders(ctx, shared));
  group.add(riders.group);
  group.add(fx.dust());

  // ---- when each note sounds, and how loud the piano is
  const strikes = score.notes.filter((n) => !n.encore);
  const wrap = (tau) => ((tau % loop) + loop) % loop;
  const since = (L, tau) => {
    // seconds since this strike, wrapped so that the loop joins
    let d = L - tau;
    if (d < -loop / 2) d += loop;
    if (d > loop / 2) d -= loop;
    return d;
  };
  const noteLevel = new Float32Array(89);

  function listen(L, free) {
    noteLevel.fill(0);
    let energy = 0;
    for (const n of free ?? strikes) {
      const d = free ? L - n.tau : since(L, n.tau);
      if (d < -0.6 || d > 6) continue;
      // heads begin to turn just before the note arrives overhead
      const w = smooth(-0.55, 0.05, d) * (1 - smooth(0.9, 1.9, d));
      if (w > noteLevel[n.note]) noteLevel[n.note] = w;
      if (d > 0) energy += n.vel * n.vel * Math.exp(-d / 1.6) * smooth(0, 0.35, d);
    }
    const u = shared.citizenUniforms.uNote.value;
    for (let k = 0; k < 89; k++) u[k >> 2].setComponent(k & 3, noteLevel[k]);
    shared.uShake.value = smooth(40, 170, energy);
  }

  Object.assign(shared.stats, { citizens: crowd.count(), riders: riders.count, houses: town.houses.length, stalls: stalls.reduce((a, f) => a + f.items.length, 0) });
  globalThis.__city = shared.stats;
  // for tools: triangles the city hands to the main view at the current pose, by kind of mesh
  globalThis.__cityTris = () => {
    const out = {};
    const cam = ctx.camera;
    cam.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    group.updateWorldMatrix(true, true);
    group.traverse((o) => {
      if (!o.isMesh || !o.visible || o.name.endsWith(':mirror')) return;
      // whole meshes outside the picture are culled by three; instances were culled by the fields
      if (o.frustumCulled && !frustum.intersectsObject(o)) return;
      const g = o.geometry;
      const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
      const kind = o.name.split(/[-:]/)[0] || 'static';
      out[kind] = (out[kind] || 0) + tris * (o.isInstancedMesh ? o.count : 1);
    });
    return out;
  };
  const pose = lodPose(THREE);
  return {
    group,
    update(state) {
      // in explore mode the city answers the visitor's strikes, on their own unwrapped clock
      if (state.freeplay) listen(state.tau, state.strikes || []);
      else listen(wrap(state.tau));
      fx.update(state);
      shared.citizenUniforms.uLookUp.value = ctx.kinematics?.pedal?.sustain ?? 0;
      const p = pose(state.camera);
      for (const f of fields) f.update(p);
      riders.update(state);
    },
  };
}
