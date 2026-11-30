// Concatenates src/*.js (in filename order) into the single self-contained disney-world.html.
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const files = readdirSync(src).filter((f) => f.endsWith('.js')).sort();
const bundle = files.map((f) => readFileSync(join(src, f), 'utf8')).join('\n');

// syntax check the bundle before writing the page
const check = join(root, 'tools', '.bundle.check.mjs');
writeFileSync(check, bundle);
execFileSync(process.execPath, ['--check', check], { stdio: 'inherit' });
rmSync(check);

const html = readFileSync(join(src, 'template.html'), 'utf8').replace('/*__BUNDLE__*/', () => bundle);
writeFileSync(join(root, 'disney-world.html'), html);
console.log(`built disney-world.html  ${(html.length / 1024).toFixed(0)} KB from ${files.length} sources`);
