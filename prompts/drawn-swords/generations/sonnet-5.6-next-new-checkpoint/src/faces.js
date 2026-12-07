// Faces drawn flat, then wrapped on the sculpted 3D head. One drawing hand per style.
// Canvas 1024x1024: eyes at x 512 +/- 160, y 540; nose tip about y 700; mouth y 795.

const FACE_EYE_Y = 546, FACE_EYE_DX = 190;

function eyeShape(who, style, cx, cy, side, open, o = {}) {
  // almond outline; side = -1 left of canvas, +1 right. Returns [upper pts, lower pts]
  const w = (who === 'A' ? 106 : 100) * (o.w || 1);
  const hu = (who === 'A' ? 88 : 54) * (o.h || 1) * open;
  const hl = (who === 'A' ? 46 : 29) * (o.h || 1) * Math.min(1, open * 1.3);
  const tilt = (o.tilt ?? (who === 'A' ? -0.04 : -0.1)) * side;
  const inner = [cx - side * w, cy + 8], outer = [cx + side * w * 1.04, cy - 6 + tilt * w];
  const up = bez(inner, [cx - side * w * 0.55, cy - hu * 1.15], [cx + side * w * 0.45, cy - hu * 1.28], outer, 20);
  const lo = bez(inner, [cx - side * w * 0.45, cy + hl * 1.15], [cx + side * w * 0.55, cy + hl * 1.05], outer, 20);
  return [up, lo];
}

const IRIS = { A: ['#7a3c12', '#c9822a', '#f4c458', '#2c1406'], B: ['#233a5c', '#46709c', '#9cc4dc', '#0c1626'] };

