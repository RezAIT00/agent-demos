// D1 dev scene: the real World + installWorld, rendered with fallback visuals (or whatever factories exist).
// params: seed, sys (system id | 'home'), arrive (outer|star|planet:N), alt (m, with planet:N), dist (radii), from (system id), exp (exposure), fov, t (timeScale), frames
import { boot } from '../dev/boot.js';
import { installWorld } from './index.js';

boot(async (engine, p) => {
  const world = installWorld(engine, { seed: +(p.seed || 1337) });
  const home = world.pickHome();
  const sys = p.sys === undefined || p.sys === 'home' ? home.systemId : +p.sys;
  let arrive = p.arrive || (sys === home.systemId ? `planet:${home.planetIndex}` : 'outer');
  const opts = { arrive };
  if (p.alt !== undefined) opts.altitude = +p.alt;
  if (p.dist !== undefined) opts.distance = +p.dist;
  if (p.from !== undefined) opts.from = +p.from;
  if (p.variant !== undefined) opts.variant = +p.variant;
  if (p.pitch !== undefined) opts.pitch = +p.pitch;
  engine.post.exposure = +(p.exp || 0.5);
  if (p.fov) engine.fov = +p.fov;
  const arr = await world.enterSystem(sys, opts);
  if (p.t) world.timeScale = +p.t;
  const d = world.system.desc;
  console.log(`[d1] system ${d.id} "${d.name}" ${d.star.cls} arch=${d.arch} tags=[${d.tags}] bodies=${world.bodies.length} arrive=${arrive} at ${arr.pos.length().toExponential(2)} m from star`);
  window.__world = world;
});
