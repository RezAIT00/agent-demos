// Bundles src/ into the single self-contained world-slices-xl.html.
import * as esbuild from 'esbuild';
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const THREE_VERSION = '0.180.0';

const worker = await esbuild.build({
  entryPoints: [join(root, 'src/terrain/worker.js')], bundle: true, write: false, format: 'iife', minify: true, target: 'es2022',
});
// the live page synthesises its sounds in a worker of its own
const sound = await esbuild.build({
  entryPoints: [join(root, 'src/audio/worker.js')], bundle: true, write: false, format: 'iife', minify: true, target: 'es2022',
});
const main = await esbuild.build({
  entryPoints: [join(root, 'src/main.js')], bundle: true, write: false, format: 'esm', target: 'es2022',
  external: ['three', 'three/addons/*'], charset: 'utf8', legalComments: 'none',
  define: { __WORKER__: JSON.stringify(worker.outputFiles[0].text), __SOUND_WORKER__: JSON.stringify(sound.outputFiles[0].text) },
});

const js = main.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = readFileSync(join(root, 'src/page.html'), 'utf8');
const importMap = JSON.stringify({
  imports: {
    three: `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`,
    'three/addons/': `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/`,
  },
});
const html = template.replace('__IMPORTMAP__', () => importMap).replace('__SCRIPT__', () => js);
writeFileSync(join(root, 'world-slices-xl.html'), html);
console.log(`built world-slices-xl.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
