#!/usr/bin/env node
// Bundles src/ into one self-contained HTML file. three and three/addons stay external
// (import map to jsDelivr at a pinned version).
//
//   node tools/build.mjs                          -> rez/grand.html with every area that exists
//   node tools/build.mjs --modules instrument     -> only that area (plus all shared spine modules)
//   node tools/build.mjs --out scratch/x/a.html
//   node tools/build.mjs --test                   -> src/render/testscene.js instead of the areas
//   node tools/build.mjs --strict                 -> any broken or failing area is an error
//   node tools/build.mjs --no-minify
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THREE_VERSION = '0.180.0';
const CDN = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}`;
const EXTERNAL = ['three', 'three/addons/*', 'three/examples/*'];
// never read a tsconfig.json from a parent folder (there is an unrelated one above this project)
const NO_TSCONFIG = { tsconfigRaw: '{}' };
const AREAS = ['instrument', 'city', 'reveal'];
const SHARED = {
  constants: 'src/core/constants.js',
  rng: 'src/core/rng.js',
  scale: 'src/piano-data/scale.js',
  layout: 'src/piano-data/layout.js',
  score: 'src/score/score.js',
  time: 'src/score/time.js',
  physics: 'src/physics/index.js',
  hammer: 'src/physics/hammer.js',
  strings: 'src/physics/strings.js',
  gpu: 'src/physics/gpu.js',
  kinematics: 'src/physics/kinematics.js',
  storyboard: 'src/film/storyboard.js',
  camera: 'src/film/camera.js',
};
// Optional modules that --modules can leave out.
const EXTRA = { audio: 'src/audio/index.js', live: 'src/live/index.js' };

const posix = (p) => p.split(path.sep).join('/');
const abs = (p) => posix(path.join(ROOT, p));

/** `import src from './x.js?worker'` gives the bundled worker/worklet source as a string. */
const workerPlugin = {
  name: 'grand-worker',
  setup(b) {
    b.onResolve({ filter: /\?worker$/ }, (a) => ({
      path: path.resolve(a.resolveDir, a.path.replace(/\?worker$/, '')),
      namespace: 'grand-worker',
    }));
    b.onLoad({ filter: /.*/, namespace: 'grand-worker' }, async (a) => {
      // Workers have no import map, so everything (three included) is bundled in.
      const r = await esbuild.build({
        entryPoints: [a.path], ...NO_TSCONFIG, bundle: true, write: false, format: 'iife', target: 'es2022',
        minify: true, metafile: true, logLevel: 'silent', absWorkingDir: ROOT,
      });
      return {
        contents: r.outputFiles[0].text,
        loader: 'text',
        watchFiles: Object.keys(r.metafile.inputs).map((f) => path.resolve(ROOT, f)),
      };
    });
  },
};

async function compiles(file) {
  try {
    await esbuild.build({
      entryPoints: [file], ...NO_TSCONFIG, bundle: true, write: false, format: 'esm', target: 'es2022',
      external: EXTERNAL, logLevel: 'silent', plugins: [workerPlugin], absWorkingDir: ROOT,
    });
    return null;
  } catch (e) {
    const msgs = (e.errors || []).slice(0, 5).map((m) => {
      const l = m.location;
      return `${l ? `${l.file}:${l.line}:${l.column} ` : ''}${m.text}`;
    });
    return msgs.length ? msgs : [String(e.message || e)];
  }
}

export async function build({ modules = null, out = 'grand.html', test = false, strict = false, minify = true, quiet = false } = {}) {
  const included = [];
  const broken = [];
  const missing = [];
  const pick = async (name, rel) => {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) return false;
    const errors = await compiles(file);
    if (errors) {
      broken.push({ name, rel, errors });
      return false;
    }
    included.push(name);
    return true;
  };

  const lines = [];
  const shared = {};
  for (const [name, rel] of Object.entries(SHARED)) {
    if (await pick(name, rel)) {
      lines.push(`import * as m_${name} from ${JSON.stringify(abs(rel))};`);
      shared[name] = `m_${name}`;
    }
  }
  for (const [name, rel] of Object.entries(EXTRA)) {
    if (modules && !modules.includes(name)) continue;
    if (await pick(name, rel)) {
      lines.push(`import * as m_${name} from ${JSON.stringify(abs(rel))};`);
      shared[name] = `m_${name}`;
    }
  }
  const areas = [];
  if (test) {
    const rel = 'src/render/testscene.js';
    if (await pick('testscene', rel)) {
      lines.push(`import * as a_testscene from ${JSON.stringify(abs(rel))};`);
      areas.push('testscene');
    }
  } else {
    for (const name of AREAS) {
      if (modules && !modules.includes(name)) continue;
      const rel = `src/${name}/index.js`;
      if (!fs.existsSync(path.join(ROOT, rel))) {
        missing.push(name);
        continue;
      }
      if (await pick(name, rel)) {
        lines.push(`import * as a_${name} from ${JSON.stringify(abs(rel))};`);
        areas.push(name);
      }
    }
  }

  for (const b of broken) {
    console.error(`[build] ${strict ? 'ERROR' : 'WARNING'}: ${b.rel} does not compile${strict ? '' : ', left out of this build'}:`);
    for (const m of b.errors) console.error(`    ${m}`);
  }
  if (strict && broken.length) throw new Error('strict build: broken modules');

  const virtual = [
    ...lines,
    `export const mods = {${Object.entries(shared).map(([k, v]) => `${k}: ${v}`).join(', ')}};`,
    `export const areas = [${areas.map((n) => `{ name: ${JSON.stringify(n)}, mod: a_${n} }`).join(', ')}];`,
    `export const BUILD = ${JSON.stringify({ areas, included, test, strict })};`,
  ].join('\n');

  const virtualPlugin = {
    name: 'grand-virtual',
    setup(b) {
      b.onResolve({ filter: /^virtual:grand$/ }, () => ({ path: 'grand', namespace: 'grand-virtual' }));
      b.onLoad({ filter: /.*/, namespace: 'grand-virtual' }, () => ({ contents: virtual, loader: 'js', resolveDir: ROOT }));
    },
  };

  const result = await esbuild.build({
    ...NO_TSCONFIG,
    entryPoints: [path.join(ROOT, 'src/main.js')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    external: EXTERNAL,
    minify,
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'silent',
    absWorkingDir: ROOT,
    plugins: [virtualPlugin, workerPlugin],
  });
  const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

  const importMap = {
    imports: {
      three: `${CDN}/build/three.module.js`,
      'three/addons/': `${CDN}/examples/jsm/`,
      'three/examples/': `${CDN}/examples/`,
    },
  };
  // No words anywhere a viewer can see them: the tab title is a play glyph.
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>&#9654;</title>
<link rel="icon" href="data:,">
<style>html,body{margin:0;padding:0;background:#000;width:100%;height:100%;overflow:hidden}canvas{display:block}</style>
<script type="importmap">${JSON.stringify(importMap)}</script>
</head>
<body>
<script type="module">
${code}
</script>
</body>
</html>
`;
  const outPath = path.resolve(ROOT, out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html);
  if (!quiet) {
    console.log(`[build] ${path.relative(ROOT, outPath)} ${(html.length / 1024).toFixed(0)} KB | areas: ${areas.join(',') || 'none'} | shared: ${included.filter((n) => !areas.includes(n)).join(',') || 'none'}${missing.length ? ` | not written yet: ${missing.join(',')}` : ''}${broken.length ? ` | BROKEN: ${broken.map((b) => b.name).join(',')}` : ''}`);
  }
  return { outPath, areas, included, broken };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const val = (flag) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const modules = val('--modules') ? val('--modules').split(',').map((s) => s.trim()).filter(Boolean) : null;
  build({
    modules,
    out: val('--out') || 'grand.html',
    test: args.includes('--test'),
    strict: args.includes('--strict'),
    minify: !args.includes('--no-minify'),
  }).catch((e) => {
    console.error('[build] failed:', e.message || e);
    process.exit(1);
  });
}
