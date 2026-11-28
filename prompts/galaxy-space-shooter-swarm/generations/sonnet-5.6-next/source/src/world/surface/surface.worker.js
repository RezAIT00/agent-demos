// B2 surface life - tile generation worker. Receives {t:'init', desc, R, density} then {t:'tile', ...}; replies with transferable instance arrays.
import { TileGen } from './tilegen.js';
import { createTerrainFn } from '../planet/terrain-fn.js';

let tg = null;
self.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.t === 'init') { tg = new TileGen(createTerrainFn(m.desc), m.desc, m.R, m.density); self.postMessage({ t: 'ready' }); return; }
    if (m.t === 'tile' && tg) {
      const r = tg.gen(m.ring, m.f, m.ti, m.tj, m.ox, m.oy, m.oz);
      const tr = []; for (const s of r.sp) if (s) tr.push(s.arr.buffer);
      self.postMessage({ t: 'tile', id: m.id, ring: m.ring, key: m.key, w: m.w, sp: r.sp }, tr);
    }
  } catch (err) { self.postMessage({ t: 'error', message: String((err && err.stack) || err) }); }
};
