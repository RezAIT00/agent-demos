import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { withGpuLock } from '../gpu-lock.mjs';
import { buildPlayer } from './build.mjs';

const here = fileURLToPath(new URL('.',import.meta.url));
const delivery = process.argv.includes('--delivery');
const production = delivery || process.argv.includes('--production');
const folder = delivery ? join(here,'../../out') : await mkdtemp(join(here,'check-'));
const movie = join(folder,'space-battle.mp4');
const html = join(folder,'space-battle.html');
const capture = process.argv.includes('--stills');

try {
  if (!delivery) {
  await buildPlayer({destination:html, testEntry:production ? undefined : process.argv.includes('--stage') ? './stage-scene.js' : './mock-scene.js'});
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',
    'gradients=s=432x540:r=60:c0=0x31628f:c1=0x0f1322:c2=0xae4375:n=3:seed=37',
    '-f','lavfi','-i','sine=frequency=80:sample_rate=48000','-t','2',
    '-ac','2','-c:a','aac','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',movie],
    {windowsHide:true});
  }
  await withGpuLock(async () => {
    const browser = await chromium.launch({channel:'msedge',headless:true,
      args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});
    try {
      const page = await browser.newPage({viewport:{width:864,height:768}});
      const errors = [], requests = [];
      page.on('console',msg => {
        if (msg.type() === 'error') { errors.push(msg.text()); console.error(msg.text()); }
      });
      page.on('pageerror',e => {errors.push(e.message); console.error(e);});
      page.on('request',r => requests.push(r.url()));
      const save = name => capture && page.screenshot({path:join(here,name+'.png')});
      await page.goto(pathToFileURL(html).href);
      await page.waitForFunction(()=>document.querySelector('video').readyState >= 2);
      assert.equal(await page.evaluate(()=>!!window.lantern),false,'E should initialize lazily');
      await save('icon');
      await page.click('#play');
      await page.waitForFunction(()=>document.querySelector('video').currentTime > .15);
      assert.equal(await page.evaluate(()=>document.querySelector('video').muted),false);
      await page.keyboard.press('e');
      await page.waitForFunction(()=>window.lanternOrbit.active,null,{timeout:120000});
      const time = await page.evaluate(()=>document.querySelector('video').currentTime);
      console.log('GPU',await page.evaluate(()=>window.lantern.device),'paused at',time);
      assert(await page.evaluate(()=>document.querySelector('video').paused));
      const distance = () => page.evaluate(()=>window.lanternOrbit.controls.getDistance());
      const original = await distance();
      const center = [432,384];
      await page.mouse.move(...center);
      await page.waitForTimeout(300);
      await save('orbit');
      await page.mouse.wheel(0,-1050);
      await page.waitForTimeout(300);
      const near = await distance();
      console.log({original,near});
      assert(near<original/2);
      await save('close');
      await page.mouse.wheel(0,-1300);
      await page.waitForTimeout(200);
      assert(await distance() < .15, 'Should reach fastener scale');
      if(production) {
        await page.keyboard.press('b');
        await page.waitForTimeout(600);
        console.log('Pin distance',await distance());
      }
      await save('fastener');
      await page.mouse.down();
      await page.mouse.move(590,465,{steps:4});
      await page.mouse.up();
      await page.keyboard.press('Home');
      assert(Math.abs(await distance()-original)<.01,'Home resets distance');
      for(let i=0;i<7;i++) await page.mouse.wheel(0,1200);
      await page.waitForTimeout(300);
      console.log('System range',await distance());
      assert(await distance() > 1e8,'Should reach system scale');
      await save('system');
      assert.equal(await page.evaluate(()=>document.querySelector('video').currentTime),time);
      await page.keyboard.press('e');
      await page.waitForFunction(()=> !document.querySelector('video').paused);
      await page.keyboard.press('Space');
      await page.waitForFunction(()=> document.querySelector('video').paused);
      await page.keyboard.press('e');
      await page.waitForFunction(()=>window.lanternOrbit.active);
      await page.keyboard.press('Escape');
      assert(await page.evaluate(()=>document.querySelector('video').paused));
      if (delivery) {
        for (const t of [6.5, 17.85, 27.75, 38.5, 43.9]) {
          await page.evaluate(t=>new Promise(resolve=>{
            const v=document.querySelector('video');
            v.addEventListener('seeked',()=>resolve(),{once:true});v.currentTime=t;
          }),t);
          await page.keyboard.press('e');
          await page.waitForFunction(()=>window.lanternOrbit.active);
          await page.waitForTimeout(420);
          await save('orbit-'+t);
          assert.equal(await page.evaluate(()=>window.lantern.renderer.getContext().getError()),0);
          await page.keyboard.press('Escape');
          await page.waitForFunction(()=>!window.lanternOrbit.active);
        }
        await page.evaluate(()=>{document.querySelector('video').currentTime=47.8});
        await page.keyboard.press('Space');
        await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.paused && v.currentTime>0 && v.currentTime<1});
        console.log('Passed five world and time changes plus actual MP4 loop.');
      }
      assert.deepEqual(errors,[]);
      assert(requests.every(url=>[html,movie].map(p=>pathToFileURL(p).href).includes(url)), 'No external dependencies');
      console.log('Pass: file:// playback, sound enabled, E toggle, dolly, Home, resume, prior pause and Escape.');
    } finally {
      await browser.close();
    }
  });
} finally {
  if (!delivery) for (const path of [html,movie]) await unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
  if (!delivery) await rmdir(folder);
}

