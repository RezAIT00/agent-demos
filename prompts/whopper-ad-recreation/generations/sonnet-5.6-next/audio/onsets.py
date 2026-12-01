import numpy as np, soundfile as sf, json
from PIL import Image, ImageDraw, ImageFont
a,sr=sf.read('audio/original.wav'); m=a.mean(axis=1)
N=1024; H=256
win=np.hanning(N)
frames=1+(len(m)-N)//H
S=np.abs(np.array([np.fft.rfft(m[i*H:i*H+N]*win) for i in range(frames)]))
L=np.log1p(S*50)
flux=np.maximum(0,np.diff(L,axis=0)).sum(axis=1); flux=np.concatenate([[0],flux])
t=(np.arange(frames)*H+N/2)/sr
# low-band (kick) flux
lo=int(160*N/sr)+1
fl=np.maximum(0,np.diff(L[:,:lo],axis=0)).sum(axis=1); fl=np.concatenate([[0],fl])
def peaks(x,thr_k=1.5,minsep=0.08):
    out=[]; w=int(0.25*sr/H)
    for i in range(2,len(x)-2):
        loc=x[max(0,i-w):i+w]
        if x[i]==x[max(0,i-3):i+4].max() and x[i]>np.median(loc)+thr_k*loc.std():
            if not out or t[i]-out[-1][0]>minsep: out.append((round(float(t[i]),3),round(float(x[i]),1)))
    return out
on=peaks(flux,1.4); kick=peaks(fl,1.6,0.15)
json.dump({'onsets':on,'low_onsets':kick},open('audio/onsets.json','w'))
print('onsets',len(on)); print(' '.join('%.2f(%d)'%(a,round(b)) for a,b in on if b>40))
print('low',len(kick)); print(' '.join('%.2f(%d)'%(a,round(b)) for a,b in kick))
# tempo via autocorrelation of flux
f0=flux-flux.mean(); ac=np.correlate(f0,f0,'full')[len(f0)-1:]
lags=np.arange(len(ac))*H/sr; sel=(lags>0.3)&(lags<1.2)
best=lags[sel][np.argsort(ac[sel])[::-1][:5]]; print('beat period candidates (s):',np.round(best,3), 'BPM', np.round(60/best,1))
# picture
W,Hh=3000,520; img=Image.new('RGB',(W,Hh),(10,10,14)); d=ImageDraw.Draw(img)
font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',12)
dur=len(m)/sr
# spectrogram
spec=L[:, :300].T[::-1]; spec=(spec/spec.max()*255).astype(np.uint8)
img.paste(Image.fromarray(spec).resize((W,220)).convert('RGB'),(0,0))
env=np.sqrt(np.convolve(m**2,np.ones(441)/441,'same'))
for x in range(W):
    i0=int(x/W*len(m)); i1=max(i0+1,int((x+1)/W*len(m))); v=env[i0:i1].max()
    d.line([(x,330-v*300),(x,330)],fill=(90,200,255))
fx=flux/flux.max(); 
for i in range(1,frames):
    d.line([(t[i-1]/dur*W,440-fx[i-1]*90),(t[i]/dur*W,440-fx[i]*90)],fill=(255,180,60))
cuts=[24,41,55,69,83,96,108,129,135,159,162,165,168,171,191,203,217,240,258,272,287,304,321,330,338,346,351,380,411,436,464,478,491,520,527,565,579,611,613,622,659,663,667,720]
for c in cuts:
    x=c*1001/24000/dur*W; d.line([(x,0),(x,460)],fill=(255,60,90)); d.text((x+2,446+(cuts.index(c)%4)*14),str(c),fill=(255,120,140),font=font)
for s in range(31):
    x=s/dur*W; d.text((x,226),str(s),fill=(255,255,255),font=font)
img.save('analysis/audio_map.png')
