import fs from 'node:fs';
const dir = 'src';
const parts = fs.readdirSync(dir).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const src = parts.map(f => `\n/* ---- ${f} ---- */\n` + fs.readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
const tpl = fs.readFileSync(`${dir}/template.html`, 'utf8');
fs.writeFileSync('post-asi.html', tpl.replace('/*SRC*/', () => src));
console.log('built post-asi.html', (src.length / 1024).toFixed(0) + ' KB from', parts.length, 'parts');
