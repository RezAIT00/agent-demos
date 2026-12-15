import numpy as np, scipy.signal as sig, scipy.io.wavfile as wav, json,sys,subprocess,os,re
import matplotlib
matplotlib.use('Agg')
from matplotlib import pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
plt.style.use('dark_background')
plt.rcParams.update({'figure.facecolor':'#0c101a','axes.facecolor':'#0c101a','axes.edgecolor':'#485063','text.color':'#f8e5c6','axes.labelcolor':'#becbdb','xtick.color':'#bcc3d6','ytick.color':'#bcc3d6','font.size':10})
src=sys.argv[1]
run=lambda a:subprocess.run(a,capture_output=True)
q=run(['ffmpeg','-loglevel','error','-threads','4','-i',src,'-map','0:a:0','-vn','-ar','48000','-ac','2','-f','f32le','-'])
sr=48000
audio=np.frombuffer(q.stdout,np.float32).reshape(-1,2)[:40*sr].astype(float)
x=audio.mean(1);dur=len(x)/sr
print('audio',len(x),np.max(abs(x)),'DC',audio.mean(0),'seam',x[0]-x[-1])
freq,y=sig.welch(x,sr,nperseg=8192)
bands=[0,60,125,250,500,750,1250,2000,5000,12000,24000]
spectrum={str(a)+'-'+str(b):round(10*np.log10(y[(freq>=a)&(freq<b)].sum()/y.sum()),2) for a,b in zip(bands,bands[1:])}
print(spectrum)
score=json.load(open('score.json'));events=sorted(set(n['frame'] for n in score['notes']))
# Light friction produces a broadband attack even when a resonating open string is already sounding.
def flux(signal,low,high):
 a=sig.sosfiltfilt(sig.butter(4,[low,high],fs=48000,btype='band',output='sos'),np.pad(signal,4800,mode='wrap'))[4800:-4800]
 rms=np.sqrt(np.mean(a.reshape(-1,48)**2,axis=1))
 from scipy.ndimage import gaussian_filter1d
 f=gaussian_filter1d(rms,1.8,mode='wrap')
 return np.maximum(0,np.roll(f,-1)-np.roll(f,3)),f
a,rms=flux(x,5400,9400);b,r2=flux(x,3100,4900);
f=a+.15*b
# Detect bow changes before association to score events. Include the loop seam in the peak search.
from scipy.ndimage import uniform_filter1d
env=uniform_filter1d(rms,18,mode='wrap')
ratio=np.roll(env,-9)/(np.roll(env,9)+1e-6)
peaks,_=sig.find_peaks(np.tile(ratio,3),distance=170,height=2)
peaks=peaks[(peaks>=len(f))&(peaks<2*len(f))]-len(f)
centers=[]
for peak in peaks:
 ix=np.arange(peak-10,peak+11)
 fine=ix[np.argmax(f[ix%len(f)])]%len(f)
 centers.append((fine,peak))
print('independent attacks',len(peaks),'vs',len(events),'score events')
assert len(peaks)==len(events)
detected=[]
for observed,edge in centers:
 match=min(events,key=lambda e:abs((observed-e*1000/60+20000)%40000-20000))
 base=match*1000/60
 lag=(observed-base+20000)%40000-20000
 detected.append(dict(frame=match,event_s=match/60,observed_s=float(base+lag)*.001,offset_frames=round(float(lag*.06),3),edge_ratio=round(float(ratio[edge]),3)))
detected.sort(key=lambda r:r['frame'])
assert [r['frame'] for r in detected]==events
print('offset ms',[(i['frame'],int(1000*(i['observed_s']-i['event_s']))) for i in detected])
print('worst',max(abs(i['offset_frames']) for i in detected))
if src=='draft.wav':sys.exit()
json.dump({'source':src,'band_dB':spectrum,'stereo_correlation':float(np.corrcoef(audio.T)[0,1]),'join_per_channel':(audio[0]-audio[-1]).tolist(),'detector':'Independent adjacent 18 ms RMS windows at 5.4–9.4 kHz, 2x threshold, 170 ms minimum spacing. Refine on weighted flux within 10 ms of each detection, then associate with nearest event.','join':(x[0]-x[-1]),'dc':audio.mean(0).tolist(),'events':detected},open('audio_report/analysis.json','w'),indent=2)
def complete(path):
 plt.tight_layout(pad=2);plt.savefig(path,dpi=136);plt.close()
fig,(ax,bx)=plt.subplots(2,1,figsize=(14,5.5),height_ratios=[2,1],sharex=True)
ax.set_title('ANIMA     /     Bow attacks and score',loc='left',fontsize=16)
ax.plot(np.arange(len(f))/1000,f/np.max(f),c='#62c2cc',lw=.75,label='Broadband attack strength')
ax.vlines(np.array(events)/60,0,1.02,color='#f2b357',lw=.85,alpha=.8,label='Score event')
ax.legend(ncol=2,frameon=False);ax.set_ylim(0,1.27)
bx.axhspan(-1,1,color='#172830');bx.axhline(0,c='#404b61',lw=1)
times=[d['event_s'] for d in detected]
bx.scatter(times,[i['offset_frames'] for i in detected],s=14,c='#f2b357')
bx.set(ylabel='Offset (frames)',xlabel='Time (s)',xlim=(-.2,40),ylim=(-1.25,1.25))
complete('score_vs_events.png')
fig,(ax,bx)=plt.subplots(2,1,figsize=(14,7.7),height_ratios=[1,2],sharex=True)
ax.set_title('ANIMA     /     Stereo sum · spectrum in dBFS',loc='left',fontsize=16)
for panel,n,hi in [(ax,2048,16000),(bx,6144,2100)]:
 fq,t,Z=sig.stft(x.astype(np.float32),sr,nperseg=n,noverlap=n-480)
 mask=fq<hi
 v=20*np.log10(np.maximum(abs(Z[mask])*2,1e-8))
 im=panel.imshow(v,extent=(0,dur,0,hi),aspect='auto',origin='lower',cmap='magma',vmin=-88,vmax=-18)
 panel.set_ylabel('Hz')
bx.set_xlabel('Time (s)');fig.colorbar(im,ax=[ax,bx],pad=.02,shrink=.7)
plt.savefig('audio_report/spectrogram.png',dpi=140,bbox_inches='tight');plt.close()
for k,v in [('ebur128','ebur128=peak=true'),('astats','astats=metadata=0:reset=0')]:
 p=run(['ffmpeg','-hide_banner','-nostats','-threads','4','-i',src,'-vn','-filter:a',v,'-f','null','NUL'])
 s=p.stderr.decode('utf8',errors='replace').replace('\r','')
 open('audio_report/'+k+'.txt','w',encoding='utf8').write(s)
 if k=='ebur128':
  print(s[s.index('Summary:'):]);a=np.array([list(map(float,m)) for m in re.findall(r't:\s*([.0-9]+).*?M:\s*(-?[.0-9]+)\s+S:\s*(-?[.0-9]+)',s)])
  fig,ax=plt.subplots(figsize=(12,4));ax.set_title('ANIMA     /     Loudness · LUFS',loc='left',fontsize=15)
  for j,c,label in [(1,'#50869f','400 ms'),(2,'#edb35f','3 s')]:
   v=a[a[:,j]>-70];ax.plot(v[:,0],v[:,j],color=c,label=label,lw=1.4)
  ax.axhline(-14,c='#646d7d',linestyle='--');ax.set(xlabel='Time (s)',xlim=(0,40),ylim=(-26,-7))
  ax.legend(frameon=False);complete('audio_report/loudness.png')
