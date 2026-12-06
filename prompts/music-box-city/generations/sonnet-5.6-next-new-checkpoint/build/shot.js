// usage: node shot.js out.jpg [--cols 3] [--w 640] t1 t2 ...      contact sheet
//        node shot.js --full dir t1 t2 ...                        full-size PNGs
//        add --info for renderer statistics
const fs = require('fs');
const path = require('path');
const { open } = require('./lib');

(async () => {
  const args = process.argv.slice(2);
  const opt = (name, def) => { const i = args.indexOf(name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
  const flag = name => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
  const info = flag('--info');
  const full = flag('--full');
  const cols = +opt('--cols', 3), w = +opt('--w', 640);
  const out = args.shift();
  const times = args.map(Number);
  const s = await open();
  console.log('ready ms', s.readyMs);
  if (info) {
    const i = await s.page.evaluate(() => {
      const m = window.__mbc;
      const gl = m.pipeline.r.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { gpu: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), stages: m.WORLDS.log, tris: m.WORLDS.chunks.tris, triBy: m.WORLDS.triBy, mem: m.pipeline.r.info.memory, heap: performance.memory && performance.memory.usedJSHeapSize / 1e6 };
    });
    console.log(JSON.stringify(i));
  }
  if (full) {
    fs.mkdirSync(out, { recursive: true });
    for (const t of times) {
      const url = await s.page.evaluate(t => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png'); }, t);
      fs.writeFileSync(path.join(out, `t${t.toFixed(3).padStart(7, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  } else {
    const res = await s.page.evaluate(async ({ times, cols, w }) => {
      const h = Math.round(w * 9 / 16), rows = Math.ceil(times.length / cols);
      const sheet = document.createElement('canvas');
      sheet.width = cols * w; sheet.height = rows * h;
      const g = sheet.getContext('2d');
      const cv = document.querySelector('canvas');
      const gl = window.__mbc.pipeline.r.getContext();
      const px = new Uint8Array(4);
      const stats = [];
      g.imageSmoothingQuality = 'high';
      for (let i = 0; i < times.length; i++) {
        const a = performance.now();
        window.renderAt(times[i]);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const info = window.__mbc.pipeline.r.info.render;
        stats.push([times[i], Math.round(performance.now() - a), info.calls, Math.round(info.triangles / 1e5) / 10]);
        g.drawImage(cv, (i % cols) * w, Math.floor(i / cols) * h, w, h);
        g.fillStyle = '#000a'; g.fillRect((i % cols) * w, Math.floor(i / cols) * h, 66, 20);
        g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText(times[i].toFixed(2), (i % cols) * w + 6, Math.floor(i / cols) * h + 15);
      }
      return { url: sheet.toDataURL('image/jpeg', 0.9), stats };
    }, { times, cols, w });
    fs.writeFileSync(out, Buffer.from(res.url.split(',')[1], 'base64'));
    console.log('t, ms, calls, Mtris:', JSON.stringify(res.stats));
  }
  console.log('errors', s.errors.length);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
