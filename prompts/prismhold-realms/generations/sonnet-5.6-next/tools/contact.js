// contact sheet: node tools/contact.js out.png cols tileW file1 file2 ...   (needs ffmpeg)
const { spawnSync } = require('child_process');
const [out, cols, tw, ...files] = process.argv.slice(2);
const c = +cols, n = files.length, rows = Math.ceil(n / c);
const args = ['-y', '-loglevel', 'error']; for (const f of files) args.push('-i', f);
const scale = files.map((_, i) => `[${i}:v]scale=${tw}:-2[s${i}]`).join(';');
const ins = files.map((_, i) => `[s${i}]`).join('');
const lay = files.map((_, i) => { const col = i % c, row = Math.floor(i / c); return (col === 0 ? '0' : Array.from({ length: col }, (_, k) => `w${k}`).join('+')) + '_' + (row === 0 ? '0' : Array.from({ length: row }, (_, k) => `h${k * c}`).join('+')); }).join('|');
args.push('-filter_complex', `${scale};${ins}xstack=inputs=${n}:layout=${lay}[o]`, '-map', '[o]', '-frames:v', '1', out);
const r = spawnSync('ffmpeg', args); if (r.status) console.log(r.stderr.toString().slice(0, 600)); else console.log('wrote', out);
