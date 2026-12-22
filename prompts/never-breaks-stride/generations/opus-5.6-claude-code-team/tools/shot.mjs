// node tools/shot.mjs --out shots/x.png --t 0,2.5,5 [--wip 20-beach.js] [--cols 3] [--w 960 --h 540] [--sub 4] [--ss 1] [--style ink] [--opts '{"x":1}'] [--eval 'js expression'] [--html dist/x.html]
// Prints ms per frame, shader compile time and every error. PNG or .jpg by extension.
import fs from'fs';import path from'path';import{pathToFileURL}from'url';import{build}from'./build.mjs';import{launch}from'./browser.mjs';
const a=process.argv,g=(n,d)=>{const i=a.indexOf('--'+n);return i<0?d:a[i+1]};
const out=path.resolve(g('out','shots/shot.png'));fs.mkdirSync(path.dirname(out),{recursive:true});
const html=g('html')?path.resolve(g('html')):build({wip:g('wip')?.split(',').filter(Boolean),out:`dist/tmp/${path.basename(out).replace(/\W/g,'_')}_${process.pid}.html`});
const b=await launch();try{const p=await b.newPage();const log=[];p.on('console',m=>{if(['error','warning'].includes(m.type())&&log.length<12)log.push(m.text().slice(0,1800))});p.on('pageerror',e=>log.push('PAGEERROR '+e.message+'\n'+(e.stack||'').slice(0,600)));
 const t0=Date.now();await p.goto(pathToFileURL(html).href+'?cap');await p.waitForFunction('window.__ready',null,{timeout:180000});const load=Date.now()-t0;
 if(g('eval'))console.log('eval →',JSON.stringify(await p.evaluate(g('eval'))));
 if(g('t')){const ts=g('t').split(',').map(Number);const r=await p.evaluate(o=>window.__sheet(o),{ts,w:+g('w',960),h:+g('h',540),cols:+g('cols',Math.min(3,ts.length)),style:g('style'),styleOpts:g('opts')?JSON.parse(g('opts')):undefined,sub:+g('sub',1),ss:+g('ss',1),type:/\.jpe?g$/.test(out)?'image/jpeg':'image/png'});
  fs.writeFileSync(out,Buffer.from(r.url.split(',')[1],'base64'));console.log(out);console.log('ms/frame',r.ms.join(' '),'| load ms',load,'| compile ms',r.compileMs,'| glError',r.glerr);if(r.errors.length)console.log('ERRORS\n'+r.errors.join('\n').slice(0,4000))}
 if(log.length)console.log('CONSOLE\n'+[...new Set(log)].join('\n').slice(0,5000))}finally{await b.close();if(!g('html'))fs.rmSync(html,{force:true})}
