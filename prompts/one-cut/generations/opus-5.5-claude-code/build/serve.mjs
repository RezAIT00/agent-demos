// tiny static server on a random high port (4xxxx), serving the deliverable folder
import http from 'http'; import fs from 'fs'; import path from 'path';
export function serve(root) {
  const port = 40000 + Math.floor(Math.random() * 9999);
  const server = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(p, (e, d) => {
      if (e) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
      res.end(d);
    });
  }).listen(port, '127.0.0.1');
  return { port, close: () => server.close() };
}
export const EXE = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-win64/chrome-headless-shell.exe';
export const ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-gpu-sandbox'];
