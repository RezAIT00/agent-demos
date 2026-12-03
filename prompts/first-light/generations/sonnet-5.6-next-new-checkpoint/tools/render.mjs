// Deterministic frame renderer. node tools/render.mjs [--workers 4] [--from 0] [--to 2400]
//   [--dir out/frames] [--fs N] [--resume]   (plus the still.mjs page options)
// Each worker is its own headless browser; frames are pure functions of t, so
// chunks can be rendered in any order. Frames are PNGs POSTed back to this process.
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchBrowser, openPage, parseArgs, pageQuery, ROOT, FPS, FRAMES } from './lib.mjs';

const { opt } = parseArgs(process.argv.slice(2));
const dir = path.resolve(ROOT, opt.dir || 'out/frames');
fs.mkdirSync(dir, { recursive: true });
const from = Number(opt.from || 0);
const to = Number(opt.to || FRAMES);
const workers = Number(opt.workers || 4);
const CHUNK = Number(opt.chunk || 24);
const name = (i) => `f_${String(i).padStart(5, '0')}.png`;
const done = (i) => {
  const f = path.join(dir, name(i));
  return fs.existsSync(f) && fs.statSync(f).size > 1000;
};

if (!opt.resume) for (let i = from; i < to; i++) fs.rmSync(path.join(dir, name(i)), { force: true });

const queue = [];
for (let i = from; i < to; i += CHUNK) queue.push([i, Math.min(to, i + CHUNK)]);

const { server, base } = await startServer({ frameDir: dir });
let rendered = 0;
const total = to - from;
const t0 = Date.now();
let lastLog = 0;
const fatal = [];

async function worker(id) {
  let browser = null;
  let page = null;
  let problems = [];
  let failures = 0;
  const boot = async () => {
    browser = await launchBrowser();
    const r = await openPage(browser, base, pageQuery(opt), { quiet: id !== 0 });
    page = r.page;
    problems = r.problems;
    if (id === 0) console.log(`gpu: ${r.info.gpu}\nworld: ${r.info.world}  film: ${r.info.film}`);
  };
  try {
    await boot();
    while (queue.length && !fatal.length) {
      const [a, b] = queue.shift();
      try {
        for (let i = a; i < b; i++) {
          if (opt.resume && done(i)) { rendered++; continue; }
          await page.evaluate(
            async (t, file) => {
              await window.renderFrame(t);
              if (window.debug.renderer.getContext().isContextLost()) throw new Error('WebGL context lost');
              const blob = await new Promise((res) => window.viewCanvas.toBlob(res, 'image/png'));
              const r = await fetch('/__frame?name=' + file, { method: 'POST', body: blob });
              if (!r.ok) throw new Error('frame upload failed ' + r.status);
            },
            i / FPS,
            name(i)
          );
          rendered++;
          if (Date.now() - lastLog > 10000) {
            lastLog = Date.now();
            const el = (Date.now() - t0) / 1000;
            console.log(`${rendered}/${total} frames  ${(rendered / el).toFixed(2)} fps  eta ${((total - rendered) / (rendered / el) / 60).toFixed(1)} min`);
          }
        }
        const err = problems.find((p) => p.startsWith('[pageerror]') || p.startsWith('[error]'));
        if (err) fatal.push(err);
      } catch (e) {
        failures++;
        console.error(`worker ${id}: chunk ${a}-${b} failed (${e.message}); retry ${failures}`);
        if (failures > 4) { fatal.push(e.message); break; }
        queue.unshift([a, b]);
        await browser.close().catch(() => {});
        await boot();
      }
    }
  } catch (e) {
    fatal.push(e.stack || String(e));
  } finally {
    await browser?.close().catch(() => {});
  }
}

await Promise.all(Array.from({ length: workers }, (_, i) => worker(i)));
server.close();

const missing = [];
for (let i = from; i < to; i++) if (!done(i)) missing.push(i);
console.log(`rendered ${rendered}/${total} in ${((Date.now() - t0) / 60000).toFixed(1)} min; missing ${missing.length}`);
if (fatal.length) console.error('FATAL:', fatal[0].slice(0, 3000));
process.exit(fatal.length || missing.length ? 1 : 0);
