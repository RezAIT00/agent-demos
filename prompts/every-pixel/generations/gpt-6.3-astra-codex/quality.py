import cv2,os,json,subprocess as sp,numpy as np,sys
from probe import metrics
import matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt
cv2.setNumThreads(2)
single=len(sys.argv)>1
base=int(sys.argv[1]) if single else 0
path=f'work/chunks/{base}.mp4' if single else 'every-pixel.mp4'
source=sp.Popen(['ffmpeg','-loglevel','error','-threads','8','-i',path,'-an','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=sp.PIPE)
refs={0:'00_clifftop',270:'01_grid',333:'02_into_market',466:'03_lantern_maker',742:'04_into_lagoon',910:'05_the_catch',1149:'06_into_falls',1338:'07_offerings',1558:'08_into_dunes',1725:'09_caravan',1966:'10_into_violet',2124:'11_festival',2373:'12_into_the_kite'}
detail={468:(0,260,694,1187,'lantern'),925:(0,373,683,1283,'fishing'),1352:(0,252,704,1255,'basket'),1728:(0,205,676,1237,'traveller'),2126:(0,337,762,1319,'festival')}
values=[];luma=[];failures=[];count=0;movement=[];profile=[];prior=None
lut=np.arange(256,dtype=np.float64)/255;lut=np.where(lut>.04045,((lut+.055)/1.055)**2.4,lut/12.92)
handovers=[]
os.makedirs("work/encoded",exist_ok=True)
while True:
 b=source.stdout.read(1080*1350*3)
 if not b:break
 a=np.frombuffer(b,np.uint8).reshape(1350,1080,3)
 k=count+base;count+=1
 if k%6==0:
  n,v,bins=metrics(a);n=int(n);v=float(v);ok=n>=(4 if k<300 else 3) and v>=(.30 if k<300 else .25)
  if not ok:failures.append(k)
  values.append(dict(frame=k,t=k/60,hues=n,v=v,bins=bins.tolist(),passed=ok))
 if single:continue
 if k in (0,360,768,1176,1584,1992):
  col=np.array([(np.bincount(a[:,:,j].ravel(),minlength=256)*lut).sum()/1458000 for j in (2,1,0)])
  handovers.append({'frame':k,'linear':col.tolist(),'srgb':(255*np.where(col<=.0031308,col*12.92,1.055*col**(1/2.4)-.055)).tolist()})
 means=cv2.mean(a)
 luma.append((.0722*means[0]+.7152*means[1]+.2126*means[2])/255)
 small=cv2.resize(a,(108,135),interpolation=cv2.INTER_AREA)
 if prior is not None:
  diff=cv2.absdiff(small,prior)
  movement.append(float(diff.mean()/255.0))
  profile.append(float(np.mean(cv2.cvtColor(diff,cv2.COLOR_BGR2GRAY)>70)))
 prior=small
 if k%60==0:cv2.imwrite(f'work/encoded/{k//60}.png',a)
 if k in refs:cv2.imwrite('stills/'+refs[k]+'.png',a)
 if k in (0,120):cv2.imwrite('hook/phone_'+str(k//60)+'s.png',cv2.resize(a,(432,540),interpolation=cv2.INTER_AREA))
 if k in detail:
  x,y,x1,y1,name=detail[k];cv2.imwrite('stills/detail_'+name+'.png',a[y:y1,x:x1])
 if k==0:first=a
 if k==2399:
  cv2.imwrite('stills/13_last_and_first.png',np.hstack([a,first]));loop=cv2.absdiff(first,a).mean()
assert source.wait()==0
print('count',count,'failed',failures)
if single:
 json.dump(values,open(f'work/chunks/{base}.json','w'))
 sys.exit()
assert count==2400
np.savetxt('work/adjacent.csv',np.array([np.arange(1,2400),movement,profile]).T,fmt=['%d','%.8f','%.8f'],delimiter=',',header='frame,mean_abs_delta,large_area_delta',comments='')
print('Largest adjacent changes',sorted(enumerate(movement,1),key=lambda z:-z[1])[:12])
print('Largest frame fraction with change over 70 of 255',max(profile))
json.dump(handovers,open("work/decodedMeans.json","w"),indent=2)
def summary(rows):
 return dict(minimumHues=min(x['hues'] for x in rows),minimumMeanV=min(x['v'] for x in rows),minimumAtFrame=min(rows,key=lambda x:x['v'])['frame'])
result=dict(method='Every sixth decoded BT.709 RGB frame. Percentage of qualified pixels, S >= 0.35 and V >= 0.25. Twelve hue bins from 0 in 30 degree steps. Mean V over the whole frame.',opening=summary(values[:50]),overall=summary(values),failed=failures,encodedLoopMeanAbs8bit=loop,largestFrameLumaStep=max(abs(np.diff(luma))),lumaRange=[min(luma),max(luma)])
print(result)
json.dump({**result,'frames':values},open('hook/colour.json','w'),indent=1)
np.savetxt('hook/luma.csv',np.array([np.arange(2400),luma]).T,fmt=['%d','%.8f'],delimiter=',',header='frame,Y709',comments='')
plt.rcParams.update({'figure.facecolor':'#101319','axes.facecolor':'#101319','text.color':'#EEF4EF','axes.labelcolor':'#ced5d8','axes.edgecolor':'#556168','xtick.color':'#bccbcc','ytick.color':'#bccbcc','font.size':11})
for name in ['colour','luma']:
 fig,ax=plt.subplots(figsize=(13.6,5),layout='constrained')
 for i in [6,12.8,19.6,26.4,33.2]:ax.axvline(i,alpha=.24,color='w',lw=.8)
 ax.axvspan(0,5,color='#36c795',alpha=.095);ax.set_xlim(0,40);ax.set_xlabel('Time (s)');ax.grid(alpha=.11)
 if name=='colour':
  ax.set_title('Every Pixel   /   Hue coverage and brightness   ·   400 samples',loc='left',fontsize=17,pad=17)
  t=[d['t'] for d in values]
  ax.step(t,[d['hues'] for d in values],color='#73e5bf',linewidth=1.7,where='post')
  ax.plot([0,5,5,40],[4,4,3,3],'--',color='#73e5bf',alpha=.54);ax.set_ylim(0,12);ax.set_ylabel('Qualifying hue bins',color='#73e5bf')
  ax2=ax.twinx();ax2.set_ylabel('Mean HSV value',color='#ffb556');ax2.set_ylim(0,1)
  ax2.plot(t,[d['v'] for d in values],color='#ffb556',lw=1.8);ax2.plot([0,5,5,40],[.30,.30,.25,.25],'--',color='#ffb556',alpha=.54)
 else:
  ax.set_title('Every Pixel   /   Mean Rec. 709 luma   ·   2,400 frames',loc='left',fontsize=17,pad=17)
  ax.set_ylim(0,1);ax.set_ylabel('Mean luma');ax.plot(np.arange(2400)/60,luma,color='#ffd094',lw=1.9)
 fig.savefig(f'hook/{name}.png',dpi=130)
