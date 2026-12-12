import {open} from './scout.mjs'
import fs from 'node:fs'
let {page,browser}=await open(832,468)
let out=await page.evaluate(()=>survey())
fs.writeFileSync('qa/clearance.json',JSON.stringify(out,null,2));console.log(out.bounds,out.report.wide.hits.slice(0,40),out.report.vertical.hits.slice(0,10))
await browser.close()
