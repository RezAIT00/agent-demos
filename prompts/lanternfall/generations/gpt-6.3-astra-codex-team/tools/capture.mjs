import {chromium} from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import http from 'node:http';
import {randomInt} from 'node:crypto';
import sharp from 'sharp';
import {withGpuLock} from './gpu-lock.mjs';
export const root=fileURLToPath(new URL('../',import.meta.url));
export function args(argv=process.argv.slice(2)){
 const o={_:[]};
 for(let i=0;i<argv.length;i++){
   if(!argv[i].startsWith('--')){o._.push(argv[i]);continue}
   const [k,val]=argv[i].slice(2).split('=');
   o[k]=val??(argv[i+1]&&!argv[i+1].startsWith('--')?argv[++i]:true);
 }
 if(o.final)o.quality='final';
 if(o.events)o.events=JSON.parse(fs.readFileSync(o.events,'utf8'));
 return o;
}
export function ensure(file){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});return file;}
export function config(opt,defaultWidth=1080){
 const w=Number(opt.width||defaultWidth),h=Number(opt.height||Math.round(w*1.25));
 const q=opt.quality||'preview', scale=Number(opt.scale||(q==='final'?1.5:1));
 if(!(w>0&&h>0&&scale>0))throw Error('Invalid dimensions');
 return {...opt,manual:true,quality:q,width:Math.round(w*scale),height:Math.round(h*scale),w,h,
  roles:fs.readdirSync(path.join(root,'src')).filter(k=>fs.existsSync(path.join(root,'src',k,'index.js')))};
}
function serve(handler) {
 return new Promise((resolve,reject)=>{
  const server=http.createServer((req,res)=>{
   if(req.method==='POST'&&handler)return handler(req,res);
   let pathname;
   try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);res.end();return}
   const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   const type=({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm'})[path.extname(target)];
   if(!target.startsWith(root)||!type||!fs.statSync(target,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404);res.end();return
   }
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
  });
  const listen=()=>server.listen(randomInt(41000,47700),'127.0.0.1');
  server.on('error',e=>e.code==='EADDRINUSE'?listen():reject(e));
  server.on('listening',()=>resolve(server));listen();
 });
}
export function browserPath(){
 const exe=[process.env.LANTERN_BROWSER,process.env['ProgramFiles(x86)']+'/Microsoft/Edge/Application/msedge.exe',process.env.ProgramFiles+'/Google/Chrome/Application/chrome.exe',chromium.executablePath()].find(p=>p&&fs.existsSync(p));
 if(!exe)throw Error('Set LANTERN_BROWSER to an installed Chrome/Edge executable');
 return exe;
}
export async function withPage(cfg,fn,handler) {
 return withGpuLock(async()=>{
  const server=await serve(handler);let browser;
  try {
    browser=await chromium.launch({executablePath:browserPath(),headless:true,args:[
       '--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling',
       '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--force-color-profile=srgb',
       '--disable-features=CalculateNativeWinOcclusion','--disable-gpu-watchdog','--no-first-run','--js-flags=--expose-gc']});
    const page=await browser.newPage({viewport:{width:cfg.width,height:cfg.height},deviceScaleFactor:1});
    const errors=[];page.setDefaultTimeout(180000);
    page.on('pageerror',err=>{errors.push(String(err));console.error(err.stack||err)});
    page.on('console',msg=>{
      if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}
      else if(cfg.verbose||msg.type()==='warning'&&!/GPU stall|ReadPixels/.test(msg.text()))console.error(msg.text().slice(0,2000));
    });
    await page.addInitScript(cfg=>{window.LANTERN_CONFIG=cfg},cfg);
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.waitForFunction(()=>!!window.ready,null,{timeout:30000});
    const info=await page.evaluate(async()=>{await window.ready;const {device,used,proxies}=window.lantern;return {device,used,proxies}});
    console.error(info.device+' | '+cfg.width+'x'+cfg.height+' | real: '+info.used.join(',')+' | proxies: '+info.proxies.join(','));
    if(!/NVIDIA|GeForce|RTX/i.test(info.device))throw Error('Hardware GPU required: '+info.device);
    if(cfg.module&&cfg.module!=='film'&&!cfg.stubs&&info.proxies.includes(cfg.module))throw Error('Module still missing: '+cfg.module);
    const check=()=>{if(errors.length)throw Error('Browser errors: '+errors.slice(0,4).join('\n'));};
    const ret=await fn(page,check,info);check();return ret;
  }finally{
    await browser?.close().catch(()=>{});server.closeAllConnections();server.close();
  }
 });
}
export async function snap(page,cfg,time,preset){
 if(!Number.isFinite(time))throw Error('Time must be finite');
 const data=await page.evaluate(async({time,preset})=>{
   await window.renderFrame(time,preset);
   return window.lantern.renderer.domElement.toDataURL('image/png').split(',')[1];
 },{time,preset});
 if(!data)throw Error('Canvas read failed');
 return sharp(Buffer.from(data,'base64')).removeAlpha().resize(cfg.w,cfg.h,{fit:'fill',kernel:'lanczos3'}).png().toBuffer();
}
export async function save(bytes,file){
 const image=sharp(bytes);
 if(/\.jpe?g$/i.test(file))image.jpeg({quality:95,chromaSubsampling:'4:4:4'});else image.png();
 await image.toFile(ensure(file));console.error(path.resolve(file));
}
export async function grid(tiles,columns,w,h,file){
 const gutter=3,rows=Math.ceil(tiles.length/columns);
 const sheet=sharp({create:{width:(w+gutter)*columns-gutter,height:(h+gutter)*rows-gutter,channels:3,background:'#101319'}});
 const items=tiles.map((input,i)=>({input,left:(i%columns)*(w+gutter),top:Math.floor(i/columns)*(h+gutter)}));
 const out=sheet.composite(items);
 if(/\.jpe?g$/i.test(file))out.jpeg({quality:94,chromaSubsampling:'4:4:4'});else out.png();
 await out.toFile(ensure(file));console.error(path.resolve(file));
}