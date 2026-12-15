import sys,os,numpy as np,subprocess as sp,re
from scipy.io import wavfile
from scipy.signal import stft
import matplotlib;matplotlib.use("Agg")
import matplotlib.pyplot as plt
os.makedirs('audio_report',exist_ok=True)
src=sys.argv[1] if len(sys.argv)>1 else 'work/music.wav'
def ff(f,name):
 data=sp.run(['ffmpeg','-hide_banner','-nostats','-threads','8','-i',src,'-vn','-af',f,'-threads','8','-f','null','-'],capture_output=True,check=True)
 text=data.stderr.decode(errors='replace')
 open('audio_report/'+name+'.txt','w').write(text)
 return text
v=ff('ebur128=peak=true','ebur128')
a=ff('astats=metadata=0:reset=0','astats')
print(v[v.rfind('Summary:'):])
t=[];values=[]
for m in re.finditer(r't:\s*([\d.]+).*?\sS:\s*([\d.-]+)',v):
 if float(m[1])>=2.99:t.append(float(m[1]));values.append(float(m[2]))
plt.rcParams.update({'figure.facecolor':'#101319','axes.facecolor':'#101319','text.color':'#EEF4EF','axes.labelcolor':'#ced5d8','axes.edgecolor':'#556168','xtick.color':'#bccbcc','ytick.color':'#bccbcc','font.size':11})
def graph(name,unit):
 fig,ax=plt.subplots(figsize=(13,4.9),layout="constrained")
 ax.set_title(name,loc='left',fontsize=18,pad=14);ax.set_xlabel('Time (s)');ax.set_ylabel(unit)
 ax.set_xlim(0,40)
 return fig,ax
fig,ax=graph('Every Pixel   /   Short-term programme loudness','LUFS, 3 s window')
ax.axhspan(-15,-13,color='#455054',alpha=.34);ax.plot(t,values,lw=2,color='#ffb653');ax.set_ylim(-20,-9);ax.grid(alpha=.16)
fig.savefig('audio_report/short_term.png',dpi=140);print(min(values),max(values),'max jump',max(abs(np.diff(values))))
sr,y=wavfile.read('work/music.wav');print(sr,y.shape,'start minus end',y[0]-y[-1])
samples=sp.check_output(['ffmpeg','-v','error','-threads','8','-i',src,'-vn','-c:a','pcm_f32le','-f','f32le','-'])
mono=np.frombuffer(samples,np.float32).reshape(-1,2).mean(1)
f,t,z=stft(mono,sr,nperseg=4096,noverlap=3072)
energy=np.abs(z)**2;print('energy fractions <60, 2-5k, >12k',*[energy[band].sum()/energy.sum() for band in [f<60,(f>2000)&(f<5000),f>12000]])
fig,ax=graph('Every Pixel   /   Stereo sum   ·   4096 sample Hann window','Frequency (Hz)')
m=ax.pcolormesh(t,f[2:],10*np.log10(energy[2:]+1e-13),vmin=-96,vmax=-22,cmap='inferno',shading='auto',rasterized=True)
ax.set_yscale('log');ax.set_ylim(34,23000)
ticks=[60,120,250,500,1000,2000,5000,12000,20000];ax.set_yticks(ticks,labels=ticks)
fig.colorbar(m,ax=ax,label='dBFS');fig.savefig('audio_report/spectrogram.png',dpi=125)

import json
def db(values):
 return float(20*np.log10(max(1e-12,float(np.max(abs(values))))))
decoded=np.frombuffer(samples,np.float32).reshape(-1,2)[:40*sr]
assert len(decoded)==sr*40
high=f>=2000
band=(f>2000)&(f<5000)
fractions=[float(energy[b].sum()/energy.sum()) for b in (f<60,band,f>12000)]
high_peak=10*np.log10(np.amax(energy[high,:],axis=0)+1e-20)
def sustained(level):
 run=0;worst=0
 for v in high_peak:
  run=run+1 if v>level else 0
  worst=max(run,worst)
 return float(worst*(1024/sr))
notes=dict(wavSamples=len(y),wavJump=(y[0]-y[-1]).tolist(),aacSamples=len(decoded),aacJump=(decoded[0]-decoded[-1]).tolist(),wavDC=y.mean(0,dtype=np.float64).tolist(),aacDC=decoded.mean(0,dtype=np.float64).tolist(),aacPeak=db(decoded),clipped=int((abs(decoded)>=1).sum()),corr=float(np.corrcoef(decoded.T)[0,1]),shortMin=min(values),shortMax=max(values),maxJumpLU=float(max(abs(np.diff(values)))),below60=fractions[0],presence=fractions[1],ultra=fractions[2],above2kPeakDb=float(high_peak.max()),longestAbove2kOverMinus55=sustained(-55))
print(json.dumps(notes,indent=1))
open('audio_report/meters.json','w').write(json.dumps(notes,indent=1))

