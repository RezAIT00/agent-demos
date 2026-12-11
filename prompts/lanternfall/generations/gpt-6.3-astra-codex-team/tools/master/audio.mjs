// Offline AAC finishing and QC for LANTERNFALL. All paths resolve from the invoking shell.
import { spawnSync } from 'node:child_process'
import { writeFileSync, mkdirSync, rmSync, renameSync } from 'node:fs'
import { dirname, join, resolve, extname, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { drawReport } from './plots.mjs'

const rate = 48000, seconds = 48, frames = rate * seconds
const goal = -14, maxPeak = -1, tolerance = 0.25
const db = x => 20 * Math.log10(Math.max(x, 1e-12))
const linear = x => 10 ** (x / 20)
const round = x => +x.toFixed(4)
const rawInput = ['-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0']
const outputPCM = ['-f', 'f32le', '-c:a', 'pcm_f32le', 'pipe:1']
const saveJSON = (path, obj) => writeFileSync(path, JSON.stringify(obj, null, 2) + '\n')

function command(exe, args, input) {
  const result = spawnSync(exe, args, {input, windowsHide: true, maxBuffer: 96 * 1024 * 1024})
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(exe + ' failed\n' + result.stderr.toString().slice(-3000))
  return {output: result.stdout, log: result.stderr.toString().replaceAll('\r', '')}
}
const ff = (args, input) => command('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', ...args], input)
function probe(path) {
  const {output} = command('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries',
    'stream=codec_name,profile,channels,channel_layout,sample_rate,start_time,duration,bit_rate,time_base,duration_ts', '-of', 'json', path])
  const stream = JSON.parse(output).streams[0]
  if (!stream || stream.channels !== 2 || +stream.sample_rate !== rate ||
      Math.abs(+stream.duration - seconds) > 1 / rate || Math.abs(+(stream.start_time ?? 0)) > 1 / rate)
    throw Error('Expected one 48 s stereo track at 48 kHz starting at time zero. Found ' + JSON.stringify(stream))
  return stream
}

function readTrack(path) {
  const stream = probe(path)
  // Meter the decoded signal with 100 ms metadata plus a conventional human-readable summary.
  const {output, log} = ff(['-i', path, '-map', '0:a:0', '-af',
    'ebur128=peak=true:metadata=1:framelog=verbose,ametadata=mode=print', ...outputPCM])
  const samples = new Float32Array(output.buffer, output.byteOffset, output.length / 4)
  if (samples.length !== frames * 2) throw Error('Decoded ' + (samples.length/2) + ' stereo frames. Expected ' + frames)
  let maxSample = 0
  for (let i = 0; i < samples.length; i++) maxSample = Math.max(maxSample, Math.abs(samples[i]))
  if (!Number.isFinite(maxSample) || maxSample < 1e-6) throw Error('Invalid samples or empty soundtrack')
  const history = []
  for (const line of log.split('\n')) {
    const m = line.match(/lavfi\.r128\.(M|S|I|LRA|true_peak)=([-+.\d]+)/)
    if (!m) continue
    if (m[1] === 'M') history.push({t:(history.length + 1) / 10})
    history.at(-1)[m[1]] = +m[2]
  }
  if (history.length !== seconds * 10 || !history.every(r => ['M','S','I','LRA','true_peak'].every(k => Number.isFinite(r[k]))))
    throw Error('Could not read 480 EBU R128 meter records')
  const {I, LRA} = history.at(-1)
  const measured = oversampledPeaks(output)
  const ebuPeak = db(Math.max(...history.map(r => r.true_peak)))
  const summary = {
    integratedLUFS: I, loudnessRangeLU: LRA, samplePeakDBFS: round(db(maxSample)),
    ebuTruePeakDBTP: round(ebuPeak), loopTruePeakDBTP: round(measured.peak),
    truePeakDBTP: round(Math.max(ebuPeak, measured.peak, db(maxSample))),
    framesPerChannel: frames, durationSeconds: seconds,
    seamStepDBFS: round(db(Math.max(Math.abs(samples.at(-2) - samples[0]), Math.abs(samples.at(-1) - samples[1])))),
    pcmSHA256: createHash('sha256').update(output).digest('hex')
  }
  return {stream, samples, history, summary, peaks: measured.bins,
    log:log.replaceAll(/\[Parsed_ametadata_\d+ @ [^\]]+\]\s*/g, '')}
}

// Oversample across the join. This also covers peaks in the resampler's final delay.
// Each 1 ms cell is the maximum of both channels and all four sub-samples per sample.
function oversampledPeaks(pcm) {
  const guard = 512 * 8
  const wrapped = Buffer.concat([pcm.subarray(-guard), pcm, pcm.subarray(0, guard)])
  const {output} = ff(['-v', 'error', ...rawInput, '-af', 'aresample=192000:filter_size=64', ...outputPCM], wrapped)
  if (output.length !== wrapped.length * 4) throw Error('Unexpected 4x resampler length')
  const high = new Float32Array(output.buffer, output.byteOffset + guard * 4, frames * 8)
  const bins = new Float32Array(seconds * 1000)
  let peak = -240
  for (let i=0, j=0; i<bins.length; i++) {
    let level = 0
    const end = j + (rate / 1000) * 8
    while (j < end) level = Math.max(level, Math.abs(high[j++]))
    bins[i] = db(level)
    peak = Math.max(peak, bins[i])
  }
  return {bins, peak}
}

