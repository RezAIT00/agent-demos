// ---------------------------------------------------------------------------------------------
// FONTS DRAWN IN CODE. One set of hand-written stroke skeletons on a 5x9 grid (baseline y=6)
// is turned into several typefaces at run time: a pixel font, a monoline terminal face, a
// stencil and a hand-lettered face. Each is assembled as a TrueType table set in memory so
// ordinary HTML text can use it. No font files exist anywhere in the project.
// ---------------------------------------------------------------------------------------------
const GLYPHS = {
  A: '06,02,20,42,46;04,44', B: '06,00,30,41,42,33,03;33,44,45,36,06', C: '41,30,10,01,05,16,36,45', D: '06,00,20,42,44,26,06', E: '40,00,06,46;03,33', F: '40,00,06;03,33', G: '41,30,10,01,05,16,36,45,43,23', H: '00,06;40,46;03,43', I: '10,30;20,26;16,36', J: '40,45,36,16,05', K: '00,06;40,04;13,46', L: '00,06,46', M: '06,00,23,40,46', N: '06,00,46,40', O: '10,30,41,45,36,16,05,01,10', P: '06,00,30,41,42,33,03', Q: '10,30,41,44,25,16,05,01,10;24,46', R: '06,00,30,41,42,33,03;23,46', S: '41,30,10,01,02,13,33,44,45,36,16,05', T: '00,40;20,26', U: '00,05,16,36,45,40', V: '00,03,26,43,40', W: '00,06,23,46,40', X: '00,01,45,46;40,41,05,06', Y: '00,01,23,41,40;23,26', Z: '00,40,41,05,06,46',
  a: '12,32,43,46;44,34,14,05,16,36,45', b: '00,06;04,12,32,43,45,36,16,05', c: '43,32,12,03,05,16,36,45', d: '40,46;44,32,12,03,05,16,36,45', e: '04,44,43,32,12,03,05,16,36', f: '30,20,11,16;02,32', g: '42,47,38,18;44,32,12,03,04,15,35,44', h: '00,06;03,12,32,43,46', i: '22,26;20,20', j: '32,37,28,18,07;30,30', k: '00,06;32,04;14,36', l: '10,20,25,36', m: '06,02,12,23,26;23,32,42,43,46', n: '02,06;03,12,32,43,46', o: '12,32,43,45,36,16,05,03,12', p: '02,08;03,12,32,43,45,36,16,05', q: '42,48;44,32,12,03,05,16,36,45', r: '02,06;04,22,32,43', s: '42,12,03,14,34,45,36,06', t: '10,15,26,36;02,32', u: '02,05,16,36,45;42,46', v: '02,04,26,44,42', w: '02,05,16,24,36,45,42', x: '02,46;42,06', y: '02,05,16,36,45;42,47,38,18', z: '02,42,06,46',
  '0': '10,30,41,45,36,16,05,01,10;14,32', '1': '11,20,26;16,36', '2': '01,10,30,41,42,06,46', '3': '01,10,30,41,42,33,13;33,44,45,36,16,05', '4': '36,30,04,44', '5': '40,00,03,33,44,45,36,16,05', '6': '30,10,01,05,16,36,45,44,33,03', '7': '00,40,41,23,26', '8': '10,30,41,42,33,13,02,01,10;13,04,05,16,36,45,44,33', '9': '43,13,02,01,10,30,41,45,36,16',
  ' ': '', '.': '26,26', ',': '25,26,17', ':': '22,22;25,25', ';': '22,22;25,26,17', '!': '20,24;26,26', '?': '01,10,30,41,42,23,24;26,26', '-': '13,33', '+': '13,33;22,24', '=': '12,32;14,34', '_': '07,47', '/': '40,06', '\\': '00,46', '(': '30,21,25,36', ')': '10,21,25,16', '[': '30,20,26,36', ']': '10,20,26,16', '{': '30,21,22,13,24,25,36', '}': '10,21,22,33,24,25,16', '<': '41,13,45', '>': '01,33,05', "'": '20,21', '"': '10,11;30,31', '`': '10,21', '*': '21,25;02,44;42,04', '#': '10,16;30,36;02,42;04,44', '$': '41,30,10,01,02,13,33,44,45,36,16,05;20,26', '%': '00,01,11,10,00;40,06;35,45,46,36,35', '&': '46,12,11,20,31,32,04,05,16,26,44', '@': '33,22,13,14,25,33,35,45,42,30,10,01,05,16,36', '^': '11,20,31', '|': '20,26', '~': '04,13,34,43',
  '·': '23,23', '—': '03,43', '–': '13,33', '…': '06,06;26,26;46,46', '’': '20,21', '×': '12,34;32,14', '→': '03,43;21,43,25', '←': '03,43;21,03,25', '↑': '20,26;02,20,42', '↓': '20,26;04,26,44', '•': '23,33,34,24,23', '°': '10,30,32,12,10', '✓': '04,16,42', '♥': '24,13,12,21,22,31,42,33,26', '◆': '21,43,25,03,21',
};

