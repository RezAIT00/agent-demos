// ===================================================================================
// 04 TEXTURES — GPU/CPU baked noise, environment cubes, BRDF LUT, decal glyph atlas
// ===================================================================================
const TEX = {};
function bakeNoise2D() {
  const t = makeTex(512, 512, FMT.rgba8, { wrap: gl.REPEAT, mips: true });
  const f = makeFBO([t]); const p = new Program('noisegen', VS_FSQ, FS_NOISEGEN);
  bindFBO(f); p.use(); drawFSQ(); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D);
  if (GLX.aniso) gl.texParameterf(gl.TEXTURE_2D, GLX.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
function bakeNoise3D() {
  const N = 64, data = new Uint8Array(N * N * N);
  const hp = (x, y, z, per) => { x = ((x % per) + per) % per; y = ((y % per) + per) % per; z = ((z % per) + per) % per; return hash1(x * 73856093 ^ y * 19349663 ^ z * 83492791); };
  const vn = (x, y, z, per) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const c = (a, b, c2) => hp(xi + a, yi + b, zi + c2, per);
    const x00 = lerp(c(0, 0, 0), c(1, 0, 0), u), x10 = lerp(c(0, 1, 0), c(1, 1, 0), u), x01 = lerp(c(0, 0, 1), c(1, 0, 1), u), x11 = lerp(c(0, 1, 1), c(1, 1, 1), u);
    return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
  };
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = 0.5, n = 0, per = 4;
    for (let o = 0; o < 4; o++) { const f = per / N; s += a * vn(x * f, y * f, z * f, per); n += a; a *= 0.5; per *= 2; }
    // billowy remap
    let v = s / n; v = Math.abs(v * 2 - 1); v = 1 - v; data[(z * N + y) * N + x] = clamp(v * 255, 0, 255);
  }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
  return { tex: t };
}
function makeCube(size, levels, fmt) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, fmt[0], size, size);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex: t, size, levels };
}
function renderCubeFaces(cube, level, prog, setup) {
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const s = Math.max(1, cube.size >> level);
  gl.viewport(0, 0, s, s); prog.use(); setup && setup(prog);
  for (let f = 0; f < 6; f++) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube.tex, level);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]); prog.set('uFace', f); drawFSQ();
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
}
function bakeEnvironment(skyUniforms) {
  const skyP = new Program('skycube', VS_CUBE, FS_SKYCUBE);
  const preP = new Program('prefilter', VS_CUBE, FS_PREFILTER);
  const irrP = new Program('irrad', VS_CUBE, FS_IRRAD);
  const out = {};
  for (const mode of [0, 1]) {
    const src = makeCube(256, 9, FMT.rgba16f);
    renderCubeFaces(src, 0, skyP, p => { p.setAll(skyUniforms); p.set('uMode', mode); });
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, src.tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    const spec = makeCube(128, 7, FMT.rgba16f);
    for (let l = 0; l < 7; l++) renderCubeFaces(spec, l, preP, p => { p.set('uSrc', src); p.set('uRough', l / 6); p.set('uSrcRes', 256); });
    const diff = makeCube(32, 1, FMT.rgba16f);
    renderCubeFaces(diff, 0, irrP, p => p.set('uSrc', src));
    if (mode === 0) { out.skySrc = src; out.skySpec = spec; out.skyDiff = diff; } else { out.dockSpec = spec; out.dockDiff = diff; }
  }
  const lut = makeTex(128, 128, FMT.rgba16f); const f = makeFBO([lut]); bindFBO(f); new Program('brdf', VS_FSQ, FS_BRDFLUT).use(); drawFSQ();
  out.brdf = lut; return out;
}

