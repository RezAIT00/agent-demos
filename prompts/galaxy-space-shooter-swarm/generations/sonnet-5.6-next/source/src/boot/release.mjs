// Publish the release:  node src/boot/release.mjs
// 1) STRICT build (node build.mjs game: no tolerant plugin - any missing import / syntax error fails here), 2) copy to release/ASCENDANT.html (+ dist/ascendant_final.html),
// 3) copy README.md next to it, 4) print size + sha256 and prove the film build (src/showcase/i_build.mjs --min) bundles the SAME sources (identical script payload).
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const run = (args) => { const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') }; };
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
const payload = (html) => { const a = html.indexOf('<script>'), b = html.lastIndexOf('</script>'); return a >= 0 && b > a ? html.slice(a + 8, b) : html; };

const b = run(['build.mjs', 'game']);
console.log(b.out.trim());
if (!b.ok) { console.error('STRICT BUILD FAILED - release not published'); process.exit(1); }
const dist = path.join(ROOT, 'dist', 'ascendant.html');
const html = fs.readFileSync(dist);
fs.mkdirSync(path.join(ROOT, 'release'), { recursive: true });
fs.copyFileSync(dist, path.join(ROOT, 'release', 'ASCENDANT.html'));
fs.copyFileSync(dist, path.join(ROOT, 'dist', 'ascendant_final.html'));
// README + a hero image that resolves relative to release/
const hero = ['shots/int_o_2.png', 'shots/pt/orbit.png'].map((p) => path.join(ROOT, p)).find((p) => fs.existsSync(p));
if (fs.existsSync(path.join(ROOT, 'README.md'))) {
  let md = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  if (hero) { fs.copyFileSync(hero, path.join(ROOT, 'release', 'hero.png')); md = md.replace('](shots/pt/orbit.png)', '](hero.png)'); }
  fs.writeFileSync(path.join(ROOT, 'release', 'README.md'), md);
}
console.log(`release/ASCENDANT.html  ${(html.length / 1024).toFixed(0)} KB  sha256 ${sha(html)}`);

// film = game: the film's tolerant build over the same entry must produce the same script payload when nothing is stubbed
const tmp = path.join('dist', 'dev', '_release_film_check.html');
const f = run(['src/showcase/i_build.mjs', '--min', '--out', tmp]);
const stubbed = /STUBBED \((\d+)\)/.exec(f.out);
if (f.ok && fs.existsSync(path.join(ROOT, tmp))) {
  const film = fs.readFileSync(path.join(ROOT, tmp), 'utf8');
  const same = payload(film) === payload(html.toString('utf8'));
  console.log(`film build (i_build.mjs --min): ${stubbed ? 'STUBS ' + stubbed[1] : 'no stubs'}, script payload ${same ? 'IDENTICAL to the release (film = game)' : 'DIFFERS (' + sha(payload(film)) + ' vs ' + sha(payload(html.toString('utf8'))) + ')'}`);
  fs.unlinkSync(path.join(ROOT, tmp));
} else console.log('film build check failed:\n' + f.out.split('\n').slice(0, 8).join('\n'));
