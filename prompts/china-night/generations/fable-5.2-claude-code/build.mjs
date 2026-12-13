// Concatenates src/p*.js (in name order) into the single self-contained china-night.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('./', import.meta.url));
const parts = readdirSync(root + 'src').filter(f => /^p\d+.*\.js$/.test(f)).sort();
const src = parts.map(f => readFileSync(root + 'src/' + f, 'utf8').replace(/^﻿/, '')).join('\n');
const html = readFileSync(root + 'src/template.html', 'utf8').replace('/*__SOURCE__*/', () => src);
writeFileSync(root + 'china-night.html', html);
console.log('built china-night.html', (html.length / 1024).toFixed(1) + ' KB from', parts.join(' '));
