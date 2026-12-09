import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export async function buildBundle(options = {}) {
  const entry = options.entry || path.join(ROOT_DIR, 'src', 'main.js');
  const cssPath = options.css || path.join(ROOT_DIR, 'src', 'ui', 'overlay.css');
  const outPath = options.out || path.join(ROOT_DIR, 'world-slices-xl.html');
  const minify = Boolean(options.minify);

  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    external: ['three', 'three/*'],
    write: false,
    minify,
    sourcemap: false,
    logLevel: 'warning',
  });

  if (!result.outputFiles || result.outputFiles.length === 0) {
    throw new Error('esbuild produced no outputFiles');
  }

  const rawJs = result.outputFiles[0].text;
  const escapedJs = rawJs.replace(/<\/script/gi, '<\\/script');

  let cssContent = '';
  if (fs.existsSync(cssPath)) {
    cssContent = fs.readFileSync(cssPath, 'utf8');
  }

  const importMap = {
    imports: {
      three: 'https://cdn.jsdelivr.net/npm/three@0.174.0/build/three.module.js',
      'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.174.0/examples/jsm/',
    },
  };

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>World Slices XL</title>
  <style>
${cssContent}
  </style>
  <script type="importmap">
${JSON.stringify(importMap, null, 2)}
  </script>
</head>
<body>
  <script type="module">
${escapedJs}
  </script>
</body>
</html>
`;

  fs.writeFileSync(outPath, html, 'utf8');
  const sizeMB = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`[build] Wrote ${outPath} (${sizeMB} MB)`);
  return { outPath, bytes: Buffer.byteLength(html, 'utf8') };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const minify = process.argv.includes('--minify');
  buildBundle({ minify }).catch((err) => {
    console.error('[build] Failed:', err);
    process.exit(1);
  });
}
