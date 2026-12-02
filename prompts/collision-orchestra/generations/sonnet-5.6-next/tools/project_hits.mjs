// Where on screen should each strike appear in the film? Projects every logged contact point through the
// film camera at the first frame at or after the collision.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './browser.mjs';
import { runAll } from './sim_test.mjs';
import { makeFilm } from '../src/film.js';
import { sub, dot, norm, cross, mad } from '../src/math.js';

const { S, M } = runAll();
const film = makeFilm(M, S.launches);
const log = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/collision_log.json')));
const nodeHits = M.events.filter((e) => e.type === 'hit' && e.tuned && e.t >= 0);
if (nodeHits.length !== log.hits.length || nodeHits.some((e, i) => Math.abs(e.t - log.hits[i].t) > 1e-9)) throw new Error('node and browser simulations disagree');
const out = nodeHits.map((e, i) => {
  const f1 = Math.ceil(e.t * 60 - 1e-7);
  const cam = film.camAt(f1 / 60), before = film.camAt(Math.max(0, f1 - 2) / 60);
  const p = mad(e.p, e.n, 0.012);
  const fwd = norm(sub(cam.target, cam.pos)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  const rel = sub(p, cam.pos), z = dot(rel, fwd), tan = Math.tan((cam.fov * Math.PI) / 360);
  const sx = dot(rel, right) / (z * tan * (16 / 9)), sy = dot(rel, up) / (z * tan);
  return { key: log.hits[i].key, t: e.t, f1, x: ((sx + 1) / 2) * 1920, y: ((1 - sy) / 2) * 1080, dist: z, onScreen: z > 0.15 && Math.abs(sx) < 0.94 && Math.abs(sy) < 0.94, cut: cam.shot !== before.shot, shot: cam.shot };
});
fs.writeFileSync(path.join(ROOT, 'qa/hit_screen_positions.json'), JSON.stringify(out));
console.log('node simulation matches the browser log exactly;', out.filter((o) => o.onScreen).length, 'of', out.length, 'strikes are inside the frame');
