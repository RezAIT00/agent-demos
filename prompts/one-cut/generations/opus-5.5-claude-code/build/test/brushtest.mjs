// quick canvas-only test of the brush engine
import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-win64/chrome-headless-shell.exe';
const util = fs.readFileSync('src/01_util.js', 'utf8');
const brush = fs.readFileSync('src/02_brush.js', 'utf8');
const html = `<html><body style="margin:0"><canvas id=c width=2000 height=1100></canvas><script>
const THREE={ColorManagement:{},Vector3:function(){}};
${util}
${brush}
const c=document.getElementById('c'),x=c.getContext('2d');
x.fillStyle='#efe6d2';x.fillRect(0,0,1000,1100);
drawGlyph(x,GLYPH_ZAN,20,60,960,{color:'#d8381c',pool:'#9c2410',streak:'#b02a14',seed:3,splat:10,splatColor:'#1a1414',blend:'multiply',weight:0.125});
x.fillStyle='#121014';x.fillRect(1000,0,1000,1100);
const s=330;
drawGlyph(x,GLYPH_ICHI,1350,30,s,{color:'#f2ede2',streak:'#cfc8bb',seed:5,weight:0.15});
drawGlyph(x,GLYPH_TAI,1350,30+s,s,{color:'#f2ede2',streak:'#cfc8bb',seed:6,weight:0.15});
drawGlyph(x,GLYPH_KATANA,1350,30+2*s,s,{color:'#f2ede2',streak:'#cfc8bb',seed:7,weight:0.15});
window.done=true;
</script></body></html>`;
fs.writeFileSync('test/brushtest.html', html);
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 2000, height: 1100 } });
p.on('console', m => console.log('console:', m.text()));
p.on('pageerror', e => console.log('pageerror:', e.message));
await p.goto((await import('url')).pathToFileURL(process.cwd() + '/test/brushtest.html').href);
await p.waitForFunction(() => window.done === true, null, { timeout: 30000 });
await p.screenshot({ path: 'test/brush.png' });
await b.close();
console.log('ok');
