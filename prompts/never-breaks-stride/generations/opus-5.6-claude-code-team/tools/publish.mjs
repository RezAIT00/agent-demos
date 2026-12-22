// node tools/publish.mjs 40-drawn.js "what changed"  — checks wip/<file>, renders one frame of the film with it, then copies it to src/. Old version goes to history/.
import fs from'fs';import{execFileSync}from'child_process';
const f=process.argv[2],msg=process.argv[3]||'';execFileSync('node',['--check',`wip/${f}`],{stdio:'inherit'});
const o=execFileSync('node',['tools/shot.mjs','--wip',f,'--t','1,20,27,32,37,44,50,57,66,71,77,86','--w','320','--h','180','--cols','4','--out',`shots/publish-${f}.png`],{encoding:'utf8'});console.log(o);
if(/PAGEERROR|ERRORS\n/.test(o)&&!process.argv.includes('--force')){const mine=new RegExp(f.replace(/^\d+-|\.js$/g,''),'i');console.log('Errors above. If they come from YOUR file fix them; if they are another module\'s, rerun with --force.');process.exit(1)}
fs.mkdirSync('history',{recursive:true});if(fs.existsSync(`src/${f}`))fs.copyFileSync(`src/${f}`,`history/${Date.now()}-${f}`);fs.copyFileSync(`wip/${f}`,`src/${f}`);fs.appendFileSync('board/log.md',`- ${new Date().toTimeString().slice(0,8)} published ${f}: ${msg}\n`);console.log('published');
