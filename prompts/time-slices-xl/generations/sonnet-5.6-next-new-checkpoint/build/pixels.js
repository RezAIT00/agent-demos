// Proof that adding the soundtrack changed no pixel: draw the same frames with
// the page that rendered the video and with the current page, exactly as the
// capture does (1920x1080 viewport, scale 1.5, previous frame first), and
// compare the raw RGBA buffers.
//   node pixels.js --a=_work/rendered_from.html --b=time-slices-xl.html --frames=270,1230,1800,2670
// With --keep, frame buffers are saved to _work/pixels/ for comparison with the
// decoded video. Run through the machine's GPU queue.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const puppeteer = require('puppeteer-core');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const pages = { a: args.a || '_work/rendered_from.html', b: args.b || 'time-slices-xl.html' };
const frames = (args.frames || '270,1230,1800,2670').split(',').map(Number);
const dir = path.join(root, '_work', 'pixels');

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  let target = null, got = null;
  const onPost = (req, res) => {
    const bits = [];
    req.on('data', (d) => bits.push(d));
    req.on('end', () => {
      got = Buffer.concat(bits);
      if (target) fs.writeFileSync(target, got);
      res.writeHead(200);
      res.end();
    });
  };
  const { server, port } = await serve(root, onPost);
  const profile = path.join(root, '_work', `chrome-pixels-${process.pid}`);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile, protocolTimeout: 900000, args: [...launchArgs, '--window-size=1920,1170'] });
  const hashes = {};
  try {
    for (const [key, html] of Object.entries(pages)) {
      const page = await browser.newPage();
      page.setDefaultTimeout(900000);
      await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1.5 });
      await page.goto(`http://127.0.0.1:${port}/${html}?render=1`, { waitUntil: 'load' });
      await page.evaluate(() => window.ready);
      for (const f of frames) {
        target = args.keep && key === 'b' ? path.join(dir, `f${f}.rgba`) : null;
        const size = await page.evaluate(async (f) => {
          window.renderAt((f - 1) / 30);
          window.renderAt(f / 30);
          const gl = window.__world.renderer.getContext();
          const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
          const px = new Uint8Array(w * h * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
          await fetch('/frame', { method: 'POST', body: px });
          return `${w}x${h}`;
        }, f);
        (hashes[f] = hashes[f] || {})[key] = { sha256: crypto.createHash('sha256').update(got).digest('hex'), data: got, size };
      }
      await page.close();
    }
    for (const f of frames) {
      const { a, b } = hashes[f];
      let differ = 0, most = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
        if (d) { differ++; if (d > most) most = d; }
      }
      console.log(`frame ${f} (${a.size}): ${a.sha256 === b.sha256 ? 'IDENTICAL' : `differs in ${differ} pixels, at most ${most}/255`}  ${a.sha256.slice(0, 16)} / ${b.sha256.slice(0, 16)}`);
    }
  } finally {
    await browser.close();
    server.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
