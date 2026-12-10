// extracts the module script from ../one-cut.html and syntax-checks it with node --check
import fs from 'fs'; import { execFileSync } from 'child_process';
const html = fs.readFileSync('../one-cut.html', 'utf8');
const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
fs.writeFileSync('test/_check.mjs', m[1].replace(/^\s*import .*$/mg, ''));
try { execFileSync(process.execPath, ['--check', 'test/_check.mjs'], { stdio: 'inherit' }); console.log('syntax OK'); } catch { process.exit(1); }
