// The free camera: an orbit about a target, with a log-distance zoom toward whatever is under the
// cursor, from the back of the hall down to one commuter on a wire; and picking of the playable
// parts. Positions are world units (1 = 1 mm of piano).
import { hammerPoint } from '../piano-data/layout.js';
import { NOTHING } from './floor.js';

export const MIN_DISTANCE = 6;
export const MAX_DISTANCE = 6500;
const FOCAL = 40;
const HOME = [0, -110, -420]; // what a pulled-back camera looks at: piano, bench and child

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function createExplorer({ harness, layout, floor, sensor = 36 }) {
  const goal = { T: [...HOME], d: 1500, az: 0.3, el: 0.6 };
  const cur = { T: [...HOME], d: 1500, az: 0.3, el: 0.6 };
  let focal = FOCAL;
  let lift = 0;
  const pose = { position: [0, 0, 0], target: [0, 0, 0], focalLength: FOCAL, fNumber: 5.6, focusDistance: 1 };

  // the look of the film's own city and hall pictures, blended by how far back we are
  const cityLook = harness.cameraAt(10);
  const hallLook = harness.cameraAt(43.5);

  const direction = (az, el) => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  const lowest = (d) => 0.1 - 0.22 * smooth(500, 2500, d);

  const lidY = (x) => layout.lid.hingeY + (x - layout.lid.hingeX) * Math.tan(layout.lid.angle);
  const underLidPlan = (x, z) => {
    if (x < layout.lid.hingeX || z > -362) return false;
    const o = layout.lid.outline;
    let inside = false;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      const [xi, zi] = o[i];
      const [xj, zj] = o[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };

  /** Move a camera position out of anything solid. */
  function resolve(p, d) {
    // the hall's floor, stage and walls
    p[0] = clamp(p[0], -2900, 9000);
    p[2] = clamp(p[2], -4800, 2700);
    p[1] = clamp(p[1], p[0] < layout.floor.stageEdgeX + 40 ? layout.floor.stageY + 40 : -1250, 2600);
    // the child on the bench, and the parent filming
    if (Math.abs(p[0]) < 210 && p[2] > 150 && p[2] < 480 && p[1] < 80) {
      const ways = [[1, 80 - p[1]], [2, 480 - p[2]], [2, 150 - p[2]], [0, 210 - p[0]], [0, -210 - p[0]]];
      ways.sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
      p[ways[0][0]] += ways[0][1];
    }
    const away = sub(p, [2750, -700, 950]);
    const near = Math.hypot(...away);
    if (near < 330) for (let i = 0; i < 3; i++) p[i] += (away[i] / (near || 1)) * (330 - near);
    // the piano itself, as seen from above
    if (p[1] > -240) {
      const h = floor.solid(p[0], p[2]);
      if (h !== NOTHING) {
        const clearance = clamp(d * 0.05, 1.6, 5);
        if (p[1] < h + clearance) p[1] = h + clearance;
      }
    }
    // the open lid: stay beneath it
    if (underLidPlan(p[0], p[2])) {
      const y = lidY(p[0]);
      if (p[1] > y - 6 && (p[1] < y + 34 || d < 900)) p[1] = y - 6;
    }
    return p;
  }

  /** Start from an arbitrary camera (position, target) without a jump. */
  function fromPose(from) {
    const target = from.target;
    const rel = sub(from.position, target);
    let d = Math.hypot(...rel);
    const dir = unit(rel);
    let T = [...target];
    // aim at the focus plane, so zooming and orbiting turn about what the film was looking at
    const focus = from.focusDistance;
    if (focus && focus > MIN_DISTANCE && focus < d * 3) {
      const forward = [-dir[0], -dir[1], -dir[2]];
      T = [0, 1, 2].map((i) => from.position[i] + forward[i] * focus);
      d = focus;
    }
    const el = Math.asin(clamp(dir[1], -1, 1));
    const az = Math.atan2(dir[0], dir[2]);
    d = clamp(d, MIN_DISTANCE, MAX_DISTANCE);
    for (const s of [goal, cur]) Object.assign(s, { T: [...T], d, az, el });
    focal = from.focalLength || FOCAL;
    lift = 0;
    followed = null;
  }

  function orbit(dx, dy) {
    goal.az -= dx * 0.0052;
    goal.el = clamp(goal.el + dy * 0.0042, lowest(goal.d), 1.45);
  }

  // the commuters on the wires, to keep in the picture one that has been come down to: they walk
  const commuters = [];
  harness.world.traverse((o) => {
    if (o.isInstancedMesh && o.name.startsWith('riders-')) commuters.push(o);
  });
  let followed = null; // the chest of the one being followed
  function commuterNear(p, reach) {
    let best = null, least = reach;
    for (const m of commuters) {
      if (!m.visible) continue;
      const a = m.instanceMatrix.array;
      for (let i = 0; i < m.count; i++) {
        const x = a[i * 16 + 12], y = a[i * 16 + 13] + 0.9, z = a[i * 16 + 14];
        const gap = Math.hypot(x - p[0], y - p[1], z - p[2]);
        if (gap < least) {
          least = gap;
          best = [x, y, z];
        }
      }
    }
    return best;
  }

  /** factor < 1 comes closer, keeping `point` where it is on screen. */
  function zoom(factor, point) {
    const d = clamp(goal.d * factor, MIN_DISTANCE, MAX_DISTANCE);
    const f = d / goal.d;
    if (f < 1 && point) goal.T = goal.T.map((v, i) => point[i] + (v - point[i]) * f);
    else if (f > 1) {
      // pulling back drifts toward the whole instrument
      const k = (1 - 1 / f) * (0.25 + 1.6 * smooth(150, 2000, d));
      goal.T = goal.T.map((v, i) => v + (HOME[i] - v) * Math.min(1, k));
    }
    goal.T = [clamp(goal.T[0], -850, 900), clamp(goal.T[1], -420, 220), clamp(goal.T[2], -2800, 600)];
    goal.d = d;
    goal.el = Math.max(goal.el, lowest(d));
    if (d > 90) followed = null;
    else if (f < 1 && point) followed = commuterNear(point, 4) ?? (followed && commuterNear(followed, 4));
  }

  const blend = (a, b, u) => (a === undefined && b === undefined ? undefined : (a ?? b) + ((b ?? a) - (a ?? b)) * u);

  function update(dt) {
    if (followed) {
      const now = commuterNear(followed, 3);
      if (now) {
        for (let i = 0; i < 3; i++) cur.T[i] += now[i] - followed[i];
        followed = now;
        goal.T = [...now];
      } else followed = null; // jumped, or gone from sight
    }
    const k = 1 - Math.exp(-dt / 0.11);
    // log distance, and a target that keeps step with it, so the point zoomed at stays put
    const before = cur.d;
    const next = Math.exp(Math.log(cur.d) + (Math.log(goal.d) - Math.log(cur.d)) * k);
    const step = Math.abs(goal.d - before) > 0.02 * before ? clamp((next - before) / (goal.d - before), 0, 1) : k;
    cur.T = cur.T.map((v, i) => v + (goal.T[i] - v) * step);
    cur.d = next;
    cur.az += (goal.az - cur.az) * k;
    cur.el += (goal.el - cur.el) * k;
    focal += (FOCAL - focal) * (1 - Math.exp(-dt / 0.5));

    const dir = direction(cur.az, cur.el);
    const raw = [0, 1, 2].map((i) => cur.T[i] + dir[i] * cur.d);
    const p = resolve([...raw], cur.d);
    // rise at once (never inside anything), settle back slowly
    const need = p[1] - raw[1];
    lift = need >= lift || need < 0 ? need : lift + (need - lift) * (1 - Math.exp(-dt / 0.25));
    p[1] = raw[1] + lift;

    pose.position = p;
    pose.target = [...cur.T];
    pose.focalLength = focal;
    pose.focusDistance = Math.max(1, Math.hypot(...sub(p, cur.T)));
    const u = smooth(Math.log(500), Math.log(3000), Math.log(cur.d));
    pose.exposure = blend(cityLook.exposure ?? 1, hallLook.exposure ?? 1, u);
    pose.haze = cityLook.haze !== undefined && hallLook.haze !== undefined
      ? Math.exp(blend(Math.log(cityLook.haze), Math.log(hallLook.haze), u))
      : undefined;
    const g0 = cityLook.grade, g1 = hallLook.grade;
    pose.grade = g0 || g1 ? (u < 0.5 ? g0 : g1) : undefined;
    return pose;
  }

  /** Ray through a point of the picture; x, y in -1..1, up positive. */
  function ray(x, y) {
    const forward = unit(sub(pose.target, pose.position));
    const right = unit(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const v = sensor / (2 * pose.focalLength);
    const h = v * 0.8;
    return { origin: [...pose.position], dir: unit([0, 1, 2].map((i) => forward[i] + right[i] * x * h + up[i] * y * v)), forward };
  }

  /** Picture coordinates (-1..1) of a world point, for tools. */
  function project(p) {
    const forward = unit(sub(pose.target, pose.position));
    const right = unit(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const rel = sub(p, pose.position);
    const z = dot(rel, forward);
    const v = sensor / (2 * pose.focalLength);
    return z <= 0 ? null : [dot(rel, right) / z / (v * 0.8), dot(rel, up) / z / v];
  }

  /**
   * The wire the ray passes closest to, before `limit`: the thing to come down to, which the height
   * field cannot see. "Close" is about twenty pixels, or a commuter's height above the wire.
   */
  function wireUnder(r, limit) {
    let best = null, nearest = 1;
    for (const s of layout.strings) {
      const a = s.agraffe, v = sub(s.bridge, a), w = sub(r.origin, a);
      const bb = dot(r.dir, v), c = dot(v, v), d = dot(r.dir, w), e = dot(v, w);
      const den = c - bb * bb;
      let u = den > 1e-6 ? clamp((e - bb * d) / den, 0, 1) : 0;
      const t = Math.max(0, bb * u - d);
      if (t > limit || t < 1) continue;
      u = clamp((e + bb * t) / c, 0, 1);
      const p = [a[0] + v[0] * u, a[1] + v[1] * u, a[2] + v[2] * u];
      const gap = Math.hypot(r.origin[0] + r.dir[0] * t - p[0], r.origin[1] + r.dir[1] * t - p[1], r.origin[2] + r.dir[2] * t - p[2]);
      const miss = gap / Math.max(1.8, t * 0.012);
      if (miss < nearest) {
        nearest = miss;
        best = p;
      }
    }
    return best;
  }

  /** What is under the cursor: a wire, else a surface, else the plane of the target. */
  function pointUnder(x, y) {
    const r = ray(x, y);
    const reach = pose.focusDistance * 4 + 400;
    const solid = surfaceAt(r, reach);
    const behind = solid ? Math.hypot(...sub(solid, r.origin)) + 4 : reach;
    const wire = wireUnder(r, behind);
    if (wire) return wire;
    if (solid) return solid;
    const t = dot(sub(pose.target, r.origin), r.forward) / Math.max(0.2, dot(r.dir, r.forward));
    return [0, 1, 2].map((i) => r.origin[i] + r.dir[i] * t);
  }

  function surfaceAt(r, reach) {
    for (let t = 0.6; t < reach; t += Math.max(0.5, t * 0.008)) {
      const px = r.origin[0] + r.dir[0] * t;
      const py = r.origin[1] + r.dir[1] * t;
      const pz = r.origin[2] + r.dir[2] * t;
      if (py > -240) {
        const h = floor.surface(px, pz);
        if (h !== NOTHING && py <= h && py > h - 40) return [px, py, pz];
      } else if (py <= layout.floor.stageY && px < layout.floor.stageEdgeX) return [px, py, pz];
    }
    return null;
  }

  // ---- playable parts ------------------------------------------------------------------
  function hitBox(r, min, max) {
    let t0 = 0, t1 = Infinity;
    for (let i = 0; i < 3; i++) {
      const inv = 1 / (r.dir[i] || 1e-9);
      let a = (min[i] - r.origin[i]) * inv;
      let b = (max[i] - r.origin[i]) * inv;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    }
    return t0 <= t1 ? t0 : Infinity;
  }
  function hitCapsule(r, a, b, radius) {
    const u = r.dir;
    const v = sub(b, a);
    const w = sub(r.origin, a);
    const bb = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w);
    const den = c - bb * bb;
    let s = den > 1e-6 ? clamp((e - bb * d) / den, 0, 1) : 0;
    const t = Math.max(0, bb * s - d);
    s = clamp((e + bb * t) / c, 0, 1);
    const gap = Math.hypot(...[0, 1, 2].map((i) => r.origin[i] + u[i] * t - a[i] - v[i] * s));
    return gap < radius ? t : Infinity;
  }

  /** The note whose key, hammer or gatehouse is under the cursor, or null. */
  function pickNote(x, y) {
    const r = ray(x, y);
    const k = harness.ctx.kinematics;
    const shift = k.shiftX;
    let best = Infinity;
    let note = null;
    const take = (t, n) => {
      if (t < best) {
        best = t;
        note = n;
      }
    };
    for (const key of layout.keys) {
      const x0 = key.x + shift - key.width / 2;
      take(hitBox(r, [x0, key.yTop - key.height, key.zBack], [x0 + key.width, key.yTop, key.zFront]), key.note);
    }
    for (const nt of layout.notes) {
      const h = nt.hammer;
      const angle = k.hammerAngle[nt.note - 1];
      const crown = hammerPoint(h, angle, shift);
      const heel = hammerPoint(h, angle, shift, [0, h.rise * 0.1, -h.shank]);
      take(hitCapsule(r, crown, heel, h.width * 0.62), nt.note);
      take(hitCapsule(r, hammerPoint(h, angle, shift, [0, 0, 0]), heel, 2.6), nt.note);
      const d = nt.damper;
      if (d) {
        const y0 = d.restBottom + k.damperLift[nt.note - 1];
        take(hitBox(r, [d.center[0] - d.width / 2, y0, d.center[2] - d.length / 2],
          [d.center[0] + d.width / 2, y0 + d.felt + d.height, d.center[2] + d.length / 2]), nt.note);
      }
    }
    return note;
  }

  return {
    fromPose,
    orbit,
    zoom,
    update,
    ray,
    project,
    pointUnder,
    pickNote,
    get pose() { return pose; },
    get distance() { return cur.d; },
    /** 0 inside the case .. 1 in the front rows, as the soundtrack hears it. */
    get room() {
      const p = pose.position;
      const d = Math.hypot(p[0], p[1], p[2] + 700);
      const u = clamp((d - 800) / 2800, 0, 1);
      return u * u * u * (u * (u * 6 - 15) + 10);
    },
    /** Put the camera somewhere (tools and tests). */
    set(view) {
      followed = null;
      Object.assign(goal, view);
      Object.assign(cur, view, view.T ? { T: [...view.T] } : null);
      if (view.T) goal.T = [...view.T];
    },
  };
}
