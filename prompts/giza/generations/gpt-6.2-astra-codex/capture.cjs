const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
(async () => {
  const dir = __dirname;
  const preview = process.argv.includes('--proof');
  const browser = await chromium.launch({
    executablePath: process.env.GIZA_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true, args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-gpu-watchdog','--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:preview ? 1 : 2});
    page.on('pageerror', err => console.error(err.message));
    await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', async route => {
      const rel = route.request().url().split('three@0.170.0/')[1];
      await route.fulfill({path:path.join(dir,'node_modules','three',rel),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto(pathToFileURL(path.join(dir,'giza.html')).href+'?capture');
    await page.waitForFunction(() => window.ready, null, {timeout:120000});
    const gpu = await page.evaluate(() => window.gpuInfo());
    console.log(gpu);
    if (/swiftshader|llvmpipe|software|unavailable/i.test(gpu)) throw Error('Hardware WebGL required');
    if (preview) {
      for(const time of [0,7,13.96]){
        const png = await page.evaluate(t=>{window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},time);
        fs.writeFileSync(path.join(dir,'proof-'+Math.round(time)+'.png'),Buffer.from(png,'base64'));
      }
      return;
    }
    const stable = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      window.renderAt(4.125);
      const first = canvas.toDataURL();
      window.renderAt(10);
      window.renderAt(4.125);
      return {same:first===canvas.toDataURL(),width:canvas.width,height:canvas.height,dpr:devicePixelRatio};
    });
    console.log(stable);
    if (!stable.same || stable.width!==2560 || stable.height!==1440) throw Error('Capture dimensions or repeat-frame determinism failed');
    console.log('Verified 2560x1440 capture and identical frames after an out-of-order seek.');
    const start=Date.now();
    const ff = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-vf','scale=1280:720:flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709','-c:v','libx264','-profile:v','high','-preset','slow','-crf','16','-pix_fmt','yuv420p','-color_range','tv','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart','-an',path.join(dir,'giza.mp4')],{stdio:['pipe','inherit','inherit']});
    const done=once(ff,'close');
    for(let frame=0;frame<420;frame++){
      const jpg = await page.evaluate(t=>{window.renderAt(t); return document.querySelector('canvas').toDataURL('image/jpeg',.985).split(',')[1]},frame/30);
      if(!ff.stdin.write(Buffer.from(jpg,'base64'))) await once(ff.stdin,'drain');
      if(frame%60===0) console.log('Captured',frame+1,'of 420');
    }
    ff.stdin.end();
    if((await done)[0]) throw Error('ffmpeg failed');
    console.log('Capture and encode seconds:',(Date.now()-start)/1000);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});

