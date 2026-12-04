// Minimal static server for the project dir on a random high port.
const http = require('http');
const fs = require('fs');
const path = require('path');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

function listen(server, root) {
  return new Promise((resolve, reject) => {
    const tryPort = (attempt) => {
      if (attempt > 25) return reject(new Error('could not bind a 4xxxx port'));
      const port = 40000 + Math.floor(Math.random() * 10000);
      const onError = (err) => {
        server.removeListener('error', onError);
        if (err.code === 'EADDRINUSE' || err.code === 'EACCES') return tryPort(attempt + 1);
        reject(err);
      };
      server.once('error', onError);
      server.listen(port, '127.0.0.1', () => {
        server.removeListener('error', onError);
        resolve({ url: `http://127.0.0.1:${port}/index.html`, port, close: () => server.close() });
      });
    };
    tryPort(0);
  });
}

function serve() {
  const root = path.join(__dirname, '..');
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost');
    let f = path.join(root, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return listen(server, root);
}
module.exports = { serve };