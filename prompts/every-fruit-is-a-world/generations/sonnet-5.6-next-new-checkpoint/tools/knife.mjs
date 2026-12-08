// Speed of the knife edge while it is inside each fruit (run from the project folder): node tools/knife.mjs
import fs from 'node:fs';
const util = fs.readFileSync('src/js/00_util.js', 'utf8');
const tl = fs.readFileSync('src/js/50_timeline.js', 'utf8');
const herm = util.slice(util.indexOf('function hermiteTrack'), util.indexOf('\n}', util.indexOf('function hermiteTrack')) + 2);
const layout = tl.slice(tl.indexOf('const LAYOUT'), tl.indexOf('};', tl.indexOf('const LAYOUT')) + 2);
const keys = tl.slice(tl.indexOf('const KNIFE_KEYS'), tl.indexOf('function poseKnife'));
const { track } = new Function(`${herm}\n${layout}\n${keys}\nreturn { track: knifeTrack };`)();
for (const [name, a, b, top] of [['kiwi', -1.2, 2.5, 51], ['dragon', 8, 11.2, 80], ['melon', 12, 16.1, 100], ['orange', 18.6, 20.98, 70], ['pom', 23, 26.2, 90]]) {
  let peak = 0, y0 = null, t0 = null, t1 = null;
  for (let t = a; t <= b; t += 0.005) {
    const y = Math.max(0.2, track(t)[1]), v = (y - Math.max(0.2, track(t + 0.005)[1])) / 0.005 * 32 / 1000;
    if (y < top && y > 0.6) { if (t0 === null) { t0 = t; y0 = y; } t1 = t; peak = Math.max(peak, v); }
  }
  const mean = (y0 - Math.max(0.2, track(t1)[1])) / (t1 - t0) * 32 / 1000;
  console.log(`${name}: in the fruit t=${t0.toFixed(2)}..${t1.toFixed(2)} mean ${mean.toFixed(2)} peak ${peak.toFixed(2)} m/s`);
}
