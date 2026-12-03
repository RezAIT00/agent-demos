// ===================== worker entry =====================
let GEN = null; const MESHER = new Mesher();
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') { GEN = new WorldGen(m.seed); return; }
  if (m.type === 'gen') {
    const r = GEN.generate(m.cx, m.cz);
    self.postMessage({ type: 'gen', id: m.id, cx: m.cx, cz: m.cz, blocks: r.blocks, meta: r.meta, biome: r.biome, flow: r.flow, cold: r.cold }, [r.blocks.buffer, r.meta.buffer, r.biome.buffer, r.flow.buffer, r.cold.buffer]);
    return;
  }
  if (m.type === 'mesh') {
    const r = MESHER.build(m.cx, m.cz, m.chunks, m.opts);
    const tr = [r.light.buffer];
    for (const k of ['opaque', 'trans', 'detail', 'water']) if (r[k]) for (const a of Object.values(r[k])) if (a && a.buffer) tr.push(a.buffer);
    self.postMessage({ type: 'mesh', id: m.id, gen: m.gen, ...r }, tr);
    return;
  }
  if (m.type === 'lod') {
    self.postMessage({ type: 'lod', id: m.id, ...lodTile(m.tx, m.tz, m.size, m.cell) });
  }
};
// coarse far-terrain tile: heights + colours per cell (rendered as blocky columns)
function lodTile(tx, tz, size, cell) {
  const n = size / cell, N = n + 2; const h = new Float32Array(N * N), col = new Uint8Array(N * N * 4);
  const o = {};
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const wx = tx * size + (i - 1) * cell + cell * 0.5, wz = tz * size + (j - 1) * cell + cell * 0.5;
    GEN.column(wx, wz, o); let y = Math.floor(o.h) + 1; h[j * N + i] = y;
    const k = (j * N + i) * 4; let c;
    const b = o.biome;
    if (b === BIOME.DESERT || b === BIOME.BEACH) c = [196, 170, 120]; else if (b === BIOME.MESA) c = [176, 104, 60];
    else if (b === BIOME.ALPINE) c = y > SEA + 108 ? [235, 238, 245] : [120, 118, 112]; else if (b === BIOME.TAIGA) c = [210, 218, 226];
    else if (b === BIOME.OCEAN || b === BIOME.REEF || b === BIOME.RIVER) c = [150, 140, 110];
    else { const t = BIOME_TINT[b]; c = [t[0] * 0.6, t[1] * 0.62, t[2] * 0.5]; if (b === BIOME.FOREST || b === BIOME.SWAMP) c = [t[0] * 0.45, t[1] * 0.5, t[2] * 0.4]; }
    col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2]; col[k + 3] = b;
  }
  return { tx, tz, size, cell, n, h, col };
}
