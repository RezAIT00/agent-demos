// Prismhold build: concatenates hand-written source modules into the single deliverable HTML.
// No assets are read: only .html/.css/.js source files under src/.
const fs = require('fs'), path = require('path');
const root = __dirname, src = path.join(root, 'src');
const read = p => fs.readFileSync(p, 'utf8');
const list = dir => fs.readdirSync(path.join(src, dir)).filter(f => f.endsWith('.js')).sort();
const section = (name, code) => `\n/* ${'='.repeat(100)}\n   MODULE ${name}\n   ${'='.repeat(100)} */\n${code}`;
const shared = list('shared').map(f => section('shared/' + f, read(path.join(src, 'shared', f)))).join('\n');
const main = list('main').map(f => section('main/' + f, read(path.join(src, 'main', f)))).join('\n');
const css = read(path.join(src, 'style.css'));
let html = read(path.join(src, 'page.html'));
const put = (k, v) => { const i = html.indexOf(k); if (i < 0) throw new Error('missing ' + k); html = html.slice(0, i) + v + html.slice(i + k.length); };
put('/*@@CSS@@*/', css);
put('/*@@SHARED@@*/', shared);
put('/*@@MAIN@@*/', main);
fs.writeFileSync(path.join(root, 'prismhold-realms.html'), html);
// Syntax check both script bodies so a typo fails the build rather than the page.
const vm = require('vm');
try { new vm.Script(shared, { filename: 'shared.js' }); } catch (e) { console.error(e.stack.split('\n').slice(0, 8).join('\n')); process.exit(1); }
fs.writeFileSync(path.join(root, 'work', '_main.mjs'), main);
const r = require('child_process').spawnSync(process.execPath, ['--check', path.join(root, 'work', '_main.mjs')], { encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr.split('\n').slice(0, 12).join('\n')); process.exit(1); }
console.log(`built prismhold-realms.html: ${(html.length / 1024).toFixed(0)} KB, ${html.split('\n').length} lines`);
