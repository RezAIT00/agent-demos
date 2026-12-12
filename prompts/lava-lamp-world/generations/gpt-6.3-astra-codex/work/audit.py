import cv2,numpy as np,json,subprocess as sp
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from pathlib import Path
from scan import analyze
target='lava-lamp-world.mp4'
vid=sp.Popen(['ffmpeg','-v','error','-xerror','-i',target,'-an','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=sp.PIPE)
shots={0:'00_opening',149:'01_crossing',286:'02_confluence',488:'03_festival',739:'04_coil',814:'05_pool',1056:'06_race',1116:'07_neck',1478:'08_winter',1908:'09_column',2159:'10_bedroom',2399:'11_last'}
details={149:('merge',105,372,850,540),488:('summer',88,490,892,650),1056:('bridge',72,386,913,562),1478:('winter',93,392,894,657)}
out=[];ylist=[];hist=[];prev=None;flashes=[];prev_y=None
for i in range(2400):
 raw=vid.stdout.read(1350*1080*3)
 assert len(raw)==1350*1080*3,i
 f=np.frombuffer(raw,dtype=np.uint8).reshape((1350,1080,3))
 if i in shots:cv2.imwrite('stills/'+shots[i]+'.png',f)
 if i in details:
  name,x,y,w,h=details[i];cv2.imwrite('stills/detail_'+name+'.png',f[y:y+h,x:x+w])
 if i in [0,120]:cv2.imwrite('hook/phone_%ds.png'%(i//60),cv2.resize(f,(432,540),interpolation=cv2.INTER_AREA))
 if i==0:start=f.copy()
 if i%60==0:cv2.imwrite('work/review/sec%02d.png'%(i//60),cv2.resize(f,(432,540),interpolation=cv2.INTER_AREA))
 if i%6==0:
  bins,V,shares,whole=analyze(f)
  out.append(dict(frame=i,seconds=i/60,bins=bins,mean_value=V,fractions=shares,bins_over_all_pixels=whole,passed=bool(bins>=(4 if i<300 else 3) and V>=(.3 if i<300 else .13))))
 ylist.append(float(np.dot(cv2.mean(f)[:3],[.0722,.7152,.2126]))/255)
 tiny=cv2.resize(f,(108,135),interpolation=cv2.INTER_AREA)
 if prev is not None:hist.append([float(cv2.absdiff(prev,tiny).mean()),i])
 y=tiny.astype(np.float32) @ np.array([.0722,.7152,.2126],np.float32)
 if prev_y is not None:
  delta=y-prev_y;flashes.append(max(float((delta>=25.5).mean()),float((delta<=-25.5).mean())))
 prev_y=y;prev=tiny
assert not vid.stdout.read(1)
assert vid.wait()==0
diff=cv2.absdiff(f,start);print('loop',diff.mean(),diff.max())
cv2.imwrite('stills/loop_pair.png',np.hstack((start,f)))
a=np.array(ylist);changes=abs(np.diff(a))
def summary(p):
 return dict(samples=len(p),min_bins=min(x['bins'] for x in p),min_mean_value=min(x['mean_value'] for x in p),min_bins_all_pixels=min(x['bins_over_all_pixels'] for x in p),failures=[x['seconds'] for x in p if not x['passed']])
report=dict(source=target,method="FFmpeg limited BT.709 to full BGR, OpenCV float32 HSV. S>=0.35 and V>=0.25. Twelve half-open 30 degree hue bins. Count if at least 3% of qualifying pixels. Additional whole-frame denominator reported separately. Mean V uses every pixel.",opening=summary(out[:50]),overall=summary(out),luma=dict(min=float(a.min()),max=float(a.max()),max_delta=float(changes.max()),max_delta_frame=int(changes.argmax()+1)),mean_absolute_RGB_loop_error=float(diff.mean()))
report['luma']['max_fraction_same_direction_delta_0_10']=max(flashes)
report['luma']['frames_25pct_or_greater']=[i+1 for i,f in enumerate(flashes) if f>=.25]
print(report);print('motion',sorted(hist,reverse=True)[:16])
Path('hook/colour.json').write_text(json.dumps(dict(**report,samples=out),indent=2))
np.savetxt('work/luminance.csv',np.column_stack([np.arange(2400),a]),delimiter=',',fmt=['%d','%.7f'],header='frame,mean_bt709_Yprime')
bg='#100d20';fg='#f6e6d7'
plt.rcParams.update({'figure.facecolor':bg,'axes.facecolor':bg,'axes.edgecolor':'#403558','axes.labelcolor':fg,'text.color':fg,'xtick.color':'#c2b9d4','ytick.color':'#c2b9d4','font.size':11})
def graphs(lum=False):
 fig,ax=plt.subplots(1 if lum else 2,1,figsize=(12,4.5 if lum else 6.6),layout='constrained',sharex=True)
 for a in np.atleast_1d(ax):
  a.grid(alpha=.13);a.set_xlim(0,40);a.set_xticks(np.arange(0,41,2));a.axvspan(0,5,color='#a17afb',alpha=.095)
 if lum:
  ax.set_title('Mean frame luma   /   BT.709',loc='left',pad=15,fontsize=17);ax.set_ylabel('Mean Y′');ax.set_ylim(0,1)
  ax.plot(np.arange(2400)/60,ylist,color='#ff9e64',lw=1.6);ax.set_xlabel('Time (s)')
 else:
  ax[0].set_title('Colour in the encoded film   /   400 samples',loc='left',pad=15,fontsize=17)
  for i,(key,title,limit,color) in enumerate([('bins','Qualifying hue bins',[4,3],'#ff629f'),('mean_value','Mean HSV value',[.3,.13],'#8ae7e0')]):
   ax[i].set_ylim(0,12 if i==0 else 1);ax[i].set_ylabel(title)
   ax[i].plot([0,5,5,40],[limit[0]]+limit+[limit[1]],'--',color='#f3b967',lw=1.4,label='Minimum')
   ax[i].plot(np.arange(400)/10,[r[key] for r in out],color=color,lw=1.6,label='Measured')
  ax[0].legend(ncol=2,loc='upper right',frameon=False);ax[1].set_xlabel('Time (s)')
 fig.savefig('hook/'+('luma' if lum else 'colour')+'.png',dpi=145);plt.close(fig)
graphs();graphs(True)

