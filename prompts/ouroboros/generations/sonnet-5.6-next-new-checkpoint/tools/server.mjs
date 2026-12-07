// Tiny static server + binary sink used by the test and capture scripts.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

export const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.wav': 'audio/wav' };

export function startServer(onPost) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.method === 'POST') {
        const chunks = [];
        req.on('data', d => chunks.push(d));
        req.on('end', async () => {
          try { await onPost(new URL(req.url, 'http://x'), Buffer.concat(chunks)); res.end('ok'); }
          catch (e) { res.statusCode = 500; res.end(String(e)); }
        });
        return;
      }
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; res.end('no'); return; }
      res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
      fs.createReadStream(f).pipe(res);
    });
    let tries = 0;
    const listen = () => {
      const port = 41000 + Math.floor(Math.random() * 8000);
      server.once('error', e => { if (++tries < 20) listen(); else reject(e); });
      server.listen(port, '127.0.0.1', () => resolve({ server, port, base: `http://127.0.0.1:${port}` }));
    };
    listen();
  });
}

export const GPU_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-driver-bug-workarounds', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'];

// Read the canvas (bottom-up RGBA) in the page and POST it to the server.
export async function grab(page, name) {
  await page.evaluate(async (name) => {
    const c = document.querySelector('canvas');
    const gl = c.getContext('webgl2');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const r = await fetch('/frame?name=' + encodeURIComponent(name), { method: 'POST', body: px });
    if (!r.ok) throw new Error(await r.text());
  }, name);
}