// ---- made-up alphabet glyph atlas (8x8 cells of 128px), drawn with strokes ----
function makeGlyph(rng) {
  const strokes = []; const n = rng.int(2, 4);
  for (let i = 0; i < n; i++) {
    const pts = []; const k = rng.int(2, 3); let x = rng.int(0, 3), y = rng.int(0, 5);
    pts.push([x, y]);
    for (let j = 0; j < k; j++) { if (rng.f() < 0.5) x = rng.int(0, 3); else y = rng.int(0, 5); if (rng.f() < 0.25) { x = rng.int(0, 3); y = rng.int(0, 5); } pts.push([x, y]); }
    strokes.push(pts);
  }
  const dot = rng.f() < 0.25 ? [rng.int(0, 3), rng.int(0, 5)] : null;
  return { strokes, dot };
}
function drawGlyph(ctx, g, x, y, w, h, lw) {
  ctx.lineWidth = lw; ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
  for (const s of g.strokes) { ctx.beginPath(); s.forEach((p, i) => { const px = x + p[0] / 3 * w, py = y + p[1] / 5 * h; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke(); }
  if (g.dot) { ctx.fillRect(x + g.dot[0] / 3 * w - lw, y + g.dot[1] / 5 * h - lw, lw * 2, lw * 2); }
}
// 7-segment-ish digits drawn with strokes
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
function drawDigit(ctx, ch, x, y, w, h, lw) {
  const s = SEG[ch]; if (!s) return; ctx.lineWidth = lw; ctx.lineCap = 'square';
  const P = { a: [[0, 0], [1, 0]], b: [[1, 0], [1, 0.5]], c: [[1, 0.5], [1, 1]], d: [[0, 1], [1, 1]], e: [[0, 0.5], [0, 1]], f: [[0, 0], [0, 0.5]], g: [[0, 0.5], [1, 0.5]] };
  for (const k of s) { const [a, b] = P[k]; ctx.beginPath(); ctx.moveTo(x + a[0] * w, y + a[1] * h); ctx.lineTo(x + b[0] * w, y + b[1] * h); ctx.stroke(); }
}
function drawText(ctx, str, glyphs, x, y, size, lw) {
  let cx = x; for (const ch of str) {
    if (ch === ' ') { cx += size * 0.6; continue; }
    if (SEG[ch] !== undefined) drawDigit(ctx, ch, cx, y, size * 0.5, size, lw);
    else { const g = glyphs[(ch.charCodeAt(0) * 7) % glyphs.length]; drawGlyph(ctx, g, cx, y, size * 0.5, size, lw); }
    cx += size * 0.78;
  }
  return cx;
}
function bakeDecalAtlas() {
  const S = 1024, C = 128; const cv = document.createElement('canvas'); cv.width = cv.height = S; const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  const rng = new RNG(4242); const glyphs = []; for (let i = 0; i < 40; i++) glyphs.push(makeGlyph(rng));
  TEX.glyphs = glyphs;
  const cell = (i) => [(i % 8) * C, Math.floor(i / 8) * C];
  // cells 0-15: text strips (word + number) — aspect ~4:1 drawn in cell centred band
  const words = ['TQ-07', 'KAR 12', 'VX 4-9', 'NRA-31', 'HZ 88', 'OMB-2', 'TITAN', 'MRK 06', 'SYR-55', 'DQ 101', 'LKS-3', 'PV 77', 'ZE-09', 'RAQ 4', 'UMB-8', 'XEN 20'];
  for (let i = 0; i < 16; i++) {
    const [x, y] = cell(i); ctx.save(); ctx.beginPath(); ctx.rect(x, y, C, C); ctx.clip();
    drawText(ctx, words[i], glyphs, x + 6, y + 44, 30, 4.2);
    if (i % 3 === 0) ctx.fillRect(x + 4, y + 86, C - 8, 3);
    drawText(ctx, String(1000 + i * 137).slice(-3), glyphs, x + 8, y + 94, 16, 2.5);
    ctx.restore();
  }
  // 16-23: big unit numbers / glyph pairs
  for (let i = 16; i < 24; i++) { const [x, y] = cell(i); drawText(ctx, (i % 2 ? '0' : '') + (i - 12), glyphs, x + 14, y + 14, 96, 14); }
  // 24-27: warning triangles with glyph
  for (let i = 24; i < 28; i++) { const [x, y] = cell(i); ctx.lineWidth = 9; ctx.lineJoin = 'miter'; ctx.beginPath(); ctx.moveTo(x + 64, y + 10); ctx.lineTo(x + 120, y + 116); ctx.lineTo(x + 8, y + 116); ctx.closePath(); ctx.stroke(); drawGlyph(ctx, glyphs[i], x + 50, y + 46, 28, 52, 7); }
  // 28-31: chevrons/arrows
  for (let i = 28; i < 32; i++) { const [x, y] = cell(i); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.lineWidth = 12; ctx.moveTo(x + 14 + k * 36, y + 24); ctx.lineTo(x + 40 + k * 36, y + 64); ctx.lineTo(x + 14 + k * 36, y + 104); ctx.stroke(); } }
  // 32-35: barcode / service strip
  for (let i = 32; i < 36; i++) { const [x, y] = cell(i); let cx = x + 6; const r2 = new RNG(i * 31); while (cx < x + C - 8) { const w = r2.int(2, 7); ctx.fillRect(cx, y + 30, w, 50); cx += w + r2.int(2, 6); } drawText(ctx, 'QR-' + i, glyphs, x + 8, y + 90, 16, 2.5); }
  // 36-39: emblem (original: concentric ring + three blades)
  for (let i = 36; i < 40; i++) {
    const [x, y] = cell(i); const cx = x + 64, cy = y + 64; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, cy, 52, 0, TAU); ctx.stroke();
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + (i - 36) * 0.3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10); ctx.lineTo(cx + Math.cos(a + 0.5) * 44, cy + Math.sin(a + 0.5) * 44); ctx.lineTo(cx + Math.cos(a - 0.2) * 44, cy + Math.sin(a - 0.2) * 44); ctx.closePath(); ctx.fill(); }
  }
  // 40-47: hatch labels (glyph rows in a box)
  for (let i = 40; i < 48; i++) { const [x, y] = cell(i); ctx.lineWidth = 5; ctx.strokeRect(x + 6, y + 30, C - 12, 68); drawText(ctx, words[(i * 3) % 16].slice(0, 4), glyphs, x + 16, y + 44, 38, 5); }
  // 48-63: misc single glyphs large
  for (let i = 48; i < 64; i++) { const [x, y] = cell(i); drawGlyph(ctx, glyphs[i % 40], x + 30, y + 16, 64, 96, 13); }
  const t = makeTex(S, S, FMT.rgba8, { mips: true, wrap: gl.CLAMP_TO_EDGE });
  gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
