// Proof that the barrel is closed. For each film frame it draws only the water (no spray, sky, rock or spouts) with the
// film's own camera and geometry and counts the rays that leave the scene (sky).
//   node tools/skymask.mjs <first> <last> [outDir]        frames, inclusive; writes outDir/skymask.json and mask images
// Per frame:
//   solid      the water with no holes torn in it: every sky pixel is an opening in the geometry
//   eye        the largest connected patch of those; "outside" is every other sky pixel, in % of the frame
//   opening    eye plus the far sea seen through the mouth; an ellipse is fitted to it by its moments
//   outEll     sky pixels outside that ellipse (grown by 8 %), in % of the frame
//   glimpse    extra sky seen through the holes torn in the lip and curtain, as the film draws them
//   cube       six 90-degree views from the camera, solid: sky in % of each face's solid angle
//              (ahead = down the tube, behind = the way in, right = the ocean side where the lip falls)
import { launch, ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const [first = '405', last = '495', outArg = 'work/skymask'] = process.argv.slice(2);
const out = path.resolve(ROOT, outArg);
mkdirSync(out, { recursive: true });

const ANALYSE = `
window.__sky = async (f, keep) => {
  const t = f / 60, W = renderer.W, H = renderer.H, N = W * H;
  const g = await WAVE.waterOnly(renderer, t, { solid: true });
  const dFar = Math.hypot(g.eye[0] - g.cam.pos[0], g.eye[1] - g.cam.pos[1], g.eye[2] - g.cam.pos[2]) + 25;
  const sky = new Uint8Array(N), open = new Uint8Array(N);
  let skyN = 0;
  for (let i = 0; i < N; i++) { const d = g.dist[i]; if (d === 0) { sky[i] = 1; skyN++; } if (d === 0 || d > dFar) open[i] = 1; }
  const label = new Int32Array(N), stack = new Int32Array(N);
  const largest = mask => {
    label.fill(0); let n = 0, best = 0, bestSize = 0; const sizes = [0];
    for (let s = 0; s < N; s++) {
      if (!mask[s] || label[s]) continue;
      n++; let top = 0, size = 0; stack[top++] = s; label[s] = n;
      while (top) {
        const i = stack[--top]; size++; const x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
          if (j >= 0 && j < N && mask[j] && !label[j]) { label[j] = n; stack[top++] = j; }
      }
      sizes.push(size); if (size > bestSize) { bestSize = size; best = n; }
    }
    const m = new Uint8Array(N); if (best) for (let i = 0; i < N; i++) if (label[i] === best) m[i] = 1;
    return { mask: m, size: bestSize, count: n };
  };
  const eye = largest(sky), mouth = largest(open);
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < N; i++) if (mouth.mask[i]) { sx += i % W; sy += (i / W) | 0; n++; }
  const cx = sx / n, cy = sy / n;
  let xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < N; i++) if (mouth.mask[i]) { const dx = i % W - cx, dy = ((i / W) | 0) - cy; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
  xx /= n; yy /= n; xy /= n;
  // a filled ellipse has covariance (semi-axis)^2 / 4
  const det = xx * yy - xy * xy, ia = yy / det / 4, ib = -xy / det / 4, ic = xx / det / 4;
  const q = i => { const dx = i % W - cx, dy = ((i / W) | 0) - cy; return ia * dx * dx + 2 * ib * dx * dy + ic * dy * dy; };
  let inter = 0, uni = 0, outEll = 0;
  for (let i = 0; i < N; i++) {
    const v = q(i), e = v <= 1, m = mouth.mask[i] === 1;
    if (e && m) inter++; if (e || m) uni++;
    if (sky[i] && v > 1.08 * 1.08) outEll++;
  }
  const tr = (xx + yy) / 2, sq = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
  const axes = [4 * Math.sqrt(tr + sq), 4 * Math.sqrt(Math.max(0, tr - sq))];
  // the film's own holes in the lip and curtain, averaged over four sub-frames
  let glimpse = 0;
  for (const s of [3, 11, 19, 27]) {
    const r = await WAVE.waterOnly(renderer, t, { solid: false, sub: s });
    for (let i = 0; i < N; i++) if (r.dist[i] === 0 && !sky[i]) glimpse++;
  }
  glimpse /= 4;
  // six views round the camera
  const faces = { ahead: [[0, 0, -1], [1, 0, 0], [0, 1, 0]], behind: [[0, 0, 1], [-1, 0, 0], [0, 1, 0]], right: [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
    left: [[-1, 0, 0], [0, 0, -1], [0, 1, 0]], up: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], down: [[0, -1, 0], [1, 0, 0], [0, 0, -1]] };
  const cube = {}, S = 384;
  for (const [name, [fw, rt, up]] of Object.entries(faces)) {
    const r = await WAVE.waterOnly(renderer, t, { solid: true, width: S, height: S, view: { f: fw, r: rt, u: up, tanX: 1, tanY: 1 } });
    let w = 0, ws = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = (x + 0.5) / S * 2 - 1, b = (y + 0.5) / S * 2 - 1, k = Math.pow(1 + a * a + b * b, -1.5);
      w += k; if (r.dist[y * S + x] === 0) ws += k;
    }
    cube[name] = 100 * ws / w;
  }
  const res = { frame: f, t: +t.toFixed(4), sky: 100 * skyN / N, eye: 100 * eye.size / N, outside: 100 * (skyN - eye.size) / N,
    patches: eye.count, opening: 100 * mouth.size / N, iou: inter / uni, axes, centre: [cx, cy], outEll: 100 * outEll / N,
    glimpse: 100 * glimpse / N, cube };
  if (keep) {
    // red: sky, blue: far sea through the mouth, grey: the wave, green: the fitted ellipse
    const img = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      const d = g.dist[i];
      let c = d === 0 ? [230, 60, 40] : d > dFar ? [50, 90, 220] : [Math.max(30, 190 - d), Math.max(30, 190 - d), Math.max(30, 190 - d)];
      const v = q(i); if (v > 0.985 && v < 1.015) c = [40, 255, 80];
      img.set([c[0], c[1], c[2], 255], i * 4);
    }
    res.img = img.toBase64();
  }
  return res;
}; true`;

const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 180000);
  // one real frame first, so that the sea, environment and shadow textures exist
  await b.evaluate(`window.captureRGBA(${Number(first) / 60}, 1).then(()=>true)`, 180000);
  await b.evaluate(ANALYSE);
  const rows = [];
  const f0 = Number(first), f1 = Number(last);
  for (let f = f0; f <= f1; f++) {
    const keep = [405, 450, 495].includes(f) || f === f0;
    const r = await b.evaluate(`window.__sky(${f}, ${keep})`, 600000);
    if (r.img) { writePNG(path.join(out, `mask_${f}.png`), 1920, 1080, Buffer.from(r.img, 'base64')); delete r.img; }
    rows.push(r);
    const c = r.cube;
    console.log(`f ${f} t ${r.t.toFixed(3)}  sky ${r.sky.toFixed(2).padStart(5)} %  outside the eye ${r.outside.toFixed(3)} % (${r.patches} patches)  outside the ellipse ${r.outEll.toFixed(3)} %  ellipse IoU ${r.iou.toFixed(3)}  glimpses ${r.glimpse.toFixed(2)} %  | ahead ${c.ahead.toFixed(1)} up ${c.up.toFixed(3)} left ${c.left.toFixed(3)} right ${c.right.toFixed(3)} down ${c.down.toFixed(3)} behind ${c.behind.toFixed(1)}`);
  }
  writeFileSync(path.join(out, 'skymask.json'), JSON.stringify(rows, null, 1));
  const ext = (k, fn) => fn(...rows.map(k));
  const summary = [
    `frames ${f0}-${f1} (${rows.length})`,
    `sky outside the eye: max ${ext(r => r.outside, Math.max).toFixed(3)} % of the frame`,
    `sky outside the fitted ellipse (+8 %): max ${ext(r => r.outEll, Math.max).toFixed(3)} %`,
    `ellipse fit (IoU of the opening): min ${ext(r => r.iou, Math.min).toFixed(3)}`,
    `eye (sky) size: ${ext(r => r.sky, Math.min).toFixed(1)} to ${ext(r => r.sky, Math.max).toFixed(1)} % of the frame`,
    `glimpses through the lip and curtain: max ${ext(r => r.glimpse, Math.max).toFixed(2)} %`,
    `cube faces, max sky: up ${ext(r => r.cube.up, Math.max).toFixed(3)}  left ${ext(r => r.cube.left, Math.max).toFixed(3)}  right ${ext(r => r.cube.right, Math.max).toFixed(3)}  down ${ext(r => r.cube.down, Math.max).toFixed(3)} %  (behind, the way in: up to ${ext(r => r.cube.behind, Math.max).toFixed(1)} %)`,
  ].join('\n');
  console.log('\n' + summary);
  writeFileSync(path.join(out, 'summary.txt'), summary + '\n');
} catch (e) {
  console.error(String(e.message || e).slice(0, 4000));
  console.error(b.logs.filter(l => /error|exception/i.test(l)).slice(0, 8).join('\n'));
  process.exitCode = 1;
} finally { await b.close(); }
