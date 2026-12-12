import {open,save} from './scout.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
let {browser,page}=await open(1920,1080,true)
const wait=n=>page.waitForTimeout(n),key=k=>page.keyboard.press(k),status=()=>page.evaluate(()=>live.details())
let log=[]
async function record(action){let s=await status();console.log(action,s.status,s.t.toFixed(2),s.phase.toFixed(3),s.paused);log.push({action,...s});return s}
try{
await wait(400)
await page.screenshot({path:'qa/landing.jpg'})
await page.locator('#launch').click()
await page.waitForFunction(()=>live.details().t>.2,null,{timeout:14000})
await record('play')
await key('Space');assert((await record('freeze')).paused)
await page.locator('#seek').evaluate(el=>{el.value=101;el.dispatchEvent(new Event('input'))})
await wait(125);await record('scrub')
await key('r');await wait(200)
let s=await record('board');assert.equal(s.status,'aboard');assert(s.paused&&Math.abs(s.t-101)<.05)
await page.screenshot({path:'qa/seat.jpg'})
await key('Space');await wait(600);s=await record('resume');assert(s.t>101.2);assert.equal(s.seat,0)
await key('r');await key('r');await wait(100);assert.equal((await record('cab')).seat,2)
await page.evaluate(()=>live.perform('step'));await wait(150);assert.equal((await record('step')).status,'walk')
await key('0');await wait(1560);await record('overview')
await page.locator('#turner').evaluate(e=>e.focus());await key('ArrowRight');await wait(100);await record('arc')
await page.evaluate(()=>live.setPhase(.5));await wait(140);s=await record('hold');assert(Math.abs(s.phase-.5)<.001)
await key('b');await wait(350);s=await record('B');assert(s.phase>.5)
await key('l');await key('f');await wait(100);await record('flight')
await key('g');await wait(200);await record('walk')
await page.evaluate(()=>{live.setPhase(1);live.choose(14);live.arrive('inside');live.operate(14)})
await wait(200);s=await record('open shutter');assert(s.switches[14])
await page.screenshot({path:'qa/workshop.jpg'})
await page.evaluate(()=>live.perform('replay'));await wait(200);s=await record('replay');assert(!s.switches[14]&&s.t<1.5)
await key('m');await key('Shift+4');await wait(1400);assert.equal((await record('shift country')).selected,11)
await key('c');await wait(1300);await record('core')
await page.evaluate(()=>live.perform('v'));await page.waitForFunction(()=>live.details().film==='vertical'&&live.details().t>.05);await record('play portrait')
await page.mouse.move(895,411);await page.mouse.down();await page.mouse.move(781,402,{steps:5});await page.mouse.up();s=await record('break out');assert.equal(s.status,'orbit')
await key('t');await wait(175);assert.equal((await record('rejoin')).status,'film')
fs.writeFileSync('qa/live.json',JSON.stringify(log,null,2))
}finally{await browser.close()}
