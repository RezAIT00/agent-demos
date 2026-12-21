// Deterministic film capture: renders frames with ?render=1 and pipes them raw into ffmpeg, in resumable segments.
//  node tools/film.mjs --tag final [--w 1080 --ss 1.5 --subs 20 --from 0 --to 2400 --seg 60 --every 1 --crf 14 --minutes 17] renders what is missing (exit 3 = more to do)
//  node tools/film.mjs --tag final --join out.mp4 [--audio file.wav]      joins the segments with -c copy
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { ROOT, bundle } from './build.mjs';
const A = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : '1'; }
const tag = A.tag || 'test', w = +(A.w || 1080), h = Math.round(w * 1.25 / 2) * 2, ss = +(A.ss || 1.5), subs = +(A.subs || 20), every = +(A.every || 1), from = +(A.from || 0), to = +(A.to || 2400), SEG = +(A.seg || 60), crf = A.crf || '14', fps = 60 / every, dir = path.join(ROOT, '.work', 'film', tag); fs.mkdirSync(dir, { recursive: true });
const segs = []; for (let f = 0; f < 2400; f += SEG * every) segs.push(f); const name = f => path.join(dir, `seg_${String(f).padStart(4, '0')}.mp4`);
const X264 = ['-c:v', 'libx264', '-preset', A.preset || 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', crf, '-g', '60', '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:open-gop=0', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-threads', '8'];
if (A.join) {
  const list = segs.map(name), miss = list.filter(f => !fs.existsSync(f)); if (miss.length) { console.log('missing', miss.length, 'segments, first', miss[0]); process.exit(2); }
  const lf = path.join(dir, 'list.txt'); fs.writeFileSync(lf, list.map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n')); const out = path.resolve(ROOT, A.join), au = A.audio ? ['-i', path.resolve(ROOT, A.audio), '-c:a', 'aac', '-aac_pns', '0', '-aac_tns', '0', /* without these the coder overshoots by a decibel */ '-b:a', '320k', '-ar', '48000', '-ac', '2'] : [];
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, ...au, '-map', '0:v', ...(A.audio ? ['-map', '1:a'] : []), '-c:v', 'copy', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', '-threads', '8', out], { encoding: 'utf8' }); console.log(r.stderr || 'joined ' + out); process.exit(r.status);
}
const todo = segs.filter(f => f >= from && f < to && !fs.existsSync(name(f))); console.log(`${tag}: ${todo.length} of ${segs.length} segments to render`); if (!todo.length) process.exit(0);
const { open } = await import('./browser.mjs'); const t0 = Date.now(), limit = +(A.minutes || 17) * 60e3; // freeze the page of the first run so that a film never mixes two versions of the code
const page_ = path.join(dir, 'page.html'); if (!fs.existsSync(page_) || A.fresh && !fs.readdirSync(dir).some(f => /\.mp4$/.test(f))) fs.writeFileSync(page_, await bundle()); const html = fs.readFileSync(page_, 'utf8');
const B = await open({ query: `render=1&w=${w}&ss=${ss}&subs=${subs}`, role: A.role || 'film', w, h, html }); let code = 0;
try {
  const ok = await Promise.race([B.page.evaluate(() => window.ready.then(() => true, e => String(e && e.stack || e))), new Promise(r => setTimeout(() => r('timeout'), 300000))]); if (ok !== true) throw new Error(ok); console.log('ready', Date.now() - t0);
  await B.page.evaluate(([w, h]) => { const gl = window.Z.E.gl, buf = new Uint8Array(w * h * 4); window.__grab = async t => { await window.renderAt(t); window.Z.E.r.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.slice(fr.result.indexOf(',') + 1)); fr.readAsDataURL(new Blob([buf])); }); }; }, [w, h]);
  for (const f0 of todo) {
    if (Date.now() - t0 > limit) { code = 3; break; } const a = Date.now(), tmp = name(f0) + '.part.mp4';
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p', ...X264, tmp], { stdio: ['pipe', 'inherit', 'inherit'] }); let dead = null; const done = new Promise(r => ff.on('close', c => { dead = c; r(c); })); ff.stdin.on('error', () => {}); let n = 0;
    for (let f = f0; f < Math.min(2400, f0 + SEG * every); f += every) { const b = Buffer.from(await B.page.evaluate(t => window.__grab(t), f / 60), 'base64'); if (b.length !== w * h * 4) throw new Error('short frame ' + f); if (dead !== null) throw new Error('ffmpeg stopped with code ' + dead); if (!ff.stdin.write(b)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), done]); n++; }
    ff.stdin.end(); if (await done) throw new Error('ffmpeg failed at ' + f0); fs.renameSync(tmp, name(f0)); console.log(`seg ${f0} ${n} frames ${((Date.now() - a) / n).toFixed(0)} ms/frame`);
  }
} catch (e) { console.log('FAIL', e.message || e); code = 1; } finally { await B.close(); }
process.exit(code);
