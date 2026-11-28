// Frame-level services owned by the integrator: pause / time control, NaN guard, ready watcher, benchmark + CPU profiler.
import * as THREE from 'three';
import { report } from './fault.js';

const f3 = (v) => !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
const f4 = (q) => !!q && Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w) && Math.abs(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w - 1) < 0.05;

/** Wrap engine.step so menus can freeze the simulation (dt=0, rendering continues) and real-time dt spikes are clamped. */
export function installTimeControl(engine, game) {
  const orig = engine.step.bind(engine);
  engine.step = (dt = 1 / 60, render = true) => {
    if (game.paused || (engine.ui && engine.ui.paused)) dt = 0; // H: ui.paused = any menu except the title
    else { if (game.realtime && dt > game.maxDt) dt = game.maxDt; dt *= game.timeScale; }
    try { orig(dt, render); } catch (e) { report('frame', 'engine.step', e); } // never let one bad frame stop the rAF loop
  };
}

/** Catches NaN/Infinity in the camera or ship state BEFORE the pose is applied (order 41, after the camera rig) and restores the last good state. */
export function makeGuard(engine, game) {
  const good = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), cam: new THREE.Vector3(), camQ: new THREE.Quaternion(), fov: 60, t: -1, has: false };
  const stats = { events: 0, last: '' };
  const sys = {
    order: 41,
    stats,
    update(dt, e) {
      const ship = e.player && e.player.ship;
      let shipBad = false, camBad = false;
      if (ship) shipBad = !(f3(ship.pos) && f3(ship.vel) && f4(ship.quat));
      camBad = !(f3(e.camPos) && f4(e.camQuat) && Number.isFinite(e.fov) && e.fov > 1 && e.fov < 170);
      if (!shipBad && !camBad) {
        if (e.time - good.t > 0.25 || good.t < 0) {
          if (ship) { good.pos.copy(ship.pos); good.vel.copy(ship.vel); good.quat.copy(ship.quat); }
          good.cam.copy(e.camPos); good.camQ.copy(e.camQuat); good.fov = e.fov; good.t = e.time; good.has = true;
        }
        return;
      }
      stats.events++;
      stats.last = `${shipBad ? 'ship ' : ''}${camBad ? 'camera ' : ''}non-finite at t=${e.time.toFixed(2)}`;
      if (stats.events <= 5) console.warn('[ascendant] NaN guard: ' + stats.last + ' -> restoring last good state');
      if (shipBad && ship && good.has) {
        try { e.player.teleport(good.pos, good.quat, good.vel.set(0, 0, 0)); } catch (_) { ship.pos.copy(good.pos); ship.vel.set(0, 0, 0); ship.quat.copy(good.quat); }
        if (ship.angVel) ship.angVel.set(0, 0, 0);
      }
      if (camBad) {
        if (good.has) { e.camPos.copy(good.cam); e.camQuat.copy(good.camQ); e.fov = good.fov; }
        else { e.camPos.set(0, 0, 0); e.camQuat.identity(); e.fov = 60; }
      }
    },
  };
  return sys;
}

/** Sets window.__ready once a frame has rendered and async jobs are drained (or a real-time safety timeout passes). */
export function makeReadyWatcher(engine, onReady, { timeoutMs = 25000 } = {}) {
  const t0 = performance.now();
  let done = false;
  const sys = {
    order: 999,
    sync(e) {
      if (done || e.frame < 2) return;
      if (e.pending() === 0 || performance.now() - t0 > timeoutMs) { done = true; if (e.pending() > 0) console.warn('[ascendant] ready with pending jobs: ' + e.pending()); onReady(); }
    },
  };
  return sys;
}

/** Per-frame time incl. GPU (forced sync via readPixels), measured like src/dev/boot.js. */
export async function bench(engine, n = 120, dt = 1 / 60) {
  const gl = engine.renderer.getContext();
  const px = new Uint8Array(4);
  const total = [], cpu = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    engine.step(dt);
    const t1 = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t2 = performance.now();
    cpu.push(t1 - t0); total.push(t2 - t0);
    if ((i & 15) === 15) await new Promise((r) => setTimeout(r, 0)); // let workers deliver
  }
  const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2); };
  const avg = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
  return { frames: n, avgMs: avg(total), p95Ms: q(total, 0.95), p99Ms: q(total, 0.99), maxMs: q(total, 1), cpuAvgMs: avg(cpu), cpuP95Ms: q(cpu, 0.95), fps: +(1000 / avg(total)).toFixed(1) };
}

/** Wraps every system's update/sync with a timer. profile(n) steps n frames and returns { name: {updateMs, syncMs} } averages, sorted by cost. */
export function installProfiler(engine) {
  const table = new Map();
  const wrapped = new WeakSet();
  const nameOf = (s, i) => s.name || (s.constructor && s.constructor.name !== 'Object' ? s.constructor.name : '') || ('sys@' + (s.order != null ? s.order : '?') + '#' + i);
  const wrap = () => {
    engine.systems.forEach((s, i) => {
      if (wrapped.has(s)) return;
      wrapped.add(s);
      const key = nameOf(s, i);
      const rec = table.get(key) || { u: 0, s: 0, n: 0 };
      table.set(key, rec);
      for (const k of ['update', 'sync']) {
        const f = s[k];
        if (typeof f !== 'function') continue;
        s[k] = function (...a) { const t = performance.now(); const r = f.apply(this, a); rec[k === 'update' ? 'u' : 's'] += performance.now() - t; return r; };
      }
    });
  };
  return {
    async profile(n = 120, dt = 1 / 60) {
      wrap();
      for (const r of table.values()) { r.u = 0; r.s = 0; }
      let renderMs = 0;
      const origRender = engine.render.bind(engine);
      engine.render = () => { const t = performance.now(); origRender(); renderMs += performance.now() - t; };
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { engine.step(dt); if ((i & 15) === 15) await new Promise((r) => setTimeout(r, 0)); }
      const wall = performance.now() - t0;
      engine.render = origRender;
      const out = [];
      for (const [k, r] of table) out.push({ system: k, updateMs: +(r.u / n).toFixed(3), syncMs: +(r.s / n).toFixed(3), totalMs: +((r.u + r.s) / n).toFixed(3) });
      out.sort((a, b) => b.totalMs - a.totalMs);
      return { frames: n, wallPerFrameMs: +(wall / n).toFixed(2), renderCallMs: +(renderMs / n).toFixed(3), systems: out, calls: engine.stats() };
    },
  };
}
