// Inlines every WGSL + JS source file into one self-contained index.html
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'src');
export function build(out = 'index.html') {
  const files = fs.readdirSync(src), read = f => fs.readFileSync(path.join(src, f), 'utf8').replace(/\r\n/g, '\n');
  const wg = files.filter(f => f.endsWith('.wgsl')).sort(), js = files.filter(f => /^\d\d_.*\.js$/.test(f)).sort();
  const body = 'const WGSL = window.WGSL = {};\n' + wg.map(f => 'WGSL[' + JSON.stringify(f.replace('.wgsl', '')) + '] = String.raw`\n' + read(f) + '`;').join('\n')
    + '\n// the canyon behind the rip is hung with this very file\nconst SOURCE_TEXT = document.currentScript.textContent;\n' + js.map(f => '// ======== ' + f + '\n' + read(f)).join('\n');
  const css = fs.existsSync(path.join(src, 'page.css')) ? read('page.css') : 'html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{width:100vw;height:100vh;object-fit:contain;display:block}', dom = fs.existsSync(path.join(src, 'page.html')) ? read('page.html') : '';
  const html = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reality has a bug</title>\n<style>' + css + '</style></head>\n<body><canvas id="c" width="1920" height="1080"></canvas>\n' + dom + '<script>\n' + body.replace(/<\/script/g, '<\\/script') + '\n</script>\n' + (fs.existsSync(path.join(src, 'live.js')) ? '<script>\n' + read('live.js').replace(/<\/script/g, '<\\/script') + '</script>\n' : '') + '</body></html>\n';
  fs.writeFileSync(path.join(root, out), html); return html.length;
}
if (fs.readdirSync(src).some(f => f.endsWith('.wgsl') && fs.readFileSync(path.join(src, f), 'utf8').includes('`'))) console.log('WARNING: backtick in WGSL');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log('index.html', build());
