import sharp from 'sharp'
import { join } from 'node:path'

// The two plots share an exact time axis and contract beat divisions.
const width = 1776, height = 886
const x0 = 104, y0 = 188, w = 1536, h = 576
const x = t => x0 + w * t / 48
const warm = '#ffc778', cool = '#67e1da', ink = '#f2f6fa', tint = '#9db0c4', grid = '#2a3748'
const label = (x, y, text, color=tint, size=20, anchor='start', weight=400) =>
  '<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" text-anchor="'+anchor+'">'+text+'</text>'
const line = (x1, y1, x2, y2, color=grid, opacity=1, dash='') =>
  '<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+color+'" stroke-opacity="'+opacity+'" stroke-dasharray="'+(dash || 'none')+'" stroke-width="1.25"/>'
const rect = (x,y,w,h,fill) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'
const header = (title, right) => '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><g font-family="Segoe UI, Arial, sans-serif">' +
  label(x0, 49, 'L A N T E R N F A L L   /   A U D I O', cool, 18, 'start', 700) +
  label(x0, 107, title, ink, 42, 'start', 600) + right + line(x0, 135, x0+w, 135)
const footer = (notice) => label(x0, 855, notice, tint, 18) + label(x0+w,855, 'ELAPSED SECONDS',tint,16,'end',600) + '</g></svg>'
const beats = [[0,'Rings'],[5,'Volcano'],[11,'Entry'],[14,'Storm'],[20,'Ascent'],[27,'Fleet battle'],[41,'Return'],[48]]
function timeline() {
  let s = ''
  for (let i=0;i<beats.length;i++) {
    const [t,title] = beats[i]
    if (title) s += label((x(t)+x(beats[i+1][0]))/2,173,title,ink,20,'middle',600)
    s += line(x(t),y0,x(t),y0+h,tint,0.4,'5 6')
  }
  for (let t=0;t<=48;t+=2) {
    s += line(x(t),y0+h,x(t),y0+h+9,tint)
    if (t%4===0) s += label(x(t),y0+h+38,t,tint,20,'middle')
  }
  return s + line(x0,y0+h,x0+w,y0+h,tint,0.6)
}

const canvas = () => sharp({create:{width,height,channels:3,background:'#0b121e'}})
async function loudness({history, summary}, dest) {
  let top = -4, bottom = -32
  const moments = history.filter(r=>r.t>=0.4 && r.M > -60).map(r=>r.M)
  if (moments.length) {
    top = Math.max(top, Math.ceil((Math.max(...moments)+1)/4)*4)
    bottom = Math.min(bottom, Math.floor((Math.min(...moments)-1)/4)*4)
  }
  const y = v => y0 + h*(top - v)/(top - bottom)
  const metrics = [['INTEGRATED',summary.integratedLUFS,'LUFS'],['RANGE',summary.loudnessRangeLU,'LU'],['TRUE PEAK',summary.truePeakDBTP,'dBTP']]
  let s = header('Short-term loudness', metrics.map(([name,value,unit],i) => {
    const tx = x0+w-230*(2-i)
    return label(tx,51,name,tint,16,'end',600) + label(tx,102,value.toFixed(2)+' '+unit,ink,28,'end',600)
  }).join(''))
  s += rect(x0,y0,w,h,'#0f1928')
  for (let v=bottom;v<=top;v+=4)
    s += line(x0,y(v),x0+w,y(v)) + label(x0-16,y(v)+7,v,tint,19,'end')
  s += timeline() + label(x0-15,y0-16,'LUFS',tint,16,'end',600)
  s += line(x0,y(-14),x0+w,y(-14),warm,0.9,'9 6') + label(x0+w+15,y(-14)+7,'−14',warm,20)
  s += '<defs><clipPath id="window">'+rect(x0,y0,w,h,'white')+'</clipPath></defs><g clip-path="url(#window)">'
  for (const [key,start,stroke,thick] of [['M',0.4,'#748ba5',2],['S',3,cool,4]]) {
    const path = history.filter(r=>r.t>=start).map(r=>x(r.t).toFixed(2)+' '+y(Math.max(bottom-1,r[key])).toFixed(2)).join('L')
    s += '<path d="M'+path+'" stroke="'+stroke+'" stroke-width="'+thick+'" fill="none" stroke-linejoin="round"/>'
  }
  s += '</g>' + rect(x0,836,36,5,cool) + label(x0+47,846,'3 s short-term',ink,19)
  s += rect(x0+230,836,36,4,'#748ba5') + label(x0+277,846,'400 ms momentary',ink,19)
  s += rect(x0+504,836,36,4,warm) + label(x0+551,846,'Integrated target',ink,19)
  s += label(x0+810,846,'Each point ends a full measurement window.',tint,18) + footer('')
  return canvas().composite([{input:Buffer.from(s)}]).png().toFile(join(dest,'short_term_loudness.png'))
}

