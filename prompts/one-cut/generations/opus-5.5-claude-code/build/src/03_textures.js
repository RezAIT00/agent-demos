// ============================================================================
// Procedural textures: sign atlas (Japanese lettering in system fonts), paper.
// ============================================================================
const JP_SANS = '"Yu Gothic UI","Yu Gothic","YuGothic","Meiryo","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","MS Gothic",sans-serif';
const JP_SERIF = '"Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif CJK JP","MS Mincho",serif';

// generic words only (no business names)
const WORDS_V = ['居酒屋', 'ラーメン', '営業中', '焼鳥', '餃子', '喫茶', 'スナック', '麻雀', '中華そば', '立ち飲み', '定食', 'おでん', 'カラオケ', '酒場', '焼肉', '珈琲', 'うどん', '串カツ', '寿司', '占い', '理容', '二階', '宿', '古本'];
const WORDS_H = ['居酒屋', 'ラーメン', '営業中', '酒', '焼鳥', '喫茶', '定食', '餃子', '立ち飲み', 'スナック', 'BAR', 'おでん'];

class Atlas {
  constructor(w, h) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.x = this.c.getContext('2d'); this.w = w; this.h = h; this.cx = 0; this.cy = 0; this.row = 0;
    this.x.fillStyle = '#000'; this.x.fillRect(0, 0, w, h);
  }
  alloc(w, h) {
    if (this.cx + w + 2 > this.w) { this.cx = 0; this.cy += this.row + 2; this.row = 0; }
    const r = { x: this.cx, y: this.cy, w, h };
    this.cx += w + 2; this.row = Math.max(this.row, h);
    if (this.cy + h > this.h) console.warn('atlas full');
    // uv rect, flipY texture -> v measured from bottom
    r.u0 = r.x / this.w; r.u1 = (r.x + w) / this.w; r.v1 = 1 - r.y / this.h; r.v0 = 1 - (r.y + h) / this.h;
    return r;
  }
}

