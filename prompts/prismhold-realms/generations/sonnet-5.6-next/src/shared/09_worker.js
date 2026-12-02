// ---------------------------------------------------------------------------------------------
// WORKER ENTRY. The same shared source is turned into a Blob URL at runtime; this block only
// activates inside a worker.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  if (typeof document !== 'undefined') return;
  const gens = new Map();
  const genFor = (seed, dim) => { const k = seed + ':' + dim; let g = gens.get(k); if (!g) { g = PH.makeGen(seed, dim); gens.set(k, g); } return g; };
  self.onmessage = function (e) {
    const m = e.data;
    try {
      if (m.type === 'gen') {
        const out = genFor(m.seed, m.dim).column(m.cx, m.cz);
        self.postMessage({ type: 'gen', job: m.job, cx: m.cx, cz: m.cz, blocks: out.blocks, biomes: out.biomes, tiles: out.tiles, ents: out.ents, realms: out.realms }, [out.blocks.buffer, out.biomes.buffer, out.realms.buffer]);
      } else if (m.type === 'rmap') {
        // a block of the realm map for the atlas: lens, realm id, nominal realm id, ground height and biome of every column
        const g = genFor(m.seed, m.dim || 0), R = g.realms, n = m.w * m.h, lens = new Uint8Array(n), ids = new Int32Array(n), nids = new Int32Array(n), hs = new Int16Array(n), bio = new Uint8Array(n);
        for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const x = m.x0 + i, z = m.z0 + j, k = j * m.w + i, o = R.infoAt(x, 100, z); lens[k] = o.lens; ids[k] = o.id; nids[k] = R.nominalInfoAt(x, 100, z).id; if (m.dim) { hs[k] = g.heightAt(x, z); bio[k] = g.biomeAt(x, z); } else { const c = g.column2D(x, z); hs[k] = c.ih; bio[k] = c.biome; } }
        self.postMessage({ type: 'rmap', job: m.job, z0: m.z0, w: m.w, h: m.h, lens, ids, nids, hs, bio }, [lens.buffer, ids.buffer, nids.buffer, hs.buffer, bio.buffer]);
      } else if (m.type === 'mesh') {
        let region = null, light = null;
        if (!m.lights) { region = PH.computeLight(m.cols); light = PH.extractCentreLight(region); }
        const pad = PH.makePadded(m.cols, m.lights, region);
        const res = PH.meshColumn(pad, m.cx, m.cz, m.biomes, m.splitY, m.realms, genFor(m.seed, m.dim).realms.isDeep);
        const transfer = res.passes.map(p => p.data).concat([res.vis.buffer, res.anchors.buffer, res.emitters.buffer]);
        if (light) transfer.push(light.buffer);
        self.postMessage({ type: 'mesh', job: m.job, cx: m.cx, cz: m.cz, ver: m.ver, light, passes: res.passes, vis: res.vis, anchors: res.anchors, emitters: res.emitters }, transfer);
      }
    } catch (err) {
      self.postMessage({ type: 'error', job: m.job, message: String(err && err.stack || err) });
    }
  };
})();
