// Bundle src/ into the single self-contained HTML (three.js comes from the CDN
// through an import map; everything else is inline).
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const THREE_VERSION = '0.170.0';

async function build({ quiet = false } = {}) {
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'src', 'main.js')],
    bundle: true,
    format: 'esm',
    external: ['three', 'three/*'],
    target: 'es2022',
    charset: 'utf8',
    write: false,
    legalComments: 'none',
    logLevel: 'error',
  });
  const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const shell = fs.readFileSync(path.join(root, 'src', 'shell.html'), 'utf8');
  const html = shell.replace(/__THREE_VERSION__/g, THREE_VERSION).replace('/*__BUNDLE__*/', () => code);
  const out = path.join(root, process.env.OUT || 'time-slices-xl.html');
  fs.writeFileSync(out, html);
  if (!quiet) console.log(`built ${out} (${(html.length / 1024).toFixed(0)} KB)`);
  return out;
}

module.exports = { build };
if (require.main === module) build().catch((e) => { console.error(e.message || e); process.exit(1); });
