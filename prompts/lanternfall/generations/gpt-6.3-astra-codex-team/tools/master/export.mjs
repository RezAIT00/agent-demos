import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const sampleRate = 48000, duration = 48, frames = sampleRate*duration
export function writeStereo({left,right}, dest) {
  if (!(left instanceof Float32Array && right instanceof Float32Array && left.length===frames && right.length===frames))
    throw Error('Expected two Float32Array channels of 2,304,000 samples each')
  if (extname(dest).toLowerCase() !== '.wav') throw Error('Use a .wav destination')
  // WAVE_FORMAT_IEEE_FLOAT. The fact chunk gives the exact per-channel count.
  const b = Buffer.alloc(58 + frames*8)
  b.write('RIFF',0)
  b.writeUInt32LE(b.length-8,4)
  b.write('WAVEfmt ',8)
  b.writeUInt32LE(18,16)
  b.writeUInt16LE(3,20)
  b.writeUInt16LE(2,22)
  b.writeUInt32LE(sampleRate,24)
  b.writeUInt32LE(sampleRate*8,28)
  b.writeUInt16LE(8,32)
  b.writeUInt16LE(32,34)
  b.write('fact',38)
  b.writeUInt32LE(4,42)
  b.writeUInt32LE(frames,46)
  b.write('data',50)
  b.writeUInt32LE(frames*8,54)
  for (let i=0; i<frames; i++) {
    if (!Number.isFinite(left[i]) || !Number.isFinite(right[i])) throw Error('Invalid PCM at sample ' + i)
    b.writeFloatLE(left[i],58+i*8)
    b.writeFloatLE(right[i],62+i*8)
  }
  mkdirSync(dirname(dest), {recursive:true})
  writeFileSync(dest,b)
}

export async function exportMix(input,dest,renderAudio) {
  const data = input === '--film' ? await import('../../src/film/cues.js') :
    JSON.parse(readFileSync(input,'utf8').replace(/^\uFEFF/,''))
  const cues = Array.isArray(data) ? data : (data.cues ?? data.default)
  if (!Array.isArray(cues) || !cues.length || !cues.every(c=>Number.isFinite(c.t) && typeof c.type==='string'))
    throw Error('Expected a nonempty array of Film cues')
  writeStereo(await renderAudio(cues,{sampleRate,duration}), dest)
  console.log(cues.length + ' cues, ' + frames + ' stereo frames at ' + sampleRate + ' Hz in ' + dest)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [input,dest] = process.argv.slice(2)
  if (!input || !dest) throw Error('node tools/master/export.mjs <--film | cues.json> <mix.wav>')
  const {renderAudio} = await import('../../src/sound/index.js')
  await exportMix(input,dest,renderAudio)
}
