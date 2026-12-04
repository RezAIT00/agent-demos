// concatenates src/ into one self-contained HTML file (no imports, no network, no assets)
import fs from 'fs'; import path from 'path';
const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'src');
const head = fs.readFileSync(path.join(dir, '00_head.html'), 'utf8');
const js = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => `// ---- ${f} ----\n` + fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const html = head + '"use strict";\n' + js + '\n</script>\n</body>\n</html>\n';
for (const bad of [/\bimport\s*\(/, /\bfetch\s*\(/, /XMLHttpRequest/, /Math\.random/, /data:[a-z]+\//, /https?:\/\//, /Date\.now/, /WebSocket/, /new Worker/]) if (bad.test(html)) console.warn('WARNING: found', bad);
fs.writeFileSync(path.join(dir, '..', 'titan-mech.html'), html);
console.log('titan-mech.html', html.split('\n').length, 'lines', (html.length / 1024).toFixed(0), 'KB');
