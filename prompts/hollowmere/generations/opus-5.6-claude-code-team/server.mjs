// Tiny zero-dependency static server. usage: node server.mjs [port]   (port 0 = random)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MIME = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wgsl':'text/plain; charset=utf-8','.bin':'application/octet-stream','.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon','.glb':'model/gltf-binary' };
export function startServer(port = 0, srcRoot = null) {
  const srv = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(srcRoot && p.startsWith('/src/') ? srcRoot : ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.stat(f, (e, st) => {
        if (e || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size,
          'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cache-Control':'no-cache' });
        fs.createReadStream(f).pipe(res);
      });
    } catch { res.writeHead(500); res.end(); }
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(+(process.argv[2] || 0)); console.log('http://127.0.0.1:' + port + '/');
}
