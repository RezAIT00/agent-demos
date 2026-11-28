// ASCENDANT build script (esbuild).
//   node build.mjs                  -> build everything (all *.dev.js scenes + src/main.js if present)
//   node build.mjs planet terrain   -> build only dev scenes named planet.dev.js / terrain.dev.js  ("game" = src/main.js)
//   node build.mjs game --dev       -> game build without minify
// Dev scene  src/**/NAME.dev.js  ->  dist/dev/NAME.html     (NAME must be unique across the repo)
// Game       src/main.js         ->  dist/ascendant.html    (single self-contained file, works from file://)
// Workers:   import makeWorker from './thing.worker.js?worker';  const w = makeWorker();   (bundled + inlined as a Blob worker)
// Text:      import src from './x.glsl';  (.glsl .vert .frag .txt are imported as strings)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const dev = argv.includes('--dev');
const names = argv.filter((a) => !a.startsWith('--'));

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const workerPlugin = {
  name: 'inline-worker',
  setup(build) {
    build.onResolve({ filter: /\?worker$/ }, (a) => ({
      path: path.resolve(a.resolveDir, a.path.replace(/\?worker$/, '')),
      namespace: 'worker-ns',
    }));
    build.onLoad({ filter: /.*/, namespace: 'worker-ns' }, async (a) => {
      const r = await esbuild.build({
        entryPoints: [a.path], bundle: true, write: false, format: 'iife', platform: 'browser',
        target: 'es2022', minify: !dev, legalComments: 'none', logLevel: 'silent',
        loader: { '.glsl': 'text', '.txt': 'text', '.json': 'json' },
      });
      const code = r.outputFiles[0].text;
      return {
        loader: 'js',
        contents:
          `const SRC = ${JSON.stringify(code)};\nlet url = null;\n` +
          `export default function makeWorker(opts) { url = url || URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })); return new Worker(url, opts); }\n` +
          `export const workerSource = SRC;\n`,
      };
    });
  },
};

function htmlPage(title, js) {
  const safe = js.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:system-ui,Segoe UI,sans-serif}canvas{display:block}</style></head><body><script>${safe}</script></body></html>`;
}

async function bundle(t) {
  const r = await esbuild.build({
    entryPoints: [t.entry], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022',
    minify: t.minify, legalComments: 'none', logLevel: 'silent',
    loader: { '.glsl': 'text', '.vert': 'text', '.frag': 'text', '.txt': 'text', '.json': 'json' },
    plugins: [workerPlugin],
  });
  fs.mkdirSync(path.dirname(t.out), { recursive: true });
  fs.writeFileSync(t.out, htmlPage(t.title, r.outputFiles[0].text));
  return fs.statSync(t.out).size;
}

const targets = [];
for (const f of walk(SRC)) {
  if (f.endsWith('.dev.js')) {
    const n = path.basename(f, '.dev.js');
    targets.push({ name: n, title: 'ASCENDANT dev: ' + n, entry: f, out: path.join(DIST, 'dev', n + '.html'), minify: false });
  }
}
const main = path.join(SRC, 'main.js');
if (fs.existsSync(main)) targets.push({ name: 'game', title: 'ASCENDANT', entry: main, out: path.join(DIST, 'ascendant.html'), minify: !dev });

const sel = names.length ? targets.filter((t) => names.includes(t.name)) : targets;
if (names.length && sel.length !== new Set(names).size) {
  const missing = names.filter((n) => !targets.some((t) => t.name === n));
  if (missing.length) console.error('unknown build target(s): ' + missing.join(', ') + '  (known: ' + targets.map((t) => t.name).join(', ') + ')');
}

let failed = 0;
await Promise.all(sel.map(async (t) => {
  try {
    const size = await bundle(t);
    console.log(`built ${t.name} -> ${path.relative(ROOT, t.out)} (${(size / 1024).toFixed(0)} KB)`);
  } catch (e) {
    failed++;
    console.error(`BUILD FAILED: ${t.name}`);
    if (e.errors) console.error((await esbuild.formatMessages(e.errors, { kind: 'error', color: false, terminalWidth: 140 })).join('\n'));
    else console.error(e);
  }
}));
process.exit(failed ? 1 : 0);
