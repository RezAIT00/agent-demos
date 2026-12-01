// Runs inside the page (the feature tests load it with page.evaluate).
// 1. Opens what a pilgrim can open, then searches the walking collision, with the player's own push-out, step and
//    headroom rules, outward from the start of the causeway.
// 2. Takes the path it found to each district, in order, and WALKS it: the real Player.update with the walk key
//    held (not running: walking is the harder case for any gap), steering by turning. No teleporting after the start.
(goals) => {
  const app = window.__vm.app, W = app.world, player = app.player, P = player.physics;
  const live = app.liveStep;
  app.liveStep = false;
  // thousands of footsteps in one instant would swamp the live audio: leave the sounds out of this walk
  const hooks = [player.onStep, player.onLand];
  player.onStep = null; player.onLand = null;
  const saved = W.mech.list.map((m) => [m, m.value]);
  for (const m of W.mech.list) if (/door|drawbridge|portcullis/.test(m.id)) m.set(1);
  const STEP = 0.32, H = 1.76, STEPUP = 0.44; // the walker can manage 0.52: the margin keeps the search off knife-edge steps
  const key = (x, y, z) => `${Math.round(x / STEP)},${Math.round(y / 0.45)},${Math.round(z / STEP)}`;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, 0.7071], [-0.7071, -0.7071]];
  const move = (n, dx, dz) => {
    const p = { x: n.x + dx * STEP, y: n.y, z: n.z + dz * STEP };
    const wx = p.x, wz = p.z;
    P.resolve(p);
    if (Math.hypot(p.x - wx, p.z - wz) > STEP * 0.6) return null;
    const s = P.support(p.x, p.z, n.y, STEPUP);
    if (!Number.isFinite(s.y) || n.y - s.y > 0.75) return null;
    const head = P.ceiling(p.x, p.z, s.y + 0.6, s.y + H);
    if (head !== null && head < s.y + H - 0.12) return null;
    return { x: p.x, y: s.y, z: p.z };
  };
  // one outward search from wherever we stand to the next goal, guided toward it
  const search = (from, goal, budget) => {
    const open = [], seen = new Map();
    const h = (n) => Math.hypot(n.x - goal[0], n.z - goal[2]) + Math.abs(n.y - goal[1]) * 1.5;
    const push = (n) => { n.f = n.g + h(n) * 1.15; open.push(n); let i = open.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (open[j].f <= open[i].f) break; [open[i], open[j]] = [open[j], open[i]]; i = j; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= open.length) break; if (k + 1 < open.length && open[k + 1].f < open[k].f) k++; if (open[i].f <= open[k].f) break; [open[i], open[k]] = [open[k], open[i]]; i = k; } } return top; };
    const start = { x: from.x, y: from.y, z: from.z, g: 0, from: null };
    seen.set(key(start.x, start.y, start.z), 0);
    push(start);
    let best = start, count = 0;
    while (open.length && count < budget) {
      const n = pop(); count++;
      if (h(n) < h(best)) best = n;
      if (Math.hypot(n.x - goal[0], n.z - goal[2]) < 1.1 && Math.abs(n.y - goal[1]) < 0.8) {
        const path = []; for (let q = n; q; q = q.from) path.push([q.x, q.y, q.z]);
        return { path: path.reverse(), count };
      }
      for (const [dx, dz] of DIRS) {
        const m = move(n, dx, dz);
        if (!m) continue;
        let crowd = 0;
        for (const [ox, oz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) {
          const q = { x: m.x + ox, y: m.y, z: m.z + oz }; P.resolve(q);
          if (Math.hypot(q.x - m.x - ox, q.z - m.z - oz) > 0.04) { crowd++; continue; }
          // the side of a stair or the lip of a walkway counts too
          const side = P.support(m.x + ox, m.z + oz, m.y, STEPUP).y;
          if (!(Math.abs(side - m.y) < 0.3)) crowd++;
        }
        const k = key(m.x, m.y, m.z), g = n.g + STEP * (dx && dz ? 1.414 : 1) * (1 + crowd * 0.6);
        if (seen.has(k) && seen.get(k) <= g) continue;
        seen.set(k, g);
        m.g = g; m.from = n; push(m);
      }
    }
    return { path: null, count, closest: [+best.x.toFixed(1), +best.y.toFixed(1), +best.z.toFixed(1)] };
  };
  // walk a found path with the real controller
  const walk = (path) => {
    let i = 1, lastI = 0, best = Infinity, stuck = 0, frames = 0, dist = 0, skips = 0;
    const prev = player.pos.clone();
    const gap = (k) => Math.hypot(path[k][0] - player.pos.x, path[k][2] - player.pos.z);
    const here = () => player.pos.toArray().map((v) => +v.toFixed(2));
    player.keys.clear(); player.keys.add('KeyW');
    let lowestDrop = 0, lastGroundY = player.pos.y;
    while (i < path.length && frames < 60 * 900) {
      const aim = path[Math.min(path.length - 1, i + 1)];
      player.yaw = Math.atan2(-(aim[0] - player.pos.x), -(aim[2] - player.pos.z));
      player.update(1 / 60);
      frames++;
      dist += Math.hypot(player.pos.x - prev.x, player.pos.z - prev.z); prev.copy(player.pos);
      if (player.onGround) lastGroundY = player.pos.y; else lowestDrop = Math.max(lowestDrop, lastGroundY - player.pos.y);
      // a fall of more than a body's height is never part of an honest walk
      if (lowestDrop > 1.8) { player.keys.clear(); return { ok: false, why: 'fell', at: here(), waypoint: i, of: path.length, dist }; }
      while (i < path.length && gap(i) < 0.34 && Math.abs(path[i][1] - player.pos.y) < 0.55) i++;
      if (i >= path.length) break;
      if (i !== lastI) { lastI = i; best = Infinity; stuck = 0; }
      const d = gap(i);
      if (d < best - 0.004) { best = d; stuck = 0; } else if (++stuck > 60) {
        // slid past a waypoint on the far side of a corner: pick up the path a little further on
        let k = i + 1;
        while (k < Math.min(path.length, i + 10) && !(gap(k) < 0.75 && Math.abs(path[k][1] - player.pos.y) < 0.5)) k++;
        if (k >= Math.min(path.length, i + 10) || ++skips > 60) { player.keys.clear(); return { ok: false, why: 'stuck', at: here(), next: path[i].map((v) => +v.toFixed(2)), waypoint: i, of: path.length, dist, around: path.slice(Math.max(0, i - 16), i + 6).map((q) => q.map((v) => +v.toFixed(2)).join(',')) }; }
        i = k; stuck = 0;
      }
    }
    player.keys.clear();
    return { ok: i >= path.length, why: i >= path.length ? '' : 'out of time', at: here(), waypoint: i, of: path.length, dist, seconds: frames / 60, skips };
  };
  const out = [];
  player.enabled = true;
  player.setMode('walk');
  player.teleport(goals[0].pos[0], goals[0].pos[1], goals[0].pos[2], 0, 0);
  for (let f = 0; f < 40; f++) player.update(1 / 60);
  for (let g = 1; g < goals.length; g++) {
    const goal = goals[g];
    const found = search({ x: player.pos.x, y: player.pos.y, z: player.pos.z }, goal.pos, 900000);
    if (!found.path) { out.push({ to: goal.name, found: false, searched: found.count, closest: found.closest }); break; }
    const w = walk(found.path);
    out.push({ to: goal.name, found: true, walked: w.ok, why: w.why, metres: Math.round(w.dist), seconds: w.seconds ? +w.seconds.toFixed(0) : null, at: w.at, next: w.next, around: w.around, waypoint: w.waypoint, of: w.of, skips: w.skips });
    if (!w.ok) break;
  }
  for (const [m, v] of saved) m.set(v);
  [player.onStep, player.onLand] = hooks;
  app.liveStep = live;
  app.last = performance.now();
  return out;
}
