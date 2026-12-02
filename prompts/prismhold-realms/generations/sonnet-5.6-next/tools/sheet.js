// tile film preview frames: node tools/sheet.js out.png f1.png f2.png ... (cols = 3, tiles 640x360)
const { execFileSync } = require('child_process'); const path = require('path');
const out = process.argv[2], files = process.argv.slice(3); const dir = path.resolve(__dirname, '..', 'work', 'film');
const cols = 3, rows = Math.ceil(files.length / cols); const inputs = files.flatMap(f => ['-i', path.join(dir, f)]);
let f = files.map((_, i) => `[${i}:v]scale=640:360[s${i}];`).join('');
const rowsL = []; for (let r = 0; r < rows; r++) { const ids = []; for (let c = 0; c < cols; c++) { const i = r * cols + c; if (i < files.length) ids.push(`[s${i}]`); else ids.push(`[b${i}]`); } for (let c = 0; c < cols; c++) { const i = r * cols + c; if (i >= files.length) f += `color=c=black:s=640x360[b${i}];`; } f += ids.join('') + `hstack=inputs=${cols}[r${r}];`; rowsL.push(`[r${r}]`); }
f += rowsL.join('') + (rows > 1 ? `vstack=inputs=${rows}` : 'copy');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', f, '-frames:v', '1', '-update', '1', path.join(dir, out)]); console.log('wrote', out);
