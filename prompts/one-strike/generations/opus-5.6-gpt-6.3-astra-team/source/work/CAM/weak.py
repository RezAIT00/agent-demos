import cv2,numpy as np,subprocess
cv2.setNumThreads(2)
def grab(n):
    b=subprocess.run(['ffmpeg','-v','error','-threads','2','-ss',f'{(n-1)/24:.5f}','-i','render/one_strike_X.mp4','-frames:v','1','-vf','scale=in_color_matrix=bt709,format=bgr24','-f','rawvideo','-'],capture_output=True).stdout
    return np.frombuffer(b,np.uint8).reshape(1080,1920,3)
def lab(i,t): i=i.copy(); cv2.putText(i,t,(8,24),0,.7,(0,255,255),2); return i
P={};L=[('S07',46,1350,150),('S10',92,1500,60),('S01',60,1100,560),('S08',30,200,560),('S05',28,1150,60)]; st=dict(S01=0,S05=302,S07=454,S08=538,S10=758); R=[]
for k,f,x,y in L:
    x1=grab(f+st[k])[y:y+420,x:x+420]; s=cv2.imread(f'render/graded/{k}/{f:04d}.png')[y:y+420,x:x+420]
    bl=lambda a:(cv2.boxFilter(a.astype(np.float32),-1,(8,8))[4::8,4::8]); g=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32)
    std=lambda a:np.sqrt(np.maximum(bl(g(a)**2)-bl(g(a))**2,0)); flat=lambda a:100*(std(a)<.25).mean()
    print(k,f,'crop mean %.1f | grain std source %.2f X %.2f | flat 8x8 blocks source %.1f %% X %.1f %% | colour error p95 %.2f'%(g(s).mean(),np.median(std(s)),np.median(std(x1)),flat(s),flat(x1),np.percentile(np.abs(bl(x1)-bl(s)),95)))
    m=lambda a:np.clip(a.astype(np.float32)*5,0,255).astype(np.uint8); R.append(np.vstack([lab(m(s),k+' source x5'),lab(m(x1),'X x5')]))
cv2.imwrite('tmp/cam/f/band1.jpg',np.hstack(R),[1,95])
def seq(k,F,box,name,c=4,gam=.75):
    x,y,w,h=box; I=[lab(np.clip((cv2.resize(cv2.imread(f'render/graded/{k}/{f:04d}.png')[y:y+h,x:x+w],(640,640*h//w),interpolation=cv2.INTER_AREA)/255.)**gam*255,0,255).astype(np.uint8),f'{k} {f}') for f in F]
    cv2.imwrite(f'tmp/cam/f/{name}.jpg',np.vstack([np.hstack(I[i:i+c]) for i in range(0,len(I),c)]),[1,92])
seq('S08',range(1,9),(0,0,1920,1080),'s08open'); seq('S10',[1,2,3,4,5,6,8,10],(900,480,800,450),'s10open')
seq('S08',[44,50,56,64],(700,200,1200,675),'sparks8'); seq('S10',[60,63,66,67,68,69,70,72],(900,400,1020,574),'splash')
