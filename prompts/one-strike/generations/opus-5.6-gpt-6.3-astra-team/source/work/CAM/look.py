# frames out of the finished file: python look.py FILE OUTPREFIX
import os,sys,subprocess,numpy as np,cv2
cv2.setNumThreads(2); f,o=sys.argv[1:3]
S=dict(S01=1,S02=109,S03=181,S04=247,S05=303,S06=357,S07=465,S08=539,S09=603,S10=759)
cuts=list(S.items())[1:]; want={}
for k,s in cuts:
    for d in (-3,-1,0,2): want[s+d]=1
last=list(range(825,855,3))+[854,855,866,878]; band={60:'S01 60',100:'S01 100',470:'S07 16',500:'S07 46',790:'S10 32',850:'S10 92',330:'S05 28'}
sash=[f+602 for f in (82,84,87,90,93,96,98,112,120,130,140,156)]
for n in last+list(band)+sash: want[n]=1
p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-i',f,'-vf','scale=in_color_matrix=bt709:out_color_matrix=bt709,format=bgr24','-f','rawvideo','-'],stdout=subprocess.PIPE)
A={};means=[];n=0
while True:
    b=p.stdout.read(1920*1080*3)
    if len(b)<1920*1080*3: break
    n+=1; a=np.frombuffer(b,np.uint8).reshape(1080,1920,3)
    if n in want: A[n]=a
    if n>=825: means.append((n,round(float(a[::4,::4].mean()),1),int(a.max())))
def t(n,w=640):
    i=cv2.resize(A[n],(w,w*9//16),interpolation=cv2.INTER_AREA).copy(); cv2.putText(i,f'{n} m{A[n].mean():.0f}',(6,16),0,.45,(0,255,255),1); return i
def sheet(L,c,name):
    L=[t(x) for x in L]; L+=[np.zeros_like(L[0])]*(-len(L)%c); cv2.imwrite(f'{o}_{name}.jpg',np.vstack([np.hstack(L[i:i+c]) for i in range(0,len(L),c)]),[1,92])
for j in range(3): sheet([s+d for k,s in cuts[j*3:j*3+3] for d in (-3,-1,0,2)],4,f'cuts{j+1}')
sheet(last,4,'end'); sheet(sash,4,'s09')
B=[]
for m,l in band.items():                                   # shadows stretched x5: banding would show as steps
    g=np.clip(cv2.GaussianBlur(A[m],(0,0),1.2).astype(np.float32)*4,0,255).astype(np.uint8); i=cv2.resize(g,(960,540),interpolation=cv2.INTER_AREA); cv2.putText(i,l+' x4',(6,20),0,.6,(0,255,255),1); B.append(i)
B.append(np.zeros_like(B[0])); cv2.imwrite(f'{o}_band.jpg',np.vstack([np.hstack(B[i:i+2]) for i in range(0,8,2)]),[1,92])
print(n,'frames |',means[::3][:10],'| 850-858',means[25:34],'| black tail max',max(m[2] for m in means[30:]))