const FONT_STYLES = {
  PHPixel: { kind: 'pixel', unit: 100, space: 1 },
  PHTerm: { kind: 'stroke', unit: 100, weight: 58, space: 1.7, mono: true },
  PHStencil: { kind: 'stroke', unit: 112, weight: 96, space: 1.55, gaps: true, upper: true },
  PHHand: { kind: 'stroke', unit: 104, weight: 52, space: 1.15, jitter: 0.2, slant: 0.16 },
  PHBrush: { kind: 'stroke', unit: 108, weight: 100, space: 1.6, taper: true },
  PHBlock: { kind: 'stroke', unit: 106, weight: 112, space: 1.8 },
};

function glyphPolys(ch, style, seed) {
  const src = GLYPHS[style.upper ? (GLYPHS[ch.toUpperCase()] !== undefined ? ch.toUpperCase() : ch) : ch];
  if (src === undefined) return null;
  const lines = src ? src.split(';').map(l => l.split(',').map(p => [+p[0], +p[1]])) : [];
  let minX = 9, maxX = 0;
  for (const l of lines) for (const [x] of l) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  if (!lines.length) { minX = 0; maxX = 2; }
  const u = style.unit, polys = [], rng = PH.rng(seed);
  // font space: y up, baseline at 0
  const mono = style.mono ? (4 - (maxX - minX)) / 2 : 0;
  const px = (x) => (x - minX + mono) * u, py = (y) => (6 - y) * u;
  if (style.kind === 'pixel') {
    const cells = new Set();
    for (const l of lines) {
      for (let i = 0; i < l.length - 1 || (l.length === 1 && i === 0); i++) {
        const a = l[i], b = l[Math.min(i + 1, l.length - 1)], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
        for (let k = 0; k <= n; k++) cells.add(Math.round(a[0] + (b[0] - a[0]) * k / n) + ',' + Math.round(a[1] + (b[1] - a[1]) * k / n));
      }
    }
    for (const c of cells) { const [x, y] = c.split(',').map(Number); const X = px(x), Y = py(y); polys.push([[X, Y], [X, Y + u], [X + u, Y + u], [X + u, Y]]); }
  } else {
    const w = style.weight / 2;
    const jit = () => style.jitter ? (rng() - 0.5) * style.jitter * u : 0;
    for (const l of lines) {
      const pts = l.map(([x, y]) => { const X = px(x) + jit(), Y = py(y) + jit(); return [X + (style.slant ? Y * style.slant : 0), Y]; });
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        // round joint
        const wi = style.taper ? w * (1.2 - 0.5 * (i / Math.max(1, pts.length - 1))) : w;
        if (!(style.gaps && i > 0 && i < pts.length - 1)) polys.push(Array.from({ length: 8 }, (_, k) => { const ang = -k / 8 * 6.2832; return [a[0] + Math.cos(ang) * wi, a[1] + Math.sin(ang) * wi]; }));
        if (i === pts.length - 1) continue;
        let b = pts[i + 1], s = a;
        const dx = b[0] - s[0], dy = b[1] - s[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len * wi, ny = dx / len * wi;
        if (style.gaps && len > u * 1.5 && i === 0) { const g = Math.min(0.3, u * 0.55 / len); const m0 = [s[0] + dx * (0.5 - g / 2), s[1] + dy * (0.5 - g / 2)], m1 = [s[0] + dx * (0.5 + g / 2), s[1] + dy * (0.5 + g / 2)]; polys.push([[s[0] + nx, s[1] + ny], [m0[0] + nx, m0[1] + ny], [m0[0] - nx, m0[1] - ny], [s[0] - nx, s[1] - ny]]); polys.push([[m1[0] + nx, m1[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [m1[0] - nx, m1[1] - ny]]); }
        else polys.push([[s[0] + nx, s[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [s[0] - nx, s[1] - ny]]);
      }
    }
    // shift right so stroke weight never goes left of the origin
    for (const p of polys) for (const q of p) q[0] += w;
  }
  const adv = style.mono ? Math.round((4 + style.space) * u + (style.weight || u)) : Math.round((maxX - minX + (lines.length ? style.space : 1.2)) * u + (style.weight || u));
  return { polys, adv: lines.length ? adv : Math.round(3.4 * u) };
}

// assemble a minimal TrueType font
function buildFont(styleName) {
  const style = FONT_STYLES[styleName];
  const chars = Object.keys(GLYPHS).filter(c => c.charCodeAt(0) < 0xffff);
  if (style.upper) for (let c = 97; c < 123; c++) if (!chars.includes(String.fromCharCode(c))) chars.push(String.fromCharCode(c));
  chars.sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
  const glyphs = [{ polys: [[[50, 0], [50, 700], [450, 700], [450, 0]]], adv: 500 }];
  const map = [];
  for (const c of chars) { const g = glyphPolys(c, style, PH.hashStr(styleName + c)); if (!g) continue; map.push([c.charCodeAt(0), glyphs.length]); glyphs.push(g); }
  class W { constructor() { this.b = []; } u8(v) { this.b.push(v & 255); } u16(v) { this.u8(v >> 8); this.u8(v); } i16(v) { this.u16(v < 0 ? v + 65536 : v); } u32(v) { this.u16(v >>> 16); this.u16(v & 65535); } tag(s) { for (let i = 0; i < 4; i++) this.u8(s.charCodeAt(i)); } bytes(a) { for (const v of a) this.u8(v); } pad() { while (this.b.length % 4) this.u8(0); } get length() { return this.b.length; } }
  const glyf = new W(), loca = [];
  let xMin = 0, yMin = 0, xMax = 0, yMax = 0, maxPts = 0, maxCont = 0;
  for (const g of glyphs) {
    loca.push(glyf.length);
    if (!g.polys.length) continue;
    // make every contour clockwise so overlapping pieces unite
    const conts = g.polys.map(p => { const q = p.map(([x, y]) => [Math.round(x), Math.round(y)]); let area = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; } return area > 0 ? q.reverse() : q; });
    let gx0 = 1e9, gy0 = 1e9, gx1 = -1e9, gy1 = -1e9, n = 0;
    for (const c of conts) for (const [x, y] of c) { gx0 = Math.min(gx0, x); gy0 = Math.min(gy0, y); gx1 = Math.max(gx1, x); gy1 = Math.max(gy1, y); n++; }
    xMin = Math.min(xMin, gx0); yMin = Math.min(yMin, gy0); xMax = Math.max(xMax, gx1); yMax = Math.max(yMax, gy1); maxPts = Math.max(maxPts, n); maxCont = Math.max(maxCont, conts.length);
    g.lsb = gx0;
    glyf.i16(conts.length); glyf.i16(gx0); glyf.i16(gy0); glyf.i16(gx1); glyf.i16(gy1);
    let end = -1; for (const c of conts) { end += c.length; glyf.u16(end); }
    glyf.u16(0);
    for (const c of conts) for (let i = 0; i < c.length; i++) glyf.u8(1);
    let prev = 0; for (const c of conts) for (const [x] of c) { glyf.i16(x - prev); prev = x; }
    prev = 0; for (const c of conts) for (const [, y] of c) { glyf.i16(y - prev); prev = y; }
    glyf.pad();
  }
  loca.push(glyf.length);
  const tables = {};
  const T = (name) => (tables[name] = new W());
  const head = T('head'); head.u32(0x00010000); head.u32(0x00010000); head.u32(0); head.u32(0x5f0f3cf5); head.u16(3); head.u16(1000); for (let i = 0; i < 4; i++) head.u32(0); head.i16(xMin); head.i16(yMin); head.i16(xMax); head.i16(yMax); head.u16(0); head.u16(8); head.i16(2); head.i16(1); head.i16(0);
  const hhea = T('hhea'); hhea.u32(0x00010000); hhea.i16(800); hhea.i16(-240); hhea.i16(0); hhea.u16(1000); hhea.i16(0); hhea.i16(0); hhea.i16(xMax); hhea.i16(1); hhea.i16(0); hhea.i16(0); for (let i = 0; i < 4; i++) hhea.i16(0); hhea.i16(0); hhea.u16(glyphs.length);
  const maxp = T('maxp'); maxp.u32(0x00010000); maxp.u16(glyphs.length); maxp.u16(maxPts); maxp.u16(maxCont); maxp.u16(0); maxp.u16(0); maxp.u16(2); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0); maxp.u16(0);
  const hmtx = T('hmtx'); for (const g of glyphs) { hmtx.u16(g.adv); hmtx.i16(g.lsb || 0); }
  const locaT = T('loca'); for (const o of loca) locaT.u32(o);
  tables.glyf = glyf;
  const cmap = T('cmap'); cmap.u16(0); cmap.u16(1); cmap.u16(3); cmap.u16(1); cmap.u32(12);
  const segs = []; for (const [code, gi] of map) { const s = segs[segs.length - 1]; if (s && code === s.end + 1 && gi - code === s.delta) s.end = code; else segs.push({ start: code, end: code, delta: gi - code }); }
  segs.push({ start: 0xffff, end: 0xffff, delta: 1 });
  const sc = segs.length, sr = 2 * Math.pow(2, Math.floor(Math.log2(sc)));
  cmap.u16(4); cmap.u16(16 + sc * 8); cmap.u16(0); cmap.u16(sc * 2); cmap.u16(sr); cmap.u16(Math.log2(sr / 2)); cmap.u16(sc * 2 - sr);
  for (const s of segs) cmap.u16(s.end); cmap.u16(0); for (const s of segs) cmap.u16(s.start); for (const s of segs) cmap.u16((s.delta + 65536) % 65536); for (let i = 0; i < sc; i++) cmap.u16(0);
  const name = T('name'); const names = [[1, styleName], [2, 'Regular'], [3, styleName + ' 1'], [4, styleName], [5, 'Version 1.0'], [6, styleName]];
  name.u16(0); name.u16(names.length); name.u16(6 + names.length * 12); let off = 0;
  for (const [id, s] of names) { name.u16(3); name.u16(1); name.u16(0x409); name.u16(id); name.u16(s.length * 2); name.u16(off); off += s.length * 2; }
  for (const [, s] of names) for (const c of s) name.u16(c.charCodeAt(0));
  const post = T('post'); post.u32(0x00030000); post.u32(0); post.i16(-100); post.i16(50); post.u32(style.mono ? 1 : 0); for (let i = 0; i < 4; i++) post.u32(0);
  const os2 = T('OS/2'); os2.u16(4); os2.i16(500); os2.u16(400); os2.u16(5); os2.u16(0); for (const v of [650, 600, 0, 75, 650, 600, 0, 350, 50, 250]) os2.i16(v); os2.i16(0); for (let i = 0; i < 10; i++) os2.u8(0); os2.u32(1); os2.u32(0); os2.u32(0); os2.u32(0); os2.tag('PRSM'); os2.u16(64); os2.u16(32); os2.u16(0xfffd); os2.i16(800); os2.i16(-240); os2.i16(0); os2.u16(900); os2.u16(260); os2.u32(1); os2.u32(0); os2.i16(500); os2.i16(700); os2.u16(0); os2.u16(32); os2.u16(1);
  const tags = Object.keys(tables).sort();
  const out = new W(), nt = tags.length, esr = Math.pow(2, Math.floor(Math.log2(nt)));
  out.u32(0x00010000); out.u16(nt); out.u16(esr * 16); out.u16(Math.log2(esr)); out.u16(nt * 16 - esr * 16);
  let offset = 12 + nt * 16;
  const sum = (b) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] || 0) << 24) | ((b[i + 1] || 0) << 16) | ((b[i + 2] || 0) << 8) | (b[i + 3] || 0))) >>> 0; return s; };
  for (const t of tags) { const b = tables[t].b; out.tag(t); out.u32(sum(b)); out.u32(offset); out.u32(b.length); offset += (b.length + 3) & ~3; }
  for (const t of tags) { out.bytes(tables[t].b); out.pad(); }
  const bytes = new Uint8Array(out.b);
  // checksum adjustment
  let headOff = 0; for (let i = 0; i < nt; i++) { const o = 12 + i * 16; if (String.fromCharCode(...bytes.slice(o, o + 4)) === 'head') headOff = (bytes[o + 8] << 24) | (bytes[o + 9] << 16) | (bytes[o + 10] << 8) | bytes[o + 11]; }
  const adj = (0xb1b0afba - sum(bytes)) >>> 0;
  bytes.set([adj >>> 24, (adj >> 16) & 255, (adj >> 8) & 255, adj & 255], headOff + 8);
  return bytes.buffer;
}

