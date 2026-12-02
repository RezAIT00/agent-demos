// usage: node slice.js seed dim x0 z width out.png — vertical cross-section of generated chunks
const PH = require('./shared');
const { spawnSync } = require('child_process');
const seed = +process.argv[2] || 1234, dim = +process.argv[3] || 0, X0 = +process.argv[4] || 0, Z = +process.argv[5] || 0, W = +process.argv[6] || 640, out = process.argv[7] || '../work/slice.png';
const gen = PH.makeGen(seed, dim);
const H = 240, Y0 = -64;
const cols = new Map();
const t0 = Date.now(); let n = 0;
const get = (x, y, z) => { const cx = x >> 4, cz = z >> 4, k = cx + ',' + cz; let c = cols.get(k); if (!c) { c = gen.column(cx, cz); cols.set(k, c); n++; } return c.blocks[PH.idx(x & 15, y, z & 15)] & 1023; };
const color = (id, y) => {
  const b = PH.BLOCKS[id];
  if (id === 0) return y > 63 ? [150, 190, 240] : [12, 10, 16];
  const s = PH.SPECS[PH.faceLayer(id, 2)];
  let c = PH.hexRGB(s.pal[2]);
  if (b.name === 'water') c = [40, 100, 220]; if (b.name === 'lava') c = [255, 120, 20];
  if (b.name.endsWith('_ore')) c = PH.hexRGB(s.pal[3]);
  if (b.name === 'grass_block') c = [110, 180, 60];
  return c;
};
const buf = Buffer.alloc(W * H * 3);
const stats = {};
for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
  const y = Y0 + (H - 1 - j), id = get(X0 + i, y, Z);
  const c = color(id, y);
  stats[PH.BLOCKS[id].name] = (stats[PH.BLOCKS[id].name] || 0) + 1;
  for (let k = 0; k < 3; k++) buf[(j * W + i) * 3 + k] = c[k];
}
console.log('chunks', n, 'ms per chunk', ((Date.now() - t0) / n).toFixed(1));
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-vf', 'scale=iw*3:ih*3:flags=neighbor', '-frames:v', '1', out], { input: buf });
console.log(Object.entries(stats).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ':' + v).join(' '));
