// Dev tool: tile images into a contact sheet.  usage: node tools/sheet.mjs out.png cols cellW img1 img2 ...
import { execFileSync } from 'node:child_process';
const [out, colsArg, cellArg, ...imgs] = process.argv.slice(2);
const cols = +colsArg, cw = +cellArg, ch = Math.round((cw * 9) / 16);
const args = ['-hide_banner', '-loglevel', 'error', '-y'];
for (const f of imgs) args.push('-i', f);
const chains = imgs.map((_, i) => `[${i}:v]scale=${cw}:${ch},pad=${cw + 4}:${ch + 4}:2:2:color=0x404040[a${i}]`);
const layout = imgs.map((_, i) => `${(i % cols) * (cw + 4)}_${Math.floor(i / cols) * (ch + 4)}`).join('|');
const filter = imgs.length === 1 ? chains[0].replace('[a0]', '[o]') : `${chains.join(';')};${imgs.map((_, i) => `[a${i}]`).join('')}xstack=inputs=${imgs.length}:layout=${layout}:fill=0x000000[o]`;
args.push('-filter_complex', filter, '-map', '[o]', '-frames:v', '1', out);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('sheet', out);
