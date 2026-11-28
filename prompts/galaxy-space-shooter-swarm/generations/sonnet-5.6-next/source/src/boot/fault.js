// Fault isolation: one WP's exception must never kill the frame loop (engine.start() stops rescheduling if step() throws).
// Wraps every system's update/sync/pending, event listeners (via emit), engine.step and engine.render. Each DISTINCT error is logged once
// (console.error + window.__errors, so QA still fails on it) and counted; the game keeps running with the faulty part skipped.
const faults = new Map();
export const FAULTS = faults;
export const COMPILE_READY = { ready: null };   // WeakMap<Material, ms from compileAsync start to program ready>

export function report(kind, where, e) {
  const msg = String((e && e.message) || e).split('\n')[0];
  const key = kind + '|' + where + '|' + msg.slice(0, 160);
  let r = faults.get(key);
  if (!r) {
    r = { kind, where, msg, count: 0, stack: (e && e.stack) || msg };
    faults.set(key, r);
    console.error(`[ascendant] ${kind} fault in ${where}: ${msg}`);
    (window.__errors = window.__errors || []).push(`[${kind} ${where}] ${r.stack}`);
  }
  r.count++;
}

export function installFaultIsolation(engine) {
  const nameOf = (s) => s.name || (s.constructor && s.constructor.name && s.constructor.name !== 'Object' ? s.constructor.name : 'system@' + s.order);
  function isolate(sys) {
    if (!sys || sys.__isolated) return sys;
    sys.__isolated = true;
    for (const k of ['update', 'sync']) {
      const f = sys[k];
      if (typeof f !== 'function') continue;
      sys[k] = function (a, b) { try { return f.call(this, a, b); } catch (e) { report(k, nameOf(sys), e); return undefined; } };
    }
    if (typeof sys.pending === 'function') { const f = sys.pending; sys.pending = function () { try { return f.call(this) | 0; } catch (e) { report('pending', nameOf(sys), e); return 0; } }; }
    return sys;
  }
  for (const s of engine.systems) isolate(s);
  const add = engine.addSystem.bind(engine);
  engine.addSystem = (sys, order) => add(isolate(sys), order);

  if (engine._listeners instanceof Map) {
    engine.emit = (name, payload) => {
      const a = engine._listeners.get(name);
      if (!a) return;
      for (const f of a.slice()) { try { f(payload); } catch (e) { report('event', name, e); } }
    };
  }
  // three r170's compileAsync polls program.isReady() from a setTimeout and throws (uncaught) when a material was disposed mid-compile (a planet part unloaded
  // while B's terrain pre-warm was still compiling). Same behaviour, null-safe.
  const r = engine.renderer;
  if (r && typeof r.compileAsync === 'function' && r.properties) {
    r.compileAsync = function (scene, camera, targetScene = null) {
      const t0 = performance.now();
      const materials = this.compile(scene, camera, targetScene);
      const ready = (COMPILE_READY.ready = COMPILE_READY.ready || new WeakMap());
      return new Promise((resolve) => {
        const check = () => {
          try {
            materials.forEach((m) => {
              const pr = this.properties.get(m); const p = pr && pr.currentProgram;
              if (!p || p.program === undefined) { materials.delete(m); return; }
              if (p.isReady()) { if (!ready.has(m)) ready.set(m, Math.round(performance.now() - t0)); materials.delete(m); }
            });
          } catch (e) { materials.clear(); }
          if (materials.size === 0) { resolve(scene); return; }
          setTimeout(check, 10);
        };
        check();
      });
    };
  }
  const render = engine.render.bind(engine);
  engine.render = () => { try { render(); } catch (e) { report('render', 'engine.render', e); } };
  return { isolate, faults };
}
