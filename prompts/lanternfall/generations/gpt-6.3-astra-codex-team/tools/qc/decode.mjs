import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {FPS} from './flashes.mjs'
import {selectImage} from './images.mjs'

export const BLOCK=10
export const NEAR_WHITE=245
const display=Float64Array.from({length:256},(_,v)=>(v/255)**2.4)
const wr=display.map(v=>.2126*v), wg=display.map(v=>.7152*v), wb=display.map(v=>.0722*v)

export function probe(file,fixture) {
  const args=['-v','error','-select_streams','v:0','-show_entries',
    'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,duration,nb_frames,color_space,color_range,color_transfer,color_primaries',
    '-of','json',file]
  const [v]=JSON.parse(execFileSync('ffprobe',args)).streams
  if (!v) throw Error('No video stream')
  for (const rate of [v.r_frame_rate,v.avg_frame_rate]) {
    const [a,b]=rate.split('/').map(Number)
    if (a/b!==FPS) throw Error('A constant 60 fps stream is required, found '+rate)
  }
  if (v.width%10 || v.height%10 || v.width*5!==v.height*4) throw Error('Need a 4:5 raster with complete 10 px blocks')
  if (!fixture && (v.width!==1080 || v.height!==1350 || +v.nb_frames!==2880 || Math.abs(v.duration-48)>.0001))
    throw Error('Expected 1080x1350, 2880 frames, 48 s. Found '+JSON.stringify(v))
  return v
}

// Full raster, one pass. Luma is the coded signal Y'. Each cell contains
// mean display-linear relative luminance after applying a 2.4 power to RGB.
function measure(rgb, width, height) {
  const cells=new Float32Array(width*height/(BLOCK*BLOCK))
  let red=0,green=0,blue=0,light=0,white=0,j=0
  for (let y=0;y<height;y++) {
    let k=Math.floor(y/BLOCK)*(width/BLOCK)
    for (let x=0;x<width;x+=BLOCK) {
      let sum=0
      for (let dx=0;dx<BLOCK;dx++) {
        const r=rgb[j++],g=rgb[j++],b=rgb[j++]
        red+=r
        green+=g
        blue+=b
        sum+=wr[r]+wg[g]+wb[b]
        if (r>=NEAR_WHITE && g>=NEAR_WHITE && b>=NEAR_WHITE) white++
      }
      light+=sum
      cells[k++]+=sum/(BLOCK*BLOCK)
    }
  }
  const pixels=width*height
  return {cells,row:{
    y:(.2126*red+.7152*green+.0722*blue)/(pixels*255),
    luminance:light/pixels, white: white/pixels,
  }}
}

function difference(a,b) {
  let abs=0,sq=0,maximum=0
  for (let j=0;j<a.length;j++) {
    const d=Math.abs(a[j]-b[j])
    abs+=d
    sq+=d*d
    maximum=Math.max(maximum,d)
  }
  return {meanAbsolute8bit:abs/a.length,rootMeanSquare8bit:Math.sqrt(sq/a.length),maxAbsolute8bit:maximum}
}

export async function decode(file,info,hook) {
  const args=['-hide_banner','-nostdin','-v','error','-xerror','-threads','4',
    '-filter_threads','2','-i',file,'-map','0:v:0','-an','-sn','-dn',
    '-vf','scale=iw:ih:in_color_matrix=bt709:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int',
    '-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1']
  const child=spawn('ffmpeg',args,{stdio:['ignore','pipe','inherit'],windowsHide:true})
  const closed=once(child,'close')
  const rows=[],grid=[],tiles=[]
  const rgb=Buffer.allocUnsafe(info.width*info.height*3)
  let cursor=0,first
  try {
    for await (const chunk of child.stdout) {
      let offset=0
      while (offset<chunk.length) {
        const m=Math.min(chunk.length-offset,rgb.length-cursor)
        chunk.copy(rgb,cursor,offset,offset+m)
        cursor+=m
        offset+=m
        if (cursor<rgb.length) continue
        const f=rows.length
        if (f===0) first=Buffer.from(rgb)
        if (f%FPS===0) tiles.push(await selectImage(rgb,info,f,hook))
        const {cells,row}=measure(rgb,info.width,info.height)
        rows.push(row)
        grid.push(cells)
        cursor=0
      }
    }
    const [code]=await closed
    if (code!==0 || cursor!==0 || rows.length!==+info.nb_frames || rows.length<=2*FPS || rows.length%FPS) {
      throw Error('FFmpeg failed or incorrect whole-second frame count. Exit '+code+', frames '+rows.length+', remaining bytes '+cursor)
    }
    return {rows,grid,tiles,seam:difference(first,rgb)}
  } finally {
    if (child.exitCode===null && child.signalCode===null) child.kill()
  }
}
