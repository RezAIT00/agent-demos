import sys,numpy as np
from PIL import Image,ImageDraw
import wave
w=wave.open(sys.argv[1]);a=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2)/32768.;w.close()
W,H=1600,520;n=len(a);m=a.mean(1)
im=Image.new('RGB',(W,H+320),(10,10,16));d=ImageDraw.Draw(im)
# spectrogram log freq
N=4096;hop=n//W;ex=np.concatenate([m[-N//2:],m,m[:N//2]]);win=np.hanning(N)
S=np.array([np.abs(np.fft.rfft(ex[i*hop:i*hop+N]*win)) for i in range(W)]).T
f=np.geomspace(25,16000,H)[::-1];b=np.clip((f/48000*N).astype(int),1,N//2-1);db=20*np.log10(S[b]+1e-6);db=np.clip((db+30)/80,0,1)
c=np.stack([np.clip(db*3-.6,0,1),np.clip(db*2.2-1.0,0,1),np.clip(np.sin(db*3.1)*.9,0,1)],2);im.paste(Image.fromarray((c*255).astype(np.uint8)),(0,0))
for k in range(W):
    s=m[k*hop:(k+1)*hop];d.line([(k,H+90-s.max()*88),(k,H+90-s.min()*88)],fill=(120,200,255))
bands=[(20,120,(255,90,60)),(120,500,(255,200,60)),(500,2000,(90,240,120)),(2000,9000,(100,160,255))]
F=np.fft.rfft(m);fr=np.fft.rfftfreq(n,1/48000)
for lo,hi,col in bands:
    x=np.fft.irfft(F*((fr>=lo)&(fr<hi)),n);e=np.sqrt(np.convolve(x**2,np.ones(2400)/2400,'same'))[::hop][:W];y=20*np.log10(e+1e-6);d.line([(i,H+315-max(0,(y[i]+60))*2.1) for i in range(len(y))],fill=col)
    print(f'{lo}-{hi}: rms {20*np.log10(np.sqrt((x**2).mean())):.1f} max50ms {y.max():.1f}')
T=[15.22,15.66,15.42,1.45,2.05,3.05,4.45,4.85,6.45,7.75,8.05,8.4,9.3,10.95,11.55,12.2,12.9,14.15]
for t in T: x=int(t/16*W);d.line([(x,0),(x,H+319)],fill=(255,255,255,))
x=int(9.95/16*W);d.line([(x,0),(x,H+319)],fill=(255,160,0))
im.save(sys.argv[2]); print('seam jump',abs(a[0]-a[-1]).max(),'typical step',np.abs(np.diff(a,axis=0)).mean(), 'peak',np.abs(a).max())