function vertText(x, word, cx, top, size, font, gap = 1.04) {
  x.font = `900 ${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const chars = [...word];
  chars.forEach((ch, i) => {
    const small = /[ァィゥェォッャュョー]/.test(ch);
    if (ch === 'ー') { x.save(); x.translate(cx, top + (i + .5) * size * gap); x.rotate(Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); return; }
    x.fillText(ch, cx + (small ? size * .1 : 0), top + (i + .5) * size * gap);
  });
}
function fitVert(word, h, wmax) { const n = [...word].length; return Math.min(wmax * 0.78, h * 0.86 / (n * 1.04)); }

const SIGN_STYLES = [
  { bg: '#efe6cf', fg: '#141014', edge: '#c8281c' },      // warm white lightbox, black ink
  { bg: '#ffb81a', fg: '#1a1210', edge: '#1a1210' },      // sodium yellow-orange
  { bg: '#d8261c', fg: '#fff7e8', edge: '#fff7e8' },      // red
  { bg: '#1a2f8a', fg: '#ffffff', edge: '#7af0ff' },      // indigo blue
  { bg: '#0aa595', fg: '#04141a', edge: '#04141a' },      // teal
  { bg: '#ec1f86', fg: '#fff4fa', edge: '#fff4fa' },      // magenta
  { bg: '#ff6a12', fg: '#1a0a04', edge: '#1a0a04' },      // orange
];
const NEON_COLS = ['#ff2ea0', '#22f0e0', '#ff9a2a', '#7a6bff', '#ff3a3a', '#b4ff4a'];

function makeSignAtlas() {
  const A = new Atlas(4096, 4096), x = A.x;
  const R = rnd(4242);
  const signs = [];
  // --- vertical lightboxes
  for (let i = 0; i < 26; i++) {
    const word = WORDS_V[i % WORDS_V.length];
    const n = [...word].length;
    const w = 150, h = Math.round(Math.max(3, n + 1) * 135);
    const r = A.alloc(w, h);
    const neon = i % 4 === 1;
    const st = SIGN_STYLES[Math.floor(R() * SIGN_STYLES.length)];
    if (neon) {
      const col = NEON_COLS[i % NEON_COLS.length];
      x.fillStyle = '#0a0812'; x.fillRect(r.x, r.y, w, h);
      x.strokeStyle = col; x.lineWidth = 6; x.strokeRect(r.x + 10, r.y + 10, w - 20, h - 20);
      const fs = fitVert(word, h - 40, w);
      x.save(); x.lineJoin = 'round';
      x.font = `900 ${fs}px ${JP_SANS}`;
      x.strokeStyle = col; x.lineWidth = fs * 0.16; x.fillStyle = '#0a0812';
      [...word].forEach((ch, k) => {
        const cy = r.y + 20 + (k + .5) * fs * 1.04 + (h - 40 - n * fs * 1.04) / 2;
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.strokeText(ch, r.x + w / 2, cy);
      });
      x.strokeStyle = '#ffffff'; x.lineWidth = fs * 0.05;
      [...word].forEach((ch, k) => {
        const cy = r.y + 20 + (k + .5) * fs * 1.04 + (h - 40 - n * fs * 1.04) / 2;
        x.strokeText(ch, r.x + w / 2, cy);
      });
      x.restore();
      signs.push({ type: 'v', r, word, emissive: 1.6, neon: true, color: col, aspect: h / w });
    } else {
      x.fillStyle = st.bg; x.fillRect(r.x, r.y, w, h);
      x.strokeStyle = st.edge; x.lineWidth = 8; x.strokeRect(r.x + 9, r.y + 9, w - 18, h - 18);
      x.fillStyle = st.fg;
      const fs = fitVert(word, h - 50, w);
      vertText(x, word, r.x + w / 2, r.y + 25 + (h - 50 - n * fs * 1.04) / 2, fs, R() < .7 ? JP_SANS : JP_SERIF);
      // grime at the bottom
      const g = x.createLinearGradient(0, r.y + h * .6, 0, r.y + h);
      g.addColorStop(0, 'rgba(40,30,20,0)'); g.addColorStop(1, 'rgba(40,30,20,.35)');
      x.fillStyle = g; x.fillRect(r.x, r.y, w, h);
      signs.push({ type: 'v', r, word, emissive: 1.0, neon: false, color: st.bg, aspect: h / w });
    }
  }
  // --- horizontal boards
  for (let i = 0; i < 16; i++) {
    const word = WORDS_H[i % WORDS_H.length];
    const n = [...word].length;
    const h = 150, w = Math.round(Math.max(3, n + 1.2) * 140);
    const r = A.alloc(w, h);
    const st = SIGN_STYLES[Math.floor(R() * SIGN_STYLES.length)];
    const neon = i % 3 === 2;
    if (neon) {
      const col = NEON_COLS[(i + 2) % NEON_COLS.length];
      x.fillStyle = '#0a0812'; x.fillRect(r.x, r.y, w, h);
      x.font = `900 ${h * .62}px ${JP_SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineJoin = 'round'; x.strokeStyle = col; x.lineWidth = h * .1; x.strokeText(word, r.x + w / 2, r.y + h / 2);
      x.strokeStyle = '#fff'; x.lineWidth = h * .03; x.strokeText(word, r.x + w / 2, r.y + h / 2);
      signs.push({ type: 'h', r, word, emissive: 1.6, neon: true, color: col, aspect: w / h });
    } else {
      x.fillStyle = st.bg; x.fillRect(r.x, r.y, w, h);
      x.strokeStyle = st.edge; x.lineWidth = 7; x.strokeRect(r.x + 8, r.y + 8, w - 16, h - 16);
      x.fillStyle = st.fg; x.font = `900 ${h * .6}px ${R() < .6 ? JP_SANS : JP_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(word, r.x + w / 2, r.y + h / 2 + 4, w - 40);
      signs.push({ type: 'h', r, word, emissive: 0.9, neon: false, color: st.bg, aspect: w / h });
    }
  }
  // --- lanterns (akachochin): unwrapped cylinder
  const lanterns = [];
  ['酒', '焼鳥', '居酒屋', 'おでん'].forEach((word, i) => {
    const w = 512, h = 300, r = A.alloc(w, h);
    const g = x.createLinearGradient(r.x, 0, r.x + w, 0);
    g.addColorStop(0, '#7a0c08'); g.addColorStop(.5, '#ff3a1c'); g.addColorStop(1, '#7a0c08');
    x.fillStyle = g; x.fillRect(r.x, r.y, w, h);
    x.strokeStyle = 'rgba(60,0,0,.5)'; x.lineWidth = 3;
    for (let k = 1; k < 9; k++) { x.beginPath(); x.moveTo(r.x, r.y + h * k / 9); x.lineTo(r.x + w, r.y + h * k / 9); x.stroke(); }
    x.fillStyle = '#16080a';
    const n = [...word].length, fs = Math.min(110, h * .8 / n);
    vertText(x, word, r.x + w * .5, r.y + (h - n * fs * 1.04) / 2, fs, JP_SERIF);
    x.fillStyle = '#16080a'; x.fillRect(r.x, r.y, w, 18); x.fillRect(r.x, r.y + h - 18, w, 18);
    lanterns.push({ r, word });
  });
  // --- noren curtains
  const norens = [];
  ['ラーメン', '酒', 'めし', 'ゆ'].forEach((word, i) => {
    const w = 420, h = 300, r = A.alloc(w, h);
    const bg = ['#1b2a5a', '#7a1414', '#1b1b22', '#284a3a'][i];
    x.fillStyle = bg; x.fillRect(r.x, r.y, w, h);
    x.fillStyle = 'rgba(255,255,255,.08)';
    for (let k = 0; k < 40; k++) x.fillRect(r.x, r.y + k * 7.5, w, 1);
    x.fillStyle = '#f4efe2'; x.font = `900 ${h * .36}px ${JP_SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(word, r.x + w / 2, r.y + h * .52, w - 30);
    // slits between the panels
    x.fillStyle = '#000'; [1, 2].forEach(k => x.fillRect(r.x + w * k / 3 - 3, r.y + h * .18, 6, h));
    norens.push({ r, word });
  });
  // --- vending machine front
  const vend = (() => {
    const w = 360, h = 640, r = A.alloc(w, h);
    x.fillStyle = '#e8eef4'; x.fillRect(r.x, r.y, w, h);
    x.fillStyle = '#c42828'; x.fillRect(r.x, r.y, w, 60);
    x.fillStyle = '#fff'; x.font = `900 34px ${JP_SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('つめた〜い', r.x + w / 2, r.y + 32);
    const cols = ['#e83030', '#2a7ae8', '#f0c020', '#30b060', '#f07a20', '#7a40c0', '#202020', '#e8e8e8'];
    for (let row = 0; row < 4; row++) {
      x.fillStyle = '#c8dce8'; x.fillRect(r.x + 14, r.y + 80 + row * 110, w - 28, 96);
      for (let k = 0; k < 6; k++) {
        const cx = r.x + 34 + k * 52, cy = r.y + 90 + row * 110;
        x.fillStyle = cols[(row * 3 + k * 5) % cols.length]; x.fillRect(cx - 14, cy, 28, 62);
        x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(cx - 10, cy + 6, 5, 50);
        x.fillStyle = '#ff3030'; x.fillRect(cx - 10, cy + 72, 20, 8);
      }
    }
    x.fillStyle = '#222'; x.fillRect(r.x + 30, r.y + 540, w - 60, 70);
    x.fillStyle = '#555'; x.fillRect(r.x + w - 90, r.y + 470, 40, 50);
    return { r };
  })();
  // --- shutter tags (graffiti scribbles, generic, unreadable)
  const tags = [];
  for (let i = 0; i < 6; i++) {
    const w = 600, h = 260, r = A.alloc(w, h);
    x.fillStyle = '#000'; x.fillRect(r.x, r.y, w, h);
    const cols = ['#ff3aa0', '#30e8ff', '#ffe040', '#f4f4f4', '#ff6a20'];
    const c1 = cols[i % cols.length], c2 = cols[(i + 2) % cols.length];
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      x.strokeStyle = pass ? c1 : '#0a0a0a'; x.lineWidth = pass ? 13 : 24;
      const RR = rnd(900 + i);
      x.beginPath();
      let px = r.x + 50, py = r.y + h * .6;
      x.moveTo(px, py);
      for (let k = 0; k < 9; k++) {
        const nx = px + 40 + RR() * 30, ny = r.y + 50 + RR() * (h - 100);
        x.bezierCurveTo(px + RR() * 80, py - 90 * RR(), nx - 60 * RR(), ny + 80 * RR(), nx, ny);
        px = nx; py = ny;
      }
      x.stroke();
    }
    x.strokeStyle = c2; x.lineWidth = 4;
    x.beginPath(); x.moveTo(r.x + 40, r.y + h - 40); x.bezierCurveTo(r.x + 200, r.y + h - 10, r.x + 400, r.y + h - 70, r.x + w - 40, r.y + h - 30); x.stroke();
    tags.push({ r });
  }
  // --- small posters / plates
  const posters = [];
  for (let i = 0; i < 10; i++) {
    const w = 160, h = 220, r = A.alloc(w, h);
    const st = SIGN_STYLES[i % SIGN_STYLES.length];
    x.fillStyle = st.bg; x.fillRect(r.x, r.y, w, h);
    x.fillStyle = st.fg; x.font = `900 46px ${JP_SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(['募集', '貸', '注意', '禁煙', '駐輪禁止', '営業中', '準備中', '空室', '祭', '大盛'][i], r.x + w / 2, r.y + 60, w - 20);
    x.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 5; k++) x.fillRect(r.x + 20, r.y + 110 + k * 20, w - 40 - (k % 2) * 30, 8);
    posters.push({ r });
  }
  const tex = new THREE.CanvasTexture(A.c);
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  return { tex, signs, lanterns, norens, vend, tags, posters };
}

// tileable paper fibre + mottling texture
function makePaperTexture(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size), d = img.data;
  // periodic value noise
  const pnoise = (u, v, per, seed) => {
    const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    const su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
    const h = (a, b) => hashi(((a % per) + per) % per, ((b % per) + per) % per, seed);
    return lerp(lerp(h(iu, iv), h(iu + 1, iv), su), lerp(h(iu, iv + 1), h(iu + 1, iv + 1), su), sv);
  };
  for (let y = 0; y < size; y++) for (let xx = 0; xx < size; xx++) {
    const u = xx / size, v = y / size;
    let m = 0;
    m += pnoise(u * 8, v * 8, 8, 1) * .5 + pnoise(u * 32, v * 32, 32, 2) * .3 + pnoise(u * 128, v * 128, 128, 3) * .2;
    const grain = hashi(xx, y, 9);
    const val = 0.5 + (m - 0.5) * 0.8 + (grain - 0.5) * 0.18;
    const i = (y * size + xx) * 4;
    d[i] = d[i + 1] = d[i + 2] = clamp(val) * 255; d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // fibres: thin wandering curves, light and dark, drawn with wrap-around
  const R = rnd(77);
  x.lineCap = 'round';
  for (let k = 0; k < 2600; k++) {
    const px = R() * size, py = R() * size, len = 8 + Math.pow(R(), 2) * 70, a = R() * TAU;
    const light = R() < .55;
    x.strokeStyle = light ? `rgba(255,255,255,${.05 + R() * .16})` : `rgba(0,0,0,${.04 + R() * .12})`;
    x.lineWidth = .5 + R() * 1.1;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const sx = px + ox * size, sy = py + oy * size;
      if (sx + len < 0 || sx - len > size || sy + len < 0 || sy - len > size) continue;
      x.beginPath(); x.moveTo(sx, sy);
      const b = a + (R() - .5) * 1.2;
      x.quadraticCurveTo(sx + Math.cos(a) * len * .5, sy + Math.sin(a) * len * .5, sx + Math.cos(b) * len, sy + Math.sin(b) * len);
      x.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
