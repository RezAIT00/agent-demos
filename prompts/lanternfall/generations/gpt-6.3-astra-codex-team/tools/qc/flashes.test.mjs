import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze} from './flashes.mjs'

function clip(peaks=[], {size=1, blackDip=false, duration=4, ramp=4, height=.55, hold=0}={}) {
  const n = duration*60
  const grid = Array.from({length:n}, (_, frame) => {
    const row = new Float32Array(100)
    let value = 0
    for (const t of peaks) {
      const dt = Math.abs(frame-t)
      const distance = Math.min(dt,n-dt)
      const contribution = height*Math.max(0,1-Math.max(0,distance-hold)/ramp)
      value = Math.max(contribution,value)
    }
    const base = blackDip ? .7 : .05
    row.fill(base)
    row.fill(base+(blackDip ? -value : value),0,100*size)
    return row
  })
  return inspect(grid)
}
function inspect(grid) {
  return analyze(grid,grid.map(row=>row.reduce((a,b)=>a+b,0)/row.length))
}

test('stationary, very dim and tiny glints',()=>{
  for (const result of [clip(),clip([2,9,16],{height:.07}),clip([2,9,16],{size:.05})]) {
    assert.equal(result.peakPerSecond,0)
    assert.equal(result.quarter.peakPerSecond,0)
    assert.equal(result.meanExcursion.peakPerSecond,0)
  }
})
test('shares frame endpoints but never counts a transition twice',()=>{
  for (const p of [1,2,3,4,5]) {
    const times = Array.from({length:p},(_,i)=>50+9*i)
    assert.equal(clip(times).peakPerSecond,p)
    assert.equal(clip(times,{blackDip:true}).peakPerSecond,p)
  }
})
test('late pulses, first-frame maximum, four in 60 frames only across seam',()=>{
  const r=clip([215,227,0,18])
  assert.equal(r.peakPerSecond,4)
  assert.equal(r.broad.window.crossesLoop,true)
  assert.deepEqual(r.broad.window.witnesses.map(e=>e.frame),[215,227,0,18])
})
test('peaks on half-open boundaries, broad ramps and plateaus',()=>{
  assert.equal(clip([8,28,48,68],{ramp:7}).peakPerSecond,3)
  assert.equal(clip([8,28,48,67]).peakPerSecond,4)
  assert.equal(clip([9,52],{ramp:5,hold:3}).peakPerSecond,2)
})
test('separates area tiers and mean changes',()=>{
  const r=clip([12,26,40,54],{size:.32})
  assert.equal(r.quarter.peakPerSecond,4)
  assert.equal(r.meanExcursion.peakPerSecond,4)
  assert.equal(r.peakPerSecond,0)
  const s=clip([12,40],{size:.7})
  assert.equal(s.peakPerSecond,2)
  assert.equal(s.threeQuarters.peakPerSecond,0)
})
test('opposite changes on separate patches do not count as one flash',()=>{
  const grid = Array.from({length:240},(_,i) => {
    const a = new Float32Array(100)
    if (i>=40 && i<130) a.fill(.6,0,50)
    if (i<45 || i>=135) a.fill(.6,50)
    return a
  })
  assert.equal(inspect(grid).quarter.peakPerSecond,0)
})
test('shortest rapid alternating signal',()=>{
  assert.equal(clip(Array.from({length:120},(_,i)=>2*i),{ramp:1}).peakPerSecond,30)
})

test('regular pulse trains across rates and ramp durations',()=>{
  for (let ramp=1;ramp<=9;ramp++) {
    for (let spacing=2*ramp;spacing<=25;spacing++) {
      const peaks = Array.from({length:6},(_,i)=>16+spacing*i)
      const means = Array.from({length:180},(_,j)=>
        .05+.7*Math.max(0,...peaks.map(t=>1-Math.abs(t-j)/ramp)))
      const result = analyze(means.map(v=>[v]),means)
      assert.equal(result.peakPerSecond,Math.min(6,Math.ceil(60/spacing)))
    }
  }
})
