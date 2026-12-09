// Bundles src/ into the single self-contained page. three.js stays external (pinned CDN import map).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THREE_VERSION = '0.180.0';

// the score also runs in a worker: bundle it first and carry it inside the page as a string
const worker = await build({ entryPoints: [path.join(ROOT, 'src', 'audio_worker.js')], bundle: true, format: 'iife', write: false, minify: true });

const res = await build({
  define: { AUDIO_WORKER_SOURCE: JSON.stringify(worker.outputFiles[0].text) },
  entryPoints: [path.join(ROOT, 'src', 'main.js')],
  bundle: true, format: 'esm', write: false, charset: 'utf8',
  external: ['three', 'three/addons/*'],
  legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync(path.join(ROOT, 'src', 'page.html'), 'utf8');
const html = tpl.replace(/__THREE__/g, THREE_VERSION).replace('/*__BUNDLE__*/', () => js);
fs.writeFileSync(path.join(ROOT, 'the-clockmaker.html'), html);
console.log('built the-clockmaker.html', (html.length / 1024).toFixed(0), 'KB');
