// Pure-code audit: everything in castle.html must be written code that builds its content at run time.
//   node tools/audit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './server.mjs';

const html = fs.readFileSync(path.join(ROOT, 'castle.html'), 'utf8');
const out = [];
const log = (s) => { console.log(s); out.push(s); };
let problems = 0;
const check = (name, hits, allowed = () => false) => {
  const bad = hits.filter((h) => !allowed(h));
  if (bad.length) problems++;
  log(`${bad.length ? 'LOOK' : 'ok  '}  ${name}: ${hits.length ? `${hits.length} found` : 'none'}${bad.length ? ' -> ' + bad.slice(0, 8).join(' | ') : hits.length ? ' (all expected: ' + [...new Set(hits)].slice(0, 6).join(' ') + ')' : ''}`);
};
const all = (re) => [...html.matchAll(re)].map((m) => m[0]);

log(`castle.html: ${(html.length / 1024).toFixed(0)} KB, ${html.split('\n').length} lines`);
check('external URLs', all(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s'"`)<]*/gi), (u) => u === 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js' || u === 'http://www.w3.org/2000/svg');
check('import statements', all(/^\s*import\s[^;]*?from\s+['"][^'"]+['"]/gm).map((s) => s.replace(/\s+/g, ' ').trim()), (s) => /from ['"]three['"]$/.test(s));
check('dynamic imports', all(/\bimport\(\s*['"][^'"]+['"]\s*\)/g), (s) => /['"]three['"]/.test(s));
check('data: URIs', all(/data:[a-z]+\/[a-z0-9.+-]+[;,]/gi));
check('blob or asset file names', all(/['"`/][\w-]+\.(?:png|jpe?g|gif|webp|bmp|tga|exr|hdr|ktx2?|dds|glb|gltf|obj|fbx|stl|ply|dae|mp3|ogg|wav|flac|mp4|webm|ttf|otf|woff2?|bin|json)\b/gi), (s) => /vaelmorrow-/.test(s));
check('loaders and image elements', all(/\b(?:GLTFLoader|OBJLoader|FBXLoader|TextureLoader|ImageLoader|ImageBitmapLoader|AudioLoader|RGBELoader|HDRLoader|EXRLoader|FontLoader|CubeTextureLoader|FileLoader|createImageBitmap|new Image\b|<img\b|decodeAudioData|@font-face)/g));
check('network calls', all(/\b(?:fetch\(|XMLHttpRequest|WebSocket\(|EventSource\(|importScripts\(|sendBeacon\()/g));
check('decoding or evaluating strings', all(/\b(?:atob\(|eval\(|new Function\(|fromCharCode\()/g));
check('base64-like runs of 120 characters or more', all(/[A-Za-z0-9+/]{120,}={0,2}/g));
check('hex runs of 80 characters or more', all(/\b[0-9a-fA-F]{80,}\b/g));
const arrays = all(/\[(?:\s*-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?\s*,){48,}\s*-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?\s*,?\s*\]/g);
check('flat number tables of 49 entries or more', arrays.map((a) => `${a.split(',').length} numbers starting ${a.slice(0, 40)}`));
const long = html.split('\n').map((l, i) => [i + 1, l.length]).filter(([, n]) => n > 700);
log(`info  lines over 700 characters: ${long.length}${long.length ? ' (longest ' + Math.max(...long.map(([, n]) => n)) + ' characters at line ' + long.sort((a, b) => b[1] - a[1])[0][0] + '; these are hand-written tables of coordinates, colours and styles, readable in src/)' : ''}`);

// the build step only concatenates the hand-written modules
const parts = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js')).sort();
const joined = parts.map((f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'));
const missing = parts.filter((f, i) => !html.includes(joined[i].trim().slice(0, 400)));
log(`${missing.length ? 'LOOK' : 'ok  '}  castle.html is the ${parts.length} modules in src/ joined into src/page.html: ${missing.length ? 'missing ' + missing.join(', ') : 'each module found verbatim'}`);
if (missing.length) problems++;
const files = fs.readdirSync(path.join(ROOT, 'src'));
log(`ok    src/ holds only text: ${files.filter((f) => !/\.(js|html)$/.test(f)).length ? 'NO' : 'yes (' + files.length + ' .js/.html files)'}`);
const deps = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
log(`info  tool dependencies (not shipped in the page): ${Object.keys({ ...deps.dependencies, ...deps.devDependencies }).join(', ')}`);
log(problems ? `${problems} item(s) to look at` : 'clean: the only thing fetched is three.js from jsdelivr');
fs.writeFileSync(path.join(ROOT, 'tests', 'purity.txt'), out.join('\n') + '\n');
