// pure-code audit of the shipped HTML: node tools/audit.js  (prints a report; exit code 1 on a finding)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), file = path.join(ROOT, 'prismhold-realms.html');
const html = fs.readFileSync(file, 'utf8');
const findings = [], notes = [];
const lines = html.split('\n');
// 1. external references: only the three.js module is allowed
const urls = [...html.matchAll(/https?:\/\/[^\s'"`)<>]+/g)].map(m => m[0]);
const uniq = [...new Set(urls)];
const allowed = (u) => /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\//.test(u) || /^https?:\/\/www\.w3\.org\//.test(u);
for (const u of uniq) if (!allowed(u)) findings.push('external URL: ' + u);
notes.push('external URLs found: ' + uniq.length + ' (' + uniq.filter(allowed).join(', ') + ')');
// 2. data URIs, base64, blobs of binary
const dataUris = html.match(/data:[a-z]+\/[a-z0-9.+-]+;base64,/gi) || [];
if (dataUris.length) findings.push(dataUris.length + ' base64 data URIs');
notes.push('base64 data URIs: ' + dataUris.length);
const longB64 = html.match(/[A-Za-z0-9+\/]{400,}={0,2}/g) || [];
if (longB64.length) findings.push(longB64.length + ' long base64-looking runs, first: ' + longB64[0].slice(0, 60));
notes.push('long base64-like runs (>=400 chars): ' + longB64.length);
// 3. loaders and fetches of assets
const loaders = [];
lines.forEach((l, i) => { if (/(new\s+(GLTFLoader|TextureLoader|FontLoader|AudioLoader|ImageLoader|FileLoader)|\.load\(\s*['"`]|fetch\(\s*['"`]|new\s+Audio\(|new\s+Image\(\)\.src|<img\s|<audio\s|<video\s|<link\s+rel=["']?stylesheet|@import|@font-face)/.test(l)) loaders.push((i + 1) + ': ' + l.trim().slice(0, 140)); });
if (loaders.length) findings.push('possible asset loaders: ' + loaders.slice(0, 5).join(' | '));
notes.push('asset loader / fetch / media tags: ' + loaders.length);
// 4. huge numeric arrays (pre-baked tables)
const arrays = []; const re = /\[\s*(?:-?\d+(?:\.\d+)?\s*,\s*){200,}-?\d+(?:\.\d+)?\s*\]/g; let m;
while ((m = re.exec(html))) arrays.push(m[0].length);
if (arrays.length) findings.push(arrays.length + ' numeric array literals with 200+ numbers (largest ' + Math.max(...arrays) + ' chars)');
notes.push('numeric array literals with 200+ numbers: ' + arrays.length);
// 5. Math.random and wall-clock seeds
const rnd = []; lines.forEach((l, i) => { if (/Math\.random\s*\(/.test(l)) rnd.push((i + 1) + ': ' + l.trim().slice(0, 120)); });
if (rnd.length) findings.push('Math.random: ' + rnd.slice(0, 5).join(' | '));
notes.push('Math.random calls: ' + rnd.length);
const seedsFromTime = []; lines.forEach((l, i) => { if (/(Date\.now|new Date\(\))/.test(l) && /(seed|rng)/i.test(l)) seedsFromTime.push((i + 1) + ': ' + l.trim().slice(0, 120)); });
notes.push('clock-derived seeds: ' + seedsFromTime.length + (seedsFromTime.length ? ' [' + seedsFromTime.join(' | ') + ']' : ''));
// 6. third-party noise / physics / audio libraries
const libs = /(simplex-noise|SimplexNoise|perlin|cannon-es|cannon\.js|ammo\.js|rapier|oimo|matter-js|Tone\.js|howler|PerlinNoise|noisejs|seedrandom|alea\b)/i;
const libHits = []; lines.forEach((l, i) => { if (libs.test(l)) libHits.push((i + 1) + ': ' + l.trim().slice(0, 120)); });
if (libHits.length) findings.push('library names: ' + libHits.slice(0, 5).join(' | '));
notes.push('noise/physics/audio library names: ' + libHits.length);
// 7. imports: only three
const imports = [...html.matchAll(/import\s+(?:[^'"]*from\s+)?['"]([^'"]+)['"]/g)].map(m => m[1]);
const importMap = html.match(/<script type="importmap">[\s\S]*?<\/script>/);
notes.push('imports: ' + JSON.stringify([...new Set(imports)]) + (importMap ? '; import map ' + importMap[0].replace(/\s+/g, ' ').slice(0, 200) : ''));
for (const i of imports) if (!/^three(\/|$)/.test(i)) findings.push('import of ' + i);
// 8. other games' names
const names = /(minecraft|mojang|creeper|enderman|notch|terraria|roblox|fortnite|zelda|nintendo|pokemon|mario)/i;
const nameHits = []; lines.forEach((l, i) => { if (names.test(l)) nameHits.push((i + 1) + ': ' + l.trim().slice(0, 120)); });
if (nameHits.length) findings.push('other games names: ' + nameHits.slice(0, 5).join(' | '));
notes.push('other-game names: ' + nameHits.length);
console.log('file: ' + file + ' (' + (html.length / 1024).toFixed(0) + ' KB, ' + lines.length + ' lines)');
for (const n of notes) console.log('  ' + n);
console.log(findings.length ? 'FINDINGS:\n  ' + findings.join('\n  ') : 'AUDIT CLEAN');
process.exit(findings.length ? 1 : 0);
