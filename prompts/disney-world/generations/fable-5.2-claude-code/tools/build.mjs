// Concatenates src/* into the single self-contained disney-world.html
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const src = path.join(root, 'src');
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
const js = files.map(f => `// ───────────── ${f} ─────────────\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
const head = fs.readFileSync(path.join(src, '00-head.html'), 'utf8');
const html = head + '<script type="module">\n' + js + '\n</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(root, 'disney-world.html'), html);
// syntax check
const tmp = path.join(root, 'tools', '.check.mjs');
fs.writeFileSync(tmp, js);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); console.log('built', (html.length / 1024).toFixed(1) + ' KB,', js.split('\n').length, 'lines, syntax OK'); }
catch (e) { console.error(String(e.stderr)); process.exitCode = 1; }
finally { fs.rmSync(tmp, { force: true }); }