function drawEye(g, who, style, side, st) {
  const cx = 512 + side * FACE_EYE_DX, cy = FACE_EYE_Y;
  if (st.eyes < 0) {
    // empty sockets: the eyes have left the head
    circle(g, [cx, cy - 14], 66, '#17101c');
    circle(g, [cx, cy - 4], 48, '#5a1e30');
    return;
  }
  const open = clamp(st.eyes ?? 1, 0, 1.3);
  const lx = (st.look || 0) * 22 * (st.mie ? 0 : 1) - (st.mie ? side * 26 : 0);
  const ly = (st.lookY || 0) * 14;
  const ic = IRIS[who];
  if (style === 'toon') {
    const rx = who === 'A' ? 112 : 100, ry = (who === 'A' ? 140 : 112) * Math.max(0.05, Math.min(1.15, open));
    const p = ellipsePts([cx + side * 6, cy - 18], rx, ry, 0, 36);
    if (open < 0.16) { brush(g, quad([cx - rx, cy], [cx, cy + 36], [cx + rx, cy]), swell(20), '#17101c'); return; }
    fill(g, p, '#ffffff');
    line(g, p, 13, '#17101c', true);
    const pc = [cx + lx * 1.8 - side * 10, cy - 12 + ly * 1.6];
    g.save();
    g.clip(pathOf(p));
    fill(g, ellipsePts(pc, 30 * (st.pupil || 1), 40 * (st.pupil || 1), 0, 24), '#17101c');
    circle(g, [pc[0] - 10, pc[1] - 15], 11, '#ffffff');
    g.restore();
    return;
  }
  if (style === 'dead') {
    if (open < 0.2) brush(g, [[cx - 24, cy + 4], [cx + 24, cy + 2]], swell(13), '#2c2a33');
    else circle(g, [cx + lx * 0.4, cy + ly * 0.4], 32 * (open > 1.05 ? 1.25 : 1), '#2c2a33');
    return;
  }
  const o = style === 'wood' ? { h: 0.42, w: 1.02, tilt: -0.22 } : style === 'grim' ? { h: who === 'A' ? 0.72 : 0.74, w: 1.04, tilt: -0.14 } : style === 'saku' ? { h: 1.08 } : {};
  const dark = style === 'ink' ? '#0b0909' : style === 'saku' ? '#1c1030' : style === 'grim' ? '#100a0a' : style === 'wood' ? '#171210' : '#3a2018';
  if (open < 0.14) {
    const c = quad([cx - side * 66, cy + 8], [cx, cy + 30], [cx + side * 70, cy - 2]);
    brush(g, c, swell(style === 'wood' ? 8 : 15), dark);
    if (style !== 'wood') for (let i = 0; i < 3; i++) { const k = c[11 + i * 2]; brush(g, [k, [k[0] + side * (12 + i * 5), k[1] + 16]], swell(6), dark); }
    return;
  }
  const [up, lo] = eyeShape(who, style, cx, cy, side, open, o);
  const almond = up.concat(lo.slice().reverse());
  const white = style === 'ink' ? '#ffffff' : style === 'grim' ? '#e8dccb' : style === 'wood' ? '#f7efdc' : '#fffaf2';
  fill(g, almond, white);
  g.save();
  g.clip(pathOf(almond));
  const rr = (who === 'A' ? 65 : 44) * (style === 'wood' ? 0.5 : style === 'grim' ? 0.72 : style === 'saku' ? 1.06 : 1);
  const ic0 = [cx + lx, cy - (who === 'A' ? 5 : 1) + ly];
  if (style === 'ink') {
    fill(g, ellipsePts(ic0, rr * 0.92, rr * 1.06, 0, 28), '#fbf9f4');
    g.save();
    g.clip(pathOf(ellipsePts(ic0, rr * 0.92, rr * 1.06, 0, 28)));
    g.fillStyle = tone(g, 0.45, 8, 20);
    g.fillRect(ic0[0] - rr, ic0[1] - rr, rr * 2, rr * 2);
    fill(g, ellipsePts([ic0[0], ic0[1] - rr * 0.75], rr * 1.2, rr * 0.9, 0, 20), '#0b0909');
    g.restore();
    line(g, ellipsePts(ic0, rr * 0.92, rr * 1.06, 0, 28), 6, '#0b0909', true);
    circle(g, ic0, rr * 0.36 * (st.pupil || 1), '#0b0909');
  } else if (style === 'wood') {
    circle(g, ic0, rr, '#171210');
  } else {
    const gr = lingrad(g, [0, ic0[1] - rr], [0, ic0[1] + rr], [[0, ic[3]], [0.35, ic[0]], [0.72, ic[1]], [1, ic[2]]]);
    fill(g, ellipsePts(ic0, rr * 0.93, rr * 1.07, 0, 30), gr);
    line(g, ellipsePts(ic0, rr * 0.93, rr * 1.07, 0, 30), style === 'saku' ? 6 : 4, ic[3], true);
    circle(g, ic0, rr * 0.42 * (st.pupil || 1), ic[3]);
    if (style === 'saku') brush(g, ellipsePts([ic0[0], ic0[1] + 3], rr * 0.62, rr * 0.7, 0, 16, 0.3, 2.84), swell(rr * 0.26), '#ffe9a0', 0.95);
  }
  if (style !== 'wood') {
    circle(g, [ic0[0] - rr * 0.34, ic0[1] - rr * 0.42], rr * (style === 'saku' ? 0.34 : 0.27), '#ffffff');
    circle(g, [ic0[0] + rr * 0.4, ic0[1] + rr * 0.44], rr * 0.13, '#ffffff', 0.9);
  }
  // the lid casts a shadow on the eye
  g.fillStyle = style === 'ink' ? tone(g, 0.5, 7, 40) : rgba(dark, style === 'grim' ? 0.55 : 0.2);
  const shade = up.concat(up.slice().reverse().map((p) => [p[0], p[1] + (style === 'grim' ? 20 : 12)]));
  g.fill(pathOf(shade));
  g.restore();
  // lids
  const wUp = style === 'toon' ? 16 : style === 'ink' ? 28 : style === 'wood' ? 12 : style === 'grim' ? 22 : style === 'saku' ? 24 : 19;
  brush(g, up, (u) => wUp * Math.min(1, 0.35 + u * 2.2) * (u > 0.9 ? 1.2 : 1), dark);
  const tail = up[up.length - 1];
  if (who === 'A' && style !== 'wood') {
    brush(g, [tail, [tail[0] + side * 24, tail[1] - 12]], (u) => wUp * (1 - u) * 0.9, dark);
    brush(g, [up[14], [up[14][0] + side * 16, up[14][1] - 22]], (u) => wUp * 0.6 * (1 - u), dark);
  }
  brush(g, lo.slice(9), swell(style === 'grim' ? 8 : style === 'ink' ? 7 : 4.5), dark, style === 'paint' ? 0.55 : 0.9);
  // crease
  if (style !== 'toon') brush(g, up.slice(4, 18).map((p) => [p[0], p[1] - (style === 'wood' ? 24 : 20)]), swell(style === 'wood' ? 4 : 5), dark, style === 'paint' ? 0.35 : 0.7);
  if (style === 'wood') brush(g, [[tail[0] - side * 20, tail[1] - 2], [tail[0] + side * 22, tail[1] - 14]], swell(11), '#c4402c', 0.85);
  if (style === 'grim') {
    brush(g, [[cx - side * 40, cy + 36], [cx + side * 14, cy + 48], [cx + side * 52, cy + 34]], swell(5), dark, 0.85);
    brush(g, [[cx - side * 62, cy + 24], [cx - side * 34, cy + 56]], swell(4), dark, 0.7);
    for (let i = 0; i < 5; i++) brush(g, [[cx - side * 8 + side * i * 15, cy + 50], [cx - side * 18 + side * i * 15, cy + 66]], swell(3), dark, 0.5);
  }
}