// Direct stereo FFT. Averaging channel powers keeps out-of-phase sounds visible.
// An 8192-sample Hann window spans 171 ms. One column is 31.25 ms of film.
const n = 8192
function makeAnalyzer() {
  const a = new Float64Array(n), b = new Float64Array(n)
  const cos = new Float64Array(n), sin = new Float64Array(n), win = new Float64Array(n)
  const reverse = new Uint16Array(n)
  for (let j=0; j<n; j++) {
    cos[j] = Math.cos(2*Math.PI*j/n)
    sin[j] = -Math.sin(2*Math.PI*j/n)
    win[j] = 0.5 - 0.5*cos[j]
    reverse[j] = (reverse[j>>1]>>1) | (j%2 ? n>>1 : 0)
  }
  // Pack left and right into the real and imaginary parts of one FFT. Averaging
  // opposite-frequency bin powers gives the sum of both real-signal powers.
  return (samples,center,power) => {
    for (let j=0; j<n; j++) {
      const k = 2 * (center + j - n/2 + samples.length/2) % samples.length
      a[reverse[j]] = samples[k] * win[j]
      b[reverse[j]] = samples[k+1] * win[j]
    }
    for (let size=2; size<=n; size*=2) {
      const span = size/2, step = n/size
      for (let start=0; start<n; start+=size) {
        for (let i=start, k=0; i<start+span; i++, k+=step) {
          const j = i+span
          const re = a[j]*cos[k] - b[j]*sin[k]
          const im = a[j]*sin[k] + b[j]*cos[k]
          a[j] = a[i] - re
          b[j] = b[i] - im
          a[i] += re
          b[i] += im
        }
      }
    }
    for (let k=1; k<=n/2; k++) {
      const r = n-k
      // (4/n)^2 Hann coherent gain correction, /2 spectrum pair and /2 stereo mean.
      power[k] = (a[k]**2 + b[k]**2 + a[r]**2 + b[r]**2) * (4/(n*n))
    }
  }
}

const colors = [[7,13,23],[24,37,68],[44,71,112],[47,139,164],[98,222,208],[255,204,119],[255,247,218]]
const palette = Array.from({length:1001},(_,i)=>{
  const q = i / 1000 * (colors.length-1), a = Math.min(Math.floor(q),colors.length-2)
  return colors[a].map((v,j)=>Math.round(v + (colors[a+1][j]-v)*(q-a)))
})
const yFreq = f => y0+h*Math.log(24000/f)/Math.log(1200)
const binAt = row => n/2 * 1200 ** (-row/h)
function heatMap(samples) {
  const analyze = makeAnalyzer()
  const power = new Float64Array(n/2+1)
  const pixels = Buffer.alloc(w*h*3)
  const edges = Array.from({length:h+1},(_,row)=>binAt(row))
  for (let i=0; i<w; i++) {
    analyze(samples,Math.round((i+0.5)*samples.length/(2*w)),power)
    for (let row=0; row<h; row++) {
      const lo = edges[row+1], hi = edges[row]
      let p = 0
      // Retain narrow spectral peaks at high frequencies. Interpolate the
      // finer low-frequency rows between the nearest two analysis bins.
      if (hi-lo < 1) {
        const center = (hi+lo)/2, k = Math.floor(center)
        p = power[k] + (power[k+1]-power[k]) * (center-k)
      } else {
        for (let k=Math.ceil(lo); k<=Math.floor(hi); k++) p=Math.max(p,power[k])
      }
      const level = Math.round((10*Math.log10(p+1e-20) + 100)*10)
      const color = palette[Math.min(1000,Math.max(0,level))]
      const base = 3*(row*w+i)
      pixels[base] = color[0]
      pixels[base+1] = color[1]
      pixels[base+2] = color[2]
    }
  }
  return pixels
}
async function spectrogram({samples},dest) {
  let s = header('Stereo spectrogram',label(x0+w,98,'48 kHz    /    AAC-LC    /    8,192-sample Hann window',tint,22,'end'))
  s += timeline() + label(x0-15,y0-16,'Hz',tint,16,'end',600)
  for (const f of [20,50,100,200,500,1000,2000,5000,10000,20000]) {
    const y = yFreq(f)
    s += line(x0,y,x0+w,y,ink,0.10) + label(x0-15,y+7,f>=1000?f/1000+'k':f,tint,19,'end')
  }
  const bx = x0+w+28
  s += '<defs><linearGradient x1="0%" y1="100%" x2="0%" y2="0%" id="scale">' +
    colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="rgb('+c.join(',')+')"/>').join('') + '</linearGradient></defs>'
  s += rect(bx,y0,19,h,'url(#scale)') + label(bx,y0-16,'dBFS',tint,16,'start',600)
  for(let level=0;level>=-100;level-=20) s += label(bx+29,y0-level*h/100+7,level,tint,18)
  s += footer('Log frequency from 20 Hz to 24 kHz. Colour shows peak bin level from mean stereo power. Windows wrap at the join.')
  return canvas().composite([
    {input:heatMap(samples),raw:{width:w,height:h,channels:3},top:y0,left:x0},
    {input:Buffer.from(s)}
  ]).png().toFile(join(dest,'spectrogram.png'))
}

export async function drawReport(track,dest) {
  await loudness(track,dest)
  await spectrogram(track,dest)
}
