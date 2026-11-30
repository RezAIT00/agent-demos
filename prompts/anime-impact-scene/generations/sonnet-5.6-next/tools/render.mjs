// Headless GPU renderer.
//   node tools/render.mjs stills 0,48,120 [scale]     -> checks/f0000.png ...
//   node tools/render.mjs sheet 0,48,120 name [cols]  -> checks/name.png (contact sheet)
//   node tools/render.mjs video [workers]             -> out/video_silent.mp4
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const [mode = 'stills', a1, a2, a3] = process.argv.slice(2);

const browser = await chromium.launch({
  executablePath: EDGE, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--allow-file-access-from-files']
});

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href + '?render=1');
  try { await page.waitForFunction('window.ready === true', null, { timeout: 30000 }); }
  catch (e) { console.error(errors.join('\n') || e); process.exit(1); }
  page._errors = errors;
  return page;
}
async function grab(page, f) {
  let url;
  try { url = await page.evaluate(n => { window.renderFrame(n); return document.getElementById('view').toDataURL('image/png'); }, f); }
  catch (e) { console.error('frame', f, '\n', e.message, '\n', page._errors.join('\n')); process.exit(1); }
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}
const run = args => {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
};

const first = await openPage();
const info = await first.evaluate(() => ({ gpu: window.gpuName(), frames: window.TOTAL_FRAMES, shots: window.SHOT_TABLE() }));

if (mode === 'info') {
  console.log(info.gpu, '\nframes:', info.frames);
  for (const s of info.shots) console.log(String(s.start).padStart(4), String(s.dur).padStart(4), s.name);
} else if (mode === 'stills' || mode === 'sheet') {
  const list = a1.split(',').map(Number);
  fs.mkdirSync(path.join(root, 'checks'), { recursive: true });
  const files = [];
  const t0 = Date.now();
  for (const f of list) {
    const file = path.join(root, 'checks', `f${String(f).padStart(4, '0')}.png`);
    fs.writeFileSync(file, await grab(first, f));
    files.push(file);
  }
  console.log('gpu:', info.gpu, '| ms/frame:', Math.round((Date.now() - t0) / list.length));
  if (mode === 'stills' && a2) {
    for (const file of files) {
      const out = file.replace('.png', '_s.png');
      run(['-i', file, '-vf', `scale=${a2}:-1`, out]);
      console.log(out);
    }
  }
  if (mode === 'sheet') {
    const cols = Number(a3 || 3), rows = Math.ceil(files.length / cols);
    const inputs = files.flatMap(f => ['-i', f]);
    const cellW = Math.floor(1920 / cols), cellH = Math.round(cellW * 9 / 16);
    const scaled = files.map((_, i) => `[${i}:v]scale=${cellW}:${cellH},pad=${cellW + 4}:${cellH + 4}:2:2:0x303030[s${i}]`).join(';');
    const layout = files.map((_, i) => `${(i % cols) * (cellW + 4)}_${Math.floor(i / cols) * (cellH + 4)}`).join('|');
    const fc = files.length > 1
      ? `${scaled};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}:fill=black[o]`
      : `${scaled};[s0]null[o]`;
    const out = path.join(root, 'checks', `${a2 || 'sheet'}.png`);
    run([...inputs, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', out]);
    console.log(out, rows, 'rows');
  }
  if (first._errors.length) console.log(first._errors.join('\n'));
} else if (mode === 'video') {
  const workers = Number(a1 || 4), total = info.frames;
  const pages = [first];
  while (pages.length < workers) pages.push(await openPage());
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  const out = path.join(root, 'out', 'video_silent.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '24', '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const pending = new Map();
  let next = 0, written = 0;
  const t0 = Date.now();
  let flushing = Promise.resolve();
  const flush = () => (flushing = flushing.then(async () => {
    while (pending.has(written)) {
      const buf = pending.get(written); pending.delete(written);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      written++;
      if (written % 96 === 0) console.log(`${written}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  }));
  await Promise.all(pages.map(async page => {
    while (next < total) {
      const f = next++;
      pending.set(f, await grab(page, f));
      await flush();
      while (pending.size > workers * 6) await new Promise(r => setTimeout(r, 40));
    }
  }));
  await flush();
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('wrote', out, `in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await browser.close();
