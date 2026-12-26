import soundfile as sf,numpy as np,pathlib
for p in sorted(pathlib.Path('downloads/sound').glob('*.*')):
 if p.suffix=='.json':continue
 f=sf.SoundFile(p);r=f.samplerate;x=f.read(20*r,always_2d=True).mean(1);b=r//100
 m=np.mean(x[:len(x)//b*b].reshape(-1,b)**2,1)**.5
 print(p.stem,round(f.frames/r,2),'on/peak',np.argmax(m>m.max()*.08)/100,np.argmax(m)/100,' '.join(str(round(i*.01,2)) for i in sorted(__import__('scipy.signal').signal.find_peaks(m,distance=28)[0],key=lambda i:-m[i])[:5]))
 if p.stem in ['cello','glass','string','box','bell','whale']:
  for t in [0,.5,1,1.5,2,3,4,6,8,10,12,14,16,18]:
   y=x[int(t*r):int((t+.5)*r)]
   if len(y)<r*.45:break
   a=abs(np.fft.rfft(y*np.hanning(len(y))));print(t,np.argmax(a)*2,round(20*np.log10(a.max()+1e-9)),end=' / ')
  print()
