"""how far each door / chair event stands above everything else at that moment (loudest 30 ms, 400 Hz - 8 kHz), v2 against v3"""
import json,sys,numpy as np,soundfile as sf
from scipy import signal as S
A='../../audio/'; O={}
for v,pj in (('v2','placed_v2.json'),('v3',A+'placed.json')):
    m,sr=sf.read(A+f'mix_{v}.wav',stop=14*48000); so=S.butter(3,[400,8000],'band',fs=sr,output='sos')
    rv=sf.read(A+f'stems_{v}/own_reverb.wav',stop=14*48000)[0]
    st={k:sf.read(A+f'stems_{v}/{k}.wav',stop=14*48000)[0] for k in('door','chair')}
    for e in json.load(open(pj))['placed']:
        if e['stem'] not in st or e['what'].startswith('air'): continue
        own=S.sosfilt(so,st[e['stem']],axis=0); rest=S.sosfilt(so,m-st[e['stem']]-rv,axis=0); i=int(e['t']*sr); n=1440; w=lambda x,a,b: max(10*np.log10((x[j:j+n]**2).mean()+1e-12) for j in range(i+a,i+b,240)); q=O.setdefault((e['t'],e['what'][:32]),{}); q[v]=(w(own,0,4800),w(own,0,4800)-10*np.log10((rest[i:i+4800]**2).mean()+1e-12))
for k in sorted(O): print(f"{k[0]:7.3f} {k[1]:32s}",*[f"{v}: level {O[k][v][0]:5.1f}, above rest {O[k][v][1]:5.1f} |" for v in O[k]])
