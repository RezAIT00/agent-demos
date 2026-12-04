// A helper's sandbox is a copy of src/ and tools/ under work/. This refreshes it from the main project without
// touching the files the helper owns (listed one per line in <sandbox>/OWNED.txt, e.g. src/wgsl/sea.wgsl).
//   node C:/Users/sukhl/demos/sonnet-creates-everything/tools/sync.mjs <sandboxDir>
// With --create it makes a fresh sandbox (owned files are copied too):  node tools/sync.mjs <sandboxDir> --create
import { readFileSync, readdirSync, copyFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const MAIN = 'C:/Users/sukhl/demos/sonnet-creates-everything';
const [dirArg, flag] = process.argv.slice(2);
if (!dirArg) { console.error('usage: node tools/sync.mjs <sandboxDir> [--create]'); process.exit(2); }
const dir = path.resolve(dirArg);
const create = flag === '--create';
const owned = existsSync(path.join(dir, 'OWNED.txt')) ? readFileSync(path.join(dir, 'OWNED.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
mkdirSync(path.join(dir, 'work'), { recursive: true });
let n = 0, kept = 0;
const walk = rel => {
  for (const name of readdirSync(path.join(MAIN, rel))) {
    const r = rel + '/' + name;
    if (statSync(path.join(MAIN, r)).isDirectory()) { walk(r); continue; }
    const to = path.join(dir, r);
    if (!create && owned.includes(r) && existsSync(to)) { kept++; continue; }
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(path.join(MAIN, r), to);
    n++;
  }
};
walk('src');
walk('tools');
console.log(`${dir}: ${n} files copied from the main project, ${kept} owned files left alone`);
