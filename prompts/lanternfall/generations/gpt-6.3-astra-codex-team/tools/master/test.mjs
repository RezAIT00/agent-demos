import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportMix } from './export.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const dir = mkdtempSync(join(root, 'test-'))
const run = (exe,...args) => execFileSync(exe,args,{cwd:dir,windowsHide:true,stdio:'inherit'})
const json = name => JSON.parse(readFileSync(join(dir,name),'utf8'))
// The cosine has a nonzero amplitude at the join. The brief hot transient
// requires gain reduction while the rest of the programme should stay intact.
function fixture(cues,{sampleRate,duration}) {
  assert.ok(cues.length && sampleRate===48000 && duration===48)
  const left = new Float32Array(sampleRate*duration), right = new Float32Array(left.length)
  for (let i=0; i<left.length; i++) {
    const t=i/sampleRate, phase=2*Math.PI*t
    left[i]=(0.12+0.058*Math.sin(phase/12))*Math.sin(phase*113)+1.1*Math.exp(-7800*(t-31)**2)*Math.cos(phase*5500)
    right[i]=(0.105+0.052*Math.cos(phase/16))*Math.cos(phase*227)+0.009*Math.sin(phase*888)
  }
  return {left,right}
}
try {
  const wav = join(dir,'fixture.wav'), marks = join(dir,'test.json')
  writeFileSync(marks,'[{"t":0,"type":"fixture"}]')
  await exportMix(marks,wav,fixture)
  await exportMix('--film',wav,fixture)
  run(process.execPath,join(root,'audio.mjs'),'master','fixture.wav','audio.m4a')
  run('ffmpeg','-v','error','-f','lavfi','-i','color=c=black:s=16x16:r=60:d=48','-i','audio.m4a',
    '-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','ultrafast','-c:a','copy','-movflags','+faststart','test.mp4')
  run(process.execPath,join(root,'audio.mjs'),'report','test.mp4','report')
  const report=json('report/summary.json'), master=json('audio.m4a.json')
  assert.ok(report.pass && report.framesPerChannel===2304000)
  assert.equal(report.pcmSHA256,master.output.pcmSHA256)
  assert.ok(report.seamStepDBFS < -40)
  assert.ok(master.passes.at(-1).reducedMilliseconds < 500)
  for (const file of ['ebur128.txt','astats.txt','spectrogram.png','short_term_loudness.png','loudness.csv'])
    assert.ok(readFileSync(join(dir,'report',file)).length>1000)
  console.log('AAC round trip passed')
} finally {
  if (dirname(dir) === root && dir.startsWith(join(root,'test-'))) rmSync(dir,{recursive:true,force:true})
}
