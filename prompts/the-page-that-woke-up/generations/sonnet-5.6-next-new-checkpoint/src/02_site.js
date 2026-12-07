/* the website itself: product screenshot, navigation, billing toggle, accordion, form, cookies, scrollbar */
const Site = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
  // the pristine document, kept before any script touches it: the page reading itself
  const pristine = '<!doctype html>\n' + document.documentElement.outerHTML;

  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function avatar(g, x, y, r, stops) {
    const gr = g.createLinearGradient(x - r, y - r, x + r, y + r);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const AV = [['#ffb938', '#ff7a59', '#f45ba0'], ['#38bdf8', '#5457e5', '#1b1650'], ['#a7f3d0', '#10b9a6', '#0f766e'], ['#f9a8d4', '#8b5cf6', '#3b2a8f'], ['#fde68a', '#ffb938', '#ea580c']];

  // the product screenshot, drawn entirely in code at 1.5x
  function drawShot() {
    const cv = $('#shot'), g = cv.getContext('2d');
    g.setTransform(1.5, 0, 0, 1.5, 0, 0);
    const W = 1160, H = 660;
    const txt = (s, x, y, size, color, weight = 400, align = 'left') => {
      g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
    };
    const box = (x, y, w, h, r, fill, stroke) => { rr(g, x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); } };
    g.clearRect(0, 0, W, H);
    box(0, 0, W, H, 0, '#fbfbfe');
    // window bar
    box(0, 0, W, 44, 0, '#f4f4fa'); box(0, 43, W, 1, 0, '#e7e7f1');
    ['#ff8f80', '#ffcb66', '#63d3a6'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(22 + i * 19, 22, 5.5, 0, 7); g.fill(); });
    box(440, 10, 280, 24, 7, '#ffffff', '#e5e5ef'); txt('app.quillmere.example', 580, 22.5, 11.5, '#8a8ca8', 400, 'center');
    avatar(g, W - 28, 22, 11, AV[3]); avatar(g, W - 46, 22, 11, AV[1]); avatar(g, W - 64, 22, 11, AV[0]);
    // sidebar
    box(0, 44, 214, H - 44, 0, '#201b4d');
    box(16, 60, 30, 30, 9, '#7c6cf6'); g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { g.save(); g.translate(31, 75); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(5, -5, 0, -1); g.quadraticCurveTo(-5, -5, 0, -10); g.fill(); g.restore(); }
    txt('Studio North', 56, 70, 13.5, '#ffffff', 600); txt('12 members', 56, 85, 11, '#9d99c9');
    const nav = ['Home', 'Plans', 'Documents', 'Chat', 'Timeline', 'Reports'];
    nav.forEach((n, i) => {
      const y = 126 + i * 34;
      if (i === 1) box(10, y - 15, 194, 30, 8, 'rgba(255,255,255,.12)');
      const cols = ['#ff7a59', '#ffb938', '#38bdf8', '#10b9a6', '#f45ba0', '#a78bfa'];
      box(24, y - 6, 12, 12, 3.5, cols[i]);
      txt(n, 46, y + .5, 13, i === 1 ? '#ffffff' : '#bcb8e4', i === 1 ? 600 : 400);
      if (i === 3) { box(172, y - 9, 22, 18, 9, '#f45ba0'); txt('3', 183, y + .5, 10.5, '#fff', 600, 'center'); }
    });
    txt('PROJECTS', 24, 352, 10.5, '#7e79b0', 600);
    [['Spring launch', '#ff7a59'], ['Website refresh', '#38bdf8'], ['Research notes', '#10b9a6'], ['Team handbook', '#ffb938']].forEach((p, i) => {
      g.fillStyle = p[1]; g.beginPath(); g.arc(30, 378 + i * 30, 4.5, 0, 7); g.fill(); txt(p[0], 46, 379 + i * 30, 12.5, '#cfccf0');
    });
    box(16, 540, 182, 98, 12, 'rgba(255,255,255,.07)');
    txt('Weekly focus', 30, 562, 12, '#ffffff', 600); txt('7 of 9 goals on track', 30, 581, 11, '#a8a4d6');
    box(30, 598, 154, 7, 3.5, 'rgba(255,255,255,.14)');
    { const gr = g.createLinearGradient(30, 0, 150, 0); gr.addColorStop(0, '#10b9a6'); gr.addColorStop(1, '#38bdf8'); box(30, 598, 120, 7, 3.5, gr); }
    avatar(g, 38, 622, 8, AV[2]); avatar(g, 50, 622, 8, AV[4]); avatar(g, 62, 622, 8, AV[0]);
    // header
    txt('Spring launch', 240, 76, 21, '#17182f', 700);
    box(392, 65, 70, 22, 11, '#e3f7f3'); txt('On track', 427, 76.5, 11, '#0b7f72', 600, 'center');
    ['Board', 'Timeline', 'Documents', 'Activity'].forEach((t, i) => {
      const x = [240, 300, 372, 460][i]; txt(t, x, 112, 12.5, i === 0 ? '#4b45d9' : '#7d7f9b', i === 0 ? 600 : 400);
      if (i === 0) box(x - 1, 125, 36, 2.5, 1, '#5457e5');
    });
    box(214, 127, 674, 1, 0, '#e9e9f3');
    box(772, 62, 96, 28, 8, '#5457e5'); txt('+ New task', 820, 76.5, 12, '#fff', 600, 'center');
    // board
    const cols = [
      ['To do', '#ffb938', [['Draft the announcement', 'Writing', '#fff3d9', '#a86a00', 0, .0], ['Collect partner quotes', 'Research', '#e6f5fe', '#0a77ad', 1, .2], ['Plan the demo day', 'Events', '#fdeaf4', '#c02a70', 3, .0]]],
      ['In progress', '#5457e5', [['Landing page copy', 'Writing', '#fff3d9', '#a86a00', 2, .65], ['Pricing questions', 'Product', '#eeeefe', '#4b45d9', 4, .4], ['Beta invitations', 'Growth', '#e4f8f4', '#0b7f72', 1, .8]]],
      ['Done', '#10b9a6', [['Kick-off notes', 'Planning', '#eeeefe', '#4b45d9', 0, 1], ['Brand colours', 'Design', '#fdeaf4', '#c02a70', 3, 1], ['Support handover', 'Support', '#e4f8f4', '#0b7f72', 2, 1]]]];
    cols.forEach((c, ci) => {
      const x = 232 + ci * 218;
      box(x, 140, 206, 496, 12, '#f1f1f9');
      g.fillStyle = c[1]; g.beginPath(); g.arc(x + 16, 159, 4.5, 0, 7); g.fill();
      txt(c[0], x + 28, 160, 12.5, '#2b2c4a', 650); txt(String(c[2].length + ci), x + 190, 160, 11.5, '#9a9cb6', 600, 'right');
      c[2].forEach((k, ki) => {
        const y = 178 + ki * 148;
        g.save(); g.shadowColor = 'rgba(30,28,80,.12)'; g.shadowBlur = 14; g.shadowOffsetY = 5; box(x + 8, y, 190, 138, 10, '#ffffff'); g.restore();
        box(x + 20, y + 13, 62, 19, 6, k[2]); txt(k[1], x + 51, y + 23, 10.5, k[3], 600, 'center');
        txt(k[0], x + 20, y + 50, 12.5, '#1d1e38', 600);
        // little cover art
        if ((ci + ki) % 3 === 0) {
          const gr = g.createLinearGradient(x + 20, y + 64, x + 186, y + 100);
          const pal = [['#ffd6c7', '#f9a8d4', '#c4b5fd'], ['#bfe6ff', '#c4b5fd', '#f9a8d4'], ['#c9f5e9', '#bfe6ff', '#fde68a']][ci];
          gr.addColorStop(0, pal[0]); gr.addColorStop(.5, pal[1]); gr.addColorStop(1, pal[2]);
          box(x + 20, y + 62, 166, 38, 7, gr);
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath();
          for (let i = 0; i <= 30; i++) { const px = x + 20 + i * 166 / 30, py = y + 84 + Math.sin(i * .55 + ci * 2 + ki) * 8; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
        } else {
          [160, 138, 96].forEach((w, i) => box(x + 20, y + 66 + i * 12, w - (ki * 14 + i * 4) % 40, 5, 2.5, '#e8e9f3'));
        }
        avatar(g, x + 30, y + 118, 9.5, AV[k[4]]); avatar(g, x + 44, y + 118, 9.5, AV[(k[4] + 2) % 5]);
        box(x + 108, y + 115, 48, 6, 3, '#ecedf5'); if (k[5] > 0) box(x + 108, y + 115, 48 * k[5], 6, 3, k[5] === 1 ? '#10b9a6' : '#6d6af0');
        txt(Math.round(k[5] * 100) + '%', x + 186, y + 118.5, 9.5, '#9a9cb6', 600, 'right');
      });
    });
    // right panel
    box(888, 44, 272, H - 44, 0, '#ffffff'); box(888, 44, 1, H - 44, 0, '#e9e9f3');
    txt('This week', 910, 76, 14, '#17182f', 650);
    const bars = [34, 52, 46, 70, 63, 28, 18];
    bars.forEach((b, i) => {
      const x = 912 + i * 33; box(x, 96, 20, 82, 6, '#f3f3fb');
      const gr = g.createLinearGradient(0, 178 - b, 0, 178); gr.addColorStop(0, i === 3 ? '#f45ba0' : '#8b5cf6'); gr.addColorStop(1, i === 3 ? '#ff7a59' : '#38bdf8');
      box(x, 178 - b, 20, b, 6, gr); txt('MTWTFSS'[i], x + 10, 190, 9.5, '#9a9cb6', 600, 'center');
    });
    txt('Timeline', 910, 224, 14, '#17182f', 650);
    for (let i = 0; i <= 6; i++) box(912 + i * 38, 240, 1, 118, 0, '#eeeef6');
    [[0, 2.6, '#5457e5', 'Copy'], [1.2, 3.4, '#ff7a59', 'Design'], [2.8, 2.4, '#10b9a6', 'Build'], [4.1, 1.9, '#ffb938', 'Review'], [3.4, 2.2, '#38bdf8', 'Invite']].forEach((b, i) => {
      const x = 912 + b[0] * 38, y = 246 + i * 22; box(x, y, b[1] * 38, 15, 7.5, b[2]); txt(b[3], x + 8, y + 8, 9.5, '#fff', 600);
    });
    box(912 + 4.05 * 38, 238, 2, 122, 1, '#f45ba0'); g.fillStyle = '#f45ba0'; g.beginPath(); g.arc(913 + 4.05 * 38, 238, 4, 0, 7); g.fill();
    txt('Activity', 910, 390, 14, '#17182f', 650);
    [[0, 'Moved “Beta invitations”', '2 min ago'], [1, 'Commented on pricing', '18 min ago'], [3, 'Shared the launch doc', '1 hour ago'], [2, 'Closed support handover', '3 hours ago'], [4, 'Added two milestones', 'Yesterday']].forEach((a, i) => {
      const y = 418 + i * 45; avatar(g, 924, y + 4, 12, AV[a[0]]); txt(a[1], 946, y - 2, 11.5, '#2b2c4a', 500); txt(a[2], 946, y + 14, 10, '#9a9cb6');
    });
    // soft donut
    { const cx = 1112, cy = 76; g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = '#eeeef7'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.stroke(); g.strokeStyle = '#10b9a6'; g.beginPath(); g.arc(cx, cy, 14, -1.57, 3.1); g.stroke(); }
  }

  // page-drawn scrollbar, working with drag and click
  function scrollbar() {
    const bar = $('#sbar'), th = bar.firstElementChild;
    const update = () => {
      const doc = document.documentElement.scrollHeight, vh = innerHeight;
      const h = Math.max(48, (vh - 4) * vh / doc), y = 2 + (vh - 4 - h) * (scrollY / Math.max(1, doc - vh));
      th.style.height = h + 'px'; th.style.top = y + 'px';
    };
    let drag = null;
    bar.addEventListener('pointerdown', e => {
      const r = th.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) scrollTo({ top: (e.clientY / innerHeight) * document.documentElement.scrollHeight - innerHeight / 2, behavior: 'smooth' });
      else { drag = { y: e.clientY, s: scrollY }; bar.setPointerCapture(e.pointerId); }
    });
    bar.addEventListener('pointermove', e => { if (drag) scrollTo({ top: drag.s + (e.clientY - drag.y) * document.documentElement.scrollHeight / innerHeight, behavior: 'instant' }); });
    bar.addEventListener('pointerup', () => drag = null);
    addEventListener('scroll', update, { passive: true }); addEventListener('resize', update);
    update();
    return update;
  }

  // measuring must see the banner even after the visitor has dismissed it
  function withCookie(fn) {
    const c = $('#cookie'), was = c.hidden;
    c.hidden = false;
    try { return fn(); } finally { c.hidden = was; }
  }

  let updateScrollbar = () => {};
  function init() {
    drawShot();
    updateScrollbar = scrollbar();
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href').slice(1), el = id === 'top' ? document.body : document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      const y = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - 76;
      scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }));
    const sw = $('#billing');
    sw.addEventListener('click', () => {
      const yearly = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(yearly));
      $('#lbl-y').classList.toggle('on', yearly); $('#lbl-m').classList.toggle('on', !yearly);
      $$('.price b').forEach(b => b.textContent = yearly ? b.dataset.year : b.dataset.month);
    });
    $$('.faq-q').forEach(q => q.addEventListener('click', () => {
      const open = q.getAttribute('aria-expanded') !== 'true';
      q.setAttribute('aria-expanded', String(open));
      document.getElementById(q.getAttribute('aria-controls')).classList.toggle('open', open);
      updateScrollbar();
    }));
    $('#news-form').addEventListener('submit', e => {
      e.preventDefault();
      const input = $('#email'), msg = $('#form-msg');
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
      input.setAttribute('aria-invalid', String(!ok));
      msg.classList.toggle('ok', ok);
      msg.textContent = ok ? 'Thanks. Please check your inbox to confirm.' : 'Please enter a valid email address.';
      if (ok) input.value = '';
    });
    const hide = () => { $('#cookie').hidden = true; };
    $('#cookie-accept').addEventListener('click', hide);
    $('#cookie-settings').addEventListener('click', hide);
    placeDot();
  }

  // the dot of the "i": cut from the system font's own glyph and lifted a few pixels off its stem
  const dot = { lift: 14, dx: 1 };
  function dotMetrics(cs) {
    const size = parseFloat(cs.fontSize), S = 4;
    const cv = document.createElement('canvas'); cv.width = size * S * 1.2; cv.height = size * S * 1.6;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.font = `${cs.fontWeight} ${size * S}px ${cs.fontFamily}`;
    const m = g.measureText('i');
    g.textBaseline = 'alphabetic'; g.fillText('i', 4 * S, size * S * 1.15);
    const data = g.getImageData(0, 0, cv.width, cv.height).data, rows = [];
    for (let y = 0; y < cv.height; y++) {
      let lo = 1e9, hi = -1; for (let x = 0; x < cv.width; x++) if (data[(y * cv.width + x) * 4 + 3] > 40) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      rows.push(hi < 0 ? null : [lo, hi]);
    }
    let a = rows.findIndex(r => r), b = a; while (rows[b]) b++;
    let c = b; while (c < rows.length && !rows[c]) c++;
    const xs = rows.slice(a, b), lo = Math.min(...xs.map(r => r[0])), hi = Math.max(...xs.map(r => r[1]));
    const base = size * S * 1.15;
    return { top: (a - base) / S, bottom: (b - base) / S, cut: ((b + c) / 2 - base) / S, left: lo / S - 4, right: (hi + 1) / S - 4, ascent: m.fontBoundingBoxAscent / S, descent: m.fontBoundingBoxDescent / S };
  }
  function placeDot() {
    const el = $('.ii-dot'), stem = $('.ii-stem'), sh = $('.ii-shadow'), wrap = $('.ii');
    if (!el) return;
    const cs = getComputedStyle(el), m = dotMetrics(cs);
    const range = document.createRange(); range.selectNodeContents(stem);
    const r = range.getClientRects()[0], w = wrap.getBoundingClientRect();
    const baseline = r.top - w.top + (r.height - (m.ascent + m.descent)) / 2 + m.ascent;
    const er = document.createRange(); er.selectNodeContents(el);
    const eh = er.getClientRects()[0];
    // clip the lifted copy to just its dot
    const cutY = baseline + m.cut;
    el.style.clipPath = `inset(0px 0px ${el.getBoundingClientRect().height - cutY}px 0px)`;
    el.style.transform = `translate(${dot.dx}px,${-dot.lift}px)`;
    const dcx = r.left - w.left + (m.left + m.right) / 2, dcy = baseline + (m.top + m.bottom) / 2;
    sh.style.left = (dcx - 9 + 2.5) + 'px'; sh.style.top = (dcy - 5 + 3) + 'px';
    dot.metrics = m; dot.cutFromBaseline = m.cut; dot.size = (m.right - m.left);
  }

  return { init, withCookie, $, $$, pristine, dot, placeDot, drawShot, get updateScrollbar() { return updateScrollbar; } };
})();
