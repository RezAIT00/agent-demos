import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtemp,readFile,realpath,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {basename,dirname,join} from 'node:path'
import sharp from 'sharp'

const root=fileURLToPath(new URL('.',import.meta.url))
async function encode(name, peaks, white=false) {
  const frames=240, w=160, h=200
  const buffer=Buffer.alloc(frames*w*h*3)
  for (let f=0;f<frames;f++) {
    const signal=Math.max(0,...peaks.map(t=>1-Math.min(Math.abs(f-t),frames-Math.abs(f-t))/5))
    const value=white && f===60 ? 255 : Math.round(32+194*signal)
    buffer.fill(value,f*w*h*3,(f+1)*w*h*3)
  }
  const cmd=spawnSync('ffmpeg',['-nostdin','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','160x200','-r','60',
    '-i','pipe:0','-vf','scale=iw:ih:out_color_matrix=bt709,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','10','-color_primaries','bt709',
    '-color_trc','bt709','-colorspace','bt709',name],{input:buffer,windowsHide:true})
  assert.equal(cmd.status,0,cmd.stderr?.toString())
}

async function check(peaks,expected,white=false) {
  const dir=await mkdtemp(join(root,'.fixture-'))
  try {
    const file=join(dir,'signal.mp4'), hook=join(dir,'hook')
    await encode(file,peaks,white)
    const proc=spawnSync(process.execPath,[join(root,'check.mjs'),file,dir,'--fixture'],{windowsHide:true,encoding:'utf8'})
    assert.equal(proc.status,white || expected>3 ? 2:0,proc.stderr+proc.stdout)
    const report=JSON.parse(await readFile(join(hook,'flashes.json')))
    assert.equal(report.flashes.peakPerSecond,expected)
    for (const k of ['color_space','color_primaries','color_transfer']) assert.equal(report.source[k],'bt709')
    assert.deepEqual(report.luminance.nearWhiteFrames,white ? [60] : [])
    if (expected===4) assert.equal(report.flashes.broad.window.crossesLoop,true)
    for (const [path,w,h] of [
      [join(hook,'phone_0s.png'),432,540], [join(hook,'phone_2s.png'),432,540],
      [join(hook,'luma.png'),3048,712], [join(dir,'contact_sheet.jpg'),1640,516],
    ]) {
      const image=await sharp(path).metadata()
      assert.deepEqual([image.width,image.height],[w,h])
    }
    if (peaks.includes(0)) {
      const first=await sharp(join(hook,'phone_0s.png')).stats()
      const third=await sharp(join(hook,'phone_2s.png')).stats()
      assert.ok(first.channels[0].mean>200 && third.channels[0].mean<40)
    }
    assert.equal((await readFile(join(hook,'luma.csv'),'utf8')).trim().split('\n').length,241)
  } finally {
    const target=await realpath(dir)
    assert.equal(dirname(target),await realpath(root))
    assert.match(basename(target),/^\.fixture-[a-zA-Z0-9]{6}$/)
    await rm(target,{recursive:true,force:true})
  }
}

test('decode, 3 pulses accepted, exact frame selection',()=>check([0,22,47],3))
test('4 pulses over loop fail',()=>check([216,228,0,15],4))
test('full white fails independently',()=>check([],1,true))