function drawBrow(g, who, style, side, st) {
  const b = st.brow || 0; // -1 fierce .. +1 raised
  const cx = 512 + side * FACE_EYE_DX;
  const y = FACE_EYE_Y - (who === 'A' ? 146 : 112) - Math.max(0, b) * 22 - (style === 'wood' ? 26 : 0) - (style === 'toon' ? 62 : 0);
  const inner = [cx - side * 74, y + (b < 0 ? -b * 40 : -b * 14)];
  const outer = [cx + side * 76, y + (b < 0 ? b * 20 : b * 6) + 4];
  const mid = [cx, y - 16 - (style === 'wood' ? 14 : 0) + (b < 0 ? -b * 4 : 0)];
  const col = style === 'toon' ? '#17101c' : style === 'dead' ? '#2c2a33' : style === 'ink' ? '#0b0909' : style === 'wood' ? '#171210' : who === 'A' ? '#2a1a26' : '#2a1c18';
  if (style === 'dead') { if (Math.abs(b) > 0.15) brush(g, [[cx - side * 30, y + 40 - b * 16], [cx + side * 30, y + 40 + b * 6]], swell(9), col); return; }
  const w = style === 'toon' ? 22 : style === 'grim' ? (who === 'B' ? 36 : 27) : style === 'ink' ? (who === 'B' ? 28 : 20) : style === 'wood' ? 10 : who === 'B' ? 20 : 13;
  brush(g, quad(inner, mid, outer, 18), (u) => w * (style === 'wood' ? Math.sin(Math.PI * (u * 0.9 + 0.05)) : 1 - u * 0.78), col);
  if (style === 'grim' || style === 'ink') for (let i = 0; i < 8; i++) { const k = quad(inner, mid, outer, 18)[i]; brush(g, [[k[0], k[1] + 6], [k[0] + side * 20, k[1] - 16]], swell(4), col, 0.8); }
}

