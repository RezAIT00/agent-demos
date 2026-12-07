// ============================================================================
// Printed things, drawn in code: the paper label, the record sleeve and the
// citizens' invented script.
// ============================================================================
const Art = (() => {
  const SERIF = '"Georgia", "Times New Roman", serif';
  const SANS = '"Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif';

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  const texture = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };

  const grain = (ctx, w, h, seed, amount, n) => {
    const r = U.rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, a = r() * Math.PI, l = 2 + r() * 11;
      ctx.strokeStyle = r() < 0.5 ? `rgba(255,246,224,${amount * r()})` : `rgba(40,20,10,${amount * r()})`;
      ctx.lineWidth = 0.6 + r();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
  };

  const arcText = (ctx, text, cx, cy, radius, centreAngle, inward) => {
    const widths = [...text].map((ch) => ctx.measureText(ch).width + 1.5);
    const total = widths.reduce((a, b) => a + b, 0) / radius;
    let a = centreAngle - (inward ? -total : total) / 2;
    [...text].forEach((ch, i) => {
      const half = widths[i] / 2 / radius;
      a += inward ? -half : half;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + (inward ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      a += inward ? -half : half;
    });
  };

  // 4 inch paper label
  function label() {
    const S = 2048, [c, g] = canvas(S, S), m = S / 2;
    g.fillStyle = '#7e2a1c'; g.fillRect(0, 0, S, S);
    const grd = g.createRadialGradient(m, m, 60, m, m, m);
    grd.addColorStop(0, '#9a3a24'); grd.addColorStop(0.72, '#842c1c'); grd.addColorStop(1, '#611d14');
    g.fillStyle = grd; g.beginPath(); g.arc(m, m, m, 0, 7); g.fill();
    g.strokeStyle = '#d9b573'; g.fillStyle = '#e8cd92';
    for (const [rr, w] of [[0.955, 7], [0.93, 2], [0.60, 2], [0.12, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(m, m, m * rr, 0, 7); g.stroke(); }
    // a lamp rising over three ridges: the maker's mark
    g.save(); g.translate(m, m * 0.50);
    g.beginPath(); g.arc(0, 0, 84, Math.PI, 0); g.fill();
    for (let i = -6; i <= 6; i++) { const a = -Math.PI / 2 + i * 0.23; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); g.lineTo(Math.cos(a) * (i % 2 ? 128 : 150), Math.sin(a) * (i % 2 ? 128 : 150)); g.stroke(); }
    for (let k = 0; k < 3; k++) { g.lineWidth = 9 - k * 2; g.beginPath(); for (let x = -190 + k * 26; x <= 190 - k * 26; x += 6) { const y = 22 + k * 24 + 9 * Math.sin(x * 0.055 + k * 2); x === -190 + k * 26 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 74px ${SERIF}`;
    arcText(g, 'MERIDIAN LANTERN RECORDS', m, m, m * 0.845, -Math.PI / 2, false);
    g.font = `400 40px ${SANS}`;
    arcText(g, 'HIGH FIDELITY  •  STEREOPHONIC  •  PRESSED FOR QUIET EVENINGS', m, m, m * 0.865, Math.PI / 2, true);
    g.font = `italic 700 118px ${SERIF}`; g.fillText('Lamp Over the Land', m, m * 1.27);
    g.font = `400 56px ${SERIF}`; g.fillText('THE WREN & HOLLIS QUINTET', m, m * 1.41);
    g.font = `400 40px ${SANS}`;
    g.fillText('1.  Lamp Over the Land   2:15      2.  Slow Rain, Warm Window   3:40', m, m * 1.52);
    g.font = `700 62px ${SANS}`;
    g.fillText('33⅓', m * 0.40, m * 1.0); g.fillText('SIDE A', m * 1.60, m * 1.0);
    g.font = `400 36px ${SANS}`;
    g.fillText('R.P.M.', m * 0.40, m * 1.07); g.fillText('ML 1958-A', m * 1.60, m * 1.07);
    grain(g, S, S, 31, 0.2, 26000);
    // ring wear
    g.strokeStyle = 'rgba(255,226,190,0.10)'; g.lineWidth = 22; g.beginPath(); g.arc(m, m, m * 0.70, 0, 7); g.stroke();
    return texture(c);
  }

  // 12 inch sleeve: a canyon city seen as a woodcut under a huge lamp
  function sleeve() {
    const S = 2048, [c, g] = canvas(S, S);
    const sky = g.createLinearGradient(0, 0, 0, S);
    sky.addColorStop(0, '#14202e'); sky.addColorStop(0.55, '#23384a'); sky.addColorStop(1, '#0d141d');
    g.fillStyle = sky; g.fillRect(0, 0, S, S);
    const lamp = g.createRadialGradient(S * 0.68, S * 0.47, 20, S * 0.68, S * 0.47, S * 0.42);
    lamp.addColorStop(0, '#ffe0a0'); lamp.addColorStop(0.18, '#f5a94a'); lamp.addColorStop(0.2, 'rgba(240,150,60,0.55)'); lamp.addColorStop(1, 'rgba(240,150,60,0)');
    g.fillStyle = lamp; g.fillRect(0, 0, S, S);
    // concentric ridges receding: the grooves as hills
    const r = U.rng(5);
    for (let k = 0; k < 11; k++) {
      const y0 = S * (0.52 + k * 0.045 + k * k * 0.0016), amp = 6 + k * 4;
      g.fillStyle = `rgb(${12 + (10 - k) * 4},${18 + (10 - k) * 5},${28 + (10 - k) * 7})`;
      g.beginPath(); g.moveTo(0, S);
      const ph = r() * 7, ph2 = r() * 7;
      for (let x = 0; x <= S; x += 8) g.lineTo(x, y0 + Math.sin(x * 0.004 + ph) * amp * 1.4 + Math.sin(x * 0.019 + ph2) * amp * 0.45 + Math.sin(x * 0.051) * amp * 0.16);
      g.lineTo(S, S); g.fill();
      for (let i = 0; i < 60 - k * 2; i++) {
        const x = r() * S, y = y0 + Math.sin(x * 0.004 + ph) * amp * 1.4 + Math.sin(x * 0.019 + ph2) * amp * 0.45;
        const w = 5 + k * 1.7, h = 5 + r() * (6 + k * 4);
        g.fillStyle = '#0a0f16'; g.fillRect(x, y - h, w, h);
        g.fillStyle = r() < 0.75 ? '#ffc766' : '#ff8d4d'; g.fillRect(x + w * 0.3, y - h * 0.65, w * 0.3, h * 0.28);
      }
    }
    g.fillStyle = '#f3e3c3'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `italic 700 172px ${SERIF}`;
    g.fillText('Lamp Over', 130, 330); g.fillText('the Land', 130, 505);
    g.font = `400 66px ${SANS}`; g.fillText('THE WREN & HOLLIS QUINTET', 138, 630);
    g.strokeStyle = '#e0a458'; g.lineWidth = 6; g.beginPath(); g.moveTo(138, 665); g.lineTo(1060, 665); g.stroke();
    g.textAlign = 'right'; g.font = `700 54px ${SANS}`; g.fillText('MERIDIAN LANTERN  •  STEREO', S - 120, 150);
    grain(g, S, S, 17, 0.14, 30000);
    g.strokeStyle = 'rgba(240,222,190,0.16)'; g.lineWidth = 30; g.beginPath(); g.arc(S / 2, S / 2, S * 0.40, 0, 7); g.stroke();
    return texture(c);
  }

  // ------------------------------------------------------ the citizens' script
  // Glyphs are built from the shapes a groove makes: hooks, waves, dots, vees.
  const glyph = (g, r, x, y, s) => {
    g.beginPath();
    const kind = (r() * 7) | 0;
    const P = (u, v) => [x + u * s, y + v * s];
    const mv = (u, v) => g.moveTo(...P(u, v)), ln = (u, v) => g.lineTo(...P(u, v));
    if (kind === 0) { mv(0.1, 0.1); ln(0.5, 0.85); ln(0.9, 0.1); }
    else if (kind === 1) { mv(0.1, 0.5); g.bezierCurveTo(...P(0.3, -0.1), ...P(0.6, 1.1), ...P(0.9, 0.45)); }
    else if (kind === 2) { g.arc(x + s * 0.5, y + s * 0.5, s * 0.33, r() * 6, r() * 6 + 4.2); }
    else if (kind === 3) { mv(0.2, 0.05); ln(0.2, 0.95); mv(0.2, 0.5); ln(0.85, 0.2); }
    else if (kind === 4) { mv(0.1, 0.25); ln(0.9, 0.25); mv(0.5, 0.25); g.quadraticCurveTo(...P(0.95, 0.65), ...P(0.4, 0.95)); }
    else if (kind === 5) { mv(0.15, 0.9); g.quadraticCurveTo(...P(0.5, -0.35), ...P(0.85, 0.9)); mv(0.3, 0.62); ln(0.7, 0.62); }
    else { mv(0.8, 0.1); ln(0.25, 0.4); ln(0.75, 0.65); ln(0.2, 0.92); }
    g.stroke();
    if (r() < 0.35) { g.beginPath(); g.arc(...P(r() * 0.8 + 0.1, r() < 0.5 ? -0.06 : 1.06), s * 0.07, 0, 7); g.fill(); }
  };

  // atlas of 8 x 8 signboards, glowing letters on dark lacquer
  function signAtlas() {
    const W = 1024, H = 1024, [c, g] = canvas(W, H);
    const r = U.rng(404);
    const boards = ['#2a0d0a', '#0b1c22', '#1c1405', '#150a1a', '#08170d'];
    const inks = ['#ffd58a', '#fff0cf', '#ff9d6b', '#bfe9d8'];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const x = i * 128, y = j * 128;
      g.fillStyle = boards[(r() * boards.length) | 0]; g.fillRect(x, y, 128, 128);
      const ink = inks[(r() * inks.length) | 0];
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 2.5; g.strokeRect(x + 7, y + 7, 114, 114);
      g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
      const vertical = i % 2 === 0;
      if (vertical) { for (let k = 0; k < 3; k++) glyph(g, r, x + 44, y + 16 + k * 35, 31); }
      else { for (let k = 0; k < 3; k++) glyph(g, r, x + 15 + k * 35, y + 24, 30); g.lineWidth = 4; for (let k = 0; k < 5; k++) glyph(g, r, x + 18 + k * 19, y + 80, 16); }
    }
    const t = texture(c);
    t.flipY = false;
    return t;
  }

  return { label, sleeve, signAtlas, glyph, texture, canvas, grain };
})();
