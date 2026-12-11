import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../..');
const roles = ['fighters', 'warden', 'hollow', 'planets', 'atmosphere', 'sky', 'vfx', 'film', 'sound'];
// All code goes into a single inline script. The sole sibling asset is the MP4.
// Keep the scene constructors behind the first E press, even with file://.
function productionEntry() {
  return [
    ...roles.map(role => `import * as ${role} from '../../src/${role}/index.js'`),
    'export async function load(config) {',
    '  window.LANTERN_CONFIG = config',
    `  window.LANTERN_MODULES = { ${roles.join(', ')}};`,
    "  await import('../../src/main.js')",
    '  await window.ready',
    '  return window.lantern',
    '}'
  ].join('\n');
}

export async function buildPlayer({ destination = join(root,'out/space-battle.html'), testEntry } = {}) {
  const { outputFiles, metafile } = await build({
    absWorkingDir: here, entryPoints: ['./viewer.js'], write:false, bundle:true,
    format:'esm', platform:'browser', target:'es2022', minify:true, charset:'utf8',
    legalComments:'inline', metafile:true, supported:{'inline-script':false},
    plugins:[{ name:'inline-scene', setup(api) {
      api.onResolve({ filter:/^lantern:scene$/ }, () =>
        testEntry ? {path:resolve(here,testEntry)} : {path:'scene',namespace:'player'});
      api.onLoad({ filter:/.*/, namespace:'player' }, () => ({
        contents:productionEntry(), loader:'js', resolveDir:here
      }));
    }}]
  });
  const js = outputFiles[0].text;
  if (outputFiles.length !== 1 || Object.values(metafile.outputs).some(file => file.imports.length) ||
      /<\/script/i.test(js)) throw Error('Viewer bundle is not a single safe inline script.');
  const template = await readFile(join(here,'template.html'), 'utf8');
  await mkdir(dirname(destination), {recursive:true});
  await writeFile(destination, template.trimStart().replace('/* INLINE_BUNDLE */', () => js));
  return destination;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(await buildPlayer());
}