function drawMouth(g, who, style, st) {
  const cx = 512, cy = 818, m = st.mouth || '';
  const col = style === 'toon' ? '#17101c' : style === 'dead' ? '#2c2a33' : style === 'ink' ? '#0b0909' : style === 'wood' ? '#171210' : '#5a2620';
  const lip = style === 'wood' ? '#c4402c' : '#b8605a';
  const k = style === 'toon' ? 1.7 : style === 'wood' ? 0.72 : 1;
  if (m === 'y' || m === 'o') {
    const yawn = m === 'y' ? clamp(st.yawn ?? 1) : 0;
    const rx = (26 + yawn * 32) * k, ry = (20 + yawn * 66) * k;
    const c = [cx, cy + yawn * 22];
    if (style === 'dead') { line(g, ellipsePts(c, rx * 0.8, ry * 0.8, 0, 22), 11, col, true); return; }
    const p = ellipsePts(c, rx, ry, 0, 30);
    fill(g, p, style === 'ink' ? '#0b0909' : '#4a1418');
    g.save();
    g.clip(pathOf(p));
    fill(g, ellipsePts([c[0], c[1] + ry * 0.75], rx * 0.85, ry * 0.5, 0, 20), style === 'ink' ? '#ffffff' : '#d8606a');
    if (yawn > 0.4) fill(g, ellipsePts([c[0], c[1] - ry * 0.95], rx * 0.8, ry * 0.3, 0, 18), '#fff6ea');
    g.restore();
    line(g, p, style === 'toon' ? 14 : 7, col, true);
    return;
  }
  if (m === 'g') {
    const w = 78 * k, h = (who === 'B' ? 24 : 26) * k;
    const p = [[cx - w, cy - h * 0.1], [cx - w * 0.5, cy - h * 0.72], [cx + w * 0.5, cy - h * 0.72], [cx + w, cy - h * 0.1], [cx + w * 0.55, cy + h * 0.75], [cx - w * 0.55, cy + h * 0.75]];
    if (style === 'dead') { line(g, p, 10, col, true); return; }
    fill(g, p, style === 'wood' ? '#f4ecd8' : '#fff6ea');
    g.save();
    g.clip(pathOf(p));
    line(g, [[cx - w, cy + 1], [cx, cy + 5], [cx + w, cy]], 5, col);
    for (let i = -2; i <= 2; i++) line(g, [[cx + i * w * 0.3, cy - h], [cx + i * w * 0.33, cy + h]], 2.5, col, false, 0.6);
    g.restore();
    line(g, p, style === 'toon' ? 14 : 7, col, true);
    return;
  }
  if (style === 'wood') {
    fill(g, [[cx - 34, cy], [cx - 12, cy - 12], [cx, cy - 6], [cx + 12, cy - 12], [cx + 34, cy], [cx, cy + 16]], lip);
    brush(g, [[cx - 46, cy + (st.mie ? 22 : 4)], [cx, cy - 2], [cx + 46, cy + (st.mie ? 22 : 4)]], swell(7), col);
    return;
  }
  if (style === 'toon') { brush(g, quad([cx - 110, cy - 22], [cx, cy + 56], [cx + 110, cy - 22]), swell(17), col); return; }
  if (style === 'dead') { brush(g, [[cx - 36, cy], [cx, cy + 3], [cx + 38, cy - 1]], swell(12), col); return; }
  const curve = st.smile ? 18 : style === 'grim' ? -10 : -2;
  brush(g, quad([cx - 54, cy - curve * 0.2], [cx, cy + curve], [cx + 54, cy - curve * 0.2]), swell(style === 'ink' || style === 'grim' ? 10 : 8), col);
  if (style === 'paint' || style === 'saku') brush(g, [[cx - 22, cy + 22], [cx + 24, cy + 22]], swell(8), lip, 0.5);
  else brush(g, [[cx - 20, cy + 28], [cx + 22, cy + 27]], swell(6), col, 0.7);
}

function drawNose(g, who, style) {
  const col = style === 'ink' ? '#0b0909' : style === 'wood' ? '#171210' : style === 'grim' ? '#2a1210' : style === 'toon' ? '#17101c' : style === 'dead' ? '#2c2a33' : '#b86a50';
  if (style === 'dead') return;
  if (style === 'toon') { brush(g, ellipsePts([512, 682], 44, 34, 0, 18, -0.1, 3.5), swell(14), col); return; }
  if (style === 'wood') { brush(g, [[498, 540], [492, 620], [478, 682], [492, 704], [522, 700]], swell(8), col); return; }
  if (style === 'grim' || style === 'ink') {
    brush(g, [[522, 556], [528, 630], [540, 688]], swell(style === 'grim' ? 8 : 6), col);
    brush(g, [[478, 698], [506, 712], [540, 700]], swell(7), col);
    if (style === 'grim') for (let i = 0; i < 6; i++) brush(g, [[536 + i * 7, 600 + i * 16], [560 + i * 8, 590 + i * 17]], swell(3.5), col, 0.65);
    return;
  }
  brush(g, [[492, 700], [512, 708], [530, 698]], swell(6), col);
  if (style === 'saku') fill(g, [[522, 640], [546, 700], [518, 694]], '#e89c90', 0.8);
}

