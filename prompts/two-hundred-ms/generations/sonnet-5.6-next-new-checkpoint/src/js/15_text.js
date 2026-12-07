// ------------------------------------------------------------------ captions, counter, labels
const FONT_STACK = 'system-ui, -apple-system, "Segoe UI Variable Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// Our own heart shape, centred on (x, y), `s` = width
function heartPath(ctx, x, y, s) {
  const k = s / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + k * 0.86);
  ctx.bezierCurveTo(x - k * 0.2, y + k * 0.68, x - k * 1.0, y + k * 0.2, x - k * 1.0, y - k * 0.32);
  ctx.bezierCurveTo(x - k * 1.0, y - k * 0.98, x - k * 0.22, y - k * 1.04, x, y - k * 0.46);
  ctx.bezierCurveTo(x + k * 0.22, y - k * 1.04, x + k * 1.0, y - k * 0.98, x + k * 1.0, y - k * 0.32);
  ctx.bezierCurveTo(x + k * 1.0, y + k * 0.2, x + k * 0.2, y + k * 0.68, x, y + k * 0.86);
  ctx.closePath();
}

const FINAL_LINE = () => `${TOTAL_MS.toFixed(3)} milliseconds. ${Math.round(ROUTE_KM).toLocaleString('en-US')} kilometres.`;

const LABELS = [
  { t: 3.35, d: 2.2, s: 'Bilbao · 21:30' },
  { t: 13.4, d: 2.2, s: 'Bilbao rooftops' },
  { t: 19.45, d: 1.7, s: 'Bay of Biscay coast' },
  { t: 25.0, d: 2.2, s: 'Continental slope · 2,400 m' },
  { t: 27.1, d: 1.7, s: 'Atlantic seabed · 4,700 m' },
  { t: 30.6, d: 2.2, s: 'Mid-Atlantic Ridge · 3,100 m' },
  { t: 34.25, d: 1.5, s: 'Virginia Beach' },
  { t: 36.35, d: 1.5, s: 'Northern Virginia' },
  { t: 46.3, d: 2.2, s: 'New York · 15:30' },
];

class TextOverlay {
  constructor(w, h) {
    this.W = w; this.H = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.premultiplyAlpha = true;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.key = '';
    this.hidden = false;
  }

  shadowed(draw, alpha) {
    const c = this.ctx, k = this.W / 1920;
    c.save();
    c.globalAlpha = alpha;
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22 * k; c.shadowOffsetY = 2 * k;
    draw();
    c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 5 * k; c.shadowOffsetY = 1 * k;
    draw();
    c.restore();
  }

  // digits are set in equal cells so the counter never jitters
  mono(text, right, y, size, weight) {
    const c = this.ctx;
    c.font = `${weight} ${size}px ${FONT_STACK}`;
    const cell = Math.max(...'0123456789'.split('').map((d) => c.measureText(d).width));
    let x = right;
    for (let i = text.length - 1; i >= 0; i--) {
      const ch = text[i];
      const isD = ch >= '0' && ch <= '9';
      const w = isD ? cell : c.measureText(ch).width;
      x -= w;
      c.textAlign = 'center';
      c.fillText(ch, x + w / 2, y);
    }
    return x;
  }

  state(t) {
    const ev = eventAt(Math.min(t, 60));
    const counter = ev.toFixed(3);
    const cap = t < 2.55 ? 1 : 1 - smooth(2.55, 2.98, t);
    const labels = LABELS.map((l) => ({ s: l.s, a: smooth(l.t, l.t + 0.35, t) * (1 - smooth(l.t + l.d - 0.4, l.t + l.d, t)) })).filter((l) => l.a > 0.002);
    const fin = smooth(58.0, 58.75, t);
    return { counter, cap, labels, fin };
  }

  draw(t) {
    const s = this.state(t);
    const key = this.hidden ? 'hidden' : JSON.stringify([s.counter, s.cap.toFixed(3), s.labels.map((l) => [l.s, l.a.toFixed(3)]), s.fin.toFixed(3)]);
    if (key === this.key) return;
    this.key = key;
    const c = this.ctx, W = this.W, H = this.H, k = W / 1920;
    c.clearRect(0, 0, W, H);
    if (this.hidden) { this.texture.needsUpdate = true; return; }
    c.fillStyle = '#ffffff';
    c.textBaseline = 'alphabetic';

    // counter, top right
    this.shadowed(() => {
      c.fillStyle = 'rgba(255,255,255,0.94)';
      const right = W - 66 * k;
      c.font = `500 ${30 * k}px ${FONT_STACK}`;
      c.textAlign = 'right';
      c.fillText('ms', right, 86 * k);
      const w = c.measureText('ms').width;
      this.mono(s.counter, right - w - 11 * k, 86 * k, 46 * k, 500);
    }, 1);

    // opening caption, upper third
    if (s.cap > 0.002) {
      this.shadowed(() => {
        const size = 88 * k;
        c.font = `650 ${size}px ${FONT_STACK}`;
        const text = 'What happens after you tap';
        const tw = c.measureText(text).width;
        const heart = size * 0.86, gap = size * 0.28;
        const x = (W - (tw + gap + heart)) / 2, y = 262 * k;
        c.textAlign = 'left';
        c.fillStyle = '#ffffff';
        c.fillText(text, x, y);
        heartPath(c, x + tw + gap + heart / 2, y - size * 0.34, heart);
        c.fillStyle = '#ff2d4d';
        c.fill();
      }, s.cap);
    }

    // location labels, lower left
    for (const l of s.labels) {
      this.shadowed(() => {
        c.font = `550 ${38 * k}px ${FONT_STACK}`;
        c.textAlign = 'left';
        c.fillStyle = '#ffffff';
        c.fillText(l.s, 72 * k, H - 70 * k);
      }, l.a);
    }

    if (s.fin > 0.002) {
      this.shadowed(() => {
        c.font = `450 ${52 * k}px ${FONT_STACK}`;
        c.textAlign = 'center';
        c.fillStyle = '#ffffff';
        c.fillText(FINAL_LINE(), W / 2, H - 78 * k);
      }, s.fin);
    }
    this.texture.needsUpdate = true;
  }
}
