// node tools/build.mjs   bundles everything (three.js included) into one self-contained standing-rain.html
import * as esbuild from 'esbuild'; import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', minify: true, write: false, target: 'es2022', legalComments: 'none', alias: { 'three/addons': './node_modules/three/examples/jsm' }, supported: { 'dynamic-import': true }, logLevel: 'warning' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); const h = fs.readFileSync('index.html', 'utf8').replace(/<script type="importmap">.*?<\/script>\s*/s, '').replace(/<script type="module" src="\/src\/main.js"><\/script>/, () => `<script type="module">${js}</script>`);
fs.writeFileSync('standing-rain.html', h); console.log('standing-rain.html', (h.length / 1e6).toFixed(2) + ' MB');
