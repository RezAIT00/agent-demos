// Small local server for rendering: serves the build, three.js from a cache,
// and receives frames / audio from the page.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

export async function startServer(onPost) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await onPost(url, Buffer.concat(chunks)); res.writeHead(200); res.end('ok'); }
        catch (e) { res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' }[path.extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  for (let i = 0; i < 20; i++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    try {
      await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => { server.off('error', no); ok(); }); });
      return { server, base: `http://127.0.0.1:${port}` };
    } catch { /* try another port */ }
  }
  throw new Error('no port');
}