// Circular, stereo-linked gain rider. Only peak cells which would consume the
// AAC headroom receive a ramp. No phase changes, buffering delay, or seam reset.
function gainStage(track, gainDB, ceiling) {
  const {peaks, samples} = track
  const curve = new Float32Array(peaks.length)
  const attack = 8, release = 90
  let maxGR = 0, cells = 0
  for (let i=0; i<peaks.length; i++) {
    const excess = peaks[i] + gainDB - ceiling
    if (excess <= 0) continue
    maxGR = Math.max(maxGR, excess)
    for (let j=-attack-1; j<=release+2; j++) {
      const p = j < -1 ? (-1-j)/attack : Math.max(0, j-2)/release
      const k = (i + j + curve.length) % curve.length
      curve[k] = Math.max(curve[k], excess * 0.5 * (1 + Math.cos(Math.PI * p)))
    }
  }
  const dst = new Float32Array(samples.length)
  const n = rate / 1000
  for (let i=0, index=0; i<curve.length; i++) {
    if (curve[i] > 0.01) cells++
    const g0 = linear(gainDB - curve[i]), g1 = linear(gainDB - curve[(i+1) % curve.length])
    for (let j=0; j<n; j++, index+=2) {
      const g = g0 + (g1 - g0) * (j/n)
      dst[index] = samples[index] * g
      dst[index+1] = samples[index+1] * g
    }
  }
  return {pcm: Buffer.from(dst.buffer), peakReductionDB:round(maxGR), reducedMilliseconds:cells}
}

function master(src, dest) {
  if (extname(dest).toLowerCase() !== '.m4a') throw Error('Use a .m4a destination')
  if (src === dest) throw Error('Choose a different destination')
  const original = readTrack(src)
  if (!original.stream.codec_name.startsWith('pcm_')) throw Error('Supply an uncompressed stereo PCM track')
  mkdirSync(dirname(dest), {recursive:true})
  const work = dest + '.' + process.pid + '.m4a'
  let gainDB = goal - original.summary.integratedLUFS
  let ceiling = -1.15
  const passes = []
  try {
    for (let pass=1; pass<=6; pass++) {
      const {pcm, peakReductionDB, reducedMilliseconds} = gainStage(original, gainDB, ceiling)
      // AAC overlaps neighbouring packets. Prime with the real end of the loop
      // and continue into its start, then keep the exact programme plus one
      // negative-PTS priming packet. The packet filter only trims (amount=0).
      const padded = Buffer.concat([pcm.subarray(-8192*8), pcm, pcm.subarray(0,2048*8)])
      ff(['-v','error','-y', ...rawInput, '-af','asetpts=PTS-8192',
        '-c:a','aac','-profile:a','aac_low','-b:a','320k',
        '-bsf:a',"noise=amount=0:drop='lt(pts,-1024)+gte(pts,"+frames+")'",
        '-movflags','+faststart', '-map_metadata','-1',work], padded)
      const {summary} = readTrack(work)
      const {integratedLUFS, truePeakDBTP} = summary
      passes.push({pass,gainDB:round(gainDB),ceilingDBTP:round(ceiling),peakReductionDB,reducedMilliseconds,integratedLUFS,truePeakDBTP})
      console.log('AAC ' + JSON.stringify(passes.at(-1)))
      const error = goal - integratedLUFS
      if (truePeakDBTP <= maxPeak - 0.07 && Math.abs(error) <= (pass < 5 ? 0.12 : tolerance)) {
        renameSync(work, dest)
        saveJSON(dest + '.json', {source:basename(src), input:original.summary, passes, output:summary})
        return
      }
      if (truePeakDBTP > maxPeak - 0.07) ceiling -= truePeakDBTP - maxPeak + 0.25
      gainDB += error
    }
    throw Error('AAC outside delivery limits after six passes. Inspect mix dynamics.')
  } finally { rmSync(work, {force:true}) }
}

async function report(src, dest) {
  const track = readTrack(src)
  const {stream, history, summary, log} = track
  const stats = ff(['-i', src, '-map', '0:a:0', '-af','astats=metadata=0:reset=0','-f','null','-']).log
  const pass = stream.codec_name === 'aac' && summary.truePeakDBTP <= maxPeak && Math.abs(summary.integratedLUFS - goal) <= tolerance
  const data = {source:basename(src), stream, ...summary, pass,
    method:'Decoded AAC. EBU R128 metadata at 100 ms. True peak is the larger of EBU R128, sample peak and 4x resampling across the loop boundary.'}
  mkdirSync(dest, {recursive:true})
  saveJSON(join(dest, 'summary.json'), data)
  writeFileSync(join(dest, 'ebur128.txt'), log)
  writeFileSync(join(dest, 'astats.txt'), stats)
  const lines = ['end_s,momentary_LUFS,short_term_LUFS,integrated_LUFS,LRA_LU']
  for (const {t,M,S,I,LRA} of history)
    lines.push([t.toFixed(1), t>=0.4 ? M : '', t>=3 ? S : '', I, LRA].join(','))
  writeFileSync(join(dest, 'loudness.csv'), lines.join('\n') + '\n')
  await drawReport(track, dest)
  console.log(JSON.stringify(data,null,2))
  if (!pass) throw Error('Audio outside delivery limits. Check ' + join(dest, 'summary.json'))
}

const [action, input, output] = process.argv.slice(2)
if (input && output && action === 'master') master(resolve(input), resolve(output))
else if (input && output && action === 'report') await report(resolve(input), resolve(output))
else {
  console.error('node tools/master/audio.mjs master <48s-stereo.wav> <mix.m4a>\nnode tools/master/audio.mjs report <movie.mp4> <report-directory>')
  process.exitCode = 2
}
