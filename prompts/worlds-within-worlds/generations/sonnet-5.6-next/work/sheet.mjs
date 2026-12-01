// montage a folder of PNGs into one contact sheet with ffmpeg (review only)
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
const [dir, out, cols = '2', filter = '', w = '960'] = process.argv.slice(2);
const files = readdirSync(resolve(dir)).filter((f) => f.endsWith('.png') && (!filter || new RegExp(filter).test(f))).sort();
const c = +cols, rows = Math.ceil(files.length / c);
const args = ['-y', '-loglevel', 'error'];
files.forEach((f) => args.push('-i', join(resolve(dir), f)));
const H = Math.round((+w * 9) / 16);
let fc = files.map((f, i) => `[${i}:v]scale=${w}:${H},drawbox=x=0:y=0:w=${w}:h=${H}:color=white@0.5:t=2[v${i}]`).join(';');
const layout = files.map((f, i) => `${(i % c) * +w}_${Math.floor(i / c) * H}`).join('|');
fc += ';' + files.map((f, i) => `[v${i}]`).join('') + `xstack=inputs=${files.length}:layout=${layout}:fill=black[o]`;
args.push('-filter_complex', fc, '-map', '[o]', '-frames:v', '1', resolve(out));
execFileSync('ffmpeg', args);
console.log(out, files.join(' '));
