import {open} from './scout.mjs'
import fs from 'node:fs'
let {page,browser}=await open(1280,720,false,process.env.SOURCE)
let report=await page.evaluate(async()=>{
 let tests=[],times=[[0,1.78,9.25,38.25,75.11,95.25,101.18,122.76,172.29,190.75],[.17,2.18,5.96,6.01,10.2,12.98,14.77,17.23,18.5,23.86]]
 let canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
 let rgba=new Uint8Array(3840*2160*4),hashes={}
 for(let order of [[9,4,0,8,3,1,7,2,6,5],[2,3,7,6,8,5,1,9,0,4]])for(let i of order)for(let v of [0,1]){
 let mode=v?'vertical':'wide',t=times[v][i],w=v?1080:3840,h=v?1920:2160,key=mode+t
 size(w,h);await renderAt(t,mode)
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
 let bytes=rgba.subarray(0,w*h*4),a=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),hash=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')
 let first=hashes[key];hashes[key]=hash;if(first)tests.push({mode,t,first,hash,equal:first===hash})
 }
 return tests
})
fs.writeFileSync('qa/pixels.json',JSON.stringify(report,null,2))
console.log(report.filter(x=>!x.equal),report.length)
await browser.close()
if(report.some(x=>!x.equal))process.exitCode=1
