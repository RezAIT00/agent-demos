// Procedural textures: screentone, hatching, paper, gouache, wood grain. All made here.
'use strict';

function toneTile(spacing, radius, color) {
  return cached(`tone:${spacing}:${radius}:${color}`, () => {
    const s = spacing * 8, c = mkCanvas(s, s), g = c.getContext('2d');
    g.fillStyle = color;
    for (let y = 0; y <= 8; y++) {
      for (let x = 0; x <= 8; x++) {
        const off = (y & 1) ? spacing / 2 : 0;
        g.beginPath();
        g.arc(x * spacing + off, y * spacing, radius, 0, TAU);
        g.fill();
        if (x === 8) { g.beginPath(); g.arc(off - spacing, y * spacing, radius, 0, TAU); g.fill(); }
      }
    }
    return c;
  });
}
// Screentone fill style. density 0..1 = dot coverage.
function tone(g, density, spacing = 9, angle = 18, color = '#0b0a0a') {
  const d = clamp(density, 0.02, 0.85);
  const r = Math.round(Math.sqrt((d * spacing * spacing) / Math.PI) * 10) / 10;
  const p = g.createPattern(toneTile(spacing, r, color), 'repeat');
  p.setTransform(new DOMMatrix().rotate(angle));
  return p;
}
// Pen hatching over a box; call inside a clip.
function hatch(g, box, angle, spacing, width, color, seed = 1, jitter = 0.35, alpha = 1) {
  const [x, y, w, h] = box;
  const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2 + spacing;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineCap = 'round';
  let i = 0;
  for (let o = -R; o <= R; o += spacing, i++) {
    const j = (hash2(i, seed) - 0.5) * spacing * jitter;
    const ox = cx - dy * (o + j), oy = cy + dx * (o + j);
    const a = -R * (0.75 + 0.25 * hash2(i, seed + 3)), b = R * (0.75 + 0.25 * hash2(i, seed + 4));
    g.lineWidth = width * (0.6 + 0.8 * hash2(i, seed + 9));
    g.beginPath();
    g.moveTo(ox + dx * a, oy + dy * a);
    g.quadraticCurveTo(ox + dy * j, oy - dx * j, ox + dx * b, oy + dy * b);
    g.stroke();
  }
  g.restore();
}
function paperTex() {
  return cached('paper', () => {
    const N = 768, c = mkCanvas(N, N), g = c.getContext('2d');
    const im = g.createImageData(N, N), d = im.data;
    const r = RNG(99);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        // periodic noise so the tile repeats seamlessly
        const a = (x / N) * TAU, b = (y / N) * TAU;
        const n = vnoise2(Math.cos(a) * 30 + 40, Math.sin(a) * 30 + Math.cos(b) * 30, 3) * 0.5 +
          vnoise2(Math.sin(b) * 30 + 70, Math.cos(a) * 18 + Math.sin(a) * 11, 8) * 0.5;
        const v = 240 + n * 14 + (r() - 0.5) * 22;
        const i = (y * N + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = clamp(v, 0, 255);
        d[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    // fibres
    for (let i = 0; i < 900; i++) {
      const x = r() * N, y = r() * N, a = r() * TAU, l = 4 + r() * 18;
      g.strokeStyle = r() < 0.5 ? 'rgba(120,105,85,0.16)' : 'rgba(255,255,255,0.5)';
      g.lineWidth = 0.6 + r() * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    return c;
  });
}
function woodTex() {
  return cached('wood', () => {
    const N = 1024, c = mkCanvas(N, N), g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, N, N);
    const r = RNG(7);
    // long grain lines that follow a slowly bending field, with two knots
    const knots = [[260, 300, 60], [780, 760, 44]];
    const bend = (x, y) => {
      let v = y + Math.sin((x / N) * TAU) * 14 + Math.sin((x / N) * TAU * 3 + y * 0.012) * 5;
      for (const [kx, ky, kr] of knots) {
        const dx = (x - kx) / (kr * 2.6), dy = (y - ky) / kr;
        v += Math.exp(-(dx * dx + dy * dy)) * kr * (y > ky ? 1 : -1);
      }
      return v;
    };
    for (let y0 = -20; y0 < N + 20; y0 += 5 + r() * 9) {
      g.strokeStyle = `rgba(92,62,36,${0.06 + r() * 0.2})`;
      g.lineWidth = 0.7 + r() * 2.2;
      g.beginPath();
      for (let x = 0; x <= N; x += 8) {
        const y = bend(x, y0);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 5000; i++) {
      const x = r() * N, y = r() * N;
      g.fillStyle = `rgba(80,55,30,${r() * 0.12})`;
      g.fillRect(x, bend(x, y), 2 + r() * 10, 1);
    }
    return c;
  });
}
function gouacheTex() {
  return cached('gouache', () => {
    const N = 1024, c = mkCanvas(N, N), g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, N, N);
    const r = RNG(21);
    for (let i = 0; i < 5200; i++) {
      const x = r() * N, y = r() * N, a = -0.5 + r() * 0.5, l = 10 + r() * 46, w = 3 + r() * 11;
      const v = r() < 0.5 ? 255 : 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.025 + r() * 0.045})`;
      g.lineWidth = w;
      g.lineCap = 'round';
      for (let ox = -N; ox <= N; ox += N) {
        for (let oy = -N; oy <= N; oy += N) {
          if (x + ox < -60 || x + ox > N + 60 || y + oy < -60 || y + oy > N + 60) continue;
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
          g.stroke();
        }
      }
    }
    return c;
  });
}
// Overlay a repeating texture over the whole canvas.
function overlayTex(g, tex, mode, alpha, ox = 0, oy = 0, scale = 1) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = mode;
  g.globalAlpha = alpha;
  const p = g.createPattern(tex, 'repeat');
  p.setTransform(new DOMMatrix().translate(ox, oy).scale(scale));
  g.fillStyle = p;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}
