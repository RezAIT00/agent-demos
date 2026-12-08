// Minimal raster canvas + PNG writer for plots (no dependencies).
import zlib from 'node:zlib';
import fs from 'node:fs';

const FONT = {
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110',
  '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110',
  '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110', D: '11100100101000110001100011001011100',
  E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  ' ': '00000000000000000000000000000000000', '.': '00000000000000000000000000110001100',
  '-': '00000000000000011111000000000000000', '+': '00000001000010011111001000010000000',
  ':': '00000011000110000000011000110000000', '/': '00000000010001000100010001000000000',
  '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000',
  '%': '11000110010001000100010001001100011', '=': '00000000001111100000111110000000000',
  ',': '00000000000000000000011000010001000', '_': '00000000000000000000000000000011111',
};

export class Canvas {
  constructor(w, h, bg = [16, 18, 24]) {
    this.w = w; this.h = h;
    this.d = Buffer.alloc(w * h * 3);
    for (let i = 0; i < w * h; i++) { this.d[i * 3] = bg[0]; this.d[i * 3 + 1] = bg[1]; this.d[i * 3 + 2] = bg[2]; }
  }
  px(x, y, c, a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    for (let k = 0; k < 3; k++) this.d[i + k] = this.d[i + k] * (1 - a) + c[k] * a;
  }
  line(x0, y0, x1, y1, c, width = 1, a = 1) {
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy) || 1;
    const r = width / 2;
    const minx = Math.floor(Math.min(x0, x1) - r - 1), maxx = Math.ceil(Math.max(x0, x1) + r + 1);
    const miny = Math.floor(Math.min(y0, y1) - r - 1), maxy = Math.ceil(Math.max(y0, y1) + r + 1);
    for (let y = Math.max(0, miny); y <= Math.min(this.h - 1, maxy); y++) {
      for (let x = Math.max(0, minx); x <= Math.min(this.w - 1, maxx); x++) {
        let t = ((x - x0) * dx + (y - y0) * dy) / (L * L);
        t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
        const cov = Math.max(0, Math.min(1, r + 0.5 - d));
        if (cov > 0) this.px(x, y, c, cov * a);
      }
    }
  }
  rect(x, y, w, h, c, a = 1) {
    for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) this.px(i, j, c, a);
  }
  text(x, y, str, c = [210, 214, 224], scale = 2) {
    let cx = x;
    for (const ch of String(str).toUpperCase()) {
      const g = FONT[ch] || FONT[' '];
      for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r * 5 + k] === '1') this.rect(cx + k * scale, y + r * scale, scale, scale, c);
      cx += 6 * scale;
    }
  }
  save(path) {
    const raw = Buffer.alloc(this.h * (this.w * 3 + 1));
    for (let y = 0; y < this.h; y++) {
      raw[y * (this.w * 3 + 1)] = 0;
      this.d.copy(raw, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3);
    }
    const crcT = new Uint32Array(256).map((_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
    const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => {
      const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
      const td = Buffer.concat([Buffer.from(type), data]);
      const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td));
      return Buffer.concat([len, td, cr]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4);
    ihdr[8] = 8; ihdr[9] = 2;
    fs.writeFileSync(path, Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 8 })), chunk('IEND', Buffer.alloc(0)),
    ]));
  }
}
