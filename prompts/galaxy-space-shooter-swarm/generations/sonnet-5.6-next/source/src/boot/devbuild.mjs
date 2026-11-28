// Integration build (WP-INT):  node src/boot/devbuild.mjs [--min] [--strict] [--out dist/ascendant.html]
// 1) tries the STRICT build (same esbuild config as build.mjs). 2) if that fails, rebuilds TOLERANTLY: any unresolvable relative import or file with a
// syntax error is replaced by a stub that throws a clear "[stubbed] ..." error when the module is first initialised - main.js loads every WP through
// try/catch, so one WP's half-written file only disables that WP (it never breaks the build). Prints exactly what was stubbed.
// The official freeze build is plain `node build.mjs game` and MUST be strict-green.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const MIN = argv.includes('--min');
const STRICT_ONLY = argv.includes('--strict');
const outArg = argv.indexOf('--out');
const OUT = path.resolve(ROOT, outArg >= 0 ? argv[outArg + 1] : 'dist/ascendant.html');
const ENTRY = path.join(ROOT, 'src', 'main.js');
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const LOADERS = { '.glsl': 'text', '.vert': 'text', '.frag': 'text', '.txt': 'text', '.json': 'json' };

function tolerantPlugin(stubs) {
  return {
    name: 'tolerant',
    setup(build) {
      build.onResolve({ filter: /^\.{1,2}\// }, async (args) => {
        if (args.pluginData && args.pluginData.tolerant) return undefined;
        if (/\?worker$/.test(args.path)) return undefined; // worker plugin handles it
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

function workerPlugin(tolerant, stubs) {
  return {
    name: 'inline-worker',
    setup(build) {
      build.onResolve({ filter: /\?worker$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?worker$/, '')), namespace: 'worker-ns' }));
      build.onLoad({ filter: /.*/, namespace: 'worker-ns' }, async (a) => {
        try {
          const r = await esbuild.build({
            entryPoints: [a.path], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: MIN, legalComments: 'none', logLevel: 'silent',
            loader: LOADERS, plugins: tolerant ? [tolerantPlugin(stubs)] : [],
          });
          const code = r.outputFiles[0].text;
          return { loader: 'js', contents: `const SRC = ${JSON.stringify(code)};\nlet url = null;\nexport default function makeWorker(opts) { url = url || URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })); return new Worker(url, opts); }\nexport const workerSource = SRC;\n` };
        } catch (e) {
          if (!tolerant) throw e;
          const reason = `worker ${rel(a.path)} failed to build: ${String(e.message).split('\n')[0]}`;
          stubs.push(reason);
          return { loader: 'js', contents: `export default function makeWorker() { throw new Error(${JSON.stringify('[stubbed] ' + reason)}); }\nexport const workerSource = '';\n` };
        }
      });
    },
  };
}

async function run(tolerant, write = true) {
  const stubs = [];
  const r = await esbuild.build({
    entryPoints: [ENTRY], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: MIN, legalComments: 'none', logLevel: 'silent',
    loader: LOADERS, plugins: [workerPlugin(tolerant, stubs), ...(tolerant ? [tolerantPlugin(stubs)] : [])],
  });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ASCENDANT</title><style>html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:system-ui,Segoe UI,sans-serif}canvas{display:block}</style></head><body><script>${js}</script></body></html>`;
  if (write) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, html); }
  return { size: html.length, stubs: [...new Set(stubs)] };
}

const t0 = Date.now();
const fmt = async (e) => (e.errors ? (await esbuild.formatMessages(e.errors, { kind: 'error', color: false, terminalWidth: 140 })).join('\n') : String(e));
let res, mode, strictNote = '';
if (STRICT_ONLY) {
  try { res = await run(false, true); mode = 'STRICT'; } catch (e) { console.error('STRICT BUILD FAILED\n' + (await fmt(e))); process.exit(1); }
} else {
  // default: tolerant (missing/broken WP files become throwing stubs; no runtime 404s). A dry strict build reports what the freeze build would do.
  try { const s = await run(false, false); strictNote = 'strict build: PASS' + (s.stubs.length ? '' : ''); }
  catch (e) { strictNote = 'strict build: FAIL\n' + (await fmt(e)).split('\n').slice(0, 12).join('\n'); }
  try { res = await run(true, true); mode = 'TOLERANT'; }
  catch (e2) { console.error('TOLERANT BUILD FAILED too: ' + (await fmt(e2))); process.exit(1); }
}
console.log(`${mode} build ok -> ${rel(OUT)} (${(res.size / 1024).toFixed(0)} KB, ${Date.now() - t0} ms)`);
if (strictNote) console.log(strictNote);
if (res.stubs.length) { console.log('STUBBED (' + res.stubs.length + '):'); for (const s of res.stubs) console.log('  - ' + s); }
fs.mkdirSync(path.join(ROOT, '_orchestration'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '_orchestration', 'int_buildlog.txt'), `${new Date().toTimeString().slice(0, 8)} ${mode} ${(res.size / 1024).toFixed(0)} KB ${strictNote.split('\n')[0]}\n${res.stubs.map((s) => 'STUB ' + s).join('\n')}\n`);
