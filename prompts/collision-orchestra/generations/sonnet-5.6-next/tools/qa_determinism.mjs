// renderAt(t) must give the identical image whatever was drawn before it, including on a freshly loaded page.
import fs from 'node:fs';
import path from 'node:path';
import { launch, ROOT } from './browser.mjs';

const PROBES = [0, 0.7, 1.25, 2.52, 3.77, 5.63, 8.45, 12.4, 13.45, 15.0, 18.1333, 20.0, 21.3, 25.1667, 26.57, 29.38, 33.0, 36.95, 37.5167, 38.2, 39.7, 41.0, 42.5167, 44.9];
// renders t, keeps a copy of the first pixels seen for each t in the page and reports how later ones differ
const grab = (page, t, pass) => page.evaluate(async ([time, name]) => {
  window.renderAt(time);
  const px = window.orchestra.readPixels();
  const digest = await crypto.subtle.digest('SHA-256', px);
  const hash = Array.from(new Uint8Array(digest)).slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  const store = (window.__first ||= new Map());
  let pixels = 0, max = 0, box = null;
  const ref = store.get(time);
  if (!ref) store.set(time, px.slice());
  else for (let i = 0; i < px.length; i += 4) {
    const d = Math.max(Math.abs(px[i] - ref[i]), Math.abs(px[i + 1] - ref[i + 1]), Math.abs(px[i + 2] - ref[i + 2]));
    if (!d) continue;
    pixels++; if (d > max) max = d;
    const x = (i / 4) % 1920, y = 1079 - Math.floor(i / 4 / 1920);
    box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
  }
  return { hash, pass: name, pixels, max, box };
}, [t, pass]);
const query = 'capture=1&w=1920&h=1080&ss=1.5';

const one = await launch({ query, quiet: true });
const fresh = {};
for (const t of PROBES) fresh[t] = await grab(one.page, t, 'fresh');
let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
await one.page.evaluate((times) => { for (const t of times) window.renderAt(t); }, Array.from({ length: 200 }, () => rnd() * 45));
const churned = {};
for (const t of [...PROBES].sort(() => rnd() - 0.5)) churned[t] = await grab(one.page, t, 'churned');
await one.close();

const two = await launch({ query, quiet: true });
const reversed = {};
for (const t of [...PROBES].reverse()) reversed[t] = await grab(two.page, t, 'reload');
await two.close();

const bad = PROBES.filter((t) => fresh[t].hash !== churned[t].hash || fresh[t].hash !== reversed[t].hash);
const result = { probes: PROBES.length, churnFrames: 200, pageLoads: 2, mismatches: bad.map((t) => ({ t, afterChurn: { pixels: churned[t].pixels, maxLevels: churned[t].max, box: churned[t].box }, reloadHashDiffers: reversed[t].hash !== fresh[t].hash })) };
fs.writeFileSync(path.join(ROOT, 'qa/determinism.json'), JSON.stringify({ ...result, hashes: Object.fromEntries(PROBES.map((t) => [t, fresh[t].hash])) }, null, 2));
console.log(JSON.stringify(result));
if (bad.length) process.exitCode = 1;
