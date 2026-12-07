// Assemble the single self-contained HTML file from src/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SRC ? path.resolve(ROOT, process.env.SRC) : path.join(ROOT, 'src');
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8').replace(/\r\n/g, '\n');

const glsl = fs.readdirSync(path.join(SRC, 'glsl')).filter((f) => f.endsWith('.glsl')).sort();
const glslBlock = 'const GLSL = {\n' + glsl.map((f) => {
  const body = read(path.join('glsl', f));
  const name = f.replace('.glsl', '');
  // post shaders are complete programs; GLSL 3 supplies its own #version line
  return `  ${JSON.stringify(name)}: ${JSON.stringify(stripComments(body))},`;
}).join('\n') + '\n};\n';

function stripComments(s) {
  return s.replace(/^[ \t]*\/\/.*$/gm, '').replace(/\n{2,}/g, '\n');
}

const js = fs.readdirSync(path.join(SRC, 'js')).filter((f) => f.endsWith('.js')).sort();
const jsBlock = glslBlock + js.map((f) => `\n// ===== ${f} =====\n` + read(path.join('js', f))).join('\n');

let html = read('page.html');
html = html.replace('/*__CSS__*/', () => read('page.css'));
html = html.replace('<!--__BODY__-->', () => read('body.html'));
html = html.replace('//__JS__', () => jsBlock);
const OUT = process.env.OUT || 'two-hundred-ms.html';
fs.writeFileSync(path.join(ROOT, OUT), html);
console.log(`built ${OUT} (${(html.length / 1024).toFixed(0)} KB, ${glsl.length} shaders, ${js.length} scripts)`);

// syntax check the module script
const mod = html.split('<script type="module">')[1].split('</script>')[0];
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'work', 'module-check.mjs'), mod);
