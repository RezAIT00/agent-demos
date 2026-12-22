// node tools/build.mjs [--wip 10-horse.js,40-drawn.js] [--out dist/x.html]   (wip files replace the published ones)
import fs from 'fs';import path from 'path';import{pathToFileURL,fileURLToPath}from'url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function build({wip=[],out}={}){const files=[...new Set([...fs.readdirSync(root+'/src').filter(f=>f.endsWith('.js')),...wip])].sort();
  const js=files.map(f=>{const s=fs.readFileSync(wip.includes(f)?`${root}/wip/${f}`:`${root}/src/${f}`,'utf8').replace(/<\/script/gi,'<\\/script');return`<script>\n${s}\n//# sourceURL=${f}\n</script>`}).join('\n');
  const html=fs.readFileSync(root+'/src/shell.html','utf8').replace('<!--SCRIPTS-->',()=>js);out=path.resolve(root,out||'dist/index.html');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html);return out}
if(import.meta.url===pathToFileURL(process.argv[1]).href){const a=process.argv,g=n=>{const i=a.indexOf('--'+n);return i<0?undefined:a[i+1]};console.log(build({wip:g('wip')?.split(',').filter(Boolean),out:g('out')}))}
