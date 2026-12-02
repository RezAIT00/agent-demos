// A minimal WebSocket receiver for raw video frames (large masked binary messages from the
// page to Node). An HTTP POST of an 8 MB frame costs the browser most of a second; this does not.
import crypto from 'node:crypto';

export function attachFrameSocket(server, onMessage) {
  server.on('upgrade', (req, socket) => {
    if (req.url !== '/frames') { socket.destroy(); return; }
    const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    socket.setNoDelay(true);
    let chunks = [], have = 0, need = null, parts = [];
    const take = n => {
      const out = Buffer.allocUnsafe(n);
      let o = 0;
      while (o < n) {
        const c = chunks[0], k = Math.min(c.length, n - o);
        c.copy(out, o, 0, k); o += k;
        if (k === c.length) chunks.shift(); else chunks[0] = c.subarray(k);
      }
      have -= n;
      return out;
    };
    const peek = n => { if (chunks[0].length < n) chunks = [Buffer.concat(chunks)]; return chunks[0]; };
    const reply = text => { const p = Buffer.from(text); socket.write(Buffer.concat([Buffer.from([0x81, p.length]), p])); };
    let busy = Promise.resolve();
    socket.on('data', d => {
      chunks.push(d); have += d.length;
      for (;;) {
        if (!need) {
          if (have < 2) return;
          let h = peek(2);
          const fin = !!(h[0] & 0x80), op = h[0] & 15;
          let len = h[1] & 127, hl = 2;
          if (len === 126) { if (have < 4) return; h = peek(4); len = h.readUInt16BE(2); hl = 4; }
          else if (len === 127) { if (have < 10) return; h = peek(10); len = Number(h.readBigUInt64BE(2)); hl = 10; }
          if (have < hl + 4) return;
          const head = take(hl + 4);
          need = { fin, op, len, mask: Buffer.from(head.subarray(hl)) };
        }
        if (have < need.len) return;
        const payload = take(need.len);
        // unmask four bytes at a time
        const key = need.mask.readUInt32LE(0), n32 = payload.length >>> 2;
        const view = new Uint32Array(payload.buffer, payload.byteOffset, (payload.byteOffset & 3) ? 0 : n32);
        if (view.length === n32) { for (let i = 0; i < n32; i++) view[i] ^= key; for (let i = n32 * 4; i < payload.length; i++) payload[i] ^= need.mask[i & 3]; }
        else for (let i = 0; i < payload.length; i++) payload[i] ^= need.mask[i & 3];
        const { fin, op } = need;
        need = null;
        if (op === 8) { socket.end(); return; }
        if (op !== 0 && op !== 2) continue;
        parts.push(payload);
        if (!fin) continue;
        const message = parts.length === 1 ? parts[0] : Buffer.concat(parts);
        parts = [];
        busy = busy.then(() => onMessage(message)).then(() => reply('ok'), e => { console.error(e); reply('err'); });
      }
    });
    socket.on('error', () => {});
  });
}

// page side: returns once Node has accepted the frame (so ffmpeg's back-pressure reaches the renderer)
export const PAGE_SOCKET = `
  window.__sock = new WebSocket('ws://' + location.host + '/frames');
  window.__sockReady = new Promise((res, rej) => { window.__sock.onopen = res; window.__sock.onerror = rej; });
  window.__send = data => new Promise((res, rej) => { window.__sock.onmessage = e => (e.data === 'ok' ? res() : rej(new Error('sink error'))); window.__sock.send(data); });
`;
