// Projects candidate world points through the exact camera path for t in [0,16) and reports worst-case NDC.
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const PIVOT = [-2, 4, -34], ST = [-6, 97, -60];
const dist0 = 470, el = 22 * DEG, top = 4 * DEG, bot = -36 * DEG, swing = 20 * DEG, aspect = 16 / 9;
const f = 2 / (Math.tan(top) - Math.tan(bot)), B = f * Math.tan(top) - 1;
function ndc(p, t) {
  const a = Math.sin(TAU * t / 16) * swing, push = 0.5 - 0.5 * Math.cos(TAU * t / 16), d = dist0 * (1 - 0.045 * push);
  const tg = PIVOT.map((v, i) => v + (ST[i] - v) * 0.05 * push);
  const cam = [tg[0] + Math.sin(a) * Math.cos(el) * d, tg[1] + Math.sin(el) * d, tg[2] + Math.cos(a) * Math.cos(el) * d];
  const fw = [-Math.sin(a), 0, -Math.cos(a)], rt = [Math.cos(a), 0, -Math.sin(a)];
  const r = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]];
  const zc = r[0] * fw[0] + r[2] * fw[2], xc = r[0] * rt[0] + r[2] * rt[2], yc = r[1];
  return [(f / aspect) * xc / zc, f * yc / zc - B];
}
const pts = JSON.parse(process.argv[2]);
for (const [name, x, y, z, R] of pts) {
  let mx = 0, my = 0, mny = 9;
  for (let t = 0; t < 16; t += 0.25) for (const [dx, dy, dz] of [[R, 6, 0], [-R, 6, 0], [0, -R * 1.5, 0], [0, 6, R], [0, 6, -R]]) {
    const [u, v] = ndc([x + dx, y + dy, z + dz], t); mx = Math.max(mx, Math.abs(u)); my = Math.max(my, v); mny = Math.min(mny, v);
  }
  console.log(name.padEnd(10), 'max|x|', mx.toFixed(3), ' y range', mny.toFixed(3), '..', my.toFixed(3), mx < 0.97 && mny > -0.97 && my < 0.97 ? 'OK' : 'CLIPS');
}
