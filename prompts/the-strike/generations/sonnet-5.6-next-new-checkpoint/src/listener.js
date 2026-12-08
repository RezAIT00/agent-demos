// Where the thunder is heard from: the film's final camera on the hillside.
import { filmCamera } from './camera.js';

export function listenerFor(view = filmCamera(60)) {
  const f = [view.look[0] - view.pos[0], view.look[2] - view.pos[2]];
  const l = Math.hypot(...f) || 1;
  return { listener: view.pos.slice(), right: [-f[1] / l, 0, f[0] / l] };
}
