// The reveal: the stage, the hall, the child at the keys and a parent filming.
import { createSurfaces } from './surfaces.js';
import { createChild } from './child.js';
import { createHall } from './hall.js';
import { createParent } from './parent.js';
import { createChoreography, SEAT_Y } from './choreo.js';

// the film is in the hall (or the lid mirrors it) between these film times
const SEEN = [35.2, 48.4];

export async function create(ctx) {
  const started = performance.now(); // reported only; nothing in the film reads a clock
  const { THREE } = ctx;
  const live = ctx.quality === 'live';
  const group = new THREE.Group();
  group.name = 'reveal';
  const surfaces = createSurfaces(THREE);
  const choreo = createChoreography({ score: ctx.score, layout: ctx.layout, kin: ctx.kinematics });
  const child = createChild(ctx, surfaces);
  group.add(child.group);
  const hall = createHall(ctx, surfaces);
  group.add(hall.shell, hall.house, hall.near);
  const parent = createParent(ctx, surfaces, child);
  hall.house.add(parent.group);
  const bench = { x: ctx.layout.bench.center[0], y: SEAT_Y, z: ctx.layout.bench.center[2], hw: ctx.layout.bench.size[0] / 2, hd: ctx.layout.bench.size[2] / 2 };

  let posed = NaN, now = null;
  function pose(tau) {
    // half-millisecond steps: sub-samples that share an instant share the work
    const key = Math.round(tau * 2000);
    if (key === posed) return now;
    posed = key;
    now = choreo.at(key / 2000);
    child.update(now, bench);
    hall.update(now, key / 2000, choreo.T0);
    return now;
  }

  /** Is the camera down among the strings, inside the case? */
  const inCity = (c) => Math.abs(c.x) < 760 && c.z < -130 && c.y < 260 && c.y > -250;

  const ahead = new THREE.Vector3(), toPhone = new THREE.Vector3();
  const inView = (camera) => {
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    toPhone.set(...parent.phoneWorld).sub(camera.position).normalize();
    // half the diagonal of a 4:5 frame, with room to spare
    return ahead.dot(toPhone) > Math.cos((camera.fov * 0.72 * Math.PI) / 180 + 0.1);
  };

  function update(state) {
    // from inside the city nothing below the lid's edge can be seen: leave out what costs
    const show = !inCity(state.camera.position) || (!live && state.t > SEEN[0] && state.t < SEEN[1]);
    child.group.visible = hall.house.visible = hall.near.visible = show;
    if (!show) return;
    // the phone's screen: once per film frame, from the instant of that frame, and only when the
    // phone can be in the picture (or in the lid's reflection of it)
    const frame = live ? state.frame - (state.frame % 3) : state.frame;
    const filming = state.t > SEEN[0] && state.t < SEEN[1] && inView(state.camera);
    parent.screenOn(filming); // never an earlier frame's picture
    if (filming && parent.shownFrame() !== frame) {
      const tau = ctx.time?.tau ? ctx.time.tau(frame / 60) : state.tau;
      const at = pose(tau);
      parent.drawScreen(frame, [state.origin.x, state.origin.y, state.origin.z], tau, at.body);
    }
    pose(state.tau);
  }
  group.userData.buildMs = Math.round(performance.now() - started);
  group.userData.posesSearched = choreo.searched;
  return { group, update };
}
