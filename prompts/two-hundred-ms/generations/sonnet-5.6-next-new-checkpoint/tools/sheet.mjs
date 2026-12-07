// Tile PNGs into a contact sheet: node tools/sheet.mjs out.png cols a.png b.png ... [--cell 960]
// Plain Node (zlib only), so making a review sheet never competes for the encoder or the GPU.
import fs from 'node:fs';
import zlib from 'node:zlib';

export function readPNG(file) {
  const b = fs.readFileSync(file);
  let at = 8, w = 0, h = 0, type = 0;
  const idat = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at), tag = b.toString('ascii', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + len);
    if (tag === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9];
      if (d[8] !== 8 || (type !== 2 && type !== 6) || d[12]) throw new Error(`unsupported PNG ${file}`);
    } else if (tag === 'IDAT') idat.push(d);
    at += len + 12;
  }
  const bpp = type === 6 ? 4 : 3, stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(w * h * 3);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, u = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      if (f === 1) line[i] = (line[i] + a) & 255;
      else if (f === 2) line[i] = (line[i] + u) & 255;
      else if (f === 3) line[i] = (line[i] + ((a + u) >> 1)) & 255;
      else if (f === 4) {
        const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
        line[i] = (line[i] + (pa <= pb && pa <= pc ? a : pb <= pc ? u : c)) & 255;
      }
    }
    for (let x = 0; x < w; x++) line.copy(px, (y * w + x) * 3, x * bpp, x * bpp + 3);
    prev = line;
  }
  return { w, h, px };
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function writePNG(file, { w, h, px }) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const chunk = (tag, d) => {
    const o = Buffer.alloc(d.length + 12);
    o.writeUInt32BE(d.length, 0); o.write(tag, 4, 'ascii'); d.copy(o, 8);
    o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length);
    return o;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}

// area-average resize
export function resize(img, w) {
  const h = Math.round((img.h * w) / img.w);
  if (w === img.w) return img;
  const px = Buffer.alloc(w * h * 3), sx = img.w / w, sy = img.h / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * img.w + i) * 3; r += img.px[o]; g += img.px[o + 1]; b += img.px[o + 2]; n++; }
      const o = (y * w + x) * 3;
      px[o] = Math.round(r / n); px[o + 1] = Math.round(g / n); px[o + 2] = Math.round(b / n);
    }
  }
  return { w, h, px };
}

export function sheet(out, cols, files, cell = 960) {
  const imgs = files.map((f) => resize(readPNG(f), cell));
  const ch = Math.max(...imgs.map((i) => i.h)), gap = 4;
  const rows = Math.ceil(imgs.length / cols);
  const W = cols * cell + (cols - 1) * gap, H = rows * ch + (rows - 1) * gap;
  const px = Buffer.alloc(W * H * 3, 255);
  imgs.forEach((im, i) => {
    const ox = (i % cols) * (cell + gap), oy = Math.floor(i / cols) * (ch + gap);
    for (let y = 0; y < im.h; y++) im.px.copy(px, ((oy + y) * W + ox) * 3, y * im.w * 3, (y + 1) * im.w * 3);
  });
  writePNG(out, { w: W, h: H, px });
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/sheet.mjs')) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--cell');
  const cell = at >= 0 ? +args.splice(at, 2)[1] : 960;
  const [out, cols, ...files] = args;
  sheet(out, +cols, files, cell);
}
