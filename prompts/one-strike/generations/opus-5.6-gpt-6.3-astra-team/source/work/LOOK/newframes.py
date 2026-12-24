"""newframes.py SHOT LIST(1-7,44-64) : grades new EXRs into render/graded_v2/SHOT (3 workers), sheet old|new stills/LOOK/new_SHOT.png, difference to the live picture and brightness at the joins"""
import sys,subprocess,cv2,numpy as np,os
s,l=sys.argv[1:3]; F=[f for r in l.split(',') for f in range(int(r.split('-')[0]),int(r.split('-')[-1])+1)]; o=f'render/graded_v2/{s}'; os.makedirs(o,exist_ok=True)
subprocess.run([sys.executable,'post/grade.py','--shot',s,'--jobs','3','--frames',','.join(map(str,F)),'--in',*[f'render/frames/{s}/{f:04d}.exr' for f in F],'--out',*[f'{o}/{f:04d}.png' for f in F]],check=True)
if s=='S08': subprocess.run(['bash','work/LOOK/patch_s08.sh',o,*sys.argv[3:]],stdout=subprocess.DEVNULL,check=True)
r=lambda d,f:cv2.imread(f'{d}/{s}/{f:04d}.png'); h=lambda i:cv2.resize(i,(640,360),interpolation=cv2.INTER_AREA)
for f in F: a,b=r('render/graded',f),r('render/graded_v2',f); d=cv2.absdiff(a,b).max(2); print(f,'mean old new',a.mean().round(1),b.mean().round(1),'changed >12: %.2f %%'%((d>12).mean()*100))
P=F[::max(1,len(F)//9)]; cv2.imwrite(f'stills/LOOK/new_{s}.png',np.vstack([np.hstack([np.hstack([h(r(d,f)) for d in ('render/graded','render/graded_v2')]) for f in P[i:i+2]]) for i in range(0,len(P)//2*2,2)]))
