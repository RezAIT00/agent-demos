from pathlib import Path
import json,os,soundfile as sf,numpy as np
os.chdir(Path(__file__).resolve().parent)
c=json.loads(Path('cues.json').read_text())
a=c['anchors']
x,r=sf.read('rain_mix.wav')
assert x.shape==(2880000,2) and r==48000 and sf.info('rain_mix.wav').subtype=='PCM_24'
lo,hi=[round(a[k]*r) for k in ('stop','crowns')]
for p in Path('stems').glob('*.wav'):
 y,_=sf.read(p)
 if p.stem!='ring':assert not y[lo:hi].any(),p
z=np.concatenate([x[-480:],x[:480]])
print('Seam step percentile',100*np.mean(abs(np.diff(z,axis=0))<abs(x[0]-x[-1]),axis=0))
print('RMS across seam in dBFS',20*np.log10(np.std(z)))
for frame,world,kind,label in json.loads(Path('../shared/beats.json').read_text(encoding='utf-8-sig'))['beats']:
 if frame!=1800 and all(abs((frame-1)/30-t)>.0001 for t in a.values()):print('Review timing',frame,label)
for k,t in a.items():
 if not any(ev[0]==k for ev in c['events']+c['ride']):print('Unattached anchor',k)
for ev in c['events']:
 assert ev[4]+ev[5]*abs(ev[7])<=17,ev
print(len(c['events']),'events checked')

