// Concatenate src/ into the single self-contained kaleidoscope.html
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8').replace(/^﻿/, '');
const strip = (s) => s.replace(/^export\s+/gm, '').replace(/^import\s+.*$/gm, '');
const ORDER = ['util.js', 'geo.js', 'engine.js', 'props.js', 'sim.js', 'kaleido.js', 'post.js',
  'w_tulip.js', 'w_reef.js', 'w_lava.js', 'w_neon.js', 'w_falls.js', 'w_blossom.js', 'w_hotlake.js', 'w_desert.js',
  'fair.js', 'child.js', 'film.js', 'live.js', 'main.js'];
let code = '';
for (const f of ORDER) {
  if (!fs.existsSync(new URL('./src/' + f, import.meta.url))) { console.log('(missing ' + f + ')'); continue; }
  code += `\n// ===== ${f} =====\n` + strip(read(f));
}
const audio = fs.existsSync(new URL('./src/audio.js', import.meta.url)) ? strip(read('audio.js')) : 'function composeSoundtrack(){return null;}';
const tpl = read('page.html');
const out = tpl.replace('/*__AUDIO_SRC__*/', () => audio.replace(/<\/script/g, '<\/script')).replace('/*__CODE__*/', () => code);
fs.writeFileSync(new URL('./kaleidoscope.html', import.meta.url), out);
console.log('built kaleidoscope.html', (out.length / 1024).toFixed(0), 'KB');
