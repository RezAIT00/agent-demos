// ASCENDANT WP-B - terrain chunk worker. Bundled as an inline Blob worker via `import makeWorker from './terrain.worker.js?worker'`.
import { createTerrainFn, buildChunk } from './chunk-build.js';

const cache = new Map();
self.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'job') {
    let T = cache.get(m.pk);
    if (!T) { T = createTerrainFn(m.desc); cache.set(m.pk, T); }
    const c = buildChunk(T, m.face, m.level, m.ix, m.iy);
    c.id = m.id;
    self.postMessage(c, [c.pos.buffer, c.nrm.buffer, c.env.buffer]);
  } else if (m.t === 'drop') {
    cache.delete(m.pk);
  }
};
