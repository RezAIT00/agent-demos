// ===================================================================================
// 11 COCKPIT — live in-world instruments drawn in code onto a canvas atlas (4x4 cells)
// ===================================================================================
class Instruments {
  constructor() {
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 1024; this.ctx = this.cv.getContext('2d');
    this.tex = makeTex(1024, 1024, FMT.rgba8, { mips: true }); this.glyphs = TEX.glyphs;
  }
  cell(i) { return [(i % 4) * 256, Math.floor(i / 4) * 256]; }
  frame(ctx, x, y, title) {
    const g = ctx.createLinearGradient(x, y, x, y + 256); g.addColorStop(0, '#04090c'); g.addColorStop(1, '#020405'); ctx.fillStyle = g; ctx.fillRect(x, y, 256, 256);
    ctx.strokeStyle = 'rgba(80,200,255,0.25)'; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 6, 244, 244);
    ctx.strokeStyle = 'rgba(80,200,255,0.75)'; ctx.fillStyle = 'rgba(80,200,255,0.75)'; drawText(ctx, title, this.glyphs, x + 14, y + 14, 14, 2);
  }
  scan(ctx, x, y) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let k = 0; k < 256; k += 3) ctx.fillRect(x, y + k, 256, 1); }
  draw(sim, t) {
    const ctx = this.ctx; const I = sim.instr; const cyan = 'rgba(90,215,255,0.95)', amber = 'rgba(255,170,40,0.95)', red = 'rgba(255,60,40,0.95)', green = 'rgba(110,255,150,0.9)';
    const sinceImp = t - I.lastImpact; const flash = Math.exp(-sinceImp * 6);
    // 0: gait phase graph
    let [x, y] = this.cell(0); this.frame(ctx, x, y, 'GT-PH 01');
    ctx.strokeStyle = 'rgba(90,215,255,0.18)'; ctx.lineWidth = 1; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x + 14, y + 50 + k * 34); ctx.lineTo(x + 242, y + 50 + k * 34); ctx.stroke(); }
    const H = I.gaitHist; const n = H.length;
    const plot = (fn, col, oy, sc) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < n; i++) { const px = x + 14 + i / 240 * 228, py = y + oy - fn(H[i]) * sc; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); };
    plot(h => h[3] + 24, cyan, 210, 18); plot(h => h[4] + 24, amber, 210, 18); plot(h => h[0], 'rgba(255,255,255,0.6)', 122, 60);
    const ph = n ? H[n - 1][0] : 0; ctx.fillStyle = cyan; ctx.fillRect(x + 14, y + 236, 228 * ph, 8);
    if (flash > 0.05) { ctx.fillStyle = `rgba(255,170,40,${flash * 0.5})`; ctx.fillRect(x + 6, y + 6, 244, 244); }
    this.scan(ctx, x, y);
    // 1: per-foot load bars
    [x, y] = this.cell(1); this.frame(ctx, x, y, 'LD-FT 02');
    const loads = [sim.feet[0].load, sim.feet[1].load];
    for (let k = 0; k < 2; k++) {
      const bx = x + 46 + k * 104, by = y + 46, bh = 170; ctx.strokeStyle = 'rgba(90,215,255,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 60, bh);
      const l = clamp(loads[k] * (1 + flash * 0.35), 0, 1.2); const segs = 14; for (let s = 0; s < segs; s++) { const on = s / segs < l; const c = s > 11 ? red : s > 8 ? amber : green; ctx.fillStyle = on ? c : 'rgba(40,80,90,0.35)'; ctx.fillRect(bx + 5, by + bh - 6 - (s + 1) * 11.5, 50, 9); }
      ctx.strokeStyle = cyan; ctx.fillStyle = cyan; drawText(ctx, String(Math.round(l * 980)).padStart(3, '0'), this.glyphs, bx + 6, by + bh + 8, 16, 2.5);
      drawText(ctx, k ? 'R' : 'L', this.glyphs, bx + 22, by - 30, 16, 2.5);
    }
    this.scan(ctx, x, y);
    // 2: gyro / balance horizon
    [x, y] = this.cell(2); this.frame(ctx, x, y, 'GYR 03');
    const head = sim.pose[BONES.idx.head]; const fw = Q.rot(head.q, [1, 0, 0]), upv = Q.rot(head.q, [0, 1, 0]), rt = Q.rot(head.q, [0, 0, 1]);
    const pitch = Math.asin(clamp(fw[1], -1, 1)), roll = Math.atan2(-rt[1], upv[1]);
    ctx.save(); ctx.beginPath(); ctx.arc(x + 128, y + 136, 96, 0, TAU); ctx.clip();
    ctx.translate(x + 128, y + 136); ctx.rotate(-roll * 3.0); const off = pitch * 600;
    ctx.fillStyle = '#0b2430'; ctx.fillRect(-150, -150 + off, 300, 150); ctx.fillStyle = '#2a1606'; ctx.fillRect(-150, off, 300, 150);
    ctx.strokeStyle = cyan; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-120, off); ctx.lineTo(120, off); ctx.stroke();
    ctx.lineWidth = 1.5; for (let k = -3; k <= 3; k++) { if (!k) continue; ctx.beginPath(); ctx.moveTo(-26, off + k * 22); ctx.lineTo(26, off + k * 22); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 70, y + 136); ctx.lineTo(x + 110, y + 136); ctx.lineTo(x + 128, y + 150); ctx.lineTo(x + 146, y + 136); ctx.lineTo(x + 186, y + 136); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,215,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 128, y + 136, 96, 0, TAU); ctx.stroke();
    // COM marker inside support polygon (mini top view)
    const com = sim.pose[BONES.idx.pelvis].p; const fL = sim.feet[0].p, fR = sim.feet[1].p; const yawm = sim.root.yaw;
    const toL = (p) => { const d = V.sub(p, sim.root.p); const a = -yawm; return [d[0] * Math.cos(a) - d[2] * Math.sin(a), d[0] * Math.sin(a) + d[2] * Math.cos(a)]; };
    const sx = x + 210, sy = y + 220; ctx.strokeStyle = 'rgba(90,215,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const p of [fL, fR]) { const l = toL(p); ctx.rect(sx + l[1] * 2.5 - 4, sy - l[0] * 2.5 - 6, 8, 12); } ctx.stroke();
    const cl = toL(com); ctx.fillStyle = red; ctx.beginPath(); ctx.arc(sx + cl[1] * 2.5, sy - cl[0] * 2.5, 3.5, 0, TAU); ctx.fill();
    this.scan(ctx, x, y);
    // 3: reactor temperature
    [x, y] = this.cell(3); this.frame(ctx, x, y, 'RX-TMP 4');
    const temp = clamp(I.reactor + flash * 0.05 + 0.01 * Math.sin(t * 7), 0, 1);
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(40,80,90,0.5)'; ctx.beginPath(); ctx.arc(x + 128, y + 150, 80, PI * 0.8, PI * 2.2); ctx.stroke();
    const tc = temp > 0.75 ? red : temp > 0.58 ? amber : cyan; ctx.strokeStyle = tc; ctx.beginPath(); ctx.arc(x + 128, y + 150, 80, PI * 0.8, PI * 0.8 + PI * 1.4 * temp); ctx.stroke();
    ctx.fillStyle = tc; ctx.strokeStyle = tc; drawText(ctx, String(Math.round(540 + temp * 520)), this.glyphs, x + 84, y + 128, 40, 5);
    for (let k = 0; k < 16; k++) { const v = 0.4 + 0.5 * Math.abs(Math.sin(t * 2.1 + k * 0.7)) * temp; ctx.fillStyle = 'rgba(90,215,255,0.6)'; ctx.fillRect(x + 50 + k * 10, y + 236 - v * 26, 6, v * 26); }
    this.scan(ctx, x, y);
    // 4: wireframe terrain scan ahead
    [x, y] = this.cell(4); this.frame(ctx, x, y, 'TRN-SCN');
    const r = sim.root; const fwd = [Math.cos(r.yaw), 0, Math.sin(r.yaw)], right = [-Math.sin(r.yaw), 0, Math.cos(r.yaw)];
    const proj = (a, b, h) => { const zf = 6 + a * 3.2; const X = b * 3.2; const Y = h - r.p[1] - 0.0; return [x + 128 + X / zf * 190, y + 110 - (Y - 16) / zf * 150 * 0.5 - 40 / zf * 30]; };
    const GW = 15, GD = 16; const hs = []; for (let a = 0; a < GD; a++) { hs.push([]); for (let b = 0; b < GW; b++) { const p = V.add(V.add(r.p, V.mul(fwd, 6 + a * 3.2)), V.mul(right, (b - 7) * 3.2)); hs[a].push(sim.groundY(p[0], p[2])); } }
    ctx.lineWidth = 1.3;
    for (let a = 0; a < GD; a++) { ctx.strokeStyle = `rgba(110,255,170,${0.85 - a * 0.045})`; ctx.beginPath(); for (let b = 0; b < GW; b++) { const pp = proj(a, b - 7, hs[a][b]); if (b) ctx.lineTo(pp[0], pp[1]); else ctx.moveTo(pp[0], pp[1]); } ctx.stroke(); }
    for (let b = 0; b < GW; b++) { ctx.strokeStyle = 'rgba(110,255,170,0.45)'; ctx.beginPath(); for (let a = 0; a < GD; a++) { const pp = proj(a, b - 7, hs[a][b]); if (a) ctx.lineTo(pp[0], pp[1]); else ctx.moveTo(pp[0], pp[1]); } ctx.stroke(); }
    // planned footstep markers
    for (const f of sim.feet) if (f.swing) { const d = V.sub(f.swing.to, r.p); const a = (V.dot(d, fwd) - 6) / 3.2, b = V.dot(d, right) / 3.2; if (a > -1) { const pp = proj(Math.max(a, 0), b, f.swing.to[1]); ctx.strokeStyle = amber; ctx.lineWidth = 2.5; ctx.strokeRect(pp[0] - 7, pp[1] - 5, 14, 10); } }
    this.scan(ctx, x, y);
    // 5: warning light strip
    [x, y] = this.cell(5); ctx.fillStyle = '#030506'; ctx.fillRect(x, y, 256, 256);
    const warns = [I.warn && t - I.warnT < 1.2 && Math.sin(t * 18) > 0 ? 2 : 0, flash > 0.3 ? 1 : 0, temp > 0.58 ? 1 : 0, (Math.sin(t * 3) > 0.2) ? 3 : 3, sim.gait.active ? 3 : 0, Math.abs(sim.slope || 0) > 0.06 ? 1 : 0, 3, (t % 2 < 1) ? 3 : 0];
    for (let k = 0; k < 8; k++) { const bx = x + 8 + (k % 4) * 61, by = y + 40 + Math.floor(k / 4) * 96; const s = warns[k]; const col = s === 2 ? red : s === 1 ? amber : s === 3 ? green : 'rgba(50,60,60,0.6)';
      ctx.fillStyle = s ? col : 'rgba(30,40,40,0.8)'; ctx.fillRect(bx, by, 54, 40); ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; drawGlyph(ctx, this.glyphs[k + 3], bx + 18, by + 6, 16, 28, 3);
      ctx.strokeStyle = 'rgba(120,140,140,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 54, 40); }
    gl.bindTexture(gl.TEXTURE_2D, this.tex.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  }
}
