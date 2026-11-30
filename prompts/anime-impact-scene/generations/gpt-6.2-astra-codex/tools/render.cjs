/* Usage: node tools/render.cjs frames | movie. Run from any working folder. */
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const root = path.resolve(__dirname, '..');
process.chdir(root);
for (const file of ['ink','valley','swordswoman','guardian','impact','accents','film']) require(path.join(root,'src',file+'.js'));
const work = path.join(root,'.work');
fs.mkdirSync(work,{recursive:true});
const make = (width,height) => createCanvas(width,height);
async function main(){
  const preview = process.argv[2] !== 'movie';
  const canvas = make(preview?960:1920,preview?540:1080);
  const ctx = canvas.getContext('2d');
  Film.setup(ctx,make,Path2D);
  if(preview){
    const timings = process.argv.length>3 ? process.argv.slice(3).map(Number) : [0.6,2.4,3.40,4.88,5.96,6.10,6.20,6.5,7.12,8.61,10.20,13.05];
    for(const time of timings){Film.render(time);fs.writeFileSync(path.join(work,'frame-'+time.toFixed(2)+'.jpg'),await canvas.encode('jpeg',93));}
    return;
  }
  const soundtrack=path.join(root,'assets','soundtrack.wav');
  if(!fs.existsSync(soundtrack))throw Error('Run python tools/sound.py first.');
  const out=path.join(root,'Porcelain Thunder.mp4');
  const fps=30,frames=Math.round(Film.DURATION*fps);
  const args=['-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pixel_format','rgba','-video_size','1920x1080','-framerate',String(fps),'-i','pipe:0','-i',soundtrack,'-map','0:v:0','-map','1:a:0','-vf','scale=out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-threads','5','-preset','fast','-crf','16','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart','-t',String(Film.DURATION),out];
  const ff=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit'],windowsHide:true});
  const done=once(ff,'close');
  for(let i=0;i<frames;i++){
    Film.render(i/fps);
    const pixels=Buffer.from(ctx.getImageData(0,0,1920,1080).data.buffer);
    if(!ff.stdin.write(pixels))await once(ff.stdin,'drain');
    if(i%45===0)process.stdout.write('Painted '+i+' / '+frames+'\n');
  }
  ff.stdin.end();const [code]=await done;
  if(code!==0)throw Error('ffmpeg exited '+code);
  console.log('Rendered '+out);
}
main().catch(err=>{console.error(err);process.exitCode=1;});