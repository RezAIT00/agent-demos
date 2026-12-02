// Joins the ES modules in src/ into the single self-contained orchestra.html (three.js comes from the CDN).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORDER = ['math', 'layout', 'score', 'physics', 'solver', 'machine', 'film', 'synth', 'textures', 'scene', 'post', 'main'];
const external = new Set();
let out = '';

for (const name of ORDER) {
  let src = fs.readFileSync(path.join(root, 'src', name + '.js'), 'utf8').replace(/\r\n/g, '\n');
  const imports = [];
  src = src.replace(/^import\s+([\s\S]*?)\s+from\s+'([^']+)';[^\n]*\n/gm, (whole, what, from) => {
    if (!from.startsWith('./')) { external.add(`import ${what} from '${from}';`); return ''; }
    const mod = '__' + from.slice(2, -3);
    const star = /^\*\s+as\s+(\w+)$/.exec(what.trim());
    imports.push(star ? `const ${star[1]} = ${mod};` : `const ${what.replace(/\s+/g, ' ')} = ${mod};`);
    return '';
  });
  const names = [];
  // `export const A = 0, B = 1;` lines declare several names at once
  src = src.replace(/^export const ((?:\w+ = \d+, )+\w+ = \d+);/gm, (whole, list) => {
    for (const m of list.matchAll(/(\w+) =/g)) names.push(m[1]);
    return `const ${list};`;
  });
  src = src.replace(/^export \{([^}]*)\};\n?/gm, (whole, list) => { for (const n of list.split(',')) if (n.trim()) names.push(n.trim()); return ''; });
  src = src.replace(/^export (async function|function|const|let|class) (\w+)/gm, (whole, kind, id) => { names.push(id); return `${kind} ${id}`; });
  if (/^export /m.test(src)) throw new Error('unhandled export in ' + name);
  out += `\n// ============================== ${name}.js\nconst __${name} = (() => {\n${imports.join('\n')}\n${src.trim()}\nreturn { ${[...new Set(names)].join(', ')} };\n})();\n`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brass Orrery</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; font: 13px/1.4 system-ui, sans-serif; color: #d9c49a; }
  canvas { display: block; touch-action: none; cursor: grab; }
  #load { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 220px; text-align: center; letter-spacing: .08em; }
  #load i { display: block; height: 2px; margin-top: 10px; background: #3a2d18; }
  #load b { display: block; height: 2px; width: 0; background: #e0ae58; }
  #hint { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); padding: 7px 16px; border: 1px solid #5a4524; border-radius: 20px; background: rgba(8,6,3,.7); white-space: nowrap; opacity: 0; transition: opacity .5s; pointer-events: none; }
</style>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
} }
</script>
</head>
<body>
<canvas id="view"></canvas>
<div id="load">tuning the machine<i><b id="bar"></b></i></div>
<div id="hint">click or press a key for sound &middot; drag to orbit &middot; scroll to zoom &middot; click an instrument to fire at it &middot; R restarts</div>
<script type="module">
${[...external].join('\n')}
${out}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'orchestra.html'), html);
console.log('orchestra.html', (html.length / 1024).toFixed(1), 'kB');
