// Screen-change measurements for a 60 Hz, looping 4:5 film. No scene or cue input.
export const FPS = 60
export const HORIZON = 15
export const DELTA = .10
const mod = (f, n) => (f % n + n) % n
const round = n => +n.toFixed(6)

function scopes(limits) {
  return limits.map(area => ({area, up: [], down: []}))
}

// For a possible pulse at t, get the number of cells which are at least DELTA
// darker on BOTH sides of t (or brighter for a dip). Each cell contributes once.
// Its nearest supporting frames on either side of t give the limits of the
// shortest interval that contains that cell's pair of opposing changes.
function arrivals(grid, t, histogram, direction) {
  const n = grid.length
  const current = grid[t]
  const left = [], right = []
  for (let j = 1; j <= HORIZON; j++) {
    left[j] = grid[mod(t - j, n)]
    right[j] = grid[mod(t + j, n)]
  }
  histogram.fill(0)
  let total = 0
  for (let i = 0; i < current.length; i++) {
    const bound = direction * current[i] - DELTA
    let a = 1, b = 1
    while (a <= HORIZON && direction * left[a][i] > bound) a++
    if (a > HORIZON) continue
    while (b <= HORIZON && direction * right[b][i] > bound) b++
    if (b > HORIZON) continue
    histogram[a * (HORIZON+1) + b]++
    total++
  }
  return total
}

function candidates(grid, limits) {
  const tiers = scopes(limits)
  const stride = HORIZON + 1
  const hist = new Uint32Array(stride * stride)
  const size = grid[0].length
  for (let t = 0; t < grid.length; t++) {
    for (const dir of [1, -1]) {
      const total = arrivals(grid, t, hist, dir)
      if (total < size * limits[0]) continue
      // Two-dimensional prefix sum. Element [a,b] now counts cells with
      // witnesses inside the common interval [t-a,t+b].
      for (let a = 1; a <= HORIZON; a++) {
        let row = 0
        for (let b = 1; b <= HORIZON; b++) {
          const k = a * stride + b
          row += hist[k]
          hist[k] = row + hist[k-stride]
        }
      }
      for (const tier of tiers) {
        const min = tier.area * size
        if (total < min) continue
        const events = dir > 0 ? tier.up : tier.down
        let first = HORIZON, last = HORIZON
        for (let a = 1; a <= HORIZON; a++) {
          for (let b = 1; b <= HORIZON && a+b < first+last; b++) {
            if (hist[a*stride+b] < min) continue
            first = a
            last = b
            break
          }
        }
        events.push({t, start:t-first, end:t+last, dir, area:total / size,
          witnessArea:hist[first*stride+last] / size})
      }
    }
  }
  return tiers
}

// Prefer actual crests and troughs to their slopes. Only qualifying centres
// inside this candidate's own interval compete. A flat top takes its first
// qualifying frame. This also prevents a ramp from producing many events.
function crests(events, means) {
  const byFrame = new Map(events.map(e => [e.t,e]))
  return events.filter(e => {
    const centre = e.dir * means[e.t]
    for (let t = e.start+1; t < e.end; t++) {
      const index = mod(t, means.length)
      if (!byFrame.has(index)) continue
      const value = e.dir * means[index]
      if (value > centre || (value === centre && t < e.t)) return false
    }
    return true
  })
}

// Reserve the entire uninterrupted rise and fall. Threshold crossings alone
// could otherwise consume different portions of the same ramp in a bright
// pulse and in the dip immediately following it. Stop at a reversal in the
// mean by 2.5 points (a quarter of DELTA), or after 15 frames.
function reserve(e, means) {
  function side(step) {
    let best = e.t
    for (let i = 1; i <= HORIZON; i++) {
      const j = e.t + step * i
      const difference = e.dir * (means[mod(j,means.length)] - means[mod(best,means.length)])
      if (difference >= DELTA/4) break
      if (difference < 0) best = j
    }
    return best
  }
  return {...e,start:Math.min(e.start,side(-1)),end:Math.max(e.end,side(1))}
}

function present(e, n) {
  return {
    frame: mod(e.t,n), seconds: round(mod(e.t,n)/FPS),
    polarity: e.dir === 1 ? 'bright' : 'dark',
    fromFrame: mod(e.start,n), toFrame: mod(e.end,n),
    beforeFrames:e.t-e.start, afterFrames:e.end-e.t,
    area:round(e.area), areaInShortestInterval:round(e.witnessArea),
  }
}

function summarize(tier, means) {
  const n = means.length
  const events = [...crests(tier.up,means), ...crests(tier.down,means)].map(e=>reserve(e,means))
  const extended = [...events, ...events.filter(e=>e.t<FPS).map(e=>({
    ...e, start:e.start+n, end:e.end+n, t:e.t+n,
  }))].sort((a,b)=>a.end-b.end || b.start-a.start || b.area-a.area)
  // Greedy by earliest finishing interval maximizes the number of disjoint
  // candidates. Sharing a frame is OK; sharing a transition is not. Thus
  // high-low-high-low-high is two cycles, not two dips plus a third flash.
  let peak = [], start = 0
  for (let f = 0; f < n; f++) {
    let prevEnd = -Infinity
    const chosen = []
    for (const e of extended) {
      if (e.t < f || e.t >= f+FPS || e.start < prevEnd) continue
      chosen.push(e)
      prevEnd = e.end
    }
    if (chosen.length > peak.length) {
      peak = chosen
      start = f
    }
  }
  return {
    minimumArea:tier.area,
    peakPerSecond:peak.length,
    window: peak.length ? {
      startFrame:start, startSeconds:round(start/FPS),
      endFrameExclusive:mod(start+FPS,n), crossesLoop:start+FPS>n,
      witnesses:peak.map(e=>present(e,n))
    } : null,
    // These alternative local candidates can overlap and must not be added.
    candidates:events.sort((a,b)=>a.t-b.t).map(e=>present(e,n)),
  }
}

export function analyze(grid, means) {
  if (grid.length !== means.length || grid.length < 2*FPS) throw Error('Need at least 2 seconds of paired measurements')
  const [quarter, broad, threeQuarters, whole] =
    candidates(grid,[.25,.50,.75,.90]).map(tier => summarize(tier,means))
  const scalar = candidates(means.map(mean=>[mean]),[1])[0]
  const meanExcursion = summarize(scalar, means)
  return {peakPerSecond:broad.peakPerSecond, broad, quarter, threeQuarters, whole, meanExcursion}
}
