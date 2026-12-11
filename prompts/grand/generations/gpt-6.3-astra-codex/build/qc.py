import cv2,numpy as np,json,sys,subprocess as sp,os
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
cv2.setNumThreads(1)
plt.rcParams.update({'font.size':10,'axes.facecolor':'#10172b','figure.facecolor':'#10172b','text.color':'white','axes.labelcolor':'#d6e7f5','axes.edgecolor':'#425061','xtick.color':'#bccede','ytick.color':'#bccede','grid.color':'#344258','axes.spines.top':False,'axes.spines.right':False})
cyan='#4ce9e6';gold='#ffb44e'
def save(name):
 plt.tight_layout();plt.savefig(name,dpi=140);plt.close()
def reader(path):
 return sp.Popen(['ffmpeg','-loglevel','error','-i',str(path),'-an','-vf','scale=in_color_matrix=bt709:out_range=pc','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=sp.PIPE,bufsize=1080*1350*3)
def check(path,frame,final):
 p=reader(path);C=[];Y=[]
 while True:
  buf=p.stdout.read(1350*1080*3)
  if not buf:break
  a=np.frombuffer(buf,np.uint8).reshape(1350,1080,3)
  b,g,r,_=cv2.mean(a)
  Y.append((r*.2126+g*.7152+b*.0722)/255)
  if frame%6==0:
   hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV)
   mask=cv2.inRange(hsv,(0,90,64),(180,255,255))
   counts=cv2.calcHist([hsv],[0],mask,[12],[0,180]).reshape(-1).astype(int)
   n=int((counts>=max(1,.03*sum(counts))).sum())
   v=cv2.mean(hsv)[2]/255
   ok=n>=(4 if frame<300 else 3) and v>=(.3 if frame<300 else .13)
   C.append(dict(frame=frame,seconds=frame/60,bins=n,meanValue=v,counts=counts.tolist(),passed=ok))
   if not ok:print('FAIL',frame,n,round(v,3),counts,flush=True)
  if final:
   if frame%60==0:cv2.imwrite('build/review%02d.png'%(frame//60),cv2.resize(a,(224,280),interpolation=cv2.INTER_AREA))
   if frame in [0,120]:cv2.imwrite('hook/phone_%ds.png'%(frame//60),cv2.resize(a,(432,540),interpolation=cv2.INTER_AREA))
   frames={0:'contact',60:'riders',120:'breakaway',249:'city',389:'tightrope',510:'market',640:'interchange',780:'harbour',882:'una-corda',1182:'gatehouses',1890:'copper',2350:'recital',2640:'bow',2999:'encore'}
   if frame in frames:cv2.imwrite('stills/%04d_%s.png'%(frame,frames[frame]),a)
  frame+=1
 p.wait();return C,Y
if __name__=='__main__':
 if len(sys.argv)>1:
  for arg in sys.argv[1:]:
   i=int(arg)
   if Path('chunks/c%02d.mp4'%i).exists():
    C,Y=check('chunks/c%02d.mp4'%i,150*i,False);print(i,min(q['bins'] for q in C),min(q['meanValue'] for q in C),flush=True)
  sys.exit()
 C,Y=check('grand.mp4',0,True);assert len(C)==500 and len(Y)==3000
 json.dump(C,open('hook/colour.json','w'),indent=1);json.dump(Y,open('hook/luma.json','w'))
 t=np.arange(500)/10;y=np.array(Y);dt=np.arange(3000)/60
 fig,ax=plt.subplots(2,1,figsize=(11,5),sharex=True)
 for a,k,c,title,threshold in zip(ax,['bins','meanValue'],[cyan,gold],['Qualifying 30° sectors','Mean HSV value'],[(4,3),(.3,.13)]):
  a.axvspan(0,5,color='#34415e');a.plot(t,[q[k] for q in C],lw=1.4,color=c);a.plot([0,5,5,50],[threshold[0]]*2+[threshold[1]]*2,'--',color='#fd6488');a.grid(alpha=.35);a.set_ylabel(title);a.set_xlim(0,50);a.set_ylim(bottom=0)
 ax[0].set_title('Grand    /    Colour at 10 samples per second',loc='left')
 ax[1].set_xlabel('Film time (s)');save('hook/colour.png')
 plt.figure(figsize=(11,3));plt.plot(dt,Y,c=gold,lw=.98);plt.ylabel('Mean Rec.709 luma');plt.xlabel('Film time (s)');plt.xlim(0,50);plt.ylim(0,1);plt.grid(alpha=.4);save('hook/luma.png')
 a=cv2.imread('stills/0000_contact.png');b=cv2.imread('stills/2999_encore.png')
 cv2.imwrite('hook/loop.png',np.hstack((b,a)))
 out=dict(first5=[min(i[k] for i in C[:50]) for k in ['bins','meanValue']],overall=[min(i[k] for i in C) for k in ['bins','meanValue']],failed=[i['frame'] for i in C if not i['passed']],peakDelta=float(abs(np.diff(y)).max()),lumaRange=[min(Y),max(Y)],loopMAE=float(np.mean(cv2.absdiff(a,b))),largestStep=int(np.argmax(abs(np.diff(y)))))
 print(out);json.dump(out,open('build/video.json','w'),indent=2)
 for k in [0,25]:
  x=[cv2.imread('build/review%02d.png'%j) for j in range(k,k+25)]
  cv2.imwrite('build/review%d.jpg'%k,np.vstack([np.hstack(x[j:j+5]) for j in range(0,25,5)]))

