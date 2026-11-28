// Resilient module loader.
// Each import() sits LEXICALLY inside its own try/catch. esbuild then turns a MISSING file into a runtime error instead of a build error,
// and a module whose top-level code throws cannot take the whole game down: main.js keeps running with whatever modules loaded.
// (Verified: esbuild iife bundle -> missing path => runtime "Cannot find module", thrower => caught.)
export const MODS = {};
export const REPORT = []; // { key, ok, error? }

function ok(key, ns) { MODS[key] = ns; REPORT.push({ key, ok: true }); }
function bad(key, e) {
  const msg = String((e && e.message) || e).split('\n')[0];
  REPORT.push({ key, ok: false, error: msg });
  console.warn(`[ascendant] module '${key}' unavailable: ${msg}`);
}

export async function loadModules() {
  try { ok('sky', await import('../sky/index.js')); } catch (e) { bad('sky', e); }
  try { ok('planet', await import('../world/planet/index.js')); } catch (e) { bad('planet', e); }
  try { ok('terrainFn', await import('../world/planet/terrain-fn.js')); } catch (e) { bad('terrainFn', e); }
  try { ok('atmo', await import('../atmo/index.js')); } catch (e) { bad('atmo', e); }
  try { ok('surface', await import('../world/surface/index.js')); } catch (e) { bad('surface', e); }
  try { ok('world', await import('../world/index.js')); } catch (e) { bad('world', e); }
  try { ok('ship', await import('../ship/index.js')); } catch (e) { bad('ship', e); }
  try { ok('player', await import('../player/index.js')); } catch (e) { bad('player', e); }
  try { ok('combat', await import('../combat/index.js')); } catch (e) { bad('combat', e); }
  try { ok('missions', await import('../missions/index.js')); } catch (e) { bad('missions', e); }
  try { ok('game', await import('../game/index.js')); } catch (e) { bad('game', e); }
  try { ok('audio', await import('../audio/index.js')); } catch (e) { bad('audio', e); }
  try { ok('ui', await import('../ui/index.js')); } catch (e) { bad('ui', e); }
  try { ok('showcase', await import('../showcase/capture-hook.js')); } catch (e) { bad('showcase', e); }
  return MODS;
}

/** Find an install function in a module namespace: preferred names first, then `install`, then default export. */
export function findInstall(ns, names) {
  if (!ns) return null;
  for (const n of names) if (typeof ns[n] === 'function') return ns[n];
  if (typeof ns.install === 'function') return ns.install;
  if (typeof ns.default === 'function') return ns.default;
  return null;
}
