const puppeteer=require('puppeteer-core');const http=require('http');const fs=require('fs');const path=require('path');const crypto=require('crypto');
const DIR=__dirname;const PORT=42000+Math.floor(Math.random()*900);
const MIME={'.html':'text/html','.js':'text/javascript','.png':'image/png'};
const server=http.createServer((q,r)=>{const f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})});
(async()=>{
  await new Promise(r=>server.listen(PORT,'127.0.0.1',r));
  const b=await puppeteer.launch({executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless:'new',args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--no-sandbox',`--window-size=1080,1080`],
    defaultViewport:{width:1080,height:1080,deviceScaleFactor:1}});
  const pg=await b.newPage();
  pg.on('pageerror',e=>console.log('PE:',e.message));
  await pg.goto(`http://127.0.0.1:${PORT}/tokyo.html?render=1${process.env.QS||''}`,{waitUntil:'networkidle0',timeout:180000});
  await pg.waitForFunction('window.__ready===true',{timeout:180000});
  const hashes={};
  for(const t of [0,12,0.5,6]){
    await pg.evaluate(`renderAt(${t})`);
    const buf=await pg.screenshot({type:'png'});
    hashes[t]=crypto.createHash('sha1').update(buf).digest('hex');
    fs.writeFileSync(path.join(DIR,'stills',`seam_t${t}.png`),buf);
  }
  console.log('t0  ',hashes[0]);
  console.log('t12 ',hashes[12]);
  console.log('SEAMLESS:', hashes[0]===hashes[12] ? 'YES (byte-identical)' : 'NO');
  console.log('t0 vs t0.5 differ:', hashes[0]!==hashes[0.5]);
  await b.close();server.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
