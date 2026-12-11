from pathlib import Path
import json,cv2,numpy as np,subprocess
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as p
d=Path('hook');s=Path('stills')
file='pinball-city.mp4'
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',file]))
Path('work/ffprobe.json').write_text(json.dumps(info,indent=2));print([(a.get('codec_name'),a.get('profile'),a.get('nb_frames'),a.get('duration'),a.get('avg_frame_rate'),a.get('width'),a.get('height'),a.get('sample_rate'),a.get('channels'),a.get('bit_rate')) for a in info['streams']],info['format']['size'])
# Honour the encoded colour matrix explicitly when reconstructing RGB.
cap=subprocess.Popen(['ffmpeg','-nostdin','-loglevel','error','-i',file,'-map','0:v:0','-an','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1080*1350*6)
stills={0:'01-impact',120:'02-plaza',300:'03-table',489:'04-orbit',743:'05-sinking',1014:'06-reset',1200:'07-harbour',1432:'08-highway',1544:'09-stadium',1707:'10-shower',2096:'11-convergence',2293:'12-arcade',2399:'13-return'}
lum=[];metrics=[];review=[]
idx=0
while True:
 raw=cap.stdout.read(1080*1350*3)
 if not raw:break
 a=np.frombuffer(raw,dtype=np.uint8).reshape((1350,1080,3))
 if idx in stills:cv2.imwrite(str(s/(stills[idx]+'.png')),a)
 if idx==0:op=a.copy()
 if idx==2399:last=a.copy()
 if idx in (0,120):cv2.imwrite(str(d/f'phone_{idx//60}s.png'),cv2.resize(a,(432,540),interpolation=cv2.INTER_AREA))
 if idx%60==0:review.append(cv2.resize(a,(264,330),interpolation=3))
 v=cv2.mean(a)
 lum.append((v[0]*.0722+v[1]*.7152+v[2]*.2126)/255)
 if idx%6==0:
  h,sat,val=cv2.split(cv2.cvtColor(a.astype(np.float32)/255,cv2.COLOR_BGR2HSV))
  mask=(sat>=.35)&(val>=.25);hist=np.bincount(np.clip((h[mask]/30).astype(np.int32),0,11),minlength=12)
  bins=int((hist>=mask.sum()*.03).sum())
  strict=int((hist>=mask.size*.03).sum())
  br=float(val.mean());passed=bins>=(4 if idx<300 else 3) and br>=(.30 if idx<300 else .20)
  metrics.append(dict(frame=idx,time=idx/60,histogram=hist.tolist(),qualified=int(mask.sum()),hueBins=bins,wholeFrameBins=strict,meanV=br,passed=bool(passed)))
 idx+=1
assert cap.wait()==0 and idx==2400
cv2.imwrite('work/review.jpg',np.vstack([np.hstack(review[i:i+5]) for i in range(0,40,5)]),[1,97])
cv2.imwrite('stills/14-loop.png',np.hstack([last,op]))
diff=cv2.absdiff(last,op);loops=dict(meanAbsolute8Bit=float(diff.mean()),maxAbsolute=int(diff.max()),perChannelBGR=cv2.mean(diff)[:3])
def summary(q):return dict(bins=min(x['hueBins'] for x in q),strict=min(x['wholeFrameBins'] for x in q),meanV=min(x['meanV'] for x in q),failed=[x['frame'] for x in q if not x['passed']],strictExceptions=[x['frame'] for x in q if x['wholeFrameBins']<(4 if x['frame']<300 else 3)])
res={'hook':summary(metrics[:50]),'overall':summary(metrics),'loop':loops,'maxMeanLumaChange':float(np.abs(np.diff(lum)).max()),'at':int(np.abs(np.diff(lum)).argmax()),'meanY':[min(lum),max(lum)]}
print(res);Path('work/metrics.json').write_text(json.dumps(res,indent=2))
(d/'colour.json').write_text(json.dumps(dict(summary=res,frames=metrics),indent=2))
(d/'luma.json').write_text(json.dumps(lum))
p.rcParams.update({'axes.spines.top':False,'axes.spines.right':False,'axes.grid':True,'grid.alpha':.18,'axes.titlelocation':'left','axes.titleweight':'bold','font.size':11,'figure.dpi':144})
fig,axes=p.subplots(2,1,figsize=(11,5.2),sharex=True)
tm=np.arange(0,40,.1)
for ax,(key,y,c,lim1,lim2) in zip(axes,[('hueBins','30° hue bins','#9150a8',4,3),('meanV','Mean HSV value','#0b816e',.30,.2)]):
 ax.plot(tm,[x[key] for x in metrics],lw=1.45,color=c);ax.plot([0,5,5,40],[lim1,lim1,lim2,lim2],color='#db693f',ls='--');ax.set(ylabel=y,xlim=(0,40));ax.axvspan(0,5,color='#ccddff',alpha=.26)
axes[0].set_title('Colour coverage   /   400 encoded frames');axes[-1].set_xlabel('Film time (s)');fig.tight_layout();fig.savefig(d/'colour.png')
fig,ax=p.subplots(figsize=(11,3.5));ax.plot(np.arange(2400)/60,lum,c='#2c68a7',lw=1.35);ax.set(xlim=(0,40),ylim=(0,1),title='Mean frame luma   /   BT.709   /   2,400 frames',ylabel='Normalised Y′',xlabel='Film time (s)');fig.tight_layout();fig.savefig(d/'luma.png')

