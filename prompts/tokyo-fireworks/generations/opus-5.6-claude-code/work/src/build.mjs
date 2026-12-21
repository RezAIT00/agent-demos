import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'));
const order = ['a0_glyph.js', 'a_core.js', 'e_shaders.js', 'f_render.js', 'b1_land.js', 'b2_landmarks.js', 'b3_city.js', 'c_dyn.js', 'd_show.js', 'h_main.js', 'i_live.js'];
const js = order.filter(f => fs.existsSync(path.join(dir, f))).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const shell = fs.readFileSync(path.join(dir, 'shell.html'), 'utf8'); const out = path.resolve(dir, '../../tokyo-fireworks.html'); fs.writeFileSync(out, shell.replace('/*__SOUND__*/', () => fs.readFileSync(path.join(dir, 'g_audio.js'), 'utf8')).replace('/*__CODE__*/', () => js)); console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