function drawFace(g, who, style, st) {
  g.clearRect(0, 0, 1024, 1024);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (who === 'A' && (style === 'paint' || style === 'saku')) {
    for (const s of [-1, 1]) {
      g.fillStyle = radgrad(g, [512 + s * 210, 660], 0, 100, [[0, 'rgba(236,112,96,0.42)'], [1, 'rgba(236,112,96,0)']]);
      g.fillRect(512 + s * 210 - 110, 550, 220, 220);
    }
    if (style === 'saku') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) brush(g, [[512 + s * (180 + i * 26) + 8, 628], [512 + s * (180 + i * 26) - 8, 660]], swell(4), '#d8605c', 0.8);
  }
  for (const side of [-1, 1]) {
    drawEye(g, who, style, side, st);
    drawBrow(g, who, style, side, st);
  }
  drawNose(g, who, style);
  drawMouth(g, who, style, st);
  if (style === 'ink' && who === 'A') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) brush(g, [[512 + s * (150 + i * 20) + 10, 626], [512 + s * (150 + i * 20) - 10, 668]], swell(4), '#0b0909', 0.9);
  if (style === 'grim') {
    // the frown
    for (const s of [-1, 1]) brush(g, [[512 + s * 22, 440], [512 + s * 36, 500], [512 + s * 28, 534]], swell(7), '#100a0a', 0.9);
    for (const s of [-1, 1]) brush(g, [[512 + s * 74, 700], [512 + s * 118, 770], [512 + s * 124, 824]], swell(6), '#100a0a', 0.75);
  }
  if (who === 'B' && style !== 'dead' && style !== 'toon') {
    // an old scar through one brow
    brush(g, [[718, 372], [700, 448], [694, 478]], swell(8), style === 'ink' ? '#0b0909' : '#c87c6c', 0.85);
  }
  if (st.mie && style === 'wood') {
    for (const s of [-1, 1]) {
      brush(g, [[512 + s * 74, 520], [512 + s * 190, 440], [512 + s * 300, 330]], (u) => 40 * (1 - u), '#c4402c', 0.95);
      brush(g, [[512 + s * 250, 600], [512 + s * 310, 540], [512 + s * 350, 440]], (u) => 30 * (1 - u), '#c4402c', 0.9);
      brush(g, [[512 + s * 90, 730], [512 + s * 170, 790], [512 + s * 200, 890]], (u) => 26 * (1 - u), '#c4402c', 0.9);
    }
  }
  g.restore();
}

const FACE_STATE = {};
// Returns the texture of this fighter's face, redrawn only when the expression changes.
function faceTexture(who, style, pose) {
  let f = FACE_STATE[who];
  if (!f) {
    const cv = mkCanvas(1024, 1024);
    f = FACE_STATE[who] = { cv, g: cv.getContext('2d'), key: '', tex: null };
    f.tex = canvasTex(cv, { clamp: true });
    f.tex.premultiplyAlpha = false;
  }
  const q = (v) => Math.round((v || 0) * 20) / 20;
  const st = { eyes: q(pose.eyes ?? 1), brow: q(pose.brow), mouth: pose.mouth || '', yawn: q(pose.yawn ?? 1), look: q(pose.look), lookY: q(pose.lookY), mie: pose.mie > 0.5 ? 1 : 0, pupil: q(pose.pupil ?? 1), smile: pose.smile ? 1 : 0 };
  const key = style + JSON.stringify(st);
  if (key !== f.key) {
    drawFace(f.g, who, style, st);
    f.key = key;
    f.tex.needsUpdate = true;
  }
  return f.tex;
}
