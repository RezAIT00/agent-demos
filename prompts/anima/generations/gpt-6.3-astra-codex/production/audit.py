"""Decode video in BT.709. All images and measurements come from the final H.264 stream."""
import sys,os,json,subprocess,math
import numpy as np,cv2
cv2.setNumThreads(2)
video=sys.argv[1] if len(sys.argv)>1 else 'anima.mp4'
offset=int(sys.argv[2]) if len(sys.argv)>2 else 0
final=video=='anima.mp4'
wanted={0:'00_soul',125:'01_dust',349:'02_market',579:'03_stalls',986:'04_gallery',1205:'05_strings',1256:'06_breath',1435:'07_lining',1582:'08_bassbar',1703:'09_bow',1788:'10_bridge',2012:'11_reveal',2399:'12_return'}
details=[315,333,353,380,396,411,444,503,551,573,595,617,667,720,901,947,965,1011,1034,1062,1080,1352,1421,1454]
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',video]))
if final:json.dump(probe,open('ffprobe.json','w'),indent=2)
count=int(probe['streams'][0]['nb_frames'])
p=subprocess.Popen(['ffmpeg','-loglevel','error','-threads','4','-i',video,'-map','0:v:0','-an','-filter_threads','3','-vf','scale=in_color_matrix=bt709:out_range=full','-f','rawvideo','-pix_fmt','bgr24','-threads','4','-'],stdout=subprocess.PIPE)
data=[];luma=[];motion=[];prev=None
w,h=1080,1350
def save(file,im):cv2.imwrite(file+'.png',im,[cv2.IMWRITE_PNG_COMPRESSION,4])
for j in range(count):
 i=j+offset
 x=p.stdout.read(w*h*3)
 if len(x)!=w*h*3:raise Exception('short read at '+str(j))
 img=np.frombuffer(x,dtype=np.uint8).reshape(h,w,3)
 if j==0:first=img.copy()
 if final:
  if i%60==0:cv2.imwrite('review/mp4_'+str(i//60)+'.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,98])
  if i in wanted:save('stills/'+wanted[i],img)
  if i in details:save('review/person_'+str(i),img)
  if i in (0,120):save('hook/phone_'+str(i//60)+'s',cv2.resize(img,(432,540),interpolation=cv2.INTER_AREA))
  if i==2399:save('stills/13_join',np.hstack([img,first]))
 b,g,r,_=cv2.mean(img);luma.append(round((.2126*r+.7152*g+.0722*b)/255,7))
 if i%6==0:
  hsv=cv2.cvtColor(img.astype(np.float32)/255,cv2.COLOR_BGR2HSV)
  ok=(hsv[:,:,1]>=.35)&(hsv[:,:,2]>=.25)
  bins=np.bincount(np.floor(hsv[ok,0]/30).astype(np.int32)%12,minlength=12)
  frac=bins/max(1,sum(bins));value=float(np.mean(hsv[:,:,2],dtype=np.float64))
  sample={'frame':i,'time':i/60,'bins':int(sum(frac>=.03)),'meanV':round(value,7),'qualifying_pixels':int(ok.sum()),'counts':bins.tolist(),'fractions':np.round(frac,6).tolist()}
  data.append(sample)
 sm=cv2.resize(img,(216,270),interpolation=cv2.INTER_AREA)
 if prev is not None:motion.append(round(float(cv2.absdiff(sm,prev).mean()),4))
 prev=sm
p.stdout.close();assert p.wait()==0
if final:
 print('loop MAD',float(cv2.absdiff(first,img).mean()))
 json.dump({'mean_abs_difference_8bit':float(cv2.absdiff(first,img).mean()),'mean_per_channel_BGR':cv2.mean(cv2.absdiff(first,img))[:3],'first_to_second':motion[0],'max_step':max(motion),'motion':motion},open('hook/loop.json','w'))
 json.dump(data,open('hook/colour.json','w'),indent=2)
 json.dump(luma,open('hook/luma.json','w'))
print(video,'fails',[(r['time'],r['bins'],round(r['meanV'],3)) for r in data if r['bins']<(4 if r['frame']<300 else 3) or r['meanV']<(.3 if r['frame']<300 else .25)])
for bound in (300,2400):
 a=[r for r in data if r['frame']<bound]
 if a:print('until',bound,min(r['bins'] for r in a),min(r['meanV'] for r in a),min(sorted(r['fractions'])[-(4 if bound==300 else 3)] for r in a))
print('luma',min(luma),max(luma),'largest single step',max(abs(np.diff(luma))))
if not final:
 json.dump(data,open('review/audit_'+str(offset)+'.json','w'))
 sys.exit()
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import hsv_to_rgb
plt.rcParams.update({'figure.facecolor':'#0e1221','axes.facecolor':'#0e1221','axes.edgecolor':'#44495a','text.color':'#ffe8c8','axes.labelcolor':'#dbdeec','xtick.color':'#b3bdcc','ytick.color':'#b3bdcc','font.size':11})
def plot(a):
 a.set_xlim(0,40);a.grid(axis='x',alpha=.09);a.axvspan(0,5,color='#ffb843',alpha=.07)
 for s in ('top','right'):a.spines[s].set_visible(False)
times=[r['time'] for r in data]
fig,axes=plt.subplots(3,1,figsize=(13,8),sharex=True)
axes[0].set_title('ANIMA     /     Colour throughout the performance',loc='left',fontsize=16)
for ax in axes:plot(ax)
axes[0].plot(times,[r['bins'] for r in data],c='#62cbd9',lw=1.6);axes[0].set(ylabel='Hue bins ≥ 3%',ylim=(0,10))
axes[1].plot(times,[r['meanV'] for r in data],c='#ffbf68');axes[1].set(ylabel='Mean HSV value',ylim=(0,1))
for ax,(x,y) in zip(axes[:2],[(4,3),(.3,.25)]):ax.step([0,5,40],[x,y,y],where='post',ls='--',c='#c1666d',lw=1.1)
axes[2].stackplot(times,np.array([r['fractions'] for r in data]).T,colors=[hsv_to_rgb(((j+.5)/12,.63,.95)) for j in range(12)])
axes[2].set(xlabel='Time (s)',ylabel='Hue fractions',ylim=(0,1));fig.tight_layout(pad=2)
fig.savefig('hook/colour.png',dpi=148);plt.close(fig)
fig,ax=plt.subplots(figsize=(13,4));plot(ax)
ax.set_title('ANIMA     /     Frame luminance · BT.709 luma',loc='left',fontsize=16);time=np.arange(2400)/60
ax.plot(time,luma,color='#f6ae60',lw=1.3);ax.fill_between(time,luma,color='#f69a45',alpha=.14)
ax.set(xlabel='Time (s)',ylabel='Mean luma',ylim=(0,1));fig.tight_layout(pad=2);fig.savefig('hook/luma.png',dpi=150)
