// quick debug image of the realm map: node tools/realmquick.js seed step size out.png
const PH = require('./shared'); const { spawnSync } = require('child_process');
const seed = +process.argv[2] || 1234, step = +process.argv[3] || 8, size = +process.argv[4] || 512, out = process.argv[5] || '../work/realmquick.png';
const gen = PH.makeGen(seed, 0), R = gen.realms, sp = gen.findSpawn();
const buf = Buffer.alloc(size * size * 3), t0 = Date.now();
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const x = Math.round(sp.x + (i - size / 2) * step), z = Math.round(sp.z + (j - size / 2) * step);
  const info = R.infoAt(x, 100, z), c = gen.column2D(x, z), rgb = PH.hexRGB(PH.LENS_COLORS[info.lens]);
  const h2 = gen.column2D(x - step, z - step).ih; let sh = 1 + Math.max(-0.3, Math.min(0.3, (c.ih - h2) * 0.08 / Math.sqrt(step / 4)));
  sh *= c.ih > 63 ? 0.8 + Math.min(0.4, (c.ih - 63) / 240) : 0.65 + Math.max(0, (c.ih - 20) / 160);
  for (let k = 0; k < 3; k++) buf[(j * size + i) * 3 + k] = Math.max(0, Math.min(255, rgb[k] * sh));
}
console.log('ms', Date.now() - t0);
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${size}x${size}`, '-i', '-', '-frames:v', '1', out], { input: buf }); if (r.status) console.log(r.stderr.toString());
