import sys,os,re,json,subprocess
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as p
from scipy import signal
from pathlib import Path
d=Path('audio_report');d.mkdir(exist_ok=True)
src='pinball-city.mp4' if len(sys.argv)>1 else 'work/song.wav'
tag=('aac' if src.endswith('.mp4') else 'master')
def measure(f,name):
 r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',src,'-vn','-t','40','-af',f,'-f','null','-'],stderr=subprocess.PIPE,check=True).stderr.decode('utf-8','replace').replace('\r','')
 (d/(tag+'_'+name+'.txt')).write_text(r,encoding='utf8')
 return r
r=measure('ebur128=peak=true','ebur128')
q=measure('astats=metadata=0:reset=0','astats')
print(r[r.rfind('Summary:'):][:480],q[q.rfind('Overall'):][:305])
a=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i',src,'-vn','-t','40','-ac','2','-ar','48000','-f','f32le','-']),dtype='<f4').reshape(-1,2)
t,st=np.array([(float(t),float(s)) for t,s in re.findall(r't:\s*([\d.]+).*?\sS:\s*(-?[\d.]+)',r)]).T
p.rcParams.update({'font.family':'DejaVu Sans','axes.spines.top':False,'axes.spines.right':False,'axes.grid':True,'grid.alpha':.18,'axes.titlelocation':'left','axes.titleweight':'bold','font.size':11,'figure.dpi':135})
fig,ax=p.subplots(figsize=(11,3.5))
ax.plot(t[st>-60],st[st>-60],c='#385baa',lw=2)
ax.axhline(-14,color='#cf4d62',ls='--');ax.set(xlim=(0,40),ylim=(-24,-7),title='Short-term loudness   /   '+tag,ylabel='LUFS · 3 seconds',xlabel='Film time (s)')
fig.tight_layout();fig.savefig(d/(tag+'_short_term.png'));p.close(fig)
f,t,s=signal.spectrogram(a.mean(axis=1),48000,window='hann',nperseg=4096,noverlap=3584,scaling='spectrum')
s=10*np.log10(s+1e-14)
fig,axes=p.subplots(2,1,figsize=(12,6.6),gridspec_kw={'height_ratios':[1.15,1]})
for ax,k in zip(axes,[20000,1600]):
 idx=f<k
 ax.grid(False);im=ax.imshow(s[idx,:],origin='lower',aspect='auto',cmap='magma',extent=(0,40,0,k),interpolation='bilinear',vmin=-94,vmax=-19)
 ax.set(ylabel='Frequency (Hz)',xlabel='Film time (s)')
axes[0].set_title('Full mix and lower register   /   '+tag)
fig.tight_layout();fig.colorbar(im,ax=axes,label='dBFS',pad=.018,fraction=.022)
fig.savefig(d/(tag+'_spectrogram.png'),bbox_inches='tight',pad_inches=.16);p.close(fig)
bins=[63,125,250,500,1000,2000,4000,8000,16000]
f,x=signal.welch(a,48000,nperseg=65536,axis=0)
def level(lo,hi):
 return round(float(10*np.log10(x[(f>=lo)&(f<hi)].mean(axis=1).sum()*(f[1]-f[0]))),3)
v=[level(b/2**.5,b*2**.5) for b in bins]
rep={'Hz':bins,'bandRMS_dBFS':v,'above12k_dBFS':level(12000,24000),'below60_dBFS':level(0,60),'DC':a.mean(axis=0).tolist(),'max_3s_change_per_100ms':round(float(abs(np.diff(st[st>-60])).max()),3),'last_minus_first':(a[-1]-a[0]).tolist(),'samples':len(a)}
print(rep);(d/(tag+'_bands.json')).write_text(json.dumps(rep,indent=2))
fig,ax=p.subplots(figsize=(9,3.7));ax.plot(range(9),v,'o-',color='#116861',lw=2.6);ax.set_xticks(range(9),bins);ax.set(title='Octave-band energy   /   '+tag,xlabel='Centre (Hz)',ylabel='Stereo mean power (dBFS)');fig.tight_layout();fig.savefig(d/(tag+'_octaves.png'))

