"""TEMP track for the WIP only: SOUND's 882-frame mix with the trimmed frames cut out (12 ms crossfades). -> tmp/cam/mix_wip.wav"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import soundfile as sf, numpy as np, json
x,r=sf.read('sound/one_strike_mix.wav'); O=json.load(open('tmp/cam/shots_b18.json')); N=json.load(open('core/shots.json')); h=r//24; F=int(.012*r)
assert abs(len(x)/h-906)<1, 'mix is not the 882-frame one any more: use it directly'
keep=[]; 
for k in sorted(N): a,b=N[k]['used']; s=O[k]['start']-1; keep.append([(s+a-1)*h,(s+b)*h])
keep[-1][1]=len(x); out=x[keep[0][0]:keep[0][1]]
for (a0,b0),(a,b) in zip(keep,keep[1:]):
    if a==b0: out=np.concatenate([out,x[a:b]]); continue
    f=np.linspace(0,1,F)[:,None]; c=out[-F:]*np.cos(f*np.pi/2)+x[a-F:a]*np.sin(f*np.pi/2); out=np.concatenate([out[:-F],c,x[a:b]])
sf.write('tmp/cam/mix_wip.wav',out,r,subtype='PCM_24'); m=np.abs(out).max(1); i=int(np.argmax(np.diff(20*np.log10(np.array([np.sqrt((out[j*h:(j+1)*h]**2).mean()) for j in range(len(out)//h)])+1e-6)))); print('temp mix',len(out)/h,'frames; biggest attack at film',i+2,'expected contact',N['S08']['start']+9)