const FONTS = {
  ready: {},
  async load() {
    await Promise.all(Object.keys(FONT_STYLES).map(async (name) => {
      try { const f = new FontFace(name, buildFont(name)); await f.load(); document.fonts.add(f); this.ready[name] = true; }
      catch (e) { console.warn('font ' + name + ' failed: ' + e.message); this.ready[name] = false; }
    }));
  },
  // stroke a word onto a 2-D canvas using the same skeletons (credits, labels, end titles)
  draw(ctx, text, x, y, size, o = {}) {
    const u = size / 7, w = o.weight || u * 0.85;
    const width = this.measure(text, size);
    let cx = o.align === 'center' ? x - width / 2 : o.align === 'right' ? x - width : x;
    ctx.save(); ctx.lineCap = o.cap || 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; if (o.color) ctx.strokeStyle = o.color;
    for (const ch of text) {
      const src = GLYPHS[ch] !== undefined ? GLYPHS[ch] : GLYPHS[ch.toUpperCase()];
      if (!src) { cx += u * 3.4; continue; }
      const lines = src.split(';').map(l => l.split(',').map(p => [+p[0], +p[1]]));
      let minX = 9, maxX = 0; for (const l of lines) for (const [px] of l) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); }
      ctx.beginPath();
      for (const l of lines) { ctx.moveTo(cx + (l[0][0] - minX) * u, y + (l[0][1] - 6) * u); if (l.length === 1 || (l.length === 2 && l[0][0] === l[1][0] && l[0][1] === l[1][1])) ctx.lineTo(cx + (l[0][0] - minX) * u + 0.01, y + (l[0][1] - 6) * u); else for (let i = 1; i < l.length; i++) ctx.lineTo(cx + (l[i][0] - minX) * u, y + (l[i][1] - 6) * u); }
      ctx.stroke();
      cx += (maxX - minX + (o.tracking === undefined ? 1.8 : o.tracking)) * u;
    }
    ctx.restore();
    return width;
  },
  measure(text, size, tracking = 1.8) {
    const u = size / 7; let w = 0;
    for (const ch of text) {
      const src = GLYPHS[ch] !== undefined ? GLYPHS[ch] : GLYPHS[ch.toUpperCase()];
      if (!src) { w += u * 3.4; continue; }
      let minX = 9, maxX = 0; for (const l of src.split(';')) for (const p of l.split(',')) { minX = Math.min(minX, +p[0]); maxX = Math.max(maxX, +p[0]); }
      w += (maxX - minX + tracking) * u;
    }
    return w;
  },
};
