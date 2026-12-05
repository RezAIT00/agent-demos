// Shared bits for the dev and render tools: a tiny static server on a random
// 4xxxx port, and the Chrome flags that put WebGL on the real GPU.
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const launchArgs = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];

function serve(root, onPost = null) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.method === 'POST' && onPost) return onPost(req, res);
      const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(p).pipe(res);
    });
    const tryListen = () => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.removeAllListeners('error');
      server.removeAllListeners('listening');
      server.once('error', tryListen);
      server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    };
    tryListen();
  });
}

module.exports = { serve, launchArgs, CHROME };
