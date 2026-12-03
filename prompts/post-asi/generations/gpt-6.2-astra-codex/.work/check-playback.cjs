const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-watchdog']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 675 } });
    const errors = [];
    const html = pathToFileURL(path.resolve(__dirname, '../post-asi.html')).href;
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(html);
    let localMirror = false;
    try {
      await page.waitForFunction(() => window.renderReady, null, { timeout: 15000 });
    } catch (e) {
      console.log('Direct CDN diagnostics:', errors);
      errors.length = 0;
      localMirror = true;
      await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', route => route.fulfill({
        path: path.join(__dirname, 'node_modules/three', route.request().url().split('three@0.170.0/')[1]),
        contentType: 'application/javascript', headers: {'Access-Control-Allow-Origin':'*'}
      }));
      await page.reload();
      await page.waitForFunction(() => window.renderReady, null, { timeout: 15000 });
    }
    const live = await page.evaluate(async () => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      function digest() {
        const canvas = gl.canvas;
        const data = new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
        let h=2166136261; for(let i=0;i<data.length;i+=7) h=Math.imul(h^data[i],16777619);
        return h>>>0;
      }
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve(digest())));
      const a = await nextFrame(); let b = a;
      for(let i=0;i<20 && a===b;i++) b=await nextFrame();
      return { changed:a!==b, info:window.sceneInfo, title:document.title };
    });
    if (!live.changed) throw Error('Static live view');
    await page.goto(html+'?render=1');
    await page.waitForFunction(() => window.renderReady, null, { timeout: 20000 });
    const determinism = await page.evaluate(async () => {
      const gl=document.querySelector('canvas').getContext('webgl2');
      const canvas=gl.canvas, data=new Uint8Array(canvas.width*canvas.height*4);
      async function hash(t) {
        window.renderAt(t); gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
      }
      const result={};
      for(const [key,t] of [['zero',0],['oneStep',1/30],['mid',4.375],['end',16],['jump',12.8],['midRepeated',4.375],['zeroRepeated',0]]) result[key]=await hash(t);
      return result;
    });
    if (determinism.zero!==determinism.end || determinism.zero!==determinism.zeroRepeated || determinism.mid!==determinism.midRepeated || determinism.zero===determinism.oneStep || errors.length) throw Error(JSON.stringify({determinism,errors}));
    console.log(JSON.stringify({live,localMirror,determinism,errors},null,2));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
