/* repainting the measured parts into texture atlases, glyph distance fields and solid glyph geometry */
const Paint = (() => {
  const PAGE = 4096;

  function packer() {
    const pages = [];
    const add = () => { const c = document.createElement('canvas'); c.width = PAGE; c.height = PAGE; const g = c.getContext('2d'); pages.push({ c, g, x: 2, y: 2, h: 0 }); return pages[pages.length - 1]; };
    add();
    return {
      pages,
      alloc(w, h) {
        let p = pages[pages.length - 1];
        if (p.x + w + 2 > PAGE) { p.x = 2; p.y += p.h + 2; p.h = 0; }
        if (p.y + h + 2 > PAGE) p = add();
        const r = { page: pages.length - 1, x: p.x, y: p.y, w, h };
        p.x += w + 2; p.h = Math.max(p.h, h);
        return r;
      },
      ctx(r) { return pages[r.page].g; },
    };
  }

  // the browser snaps boxes and text lines to whole CSS pixels before scaling them
  const px = v => Math.floor(v + 0.5);
  const snap = (x, y, w, h, S) => { const x0 = px(x) * S, y0 = px(y) * S; return [x0, y0, px(x + w) * S - x0, px(y + h) * S - y0]; };
  const baselineDev = (gl, S) => Math.floor((px(gl.y) + Math.round(gl.baseline - gl.y)) * S + 0.5);
  function radiiPx(radius, w, h, S) {
    const r = radius.map(v => {
      const first = v.split(' ')[0];
      return first.endsWith('%') ? parseFloat(first) / 100 * Math.min(w, h) : parseFloat(first) * S;
    });
    const k = Math.min(1, w / Math.max(1e-6, r[0] + r[1]), w / Math.max(1e-6, r[3] + r[2]), h / Math.max(1e-6, r[0] + r[3]), h / Math.max(1e-6, r[1] + r[2]));
    return r.map(v => v * k);
  }
  const rrect = (g, x, y, w, h, r) => { g.roundRect(x, y, w, h, r.map(v => Math.max(0, v))); };

  function parseStops(items, len) {
    const stops = items.map(s => {
      const col = s.match(/rgba?\([^)]*\)|#[0-9a-fA-F]+|transparent/);
      const rest = s.slice(col ? col[0].length : 0).trim();
      let pos = null; if (rest) pos = rest.endsWith('%') ? parseFloat(rest) / 100 : parseFloat(rest) / len;
      return { c: col ? col[0] : 'transparent', pos };
    });
    if (stops[0].pos === null) stops[0].pos = 0;
    if (stops[stops.length - 1].pos === null) stops[stops.length - 1].pos = 1;
    for (let i = 1; i < stops.length - 1; i++) if (stops[i].pos === null) {
      let j = i; while (stops[j].pos === null) j++;
      const a = stops[i - 1].pos, b = stops[j].pos; for (let k = i; k < j; k++) stops[k].pos = a + (b - a) * (k - i + 1) / (j - i + 1);
    }
    return stops;
  }

  // paint one CSS gradient layer into the box (device px)
  function gradient(g, str, x, y, w, h, S) {
    const linear = str.startsWith('linear-gradient');
    const inner = str.slice(str.indexOf('(') + 1, -1);
    const args = Measure.splitTop(inner);
    if (linear) {
      let deg = 180;
      if (/deg$/.test(args[0])) deg = parseFloat(args.shift());
      else if (args[0].startsWith('to ')) deg = { 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top': 0 }[args.shift()] ?? 180;
      const a = deg * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
      const len = Math.abs(w * dx) + Math.abs(h * dy), cx = x + w / 2, cy = y + h / 2;
      const gr = g.createLinearGradient(cx - dx * len / 2, cy - dy * len / 2, cx + dx * len / 2, cy + dy * len / 2);
      parseStops(args, len / S).forEach(s => gr.addColorStop(U.clamp(s.pos), s.c));
      g.fillStyle = gr; g.fillRect(x, y, w, h);
    } else {
      let shape = 'ellipse', cx = x + w / 2, cy = y + h / 2, rx = null, ry = null, mode = 'farthest-corner';
      if (!/rgb|#|transparent/.test(args[0])) {
        const head = args.shift();
        const [size, at] = head.split(/\s*\bat\b\s*/);
        if (at) { const [ax, ay = '50%'] = at.split(/\s+/); cx = x + (ax.endsWith('%') ? parseFloat(ax) / 100 * w : parseFloat(ax) * S); cy = y + (ay.endsWith('%') ? parseFloat(ay) / 100 * h : parseFloat(ay) * S); }
        if (size) {
          if (size.includes('closest-side')) mode = 'closest-side';
          const dims = size.match(/[\d.]+(%|px)/g);
          if (dims) { rx = dims[0].endsWith('%') ? parseFloat(dims[0]) / 100 * w : parseFloat(dims[0]) * S; ry = dims[1] ? (dims[1].endsWith('%') ? parseFloat(dims[1]) / 100 * h : parseFloat(dims[1]) * S) : rx; }
          if (size.includes('circle')) shape = 'circle';
        }
      }
      if (rx === null) {
        const sx = Math.min(cx - x, x + w - cx), sy = Math.min(cy - y, y + h - cy);
        if (mode === 'closest-side') { rx = sx; ry = sy; } else { rx = Math.max(cx - x, x + w - cx) * Math.SQRT2; ry = Math.max(cy - y, y + h - cy) * Math.SQRT2; }
        if (shape === 'circle') rx = ry = Math.min(rx, ry);
      }
      g.save(); g.translate(cx, cy); g.scale(rx, ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      parseStops(args, rx / S).forEach(s => gr.addColorStop(U.clamp(s.pos), s.c));
      g.fillStyle = gr; g.fillRect((x - cx) / rx, (y - cy) / ry, w / rx, h / ry); g.restore();
    }
  }

  // outward extents of a box's shadows, device px
  function shadowPad(style, S) {
    let l = 2, t = 2, r = 2, b = 2;
    for (const s of style.shadows) {
      if (s.inset) continue;
      const e = (s.spread + s.blur * 1.5) * S;
      l = Math.max(l, e - s.x * S + 2); r = Math.max(r, e + s.x * S + 2); t = Math.max(t, e - s.y * S + 2); b = Math.max(b, e + s.y * S + 2);
    }
    return [Math.ceil(l), Math.ceil(t), Math.ceil(r), Math.ceil(b)];
  }

  // draws a box at device position (x,y,w,h); offset of canvas origin handled by caller
  function box(g, style, x, y, w, h, S, opts = {}) {
    const rad = radiiPx(style.radius, w, h, S);
    // outer shadows, drawn only outside the border box
    if (!opts.noShadow) for (let i = style.shadows.length - 1; i >= 0; i--) {
      const s = style.shadows[i]; if (s.inset) continue;
      g.save();
      g.beginPath(); g.rect(x - 4000, y - 4000, w + 8000, h + 8000); rrect(g, x, y, w, h, rad); g.clip('evenodd');
      const sp = s.spread * S, FAR = 20000;
      g.shadowColor = U.css(s.c); g.shadowBlur = s.blur * S;
      g.shadowOffsetX = FAR + s.x * S; g.shadowOffsetY = s.y * S;
      g.setTransform(1, 0, 0, 1, g.getTransform().e, g.getTransform().f);
      g.beginPath(); rrect(g, x - sp - FAR, y - sp, Math.max(0, w + 2 * sp), Math.max(0, h + 2 * sp), rad.map(r => r > 0 ? r + sp : 0));
      g.fillStyle = '#000'; g.fill();
      g.restore();
    }
    if (!opts.noFill) {
      g.save();
      g.beginPath(); rrect(g, x, y, w, h, rad); g.clip();
      if (style.bg[3] > 0) { g.fillStyle = U.css(style.bg); g.fillRect(x, y, w, h); }
      const bw = style.borders.map(b => b.w * S);
      for (let i = style.images.length - 1; i >= 0; i--) gradient(g, style.images[i], x + bw[3], y + bw[0], w - bw[1] - bw[3], h - bw[0] - bw[2], S);
      g.restore();
    }
    const [bt, br, bb, bl] = style.borders;
    const same = bt.w > 0 && [br, bb, bl].every(b => b.w === bt.w && U.css(b.c) === U.css(bt.c));
    if (same) {
      const t = Math.max(1, Math.floor(bt.w * S + 0.01));
      g.beginPath(); rrect(g, x, y, w, h, rad); rrect(g, x + t, y + t, w - 2 * t, h - 2 * t, rad.map(r => Math.max(0, r - t)));
      g.fillStyle = U.css(bt.c); g.fill('evenodd');
    } else {
      const side = (b, rx, ry, rw, rh) => { if (b.w > 0) { g.fillStyle = U.css(b.c); g.fillRect(rx, ry, rw, rh); } };
      const th = b => Math.max(1, Math.floor(b.w * S + 0.01));
      side(bt, x, y, w, th(bt)); side(bb, x, y + h - th(bb), w, th(bb)); side(bl, x, y, th(bl), h); side(br, x + w - th(br), y, th(br), h);
    }
  }

  function gridPaint(g, x, y, w, h, step, S) {
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const t = tmp.getContext('2d');
    const cssW = w / S, off = ((cssW - step) / 2) % step;
    t.fillStyle = 'rgba(84,87,229,0.085)';
    const lw = Math.max(1, Math.floor(S));
    for (let cx = off; cx < cssW; cx += step) t.fillRect(Math.round(cx * S), 0, lw, h);
    for (let cy = 0; cy < h / S; cy += step) t.fillRect(0, Math.round(cy * S), w, lw);
    t.globalCompositeOperation = 'destination-in';
    gradient(t, 'radial-gradient(60% 62% at 50% 34%, #000000 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 100%)', 0, 0, w, h, S);
    g.drawImage(tmp, x, y);
  }

  function iconPaint(g, part, x, y, w, h) {
    const [vx, vy, vw, vh] = part.vb;
    const k = Math.min(w / vw, h / vh);
    g.save();
    g.translate(x + (w - vw * k) / 2, y + (h - vh * k) / 2); g.scale(k, k); g.translate(-vx, -vy);
    for (const s of part.shapes) {
      const p = new Path2D(s.d);
      if (s.fill && s.fill[3] > 0) { g.fillStyle = U.css(s.fill); g.fill(p); }
      if (s.stroke && s.stroke[3] > 0) { g.strokeStyle = U.css(s.stroke); g.lineWidth = s.width; g.lineCap = s.cap; g.lineJoin = s.join; g.stroke(p); }
    }
    g.restore();
  }

  function glyphSprite(atlas, gl, S) {
    const pad = Math.ceil(gl.size * S * 0.3) + 2;
    const x0 = Math.floor(gl.x * S) - pad, y0 = Math.floor(gl.y * S) - pad;
    const w = Math.ceil((gl.x + gl.w) * S) + pad - x0, h = Math.ceil((gl.y + gl.h) * S) + pad - y0;
    const r = atlas.alloc(w, h), g = atlas.ctx(r);
    g.save();
    g.beginPath(); g.rect(r.x, r.y, w, h); g.clip();
    if (gl.clipBelow !== undefined) { g.beginPath(); g.rect(r.x, r.y, w, gl.clipBelow * S - y0); g.clip(); }
    g.font = gl.font.replace(/([\d.]+)px/, (m, v) => (v * S) + 'px');
    g.textRendering = 'geometricPrecision'; g.fontKerning = 'normal';
    g.fillStyle = U.css(gl.color, gl.alpha);
    g.textBaseline = 'alphabetic';
    g.fillText(gl.ch, r.x + gl.x * S - x0, r.y + baselineDev(gl, S) - y0);
    g.restore();
    return { ...r, ox: x0, oy: y0 };
  }

  // atlas of every part of the page, painted at device scale S
  async function build(model, S) {
    const atlas = packer();
    const sprites = [];
    let n = 0;
    for (const p of model.parts) {
      if (p.kind === 'box') {
        const [x, y, w, h] = snap(p.x, p.y, p.w, p.h, S);
        const st = p.style;
        const fx = x - Math.floor(x), fy = y - Math.floor(y);
        const flatFill = !st.images.length && !st.shadows.length && !st.borders.some(b => b.w > 0) && st.radius.every(r => parseFloat(r) === 0);
        if (flatFill && !p.hoverable) {
          p.rectDev = [x, y, w, h];
          sprites.push({ part: p, solid: st, x: 0, y: 0, w, h, ox: x, oy: y, page: -1 });
          continue;
        }
        // very smooth gradients are painted small and stretched
        const soft = p.el.classList.contains('blob') || (w > 2000 && !st.shadows.length && !st.borders.some(b => b.w > 0));
        const k = soft ? 0.25 : 1;
        let pad = shadowPad(p.style, S), hover = null;
        if (p.hoverable) {
          const hs = Measure.hoverStyle(p.el);
          hover = hs;
          const hp = shadowPad(hs.style, S);
          pad = pad.map((v, i) => Math.max(v, hp[i]) + 4);
        }
        const W = Math.ceil(w + fx) + pad[0] + pad[2], H = Math.ceil(h + fy) + pad[1] + pad[3];
        const paintState = style => {
          const tw = Math.ceil(W * k), th = Math.ceil(H * k);
          const r = atlas.alloc(tw, th), g = atlas.ctx(r);
          g.save(); g.beginPath(); g.rect(r.x, r.y, tw, th); g.clip();
          g.translate(r.x, r.y); g.globalAlpha = p.opacity; g.scale(tw / W, th / H);
          box(g, style, pad[0] + fx, pad[1] + fy, w, h, S);
          g.restore();
          return k === 1 ? { ...r, ox: x - fx - pad[0], oy: y - fy - pad[1] }
            : { page: r.page, x: r.x + 0.5, y: r.y + 0.5, w: tw - 1, h: th - 1, dw: W, dh: H, ox: x - fx - pad[0], oy: y - fy - pad[1] };
        };
        const base = paintState(p.style);
        p.rectDev = [x, y, w, h];
        sprites.push({ part: p, ...base, hover: hover ? paintState(hover.style) : null, hoverDy: hover ? Math.round(hover.dy * S) : 0 });
      } else if (p.kind === 'grid') {
        const [x, y, w, h] = snap(p.x, p.y, p.w, p.h, S);
        const gx = Math.floor(x), gy = Math.floor(y), gw = Math.ceil(x + w) - gx, gh = Math.ceil(y + h) - gy;
        const r = atlas.alloc(gw, gh), g = atlas.ctx(r);
        gridPaint(g, r.x, r.y, gw, gh, p.step, S);
        sprites.push({ part: p, ...r, ox: gx, oy: gy });
      } else if (p.kind === 'image') {
        const [x, y, w, h] = snap(p.x, p.y, p.w, p.h, S);
        const ix = Math.floor(x), iy = Math.floor(y), iw = Math.ceil(x + w) - ix, ih = Math.ceil(y + h) - iy;
        const r = atlas.alloc(iw, ih), g = atlas.ctx(r);
        g.save(); g.beginPath(); g.roundRect(r.x + x - ix, r.y + y - iy, w, h, p.radius * S); g.clip();
        g.imageSmoothingQuality = 'high';
        g.drawImage(p.source, r.x + x - ix, r.y + y - iy, w, h);
        g.restore();
        p.rectDev = [x, y, w, h];
        sprites.push({ part: p, ...r, ox: ix, oy: iy });
      } else if (p.kind === 'icon') {
        const [x, y, w, h] = snap(p.x, p.y, p.w, p.h, S);
        const pad = 4, ix = Math.floor(x), iy = Math.floor(y);
        const r = atlas.alloc(Math.ceil(w) + pad * 2 + 1, Math.ceil(h) + pad * 2 + 1), g = atlas.ctx(r);
        g.save(); g.translate(r.x, r.y); iconPaint(g, p, pad + x - ix, pad + y - iy, w, h); g.restore();
        p.rectDev = [x, y, w, h];
        sprites.push({ part: p, ...r, ox: ix - pad, oy: iy - pad });
      }
      if (++n % 40 === 0) await U.yieldFrame();
    }
    const glyphSprites = [];
    for (const gl of model.glyphs) {
      glyphSprites.push(glyphSprite(atlas, gl, S));
      if (++n % 300 === 0) await U.yieldFrame();
    }
    // the arrow pointer
    const pw = Math.ceil(26 * S) + 8, ph = Math.ceil(34 * S) + 8;
    const pr = atlas.alloc(pw, ph), pg = atlas.ctx(pr);
    pg.save(); pg.translate(pr.x + 4, pr.y + 4); pg.scale(S, S);
    const arrow = new Path2D('M2 2v25.2l6.1-5.9 3.9 9.1 5.1-2.2-3.9-8.9h8.6z');
    pg.fillStyle = '#ffffff'; pg.fill(arrow); pg.lineWidth = 1.8; pg.lineJoin = 'round'; pg.strokeStyle = '#111111'; pg.stroke(arrow);
    pg.restore();
    const pointer = { ...pr, ox: -4, oy: -4 };
    return { atlas, sprites, glyphSprites, pointer, S };
  }

  /* ---------- glyph shapes ---------- */

  // exact Euclidean distance transform (Felzenszwalb & Huttenlocher)
  function edt1d(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function edt(grid, w, h) {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
  }

  const EM = 128, PADEM = 20;
  function rasterise(ch, font, adv) {
    const f = font.replace(/([\d.]+)px/, EM + 'px');
    const c = document.createElement('canvas');
    const g0 = c.getContext('2d'); g0.font = f;
    const m = g0.measureText(ch);
    const left = Math.ceil(m.actualBoundingBoxLeft), right = Math.ceil(m.actualBoundingBoxRight);
    const asc = Math.ceil(m.actualBoundingBoxAscent), desc = Math.ceil(m.actualBoundingBoxDescent);
    const w = Math.max(4, left + right) + PADEM * 2, h = Math.max(4, asc + desc) + PADEM * 2;
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = f; g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
    const ox = PADEM + left, oy = PADEM + asc;
    g.fillText(ch, ox, oy);
    const data = g.getImageData(0, 0, w, h).data;
    const a = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = data[i * 4 + 3] / 255;
    return { a, w, h, ox, oy };
  }

  // marching squares on the alpha field, giving closed outlines with sub-pixel precision
  function contours(a, w, h) {
    const val = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : a[y * w + x];
    const segs = new Map();
    const key = (x, y, dir) => ((y + 1) * (w + 2) + (x + 1)) * 2 + dir;
    const pt = new Map();
    const edgePoint = (x, y, dir) => {
      const k = key(x, y, dir);
      if (!pt.has(k)) {
        const v0 = val(x, y), v1 = dir === 0 ? val(x + 1, y) : val(x, y + 1);
        const t = (0.5 - v0) / (v1 - v0);
        pt.set(k, dir === 0 ? [x + t, y] : [x, y + t]);
      }
      return k;
    };
    const add = (p, q) => segs.set(p, q);
    for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
      const tl = val(x, y) > .5, tr = val(x + 1, y) > .5, br = val(x + 1, y + 1) > .5, bl = val(x, y + 1) > .5;
      const code = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const T = () => edgePoint(x, y, 0), B = () => edgePoint(x, y + 1, 0), L = () => edgePoint(x, y, 1), R = () => edgePoint(x + 1, y, 1);
      // segments oriented with the inside on the left (screen coordinates)
      switch (code) {
        case 1: add(B(), L()); break; case 2: add(R(), B()); break; case 3: add(R(), L()); break;
        case 4: add(T(), R()); break; case 5: add(T(), L()); add(B(), R()); break; case 6: add(T(), B()); break;
        case 7: add(T(), L()); break; case 8: add(L(), T()); break; case 9: add(B(), T()); break;
        case 10: add(L(), B()); add(R(), T()); break; case 11: add(R(), T()); break; case 12: add(L(), R()); break;
        case 13: add(B(), R()); break; case 14: add(L(), B()); break;
      }
    }
    const loops = [];
    while (segs.size) {
      const [start] = segs.keys();
      let k = start; const loop = [];
      while (segs.has(k)) { loop.push(pt.get(k)); const nk = segs.get(k); segs.delete(k); k = nk; if (k === start) break; }
      if (loop.length > 5) loops.push(loop);
    }
    return loops;
  }

  function simplify(loop, eps) {
    const n = loop.length;
    let far = 0, best = 0;
    for (let i = 1; i < n; i++) { const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2; if (d > best) { best = d; far = i; } }
    const keep = new Uint8Array(n); keep[0] = 1; keep[far] = 1;
    const stack = [[0, far], [far, n]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const p = loop[a], q = loop[b % n];
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((loop[i][0] - p[0]) * dy - (loop[i][1] - p[1]) * dx) / L; if (d > md) { md = d; mi = i; } }
      if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    return loop.filter((_, i) => keep[i]);
  }
  const area = l => { let s = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  const inside = (p, l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { if ((l[i][1] > p[1]) !== (l[j][1] > p[1]) && p[0] < (l[j][0] - l[i][0]) * (p[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; } return c; };

  // bevelled extrusion of outlines (em units, y up, depth centred on z=0)
  function extrude(THREE, shapes, depth, bevel) {
    const pos = [], nor = [], idx = [];
    const push = (x, y, z, nx, ny, nz) => { pos.push(x, y, z); nor.push(nx, ny, nz); return pos.length / 3 - 1; };
    const hz = depth / 2;
    for (const sh of shapes) {
      const loops = [sh.outer, ...sh.holes];
      const insets = [];
      // caps are triangulated on the true outline; an inset can cross itself at a sharp notch
      for (const loop of loops) {
        const n = loop.length;
        const en = loop.map((p, i) => { const q = loop[(i + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [dy / L, -dx / L]; });
        const vn = loop.map((p, i) => {
          const a = en[(i + n - 1) % n], b = en[i];
          let x = a[0] + b[0], y = a[1] + b[1]; const L = Math.hypot(x, y) || 1; x /= L; y /= L;
          const cosHalf = Math.max(0.45, x * b[0] + y * b[1]);
          const smooth = a[0] * b[0] + a[1] * b[1] > 0.72;
          return { x, y, m: 1 / cosHalf, a, b, smooth };
        });
        const inset = loop.map((p, i) => [p[0] - vn[i].x * vn[i].m * bevel, p[1] - vn[i].y * vn[i].m * bevel]);
        insets.push(inset);
        // rings: front face rim, two bevel steps, side, back bevel
        const rings = [
          { off: 1, z: hz, nw: 0, nz: 1 },
          { off: 0.29, z: hz - bevel * 0.29, nw: 0.707, nz: 0.707 },
          { off: 0, z: hz - bevel, nw: 1, nz: 0 },
          { off: 0, z: -hz + bevel, nw: 1, nz: 0 },
          { off: 0.29, z: -hz + bevel * 0.29, nw: 0.707, nz: -0.707 },
          { off: 1, z: -hz, nw: 0, nz: -1 },
        ];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const corner = (k, other) => {
            const v = vn[k];
            const nrm = v.smooth ? [v.x, v.y] : other;
            return { p: loop[k], v, nrm };
          };
          const A = corner(i, en[i]), B = corner(j, en[i]);
          const base = pos.length / 3;
          for (const rg of rings) {
            for (const C of [A, B]) {
              const x = C.p[0] - C.v.x * C.v.m * bevel * rg.off, y = C.p[1] - C.v.y * C.v.m * bevel * rg.off;
              push(x, y, rg.z, C.nrm[0] * rg.nw, C.nrm[1] * rg.nw, rg.nz);
            }
          }
          for (let r = 0; r < rings.length - 1; r++) {
            const a0 = base + r * 2, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3;
            idx.push(a0, a1, b0, b0, a1, b1);
          }
        }
      }
      // front and back caps
      const outer = loops[0].map(p => new THREE.Vector2(p[0], p[1]));
      const holes = loops.slice(1).map(l => l.map(p => new THREE.Vector2(p[0], p[1])));
      const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
      const truth = outer.concat(...holes);
      const all = [].concat(...insets).map(p => new THREE.Vector2(p[0], p[1]));
      const f0 = pos.length / 3; all.forEach(v => push(v.x, v.y, hz, 0, 0, 1));
      const b0 = pos.length / 3; all.forEach(v => push(v.x, v.y, -hz, 0, 0, -1));
      for (const f of faces) {
        const [a, b, c] = f;
        const ccw = (truth[b].x - truth[a].x) * (truth[c].y - truth[a].y) - (truth[b].y - truth[a].y) * (truth[c].x - truth[a].x) > 0;
        if (ccw) { idx.push(f0 + a, f0 + b, f0 + c); idx.push(b0 + a, b0 + c, b0 + b); }
        else { idx.push(f0 + a, f0 + c, f0 + b); idx.push(b0 + a, b0 + b, b0 + c); }
      }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
  }

  // one shape per distinct (character, face): outlines, extruded solid, distance field, ink area
  async function glyphShapes(THREE, glyphs) {
    const keys = new Map();
    const list = [];
    for (const gl of glyphs) {
      const face = gl.font.replace(/([\d.]+)px/, '#px');
      const key = gl.ch + '|' + face + (gl.clipBelow !== undefined ? '|dot' : '');
      let k = keys.get(key);
      if (k === undefined) { k = list.length; keys.set(key, k); list.push({ ch: gl.ch, font: gl.font, dot: gl.clipBelow !== undefined, clipEm: gl.clipBelow !== undefined ? (gl.clipBelow - gl.baseline) / gl.size : 0 }); }
      gl.shape = k;
    }
    const SDFW = 2048, SDFH = 2048;
    const sdf = new Uint8Array(SDFW * SDFH);
    let sx = 0, sy = 0, rowH = 0, n = 0;
    for (const s of list) {
      const r = rasterise(s.ch, s.font);
      if (s.dot) for (let y = Math.max(0, Math.round(r.oy + s.clipEm * EM)); y < r.h; y++) for (let x = 0; x < r.w; x++) r.a[y * r.w + x] = 0;
      // ink area in em^2, centroid
      let ink = 0, cx = 0, cy = 0;
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const v = r.a[y * r.w + x]; ink += v; cx += v * x; cy += v * y; }
      s.ink = ink / (EM * EM);
      s.cx = ink ? (cx / ink - r.ox) / EM : 0.25;
      s.cy = ink ? -(cy / ink - r.oy) / EM : 0.35;
      // outlines
      const loops = contours(r.a, r.w, r.h).map(l => simplify(l, 0.45)).filter(l => l.length >= 3 && Math.abs(area(l)) > 6)
        .map(l => l.map(p => [(p[0] - r.ox) / EM, -(p[1] - r.oy) / EM]));
      const sorted = loops.map(l => ({ l, a: Math.abs(area(l)), depth: 0 })).sort((p, q) => q.a - p.a);
      for (let i = 0; i < sorted.length; i++) for (let j = 0; j < i; j++) if (inside(sorted[i].l[0], sorted[j].l)) sorted[i].depth++;
      const shapes = [];
      for (const c of sorted) if (c.depth % 2 === 0) { const l = area(c.l) > 0 ? c.l : c.l.slice().reverse(); shapes.push({ outer: l, holes: [], src: c }); }
      for (const c of sorted) if (c.depth % 2 === 1) {
        let host = null; for (const sh of shapes) if (inside(c.l[0], sh.src.l) && (!host || sh.src.a < host.src.a)) host = sh;
        if (host) host.holes.push(area(c.l) < 0 ? c.l : c.l.slice().reverse());
      }
      s.geo = extrude(THREE, shapes, 0.16, 0.014);
      s.bbox = { x0: (0 - r.ox) / EM, y0: -(r.h - r.oy) / EM, x1: (r.w - r.ox) / EM, y1: r.oy / EM };
      // distance field at half resolution
      const dw = Math.ceil(r.w / 2), dh = Math.ceil(r.h / 2);
      const outerD = new Float64Array(r.w * r.h), innerD = new Float64Array(r.w * r.h);
      for (let i = 0; i < r.w * r.h; i++) { const on = r.a[i] > 0.5; outerD[i] = on ? 0 : 1e12; innerD[i] = on ? 1e12 : 0; }
      edt(outerD, r.w, r.h); edt(innerD, r.w, r.h);
      if (sx + dw + 1 > SDFW) { sx = 0; sy += rowH + 1; rowH = 0; }
      for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
        const i = Math.min(r.h - 1, y * 2) * r.w + Math.min(r.w - 1, x * 2);
        const d = Math.sqrt(outerD[i]) - Math.sqrt(innerD[i]);
        sdf[(sy + y) * SDFW + sx + x] = U.clamp(128 - d * (127 / PADEM), 0, 255);
      }
      s.uv = [sx / SDFW, sy / SDFH, dw / SDFW, dh / SDFH];
      sx += dw + 1; rowH = Math.max(rowH, dh);
      if (++n % 12 === 0) await U.yieldFrame();
    }
    return { list, sdf, SDFW, SDFH, EM, PADEM };
  }

  return { build, glyphShapes, box, iconPaint, gradient, extrude, contours, simplify };
})();
