// Minimal static server (random 4xxxx port) used by the tools and tests.
// Optional POST hooks let the renderer stream raw frames / PCM back to Node.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
};

export async function startServer(hooks = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const hook = hooks[url.pathname];
      if (!hook) { res.writeHead(404).end(); return; }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try {
          await hook(Buffer.concat(chunks), url.searchParams);
          res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
        } catch (e) {
          console.error(e);
          res.writeHead(500).end(String(e));
        }
      });
      return;
    }
    if (url.pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    const rel = decodeURIComponent(url.pathname === '/' ? '/castle.html' : url.pathname);
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
  for (let attempt = 0; attempt < 50; attempt++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => { server.off('error', reject); resolve(); });
      });
      return { server, port, base: `http://127.0.0.1:${port}` };
    } catch { /* port busy, try another */ }
  }
  throw new Error('no free port');
}
