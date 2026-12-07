import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', '.cache', 'path_check.bundle.mjs');
await esbuild.build({ entryPoints: [path.join(here, 'path_check.entry.mjs')], bundle: true, platform: 'node', format: 'esm',
  outfile: out, nodePaths: [path.join(here, 'node_modules')], logLevel: 'warning' });
process.chdir(path.join(here, '..'));
await import(pathToFileURL(out).href);
