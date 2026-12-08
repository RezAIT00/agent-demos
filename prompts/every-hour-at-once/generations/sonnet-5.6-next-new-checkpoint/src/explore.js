// Looking around after the film: orbit, pan and zoom toward the cursor, hop between the hours,
// let the disc turn like a clock, or fly. The camera never passes into ground, buildings or rock.
import { X, Z, groundHeight, bottomY, localToWorld, worldToLocal, unrolledToWorld, wedgeAt } from './layout.js';
import { faceDist } from './city.js';
import { filmPose } from './flight.js';

// stay above the sea of cloud (its tops are at about -540 m): below it there is nothing to see
const FLOOR_Y = -470;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

export function makeExplorer(app, canvas) {
  const { world } = app;
  // buildings in 40 m cells, for quick height queries
  const grid = world.heightBoxes.map((list) => {
    const m = new Map();
    for (const b of list) {
      const reach = Math.hypot(b[2], b[3]);
      for (let i = Math.floor((b[0] - reach) / 40); i <= Math.floor((b[0] + reach) / 40); i++) {
        for (let j = Math.floor((b[1] - reach) / 40); j <= Math.floor((b[1] + reach) / 40); j++) {
          const key = i * 4096 + j;
          if (!m.has(key)) m.set(key, []);
          m.get(key).push(b);
        }
      }
    }
    return m;
  });

  // which wedge's rock is under this world point (null in a gap, the middle or beyond the rim)
  function locate(p, t) {
    const k0 = wedgeAt(p[0], p[2]);
    for (const dk of [0, 1, 23, 2, 22]) {
      const k = (k0 + dk) % 24;
      const l = worldToLocal(k, p[0], p[1], p[2], t);
      const r = Math.hypot(l[0], l[2]);
      if (r < 80 || r > 2502) continue;
      if (faceDist(l[0], l[2]) < -0.6 || l[2] > 0) continue;
      return { k, x: l[0], z: l[2], r, phi: Math.atan2(l[0], -l[2]) };
    }
    return null;
  }

  function topAt(at) {
    let h = Math.max(0, groundHeight(at.k, at.r, at.phi));
    const cell = grid[at.k].get(Math.floor(at.x / 40) * 4096 + Math.floor(at.z / 40));
    if (cell) {
      for (const [bx, bz, hw, hd, c, s, top] of cell) {
        if (top <= h) continue;
        const dx = at.x - bx, dz = at.z - bz;
        if (Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd) h = top;
      }
    }
    return h;
  }

  function solid(p, t, margin = 1.2) {
    const at = locate(p, t);
    if (!at) return false;
    if (p[1] < bottomY(at.k, at.r, at.phi) - margin) return false;
    return p[1] < topAt(at) + margin;
  }

  // the disc breathes: a cut face closing on the lens pushes it back out into the gap,
  // anything else lifts it clear
  function unstick(p, t) {
    if (!solid(p, t, 1.2)) return;
    const at = locate(p, t);
    const d = faceDist(at.x, at.z);
    if (d < 8) {
      const gx = faceDist(at.x + 0.5, at.z) - faceDist(at.x - 0.5, at.z), gz = faceDist(at.x, at.z + 0.5) - faceDist(at.x, at.z - 0.5);
      const g = Math.hypot(gx, gz) || 1;
      const w = localToWorld(at.k, at.x - (gx / g) * (d + 0.9), p[1], at.z - (gz / g) * (d + 0.9), t);
      p[0] = w[0]; p[2] = w[2];
    }
    for (let n = 0; n < 800 && solid(p, t, 1.2); n++) p[1] += 1;
  }

  // ---------------------------------------------------------------- state
  const S = {
    mode: 'orbit',
    target: { k: 0, x: 0, y: 40, z: 0, world: [0, 0, 0] }, // world used when not over any wedge
    yaw: Math.PI, pitch: 0.46, dist: 5200,
    pos: [0, 2400, -4600], look: [0, 0, 0], fov: 42,
    flight: null, clock: false,
    on: false, time: 0, // pointer input is ignored while the film has the camera
    keys: new Set(), fyaw: 0, fpitch: 0,
  };

  const targetWorld = (t) => (S.target.k === null ? S.target.world.slice() : localToWorld(S.target.k, S.target.x, S.target.y, S.target.z, t));
  function setTargetWorld(w, t) {
    const at = locate(w, t);
    if (at) {
      S.target.k = at.k; S.target.x = at.x; S.target.z = at.z; S.target.y = w[1];
    } else {
      S.target.k = null; S.target.world = w.slice();
    }
  }
  const offset = () => [Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch)];

  function fromPose(pos, tgt, fov, t) {
    S.goal = null;
    const d = [pos[0] - tgt[0], pos[1] - tgt[1], pos[2] - tgt[2]];
    S.dist = Math.max(4, Math.hypot(...d));
    S.yaw = Math.atan2(d[0], d[2]);
    S.pitch = Math.asin(clamp(d[1] / S.dist, -0.25, 1));
    S.fov = fov;
    setTargetWorld(tgt, t);
    S.pos = pos.slice(); S.look = tgt.slice();
  }

  // an eased flight between two film-style viewpoints, lifting over whatever lies between
  function flyTo(dest, t, seconds = 2.2) {
    const uru = (p) => {
      // back into clock coordinates so the path goes round the disc, not through the middle
      const k = wedgeAt(p[0], p[2]);
      const l = worldToLocal(k, p[0], p[1], p[2], t);
      return [k * 15 + (Math.atan2(l[0], -l[2]) * 180) / Math.PI, Math.hypot(l[0], l[2]), p[1]];
    };
    const a = uru(S.pos), b = uru(dest.pos), la = uru(S.look), lb = uru(dest.tgt);
    for (const [from, to] of [[a, b], [la, lb]]) {
      let d = to[0] - from[0];
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      to[0] = from[0] + d;
    }
    const span = Math.hypot(b[1] - a[1], ((b[0] - a[0]) * Math.PI * b[1]) / 180, b[2] - a[2]);
    S.flight = { a, b, la, lb, fov0: S.fov, fov1: dest.fov, s: 0, seconds: seconds + Math.min(1.4, span / 2000), lift: Math.min(420, span * 0.22) };
    S.clock = false; S.goal = null;
  }

  const hourView = (k, t) => {
    // the film's own composition for this hour
    const when = k === 0 ? 9.0 : 6 + 3.75 * k + 1.9;
    const p = filmPose(when);
    return { pos: unrolledToWorld(p.cu, p.cr, p.cy, t), tgt: unrolledToWorld(p.tu, p.tr, p.ty, t), fov: p.fov };
  };
  let hour = null;
  function stepHour(dir, t) {
    const here = locate(S.look, t) || locate(S.pos, t);
    if (!S.flight && S.dist < 600 && here) hour = here.k;
    hour = hour === null ? (dir > 0 ? 0 : 23) : (hour + dir + 24) % 24;
    if (S.mode === 'fly') leaveFly(t);
    flyTo(hourView(hour, t), t);
  }

  const overview = (t) => {
    // the film's opening view, so the disc sits the same way round
    const p = filmPose(0);
    return { pos: unrolledToWorld(p.cu, p.cr, p.cy, t), tgt: unrolledToWorld(p.tu, p.tr, p.ty, t), fov: p.fov };
  };

  // mouse look; a browser may refuse the lock, in which case dragging still turns the camera
  const lock = () => { canvas.requestPointerLock?.()?.catch?.(() => {}); };

  // ---------------------------------------------------------------- pointer
  let drag = null;
  const ndc = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
  };
  const basis = () => {
    const f = [S.look[0] - S.pos[0], S.look[1] - S.pos[1], S.look[2] - S.pos[2]];
    const n = Math.hypot(...f) || 1;
    f[0] /= n; f[1] /= n; f[2] /= n;
    const rl = Math.hypot(f[0], f[2]) || 1;
    const right = [-f[2] / rl, 0, f[0] / rl];
    const up = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
    return { f, right, up };
  };
  function rayHit(x, y, t) {
    const { f, right, up } = basis();
    const th = Math.tan((S.fov * Math.PI) / 360), aspect = canvas.clientWidth / canvas.clientHeight;
    const d = [0, 1, 2].map((i) => f[i] + right[i] * x * th * aspect + up[i] * y * th);
    const n = Math.hypot(...d);
    let s = 1;
    while (s < 16000) {
      const p = [0, 1, 2].map((i) => S.pos[i] + (d[i] / n) * s);
      if (solid(p, t, 0)) return p;
      s += Math.max(0.7, s * 0.012);
    }
    return null;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!S.on) return;
    if (S.mode === 'fly') { lock(); return; }
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey };
    canvas.setPointerCapture(e.pointerId);
    S.flight = null; S.clock = false;
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!S.on) return;
    if (S.mode === 'fly') {
      if (document.pointerLockElement === canvas || e.buttons) {
        S.fyaw -= e.movementX * 0.0026;
        S.fpitch = clamp(S.fpitch - e.movementY * 0.0026, -1.45, 1.45);
      }
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) {
      const k = (2 * S.dist * Math.tan((S.fov * Math.PI) / 360)) / canvas.clientHeight;
      const fwd = [-Math.sin(S.yaw), 0, -Math.cos(S.yaw)], right = [Math.cos(S.yaw), 0, -Math.sin(S.yaw)];
      const w = targetWorld(S.time);
      for (let i = 0; i < 3; i += 2) w[i] += -right[i] * dx * k + (fwd[i] * dy * k) / Math.max(0.35, Math.sin(S.pitch));
      const rr = Math.hypot(w[0], w[2]);
      if (rr > 3200) { w[0] *= 3200 / rr; w[2] *= 3200 / rr; }
      setTargetWorld(w, S.time);
    } else {
      S.yaw -= dx * 0.0052;
      S.pitch = clamp(S.pitch + dy * 0.0042, -0.2, 1.52);
    }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!S.on || S.mode !== 'orbit') return;
    S.flight = null; S.clock = false;
    const f = Math.pow(0.86, -Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 100 || 1));
    S.goal = clamp((S.goal ?? S.dist) * f, 2, 9500); // eased in update()
    const [x, y] = ndc(e);
    S.pivot = f < 1 ? rayHit(x, y, S.time) : null;
  }, { passive: false });

  // glide towards the wheel's goal, drawing the point under the cursor to the middle as we close
  function glide(dt) {
    if (S.goal == null) return;
    let next = S.dist * Math.pow(S.goal / S.dist, Math.min(1, dt * 11));
    if (Math.abs(next / S.goal - 1) < 0.004) next = S.goal;
    const real = next / S.dist;
    if (S.pivot && real < 1) {
      const w = targetWorld(S.time);
      for (let i = 0; i < 3; i++) w[i] += (S.pivot[i] - w[i]) * (1 - real);
      setTargetWorld(w, S.time);
    }
    S.dist = next;
    if (next === S.goal) S.goal = null;
  }

  function enterFly() {
    const f = basis().f;
    S.mode = 'fly';
    S.fyaw = Math.atan2(-f[0], -f[2]);
    S.fpitch = Math.asin(clamp(f[1], -1, 1));
    S.flight = null; S.clock = false;
    lock();
  }
  function leaveFly(t) {
    if (S.mode !== 'fly') return;
    S.mode = 'orbit';
    document.exitPointerLock?.();
    const hit = rayHit(0, 0, t);
    const dist = hit ? clamp(Math.hypot(hit[0] - S.pos[0], hit[1] - S.pos[1], hit[2] - S.pos[2]), 8, 1500) : 120;
    const f = basis().f;
    fromPose(S.pos, [0, 1, 2].map((i) => S.pos[i] + f[i] * dist), S.fov, t);
  }

  // ---------------------------------------------------------------- per frame
  function update(t, dt) {
    S.time = t;
    if (S.flight) {
      const F = S.flight;
      F.s = Math.min(1, F.s + dt / F.seconds);
      const e = ease(F.s);
      const mix = (a, b) => a + (b - a) * e;
      const bump = Math.sin(Math.PI * F.s) * F.lift;
      const pos = unrolledToWorld(mix(F.a[0], F.b[0]), mix(F.a[1], F.b[1]), mix(F.a[2], F.b[2]) + bump, t);
      const look = unrolledToWorld(mix(F.la[0], F.lb[0]), mix(F.la[1], F.lb[1]), mix(F.la[2], F.lb[2]) + bump * 0.25, t);
      while (solid(pos, t, 3)) pos[1] += 4;
      fromPose(pos, look, mix(F.fov0, F.fov1), t);
      if (F.s >= 1) S.flight = null;
    } else if (S.mode === 'fly') {
      const k = S.keys;
      const f = [-Math.sin(S.fyaw) * Math.cos(S.fpitch), Math.sin(S.fpitch), -Math.cos(S.fyaw) * Math.cos(S.fpitch)];
      const right = [Math.cos(S.fyaw), 0, -Math.sin(S.fyaw)];
      const fw = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), sd = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), up = (k.has('Space') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
      const height = Math.max(0, S.pos[1]);
      const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 4.5 : 1) * clamp(8 + height * 0.35, 8, 320) * dt;
      for (let i = 0; i < 3; i++) {
        const d = (f[i] * fw + right[i] * sd + (i === 1 ? up : 0)) * speed;
        if (!d) continue;
        // move axis by axis in short steps so walls stop us and we slide along them
        const n = Math.ceil(Math.abs(d) / 0.8);
        for (let s = 0; s < n; s++) {
          const p = S.pos.slice();
          p[i] += d / n;
          if (solid(p, t, 1.4)) {
            if (i !== 1) { const q = p.slice(); q[1] += 1.2; if (!solid(q, t, 1.4)) { S.pos = q; continue; } }
            break;
          }
          S.pos = p;
        }
      }
      unstick(S.pos, t);
      S.pos[1] = Math.max(S.pos[1], FLOOR_Y);
      S.look = [0, 1, 2].map((i) => S.pos[i] + f[i] * 20);
      S.fov += (60 - S.fov) * Math.min(1, dt * 4);
    } else {
      glide(dt);
      if (S.clock) S.yaw += (dt * TAU) / 96;
      let tw = targetWorld(t);
      // the point we circle rides on the ground
      const at = locate(tw, t);
      if (at && S.dist < 1800) {
        const want = topAt(at) + 1.6;
        tw[1] += (want - tw[1]) * Math.min(1, dt * 5);
        if (S.target.k !== null) S.target.y = tw[1];
      }
      const o = offset();
      let dist = S.dist;
      if (dist < 700) {
        // pull in if something stands between the subject and the lens
        for (let s = Math.min(3, dist * 0.3); s < dist; s += Math.max(0.8, s * 0.03)) {
          if (solid([tw[0] + o[0] * s, tw[1] + o[1] * s, tw[2] + o[2] * s], t, 0.4)) { dist = Math.max(2, s - 1.2); break; }
        }
      }
      const pos = [tw[0] + o[0] * dist, tw[1] + o[1] * dist, tw[2] + o[2] * dist];
      for (let n = 0; n < 200 && solid(pos, t, 2.0); n++) pos[1] += 1.5;
      pos[1] = Math.max(pos[1], FLOOR_Y);
      S.pos = pos;
      S.look = tw;
    }
    return { pos: S.pos, tgt: S.look, fov: S.fov };
  }

  return {
    state: S,
    update,
    solid,
    locate,
    topAt,
    // take over from wherever the film left the camera
    adopt(pose, t) { S.on = true; hour = null; S.mode = 'orbit'; S.flight = null; S.clock = false; fromPose(pose.pos, pose.tgt, pose.fov, t); S.time = t; },
    leave(t) { leaveFly(t); S.keys.clear(); S.on = false; drag = null; S.flight = null; S.clock = false; },
    key(e, down, t) {
      if (!down) { S.keys.delete(e.code); return; }
      S.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'ArrowRight' || e.code === 'ArrowUp') stepHour(1, t);
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') stepHour(-1, t);
      else if (e.code === 'KeyF') { if (S.mode === 'fly') leaveFly(t); else enterFly(); }
      else if (e.code === 'KeyC') {
        if (S.clock) S.clock = false;
        else { leaveFly(t); flyTo(overview(t), t, 2.4); S.clock = true; }
      }
    },
  };
}
