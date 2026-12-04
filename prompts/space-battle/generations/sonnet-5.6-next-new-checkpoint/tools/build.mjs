// Concatenate src/*.js modules into the single self-contained battle.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const order = (process.argv[2] ? process.argv[2].split(',') : [
  'util', 'glsl', 'core', 'sky', 'planet', 'geo', 'materials', 'kharr', 'veyl', 'rocks',
  'lighting', 'fx_particles', 'fx_volume', 'fx_beams', 'fx_shields', 'fx_special',
  'world', 'battle', 'pose', 'post', 'shots', 'engine', 'audio', 'ui', 'main',
]);
const outName = process.argv[3] || 'battle.html';
const template = fs.readFileSync(path.join(root, 'src', 'template.html'), 'utf8');
let code = '';
for (const name of order) {
  const file = path.join(root, 'src', name + '.js');
  if (!fs.existsSync(file)) {
    console.warn('skip missing', name);
    continue;
  }
  code += `\n//==================== ${name}.js ====================\n` + fs.readFileSync(file, 'utf8');
}
if (code.includes('</script')) throw new Error('source contains a closing script tag');
const html = template.replace('/*__CODE__*/', () => code);
fs.writeFileSync(path.join(root, outName), html);
console.log('wrote', outName, (html.length / 1024).toFixed(0) + ' KB', html.split('\n').length + ' lines');
