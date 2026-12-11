// Everyone whose feet are on something that does not move. Collected from all the city's parts,
// then drawn per kind of dress in three levels of detail.
import { buildHuman, citizenSpec, look, dressing, CITIZEN_ATTRS, VARIANTS, POSE, STRIDE } from './people.js';
import { lodField, mat } from './util.js';

export function createCrowd(ctx, shared) {
  const { THREE } = ctx;
  const r = ctx.rng('city-crowd');
  const lists = VARIANTS.map(() => []);
  const loop = shared.loop;

  /**
   * { x, y, z, yaw?, scale?, variant?, pose?, poseB?, blend?, note?, flags?, halfLen?, speed?,
   *   start?, colors? }
   */
  function add(p) {
    const roll = r();
    const variant = p.variant ?? (roll < 0.17 ? 0 : roll < 0.33 ? 1 : roll < 0.49 ? 2 : roll < 0.64 ? 3 : roll < 0.77 ? 4 : roll < 0.85 ? 5 : 6);
    const child = VARIANTS[variant].child;
    const scale = p.scale ?? (child ? 0.66 + r() * 0.14 : 0.95 + r() * 0.075);
    const yaw = p.yaw ?? r() * Math.PI * 2;
    let half = 0;
    let trips = 0;
    if (p.halfLen) {
      const q = STRIDE / 4;
      half = Math.max(1, Math.round(p.halfLen / scale / q)) * q;
      trips = Math.max(1, Math.round(((p.speed ?? 0.9 + r() * 0.6) * loop) / (4 * half * scale)));
    }
    const pose = p.pose ?? (half ? POSE.walk : POSE.idle);
    const colors = look(THREE, r, variant);
    const phase = r() * Math.PI * 2;
    lists[variant].push({
      x: p.x,
      y: p.y + 1,
      z: p.z,
      r: 1.6 + half * scale,
      matrix: mat(THREE, p.x, p.y, p.z, yaw, 0, 0, scale),
      attr: {
        ...colors,
        ...(p.colors || {}),
        aAnim: [pose + 32 * (p.poseB ?? pose), p.blend ?? 0, phase, p.note ?? 0],
        aMove: [half, trips, p.start ?? r(), p.flags ?? dressing(r, variant)],
      },
    });
  }

  function build(group) {
    const base = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
    const spec = citizenSpec(shared.citizenUniforms);
    const live = ctx.quality === 'live';
    const fields = [];
    for (let v = 0; v < VARIANTS.length; v++) {
      let items = lists[v];
      if (live) items = items.filter((_, i) => i % 3 !== 0);
      if (!items.length) continue;
      const lod = [0, 1, 2, 3].map((l) => buildHuman(THREE, v, l));
      const part = (g, cast) => [{ geometry: g, material: base, spec, cast }];
      const levels = live
        ? [
            { dist: 30, cap: 30, parts: part(lod[0], true) },
            { dist: 80, cap: 120, parts: part(lod[1], false) },
            { dist: 190, cap: 300, parts: part(lod[2], false) },
            { dist: 700, parts: part(lod[3], false) },
          ]
        : [
            { dist: 28, cap: 20, parts: part(lod[0], true) },
            { dist: 90, cap: 70, parts: part(lod[1], true) },
            { dist: 250, cap: 170, parts: part(lod[2], false) },
            { dist: 850, parts: part(lod[3], false) },
          ];
      fields.push(lodField(ctx, group, { name: `people-${VARIANTS[v].name}`, items, levels, attrs: CITIZEN_ATTRS, keep: 30 }));
    }
    return fields;
  }

  return { add, build, count: () => lists.reduce((s, l) => s + l.length, 0) };
}
