from pathlib import Path
import cv2 as cv, numpy as np, json, subprocess as sp, time
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.signal import spectrogram
cv.setNumThreads(1)
film='rose-window.mp4'
def ff(*args):return sp.check_output(['ffmpeg','-v','error','-i',film,*args])
def plot(title,subtitle):
 plt.rcParams.update({'font.size':10,'axes.labelcolor':'#444452','axes.spines.right':False,'axes.spines.top':False,'axes.edgecolor':'#aaaab4','xtick.color':'#454656','ytick.color':'#454656','axes.facecolor':'#faf8f4','figure.facecolor':'#faf8f4'})
 fig,ax=plt.subplots(figsize=(12,5.75),dpi=145)
 fig.subplots_adjust(top=.768,bottom=.148,left=.083,right=.951)
 fig.text(.081,.883,title,fontsize=19,fontweight='bold',color='#1b2237')
 fig.text(.082,.817,subtitle,fontsize=11,color='#47485a')
 ax.set_xlim(0,40);ax.set_xlabel('Time in seconds',labelpad=9);ax.set_xticks(range(0,41,2))
 return fig,ax
def audio():
 data=np.frombuffer(ff('-vn','-f','f32le','-ac','2','-ar','48000','-'),'<f4').reshape(-1,2)[:1920000]
 x=data.mean(1)
 f,t,S=spectrogram(x,48000,'hann',nperseg=4096,noverlap=3648,scaling='spectrum',mode='magnitude')
 lim=f<=6200
 fig,ax=plot('Rose Window    /    Soundtrack','Decoded AAC  ·  stereo fold-down  ·  48 kHz  ·  Hann window of 4,096 samples')
 im=ax.imshow(20*np.log10(S[lim]+1e-9),origin='lower',aspect='auto',extent=(0,40,0,6200),vmin=-100,vmax=-20,cmap='magma',interpolation='bilinear')
 ax.set_ylabel('Frequency in Hz',labelpad=10)
 fig.colorbar(im,ax=ax,aspect=26,pad=.016,label='Level in dBFS')
 fig.savefig('audio/spectrogram.png');plt.close(fig)
 power=np.sum(S**2,axis=1)
 log={'corr':float(np.corrcoef(data.T)[0,1]),'max_delta':float(abs(np.diff(x)).max()),'fold_down_rms':float(np.sqrt((x*x).mean())),'2_5_kHz_energy_dB':float(10*np.log10(power[(f>2000)&(f<5000)].sum()/power.sum())),'peak_abs':float(abs(data).max())}
 print('audio',log);Path('work/sound-check.json').write_text(json.dumps(log))
 raw=sp.run(['ffmpeg','-hide_banner','-nostats','-i',film,'-vn','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True)
 report=raw.stderr.split('Summary:')[-1].split('[out#')[0].strip()
 print(report);Path('work/ebur128.txt').write_text(report)
def video():
 select={0:'00-old-quarter',120:'01-lift',276:'02-east-rose',450:'03-cliff',528:'04-edge',564:'05-harbour',652:'06-labyrinth',756:'07-north',986:'08-gate',1152:'09-market',1290:'10-canal',1728:'11-sunset',2082:'12-moon',2399:'13-return'}
 for i in range(40):
  if i*60 not in select:select[i*60]=''
 select=dict(sorted(select.items()))
 cmd=['ffmpeg','-v','error','-i',film,'-vf',"select='not(mod(n,6))+"+'+'.join('eq(n,%d)'%k for k in select if k%6)+"',scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=bgr24",'-fps_mode','passthrough','-an','-f','rawvideo','-']
 proc=sp.Popen(cmd,stdout=sp.PIPE,bufsize=1080*1350*3*4)
 samples=[]
 N=1080*1350
 Path('work/review').mkdir(exist_ok=True)
 for i in sorted(set(range(0,2400,6))|set(select)):
  data=proc.stdout.read(N*3)
  assert len(data)==N*3,(i,len(data))
  p=np.frombuffer(data,dtype=np.uint8).reshape(1350,1080,3)
  if i in select and select[i]:cv.imwrite('stills/'+select[i]+'.png',p)
  if not i%60:cv.imwrite('work/review/%02d.png'%(i//60),cv.resize(p,(400,500),interpolation=cv.INTER_AREA))
  if i in (0,120):cv.imwrite('hook/phone_%ds.png'%(i//60),cv.resize(p,(432,540),interpolation=cv.INTER_AREA))
  if i==0:opening=p.copy()
  if i==2399:
   diff=cv.absdiff(p,opening);print('mean diff',diff.mean());Path('work/loop.json').write_text(json.dumps({'mean_8bit':float(diff.mean()),'p95_8bit':float(np.percentile(diff,95)),'mae':float(diff.mean()/255)}))
  if i%6:continue
  h,s,v=cv.split(cv.cvtColor(p.astype('float32')*(1/255),cv.COLOR_BGR2HSV))
  mask=(s>=.35)&(v>=.25);count=int(mask.sum());bins=np.bincount(np.minimum((h[mask]/30).astype(np.int32),11),minlength=12)
  value=float(v.mean(dtype='float64'))
  n=int((bins>=.03*count).sum());nall=int((bins>=.03*N).sum())
  good=bool(n>=(4 if i<300 else 3) and value>=(.3 if i<300 else .13))
  samples.append(dict(frame=i,seconds=i/60,eligible=count,bins=bins.tolist(),qualifying_bins=n,bins_over_3pct_all_pixels=nall,mean_value=value,passed=good))
 assert proc.wait()==0
 metadata={'source':film,'space':'BT.709 limited YUV to full RGB, HSV (float)','size':[1080,1350],'sample_interval_frames':6,'bin_edges_degrees':list(range(0,361,30)),'eligibility':'S >= 0.35 and V >= 0.25','criteria':'3% of eligible pixels. Secondary count also uses 3% of all pixels. Brightness is the all-pixel mean of V.','frames':samples}
 for label,group in [('opening',samples[:50]),('overall',samples)]:
  metadata[label]={k:min(row[k] for row in group) for k in ['qualifying_bins','mean_value','bins_over_3pct_all_pixels']}
  print(label,metadata[label])
 print('failed',[i['seconds'] for i in samples if not i['passed']]);print('secondary',[i['seconds'] for i in samples if i['bins_over_3pct_all_pixels']<(4 if i['frame']<300 else 3)])
 Path('hook/colour.json').write_text(json.dumps(metadata,indent=2))
 fig,ax=plot('Rose Window    /    Colour through the day','400 samples  ·  every sixth frame  ·  hue bins above 3% of eligible pixels  ·  brightness across the full frame')
 ax.axvspan(0,5,color='#efe4cd',alpha=.6);ax.grid(axis='y',color='#dcd8d4',linewidth=.65);ax.set_ylim(0,12);ax.set_yticks(range(0,13,2))
 ax.set_ylabel('Occupied hue bins',labelpad=10)
 ax2=ax.twinx();ax2.set_ylim(0,1.0);ax2.set_ylabel('Mean HSV value',labelpad=10);ax2.set_xlim(0,40)
 t=np.arange(400)/10
 ax.step(t,[s['qualifying_bins'] for s in samples],where='post',color='#384da0',label='Hue bins',lw=1.32)
 ax.step([0,5,40],[4,3,3],where='post',color='#384da0',alpha=.66,ls='--',lw=1.08)
 ax2.plot(t,[s['mean_value'] for s in samples],color='#b33c43',lw=1.7,label='Mean value')
 ax2.step([0,5,40],[.30,.13,.13],where='post',color='#b33c43',alpha=.73,ls='--',lw=1.08,label='Required minimums')
 fig.legend(loc='lower left',bbox_to_anchor=(.075,.005),ncol=3,frameon=False)
 fig.savefig('hook/colour.png');plt.close(fig)
if __name__=='__main__':
 audio();video()
