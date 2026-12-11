from qc import *
from scipy import signal
import re
name=sys.argv[1] if len(sys.argv)>1 else 'grand.mp4'
def measure(key,f):
 run=sp.run(['ffmpeg','-hide_banner','-nostats','-i',name,'-vn','-af',f,'-f','null','-'],stderr=sp.PIPE,text=True,check=True)
 Path('audio_report/'+key+'.txt').write_text(run.stderr)
 return run.stderr
eb=measure('ebur128','ebur128=peak=true');ast=measure('astats','astats=metadata=1:reset=0')
summary=eb.split('Summary:')[-1];print(summary)
x=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',name,'-vn','-t','50','-f','f32le','-ac','2','-ar','48000','-']),np.float32).reshape(-1,2)
r=48000
t=[];s=[];m=[]
for row in eb.splitlines():
 match=re.search(r't:\s*([\d.]+).*?M:\s*(-?[.\d]+)\s*S:\s*(-?[.\d]+)',row)
 if match:t.append(float(match[1]));s.append(float(match[3]));m.append(float(match[2]))
print(len(t),np.min(x),np.max(x))
plt.figure(figsize=(11,3.5));plt.plot(t,m,lw=.7,c='#767ca9',label='400 ms');plt.plot(t,s,c=cyan,lw=1.6,label='3 s');plt.ylim(-60,0);plt.xlim(0,50);plt.xlabel('Film time (s)');plt.ylabel('Loudness (LUFS)');plt.legend(frameon=False,ncol=2,loc='upper right');plt.grid(alpha=.4);save('audio_report/short-term.png')
mono=x.mean(axis=1)
f,bins,P=signal.spectrogram(mono,r,nperseg=4096,noverlap=3328,window='hann',scaling='spectrum')
fig,(a,b)=plt.subplots(2,1,figsize=(12,6),sharex=True,gridspec_kw={'height_ratios':[1,2]})
for ax,lo,hi in [(a,2000,20000),(b,0,2000)]:
 use=(f>=lo)&(f<=hi)
 ax.imshow(10*np.log10(P[use]+1e-14),aspect='auto',extent=(0,50,lo,hi),origin='lower',cmap='magma',vmin=-93,vmax=-14,interpolation='bilinear')
 ax.set_ylabel('Frequency (Hz)')
a.set_title('Grand    /    Stereo fold-down     ·     −93 to −14 dBFS',loc='left');b.set_xlabel('Film time (s)');save('audio_report/spectrogram.png')
fr,p=signal.welch(x,r,axis=0,nperseg=r,noverlap=r//2)
p=p.mean(1);bands={}
for n in [63,125,250,500,1000,2000,4000,8000,16000]:
 bands[n]=round(float(10*np.log10(p[(fr>=n/np.sqrt(2))&(fr<n*np.sqrt(2))].sum())),2)
plt.figure(figsize=(9,3.35));bars=plt.bar([str(k) for k in bands],[-v for v in bands.values()],color=cyan);plt.gca().invert_yaxis();plt.ylabel('Attenuation below full scale (dB)');plt.xlabel('Octave centre (Hz)');plt.title('Grand    /    Octave spectrum',loc='left');save('audio_report/octaves.png')
stats=dict(file=name,lufs=float(re.search(r'I:\s*(-?[\d.]+) LUFS',summary)[1]),dBTP=float(re.search(r'Peak:\s*(-?[\d.]+)',summary)[1]),dc=[float(np.mean(x[:,i],dtype='float64')) for i in range(2)],correlation=float(np.corrcoef(x.T)[0,1]),first=x[0].tolist(),last=x[-1].tolist(),octave_dBFS=bands,maxShortTermStepActive=float(max(abs(b-a) for a,b in zip(s,s[1:]) if min(a,b)>-45)),sub60dB=float(10*np.log10(p[fr<60].sum()/p.sum())),above12k_dB=float(10*np.log10(p[fr>=12000].sum()/p.sum())),samples=len(x))
print(stats);json.dump(stats,open('audio_report/measurements.json','w'),indent=2)

