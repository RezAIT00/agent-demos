"""FFmpeg audio analysis only. Draw the static spectrogram grid from raw RGB frames."""
from pathlib import Path
import json,subprocess,numpy as np,soundfile as sf
from PIL import Image,ImageDraw
here=Path(__file__).resolve().parent
files=sorted([*here.glob('sources/*.ogg'),*here.glob('sources/*.mp3')])
for n,group in enumerate([files[:15],files[15:]]):
    if not group:continue
    cols=3 if n==0 else 2
    w,h=(480,206) if n==0 else (670,185)
    dst=Image.new('RGB',(cols*w,((len(group)+cols-1)//cols)*(h+21)),(13,19,27))
    draw=ImageDraw.Draw(dst)
    for j,p in enumerate(group):
        data,sr=sf.read(p,always_2d=True)
        peak=np.argmax(np.abs(data).max(axis=1))/sr
        rms=20*np.log10(np.sqrt(np.mean(data**2))+1e-12)
        print(p.name,round(len(data)/sr,3),'peak time %.3f'%peak,'RMS %.1f'%rms,flush=True)
        cmd=['ffmpeg','-loglevel','error','-threads','8','-i',str(p),'-lavfi',f'aresample=16000,showspectrumpic=s={w}x{h}:legend=0:scale=log:color=intensity:fscale=lin:win_func=hann','-frames:v','1','-pix_fmt','rgb24','-c:v','rawvideo','-threads','1','-f','rawvideo','-']
        buf=subprocess.check_output(cmd)
        x,y=j%cols*w,j//cols*(h+21)
        dst.paste(Image.frombytes('RGB',(w,h),buf),(x,y+21))
        draw.text((x+5,y+3),'%s    %.3f s    0-8 kHz'%(p.name,len(data)/sr),fill='white')
    dst.save(here/'tests'/('spectra%d.jpg'%n),quality=93)
