import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {analyze,DELTA,HORIZON,FPS} from './flashes.mjs'
import {BLOCK,NEAR_WHITE,probe,decode} from './decode.mjs'
import {contactSheet,plot} from './images.mjs'

function inspectSteps(rows,grid) {
  const abrupt=[],white=[]
  let brightest=0,darkest=0,whitest=0,total=0,steepest=0
  for (let i=0;i<rows.length;i++) {
    const r=rows[i]
    const prev=(i+rows.length-1)%rows.length
    total+=r.y
    if (r.y>rows[brightest].y) brightest=i
    if (r.y<rows[darkest].y) darkest=i
    if (r.white>rows[whitest].white) whitest=i
    if (r.white>=.99) white.push(i)
    const a=grid[i], b=grid[prev]
    let up=0,down=0
    for (let j=0;j<a.length;j++) {
      const d=a[j]-b[j]
      if (d>=DELTA) up++
      if (d<=-DELTA) down++
    }
    r.riseArea=up/a.length
    r.fallArea=down/a.length
    r.change=r.luminance-rows[prev].luminance
    if (Math.abs(r.change)>Math.abs(rows[steepest].change)) steepest=i
    if (Math.max(up,down)>=.50*a.length) abrupt.push({frame:i,rise:r.riseArea,fall:r.fallArea,delta:r.change})
  }
  const sample=i=>({frame:i,seconds:i/FPS,...rows[i]})
  return {meanY:total/rows.length,brightest:sample(brightest),darkest:sample(darkest),
    whitest:sample(whitest),steepest:sample(steepest),nearWhiteFrames:white,largeSingleSteps:abrupt}
}

async function main() {
  const [file,output,option,...rest]=process.argv.slice(2)
  if (!file || !output || (option && option!=='--fixture') || rest.length)
    throw Error('Usage: node tools/qc/check.mjs <input.mp4> <out-dir> [--fixture]')
  const input=resolve(file), out=resolve(output), hook=join(out,'hook')
  const info=probe(input,option==='--fixture')
  await mkdir(hook,{recursive:true})
  const {rows,grid,tiles,seam}=await decode(input,info,hook)
  const luminance=inspectSteps(rows,grid)
  const flashes=analyze(grid,rows.map(r=>r.luminance))
  const csv=['frame,seconds,mean_Yprime,mean_display_linear,near_white_fraction,change_from_previous_linear,rise_fraction,fall_fraction']
  for (const [i,r] of rows.entries()) {
    csv.push(i+','+[i/FPS,r.y,r.luminance,r.white,r.change,r.riseArea,r.fallArea].map(v=>v.toFixed(8)).join(','))
  }
  const failures=[],review=[]
  if (flashes.peakPerSecond>3) failures.push('More than 3 broad flashes in a sliding second')
  if (luminance.nearWhiteFrames.length) failures.push('Near-white frame detected')
  if (flashes.quarter.peakPerSecond>3) review.push('High local flash rate at 25% coverage')
  if (flashes.meanExcursion.peakPerSecond>3) review.push('High rate of mean luminance excursions')
  if (luminance.largeSingleSteps.length) review.push('Inspect broad single-frame changes for abrupt cuts')
  if (seam.meanAbsolute8bit>3) review.push('Inspect loop continuity')
  if (['color_space','color_transfer','color_primaries'].some(k=>info[k]!=='bt709')) review.push('BT.709 metadata incomplete')
  const method=[
    'Decoded every frame in presentation order as full-range 8-bit RGB using BT.709 matrix coefficients.',
    'The chart and mean Y-prime use 0.2126 R + 0.7152 G + 0.0722 B on normalized code values.',
    'For flash analysis the same weights apply after a 2.4 display exponent. Spatial cells average '+BLOCK+' x '+BLOCK+' native pixels.',
    'A bright pulse requires the SAME cells to be at least '+DELTA.toFixed(2)+' lower both before and after a central frame, within '+HORIZON+' frames on each side. A dark dip reverses the test. Witness times can vary within the cell group.',
    'The primary broad-screen proxy requires at least 50% of the picture. Also measured 25%, 75%, 90%, and an independent 0.10 excursion of the frame mean.',
    'Prefer local crests and troughs by frame mean. Reserve the rise and fall until a 0.025 mean reversal or the search limit, including at least the shortest interval supporting the required area.',
    'Choose disjoint intervals by earliest finish within every half-open 60-frame window of centres, wrapping the loop. Candidate lists overlap and are not counts.',
    'Single-step diagnostics use the same 0.10 change on 50% of cells in one frame. Near-white means all channels >= '+NEAR_WHITE+' for 99% or more of pixels.',
    'This production heuristic can include camera motion and miss slow, fine, or chromatic changes. It is not a formal photosensitivity assessment.',
  ]
  const report={source:info,decodedFrames:rows.length,fixture:!!option,failures,review,seam,luminance,flashes,method}
  const summary=[
    'LANTERNFALL    /    Encoded picture measurements',
    rows.length+' frames at 60 fps. Evaluated every 60-frame window, including those crossing the loop.',
    'Peak broad flashes per second (>=50% coverage)   '+flashes.peakPerSecond,
    ...[['quarter','25%'],['threeQuarters','75%'],['whole','90%'],['meanExcursion','mean Y (linear)']].map(([k,s])=>
      'Peak at '+s+'   '+flashes[k].peakPerSecond),
    'Broad peak witness centres (s)   '+(flashes.broad.window?.witnesses.map(e=>e.seconds).join(', ')||'none'),
    'Near-white frames   '+(luminance.nearWhiteFrames.join(', ')||'none'),
    'Large single-frame changes   '+(luminance.largeSingleSteps.map(e=>e.frame).join(', ')||'none'),
    'Mean coded luma   '+(100*luminance.meanY).toFixed(3)+'%',
    'Loop seam mean absolute RGB difference (0-255)   '+seam.meanAbsolute8bit.toFixed(4),
    'Failures   '+(failures.join(' / ')||'none'),
    'Review   '+(review.join(' / ')||'none'),
    '',...method
  ].join('\n')+'\n'
  await Promise.all([
    contactSheet(tiles,out),plot(rows,hook),
    writeFile(join(hook,'luma.csv'),csv.join('\n')+'\n'),
    writeFile(join(hook,'flashes.json'),JSON.stringify(report,null,2)+'\n'),
    writeFile(join(hook,'flashes.txt'),summary)
  ])
  process.stdout.write(summary.split('\n\n')[0]+'\n')
  if (failures.length) process.exitCode=2
}

main().catch(err=>{console.error(err); process.exitCode=1})
