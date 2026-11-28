// WP-I tolerant game build for showcase iteration:  node src/showcase/i_build.mjs [--min] [--out dist/dev/i_game.html]
// Same idea as src/boot/devbuild.mjs (any unresolvable import / syntax-broken file becomes a throwing stub, main.js loads every WP in try/catch) but it never touches
// dist/ascendant.html or _orchestration/int_buildlog.txt, so showcase work cannot disturb the integrator.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const MIN = argv.includes('--min');
const oi = argv.indexOf('--out');
const OUT = path.resolve(ROOT, oi >= 0 ? argv[oi + 1] : 'dist/dev/i_game.html');
const ENTRY = path.join(ROOT, 'src', 'main.js');
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const LOADERS = { '.glsl': 'text', '.vert': 'text', '.frag': 'text', '.txt': 'text', '.json': 'json' };
const stubs = [];

function tolerantPlugin() {
  return {
    name: 'tolerant',
    setup(build) {
      build.onResolve({ filter: /^\.{1,2}\// }, async (args) => {
        if (args.pluginData && args.pluginData.tolerant) return undefined;
        if (/\?worker$/.test(args.path)) return undefined;
        const r = await build.resolve(args.path, { resolveDir: args.resolveDir, kind: args.kind, importer: args.importer, namespace: args.namespace, pluginData: { tolerant: true } });
        if (r.errors.length) {
          const reason = `missing import '${args.path}' from ${args.importer ? rel(args.importer) : '?'}`;
          stubs.push(reason);
          return { path: path.join(args.resolveDir, args.path), namespace: 'stub', pluginData: { reason } };
        }
        return { path: r.path, namespace: r.namespace, external: r.external, sideEffects: r.sideEffects, suffix: r.suffix };
      });
      build.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: `throw new Error(${JSON.stringify('[stubbed] ' + a.pluginData.reason)});`, loader: 'js' }));
      build.onLoad({ filter: /\.js$/, namespace: 'file' }, async (a) => {
        if (a.path.includes('node_modules')) return undefined;
        const src = await fs.promises.readFile(a.path, 'utf8');
        try { await esbuild.transform(src, { loader: 'js', target: 'es2022', logLevel: 'silent' }); return undefined; }
        catch (e) {
          const m = (e.errors && e.errors[0] && `${e.errors[0].text} (line ${e.errors[0].location && e.errors[0].location.line})`) || e.message;
          const reason = `syntax error in ${rel(a.path)}: ${m}`;
          stubs.push(reason);
          return { contents: `throw new Error(${JSON.stringify('[stubbed] ' + reason)});`, loader: 'js' };
        }
      });
    },
  };
}
function workerPlugin() {
  return {
    name: 'inline-worker',
    setup(build) {
      build.onResolve({ filter: /\?worker$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?worker$/, '')), namespace: 'worker-ns' }));
      build.onLoad({ filter: /.*/, namespace: 'worker-ns' }, async (a) => {
        try {
          const r = await esbuild.build({ entryPoints: [a.path], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: MIN, legalComments: 'none', logLevel: 'silent', loader: LOADERS, plugins: [tolerantPlugin()] });
          const code = r.outputFiles[0].text;
          return { loader: 'js', contents: `const SRC = ${JSON.stringify(code)};\nlet url = null;\nexport default function makeWorker(opts) { url = url || URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })); return new Worker(url, opts); }\nexport const workerSource = SRC;\n` };
        } catch (e) {
          const reason = `worker ${rel(a.path)} failed to build: ${String(e.message).split('\n')[0]}`;
          stubs.push(reason);
          return { loader: 'js', contents: `export default function makeWorker() { throw new Error(${JSON.stringify('[stubbed] ' + reason)}); }\nexport const workerSource = '';\n` };
        }
      });
    },
  };
}

const t0 = Date.now();
try {
  const r = await esbuild.build({ entryPoints: [ENTRY], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: MIN, legalComments: 'none', logLevel: 'silent', loader: LOADERS, plugins: [workerPlugin(), tolerantPlugin()] });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ASCENDANT showcase</title><style>html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:system-ui,Segoe UI,sans-serif}canvas{display:block}</style></head><body><script>${js}</script></body></html>`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, html);
  console.log(`built ${rel(OUT)} (${(html.length / 1024).toFixed(0)} KB, ${Date.now() - t0} ms)`);
  const u = [...new Set(stubs)]; if (u.length) { console.log('STUBBED (' + u.length + '):'); for (const s of u) console.log('  - ' + s); }
} catch (e) { console.error('BUILD FAILED: ' + (e.errors ? (await esbuild.formatMessages(e.errors, { kind: 'error', color: false, terminalWidth: 140 })).join('\n') : e)); process.exit(1); }
