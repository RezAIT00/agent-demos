import sharp from 'sharp'
import {join} from 'node:path'
import {FPS} from './flashes.mjs'

export async function selectImage(buf, info, frame, hook) {
  const rgb = sharp(buf,{raw:{width:info.width,height:info.height,channels:3}})
  if (frame===0 || frame===2*FPS) {
    await rgb.clone().resize(432,540).png().toFile(join(hook,'phone_'+frame/FPS+'s.png'))
  }
  const width=400, height=500
  const input=await rgb.resize(width,height).removeAlpha().raw().toBuffer()
  return {input,raw:{width,height,channels:3}}
}

export function contactSheet(tiles, out) {
  const cols=Math.min(8,tiles.length), rows=Math.ceil(tiles.length/cols)
  const tw=tiles[0].raw.width, th=tiles[0].raw.height, gutter=8
  const width=(tw+gutter)*cols+gutter, height=(th+gutter)*rows+gutter
  const layers=tiles.map((tile,i)=>({
    ...tile, left:(tw+gutter)*(i%cols)+gutter, top:(th+gutter)*Math.floor(i/cols)+gutter
  }))
  return sharp({create:{width,height,channels:3,background:'#07090d'}})
    .composite(layers).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(join(out,'contact_sheet.jpg'))
}

// The chart is a diagnostic, distinct from the text-free film and contact sheet.
// Use a small set of line-drawn numeric glyphs so no font file is needed.
const digits = {
  0:'M0 1Q0 0 1 0H4Q5 0 5 1V7Q5 8 4 8H1Q0 8 0 7Z',
  1:'M1 2L3 0V8M1 8H5',
  2:'M0 1Q0 0 1 0H4Q5 0 5 1V3L0 7V8H5',
  3:'M0 0H4Q5 0 5 1V3Q5 4 4 4H2M4 4Q5 4 5 5V7Q5 8 4 8H0',
  4:'M4 8V0L0 5V6H5',
  5:'M5 0H0V4Q1 3.5 3 3.5H4Q5 3.5 5 4.5V7Q5 8 4 8H0',
  6:'M5 0H2Q0 0 0 3V7Q0 8 1 8H4Q5 8 5 7V5Q5 4 4 4H0',
  7:'M0 0H5V1L1.5 8',
  8:'M1 4Q0 4 0 3V1Q0 0 1 0H4Q5 0 5 1V3Q5 4 4 4H1Q0 4 0 5V7Q0 8 1 8H4Q5 8 5 7V5Q5 4 4 4',
  9:'M0 8H3Q5 8 5 5V1Q5 0 4 0H1Q0 0 0 1V3Q0 4 1 4H5',
  s:'M5 2H1Q0 2 0 3V4Q0 5 1 5H4Q5 5 5 6V7Q5 8 4 8H0',
  '%':'M0 8L5 0M0 1A.9 .9 0 1 0 1.8 1A.9 .9 0 1 0 0 1M3.2 7A.9 .9 0 1 0 5 7A.9 .9 0 1 0 3.2 7',
}
function label(text,x,y,anchor=0.5) {
  return '<g transform="translate('+(x-anchor*(text.length*21-6))+' '+y+') scale(3)" stroke="#c5d4df" stroke-width=".85" stroke-linecap="round" stroke-linejoin="round" fill="none">'+
    [...text].map((c,i)=>'<path transform="translate('+(i*7)+' 0)" d="'+digits[c]+'"/>').join('')+'</g>'
}

export function plot(rows,hook) {
  const duration=rows.length/FPS
  const step=Math.ceil(duration/12)
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="3048" height="712"><defs>',
    '<linearGradient id="a" x2="0" y2="1"><stop stop-color="#42e2dc" stop-opacity=".5"/><stop offset="1" stop-color="#129bd4" stop-opacity=".05"/></linearGradient>',
    '</defs><rect width="100%" height="100%" fill="#0c1520"/>']
  const x=f=>120+2880*f/rows.length, y=v=>630-600*v
  for (let j=0;j<=10;j++) {
    const h=y(j/10)
    parts.push('<path d="M120 '+h+'h2880" stroke="#344655" stroke-width="1.5"/>',
      label(j*10+'%',100,h-12,1))
  }
  for (let sec=0;sec<=duration;sec++) {
    const u=x(sec*FPS), main=sec%step===0
    parts.push('<path d="M'+u+' 30v600" stroke="'+(main?'#344655':'#1e3040')+'" stroke-width="1.5"/>')
    if (main || sec===duration) parts.push(label(sec+'s',u,653))
  }
  const line='M'+rows.map((r,i)=>x(i).toFixed(2)+' '+y(r.y).toFixed(2)).join('L')
  parts.push('<path d="'+line+'L'+x(rows.length-1)+' 630H120Z" fill="url(#a)"/>',
    '<path d="'+line+'" stroke="#63ebeb" fill="none" stroke-linejoin="round" stroke-width="3"/></svg>')
  return sharp(Buffer.from(parts.join(''))).png().toFile(join(hook,'luma.png'))
}
