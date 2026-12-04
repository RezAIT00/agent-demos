// Showcase film: deterministic, frame-by-frame, real mouse events in headless Edge on the GPU.
//   node video.mjs          render all frames and encode ../showcase.mp4
//   node video.mjs encode   re-encode the frames already on disk
import { open, settle, gpuName, here, root } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FPS = 60;
const SECONDS = 14;
const W = 1280, H = 720, DSF = 1.5; // 1920 x 1080 output
const frames = path.join(here, '_frames');
const out = path.join(root, 'showcase.mp4');
const CRF = process.env.CRF || '17';

function encode() {
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-framerate', String(FPS), '-i', path.join(frames, 'f%05d.png'),
    '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'slow', '-crf', CRF,
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', '-an', out,
  ], { stdio: 'inherit' });
  console.log('wrote', out, `(${(fs.statSync(out).size / 1e6).toFixed(1)} MB, crf ${CRF})`);
}

if (process.argv[2] === 'encode') { encode(); process.exit(0); }

fs.rmSync(frames, { recursive: true, force: true });
fs.mkdirSync(frames, { recursive: true });

const { browser, page, logs } = await open({ width: W, height: H, dsf: DSF });
console.log('renderer:', await gpuName(page));

// start a beat into the entrance, so frame one already reads: headline up, dial still flat
await page.evaluate(() => window.__sidera.run(0.8, 60));

// a visible pointer exists only in this recording; the page itself ships without it
await page.evaluate(() => {
  const ring = document.createElement('div');
  ring.id = 'rec-ripple';
  ring.style.cssText = 'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:1.5px solid #f08a3a;pointer-events:none;z-index:9;opacity:0';
  const cur = document.createElement('div');
  cur.id = 'rec-cursor';
  cur.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:10;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));transform-origin:2px 2px;opacity:0';
  cur.innerHTML = '<svg width="24" height="28" viewBox="0 0 12 14" style="display:block"><path d="M1 1V11.6L3.6 9.2 5.3 13 7.3 12.1 5.6 8.4H9.2Z" fill="#14161c" stroke="#fff" stroke-width="0.9" stroke-linejoin="round"/></svg>';
  document.body.append(ring, cur);
  window.__rec = (s) => {
    cur.style.opacity = s.seen ? 1 : 0;
    cur.style.transform = `translate(${s.x - 2}px, ${s.y - 2}px) scale(${1 - s.press * 0.14})`;
    if (s.ripple < 1) {
      const e = 1 - Math.pow(1 - s.ripple, 3);
      ring.style.opacity = (1 - e) * 0.9;
      ring.style.transform = `translate(${s.rx}px, ${s.ry}px) scale(${0.35 + e * 0.9})`;
    } else ring.style.opacity = 0;
  };
});

const centre = (selector) => page.evaluate((q) => {
  const r = document.querySelector(`#layers .ui:not(.incoming) ${q}`).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}, selector);

const sw = await centre('.switch');
const ghost = await centre('.ghost');
const margin = await page.evaluate(() => document.querySelector('.brand').getBoundingClientRect().left);
const exit = [margin + 62, sw[1]]; // where "Step back" settles in the close-up

/* path: [time, x, y, bow] where bow curves the segment that ends at this key */
const keys = [
  [1.15, 1300, 735, 0],
  [2.20, 1075, 330, 40],
  [2.70, 790, 285, -30],
  [3.38, 1085, 312, 0],            // drag across the rings
  [4.30, sw[0] + 8, sw[1] + 4, 55],
  [4.75, sw[0] + 8, sw[1] + 4, 0],
  [5.60, 540, 578, -24],
  [6.45, 330, 566, 14],
  [7.70, 1170, 300, -70],          // walk the moon through its phases
  [8.22, ghost[0] + 6, ghost[1] + 4, 60],
  [8.45, ghost[0] + 6, ghost[1] + 4, 0],
  [9.25, 940, 440, -40],
  [9.75, 690, 380, 20],
  [10.04, exit[0] + 6, exit[1] + 4, 24],
  [10.22, exit[0] + 6, exit[1] + 4, 0],
  [10.98, sw[0] - 4, sw[1] + 5, -45],
  [11.40, sw[0] - 4, sw[1] + 5, 0],
  [12.40, 790, 530, -30],
  [14.00, 960, 400, 36],
];
const presses = [
  { down: 2.74, up: 3.40, ripple: true },   // drag
  { down: 4.42, up: 4.52, ripple: true },   // night
  { down: 8.27, up: 8.37, ripple: true },   // inspect
  { down: 10.07, up: 10.17, ripple: true }, // step back
  { down: 11.06, up: 11.16, ripple: true }, // day
];

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function at(t) {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1, bow] = keys[i];
    if (t > t1) continue;
    const [t0, x0, y0] = keys[i - 1];
    const u = ease((t - t0) / (t1 - t0));
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const k = Math.sin(Math.PI * u) * bow;
    return [x0 + (x1 - x0) * u - ((y1 - y0) / len) * k, y0 + (y1 - y0) * u + ((x1 - x0) / len) * k];
  }
  const last = keys[keys.length - 1];
  return [last[1], last[2]];
}

const total = SECONDS * FPS;
const frameOf = (t) => Math.round(t * FPS);
let press = 0, rippleAt = -9, rx = 0, ry = 0;
const started = Date.now();
const marks = [];
for (let i = 0; i < total; i++) {
  const t = i / FPS;
  const [x, y] = at(t);
  const seen = t >= keys[0][0];
  if (seen) await page.mouse.move(x, y);
  let down = false;
  for (const p of presses) {
    if (i === frameOf(p.down)) { await page.mouse.down(); if (p.ripple) { rippleAt = t; rx = x; ry = y; } }
    if (i === frameOf(p.up)) {
      await page.mouse.up();
      marks.push(`${t.toFixed(2)}s theme=${await page.evaluate(() => window.__sidera.theme)} macro=${await page.evaluate(() => document.body.classList.contains('macro'))}`);
    }
    if (t >= p.down && t < p.up) down = true;
  }
  press += ((down ? 1 : 0) - press) * 0.45;
  await page.evaluate((s) => { window.__sidera.step(1 / 60); window.__rec(s); }, { x, y, seen, press, ripple: (t - rippleAt) / 0.45, rx, ry });
  await settle(page);
  await page.screenshot({ path: path.join(frames, `f${String(i).padStart(5, '0')}.png`) });
  if (i % 120 === 0) console.log(`frame ${i}/${total}  ${((Date.now() - started) / 1000).toFixed(0)}s`);
}
console.log('actions:', marks);
console.log('end state:', await page.evaluate(() => ({ theme: window.__sidera.theme, wave: window.__sidera.wave })));
const problems = logs.filter((l) => /^(error|pageerror|warning)/.test(l));
console.log('console problems:', problems.length ? problems : 'none');
await browser.close();
encode();
